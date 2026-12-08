// Command sketchema-server runs the Sketchema web app and its cloud API
// (accounts and project sync) on one SQLite file.
//
// Configuration (environment):
//
//	SKETCHEMA_ADDR             listen address (default :8080)
//	SKETCHEMA_DB               database file (default data/sketchema.db)
//	SKETCHEMA_ALLOWED_ORIGINS  extra comma-separated origins allowed to call the API
//	SKETCHEMA_TRUST_PROXY      "1" behind a reverse proxy that sets X-Forwarded-For
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"sketchema/frontend"
	"sketchema/internal/server"
	"sketchema/internal/store"
)

// Version is overridden at build time with -ldflags "-X main.Version=x.y.z".
var Version = "0.0.0-dev"

// Origins of the desktop app (macOS uses wails://, Windows and Linux http://) and of local development.
var defaultOrigins = []string{
	"wails://wails.localhost",
	"http://wails.localhost",
	"http://localhost:5173",
	"http://localhost:34115",
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	if err := run(); err != nil {
		slog.Error("server stopped", "err", err)
		os.Exit(1)
	}
}

func run() error {
	st, err := store.Open(env("SKETCHEMA_DB", "data/sketchema.db"))
	if err != nil {
		return err
	}
	defer st.Close()

	origins := defaultOrigins
	for _, o := range strings.Split(os.Getenv("SKETCHEMA_ALLOWED_ORIGINS"), ",") {
		if o = strings.TrimSpace(o); o != "" {
			origins = append(origins, o)
		}
	}
	handler := server.New(st, server.Config{
		AllowedOrigins: origins,
		Static:         frontend.Assets(),
		TrustProxy:     os.Getenv("SKETCHEMA_TRUST_PROXY") == "1",
		Version:        Version,
	})
	srv := &http.Server{
		Addr:              env("SKETCHEMA_ADDR", ":8080"),
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       60 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	go func() {
		t := time.NewTicker(time.Hour)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				if n, err := st.DeleteExpiredSessions(time.Now()); err != nil {
					slog.Warn("session cleanup failed", "err", err)
				} else if n > 0 {
					slog.Info("expired sessions removed", "count", n)
				}
			}
		}
	}()

	errc := make(chan error, 1)
	go func() {
		slog.Info("sketchema server listening", "addr", srv.Addr, "version", Version)
		errc <- srv.ListenAndServe()
	}()
	select {
	case err := <-errc:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
	case <-ctx.Done():
		slog.Info("shutting down")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return srv.Shutdown(shutdownCtx)
	}
	return nil
}
