import type { Dialect } from "@sketchema/core";
import { Check, ChevronDown, Database, Monitor, Moon, Sun } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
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
import { cn } from "@/lib/utils";
import { useSchemaStore } from "@/store/schema";
import { type ThemePref, useThemeStore } from "@/store/theme";

export const DIALECTS: { id: Dialect; label: string }[] = [
  { id: "postgres", label: "PostgreSQL" },
  { id: "mysql", label: "MySQL" },
  { id: "sqlite", label: "SQLite" },
];

const THEMES: { id: ThemePref; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

/** Inside the Wails window on macOS the traffic lights sit over the top-left corner. */
const isDesktopMac =
  typeof window !== "undefined" && "runtime" in window && navigator.userAgent.includes("Mac");

export function TopBar({ resolvedTheme }: { resolvedTheme: "light" | "dark" }) {
  const dialect = useSchemaStore((s) => s.model.dialect);
  const setDialect = useSchemaStore((s) => s.setDialect);
  const { pref, setPref } = useThemeStore();
  const ThemeIcon = resolvedTheme === "dark" ? Moon : Sun;

  return (
    <header
      className={cn(
        "app-drag flex h-12 shrink-0 items-center gap-3 border-b bg-sidebar px-3",
        isDesktopMac && "pl-20",
      )}
    >
      <Logo />
      <Separator orientation="vertical" className="h-5!" />
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate text-sm font-medium">Project tracker</span>
        <Badge variant="secondary" className="font-normal">
          Demo
        </Badge>
      </div>

      <div className="app-no-drag ml-auto flex items-center gap-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-2">
              <Database className="size-3.5 text-primary" />
              {DIALECTS.find((d) => d.id === dialect)?.label}
              <ChevronDown className="size-3.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>Target dialect</DropdownMenuLabel>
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
                <Button variant="ghost" size="icon-sm" aria-label="Theme">
                  <ThemeIcon className="size-4" />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>Theme</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="w-36">
            {THEMES.map((t) => (
              <DropdownMenuItem key={t.id} onSelect={() => setPref(t.id)}>
                <t.icon className="size-3.5" />
                {t.label}
                {t.id === pref && <Check className="ml-auto size-3.5" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
