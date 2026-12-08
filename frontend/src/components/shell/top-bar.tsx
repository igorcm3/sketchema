import type { Dialect } from "@sketchema/core";
import { Check, ChevronDown, Database, Monitor, Moon, Sun } from "lucide-react";
import type { MouseEvent } from "react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { useSchemaStore } from "@/store/schema";
import { type ThemePref, useThemeStore } from "@/store/theme";
import { AccountMenu } from "./account-menu";
import { ExportMenu } from "./export-menu";
import { ProjectTabs } from "./project-tabs";

export const DIALECTS: { id: Dialect; label: string }[] = [
  { id: "postgres", label: "PostgreSQL" },
  { id: "mysql", label: "MySQL" },
  { id: "sqlite", label: "SQLite" },
];

const THEMES: { id: ThemePref; label: "theme.light" | "theme.dark" | "theme.system"; icon: typeof Sun }[] = [
  { id: "light", label: "theme.light", icon: Sun },
  { id: "dark", label: "theme.dark", icon: Moon },
  { id: "system", label: "theme.system", icon: Monitor },
];

/** Inside the Wails window on macOS the traffic lights sit over the top-left corner. */
const isDesktop = typeof window !== "undefined" && "runtime" in window;
const isDesktopMac = isDesktop && navigator.userAgent.includes("Mac");

/** Double-clicking empty title bar space maximizes or restores the window, like native apps. */
function onTitleBarDoubleClick(e: MouseEvent<HTMLElement>) {
  if (!isDesktop) return;
  if ((e.target as HTMLElement).closest("button, input, a, [role=tab], [role=menu], [role=dialog], .app-no-drag")) return;
  (window as unknown as { runtime: { WindowToggleMaximise(): void } }).runtime.WindowToggleMaximise();
}

export function TopBar({ resolvedTheme }: { resolvedTheme: "light" | "dark" }) {
  const tr = useT();
  const dialect = useSchemaStore((s) => s.model.dialect);
  const setDialect = useSchemaStore((s) => s.setDialect);
  const { pref, setPref } = useThemeStore();
  const ThemeIcon = resolvedTheme === "dark" ? Moon : Sun;

  return (
    <header
      onDoubleClick={onTitleBarDoubleClick}
      className={cn(
        "app-drag flex h-12 shrink-0 items-center gap-3 border-b bg-sidebar px-3",
        // Clear the macOS traffic lights (they end around x=78) with breathing room.
        isDesktopMac && "pl-[96px]",
      )}
    >
      <Logo />
      <Separator orientation="vertical" className="h-5!" />
      <ProjectTabs />

      <div className="app-no-drag ml-auto flex shrink-0 items-center gap-1.5 pl-3">
        <ExportMenu />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-2">
              <Database className="size-3.5 text-primary" />
              {DIALECTS.find((d) => d.id === dialect)?.label}
              <ChevronDown className="size-3.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>{tr("topbar.dialect")}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {DIALECTS.map((d) => (
              <DropdownMenuItem key={d.id} onSelect={() => setDialect(d.id)}>
                {d.label}
                {d.id === dialect && <Check className="ml-auto size-3.5" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={tr("topbar.theme")}>
                  <ThemeIcon className="size-4" />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>{tr("topbar.theme")}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="w-36">
            {THEMES.map((t) => (
              <DropdownMenuItem key={t.id} onSelect={() => setPref(t.id)}>
                <t.icon className="size-3.5" />
                {tr(t.label)}
                {t.id === pref && <Check className="ml-auto size-3.5" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <AccountMenu />
      </div>
    </header>
  );
}
