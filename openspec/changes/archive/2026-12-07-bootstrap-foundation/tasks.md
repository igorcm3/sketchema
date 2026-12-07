## 1. Workspace

- [x] 1.1 Install pnpm and Wails CLI; scaffold Wails React-TS app
- [x] 1.2 Replace frontend with Vite 8 + React 19 + TS; point wails.json to pnpm
- [x] 1.3 Create pnpm workspace with `frontend` and `packages/core`

## 2. Core

- [x] 2.1 Canonical model types (`SchemaModel`, `Table`, `Column`, `Ref`, `Enum`, layout)
- [x] 2.2 Minimal DDL generator for PostgreSQL, MySQL, SQLite
- [x] 2.3 Vitest tests and snapshot for model and generator

## 3. UI foundation

- [x] 3.1 Tailwind v4, shadcn (Radix, Nova), path alias `@/`
- [x] 3.2 shadcn components: button, tooltip, dropdown-menu, separator, resizable, tabs, badge, scroll-area
- [x] 3.3 ReUI Sortable; @xyflow/react, zustand, motion, lucide, Geist fonts

## 4. App shell and canvas

- [x] 4.1 Theme store (light/dark/system) and brand tokens in `index.css`
- [x] 4.2 Schema store with named commands and demo schema
- [x] 4.3 Table node, crow's foot edges and markers, relation tracing
- [x] 4.4 Top bar (dialect, theme), SQL panel with highlighting, inspector with Sortable, status bar
- [x] 4.5 Verify in browser: dark/light, selection, column reorder updates SQL

## 5. Brand

- [x] 5.1 Mark, mono mark, wordmarks, app icon, social preview via `pnpm brand`
- [x] 5.2 `docs/brand/BRAND.md` with logo rules, colors, type, voice

## 6. Governance and tracking

- [x] 6.1 LICENSE (AGPL-3.0), CLA.md, CONTRIBUTING.md, CODEOWNERS, README
- [x] 6.2 GitHub Actions CI (tests, frontend build, Wails build on 3 OSes)
- [x] 6.3 OpenSpec initialized with project context
