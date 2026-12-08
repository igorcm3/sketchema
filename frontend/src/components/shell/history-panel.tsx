import type { SchemaModel } from "@sketchema/core";
import { diffLines } from "diff";
import { History, Loader2, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CodeBlock, CodeBlockCopyButton, CodeBlockHeader, CodeBlockTitle } from "@/components/reui/code-block/code-block";
import { Timeline, TimelineContent, TimelineHeader, TimelineIndicator, TimelineItem, TimelineSeparator, TimelineTitle } from "@/components/reui/timeline";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { type MessageKey, type Params, useLocale, useT } from "@/i18n";
import { actionLabel } from "@/lib/action-label";
import { type Action, action } from "@/lib/actions";
import { onProjectChanged } from "@/lib/events";
import { projectsRepo, type Version } from "@/lib/projects-repo";
import { formatDateTime, timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import { forgetLatest, parseActions, syncVersions } from "@/lib/versions";
import { useAccountStore } from "@/store/account";
import { useProjectsStore } from "@/store/projects";
import { useSchemaStore } from "@/store/schema";
import { toast } from "@/store/toast";
import { useViewStore } from "@/store/view";
import { Avatar } from "./avatar";

type T = (key: MessageKey, params?: Params) => string;

/** Who made a version, as shown in the timeline. */
function authorName(v: Version, t: T) {
  return v.author || t("history.you");
}

/** A unified diff of two texts as one listing with added and removed line numbers. */
function unified(before: string, after: string) {
  const parts = diffLines(before, after);
  const lines: string[] = [];
  const added: number[] = [];
  const removed: number[] = [];
  for (const p of parts) {
    const chunk = p.value.replace(/\n$/, "").split("\n");
    for (const l of chunk) {
      lines.push(l);
      if (p.added) added.push(lines.length);
      else if (p.removed) removed.push(lines.length);
    }
  }
  return { code: lines.join("\n"), added, removed };
}

function dayLabel(iso: string, locale: string, t: T) {
  const d = new Date(iso);
  const today = new Date();
  const days = Math.round((new Date(today.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000);
  if (days === 0) return t("history.today");
  if (days === 1) return t("history.yesterday");
  return d.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
}

/**
 * Audit timeline of the active project: every saved version with who made it
 * and what they did, and the SQL or DBML diff against the version before.
 */
export function HistoryPanel() {
  const open = useViewStore((s) => s.historyOpen);
  const setOpen = useViewStore((s) => s.setHistoryOpen);
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex h-[min(820px,88vh)] w-[min(1180px,94vw)] flex-col gap-0 overflow-hidden p-0 sm:max-w-none" aria-describedby={undefined}>
        <DialogTitle className="sr-only">{t("history.title")}</DialogTitle>
        {open && <HistoryBody />}
      </DialogContent>
    </Dialog>
  );
}

function HistoryBody() {
  const t = useT();
  const locale = useLocale();
  const projectId = useProjectsStore((s) => s.activeId);
  const projectName = useProjectsStore((s) => s.metas.find((m) => m.id === s.activeId)?.name ?? "");
  const token = useAccountStore((s) => s.session?.token);
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Load the list, sync with the cloud when signed in, and refresh after each save.
  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    const load = async () => {
      const list = await projectsRepo().listVersions(projectId);
      if (alive) setVersions(list);
    };
    void load();
    if (token) {
      setSyncing(true);
      syncVersions(token, projectId)
        .then((n) => (n ? load() : undefined))
        .catch(() => {})
        .finally(() => alive && setSyncing(false));
    }
    const off = onProjectChanged((id) => id === projectId && void setTimeout(load, 50));
    return () => {
      alive = false;
      off();
    };
  }, [projectId, token]);

  const current = selected ?? versions?.[0]?.id ?? null;
  const index = versions?.findIndex((v) => v.id === current) ?? -1;

  if (!projectId) return null;

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="flex w-[330px] shrink-0 flex-col border-r bg-sidebar">
        <div className="flex items-center gap-2 border-b px-4 py-3.5">
          <History className="size-4 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">{t("history.title")}</div>
            <DialogDescription className="truncate text-xs">{projectName}</DialogDescription>
          </div>
          {syncing && <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-label={t("history.syncing")} />}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" data-history-list>
          {versions === null ? (
            <Loader2 className="mx-auto mt-8 size-4 animate-spin text-muted-foreground" />
          ) : versions.length === 0 ? (
            <p className="mt-6 text-center text-xs text-muted-foreground">{t("history.empty")}</p>
          ) : (
            <VersionTimeline versions={versions} current={current} onSelect={setSelected} t={t} locale={locale} />
          )}
        </div>
        <p className="border-t px-4 py-2.5 text-[11px] leading-snug text-muted-foreground">{t(token ? "history.footerCloud" : "history.footerLocal")}</p>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">
        {versions && index >= 0 ? (
          <VersionDetail key={current} projectId={projectId} version={versions[index]} previous={versions[index + 1]} isLatest={index === 0} t={t} />
        ) : (
          <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">{versions === null ? "" : t("history.pick")}</div>
        )}
      </section>
    </div>
  );
}

function VersionTimeline({ versions, current, onSelect, t, locale }: { versions: Version[]; current: string | null; onSelect: (id: string) => void; t: T; locale: string }) {
  // Group by day, newest first.
  const groups: { day: string; items: Version[] }[] = [];
  for (const v of versions) {
    const day = dayLabel(v.createdAt, locale, t);
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] });
    groups.at(-1)!.items.push(v);
  }
  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <div key={g.day}>
          <div className="mb-3 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{g.day}</div>
          <Timeline value={g.items.length}>
            {g.items.map((v, i) => {
              const acts = parseActions(v);
              const on = v.id === current;
              return (
                <TimelineItem key={v.id} step={i + 1} className="ms-7! not-last:pb-4!">
                  <TimelineHeader>
                    <TimelineSeparator className="-left-[18px]! bg-border!" />
                    <TimelineIndicator className={cn("-left-[18px]! flex size-6! items-center justify-center border-0! bg-transparent p-0")}>
                      <Avatar name={authorName(v, t)} seed={v.author || "you"} size={22} className={cn("ring-2 ring-sidebar", on && "ring-primary")} />
                    </TimelineIndicator>
                  </TimelineHeader>
                  <button
                    type="button"
                    onClick={() => onSelect(v.id)}
                    aria-current={on || undefined}
                    className={cn(
                      "-mt-1 w-full rounded-lg border border-transparent px-2.5 py-1.5 text-left transition-colors hover:bg-muted/70",
                      on && "border-border bg-background shadow-xs",
                    )}
                  >
                    <TimelineTitle className="line-clamp-2 text-[12.5px] leading-snug">{summary(acts, t)}</TimelineTitle>
                    <TimelineContent className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                      <span className="truncate">{authorName(v, t)}</span>
                      <span aria-hidden>·</span>
                      <time dateTime={v.updatedAt} title={formatDateTime(v.updatedAt)} className="shrink-0">
                        {timeAgo(v.updatedAt)}
                      </time>
                    </TimelineContent>
                  </button>
                </TimelineItem>
              );
            })}
          </Timeline>
        </div>
      ))}
    </div>
  );
}

/** "Moved users, added orders.id and 3 more". */
function summary(acts: Action[], t: T) {
  if (!acts.length) return t("action.edit");
  const labels = acts.map((a) => actionLabel(a, t));
  const unique = labels.filter((l, i) => labels.indexOf(l) === i);
  if (unique.length <= 2) return unique.join(" · ");
  return `${unique.slice(0, 2).join(" · ")} ${t("history.more", { count: unique.length - 2 })}`;
}

function VersionDetail({ projectId, version, previous, isLatest, t }: { projectId: string; version: Version; previous?: Version; isLatest: boolean; t: T }) {
  const [lang, setLang] = useState<"sql" | "dbml">("sql");
  const [full, setFull] = useState<{ cur: Version; prev?: Version } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const repo = projectsRepo();
    Promise.all([repo.getVersion(projectId, version.id), previous ? repo.getVersion(projectId, previous.id) : Promise.resolve(undefined)])
      .then(([cur, prev]) => alive && setFull({ cur, prev }))
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [projectId, version.id, previous]);

  const diff = useMemo(() => (full ? unified(full.prev?.[lang] ?? "", full.cur[lang] ?? "") : null), [full, lang]);

  // Bring the first change into view.
  useEffect(() => {
    if (!diff) return;
    const id = requestAnimationFrame(() => {
      const first = scroller.current?.querySelector('[data-diff="added"], [data-diff="removed"]');
      first?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(id);
  }, [diff]);

  const acts = parseActions(version);

  const restore = () => {
    if (!full?.cur.model) return;
    try {
      const model = JSON.parse(full.cur.model) as SchemaModel;
      useSchemaStore.getState().commit(model, action("restore-version", { when: version.updatedAt }));
      forgetLatest(projectId);
      toast(t("history.restored"));
      useViewStore.getState().setHistoryOpen(false);
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error");
    }
  };

  return (
    <>
      <header className="flex items-start gap-3 border-b px-5 py-3.5 pr-12">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{formatDateTime(version.updatedAt)}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {authorName(version, t)}
            {isLatest && <span className="ml-2 rounded-full bg-primary/12 px-1.5 py-px text-[10.5px] font-medium text-primary">{t("history.current")}</span>}
          </div>
          <ul className="mt-2 flex flex-wrap gap-1">
            {acts.slice(0, 12).map((a, i) => (
              <li key={i} className="rounded-md border bg-muted/40 px-1.5 py-0.5 text-[11px] text-muted-foreground">
                {actionLabel(a, t)}
              </li>
            ))}
            {acts.length > 12 && <li className="px-1 text-[11px] text-muted-foreground">{t("history.more", { count: acts.length - 12 })}</li>}
          </ul>
        </div>
        {!isLatest && (
          <Button size="sm" variant="outline" onClick={restore} disabled={!full?.cur.model} className="shrink-0">
            <RotateCcw className="size-3.5" />
            {t("history.restore")}
          </Button>
        )}
      </header>
      <div className="flex items-center gap-3 border-b px-5 py-2">
        <Tabs value={lang} onValueChange={(v) => setLang(v as "sql" | "dbml")}>
          <TabsList className="h-7">
            <TabsTrigger value="sql" className="text-xs">SQL</TabsTrigger>
            <TabsTrigger value="dbml" className="text-xs">DBML</TabsTrigger>
          </TabsList>
        </Tabs>
        {diff && (
          <span className="flex items-center gap-2 font-mono text-[11px]" data-diff-stats>
            <span className="text-emerald-600 dark:text-emerald-400">+{diff.added.length}</span>
            <span className="text-destructive">−{diff.removed.length}</span>
          </span>
        )}
        <span className="ml-auto text-[11px] text-muted-foreground">
          {previous ? t("history.comparedTo", { when: timeAgo(previous.updatedAt) }) : t("history.firstVersion")}
        </span>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto p-4">
        {error ? (
          <p className="text-xs text-destructive">{error}</p>
        ) : !diff ? (
          <Loader2 className="mx-auto mt-10 size-4 animate-spin text-muted-foreground" />
        ) : (
          <>
            {diff.added.length + diff.removed.length === 0 && (
              <p className="mb-3 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">{t(`history.noChanges.${lang}`)}</p>
            )}
            <CodeBlock code={diff.code} language={lang === "sql" ? "sql" : "text"} showLineNumbers diff={{ added: diff.added, removed: diff.removed }}>
              <CodeBlockHeader>
                <CodeBlockTitle>{lang === "sql" ? "schema.sql" : "schema.dbml"}</CodeBlockTitle>
                <CodeBlockCopyButton className="ml-auto" />
              </CodeBlockHeader>
            </CodeBlock>
          </>
        )}
      </div>
    </>
  );
}
