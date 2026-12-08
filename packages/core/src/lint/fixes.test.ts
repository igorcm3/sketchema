import { describe, expect, it } from "vitest";
import { emptySchema, type SchemaModel } from "../model";
import { lintModel, quickFixes } from "./index";

function model(): SchemaModel {
  return {
    ...emptySchema("postgres"),
    tables: [
      { id: "users", name: "users", columns: [{ name: "id", type: "bigint", primaryKey: true }, { name: "email", type: "text" }], indexes: [] },
      { id: "teams", name: "teams", columns: [{ name: "id", type: "bigint", primaryKey: true }], indexes: [] },
      { id: "logs", name: "logs", columns: [{ name: "id", type: "bigint" }, { name: "at", type: "timestamp(3)" }], indexes: [] },
      { id: "bare", name: "bare", columns: [{ name: "label", type: "text" }], indexes: [] },
      {
        id: "posts",
        name: "posts",
        columns: [
          { name: "id", type: "bigint", primaryKey: true },
          { name: "author_id", type: "integer" },
          { name: "team_id", type: "integer" },
          { name: "editor_email", type: "text" },
        ],
        indexes: [],
      },
    ],
    refs: [
      { id: "r1", from: { table: "posts", columns: ["author_id"] }, to: { table: "users", columns: ["id"] }, cardinality: "many-to-one" },
      { id: "r2", from: { table: "users", columns: ["id"] }, to: { table: "teams", columns: ["id"] }, cardinality: "many-to-many" },
      { id: "r3", from: { table: "posts", columns: ["editor_email"] }, to: { table: "users", columns: ["email"] }, cardinality: "many-to-one" },
    ],
  };
}

describe("quick fixes", () => {
  const rules = ["fk-not-indexed", "no-primary-key", "missing-foreign-key", "timestamp-without-tz", "fk-type-mismatch", "many-to-many-needs-junction", "fk-target-not-unique"];

  for (const rule of rules) {
    it(`resolves ${rule}`, () => {
      const m = model();
      const issue = lintModel(m).find((i) => i.rule === rule);
      expect(issue, rule).toBeDefined();
      const [fix] = quickFixes(m, issue!);
      expect(fix, rule).toBeDefined();
      const after = lintModel(fix.apply(m));
      expect(after.some((i) => i.id === issue!.id)).toBe(false);
      // A fix never introduces errors.
      expect(after.filter((i) => i.severity === "error").length).toBeLessThanOrEqual(lintModel(m).filter((i) => i.severity === "error").length);
    });
  }

  it("adds an id column when there is none", () => {
    const m = model();
    const issue = lintModel(m).find((i) => i.rule === "no-primary-key" && i.table === "bare")!;
    const [fix] = quickFixes(m, issue);
    expect(fix.id).toBe("add-id-column");
    const bare = fix.apply(m).tables.find((t) => t.id === "bare")!;
    expect(bare.columns[0]).toMatchObject({ name: "id", primaryKey: true });
  });

  it("keeps timestamp precision", () => {
    const m = model();
    const issue = lintModel(m).find((i) => i.rule === "timestamp-without-tz")!;
    const logs = quickFixes(m, issue)[0].apply(m).tables.find((t) => t.id === "logs")!;
    expect(logs.columns[1].type).toBe("timestamptz(3)");
  });

  it("fixes varchar without length in MySQL", () => {
    const m: SchemaModel = { ...emptySchema("mysql"), tables: [{ id: "a", name: "a", columns: [{ name: "id", type: "int", primaryKey: true }, { name: "n", type: "varchar" }], indexes: [] }] };
    const issue = lintModel(m).find((i) => i.rule === "varchar-without-length")!;
    expect(lintModel(quickFixes(m, issue)[0].apply(m)).some((i) => i.rule === "varchar-without-length")).toBe(false);
  });

  it("offers nothing for issues that need a decision", () => {
    const m = model();
    m.tables[0].columns.push({ name: "createdAt", type: "text" }, { name: "updated_at", type: "text" });
    const issue = lintModel(m).find((i) => i.rule === "mixed-naming")!;
    expect(quickFixes(m, issue)).toEqual([]);
  });
});
