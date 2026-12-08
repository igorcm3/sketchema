import { generateDBML, generateDDL, type SchemaModel } from "@sketchema/core";
import { takeActions } from "@/store/history";
import { type Action, action } from "./actions";
import { api } from "./api";
import { parseTime, projectsRepo, type Version } from "./projects-repo";

/** Edits by the same person within this window become one version. */
const MERGE_MS = 60_000;

/** Who is editing: the account name when signed in, the local name otherwise ("" = you). */
let authorOf: () => string = () => "";
export function setAuthorProvider(f: () => string) {
  authorOf = f;
}

/** The latest version per project, so merging does not re-read storage. */
const latest = new Map<string, Version>();

export function parseActions(v: Pick<Version, "actions">): Action[] {
  try {
    const list = JSON.parse(v.actions) as unknown;
    return Array.isArray(list) ? (list as Action[]) : [];
  } catch {
    return [];
  }
}

function snapshot(model: SchemaModel) {
  return { sql: generateDDL(model), dbml: generateDBML(model), model: JSON.stringify(model) };
}

async function latestVersion(projectId: string): Promise<Version | undefined> {
  const cached = latest.get(projectId);
  if (cached) return cached;
  const repo = projectsRepo();
  const [head] = await repo.listVersions(projectId);
  if (!head) return undefined;
  const full = await repo.getVersion(projectId, head.id);
  latest.set(projectId, full);
  return full;
}

/** Collapses runs of the same action (typing, nudging one table) when merging. */
function mergeActions(a: Action[], b: Action[]): Action[] {
  const out = [...a];
  for (const x of b) {
    const last = out.at(-1);
    if (last && last.kind === x.kind && JSON.stringify(last.params ?? {}) === JSON.stringify(x.params ?? {})) continue;
    out.push(x);
  }
  return out.slice(-50);
}

async function store(v: Version) {
  await projectsRepo().putVersion(v);
  latest.set(v.projectId, v);
}

/** Makes sure a project has a first version to compare later edits against. */
export async function ensureBaseline(projectId: string, name: string, model: SchemaModel): Promise<void> {
  try {
    if (await latestVersion(projectId)) return;
    const at = new Date().toISOString();
    await store({
      id: crypto.randomUUID(),
      projectId,
      createdAt: at,
      updatedAt: at,
      author: authorOf(),
      actions: JSON.stringify([action("created", { name })]),
      ...snapshot(model),
    });
  } catch {
    // The timeline is best effort; editing never waits on it.
  }
}

/**
 * Records the state just saved: a new version, or the latest one updated when
 * the same person edited within the last minute.
 */
export async function recordVersion(projectId: string, model: SchemaModel): Promise<void> {
  try {
    const actions = takeActions(projectId);
    const snap = snapshot(model);
    const last = await latestVersion(projectId);
    if (!actions.length && last && last.sql === snap.sql && last.dbml === snap.dbml) return;
    const author = authorOf();
    const now = new Date();
    const lastActions = last ? parseActions(last) : [];
    const isBaseline = lastActions.length === 1 && lastActions[0].kind === "created";
    if (last && !isBaseline && last.author === author && now.getTime() - parseTime(last.updatedAt) < MERGE_MS) {
      await store({ ...last, ...snap, updatedAt: now.toISOString(), actions: JSON.stringify(mergeActions(lastActions, actions)) });
      return;
    }
    const at = now.toISOString();
    await store({
      id: crypto.randomUUID(),
      projectId,
      createdAt: at,
      updatedAt: at,
      author,
      actions: JSON.stringify(actions.length ? actions : [action("edit")]),
      ...snap,
    });
  } catch {
    // Best effort, like the baseline.
  }
}

/** Forgets cached heads (after sync brought versions from other devices). */
export function forgetLatest(projectId?: string) {
  if (projectId) latest.delete(projectId);
  else latest.clear();
}

/** Two-way sync of one project's versions with the cloud; newer copies win. */
export async function syncVersions(token: string, projectId: string): Promise<number> {
  const repo = projectsRepo();
  const [remote, local] = await Promise.all([
    api<Version[]>("GET", `/api/projects/${projectId}/versions`, { token }),
    repo.listVersions(projectId),
  ]);
  const remoteById = new Map(remote.map((v) => [v.id, v]));
  const localById = new Map(local.map((v) => [v.id, v]));
  let pulled = 0;
  for (const l of local) {
    const r = remoteById.get(l.id);
    if (r && parseTime(r.updatedAt) >= parseTime(l.updatedAt)) continue;
    const full = await repo.getVersion(projectId, l.id);
    await api("PUT", `/api/projects/${projectId}/versions/${l.id}`, { token, body: full });
  }
  for (const r of remote) {
    const l = localById.get(r.id);
    if (l && parseTime(l.updatedAt) >= parseTime(r.updatedAt)) continue;
    await repo.putVersion(await api<Version>("GET", `/api/projects/${projectId}/versions/${r.id}`, { token }));
    pulled++;
  }
  if (pulled) forgetLatest(projectId);
  return pulled;
}
