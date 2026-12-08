## MODIFIED Requirements

### Requirement: Project tabs
Open projects SHALL appear as tabs in the title bar. The user SHALL be able to create a project, switch tabs, close a tab, rename a project by double-clicking its tab or from its context menu, delete a project after confirming, and reopen closed projects from an all-projects menu. Closing every tab SHALL show a start screen with recent projects. Each tab SHALL show a color dot for its project and a tooltip with the last edit. Switching to or reopening a project SHALL show a loading state over the workspace and the canvas until the new diagram is framed, instead of flashing the screen.

#### Scenario: Rename a project
- **WHEN** the user double-clicks the "Untitled" tab, types "Inventory" and presses Enter
- **THEN** the tab reads "Inventory" and the stored project is renamed

#### Scenario: Cancel a rename
- **WHEN** the user presses Escape while renaming a tab
- **THEN** the name is unchanged

#### Scenario: Delete a project
- **WHEN** the user chooses "Delete project…" on a tab and confirms
- **THEN** the tab closes and the project is removed from the list (a tombstone is kept so the deletion syncs)

#### Scenario: Switch projects
- **WHEN** the user clicks another project's tab
- **THEN** the tab shows a spinner and the workspace reads "Opening <name>" until the diagram appears
