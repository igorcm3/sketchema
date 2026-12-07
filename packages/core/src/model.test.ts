import { describe, expect, it } from "vitest";
import { emptySchema, tableId } from "./model";

describe("model", () => {
  it("creates an empty schema for the requested dialect", () => {
    const s = emptySchema("mysql");
    expect(s).toEqual({ version: 1, dialect: "mysql", tables: [], refs: [], enums: [], layout: {} });
  });

  it("builds table ids with and without schema", () => {
    expect(tableId("users")).toBe("users");
    expect(tableId("users", "auth")).toBe("auth.users");
  });
});
