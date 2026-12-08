import { FolderOpen, Plus } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import { timeAgo } from "@/lib/time";
import { useProjectsStore } from "@/store/projects";

/** Shown when every project tab is closed. */
export function NoProject() {
  const metas = useProjectsStore((s) => s.metas);
  const { newProject, activate } = useProjectsStore.getState();
  const t = useT();
  return (
    <div className="flex flex-1 items-center justify-center bg-background p-8">
      <div className="w-full max-w-sm space-y-6 text-center">
        <LogoMark className="mx-auto size-12" />
        <div className="space-y-1">
          <h1 className="text-base font-semibold">{t("empty.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("empty.body")}</p>
        </div>
        <Button onClick={() => void newProject()}>
          <Plus className="size-4" />
          {t("tabs.new")}
        </Button>
        {metas.length > 0 && (
          <div className="space-y-1 text-left">
            <h2 className="px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{t("empty.recent")}</h2>
            {metas.slice(0, 6).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => void activate(m.id)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-muted"
              >
                <FolderOpen className="size-3.5 text-muted-foreground" />
                <span className="truncate">{m.name}</span>
                <span className="ml-auto text-[11px] text-muted-foreground">
                  {timeAgo(m.updatedAt)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
