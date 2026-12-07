import { BaseEdge, type Edge, type EdgeProps, EdgeLabelRenderer, getSmoothStepPath, Position } from "@xyflow/react";
import { cn } from "@/lib/utils";
import { useViewStore } from "@/store/view";

export type RelationEdgeData = {
  start: "one" | "many";
  end: "one" | "many";
  active: boolean;
  /** `users.id — posts.user_id` (referenced side first) */
  label: string;
  optional: boolean;
};

const CARD = { one: "1", many: "N" } as const;
const CARD_TEXT: Record<string, string> = {
  "1:1": "one to one",
  "1:N": "one to many",
  "N:1": "many to one",
  "N:N": "many to many",
};
export type RelationEdgeType = Edge<RelationEdgeData, "relation">;

/**
 * Crow's foot notation drawn as plain path geometry at an edge end (no SVG
 * <marker>s, so the shapes survive PNG export). `x,y` is where the line meets
 * the card; `d` points away from the card.
 */
function endGlyph(kind: "one" | "many", x: number, y: number, d: 1 | -1): string {
  if (kind === "many") {
    const ax = x + 12 * d;
    return `M${ax} ${y}L${x} ${y - 6.5}M${ax} ${y}L${x} ${y}M${ax} ${y}L${x} ${y + 6.5}M${x + 15 * d} ${y - 5.5}V${y + 5.5}`;
  }
  return `M${x + 8 * d} ${y - 5.5}V${y + 5.5}M${x + 4 * d} ${y - 5.5}V${y + 5.5}`;
}

const outward = (p: Position): 1 | -1 => (p === Position.Left ? -1 : 1);

export function RelationEdge(props: EdgeProps<RelationEdgeType>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected } = props;
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 14,
    offset: 28,
  });
  const mode = useViewStore((s) => s.exporting?.labels ?? s.labels);
  const exporting = useViewStore((s) => s.exporting !== null);
  const active = !exporting && ((data?.active ?? false) || !!selected);
  const start = data?.start ?? "many";
  const end = data?.end ?? "one";
  // Read from the referenced (one) side, the way people say it: 1:N.
  const card = `${CARD[end]}:${CARD[start]}`;
  const showLabel = mode === "full" || mode === "cardinality" || (mode === "focus" && active);
  const withText = mode === "full" || active;
  const stroke = active ? "var(--edge-active)" : "var(--edge)";
  const width = active ? 2 : 1.5;
  const glyphs = endGlyph(start, sourceX, sourceY, outward(sourcePosition)) + endGlyph(end, targetX, targetY, outward(targetPosition));

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        className={cn("sk-edge", active && "sk-edge-active")}
        strokeDasharray={data?.optional ? "5 4" : undefined}
        style={{ stroke, strokeWidth: width, transition: "stroke 150ms, stroke-width 150ms" }}
        interactionWidth={16}
      />
      <path d={glyphs} fill="none" strokeLinecap="round" style={{ stroke, strokeWidth: width, transition: "stroke 150ms" }} />
      {showLabel ? (
        <EdgeLabelRenderer>
          <div
            className={cn(
              "sk-edge-label nodrag nopan pointer-events-none absolute flex items-center gap-2 rounded-lg border bg-card text-[12px] text-foreground",
              withText ? "py-1 pr-2.5 pl-1" : "p-0.5",
              active ? "border-primary/40 shadow-md" : "border-border shadow-sm",
            )}
            // React Flow lifts highlighted edges to z-index ~1001; labels must sit above them.
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, zIndex: active ? 3000 : 2000 }}
          >
            <span
              className={cn(
                "rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold",
                active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
              )}
              title={CARD_TEXT[card]}
            >
              {card}
            </span>
            {withText && <span className="font-mono text-[11.5px]">{data?.label}</span>}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
