# Contributing to Sketchema

Thanks for helping. Sketchema is open source (AGPL-3.0) and maintained by [@igorcm3](https://github.com/igorcm3).
There is **no guarantee** that a contribution will be reviewed or merged within any time frame.

## Everyone is welcome

Every contributor is welcome: first-timers, students, seasoned engineers, designers, translators,
people who only want to fix a typo. Code, docs, translations, bug reports and ideas all count.

## AI-generated code is fine, with a human in charge

You may use AI tools (Claude, Copilot, Cursor, ChatGPT, local models…) to write code, tests or docs.
What we ask is that a **human orchestrates the work**:

- You decide what to build and how, and you guide the tool.
- You read and understand every line you submit, and you can explain it in the review.
- You ran it and checked that it works (see the screenshots rule below).
- You answer review comments yourself, not by pasting them into a tool and back.

Pull requests that look like unattended, unreviewed AI output will be closed.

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

Every change goes through a **pull request**: fork the repository, work on a branch, open a PR against
`main`. Nobody pushes to `main` directly, and only the maintainer merges.

A pull request is only approved when its description has:

1. **What changed and why**, in plain words. List the files or areas touched and the behavior before
   and after. A reviewer should understand the change without reading the diff first.
2. **Screenshots (or a short video/GIF)** showing the change working:
   - UI changes: before and after, in both light and dark themes.
   - Non-visual changes (parser, generator, backend, build): a screenshot of the relevant output, such
     as the passing tests, the generated SQL or the command you ran.
3. **How you tested it**: the steps a reviewer can follow to see it for themselves.
4. **AI use**, if any: which tools you used and for what. This is not a mark against you; it helps the
   review.

The [pull request template](.github/pull_request_template.md) has these sections ready; fill every one.
PRs without a clear description or without screenshots will be asked to add them before review.

Also:

- One topic per pull request. Keep commits focused; Conventional Commits are appreciated.
- Add or update tests for behavior changes in `packages/core`.
- `pnpm test` and `pnpm --dir frontend build` must pass.
