## 1. Core

- [x] 1.1 `parseSchema` for SQL (PostgreSQL, MySQL, SQLite) and DBML with positioned, readable diagnostics
- [x] 1.2 DBML generator; SQL generator with enums, indexes, comments, SQLite inline foreign keys
- [x] 1.3 Round-trip tests in all dialects (SQL, DBML, SQL ⇄ DBML)
- [x] 1.4 `mergeParsed` (positions, colors, rename detection, MySQL enum names)
- [x] 1.5 `convertDialect` with tests
- [x] 1.6 Table and column commands with tests
- [x] 1.7 `lintModel` and `locateIssue` with tests

## 2. App

- [x] 2.1 CodeMirror editor (SQL dialects, DBML highlighter, lint underline and tooltips)
- [x] 2.2 SQL/DBML panel sync: debounced parse, apply when valid, errors list, tab marker, status
- [x] 2.3 Inspector: type picker, column details, add/delete column, table rename/color/delete, checks
- [x] 2.4 Fix inspector width when editing (scroll area)
- [x] 2.5 Canvas dock: add table in free space, zoom, fit, minimap toggle, checks summary; card badges
- [x] 2.6 Fit the diagram after cards are measured
- [x] 2.7 Drop unused @dbml/core grammars from the production bundle

## 3. Verification

- [x] 3.1 Browser (dev): edit SQL and DBML both ways, errors, type picker, add table flow, no overlap, input width
- [x] 3.2 Production bundle: SQL, DBML and MySQL parsing with the trimmed parser
- [x] 3.3 Desktop build launches with the new panel and dock
