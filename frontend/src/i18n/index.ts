import { usePreferences } from "@/store/preferences";
import { de } from "./de";
import { en, type Key } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { it } from "./it";
import { ja } from "./ja";
import { detectLocale, type Locale } from "./locales";
import { ptBR } from "./pt-BR";
import { zhCN } from "./zh-CN";

export type { Key } from "./en";
export { detectLocale, LOCALES, type LanguagePreference, type Locale } from "./locales";

const dictionaries: Record<Locale, Partial<Record<Key, string>>> = { en, "pt-BR": ptBR, es, fr, de, it, ja, "zh-CN": zhCN };

/** Keys that have `_one` / `_other` variants, used with a `count` param. */
type PluralKey = Key extends infer K ? (K extends `${infer B}_other` ? B : never) : never;
export type MessageKey = Key | PluralKey;
export type Params = Record<string, string | number>;

export function currentLocale(): Locale {
  const pref = usePreferences.getState().language;
  return pref === "system" ? detectLocale() : pref;
}

const plurals = new Map<Locale, Intl.PluralRules>();

/** Translates `key` into `locale`, falling back to English, filling `{name}` placeholders. */
export function translate(locale: Locale, key: MessageKey, params?: Params): string {
  const dict = dictionaries[locale];
  let k = key as string;
  if (params && typeof params.count === "number") {
    let rules = plurals.get(locale);
    if (!rules) plurals.set(locale, (rules = new Intl.PluralRules(locale)));
    const form = `${key}_${rules.select(params.count)}`;
    k = form in en ? form : `${key}_other` in en ? `${key}_other` : k;
  }
  const text = dict[k as Key] ?? en[k as Key] ?? k;
  return params ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m)) : text;
}

/** Translates with the current language (outside React, or in event handlers). */
export function t(key: MessageKey, params?: Params): string {
  return translate(currentLocale(), key, params);
}

/** Translation function bound to the current language; re-renders when it changes. */
export function useT(): (key: MessageKey, params?: Params) => string {
  const pref = usePreferences((s) => s.language);
  const locale = pref === "system" ? detectLocale() : pref;
  return (key, params) => translate(locale, key, params);
}

export function useLocale(): Locale {
  const pref = usePreferences((s) => s.language);
  return pref === "system" ? detectLocale() : pref;
}

/** Keeps `<html lang>` in sync for screen readers and hyphenation. */
export function syncDocumentLanguage() {
  const apply = () => (document.documentElement.lang = currentLocale());
  apply();
  usePreferences.subscribe((s, p) => s.language !== p.language && apply());
}
