import { type Column, findReferencingColumns, validateColumnName } from "@sketchema/core";
import { GripVertical, KeyRound, Link2, MousePointerClick, Pencil, Table2, X } from "lucide-react";
import { useRef, useState } from "react";
import { Sortable, SortableItem, SortableItemHandle, SortableOverlay } from "@/components/reui/sortable";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useLayoutStore } from "@/store/layout";
import { useSchemaStore } from "@/store/schema";
import { type PendingRename, RenameCascadeDialog } from "./rename-dialog";

function ColumnName({
  name,
  editing,
  error,
  onStart,
  onCommit,
  onCancel,
}: {
  name: string;
  editing: boolean;
  error: string | null;
  onStart: () => void;
  onCommit: (value: string) => void;
  onCancel: () => void;
}) {
  const cancelled = useRef(false);
  if (!editing) {
    return (
      <span
        className="min-w-0 flex-1 cursor-text truncate rounded px-1 py-0.5 hover:bg-muted"
        onDoubleClick={onStart}
        title="Double-click to rename"
      >
        {name}
      </span>
    );
  }
  return (
    <input
      autoFocus
      defaultValue={name}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault(); // otherwise the same keypress activates whatever the dialog focuses next
          onCommit(e.currentTarget.value);
        }
        if (e.key === "Escape") {
          cancelled.current = true;
          onCancel();
        }
        e.stopPropagation(); // keep dnd-kit keyboard sensor out of the input
      }}
      onBlur={(e) => {
        if (cancelled.current) cancelled.current = false;
        else onCommit(e.currentTarget.value);
      }}
      aria-invalid={error ? true : undefined}
      aria-label={`Rename column ${name}`}
      className={cn(
        "min-w-0 flex-1 rounded border bg-background px-1 py-0.5 font-sans text-[12.5px] outline-none focus:ring-2 focus:ring-ring/40",
        error ? "border-destructive focus:ring-destructive/30" : "border-primary/50",
      )}
    />
  );
}

function ColumnRow({
  col,
  isFk,
  overlay,
  editing,
  error,
  onStart,
  onCommit,
  onCancel,
}: {
  col: Column;
  isFk: boolean;
  overlay?: boolean;
  editing?: boolean;
  error?: string | null;
  onStart?: () => void;
  onCommit?: (value: string) => void;
  onCancel?: () => void;
}) {
  return (
    <div>
      <div
        className={cn(
          "group/col flex h-9 select-none items-center gap-1.5 rounded-lg border bg-card px-2 text-[12.5px]",
          overlay && "shadow-lg ring-2 ring-primary/30",
          editing && "border-primary/40",
        )}
      >
        <SortableItemHandle className="text-muted-foreground/60 hover:text-foreground">
          <GripVertical className="size-3.5" />
        </SortableItemHandle>
        <span className="flex w-4 shrink-0 justify-center">
          {col.primaryKey ? (
            <KeyRound className="size-3.5 text-brand-amber" />
          ) : isFk ? (
            <Link2 className="size-3.5 text-primary" />
          ) : null}
        </span>
        <ColumnName
          name={col.name}
          editing={!!editing}
          error={error ?? null}
          onStart={onStart ?? (() => {})}
          onCommit={onCommit ?? (() => {})}
          onCancel={onCancel ?? (() => {})}
        />
        {!editing && (
          <button
            type="button"
            onClick={onStart}
            className="hidden shrink-0 text-muted-foreground hover:text-foreground group-hover/col:block"
            aria-label={`Rename ${col.name}`}
          >
            <Pencil className="size-3" />
          </button>
        )}
        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{col.type}</span>
      </div>
      {editing && error && <p className="px-2 pt-1 text-[11px] text-destructive">{error}</p>}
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
  const { reorderColumns, selectTable, hoverTable, renameColumns } = useSchemaStore.getState();
  const setRightOpen = useLayoutStore((s) => s.setRightOpen);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingRename | null>(null);
  const table = model.tables.find((t) => t.id === selectedId);

  if (!table) {
    const columns = model.tables.reduce((n, t) => n + t.columns.length, 0);
    return (
      <ScrollArea className="h-full bg-sidebar">
        <div className="space-y-5 p-4">
          <div className="flex items-start gap-2 pr-8">
            <div className="flex-1">
              <h2 className="text-sm font-semibold">Schema</h2>
              <p className="text-xs text-muted-foreground">Overview of the current diagram.</p>
            </div>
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

  const startEdit = (name: string) => {
    setError(null);
    setEditing(name);
  };
  const cancelEdit = () => {
    setError(null);
    setEditing(null);
  };
  const commit = (from: string, raw: string) => {
    if (editing !== from) return; // blur after Enter/Escape already handled
    const to = raw.trim();
    if (to === from) return cancelEdit();
    const problem = validateColumnName(model, table.id, from, to);
    if (problem) return setError(problem);
    const referencing = findReferencingColumns(model, table.id, from, to);
    setEditing(null);
    setError(null);
    if (referencing.length) {
      setPending({ tableId: table.id, tableName: table.name, from, to, referencing });
    } else {
      renameColumns([{ tableId: table.id, from, to }]);
    }
  };

  return (
    <>
      <ScrollArea className="h-full bg-sidebar">
        <div className="space-y-5 p-4">
          <div className="flex items-start gap-2 pr-8">
            <span className="mt-1 size-3 shrink-0 rounded-[4px]" style={{ background: table.color }} />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold">{table.name}</h2>
              <p className="text-xs text-muted-foreground">{table.note ?? `${table.columns.length} columns`}</p>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    selectTable(null);
                    setRightOpen(false);
                  }}
                  aria-label="Close"
                >
                  <X className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Close</TooltipContent>
            </Tooltip>
          </div>

          <section className="space-y-2">
            <div className="px-1">
              <h3 className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Columns</h3>
              <p className="text-[11px] text-muted-foreground/70">Drag to reorder. Double-click a name to rename.</p>
            </div>
            <Sortable
              value={table.columns}
              onValueChange={(cols) => reorderColumns(table.id, cols)}
              getItemValue={(c) => c.name}
              strategy="vertical"
              className="flex flex-col gap-1"
            >
              {table.columns.map((col) => (
                <SortableItem key={col.name} value={col.name} disabled={editing === col.name}>
                  <ColumnRow
                    col={col}
                    isFk={fk.has(col.name)}
                    editing={editing === col.name}
                    error={editing === col.name ? error : null}
                    onStart={() => startEdit(col.name)}
                    onCommit={(v) => commit(col.name, v)}
                    onCancel={cancelEdit}
                  />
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
            {outgoing.length + incoming.length === 0 && <p className="px-1 text-xs text-muted-foreground">None</p>}
            {outgoing.map((r) => (
              <RelationRow
                key={r.id}
                other={r.to.table}
                text={`${r.from.columns[0]} → ${r.to.table}.${r.to.columns[0]}`}
                onPick={selectTable}
              />
            ))}
            {incoming.map((r) => (
              <RelationRow
                key={r.id}
                other={r.from.table}
                text={`${r.from.table}.${r.from.columns[0]} → ${r.to.columns[0]}`}
                onPick={selectTable}
              />
            ))}
          </section>
        </div>
      </ScrollArea>
      <RenameCascadeDialog pending={pending} onClose={() => setPending(null)} />
    </>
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
