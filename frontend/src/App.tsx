import { ErdCanvas } from "@/components/erd/erd-canvas";
import { Inspector } from "@/components/shell/inspector";
import { SqlPanel } from "@/components/shell/sql-panel";
import { StatusBar } from "@/components/shell/status-bar";
import { TopBar } from "@/components/shell/top-bar";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useResolvedTheme } from "@/store/theme";

export default function App() {
  const theme = useResolvedTheme();
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
        <TopBar resolvedTheme={theme} />
        <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
          <ResizablePanel defaultSize="27" minSize="18">
            <SqlPanel />
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel defaultSize="53" minSize="30">
            <ErdCanvas theme={theme} />
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel defaultSize="20" minSize="15">
            <Inspector />
          </ResizablePanel>
        </ResizablePanelGroup>
        <StatusBar />
      </div>
    </TooltipProvider>
  );
}
