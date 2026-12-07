# schema-model Specification

## Purpose
TBD - created by archiving change bootstrap-foundation. Update Purpose after archive.
## Requirements
### Requirement: Canonical schema model
The system SHALL represent a database schema as a serializable `SchemaModel` containing the target dialect, tables (columns, indexes, note, color), relations with cardinality and referential actions, enums, and a canvas layout keyed by table id.

#### Scenario: Empty schema
- **WHEN** an empty schema is created for the `mysql` dialect
- **THEN** it has version 1, dialect `mysql`, and no tables, refs, enums or layout entries

#### Scenario: Table ids
- **WHEN** a table id is built for table `users` with and without schema `auth`
- **THEN** the ids are `auth.users` and `users` respectively

### Requirement: Layout independent of table definitions
The system SHALL store table positions separately from table definitions so that replacing table definitions does not discard positions.

#### Scenario: Reordering columns keeps position
- **WHEN** the columns of a table are reordered
- **THEN** the table's canvas position is unchanged

### Requirement: DDL preview
The system SHALL generate DDL from the model for PostgreSQL, MySQL and SQLite, quoting identifiers per dialect and emitting primary keys, NOT NULL, UNIQUE, defaults, enums (PostgreSQL types, MySQL inline), indexes, comments (PostgreSQL `COMMENT ON`, MySQL `COMMENT`) and foreign keys (`ALTER TABLE` in PostgreSQL and MySQL, inline constraints in SQLite).

#### Scenario: MySQL auto increment
- **WHEN** DDL is generated for MySQL from a table with an auto-increment `id`
- **THEN** the column is emitted as `` `id` bigint AUTO_INCREMENT ``

#### Scenario: SQLite inline primary key
- **WHEN** DDL is generated for SQLite from a table whose single primary key auto-increments
- **THEN** the key is emitted inline as `PRIMARY KEY AUTOINCREMENT` and no table-level `PRIMARY KEY (...)` clause is added

#### Scenario: SQLite foreign keys
- **WHEN** DDL is generated for SQLite from a model with relations
- **THEN** each relation is a `CONSTRAINT ... FOREIGN KEY` line inside its table's `CREATE TABLE`

### Requirement: Column rename keeps relations
Renaming columns SHALL update every relation and index that references them, apply all renames of one operation at once, and reject empty names, duplicate names within a table, and unknown columns.

#### Scenario: Rename a referenced primary key
- **WHEN** `projects.id` is renamed to `code`
- **THEN** every relation pointing at `projects.id` points at `projects.code` and canvas positions are unchanged

#### Scenario: Duplicate name
- **WHEN** a column is renamed to a name another column of the same table already has
- **THEN** the rename is rejected with an error

### Requirement: Cascade rename suggestions
The system SHALL list foreign key columns in other tables that reference a renamed column and suggest a new name following the same convention (exact, `snake_case` suffix, or `camelCase` suffix), or no suggestion when none matches.

#### Scenario: Snake case suggestion
- **WHEN** `projects.id` is renamed to `code` and `tasks.project_id` references it
- **THEN** `tasks.project_id` is listed with the suggestion `project_code`

### Requirement: Parse SQL and DBML
The system SHALL parse PostgreSQL, MySQL and SQLite DDL and DBML into the canonical model. On failure it SHALL return diagnostics with a 1-based line and column and a readable message, and SHALL say when a token is a type of another dialect.

#### Scenario: Syntax error
- **WHEN** the SQL contains `id int,,` on line 2
- **THEN** a diagnostic at line 2 reads `Unexpected ','`

#### Scenario: Type from another dialect
- **WHEN** MySQL DDL uses `timestamptz`
- **THEN** the diagnostic says `timestamptz is a PostgreSQL type, not available in MySQL`

### Requirement: SQL and DBML are interchangeable
For any model, generating SQL or DBML and parsing it back SHALL produce the same text again, and SQL parsed and written as DBML SHALL equal the DBML generated directly (and the reverse), in PostgreSQL, MySQL and SQLite.

#### Scenario: Write DBML, get SQL
- **WHEN** the user adds `Table invoices { id bigint [pk, increment] team_id bigint [ref: > teams.id] }` in DBML
- **THEN** the SQL shows `CREATE TABLE "invoices"` and `ALTER TABLE "invoices" ADD CONSTRAINT "fk_invoices_team_id"`

### Requirement: Applying text keeps the canvas
Applying a parsed model SHALL keep each table's canvas position and color by table id, treat a single removed-and-added table as a rename that keeps its place, and place new tables beside the diagram.

#### Scenario: Rename a table in SQL
- **WHEN** the user renames `teams` to `groups` in the SQL
- **THEN** the `groups` card stays where `teams` was and its relations follow

### Requirement: Dialect conversion
Switching the dialect SHALL map column types and common defaults to the nearest equivalent so the generated SQL parses in the new dialect.

#### Scenario: PostgreSQL to MySQL
- **WHEN** the dialect changes from PostgreSQL to MySQL
- **THEN** `timestamptz` becomes `timestamp`, `jsonb` becomes `json`, `uuid` becomes `char(36)` and `now()` becomes `CURRENT_TIMESTAMP`

### Requirement: Table and column commands
The model SHALL support adding, renaming and deleting tables (relations and position follow) and adding, updating and deleting columns (relations and indexes that use a deleted column are removed). Names SHALL be valid identifiers and unique.

#### Scenario: New table
- **WHEN** a table is added
- **THEN** it is named `new_table` (or `new_table_2`, …) and has an auto-increment primary key `id`

