import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * @dbml/core bundles SQL grammars for every database it supports. Sketchema
 * only parses PostgreSQL, MySQL (SQLite goes through the PostgreSQL grammar)
 * and DBML with the current compilers, so the MSSQL, Oracle, Snowflake,
 * Rails schema and legacy (pegjs) parsers are replaced with stubs. That cuts the lazy-loaded parser chunk by most of its size.
 */
function trimDbmlParsers(): Plugin {
  const unused = /\/(parsers|ASTGeneration)\/(mssql|oraclesql|snowflake)\/|\/deprecated\/(mssql|schemarb|mysql|postgres|dbml)Parser\.mjs$/;
  const STUB = "\0dbml-unused-parser";
  return {
    name: "sketchema:trim-dbml-parsers",
    enforce: "pre",
    resolveId(source, importer) {
      if (!importer?.includes("@dbml/core")) return null;
      return unused.test(source) ? `${STUB}?${source}` : null;
    },
    load(id) {
      if (!id.startsWith(STUB)) return null;
      return `
        const fail = () => { throw new Error("This SQL dialect is not included in Sketchema"); };
        export default class Unused { constructor() { fail(); } }
        export function require_mssqlParser() { return { parse: fail }; }
        export function require_schemarbParser() { return { parse: fail }; }
        export function require_mysqlParser() { return { parse: fail }; }
        export function require_postgresParser() { return { parse: fail }; }
        export function require_dbmlParser() { return { parse: fail }; }
      `;
    },
  };
}

export default defineConfig({
  plugins: [trimDbmlParsers(), react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 2000 },
  // In the browser dev server, /api goes to a local `go run ./cmd/sketchema-server`.
  server: { proxy: { "/api": process.env.SKETCHEMA_API_PROXY ?? "http://localhost:8080" } },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
