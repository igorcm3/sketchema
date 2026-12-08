## ADDED Requirements

### Requirement: Version history
Each project SHALL keep versions of its schema: when it is first opened (baseline) and after each save, with the author, the time, the actions taken since the previous version, and the generated SQL and DBML. Saves by the same author within a minute SHALL update the latest version instead of adding one. The desktop app SHALL keep up to 500 versions per project in its SQLite database; the browser SHALL keep the latest 60. Deleting a project SHALL delete its versions.

#### Scenario: Merged edits
- **WHEN** the user renames two columns within thirty seconds
- **THEN** History shows one new version listing both renames
