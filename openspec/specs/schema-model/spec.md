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

