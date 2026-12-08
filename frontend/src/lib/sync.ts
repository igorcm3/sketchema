import { api, ApiError } from "@/lib/api";
import { parseTime, type ProjectMeta, projectsRepo, type WireProject } from "@/lib/projects-repo";

export interface SyncResult {
  /** Projects whose local copy changed (pulled from the cloud). */
  pulled: string[];
  pushed: number;
  /** Live projects that moved either way (their versions are synced next). */
  touched: string[];
  /** Live projects in the cloud after syncing. */
  cloudCount: number;
}

const newer = (a: ProjectMeta, b: ProjectMeta) => parseTime(a.updatedAt) > parseTime(b.updatedAt);

async function wireCopy(meta: ProjectMeta): Promise<WireProject> {
  if (meta.deletedAt) return { ...meta, model: "{}" };
  const p = await projectsRepo().get(meta.id);
  return { id: p.id, name: p.name, createdAt: p.createdAt, updatedAt: p.updatedAt, model: JSON.stringify(p.model) };
}

/** Sends one local project (or its tombstone) to the cloud; a newer cloud copy is pulled instead. */
export async function pushProject(token: string, meta: ProjectMeta): Promise<"pushed" | "pulled"> {
  const repo = projectsRepo();
  try {
    await api("PUT", `/api/projects/${meta.id}`, { token, body: await wireCopy(meta) });
    return "pushed";
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      const current = (e.body as { current?: WireProject } | undefined)?.current;
      if (current) await repo.put(current);
      return "pulled";
    }
    throw e;
  }
}

/**
 * Two-way sync between this device and the account: the copy with the later
 * `updatedAt` wins, deletions travel as tombstones.
 */
export async function syncAll(token: string): Promise<SyncResult> {
  const repo = projectsRepo();
  const [remote, local] = await Promise.all([
    api<ProjectMeta[]>("GET", "/api/projects?include=deleted", { token }),
    repo.listAll(),
  ]);
  const localById = new Map(local.map((p) => [p.id, p]));
  const remoteById = new Map(remote.map((p) => [p.id, p]));
  const pulled: string[] = [];
  const touched: string[] = [];
  let pushed = 0;

  for (const r of remote) {
    const l = localById.get(r.id);
    if (l && !newer(r, l)) continue;
    if (!l && r.deletedAt) continue; // never seen here: nothing to delete
    const copy = r.deletedAt ? { ...r, model: "{}" } : await api<WireProject>("GET", `/api/projects/${r.id}`, { token });
    await repo.put(copy);
    pulled.push(r.id);
    if (!r.deletedAt) touched.push(r.id);
  }
  for (const l of local) {
    const r = remoteById.get(l.id);
    if (r && !newer(l, r)) continue;
    if (!r && l.deletedAt) continue; // deleted before it ever reached the cloud
    if ((await pushProject(token, l)) === "pulled") pulled.push(l.id);
    else pushed++;
    if (!l.deletedAt) touched.push(l.id);
  }
  const cloudCount = (await api<ProjectMeta[]>("GET", "/api/projects", { token })).length;
  return { pulled, pushed, touched, cloudCount };
}
