import { create } from "zustand";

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
}

export const useViewStore = create<ViewState>()((set) => ({
  labels: "focus",
  setLabels: (labels) => set({ labels }),
  exporting: null,
  setExporting: (exporting) => set({ exporting }),
  exportOpen: false,
  setExportOpen: (exportOpen) => set({ exportOpen }),
}));
