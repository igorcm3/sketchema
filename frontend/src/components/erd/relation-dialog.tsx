import {
  createJunction,
  createRelation,
  defaultFkName,
  deleteRelation,
  generateDDL,
  junctionFromRef,
  type ReferentialAction,
  type RelationKind,
  relationChangeSQL,
  type SchemaModel,
  singularize,
  updateRelation,
  validateRelation,
} from "@sketchema/core";
import { ArrowLeftRight, KeyRound, Link2, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";
import { type Endpoint, useRelationDialog } from "@/store/relation-dialog";
import { action } from "@/lib/actions";
import { useSchemaStore } from "@/store/schema";
import { compatible, formDefaults, keyColumns, NEW_COLUMN } from "./relation-defaults";

type Kind = RelationKind | "many-to-many";

const ACTIONS: { value: ReferentialAction; key: "noAction" | "restrict" | "cascade" | "setNull" | "setDefault" }[] = [
  { value: "no action", key: "noAction" },
  { value: "restrict", key: "restrict" },
  { value: "cascade", key: "cascade" },
  { value: "set null", key: "setNull" },
  { value: "set default", key: "setDefault" },
];

/** Actions the dialect accepts. InnoDB parses SET DEFAULT but rejects it, so MySQL does not offer it. */
function actionsFor(model: SchemaModel, required: boolean) {
  return ACTIONS.filter((a) => !(a.value === "set default" && model.dialect === "mysql")).map((a) => ({
    value: a.value,
    label: t(`relation.action.${a.key}`),
    hint: t(`relation.action.${a.key}Hint`),
    disabled: a.value === "set null" && required,
  }));
}

/** How one foreign key reads in the full generated SQL: its column definition(s) and its constraint. */
function constraintSQL(model: SchemaModel, refId: string): string {
  const r = model.refs.find((x) => x.id === refId);
  if (!r) return "";
  const from = model.tables.find((t) => t.id === r.from.table);
  if (!from) return "";
  const quote = (s: string) => (model.dialect === "mysql" ? `\`${s}\`` : `"${s}"`);
  const name = quote(r.name ?? defaultFkName(from, r));
  const blocks = generateDDL(model).split("\n\n");
  const create = blocks.find((b) => b.startsWith(`CREATE TABLE ${from.schema ? `${quote(from.schema)}.` : ""}${quote(from.name)} (`));
  const lines = create?.split("\n") ?? [];
  const cols = r.from.columns
    .map((c) => lines.find((l) => l.trimStart().startsWith(`${quote(c)} `))?.trim().replace(/,$/, ""))
    .filter(Boolean);
  const header = create ? `-- in CREATE TABLE ${quote(from.name)}\n${cols.join("\n")}` : "";
  const fk = blocks.find((b) => b.startsWith("ALTER TABLE") && (b.includes(`CONSTRAINT ${name} `) || b.includes(`CONSTRAINT ${name}\n`)));
  if (fk) return `${header}\n\n${fk}`;
  // SQLite keeps the constraint inside CREATE TABLE.
  const inline = lines.find((l) => l.includes(`CONSTRAINT ${name} `))?.trim().replace(/,$/, "");
  return inline ? `${header}\n${inline}` : header;
}

export function RelationDialog() {
  const draft = useRelationDialog((s) => s.draft);
  const seq = useRelationDialog((s) => s.seq);
  const isOpen = useRelationDialog((s) => s.isOpen);
  const close = useRelationDialog((s) => s.close);
  return (
    <Dialog open={isOpen && draft !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent className="gap-5 sm:max-w-[560px]">
        {draft?.mode === "create" && <CreateRelation key={seq} initialRef={draft.ref} initialFk={draft.fk} />}
        {draft?.mode === "edit" && <EditRelation key={seq} refId={draft.refId} />}
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ create */

function CreateRelation({ initialRef, initialFk }: { initialRef: Endpoint; initialFk: Endpoint }) {
  // The model as it was when the dialog opened: the form keeps showing it while the dialog animates out after a change.
  const [model] = useState(() => useSchemaStore.getState().model);
  const close = useRelationDialog((s) => s.close);
  const [refTable, setRefTable] = useState(initialRef.table);
  const [fkTable, setFkTable] = useState(initialFk.table);
  const [form, setForm] = useState(() => formDefaults(model, initialRef, initialFk));
  const [kind, setKind] = useState<Kind>(form.kind);
  const [onDelete, setOnDelete] = useState<ReferentialAction>("no action");
  const [onUpdate, setOnUpdate] = useState<ReferentialAction>("no action");
  const [fkKey, setFkKey] = useState(() => keyColumns(model.tables.find((t) => t.id === initialFk.table))[0] ?? "");
  const [junctionName, setJunctionName] = useState<string | null>(null);
  const [index, setIndex] = useState(model.dialect !== "mysql");

  const rt = model.tables.find((t) => t.id === refTable);
  const ft = model.tables.find((t) => t.id === fkTable);
  const nn = kind === "many-to-many";
  const autoJunction = rt && ft ? (refTable === initialRef.table ? `${rt.name}_${ft.name}` : `${ft.name}_${rt.name}`) : "";
  const junction = junctionName ?? autoJunction;

  const reset = (ref: Endpoint, fk: Endpoint) => {
    const d = formDefaults(model, ref, fk);
    setRefTable(ref.table);
    setFkTable(fk.table);
    setForm(d);
    if (!nn) setKind(d.kind);
    setFkKey(keyColumns(model.tables.find((t) => t.id === fk.table))[0] ?? "");
    if (d.required && onDelete === "set null") setOnDelete("no action");
  };
  const swap = () =>
    reset(
      { table: fkTable, column: nn ? fkKey : form.fkChoice === NEW_COLUMN ? undefined : form.fkChoice },
      { table: refTable, column: form.refColumn },
    );

  const result = useMemo((): { model?: SchemaModel; error?: string; select?: string } => {
    if (!rt || !ft) return { error: t("relation.pickBoth") };
    try {
      if (nn) {
        if (!form.refColumn || !fkKey) return { error: t("relation.bothNeedKey") };
        const a = { table: refTable, column: form.refColumn };
        const b = { table: fkTable, column: fkKey };
        const first = refTable === initialRef.table;
        const r = createJunction(model, { a: first ? a : b, b: first ? b : a, name: junction });
        return { model: r.model, select: r.tableId };
      }
      const spec = {
        refTable,
        refColumn: form.refColumn,
        fkTable,
        fkColumn: form.fkChoice === NEW_COLUMN ? { create: form.fkNew } : { existing: form.fkChoice },
        kind: kind as RelationKind,
        nullable: !form.required,
        onDelete,
        onUpdate,
        index,
      };
      if (!form.refColumn) return { error: `${rt.name} has no primary key or unique column to reference` };
      const problem = validateRelation(model, spec);
      if (problem) return { error: problem };
      return { model: createRelation(model, spec).model };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [model, rt, ft, nn, form, fkKey, refTable, fkTable, initialRef.table, junction, kind, onDelete, onUpdate, index]);

  const preview = result.model ? relationChangeSQL(model, result.model) : "";
  const fkName = form.fkChoice === NEW_COLUMN ? form.fkNew || "…" : form.fkChoice;

  const submit = () => {
    if (!result.model) return;
    useSchemaStore.getState().commit(result.model, action("add-relation", { table: ft?.name ?? fkTable, target: rt?.name ?? refTable }), result.select);
    close();
  };

  const keysOf = (id: string) => keyColumns(model.tables.find((t) => t.id === id));

  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("relation.newTitle")}</DialogTitle>
        <DialogDescription>
          {nn ? (
            <>
              {t("relation.nnIntroBefore")} <b className="font-medium text-foreground">{junction || "…"}</b> {t("relation.nnIntroAfter")}
            </>
          ) : (
            <>
              <Mono>
                {ft?.name}.{fkName}
              </Mono>{" "}
              {t("relation.becomesFk")}{" "}
              <Mono>
                {rt?.name}.{form.refColumn || "…"}
              </Mono>
              .
            </>
          )}
        </DialogDescription>
      </DialogHeader>

      <KindPicker kind={kind} onChange={setKind} refName={rt?.name ?? ""} fkName={ft?.name ?? ""} />

      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
        <Side title={nn ? t("relation.table") : t("relation.oneSide")} icon={<KeyRound className="size-3.5 text-brand-amber" />}>
          <TableSelect
            value={refTable}
            model={model}
            onChange={(t) => reset({ table: t }, { table: fkTable, column: form.fkChoice === NEW_COLUMN ? undefined : form.fkChoice })}
            label={nn ? t("relation.firstTable") : t("relation.referencedTable")}
          />
          <KeySelect
            value={form.refColumn}
            keys={keysOf(refTable)}
            onChange={(v) => setForm((f) => ({ ...f, refColumn: v }))}
            label={t("relation.keyOf", { table: rt?.name ?? "" })}
          />
        </Side>
        <Button type="button" variant="ghost" size="icon-sm" className="mt-7" onClick={swap} aria-label={t("relation.swap")} title={t("relation.swap")}>
          <ArrowLeftRight className="size-4" />
        </Button>
        <Side title={nn ? t("relation.table") : kind === "one-to-one" ? t("relation.foreignKey") : t("relation.manySide")} icon={<Link2 className="size-3.5 text-primary" />}>
          <TableSelect
            value={fkTable}
            model={model}
            onChange={(t) => reset({ table: refTable, column: form.refColumn }, { table: t })}
            label={nn ? t("relation.secondTable") : t("relation.fkTable")}
          />
          {nn ? (
            <KeySelect value={fkKey} keys={keysOf(fkTable)} onChange={setFkKey} label={t("relation.keyOf", { table: ft?.name ?? "" })} />
          ) : (
            <>
              <Select value={form.fkChoice} onValueChange={(v) => setForm((f) => ({ ...f, fkChoice: v, required: v === NEW_COLUMN ? f.required : !ft?.columns.find((c) => c.name === v)?.nullable }))}>
                <SelectTrigger size="sm" className="w-full font-mono text-xs" aria-label={t("relation.fkColumn")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NEW_COLUMN}>
                    <Plus className="size-3.5" /> {t("relation.newColumn")}
                  </SelectItem>
                  <SelectSeparator />
                  {ft?.columns.map((c) => {
                    const ok = compatible(model, fkTable, c.name, refTable, form.refColumn);
                    return (
                      <SelectItem key={c.name} value={c.name} disabled={!ok} className="font-mono text-xs">
                        {c.name}
                        <span className="ml-auto pl-3 text-muted-foreground">{c.type}</span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {form.fkChoice === NEW_COLUMN && (
                <Input
                  value={form.fkNew}
                  onChange={(e) => setForm((f) => ({ ...f, fkNew: e.target.value }))}
                  className="h-8 font-mono text-xs"
                  aria-label={t("relation.newColumnName")}
                  spellCheck={false}
                  autoFocus
                />
              )}
            </>
          )}
        </Side>
      </div>

      {nn ? (
        <div className="space-y-1.5">
          <Label htmlFor="junction-name" className="text-xs">
            {t("relation.junctionTable")}
          </Label>
          <Input
            id="junction-name"
            value={junction}
            onChange={(e) => setJunctionName(e.target.value)}
            className="h-8 font-mono text-xs"
            spellCheck={false}
          />
          <p className="text-[11px] text-muted-foreground">
            {t("relation.junctionHint")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <label className="flex items-center gap-2" title={t("relation.requiredHint")}>
              <Checkbox
                checked={form.required}
                onCheckedChange={(v) => {
                  setForm((f) => ({ ...f, required: v === true }));
                  if (v === true && onDelete === "set null") setOnDelete("no action");
                }}
                disabled={!!ft?.columns.find((c) => c.name === form.fkChoice)?.primaryKey}
              />
              {t("relation.required")}
              <span className="text-muted-foreground">{form.required ? "NOT NULL" : t("relation.canBeEmpty")}</span>
            </label>
            {model.dialect !== "mysql" && kind !== "one-to-one" && (
              <label className="flex items-center gap-2" title={t("relation.indexHint")}>
                <Checkbox checked={index} onCheckedChange={(v) => setIndex(v === true)} />
                {t("relation.indexFk")}
              </label>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <ActionSelect label={t("relation.onDelete")} value={onDelete} onChange={setOnDelete} options={actionsFor(model, form.required)} />
            <ActionSelect label={t("relation.onUpdate")} value={onUpdate} onChange={setOnUpdate} options={actionsFor(model, form.required)} />
          </div>
        </div>
      )}

      <SqlPreview sql={preview} error={result.error} dialect={model.dialect} />

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={close}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!result.model}>
          {nn ? t("relation.createJunction") : t("relation.create")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/* -------------------------------------------------------------------- edit */

function EditRelation({ refId }: { refId: string }) {
  // The model as it was when the dialog opened: the form keeps showing it while the dialog animates out after a change.
  const [model] = useState(() => useSchemaStore.getState().model);
  const close = useRelationDialog((s) => s.close);
  const r = model.refs.find((x) => x.id === refId);
  const from = model.tables.find((t) => t.id === r?.from.table);
  const to = model.tables.find((t) => t.id === r?.to.table);
  const fkCol = from?.columns.find((c) => c.name === r?.from.columns[0]);
  const [kind, setKind] = useState<Kind>(r?.cardinality === "one-to-many" ? "many-to-one" : (r?.cardinality ?? "many-to-one"));
  const [onDelete, setOnDelete] = useState<ReferentialAction>(r?.onDelete ?? "no action");
  const [onUpdate, setOnUpdate] = useState<ReferentialAction>(r?.onUpdate ?? "no action");
  const [required, setRequired] = useState(!fkCol?.nullable);
  const [dropColumn, setDropColumn] = useState(false);

  const result = useMemo((): { model?: SchemaModel; error?: string; select?: string } => {
    if (!r || !from || !to) return { error: t("relation.gone") };
    try {
      if (kind === "many-to-many") {
        if (r.cardinality === "many-to-many") {
          const j = junctionFromRef(model, refId);
          return { model: j.model, select: j.tableId };
        }
        const base = deleteRelation(model, refId, { dropColumn: !fkCol?.primaryKey });
        const j = createJunction(base, {
          a: { table: r.to.table, column: r.to.columns[0] },
          b: { table: r.from.table, column: keyColumns(from)[0] ?? "" },
        });
        return { model: j.model, select: j.tableId };
      }
      let next = updateRelation(model, refId, { kind, onDelete, onUpdate });
      if (fkCol && !fkCol.primaryKey && required === !!fkCol.nullable) {
        next = {
          ...next,
          tables: next.tables.map((t) =>
            t.id !== from.id
              ? t
              : {
                  ...t,
                  columns: t.columns.map((c) => {
                    if (c.name !== fkCol.name) return c;
                    const col = { ...c };
                    if (required) delete col.nullable;
                    else col.nullable = true;
                    return col;
                  }),
                },
          ),
        };
      }
      return { model: next };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [model, r, from, to, fkCol, refId, kind, onDelete, onUpdate, required]);

  if (!r || !from || !to) return null;
  const converting = kind === "many-to-many";
  const preview = !result.model ? "" : converting ? relationChangeSQL(model, result.model) : constraintSQL(result.model, refId);
  const label = `${from.name}.${r.from.columns.join(", ")}`;

  const save = () => {
    if (!result.model) return;
    useSchemaStore.getState().commit(result.model, action("edit-relation", { table: from.name, target: to.name }), result.select);
    close();
  };
  const remove = () => {
    useSchemaStore.getState().commit(deleteRelation(model, refId, { dropColumn }), action("delete-relation", { table: from.name, target: to.name }));
    close();
  };

  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("relation.title")}</DialogTitle>
        <DialogDescription>
          <Mono>{label}</Mono> → <Mono>{`${to.name}.${r.to.columns.join(", ")}`}</Mono>
        </DialogDescription>
      </DialogHeader>

      <KindPicker kind={kind} onChange={setKind} refName={to.name} fkName={from.name} />

      {r.cardinality === "many-to-many" && !converting && (
        <p className="rounded-lg border border-brand-amber/40 bg-brand-amber/10 px-3 py-2 text-xs">
          {t("relation.nnNoConstraint")}
        </p>
      )}

      {converting ? (
        <p className="text-xs text-muted-foreground">
          {r.cardinality === "many-to-many"
            ? t("relation.replaceNn")
            : fkCol?.primaryKey
              ? t("relation.replace", { label })
              : t("relation.replaceDrop", { label, column: fkCol?.name ?? "" })}
        </p>
      ) : (
        r.cardinality !== "many-to-many" && (
          <div className="grid grid-cols-[auto_1fr_1fr] items-end gap-3">
            <label className="flex h-8 items-center gap-2 text-xs">
              <Checkbox
                checked={required}
                disabled={!fkCol || fkCol.primaryKey || r.from.columns.length > 1}
                onCheckedChange={(v) => {
                  setRequired(v === true);
                  if (v === true && onDelete === "set null") setOnDelete("no action");
                }}
              />
              {t("relation.required")}
            </label>
            <ActionSelect label={t("relation.onDelete")} value={onDelete} onChange={setOnDelete} options={actionsFor(model, required)} />
            <ActionSelect label={t("relation.onUpdate")} value={onUpdate} onChange={setOnUpdate} options={actionsFor(model, required)} />
          </div>
        )
      )}

      <SqlPreview sql={preview} error={result.error} dialect={model.dialect} title={converting ? t("relation.sqlAdds") : t("relation.sqlResult")} />

      <DialogFooter className="sm:justify-between">
        <div className="flex items-center gap-3">
          <Button type="button" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={remove}>
            <Trash2 className="size-3.5" />
            {t("relation.delete")}
          </Button>
          {!fkCol?.primaryKey && r.cardinality !== "many-to-many" && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Checkbox checked={dropColumn} onCheckedChange={(v) => setDropColumn(v === true)} />
              {t("relation.andColumn")} <Mono>{r.from.columns[0]}</Mono>
            </label>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={!result.model}>
            {converting ? t("relation.createJunction") : t("relation.save")}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

/* ------------------------------------------------------------------- parts */

function Mono({ children }: { children: ReactNode }) {
  return <code className="rounded bg-muted px-1 py-0.5 font-mono text-[12px] text-foreground">{children}</code>;
}

function Side({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex h-5 items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

function TableSelect({ value, model, onChange, label }: { value: string; model: SchemaModel; onChange: (id: string) => void; label: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" className="w-full text-xs font-medium" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {model.tables.map((t) => (
          <SelectItem key={t.id} value={t.id} className="text-xs">
            <span className="size-2 rounded-[2px]" style={{ background: t.color ?? "var(--brand)" }} />
            {t.schema ? `${t.schema}.${t.name}` : t.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function KeySelect({ value, keys, onChange, label }: { value: string; keys: string[]; onChange: (v: string) => void; label: string }) {
  if (!keys.length) {
    return <p className="flex h-8 items-center text-xs text-destructive">{t("relation.noKey")}</p>;
  }
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" className="w-full font-mono text-xs" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {keys.map((k) => (
          <SelectItem key={k} value={k} className="font-mono text-xs">
            {k}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ActionSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: ReferentialAction;
  onChange: (v: ReferentialAction) => void;
  options: { value: ReferentialAction; label: string; hint: string; disabled: boolean }[];
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Select value={value} onValueChange={(v) => onChange(v as ReferentialAction)}>
        <SelectTrigger size="sm" className="w-full text-xs" aria-label={label}>
          <SelectValue>{options.find((o) => o.value === value)?.label}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} disabled={o.disabled} className="text-xs">
              <span className="flex flex-col">
                <span>{o.label}</span>
                <span className="text-[11px] text-muted-foreground">{o.disabled ? t("relation.needsOptional") : o.hint}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Small crow's foot drawing of a cardinality, 1 on the left, N on the right, etc. */
function KindGlyph({ left, right }: { left: "one" | "many"; right: "one" | "many" }) {
  const end = (kind: "one" | "many", x: number, d: 1 | -1) =>
    kind === "many"
      ? `M${x + 10 * d} 8L${x} 2.5M${x + 10 * d} 8L${x} 8M${x + 10 * d} 8L${x} 13.5M${x + 13 * d} 3.5V12.5`
      : `M${x + 7 * d} 3.5V12.5M${x + 3.5 * d} 3.5V12.5`;
  return (
    <svg width="56" height="16" viewBox="0 0 56 16" aria-hidden="true" className="text-current">
      <path d={`M1 8H55${end(left, 1, 1)}${end(right, 55, -1)}`} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
    </svg>
  );
}

function KindPicker({ kind, onChange, refName, fkName }: { kind: Kind; onChange: (k: Kind) => void; refName: string; fkName: string }) {
  const one = (s: string) => singularize(s);
  const options: { value: Kind; badge: string; title: string; left: "one" | "many"; right: "one" | "many"; text: string }[] = [
    {
      value: "many-to-one",
      badge: "1:N",
      title: t("relation.kind.oneToMany"),
      left: "one",
      right: "many",
      text: t("relation.kind.oneToManyText", { one: one(refName), many: fkName, fkOne: one(fkName) }),
    },
    {
      value: "one-to-one",
      badge: "1:1",
      title: t("relation.kind.oneToOne"),
      left: "one",
      right: "one",
      text: t("relation.kind.oneToOneText", { one: one(refName), fkOne: one(fkName) }),
    },
    {
      value: "many-to-many",
      badge: "N:N",
      title: t("relation.kind.manyToMany"),
      left: "many",
      right: "many",
      text: t("relation.kind.manyToManyText", { one: one(refName), many: fkName }),
    },
  ];
  const current = options.find((o) => o.value === kind)!;
  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label={t("relation.kind.label")} className="grid grid-cols-3 gap-2">
        {options.map((o) => {
          const on = o.value === kind;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                on ? "border-primary bg-primary/8 text-foreground ring-1 ring-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <span className={cn(on ? "text-primary" : "text-muted-foreground")}>
                <KindGlyph left={o.left} right={o.right} />
              </span>
              <span className="flex items-center gap-1.5">
                <span className={cn("rounded px-1 font-mono text-[11px] font-semibold", on ? "bg-primary text-primary-foreground" : "bg-muted")}>
                  {o.badge}
                </span>
                <span className="font-medium">{o.title}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="min-h-4 text-xs text-muted-foreground">{refName && fkName ? current.text : null}</p>
    </div>
  );
}

function SqlPreview({ sql, error, dialect, title }: { sql: string; error?: string; dialect: string; title?: string }) {
  const label = { postgres: "PostgreSQL", mysql: "MySQL", sqlite: "SQLite" }[dialect] ?? dialect;
  return (
    <div className="overflow-hidden rounded-lg border bg-muted/40">
      <div className="flex h-7 items-center justify-between border-b px-3 text-[11px] text-muted-foreground">
        <span>{title ?? t("relation.sqlAdds")}</span>
        <span>{label}</span>
      </div>
      {error ? (
        <p className="px-3 py-2.5 text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : (
        <pre className="max-h-44 overflow-auto px-3 py-2.5 font-mono text-[11.5px] leading-relaxed whitespace-pre">{sql || "—"}</pre>
      )}
    </div>
  );
}
