## ADDED Requirements

### Requirement: Export
The top bar SHALL have an Export menu to copy SQL or DBML, save them as `.sql` / `.dbml` files, and export a PNG. In the desktop app files go through a native save dialog; in the browser they download.

#### Scenario: Save SQL
- **WHEN** the user picks "SQL file…" for a PostgreSQL project named "Project tracker"
- **THEN** a save dialog proposes `project-tracker.postgres.sql`

### Requirement: PNG export
The PNG export SHALL render the whole diagram (not only the visible part) without editing affordances, preview it, and ask whether relation labels show on every line or on none (optionally with column names), the background (canvas color or transparent) and the resolution (1×, 2×, 3×, reduced when the image would be too large). The image SHALL keep the cards, crow's foot notation and fonts as on screen.

#### Scenario: Hide labels
- **WHEN** the user picks "Hide all"
- **THEN** the exported image has no relation labels
