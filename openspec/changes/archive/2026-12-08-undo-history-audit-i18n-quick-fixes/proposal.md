## Why

Sixth review, to close version 0: people need to step back and forward through every change they make, see
what changed over time (theirs and, with an account, from their other devices), fix schema checks with one
click instead of by hand, and use the app in their own language.

## What Changes

- Undo and redo for every schema change: ⌘Z / Ctrl+Z undoes, ⇧⌘Z / Ctrl+Shift+Z / Ctrl+Y redoes, and the canvas
  dock gets Undo and Redo buttons whose tooltips name the step. Redo is disabled until something was undone.
  Typing in an editor and dragging the same table merge into one step. Each project keeps its own history.
- History: every saved state is recorded as a version (author, time, the actions taken, SQL, DBML and model).
  Edits by the same person within a minute merge into one version. A History panel (dock button) lists
  versions on a timeline grouped by day and shows a SQL or DBML diff against the previous version, with
  Restore (undoable). Versions are kept locally (SQLite on desktop, 60 per project in the browser) and, when
  signed in, synced with the cloud.
- Quick fixes: checks that have an obvious fix show a light bulb (inspector, Problems list, editor diagnostics)
  that applies it as one undoable step: add an index, make or add a primary key, add the missing relation,
  use timestamptz, set a varchar length, match a foreign key type, create a junction table, make a target
  unique.
- Languages: the interface is translated into English, Portuguese (Brazil), Spanish, French, German, Italian,
  Japanese and Simplified Chinese. The default follows the OS or browser language; Settings → Preferences →
  Language overrides it.

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `app-shell`: undo and redo, History panel, language setting.
- `schema-lint`: quick fixes; check messages carry parameters so they can be translated.
- `project-persistence`: local version history.
- `cloud-sync`: version history sync.

## Impact

- Store migration v4 adds `project_versions` (cascade-deleted with the project, pruned to 500 per project).
- API: `GET /api/projects/{id}/versions`, `GET` and `PUT /api/projects/{id}/versions/{vid}`; Wails bindings
  `ListVersions`, `GetVersion`, `PutVersion`.
- `packages/core`: `quickFixes`, `applyQuickFix`; `Issue` gains `params` and `ref`.
- Frontend: `src/i18n` (dictionaries and tests), `store/history.ts`, `lib/versions.ts`, ReUI code block and
  timeline components, `diff` package; vitest runs in the frontend workspace.
