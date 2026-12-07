// Package store persists Sketchema projects in a local SQLite database (offline-first).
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

	"github.com/google/uuid"
	_ "modernc.org/sqlite" // pure Go driver: no CGO, easy cross-compilation
)

// ErrNotFound is returned when a project id does not exist.
var ErrNotFound = errors.New("project not found")

// ProjectMeta is a project without its schema model, for listings and tabs.
type ProjectMeta struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	CreatedAt string `json:"createdAt"`
	UpdatedAt string `json:"updatedAt"`
}

// Project is a project with its schema model serialized as JSON.
type Project struct {
	ProjectMeta
	Model string `json:"model"`
}

// Workspace is the set of open project tabs and the active one.
type Workspace struct {
	OpenIDs  []string `json:"openIds"`
	ActiveID string   `json:"activeId"`
}

// Store wraps the SQLite database.
type Store struct {
	db *sql.DB
}

const schemaVersion = 1

var migrations = []string{
	// v1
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
	for v := version; v < schemaVersion; v++ {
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

func now() string { return time.Now().UTC().Format(time.RFC3339Nano) }

func cleanName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", errors.New("project name cannot be empty")
	}
	if len([]rune(name)) > 120 {
		return "", errors.New("project name is too long (max 120 characters)")
	}
	return name, nil
}

func checkModel(model string) error {
	if !json.Valid([]byte(model)) {
		return errors.New("model is not valid JSON")
	}
	return nil
}

// ListProjects returns all projects, most recently updated first.
func (s *Store) ListProjects() ([]ProjectMeta, error) {
	rows, err := s.db.Query(`SELECT id, name, created_at, updated_at FROM projects ORDER BY updated_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []ProjectMeta{}
	for rows.Next() {
		var p ProjectMeta
		if err := rows.Scan(&p.ID, &p.Name, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// GetProject returns a project with its model.
func (s *Store) GetProject(id string) (Project, error) {
	var p Project
	err := s.db.QueryRow(`SELECT id, name, model, created_at, updated_at FROM projects WHERE id = ?`, id).
		Scan(&p.ID, &p.Name, &p.Model, &p.CreatedAt, &p.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return p, ErrNotFound
	}
	return p, err
}

// CreateProject stores a new project with a random UUID (also its future share id).
func (s *Store) CreateProject(name, model string) (ProjectMeta, error) {
	name, err := cleanName(name)
	if err != nil {
		return ProjectMeta{}, err
	}
	if err := checkModel(model); err != nil {
		return ProjectMeta{}, err
	}
	ts := now()
	p := ProjectMeta{ID: uuid.NewString(), Name: name, CreatedAt: ts, UpdatedAt: ts}
	_, err = s.db.Exec(`INSERT INTO projects (id, name, model, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
		p.ID, p.Name, model, p.CreatedAt, p.UpdatedAt)
	return p, err
}

func (s *Store) exec1(query string, args ...any) error {
	res, err := s.db.Exec(query, args...)
	if err != nil {
		return err
	}
	n, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return ErrNotFound
	}
	return nil
}

// RenameProject changes a project's name.
func (s *Store) RenameProject(id, name string) error {
	name, err := cleanName(name)
	if err != nil {
		return err
	}
	return s.exec1(`UPDATE projects SET name = ?, updated_at = ? WHERE id = ?`, name, now(), id)
}

// SaveModel replaces a project's schema model.
func (s *Store) SaveModel(id, model string) error {
	if err := checkModel(model); err != nil {
		return err
	}
	return s.exec1(`UPDATE projects SET model = ?, updated_at = ? WHERE id = ?`, model, now(), id)
}

// DeleteProject removes a project permanently.
func (s *Store) DeleteProject(id string) error {
	return s.exec1(`DELETE FROM projects WHERE id = ?`, id)
}

const workspaceKey = "workspace"

// GetWorkspace returns the open tabs; empty when never saved.
func (s *Store) GetWorkspace() (Workspace, error) {
	ws := Workspace{OpenIDs: []string{}}
	var raw string
	err := s.db.QueryRow(`SELECT value FROM kv WHERE key = ?`, workspaceKey).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return ws, nil
	}
	if err != nil {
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
	_, err = s.db.Exec(`INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
		workspaceKey, string(raw))
	return err
}
