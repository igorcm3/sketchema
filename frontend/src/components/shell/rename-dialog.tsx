import { type ColumnRename, type ReferencingColumn, validateColumnName } from "@sketchema/core";
import { ArrowRight, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useSchemaStore } from "@/store/schema";

export interface PendingRename {
  tableId: string;
  tableName: string;
  from: string;
  to: string;
  referencing: ReferencingColumn[];
}

interface Row {
  tableId: string;
  column: string;
  checked: boolean;
  name: string;
}

/**
 * Asked when a renamed column is referenced by foreign keys in other tables.
 * Relations stay attached either way; this only decides whether the FK columns follow.
 */
export function RenameCascadeDialog({ pending, onClose }: { pending: PendingRename | null; onClose: () => void }) {
  const model = useSchemaStore((s) => s.model);
  const renameColumns = useSchemaStore((s) => s.renameColumns);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setError(null);
    setRows(
      pending?.referencing.map((r) => ({
        tableId: r.tableId,
        column: r.column,
        checked: r.suggested !== null,
        name: r.suggested ?? r.column,
      })) ?? [],
    );
  }, [pending]);

  if (!pending) return null;
  const tableName = (id: string) => model.tables.find((t) => t.id === id)?.name ?? id;
  const selected = rows.filter((r) => r.checked && r.name.trim() !== r.column);

  const apply = (withCascade: boolean) => {
    const renames: ColumnRename[] = [{ tableId: pending.tableId, from: pending.from, to: pending.to }];
    if (withCascade) {
      for (const r of selected) {
        const problem = validateColumnName(model, r.tableId, r.column, r.name);
        if (problem) return setError(problem);
        renames.push({ tableId: r.tableId, from: r.column, to: r.name.trim() });
      }
    }
    try {
      renameColumns(renames);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const update = (i: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="sm:max-w-lg"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          primary.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-mono text-[15px]">
            {pending.tableName}.{pending.from}
            <ArrowRight className="size-4 text-muted-foreground" />
            {pending.to}
          </DialogTitle>
          <DialogDescription>
            {rows.length === 1 ? "1 column references" : `${rows.length} columns reference`} this column. Relations stay
            connected either way. Rename the referencing columns too?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          {rows.map((r, i) => (
            <div key={`${r.tableId}.${r.column}`} className="flex items-center gap-2 rounded-lg border bg-muted/40 p-2">
              <Checkbox
                id={`cascade-${i}`}
                checked={r.checked}
                onCheckedChange={(v) => update(i, { checked: v === true })}
              />
              <label htmlFor={`cascade-${i}`} className="flex min-w-0 flex-1 items-center gap-1.5 font-mono text-[12px]">
                <Link2 className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">
                  {tableName(r.tableId)}.{r.column}
                </span>
              </label>
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
              <Input
                value={r.name}
                disabled={!r.checked}
                onChange={(e) => update(i, { name: e.target.value })}
                className="h-7 w-40 font-mono text-[12px]"
                aria-label={`New name for ${tableName(r.tableId)}.${r.column}`}
              />
            </div>
          ))}
        </div>

        {error && <p className="text-xs text-destructive">{error}</p>}

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => apply(false)}>
              Only {pending.from}
            </Button>
            <Button ref={primary} onClick={() => apply(true)} disabled={selected.length === 0}>
              Rename {selected.length + 1} columns
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
