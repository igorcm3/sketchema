import { useEffect, useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemePref = "light" | "dark" | "system";

export const useThemeStore = create<{ pref: ThemePref; setPref: (p: ThemePref) => void }>()(
  persist((set) => ({ pref: "system", setPref: (pref) => set({ pref }) }), { name: "sketchema-theme" }),
);

const media = () => window.matchMedia("(prefers-color-scheme: dark)");
const subscribe = (cb: () => void) => {
  const m = media();
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** Resolves the preference to the theme actually shown, and applies it to <html>. */
export function useResolvedTheme(): "light" | "dark" {
  const pref = useThemeStore((s) => s.pref);
  const systemDark = useSyncExternalStore(subscribe, () => media().matches, () => false);
  const resolved = pref === "system" ? (systemDark ? "dark" : "light") : pref;
  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolved === "dark");
    document.documentElement.style.colorScheme = resolved;
  }, [resolved]);
  return resolved;
}
