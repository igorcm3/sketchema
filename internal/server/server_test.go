package server

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"testing/fstest"
	"time"

	"github.com/google/uuid"

	"sketchema/internal/auth"
	"sketchema/internal/store"
)

type client struct {
	t     *testing.T
	srv   *httptest.Server
	token string
}

func setup(t *testing.T) *client {
	t.Helper()
	auth.BcryptCost = 4
	st, err := store.Open(filepath.Join(t.TempDir(), "s.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	static := fstest.MapFS{"index.html": {Data: []byte("<!doctype html>app")}, "assets/app.js": {Data: []byte("js")}}
	srv := httptest.NewServer(New(st, Config{AllowedOrigins: []string{"wails://wails.localhost"}, Static: static}))
	t.Cleanup(srv.Close)
	return &client{t: t, srv: srv}
}

func (c *client) do(method, path string, body any, out any) int {
	c.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		json.NewEncoder(&buf).Encode(body)
	}
	req, _ := http.NewRequest(method, c.srv.URL+path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer res.Body.Close()
	if out != nil {
		json.NewDecoder(res.Body).Decode(out)
	}
	return res.StatusCode
}

func (c *client) signUp(email string) store.User {
	var sess auth.Session
	if code := c.do("POST", "/api/auth/register", map[string]string{"email": email, "password": "long enough"}, &sess); code != http.StatusCreated {
		c.t.Fatalf("register: %d", code)
	}
	c.token = sess.Token
	return sess.User
}

func project(id, name string, at time.Time) store.Project {
	ts := at.UTC().Format(time.RFC3339Nano)
	return store.Project{ProjectMeta: store.ProjectMeta{ID: id, Name: name, CreatedAt: ts, UpdatedAt: ts}, Model: `{"version":1}`}
}

func TestAuthFlow(t *testing.T) {
	c := setup(t)
	if code := c.do("GET", "/api/me", nil, nil); code != http.StatusUnauthorized {
		t.Fatalf("me without token: %d", code)
	}
	u := c.signUp("ana@example.com")
	var me store.User
	if code := c.do("GET", "/api/me", nil, &me); code != 200 || me.ID != u.ID {
		t.Fatalf("me: %d %+v", code, me)
	}
	if code := c.do("PATCH", "/api/me", map[string]string{"name": "Ana Lima"}, &me); code != 200 || me.Name != "Ana Lima" {
		t.Fatalf("rename: %d %+v", code, me)
	}
	var e errorBody
	if code := c.do("POST", "/api/auth/register", map[string]string{"email": "ana@example.com", "password": "long enough"}, &e); code != 400 || e.Error == "" {
		t.Fatalf("duplicate register: %d %+v", code, e)
	}
	if code := c.do("POST", "/api/auth/login", map[string]string{"email": "ana@example.com", "password": "nope nope"}, nil); code != 401 {
		t.Fatalf("bad login: %d", code)
	}
	if code := c.do("POST", "/api/auth/logout", nil, nil); code != 204 {
		t.Fatalf("logout: %d", code)
	}
	if code := c.do("GET", "/api/me", nil, nil); code != 401 {
		t.Fatalf("me after logout: %d", code)
	}
}

func TestProjectSync(t *testing.T) {
	c := setup(t)
	c.signUp("ana@example.com")
	id := uuid.NewString()
	t0 := time.Now().Add(-time.Hour)

	var meta store.ProjectMeta
	if code := c.do("PUT", "/api/projects/"+id, project(id, "Shop", t0), &meta); code != 200 || meta.Name != "Shop" {
		t.Fatalf("put: %d %+v", code, meta)
	}
	var conflict struct{ Current store.Project }
	if code := c.do("PUT", "/api/projects/"+id, project(id, "Old", t0.Add(-time.Minute)), &conflict); code != 409 || conflict.Current.Name != "Shop" {
		t.Fatalf("stale put: %d %+v", code, conflict)
	}
	if code := c.do("PUT", "/api/projects/"+uuid.NewString(), project(id, "x", t0), nil); code != 400 {
		t.Fatalf("mismatched id: %d", code)
	}
	var got store.Project
	if code := c.do("GET", "/api/projects/"+id, nil, &got); code != 200 || got.Model != `{"version":1}` {
		t.Fatalf("get: %d %+v", code, got)
	}
	if code := c.do("DELETE", "/api/projects/"+id, nil, nil); code != 204 {
		t.Fatalf("delete: %d", code)
	}
	var list []store.ProjectMeta
	c.do("GET", "/api/projects", nil, &list)
	if len(list) != 0 {
		t.Fatalf("deleted project listed: %v", list)
	}
	c.do("GET", "/api/projects?include=deleted", nil, &list)
	if len(list) != 1 || list[0].DeletedAt == "" {
		t.Fatalf("tombstone missing: %v", list)
	}

	// Another account cannot see or take over the id.
	c.signUp("bob@example.com")
	if code := c.do("GET", "/api/projects/"+id, nil, nil); code != 404 {
		t.Fatalf("bob reads ana's project: %d", code)
	}
	if code := c.do("PUT", "/api/projects/"+id, project(id, "Mine", time.Now()), nil); code != 404 {
		t.Fatalf("bob overwrites ana's project: %d", code)
	}
}

func TestCORSAndStatic(t *testing.T) {
	c := setup(t)
	req, _ := http.NewRequest("OPTIONS", c.srv.URL+"/api/projects", nil)
	req.Header.Set("Origin", "wails://wails.localhost")
	res, _ := http.DefaultClient.Do(req)
	if res.StatusCode != 204 || res.Header.Get("Access-Control-Allow-Origin") != "wails://wails.localhost" {
		t.Fatalf("preflight: %d %v", res.StatusCode, res.Header)
	}
	req.Header.Set("Origin", "https://evil.example")
	res, _ = http.DefaultClient.Do(req)
	if res.Header.Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("unknown origin allowed")
	}
	for _, p := range []string{"/", "/some/app/route"} {
		res, _ := http.Get(c.srv.URL + p)
		var b bytes.Buffer
		b.ReadFrom(res.Body)
		if res.StatusCode != 200 || b.String() != "<!doctype html>app" {
			t.Fatalf("%s: %d %q", p, res.StatusCode, b.String())
		}
	}
	res, _ = http.Get(c.srv.URL + "/assets/app.js")
	if res.Header.Get("Cache-Control") != "public, max-age=31536000, immutable" {
		t.Fatalf("asset cache: %q", res.Header.Get("Cache-Control"))
	}
	if code := c.do("GET", "/api/nope", nil, nil); code != 404 {
		t.Fatalf("unknown api: %d", code)
	}
}

func TestLoginRateLimit(t *testing.T) {
	c := setup(t)
	code := 0
	for range 11 {
		code = c.do("POST", "/api/auth/login", map[string]string{"email": "a@b.co", "password": "whatever1"}, nil)
	}
	if code != http.StatusTooManyRequests {
		t.Fatalf("11th attempt: %d", code)
	}
}

func TestVersionsAPI(t *testing.T) {
	c := setup(t)
	c.signUp("vera@example.com")
	pid := uuid.NewString()
	if code := c.do("PUT", "/api/projects/"+pid, project(pid, "Shop", time.Now()), nil); code != http.StatusOK {
		t.Fatalf("put project: %d", code)
	}
	ts := time.Now().UTC().Format(time.RFC3339Nano)
	v := store.Version{ID: uuid.NewString(), ProjectID: pid, CreatedAt: ts, UpdatedAt: ts, Author: "Vera", Actions: `[{"kind":"edit-sql"}]`, SQL: "CREATE TABLE a ();", Model: `{}`}
	if code := c.do("PUT", "/api/projects/"+pid+"/versions/"+v.ID, v, nil); code != http.StatusNoContent {
		t.Fatalf("put version: %d", code)
	}
	if code := c.do("PUT", "/api/projects/"+pid+"/versions/"+uuid.NewString(), v, nil); code != http.StatusBadRequest {
		t.Fatalf("mismatched id: %d", code)
	}
	var list []store.Version
	if code := c.do("GET", "/api/projects/"+pid+"/versions", nil, &list); code != http.StatusOK || len(list) != 1 || list[0].SQL != "" {
		t.Fatalf("list: %d %+v", code, list)
	}
	var got store.Version
	if code := c.do("GET", "/api/projects/"+pid+"/versions/"+v.ID, nil, &got); code != http.StatusOK || got.SQL != v.SQL {
		t.Fatalf("get: %d %+v", code, got)
	}
	// Another account cannot read them.
	c.signUp("eve@example.com")
	if code := c.do("GET", "/api/projects/"+pid+"/versions", nil, nil); code != http.StatusNotFound {
		t.Fatalf("other account listed versions: %d", code)
	}
}
