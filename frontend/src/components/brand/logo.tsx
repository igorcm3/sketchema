import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Sketchema mark: two table cards joined by a relation line that lands
 * on the second card as a crow's foot ("many").
 * Source of truth for the shape: docs/brand/logo-mark.svg
 */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" className={cn("size-6 shrink-0", className)} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#23285C" />
          <stop offset="1" stopColor="#0D1024" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill={`url(#${id}-bg)`} />
      <rect x="0.5" y="0.5" width="63" height="63" rx="13.5" fill="none" stroke="#fff" strokeOpacity="0.08" />
      <rect x="7" y="12" width="27" height="19" rx="4" fill="#F4F5FF" />
      <path d="M7 16a4 4 0 0 1 4-4h19a4 4 0 0 1 4 4v2H7z" fill="#6E6EFF" />
      <rect x="11" y="21.5" width="15" height="2.4" rx="1.2" fill="#C9CCE8" />
      <rect x="11" y="25.8" width="10" height="2.4" rx="1.2" fill="#C9CCE8" />
      <rect x="30" y="34" width="27" height="19" rx="4" fill="#F4F5FF" />
      <path d="M30 38a4 4 0 0 1 4-4h19a4 4 0 0 1 4 4v2H30z" fill="#6E6EFF" />
      <rect x="34" y="43.5" width="15" height="2.4" rx="1.2" fill="#C9CCE8" />
      <rect x="34" y="47.8" width="10" height="2.4" rx="1.2" fill="#C9CCE8" />
      <g fill="none" stroke="#F5A524" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M34 21.5H39.5Q43.5 21.5 43.5 25.5V28.5" />
        <path d="M43.5 28.5L38.5 34M43.5 28.5V34M43.5 28.5L48.5 34" />
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-[-0.02em]">sketchema</span>
    </span>
  );
}
