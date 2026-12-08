import { create } from "zustand";

export type SettingsSection = "profile" | "preferences" | "account" | "data" | "about";

interface SettingsDialogState {
  open: boolean;
  section: SettingsSection;
  show: (section?: SettingsSection) => void;
  setSection: (section: SettingsSection) => void;
  close: () => void;
}

export const useSettingsDialog = create<SettingsDialogState>()((set) => ({
  open: false,
  section: "profile",
  show: (section = "profile") => set({ open: true, section }),
  setSection: (section) => set({ section }),
  close: () => set({ open: false }),
}));
