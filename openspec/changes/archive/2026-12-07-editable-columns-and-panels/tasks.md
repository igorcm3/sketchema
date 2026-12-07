## 1. Core

- [x] 1.1 `renameColumns`, `findReferencingColumns`, `suggestCascadeName`, `validateColumnName` with tests

## 2. Canvas

- [x] 2.1 Cardinality badge on relation labels, larger label, z-index above elevated edges
- [x] 2.2 Hide React Flow attribution
- [x] 2.3 Re-measure node handles when columns change (fixes edges vanishing after rename)
- [x] 2.4 Selection driven by the store (node click / pane click)

## 3. Shell

- [x] 3.1 Double-click inline rename with validation, Escape to cancel
- [x] 3.2 Cascade rename dialog with editable suggestions
- [x] 3.3 Collapsible panels: top bar toggles, hide buttons, ⌘B / ⌥⌘B, close deselects and hides
- [x] 3.4 Extra top bar padding after macOS window controls

## 4. Verify

- [x] 4.1 Browser: rename cascade, SQL/FK update, 7 edges after rename, panel toggles, no console errors
- [x] 4.2 Desktop build: logo spacing in the Wails window
