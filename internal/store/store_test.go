package store

import (
	"errors"
	"path/filepath"
	"testing"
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

	p, err := s.CreateProject("  Billing  ", `{"version":1}`)
	if err != nil {
		t.Fatal(err)
	}
	if p.Name != "Billing" || len(p.ID) != 36 {
		t.Fatalf("unexpected project %+v", p)
	}

	if err := s.SaveModel(p.ID, `{"version":1,"tables":[]}`); err != nil {
		t.Fatal(err)
	}
	if err := s.RenameProject(p.ID, "Billing v2"); err != nil {
		t.Fatal(err)
	}
	got, err := s.GetProject(p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.Name != "Billing v2" || got.Model != `{"version":1,"tables":[]}` {
		t.Fatalf("unexpected %+v", got)
	}

	list, err := s.ListProjects()
	if err != nil || len(list) != 1 {
		t.Fatalf("list = %v, %v", list, err)
	}

	if err := s.DeleteProject(p.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := s.GetProject(p.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("want ErrNotFound, got %v", err)
	}
}

func TestValidation(t *testing.T) {
	s := open(t)
	if _, err := s.CreateProject("   ", `{}`); err == nil {
		t.Fatal("empty name accepted")
	}
	if _, err := s.CreateProject("ok", `{not json`); err == nil {
		t.Fatal("invalid JSON accepted")
	}
	if err := s.RenameProject("missing", "x"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("want ErrNotFound, got %v", err)
	}
	if err := s.SaveModel("missing", `{}`); !errors.Is(err, ErrNotFound) {
		t.Fatalf("want ErrNotFound, got %v", err)
	}
}

func TestWorkspace(t *testing.T) {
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
}

func TestReopenKeepsData(t *testing.T) {
	path := filepath.Join(t.TempDir(), "x.db")
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	p, _ := s.CreateProject("Keep", `{}`)
	s.Close()

	s2, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer s2.Close()
	if _, err := s2.GetProject(p.ID); err != nil {
		t.Fatalf("project lost after reopen: %v", err)
	}
}
