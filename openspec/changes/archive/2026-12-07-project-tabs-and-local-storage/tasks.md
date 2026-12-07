## 1. Backend

- [x] 1.1 `internal/store`: SQLite open with WAL and migrations; projects and kv tables
- [x] 1.2 CRUD for projects with validation (name trimmed, 1–120 chars; model must be JSON) and workspace get/set
- [x] 1.3 Go tests: lifecycle, validation, workspace, reopen keeps data
- [x] 1.4 Wails bindings in `app.go`, store opened on startup and closed on shutdown; regenerate TS bindings

## 2. Frontend

- [x] 2.1 `ProjectsRepo` (Wails + localStorage fallback)
- [x] 2.2 Projects store: seed, restore tabs, switch, new, close, rename, delete, debounced autosave, save state
- [x] 2.3 Project tabs in the title bar with inline rename, context menu, delete confirmation, all-projects menu
- [x] 2.4 Start screen when no tab is open; empty-diagram card with sample schema
- [x] 2.5 Title bar double-click maximizes/restores (desktop only; ignored on tabs, buttons, inputs)
- [x] 2.6 Edge panel toggles under the title bar; remove top bar and in-panel hide buttons

## 3. Verification

- [x] 3.1 Browser: new, rename (Enter / Escape), switch, close, close last, reopen, delete, reload keeps tabs, autosave
- [x] 3.2 Desktop app: projects saved in SQLite, rename by double-click, title bar double-click maximizes and restores
