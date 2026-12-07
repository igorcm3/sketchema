## Why

First hands-on review of the M0 preview: relation labels did not say the cardinality and were
drawn under the highlighted line, the inspector could not be closed, side panels could not be
hidden, columns could not be renamed, and the logo sat too close to the macOS window controls.

## What Changes

- Relation labels show cardinality (`1:1`, `1:N`, `N:1`, `N:N`), are larger, and render above highlighted lines.
- Remove the React Flow attribution from the canvas.
- Rename columns by double-click in the inspector; relations stay attached. When the column is referenced by
  foreign keys in other tables, ask whether to rename those too, with convention-based suggestions
  (`id` → `code` suggests `project_id` → `project_code`).
- SQL panel and inspector are collapsible: top bar toggles, per-panel hide buttons, ⌘B / ⌥⌘B. The inspector's
  close button deselects and hides the panel; selecting a table reopens it.
- Canvas selection is driven by the store, so closing the inspector really deselects.
- Table nodes re-measure column handles when columns are renamed or reordered.
- More space between the macOS window controls and the logo.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `schema-model`: column rename with relation integrity and cascade suggestions.
- `erd-canvas`: cardinality labels above lines; no attribution watermark.
- `app-shell`: inline column rename, collapsible panels, working close, title bar spacing.

## Impact

- `packages/core/src/edit/rename.ts` (+ tests), `frontend/src/components/shell/*`, `frontend/src/components/erd/*`,
  `frontend/src/store/layout.ts`, `frontend/src/App.tsx`. New shadcn components: dialog, input, checkbox, label.
