## ADDED Requirements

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
