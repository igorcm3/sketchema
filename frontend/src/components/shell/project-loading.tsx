import { Loader2 } from "lucide-react";
import { useT } from "@/i18n";
import { useProjectsStore } from "@/store/projects";

/** Covers the editor, canvas and inspector while another project is opened. */
export function ProjectLoading() {
  const loadingId = useProjectsStore((s) => s.loadingId);
  const name = useProjectsStore((s) => s.metas.find((m) => m.id === s.loadingId)?.name);
  const t = useT();
  if (!loadingId) return null;
  return (
    <div
      className="absolute inset-0 z-40 flex animate-in items-center justify-center bg-background/70 backdrop-blur-[2px] duration-150 fade-in"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 rounded-xl border bg-card px-4 py-2.5 text-sm shadow-lg">
        <Loader2 className="size-4 animate-spin text-primary" />
        <span className="text-muted-foreground">
          {t("loading.opening")} <span className="font-medium text-foreground">{name ?? ""}</span>
        </span>
      </div>
    </div>
  );
}
