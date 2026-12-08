import type { SchemaModel } from "@sketchema/core";
import { create } from "zustand";
import { type Action, action } from "@/lib/actions";
import { useSchemaStore } from "./schema";

/** A model as it was before `action` changed it (past) or after (future). */
interface Entry {
  model: SchemaModel;
  action: Action;
  at: number;
}

interface Stacks {
  past: Entry[];
  future: Entry[];
  /** Actions since the last saved version (for the audit timeline). */
  pending: Action[];
}

interface HistoryState {
  past: Entry[];
  future: Entry[];
  undo: () => void;
  redo: () => void;
}

const LIMIT = 200;
/** Typing in the editors and nudging the same table merge into one step. */
const MERGE_MS = 1200;

const stacks = new Map<string, Stacks>();
const empty = (): Stacks => ({ past: [], future: [], pending: [] });
let current: Stacks = empty();
let replaying = false;

const mergeable = (a: Action, b: Action) =>
  a.kind === b.kind && (a.kind === "edit-sql" || a.kind === "edit-dbml" || (a.kind === "move-table" && a.params?.table === b.params?.table));

function publish() {
  useHistoryStore.setState({ past: current.past, future: current.future });
}

function replay(entry: Entry, kind: "undo" | "redo") {
  replaying = true;
  try {
    useSchemaStore.getState().replay(entry.model, action(kind, { of: entry.action.kind, ...entry.action.params }));
  } finally {
    replaying = false;
  }
}

export const useHistoryStore = create<HistoryState>()(() => ({
  past: [],
  future: [],
  undo: () => {
    const entry = current.past.at(-1);
    if (!entry) return;
    const now = useSchemaStore.getState().model;
    current = {
      ...current,
      past: current.past.slice(0, -1),
      future: [...current.future, { model: now, action: entry.action, at: Date.now() }],
      pending: [...current.pending, action("undo", { of: entry.action.kind, ...entry.action.params })],
    };
    replay(entry, "undo");
    publish();
  },
  redo: () => {
    const entry = current.future.at(-1);
    if (!entry) return;
    const now = useSchemaStore.getState().model;
    current = {
      ...current,
      future: current.future.slice(0, -1),
      past: [...current.past, { model: now, action: entry.action, at: Date.now() }],
      pending: [...current.pending, action("redo", { of: entry.action.kind, ...entry.action.params })],
    };
    replay(entry, "redo");
    publish();
  },
}));

/** Takes the actions recorded since the last call for a project (used when a version is saved). */
export function takeActions(key: string): Action[] {
  const s = key === useSchemaStore.getState().historyKey ? current : stacks.get(key);
  if (!s || !s.pending.length) return [];
  const taken = s.pending;
  s.pending = [];
  return taken;
}

useSchemaStore.subscribe((state, prev) => {
  if (state.loadSeq !== prev.loadSeq) {
    // A project was loaded: keep each project's history apart.
    if (prev.historyKey) stacks.set(prev.historyKey, current);
    current = (state.historyKey && stacks.get(state.historyKey)) || empty();
    publish();
    return;
  }
  if (state.model === prev.model || replaying) return;
  const last = current.past.at(-1);
  const now = Date.now();
  const merge = last && current.future.length === 0 && mergeable(last.action, state.lastAction) && now - last.at < MERGE_MS;
  const past = merge
    ? [...current.past.slice(0, -1), { ...last, at: now }]
    : [...current.past, { model: prev.model, action: state.lastAction, at: now }].slice(-LIMIT);
  const pendingLast = current.pending.at(-1);
  const pending = pendingLast && mergeable(pendingLast, state.lastAction) ? current.pending : [...current.pending, state.lastAction];
  current = { past, future: [], pending };
  publish();
});
