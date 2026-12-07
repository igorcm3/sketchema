## ADDED Requirements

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
