import { type MessageKey, type Params, t } from "@/i18n";
import type { Action } from "./actions";
import { formatDateTime } from "./time";

/** "Moved users", "Undid: Added table orders"… in the interface language. */
export function actionLabel(a: Action, tr: (key: MessageKey, params?: Params) => string = t): string {
  const p = a.params ?? {};
  if (a.kind === "undo" || a.kind === "redo") {
    const { of, ...rest } = p;
    return tr(`action.${a.kind}`, { what: actionLabel({ kind: (of ?? "edit") as Action["kind"], params: rest }, tr) });
  }
  if (a.kind === "quick-fix") return tr(`fix.${p.fix}` as MessageKey, p);
  if (a.kind === "restore-version") return tr("action.restore-version", { when: formatDateTime(p.when) });
  if (a.kind === "set-dialect") return tr("action.set-dialect", { dialect: dialectName(p.dialect) });
  return tr(`action.${a.kind}` as MessageKey, p);
}

function dialectName(d: string | undefined): string {
  return d === "mysql" ? "MySQL" : d === "sqlite" ? "SQLite" : "PostgreSQL";
}
