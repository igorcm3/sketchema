import { useSchemaStore } from "@/store/schema";
import { DIALECTS } from "./top-bar";

export function StatusBar() {
  const model = useSchemaStore((s) => s.model);
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t bg-sidebar px-3 text-[11px] text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-emerald-500" />
        Offline-ready
      </span>
      <span>{model.tables.length} tables</span>
      <span>{model.refs.length} relations</span>
      <span>{DIALECTS.find((d) => d.id === model.dialect)?.label}</span>
      <span className="ml-auto font-mono">v0.0.0 · preview</span>
    </footer>
  );
}
