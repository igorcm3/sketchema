package store

import (
	"database/sql"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
)

// ErrEmailTaken is returned when an account with the email already exists.
var ErrEmailTaken = errors.New("an account with this email already exists")

// User is a cloud account (server only).
type User struct {
	ID        string `json:"id"`
	Email     string `json:"email"`
	Name      string `json:"name"`
	CreatedAt string `json:"createdAt"`
	UpdatedAt string `json:"updatedAt"`
}

const userCols = `id, email, name, created_at, updated_at`

func scanUser(row *sql.Row, extra ...any) (User, error) {
	var u User
	err := row.Scan(append([]any{&u.ID, &u.Email, &u.Name, &u.CreatedAt, &u.UpdatedAt}, extra...)...)
	if errors.Is(err, sql.ErrNoRows) {
		return u, ErrNotFound
	}
	return u, err
}

// CreateUser stores a new account. The email must already be normalized.
func (s *Store) CreateUser(email, name, passwordHash string) (User, error) {
	ts := now()
	u := User{ID: uuid.NewString(), Email: email, Name: name, CreatedAt: ts, UpdatedAt: ts}
	_, err := s.db.Exec(`INSERT INTO users (id, email, name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
		u.ID, u.Email, u.Name, passwordHash, u.CreatedAt, u.UpdatedAt)
	if err != nil && strings.Contains(err.Error(), "UNIQUE constraint failed") {
		return User{}, ErrEmailTaken
	}
	return u, err
}

// UserByEmail returns an account and its password hash.
func (s *Store) UserByEmail(email string) (User, string, error) {
	var hash string
	u, err := scanUser(s.db.QueryRow(`SELECT `+userCols+`, password_hash FROM users WHERE email = ?`, email), &hash)
	return u, hash, err
}

// UserByID returns an account.
func (s *Store) UserByID(id string) (User, error) {
	return scanUser(s.db.QueryRow(`SELECT `+userCols+` FROM users WHERE id = ?`, id))
}

// UpdateUserName changes the display name.
func (s *Store) UpdateUserName(id, name string) (User, error) {
	if _, err := s.db.Exec(`UPDATE users SET name = ?, updated_at = ? WHERE id = ?`, name, now(), id); err != nil {
		return User{}, err
	}
	return s.UserByID(id)
}

// CreateSession stores the hash of a new session token.
func (s *Store) CreateSession(tokenHash, userID, userAgent string, expires time.Time) error {
	_, err := s.db.Exec(`INSERT INTO sessions (token_hash, user_id, user_agent, created_at, expires_at) VALUES (?, ?, ?, ?, ?)`,
		tokenHash, userID, userAgent, now(), formatTime(expires))
	return err
}

// SessionUser returns the account of an unexpired session.
func (s *Store) SessionUser(tokenHash string, at time.Time) (User, error) {
	return scanUser(s.db.QueryRow(`SELECT u.id, u.email, u.name, u.created_at, u.updated_at
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.token_hash = ? AND s.expires_at > ?`, tokenHash, formatTime(at)))
}

// DeleteSession ends a session.
func (s *Store) DeleteSession(tokenHash string) error {
	_, err := s.db.Exec(`DELETE FROM sessions WHERE token_hash = ?`, tokenHash)
	return err
}

// DeleteExpiredSessions removes sessions that ended before at.
func (s *Store) DeleteExpiredSessions(at time.Time) (int64, error) {
	res, err := s.db.Exec(`DELETE FROM sessions WHERE expires_at <= ?`, formatTime(at))
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}
