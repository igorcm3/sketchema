import type { Column } from "@sketchema/core";
import { GripVertical, KeyRound, Link2, MousePointerClick, Table2, X } from "lucide-react";
import { Sortable, SortableItem, SortableItemHandle, SortableOverlay } from "@/components/reui/sortable";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useSchemaStore } from "@/store/schema";

function ColumnRow({ col, isFk, overlay }: { col: Column; isFk: boolean; overlay?: boolean }) {
  return (
    <div
      className={cn(
        "flex h-9 select-none items-center gap-2 rounded-lg border bg-card px-2 text-[12.5px]",
        overlay && "shadow-lg ring-2 ring-primary/30",
      )}
    >
      <SortableItemHandle className="text-muted-foreground/60 hover:text-foreground">
        <GripVertical className="size-3.5" />
      </SortableItemHandle>
      <span className="flex w-4 justify-center">
        {col.primaryKey ? (
          <KeyRound className="size-3.5 text-brand-amber" />
        ) : isFk ? (
          <Link2 className="size-3.5 text-primary" />
        ) : null}
      </span>
      <span className="truncate">{col.name}</span>
      <span className="ml-auto font-mono text-[11px] text-muted-foreground">{col.type}</span>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-xl font-semibold tracking-tight">{value}</div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

export function Inspector() {
  const model = useSchemaStore((s) => s.model);
  const selectedId = useSchemaStore((s) => s.selectedTableId);
  const { reorderColumns, selectTable, hoverTable } = useSchemaStore.getState();
  const table = model.tables.find((t) => t.id === selectedId);

  if (!table) {
    const columns = model.tables.reduce((n, t) => n + t.columns.length, 0);
    return (
      <ScrollArea className="h-full bg-sidebar">
        <div className="space-y-5 p-4">
          <div>
            <h2 className="text-sm font-semibold">Schema</h2>
            <p className="text-xs text-muted-foreground">Overview of the current diagram.</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Tables" value={model.tables.length} />
            <Stat label="Relations" value={model.refs.length} />
            <Stat label="Columns" value={columns} />
          </div>
          <div className="space-y-1">
            <h3 className="px-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Tables</h3>
            {model.tables.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTable(t.id)}
                onMouseEnter={() => hoverTable(t.id)}
                onMouseLeave={() => hoverTable(null)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-muted"
              >
                <span className="size-2.5 rounded-[3px]" style={{ background: t.color }} />
                {t.name}
                <span className="ml-auto font-mono text-[11px] text-muted-foreground">{t.columns.length}</span>
              </button>
            ))}
          </div>
          <div className="flex items-start gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
            <MousePointerClick className="mt-0.5 size-3.5 shrink-0" />
            Click a table on the canvas to inspect it. Hover to trace its relations.
          </div>
        </div>
      </ScrollArea>
    );
  }

  const fk = new Set(model.refs.filter((r) => r.from.table === table.id).flatMap((r) => r.from.columns));
  const outgoing = model.refs.filter((r) => r.from.table === table.id);
  const incoming = model.refs.filter((r) => r.to.table === table.id);

  return (
    <ScrollArea className="h-full bg-sidebar">
      <div className="space-y-5 p-4">
        <div className="flex items-start gap-2">
          <span className="mt-1 size-3 rounded-[4px]" style={{ background: table.color }} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold">{table.name}</h2>
            <p className="text-xs text-muted-foreground">{table.note ?? `${table.columns.length} columns`}</p>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={() => selectTable(null)} aria-label="Close">
            <X className="size-3.5" />
          </Button>
        </div>

        <section className="space-y-2">
          <div className="flex items-baseline justify-between px-1">
            <h3 className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Columns</h3>
            <span className="text-[11px] text-muted-foreground/70">drag to reorder</span>
          </div>
          <Sortable
            value={table.columns}
            onValueChange={(cols) => reorderColumns(table.id, cols)}
            getItemValue={(c) => c.name}
            strategy="vertical"
            className="flex flex-col gap-1"
          >
            {table.columns.map((col) => (
              <SortableItem key={col.name} value={col.name}>
                <ColumnRow col={col} isFk={fk.has(col.name)} />
              </SortableItem>
            ))}
            <SortableOverlay>
              {({ value }) => {
                const col = table.columns.find((c) => c.name === value);
                return col ? <ColumnRow col={col} isFk={fk.has(col.name)} overlay /> : null;
              }}
            </SortableOverlay>
          </Sortable>
        </section>

        <section className="space-y-1">
          <h3 className="px-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Relations</h3>
          {[...outgoing, ...incoming].length === 0 && <p className="px-1 text-xs text-muted-foreground">None</p>}
          {outgoing.map((r) => (
            <RelationRow key={r.id} other={r.to.table} text={`${r.from.columns[0]} → ${r.to.table}.${r.to.columns[0]}`} onPick={selectTable} />
          ))}
          {incoming.map((r) => (
            <RelationRow key={r.id} other={r.from.table} text={`${r.from.table}.${r.from.columns[0]} → ${r.to.columns[0]}`} onPick={selectTable} />
          ))}
        </section>
      </div>
    </ScrollArea>
  );
}

function RelationRow({ other, text, onPick }: { other: string; text: string; onPick: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(other)}
      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-mono text-[11.5px] hover:bg-muted"
    >
      <Table2 className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{text}</span>
    </button>
  );
}
