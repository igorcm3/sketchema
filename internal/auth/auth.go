// Package auth handles cloud accounts: registration, password login and
// bearer session tokens. Only a SHA-256 hash of each token is stored.
package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"golang.org/x/crypto/bcrypt"

	"sketchema/internal/store"
)

var (
	// ErrInvalidCredentials is returned for a wrong email or password (never saying which).
	ErrInvalidCredentials = errors.New("wrong email or password")
	// ErrUnauthorized is returned for a missing, unknown or expired token.
	ErrUnauthorized = errors.New("sign in again")
)

// InputError is a problem with what the user typed.
type InputError struct{ Msg string }

func (e *InputError) Error() string { return e.Msg }

// BcryptCost is the password hashing cost; tests lower it.
var BcryptCost = 12

// TokenTTL is how long a session lasts.
const TokenTTL = 90 * 24 * time.Hour

// Session is what a client keeps after signing in.
type Session struct {
	Token     string     `json:"token"`
	ExpiresAt string     `json:"expiresAt"`
	User      store.User `json:"user"`
}

// Service implements accounts on top of the store.
type Service struct {
	store *store.Store
	now   func() time.Time
	dummy []byte
}

// New returns the account service.
func New(s *store.Store) *Service {
	// A hash to compare against when the email is unknown, so timing does not reveal accounts.
	dummy, _ := bcrypt.GenerateFromPassword([]byte("sketchema-dummy-password"), BcryptCost)
	return &Service{store: s, now: time.Now, dummy: dummy}
}

// NormalizeEmail trims and lowercases an email and checks its shape.
func NormalizeEmail(email string) (string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	a, err := mail.ParseAddress(email)
	if err != nil || a.Address != email || len(email) > 254 {
		return "", &InputError{"Enter a valid email address"}
	}
	return email, nil
}

// CleanName trims a display name and checks its length.
func CleanName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", &InputError{"Enter your name"}
	}
	if utf8.RuneCountInString(name) > 80 {
		return "", &InputError{"Names are at most 80 characters"}
	}
	return name, nil
}

func checkPassword(pw string) error {
	if utf8.RuneCountInString(pw) < 8 {
		return &InputError{"Passwords need at least 8 characters"}
	}
	if len(pw) > 72 { // bcrypt only reads the first 72 bytes
		return &InputError{"Passwords are at most 72 bytes"}
	}
	return nil
}

// Register creates an account and signs it in. An empty name defaults to the email's local part.
func (a *Service) Register(email, password, name, userAgent string) (Session, error) {
	email, err := NormalizeEmail(email)
	if err != nil {
		return Session{}, err
	}
	if strings.TrimSpace(name) == "" {
		name = email[:strings.IndexByte(email, '@')]
	}
	if name, err = CleanName(name); err != nil {
		return Session{}, err
	}
	if err := checkPassword(password); err != nil {
		return Session{}, err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), BcryptCost)
	if err != nil {
		return Session{}, err
	}
	u, err := a.store.CreateUser(email, name, string(hash))
	if errors.Is(err, store.ErrEmailTaken) {
		return Session{}, &InputError{err.Error()}
	}
	if err != nil {
		return Session{}, err
	}
	return a.newSession(u, userAgent)
}

// Login checks a password and starts a session.
func (a *Service) Login(email, password, userAgent string) (Session, error) {
	email, err := NormalizeEmail(email)
	if err != nil {
		return Session{}, ErrInvalidCredentials
	}
	u, hash, err := a.store.UserByEmail(email)
	if errors.Is(err, store.ErrNotFound) {
		bcrypt.CompareHashAndPassword(a.dummy, []byte(password))
		return Session{}, ErrInvalidCredentials
	}
	if err != nil {
		return Session{}, err
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) != nil {
		return Session{}, ErrInvalidCredentials
	}
	return a.newSession(u, userAgent)
}

// Authenticate returns the account behind a bearer token.
func (a *Service) Authenticate(token string) (store.User, error) {
	if token == "" {
		return store.User{}, ErrUnauthorized
	}
	u, err := a.store.SessionUser(hashToken(token), a.now())
	if errors.Is(err, store.ErrNotFound) {
		return store.User{}, ErrUnauthorized
	}
	return u, err
}

// Logout ends a session.
func (a *Service) Logout(token string) error { return a.store.DeleteSession(hashToken(token)) }

// UpdateName changes an account's display name.
func (a *Service) UpdateName(userID, name string) (store.User, error) {
	name, err := CleanName(name)
	if err != nil {
		return store.User{}, err
	}
	return a.store.UpdateUserName(userID, name)
}

func (a *Service) newSession(u store.User, userAgent string) (Session, error) {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return Session{}, err
	}
	token := "sks_" + base64.RawURLEncoding.EncodeToString(raw)
	expires := a.now().Add(TokenTTL)
	if len(userAgent) > 200 {
		userAgent = userAgent[:200]
	}
	if err := a.store.CreateSession(hashToken(token), u.ID, userAgent, expires); err != nil {
		return Session{}, err
	}
	return Session{Token: token, ExpiresAt: expires.UTC().Format(time.RFC3339), User: u}, nil
}

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}
