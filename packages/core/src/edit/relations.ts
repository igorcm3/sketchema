import { generateDDL } from "../generate/ddl";
import { type Column, type Dialect, type Index, type ReferentialAction, type Ref, type SchemaModel, type Table, tableId } from "../model";
import { nextPosition, TABLE_PALETTE } from "../parse/merge";
import { canonicalType } from "../types";
import { defaultFkName, defaultIndexName, IDENTIFIER } from "./naming";

/** `users` → `user`, `categories` → `category`, `addresses` → `address`. */
export function singularize(word: string): string {
  if (/ies$/i.test(word)) return word.slice(0, -3) + "y";
  if (/(ss|x|ch|sh|zz)es$/i.test(word)) return word.slice(0, -2);
  if (/[^su]s$/i.test(word)) return word.slice(0, -1);
  return word;
}

/** Name for a new foreign key column pointing at `table.column`: users.id → user_id. */
export function suggestFkColumnName(table: Table, column: string, taken: Iterable<string> = []): string {
  const base = `${singularize(table.name)}_${column}`;
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}

/** The type a foreign key column needs to hold values of `col`: identity/serial become their plain type. */
export function fkTypeFor(col: Column): string {
  const t = col.type.toLowerCase();
  if (t === "serial") return "integer";
  if (t === "bigserial") return "bigint";
  if (t === "smallserial") return "smallint";
  return col.type;
}

/** True when `columns` are the primary key or carry a unique constraint/index, so they can be referenced. */
export function isUniqueKey(table: Table, columns: string[]): boolean {
  const pk = table.columns.filter((c) => c.primaryKey).map((c) => c.name);
  const same = (list: string[]) => list.length === columns.length && list.every((c) => columns.includes(c));
  if (pk.length && same(pk)) return true;
  if (columns.length === 1 && table.columns.find((c) => c.name === columns[0])?.unique) return true;
  return table.indexes.some((ix) => ix.unique && same(ix.columns));
}

export type RelationKind = "many-to-one" | "one-to-one";

export interface RelationSpec {
  /** The table whose key is referenced (the "one" side). */
  refTable: string;
  refColumn: string;
  /** The table that gets the foreign key. */
  fkTable: string;
  /** Existing column to use, or a new column to create with this name. */
  fkColumn: { existing: string } | { create: string };
  kind: RelationKind;
  /** Whether the foreign key may be empty (optional relation). */
  nullable?: boolean;
  onDelete?: ReferentialAction;
  onUpdate?: ReferentialAction;
  /** Add an index on the foreign key when nothing covers it yet (MySQL/InnoDB creates one itself). */
  index?: boolean;
}

/** True when an index, unique constraint or primary key starts with `column`. */
export function isIndexedBy(table: Table, column: string): boolean {
  const pk = table.columns.filter((c) => c.primaryKey);
  if (pk[0]?.name === column) return true;
  if (table.columns.find((c) => c.name === column)?.unique) return true;
  return table.indexes.some((ix) => ix.columns[0] === column);
}

export interface JunctionSpec {
  a: { table: string; column: string };
  b: { table: string; column: string };
  name?: string;
  onDelete?: ReferentialAction;
}

const find = (m: SchemaModel, id: string) => {
  const t = m.tables.find((x) => x.id === id);
  if (!t) throw new Error(`Table ${id} not found`);
  return t;
};

function refId(from: string, fromCols: string[], to: string, toCols: string[]) {
  return `${from}.${fromCols.join(",")}>${to}.${toCols.join(",")}`;
}

/** Why a relation cannot be created as specified, or null when it can. */
export function validateRelation(model: SchemaModel, spec: RelationSpec): string | null {
  const ref = model.tables.find((t) => t.id === spec.refTable);
  const fk = model.tables.find((t) => t.id === spec.fkTable);
  if (!ref || !fk) return "Pick both tables";
  const target = ref.columns.find((c) => c.name === spec.refColumn);
  if (!target) return `Column ${spec.refColumn} not found in ${ref.name}`;
  if (!isUniqueKey(ref, [spec.refColumn])) {
    return `${ref.name}.${spec.refColumn} is not a primary key or unique, so it cannot be referenced`;
  }
  if ("create" in spec.fkColumn) {
    const name = spec.fkColumn.create.trim();
    if (!name) return "Name the new column";
    if (!IDENTIFIER.test(name)) return "Column names use letters, digits and _ (not starting with a digit)";
    if (fk.columns.some((c) => c.name === name)) return `${fk.name} already has a column ${name}`;
  } else {
    const name = spec.fkColumn.existing;
    const col = fk.columns.find((c) => c.name === name);
    if (!col) return `Column ${name} not found in ${fk.name}`;
    if (fk.id === ref.id && name === spec.refColumn) return "A column cannot reference itself";
    if (canonicalType(col.type) !== canonicalType(fkTypeFor(target))) {
      return `${fk.name}.${name} is ${col.type} but ${ref.name}.${spec.refColumn} is ${target.type}`;
    }
    if (model.refs.some((r) => r.from.table === fk.id && r.from.columns.length === 1 && r.from.columns[0] === name)) {
      return `${fk.name}.${name} already references another table`;
    }
  }
  return null;
}

/**
 * Adds a foreign key: optionally creates the column (typed like the referenced
 * key), makes it unique for one-to-one, and adds the relation.
 */
export function createRelation(model: SchemaModel, spec: RelationSpec): { model: SchemaModel; refId: string } {
  const problem = validateRelation(model, spec);
  if (problem) throw new Error(problem);
  const ref = find(model, spec.refTable);
  const target = ref.columns.find((c) => c.name === spec.refColumn)!;
  const column = "create" in spec.fkColumn ? spec.fkColumn.create.trim() : spec.fkColumn.existing;

  const tables = model.tables.map((t) => {
    if (t.id !== spec.fkTable) return t;
    let columns = t.columns;
    if ("create" in spec.fkColumn) {
      const col: Column = { name: column, type: fkTypeFor(target) };
      if (spec.nullable) col.nullable = true;
      columns = [...columns, col];
    }
    columns = columns.map((c) => {
      if (c.name !== column) return c;
      const next: Column = { ...c };
      if (spec.kind === "one-to-one" && !c.primaryKey) next.unique = true;
      if (spec.nullable !== undefined && !c.primaryKey) {
        if (spec.nullable) next.nullable = true;
        else delete next.nullable;
      }
      return next;
    });
    const indexes =
      spec.index && model.dialect !== "mysql" && !isIndexedBy({ ...t, columns }, column) ? [...t.indexes, { columns: [column] }] : t.indexes;
    return { ...t, columns, indexes };
  });

  const id = refId(spec.fkTable, [column], spec.refTable, [spec.refColumn]);
  const r: Ref = {
    id,
    from: { table: spec.fkTable, columns: [column] },
    to: { table: spec.refTable, columns: [spec.refColumn] },
    cardinality: spec.kind,
  };
  if (spec.onDelete && spec.onDelete !== "no action") r.onDelete = spec.onDelete;
  if (spec.onUpdate && spec.onUpdate !== "no action") r.onUpdate = spec.onUpdate;
  return { refId: id, model: { ...model, tables, refs: [...model.refs, r] } };
}

/**
 * Many-to-many: a junction table `a_b` with a foreign key to each side,
 * both part of a composite primary key, deleting rows with either side.
 */
export function createJunction(model: SchemaModel, spec: JunctionSpec): { model: SchemaModel; tableId: string } {
  const a = find(model, spec.a.table);
  const b = find(model, spec.b.table);
  for (const [t, c] of [[a, spec.a.column], [b, spec.b.column]] as const) {
    if (!isUniqueKey(t, [c])) throw new Error(`${t.name}.${c} is not a primary key or unique, so it cannot be referenced`);
  }
  const taken = new Set(model.tables.map((t) => t.id));
  let name = (spec.name ?? `${a.name}_${b.name}`).trim();
  if (!IDENTIFIER.test(name)) throw new Error("Table names use letters, digits and _ (not starting with a digit)");
  if (taken.has(name)) {
    if (spec.name) throw new Error(`Table ${name} already exists`);
    let i = 2;
    while (taken.has(`${name}_${i}`)) i++;
    name = `${name}_${i}`;
  }
  const colA = suggestFkColumnName(a, spec.a.column);
  const colB = suggestFkColumnName(b, spec.b.column, [colA]);
  const typeOf = (t: Table, c: string) => fkTypeFor(t.columns.find((x) => x.name === c)!);
  const id = tableId(name);
  const junction: Table = {
    id,
    name,
    columns: [
      { name: colA, type: typeOf(a, spec.a.column), primaryKey: true },
      { name: colB, type: typeOf(b, spec.b.column), primaryKey: true },
    ],
    // The primary key covers lookups by the first column; this one covers the second.
    indexes: model.dialect === "postgres" ? [{ columns: [colB] }] : [],
    color: TABLE_PALETTE[model.tables.length % TABLE_PALETTE.length],
  };
  const onDelete = spec.onDelete ?? "cascade";
  const mk = (col: string, to: Table, toCol: string): Ref => ({
    id: refId(id, [col], to.id, [toCol]),
    from: { table: id, columns: [col] },
    to: { table: to.id, columns: [toCol] },
    cardinality: "many-to-one",
    ...(onDelete !== "no action" ? { onDelete } : {}),
  });
  const pa = model.layout[a.id];
  const pb = model.layout[b.id];
  const position = pa && pb ? { x: Math.round((pa.x + pb.x) / 2), y: Math.round(Math.max(pa.y, pb.y) + 240) } : nextPosition(model.layout);
  return {
    tableId: id,
    model: {
      ...model,
      tables: [...model.tables, junction],
      refs: [...model.refs, mk(colA, a, spec.a.column), mk(colB, b, spec.b.column)],
      layout: { ...model.layout, [id]: position },
    },
  };
}

export interface RelationPatch {
  kind?: RelationKind;
  onDelete?: ReferentialAction;
  onUpdate?: ReferentialAction;
}

/** Changes a relation's cardinality (1:1 adds UNIQUE to the foreign key, N:1 removes it) or actions. */
export function updateRelation(model: SchemaModel, id: string, patch: RelationPatch): SchemaModel {
  const r = model.refs.find((x) => x.id === id);
  if (!r) throw new Error("Relation not found");
  const next: Ref = { ...r };
  if (patch.kind) next.cardinality = patch.kind;
  for (const k of ["onDelete", "onUpdate"] as const) {
    if (k in patch) {
      if (!patch[k] || patch[k] === "no action") delete next[k];
      else next[k] = patch[k];
    }
  }
  let tables = model.tables;
  if (patch.kind && patch.kind !== r.cardinality && r.from.columns.length === 1) {
    tables = tables.map((t) =>
      t.id !== r.from.table
        ? t
        : {
            ...t,
            columns: t.columns.map((c) => {
              if (c.name !== r.from.columns[0] || c.primaryKey) return c;
              const col = { ...c };
              if (patch.kind === "one-to-one") col.unique = true;
              else delete col.unique;
              return col;
            }),
          },
    );
  }
  return { ...model, tables, refs: model.refs.map((x) => (x.id === id ? next : x)) };
}

/** Removes a relation; with `dropColumn`, also removes its foreign key column(s). */
export function deleteRelation(model: SchemaModel, id: string, opts: { dropColumn?: boolean } = {}): SchemaModel {
  const r = model.refs.find((x) => x.id === id);
  if (!r) return model;
  const refs = model.refs.filter((x) => x.id !== id);
  if (!opts.dropColumn) return { ...model, refs };
  const drop = new Set(r.from.columns);
  return {
    ...model,
    refs: refs.filter((x) => !(x.from.table === r.from.table && x.from.columns.some((c) => drop.has(c)))),
    tables: model.tables.map((t) =>
      t.id !== r.from.table
        ? t
        : { ...t, columns: t.columns.filter((c) => !drop.has(c.name)), indexes: t.indexes.filter((ix) => !ix.columns.some((c) => drop.has(c))) },
    ),
  };
}

/** Replaces a many-to-many relation (DBML `<>`) by a junction table. */
export function junctionFromRef(model: SchemaModel, id: string): { model: SchemaModel; tableId: string } {
  const r = model.refs.find((x) => x.id === id);
  if (!r) throw new Error("Relation not found");
  return createJunction(deleteRelation(model, id), {
    a: { table: r.from.table, column: r.from.columns[0] },
    b: { table: r.to.table, column: r.to.columns[0] },
  });
}

/**
 * The SQL statements that take the database from `before` to `after` for the
 * changes relation commands make (new tables, new columns, new unique
 * constraints, new foreign keys). Used as a preview before confirming.
 */
export function relationChangeSQL(before: SchemaModel, after: SchemaModel, dialect: Dialect = after.dialect): string {
  const q = dialect === "mysql" ? (s: string) => `\`${s}\`` : (s: string) => `"${s}"`;
  const name = (t: Table) => (t.schema ? `${q(t.schema)}.${q(t.name)}` : q(t.name));
  const old = new Map(before.tables.map((t) => [t.id, t]));
  const byId = new Map(after.tables.map((t) => [t.id, t]));
  const out: string[] = [];
  const newTables = after.tables.filter((t) => !old.has(t.id));
  if (newTables.length) {
    // Generate against the full model so references to existing tables resolve, then keep the new tables' blocks.
    const heads = newTables.map((t) => `CREATE TABLE ${name(t)} (`);
    const blocks = generateDDL({ ...after, refs: dialect === "sqlite" ? after.refs : [] }, dialect).split("\n\n");
    out.push(...blocks.filter((b) => heads.some((h) => b.startsWith(h))).map((b) => b.trim()));
  }
  const oldRefs = new Set(before.refs.map((r) => r.id));
  const sqliteInline = new Map<string, Ref>();
  if (dialect === "sqlite") {
    for (const r of after.refs) if (!oldRefs.has(r.id) && old.has(r.from.table)) sqliteInline.set(`${r.from.table}.${r.from.columns[0]}`, r);
  }
  for (const t of after.tables) {
    const prev = old.get(t.id);
    if (!prev) continue;
    for (const c of t.columns) {
      const p = prev.columns.find((x) => x.name === c.name);
      if (!p) {
        let line = `ALTER TABLE ${name(t)} ADD COLUMN ${q(c.name)} ${c.type}`;
        if (!c.nullable) line += " NOT NULL";
        if (c.unique) line += " UNIQUE";
        const inline = sqliteInline.get(`${t.id}.${c.name}`);
        if (inline) {
          const to = byId.get(inline.to.table)!;
          line += ` REFERENCES ${name(to)} (${q(inline.to.columns[0])})`;
          if (inline.onDelete) line += ` ON DELETE ${inline.onDelete.toUpperCase()}`;
        }
        out.push(`${line};`);
      } else if (c.unique && !p.unique) {
        out.push(
          dialect === "sqlite"
            ? `CREATE UNIQUE INDEX ${q(`uq_${t.name}_${c.name}`)} ON ${name(t)} (${q(c.name)});`
            : `ALTER TABLE ${name(t)} ADD CONSTRAINT ${q(`uq_${t.name}_${c.name}`)} UNIQUE (${q(c.name)});`,
        );
      }
    }
  }
  for (const t of after.tables) {
    const prev = old.get(t.id);
    if (!prev) continue;
    const key = (ix: Index) => `${ix.unique ? "u" : ""}:${ix.columns.join(",")}`;
    const had = new Set(prev.indexes.map(key));
    for (const ix of t.indexes) {
      if (had.has(key(ix))) continue;
      out.push(`CREATE ${ix.unique ? "UNIQUE " : ""}INDEX ${q(ix.name ?? defaultIndexName(t, ix))} ON ${name(t)} (${ix.columns.map(q).join(", ")});`);
    }
  }
  if (dialect !== "sqlite") {
    for (const r of after.refs) {
      if (oldRefs.has(r.id) || r.cardinality === "many-to-many") continue;
      const from = byId.get(r.from.table)!;
      const to = byId.get(r.to.table)!;
      let s = `ALTER TABLE ${name(from)} ADD CONSTRAINT ${q(r.name ?? defaultFkName(from, r))}\n  FOREIGN KEY (${r.from.columns.map(q).join(", ")}) REFERENCES ${name(to)} (${r.to.columns.map(q).join(", ")})`;
      if (r.onDelete) s += ` ON DELETE ${r.onDelete.toUpperCase()}`;
      if (r.onUpdate) s += ` ON UPDATE ${r.onUpdate.toUpperCase()}`;
      out.push(`${s};`);
    }
  } else {
    for (const r of after.refs) {
      if (oldRefs.has(r.id) || !old.has(r.from.table)) continue;
      const added = !old.get(r.from.table)!.columns.some((c) => c.name === r.from.columns[0]);
      if (!added) out.push(`-- SQLite cannot add a foreign key to an existing column; the table is rebuilt with it.`);
    }
  }
  return out.join("\n\n");
}
