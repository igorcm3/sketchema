## MODIFIED Requirements

### Requirement: Relation tracing
The canvas SHALL highlight the relations of a hovered or selected table, label each highlighted relation with its cardinality (`1:1`, `1:N`, `N:1` or `N:N`) and `table.column → table.column`, draw labels above the highlighted lines, and dim unrelated tables while hovering.

#### Scenario: Hover a table
- **WHEN** the pointer hovers a table
- **THEN** its relations are highlighted and labeled and tables not related to it are dimmed

#### Scenario: Cardinality label
- **WHEN** the relation `tasks.project_id → projects.id` (many-to-one) is highlighted
- **THEN** its label reads `N:1 tasks.project_id → projects.id` and is drawn on top of the line

### Requirement: Navigation aids
The canvas SHALL provide zoom controls, fit view, a minimap colored by table color, and a dotted background, all following the active theme, with no third-party watermark.

#### Scenario: Theme switch
- **WHEN** the theme changes from dark to light
- **THEN** canvas background, cards, edges and minimap switch to the light tokens
