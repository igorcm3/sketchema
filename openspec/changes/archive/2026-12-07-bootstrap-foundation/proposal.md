## Why

Sketchema starts from zero. Before parsers and real editing (M1+) can land, the project needs a
runnable desktop shell, a canonical data model, a visual identity, and repository governance, so
every later change has a place to plug in and a way to be reviewed.

## What Changes

- Scaffold a Wails v2 desktop app with a Vite + React 19 + TypeScript frontend in a pnpm workspace.
- Add `@sketchema/core` with the canonical schema model and a minimal DDL generator (preview quality).
- Build the app shell: top bar, resizable SQL | canvas | inspector layout, status bar, light/dark/system theme.
- Render an ER diagram on `@xyflow/react` with custom table nodes and crow's foot relation edges, hover/selection tracing.
- Reorder a table's columns by drag and drop (ReUI Sortable) with the SQL preview updating live.
- Create the brand: mark, wordmarks, app icon, social preview, color/type tokens, `BRAND.md`, reproducible `pnpm brand`.
- Add governance: AGPL-3.0 license, CLA, CONTRIBUTING, CODEOWNERS, CI, protected `main`.
- Track work with OpenSpec.

## Capabilities

### New Capabilities
- `schema-model`: canonical, serializable schema model shared by editor, canvas and backend; DDL preview generation.
- `erd-canvas`: diagram rendering of tables and relations with crow's foot notation and relation tracing.
- `app-shell`: desktop window layout, theming, dialect selection, inspector with column reordering.
- `brand-identity`: logo system, color and type tokens, generated assets.
- `project-governance`: license, contribution rules, review gate on `main`, CI.

### Modified Capabilities
<!-- none: first change -->

## Impact

- New repository `igorcm3/sketchema` (public).
- Dependencies: wails v2, react 19, vite 8, tailwindcss 4, shadcn/radix, ReUI sortable (@dnd-kit), @xyflow/react 13, zustand, motion, lucide, vitest; brand tooling: opentype.js, @resvg/resvg-js, geist.
