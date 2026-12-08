import { describe, expect, it } from "vitest";
import { de } from "./de";
import { en, type Key } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { it as itIT } from "./it";
import { ja } from "./ja";
import { detectLocale, type Locale } from "./locales";
import { ptBR } from "./pt-BR";
import { zhCN } from "./zh-CN";

const dictionaries: Record<Exclude<Locale, "en">, Partial<Record<Key, string>>> = { "pt-BR": ptBR, es, fr, de, it: itIT, ja, "zh-CN": zhCN };
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
/** Languages with no singular form only need the `_other` variant. */
const noSingular = new Set(["ja", "zh-CN"]);

describe("translations", () => {
  for (const [locale, dict] of Object.entries(dictionaries)) {
    it(`${locale} covers every key`, () => {
      const needed = (Object.keys(en) as Key[]).filter((k) => !(noSingular.has(locale) && k.endsWith("_one")));
      expect(needed.filter((k) => !(k in dict))).toEqual([]);
      expect(Object.keys(dict).filter((k) => !(k in en))).toEqual([]);
    });
    it(`${locale} keeps the placeholders`, () => {
      const wrong = (Object.entries(dict) as [Key, string][]).filter(([k, v]) => {
        const want = new Set(placeholders(en[k]));
        const have = new Set(placeholders(v));
        // Plural forms may drop {count} ("one project"), nothing else.
        return [...have].some((p) => !want.has(p)) || [...want].some((p) => !have.has(p) && p !== "count");
      });
      expect(wrong.map(([k]) => k)).toEqual([]);
    });
  }
});

describe("detectLocale", () => {
  it("matches exact and base languages", () => {
    expect(detectLocale(["pt-BR"])).toBe("pt-BR");
    expect(detectLocale(["pt-PT"])).toBe("pt-BR");
    expect(detectLocale(["es-MX", "en"])).toBe("es");
    expect(detectLocale(["zh-TW"])).toBe("zh-CN");
    expect(detectLocale(["de_AT"])).toBe("de");
  });
  it("skips unsupported languages and falls back to English", () => {
    expect(detectLocale(["ko", "fr-CA"])).toBe("fr");
    expect(detectLocale(["ko"])).toBe("en");
    expect(detectLocale([])).toBe("en");
  });
});
