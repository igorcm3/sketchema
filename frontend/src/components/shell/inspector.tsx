import { type Column, findReferencingColumns, type Issue, TABLE_PALETTE, type Table, validateColumnName } from "@sketchema/core";
import {
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  GripVertical,
  Info,
  KeyRound,
  Link2,
  MousePointerClick,
  Pencil,
  Plus,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Sortable, SortableItem, SortableItemHandle, SortableOverlay } from "@/components/reui/sortable";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { t, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { useLayoutStore } from "@/store/layout";
import { useLintIssues } from "@/store/lint";
import { useRelationDialog } from "@/store/relation-dialog";
import { useSchemaStore } from "@/store/schema";
import { issueMessage, QuickFixButton } from "./quick-fix";
import { type PendingRename, RenameCascadeDialog } from "./rename-dialog";
import { TypePicker } from "./type-picker";

const SEVERITY = {
  error: { icon: AlertCircle, cls: "text-destructive", dot: "bg-destructive" },
  warning: { icon: AlertTriangle, cls: "text-brand-amber", dot: "bg-brand-amber" },
  info: { icon: Info, cls: "text-primary", dot: "bg-primary/70" },
} as const;

function worst(issues: Issue[]): Issue["severity"] | null {
  return issues.find((i) => i.severity === "error")?.severity ?? issues.find((i) => i.severity === "warning")?.severity ?? issues[0]?.severity ?? null;
}

function IssueDot({ issues }: { issues: Issue[] }) {
  const sev = worst(issues);
  if (!sev) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("size-1.5 shrink-0 rounded-full", SEVERITY[sev].dot)} aria-label={t("inspector.checks", { count: issues.length })} />
      </TooltipTrigger>
      <TooltipContent className="max-w-64">
        {issues.map((i) => (
          <p key={i.id}>{issueMessage(i)}</p>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

/** Text that turns into an input on double-click. Enter commits, Escape cancels. */
function InlineEdit({
  value,
  editing,
  error,
  label,
  onStart,
  onCommit,
  onCancel,
  className,
  inputClassName,
}: {
  value: string;
  editing: boolean;
  error: string | null;
  label: string;
  onStart: () => void;
  onCommit: (value: string) => void;
  onCancel: () => void;
  className?: string;
  inputClassName?: string;
}) {
  const cancelled = useRef(false);
  if (!editing) {
    return (
      <span className={cn("min-w-0 flex-1 cursor-text truncate rounded px-1 py-0.5 hover:bg-muted", className)} onDoubleClick={onStart} title={t("inspector.dblRename")}>
        {value}
      </span>
    );
  }
  return (
    <input
      autoFocus
      size={1}
      defaultValue={value}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault(); // otherwise the same keypress activates whatever the dialog focuses next
          onCommit(e.currentTarget.value);
        }
        if (e.key === "Escape") {
          cancelled.current = true;
          onCancel();
        }
        e.stopPropagation(); // keep dnd-kit keyboard sensor out of the input
      }}
      onBlur={(e) => {
        if (cancelled.current) cancelled.current = false;
        else onCommit(e.currentTarget.value);
      }}
      aria-invalid={error ? true : undefined}
      aria-label={label}
      className={cn(
        "w-full min-w-0 flex-1 rounded border bg-background px-1 py-0.5 font-sans text-[12.5px] outline-none focus:ring-2 focus:ring-ring/40",
        error ? "border-destructive focus:ring-destructive/30" : "border-primary/50",
        inputClassName,
      )}
    />
  );
}

/** Text input that saves on Enter or blur. */
function FieldInput({ value, placeholder, label, mono, onSave }: { value: string; placeholder?: string; label: string; mono?: boolean; onSave: (v: string) => void }) {
  // Parents key this by `value`, so outside changes reset the draft.
  const [draft, setDraft] = useState(value);
  return (
    <input
      size={1}
      aria-label={label}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== value && onSave(draft)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(value);
          e.currentTarget.blur();
        }
      }}
      className={cn(
        "h-8 w-full min-w-0 rounded-md border bg-background px-2 text-[12px] outline-none placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-ring/40",
        mono && "font-mono",
      )}
    />
  );
}

function Flag({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={cn("flex items-center gap-1.5 text-[12px]", disabled && "opacity-50")}>
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} disabled={disabled} />
      {label}
    </label>
  );
}

interface RowProps {
  tableId: string;
  col: Column;
  isFk: boolean;
  issues: Issue[];
  overlay?: boolean;
  editing?: boolean;
  expanded?: boolean;
  error?: string | null;
  onStart?: () => void;
  onCommit?: (value: string) => void;
  onCancel?: () => void;
  onToggle?: () => void;
}

function ColumnRow({ tableId, col, isFk, issues, overlay, editing, expanded, error, onStart, onCommit, onCancel, onToggle }: RowProps) {
  const { updateColumn, deleteColumn } = useSchemaStore.getState();
  const update = (patch: Parameters<typeof updateColumn>[2]) => updateColumn(tableId, col.name, patch);
  return (
    <div className={cn("rounded-lg border bg-card", overlay && "shadow-lg ring-2 ring-primary/30", (editing || expanded) && "border-primary/40")}>
      <div className="group/col flex h-9 min-w-0 select-none items-center gap-1 px-1.5 text-[12.5px]">
        <SortableItemHandle className="text-muted-foreground/60 hover:text-foreground">
          <GripVertical className="size-3.5" />
        </SortableItemHandle>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!!expanded}
          aria-label={t(expanded ? "inspector.hideDetails" : "inspector.showDetails", { column: col.name })}
          className="flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground/70 hover:bg-muted hover:text-foreground"
        >
          <ChevronRight className={cn("size-3.5 transition-transform", expanded && "rotate-90")} />
        </button>
        <span className="flex w-4 shrink-0 justify-center">
          {col.primaryKey ? <KeyRound className="size-3.5 text-brand-amber" /> : isFk ? <Link2 className="size-3.5 text-primary" /> : null}
        </span>
        <InlineEdit
          value={col.name}
          editing={!!editing}
          error={error ?? null}
          label={t("inspector.renameColumn", { column: col.name })}
          onStart={onStart ?? (() => {})}
          onCommit={onCommit ?? (() => {})}
          onCancel={onCancel ?? (() => {})}
        />
        {!editing && (
          <button
            type="button"
            onClick={onStart}
            className="hidden shrink-0 text-muted-foreground hover:text-foreground group-hover/col:block"
            aria-label={t("inspector.rename", { name: col.name })}
          >
            <Pencil className="size-3" />
          </button>
        )}
        <IssueDot issues={issues} />
        {!editing && <TypePicker value={col.type} onChange={(type) => update({ type })} />}
      </div>
      {editing && error && <p className="px-2 pb-1.5 text-[11px] text-destructive">{error}</p>}
      {expanded && !editing && (
        <div className="space-y-2.5 border-t px-3 py-2.5">
          <div className="grid grid-cols-[56px_1fr] items-center gap-x-2 gap-y-2">
            <span className="text-[11px] text-muted-foreground">{t("inspector.type")}</span>
            <TypePicker value={col.type} onChange={(type) => update({ type })} variant="field" />
            <span className="text-[11px] text-muted-foreground">{t("inspector.default")}</span>
            <FieldInput key={`d:${col.default ?? ""}`} label={t("inspector.defaultOf", { column: col.name })} value={col.default ?? ""} placeholder={t("inspector.defaultPlaceholder")} mono onSave={(v) => update({ default: v.trim() })} />
            <span className="text-[11px] text-muted-foreground">{t("inspector.note")}</span>
            <FieldInput key={`n:${col.note ?? ""}`} label={t("inspector.noteOf", { column: col.name })} value={col.note ?? ""} placeholder={t("inspector.notePlaceholder")} onSave={(v) => update({ note: v.trim() })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Flag label={t("node.pk")} checked={!!col.primaryKey} onChange={(v) => update({ primaryKey: v })} />
            <Flag label={t("inspector.notNull")} checked={!col.nullable || !!col.primaryKey} disabled={!!col.primaryKey} onChange={(v) => update({ nullable: !v })} />
            <Flag label={t("node.unique")} checked={!!col.unique} disabled={!!col.primaryKey} onChange={(v) => update({ unique: v })} />
            <Flag label={t("inspector.autoIncrement")} checked={!!col.autoIncrement} onChange={(v) => update({ autoIncrement: v })} />
          </div>
          {issues.map((i) => (
            <IssueLine key={i.id} issue={i} />
          ))}
          <Button variant="ghost" size="sm" className="h-7 w-full justify-start gap-1.5 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => deleteColumn(tableId, col.name)}>
            <Trash2 className="size-3.5" />
            {t("inspector.deleteColumn")}
          </Button>
        </div>
      )}
    </div>
  );
}

function IssueLine({ issue, onClick }: { issue: Issue; onClick?: () => void }) {
  const t = useT();
  const S = SEVERITY[issue.severity];
  const body = (
    <>
      <S.icon className={cn("mt-px size-3.5 shrink-0", S.cls)} />
      <span className="min-w-0 flex-1">{issueMessage(issue, t)}</span>
    </>
  );
  return (
    <div className="group/issue flex items-start gap-1">
      {onClick ? (
        <button type="button" onClick={onClick} className="flex min-w-0 flex-1 items-start gap-2 rounded-md px-2 py-1 text-left text-[12px] leading-snug hover:bg-muted">
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-start gap-2 text-[12px] leading-snug">{body}</div>
      )}
      <QuickFixButton issue={issue} className={onClick ? "mt-0.5" : "-mt-0.5"} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-xl font-semibold tracking-tight">{value}</div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="px-1">
      <h3 className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{children}</h3>
      {hint && <p className="text-[11px] text-muted-foreground/70">{hint}</p>}
    </div>
  );
}

function Overview() {
  const model = useSchemaStore((s) => s.model);
  const { selectTable, hoverTable, addTable } = useSchemaStore.getState();
  const issues = useLintIssues();
  const columns = model.tables.reduce((n, t) => n + t.columns.length, 0);
  return (
    <ScrollArea className="h-full bg-sidebar">
      <div className="space-y-5 p-4">
        <div className="flex items-start gap-2 pr-8">
          <div className="flex-1">
            <h2 className="text-sm font-semibold">{t("inspector.schema")}</h2>
            <p className="text-xs text-muted-foreground">{t("inspector.overview")}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label={t("inspector.tables")} value={model.tables.length} />
          <Stat label={t("inspector.relations")} value={model.refs.length} />
          <Stat label={t("inspector.columns")} value={columns} />
        </div>
        <div className="space-y-1">
          <SectionTitle>{t("inspector.tables")}</SectionTitle>
          {model.tables.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTable(t.id)}
              onMouseEnter={() => hoverTable(t.id)}
              onMouseLeave={() => hoverTable(null)}
              className="flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-muted"
            >
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: t.color }} />
              <span className="truncate">{t.name}</span>
              <IssueDot issues={issues.filter((i) => i.table === t.id)} />
              <span className="ml-auto font-mono text-[11px] text-muted-foreground">{t.columns.length}</span>
            </button>
          ))}
          <Button variant="ghost" size="sm" className="h-8 w-full justify-start gap-2 px-2 text-muted-foreground" onClick={() => addTable()}>
            <Plus className="size-3.5" />
            {t("canvas.addTable")}
          </Button>
        </div>
        {issues.length > 0 && (
          <div className="space-y-1">
            <SectionTitle>{t("dock.checks")}</SectionTitle>
            {issues.map((i) => (
              <IssueLine key={i.id} issue={i} onClick={i.table ? () => selectTable(i.table!) : undefined} />
            ))}
          </div>
        )}
        <div className="flex items-start gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
          <MousePointerClick className="mt-0.5 size-3.5 shrink-0" />
          {t("inspector.hint")}
        </div>
      </div>
    </ScrollArea>
  );
}

function ColorPicker({ color, onChange }: { color?: string; onChange: (c: string) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={t("inspector.color")} className="mt-1 size-3.5 shrink-0 rounded-[4px] ring-offset-2 ring-offset-sidebar hover:ring-2 hover:ring-ring/50" style={{ background: color }} />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2" align="start">
        <div className="flex gap-1.5">
          {TABLE_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={t("inspector.colorValue", { color: c })}
              onClick={() => onChange(c)}
              className={cn("size-6 rounded-md", c === color && "ring-2 ring-ring ring-offset-2 ring-offset-popover")}
              style={{ background: c }}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function Inspector() {
  const table = useSchemaStore((s) => s.model.tables.find((t) => t.id === s.selectedTableId));
  return table ? <TableInspector key={table.id} table={table} /> : <Overview />;
}

function TableInspector({ table }: { table: Table }) {
  const model = useSchemaStore((s) => s.model);
  const store = useSchemaStore.getState();
  const setRightOpen = useLayoutStore((s) => s.setRightOpen);
  const allIssues = useLintIssues();
  const [editing, setEditing] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  // A just-created table opens with its name ready to type.
  const [nameEditing, setNameEditing] = useState(() => useSchemaStore.getState().editTableNameId === table.id);
  const [nameError, setNameError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, setPending] = useState<PendingRename | null>(null);

  useEffect(() => {
    if (useSchemaStore.getState().editTableNameId) useSchemaStore.getState().clearEditTableName();
  }, []);


  const fk = new Set(model.refs.filter((r) => r.from.table === table.id).flatMap((r) => r.from.columns));
  const outgoing = model.refs.filter((r) => r.from.table === table.id);
  const incoming = model.refs.filter((r) => r.to.table === table.id);
  const issues = allIssues.filter((i) => i.table === table.id);
  const tableIssues = issues.filter((i) => !i.column);

  const startEdit = (name: string) => {
    setError(null);
    setEditing(name);
  };
  const cancelEdit = () => {
    setError(null);
    setEditing(null);
  };
  const commit = (from: string, raw: string) => {
    if (editing !== from) return; // blur after Enter/Escape already handled
    const to = raw.trim();
    if (to === from) return cancelEdit();
    const problem = validateColumnName(model, table.id, from, to);
    if (problem) return setError(problem);
    const referencing = findReferencingColumns(model, table.id, from, to);
    setEditing(null);
    setError(null);
    setExpanded((s) => (s.has(from) ? new Set([...s].map((n) => (n === from ? to : n))) : s));
    if (referencing.length) setPending({ tableId: table.id, tableName: table.name, from, to, referencing });
    else store.renameColumns([{ tableId: table.id, from, to }]);
  };
  const commitName = (raw: string) => {
    if (!nameEditing) return;
    const name = raw.trim();
    if (name === table.name) {
      setNameEditing(false);
      setNameError(null);
      return;
    }
    try {
      store.renameTable(table.id, name);
      setNameEditing(false);
      setNameError(null);
    } catch (e) {
      setNameError(e instanceof Error ? e.message : String(e));
    }
  };
  const addColumn = () => {
    const name = store.addColumn(table.id);
    setEditing(name);
  };
  const toggle = (name: string) =>
    setExpanded((s) => {
      const n = new Set(s);
      if (n.has(name)) n.delete(name);
      else n.add(name);
      return n;
    });

  return (
    <>
      <ScrollArea className="h-full bg-sidebar">
        <div className="space-y-5 p-4">
          <div className="space-y-1 pr-8">
            <div className="flex min-w-0 items-start gap-2">
              <ColorPicker color={table.color} onChange={(color) => useSchemaStore.setState((s) => ({ origin: null, model: { ...s.model, tables: s.model.tables.map((t) => (t.id === table.id ? { ...t, color } : t)) } }))} />
              <div className="group/name flex min-w-0 flex-1 items-center gap-1">
                <InlineEdit
                  value={table.name}
                  editing={nameEditing}
                  error={nameError}
                  label={t("inspector.tableName")}
                  onStart={() => setNameEditing(true)}
                  onCommit={commitName}
                  onCancel={() => {
                    setNameEditing(false);
                    setNameError(null);
                  }}
                  className="-ml-1 text-sm font-semibold"
                  inputClassName="text-sm font-semibold"
                />
                {!nameEditing && (
                  <button type="button" onClick={() => setNameEditing(true)} aria-label={t("inspector.renameTable")} className="hidden shrink-0 text-muted-foreground hover:text-foreground group-hover/name:block">
                    <Pencil className="size-3" />
                  </button>
                )}
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      store.selectTable(null);
                      setRightOpen(false);
                    }}
                    aria-label={t("common.close")}
                  >
                    <X className="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t("common.close")}</TooltipContent>
              </Tooltip>
            </div>
            {nameError && <p className="pl-5 text-[11px] text-destructive">{nameError}</p>}
            <p className="pl-5 text-xs text-muted-foreground">{table.note ?? t("inspector.columnCount", { count: table.columns.length })}</p>
          </div>

          {tableIssues.length > 0 && (
            <div className="space-y-1.5 rounded-lg border bg-card p-2.5">
              {tableIssues.map((i) => (
                <IssueLine key={i.id} issue={i} />
              ))}
            </div>
          )}

          <section className="space-y-2">
            <SectionTitle hint={t("inspector.columnsHint")}>{t("inspector.columns")}</SectionTitle>
            <Sortable
              value={table.columns}
              onValueChange={(cols) => store.reorderColumns(table.id, cols)}
              getItemValue={(c) => c.name}
              strategy="vertical"
              className="flex flex-col gap-1"
            >
              {table.columns.map((col) => (
                <SortableItem key={col.name} value={col.name} disabled={editing === col.name || expanded.has(col.name)}>
                  <ColumnRow
                    tableId={table.id}
                    col={col}
                    isFk={fk.has(col.name)}
                    issues={issues.filter((i) => i.column === col.name)}
                    editing={editing === col.name}
                    expanded={expanded.has(col.name)}
                    error={editing === col.name ? error : null}
                    onStart={() => startEdit(col.name)}
                    onCommit={(v) => commit(col.name, v)}
                    onCancel={cancelEdit}
                    onToggle={() => toggle(col.name)}
                  />
                </SortableItem>
              ))}
              <SortableOverlay>
                {({ value }) => {
                  const col = table.columns.find((c) => c.name === value);
                  return col ? <ColumnRow tableId={table.id} col={col} isFk={fk.has(col.name)} issues={[]} overlay /> : null;
                }}
              </SortableOverlay>
            </Sortable>
            <Button variant="outline" size="sm" className="h-8 w-full gap-1.5 border-dashed text-muted-foreground" onClick={addColumn}>
              <Plus className="size-3.5" />
              {t("inspector.addColumn")}
            </Button>
          </section>

          <section className="space-y-1">
            <SectionTitle hint={t("inspector.relationsHint")}>{t("inspector.relations")}</SectionTitle>
            {outgoing.length + incoming.length === 0 && <p className="px-1 text-xs text-muted-foreground">{t("inspector.none")}</p>}
            {outgoing.map((r) => (
              <RelationRow key={r.id} refId={r.id} cardinality={r.cardinality} other={r.to.table} text={`${r.from.columns[0]} → ${r.to.table}.${r.to.columns[0]}`} onPick={store.selectTable} />
            ))}
            {incoming.map((r) => (
              <RelationRow key={r.id} refId={r.id} cardinality={r.cardinality} other={r.from.table} text={`${r.from.table}.${r.from.columns[0]} → ${r.to.columns[0]}`} onPick={store.selectTable} />
            ))}
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-full justify-start gap-1.5 px-2 text-muted-foreground hover:text-foreground"
              onClick={() => {
                const other = model.tables.find((t) => t.id !== table.id && t.columns.some((c) => c.primaryKey)) ?? table;
                useRelationDialog.getState().open({ mode: "create", ref: { table: other.id }, fk: { table: table.id } });
              }}
            >
              <Link2 className="size-3.5" />
              {t("inspector.addRelation")}
            </Button>
          </section>

          <Button variant="ghost" size="sm" className="h-8 w-full justify-start gap-1.5 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="size-3.5" />
            {t("inspector.deleteTable")}
          </Button>
        </div>
      </ScrollArea>
      <RenameCascadeDialog pending={pending} onClose={() => setPending(null)} />
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("inspector.deleteTitle", { name: table.name })}</DialogTitle>
            <DialogDescription>
              {outgoing.length + incoming.length > 0
                ? t("inspector.deleteWithRelations", { count: outgoing.length + incoming.length })
                : t("inspector.deleteBody")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                store.deleteTable(table.id);
                setConfirmDelete(false);
              }}
            >
              {t("inspector.deleteTable")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

const CARD_BADGE: Record<string, string> = { "many-to-one": "1:N", "one-to-many": "1:N", "one-to-one": "1:1", "many-to-many": "N:N" };

function RelationRow({ refId, cardinality, other, text, onPick }: { refId: string; cardinality: string; other: string; text: string; onPick: (id: string) => void }) {
  return (
    <div className="group/rel flex min-w-0 items-center rounded-md hover:bg-muted">
      <button
        type="button"
        onClick={() => useRelationDialog.getState().open({ mode: "edit", refId })}
        className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left font-mono text-[11.5px]"
        title={t("inspector.editRelation")}
      >
        <span className={cn("shrink-0 rounded px-1 text-[10.5px] font-semibold", cardinality === "many-to-many" ? "bg-brand-amber/20 text-foreground" : "bg-muted-foreground/15")}>
          {CARD_BADGE[cardinality]}
        </span>
        <span className="truncate">{text}</span>
      </button>
      <Button variant="ghost" size="icon-xs" className="mr-1 shrink-0 opacity-0 group-hover/rel:opacity-100" onClick={() => onPick(other)} aria-label={t("inspector.goTo", { name: other })} title={t("inspector.goTo", { name: other })}>
        <Table2 className="size-3.5" />
      </Button>
    </div>
  );
}
