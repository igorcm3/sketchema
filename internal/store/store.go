// Package store persists Sketchema data in SQLite. The same code backs the
// desktop app (one local file, projects owned by LocalOwner) and the web
// server (one shared file, projects owned by user ids, plus users and sessions).
package store

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "modernc.org/sqlite" // pure Go driver: no CGO, easy cross-compilation
)

// ErrNotFound is returned when a record does not exist (or belongs to someone else).
var ErrNotFound = errors.New("not found")

// InvalidError reports input the store refuses (bad name, model, id or timestamp).
type InvalidError struct{ Msg string }

func (e *InvalidError) Error() string { return e.Msg }

func invalid(msg string) error { return &InvalidError{msg} }

// Workspace is the set of open project tabs and the active one.
type Workspace struct {
	OpenIDs  []string `json:"openIds"`
	ActiveID string   `json:"activeId"`
}

// Store wraps the SQLite database.
type Store struct {
	db *sql.DB
}

var migrations = []string{
	// v1: local projects and key/value settings
	`CREATE TABLE projects (
		id         TEXT PRIMARY KEY,
		name       TEXT NOT NULL,
		model      TEXT NOT NULL,
		created_at TEXT NOT NULL,
		updated_at TEXT NOT NULL
	);
	CREATE TABLE kv (
		key   TEXT PRIMARY KEY,
		value TEXT NOT NULL
	);`,
	// v2: owners and tombstones (for sync), users and sessions (for the server)
	`ALTER TABLE projects ADD COLUMN owner_id TEXT NOT NULL DEFAULT '';
	ALTER TABLE projects ADD COLUMN deleted_at TEXT NOT NULL DEFAULT '';
	CREATE INDEX projects_owner_updated ON projects (owner_id, updated_at);
	CREATE TABLE users (
		id            TEXT PRIMARY KEY,
		email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
		name          TEXT NOT NULL,
		password_hash TEXT NOT NULL,
		created_at    TEXT NOT NULL,
		updated_at    TEXT NOT NULL
	);
	CREATE TABLE sessions (
		token_hash TEXT PRIMARY KEY,
		user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
		user_agent TEXT NOT NULL DEFAULT '',
		created_at TEXT NOT NULL,
		expires_at TEXT NOT NULL
	);
	CREATE INDEX sessions_user ON sessions (user_id);`,
	// v3: pad timestamps written by v1 (RFC 3339, variable fraction) to the fixed width, so they sort as text
	`UPDATE projects SET
	created_at = CASE
		WHEN length(created_at) = 30 OR created_at NOT LIKE '%Z' THEN created_at
		WHEN instr(created_at, '.') = 0 THEN substr(created_at, 1, 19) || '.000000000Z'
		ELSE substr(created_at, 1, 20) || substr(substr(created_at, 21, length(created_at) - 21) || '000000000', 1, 9) || 'Z'
	END,
	updated_at = CASE
		WHEN length(updated_at) = 30 OR updated_at NOT LIKE '%Z' THEN updated_at
		WHEN instr(updated_at, '.') = 0 THEN substr(updated_at, 1, 19) || '.000000000Z'
		ELSE substr(updated_at, 1, 20) || substr(substr(updated_at, 21, length(updated_at) - 21) || '000000000', 1, 9) || 'Z'
	END;`,
	// v4: versions of each project for the audit timeline
	`CREATE TABLE project_versions (
		id         TEXT PRIMARY KEY,
		project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
		created_at TEXT NOT NULL,
		updated_at TEXT NOT NULL,
		author     TEXT NOT NULL DEFAULT '',
		actions    TEXT NOT NULL DEFAULT '[]',
		sql        TEXT NOT NULL DEFAULT '',
		dbml       TEXT NOT NULL DEFAULT '',
		model      TEXT NOT NULL
	);
	CREATE INDEX project_versions_project ON project_versions (project_id, created_at);`,
}

// DefaultPath returns the database path inside the user's config directory,
// e.g. ~/Library/Application Support/Sketchema/sketchema.db on macOS.
func DefaultPath() (string, error) {
	dir, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "Sketchema", "sketchema.db"), nil
}

// Open opens (creating if needed) the database at path and applies migrations.
func Open(path string) (*Store, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, fmt.Errorf("create data dir: %w", err)
	}
	dsn := "file:" + path + "?_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)&_pragma=foreign_keys(1)"
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1) // single writer; avoids SQLITE_BUSY between goroutines
	s := &Store{db: db}
	if err := s.migrate(); err != nil {
		db.Close()
		return nil, err
	}
	return s, nil
}

// Close closes the database.
func (s *Store) Close() error { return s.db.Close() }

func (s *Store) migrate() error {
	var version int
	if err := s.db.QueryRow(`PRAGMA user_version`).Scan(&version); err != nil {
		return err
	}
	for v := version; v < len(migrations); v++ {
		tx, err := s.db.Begin()
		if err != nil {
			return err
		}
		if _, err := tx.Exec(migrations[v]); err != nil {
			tx.Rollback()
			return fmt.Errorf("migration %d: %w", v+1, err)
		}
		if _, err := tx.Exec(fmt.Sprintf(`PRAGMA user_version = %d`, v+1)); err != nil {
			tx.Rollback()
			return err
		}
		if err := tx.Commit(); err != nil {
			return err
		}
	}
	return nil
}

func now() string { return formatTime(time.Now()) }

// timeLayout is RFC 3339 with a fixed-width fraction, so stored timestamps sort as text.
const timeLayout = "2006-01-02T15:04:05.000000000Z07:00"

func formatTime(t time.Time) string { return t.UTC().Format(timeLayout) }

func cleanName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", invalid("project name cannot be empty")
	}
	if len([]rune(name)) > 120 {
		return "", invalid("project name is too long (max 120 characters)")
	}
	return name, nil
}

func checkModel(model string) error {
	if !json.Valid([]byte(model)) {
		return invalid("model is not valid JSON")
	}
	return nil
}

const workspaceKey = "workspace"

// GetWorkspace returns the open tabs; empty when never saved.
func (s *Store) GetWorkspace() (Workspace, error) {
	ws := Workspace{OpenIDs: []string{}}
	raw, err := s.GetSetting(workspaceKey)
	if err != nil || raw == "" {
		return ws, err
	}
	if err := json.Unmarshal([]byte(raw), &ws); err != nil {
		return Workspace{OpenIDs: []string{}}, nil // corrupt value: start clean
	}
	if ws.OpenIDs == nil {
		ws.OpenIDs = []string{}
	}
	return ws, nil
}

// SetWorkspace saves the open tabs.
func (s *Store) SetWorkspace(ws Workspace) error {
	if ws.OpenIDs == nil {
		ws.OpenIDs = []string{}
	}
	raw, err := json.Marshal(ws)
	if err != nil {
		return err
	}
	return s.SetSetting(workspaceKey, string(raw))
}

// GetSetting returns a stored value, or "" when unset.
func (s *Store) GetSetting(key string) (string, error) {
	var v string
	err := s.db.QueryRow(`SELECT value FROM kv WHERE key = ?`, key).Scan(&v)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	return v, err
}

// SetSetting stores a value; an empty value removes the key.
func (s *Store) SetSetting(key, value string) error {
	if value == "" {
		_, err := s.db.Exec(`DELETE FROM kv WHERE key = ?`, key)
		return err
	}
	_, err := s.db.Exec(`INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, key, value)
	return err
}
