import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * How relation labels show on the canvas.
 * - focus: only for relations of the hovered/selected table (default)
 * - cardinality: a 1:N badge on every relation
 * - full: badge plus `table.column → table.column` on every relation
 * - none: never
 */
export type LabelMode = "focus" | "cardinality" | "full" | "none";

interface ViewState {
  labels: LabelMode;
  setLabels: (labels: LabelMode) => void;
  /** While a PNG is being captured: overrides `labels` and drops hover styling. */
  exporting: { labels: Exclude<LabelMode, "focus"> } | null;
  setExporting: (exporting: ViewState["exporting"]) => void;
  /** The PNG export dialog. */
  exportOpen: boolean;
  setExportOpen: (open: boolean) => void;
  /** The history (audit timeline) panel. */
  historyOpen: boolean;
  setHistoryOpen: (open: boolean) => void;
}

export const useViewStore = create<ViewState>()(
  persist(
    (set) => ({
      labels: "focus",
      setLabels: (labels) => set({ labels }),
      exporting: null,
      setExporting: (exporting) => set({ exporting }),
      exportOpen: false,
      setExportOpen: (exportOpen) => set({ exportOpen }),
      historyOpen: false,
      setHistoryOpen: (historyOpen) => set({ historyOpen }),
    }),
    // Only the label preference is remembered.
    { name: "sketchema-view", partialize: (s) => ({ labels: s.labels }) },
  ),
);
