## MODIFIED Requirements

### Requirement: Desktop window integration
The desktop window SHALL be draggable from the top bar and leave clear space between the macOS window controls and the logo. Double-clicking empty top bar space SHALL maximize the window, and doing it again SHALL restore it; double-clicks on tabs, buttons and inputs SHALL keep their own meaning.

#### Scenario: macOS title bar
- **WHEN** the app runs in the Wails window on macOS
- **THEN** the logo starts with visible spacing after the window controls and dragging the bar moves the window

#### Scenario: Maximize and restore
- **WHEN** the user double-clicks empty space in the top bar, then double-clicks it again
- **THEN** the window fills the screen, then returns to its previous size

### Requirement: Collapsible side panels
The SQL panel and the inspector SHALL each be collapsible and restorable from fixed buttons at the left and right edges just under the top bar, and with ⌘B (SQL panel) and ⌥⌘B (inspector). Closing the inspector of a selected table SHALL deselect it and hide the panel; selecting a table SHALL show the inspector.

#### Scenario: Close the inspector
- **WHEN** the user clicks the close button of a selected table's inspector
- **THEN** the table is deselected on the canvas and the inspector collapses

#### Scenario: Edge toggle
- **WHEN** the user clicks the button at the left edge under the top bar
- **THEN** the SQL panel collapses and the button stays in place to restore it

#### Scenario: Keyboard toggle
- **WHEN** the user presses ⌘B
- **THEN** the SQL panel collapses, and pressing ⌘B again restores it
