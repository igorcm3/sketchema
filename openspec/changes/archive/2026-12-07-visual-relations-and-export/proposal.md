## Why

Fourth review of the preview: relations could only be written in SQL or DBML. People expect to drag a
column onto another table, say what kind of relationship it is, and get correct SQL and DBML. They also
need to take the diagram out of the app: copy or save SQL and DBML, and a PNG that looks as good as the
canvas, with the choice of showing the 1:N labels on every line or on none.

## What Changes

- Core relation commands: `createRelation` (new or existing foreign key column, typed like the referenced
  key, UNIQUE for one-to-one, optional index, ON DELETE / ON UPDATE), `createJunction` (many-to-many via a
  junction table with a composite primary key and cascading foreign keys), `updateRelation`,
  `deleteRelation` (optionally dropping the column), `junctionFromRef`, `validateRelation`,
  `suggestFkColumnName`, and `relationChangeSQL`, the statements a change adds, per dialect.
- SQL honesty: many-to-many relations (DBML `<>`) no longer emit a wrong foreign key; the SQL carries a
  comment and a new check suggests a junction table. A foreign key that is also unique parses as one-to-one.
- Canvas: each column has connection dots; dragging one onto another card (a column row, or the
  "New foreign key column" drop zone) opens the relation dialog with the direction already worked out
  (the key is referenced). Clicking a line opens the same dialog to edit or delete the relation.
- Relation dialog: 1:N, 1:1 and N:N choices with a plain sentence about the two tables, both sides
  editable (table, key, new or existing column), swap, Required, index the foreign key, ON DELETE /
  ON UPDATE limited to what the dialect accepts, and a live SQL preview.
- Lines draw the crow's foot as plain geometry (exportable), dashed when the foreign key is optional;
  the 1:N label reads from the referenced side; a dock toggle shows labels on every line.
- Export menu in the top bar: copy SQL, copy DBML, save SQL or DBML file, PNG image. The PNG dialog
  previews the whole diagram and asks whether relation labels show on every line or none (optionally
  with column names), background (canvas color or transparent) and resolution (1×–3×); save or copy.
- Desktop: `SaveFile` binding with a native save dialog; clipboard uses the native clipboard.
