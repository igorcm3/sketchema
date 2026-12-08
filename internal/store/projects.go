package store

import (
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
)

// LocalOwner owns every project in the desktop app's own database.
const LocalOwner = ""

// ProjectMeta is a project without its schema model, for listings and tabs.
type ProjectMeta struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	CreatedAt string `json:"createdAt"`
	UpdatedAt string `json:"updatedAt"`
	// DeletedAt is set on tombstones, kept so deletions reach other devices.
	DeletedAt string `json:"deletedAt,omitempty"`
}

// Project is a project with its schema model serialized as JSON.
type Project struct {
	ProjectMeta
	Model string `json:"model"`
}

// ConflictError is returned by Put when the stored copy is newer than the incoming one.
type ConflictError struct {
	Current Project
}

func (e *ConflictError) Error() string {
	return fmt.Sprintf("project %s changed at %s, after this copy", e.Current.ID, e.Current.UpdatedAt)
}

// Projects is the project collection of one owner.
type Projects struct {
	db    *sql.DB
	owner string
}

// Projects returns the projects owned by owner (LocalOwner on the desktop, a user id on the server).
func (s *Store) Projects(owner string) *Projects { return &Projects{db: s.db, owner: owner} }

const metaCols = `id, name, created_at, updated_at, deleted_at`

func scanMetas(rows *sql.Rows) ([]ProjectMeta, error) {
	defer rows.Close()
	out := []ProjectMeta{}
	for rows.Next() {
		var p ProjectMeta
		if err := rows.Scan(&p.ID, &p.Name, &p.CreatedAt, &p.UpdatedAt, &p.DeletedAt); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// List returns live projects, most recently updated first.
func (r *Projects) List() ([]ProjectMeta, error) {
	rows, err := r.db.Query(`SELECT `+metaCols+` FROM projects WHERE owner_id = ? AND deleted_at = '' ORDER BY updated_at DESC`, r.owner)
	if err != nil {
		return nil, err
	}
	return scanMetas(rows)
}

// ListAll returns live projects and tombstones, for sync.
func (r *Projects) ListAll() ([]ProjectMeta, error) {
	rows, err := r.db.Query(`SELECT `+metaCols+` FROM projects WHERE owner_id = ? ORDER BY updated_at DESC`, r.owner)
	if err != nil {
		return nil, err
	}
	return scanMetas(rows)
}

func (r *Projects) get(q interface {
	QueryRow(string, ...any) *sql.Row
}, id string) (Project, error) {
	var p Project
	err := q.QueryRow(`SELECT `+metaCols+`, model FROM projects WHERE id = ? AND owner_id = ?`, id, r.owner).
		Scan(&p.ID, &p.Name, &p.CreatedAt, &p.UpdatedAt, &p.DeletedAt, &p.Model)
	if errors.Is(err, sql.ErrNoRows) {
		return p, ErrNotFound
	}
	return p, err
}

// Get returns a live project with its model.
func (r *Projects) Get(id string) (Project, error) {
	p, err := r.get(r.db, id)
	if err == nil && p.DeletedAt != "" {
		return Project{}, ErrNotFound
	}
	return p, err
}

// Create stores a new project with a random UUID (also its future share id).
func (r *Projects) Create(name, model string) (ProjectMeta, error) {
	name, err := cleanName(name)
	if err != nil {
		return ProjectMeta{}, err
	}
	if err := checkModel(model); err != nil {
		return ProjectMeta{}, err
	}
	ts := now()
	p := ProjectMeta{ID: uuid.NewString(), Name: name, CreatedAt: ts, UpdatedAt: ts}
	_, err = r.db.Exec(`INSERT INTO projects (id, owner_id, name, model, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
		p.ID, r.owner, p.Name, model, p.CreatedAt, p.UpdatedAt)
	return p, err
}

func (r *Projects) exec1(query string, args ...any) error {
	res, err := r.db.Exec(query, args...)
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

// Rename changes a project's name.
func (r *Projects) Rename(id, name string) error {
	name, err := cleanName(name)
	if err != nil {
		return err
	}
	return r.exec1(`UPDATE projects SET name = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND deleted_at = ''`, name, now(), id, r.owner)
}

// SaveModel replaces a project's schema model.
func (r *Projects) SaveModel(id, model string) error {
	if err := checkModel(model); err != nil {
		return err
	}
	return r.exec1(`UPDATE projects SET model = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND deleted_at = ''`, model, now(), id, r.owner)
}

// Delete turns a project into a tombstone: its model is dropped, its id is
// kept so other devices learn about the deletion.
func (r *Projects) Delete(id string) error {
	ts := now()
	if err := r.exec1(`UPDATE projects SET model = '{}', deleted_at = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND deleted_at = ''`, ts, ts, id, r.owner); err != nil {
		return err
	}
	_, err := r.db.Exec(`DELETE FROM project_versions WHERE project_id = ?`, id)
	return err
}

func parseTime(s string) (time.Time, error) {
	t, err := time.Parse(time.RFC3339Nano, s)
	if err != nil {
		return t, invalid(fmt.Sprintf("invalid timestamp %q", s))
	}
	return t, nil
}

// Put stores a copy of a project made on another device, keeping its
// timestamps. The newer copy wins: an older one returns *ConflictError with
// the stored project; the same version is a no-op. A project id that belongs
// to another owner is reported as ErrNotFound.
func (r *Projects) Put(p Project) (ProjectMeta, error) {
	if _, err := uuid.Parse(p.ID); err != nil {
		return ProjectMeta{}, invalid("project id must be a UUID")
	}
	in, err := parseTime(p.UpdatedAt)
	if err != nil {
		return ProjectMeta{}, err
	}
	if _, err := parseTime(p.CreatedAt); err != nil {
		return ProjectMeta{}, err
	}
	if p.DeletedAt != "" {
		d, err := parseTime(p.DeletedAt)
		if err != nil {
			return ProjectMeta{}, err
		}
		p.DeletedAt = formatTime(d)
		p.Model = "{}"
	} else if err := checkModel(p.Model); err != nil {
		return ProjectMeta{}, err
	}
	if p.Name, err = cleanName(p.Name); err != nil {
		return ProjectMeta{}, err
	}
	p.UpdatedAt = formatTime(in)

	tx, err := r.db.Begin()
	if err != nil {
		return ProjectMeta{}, err
	}
	defer tx.Rollback()

	var owner string
	err = tx.QueryRow(`SELECT owner_id FROM projects WHERE id = ?`, p.ID).Scan(&owner)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		if _, err := tx.Exec(`INSERT INTO projects (id, owner_id, name, model, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
			p.ID, r.owner, p.Name, p.Model, p.CreatedAt, p.UpdatedAt, p.DeletedAt); err != nil {
			return ProjectMeta{}, err
		}
	case err != nil:
		return ProjectMeta{}, err
	case owner != r.owner:
		return ProjectMeta{}, ErrNotFound
	default:
		cur, err := r.get(tx, p.ID)
		if err != nil {
			return ProjectMeta{}, err
		}
		stored, err := parseTime(cur.UpdatedAt)
		if err != nil {
			return ProjectMeta{}, err
		}
		if stored.Equal(in) {
			return cur.ProjectMeta, tx.Commit()
		}
		if stored.After(in) {
			return ProjectMeta{}, &ConflictError{Current: cur}
		}
		if _, err := tx.Exec(`UPDATE projects SET name = ?, model = ?, updated_at = ?, deleted_at = ? WHERE id = ?`,
			p.Name, p.Model, p.UpdatedAt, p.DeletedAt, p.ID); err != nil {
			return ProjectMeta{}, err
		}
		if p.DeletedAt != "" {
			if _, err := tx.Exec(`DELETE FROM project_versions WHERE project_id = ?`, p.ID); err != nil {
				return ProjectMeta{}, err
			}
		}
	}
	return p.ProjectMeta, tx.Commit()
}
