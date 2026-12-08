import { Panel, useReactFlow, useViewport } from "@xyflow/react";
import { AlertCircle, AlertTriangle, CheckCircle2, Grid2x2Plus, History, Map as MapIcon, Maximize, Minus, Plus, Redo2, Tags, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useT } from "@/i18n";
import { actionLabel } from "@/lib/action-label";
import { cn } from "@/lib/utils";
import { useHistoryStore } from "@/store/history";
import { useLayoutStore } from "@/store/layout";
import { useLintIssues } from "@/store/lint";
import { useSchemaStore } from "@/store/schema";
import { useViewStore } from "@/store/view";
import { freeSpot } from "./placement";
import { NODE_WIDTH } from "./table-node";

function DockButton({
  label,
  hint,
  onClick,
  children,
  active,
  disabled,
}: {
  label: string;
  /** Tooltip text when it says more than the label. */
  hint?: string;
  onClick: () => void;
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* The span keeps the tooltip working while the button is disabled. */}
        <span className="inline-flex">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            aria-pressed={active}
            className={cn("text-muted-foreground hover:text-foreground", active && "bg-muted text-foreground")}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">{hint ?? label}</TooltipContent>
    </Tooltip>
  );
}

const mod = typeof navigator !== "undefined" && /Mac|iP(hone|ad)/.test(navigator.platform) ? "⌘" : "Ctrl+";

/** Floating toolbar at the bottom of the canvas: add table, undo/redo, zoom, fit, labels, minimap, history and schema checks. */
export function CanvasDock() {
  const t = useT();
  const flow = useReactFlow();
  const lastUndo = useHistoryStore((s) => s.past.at(-1));
  const lastRedo = useHistoryStore((s) => s.future.at(-1));
  const { undo, redo } = useHistoryStore.getState();
  const historyOpen = useViewStore((s) => s.historyOpen);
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
            <Button size="sm" onClick={addTable} className="h-8 gap-1.5 rounded-lg px-3" aria-label={t("dock.addTable")}>
              <Grid2x2Plus className="size-4" />
              {t("dock.table")}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">{t("dock.addTable")}</TooltipContent>
        </Tooltip>
        <Separator orientation="vertical" className="mx-1 h-5!" />
        <DockButton
          label={t("dock.undo")}
          hint={lastUndo ? `${t("dock.undoWhat", { what: actionLabel(lastUndo.action, t) })}  ${mod}Z` : t("dock.nothingToUndo")}
          onClick={undo}
          disabled={!lastUndo}
        >
          <Undo2 className="size-4" />
        </DockButton>
        <DockButton
          label={t("dock.redo")}
          hint={lastRedo ? `${t("dock.redoWhat", { what: actionLabel(lastRedo.action, t) })}  ${mod === "⌘" ? "⇧⌘Z" : "Ctrl+Y"}` : t("dock.nothingToRedo")}
          onClick={redo}
          disabled={!lastRedo}
        >
          <Redo2 className="size-4" />
        </DockButton>
        <Separator orientation="vertical" className="mx-1 h-5!" />
        <DockButton label={t("dock.zoomOut")} onClick={() => flow.zoomOut({ duration: 150 })}>
          <Minus className="size-4" />
        </DockButton>
        <button
          type="button"
          onClick={() => flow.zoomTo(1, { duration: 150 })}
          className="w-11 rounded-md py-1 text-center font-mono text-[11px] text-muted-foreground tabular-nums hover:bg-muted hover:text-foreground"
          aria-label={t("dock.resetZoom")}
        >
          {Math.round(zoom * 100)}%
        </button>
        <DockButton label={t("dock.zoomIn")} onClick={() => flow.zoomIn({ duration: 150 })}>
          <Plus className="size-4" />
        </DockButton>
        <DockButton label={t("dock.fit")} onClick={() => flow.fitView({ padding: 0.12, duration: 250 })}>
          <Maximize className="size-4" />
        </DockButton>
        <DockButton
          label={allLabels ? t("dock.labelsHover") : t("dock.labelsAll")}
          onClick={() => useViewStore.getState().setLabels(allLabels ? "focus" : "cardinality")}
          active={allLabels}
        >
          <Tags className="size-4" />
        </DockButton>
        <DockButton label={minimap ? t("dock.hideMinimap") : t("dock.showMinimap")} onClick={toggleMinimap} active={minimap}>
          <MapIcon className="size-4" />
        </DockButton>
        <DockButton label={t("dock.history")} onClick={() => useViewStore.getState().setHistoryOpen(!historyOpen)} active={historyOpen}>
          <History className="size-4" />
        </DockButton>
        <Separator orientation="vertical" className="mx-1 h-5!" />
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={showChecks}
              aria-label={t("dock.checks")}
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
            {errors + warnings === 0 ? t("dock.noProblems") : t("dock.problems", { errors, warnings })}
            {issues.length - errors - warnings > 0 && ` · ${t("dock.suggestions", { count: issues.length - errors - warnings })}`}
          </TooltipContent>
        </Tooltip>
      </div>
    </Panel>
  );
}
