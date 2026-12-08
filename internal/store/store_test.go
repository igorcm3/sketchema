package store

import (
	"database/sql"
	"errors"
	"path/filepath"
	"testing"
	"time"

	"github.com/google/uuid"
)

func open(t *testing.T) *Store {
	t.Helper()
	s, err := Open(filepath.Join(t.TempDir(), "nested", "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	return s
}

func TestProjectLifecycle(t *testing.T) {
	s := open(t)
	r := s.Projects(LocalOwner)

	p, err := r.Create("  Billing  ", `{"version":1}`)
	if err != nil {
		t.Fatal(err)
	}
	if p.Name != "Billing" || len(p.ID) != 36 {
		t.Fatalf("unexpected project %+v", p)
	}
	if err := r.SaveModel(p.ID, `{"version":1,"tables":[]}`); err != nil {
		t.Fatal(err)
	}
	if err := r.Rename(p.ID, "Billing v2"); err != nil {
		t.Fatal(err)
	}
	got, err := r.Get(p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.Name != "Billing v2" || got.Model != `{"version":1,"tables":[]}` {
		t.Fatalf("unexpected %+v", got)
	}
	if list, err := r.List(); err != nil || len(list) != 1 {
		t.Fatalf("list = %v, %v", list, err)
	}

	if err := r.Delete(p.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := r.Get(p.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("want ErrNotFound, got %v", err)
	}
	if list, _ := r.List(); len(list) != 0 {
		t.Fatalf("deleted project still listed: %v", list)
	}
	all, _ := r.ListAll()
	if len(all) != 1 || all[0].DeletedAt == "" {
		t.Fatalf("tombstone missing: %v", all)
	}
	if err := r.Delete(p.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("second delete: %v", err)
	}
}

func TestValidation(t *testing.T) {
	r := open(t).Projects(LocalOwner)
	if _, err := r.Create("   ", `{}`); err == nil {
		t.Fatal("empty name accepted")
	}
	if _, err := r.Create("ok", `{not json`); err == nil {
		t.Fatal("invalid JSON accepted")
	}
	if err := r.Rename("missing", "x"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("want ErrNotFound, got %v", err)
	}
	if err := r.SaveModel("missing", `{}`); !errors.Is(err, ErrNotFound) {
		t.Fatalf("want ErrNotFound, got %v", err)
	}
}

func TestOwnersAreIsolated(t *testing.T) {
	s := open(t)
	a, b := s.Projects("alice"), s.Projects("bob")
	p, _ := a.Create("Alice's", `{}`)
	if _, err := b.Get(p.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("bob read alice's project: %v", err)
	}
	if err := b.Rename(p.ID, "mine"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("bob renamed alice's project: %v", err)
	}
	if err := b.Delete(p.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("bob deleted alice's project: %v", err)
	}
	ts := formatTime(time.Now().Add(time.Hour))
	if _, err := b.Put(Project{ProjectMeta: ProjectMeta{ID: p.ID, Name: "x", CreatedAt: ts, UpdatedAt: ts}, Model: `{}`}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("bob overwrote alice's project: %v", err)
	}
	if list, _ := b.List(); len(list) != 0 {
		t.Fatalf("bob lists %v", list)
	}
}

func TestPutNewerWins(t *testing.T) {
	r := open(t).Projects("u1")
	id := uuid.NewString()
	t0 := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	mk := func(name string, at time.Time) Project {
		return Project{ProjectMeta: ProjectMeta{ID: id, Name: name, CreatedAt: formatTime(t0), UpdatedAt: at.Format(time.RFC3339Nano)}, Model: `{"n":"` + name + `"}`}
	}
	if _, err := r.Put(mk("first", t0)); err != nil {
		t.Fatal(err)
	}
	if _, err := r.Put(mk("first", t0)); err != nil {
		t.Fatalf("same version should be a no-op: %v", err)
	}
	if _, err := r.Put(mk("second", t0.Add(time.Minute))); err != nil {
		t.Fatal(err)
	}
	var conflict *ConflictError
	if _, err := r.Put(mk("stale", t0.Add(time.Second))); !errors.As(err, &conflict) || conflict.Current.Name != "second" {
		t.Fatalf("want conflict with current, got %v", err)
	}
	tomb := mk("second", t0.Add(2*time.Minute))
	tomb.DeletedAt = tomb.UpdatedAt
	if _, err := r.Put(tomb); err != nil {
		t.Fatal(err)
	}
	if _, err := r.Get(id); !errors.Is(err, ErrNotFound) {
		t.Fatalf("tombstone did not delete: %v", err)
	}
	if _, err := r.Put(Project{ProjectMeta: ProjectMeta{ID: "not-a-uuid", Name: "x", CreatedAt: formatTime(t0), UpdatedAt: formatTime(t0)}, Model: `{}`}); err == nil {
		t.Fatal("non-UUID id accepted")
	}
}

func TestSettingsAndWorkspace(t *testing.T) {
	s := open(t)
	ws, err := s.GetWorkspace()
	if err != nil || len(ws.OpenIDs) != 0 || ws.ActiveID != "" {
		t.Fatalf("fresh workspace = %+v, %v", ws, err)
	}
	if err := s.SetWorkspace(Workspace{OpenIDs: []string{"a", "b"}, ActiveID: "b"}); err != nil {
		t.Fatal(err)
	}
	if err := s.SetWorkspace(Workspace{OpenIDs: []string{"b"}, ActiveID: "b"}); err != nil {
		t.Fatal(err)
	}
	ws, _ = s.GetWorkspace()
	if len(ws.OpenIDs) != 1 || ws.ActiveID != "b" {
		t.Fatalf("workspace = %+v", ws)
	}
	if err := s.SetSetting("k", "v"); err != nil {
		t.Fatal(err)
	}
	if v, _ := s.GetSetting("k"); v != "v" {
		t.Fatalf("setting = %q", v)
	}
	if err := s.SetSetting("k", ""); err != nil {
		t.Fatal(err)
	}
	if v, _ := s.GetSetting("k"); v != "" {
		t.Fatalf("cleared setting = %q", v)
	}
}

func TestUsersAndSessions(t *testing.T) {
	s := open(t)
	u, err := s.CreateUser("ana@example.com", "Ana", "hash")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.CreateUser("ANA@example.com", "Other", "hash"); !errors.Is(err, ErrEmailTaken) {
		t.Fatalf("duplicate email (case-insensitive): %v", err)
	}
	got, hash, err := s.UserByEmail("ana@example.com")
	if err != nil || got.ID != u.ID || hash != "hash" {
		t.Fatalf("by email = %+v %q %v", got, hash, err)
	}
	now := time.Now()
	if err := s.CreateSession("t1", u.ID, "test", now.Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	if err := s.CreateSession("t2", u.ID, "test", now.Add(-time.Second)); err != nil {
		t.Fatal(err)
	}
	if su, err := s.SessionUser("t1", now); err != nil || su.ID != u.ID {
		t.Fatalf("session user = %+v %v", su, err)
	}
	if _, err := s.SessionUser("t2", now); !errors.Is(err, ErrNotFound) {
		t.Fatalf("expired session accepted: %v", err)
	}
	if n, _ := s.DeleteExpiredSessions(now); n != 1 {
		t.Fatalf("expired removed = %d", n)
	}
	s.DeleteSession("t1")
	if _, err := s.SessionUser("t1", now); !errors.Is(err, ErrNotFound) {
		t.Fatalf("logged out session accepted: %v", err)
	}
}

func TestReopenKeepsData(t *testing.T) {
	path := filepath.Join(t.TempDir(), "x.db")
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	p, _ := s.Projects(LocalOwner).Create("Keep", `{}`)
	s.Close()

	s2, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer s2.Close()
	if _, err := s2.Projects(LocalOwner).Get(p.ID); err != nil {
		t.Fatalf("project lost after reopen: %v", err)
	}
}

// A database created by v1 of the app keeps its projects after the v2 migration.
func TestMigratesV1Database(t *testing.T) {
	path := filepath.Join(t.TempDir(), "v1.db")
	db, err := sql.Open("sqlite", "file:"+path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(migrations[0] + `INSERT INTO projects VALUES ('11111111-1111-1111-1111-111111111111', 'Old', '{}', '2026-01-01T00:00:00Z', '2026-12-07T23:52:05.468437Z'); PRAGMA user_version = 1;`); err != nil {
		t.Fatal(err)
	}
	db.Close()
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	list, err := s.Projects(LocalOwner).List()
	if err != nil || len(list) != 1 || list[0].Name != "Old" {
		t.Fatalf("after migration: %v %v", list, err)
	}
	if list[0].CreatedAt != "2026-01-01T00:00:00.000000000Z" || list[0].UpdatedAt != "2026-12-07T23:52:05.468437000Z" {
		t.Fatalf("timestamps not normalized: %q %q", list[0].CreatedAt, list[0].UpdatedAt)
	}
}

func TestVersions(t *testing.T) {
	s := open(t)
	mine, theirs := s.Projects("alice"), s.Projects("bob")
	p, err := mine.Create("Shop", `{"tables":[]}`)
	if err != nil {
		t.Fatal(err)
	}
	t0 := time.Now().UTC()
	v := Version{ID: uuid.NewString(), ProjectID: p.ID, CreatedAt: formatTime(t0), UpdatedAt: formatTime(t0), Author: "Alice",
		Actions: `[{"kind":"add-table","params":{"table":"orders"}}]`, SQL: "CREATE TABLE orders ();", DBML: "Table orders {}", Model: `{"tables":[1]}`}
	if err := mine.PutVersion(v); err != nil {
		t.Fatal(err)
	}
	// A merged edit updates the same version; an older copy is ignored.
	v2 := v
	v2.UpdatedAt, v2.SQL = formatTime(t0.Add(time.Second)), "CREATE TABLE orders (id int);"
	if err := mine.PutVersion(v2); err != nil {
		t.Fatal(err)
	}
	if err := mine.PutVersion(v); err != nil {
		t.Fatal(err)
	}
	got, err := mine.Version(p.ID, v.ID)
	if err != nil || got.SQL != v2.SQL || got.Author != "Alice" {
		t.Fatalf("version: %+v %v", got, err)
	}
	list, err := mine.Versions(p.ID)
	if err != nil || len(list) != 1 || list[0].SQL != "" || list[0].Model != "" {
		t.Fatalf("listing should be light: %+v %v", list, err)
	}
	// Other owners see nothing and cannot write.
	if _, err := theirs.Versions(p.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("other owner listed versions: %v", err)
	}
	v3 := v
	v3.ID = uuid.NewString()
	if err := theirs.PutVersion(v3); !errors.Is(err, ErrNotFound) {
		t.Fatalf("other owner wrote a version: %v", err)
	}
	// Bad input.
	bad := v3
	bad.Actions = `{}`
	if err := mine.PutVersion(bad); err == nil {
		t.Fatal("accepted non-array actions")
	}
	// Deleting the project drops its versions.
	if err := mine.Delete(p.ID); err != nil {
		t.Fatal(err)
	}
	var n int
	s.db.QueryRow(`SELECT count(*) FROM project_versions`).Scan(&n)
	if n != 0 {
		t.Fatalf("%d versions left after delete", n)
	}
}

func TestVersionsArePruned(t *testing.T) {
	s := open(t)
	r := s.Projects(LocalOwner)
	p, _ := r.Create("Big", `{}`)
	t0 := time.Now().UTC()
	for i := 0; i < MaxVersions+5; i++ {
		ts := formatTime(t0.Add(time.Duration(i) * time.Second))
		if err := r.PutVersion(Version{ID: uuid.NewString(), ProjectID: p.ID, CreatedAt: ts, UpdatedAt: ts, Actions: `[]`, Model: `{}`}); err != nil {
			t.Fatal(err)
		}
	}
	list, _ := r.Versions(p.ID)
	var n int
	s.db.QueryRow(`SELECT count(*) FROM project_versions`).Scan(&n)
	if n != MaxVersions || len(list) != MaxVersions || list[0].CreatedAt != formatTime(t0.Add(time.Duration(MaxVersions+4)*time.Second)) {
		t.Fatalf("kept %d (listed %d)", n, len(list))
	}
}
