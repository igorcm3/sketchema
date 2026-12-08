package store

import (
	"database/sql"
	"encoding/json"
	"errors"

	"github.com/google/uuid"
)

// MaxVersions is how many versions are kept per project; older ones are pruned.
const MaxVersions = 500

// Version is a saved state of a project for the audit timeline: who changed
// it, what they did, and the SQL and DBML it generated at that point.
type Version struct {
	ID        string `json:"id"`
	ProjectID string `json:"projectId"`
	CreatedAt string `json:"createdAt"`
	// UpdatedAt moves when quick successive edits are merged into this version.
	UpdatedAt string `json:"updatedAt"`
	Author    string `json:"author"`
	// Actions is a JSON array of {kind, params} describing the edits.
	Actions string `json:"actions"`
	SQL     string `json:"sql,omitempty"`
	DBML    string `json:"dbml,omitempty"`
	// Model is the schema model JSON, omitted from listings.
	Model string `json:"model,omitempty"`
}

// owns reports whether the live project belongs to this owner.
func (r *Projects) owns(q interface {
	QueryRow(string, ...any) *sql.Row
}, projectID string) error {
	var n int
	err := q.QueryRow(`SELECT 1 FROM projects WHERE id = ? AND owner_id = ? AND deleted_at = ''`, projectID, r.owner).Scan(&n)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	}
	return err
}

// Versions lists a project's versions, newest first, without SQL, DBML or model.
func (r *Projects) Versions(projectID string) ([]Version, error) {
	if err := r.owns(r.db, projectID); err != nil {
		return nil, err
	}
	rows, err := r.db.Query(`SELECT id, project_id, created_at, updated_at, author, actions FROM project_versions
		WHERE project_id = ? ORDER BY created_at DESC LIMIT ?`, projectID, MaxVersions)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Version{}
	for rows.Next() {
		var v Version
		if err := rows.Scan(&v.ID, &v.ProjectID, &v.CreatedAt, &v.UpdatedAt, &v.Author, &v.Actions); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

// Version returns one version in full.
func (r *Projects) Version(projectID, id string) (Version, error) {
	if err := r.owns(r.db, projectID); err != nil {
		return Version{}, err
	}
	var v Version
	err := r.db.QueryRow(`SELECT id, project_id, created_at, updated_at, author, actions, sql, dbml, model FROM project_versions
		WHERE id = ? AND project_id = ?`, id, projectID).
		Scan(&v.ID, &v.ProjectID, &v.CreatedAt, &v.UpdatedAt, &v.Author, &v.Actions, &v.SQL, &v.DBML, &v.Model)
	if errors.Is(err, sql.ErrNoRows) {
		return Version{}, ErrNotFound
	}
	return v, err
}

// PutVersion stores a version, or updates it when the incoming copy is newer
// (merged edits). Older copies are ignored. Keeps the newest MaxVersions.
func (r *Projects) PutVersion(v Version) error {
	if _, err := uuid.Parse(v.ID); err != nil {
		return invalid("version id must be a UUID")
	}
	created, err := parseTime(v.CreatedAt)
	if err != nil {
		return err
	}
	updated, err := parseTime(v.UpdatedAt)
	if err != nil {
		return err
	}
	if len(v.Author) > 120 {
		v.Author = v.Author[:120]
	}
	var actions []map[string]any
	if json.Unmarshal([]byte(v.Actions), &actions) != nil {
		return invalid("actions must be a JSON array")
	}
	if err := checkModel(v.Model); err != nil {
		return err
	}
	if len(v.SQL)+len(v.DBML) > 8<<20 {
		return invalid("version is too large")
	}
	v.CreatedAt, v.UpdatedAt = formatTime(created), formatTime(updated)

	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := r.owns(tx, v.ProjectID); err != nil {
		return err
	}
	var project, stored string
	err = tx.QueryRow(`SELECT project_id, updated_at FROM project_versions WHERE id = ?`, v.ID).Scan(&project, &stored)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		if _, err := tx.Exec(`INSERT INTO project_versions (id, project_id, created_at, updated_at, author, actions, sql, dbml, model)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, v.ID, v.ProjectID, v.CreatedAt, v.UpdatedAt, v.Author, v.Actions, v.SQL, v.DBML, v.Model); err != nil {
			return err
		}
	case err != nil:
		return err
	case project != v.ProjectID:
		return ErrNotFound
	case stored >= v.UpdatedAt:
		return tx.Commit() // same or newer copy already here
	default:
		if _, err := tx.Exec(`UPDATE project_versions SET updated_at = ?, author = ?, actions = ?, sql = ?, dbml = ?, model = ? WHERE id = ?`,
			v.UpdatedAt, v.Author, v.Actions, v.SQL, v.DBML, v.Model, v.ID); err != nil {
			return err
		}
	}
	if _, err := tx.Exec(`DELETE FROM project_versions WHERE project_id = ? AND id NOT IN (
		SELECT id FROM project_versions WHERE project_id = ? ORDER BY created_at DESC LIMIT ?)`, v.ProjectID, v.ProjectID, MaxVersions); err != nil {
		return err
	}
	return tx.Commit()
}
