# Contributing to Sketchema

Thanks for helping. Sketchema is open source (AGPL-3.0) and maintained by [@igorcm3](https://github.com/igorcm3).
Pull requests are welcome; only the maintainer merges to `main`. There is **no guarantee** that a
contribution will be reviewed or merged within any time frame.

## Before you start

- For anything beyond a small fix, open an issue first so we can agree on the approach.
- Larger changes are tracked as [OpenSpec](https://github.com/Fission-AI/OpenSpec) changes in
  `openspec/changes/`. Include or update one in your pull request.
- Your first pull request will ask you to accept the [CLA](CLA.md). It lets the project stay open
  source while keeping the option of a commercial edition later.

## Setup

Requirements: Go (version in `go.mod`), Node 22+, pnpm 10 (`corepack enable pnpm`), Wails CLI v2
(`go install github.com/wailsapp/wails/v2/cmd/wails@latest`). Run `wails doctor` to check platform deps.

```bash
pnpm install
pnpm dev            # wails dev: desktop window with hot reload
pnpm test           # unit tests (packages/core)
pnpm --dir frontend dev   # UI only, in the browser
wails build         # production desktop build in build/bin
pnpm brand          # regenerate brand assets
```

## Layout

| Path | What |
| --- | --- |
| `packages/core` | Pure TypeScript: schema model, parsers, generators, lint. No DOM, no Wails. |
| `frontend` | React UI (Vite, Tailwind, shadcn/ui, ReUI, React Flow). |
| `main.go`, `app.go`, `internal/` | Wails backend (storage, DB introspection). |
| `openspec/` | Specs and change proposals. |
| `docs/brand` | Logo, colors, type. |

## Pull requests

- One topic per pull request. Keep commits focused; Conventional Commits are appreciated.
- Add or update tests for behavior changes in `packages/core`.
- `pnpm test` and `pnpm --dir frontend build` must pass.
- UI changes: include a screenshot in light and dark themes.
