import type { Dialect } from "@sketchema/core";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LanguagePreference } from "@/i18n/locales";

export const isDesktop = typeof window !== "undefined" && "go" in window;

/** The cloud server the desktop app talks to. The web app always uses its own origin. */
export const DEFAULT_CLOUD_URL = (import.meta.env.VITE_SKETCHEMA_CLOUD as string | undefined) ?? "http://localhost:8080";

interface PreferencesState {
  /** Dialect of new projects. */
  defaultDialect: Dialect;
  /** Name shown on the avatar while signed out. */
  localName: string;
  /** Desktop only: base URL of the cloud server. */
  cloudUrl: string;
  /** Interface language; "system" follows the OS or browser. */
  language: LanguagePreference;
  set: (patch: Partial<Omit<PreferencesState, "set">>) => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      defaultDialect: "postgres",
      localName: "",
      cloudUrl: DEFAULT_CLOUD_URL,
      language: "system",
      set: (patch) => set(patch),
    }),
    { name: "sketchema-preferences" },
  ),
);

/** Base URL for API calls: same origin on the web, the configured server on the desktop. */
export function apiBase(): string {
  if (!isDesktop) return (import.meta.env.VITE_SKETCHEMA_CLOUD as string | undefined) ?? "";
  return usePreferences.getState().cloudUrl.replace(/\/+$/, "");
}
