import { type Issue, type QuickFix, quickFixes, type SchemaModel } from "@sketchema/core";
import { Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { type MessageKey, type Params, t as translate, useT } from "@/i18n";
import { action } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { useSchemaStore } from "@/store/schema";
import { toast } from "@/store/toast";

type T = (key: MessageKey, params?: Params) => string;

/** A lint issue's message in the interface language. */
export function issueMessage(issue: Issue, t: T = translate): string {
  const text = t(`lint.${issue.rule}` as MessageKey, issue.params);
  return text === `lint.${issue.rule}` ? issue.message : text;
}

/** A quick fix's label in the interface language. */
export function fixLabel(fix: QuickFix, t: T = translate): string {
  const text = t(`fix.${fix.id}` as MessageKey, fix.params);
  return text === `fix.${fix.id}` ? fix.label : text;
}

/** Applies a fix as one undoable step; the issue (and the check count) goes away. */
export function applyFix(fix: QuickFix, model: SchemaModel = useSchemaStore.getState().model) {
  const store = useSchemaStore.getState();
  try {
    store.commit(fix.apply(model), action("quick-fix", { fix: fix.id, ...fix.params }));
    toast(fixLabel(fix));
  } catch (e) {
    toast(e instanceof Error ? e.message : String(e), "error");
  }
}

/** VS Code style light bulb next to a check: one click applies the fix (or picks one when there are several). */
export function QuickFixButton({ issue, className }: { issue: Issue; className?: string }) {
  const t = useT();
  const model = useSchemaStore((s) => s.model);
  const fixes = quickFixes(model, issue);
  if (!fixes.length) return null;
  const trigger = (
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={fixes.length === 1 ? fixLabel(fixes[0], t) : t("fix.menu")}
      className={cn("size-5 shrink-0 text-brand-amber hover:bg-brand-amber/15 hover:text-brand-amber", className)}
      onClick={fixes.length === 1 ? (e) => (e.stopPropagation(), applyFix(fixes[0], model)) : (e) => e.stopPropagation()}
    >
      <Lightbulb className="size-3.5" />
    </Button>
  );
  if (fixes.length === 1) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{trigger}</TooltipTrigger>
        <TooltipContent side="left">{fixLabel(fixes[0], t)}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("fix.menu")}</DropdownMenuLabel>
        {fixes.map((f) => (
          <DropdownMenuItem key={f.id} onSelect={() => applyFix(f, model)}>
            <Lightbulb className="text-brand-amber" />
            {fixLabel(f, t)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
