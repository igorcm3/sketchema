import type { SchemaModel, Table } from "../model";
import { canonicalType, isKnownType } from "../types";
import type { Diagnostic, SourceLanguage } from "../parse";

export type Severity = "error" | "warning" | "info";

export interface Issue {
  /** Stable key: rule + location. */
  id: string;
  rule: string;
  severity: Severity;
  /** English text; UIs can translate by `rule` with `params`. */
  message: string;
  /** Values the message is built from (table and column names, types...). */
  params: Record<string, string>;
  table?: string;
  column?: string;
  /** The relation the issue is about, when there is one. */
  ref?: string;
}

const singular = (s: string) => s.replace(/ies$/, "y").replace(/(ss|x|ch|sh)es$/, "$1").replace(/s$/, "");

function isIndexed(t: Table, cols: string[]): boolean {
  const leading = (list: string[]) => cols.every((c, i) => list[i] === c);
  const pk = t.columns.filter((c) => c.primaryKey).map((c) => c.name);
  if (pk.length && leading(pk)) return true;
  if (cols.length === 1 && t.columns.find((c) => c.name === cols[0])?.unique) return true;
  return t.indexes.some((ix) => leading(ix.columns));
}

/**
 * Offline schema checks. Errors make the schema invalid; warnings are likely
 * mistakes; info items are suggestions.
 */
export function lintModel(model: SchemaModel): Issue[] {
  const issues: Issue[] = [];
  const add = (rule: string, severity: Severity, message: string, params: Record<string, string>, table?: string, column?: string, ref?: string) => {
    const issue: Issue = { id: [rule, table, column].filter(Boolean).join(":"), rule, severity, message, params, table, column };
    if (ref) issue.ref = ref;
    issues.push(issue);
  };
  const byId = new Map(model.tables.map((t) => [t.id, t]));
  const enumIds = new Set(model.enums.map((e) => e.id));
  const fkCols = new Set(model.refs.flatMap((r) => r.from.columns.map((c) => `${r.from.table}.${c}`)));
  const tableBySingular = new Map(model.tables.map((t) => [singular(t.name.toLowerCase()), t]));

  for (const t of model.tables) {
    if (!t.columns.length) add("no-columns", "error", `Table ${t.name} has no columns`, { table: t.name }, t.id);
    else if (!t.columns.some((c) => c.primaryKey)) add("no-primary-key", "warning", `Table ${t.name} has no primary key`, { table: t.name }, t.id);

    const seen = new Set<string>();
    for (const c of t.columns) {
      if (seen.has(c.name)) add("duplicate-column", "error", `Column ${c.name} appears twice in ${t.name}`, { table: t.name, column: c.name }, t.id, c.name);
      seen.add(c.name);
      if (!enumIds.has(c.type) && !isKnownType(c.type, model.dialect)) {
        add("custom-type", "info", `${c.type} is not a built-in ${model.dialect} type`, { type: c.type, dialect: model.dialect }, t.id, c.name);
      }
      if (model.dialect === "postgres" && /^timestamp(\(\d+\))?$/i.test(c.type)) {
        add("timestamp-without-tz", "info", `${t.name}.${c.name} is timestamp without time zone; timestamptz is usually safer`, { table: t.name, column: c.name }, t.id, c.name);
      }
      if (model.dialect === "mysql" && /^varchar$/i.test(c.type)) {
        add("varchar-without-length", "error", `MySQL needs a length for varchar (${t.name}.${c.name})`, { table: t.name, column: c.name }, t.id, c.name);
      }
      const m = /^(\w+)_id$/i.exec(c.name);
      if (m && !fkCols.has(`${t.id}.${c.name}`)) {
        const target = tableBySingular.get(singular(m[1].toLowerCase()));
        if (target && target.id !== t.id) {
          add("missing-foreign-key", "info", `${t.name}.${c.name} looks like a reference to ${target.name} but has no relation`, { table: t.name, column: c.name, target: target.name, targetId: target.id }, t.id, c.name);
        }
      }
    }
  }

  for (const r of model.refs) {
    const from = byId.get(r.from.table);
    const to = byId.get(r.to.table);
    if (!from || !to) {
      add("broken-relation", "error", `Relation points to a missing table (${!from ? r.from.table : r.to.table})`, { name: !from ? r.from.table : r.to.table }, from?.id, undefined, r.id);
      continue;
    }
    if (r.cardinality === "many-to-many") {
      add("many-to-many-needs-junction", "warning", `${from.name} <> ${to.name} is many-to-many; SQL needs a junction table`, { table: from.name, target: to.name }, from.id, r.from.columns[0], r.id);
    }
    r.from.columns.forEach((name, i) => {
      const a = from.columns.find((c) => c.name === name);
      const b = to.columns.find((c) => c.name === r.to.columns[i]);
      if (!a || !b) {
        add("broken-relation", "error", `Relation uses a missing column (${!a ? `${from.name}.${name}` : `${to.name}.${r.to.columns[i]}`})`, { name: !a ? `${from.name}.${name}` : `${to.name}.${r.to.columns[i]}` }, from.id, a ? undefined : name, r.id);
        return;
      }
      if (canonicalType(a.type) !== canonicalType(b.type)) {
        add("fk-type-mismatch", "warning", `${from.name}.${a.name} is ${a.type} but references ${to.name}.${b.name} (${b.type})`, { table: from.name, column: a.name, type: a.type, target: to.name, targetColumn: b.name, targetType: b.type }, from.id, a.name, r.id);
      }
    });
    if (model.dialect === "postgres" && !isIndexed(from, r.from.columns)) {
      add("fk-not-indexed", "info", `Index ${from.name}(${r.from.columns.join(", ")}) to speed up joins and deletes on ${to.name}`, { table: from.name, columns: r.from.columns.join(", "), target: to.name }, from.id, r.from.columns[0], r.id);
    }
    const toKey = to.columns.filter((c) => c.primaryKey).map((c) => c.name);
    const unique = (r.to.columns.length === 1 && to.columns.find((c) => c.name === r.to.columns[0])?.unique) ||
      (toKey.length === r.to.columns.length && toKey.every((c) => r.to.columns.includes(c))) ||
      to.indexes.some((ix) => ix.unique && ix.columns.length === r.to.columns.length && ix.columns.every((c) => r.to.columns.includes(c)));
    if (!unique) {
      add("fk-target-not-unique", "error", `${to.name}(${r.to.columns.join(", ")}) must be a primary key or unique to be referenced`, { target: to.name, columns: r.to.columns.join(", ") }, from.id, r.from.columns[0], r.id);
    }
  }

  const styles = new Set<string>();
  for (const t of model.tables) {
    for (const c of t.columns) {
      if (/[a-z][A-Z]/.test(c.name)) styles.add("camel");
      else if (c.name.includes("_")) styles.add("snake");
    }
  }
  if (styles.size > 1) add("mixed-naming", "info", "Column names mix camelCase and snake_case", {});

  const order: Record<Severity, number> = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => order[a.severity] - order[b.severity]);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Finds where a lint issue lives in generated or hand-written SQL/DBML so the
 * editor can underline it. Falls back to the table header, then line 1.
 */
export { quickFixes, applyQuickFix, type QuickFix } from "./fixes";

export function locateIssue(text: string, lang: SourceLanguage, issue: Issue, model: SchemaModel): Diagnostic {
  const lines = text.split("\n");
  const base: Diagnostic = { line: 1, column: 1, message: issue.message, severity: issue.severity };
  const table = issue.table ? model.tables.find((t) => t.id === issue.table) : undefined;
  if (!table) return base;
  const q = `["\`]?`;
  const header =
    lang === "sql"
      ? new RegExp(`^\\s*CREATE\\s+TABLE\\s+(IF\\s+NOT\\s+EXISTS\\s+)?(${q}\\w+${q}\\.)?${q}${escape(table.name)}${q}\\s*\\(`, "i")
      : new RegExp(`^\\s*Table\\s+(${q}\\w+${q}\\.)?${q}${escape(table.name)}${q}(\\s|\\[|\\{|$)`, "i");
  const start = lines.findIndex((l) => header.test(l));
  if (start < 0) return base;
  if (issue.column) {
    const col = new RegExp(`^(\\s*)${q}${escape(issue.column)}${q}\\s`);
    for (let i = start + 1; i < lines.length && !/^\s*[)}]/.test(lines[i]); i++) {
      const m = col.exec(lines[i]);
      if (m) return { ...base, line: i + 1, column: m[1].length + 1, endLine: i + 1, endColumn: lines[i].trimEnd().length + 1 };
    }
  }
  const indent = /^\s*/.exec(lines[start])![0].length;
  return { ...base, line: start + 1, column: indent + 1, endLine: start + 1, endColumn: lines[start].trimEnd().length + 1 };
}
