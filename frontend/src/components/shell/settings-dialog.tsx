import type { Dialect } from "@sketchema/core";
import {
  Check,
  Cloud,
  CloudOff,
  Database,
  ExternalLink,
  FolderOpen,
  Info,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  UserRound,
} from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { detectLocale, type LanguagePreference, LOCALES, type MessageKey, t } from "@/i18n";
import { api, ApiError } from "@/lib/api";
import { type ProjectMeta, parseTime, projectsRepo } from "@/lib/projects-repo";
import { formatDate, timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/account";
import { DEFAULT_CLOUD_URL, isDesktop, usePreferences } from "@/store/preferences";
import { useProjectsStore } from "@/store/projects";
import { type SettingsSection, useSettingsDialog } from "@/store/settings-dialog";
import { type ThemePref, useThemeStore } from "@/store/theme";
import { useViewStore } from "@/store/view";
import { syncLabel } from "./account-menu";
import { Avatar } from "./avatar";
import { projectColor } from "./project-tabs";
import { DIALECTS } from "./top-bar";

const SECTIONS: { id: SettingsSection; icon: typeof UserRound }[] = [
  { id: "profile", icon: UserRound },
  { id: "preferences", icon: SlidersHorizontal },
  { id: "account", icon: Cloud },
  { id: "data", icon: Database },
  { id: "about", icon: Info },
];

const sectionLabel = (id: SettingsSection) => t(`settings.section.${id}` as MessageKey);
const sectionDescription = (id: SettingsSection) => t(`settings.section.${id}Desc` as MessageKey);

/** Settings in a centered modal with a sidebar of sections. */
export function SettingsDialog() {
  const open = useSettingsDialog((s) => s.open);
  const section = useSettingsDialog((s) => s.section);
  const { setSection, close } = useSettingsDialog.getState();
  const current = SECTIONS.find((s) => s.id === section)!;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="h-[min(600px,calc(100dvh-4rem))] gap-0 overflow-hidden p-0 sm:max-w-[840px]">
        <div className="grid h-full min-h-0 grid-cols-[208px_1fr]">
          <nav className="flex flex-col gap-0.5 border-r bg-sidebar p-3" aria-label={t("settings.sections")}>
            <div className="px-2 pt-1 pb-3 text-sm font-semibold">{t("settings.title")}</div>
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                aria-current={s.id === section ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded-md px-2 text-left text-[13px] transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  s.id === section ? "bg-background font-medium text-foreground shadow-xs ring-1 ring-border" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <s.icon className="size-4" />
                {sectionLabel(s.id)}
              </button>
            ))}
          </nav>
          <div className="flex min-h-0 flex-col">
            <header className="border-b px-7 pt-6 pb-4">
              <DialogTitle className="text-base">{sectionLabel(current.id)}</DialogTitle>
              <DialogDescription className="mt-0.5 text-xs">{sectionDescription(current.id)}</DialogDescription>
            </header>
            <ScrollArea className="min-h-0 flex-1">
              <div className="space-y-6 px-7 py-6">
                {section === "profile" && <ProfileSection />}
                {section === "preferences" && <PreferencesSection />}
                {section === "account" && <AccountSection />}
                {section === "data" && <DataSection />}
                {section === "about" && <AboutSection />}
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------- parts */

function Row({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,260px)] items-center gap-6">
      <div className="min-w-0">
        <div className="text-[13px] font-medium">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
      </div>
      <div className="flex min-w-0 justify-end">{children}</div>
    </div>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      {title && <h3 className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>}
      <div className="space-y-4 rounded-xl border bg-card/50 p-4">{children}</div>
    </section>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; icon?: typeof Sun }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border bg-muted/50 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            o.value === value ? "bg-background font-medium text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.icon && <o.icon className="size-3.5" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border bg-card/50 p-4">
      <div className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className="mt-1 truncate text-xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

/* ----------------------------------------------------------------- profile */

function ProfileSection() {
  const user = useAccountStore((s) => s.user);
  const localName = usePreferences((s) => s.localName);
  const [name, setName] = useState(user?.name ?? localName);
  const [state, setState] = useState<"idle" | "saving" | "saved" | string>("idle");
  const current = user?.name ?? localName;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (clean === current) return;
    if (!user) {
      usePreferences.getState().set({ localName: clean });
      setState("saved");
      return;
    }
    setState("saving");
    try {
      await useAccountStore.getState().updateName(clean);
      setState("saved");
    } catch (err) {
      setState(err instanceof Error ? err.message : t("settings.couldNotSave"));
    }
  };

  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar name={name || current} seed={user?.id} size={56} />
        <div className="min-w-0">
          <div className="truncate text-base font-semibold">{current || t("account.localProfile")}</div>
          <div className="truncate text-xs text-muted-foreground">
            {user ? t("settings.memberLine", { email: user.email, date: formatDate(user.createdAt) }) : t("settings.localOnly")}
          </div>
        </div>
      </div>
      <Group>
        <form onSubmit={save} className="space-y-4">
          <Row label={t("settings.name")} hint={user ? t("settings.nameHintAccount") : t("settings.nameHintLocal")}>
            <div className="flex w-full gap-2">
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setState("idle");
                }}
                maxLength={80}
                placeholder={t("settings.namePlaceholder")}
                className="h-8 text-[13px]"
                aria-label={t("settings.name")}
              />
              <Button type="submit" size="sm" variant="outline" disabled={name.trim() === current || state === "saving" || (!!user && !name.trim())}>
                {state === "saving" ? <Loader2 className="size-3.5 animate-spin" /> : state === "saved" ? <Check className="size-3.5" /> : t("settings.save")}
              </Button>
            </div>
          </Row>
          {state !== "idle" && state !== "saving" && state !== "saved" && <p className="text-xs text-destructive">{state}</p>}
          <Row label={t("settings.email")} hint={user ? t("settings.emailHint") : undefined}>
            <span className="truncate text-[13px] text-muted-foreground">{user?.email ?? "—"}</span>
          </Row>
        </form>
      </Group>
      {!user && (
        <p className="text-xs text-muted-foreground">
          <button type="button" className="font-medium text-primary hover:underline" onClick={() => useSettingsDialog.getState().setSection("account")}>
            {t("settings.signIn")}
          </button>{" "}
          {t("settings.signInToKeep")}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------- preferences */

function PreferencesSection() {
  const theme = useThemeStore((s) => s.pref);
  const defaultDialect = usePreferences((s) => s.defaultDialect);
  const language = usePreferences((s) => s.language);
  const labels = useViewStore((s) => s.labels);
  const cloudUrl = usePreferences((s) => s.cloudUrl);
  const signedIn = useAccountStore((s) => s.user !== null);
  const [url, setUrl] = useState(cloudUrl);
  const [check, setCheck] = useState<"idle" | "checking" | "ok" | string>("idle");

  const testServer = async () => {
    setCheck("checking");
    try {
      const r = await api<{ version: string }>("GET", "/api/health", { base: url.replace(/\/+$/, "") });
      setCheck(`ok:${r.version}`);
    } catch (e) {
      setCheck(e instanceof ApiError ? e.message : t("settings.cannotReach"));
    }
  };
  const saveServer = async () => {
    if (signedIn) await useAccountStore.getState().signOut();
    usePreferences.getState().set({ cloudUrl: url.trim() || DEFAULT_CLOUD_URL });
  };

  return (
    <>
      <Group title={t("settings.appearance")}>
        <Row label={t("settings.language")} hint={t("settings.languageHint")}>
          <Select value={language} onValueChange={(v) => usePreferences.getState().set({ language: v as LanguagePreference })}>
            <SelectTrigger size="sm" className="w-52 text-[13px]" aria-label={t("settings.language")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="system">{t("settings.languageSystem", { name: LOCALES.find((l) => l.code === detectLocale())?.name ?? "English" })}</SelectItem>
              {LOCALES.map((l) => (
                <SelectItem key={l.code} value={l.code} lang={l.code}>
                  {l.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
        <Row label={t("settings.theme")}>
          <Segmented<ThemePref>
            label={t("settings.theme")}
            value={theme}
            onChange={(v) => useThemeStore.getState().setPref(v)}
            options={[
              { value: "light", label: t("theme.light"), icon: Sun },
              { value: "dark", label: t("theme.dark"), icon: Moon },
              { value: "system", label: t("theme.system"), icon: Monitor },
            ]}
          />
        </Row>
        <Row label={t("settings.relationLabels")} hint={t("settings.relationLabelsHint")}>
          <Segmented
            label={t("settings.relationLabels")}
            value={labels === "cardinality" ? "all" : "hover"}
            onChange={(v) => useViewStore.getState().setLabels(v === "all" ? "cardinality" : "focus")}
            options={[
              { value: "hover", label: t("settings.onHover") },
              { value: "all", label: t("settings.always") },
            ]}
          />
        </Row>
      </Group>
      <Group title={t("settings.newProjects")}>
        <Row label={t("settings.defaultDialect")} hint={t("settings.defaultDialectHint")}>
          <Select value={defaultDialect} onValueChange={(v) => usePreferences.getState().set({ defaultDialect: v as Dialect })}>
            <SelectTrigger size="sm" className="w-44 text-[13px]" aria-label={t("settings.defaultDialect")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIALECTS.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
      </Group>
      {isDesktop && (
        <Group title={t("settings.cloudServer")}>
          <Row label={t("settings.serverAddress")} hint={signedIn ? t("settings.serverHintSignedIn") : t("settings.serverHint")}>
            <Input value={url} onChange={(e) => (setUrl(e.target.value), setCheck("idle"))} className="h-8 font-mono text-xs" spellCheck={false} aria-label={t("settings.serverAddress")} />
          </Row>
          <div className="flex items-center justify-end gap-2">
            <span className={cn("mr-auto text-xs", check.startsWith("ok:") ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
              {check === "checking" ? t("settings.checking") : check.startsWith("ok:") ? t("settings.reachable", { version: check.slice(3) }) : check === "idle" ? "" : check}
            </span>
            <Button size="sm" variant="ghost" onClick={testServer} disabled={check === "checking"}>
              {t("settings.test")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => void saveServer()} disabled={url.trim() === cloudUrl}>
              {t("settings.save")}
            </Button>
          </div>
        </Group>
      )}
    </>
  );
}

/* ----------------------------------------------------------------- account */

function AccountSection() {
  const user = useAccountStore((s) => s.user);
  const session = useAccountStore((s) => s.session);
  const sync = useAccountStore((s) => s.sync);
  const syncError = useAccountStore((s) => s.syncError);
  const lastSyncAt = useAccountStore((s) => s.lastSyncAt);
  const cloudCount = useAccountStore((s) => s.cloudCount);

  if (!user) return <SignInForm />;
  return (
    <>
      <Group title={t("settings.signedIn")}>
        <Row label={t("settings.email")}>
          <span className="truncate text-[13px]">{user.email}</span>
        </Row>
        <Row label={t("settings.memberSince")}>
          <span className="text-[13px] text-muted-foreground">{formatDate(user.createdAt)}</span>
        </Row>
        <Row label={t("settings.session")} hint={t("settings.sessionHint")}>
          <span className="text-[13px] text-muted-foreground">{t("settings.until", { date: formatDate(session?.expiresAt) })}</span>
        </Row>
      </Group>
      <Group title={t("settings.sync")}>
        <Row
          label={syncLabel(sync, lastSyncAt)}
          hint={sync === "error" || sync === "offline" ? syncError : cloudCount == null ? t("settings.syncHintUnknown") : t("settings.syncHint", { count: cloudCount })}
        >
          <Button size="sm" variant="outline" onClick={() => void useAccountStore.getState().syncNow()} disabled={sync === "syncing"}>
            <RefreshCw className={cn("size-3.5", sync === "syncing" && "animate-spin")} />
            {t("sync.now")}
          </Button>
        </Row>
      </Group>
      <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => void useAccountStore.getState().signOut()}>
        <LogOut className="size-3.5" />
        {t("account.signOut")}
      </Button>
      <p className="-mt-3 text-xs text-muted-foreground">{t("settings.signOutKeeps")}</p>
    </>
  );
}

function SignInForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const acc = useAccountStore.getState();
      if (mode === "signin") await acc.signIn(email, password);
      else await acc.signUp(email, password, name);
    } catch (err) {
      setError(err instanceof ApiError && err.offline ? t("settings.cloudUnreachable") : err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex gap-3 rounded-xl border bg-muted/40 p-4 text-xs text-muted-foreground">
        <CloudOff className="mt-0.5 size-4 shrink-0" />
        <p>
          {t("settings.signedOutIntro")}
        </p>
      </div>
      <Group>
        <Segmented
          label={t("settings.signInOrCreate")}
          value={mode}
          onChange={(m) => (setMode(m), setError(null))}
          options={[
            { value: "signin", label: t("settings.signIn") },
            { value: "signup", label: t("settings.createAccount") },
          ]}
        />
        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="acc-name" className="text-xs">
                {t("settings.name")}
              </Label>
              <Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" className="h-9" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="acc-email" className="text-xs">
              {t("settings.email")}
            </Label>
            <Input id="acc-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required className="h-9" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-password" className="text-xs">
              {t("settings.password")}
            </Label>
            <Input
              id="acc-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              minLength={mode === "signup" ? 8 : undefined}
              required
              className="h-9"
            />
            {mode === "signup" && <p className="text-[11px] text-muted-foreground">{t("settings.passwordHint")}</p>}
          </div>
          {error && (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            {mode === "signin" ? t("settings.signIn") : t("settings.createAccount")}
          </Button>
        </form>
      </Group>
    </>
  );
}

/* -------------------------------------------------------------------- data */

function DataSection() {
  const metas = useProjectsStore((s) => s.metas);
  const activate = useProjectsStore((s) => s.activate);
  const token = useAccountStore((s) => s.session?.token);
  const cloudCount = useAccountStore((s) => s.cloudCount);
  const [location, setLocation] = useState<string | null>(null);
  const [inCloud, setInCloud] = useState<Set<string> | null>(null);
  const [deleted, setDeleted] = useState(0);

  useEffect(() => {
    const repo = projectsRepo();
    void repo.location().then(setLocation);
    void repo.listAll().then((all) => setDeleted(all.filter((p) => p.deletedAt).length));
    if (token) {
      api<ProjectMeta[]>("GET", "/api/projects", { token })
        .then((list) => setInCloud(new Set(list.map((p) => p.id))))
        .catch(() => setInCloud(null));
    }
  }, [token]);

  const sorted = [...metas].sort((a, b) => parseTime(b.updatedAt) - parseTime(a.updatedAt));
  const last = sorted[0];

  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t("settings.onDevice")} value={metas.length} hint={deleted ? t("settings.deletedKept", { count: deleted }) : t("settings.projectsUnit", { count: metas.length })} />
        <Stat label={t("settings.inCloud")} value={token ? (cloudCount ?? inCloud?.size ?? "…") : "—"} hint={token ? t("settings.projectsUnit", { count: cloudCount ?? inCloud?.size ?? 0 }) : t("settings.notSignedIn")} />
        <Stat label={t("settings.lastChange")} value={last ? timeAgo(last.updatedAt) : "—"} hint={last?.name} />
      </div>
      <Group title={t("settings.storage")}>
        <Row label={t("settings.savedIn")} hint={isDesktop ? t("settings.sqliteFile") : t("settings.browserStorageHint")}>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <FolderOpen className="size-3.5 shrink-0" />
            <span className="truncate font-mono" title={location ?? ""}>
              {location === null ? "…" : location || t("settings.browserStorage")}
            </span>
          </span>
        </Row>
      </Group>
      <section className="space-y-3">
        <h3 className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{t("settings.projects")}</h3>
        <ul className="divide-y overflow-hidden rounded-xl border">
          {sorted.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  void activate(p.id);
                  useSettingsDialog.getState().close();
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/60"
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: projectColor(p.id) }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{p.name}</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {t("settings.editedCreated", { edited: timeAgo(p.updatedAt), created: formatDate(p.createdAt) })}
                  </span>
                </span>
                {token &&
                  (inCloud?.has(p.id) ? (
                    <Cloud className="size-3.5 text-muted-foreground" aria-label={t("settings.inCloud")} />
                  ) : (
                    <CloudOff className="size-3.5 text-muted-foreground/60" aria-label={t("settings.notInCloud")} />
                  ))}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------- about */

function AboutSection() {
  const [version, setVersion] = useState<string>("");
  useEffect(() => {
    const app = (window as unknown as { go?: { main?: { App?: { AppVersion(): Promise<string> } } } }).go?.main?.App;
    if (app) void app.AppVersion().then(setVersion);
    else void api<{ version: string }>("GET", "/api/health").then((r) => setVersion(`${r.version} (web)`), () => setVersion(t("settings.webPreview")));
  }, []);
  return (
    <Group>
      <Row label={t("settings.version")}>
        <span className="font-mono text-xs text-muted-foreground">{version || "…"}</span>
      </Row>
      <Row label={t("settings.runsAs")}>
        <span className="text-[13px] text-muted-foreground">{isDesktop ? t("settings.desktopApp") : t("settings.webApp")}</span>
      </Row>
      <Row label={t("settings.license")} hint={t("settings.licenseHint")}>
        <span className="text-[13px] text-muted-foreground">AGPL-3.0</span>
      </Row>
      <Row label={t("settings.source")}>
        <a href="https://github.com/igorcm3/sketchema" target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[13px] text-primary hover:underline">
          github.com/igorcm3/sketchema
          <ExternalLink className="size-3" />
        </a>
      </Row>
    </Group>
  );
}
