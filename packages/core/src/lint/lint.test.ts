import { describe, expect, it } from "vitest";
import { emptySchema, type SchemaModel } from "../model";
import { lintModel, locateIssue } from "./index";
import { generateDDL } from "../generate/ddl";
import { generateDBML } from "../generate/dbml";

function model(): SchemaModel {
  return {
    ...emptySchema("postgres"),
    tables: [
      { id: "users", name: "users", columns: [{ name: "id", type: "bigint", primaryKey: true }], indexes: [] },
      {
        id: "posts",
        name: "posts",
        columns: [
          { name: "title", type: "text" },
          { name: "author_id", type: "integer" },
          { name: "user_id", type: "bigint" },
          { name: "published", type: "timestamp" },
          { name: "meta", type: "hstorez" },
        ],
        indexes: [],
      },
    ],
    refs: [{ id: "r", from: { table: "posts", columns: ["author_id"] }, to: { table: "users", columns: ["id"] }, cardinality: "many-to-one" }],
  };
}

describe("lintModel", () => {
  const rules = (m: SchemaModel) => lintModel(m).map((i) => `${i.rule}:${i.column ?? i.table ?? ""}`);

  it("finds common schema problems", () => {
    expect(rules(model())).toEqual(
      expect.arrayContaining([
        "no-primary-key:posts",
        "fk-type-mismatch:author_id",
        "fk-not-indexed:author_id",
        "missing-foreign-key:user_id",
        "timestamp-without-tz:published",
        "custom-type:meta",
      ]),
    );
  });

  it("orders errors first", () => {
    const m = model();
    m.tables.push({ id: "empty", name: "empty", columns: [], indexes: [] });
    expect(lintModel(m)[0].rule).toBe("no-columns");
  });

  it("flags references to non-unique columns", () => {
    const m = model();
    m.refs[0].to.columns = ["id"];
    m.tables[0].columns[0].primaryKey = false;
    expect(rules(m)).toContain("fk-target-not-unique:author_id");
  });

  it("locates issues in SQL and DBML", () => {
    const m = model();
    const issue = lintModel(m).find((i) => i.rule === "fk-type-mismatch")!;
    const sql = generateDDL(m);
    expect(sql.split("\n")[locateIssue(sql, "sql", issue, m).line - 1]).toContain('"author_id"');
    const dbml = generateDBML(m);
    expect(dbml.split("\n")[locateIssue(dbml, "dbml", issue, m).line - 1]).toContain("author_id");
  });
});
