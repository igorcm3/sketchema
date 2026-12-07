import { Parser } from "@dbml/core";
import type { Cardinality, Column, Dialect, Enum, Index, ReferentialAction, Ref, SchemaModel, Table } from "../model";
import { tableId } from "../model";
import { isKnownType } from "../types";

export type SourceLanguage = "sql" | "dbml";

export interface Diagnostic {
  /** 1-based line and column. */
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  message: string;
  severity: "error" | "warning" | "info";
}

export interface ParseResult {
  /** Present when the text parsed. Layout and colors are filled in by `mergeParsed`. */
  model?: SchemaModel;
  diagnostics: Diagnostic[];
}

// Shapes of `Database.export()` from @dbml/core that we read.
interface DbmlField {
  name: string;
  type: { type_name: string; schemaName?: string | null };
  pk?: boolean;
  unique?: boolean;
  not_null?: boolean;
  increment?: boolean;
  note?: string | null;
  dbdefault?: { value: string | number | boolean; type: "string" | "number" | "boolean" | "expression" };
}
interface DbmlIndex {
  name?: string | null;
  pk?: boolean;
  unique?: boolean;
  type?: string | null;
  columns: { type: "column" | "string" | "expression"; value: string }[];
}
interface DbmlTable {
  name: string;
  note?: string | null;
  headerColor?: string | null;
  fields: DbmlField[];
  indexes: DbmlIndex[];
}
interface DbmlRef {
  name?: string | null;
  onDelete?: string | null;
  onUpdate?: string | null;
  endpoints: { schemaName?: string | null; tableName: string; fieldNames: string[]; relation: string }[];
}
interface DbmlSchema {
  name: string;
  tables: DbmlTable[];
  enums: { name: string; values: { name: string }[] }[];
  refs: DbmlRef[];
}

const DEFAULT_SCHEMA = "public";
const schemaOf = (name: string | null | undefined) => (name && name !== DEFAULT_SCHEMA ? name : undefined);

const SERIAL: Record<string, string> = { serial: "integer", bigserial: "bigint", smallserial: "smallint" };

function sqlDefault(d: NonNullable<DbmlField["dbdefault"]>): string {
  if (d.type === "string") return `'${String(d.value).replace(/'/g, "''")}'`;
  return String(d.value);
}

function toColumn(f: DbmlField, enumNames: Set<string>): Column {
  let type = f.type.type_name;
  let autoIncrement = !!f.increment;
  const serial = SERIAL[type.toLowerCase()];
  if (serial) {
    type = serial;
    autoIncrement = true;
  }
  const schema = schemaOf(f.type.schemaName);
  if (schema && enumNames.has(`${schema}.${type}`)) type = `${schema}.${type}`;
  const col: Column = { name: f.name, type };
  if (f.pk) col.primaryKey = true;
  if (f.unique) col.unique = true;
  if (!f.not_null && !f.pk) col.nullable = true;
  if (autoIncrement) col.autoIncrement = true;
  if (f.dbdefault) col.default = sqlDefault(f.dbdefault);
  if (f.note) col.note = f.note;
  return col;
}

function toTable(t: DbmlTable, schema: string | undefined, enumNames: Set<string>): Table {
  const columns = t.fields.map((f) => toColumn(f, enumNames));
  const indexes: Index[] = [];
  for (const ix of t.indexes) {
    const cols = ix.columns.map((c) => (c.type === "expression" ? `(${c.value})` : c.value));
    if (ix.pk) {
      for (const c of columns) {
        if (cols.includes(c.name)) {
          c.primaryKey = true;
          delete c.nullable;
        }
      }
      continue;
    }
    const index: Index = { columns: cols };
    if (ix.name) index.name = ix.name;
    if (ix.unique) index.unique = true;
    if (ix.type) index.method = ix.type.toLowerCase();
    indexes.push(index);
  }
  const table: Table = { id: tableId(t.name, schema), name: t.name, columns, indexes };
  if (schema) table.schema = schema;
  if (t.note) table.note = t.note;
  if (t.headerColor) table.color = t.headerColor.toUpperCase();
  return table;
}

function fkIsUnique(t: Table, cols: string[]): boolean {
  const same = (list: string[]) => list.length === cols.length && list.every((c) => cols.includes(c));
  if (cols.length === 1 && t.columns.find((c) => c.name === cols[0])?.unique) return true;
  const pk = t.columns.filter((c) => c.primaryKey).map((c) => c.name);
  return (pk.length > 0 && same(pk)) || t.indexes.some((ix) => ix.unique && same(ix.columns));
}

const isMany = (relation: string) => relation.includes("*");

function toRef(r: DbmlRef): Ref {
  let [a, b] = r.endpoints;
  let cardinality: Cardinality;
  if (isMany(a.relation) && isMany(b.relation)) cardinality = "many-to-many";
  else if (isMany(a.relation)) cardinality = "many-to-one";
  else if (isMany(b.relation)) {
    [a, b] = [b, a]; // the foreign key side is always `from`
    cardinality = "many-to-one";
  } else cardinality = "one-to-one";
  const from = { table: tableId(a.tableName, schemaOf(a.schemaName)), columns: a.fieldNames };
  const to = { table: tableId(b.tableName, schemaOf(b.schemaName)), columns: b.fieldNames };
  const ref: Ref = {
    id: `${from.table}.${from.columns.join(",")}>${to.table}.${to.columns.join(",")}`,
    from,
    to,
    cardinality,
  };
  if (r.name) ref.name = r.name;
  if (r.onDelete) ref.onDelete = r.onDelete.toLowerCase() as ReferentialAction;
  if (r.onUpdate) ref.onUpdate = r.onUpdate.toLowerCase() as ReferentialAction;
  return ref;
}

/** SQLite syntax the PostgreSQL grammar does not know, rewritten to equivalents of the same meaning. */
function sqliteToPostgres(sql: string): string {
  return sql
    .replace(/\bPRIMARY\s+KEY\s+AUTOINCREMENT\b/gi, "GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY")
    .replace(/\)\s*WITHOUT\s+ROWID\s*;/gi, ");")
    .replace(/\bIF\s+NOT\s+EXISTS\b/gi, "");
}

/** Turns ANTLR's wording into something a person can act on. */
export function friendlyMessage(raw: string): string {
  let m = raw.replace(/\s*expecting \{[^}]*\}/g, "").replace(/\s+/g, " ").trim();
  m = m
    .replace(/^extraneous input (.+)$/, "Unexpected $1")
    .replace(/^mismatched input (\S+) expecting (.+)$/, "Unexpected $1, expected $2")
    .replace(/^mismatched input (\S+)$/, "Unexpected $1")
    .replace(/^no viable alternative at input '?([\s\S]*?)'?$/, (_, s: string) => {
      const last = s.replace(/\\n/g, " ").trim().split(/\s+/).pop() ?? s;
      return `Unexpected '${last}'`;
    })
    .replace(/^missing (\S+) at (.+)$/, "Missing $1 before $2")
    .replace(/'<EOF>'|<EOF>/g, "end of input");
  return m.charAt(0).toUpperCase() + m.slice(1);
}

interface RawDiag {
  message?: string;
  text?: string;
  location?: { start?: { line: number; column: number }; end?: { line: number; column: number } };
}

function lineOf(text: string, needle: string): { line: number; column: number } {
  const lines = text.split("\n");
  const re = new RegExp(`["\`]?${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["\`]?`, "i");
  for (let i = 0; i < lines.length; i++) {
    const m = re.exec(lines[i]);
    if (m) return { line: i + 1, column: m.index + 1 };
  }
  return { line: 1, column: 1 };
}

const DIALECT_NAME: Record<Dialect, string> = { postgres: "PostgreSQL", mysql: "MySQL", sqlite: "SQLite" };

/** "Unexpected 'timestamptz'" in MySQL → add that it is a type of another dialect. */
function dialectHint(message: string, dialect: Dialect): string {
  const tok = /^Unexpected '([\w ]+?)'/.exec(message)?.[1];
  if (!tok || isKnownType(tok, dialect)) return message;
  const other = (Object.keys(DIALECT_NAME) as Dialect[]).find((d) => d !== dialect && isKnownType(tok, d));
  return other ? `${message}: ${tok} is a ${DIALECT_NAME[other]} type, not available in ${DIALECT_NAME[dialect]}` : message;
}

function toDiagnostics(err: unknown, text: string, lang: SourceLanguage, dialect: Dialect): Diagnostic[] {
  const raw: RawDiag[] = (err as { diags?: RawDiag[] })?.diags ?? [
    { message: err instanceof Error ? err.message : String(err) },
  ];
  // ANTLR (SQL) columns are 0-based; the DBML compiler's are 1-based.
  const colShift = lang === "sql" ? 1 : 0;
  return raw.slice(0, 20).map((d) => {
    const message = dialectHint(friendlyMessage(d.message ?? d.text ?? "Invalid schema"), dialect);
    const start = d.location?.start;
    let pos = start ? { line: start.line, column: start.column + colShift } : undefined;
    if (!pos) {
      const name = /"([^"]+)"\s*$/.exec(message)?.[1] ?? /table "?([\w$]+)"?/i.exec(message)?.[1];
      pos = name ? lineOf(text, name) : { line: 1, column: 1 };
    }
    const end = d.location?.end;
    return {
      line: pos.line,
      column: Math.max(1, pos.column),
      ...(end ? { endLine: end.line, endColumn: end.column + colShift } : {}),
      message,
      severity: "error" as const,
    };
  });
}

/**
 * Parses SQL DDL (PostgreSQL, MySQL, SQLite) or DBML into the canonical model.
 * Uses the @dbml/core compilers; on failure returns diagnostics with positions.
 */
export function parseSchema(text: string, lang: SourceLanguage, dialect: Dialect): ParseResult {
  if (!text.trim()) return { model: { version: 1, dialect, tables: [], refs: [], enums: [], layout: {} }, diagnostics: [] };
  let exported: { schemas: DbmlSchema[] };
  try {
    const format = lang === "dbml" ? "dbmlv2" : dialect === "mysql" ? "mysql" : "postgres";
    const source = lang === "sql" && dialect === "sqlite" ? sqliteToPostgres(text) : text;
    exported = new Parser().parse(source, format).export() as unknown as { schemas: DbmlSchema[] };
  } catch (err) {
    return { diagnostics: toDiagnostics(err, text, lang, dialect) };
  }

  const enums: Enum[] = [];
  for (const s of exported.schemas) {
    const schema = schemaOf(s.name);
    for (const e of s.enums) {
      enums.push({ id: tableId(e.name, schema), ...(schema ? { schema } : {}), name: e.name, values: e.values.map((v) => v.name) });
    }
  }
  const enumNames = new Set(enums.map((e) => e.id));
  const tables: Table[] = [];
  const refs: Ref[] = [];
  for (const s of exported.schemas) {
    const schema = schemaOf(s.name);
    for (const t of s.tables) tables.push(toTable(t, schema, enumNames));
    for (const r of s.refs) refs.push(toRef(r));
  }
  if (lang === "sql") {
    // SQL has no 1:1 syntax: a foreign key that is also unique is one-to-one.
    const byId = new Map(tables.map((t) => [t.id, t]));
    for (const r of refs) {
      const t = byId.get(r.from.table);
      if (r.cardinality === "many-to-one" && t && fkIsUnique(t, r.from.columns)) r.cardinality = "one-to-one";
    }
  }
  return { model: { version: 1, dialect, tables, refs, enums, layout: {} }, diagnostics: [] };
}
