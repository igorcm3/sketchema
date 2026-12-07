import { describe, expect, it } from "vitest";
import type { SchemaModel } from "../model";
import { findReferencingColumns, renameColumns, suggestCascadeName, validateColumnName } from "./rename";

const model: SchemaModel = {
  version: 1,
  dialect: "postgres",
  enums: [],
  layout: { projects: { x: 10, y: 20 } },
  tables: [
    { id: "projects", name: "projects", indexes: [], columns: [{ name: "id", type: "bigint", primaryKey: true }, { name: "name", type: "text" }] },
    {
      id: "tasks",
      name: "tasks",
      indexes: [{ columns: ["project_id"] }],
      columns: [{ name: "id", type: "bigint", primaryKey: true }, { name: "project_id", type: "bigint" }],
    },
    { id: "notes", name: "notes", indexes: [], columns: [{ name: "projectId", type: "bigint" }, { name: "owner", type: "bigint" }] },
  ],
  refs: [
    { id: "r1", from: { table: "tasks", columns: ["project_id"] }, to: { table: "projects", columns: ["id"] }, cardinality: "many-to-one" },
    { id: "r2", from: { table: "notes", columns: ["projectId"] }, to: { table: "projects", columns: ["id"] }, cardinality: "many-to-one" },
    { id: "r3", from: { table: "notes", columns: ["owner"] }, to: { table: "projects", columns: ["id"] }, cardinality: "many-to-one" },
  ],
};

describe("suggestCascadeName", () => {
  it("follows snake_case, camelCase and exact names", () => {
    expect(suggestCascadeName("project_id", "id", "code")).toBe("project_code");
    expect(suggestCascadeName("projectId", "id", "code")).toBe("projectCode");
    expect(suggestCascadeName("id", "id", "code")).toBe("code");
    expect(suggestCascadeName("owner", "id", "code")).toBeNull();
  });
});

describe("findReferencingColumns", () => {
  it("lists foreign keys pointing at the column with suggestions", () => {
    expect(findReferencingColumns(model, "projects", "id", "code")).toEqual([
      { tableId: "tasks", column: "project_id", suggested: "project_code" },
      { tableId: "notes", column: "projectId", suggested: "projectCode" },
      { tableId: "notes", column: "owner", suggested: null },
    ]);
  });
  it("returns nothing for unreferenced columns", () => {
    expect(findReferencingColumns(model, "projects", "name", "title")).toEqual([]);
  });
});

describe("validateColumnName", () => {
  it("rejects empty and duplicate names", () => {
    expect(validateColumnName(model, "projects", "name", "  ")).toMatch(/empty/);
    expect(validateColumnName(model, "projects", "name", "id")).toMatch(/already has/);
    expect(validateColumnName(model, "projects", "name", "title")).toBeNull();
    expect(validateColumnName(model, "projects", "name", "name")).toBeNull();
  });
});

describe("renameColumns", () => {
  it("renames the PK and keeps relations attached", () => {
    const next = renameColumns(model, [{ tableId: "projects", from: "id", to: "code" }]);
    expect(next.tables[0].columns[0].name).toBe("code");
    expect(next.refs.map((r) => r.to.columns[0])).toEqual(["code", "code", "code"]);
    expect(next.refs[0].from.columns).toEqual(["project_id"]);
    expect(next.layout).toBe(model.layout);
  });

  it("cascades to foreign keys and their indexes", () => {
    const next = renameColumns(model, [
      { tableId: "projects", from: "id", to: "code" },
      { tableId: "tasks", from: "project_id", to: "project_code" },
    ]);
    expect(next.tables[1].columns[1].name).toBe("project_code");
    expect(next.tables[1].indexes[0].columns).toEqual(["project_code"]);
    expect(next.refs[0]).toMatchObject({ from: { columns: ["project_code"] }, to: { columns: ["code"] } });
  });

  it("supports swaps and rejects duplicates", () => {
    const swapped = renameColumns(model, [
      { tableId: "projects", from: "id", to: "name" },
      { tableId: "projects", from: "name", to: "id" },
    ]);
    expect(swapped.tables[0].columns.map((c) => c.name)).toEqual(["name", "id"]);
    expect(() => renameColumns(model, [{ tableId: "projects", from: "name", to: "id" }])).toThrow(/Duplicate/);
    expect(() => renameColumns(model, [{ tableId: "projects", from: "nope", to: "x" }])).toThrow(/not found/);
  });
});
