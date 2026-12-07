# erd-canvas Specification

## Purpose
The diagram: table cards, relation lines in crow's foot notation, editing relations by dragging, and navigation.
## Requirements
### Requirement: Table cards
The canvas SHALL render each table as a card with a colored header, the table name, a column count, and one row per column showing a primary key, foreign key or unique icon, the column name, and its type with a nullable marker.

#### Scenario: Foreign key column
- **WHEN** a column is the source of a relation
- **THEN** its row shows the foreign key icon

### Requirement: Crow's foot relations
The canvas SHALL draw each relation as a routed line between the related columns, ending in crow's foot notation that reflects cardinality ("many" as a crow's foot, "one" as a double bar), choosing the facing sides of the two cards. The notation SHALL be drawn as path geometry so it appears in exported images, and a relation whose foreign key is optional SHALL be drawn dashed. Labels SHALL read from the referenced side (`1:N`) and show for the hovered or selected table, or on every line when the dock toggle is on.

#### Scenario: Many-to-one
- **WHEN** a relation `tasks.project_id → projects.id` is many-to-one
- **THEN** the line shows a crow's foot at `tasks` and a double bar at `projects`, labeled `1:N`

#### Scenario: Optional foreign key
- **WHEN** the foreign key column is nullable
- **THEN** the line is dashed

### Requirement: Relation tracing
The canvas SHALL highlight the relations of a hovered or selected table, label each highlighted relation with its cardinality (`1:1`, `1:N`, `N:1` or `N:N`) and `table.column → table.column`, draw labels above the highlighted lines, and dim unrelated tables while hovering.

#### Scenario: Hover a table
- **WHEN** the pointer hovers a table
- **THEN** its relations are highlighted and labeled and tables not related to it are dimmed

#### Scenario: Cardinality label
- **WHEN** the relation `tasks.project_id → projects.id` (many-to-one) is highlighted
- **THEN** its label reads `N:1 tasks.project_id → projects.id` and is drawn on top of the line

### Requirement: Navigation aids
The canvas SHALL provide a dock at the bottom with zoom out, zoom percentage (click for 100%), zoom in, fit view and a minimap toggle; a minimap colored by table color; and a dotted background, all following the active theme, with no third-party watermark. The diagram SHALL be framed once the cards are measured.

#### Scenario: Theme switch
- **WHEN** the theme changes from dark to light
- **THEN** canvas background, cards, edges, dock and minimap switch to the light tokens

### Requirement: Add table from the canvas
The canvas dock SHALL have a prominent "Table" button that adds a table in free space near the center of the view, selects it, opens the inspector and focuses its name.

#### Scenario: Add a table
- **WHEN** the user clicks "Table" in the dock
- **THEN** a `new_table` card appears without overlapping other cards and the inspector opens with the name ready to type

### Requirement: Check badges
Table cards SHALL show an error or warning badge when schema checks find problems in that table, with the messages on hover, and the dock SHALL summarize error and warning counts.

#### Scenario: Table without primary key
- **WHEN** a table has no primary key
- **THEN** its card shows a warning badge reading `Table … has no primary key` on hover

### Requirement: Drag a column to relate tables
Each column row SHALL show connection dots on hover. Dragging one onto another card SHALL open the relation dialog: dropping on a column row proposes that column, dropping elsewhere on the card (or on "New foreign key column") proposes a new column. The referenced side SHALL be the side whose column is a primary key or unique; a generated primary key is never proposed as a foreign key.

#### Scenario: Primary key onto a table
- **WHEN** the user drags `users.id` onto the `posts` card
- **THEN** the dialog proposes a new column `posts.user_id` (bigint, NOT NULL) referencing `users.id`, one-to-many

#### Scenario: Foreign key column onto a table
- **WHEN** the user drags `posts.author_id` onto the `users` card
- **THEN** the dialog proposes `posts.author_id` referencing the primary key of `users`

### Requirement: Relation dialog
The relation dialog SHALL offer one-to-many, one-to-one and many-to-many, explain the choice in a sentence using the table names, let both sides be changed (table, referenced key, new or existing compatible column) or swapped, and offer Required, an index on the foreign key (not in MySQL, which creates one), and ON DELETE / ON UPDATE actions the dialect accepts. It SHALL show the SQL the change adds and refuse invalid relations with the reason. Many-to-many SHALL create a junction table named after both tables.

#### Scenario: Many-to-many
- **WHEN** the user picks many-to-many between `posts` and `tags`
- **THEN** confirming creates `posts_tags(post_id, tag_id)` with a composite primary key and two cascading foreign keys

#### Scenario: Set null on a required column
- **WHEN** the foreign key is required
- **THEN** "Set null" is not available

### Requirement: Edit relations
Clicking a relation line, or a relation in the inspector, SHALL open the dialog for that relation to change its cardinality, required flag and actions, convert it to a junction table, or delete it (optionally with its column).

#### Scenario: Make a relation one-to-one
- **WHEN** the user switches an existing relation to one-to-one and saves
- **THEN** the foreign key column becomes UNIQUE in SQL and the DBML ref uses `-`

