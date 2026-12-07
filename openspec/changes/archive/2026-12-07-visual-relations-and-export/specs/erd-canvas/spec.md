## MODIFIED Requirements

### Requirement: Crow's foot relations
The canvas SHALL draw each relation as a routed line between the related columns, ending in crow's foot notation that reflects cardinality ("many" as a crow's foot, "one" as a double bar), choosing the facing sides of the two cards. The notation SHALL be drawn as path geometry so it appears in exported images, and a relation whose foreign key is optional SHALL be drawn dashed. Labels SHALL read from the referenced side (`1:N`) and show for the hovered or selected table, or on every line when the dock toggle is on.

#### Scenario: Many-to-one
- **WHEN** a relation `tasks.project_id → projects.id` is many-to-one
- **THEN** the line shows a crow's foot at `tasks` and a double bar at `projects`, labeled `1:N`

#### Scenario: Optional foreign key
- **WHEN** the foreign key column is nullable
- **THEN** the line is dashed

## ADDED Requirements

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
