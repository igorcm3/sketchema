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
The inspector SHALL show a schema overview when nothing is selected and, for a selected table, its columns and relations; columns SHALL be reorderable by dragging, updating the canvas card and SQL preview.

#### Scenario: Reorder columns
- **WHEN** the user drags `title` above `id` in the `tasks` inspector
- **THEN** the `tasks` card and the generated `CREATE TABLE "tasks"` list `title` first

### Requirement: Desktop window integration
The desktop window SHALL be draggable from the top bar and leave room for macOS window controls.

#### Scenario: macOS title bar
- **WHEN** the app runs in the Wails window on macOS
- **THEN** the top bar content starts after the window controls and dragging the bar moves the window

