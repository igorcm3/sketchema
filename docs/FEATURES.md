# Features

A tour of what Sketchema does today (v0 preview). For how to use each part, see the [guide](GUIDE.md).

- [SQL and diagram, side by side](#sql-and-diagram-side-by-side)
- [Schema checks and quick fixes](#schema-checks-and-quick-fixes)
- [Edit on the canvas](#edit-on-the-canvas)
- [Undo and redo](#undo-and-redo)
- [History and audit](#history-and-audit)
- [Export](#export)
- [Languages](#languages)
- [Projects, autosave and cloud sync](#projects-autosave-and-cloud-sync)
- [Light and dark](#light-and-dark)

## SQL and diagram, side by side

<p align="center"><img alt="Editor on the left, diagram in the middle, schema overview on the right" src="screenshots/app-dark.png" width="900"></p>

Write `CREATE TABLE` statements on the left and the diagram draws itself. Change the diagram and the SQL
updates. Both views edit the same model, so they never drift apart.

- **Dialects:** PostgreSQL, MySQL and SQLite, plus **DBML**. Paste a dbdiagram.io project and keep going.
- **Switch dialect** from the top bar: column types are converted to the new dialect.
- **Readable cards:** key, foreign key and unique icons, nullable marks, types aligned in a column, each table in its own color.
- **Crow's foot relations** routed on the facing sides of the cards. Hover a table to trace its relations; the rest fades.
- **Schema overview** on the right: counts, the table list and every open check.

## Schema checks and quick fixes

<p align="center"><img alt="A schema check in the editor with its quick fix" src="screenshots/editor-lint.png" width="620"></p>

Sketchema reads your schema as you type and points out problems, offline. Checks show up in three places: underlined in
the editor, as a badge on the table card, and in the **Schema checks** list.

| Check | Quick fix |
| --- | --- |
| Foreign key without an index | Add the index |
| Table without a primary key | Use `id` as the key, or add an `id` column |
| `*_id` column with no relation | Create the relation |
| Foreign key type differs from the key it references | Match the type |
| Referenced columns are not unique | Make them unique |
| Many-to-many relation | Create a junction table |
| `timestamp` without time zone (PostgreSQL) | Use `timestamptz` |
| `varchar` without a length (MySQL) | Set a length |
| Duplicate columns, empty tables, broken relations, custom types, mixed naming | — |

<p align="center"><img alt="Light bulb next to a check, with the fix it applies" src="screenshots/quick-fix.png" width="560"></p>

Click the light bulb and the fix is applied in one step. The check goes away, and ⌘Z brings it back.

## Edit on the canvas

<p align="center"><img alt="New relation dialog" src="screenshots/relation.png" width="560"></p>

- **Add tables** from the canvas dock or the schema panel; rename, recolor and add notes in the inspector.
- **Edit columns inline:** double-click a name to rename it, click the type to pick another, drag to reorder.
- **Drag a column onto another table** to create a foreign key. Drop it on a column to link to it, or on an empty spot to create a new column.
- **Many-to-many** relations can be turned into a junction table in one click.
- Renaming a referenced column offers to rename the columns that point to it.

## Undo and redo

<p align="center"><img alt="Undo button in the canvas dock showing the last change" src="screenshots/undo-redo.png" width="560"></p>

Every change can be undone: canvas edits, inspector edits, quick fixes, even moving a table. The dock tells you what the
next undo will revert ("Undo: Moved users").

- ⌘Z to undo, ⇧⌘Z or Ctrl+Y to redo (Ctrl on Windows and Linux).
- The code editor keeps its own text undo while you type in it.
- Each project keeps its own undo stack.

## History and audit

<p align="center"><img alt="Version history with a timeline and a SQL diff" src="screenshots/history.png" width="900"></p>

Every saved state becomes a version on a timeline, so you can see how a schema got to where it is.

- **Who and what:** each version records the author and the actions in it ("Changed type of projects.status", "Added column projects.archived_at").
- **Diff** against the previous version, in SQL or DBML, with added and removed lines highlighted.
- **Restore** any version in one click. The restore is itself a new version, so nothing is lost.
- Versions sync with your account when cloud sync is on, so the timeline shows the whole team's work.

## Export

<p align="center"><img alt="Export as PNG dialog" src="screenshots/export-png.png" width="560"></p>

- **SQL** for any of the three dialects, and **DBML**: copy or save to a file.
- **PNG** of the whole diagram, not only what is on screen: in the current theme or with a transparent background, at 1x, 2x or 3x, with or without relation labels. Copy it or save it.

## Languages

<p align="center"><img alt="Sketchema in Portuguese" src="screenshots/app-pt-BR.png" width="900"></p>

English, Português (Brasil), Español, Français, Deutsch, Italiano, 日本語 and 简体中文. Sketchema follows your system
language by default.

<p align="center"><img alt="Language setting" src="screenshots/settings-language.png" width="560"></p>

Change it in **Settings → Preferences → Language** (⌘,). The switch is instant, with no restart.

## Projects, autosave and cloud sync

- **Projects in tabs**, saved to a local SQLite database as you work. Close the app and pick up where you left off.
- **No account needed.** Everything works offline and signed out.
- **Optional account:** sign in to sync projects and their history between devices. The newest edit wins and deletions
  sync too. You can run your own server; see [Cloud sync](GUIDE.md#cloud-sync).

## Light and dark

<p align="center"><img alt="Sketchema in the light theme" src="screenshots/app-light.png" width="900"></p>

Follows your system, or pick one with the toggle in the top bar.
