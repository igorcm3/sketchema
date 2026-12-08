## ADDED Requirements

### Requirement: Version history sync
While signed in, a project's versions SHALL sync with the cloud whenever the project syncs, newest `updatedAt` winning per version, so History shows edits from every device with their authors. Versions of one account SHALL never be visible to another.

#### Scenario: Edit on another device
- **WHEN** the user edits a project on another device and this device syncs
- **THEN** History here lists that edit with its author
