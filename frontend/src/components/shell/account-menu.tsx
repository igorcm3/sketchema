import { Cloud, CloudOff, LogIn, LogOut, RefreshCw, Settings, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { t } from "@/i18n";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import { type SyncState, useAccountStore } from "@/store/account";
import { usePreferences } from "@/store/preferences";
import { useSettingsDialog } from "@/store/settings-dialog";
import { Avatar } from "./avatar";

const isMac = typeof navigator !== "undefined" && navigator.userAgent.includes("Mac");

export function syncLabel(sync: SyncState, lastSyncAt: string | null): string {
  switch (sync) {
    case "syncing":
      return t("sync.syncing");
    case "offline":
      return t("sync.offline");
    case "error":
      return t("sync.failed");
    default:
      return lastSyncAt ? t("sync.synced", { when: timeAgo(lastSyncAt) }) : t("sync.never");
  }
}

/** Avatar in the top bar: account state, settings, sign in/out. */
export function AccountMenu() {
  const user = useAccountStore((s) => s.user);
  const sync = useAccountStore((s) => s.sync);
  const lastSyncAt = useAccountStore((s) => s.lastSyncAt);
  const localName = usePreferences((s) => s.localName);
  const show = useSettingsDialog((s) => s.show);
  const name = user?.name ?? localName;
  const dot = !user ? null : sync === "synced" || sync === "idle" ? "bg-emerald-500" : sync === "syncing" ? "bg-primary animate-pulse" : "bg-brand-amber";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative rounded-full p-0" aria-label={user ? t("account.button", { name: user.name }) : t("account.buttonSignedOut")}>
          <Avatar name={name} seed={user?.id} size={26} className="ring-1 ring-border" />
          {dot && <span className={cn("absolute right-0 bottom-0 size-2 rounded-full ring-2 ring-sidebar", dot)} aria-hidden="true" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="flex items-center gap-3 px-2 py-2">
          <Avatar name={name} seed={user?.id} size={36} />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{user?.name ?? (localName || t("account.localProfile"))}</div>
            <div className="truncate text-xs text-muted-foreground">{user?.email ?? t("account.notSignedIn")}</div>
          </div>
        </div>
        {user && (
          <div className="flex items-center gap-2 px-2 pb-2 text-xs text-muted-foreground">
            {sync === "offline" || sync === "error" ? <CloudOff className="size-3.5" /> : <Cloud className="size-3.5" />}
            <span className="truncate">{syncLabel(sync, lastSyncAt)}</span>
          </div>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => show("profile")}>
          <UserRound className="size-3.5" />
          {t("settings.profile")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => show("preferences")}>
          <Settings className="size-3.5" />
          {t("settings.title")}
          <DropdownMenuShortcut>{isMac ? "⌘," : "Ctrl+,"}</DropdownMenuShortcut>
        </DropdownMenuItem>
        {user && (
          <DropdownMenuItem onSelect={() => void useAccountStore.getState().syncNow()} disabled={sync === "syncing"}>
            <RefreshCw className={cn("size-3.5", sync === "syncing" && "animate-spin")} />
            {t("sync.now")}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        {user ? (
          <DropdownMenuItem onSelect={() => void useAccountStore.getState().signOut()}>
            <LogOut className="size-3.5" />
            {t("account.signOut")}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => show("account")}>
            <LogIn className="size-3.5" />
            {t("account.signInToSync")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
