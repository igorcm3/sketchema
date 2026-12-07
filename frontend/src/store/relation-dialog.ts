import { create } from "zustand";

export interface Endpoint {
  table: string;
  column?: string;
}

/**
 * The relation dialog. `create` carries the already-resolved sides (which table
 * is referenced, which gets the foreign key); `edit` points at an existing ref.
 */
export type RelationDraft = { mode: "create"; ref: Endpoint; fk: Endpoint } | { mode: "edit"; refId: string };

interface RelationDialogState {
  /** Kept after closing so the dialog keeps its content during the exit animation. */
  draft: RelationDraft | null;
  isOpen: boolean;
  /** Bumped on every open so the form remounts with fresh defaults. */
  seq: number;
  open: (draft: RelationDraft) => void;
  close: () => void;
}

export const useRelationDialog = create<RelationDialogState>()((set) => ({
  draft: null,
  isOpen: false,
  seq: 0,
  open: (draft) => set((s) => ({ draft, isOpen: true, seq: s.seq + 1 })),
  close: () => set({ isOpen: false }),
}));
