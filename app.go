package main

import (
	"context"
)

// Version is overridden at build time with -ldflags "-X main.Version=x.y.z".
var Version = "0.0.0-dev"

// App holds backend state exposed to the frontend through Wails bindings.
type App struct {
	ctx context.Context
}

// NewApp creates the application backend.
func NewApp() *App {
	return &App{}
}

// startup is called when the app starts; the context gives access to the Wails runtime.
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
}

// AppVersion returns the running application version.
func (a *App) AppVersion() string {
	return Version
}
