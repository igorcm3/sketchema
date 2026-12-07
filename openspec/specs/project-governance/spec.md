# project-governance Specification

## Purpose
How the project is licensed, reviewed and built: license and CLA, maintainer-only merges, CI.
## Requirements
### Requirement: License and contributions
The repository SHALL be licensed under AGPL-3.0, require contributors to accept the CLA, and document contribution steps in CONTRIBUTING.md.

#### Scenario: New contributor
- **WHEN** someone opens their first pull request
- **THEN** the CLA must be accepted before it can be merged

### Requirement: Maintainer review gate
Changes to `main` SHALL go through pull requests approved by the code owner (`@igorcm3`); force pushes and branch deletion SHALL be blocked.

#### Scenario: Direct push
- **WHEN** a non-maintainer tries to push to `main`
- **THEN** the push is rejected

### Requirement: Continuous integration
CI SHALL run core tests and the frontend build on every push and pull request, and build the desktop app on macOS, Windows and Linux.

#### Scenario: Pull request
- **WHEN** a pull request is opened
- **THEN** tests, frontend build and desktop builds run and report status

