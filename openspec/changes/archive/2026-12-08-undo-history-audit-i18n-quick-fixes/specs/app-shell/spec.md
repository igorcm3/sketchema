## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Settings
Settings SHALL open as a centered modal with a sidebar of sections: Profile, Preferences, Account, Projects & data and About. Profile SHALL edit the display name; Preferences SHALL set language, theme, relation labels, default dialect for new projects and, on desktop, the cloud server; Account SHALL sign in, create an account, show the session and sync status and sign out; Projects & data SHALL show how many projects are on this device and in the cloud, the last change, where data is saved and the project list. ⌘, (Ctrl+, elsewhere) SHALL open Settings.

#### Scenario: Open settings from the avatar
- **WHEN** the user picks Settings in the avatar menu
- **THEN** the settings modal opens on Preferences with the sidebar on the left

#### Scenario: Project count
- **WHEN** the user opens Projects & data with two local projects
- **THEN** "On this device" reads 2 and "Last change" shows the most recent edit
