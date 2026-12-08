import { TABLE_PALETTE } from "@sketchema/core";
import { Check, FolderOpen, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { t } from "@/i18n";
import type { ProjectMeta } from "@/lib/projects-repo";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import { useProjectsStore } from "@/store/projects";

/** A stable accent per project, so tabs are told apart at a glance. */
export function projectColor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TABLE_PALETTE[h % TABLE_PALETTE.length];
}

/** One tab per open project. Double-click a tab to rename it. */
export function ProjectTabs() {
  const metas = useProjectsStore((s) => s.metas);
  const openIds = useProjectsStore((s) => s.openIds);
  const activeId = useProjectsStore((s) => s.activeId);
  const loadingId = useProjectsStore((s) => s.loadingId);
  const { activate, newProject, closeTab } = useProjectsStore.getState();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ProjectMeta | null>(null);
  const byId = new Map(metas.map((m) => [m.id, m]));
  const open = openIds.map((id) => byId.get(id)).filter((m): m is ProjectMeta => !!m);

  return (
    <div className="flex min-w-0 items-center gap-1">
      <div role="tablist" aria-label={t("tabs.projects")} className="no-scrollbar flex min-w-0 items-center gap-0.5 overflow-x-auto py-1">
        {open.map((p) => (
          <ProjectTab
            key={p.id}
            project={p}
            active={loadingId ? p.id === loadingId : p.id === activeId}
            loading={p.id === loadingId}
            renaming={renaming === p.id}
            onActivate={() => void activate(p.id)}
            onStartRename={() => setRenaming(p.id)}
            onEndRename={() => setRenaming(null)}
            onClose={() => void closeTab(p.id)}
            onDelete={() => setDeleting(p)}
          />
        ))}
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            className="app-no-drag shrink-0 text-muted-foreground"
            onClick={() => void newProject()}
            aria-label={t("tabs.new")}
          >
            <Plus className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t("tabs.new")}</TooltipContent>
      </Tooltip>
      <AllProjectsMenu onDelete={setDeleting} />
      <DeleteProjectDialog project={deleting} onOpenChange={(o) => !o && setDeleting(null)} />
    </div>
  );
}

function ProjectTab({
  project,
  active,
  loading,
  renaming,
  onActivate,
  onStartRename,
  onEndRename,
  onClose,
  onDelete,
}: {
  project: ProjectMeta;
  active: boolean;
  loading: boolean;
  renaming: boolean;
  onActivate: () => void;
  onStartRename: () => void;
  onEndRename: () => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  return (
    <ContextMenu>
      <Tooltip delayDuration={700}>
        <ContextMenuTrigger asChild>
          <TooltipTrigger asChild>
            <div
              role="tab"
              aria-selected={active}
              aria-busy={loading || undefined}
              data-project-id={project.id}
              onMouseDown={(e) => e.button === 1 && (e.preventDefault(), onClose())}
              onClick={onActivate}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onStartRename();
              }}
              className={cn(
                "app-no-drag group relative flex h-8 max-w-[220px] min-w-[96px] shrink-0 cursor-default items-center gap-2 rounded-lg pr-1 pl-2.5 text-[13px] transition-[background-color,color,box-shadow] duration-150 select-none",
                active
                  ? "bg-background font-medium text-foreground shadow-sm ring-1 ring-border"
                  : "text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground",
              )}
            >
              {loading ? (
                <Loader2 className="size-3 shrink-0 animate-spin text-primary" aria-label={t("loading.opening")} />
              ) : (
                <span
                  className={cn("size-2 shrink-0 rounded-full transition-opacity", !active && "opacity-60 group-hover:opacity-100")}
                  style={{ background: projectColor(project.id) }}
                />
              )}
              {renaming ? (
                <RenameInput project={project} onDone={onEndRename} />
              ) : (
                <span className="min-w-0 flex-1 truncate">{project.name}</span>
              )}
              <button
                type="button"
                aria-label={t("tabs.close", { name: project.name })}
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:bg-muted hover:text-foreground",
                  active ? "opacity-70 hover:opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
                )}
              >
                <X className="size-3" />
              </button>
            </div>
          </TooltipTrigger>
        </ContextMenuTrigger>
        <TooltipContent side="bottom" className="flex flex-col gap-0.5">
          <span className="font-medium">{project.name}</span>
          <span className="opacity-70">{t("tabs.tooltip", { when: timeAgo(project.updatedAt) })}</span>
        </TooltipContent>
      </Tooltip>
      <ContextMenuContent className="w-44">
        <ContextMenuItem onSelect={onStartRename}>
          <Pencil className="size-3.5" />
          {t("tabs.rename")}
        </ContextMenuItem>
        <ContextMenuItem onSelect={onClose}>
          <X className="size-3.5" />
          {t("tabs.closeTab")}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 className="size-3.5" />
          {t("tabs.deleteMenu")}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function RenameInput({ project, onDone }: { project: ProjectMeta; onDone: () => void }) {
  const rename = useProjectsStore((s) => s.rename);
  const [value, setValue] = useState(project.name);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    // Wait a frame so a closing context menu does not steal focus back.
    const id = requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.select();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save && value.trim() && value.trim() !== project.name) void rename(project.id, value);
    onDone();
  };

  return (
    <input
      ref={ref}
      aria-label={t("tabs.name")}
      value={value}
      maxLength={120}
      size={Math.max(6, Math.min(value.length + 1, 24))}
      onChange={(e) => setValue(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          finish(true);
        } else if (e.key === "Escape") {
          finish(false);
        }
      }}
      className="min-w-0 rounded-sm bg-transparent px-0.5 outline-none ring-1 ring-primary"
    />
  );
}

function AllProjectsMenu({ onDelete }: { onDelete: (p: ProjectMeta) => void }) {
  const metas = useProjectsStore((s) => s.metas);
  const openIds = useProjectsStore((s) => s.openIds);
  const activate = useProjectsStore((s) => s.activate);
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-xs" className="app-no-drag shrink-0 text-muted-foreground" aria-label={t("tabs.all")}>
              <FolderOpen className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{t("tabs.all")}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>{t("tabs.onComputer")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="max-h-72 overflow-y-auto">
          {metas.map((m) => (
            <DropdownMenuItem key={m.id} onSelect={() => void activate(m.id)} className="group">
              <span className="size-2 shrink-0 rounded-full" style={{ background: projectColor(m.id) }} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{m.name}</span>
                <span className="text-[11px] text-muted-foreground">{t("tabs.edited", { when: timeAgo(m.updatedAt) })}</span>
              </span>
              {openIds.includes(m.id) && <Check className="size-3.5 text-muted-foreground" />}
              <button
                type="button"
                aria-label={t("tabs.delete", { name: m.name })}
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onDelete(m);
                }}
                className="ml-auto rounded-sm p-0.5 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
              </button>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function DeleteProjectDialog({
  project,
  onOpenChange,
}: {
  project: ProjectMeta | null;
  onOpenChange: (open: boolean) => void;
}) {
  const remove = useProjectsStore((s) => s.remove);
  return (
    <Dialog open={!!project} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("tabs.deleteTitle", { name: project?.name ?? "" })}</DialogTitle>
          <DialogDescription>
            {t("tabs.deleteBody")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              if (project) await remove(project.id);
              onOpenChange(false);
            }}
          >
            {t("tabs.deleteConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
