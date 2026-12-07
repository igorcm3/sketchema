import type { SchemaModel } from "@sketchema/core";

export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project extends ProjectMeta {
  model: SchemaModel;
}

export interface Workspace {
  openIds: string[];
  activeId: string;
}

/**
 * Where projects live. The desktop app stores them in a local SQLite file
 * through Wails bindings; the browser dev server falls back to localStorage.
 * A remote implementation (sharing by UUID, live editing) can slot in later.
 */
export interface ProjectsRepo {
  list(): Promise<ProjectMeta[]>;
  get(id: string): Promise<Project>;
  create(name: string, model: SchemaModel): Promise<ProjectMeta>;
  rename(id: string, name: string): Promise<void>;
  save(id: string, model: SchemaModel): Promise<void>;
  remove(id: string): Promise<void>;
  getWorkspace(): Promise<Workspace>;
  setWorkspace(ws: Workspace): Promise<void>;
}

type WailsApp = {
  ListProjects(): Promise<ProjectMeta[] | null>;
  GetProject(id: string): Promise<ProjectMeta & { model: string }>;
  CreateProject(name: string, model: string): Promise<ProjectMeta>;
  RenameProject(id: string, name: string): Promise<void>;
  SaveProject(id: string, model: string): Promise<void>;
  DeleteProject(id: string): Promise<void>;
  GetWorkspace(): Promise<{ openIds: string[] | null; activeId: string }>;
  SetWorkspace(ws: Workspace): Promise<void>;
};

function wailsApp(): WailsApp | undefined {
  return (window as unknown as { go?: { main?: { App?: WailsApp } } }).go?.main?.App;
}

function wailsRepo(app: WailsApp): ProjectsRepo {
  return {
    list: async () => (await app.ListProjects()) ?? [],
    get: async (id) => {
      const p = await app.GetProject(id);
      return { ...p, model: JSON.parse(p.model) as SchemaModel };
    },
    create: (name, model) => app.CreateProject(name, JSON.stringify(model)),
    rename: (id, name) => app.RenameProject(id, name),
    save: (id, model) => app.SaveProject(id, JSON.stringify(model)),
    remove: (id) => app.DeleteProject(id),
    getWorkspace: async () => {
      const ws = await app.GetWorkspace();
      return { openIds: ws.openIds ?? [], activeId: ws.activeId ?? "" };
    },
    setWorkspace: (ws) => app.SetWorkspace(ws),
  };
}

const LS_KEY = "sketchema-projects";
const LS_WS = "sketchema-workspace";

function localRepo(): ProjectsRepo {
  const read = (): Record<string, Project> => JSON.parse(localStorage.getItem(LS_KEY) ?? "{}");
  const write = (all: Record<string, Project>) => localStorage.setItem(LS_KEY, JSON.stringify(all));
  const now = () => new Date().toISOString();
  const must = (all: Record<string, Project>, id: string) => {
    const p = all[id];
    if (!p) throw new Error("project not found");
    return p;
  };
  const cleanName = (name: string) => {
    const n = name.trim().slice(0, 120);
    if (!n) throw new Error("project name is empty");
    return n;
  };
  return {
    list: async () =>
      Object.values(read())
        .map(({ model: _m, ...meta }) => meta)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    get: async (id) => structuredClone(must(read(), id)),
    create: async (name, model) => {
      const all = read();
      const t = now();
      const p: Project = { id: crypto.randomUUID(), name: cleanName(name), createdAt: t, updatedAt: t, model };
      all[p.id] = p;
      write(all);
      const { model: _m, ...meta } = p;
      return meta;
    },
    rename: async (id, name) => {
      const all = read();
      Object.assign(must(all, id), { name: cleanName(name), updatedAt: now() });
      write(all);
    },
    save: async (id, model) => {
      const all = read();
      Object.assign(must(all, id), { model, updatedAt: now() });
      write(all);
    },
    remove: async (id) => {
      const all = read();
      must(all, id);
      delete all[id];
      write(all);
    },
    getWorkspace: async () => JSON.parse(localStorage.getItem(LS_WS) ?? '{"openIds":[],"activeId":""}'),
    setWorkspace: async (ws) => localStorage.setItem(LS_WS, JSON.stringify(ws)),
  };
}

let repo: ProjectsRepo | undefined;

export function projectsRepo(): ProjectsRepo {
  if (!repo) {
    const app = wailsApp();
    repo = app ? wailsRepo(app) : localRepo();
  }
  return repo;
}
