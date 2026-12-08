import { type ReactFlowInstance, useReactFlow } from "@xyflow/react";
import { getFontEmbedCSS, toPng } from "html-to-image";
import { Copy, Download, Loader2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { t } from "@/i18n";
import { baseFileName, saveFile } from "@/lib/files";
import { cn } from "@/lib/utils";
import { toast } from "@/store/toast";
import { useViewStore } from "@/store/view";

const PAD = 40;
/** WebKit and Chromium refuse canvases much larger than this on a side. */
const MAX_SIDE = 16000;

interface Options {
  labels: boolean;
  columns: boolean;
  transparent: boolean;
  scale: 1 | 2 | 3;
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

function frame(rf: ReactFlowInstance) {
  const b = rf.getNodesBounds(rf.getNodes());
  return { x: b.x - PAD, y: b.y - PAD, width: Math.ceil(b.width + PAD * 2), height: Math.ceil(b.height + PAD * 2) };
}

let fontCSS: Promise<string> | null = null;

/** Renders the whole diagram (not just what is on screen) to a PNG data URL. */
async function capture(rf: ReactFlowInstance, opts: Options, ratio: number): Promise<string> {
  const el = document.querySelector<HTMLElement>(".react-flow__viewport");
  if (!el) throw new Error(t("png.noCanvas"));
  const f = frame(rf);
  fontCSS ??= getFontEmbedCSS(el).catch(() => "");
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--canvas-bg").trim() || undefined;
  return toPng(el, {
    width: f.width,
    height: f.height,
    pixelRatio: ratio,
    backgroundColor: opts.transparent ? undefined : bg,
    fontEmbedCSS: await fontCSS,
    style: { width: `${f.width}px`, height: `${f.height}px`, transform: `translate(${-f.x}px, ${-f.y}px) scale(1)` },
    // Connection dots are an editing affordance, not part of the diagram.
    filter: (node) => !(node instanceof Element && node.classList.contains("sk-port")),
  });
}

/** Asks how the PNG should look (relation labels on every line or none), previews it and saves or copies it. */
export function ExportDialog() {
  const open = useViewStore((s) => s.exportOpen);
  const setOpen = useViewStore((s) => s.setExportOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="gap-5 sm:max-w-[620px]">{open && <ExportForm onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function ExportForm({ onDone }: { onDone: () => void }) {
  const rf = useReactFlow();
  const [opts, setOpts] = useState<Options>({ labels: true, columns: false, transparent: false, scale: 2 });
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "copy" | null>(null);
  const seq = useRef(0);
  const f = frame(rf);
  const ratio = Math.min(opts.scale, MAX_SIDE / Math.max(f.width, f.height));
  const clamped = ratio < opts.scale;
  const set = (patch: Partial<Options>) => setOpts((o) => ({ ...o, ...patch }));

  // The canvas renders in export mode while the dialog is open: no hover state, labels as chosen.
  useEffect(() => {
    useViewStore.getState().setExporting({ labels: !opts.labels ? "none" : opts.columns ? "full" : "cardinality" });
    const id = ++seq.current;
    const t = setTimeout(async () => {
      await nextFrame();
      try {
        const url = await capture(rf, opts, Math.min(1, 1200 / Math.max(f.width, f.height)));
        if (id === seq.current) setPreview(url);
      } catch {
        if (id === seq.current) setPreview(null);
      }
    }, 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-render only when options change
  }, [opts]);
  useEffect(() => () => useViewStore.getState().setExporting(null), []);

  const render = async () => {
    await nextFrame();
    return capture(rf, opts, ratio);
  };

  const save = async () => {
    setBusy("save");
    try {
      const where = await saveFile({ name: `${baseFileName()}.png`, data: await render(), mime: "image/png", filterName: "PNG image", pattern: "*.png" });
      if (where) {
        toast(t("export.saved", { file: where.split(/[\\/]/).pop() ?? "" }));
        onDone();
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : t("png.failed"), "error");
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    setBusy("copy");
    try {
      const blob = await (await fetch(await render())).blob();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast(t("png.copied"));
      onDone();
    } catch {
      toast(t("png.copyFailed"), "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("png.title")}</DialogTitle>
        <DialogDescription>{t("png.description")}</DialogDescription>
      </DialogHeader>

      <div
        className={cn(
          "flex h-56 items-center justify-center overflow-hidden rounded-lg border",
          opts.transparent && "bg-[conic-gradient(var(--muted)_25%,transparent_0_50%,var(--muted)_0_75%,transparent_0)] bg-[length:16px_16px]",
        )}
      >
        {preview ? (
          <img src={preview} alt={t("png.preview")} className="max-h-full max-w-full object-contain" />
        ) : (
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Group label={t("png.labels")}>
          <Choice on={opts.labels} onClick={() => set({ labels: true })}>
            {t("png.labelsAll")}
          </Choice>
          <Choice on={!opts.labels} onClick={() => set({ labels: false })}>
            {t("png.labelsNone")}
          </Choice>
          <label className={cn("flex items-center gap-2 pt-1 text-xs", !opts.labels && "opacity-50")}>
            <Checkbox checked={opts.columns} disabled={!opts.labels} onCheckedChange={(v) => set({ columns: v === true })} />
            {t("png.withColumns")}
          </label>
        </Group>
        <Group label={t("png.background")}>
          <Choice on={!opts.transparent} onClick={() => set({ transparent: false })}>
            {t("png.canvasColor")}
          </Choice>
          <Choice on={opts.transparent} onClick={() => set({ transparent: true })}>
            {t("png.transparent")}
          </Choice>
        </Group>
        <Group label={t("png.resolution")}>
          <div className="flex gap-1">
            {([1, 2, 3] as const).map((s) => (
              <Choice key={s} on={opts.scale === s} onClick={() => set({ scale: s })} className="flex-1 justify-center">
                {s}×
              </Choice>
            ))}
          </div>
          <p className="pt-1 font-mono text-[11px] text-muted-foreground">
            {Math.round(f.width * ratio)} × {Math.round(f.height * ratio)} px
          </p>
          {clamped && <p className="text-[11px] text-muted-foreground">{t("png.reduced")}</p>}
        </Group>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("common.cancel")}
        </Button>
        <Button type="button" variant="outline" onClick={copy} disabled={busy !== null}>
          {busy === "copy" ? <Loader2 className="size-3.5 animate-spin" /> : <Copy className="size-3.5" />}
          {t("png.copy")}
        </Button>
        <Button type="button" onClick={save} disabled={busy !== null}>
          {busy === "save" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
          {t("png.save")}
        </Button>
      </DialogFooter>
    </>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
      {children}
    </div>
  );
}

function Choice({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        on ? "border-primary bg-primary/8 font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      <span className={cn("size-2 shrink-0 rounded-full border", on ? "border-primary bg-primary" : "border-muted-foreground/50")} />
      {children}
    </button>
  );
}
