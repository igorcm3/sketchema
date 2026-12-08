## ADDED Requirements

### Requirement: Account menu
The top bar SHALL end with an avatar button after the theme button. Signed out it SHALL show a generic avatar; signed in, the person's initials and a sync status dot. Its menu SHALL show the account and sync status and offer Profile, Settings, Sync now and Sign in or Sign out.

#### Scenario: Signed out
- **WHEN** a signed-out person opens the avatar menu
- **THEN** it reads "Not signed in" and offers "Sign in to sync…"

### Requirement: Settings
Settings SHALL open as a centered modal with a sidebar of sections: Profile, Preferences, Account, Projects & data and About. Profile SHALL edit the display name; Preferences SHALL set theme, relation labels, default dialect for new projects and, on desktop, the cloud server; Account SHALL sign in, create an account, show the session and sync status and sign out; Projects & data SHALL show how many projects are on this device and in the cloud, the last change, where data is saved and the project list. ⌘, (Ctrl+, elsewhere) SHALL open Settings.

#### Scenario: Open settings from the avatar
- **WHEN** the user picks Settings in the avatar menu
- **THEN** the settings modal opens on Preferences with the sidebar on the left

#### Scenario: Project count
- **WHEN** the user opens Projects & data with two local projects
- **THEN** "On this device" reads 2 and "Last change" shows the most recent edit
