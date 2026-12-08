package main

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"os"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"sketchema/internal/store"
)

// Version is overridden at build time with -ldflags "-X main.Version=x.y.z".
var Version = "0.0.0-dev"

// App holds backend state exposed to the frontend through Wails bindings.
type App struct {
	ctx     context.Context
	store   *store.Store
	initErr error
}

// NewApp creates the application backend.
func NewApp() *App {
	return &App{}
}

// startup opens the local project database.
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	path, err := store.DefaultPath()
	if err != nil {
		a.initErr = fmt.Errorf("locate data dir: %w", err)
		return
	}
	s, err := store.Open(path)
	if err != nil {
		a.initErr = fmt.Errorf("open database: %w", err)
		return
	}
	a.store = s
}

// shutdown closes the database.
func (a *App) shutdown(ctx context.Context) {
	if a.store != nil {
		a.store.Close()
	}
}

func (a *App) db() (*store.Store, error) {
	if a.store == nil {
		if a.initErr != nil {
			return nil, a.initErr
		}
		return nil, errors.New("database not ready")
	}
	return a.store, nil
}

// projects returns this computer's projects (the desktop database has a single, local owner).
func (a *App) projects() (*store.Projects, error) {
	s, err := a.db()
	if err != nil {
		return nil, err
	}
	return s.Projects(store.LocalOwner), nil
}

// AppVersion returns the running application version.
func (a *App) AppVersion() string { return Version }

// DataPath returns where the local database lives.
func (a *App) DataPath() string {
	p, _ := store.DefaultPath()
	return p
}

// ListProjects returns all saved projects, most recently updated first.
func (a *App) ListProjects() ([]store.ProjectMeta, error) {
	p, err := a.projects()
	if err != nil {
		return nil, err
	}
	return p.List()
}

// ListAllProjects returns projects and deletion tombstones, for cloud sync.
func (a *App) ListAllProjects() ([]store.ProjectMeta, error) {
	p, err := a.projects()
	if err != nil {
		return nil, err
	}
	return p.ListAll()
}

// GetProject returns a project with its schema model (JSON).
func (a *App) GetProject(id string) (store.Project, error) {
	p, err := a.projects()
	if err != nil {
		return store.Project{}, err
	}
	return p.Get(id)
}

// CreateProject saves a new project and returns it.
func (a *App) CreateProject(name, model string) (store.ProjectMeta, error) {
	p, err := a.projects()
	if err != nil {
		return store.ProjectMeta{}, err
	}
	return p.Create(name, model)
}

// PutProject stores a copy of a project from the cloud when it is newer than the local one.
// It returns the stored copy's metadata; when the local copy is newer it returns that one instead.
func (a *App) PutProject(project store.Project) (store.ProjectMeta, error) {
	p, err := a.projects()
	if err != nil {
		return store.ProjectMeta{}, err
	}
	meta, err := p.Put(project)
	var conflict *store.ConflictError
	if errors.As(err, &conflict) {
		return conflict.Current.ProjectMeta, nil
	}
	return meta, err
}

// RenameProject changes a project's name.
func (a *App) RenameProject(id, name string) error {
	p, err := a.projects()
	if err != nil {
		return err
	}
	return p.Rename(id, name)
}

// SaveProject replaces a project's schema model (JSON).
func (a *App) SaveProject(id, model string) error {
	p, err := a.projects()
	if err != nil {
		return err
	}
	return p.SaveModel(id, model)
}

// DeleteProject removes a project (kept as a tombstone so the deletion syncs).
func (a *App) DeleteProject(id string) error {
	p, err := a.projects()
	if err != nil {
		return err
	}
	return p.Delete(id)
}

// ListVersions lists a project's audit versions, newest first (without SQL, DBML or model).
func (a *App) ListVersions(projectID string) ([]store.Version, error) {
	p, err := a.projects()
	if err != nil {
		return nil, err
	}
	return p.Versions(projectID)
}

// GetVersion returns one version in full.
func (a *App) GetVersion(projectID, id string) (store.Version, error) {
	p, err := a.projects()
	if err != nil {
		return store.Version{}, err
	}
	return p.Version(projectID, id)
}

// PutVersion records or updates a version (newer copy wins).
func (a *App) PutVersion(v store.Version) error {
	p, err := a.projects()
	if err != nil {
		return err
	}
	return p.PutVersion(v)
}

// GetWorkspace returns the open project tabs.
func (a *App) GetWorkspace() (store.Workspace, error) {
	s, err := a.db()
	if err != nil {
		return store.Workspace{}, err
	}
	return s.GetWorkspace()
}

// SetWorkspace saves the open project tabs.
func (a *App) SetWorkspace(ws store.Workspace) error {
	s, err := a.db()
	if err != nil {
		return err
	}
	return s.SetWorkspace(ws)
}

// GetSetting returns a locally stored setting ("" when unset).
func (a *App) GetSetting(key string) (string, error) {
	s, err := a.db()
	if err != nil {
		return "", err
	}
	return s.GetSetting(key)
}

// SetSetting stores a local setting; an empty value removes it.
func (a *App) SetSetting(key, value string) error {
	s, err := a.db()
	if err != nil {
		return err
	}
	return s.SetSetting(key, value)
}

// SaveFile asks where to save a file and writes the base64-encoded data there.
// It returns the chosen path, or "" when the user cancels.
func (a *App) SaveFile(defaultName, dataBase64, filterName, pattern string) (string, error) {
	path, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		DefaultFilename:      defaultName,
		CanCreateDirectories: true,
		Filters:              []runtime.FileFilter{{DisplayName: filterName, Pattern: pattern}},
	})
	if err != nil || path == "" {
		return "", err
	}
	data, err := base64.StdEncoding.DecodeString(dataBase64)
	if err != nil {
		return "", fmt.Errorf("decode file data: %w", err)
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return "", fmt.Errorf("write %s: %w", path, err)
	}
	return path, nil
}
