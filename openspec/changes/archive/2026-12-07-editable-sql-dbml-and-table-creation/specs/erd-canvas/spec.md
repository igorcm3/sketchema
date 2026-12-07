## MODIFIED Requirements

### Requirement: Navigation aids
The canvas SHALL provide a dock at the bottom with zoom out, zoom percentage (click for 100%), zoom in, fit view and a minimap toggle; a minimap colored by table color; and a dotted background, all following the active theme, with no third-party watermark. The diagram SHALL be framed once the cards are measured.

#### Scenario: Theme switch
- **WHEN** the theme changes from dark to light
- **THEN** canvas background, cards, edges, dock and minimap switch to the light tokens

## ADDED Requirements

### Requirement: Add table from the canvas
The canvas dock SHALL have a prominent "Table" button that adds a table in free space near the center of the view, selects it, opens the inspector and focuses its name.

#### Scenario: Add a table
- **WHEN** the user clicks "Table" in the dock
- **THEN** a `new_table` card appears without overlapping other cards and the inspector opens with the name ready to type

### Requirement: Check badges
Table cards SHALL show an error or warning badge when schema checks find problems in that table, with the messages on hover, and the dock SHALL summarize error and warning counts.

#### Scenario: Table without primary key
- **WHEN** a table has no primary key
- **THEN** its card shows a warning badge reading `Table … has no primary key` on hover
