// Package server is the Sketchema web backend: a JSON API for accounts and
// project sync over the same store the desktop app uses, plus the web app.
package server

import (
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"path"
	"slices"
	"strings"
	"sync"
	"time"

	"sketchema/internal/auth"
	"sketchema/internal/store"
)

// Config tunes the server.
type Config struct {
	// AllowedOrigins may call the API from another origin (desktop app, dev server).
	AllowedOrigins []string
	// Static is the built web app; nil serves the API only.
	Static fs.FS
	// TrustProxy reads the client IP from X-Forwarded-For (behind a reverse proxy).
	TrustProxy bool
	Version    string
}

// Server handles HTTP requests.
type Server struct {
	store   *store.Store
	auth    *auth.Service
	cfg     Config
	mux     *http.ServeMux
	limiter *limiter
}

const (
	maxAuthBody    = 16 << 10
	maxProjectBody = 16 << 20
)

// New builds the handler.
func New(st *store.Store, cfg Config) *Server {
	s := &Server{store: st, auth: auth.New(st), cfg: cfg, mux: http.NewServeMux(), limiter: newLimiter(10, time.Minute)}
	m := s.mux
	m.HandleFunc("GET /api/health", s.health)
	m.HandleFunc("POST /api/auth/register", s.register)
	m.HandleFunc("POST /api/auth/login", s.login)
	m.HandleFunc("POST /api/auth/logout", s.logout)
	m.HandleFunc("GET /api/me", s.authed(s.me))
	m.HandleFunc("PATCH /api/me", s.authed(s.updateMe))
	m.HandleFunc("GET /api/projects", s.authed(s.listProjects))
	m.HandleFunc("GET /api/projects/{id}", s.authed(s.getProject))
	m.HandleFunc("PUT /api/projects/{id}", s.authed(s.putProject))
	m.HandleFunc("DELETE /api/projects/{id}", s.authed(s.deleteProject))
	m.HandleFunc("GET /api/projects/{id}/versions", s.authed(s.listVersions))
	m.HandleFunc("GET /api/projects/{id}/versions/{vid}", s.authed(s.getVersion))
	m.HandleFunc("PUT /api/projects/{id}/versions/{vid}", s.authed(s.putVersion))
	m.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) { writeError(w, http.StatusNotFound, "no such endpoint") })
	if cfg.Static != nil {
		m.Handle("/", spa(cfg.Static))
	}
	return s
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h := w.Header()
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Referrer-Policy", "no-referrer")
	if strings.HasPrefix(r.URL.Path, "/api/") {
		h.Set("Cache-Control", "no-store")
		if origin := r.Header.Get("Origin"); origin != "" && slices.Contains(s.cfg.AllowedOrigins, origin) {
			h.Set("Access-Control-Allow-Origin", origin)
			h.Add("Vary", "Origin")
			if r.Method == http.MethodOptions {
				h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE")
				h.Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
				h.Set("Access-Control-Max-Age", "600")
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
	} else {
		h.Set("X-Frame-Options", "DENY")
	}
	s.mux.ServeHTTP(w, r)
}

/* ---------------------------------------------------------------- helpers */

type errorBody struct {
	Error string `json:"error"`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, errorBody{msg})
}

func readJSON(w http.ResponseWriter, r *http.Request, limit int64, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, limit)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			writeError(w, http.StatusRequestEntityTooLarge, "request too large")
		} else {
			writeError(w, http.StatusBadRequest, "invalid JSON body")
		}
		return false
	}
	return true
}

// fail maps domain errors to HTTP responses; anything unknown is logged and hidden.
func fail(w http.ResponseWriter, r *http.Request, err error) {
	var in *auth.InputError
	var bad *store.InvalidError
	var conflict *store.ConflictError
	switch {
	case errors.As(err, &in):
		writeError(w, http.StatusBadRequest, in.Msg)
	case errors.As(err, &bad):
		writeError(w, http.StatusBadRequest, bad.Msg)
	case errors.Is(err, auth.ErrInvalidCredentials):
		writeError(w, http.StatusUnauthorized, err.Error())
	case errors.Is(err, auth.ErrUnauthorized):
		writeError(w, http.StatusUnauthorized, err.Error())
	case errors.Is(err, store.ErrNotFound):
		writeError(w, http.StatusNotFound, "not found")
	case errors.As(err, &conflict):
		writeJSON(w, http.StatusConflict, struct {
			Error   string        `json:"error"`
			Current store.Project `json:"current"`
		}{"a newer copy exists", conflict.Current})
	default:
		slog.Error("request failed", "method", r.Method, "path", r.URL.Path, "err", err)
		writeError(w, http.StatusInternalServerError, "something went wrong")
	}
}

func bearer(r *http.Request) string {
	h := r.Header.Get("Authorization")
	if t, ok := strings.CutPrefix(h, "Bearer "); ok {
		return strings.TrimSpace(t)
	}
	return ""
}

func (s *Server) clientIP(r *http.Request) string {
	if s.cfg.TrustProxy {
		if fwd := r.Header.Get("X-Forwarded-For"); fwd != "" {
			return strings.TrimSpace(strings.Split(fwd, ",")[0])
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

type userHandler func(http.ResponseWriter, *http.Request, store.User)

func (s *Server) authed(h userHandler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		u, err := s.auth.Authenticate(bearer(r))
		if err != nil {
			fail(w, r, err)
			return
		}
		h(w, r, u)
	}
}

/* --------------------------------------------------------------- handlers */

func (s *Server) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "version": s.cfg.Version})
}

type credentials struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	Name     string `json:"name,omitempty"`
}

func (s *Server) register(w http.ResponseWriter, r *http.Request) {
	if !s.limiter.allow("auth:" + s.clientIP(r)) {
		writeError(w, http.StatusTooManyRequests, "too many attempts, try again in a minute")
		return
	}
	var c credentials
	if !readJSON(w, r, maxAuthBody, &c) {
		return
	}
	sess, err := s.auth.Register(c.Email, c.Password, c.Name, r.UserAgent())
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, sess)
}

func (s *Server) login(w http.ResponseWriter, r *http.Request) {
	if !s.limiter.allow("auth:" + s.clientIP(r)) {
		writeError(w, http.StatusTooManyRequests, "too many attempts, try again in a minute")
		return
	}
	var c credentials
	if !readJSON(w, r, maxAuthBody, &c) {
		return
	}
	sess, err := s.auth.Login(c.Email, c.Password, r.UserAgent())
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, sess)
}

func (s *Server) logout(w http.ResponseWriter, r *http.Request) {
	if t := bearer(r); t != "" {
		if err := s.auth.Logout(t); err != nil {
			fail(w, r, err)
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) me(w http.ResponseWriter, _ *http.Request, u store.User) {
	writeJSON(w, http.StatusOK, u)
}

func (s *Server) updateMe(w http.ResponseWriter, r *http.Request, u store.User) {
	var body struct {
		Name string `json:"name"`
	}
	if !readJSON(w, r, maxAuthBody, &body) {
		return
	}
	updated, err := s.auth.UpdateName(u.ID, body.Name)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

// GET /api/projects lists live projects; ?include=deleted adds tombstones for sync.
func (s *Server) listProjects(w http.ResponseWriter, r *http.Request, u store.User) {
	p := s.store.Projects(u.ID)
	var list []store.ProjectMeta
	var err error
	if r.URL.Query().Get("include") == "deleted" {
		list, err = p.ListAll()
	} else {
		list, err = p.List()
	}
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) getProject(w http.ResponseWriter, r *http.Request, u store.User) {
	p, err := s.store.Projects(u.ID).Get(r.PathValue("id"))
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, p)
}

// PUT /api/projects/{id} stores the client's copy if it is newer (409 with the current copy otherwise).
func (s *Server) putProject(w http.ResponseWriter, r *http.Request, u store.User) {
	var p store.Project
	if !readJSON(w, r, maxProjectBody, &p) {
		return
	}
	if p.ID != r.PathValue("id") {
		writeError(w, http.StatusBadRequest, "id in body and path differ")
		return
	}
	meta, err := s.store.Projects(u.ID).Put(p)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, meta)
}

func (s *Server) deleteProject(w http.ResponseWriter, r *http.Request, u store.User) {
	if err := s.store.Projects(u.ID).Delete(r.PathValue("id")); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) listVersions(w http.ResponseWriter, r *http.Request, u store.User) {
	list, err := s.store.Projects(u.ID).Versions(r.PathValue("id"))
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) getVersion(w http.ResponseWriter, r *http.Request, u store.User) {
	v, err := s.store.Projects(u.ID).Version(r.PathValue("id"), r.PathValue("vid"))
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, v)
}

func (s *Server) putVersion(w http.ResponseWriter, r *http.Request, u store.User) {
	var v store.Version
	if !readJSON(w, r, maxProjectBody*2, &v) {
		return
	}
	if v.ID != r.PathValue("vid") || v.ProjectID != r.PathValue("id") {
		writeError(w, http.StatusBadRequest, "ids in body and path differ")
		return
	}
	if err := s.store.Projects(u.ID).PutVersion(v); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

/* ------------------------------------------------------------------ web app */

// spa serves files from the built web app, falling back to index.html for app routes.
func spa(files fs.FS) http.Handler {
	fileServer := http.FileServerFS(files)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		if name == "" {
			name = "index.html"
		}
		if _, err := fs.Stat(files, name); err != nil {
			r.URL.Path = "/"
			name = "index.html"
		}
		if strings.HasPrefix(name, "assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable") // hashed file names
		} else {
			w.Header().Set("Cache-Control", "no-cache")
		}
		fileServer.ServeHTTP(w, r)
	})
}

/* ------------------------------------------------------------ rate limiting */

// limiter allows n requests per key in each window (fixed window, in memory).
type limiter struct {
	mu     sync.Mutex
	n      int
	window time.Duration
	hits   map[string]*bucket
}

type bucket struct {
	count int
	reset time.Time
}

func newLimiter(n int, window time.Duration) *limiter {
	return &limiter{n: n, window: window, hits: map[string]*bucket{}}
}

func (l *limiter) allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	if len(l.hits) > 10_000 {
		for k, b := range l.hits {
			if now.After(b.reset) {
				delete(l.hits, k)
			}
		}
	}
	b := l.hits[key]
	if b == nil || now.After(b.reset) {
		l.hits[key] = &bucket{count: 1, reset: now.Add(l.window)}
		return true
	}
	b.count++
	return b.count <= l.n
}
