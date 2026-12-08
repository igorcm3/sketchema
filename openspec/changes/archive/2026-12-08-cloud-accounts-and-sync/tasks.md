## 1. Store, auth and server

- [x] 1.1 Store migrations v2 (owners, tombstones, users, sessions) and v3 (fixed-width timestamps); `Put` newest-wins upsert; tests
- [x] 1.2 `internal/auth`: register, login, token sessions, logout, profile; tests
- [x] 1.3 `internal/server`: API, CORS, rate limit, security headers, SPA; tests
- [x] 1.4 `cmd/sketchema-server`, shared `frontend.Assets()`, Dockerfile

## 2. Frontend

- [x] 2.1 Project switch loading overlay held until the canvas is framed
- [x] 2.2 Tab redesign (color dot, spinner, tooltip)
- [x] 2.3 Account store, API client and sync (push after save, periodic, focus, online)
- [x] 2.4 Avatar menu and settings modal (Profile, Preferences, Account, Projects & data, About), ⌘,

## 3. Checks

- [x] 3.1 Go tests, typecheck, lint, builds; CI runs Go tests and builds the server
- [x] 3.2 Browser: sign up, sync both ways, remote delete, sign out; desktop build migrates an existing database
