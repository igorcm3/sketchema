import { Check, FolderOpen, Pencil, Plus, Trash2, X } from "lucide-react";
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
import type { ProjectMeta } from "@/lib/projects-repo";
import { cn } from "@/lib/utils";
import { useProjectsStore } from "@/store/projects";

/** One tab per open project. Double-click a tab to rename it. */
export function ProjectTabs() {
  const metas = useProjectsStore((s) => s.metas);
  const openIds = useProjectsStore((s) => s.openIds);
  const activeId = useProjectsStore((s) => s.activeId);
  const { activate, newProject, closeTab } = useProjectsStore.getState();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ProjectMeta | null>(null);
  const byId = new Map(metas.map((m) => [m.id, m]));
  const open = openIds.map((id) => byId.get(id)).filter((m): m is ProjectMeta => !!m);

  return (
    <div className="flex min-w-0 items-center gap-1">
      <div role="tablist" aria-label="Projects" className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto">
        {open.map((p) => (
          <ProjectTab
            key={p.id}
            project={p}
            active={p.id === activeId}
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
            aria-label="New project"
          >
            <Plus className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>New project</TooltipContent>
      </Tooltip>
      <AllProjectsMenu onDelete={setDeleting} />
      <DeleteProjectDialog project={deleting} onOpenChange={(o) => !o && setDeleting(null)} />
    </div>
  );
}

function ProjectTab({
  project,
  active,
  renaming,
  onActivate,
  onStartRename,
  onEndRename,
  onClose,
  onDelete,
}: {
  project: ProjectMeta;
  active: boolean;
  renaming: boolean;
  onActivate: () => void;
  onStartRename: () => void;
  onEndRename: () => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          role="tab"
          aria-selected={active}
          data-project-id={project.id}
          title={project.name}
          onMouseDown={(e) => e.button === 1 && (e.preventDefault(), onClose())}
          onClick={onActivate}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onStartRename();
          }}
          className={cn(
            "app-no-drag group relative flex h-7 max-w-[200px] shrink-0 cursor-default items-center gap-1.5 rounded-md pr-1 pl-2.5 text-[13px] transition-colors select-none",
            active
              ? "bg-background text-foreground shadow-xs ring-1 ring-border"
              : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
          )}
        >
          {renaming ? (
            <RenameInput project={project} onDone={onEndRename} />
          ) : (
            <span className="truncate">{project.name}</span>
          )}
          <button
            type="button"
            aria-label={`Close ${project.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className={cn(
              "flex size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground",
              active ? "opacity-100" : "opacity-0 group-hover:opacity-100",
            )}
          >
            <X className="size-3" />
          </button>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-44">
        <ContextMenuItem onSelect={onStartRename}>
          <Pencil className="size-3.5" />
          Rename
        </ContextMenuItem>
        <ContextMenuItem onSelect={onClose}>
          <X className="size-3.5" />
          Close tab
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 className="size-3.5" />
          Delete project…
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
      aria-label="Project name"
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
            <Button variant="ghost" size="icon-xs" className="app-no-drag shrink-0 text-muted-foreground" aria-label="All projects">
              <FolderOpen className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>All projects</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Projects on this computer</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="max-h-72 overflow-y-auto">
          {metas.map((m) => (
            <DropdownMenuItem key={m.id} onSelect={() => void activate(m.id)} className="group">
              <span className="truncate">{m.name}</span>
              {openIds.includes(m.id) && <Check className="size-3.5 text-muted-foreground" />}
              <button
                type="button"
                aria-label={`Delete ${m.name}`}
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
          <DialogTitle>Delete “{project?.name}”?</DialogTitle>
          <DialogDescription>
            The project and its diagram are removed from this computer. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              if (project) await remove(project.id);
              onOpenChange(false);
            }}
          >
            Delete project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
