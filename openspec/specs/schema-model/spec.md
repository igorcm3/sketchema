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
The system SHALL generate DDL from the model for PostgreSQL, MySQL and SQLite, quoting identifiers per dialect and emitting primary keys, NOT NULL, UNIQUE, defaults and foreign keys.

#### Scenario: MySQL auto increment
- **WHEN** DDL is generated for MySQL from a table with an auto-increment `id`
- **THEN** the column is emitted as `` `id` bigint AUTO_INCREMENT ``

#### Scenario: SQLite inline primary key
- **WHEN** DDL is generated for SQLite from a table whose single primary key auto-increments
- **THEN** the key is emitted inline as `PRIMARY KEY AUTOINCREMENT` and no table-level `PRIMARY KEY (...)` clause is added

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

