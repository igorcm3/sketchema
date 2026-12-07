## MODIFIED Requirements

### Requirement: Inspector with column reordering
The inspector SHALL show a schema overview when nothing is selected and, for a selected table, its columns and relations; columns SHALL be reorderable by dragging and renamable by double-clicking their name, updating the canvas card and SQL preview. Renaming a column referenced by foreign keys in other tables SHALL ask whether to rename those columns too, offering editable suggestions.

#### Scenario: Reorder columns
- **WHEN** the user drags `title` above `id` in the `tasks` inspector
- **THEN** the `tasks` card and the generated `CREATE TABLE "tasks"` list `title` first

#### Scenario: Rename with cascade
- **WHEN** the user renames `projects.id` to `codigo` and accepts the suggested `tasks.project_codigo`
- **THEN** both columns are renamed and the foreign key reads `FOREIGN KEY ("project_codigo") REFERENCES "projects" ("codigo")`

#### Scenario: Cancel a rename
- **WHEN** the user presses Escape while editing a column name
- **THEN** the name is unchanged

### Requirement: Desktop window integration
The desktop window SHALL be draggable from the top bar and leave clear space between the macOS window controls and the logo.

#### Scenario: macOS title bar
- **WHEN** the app runs in the Wails window on macOS
- **THEN** the logo starts with visible spacing after the window controls and dragging the bar moves the window

## ADDED Requirements

### Requirement: Collapsible side panels
The SQL panel and the inspector SHALL each be collapsible and restorable from top bar toggles, from a hide button in the panel, and with ⌘B (SQL panel) and ⌥⌘B (inspector). Closing the inspector of a selected table SHALL deselect it and hide the panel; selecting a table SHALL show the inspector.

#### Scenario: Close the inspector
- **WHEN** the user clicks the close button of a selected table's inspector
- **THEN** the table is deselected on the canvas and the inspector collapses

#### Scenario: Keyboard toggle
- **WHEN** the user presses ⌘B
- **THEN** the SQL panel collapses, and pressing ⌘B again restores it
