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

