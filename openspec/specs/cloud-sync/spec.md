# cloud-sync Specification

## Purpose
Sketchema works offline and signed out; an optional account keeps a cloud copy of each project and syncs it between devices, served by the same Go code as the desktop app.
## Requirements
### Requirement: Optional account
The app SHALL work fully offline and signed out. A person SHALL be able to create an account with a name, email and password (8 characters or more), sign in, edit their name and sign out. Signing out SHALL keep projects on the device. Passwords SHALL be stored only as bcrypt hashes and sessions only as hashes of their tokens; sessions SHALL expire after 90 days.

#### Scenario: Create an account
- **WHEN** a signed-out person opens Settings → Account, chooses "Create account" and submits a name, email and password
- **THEN** they are signed in, the avatar shows their initials, and their local projects are uploaded

#### Scenario: Wrong password
- **WHEN** someone signs in with a wrong password
- **THEN** they see "Wrong email or password" and stay signed out

### Requirement: Project sync
While signed in, every project SHALL have a cloud copy. A saved change SHALL be sent shortly after it is saved, and a full sync SHALL run on sign in, every two minutes, when the window regains focus and when the device is back online. For each project the copy with the newest `updatedAt` SHALL win. Deleting a project SHALL delete it on every device. Projects of one account SHALL never be visible to another.

#### Scenario: Edit on another device
- **WHEN** a project is renamed on another device and this device syncs
- **THEN** the tab here shows the new name

#### Scenario: Delete on another device
- **WHEN** a project is deleted on another device and this device syncs
- **THEN** the project disappears from this device too

#### Scenario: Offline
- **WHEN** the server cannot be reached
- **THEN** editing continues locally and the avatar menu reads "Offline"

### Requirement: Cloud server
The same Go code as the desktop app SHALL run as a server that stores accounts and projects in SQLite, exposes the JSON API under `/api`, and serves the web build of the app. It SHALL allow the desktop app and configured origins through CORS, limit sign-in attempts per IP, and be configurable through `SKETCHEMA_ADDR`, `SKETCHEMA_DB`, `SKETCHEMA_ALLOWED_ORIGINS` and `SKETCHEMA_TRUST_PROXY`.

#### Scenario: Web app
- **WHEN** a browser opens the server's root URL
- **THEN** the Sketchema web app loads and signs in against the same server

### Requirement: Version history sync
While signed in, a project's versions SHALL sync with the cloud whenever the project syncs, newest `updatedAt` winning per version, so History shows edits from every device with their authors. Versions of one account SHALL never be visible to another.

#### Scenario: Edit on another device
- **WHEN** the user edits a project on another device and this device syncs
- **THEN** History here lists that edit with its author

