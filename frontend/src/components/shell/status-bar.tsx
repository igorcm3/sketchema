import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { type SaveState, useProjectsStore } from "@/store/projects";
import { useSchemaStore } from "@/store/schema";
import { DIALECTS } from "./top-bar";

const SAVE_LABEL: Record<SaveState, { text: "status.saved" | "status.saving" | "status.notSaved"; dot: string }> = {
  idle: { text: "status.saved", dot: "bg-emerald-500" },
  saved: { text: "status.saved", dot: "bg-emerald-500" },
  saving: { text: "status.saving", dot: "bg-amber-500 animate-pulse" },
  error: { text: "status.notSaved", dot: "bg-destructive" },
};

export function StatusBar() {
  const t = useT();
  const model = useSchemaStore((s) => s.model);
  const saveState = useProjectsStore((s) => s.saveState);
  const error = useProjectsStore((s) => s.error);
  const save = SAVE_LABEL[saveState];
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t bg-sidebar px-3 text-[11px] text-muted-foreground">
      <span className="flex items-center gap-1.5" title={error ?? undefined} data-save-state={saveState}>
        <span className={cn("size-1.5 rounded-full", save.dot)} />
        {t(save.text)}
      </span>
      <span>{t("status.tables", { count: model.tables.length })}</span>
      <span>{t("status.relations", { count: model.refs.length })}</span>
      <span>{DIALECTS.find((d) => d.id === model.dialect)?.label}</span>
      <span className="ml-auto font-mono">v0.0.0 · preview</span>
    </footer>
  );
}
