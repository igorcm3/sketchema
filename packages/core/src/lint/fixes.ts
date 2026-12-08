import type { Column, SchemaModel, Table } from "../model";
import { createRelation, fkTypeFor, junctionFromRef } from "../edit/relations";
import { canonicalType } from "../types";
import type { Issue } from "./index";

/** A one-click change that resolves a lint issue. */
export interface QuickFix {
  /** Stable kind, also the translation key for the label. */
  id: "add-index" | "make-primary-key" | "add-id-column" | "add-relation" | "use-timestamptz" | "set-varchar-length" | "match-fk-type" | "create-junction" | "make-unique";
  /** Values the label is built from. */
  params: Record<string, string>;
  /** English label. */
  label: string;
  apply: (model: SchemaModel) => SchemaModel;
}

const tableOf = (m: SchemaModel, id?: string) => (id ? m.tables.find((t) => t.id === id) : undefined);

function mapTable(m: SchemaModel, id: string, f: (t: Table) => Table): SchemaModel {
  return { ...m, tables: m.tables.map((t) => (t.id === id ? f(t) : t)) };
}

function mapColumn(m: SchemaModel, id: string, name: string, f: (c: Column) => Column): SchemaModel {
  return mapTable(m, id, (t) => ({ ...t, columns: t.columns.map((c) => (c.name === name ? f(c) : c)) }));
}

/** Fixes that resolve `issue` in `model`, best first. Empty when it needs a human decision. */
export function quickFixes(model: SchemaModel, issue: Issue): QuickFix[] {
  const t = tableOf(model, issue.table);
  const ref = issue.ref ? model.refs.find((r) => r.id === issue.ref) : undefined;
  switch (issue.rule) {
    case "fk-not-indexed": {
      if (!t || !ref) return [];
      const columns = ref.from.columns;
      return [
        {
          id: "add-index",
          params: { table: t.name, columns: columns.join(", ") },
          label: `Add index on ${t.name}(${columns.join(", ")})`,
          apply: (m) => mapTable(m, t.id, (x) => ({ ...x, indexes: [...x.indexes, { columns: [...columns] }] })),
        },
      ];
    }
    case "no-primary-key":
    case "no-columns": {
      if (!t) return [];
      const id = t.columns.find((c) => c.name.toLowerCase() === "id");
      if (id) {
        return [
          {
            id: "make-primary-key",
            params: { table: t.name, column: id.name },
            label: `Make ${t.name}.${id.name} the primary key`,
            apply: (m) =>
              mapColumn(m, t.id, id.name, (c) => {
                const next: Column = { ...c, primaryKey: true };
                delete next.nullable;
                delete next.unique;
                return next;
              }),
          },
        ];
      }
      return [
        {
          id: "add-id-column",
          params: { table: t.name },
          label: `Add an id primary key to ${t.name}`,
          apply: (m) =>
            mapTable(m, t.id, (x) => ({
              ...x,
              columns: [{ name: "id", type: m.dialect === "sqlite" ? "integer" : "bigint", primaryKey: true, autoIncrement: true }, ...x.columns],
            })),
        },
      ];
    }
    case "missing-foreign-key": {
      const target = tableOf(model, issue.params.targetId);
      const key = target?.columns.filter((c) => c.primaryKey) ?? [];
      if (!t || !target || key.length !== 1 || !issue.column) return [];
      const column = issue.column;
      return [
        {
          id: "add-relation",
          params: { table: t.name, column, target: target.name, targetColumn: key[0].name },
          label: `Relate ${t.name}.${column} to ${target.name}.${key[0].name}`,
          apply: (m) => {
            // Align the type first so the relation is valid (e.g. int → bigint).
            const typed = mapColumn(m, t.id, column, (c) =>
              canonicalType(c.type) === canonicalType(fkTypeFor(key[0])) ? c : { ...c, type: fkTypeFor(key[0]) },
            );
            return createRelation(typed, {
              kind: "many-to-one",
              fkTable: t.id,
              fkColumn: { existing: column },
              refTable: target.id,
              refColumn: key[0].name,
              index: true,
            }).model;
          },
        },
      ];
    }
    case "timestamp-without-tz": {
      if (!t || !issue.column) return [];
      const column = issue.column;
      return [
        {
          id: "use-timestamptz",
          params: { table: t.name, column },
          label: `Change ${t.name}.${column} to timestamptz`,
          apply: (m) => mapColumn(m, t.id, column, (c) => ({ ...c, type: c.type.replace(/^timestamp/i, "timestamptz") })),
        },
      ];
    }
    case "varchar-without-length": {
      if (!t || !issue.column) return [];
      const column = issue.column;
      return [
        {
          id: "set-varchar-length",
          params: { table: t.name, column },
          label: `Use varchar(255) for ${t.name}.${column}`,
          apply: (m) => mapColumn(m, t.id, column, (c) => ({ ...c, type: "varchar(255)" })),
        },
      ];
    }
    case "fk-type-mismatch": {
      const target = ref && tableOf(model, ref.to.table);
      const i = ref?.from.columns.indexOf(issue.column ?? "") ?? -1;
      const key = target && i >= 0 ? target.columns.find((c) => c.name === ref!.to.columns[i]) : undefined;
      if (!t || !key || !issue.column) return [];
      const column = issue.column;
      const type = fkTypeFor(key);
      return [
        {
          id: "match-fk-type",
          params: { table: t.name, column, type },
          label: `Change ${t.name}.${column} to ${type}`,
          apply: (m) => mapColumn(m, t.id, column, (c) => ({ ...c, type })),
        },
      ];
    }
    case "many-to-many-needs-junction": {
      if (!ref) return [];
      return [
        {
          id: "create-junction",
          params: { table: issue.params.table, target: issue.params.target },
          label: `Create a junction table for ${issue.params.table} and ${issue.params.target}`,
          apply: (m) => junctionFromRef(m, ref.id).model,
        },
      ];
    }
    case "fk-target-not-unique": {
      const target = ref && tableOf(model, ref.to.table);
      if (!target || ref!.to.columns.length !== 1) return [];
      const column = ref!.to.columns[0];
      return [
        {
          id: "make-unique",
          params: { table: target.name, column },
          label: `Make ${target.name}.${column} unique`,
          apply: (m) => mapColumn(m, target.id, column, (c) => ({ ...c, unique: true })),
        },
      ];
    }
    default:
      return [];
  }
}

/** Applies the first fix for an issue; returns the model unchanged when there is none. */
export function applyQuickFix(model: SchemaModel, issue: Issue): SchemaModel {
  const [fix] = quickFixes(model, issue);
  return fix ? fix.apply(model) : model;
}
