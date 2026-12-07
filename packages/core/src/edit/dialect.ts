import type { Column, Dialect, SchemaModel } from "../model";
import { baseType } from "../types";

type Mapper = (type: string, col: Column) => string;

const args = (type: string) => /\(.*\)/.exec(type)?.[0] ?? "";

const TO_MYSQL: Record<string, Mapper> = {
  timestamptz: () => "timestamp",
  "timestamp with time zone": () => "timestamp",
  "timestamp without time zone": () => "timestamp",
  timetz: () => "time",
  jsonb: () => "json",
  uuid: () => "char(36)",
  bytea: () => "blob",
  "double precision": () => "double",
  real: () => "float",
  text: (t) => (t.endsWith("[]") ? "json" : "text"),
  integer: (t) => (t.endsWith("[]") ? "json" : "int"),
  inet: () => "varchar(45)",
  cidr: () => "varchar(45)",
  citext: () => "text",
  interval: () => "varchar(32)",
  tsvector: () => "text",
  money: () => "decimal(19,4)",
  numeric: (t) => `decimal${args(t)}`,
  "character varying": (t) => `varchar${args(t) || "(255)"}`,
  varchar: (t) => `varchar${args(t) || "(255)"}`,
  serial: () => "int",
  bigserial: () => "bigint",
  smallserial: () => "smallint",
  bool: () => "boolean",
};

const TO_POSTGRES: Record<string, Mapper> = {
  datetime: () => "timestamp",
  tinyint: (t) => (t === "tinyint(1)" ? "boolean" : "smallint"),
  mediumint: () => "integer",
  int: () => "integer",
  double: () => "double precision",
  float: () => "real",
  tinytext: () => "text",
  mediumtext: () => "text",
  longtext: () => "text",
  blob: () => "bytea",
  tinyblob: () => "bytea",
  mediumblob: () => "bytea",
  longblob: () => "bytea",
  binary: () => "bytea",
  varbinary: () => "bytea",
  year: () => "smallint",
  decimal: (t) => `numeric${args(t)}`,
};

function toSqlite(type: string): string {
  const b = baseType(type);
  if (type.endsWith("[]")) return "text";
  if (/int|serial/.test(b)) return "integer";
  if (/real|double|float/.test(b)) return "real";
  if (/numeric|decimal|money/.test(b)) return "numeric";
  if (/blob|bytea|binary/.test(b)) return "blob";
  if (/bool/.test(b)) return "boolean";
  if (b === "date") return "date";
  if (/timestamp|datetime/.test(b)) return "datetime";
  return "text";
}

function convertDefault(value: string | undefined, to: Dialect): string | undefined {
  if (value === undefined) return value;
  if (/^(now\(\)|current_timestamp(\(\))?|localtimestamp)$/i.test(value.trim())) return "CURRENT_TIMESTAMP";
  if (to !== "postgres" && /^gen_random_uuid\(\)$/i.test(value.trim())) return undefined;
  return value;
}

/**
 * Moves a model to another dialect: column types and common defaults are
 * mapped to their nearest equivalent, so the generated SQL parses in the
 * new dialect. Enum columns stay enums (SQLite stores them as text).
 */
export function convertDialect(model: SchemaModel, to: Dialect): SchemaModel {
  if (model.dialect === to) return model;
  const enumIds = new Set(model.enums.map((e) => e.id));
  const mapType = (col: Column): string => {
    if (enumIds.has(col.type)) return to === "sqlite" ? "text" : col.type;
    if (to === "sqlite") return toSqlite(col.type);
    const table = to === "mysql" ? TO_MYSQL : TO_POSTGRES;
    const map = table[baseType(col.type)];
    return map ? map(col.type.toLowerCase(), col) : col.type;
  };
  return {
    ...model,
    dialect: to,
    enums: to === "sqlite" ? [] : model.enums,
    tables: model.tables.map((t) => ({
      ...t,
      columns: t.columns.map((c) => {
        const next: Column = { ...c, type: mapType(c) };
        const def = convertDefault(c.default, to);
        if (def === undefined) delete next.default;
        else next.default = def;
        return next;
      }),
    })),
  };
}
