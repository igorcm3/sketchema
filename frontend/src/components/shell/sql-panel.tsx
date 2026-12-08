import {
  type Diagnostic,
  generateDBML,
  generateDDL,
  type Issue,
  locateIssue,
  quickFixes,
  type SourceLanguage,
} from "@sketchema/core";
import { AlertCircle, AlertTriangle, Check, ChevronDown, Copy, Info, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CodeEditor, type CodeEditorHandle, type EditorDiagnostic } from "@/components/editor/code-editor";
import { applyFix, fixLabel, issueMessage, QuickFixButton } from "@/components/shell/quick-fix";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { t, useT } from "@/i18n";
import { copyText } from "@/lib/files";
import { cn } from "@/lib/utils";
import { useLintIssues } from "@/store/lint";
import { useSchemaStore } from "@/store/schema";

const PARSE_DELAY_MS = 350;

type Status = "synced" | "parsing" | "generating" | "error";

interface Source {
  text: string;
  status: Status;
  errors: Diagnostic[];
  /** Lint issues placed in this text (empty while it does not parse). */
  located: { issue: Issue; diag: Diagnostic }[];
  onChange: (text: string) => void;
}

/**
 * Keeps one editor's text in step with the model: edits are parsed after a
 * pause and applied when valid; model changes made elsewhere regenerate it.
 */
function useSource(lang: SourceLanguage, issues: Issue[]): Source {
  const model = useSchemaStore((s) => s.model);
  const origin = useSchemaStore((s) => s.origin);
  const generated = useMemo(() => (lang === "sql" ? generateDDL(model) : generateDBML(model)), [model, lang]);
  const [text, setText] = useState(generated);
  const [errors, setErrors] = useState<Diagnostic[]>([]);
  const [status, setStatus] = useState<Status>("synced");
  const [shown, setShown] = useState(generated);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Changes from the canvas, the inspector or the other editor replace the text.
  if (generated !== shown) {
    setShown(generated);
    if (origin !== lang) {
      setText(generated);
      setErrors([]);
      setStatus("generating");
    }
  }

  // Cancel a pending parse of text that was just replaced, and end the short "Generating…" state.
  useEffect(() => {
    if (status !== "generating") return;
    seq.current++;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("synced"), 280);
  }, [status, generated]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onChange = (next: string) => {
    setText(next);
    setStatus("parsing");
    clearTimeout(timer.current);
    const id = ++seq.current;
    timer.current = setTimeout(async () => {
      const { parseSchema } = await import("@sketchema/core/parse");
      const store = useSchemaStore.getState();
      const result = parseSchema(next, lang, store.model.dialect);
      if (id !== seq.current) return;
      if (result.model) {
        setErrors([]);
        setStatus("synced");
        store.applyParsed(result.model, lang);
      } else {
        setErrors(result.diagnostics);
        setStatus("error");
      }
    }, PARSE_DELAY_MS);
  };

  const located = useMemo(
    () =>
      errors.length || status === "parsing"
        ? []
        : issues.filter((i) => i.table).map((issue) => ({ issue, diag: locateIssue(text, lang, issue, model) })),
    [errors.length, status, issues, text, lang, model],
  );

  return { text, status, errors, located, onChange };
}

export function SqlPanel() {
  const t = useT();
  const model = useSchemaStore((s) => s.model);
  const issues = useLintIssues();
  const dialect = useSchemaStore((s) => s.model.dialect);
  const [tab, setTab] = useState<SourceLanguage>("sql");
  const sources = { sql: useSource("sql", issues), dbml: useSource("dbml", issues) };
  const editors = { sql: useRef<CodeEditorHandle>(null), dbml: useRef<CodeEditorHandle>(null) };
  const [copied, setCopied] = useState(false);
  const current = sources[tab];

  const copy = async () => {
    try {
      await copyText(current.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as SourceLanguage)} className="flex h-full flex-col gap-0 bg-sidebar">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b pr-2 pl-10">
        <TabsList className="h-7">
          {(["sql", "dbml"] as const).map((l) => (
            <TabsTrigger key={l} value={l} className="gap-1.5 text-xs">
              {l.toUpperCase()}
              {sources[l].errors.length > 0 && <span className="size-1.5 rounded-full bg-destructive" aria-label={t("sql.hasErrors")} />}
            </TabsTrigger>
          ))}
        </TabsList>
        <SyncStatus status={current.status} errors={current.errors.length} />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="ml-auto" onClick={copy} aria-label={t("sql.copy", { lang: tab.toUpperCase() })}>
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{copied ? t("sql.copied") : t("sql.copy", { lang: tab.toUpperCase() })}</TooltipContent>
        </Tooltip>
      </div>

      {(["sql", "dbml"] as const).map((l) => {
        const s = sources[l];
        const diagnostics: EditorDiagnostic[] = s.errors.length
          ? s.errors
          : s.located.map(({ issue, diag }) => ({
              ...diag,
              message: issueMessage(issue, t),
              actions: quickFixes(model, issue).map((f) => ({ name: fixLabel(f, t), apply: () => applyFix(f) })),
            }));
        return (
          <TabsContent key={l} value={l} forceMount className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
            <div className="min-h-0 flex-1">
              <CodeEditor
                ref={editors[l]}
                value={s.text}
                language={l}
                dialect={dialect}
                diagnostics={diagnostics}
                onChange={s.onChange}
                ariaLabel={t("sql.editor", { lang: l.toUpperCase() })}
              />
            </div>
            <Problems source={s} issues={issues} onReveal={(line) => editors[l].current?.revealLine(line)} />
          </TabsContent>
        );
      })}
    </Tabs>
  );
}

function SyncStatus({ status, errors }: { status: Status; errors: number }) {
  const map = {
    synced: { icon: <Check className="size-3" />, text: t("sql.inSync"), cls: "text-muted-foreground" },
    parsing: { icon: <Loader2 className="size-3 animate-spin" />, text: t("sql.parsing"), cls: "text-muted-foreground" },
    generating: { icon: <Loader2 className="size-3 animate-spin" />, text: t("sql.generating"), cls: "text-muted-foreground" },
    error: { icon: <AlertCircle className="size-3" />, text: t("sql.errors", { count: errors }), cls: "text-destructive" },
  }[status];
  return (
    <span data-sync-status={status} className={cn("flex items-center gap-1 text-[11px] whitespace-nowrap", map.cls)}>
      {map.icon}
      {map.text}
    </span>
  );
}

const SEVERITY_ICON = {
  error: <AlertCircle className="size-3.5 shrink-0 text-destructive" />,
  warning: <AlertTriangle className="size-3.5 shrink-0 text-brand-amber" />,
  info: <Info className="size-3.5 shrink-0 text-primary" />,
};

/** Errors and lint findings under the editor, with the line they point at. */
function Problems({ source, issues, onReveal }: { source: Source; issues: Issue[]; onReveal: (line: number) => void }) {
  const selectTable = useSchemaStore((s) => s.selectTable);
  // Suggestions alone start collapsed; errors and warnings open the list.
  const [open, setOpen] = useState<boolean | null>(null);
  const t = useT();
  const rows: { key: string; severity: Diagnostic["severity"]; message: string; line?: number; table?: string; issue?: Issue }[] = source.errors.length
    ? source.errors.map((d, i) => ({ key: `e${i}`, severity: d.severity, message: d.message, line: d.line }))
    : issues.map((issue) => ({
        key: issue.id,
        severity: issue.severity,
        message: issueMessage(issue, t),
        table: issue.table,
        issue,
        line: source.located.find((x) => x.issue === issue)?.diag.line,
      }));
  if (!rows.length) return null;
  const counts = { error: 0, warning: 0, info: 0 };
  for (const r of rows) counts[r.severity]++;
  const isOpen = open ?? counts.error + counts.warning > 0;

  return (
    <div className="flex max-h-[38%] shrink-0 flex-col border-t" data-problems>
      <button
        type="button"
        onClick={() => setOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex h-8 shrink-0 items-center gap-3 px-3 text-[11px] font-medium text-muted-foreground hover:text-foreground"
      >
        <span className="uppercase tracking-wider">{source.errors.length ? t("sql.errorsTitle") : t("dock.checks")}</span>
        {counts.error > 0 && <span className="flex items-center gap-1 text-destructive">{SEVERITY_ICON.error}{counts.error}</span>}
        {counts.warning > 0 && <span className="flex items-center gap-1">{SEVERITY_ICON.warning}{counts.warning}</span>}
        {counts.info > 0 && <span className="flex items-center gap-1">{SEVERITY_ICON.info}{counts.info}</span>}
        <ChevronDown className={cn("ml-auto size-3.5 transition-transform", !isOpen && "-rotate-90")} />
      </button>
      {isOpen && (
        <ul className="min-h-0 overflow-y-auto pb-1">
          {rows.map((r) => (
            <li key={r.key} className="flex items-start pr-2">
              <button
                type="button"
                onClick={() => {
                  if (r.line) onReveal(r.line);
                  if (r.table) selectTable(r.table);
                }}
                className="flex min-w-0 flex-1 items-start gap-2 px-3 py-1 text-left text-[12px] leading-snug hover:bg-muted/60"
              >
                <span className="mt-px">{SEVERITY_ICON[r.severity]}</span>
                <span className="min-w-0 flex-1">{r.message}</span>
                {r.line && <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground">{t("sql.line", { line: r.line })}</span>}
              </button>
              {r.issue && <QuickFixButton issue={r.issue} className="mt-0.5" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
