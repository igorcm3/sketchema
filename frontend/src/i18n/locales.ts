/** Languages the interface is translated into, with their own names. */
export const LOCALES = [
  { code: "en", name: "English" },
  { code: "pt-BR", name: "Português (Brasil)" },
  { code: "es", name: "Español" },
  { code: "fr", name: "Français" },
  { code: "de", name: "Deutsch" },
  { code: "it", name: "Italiano" },
  { code: "ja", name: "日本語" },
  { code: "zh-CN", name: "简体中文" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];
export type LanguagePreference = Locale | "system";

/** Best supported match for the browser or OS languages (pt-PT → pt-BR, zh-TW → zh-CN), English otherwise. */
export function detectLocale(languages: readonly string[] = typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language]): Locale {
  const codes = LOCALES.map((l) => l.code as string);
  for (const raw of languages) {
    if (!raw) continue;
    const lang = raw.replace("_", "-");
    const exact = codes.find((c) => c.toLowerCase() === lang.toLowerCase());
    if (exact) return exact as Locale;
    const base = lang.split("-")[0].toLowerCase();
    const near = codes.find((c) => c.split("-")[0].toLowerCase() === base);
    if (near) return near as Locale;
  }
  return "en";
}
