import type { SchemaModel } from "@sketchema/core";

export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  /** Set on tombstones: deleted projects are remembered so the deletion syncs. */
  deletedAt?: string;
}

/** A project as it travels between devices: the model stays serialized. */
export interface WireProject extends ProjectMeta {
  model: string;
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
  /** Live projects and tombstones, for sync. */
  listAll(): Promise<ProjectMeta[]>;
  /** Stores a copy from the cloud if it is newer than the local one; returns what is stored now. */
  put(p: WireProject): Promise<ProjectMeta>;
  /** Small local settings (cloud session, preferences that belong to this device). */
  getSetting(key: string): Promise<string>;
  setSetting(key: string, value: string): Promise<void>;
  /** Where data is kept, for the settings screen. */
  location(): Promise<string>;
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
  ListAllProjects(): Promise<ProjectMeta[] | null>;
  PutProject(p: WireProject): Promise<ProjectMeta>;
  GetSetting(key: string): Promise<string>;
  SetSetting(key: string, value: string): Promise<void>;
  DataPath(): Promise<string>;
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
    listAll: async () => (await app.ListAllProjects()) ?? [],
    put: (p) => app.PutProject(p),
    getSetting: (key) => app.GetSetting(key),
    setSetting: (key, value) => app.SetSetting(key, value),
    location: () => app.DataPath(),
  };
}

/** Milliseconds since epoch for an RFC 3339 timestamp with any number of fraction digits. */
export function parseTime(iso: string): number {
  return Date.parse(iso.replace(/(\.\d{3})\d+/, "$1"));
}

const LS_KEY = "sketchema-projects";
const LS_WS = "sketchema-workspace";
const LS_SETTINGS = "sketchema-settings";

type Stored = Project & { deletedAt?: string };

function localRepo(): ProjectsRepo {
  const read = (): Record<string, Stored> => JSON.parse(localStorage.getItem(LS_KEY) ?? "{}");
  const write = (all: Record<string, Stored>) => localStorage.setItem(LS_KEY, JSON.stringify(all));
  const now = () => new Date().toISOString();
  const must = (all: Record<string, Stored>, id: string) => {
    const p = all[id];
    if (!p || p.deletedAt) throw new Error("project not found");
    return p;
  };
  const meta = ({ model: _m, ...m }: Stored): ProjectMeta => m;
  const settings = (): Record<string, string> => JSON.parse(localStorage.getItem(LS_SETTINGS) ?? "{}");
  const cleanName = (name: string) => {
    const n = name.trim().slice(0, 120);
    if (!n) throw new Error("project name is empty");
    return n;
  };
  return {
    list: async () =>
      Object.values(read())
        .filter((p) => !p.deletedAt)
        .map(meta)
        .sort((a, b) => parseTime(b.updatedAt) - parseTime(a.updatedAt)),
    listAll: async () => Object.values(read()).map(meta),
    get: async (id) => structuredClone(must(read(), id)),
    create: async (name, model) => {
      const all = read();
      const t = now();
      const p: Project = { id: crypto.randomUUID(), name: cleanName(name), createdAt: t, updatedAt: t, model };
      all[p.id] = p;
      write(all);
      return meta(p);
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
      const t = now();
      Object.assign(must(all, id), { model: {}, deletedAt: t, updatedAt: t });
      write(all);
    },
    put: async (p) => {
      const all = read();
      const cur = all[p.id];
      if (cur && parseTime(cur.updatedAt) >= parseTime(p.updatedAt)) return meta(cur);
      const { model, ...m } = p;
      all[p.id] = { ...m, model: p.deletedAt ? ({} as SchemaModel) : (JSON.parse(model) as SchemaModel) };
      write(all);
      return meta(all[p.id]);
    },
    getSetting: async (key) => settings()[key] ?? "",
    setSetting: async (key, value) => {
      const all = settings();
      if (value) all[key] = value;
      else delete all[key];
      localStorage.setItem(LS_SETTINGS, JSON.stringify(all));
    },
    location: async () => "This browser (local storage)",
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
