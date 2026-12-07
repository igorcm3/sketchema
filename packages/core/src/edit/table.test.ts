import { describe, expect, it } from "vitest";
import { emptySchema } from "../model";
import { addColumn, addTable, deleteColumn, deleteTable, renameTable, updateColumn, validateTableName } from "./table";

describe("table commands", () => {
  const base = () => {
    let { model } = addTable(emptySchema("postgres"), { name: "users", position: { x: 0, y: 0 } });
    ({ model } = addTable(model, { name: "posts" }));
    ({ model } = addColumn(model, "posts", { name: "user_id", type: "bigint", nullable: false }));
    model.refs.push({ id: "r", from: { table: "posts", columns: ["user_id"] }, to: { table: "users", columns: ["id"] }, cardinality: "many-to-one" });
    return model;
  };

  it("adds tables with a primary key and unique names", () => {
    const { model, id } = addTable(base());
    expect(id).toBe("new_table");
    expect(model.tables.at(-1)!.columns[0]).toMatchObject({ name: "id", primaryKey: true, autoIncrement: true });
    expect(addTable(model).id).toBe("new_table_2");
    expect(model.layout.new_table).toBeDefined();
  });

  it("renames a table and carries relations and position", () => {
    const m = base();
    const { model, id } = renameTable(m, "users", "accounts");
    expect(id).toBe("accounts");
    expect(model.refs[0].to.table).toBe("accounts");
    expect(model.layout.accounts).toEqual(m.layout.users);
    expect(() => renameTable(m, "users", "posts")).toThrow("already exists");
    expect(validateTableName(m, "users", "1abc")).toMatch(/letters/);
  });

  it("deletes tables with their relations", () => {
    const model = deleteTable(base(), "users");
    expect(model.refs).toHaveLength(0);
    expect(model.layout.users).toBeUndefined();
  });

  it("updates column attributes", () => {
    let model = updateColumn(base(), "posts", "user_id", { type: "uuid", nullable: true, unique: true });
    expect(model.tables[1].columns[1]).toEqual({ name: "user_id", type: "uuid", nullable: true, unique: true });
    model = updateColumn(model, "posts", "user_id", { primaryKey: true, unique: false });
    expect(model.tables[1].columns[1]).toEqual({ name: "user_id", type: "uuid", primaryKey: true });
    expect(() => updateColumn(model, "posts", "user_id", { type: " " })).toThrow();
  });

  it("deletes a column with its relations", () => {
    const model = deleteColumn(base(), "posts", "user_id");
    expect(model.tables[1].columns.map((c) => c.name)).toEqual(["id"]);
    expect(model.refs).toHaveLength(0);
  });
});
