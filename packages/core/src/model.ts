/**
 * Canonical schema model. Single source of truth for Sketchema:
 * the SQL/DBML editor and the ERD canvas are both views of this structure.
 */

export type Dialect = "postgres" | "mysql" | "sqlite";

export interface Column {
  name: string;
  /** Raw type as written in the source dialect, e.g. `varchar(255)`, `uuid`. */
  type: string;
  primaryKey?: boolean;
  unique?: boolean;
  nullable?: boolean;
  autoIncrement?: boolean;
  default?: string;
  note?: string;
}

export interface Index {
  name?: string;
  columns: string[];
  unique?: boolean;
  /** Index method, e.g. `btree`, `gin`, `hash`. */
  method?: string;
}

export interface Table {
  /** Stable id, `schema.table` when a schema is set, otherwise `table`. */
  id: string;
  schema?: string;
  name: string;
  columns: Column[];
  indexes: Index[];
  note?: string;
  /** Header accent color (hex). Purely visual. */
  color?: string;
}

export type Cardinality = "one-to-one" | "one-to-many" | "many-to-one" | "many-to-many";

export type ReferentialAction = "cascade" | "restrict" | "set null" | "set default" | "no action";

export interface Ref {
  id: string;
  name?: string;
  from: { table: string; columns: string[] };
  to: { table: string; columns: string[] };
  cardinality: Cardinality;
  onDelete?: ReferentialAction;
  onUpdate?: ReferentialAction;
}

export interface Enum {
  id: string;
  schema?: string;
  name: string;
  values: string[];
}

export interface Position {
  x: number;
  y: number;
}

export interface SchemaModel {
  version: 1;
  dialect: Dialect;
  tables: Table[];
  refs: Ref[];
  enums: Enum[];
  /** Canvas layout, keyed by table id. Kept apart so text edits never lose positions. */
  layout: Record<string, Position>;
}

export function emptySchema(dialect: Dialect = "postgres"): SchemaModel {
  return { version: 1, dialect, tables: [], refs: [], enums: [], layout: {} };
}

export function tableId(name: string, schema?: string): string {
  return schema ? `${schema}.${name}` : name;
}
