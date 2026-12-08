# Guide

How to use Sketchema. For a visual tour, see [Features](FEATURES.md).

- [Install and run](#install-and-run)
- [The window](#the-window)
- [Writing SQL or DBML](#writing-sql-or-dbml)
- [Editing on the canvas](#editing-on-the-canvas)
- [Schema checks](#schema-checks)
- [Undo, redo and history](#undo-redo-and-history)
- [Export](#export)
- [Settings and language](#settings-and-language)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Cloud sync](#cloud-sync)
- [Where your data lives](#where-your-data-lives)

## Install and run

Installers are planned for v1. Until then, build from source. You need Go, Node.js with pnpm and the
[Wails](https://wails.io) CLI:

```bash
corepack enable pnpm
go install github.com/wailsapp/wails/v2/cmd/wails@latest
pnpm install
pnpm dev        # desktop app with hot reload
wails build     # app bundle in build/bin
```

Run `pnpm test` for the test suites. See [CONTRIBUTING.md](../CONTRIBUTING.md) before opening a pull request.

## The window

| Area | What it does |
| --- | --- |
| Top bar | Project tabs, export, dialect, theme, account and settings |
| Left panel | SQL or DBML editor, with the schema checks list at the bottom |
| Canvas | The diagram, with the dock: add table, undo/redo, zoom, fit, labels, minimap, history, checks |
| Right panel | Schema overview, or the inspector for the selected table |
| Status bar | Save state, counts, dialect |

Both side panels collapse (⌘B for the editor, ⌥⌘B for the inspector) when you want more room for the diagram.

## Writing SQL or DBML

Pick **SQL** or **DBML** above the editor. Type or paste, and the diagram follows after a short pause.

- Tables, primary keys, `UNIQUE`, `NOT NULL`, defaults, foreign keys (`REFERENCES` or `FOREIGN KEY`), indexes, enums
  and comments are understood.
- If the text cannot be parsed, the error is underlined and the diagram keeps its last good state.
- Table positions are kept by name, so editing the text never shuffles your layout.
- The dialect selector in the top bar (PostgreSQL, MySQL, SQLite) sets the SQL that is generated and converts column types.

## Editing on the canvas

- **Select** a table to open it in the inspector. **Hover** it to highlight its relations.
- **Add a table** with the **Table** button in the dock, or **Add table** in the schema panel.
- In the inspector: rename the table, pick a color and edit its columns. Double-click a column name to rename it,
  click its type to change it, drag to reorder, and expand a column for its default, note, *not null* and *auto increment*.
- **Create a relation** by dragging from the dot next to a column onto another table. Drop on a column to reference it;
  drop on the card elsewhere to create a new column. A dialog lets you confirm the columns and cardinality.
- **Edit or delete a relation** by clicking its line.
- For a **many-to-many** relation, choose *Create junction table* to replace it with a table and two one-to-many relations.

## Schema checks

Checks run on every change, offline. They appear underlined in the editor, as a badge on the table card, and in
the **Schema checks** list (bottom of the editor, and in the overview).

Severity is *error* (the SQL will not work), *warning* (likely a problem) or *info* (worth a look). Checks with a
light bulb have a quick fix: hover to see what it does, click to apply. In the editor, hover the underline and use the
button in the tooltip. Quick fixes are normal edits, so ⌘Z reverts them.

The full list of checks is in [Features](FEATURES.md#schema-checks-and-quick-fixes).

## Undo, redo and history

**Undo and redo** cover every change to the model: ⌘Z, ⇧⌘Z (or Ctrl+Y), or the arrows in the dock. Hover them to
see which change is next. While the cursor is in the code editor or a text field, ⌘Z undoes text in that field instead.

**History** (clock icon in the dock) lists saved versions of the project, newest first. Each one shows who made it,
when, and the actions it contains. Select a version to see its diff against the previous one, in SQL or DBML, and
press **Restore** to go back to it. Restoring adds a new version, so you can always return.

## Export

Use **Export** in the top bar:

- **Copy** SQL or DBML to the clipboard, or **save** a `.sql` or `.dbml` file. SQL uses the current dialect.
- **PNG image** exports the whole diagram. Choose relation labels, column names, a canvas-colored or transparent
  background and the resolution (1x, 2x, 3x). Very large diagrams are scaled down to fit the maximum image size.

## Settings and language

Open settings with ⌘, (Ctrl+, on Windows and Linux) or from the avatar menu.

- **Preferences:** language, theme, relation labels (on hover or always), default dialect for new projects, cloud
  server address.
- **Account:** your name (shown on the avatar and in history), and signing in or out of cloud sync.

Languages: English, Português (Brasil), Español, Français, Deutsch, Italiano, 日本語 and 简体中文. *System* follows the
operating system language and falls back to English.

## Keyboard shortcuts

On Windows and Linux, use Ctrl instead of ⌘ and Alt instead of ⌥.

| Shortcut | Action |
| --- | --- |
| ⌘Z | Undo |
| ⇧⌘Z or Ctrl+Y | Redo |
| ⌘B | Show or hide the editor |
| ⌥⌘B | Show or hide the inspector |
| ⌘, | Settings |
| Enter / Esc | Confirm or cancel a rename |

## Cloud sync

Sync is optional. Signed out, nothing leaves your machine.

When you sign in (avatar → Settings → Account), each project and its history are copied to a Sketchema server and kept
in sync between your devices. The newest edit wins, and deletions sync too. The desktop app talks to
`http://localhost:8080` unless you change **Cloud server** in Preferences.

To run your own server:

```bash
pnpm --dir frontend build            # the server embeds frontend/dist
go run ./cmd/sketchema-server        # http://localhost:8080, also serves the web app
```

Or with Docker:

```bash
docker build -t sketchema .
docker run -p 8080:8080 -v sketchema-data:/data sketchema
```

| Variable | Default | Meaning |
| --- | --- | --- |
| `SKETCHEMA_ADDR` | `:8080` | Listen address |
| `SKETCHEMA_DB` | `data/sketchema.db` | SQLite database file |
| `SKETCHEMA_ALLOWED_ORIGINS` | | Extra CORS origins, comma separated |
| `SKETCHEMA_TRUST_PROXY` | | `1` to read the client IP from `X-Forwarded-For` |

Put the server behind HTTPS in production: tokens are sent as `Authorization: Bearer` headers.

## Where your data lives

The desktop app keeps projects, autosaves and history in one SQLite file:

| OS | Path |
| --- | --- |
| macOS | `~/Library/Application Support/Sketchema/sketchema.db` |
| Windows | `%AppData%\Sketchema\sketchema.db` |
| Linux | `~/.config/Sketchema/sketchema.db` |

Back it up by copying the file while the app is closed. The web version keeps its data in the browser, or on the
server when signed in.
