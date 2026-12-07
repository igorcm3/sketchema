## 1. Core

- [x] 1.1 Relation commands (`createRelation`, `createJunction`, `updateRelation`, `deleteRelation`, `junctionFromRef`, `validateRelation`) with tests in all dialects
- [x] 1.2 `relationChangeSQL` preview (columns, unique, indexes, constraints, new tables; SQLite inline references)
- [x] 1.3 Many-to-many emits a comment instead of a constraint; `many-to-many-needs-junction` check
- [x] 1.4 Unique foreign keys parse as one-to-one from SQL

## 2. Canvas

- [x] 2.1 Connection dots per column, drop targets while dragging, drag-to-relate opens the dialog
- [x] 2.2 Relation dialog (create and edit/delete), direction defaults, dialect-aware actions, live SQL preview
- [x] 2.3 Crow's foot as path geometry, dashed optional relations, label modes and dock toggle
- [x] 2.4 Inspector relation rows open the dialog; "Add relation"

## 3. Export

- [x] 3.1 Export menu: copy SQL/DBML, save SQL/DBML files, PNG
- [x] 3.2 PNG dialog with preview, labels all/none, background, resolution, save and copy
- [x] 3.3 `SaveFile` Go binding; native clipboard in the desktop app
