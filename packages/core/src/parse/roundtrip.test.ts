import { describe, expect, it } from "vitest";
import { generateDBML } from "../generate/dbml";
import { generateDDL } from "../generate/ddl";
import type { Dialect, SchemaModel } from "../model";
import { parseSchema } from "./index";
import { mergeParsed } from "./merge";

const fixture: SchemaModel = {
  version: 1,
  dialect: "postgres",
  enums: [{ id: "task_status", name: "task_status", values: ["todo", "doing", "done"] }],
  tables: [
    {
      id: "users",
      name: "users",
      color: "#5B5BF6",
      note: "People who can sign in",
      columns: [
        { name: "id", type: "bigint", primaryKey: true, autoIncrement: true },
        { name: "email", type: "varchar(255)", unique: true },
        { name: "display_name", type: "text", nullable: true, note: "Shown in the UI" },
        { name: "is_admin", type: "boolean", default: "false" },
        { name: "created_at", type: "timestamptz", default: "now()" },
      ],
      indexes: [{ columns: ["display_name"] }],
    },
    {
      id: "teams",
      name: "teams",
      color: "#14B8A6",
      columns: [
        { name: "id", type: "bigint", primaryKey: true, autoIncrement: true },
        { name: "slug", type: "varchar(60)", unique: true },
        { name: "plan", type: "varchar(20)", default: "'free'" },
      ],
      indexes: [],
    },
    {
      id: "team_members",
      name: "team_members",
      color: "#F59E0B",
      columns: [
        { name: "team_id", type: "bigint", primaryKey: true },
        { name: "user_id", type: "bigint", primaryKey: true },
        { name: "role", type: "varchar(20)", default: "'member'" },
      ],
      indexes: [{ name: "members_by_user", columns: ["user_id", "team_id"], unique: true }],
    },
    {
      id: "tasks",
      name: "tasks",
      color: "#F43F5E",
      columns: [
        { name: "id", type: "bigint", primaryKey: true, autoIncrement: true },
        { name: "team_id", type: "bigint" },
        { name: "parent_id", type: "bigint", nullable: true },
        { name: "status", type: "task_status", default: "'todo'" },
        { name: "title", type: "text" },
      ],
      indexes: [{ columns: ["team_id"] }],
    },
  ],
  refs: [
    { id: "a", from: { table: "team_members", columns: ["team_id"] }, to: { table: "teams", columns: ["id"] }, cardinality: "many-to-one", onDelete: "cascade" },
    { id: "b", from: { table: "team_members", columns: ["user_id"] }, to: { table: "users", columns: ["id"] }, cardinality: "many-to-one" },
    { id: "c", from: { table: "tasks", columns: ["team_id"] }, to: { table: "teams", columns: ["id"] }, cardinality: "many-to-one" },
    { id: "d", name: "tasks_parent", from: { table: "tasks", columns: ["parent_id"] }, to: { table: "tasks", columns: ["id"] }, cardinality: "many-to-one", onDelete: "set null" },
  ],
  layout: { users: { x: 0, y: 0 }, teams: { x: 300, y: 0 }, team_members: { x: 0, y: 300 }, tasks: { x: 300, y: 300 } },
};

function forDialect(d: Dialect): SchemaModel {
  const m = structuredClone({ ...fixture, dialect: d });
  if (d !== "postgres") {
    // timestamptz/now() are PostgreSQL-only.
    for (const t of m.tables) for (const c of t.columns) if (c.type === "timestamptz") Object.assign(c, { type: "timestamp", default: "CURRENT_TIMESTAMP" });
  }
  if (d === "sqlite") {
    // SQLite has no enums and no comments.
    m.enums = [];
    for (const t of m.tables) {
      delete t.note;
      for (const c of t.columns) delete c.note;
    }
    for (const t of m.tables) for (const c of t.columns) {
      if (c.type === "bigint") c.type = "integer";
      if (c.type === "task_status") c.type = "text";
    }
  }
  return m;
}

function reparse(text: string, lang: "sql" | "dbml", prev: SchemaModel): SchemaModel {
  const r = parseSchema(text, lang, prev.dialect);
  expect(r.diagnostics).toEqual([]);
  return mergeParsed(prev, r.model!);
}

describe.each<Dialect>(["postgres", "mysql", "sqlite"])("round trip (%s)", (dialect) => {
  const model = forDialect(dialect);

  it("SQL → model → SQL is stable", () => {
    const sql = generateDDL(model);
    expect(generateDDL(reparse(sql, "sql", model))).toBe(sql);
  });

  it("DBML → model → DBML is stable", () => {
    const dbml = generateDBML(model);
    expect(generateDBML(reparse(dbml, "dbml", model))).toBe(dbml);
  });

  it("SQL and DBML convert into each other", () => {
    const sql = generateDDL(model);
    const dbml = generateDBML(model);
    expect(generateDBML(reparse(sql, "sql", model))).toBe(dbml);
    expect(generateDDL(reparse(dbml, "dbml", model))).toBe(sql);
  });

  it("keeps canvas positions and colors", () => {
    const back = reparse(generateDDL(model), "sql", model);
    expect(back.layout).toEqual(model.layout);
    expect(back.tables[0].color).toBe("#5B5BF6");
  });
});

describe("parse errors", () => {
  it("points at the bad token with a readable message", () => {
    const r = parseSchema("CREATE TABLE x (\n  id int,,\n  name text\n);", "sql", "postgres");
    expect(r.model).toBeUndefined();
    expect(r.diagnostics[0]).toMatchObject({ line: 2, column: 10, severity: "error" });
    expect(r.diagnostics[0].message).toBe("Unexpected ','");
  });

  it("reports DBML errors with positions", () => {
    const r = parseSchema("Table x {\n  id int [pk\n}", "dbml", "postgres");
    expect(r.diagnostics[0].line).toBe(3);
  });

  it("locates errors without positions by name", () => {
    const r = parseSchema("CREATE TABLE a (id int PRIMARY KEY);\nALTER TABLE a ADD FOREIGN KEY (id) REFERENCES missing (id);", "sql", "mysql");
    expect(r.diagnostics[0].line).toBe(2);
  });
});

describe("text edits", () => {
  it("treats a single table rename as a move of the same card", () => {
    const sql = generateDDL(fixture).replace(/"teams"/g, '"groups"');
    const back = reparse(sql, "sql", fixture);
    expect(back.layout.groups).toEqual(fixture.layout.teams);
    expect(back.refs.filter((r) => r.to.table === "groups")).toHaveLength(2);
  });

  it("places new tables next to the diagram", () => {
    const back = reparse(generateDDL(fixture) + "\nCREATE TABLE extra (id int PRIMARY KEY);", "sql", fixture);
    expect(back.layout.extra.x).toBeGreaterThan(300);
  });
});

describe("dialect hints", () => {
  it("explains a type from another dialect", () => {
    const r = parseSchema("CREATE TABLE `t` (\n  `id` int,\n  `at` timestamptz\n);", "sql", "mysql");
    expect(r.diagnostics[0].message).toMatch(/timestamptz is a PostgreSQL type, not available in MySQL/);
  });
});
