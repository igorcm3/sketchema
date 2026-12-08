import { useEffect } from "react";
import { usePanelRef } from "react-resizable-panels";
import { ErdCanvas } from "@/components/erd/erd-canvas";
import { Inspector } from "@/components/shell/inspector";
import { PanelToggle } from "@/components/shell/panel-toggle";
import { NoProject } from "@/components/shell/no-project";
import { SqlPanel } from "@/components/shell/sql-panel";
import { StatusBar } from "@/components/shell/status-bar";
import { ProjectLoading } from "@/components/shell/project-loading";
import { SettingsDialog } from "@/components/shell/settings-dialog";
import { Toaster } from "@/components/shell/toaster";
import { TopBar } from "@/components/shell/top-bar";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useLayoutStore } from "@/store/layout";
import { useAccountStore } from "@/store/account";
import { useProjectsStore } from "@/store/projects";
import { useSettingsDialog } from "@/store/settings-dialog";
import { useSchemaStore } from "@/store/schema";
import { useResolvedTheme } from "@/store/theme";

/** Keeps a collapsible panel in step with an open/closed flag in the layout store. */
function usePanelSync(open: boolean, setOpen: (v: boolean) => void) {
  const ref = usePanelRef();
  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    if (open && panel.isCollapsed()) panel.expand();
    if (!open && !panel.isCollapsed()) panel.collapse();
  }, [open, ref]);
  const onResize = (size: { asPercentage: number }) => {
    const nowOpen = size.asPercentage > 0;
    if (nowOpen !== open) setOpen(nowOpen);
  };
  return { ref, onResize };
}

export default function App() {
  const theme = useResolvedTheme();
  const { leftOpen, rightOpen, setLeftOpen, setRightOpen, toggleLeft, toggleRight } = useLayoutStore();
  const left = usePanelSync(leftOpen, setLeftOpen);
  const right = usePanelSync(rightOpen, setRightOpen);
  const selectedTableId = useSchemaStore((s) => s.selectedTableId);
  const ready = useProjectsStore((s) => s.ready);
  const activeId = useProjectsStore((s) => s.activeId);

  useEffect(() => {
    void useProjectsStore.getState().init().then(() => useAccountStore.getState().init());
  }, []);

  // Selecting a table always reveals the inspector.
  useEffect(() => {
    if (selectedTableId) setRightOpen(true);
  }, [selectedTableId, setRightOpen]);

  // ⌘B toggles the SQL panel, ⌥⌘B the inspector (Ctrl on Windows/Linux).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault();
        useSettingsDialog.getState().show("preferences");
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.code !== "KeyB") return;
      e.preventDefault();
      if (e.altKey) toggleRight();
      else toggleLeft();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleLeft, toggleRight]);

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
        <TopBar resolvedTheme={theme} />
        <div className="relative flex min-h-0 flex-1">
          {!ready ? null : !activeId ? (
            <NoProject />
          ) : (
            <>
              <PanelToggle side="left" />
              <PanelToggle side="right" />
              <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
                <ResizablePanel
                  id="sql"
                  panelRef={left.ref}
                  onResize={left.onResize}
                  defaultSize="27"
                  minSize="18"
                  collapsible
                  collapsedSize="0"
                >
                  <SqlPanel key={activeId} />
                </ResizablePanel>
                <ResizableHandle />
                <ResizablePanel id="canvas" defaultSize="53" minSize="30">
                  <ErdCanvas key={activeId} theme={theme} />
                </ResizablePanel>
                <ResizableHandle />
                <ResizablePanel
                  id="inspector"
                  panelRef={right.ref}
                  onResize={right.onResize}
                  defaultSize="20"
                  minSize="15"
                  collapsible
                  collapsedSize="0"
                >
                  <Inspector />
                </ResizablePanel>
              </ResizablePanelGroup>
              <ProjectLoading />
            </>
          )}
        </div>
        <StatusBar />
        <Toaster />
        <SettingsDialog />
      </div>
    </TooltipProvider>
  );
}
