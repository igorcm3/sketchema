import { describe, expect, it } from "vitest";
import { generateDDL } from "../generate/ddl";
import type { Dialect, SchemaModel } from "../model";
import { parseSchema } from "../parse";
import { convertDialect } from "./dialect";

const pg: SchemaModel = {
  version: 1,
  dialect: "postgres",
  enums: [{ id: "status", name: "status", values: ["a", "b"] }],
  tables: [
    {
      id: "t",
      name: "t",
      indexes: [],
      columns: [
        { name: "id", type: "uuid", primaryKey: true, default: "gen_random_uuid()" },
        { name: "n", type: "bigint", autoIncrement: true, unique: true },
        { name: "created_at", type: "timestamptz", default: "now()" },
        { name: "data", type: "jsonb", nullable: true },
        { name: "tags", type: "text[]", nullable: true },
        { name: "price", type: "numeric(10,2)" },
        { name: "s", type: "status" },
        { name: "ok", type: "boolean", default: "true" },
      ],
    },
  ],
  refs: [],
  layout: {},
};

describe.each<Dialect>(["mysql", "sqlite"])("convert to %s", (to) => {
  it("produces SQL that parses in the new dialect", () => {
    const m = convertDialect(pg, to);
    const r = parseSchema(generateDDL(m), "sql", to);
    expect(r.diagnostics).toEqual([]);
  });
});

describe("convertDialect", () => {
  it("maps PostgreSQL types to MySQL", () => {
    const cols = convertDialect(pg, "mysql").tables[0].columns;
    expect(cols.map((c) => c.type)).toEqual(["char(36)", "bigint", "timestamp", "json", "json", "decimal(10,2)", "status", "boolean"]);
    expect(cols[0].default).toBeUndefined();
    expect(cols[2].default).toBe("CURRENT_TIMESTAMP");
  });

  it("goes back to PostgreSQL", () => {
    const back = convertDialect(convertDialect(pg, "mysql"), "postgres");
    expect(parseSchema(generateDDL(back), "sql", "postgres").diagnostics).toEqual([]);
    expect(back.tables[0].columns[5].type).toBe("numeric(10,2)");
  });
});
