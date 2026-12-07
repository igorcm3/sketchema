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

// AppVersion returns the running application version.
func (a *App) AppVersion() string { return Version }

// ListProjects returns all saved projects, most recently updated first.
func (a *App) ListProjects() ([]store.ProjectMeta, error) {
	s, err := a.db()
	if err != nil {
		return nil, err
	}
	return s.ListProjects()
}

// GetProject returns a project with its schema model (JSON).
func (a *App) GetProject(id string) (store.Project, error) {
	s, err := a.db()
	if err != nil {
		return store.Project{}, err
	}
	return s.GetProject(id)
}

// CreateProject saves a new project and returns it.
func (a *App) CreateProject(name, model string) (store.ProjectMeta, error) {
	s, err := a.db()
	if err != nil {
		return store.ProjectMeta{}, err
	}
	return s.CreateProject(name, model)
}

// RenameProject changes a project's name.
func (a *App) RenameProject(id, name string) error {
	s, err := a.db()
	if err != nil {
		return err
	}
	return s.RenameProject(id, name)
}

// SaveProject replaces a project's schema model (JSON).
func (a *App) SaveProject(id, model string) error {
	s, err := a.db()
	if err != nil {
		return err
	}
	return s.SaveModel(id, model)
}

// DeleteProject removes a project permanently.
func (a *App) DeleteProject(id string) error {
	s, err := a.db()
	if err != nil {
		return err
	}
	return s.DeleteProject(id)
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
