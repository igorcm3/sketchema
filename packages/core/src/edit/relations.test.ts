import { describe, expect, it } from "vitest";
import { generateDBML } from "../generate/dbml";
import { generateDDL } from "../generate/ddl";
import { lintModel } from "../lint";
import { type Dialect, emptySchema, type SchemaModel } from "../model";
import { parseSchema } from "../parse/index";
import {
  createJunction,
  createRelation,
  deleteRelation,
  junctionFromRef,
  relationChangeSQL,
  singularize,
  suggestFkColumnName,
  updateRelation,
  validateRelation,
} from "./relations";

function base(dialect: Dialect = "postgres"): SchemaModel {
  const m = emptySchema(dialect);
  const id = dialect === "postgres" ? "bigserial" : dialect === "mysql" ? "bigint" : "integer";
  return {
    ...m,
    tables: [
      { id: "users", name: "users", columns: [{ name: "id", type: id, primaryKey: true, autoIncrement: dialect !== "postgres" }, { name: "email", type: "text", unique: true }], indexes: [] },
      { id: "posts", name: "posts", columns: [{ name: "id", type: id, primaryKey: true, autoIncrement: dialect !== "postgres" }, { name: "title", type: "text" }], indexes: [] },
      { id: "tags", name: "tags", columns: [{ name: "id", type: id, primaryKey: true, autoIncrement: dialect !== "postgres" }], indexes: [] },
    ],
    layout: { users: { x: 0, y: 0 }, posts: { x: 400, y: 0 }, tags: { x: 800, y: 0 } },
  };
}

describe("naming", () => {
  it("singularizes common plurals", () => {
    expect(singularize("users")).toBe("user");
    expect(singularize("categories")).toBe("category");
    expect(singularize("addresses")).toBe("address");
    expect(singularize("status")).toBe("status");
  });
  it("suggests unique fk names", () => {
    const users = base().tables[0];
    expect(suggestFkColumnName(users, "id")).toBe("user_id");
    expect(suggestFkColumnName(users, "id", ["user_id"])).toBe("user_id_2");
  });
});

describe("createRelation", () => {
  it("adds a typed fk column and the ref (N:1)", () => {
    const { model } = createRelation(base(), {
      refTable: "users", refColumn: "id", fkTable: "posts", fkColumn: { create: "author_id" }, kind: "many-to-one", onDelete: "cascade",
    });
    const col = model.tables[1].columns.find((c) => c.name === "author_id")!;
    expect(col.type).toBe("bigint");
    expect(col.nullable).toBeUndefined();
    expect(model.refs[0]).toMatchObject({ from: { table: "posts", columns: ["author_id"] }, to: { table: "users", columns: ["id"] }, cardinality: "many-to-one", onDelete: "cascade" });
    const sql = generateDDL(model);
    expect(sql).toContain('"author_id" bigint NOT NULL');
    expect(sql).toContain('FOREIGN KEY ("author_id") REFERENCES "users" ("id") ON DELETE CASCADE');
  });

  it("makes the fk unique for 1:1 and round-trips through SQL and DBML", () => {
    for (const dialect of ["postgres", "mysql", "sqlite"] as Dialect[]) {
      const { model } = createRelation(base(dialect), {
        refTable: "users", refColumn: "id", fkTable: "posts", fkColumn: { create: "user_id" }, kind: "one-to-one", nullable: true,
      });
      const col = model.tables[1].columns.find((c) => c.name === "user_id")!;
      expect(col).toMatchObject({ unique: true, nullable: true });
      const sql = parseSchema(generateDDL(model), "sql", dialect);
      expect(sql.diagnostics).toEqual([]);
      expect(sql.model!.refs[0].cardinality).toBe("one-to-one");
      const dbml = parseSchema(generateDBML(model), "dbml", dialect);
      expect(dbml.diagnostics).toEqual([]);
      expect(dbml.model!.refs[0]).toMatchObject({ cardinality: "one-to-one", from: { table: "posts" } });
    }
  });

  it("validates targets, types and duplicates", () => {
    const m = base();
    expect(validateRelation(m, { refTable: "posts", refColumn: "title", fkTable: "users", fkColumn: { create: "x" }, kind: "many-to-one" })).toMatch(/not a primary key or unique/);
    expect(validateRelation(m, { refTable: "users", refColumn: "id", fkTable: "posts", fkColumn: { existing: "title" }, kind: "many-to-one" })).toMatch(/is text but/);
    expect(validateRelation(m, { refTable: "users", refColumn: "id", fkTable: "posts", fkColumn: { create: "title" }, kind: "many-to-one" })).toMatch(/already has a column/);
    expect(validateRelation(m, { refTable: "users", refColumn: "email", fkTable: "posts", fkColumn: { create: "author_email" }, kind: "many-to-one" })).toBeNull();
    const { model } = createRelation(m, { refTable: "users", refColumn: "id", fkTable: "posts", fkColumn: { create: "user_id" }, kind: "many-to-one" });
    expect(validateRelation(model, { refTable: "tags", refColumn: "id", fkTable: "posts", fkColumn: { existing: "user_id" }, kind: "many-to-one" })).toMatch(/already references/);
  });
});

describe("createJunction", () => {
  it("builds a junction table with composite pk and cascading fks in every dialect", () => {
    for (const dialect of ["postgres", "mysql", "sqlite"] as Dialect[]) {
      const { model, tableId } = createJunction(base(dialect), { a: { table: "posts", column: "id" }, b: { table: "tags", column: "id" } });
      expect(tableId).toBe("posts_tags");
      const j = model.tables.find((t) => t.id === "posts_tags")!;
      expect(j.columns.map((c) => [c.name, c.primaryKey])).toEqual([["post_id", true], ["tag_id", true]]);
      expect(model.refs.filter((r) => r.from.table === "posts_tags").map((r) => [r.to.table, r.onDelete])).toEqual([["posts", "cascade"], ["tags", "cascade"]]);
      expect(model.layout.posts_tags).toBeDefined();
      const parsed = parseSchema(generateDDL(model), "sql", dialect);
      expect(parsed.diagnostics).toEqual([]);
      expect(parsed.model!.refs).toHaveLength(2);
      expect(lintModel(model).filter((i) => i.severity !== "info")).toEqual([]);
    }
  });

  it("picks a free name", () => {
    const first = createJunction(base(), { a: { table: "posts", column: "id" }, b: { table: "tags", column: "id" } }).model;
    expect(createJunction(first, { a: { table: "posts", column: "id" }, b: { table: "tags", column: "id" } }).tableId).toBe("posts_tags_2");
    expect(() => createJunction(first, { a: { table: "posts", column: "id" }, b: { table: "tags", column: "id" }, name: "posts_tags" })).toThrow(/already exists/);
  });

  it("self many-to-many gets distinct column names", () => {
    const { model } = createJunction(base(), { a: { table: "users", column: "id" }, b: { table: "users", column: "id" }, name: "follows" });
    expect(model.tables.at(-1)!.columns.map((c) => c.name)).toEqual(["user_id", "user_id_2"]);
  });
});

describe("many-to-many honesty", () => {
  const withNN = (): SchemaModel => ({
    ...base(),
    refs: [{ id: "posts.id>tags.id", from: { table: "posts", columns: ["id"] }, to: { table: "tags", columns: ["id"] }, cardinality: "many-to-many" }],
  });
  it("emits a comment, not a constraint", () => {
    const sql = generateDDL(withNN());
    expect(sql).not.toContain("FOREIGN KEY");
    expect(sql).toContain("is many-to-many");
    expect(lintModel(withNN()).map((i) => i.rule)).toContain("many-to-many-needs-junction");
  });
  it("converts to a junction table", () => {
    const { model } = junctionFromRef(withNN(), "posts.id>tags.id");
    expect(model.refs.every((r) => r.cardinality === "many-to-one")).toBe(true);
    expect(model.tables.some((t) => t.name === "posts_tags")).toBe(true);
  });
});

describe("update and delete", () => {
  const linked = () => createRelation(base(), { refTable: "users", refColumn: "id", fkTable: "posts", fkColumn: { create: "user_id" }, kind: "many-to-one" });
  it("toggles unique with cardinality and sets actions", () => {
    const { model, refId } = linked();
    const one = updateRelation(model, refId, { kind: "one-to-one", onDelete: "set null" });
    expect(one.tables[1].columns.find((c) => c.name === "user_id")!.unique).toBe(true);
    expect(one.refs[0].onDelete).toBe("set null");
    const back = updateRelation(one, refId, { kind: "many-to-one", onDelete: "no action" });
    expect(back.tables[1].columns.find((c) => c.name === "user_id")!.unique).toBeUndefined();
    expect(back.refs[0].onDelete).toBeUndefined();
  });
  it("deletes the ref, optionally the column", () => {
    const { model, refId } = linked();
    expect(deleteRelation(model, refId).tables[1].columns.some((c) => c.name === "user_id")).toBe(true);
    const dropped = deleteRelation(model, refId, { dropColumn: true });
    expect(dropped.refs).toEqual([]);
    expect(dropped.tables[1].columns.some((c) => c.name === "user_id")).toBe(false);
  });
});

describe("relationChangeSQL", () => {
  it("previews added column and constraint", () => {
    const before = base();
    const { model } = createRelation(before, { refTable: "users", refColumn: "id", fkTable: "posts", fkColumn: { create: "user_id" }, kind: "one-to-one", onDelete: "cascade" });
    expect(relationChangeSQL(before, model)).toBe(
      'ALTER TABLE "posts" ADD COLUMN "user_id" bigint NOT NULL UNIQUE;\n\n' +
        'ALTER TABLE "posts" ADD CONSTRAINT "fk_posts_user_id"\n  FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;',
    );
  });
  it("indexes the foreign key on request, except in MySQL", () => {
    const spec = { refTable: "users", refColumn: "id", fkTable: "posts", fkColumn: { create: "user_id" }, kind: "many-to-one", index: true } as const;
    const before = base();
    const pg = createRelation(before, spec).model;
    expect(pg.tables[1].indexes).toEqual([{ columns: ["user_id"] }]);
    expect(relationChangeSQL(before, pg)).toContain('CREATE INDEX "idx_posts_user_id" ON "posts" ("user_id");');
    expect(lintModel(pg).map((i) => i.rule)).not.toContain("fk-not-indexed");
    expect(createRelation(base("mysql"), spec).model.tables[1].indexes).toEqual([]);
    const one = createRelation(before, { ...spec, kind: "one-to-one" }).model;
    expect(one.tables[1].indexes).toEqual([]); // UNIQUE already indexes it
  });
  it("previews a junction table with its constraints", () => {
    const before = base("mysql");
    const { model } = createJunction(before, { a: { table: "posts", column: "id" }, b: { table: "tags", column: "id" } });
    const sql = relationChangeSQL(before, model);
    expect(sql).toContain("CREATE TABLE `posts_tags`");
    expect(sql.match(/FOREIGN KEY/g)).toHaveLength(2);
  });
  it("sqlite inlines references", () => {
    const before = base("sqlite");
    const j = createJunction(before, { a: { table: "posts", column: "id" }, b: { table: "tags", column: "id" } }).model;
    expect(relationChangeSQL(before, j)).toContain('REFERENCES "posts" ("id") ON DELETE CASCADE');
    const r = createRelation(before, { refTable: "users", refColumn: "id", fkTable: "posts", fkColumn: { create: "user_id" }, kind: "many-to-one" }).model;
    expect(relationChangeSQL(before, r)).toBe('ALTER TABLE "posts" ADD COLUMN "user_id" integer NOT NULL REFERENCES "users" ("id");');
  });
});
