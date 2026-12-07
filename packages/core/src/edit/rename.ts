import type { SchemaModel } from "../model";

export interface ColumnRename {
  tableId: string;
  from: string;
  to: string;
}

/** A column in another table that points at the renamed column through a foreign key. */
export interface ReferencingColumn {
  tableId: string;
  column: string;
  /** Name following the same convention with the new name, or null when no convention matches. */
  suggested: string | null;
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * Suggests a cascaded name for a foreign key column when the referenced column is renamed.
 * `id` → `code`: `id` → `code`, `project_id` → `project_code`, `projectId` → `projectCode`.
 */
export function suggestCascadeName(fkColumn: string, oldName: string, newName: string): string | null {
  if (fkColumn === oldName) return newName;
  if (fkColumn.endsWith(`_${oldName}`)) return fkColumn.slice(0, -oldName.length) + newName;
  if (fkColumn.length > oldName.length && fkColumn.endsWith(cap(oldName))) {
    return fkColumn.slice(0, -oldName.length) + cap(newName);
  }
  return null;
}

/** Foreign key columns in other tables that reference `tableId.column`. */
export function findReferencingColumns(
  model: SchemaModel,
  tableId: string,
  column: string,
  newName: string,
): ReferencingColumn[] {
  const seen = new Set<string>();
  const out: ReferencingColumn[] = [];
  for (const ref of model.refs) {
    if (ref.to.table !== tableId) continue;
    const i = ref.to.columns.indexOf(column);
    if (i < 0) continue;
    const fk = ref.from.columns[i];
    const key = `${ref.from.table}\u0000${fk}`;
    if (fk === undefined || seen.has(key) || (ref.from.table === tableId && fk === column)) continue;
    seen.add(key);
    out.push({ tableId: ref.from.table, column: fk, suggested: suggestCascadeName(fk, column, newName) });
  }
  return out;
}

/** Returns an error message, or null when renaming `from` to `to` in the table is allowed. */
export function validateColumnName(model: SchemaModel, tableId: string, from: string, to: string): string | null {
  const name = to.trim();
  if (!name) return "Name cannot be empty.";
  const table = model.tables.find((t) => t.id === tableId);
  if (!table) return `Table ${tableId} not found.`;
  if (name !== from && table.columns.some((c) => c.name === name)) return `${table.name} already has a column named ${name}.`;
  return null;
}

/**
 * Renames columns and keeps every relation and index pointing at them.
 * All renames apply at once, so swaps (a→b, b→a) work. Throws if a result would be invalid.
 */
export function renameColumns(model: SchemaModel, renames: ColumnRename[]): SchemaModel {
  const map = new Map<string, string>();
  for (const r of renames) {
    const to = r.to.trim();
    if (!to) throw new Error("Column name cannot be empty.");
    map.set(`${r.tableId}\u0000${r.from}`, to);
  }
  const rename = (tableId: string, col: string) => map.get(`${tableId}\u0000${col}`) ?? col;

  const tables = model.tables.map((t) => {
    const touched = t.columns.some((c) => map.has(`${t.id}\u0000${c.name}`));
    if (!touched) return t;
    const columns = t.columns.map((c) => ({ ...c, name: rename(t.id, c.name) }));
    const names = new Set(columns.map((c) => c.name));
    if (names.size !== columns.length) throw new Error(`Duplicate column name in ${t.name}.`);
    const indexes = t.indexes.map((ix) => ({ ...ix, columns: ix.columns.map((c) => rename(t.id, c)) }));
    return { ...t, columns, indexes };
  });

  for (const r of renames) {
    const t = model.tables.find((x) => x.id === r.tableId);
    if (!t?.columns.some((c) => c.name === r.from)) throw new Error(`Column ${r.tableId}.${r.from} not found.`);
  }

  const refs = model.refs.map((ref) => ({
    ...ref,
    from: { ...ref.from, columns: ref.from.columns.map((c) => rename(ref.from.table, c)) },
    to: { ...ref.to, columns: ref.to.columns.map((c) => rename(ref.to.table, c)) },
  }));

  return { ...model, tables, refs };
}
