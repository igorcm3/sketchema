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
Settings SHALL open as a centered modal with a sidebar of sections: Profile, Preferences, Account, Projects & data and About. Profile SHALL edit the display name; Preferences SHALL set language, theme, relation labels, default dialect for new projects and, on desktop, the cloud server; Account SHALL sign in, create an account, show the session and sync status and sign out; Projects & data SHALL show how many projects are on this device and in the cloud, the last change, where data is saved and the project list. ⌘, (Ctrl+, elsewhere) SHALL open Settings.

#### Scenario: Open settings from the avatar
- **WHEN** the user picks Settings in the avatar menu
- **THEN** the settings modal opens on Preferences with the sidebar on the left

#### Scenario: Project count
- **WHEN** the user opens Projects & data with two local projects
- **THEN** "On this device" reads 2 and "Last change" shows the most recent edit

### Requirement: Undo and redo
Every change to the schema (canvas, inspector, dialogs, editors, quick fixes, restoring a version) SHALL be undoable. ⌘Z (Ctrl+Z elsewhere) SHALL undo and ⇧⌘Z, Ctrl+Shift+Z or Ctrl+Y SHALL redo, except while typing in a field or editor, which keep their own undo. The canvas dock SHALL show Undo and Redo buttons whose tooltips name the step; each SHALL be disabled when there is nothing to undo or redo. Typing in the SQL or DBML editor and dragging the same table within about a second SHALL merge into one step. A new change SHALL clear the redo steps. Each open project SHALL keep its own undo history.

#### Scenario: Undo a table move
- **WHEN** the user drags a table and presses ⌘Z
- **THEN** the table goes back to where it was and the Redo button becomes enabled

#### Scenario: Redo disabled
- **WHEN** nothing has been undone
- **THEN** the Redo button is disabled and its tooltip reads "Nothing to redo"

### Requirement: History panel
A History button in the canvas dock SHALL open a panel listing the project's versions on a timeline grouped by day (Today, Yesterday, then dates), each with its author, a summary of its actions and when it happened. Selecting a version SHALL show its actions and a diff of the SQL or DBML against the previous version, with added and removed lines marked and counted. "Restore this version" SHALL replace the schema with that version as one undoable step.

#### Scenario: See what changed
- **WHEN** the user adds an index with a quick fix and opens History
- **THEN** the newest version reads "Add index on …" and its SQL diff shows the added `CREATE INDEX` line

#### Scenario: Restore
- **WHEN** the user restores an older version
- **THEN** the canvas and editors show that version and ⌘Z brings back the state before the restore

### Requirement: Interface language
The interface SHALL be available in English, Portuguese (Brazil), Spanish, French, German, Italian, Japanese and Simplified Chinese. By default it SHALL follow the OS or browser language (the closest supported variant, English otherwise). Settings → Preferences → Language SHALL offer "System (detected language)" and every language by its own name; a change SHALL apply at once, without reloading, and persist. Dates and relative times SHALL follow the chosen language.

#### Scenario: Detected language
- **WHEN** the browser language is `pt-PT` and Language is System
- **THEN** the interface is in Portuguese (Brazil)

#### Scenario: Switch language
- **WHEN** the user picks Español in Settings → Preferences → Language
- **THEN** the settings, the inspector, the dock and the status bar switch to Spanish immediately

