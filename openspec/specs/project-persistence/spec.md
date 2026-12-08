# project-persistence Specification

## Purpose
Projects are kept on the user's computer first (offline-first), shown as tabs, and saved automatically. UUID ids leave room for sharing and live editing later.
## Requirements
### Requirement: Local project storage
The desktop app SHALL store projects in a local SQLite database in the user's config directory, each with a UUID id, a name of 1 to 120 characters, its schema model as JSON, and created/updated timestamps. The browser build SHALL use local storage with the same interface. No network access SHALL be needed.

#### Scenario: First run
- **WHEN** the app starts with no saved projects
- **THEN** a "Project tracker" project with the sample schema is created and opened

#### Scenario: Data survives restart
- **WHEN** the user edits a project and restarts the app
- **THEN** the project, its diagram and the open tabs are restored

### Requirement: Autosave
Edits to the active project SHALL be saved automatically after a short pause, and before switching projects. The status bar SHALL show whether the project is saved, saving, or failed to save.

#### Scenario: Edit is saved
- **WHEN** the user reorders a column and waits one second
- **THEN** the stored model has the new order and the status bar reads "Saved locally"

### Requirement: Project tabs
Open projects SHALL appear as tabs in the title bar. The user SHALL be able to create a project, switch tabs, close a tab, rename a project by double-clicking its tab or from its context menu, delete a project after confirming, and reopen closed projects from an all-projects menu. Closing every tab SHALL show a start screen with recent projects. Each tab SHALL show a color dot for its project and a tooltip with the last edit. Switching to or reopening a project SHALL show a loading state over the workspace and the canvas until the new diagram is framed, instead of flashing the screen.

#### Scenario: Rename a project
- **WHEN** the user double-clicks the "Untitled" tab, types "Inventory" and presses Enter
- **THEN** the tab reads "Inventory" and the stored project is renamed

#### Scenario: Cancel a rename
- **WHEN** the user presses Escape while renaming a tab
- **THEN** the name is unchanged

#### Scenario: Delete a project
- **WHEN** the user chooses "Delete project…" on a tab and confirms
- **THEN** the tab closes and the project is removed from the list (a tombstone is kept so the deletion syncs)

#### Scenario: Switch projects
- **WHEN** the user clicks another project's tab
- **THEN** the tab shows a spinner and the workspace reads "Opening <name>" until the diagram appears

### Requirement: Version history
Each project SHALL keep versions of its schema: when it is first opened (baseline) and after each save, with the author, the time, the actions taken since the previous version, and the generated SQL and DBML. Saves by the same author within a minute SHALL update the latest version instead of adding one. The desktop app SHALL keep up to 500 versions per project in its SQLite database; the browser SHALL keep the latest 60. Deleting a project SHALL delete its versions.

#### Scenario: Merged edits
- **WHEN** the user renames two columns within thirty seconds
- **THEN** History shows one new version listing both renames

