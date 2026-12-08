// Package frontend embeds the built web app (frontend/dist) so the desktop
// app and the web server ship the exact same UI.
package frontend

import (
	"embed"
	"io/fs"
)

//go:embed all:dist
var dist embed.FS

// Assets returns the built web app with index.html at its root.
func Assets() fs.FS {
	sub, err := fs.Sub(dist, "dist")
	if err != nil {
		panic(err) // dist is embedded at build time; a missing dir fails the build first
	}
	return sub
}
