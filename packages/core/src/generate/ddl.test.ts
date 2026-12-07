import { describe, expect, it } from "vitest";
import type { SchemaModel } from "../model";
import { generateDDL } from "./ddl";

const model: SchemaModel = {
  version: 1,
  dialect: "postgres",
  layout: {},
  enums: [],
  tables: [
    {
      id: "users",
      name: "users",
      indexes: [],
      columns: [
        { name: "id", type: "bigint", primaryKey: true, autoIncrement: true },
        { name: "email", type: "varchar(255)", unique: true },
      ],
    },
    {
      id: "posts",
      name: "posts",
      indexes: [],
      columns: [
        { name: "id", type: "bigint", primaryKey: true, autoIncrement: true },
        { name: "user_id", type: "bigint" },
        { name: "title", type: "text", nullable: true },
      ],
    },
  ],
  refs: [
    {
      id: "r1",
      from: { table: "posts", columns: ["user_id"] },
      to: { table: "users", columns: ["id"] },
      cardinality: "many-to-one",
      onDelete: "cascade",
    },
  ],
};

describe("generateDDL", () => {
  it("emits postgres DDL", () => {
    expect(generateDDL(model)).toMatchSnapshot();
  });
  it("emits mysql DDL with backticks and AUTO_INCREMENT", () => {
    const sql = generateDDL(model, "mysql");
    expect(sql).toContain("`id` bigint AUTO_INCREMENT");
    expect(sql).toContain("ON DELETE CASCADE");
  });
  it("inlines sqlite autoincrement primary keys", () => {
    const sql = generateDDL(model, "sqlite");
    expect(sql).toContain('"id" bigint PRIMARY KEY AUTOINCREMENT');
    expect(sql).not.toContain("PRIMARY KEY (");
  });
});
