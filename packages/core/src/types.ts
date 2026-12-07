import type { Dialect } from "./model";

/** Common column types per dialect, offered in the type picker. Any other text is a custom type. */
export const COLUMN_TYPES: Record<Dialect, string[]> = {
  postgres: [
    "bigint", "integer", "smallint", "numeric(10,2)", "real", "double precision",
    "text", "varchar(255)", "char(1)", "uuid", "boolean",
    "timestamptz", "timestamp", "date", "time", "interval",
    "jsonb", "json", "bytea", "inet", "cidr", "text[]", "integer[]", "tsvector",
  ],
  mysql: [
    "bigint", "int", "smallint", "tinyint", "decimal(10,2)", "double", "float",
    "varchar(255)", "char(1)", "text", "mediumtext", "longtext",
    "boolean", "datetime", "timestamp", "date", "time", "year",
    "json", "blob", "binary(16)", "enum('a','b')",
  ],
  sqlite: ["integer", "real", "text", "blob", "numeric", "boolean", "datetime", "date"],
};

const BASE_TYPES: Record<Dialect, Set<string>> = {
  postgres: new Set([
    "bigint", "int8", "integer", "int", "int4", "smallint", "int2", "serial", "bigserial", "smallserial",
    "numeric", "decimal", "real", "float4", "double precision", "float8", "money",
    "text", "varchar", "character varying", "char", "character", "citext", "uuid", "boolean", "bool",
    "timestamptz", "timestamp", "timestamp with time zone", "timestamp without time zone",
    "date", "time", "timetz", "interval", "jsonb", "json", "xml", "bytea", "inet", "cidr", "macaddr",
    "tsvector", "tsquery", "point", "line", "polygon", "box", "circle", "bit", "varbit", "oid",
    "int4range", "int8range", "numrange", "tsrange", "tstzrange", "daterange",
  ]),
  mysql: new Set([
    "bigint", "int", "integer", "mediumint", "smallint", "tinyint", "bit", "decimal", "numeric", "double",
    "float", "real", "varchar", "char", "text", "tinytext", "mediumtext", "longtext", "boolean", "bool",
    "datetime", "timestamp", "date", "time", "year", "json", "blob", "tinyblob", "mediumblob", "longblob",
    "binary", "varbinary", "enum", "set", "geometry", "point",
  ]),
  sqlite: new Set([
    "integer", "int", "bigint", "real", "double", "float", "text", "varchar", "char", "blob", "numeric",
    "decimal", "boolean", "datetime", "date", "time", "timestamp",
  ]),
};

/** `varchar(255)` → `varchar`, `text[]` → `text`, `unsigned` dropped. Lowercase. */
export function baseType(type: string): string {
  return type
    .toLowerCase()
    .replace(/\(.*\)/, "")
    .replace(/\[\]/g, "")
    .replace(/\bunsigned\b/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isKnownType(type: string, dialect: Dialect): boolean {
  return BASE_TYPES[dialect].has(baseType(type));
}

const ALIASES: Record<string, string> = {
  int: "integer", int4: "integer", serial: "integer", int8: "bigint", bigserial: "bigint",
  int2: "smallint", smallserial: "smallint", bool: "boolean", "character varying": "varchar",
  float8: "double precision", float4: "real", "timestamp with time zone": "timestamptz",
  "timestamp without time zone": "timestamp", character: "char", decimal: "numeric",
};

/** Comparable type for checking that a foreign key matches its target. */
export function canonicalType(type: string): string {
  const b = baseType(type);
  return ALIASES[b] ?? b;
}
