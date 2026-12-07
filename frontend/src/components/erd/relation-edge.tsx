import { BaseEdge, type Edge, type EdgeProps, EdgeLabelRenderer, getSmoothStepPath } from "@xyflow/react";
import { Fragment } from "react";
import { cn } from "@/lib/utils";

export type RelationEdgeData = {
  start: "one" | "many";
  end: "one" | "many";
  active: boolean;
  label: string;
};

const CARD = { one: "1", many: "N" } as const;
const CARD_TEXT: Record<string, string> = {
  "1:1": "one to one",
  "1:N": "one to many",
  "N:1": "many to one",
  "N:N": "many to many",
};
export type RelationEdgeType = Edge<RelationEdgeData, "relation">;

const marker = (kind: "one" | "many", active: boolean) => `url(#sk-${kind}${active ? "-active" : ""})`;

export function RelationEdge(props: EdgeProps<RelationEdgeType>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data } = props;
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
  const active = data?.active ?? false;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerStart={marker(data?.start ?? "many", active)}
        markerEnd={marker(data?.end ?? "one", active)}
        className={cn("sk-edge", active && "sk-edge-active")}
        style={{
          stroke: active ? "var(--edge-active)" : "var(--edge)",
          strokeWidth: active ? 2 : 1.5,
          transition: "stroke 150ms, stroke-width 150ms",
        }}
      />
      {active && data?.label ? (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute flex items-center gap-2 rounded-lg border border-primary/40 bg-card py-1 pr-2.5 pl-1 text-[12px] text-foreground shadow-md"
            // React Flow lifts highlighted edges to z-index ~1001; labels must sit above them.
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, zIndex: 3000 }}
          >
            <span
              className="rounded-md bg-primary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary-foreground"
              title={CARD_TEXT[`${CARD[data.start]}:${CARD[data.end]}`]}
            >
              {CARD[data.start]}:{CARD[data.end]}
            </span>
            <span className="font-mono text-[11.5px]">{data.label}</span>
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}

/**
 * Crow's foot notation markers. Drawn pointing toward the table they touch;
 * `auto-start-reverse` makes the same shape work at both path ends.
 */
export function RelationMarkers() {
  return (
    <svg className="pointer-events-none absolute size-0" aria-hidden="true">
      <defs>
        {[false, true].map((active) => {
          const stroke = active ? "var(--edge-active)" : "var(--edge)";
          const suffix = active ? "-active" : "";
          const common = {
            viewBox: "0 0 20 20",
            refX: 19,
            refY: 10,
            markerWidth: 20,
            markerHeight: 20,
            markerUnits: "userSpaceOnUse",
            orient: "auto-start-reverse",
          } as const;
          return (
            <Fragment key={suffix}>
              <marker id={`sk-many${suffix}`} {...common}>
                <path
                  d="M7 10L19 3.5M7 10H19M7 10L19 16.5M4 4.5V15.5"
                  fill="none"
                  style={{ stroke }}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                />
              </marker>
              <marker id={`sk-one${suffix}`} {...common}>
                <path d="M11 4.5V15.5M15 4.5V15.5" fill="none" style={{ stroke }} strokeWidth={1.6} strokeLinecap="round" />
              </marker>
            </Fragment>
          );
        })}
      </defs>
    </svg>
  );
}
