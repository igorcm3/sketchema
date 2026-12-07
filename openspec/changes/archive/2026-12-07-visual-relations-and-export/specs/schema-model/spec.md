## MODIFIED Requirements

### Requirement: DDL preview
The system SHALL generate DDL from the model for PostgreSQL, MySQL and SQLite, quoting identifiers per dialect and emitting primary keys, NOT NULL, UNIQUE, defaults, enums (PostgreSQL types, MySQL inline), indexes, comments (PostgreSQL `COMMENT ON`, MySQL `COMMENT`) and foreign keys (`ALTER TABLE` in PostgreSQL and MySQL, inline constraints in SQLite). A many-to-many relation SHALL NOT produce a foreign key; the DDL SHALL state in a comment that it needs a junction table.

#### Scenario: MySQL auto increment
- **WHEN** DDL is generated for MySQL from a table with an auto-increment `id`
- **THEN** the column is emitted as `` `id` bigint AUTO_INCREMENT ``

#### Scenario: SQLite inline primary key
- **WHEN** DDL is generated for SQLite from a table whose single primary key auto-increments
- **THEN** the key is emitted inline as `PRIMARY KEY AUTOINCREMENT` and no table-level `PRIMARY KEY (...)` clause is added

#### Scenario: SQLite foreign keys
- **WHEN** DDL is generated for SQLite from a model with relations
- **THEN** each relation is a `CONSTRAINT ... FOREIGN KEY` line inside its table's `CREATE TABLE`

#### Scenario: Many-to-many
- **WHEN** DDL is generated from a DBML `Ref: posts.id <> tags.id`
- **THEN** no `FOREIGN KEY` is emitted and a comment says it needs a junction table

## ADDED Requirements

### Requirement: Relation commands
The core SHALL provide commands to create a relation (existing column, or a new column typed like the referenced key), create a many-to-many junction table, change a relation's cardinality and actions, delete it with or without its column, and preview the SQL a change adds. One-to-one SHALL make the foreign key UNIQUE. Creating SHALL fail with a reason when the referenced column is not a primary key or unique, the types differ, the column name is taken, or the column already references another table.

#### Scenario: Junction table in SQLite
- **WHEN** a junction is created between `posts` and `tags` in SQLite
- **THEN** the generated SQL parses back with both foreign keys and no checks report errors or warnings

### Requirement: One-to-one from SQL
Parsing SQL SHALL mark a relation one-to-one when its foreign key columns are also unique (UNIQUE, primary key or unique index).

#### Scenario: Unique foreign key
- **WHEN** SQL declares `"user_id" bigint UNIQUE` with a foreign key to `users`
- **THEN** the relation is one-to-one
