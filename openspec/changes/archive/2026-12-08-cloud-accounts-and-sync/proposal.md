## Why

Fifth review of the preview: switching project tabs flashed the screen instead of showing that the next
project was loading, and the tabs looked plain. Sketchema also needs an optional account: people start
signed out with everything saved locally, and signing in keeps their projects in the cloud and on their
other devices. The same code must later run on the web, served by a Go server.

## What Changes

- Switching or reopening a project shows a loading state over the whole workspace and the canvas until the
  new diagram is framed; tabs are taller, show a per-project color dot (a spinner while loading), and a
  tooltip with the last edit.
- Avatar button at the right of the top bar: a menu with the account, sync status, Profile, Settings
  (⌘, / Ctrl+,), Sync now and Sign in / Sign out.
- Settings modal with a sidebar: Profile (name, email, member since), Preferences (theme, relation labels,
  default dialect, cloud server URL on desktop), Account (sign in / create account; session, sync status,
  sign out), Projects & data (projects on this device and in the cloud, last change, where data is saved,
  project list) and About.
- Store (`internal/store`, shared by desktop and server): projects have an owner (`""` locally) and
  deletion tombstones; `Put` is the sync upsert where the newest `updatedAt` wins; users and sessions
  tables; fixed-width timestamps (migration v3 pads older ones).
- `internal/auth`: email and password (bcrypt), opaque `sks_` bearer tokens stored as SHA-256 hashes,
  90-day sessions.
- `internal/server` and `cmd/sketchema-server`: JSON API (`/api/auth/*`, `/api/me`, `/api/projects`),
  CORS allowlist for the desktop app, auth rate limit, security headers, and the embedded web build with
  SPA fallback. `Dockerfile` for the web deploy.
- Frontend sync: pushes a project shortly after it is saved, full sync every two minutes, on focus and
  when back online; a 401 signs out locally.

## Capabilities

### New Capabilities
- `cloud-sync`: optional accounts, cloud copies of projects and sync between devices.

### Modified Capabilities
- `app-shell`: avatar menu and settings modal.
- `project-persistence`: loading state when switching projects, tab look, deletions kept as tombstones.

## Impact

- New Go packages `internal/auth`, `internal/server`, binary `cmd/sketchema-server`; `frontend/embed.go`
  shares the web build between the desktop app and the server.
- Database migrations v2 (owners, tombstones, users, sessions) and v3 (timestamp width). Existing local
  projects are kept.
- CI runs the Go tests and builds the server.
