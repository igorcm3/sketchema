# app-shell Specification

## Purpose
The desktop window around the diagram: top bar, project tabs, side panels, theme, dialect and export.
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

### Requirement: Editable SQL and DBML
The left panel SHALL be a code editor for SQL (in the current dialect) and DBML. Edits SHALL be parsed after a short pause and applied to the diagram when valid. Invalid text SHALL keep the last valid diagram, underline the error with its message, list errors with their line under the editor, and mark the tab. Changes made on the canvas, in the inspector or in the other language SHALL regenerate the text, showing a brief "Generating…" state; otherwise the panel shows "In sync".

#### Scenario: Edit SQL
- **WHEN** the user renames `"name"` to `"full_name"` in the `users` CREATE TABLE
- **THEN** the card shows `full_name` and the DBML shows `full_name varchar(120) [not null]`

#### Scenario: Broken SQL
- **WHEN** the user types an extra comma after a column
- **THEN** the panel shows "1 error", the comma is underlined, and the list reads `Unexpected ','` with its line

### Requirement: Export
The top bar SHALL have an Export menu to copy SQL or DBML, save them as `.sql` / `.dbml` files, and export a PNG. In the desktop app files go through a native save dialog; in the browser they download.

#### Scenario: Save SQL
- **WHEN** the user picks "SQL file…" for a PostgreSQL project named "Project tracker"
- **THEN** a save dialog proposes `project-tracker.postgres.sql`

### Requirement: PNG export
The PNG export SHALL render the whole diagram (not only the visible part) without editing affordances, preview it, and ask whether relation labels show on every line or on none (optionally with column names), the background (canvas color or transparent) and the resolution (1×, 2×, 3×, reduced when the image would be too large). The image SHALL keep the cards, crow's foot notation and fonts as on screen.

#### Scenario: Hide labels
- **WHEN** the user picks "Hide all"
- **THEN** the exported image has no relation labels

### Requirement: Account menu
The top bar SHALL end with an avatar button after the theme button. Signed out it SHALL show a generic avatar; signed in, the person's initials and a sync status dot. Its menu SHALL show the account and sync status and offer Profile, Settings, Sync now and Sign in or Sign out.

#### Scenario: Signed out
- **WHEN** a signed-out person opens the avatar menu
- **THEN** it reads "Not signed in" and offers "Sign in to sync…"

### Requirement: Settings
Settings SHALL open as a centered modal with a sidebar of sections: Profile, Preferences, Account, Projects & data and About. Profile SHALL edit the display name; Preferences SHALL set theme, relation labels, default dialect for new projects and, on desktop, the cloud server; Account SHALL sign in, create an account, show the session and sync status and sign out; Projects & data SHALL show how many projects are on this device and in the cloud, the last change, where data is saved and the project list. ⌘, (Ctrl+, elsewhere) SHALL open Settings.

#### Scenario: Open settings from the avatar
- **WHEN** the user picks Settings in the avatar menu
- **THEN** the settings modal opens on Preferences with the sidebar on the left

#### Scenario: Project count
- **WHEN** the user opens Projects & data with two local projects
- **THEN** "On this device" reads 2 and "Last change" shows the most recent edit

