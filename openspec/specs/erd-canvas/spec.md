# erd-canvas Specification

## Purpose
TBD - created by archiving change bootstrap-foundation. Update Purpose after archive.
## Requirements
### Requirement: Table cards
The canvas SHALL render each table as a card with a colored header, the table name, a column count, and one row per column showing a primary key, foreign key or unique icon, the column name, and its type with a nullable marker.

#### Scenario: Foreign key column
- **WHEN** a column is the source of a relation
- **THEN** its row shows the foreign key icon

### Requirement: Crow's foot relations
The canvas SHALL draw each relation as a routed line between the related columns, ending in crow's foot notation that reflects cardinality ("many" as a crow's foot, "one" as a double bar), choosing the facing sides of the two cards.

#### Scenario: Many-to-one
- **WHEN** a relation `tasks.project_id → projects.id` is many-to-one
- **THEN** the line shows a crow's foot at `tasks` and a double bar at `projects`

### Requirement: Relation tracing
The canvas SHALL highlight the relations of a hovered or selected table, label each highlighted relation with its cardinality (`1:1`, `1:N`, `N:1` or `N:N`) and `table.column → table.column`, draw labels above the highlighted lines, and dim unrelated tables while hovering.

#### Scenario: Hover a table
- **WHEN** the pointer hovers a table
- **THEN** its relations are highlighted and labeled and tables not related to it are dimmed

#### Scenario: Cardinality label
- **WHEN** the relation `tasks.project_id → projects.id` (many-to-one) is highlighted
- **THEN** its label reads `N:1 tasks.project_id → projects.id` and is drawn on top of the line

### Requirement: Navigation aids
The canvas SHALL provide zoom controls, fit view, a minimap colored by table color, and a dotted background, all following the active theme, with no third-party watermark.

#### Scenario: Theme switch
- **WHEN** the theme changes from dark to light
- **THEN** canvas background, cards, edges and minimap switch to the light tokens

