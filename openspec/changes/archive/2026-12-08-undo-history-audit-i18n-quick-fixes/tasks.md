## 1. Undo and redo

- [x] 1.1 Every schema store command records an action; `replay` for undo/redo
- [x] 1.2 History store with per-project stacks and merging of typing and table drags
- [x] 1.3 Keyboard shortcuts and dock buttons with tooltips naming the step

## 2. History

- [x] 2.1 Store migration v4 `project_versions`, owner checks, newest-wins upsert, pruning; tests
- [x] 2.2 Versions API and Wails bindings; tests
- [x] 2.3 Local repo versions (SQLite desktop, browser storage); baseline on open, record after save, merge window
- [x] 2.4 Version sync with the cloud
- [x] 2.5 History panel: timeline, SQL/DBML diff, restore

## 3. Quick fixes

- [x] 3.1 Core `quickFixes` for eight rules; tests
- [x] 3.2 Light bulb in the inspector, Problems list and editor diagnostics

## 4. Languages

- [x] 4.1 i18n module, language detection, plural forms, Settings → Preferences → Language
- [x] 4.2 All interface strings moved to keys
- [x] 4.3 Dictionaries for pt-BR, es, fr, de, it, ja, zh-CN; coverage and placeholder tests

## 5. Checks

- [x] 5.1 Core and frontend tests, Go tests, lint, frontend build
- [x] 5.2 Browser check: language switch, quick fix, undo, history
- [x] 5.3 Desktop build; migration v4 on a copy of an existing database
