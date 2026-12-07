import { emptySchema, type SchemaModel } from "@sketchema/core";
import { create } from "zustand";
import { demoSchema } from "@/demo/schema";
import { type ProjectMeta, projectsRepo } from "@/lib/projects-repo";
import { useSchemaStore } from "./schema";

export type SaveState = "idle" | "saving" | "saved" | "error";

const SAVE_DELAY_MS = 600;

/**
 * Open projects shown as tabs. The active project's model lives in the schema
 * store; edits there are saved back here after a short pause.
 */
interface ProjectsState {
  ready: boolean;
  metas: ProjectMeta[];
  openIds: string[];
  activeId: string | null;
  saveState: SaveState;
  error: string | null;
  init: () => Promise<void>;
  activate: (id: string) => Promise<void>;
  newProject: () => Promise<void>;
  closeTab: (id: string) => Promise<void>;
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** Writes pending edits of the active project now. */
  flush: () => Promise<void>;
}

// Autosave bookkeeping, outside React state: the model we loaded (not an edit),
// and a pending save timer.
let loadedModel: SchemaModel | null = null;
let dirty = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let initializing: Promise<void> | undefined;

function untitledName(metas: ProjectMeta[]): string {
  const names = new Set(metas.map((m) => m.name));
  if (!names.has("Untitled")) return "Untitled";
  let i = 2;
  while (names.has(`Untitled ${i}`)) i++;
  return `Untitled ${i}`;
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export const useProjectsStore = create<ProjectsState>()((set, get) => {
  const repo = projectsRepo();

  const persistWorkspace = () => {
    const { openIds, activeId } = get();
    repo.setWorkspace({ openIds, activeId: activeId ?? "" }).catch(() => {});
  };

  const load = async (id: string) => {
    const p = await repo.get(id);
    loadedModel = p.model;
    dirty = false;
    useSchemaStore.getState().loadModel(p.model);
  };

  const initialize = async () => {
    try {
      let metas = await repo.list();
      if (metas.length === 0) {
        // First run: start with the demo so the canvas is not empty.
        await repo.create("Project tracker", demoSchema);
        metas = await repo.list();
      }
      const ws = await repo.getWorkspace();
      const known = new Set(metas.map((m) => m.id));
      let openIds = ws.openIds.filter((id) => known.has(id));
      if (openIds.length === 0) openIds = [metas[0].id];
      const activeId = openIds.includes(ws.activeId) ? ws.activeId : openIds[0];
      await load(activeId);
      set({ metas, openIds, activeId, ready: true, error: null });
      persistWorkspace();
    } catch (err) {
      set({ ready: true, error: message(err), saveState: "error" });
    }
  };

  return {
    ready: false,
    metas: [],
    openIds: [],
    activeId: null,
    saveState: "idle",
    error: null,

    init: () => (initializing ??= initialize()),

    flush: async () => {
      clearTimeout(timer);
      const { activeId } = get();
      if (!dirty || !activeId) return;
      dirty = false;
      const model = useSchemaStore.getState().model;
      set({ saveState: "saving" });
      try {
        await repo.save(activeId, model);
        const now = new Date().toISOString();
        set((s) => ({
          saveState: "saved",
          error: null,
          metas: s.metas.map((m) =>
            m.id === activeId ? { ...m, updatedAt: now } : m,
          ),
        }));
      } catch (err) {
        dirty = true;
        set({ saveState: "error", error: message(err) });
      }
    },

    activate: async (id) => {
      if (get().activeId === id) return;
      await get().flush();
      await load(id);
      set((s) => ({
        activeId: id,
        openIds: s.openIds.includes(id) ? s.openIds : [...s.openIds, id],
        saveState: "idle",
      }));
      persistWorkspace();
    },

    newProject: async () => {
      await get().flush();
      const model = emptySchema(useSchemaStore.getState().model.dialect);
      const meta = await repo.create(untitledName(get().metas), model);
      loadedModel = model;
      dirty = false;
      useSchemaStore.getState().loadModel(model);
      set((s) => ({
        metas: [meta, ...s.metas],
        openIds: [...s.openIds, meta.id],
        activeId: meta.id,
        saveState: "idle",
      }));
      persistWorkspace();
    },

    closeTab: async (id) => {
      const { openIds, activeId } = get();
      const idx = openIds.indexOf(id);
      if (idx < 0) return;
      const rest = openIds.filter((o) => o !== id);
      if (id === activeId) {
        await get().flush();
        const next = rest[Math.min(idx, rest.length - 1)] ?? null;
        if (next) await load(next);
        else {
          loadedModel = null;
          useSchemaStore.getState().loadModel(emptySchema());
        }
        set({ openIds: rest, activeId: next, saveState: "idle" });
      } else {
        set({ openIds: rest });
      }
      persistWorkspace();
    },

    rename: async (id, name) => {
      const clean = name.trim();
      if (!clean) return;
      await repo.rename(id, clean);
      const now = new Date().toISOString();
      set((s) => ({
        metas: s.metas.map((m) =>
          m.id === id ? { ...m, name: clean.slice(0, 120), updatedAt: now } : m,
        ),
      }));
    },

    remove: async (id) => {
      if (get().openIds.includes(id)) {
        if (get().activeId === id) {
          clearTimeout(timer);
          dirty = false;
        }
        await get().closeTab(id);
      }
      await repo.remove(id);
      set((s) => ({ metas: s.metas.filter((m) => m.id !== id) }));
    },
  };
});

// Save edits of the active project after a short pause.
useSchemaStore.subscribe((state, prev) => {
  if (state.model === prev.model || state.model === loadedModel) return;
  if (!useProjectsStore.getState().activeId) return;
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(
    () => void useProjectsStore.getState().flush(),
    SAVE_DELAY_MS,
  );
});

// Best effort when the window goes away or is hidden.
if (typeof window !== "undefined") {
  const flushNow = () => void useProjectsStore.getState().flush();
  window.addEventListener("beforeunload", flushNow);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushNow();
  });
}
