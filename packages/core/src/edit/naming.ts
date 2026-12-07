import type { Column, Index, Ref, SchemaModel, Table } from "../model";

export const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_$]*$/;

export function defaultFkName(fromTable: Table | undefined, ref: Pick<Ref, "from">): string {
  return `fk_${fromTable?.name ?? ref.from.table}_${ref.from.columns.join("_")}`;
}

export function defaultIndexName(table: Table, index: Pick<Index, "columns" | "unique">): string {
  const cols = index.columns.map((c) => c.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "")).join("_");
  return `${index.unique ? "uq" : "idx"}_${table.name}_${cols}`;
}

export function columnOf(model: SchemaModel, tableId: string, name: string): Column | undefined {
  return model.tables.find((t) => t.id === tableId)?.columns.find((c) => c.name === name);
}
