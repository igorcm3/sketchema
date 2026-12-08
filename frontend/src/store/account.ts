import { create } from "zustand";
import { t } from "@/i18n";
import { api, ApiError, type CloudSession, type CloudUser } from "@/lib/api";
import { onProjectChanged } from "@/lib/events";
import { projectsRepo } from "@/lib/projects-repo";
import { pushProject, syncAll } from "@/lib/sync";
import { setAuthorProvider, syncVersions } from "@/lib/versions";
import { apiBase, usePreferences } from "./preferences";
import { useProjectsStore } from "./projects";
import { toast } from "./toast";

const SESSION_KEY = "cloud.session";
const SYNC_EVERY_MS = 2 * 60 * 1000;
const PUSH_DELAY_MS = 1500;

export type SyncState = "idle" | "syncing" | "synced" | "offline" | "error";

interface StoredSession extends CloudSession {
  /** The server this session belongs to; switching servers signs out. */
  server: string;
}

interface AccountState {
  ready: boolean;
  user: CloudUser | null;
  session: StoredSession | null;
  sync: SyncState;
  syncError: string | null;
  lastSyncAt: string | null;
  cloudCount: number | null;
  init: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateName: (name: string) => Promise<void>;
  syncNow: () => Promise<void>;
}

let pushTimers = new Map<string, ReturnType<typeof setTimeout>>();
let syncing: Promise<void> | null = null;
let initializing: Promise<void> | null = null;

/** A project deleted meanwhile has no versions to sync; anything else is a real error. */
function ignoreMissing(e: unknown) {
  if (!(e instanceof ApiError && e.status === 404)) throw e;
}

export const useAccountStore = create<AccountState>()((set, get) => {
  const repo = () => projectsRepo();

  const save = async (s: StoredSession | null) => {
    await repo().setSetting(SESSION_KEY, s ? JSON.stringify(s) : "");
  };

  /** The session ended on the server (expired, revoked): forget it locally. */
  const expire = async () => {
    await save(null);
    set({ user: null, session: null, sync: "idle", cloudCount: null });
    toast(t("account.sessionEnded"), "error");
  };

  const handle = async (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) return expire();
    if (e instanceof ApiError && e.offline) return set({ sync: "offline", syncError: e.message });
    set({ sync: "error", syncError: e instanceof Error ? e.message : String(e) });
  };

  const start = async (session: CloudSession) => {
    const stored = { ...session, server: apiBase() };
    await save(stored);
    set({ user: session.user, session: stored, syncError: null });
    await get().syncNow();
  };

  return {
    ready: false,
    user: null,
    session: null,
    sync: "idle",
    syncError: null,
    lastSyncAt: null,
    cloudCount: null,

    init: () =>
      (initializing ??= (async () => {
        try {
          const raw = await repo().getSetting(SESSION_KEY);
          const stored = raw ? (JSON.parse(raw) as StoredSession) : null;
          if (stored && stored.server === apiBase() && Date.parse(stored.expiresAt) > Date.now()) {
            set({ user: stored.user, session: stored });
            void get().syncNow();
          } else if (stored) await save(null);
        } catch {
          /* corrupt setting: start signed out */
        }
        set({ ready: true });
      })()),

    signIn: async (email, password) => {
      await start(await api<CloudSession>("POST", "/api/auth/login", { body: { email, password } }));
    },

    signUp: async (email, password, name) => {
      await start(await api<CloudSession>("POST", "/api/auth/register", { body: { email, password, name } }));
    },

    signOut: async () => {
      const token = get().session?.token;
      for (const t of pushTimers.values()) clearTimeout(t);
      pushTimers = new Map();
      await save(null);
      set({ user: null, session: null, sync: "idle", syncError: null, cloudCount: null, lastSyncAt: null });
      if (token) api("POST", "/api/auth/logout", { token }).catch(() => {});
    },

    updateName: async (name) => {
      const s = get().session;
      if (!s) return;
      try {
        const user = await api<CloudUser>("PATCH", "/api/me", { token: s.token, body: { name } });
        const stored = { ...s, user };
        await save(stored);
        set({ user, session: stored });
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) await expire();
        throw e;
      }
    },

    syncNow: () => {
      const token = get().session?.token;
      if (!token) return Promise.resolve();
      return (syncing ??= (async () => {
        set({ sync: "syncing" });
        try {
          await useProjectsStore.getState().flush();
          const r = await syncAll(token);
          // Versions follow their projects: the ones that moved, and the open one.
          const active = useProjectsStore.getState().activeId;
          for (const id of new Set([...r.touched, ...(active ? [active] : [])])) await syncVersions(token, id).catch(ignoreMissing);
          set({ sync: "synced", syncError: null, lastSyncAt: new Date().toISOString(), cloudCount: r.cloudCount });
          if (r.pulled.length) await useProjectsStore.getState().reload(r.pulled);
        } catch (e) {
          await handle(e);
        } finally {
          syncing = null;
        }
      })());
    },
  };
});

// Local changes go to the cloud shortly after they are saved.
onProjectChanged((id) => {
  const { session } = useAccountStore.getState();
  if (!session) return;
  clearTimeout(pushTimers.get(id));
  pushTimers.set(
    id,
    setTimeout(async () => {
      pushTimers.delete(id);
      const s = useAccountStore.getState().session;
      if (!s) return;
      try {
        const meta = (await projectsRepo().listAll()).find((p) => p.id === id);
        if (!meta) return;
        useAccountStore.setState({ sync: "syncing" });
        const how = await pushProject(s.token, meta);
        if (!meta.deletedAt) await syncVersions(s.token, id).catch(ignoreMissing);
        useAccountStore.setState({ sync: "synced", syncError: null, lastSyncAt: new Date().toISOString() });
        if (how === "pulled") await useProjectsStore.getState().reload([id]);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) void useAccountStore.getState().signOut();
        else useAccountStore.setState({ sync: e instanceof ApiError && e.offline ? "offline" : "error", syncError: e instanceof Error ? e.message : String(e) });
      }
    }, PUSH_DELAY_MS),
  );
});

// Catch up with other devices now and then, when the window comes back, and when the network returns.
if (typeof window !== "undefined") {
  const later = () => void useAccountStore.getState().syncNow();
  setInterval(later, SYNC_EVERY_MS);
  window.addEventListener("online", later);
  window.addEventListener("focus", () => {
    const { lastSyncAt } = useAccountStore.getState();
    if (!lastSyncAt || Date.now() - Date.parse(lastSyncAt) > 30_000) later();
  });
}

// Versions record who made them.
setAuthorProvider(() => useAccountStore.getState().user?.name ?? usePreferences.getState().localName);
