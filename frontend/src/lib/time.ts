import { currentLocale, t } from "@/i18n";

const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

const rtfs = new Map<string, Intl.RelativeTimeFormat>();
function rtf(): Intl.RelativeTimeFormat {
  const locale = currentLocale();
  let f = rtfs.get(locale);
  if (!f) rtfs.set(locale, (f = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })));
  return f;
}

/** "just now", "5 minutes ago", "yesterday"… */
export function timeAgo(iso: string | undefined, now = Date.now()): string {
  if (!iso) return t("time.never");
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  const s = Math.round((ms - now) / 1000);
  for (const [unit, size] of units) {
    if (Math.abs(s) >= size) return rtf().format(Math.round(s / size), unit);
  }
  return t("time.justNow");
}

/** "7 Dec 2026" */
export function formatDate(iso: string | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(currentLocale(), { day: "numeric", month: "short", year: "numeric" });
}

/** "7 Dec 2026, 21:40" in the interface language. */
export function formatDateTime(iso: string | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  // Not a date (e.g. text from an older build): show it as it is.
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(currentLocale(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
