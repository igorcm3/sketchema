import { create } from "zustand";

/** Which side panels are open. The App syncs these with the resizable panels. */
interface LayoutState {
  leftOpen: boolean;
  rightOpen: boolean;
  setLeftOpen: (open: boolean) => void;
  setRightOpen: (open: boolean) => void;
  toggleLeft: () => void;
  toggleRight: () => void;
  minimapOpen: boolean;
  toggleMinimap: () => void;
}

export const useLayoutStore = create<LayoutState>()((set) => ({
  leftOpen: true,
  rightOpen: true,
  setLeftOpen: (leftOpen) => set({ leftOpen }),
  setRightOpen: (rightOpen) => set({ rightOpen }),
  toggleLeft: () => set((s) => ({ leftOpen: !s.leftOpen })),
  toggleRight: () => set((s) => ({ rightOpen: !s.rightOpen })),
  minimapOpen: true,
  toggleMinimap: () => set((s) => ({ minimapOpen: !s.minimapOpen })),
}));
