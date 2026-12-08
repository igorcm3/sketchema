# schema-lint Specification

## Purpose
Offline checks that catch schema mistakes and suggest improvements, shown wherever the schema is edited.
## Requirements
### Requirement: Offline schema checks
The system SHALL check the model without network access and report issues as errors (schema is invalid), warnings (likely mistakes) or info (suggestions): no columns, no primary key, duplicate column, broken relation, foreign key type mismatch, foreign key target not unique, foreign key without index (PostgreSQL), `*_id` column without relation, custom type, timestamp without time zone (PostgreSQL), varchar without length (MySQL) and mixed camelCase/snake_case naming.

#### Scenario: Type mismatch
- **WHEN** `posts.author_id integer` references `users.id bigint`
- **THEN** a warning says `posts.author_id is integer but references users.id (bigint)`

### Requirement: Checks everywhere
Checks SHALL appear in the SQL and DBML editors (underlined at the table or column, and listed with their line), in the inspector (per table and per column, and the full list in the overview), on canvas cards (error and warning badges) and as a summary in the canvas dock. Selecting a check SHALL reveal its line and select its table.

#### Scenario: Jump to a check
- **WHEN** the user clicks a check in the list under the SQL editor
- **THEN** the editor scrolls to its line and the table is selected on the canvas

### Requirement: Many-to-many needs a junction table
The checks SHALL warn about each many-to-many relation, since SQL cannot express it without a junction table.

#### Scenario: DBML many-to-many
- **WHEN** the model has `Ref: posts.id <> tags.id`
- **THEN** a warning says `posts <> tags is many-to-many; SQL needs a junction table`

### Requirement: Quick fixes
A check with an obvious fix SHALL show a light bulb next to it in the inspector and the Problems list, and offer the fix as an editor diagnostic action. Choosing it SHALL apply the fix as one undoable step and the check SHALL disappear. Fixes: add an index for an unindexed foreign key; make `id` the primary key or add an `id` primary key; relate a `*_id` column to its table (aligning the column type); change `timestamp` to `timestamptz` keeping the precision; use `varchar(255)`; change a foreign key column to its target's type; replace a many-to-many relation with a junction table; make a referenced column unique. Checks that need a decision (such as mixed naming) SHALL offer no fix.

#### Scenario: Index a foreign key
- **WHEN** the user clicks the light bulb on "Index tasks(project_id) to speed up joins and deletes on projects"
- **THEN** `CREATE INDEX` on `tasks(project_id)` appears in the SQL, the check disappears and the dock count drops by one

### Requirement: Translatable checks
Each check SHALL carry its rule and the values its message is built from (table, column, target, types), so the interface can show it in the chosen language.

#### Scenario: Check in Spanish
- **WHEN** the interface is in Spanish and a table has no primary key
- **THEN** the check reads "La tabla users no tiene clave primaria"

