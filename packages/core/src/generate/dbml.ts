import { defaultFkName, defaultIndexName } from "../edit/naming";
import type { Column, Ref, SchemaModel, Table } from "../model";

/** Model → DBML (https://dbml.dbdiagram.io). Parsed back by `parseSchema(text, "dbml")`. */

const SIMPLE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const ident = (s: string) => (SIMPLE.test(s) ? s : `"${s.replace(/"/g, '\\"')}"`);
const str = (s: string) => (s.includes("\n") ? `'''${s.replace(/'''/g, "\\'''")}'''` : `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`);
const qname = (schema: string | undefined, name: string) => (schema ? `${ident(schema)}.${ident(name)}` : ident(name));

function dbmlType(type: string): string {
  return /^[A-Za-z_][A-Za-z0-9_.]*(\([^()]*\))?(\[\])?$/.test(type) ? type : `"${type.replace(/"/g, '\\"')}"`;
}

/** Our defaults are raw SQL; DBML wants strings, numbers, booleans or `expressions`. */
export function dbmlDefault(raw: string): string {
  const v = raw.trim();
  if (/^'.*'$/s.test(v)) return str(v.slice(1, -1).replace(/''/g, "'"));
  if (/^-?\d+(\.\d+)?$/.test(v)) return v;
  if (/^(true|false|null)$/i.test(v)) return v.toLowerCase();
  return `\`${v.replace(/`/g, "\\`")}\``;
}

function columnLine(c: Column, compositePk: boolean): string {
  const s: string[] = [];
  if (c.primaryKey && !compositePk) s.push("pk");
  if (c.autoIncrement) s.push("increment");
  if (!c.nullable && !c.primaryKey) s.push("not null");
  if (c.unique && !c.primaryKey) s.push("unique");
  if (c.default !== undefined && c.default !== "") s.push(`default: ${dbmlDefault(c.default)}`);
  if (c.note) s.push(`note: ${str(c.note)}`);
  return `  ${ident(c.name)} ${dbmlType(c.type)}${s.length ? ` [${s.join(", ")}]` : ""}`;
}

function tableBlock(t: Table): string {
  const pk = t.columns.filter((c) => c.primaryKey);
  const composite = pk.length > 1;
  const settings = t.color ? ` [headercolor: ${t.color}]` : "";
  const lines = [`Table ${qname(t.schema, t.name)}${settings} {`, ...t.columns.map((c) => columnLine(c, composite))];
  const idx: string[] = [];
  if (composite) idx.push(`    (${pk.map((c) => ident(c.name)).join(", ")}) [pk]`);
  for (const ix of t.indexes) {
    const cols = ix.columns.map((c) => (c.startsWith("(") ? `\`${c.slice(1, -1)}\`` : ident(c)));
    const target = cols.length === 1 ? cols[0] : `(${cols.join(", ")})`;
    const s: string[] = [];
    if (ix.name && ix.name !== defaultIndexName(t, ix)) s.push(`name: ${str(ix.name)}`);
    if (ix.unique) s.push("unique");
    if (ix.method) s.push(`type: ${ix.method}`);
    idx.push(`    ${target}${s.length ? ` [${s.join(", ")}]` : ""}`);
  }
  if (idx.length) lines.push("", "  indexes {", ...idx, "  }");
  if (t.note) lines.push("", `  Note: ${str(t.note)}`);
  lines.push("}");
  return lines.join("\n");
}

function endpoint(t: Table | undefined, tableId: string, cols: string[]): string {
  const table = t ? qname(t.schema, t.name) : ident(tableId);
  return cols.length === 1 ? `${table}.${ident(cols[0])}` : `${table}.(${cols.map(ident).join(", ")})`;
}

const OP: Record<Ref["cardinality"], string> = {
  "many-to-one": ">",
  "one-to-many": "<",
  "one-to-one": "-",
  "many-to-many": "<>",
};

export function generateDBML(model: SchemaModel): string {
  const byId = new Map(model.tables.map((t) => [t.id, t]));
  const blocks: string[] = [];
  for (const e of model.enums) {
    blocks.push([`Enum ${qname(e.schema, e.name)} {`, ...e.values.map((v) => `  ${ident(v)}`), "}"].join("\n"));
  }
  for (const t of model.tables) blocks.push(tableBlock(t));
  const refs = model.refs.map((r) => {
    const from = byId.get(r.from.table);
    const name = r.name && r.name !== defaultFkName(from, r) ? ` ${ident(r.name)}` : "";
    const s: string[] = [];
    if (r.onDelete) s.push(`delete: ${r.onDelete}`);
    if (r.onUpdate) s.push(`update: ${r.onUpdate}`);
    return (
      `Ref${name}: ${endpoint(from, r.from.table, r.from.columns)} ${OP[r.cardinality]} ` +
      `${endpoint(byId.get(r.to.table), r.to.table, r.to.columns)}${s.length ? ` [${s.join(", ")}]` : ""}`
    );
  });
  if (refs.length) blocks.push(refs.join("\n"));
  return blocks.length ? blocks.join("\n\n") + "\n" : "";
}
