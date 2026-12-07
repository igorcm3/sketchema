import { cn } from "@/lib/utils";
import { type SaveState, useProjectsStore } from "@/store/projects";
import { useSchemaStore } from "@/store/schema";
import { DIALECTS } from "./top-bar";

const SAVE_LABEL: Record<SaveState, { text: string; dot: string }> = {
  idle: { text: "Saved locally", dot: "bg-emerald-500" },
  saved: { text: "Saved locally", dot: "bg-emerald-500" },
  saving: { text: "Saving…", dot: "bg-amber-500 animate-pulse" },
  error: { text: "Not saved", dot: "bg-destructive" },
};

export function StatusBar() {
  const model = useSchemaStore((s) => s.model);
  const saveState = useProjectsStore((s) => s.saveState);
  const error = useProjectsStore((s) => s.error);
  const save = SAVE_LABEL[saveState];
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t bg-sidebar px-3 text-[11px] text-muted-foreground">
      <span className="flex items-center gap-1.5" title={error ?? undefined} data-save-state={saveState}>
        <span className={cn("size-1.5 rounded-full", save.dot)} />
        {save.text}
      </span>
      <span>{model.tables.length} tables</span>
      <span>{model.refs.length} relations</span>
      <span>{DIALECTS.find((d) => d.id === model.dialect)?.label}</span>
      <span className="ml-auto font-mono">v0.0.0 · preview</span>
    </footer>
  );
}
