import { AlertCircle, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToastStore } from "@/store/toast";

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-14 z-[100] flex flex-col items-center gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cn(
            "flex animate-in items-center gap-2 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg fade-in slide-in-from-top-2",
            t.tone === "error" && "border-destructive/50",
          )}
        >
          {t.tone === "error" ? <AlertCircle className="size-3.5 text-destructive" /> : <Check className="size-3.5 text-primary" />}
          {t.message}
        </div>
      ))}
    </div>
  );
}
