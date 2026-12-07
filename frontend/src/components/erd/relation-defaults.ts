import { canonicalType, fkTypeFor, isUniqueKey, type RelationKind, type SchemaModel, suggestFkColumnName, type Table } from "@sketchema/core";
import type { Endpoint } from "@/store/relation-dialog";

const tableOf = (m: SchemaModel, id: string) => m.tables.find((t) => t.id === id);
const colOf = (t: Table | undefined, name?: string) => (name ? t?.columns.find((c) => c.name === name) : undefined);

/** Columns of `t` that can be referenced (single-column primary key or unique), primary key first. */
export function keyColumns(t: Table | undefined): string[] {
  if (!t) return [];
  const pk = t.columns.filter((c) => c.primaryKey);
  const out = pk.length === 1 ? [pk[0].name] : [];
  for (const c of t.columns) if (!out.includes(c.name) && isUniqueKey(t, [c.name])) out.push(c.name);
  return out;
}

/** A generated primary key (serial/identity) is never what someone means to turn into a foreign key. */
const isGeneratedKey = (t: Table | undefined, name?: string) => {
  const c = colOf(t, name);
  return !!c && !!c.primaryKey && (!!c.autoIncrement || /serial$/i.test(c.type));
};

/**
 * Which side is referenced when column `a` is dragged onto table `b` (or its
 * column): a key is referenced, the other side gets the foreign key.
 */
export function resolveDrop(m: SchemaModel, a: Required<Endpoint>, b: Endpoint): { ref: Endpoint; fk: Endpoint } {
  const ta = tableOf(m, a.table);
  const tb = tableOf(m, b.table);
  const target = isGeneratedKey(tb, b.column) && b.table !== a.table ? undefined : b.column;
  const aKey = !!ta && isUniqueKey(ta, [a.column]);
  const bKey = !!tb && !!target && isUniqueKey(tb, [target]);
  if (aKey) return { ref: a, fk: { table: b.table, column: target } };
  if (bKey) return { ref: { table: b.table, column: target }, fk: a };
  return { ref: { table: b.table }, fk: a };
}

export interface FormDefaults {
  refColumn: string;
  /** `__new__` or an existing column name. */
  fkChoice: string;
  fkNew: string;
  kind: RelationKind;
  required: boolean;
}

export const NEW_COLUMN = "__new__";

/** Whether `col` of `fk` can hold `ref.refCol` values. */
export function compatible(m: SchemaModel, fkTable: string, col: string, refTable: string, refCol: string): boolean {
  const a = colOf(tableOf(m, fkTable), col);
  const b = colOf(tableOf(m, refTable), refCol);
  return !!a && !!b && canonicalType(a.type) === canonicalType(fkTypeFor(b));
}

export function formDefaults(m: SchemaModel, ref: Endpoint, fk: Endpoint): FormDefaults {
  const rt = tableOf(m, ref.table);
  const ft = tableOf(m, fk.table);
  const keys = keyColumns(rt);
  const refColumn = ref.column && keys.includes(ref.column) ? ref.column : (keys[0] ?? "");
  const useExisting =
    !!fk.column &&
    !isGeneratedKey(ft, fk.column) &&
    !(fk.table === ref.table && fk.column === refColumn) &&
    compatible(m, fk.table, fk.column, ref.table, refColumn);
  const existing = useExisting ? colOf(ft, fk.column) : undefined;
  const taken = ft?.columns.map((c) => c.name) ?? [];
  return {
    refColumn,
    fkChoice: existing ? existing.name : NEW_COLUMN,
    fkNew: rt && refColumn ? suggestFkColumnName(rt, refColumn, taken) : "",
    kind: existing && (existing.primaryKey || existing.unique) ? "one-to-one" : "many-to-one",
    required: existing ? !existing.nullable : true,
  };
}
