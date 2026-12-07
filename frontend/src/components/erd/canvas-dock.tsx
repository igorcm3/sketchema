import { Panel, useReactFlow, useViewport } from "@xyflow/react";
import { AlertCircle, AlertTriangle, CheckCircle2, Map as MapIcon, Maximize, Minus, Plus, Grid2x2Plus, Tags } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useLayoutStore } from "@/store/layout";
import { useLintIssues } from "@/store/lint";
import { useSchemaStore } from "@/store/schema";
import { useViewStore } from "@/store/view";
import { freeSpot } from "./placement";
import { NODE_WIDTH } from "./table-node";

function DockButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: ReactNode; active?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" onClick={onClick} aria-label={label} aria-pressed={active} className={cn("text-muted-foreground hover:text-foreground", active && "bg-muted text-foreground")}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

/** Floating toolbar at the bottom of the canvas: add table, zoom, fit, minimap and schema checks. */
export function CanvasDock() {
  const flow = useReactFlow();
  const { zoom } = useViewport();
  const minimap = useLayoutStore((s) => s.minimapOpen);
  const toggleMinimap = useLayoutStore((s) => s.toggleMinimap);
  const allLabels = useViewStore((s) => s.labels === "cardinality");
  const issues = useLintIssues();
  const errors = issues.filter((i) => i.severity === "error").length;
  const warnings = issues.filter((i) => i.severity === "warning").length;

  const addTable = () => {
    const pane = document.querySelector(".react-flow")?.getBoundingClientRect();
    const center = pane
      ? flow.screenToFlowPosition({ x: pane.left + pane.width / 2, y: pane.top + pane.height / 2 })
      : { x: 0, y: 0 };
    const store = useSchemaStore.getState();
    const pos = freeSpot(store.model, { x: center.x - NODE_WIDTH / 2, y: center.y - 50 });
    store.addTable(pos);
    void flow.setCenter(pos.x + NODE_WIDTH / 2, pos.y + 50, { zoom: Math.max(flow.getZoom(), 0.6), duration: 300 });
    useLayoutStore.getState().setRightOpen(true);
  };

  const showChecks = () => {
    useSchemaStore.getState().selectTable(null);
    useLayoutStore.getState().setRightOpen(true);
  };

  return (
    <Panel position="bottom-center" className="!mb-4">
      <div className="flex items-center gap-1 rounded-xl border bg-card/95 p-1 shadow-lg backdrop-blur" data-canvas-dock>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="sm" onClick={addTable} className="h-8 gap-1.5 rounded-lg px-3" aria-label="Add table">
              <Grid2x2Plus className="size-4" />
              Table
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Add a table</TooltipContent>
        </Tooltip>
        <Separator orientation="vertical" className="mx-1 h-5!" />
        <DockButton label="Zoom out" onClick={() => flow.zoomOut({ duration: 150 })}>
          <Minus className="size-4" />
        </DockButton>
        <button
          type="button"
          onClick={() => flow.zoomTo(1, { duration: 150 })}
          className="w-11 rounded-md py-1 text-center font-mono text-[11px] text-muted-foreground tabular-nums hover:bg-muted hover:text-foreground"
          aria-label="Reset zoom to 100%"
        >
          {Math.round(zoom * 100)}%
        </button>
        <DockButton label="Zoom in" onClick={() => flow.zoomIn({ duration: 150 })}>
          <Plus className="size-4" />
        </DockButton>
        <DockButton label="Fit to screen" onClick={() => flow.fitView({ padding: 0.12, duration: 250 })}>
          <Maximize className="size-4" />
        </DockButton>
        <DockButton
          label={allLabels ? "Show 1:N labels on hover only" : "Show 1:N labels on every relation"}
          onClick={() => useViewStore.getState().setLabels(allLabels ? "focus" : "cardinality")}
          active={allLabels}
        >
          <Tags className="size-4" />
        </DockButton>
        <DockButton label={minimap ? "Hide minimap" : "Show minimap"} onClick={toggleMinimap} active={minimap}>
          <MapIcon className="size-4" />
        </DockButton>
        <Separator orientation="vertical" className="mx-1 h-5!" />
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={showChecks}
              aria-label="Schema checks"
              className="flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {errors + warnings === 0 ? (
                <CheckCircle2 className="size-4 text-emerald-500" />
              ) : (
                <>
                  {errors > 0 && (
                    <span className="flex items-center gap-1 text-destructive">
                      <AlertCircle className="size-4" />
                      {errors}
                    </span>
                  )}
                  {warnings > 0 && (
                    <span className="flex items-center gap-1">
                      <AlertTriangle className="size-4 text-brand-amber" />
                      {warnings}
                    </span>
                  )}
                </>
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="top">
            {errors + warnings === 0 ? "No schema problems" : `${errors} error(s), ${warnings} warning(s)`}
            {issues.length - errors - warnings > 0 && ` · ${issues.length - errors - warnings} suggestion(s)`}
          </TooltipContent>
        </Tooltip>
      </div>
    </Panel>
  );
}
