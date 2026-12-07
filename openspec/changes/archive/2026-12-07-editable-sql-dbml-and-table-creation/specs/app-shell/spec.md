## MODIFIED Requirements

### Requirement: Inspector with column reordering
The inspector SHALL show a schema overview when nothing is selected and, for a selected table, its columns, relations and checks. Columns SHALL be reorderable by dragging, renamable by double-clicking their name, and their type SHALL be changeable from a picker offering the dialect's common types, the schema's enums, or any custom text. Each column SHALL expand to edit type, default, note, primary key, not null, unique and auto increment, and to delete it. The table SHALL be renamable, recolorable and deletable after confirmation, and columns SHALL be addable. Editing SHALL not change the inspector's width. Renaming a column referenced by foreign keys in other tables SHALL ask whether to rename those columns too, offering editable suggestions.

#### Scenario: Reorder columns
- **WHEN** the user drags `title` above `id` in the `tasks` inspector
- **THEN** the `tasks` card and the generated `CREATE TABLE "tasks"` list `title` first

#### Scenario: Rename with cascade
- **WHEN** the user renames `projects.id` to `codigo` and accepts the suggested `tasks.project_codigo`
- **THEN** both columns are renamed and the foreign key reads `FOREIGN KEY ("project_codigo") REFERENCES "projects" ("codigo")`

#### Scenario: Cancel a rename
- **WHEN** the user presses Escape while editing a column name
- **THEN** the name is unchanged

#### Scenario: Custom type
- **WHEN** the user opens the type of `users.email`, types `citext` and picks "Use “citext”"
- **THEN** the SQL reads `"email" citext NOT NULL UNIQUE`

#### Scenario: Stable width
- **WHEN** the user double-clicks a column name to edit it
- **THEN** the row and the panel keep their width

## ADDED Requirements

### Requirement: Editable SQL and DBML
The left panel SHALL be a code editor for SQL (in the current dialect) and DBML. Edits SHALL be parsed after a short pause and applied to the diagram when valid. Invalid text SHALL keep the last valid diagram, underline the error with its message, list errors with their line under the editor, and mark the tab. Changes made on the canvas, in the inspector or in the other language SHALL regenerate the text, showing a brief "Generating…" state; otherwise the panel shows "In sync".

#### Scenario: Edit SQL
- **WHEN** the user renames `"name"` to `"full_name"` in the `users` CREATE TABLE
- **THEN** the card shows `full_name` and the DBML shows `full_name varchar(120) [not null]`

#### Scenario: Broken SQL
- **WHEN** the user types an extra comma after a column
- **THEN** the panel shows "1 error", the comma is underlined, and the list reads `Unexpected ','` with its line
