import { Menu, PanelLeftClose, PanelRightClose } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { useLayoutStore } from "@/store/layout";

/**
 * Fixed buttons at the left and right edges, just under the title bar, that
 * show or hide the side panels. They sit over the panel headers when the
 * panels are open and over the canvas when closed.
 */
export function PanelToggle({ side }: { side: "left" | "right" }) {
  const open = useLayoutStore((s) => (side === "left" ? s.leftOpen : s.rightOpen));
  const toggle = useLayoutStore((s) => (side === "left" ? s.toggleLeft : s.toggleRight));
  const t = useT();
  const label = t(side === "left" ? (open ? "panel.hideSql" : "panel.showSql") : open ? "panel.hideInspector" : "panel.showInspector");
  const shortcut = side === "left" ? "⌘B" : "⌥⌘B";
  const CloseIcon = side === "left" ? PanelLeftClose : PanelRightClose;
  const Icon = open ? CloseIcon : Menu;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant={open ? "ghost" : "outline"}
          size="icon-sm"
          onClick={toggle}
          aria-pressed={open}
          aria-label={label}
          data-panel-toggle={side}
          className={cn(
            "absolute top-1.5 z-30 text-muted-foreground hover:text-foreground",
            side === "left" ? "left-1.5" : "right-1.5",
            !open && "bg-card shadow-sm",
          )}
        >
          <Icon className="size-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side={side === "left" ? "right" : "left"}>
        {label} ({shortcut})
      </TooltipContent>
    </Tooltip>
  );
}
