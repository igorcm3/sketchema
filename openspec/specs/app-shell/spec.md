# app-shell Specification

## Purpose
TBD - created by archiving change bootstrap-foundation. Update Purpose after archive.
## Requirements
### Requirement: Workspace layout
The application SHALL show a top bar, a resizable three-pane workspace (SQL panel, canvas, inspector) and a status bar with table count, relation count and dialect.

#### Scenario: Resize panes
- **WHEN** the user drags a pane separator
- **THEN** the adjacent panes resize within their minimum sizes

### Requirement: Theme preference
The application SHALL support light, dark and system themes, persist the preference locally, and follow the OS setting when set to system.

#### Scenario: System theme
- **WHEN** the preference is system and the OS switches to dark
- **THEN** the application switches to the dark theme

### Requirement: Dialect selection
The application SHALL let the user pick PostgreSQL, MySQL or SQLite as the target dialect and regenerate the SQL preview for it.

#### Scenario: Switch to MySQL
- **WHEN** the user selects MySQL
- **THEN** the SQL panel shows MySQL DDL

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
The desktop window SHALL be draggable from the top bar and leave clear space between the macOS window controls and the logo. Double-clicking empty top bar space SHALL maximize the window, and doing it again SHALL restore it; double-clicks on tabs, buttons and inputs SHALL keep their own meaning.

#### Scenario: macOS title bar
- **WHEN** the app runs in the Wails window on macOS
- **THEN** the logo starts with visible spacing after the window controls and dragging the bar moves the window

#### Scenario: Maximize and restore
- **WHEN** the user double-clicks empty space in the top bar, then double-clicks it again
- **THEN** the window fills the screen, then returns to its previous size

### Requirement: Collapsible side panels
The SQL panel and the inspector SHALL each be collapsible and restorable from fixed buttons at the left and right edges just under the top bar, and with ⌘B (SQL panel) and ⌥⌘B (inspector). Closing the inspector of a selected table SHALL deselect it and hide the panel; selecting a table SHALL show the inspector.

#### Scenario: Close the inspector
- **WHEN** the user clicks the close button of a selected table's inspector
- **THEN** the table is deselected on the canvas and the inspector collapses

#### Scenario: Edge toggle
- **WHEN** the user clicks the button at the left edge under the top bar
- **THEN** the SQL panel collapses and the button stays in place to restore it

#### Scenario: Keyboard toggle
- **WHEN** the user presses ⌘B
- **THEN** the SQL panel collapses, and pressing ⌘B again restores it

