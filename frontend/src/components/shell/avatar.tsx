import { User } from "lucide-react";
import { TABLE_PALETTE } from "@sketchema/core";
import { cn } from "@/lib/utils";

export function initials(name: string): string {
  const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
  if (!parts.length) return "";
  // One CJK character fills a circle the way two Latin letters do.
  if (/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(parts[0])) return [...parts[0]][0];
  return (parts.length === 1 ? [...parts[0]].slice(0, 2).join("") : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function colorFor(seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TABLE_PALETTE[h % TABLE_PALETTE.length];
}

/** Initials on a color picked from the name, or a person icon when there is no name. */
export function Avatar({ name, seed, size = 28, className }: { name: string; seed?: string; size?: number; className?: string }) {
  const text = initials(name);
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none", !text && "bg-muted text-muted-foreground", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4), background: text ? colorFor(seed ?? name) : undefined }}
      aria-hidden="true"
    >
      {text || <User style={{ width: size * 0.55, height: size * 0.55 }} />}
    </span>
  );
}
