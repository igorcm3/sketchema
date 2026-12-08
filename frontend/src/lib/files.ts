import { t } from "@/i18n";
import { useProjectsStore } from "@/store/projects";

type SaveFileFn = (name: string, dataBase64: string, filterName: string, pattern: string) => Promise<string>;

const wailsSave = (): SaveFileFn | undefined =>
  (window as unknown as { go?: { main?: { App?: { SaveFile?: SaveFileFn } } } }).go?.main?.App?.SaveFile;

/** Project name as a file name: "Project tracker" → "project-tracker". */
export function baseFileName(): string {
  const { metas, activeId } = useProjectsStore.getState();
  const name = metas.find((m) => m.id === activeId)?.name ?? "schema";
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "schema";
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export interface SaveRequest {
  name: string;
  /** Text content, or a `data:` URL for binary files. */
  data: string;
  mime: string;
  filterName: string;
  pattern: string;
}

/**
 * Saves a file: a native Save dialog in the desktop app, a download in the
 * browser. Resolves to where it went, or null when the user cancels.
 */
export async function saveFile(req: SaveRequest): Promise<string | null> {
  const isDataUrl = req.data.startsWith("data:");
  const save = wailsSave();
  if (save) {
    const b64 = isDataUrl ? req.data.slice(req.data.indexOf(",") + 1) : toBase64(req.data);
    const path = await save(req.name, b64, req.filterName, req.pattern);
    return path || null;
  }
  const href = isDataUrl ? req.data : URL.createObjectURL(new Blob([req.data], { type: req.mime }));
  const a = document.createElement("a");
  a.href = href;
  a.download = req.name;
  document.body.append(a);
  a.click();
  a.remove();
  if (!isDataUrl) setTimeout(() => URL.revokeObjectURL(href), 1000);
  return req.name;
}

/** Copies text: the desktop app's native clipboard, else the browser clipboard, else a hidden textarea. */
export async function copyText(text: string): Promise<void> {
  const runtime = (window as unknown as { runtime?: { ClipboardSetText?: (t: string) => Promise<boolean> } }).runtime;
  if (runtime?.ClipboardSetText && (await runtime.ClipboardSetText(text))) return;
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0;pointer-events:none";
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (!ok) throw new Error(t("files.noClipboard"));
  }
}
