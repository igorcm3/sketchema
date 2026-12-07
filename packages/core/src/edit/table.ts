import { type Column, type Position, type SchemaModel, type Table, tableId } from "../model";
import { nextPosition, TABLE_PALETTE } from "../parse/merge";
import { IDENTIFIER } from "./naming";

/** Pure editing commands used by the inspector and canvas. Each returns a new model. */

function uniqueName(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}

function mapTable(model: SchemaModel, id: string, fn: (t: Table) => Table): SchemaModel {
  return { ...model, tables: model.tables.map((t) => (t.id === id ? fn(t) : t)) };
}

export function validateTableName(model: SchemaModel, id: string | null, name: string): string | null {
  const n = name.trim();
  if (!n) return "Name is empty";
  if (!IDENTIFIER.test(n)) return "Use letters, digits and _ (not starting with a digit)";
  const current = id ? model.tables.find((t) => t.id === id) : undefined;
  const newId = tableId(n, current?.schema);
  if (newId !== id && model.tables.some((t) => t.id === newId)) return `Table ${n} already exists`;
  return null;
}

export function addTable(model: SchemaModel, opts: { name?: string; position?: Position } = {}): { model: SchemaModel; id: string } {
  const name = uniqueName(opts.name ?? "new_table", new Set(model.tables.map((t) => t.id)));
  const id = tableId(name);
  const table: Table = {
    id,
    name,
    columns: [{ name: "id", type: model.dialect === "sqlite" ? "integer" : "bigint", primaryKey: true, autoIncrement: true }],
    indexes: [],
    color: TABLE_PALETTE[model.tables.length % TABLE_PALETTE.length],
  };
  return {
    id,
    model: {
      ...model,
      tables: [...model.tables, table],
      layout: { ...model.layout, [id]: opts.position ?? nextPosition(model.layout) },
    },
  };
}

/** Renames a table; relations and canvas position follow it. Throws on an invalid name. */
export function renameTable(model: SchemaModel, id: string, name: string): { model: SchemaModel; id: string } {
  const problem = validateTableName(model, id, name);
  if (problem) throw new Error(problem);
  const table = model.tables.find((t) => t.id === id)!;
  const n = name.trim();
  const newId = tableId(n, table.schema);
  const fix = (t: string) => (t === id ? newId : t);
  const { [id]: pos, ...layout } = model.layout;
  return {
    id: newId,
    model: {
      ...model,
      tables: model.tables.map((t) => (t.id === id ? { ...t, id: newId, name: n } : t)),
      refs: model.refs.map((r) => ({
        ...r,
        from: { ...r.from, table: fix(r.from.table) },
        to: { ...r.to, table: fix(r.to.table) },
      })),
      layout: pos ? { ...layout, [newId]: pos } : layout,
    },
  };
}

export function deleteTable(model: SchemaModel, id: string): SchemaModel {
  const { [id]: _gone, ...layout } = model.layout;
  return {
    ...model,
    tables: model.tables.filter((t) => t.id !== id),
    refs: model.refs.filter((r) => r.from.table !== id && r.to.table !== id),
    layout,
  };
}

export function addColumn(model: SchemaModel, id: string, column?: Partial<Column>): { model: SchemaModel; name: string } {
  const table = model.tables.find((t) => t.id === id);
  if (!table) throw new Error(`Table ${id} not found`);
  const name = uniqueName(column?.name ?? "new_column", new Set(table.columns.map((c) => c.name)));
  const col: Column = { type: "text", nullable: true, ...column, name };
  return { name, model: mapTable(model, id, (t) => ({ ...t, columns: [...t.columns, col] })) };
}

export type ColumnPatch = Partial<Pick<Column, "type" | "primaryKey" | "unique" | "nullable" | "autoIncrement" | "default" | "note">>;

/** Changes column attributes other than the name (see `renameColumns`). */
export function updateColumn(model: SchemaModel, id: string, name: string, patch: ColumnPatch): SchemaModel {
  if (patch.type !== undefined && !patch.type.trim()) throw new Error("Type is empty");
  return mapTable(model, id, (t) => ({
    ...t,
    columns: t.columns.map((c) => {
      if (c.name !== name) return c;
      const next: Column = { ...c, ...patch };
      if (patch.type !== undefined) next.type = patch.type.trim();
      if (next.primaryKey) delete next.nullable;
      for (const k of Object.keys(next) as (keyof Column)[]) {
        if (next[k] === undefined || next[k] === false || next[k] === "") delete next[k];
      }
      return next;
    }),
  }));
}

/** Removes a column with the relations and indexes that use it. */
export function deleteColumn(model: SchemaModel, id: string, name: string): SchemaModel {
  const uses = (tid: string, cols: string[]) => tid === id && cols.includes(name);
  return {
    ...mapTable(model, id, (t) => ({
      ...t,
      columns: t.columns.filter((c) => c.name !== name),
      indexes: t.indexes.filter((ix) => !ix.columns.includes(name)),
    })),
    refs: model.refs.filter((r) => !uses(r.from.table, r.from.columns) && !uses(r.to.table, r.to.columns)),
  };
}
