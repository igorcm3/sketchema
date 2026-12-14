<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-wordmark-dark.svg">
    <img alt="sketchema" src="docs/brand/logo-wordmark-light.svg" height="64">
  </picture>
</p>

<p align="center"><strong>Write SQL. See the schema.</strong><br>
A desktop ER diagram tool that works offline. Open source.</p>

<p align="center">
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-5b5bf6"></a>
  <img alt="Status: v0 preview" src="https://img.shields.io/badge/status-v0_preview-f5a524">
</p>

<p align="center">
  <a href="docs/FEATURES.md"><strong>Features</strong></a> ·
  <a href="docs/GUIDE.md"><strong>Guide</strong></a> ·
  <a href="#development"><strong>Development</strong></a> ·
  <a href="#become-a-contributor"><strong>Contribute</strong></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/app-light.png">
    <img alt="Sketchema: SQL editor, ER diagram and schema checks with quick fixes" src="docs/screenshots/app-dark.png" width="900">
  </picture>
</p>

---

Sketchema turns SQL into a clear, good-looking entity-relationship diagram, and turns edits on the
diagram back into SQL. It runs on your machine, needs no account and no internet once installed.

> **Status:** version 0 preview. Editing, checks, history and sync work; installers and live database
> import are next. See the [roadmap](#roadmap).

## Features

- **SQL ⇄ diagram** for PostgreSQL, MySQL and SQLite, plus **DBML** (import your dbdiagram.io projects).
- **Readable canvas**: table cards, crow's foot relations, hover to trace relations, light and dark themes.
- **Edit visually**: add tables and columns, drag a column onto another table to create a foreign key, turn
  many-to-many relations into junction tables, get SQL back.
- **Undo and redo** for every change (⌘Z / ⇧⌘Z, or the buttons in the canvas dock).
- **History**: every saved state is a version on a timeline, with a SQL or DBML diff and one-click restore.
- **Schema checks offline**: missing FK indexes, tables without primary keys, type mismatches, naming drift.
  Most have a **quick fix**: click the light bulb and the check goes away.
- **Local projects** in tabs, with autosave; optional account to sync projects and history between devices.
- **Export**: SQL, DBML and PNG.
- **Languages**: English, Português (Brasil), Español, Français, Deutsch, Italiano, 日本語 and 简体中文. The
  default follows your system; change it in Settings → Preferences → Language.

<table>
  <tr>
    <td width="50%"><a href="docs/FEATURES.md#history-and-audit"><img alt="Version history with diff" src="docs/screenshots/history.png"></a><br><sub><b>History and audit:</b> who changed what, with a diff and restore.</sub></td>
    <td width="50%"><a href="docs/FEATURES.md#schema-checks-and-quick-fixes"><img alt="Schema check with quick fix in the editor" src="docs/screenshots/editor-lint.png"></a><br><sub><b>Schema checks:</b> problems underlined as you type, fixed in one click.</sub></td>
  </tr>
</table>

More in [Features](docs/FEATURES.md); how to use it all in the [Guide](docs/GUIDE.md).

Planned for v1: import from a live database (read-only, credentials in your OS keychain), SVG and Markdown
data dictionary export, installers for macOS, Windows and Linux.

Later: optional AI suggestions with your own key or a local model (Ollama), migration diffs, real-time collaboration, a web version.

## Roadmap

| Milestone | Scope |
| --- | --- |
| M0 | Foundation: desktop shell, canvas preview, brand, governance ✅ |
| M1 | Core: SQL/DBML parsers and per-dialect generators ✅ |
| M2 | Canvas editing (auto-layout still to come) ✅ |
| M3 | Code editor with two-way sync ✅ |
| M4 | Local persistence, autosave, version history ✅ |
| M5 | Live database import (read-only) |
| M6 | Offline schema lint with quick fixes ✅ |
| M7 | Exports and installers (macOS, Windows, Linux) |

Work is tracked with [OpenSpec](https://github.com/Fission-AI/OpenSpec) in [`openspec/`](openspec).

## Stack

[Wails](https://wails.io) (Go) · React · TypeScript · Vite · Tailwind CSS · [shadcn/ui](https://ui.shadcn.com) ·
[ReUI](https://reui.io) · [React Flow](https://reactflow.dev) · Zustand

## Development

```bash
corepack enable pnpm
go install github.com/wailsapp/wails/v2/cmd/wails@latest
pnpm install
pnpm dev        # desktop app with hot reload
pnpm test
wails build     # build/bin
```

See [CONTRIBUTING.md](CONTRIBUTING.md). Screenshots for the docs live in [`docs/screenshots`](docs/screenshots).

## Cloud sync and web (optional)

Sketchema works fully offline and signed out. Signing in (avatar → Settings → Account) keeps a copy of each project on a Sketchema server and syncs it between devices: the newest edit wins, and deletions sync too.

The server is the same Go code as the desktop app (`internal/store`, SQLite) plus accounts and an HTTP API, and it also serves the web build of the app:

```bash
pnpm --dir frontend build            # the server embeds frontend/dist
go run ./cmd/sketchema-server        # http://localhost:8080
pnpm --dir frontend dev              # web app on :5173, proxies /api to :8080
```

Or as a container:

```bash
docker build -t sketchema .
docker run -p 8080:8080 -v sketchema-data:/data sketchema
```

| Variable | Default | Meaning |
| --- | --- | --- |
| `SKETCHEMA_ADDR` | `:8080` | Listen address |
| `SKETCHEMA_DB` | `data/sketchema.db` | SQLite database file |
| `SKETCHEMA_ALLOWED_ORIGINS` | | Extra CORS origins, comma separated (the desktop app and local dev are always allowed) |
| `SKETCHEMA_TRUST_PROXY` | | `1` to read the client IP from `X-Forwarded-For` (behind a reverse proxy) |

The desktop app talks to `http://localhost:8080` by default; change it in Settings → Preferences → Cloud server, or build with `VITE_SKETCHEMA_CLOUD=https://…`. Put the server behind HTTPS in production: tokens are sent as `Authorization: Bearer` headers.

## Become a contributor

Everyone is welcome to contribute: code, docs, translations, bug reports and ideas.

- **AI-generated code is fine**, as long as a human orchestrates it: you guide the tool, understand every
  line you submit and can explain it in review.
- **Every change goes through a pull request.** To be approved, the PR description must say clearly what
  changed and why, and include **screenshots** of the change working.

Read the **[contribution guide](CONTRIBUTING.md)** before opening your first pull request.

## License

[AGPL-3.0](LICENSE). Contributions require accepting the [CLA](CLA.md).
Provided as is, without warranty of any kind; maintenance is not guaranteed.

Brand assets in `docs/brand` are © Sketchema and not covered by the code license for use in other products.
