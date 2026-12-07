## Why

Third review of the preview: the SQL panel was read-only, DBML was a placeholder, column types could
not be changed, the column rename input pushed the inspector wider, and there was no way to create a
table from the canvas. SQL and DBML have to be interchangeable, and the schema has to be checked
(lint) in the editors, the inspector and the canvas.

## What Changes

- Core parsing (`parseSchema`) for PostgreSQL, MySQL and SQLite DDL and for DBML, using the @dbml/core
  compilers, with readable errors that point at a line and column (including "X is a PostgreSQL type,
  not available in MySQL").
- DBML generator and a rewritten SQL generator (enums, indexes, comments, SQLite inline foreign keys).
  SQL → model → SQL, DBML → model → DBML and SQL ⇄ DBML are tested to be identical in all three dialects.
- `mergeParsed` keeps canvas positions and colors when text is applied; a single table rename keeps its card.
- Dialect switch converts column types and common defaults (`convertDialect`).
- Table and column commands: add, rename, delete table; add, update, delete column.
- Schema lint (`lintModel`): no columns, no primary key, duplicate column, broken relation, FK type mismatch,
  FK target not unique, FK without index (PostgreSQL), `*_id` without relation, custom type,
  timestamp without time zone (PostgreSQL), varchar without length (MySQL), mixed naming.
- SQL/DBML panel is a CodeMirror editor: edits are parsed after 350 ms and applied when valid; errors are
  underlined with a message, listed under the editor with their line, and marked on the tab. Lint findings
  appear in the editor and the list. Changes made elsewhere regenerate the text with a short "Generating…" state.
- Inspector: type picker (dialect types, enums, or any custom text), column details (type, default, note,
  primary key, not null, unique, auto increment, delete), add column, rename and recolor the table, delete
  table with confirmation, per-table and per-column checks; overview lists schema checks and "Add table".
- Canvas dock at the bottom: add table (placed in free space and opened in the inspector with its name
  ready to type), zoom, zoom percentage, fit, minimap toggle, and a schema checks summary. Cards show
  error and warning badges.
- Fix: inputs in the inspector no longer widen the panel (scroll area content was laid out as a table).
- The production build drops the @dbml/core grammars Sketchema does not use (parser chunk 15.7 MB → 4.4 MB).

## Capabilities

### New Capabilities
- `schema-lint`: offline schema checks and how they are shown.

### Modified Capabilities
- `schema-model`: parsing, DBML, round trip, dialect conversion, table and column commands.
- `app-shell`: editable SQL/DBML panel, richer inspector.
- `erd-canvas`: canvas dock with add table; check badges on cards.

## Impact

- `packages/core/src/{parse,lint,edit,generate,types.ts}` (+ tests), `packages/core/package.json` (`./parse` entry, `@dbml/core`).
- `frontend/src/components/editor/*`, `components/shell/{sql-panel,inspector,type-picker}.tsx`,
  `components/erd/{canvas-dock,placement,erd-canvas,table-node}.tsx`, `store/{schema,lint,layout}.ts`,
  `components/ui/scroll-area.tsx`, `vite.config.ts`. New deps: CodeMirror 6, cmdk (shadcn command, popover).
