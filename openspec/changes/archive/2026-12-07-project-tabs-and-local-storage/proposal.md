## Why

Second review of the preview: the title bar showed a fixed "Project tracker" label, work was not
saved anywhere, double-clicking the title bar did nothing, and the panel toggles crowded the top bar.
Sketchema is offline-first, so projects have to live on the user's computer before any sync or sharing.

## What Changes

- Local project store in Go (`internal/store`): SQLite via `modernc.org/sqlite` (no CGO), WAL, `PRAGMA user_version`
  migrations. Projects have UUID ids so they can later be shared by URL. The open tabs are stored too.
- Wails bindings for list, get, create, rename, save, delete and the tab workspace.
- Frontend `ProjectsRepo` with a Wails implementation and a localStorage fallback for the browser dev server.
- Projects store: first run seeds the sample "Project tracker"; edits autosave after 600 ms; the status bar shows
  save state.
- Project tabs in the title bar replace the fixed label: new (+), switch, close, rename by double-click,
  context menu (rename, close, delete with confirmation), and an "All projects" menu to reopen closed ones.
  Closing every tab shows a start screen with recent projects. Empty projects offer the sample schema.
- Double-clicking empty title bar space maximizes or restores the window.
- Panel toggles move out of the top bar to fixed buttons at the left and right edges under it. The in-panel
  hide buttons are removed; the inspector's close button stays.

## Capabilities

### New Capabilities
- `project-persistence`: local SQLite project storage, autosave, project tabs.

### Modified Capabilities
- `app-shell`: title bar double-click maximize, edge panel toggles.

## Impact

- `internal/store/*` (+ tests), `app.go`, `main.go`, `frontend/wailsjs/*` (generated), `frontend/src/lib/projects-repo.ts`,
  `frontend/src/store/projects.ts`, `frontend/src/store/schema.ts`, `frontend/src/components/shell/*`,
  `frontend/src/components/erd/erd-canvas.tsx`, `frontend/src/App.tsx`. New shadcn component: context-menu.
- Data file: `<user config dir>/Sketchema/sketchema.db` (macOS: `~/Library/Application Support/Sketchema/`).
