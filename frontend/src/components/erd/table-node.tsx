import type { Table } from "@sketchema/core";
import { Handle, type Node, type NodeProps, Position, useConnection, useUpdateNodeInternals } from "@xyflow/react";
import { AlertCircle, AlertTriangle, Fingerprint, KeyRound, Link2, Plus } from "lucide-react";
import { memo, useEffect } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Issue } from "@sketchema/core";
import { issueMessage } from "@/components/shell/quick-fix";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

export const NODE_WIDTH = 264;

export type TableNodeData = {
  table: Table;
  fkColumns: string[];
  /** idle: normal · active: neighbor of hovered/selected · dim: unrelated while hovering */
  state: "idle" | "active" | "dim";
  /** Worst lint finding (errors and warnings only) with its messages. */
  checks?: { severity: "error" | "warning"; issues: Issue[] };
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
  const t = useT();
  const { table, fkColumns, state, checks } = data;
  const color = table.color ?? "var(--brand)";
  // While a column is being dragged out of a card, every card becomes a drop target.
  const connecting = useConnection((c) => c.inProgress);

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
        connecting && "hover:border-primary hover:ring-[3px] hover:ring-primary/25",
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
                  <AlertCircle className="size-3.5 text-destructive" aria-label={t("node.error")} />
                ) : (
                  <AlertTriangle className="size-3.5 text-brand-amber" aria-label={t("node.warning")} />
                )}
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-64">
              {checks.issues.map((i) => (
                <p key={i.id}>{issueMessage(i, t)}</p>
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
              data-column={col.name}
              className={cn(
                "sk-row relative flex h-7 items-center gap-2 px-3 text-[12.5px] transition-colors",
                connecting ? "hover:bg-primary/12 hover:shadow-[inset_2px_0_0_var(--primary)]" : "hover:bg-muted/70",
              )}
            >
              {/* Drag from these dots to another table to create a foreign key. */}
              <Handle type="source" position={Position.Left} id={`p-l-${col.name}`} className="sk-port" title={t("node.drag")} />
              <Handle type="source" position={Position.Right} id={`p-r-${col.name}`} className="sk-port" title={t("node.drag")} />
              <Handle type="source" position={Position.Left} id={h.sl} isConnectable={false} />
              <Handle type="source" position={Position.Right} id={h.sr} isConnectable={false} />
              <Handle type="target" position={Position.Left} id={h.tl} isConnectable={false} />
              <Handle type="target" position={Position.Right} id={h.tr} isConnectable={false} />

              <span className="flex w-4 shrink-0 justify-center">
                {col.primaryKey ? (
                  <KeyRound className="size-3.5 text-brand-amber" aria-label={t("node.pk")} />
                ) : isFk ? (
                  <Link2 className="size-3.5 text-primary" aria-label={t("node.fk")} />
                ) : col.unique ? (
                  <Fingerprint className="size-3.5 text-muted-foreground" aria-label={t("node.unique")} />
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
                    <TooltipContent>{t("node.nullable")}</TooltipContent>
                  </Tooltip>
                ) : null}
              </span>
            </li>
          );
        })}
        {connecting && (
          <li
            data-new-column
            className="mx-1.5 mt-1 hidden h-7 items-center justify-center gap-1.5 rounded-md border border-dashed border-primary/50 text-[11.5px] text-primary group-hover/table:flex"
          >
            <Plus className="size-3" /> {t("node.newFk")}
          </li>
        )}
      </ul>
    </div>
  );
});
