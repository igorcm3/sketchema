import type { Table } from "@sketchema/core";
import { Handle, type Node, type NodeProps, Position, useUpdateNodeInternals } from "@xyflow/react";
import { AlertCircle, AlertTriangle, Fingerprint, KeyRound, Link2 } from "lucide-react";
import { memo, useEffect } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export const NODE_WIDTH = 264;

export type TableNodeData = {
  table: Table;
  fkColumns: string[];
  /** idle: normal · active: neighbor of hovered/selected · dim: unrelated while hovering */
  state: "idle" | "active" | "dim";
  /** Worst lint finding (errors and warnings only) with its messages. */
  checks?: { severity: "error" | "warning"; messages: string[] };
};
export type TableNodeType = Node<TableNodeData, "table">;

const handleIds = (col: string) => ({
  sl: `s-l-${col}`,
  sr: `s-r-${col}`,
  tl: `t-l-${col}`,
  tr: `t-r-${col}`,
});
export { handleIds };

export const TableNode = memo(function TableNode({ id, data, selected }: NodeProps<TableNodeType>) {
  const { table, fkColumns, state, checks } = data;
  const color = table.color ?? "var(--brand)";

  // Column handles are keyed by name and positioned by row: re-measure them
  // whenever columns are renamed, reordered, added or removed.
  const updateNodeInternals = useUpdateNodeInternals();
  const columnKey = table.columns.map((c) => c.name).join("\u0000");
  useEffect(() => {
    updateNodeInternals(id);
  }, [id, columnKey, updateNodeInternals]);

  return (
    <div
      className={cn(
        "group/table rounded-xl border bg-card text-card-foreground transition-[opacity,border-color,box-shadow] duration-200",
        selected ? "border-primary ring-[3px] ring-primary/20" : state === "active" ? "border-primary/40" : "border-border",
        state === "dim" && "opacity-30",
      )}
      style={{ width: NODE_WIDTH, boxShadow: "var(--node-shadow)" }}
    >
      <header
        className="relative flex h-10 items-center gap-2 overflow-hidden rounded-t-xl border-b px-3"
        style={{ background: `color-mix(in oklab, ${color} 9%, transparent)` }}
      >
        <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: color }} />
        <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />
        <span className="truncate text-[13px] font-semibold tracking-[-0.01em]">
          {table.schema && <span className="font-normal text-muted-foreground">{table.schema}.</span>}
          {table.name}
        </span>
        {checks && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="ml-auto flex shrink-0" data-table-check={checks.severity}>
                {checks.severity === "error" ? (
                  <AlertCircle className="size-3.5 text-destructive" aria-label="Schema error" />
                ) : (
                  <AlertTriangle className="size-3.5 text-brand-amber" aria-label="Schema warning" />
                )}
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-64">
              {checks.messages.map((m) => (
                <p key={m}>{m}</p>
              ))}
            </TooltipContent>
          </Tooltip>
        )}
        <span className={cn("rounded-md bg-background/60 px-1.5 font-mono text-[10.5px] text-muted-foreground", !checks && "ml-auto")}>
          {table.columns.length}
        </span>
      </header>

      <ul className="py-1">
        {table.columns.map((col) => {
          const isFk = fkColumns.includes(col.name);
          const h = handleIds(col.name);
          return (
            <li
              key={col.name}
              className="relative flex h-7 items-center gap-2 px-3 text-[12.5px] transition-colors hover:bg-muted/70"
            >
              <Handle type="source" position={Position.Left} id={h.sl} isConnectable={false} />
              <Handle type="source" position={Position.Right} id={h.sr} isConnectable={false} />
              <Handle type="target" position={Position.Left} id={h.tl} isConnectable={false} />
              <Handle type="target" position={Position.Right} id={h.tr} isConnectable={false} />

              <span className="flex w-4 shrink-0 justify-center">
                {col.primaryKey ? (
                  <KeyRound className="size-3.5 text-brand-amber" aria-label="Primary key" />
                ) : isFk ? (
                  <Link2 className="size-3.5 text-primary" aria-label="Foreign key" />
                ) : col.unique ? (
                  <Fingerprint className="size-3.5 text-muted-foreground" aria-label="Unique" />
                ) : null}
              </span>

              <span className={cn("truncate", col.primaryKey && "font-medium")}>{col.name}</span>

              <span className="ml-auto flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted-foreground">
                {col.type}
                {col.nullable ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="text-muted-foreground/60">?</span>
                    </TooltipTrigger>
                    <TooltipContent>Nullable</TooltipContent>
                  </Tooltip>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
