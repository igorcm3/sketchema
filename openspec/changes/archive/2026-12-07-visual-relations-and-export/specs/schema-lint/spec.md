## ADDED Requirements

### Requirement: Many-to-many needs a junction table
The checks SHALL warn about each many-to-many relation, since SQL cannot express it without a junction table.

#### Scenario: DBML many-to-many
- **WHEN** the model has `Ref: posts.id <> tags.id`
- **THEN** a warning says `posts <> tags is many-to-many; SQL needs a junction table`
