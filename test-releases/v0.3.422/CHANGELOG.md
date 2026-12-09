# v0.3.422

# TLE Core 0.3.422

## Visual restoration

Restores TLE-owned controls to the established Stable 0.3.369 visual design without rolling back the Core API v3 migration or completed feature work.

- Restores the TLE hamburger menu, Engine Hub entry, workspace actions and chat shortcut styling.
- Restores the Information Station copy, quick-switch and jump-control appearance.
- Restores the original Quick UI popup surface, option rows and close control.
- Restores Organizer group tags and resource filters.
- Restores Gallery chat actions and description-edit controls.
- Restores Companion worldbook menu styling and custom session shortcut buttons.

## Control styling rules

- Native Tavern checkboxes, inline drawers, selects and inputs continue to use the active UI theme.
- TLE-owned controls keep their own established appearance; they are not converted to generic Tavern menu buttons.
- `.menu_button` text remains on one line without forcing its parent Flex/Grid container to stay on one line.
- TLE-owned panels and dialogs retain 5px scrollbars.

## Compatibility and release scope

- Stable Core 0.3.369 is unchanged.
- Stable Loader 0.3.9 is unchanged.
- Test Loader 0.3.11 is unchanged.
- Permanent Bootstrap 1.0.6 is unchanged.
- SillyTavern and TavernAI continue to use the same Test feed.
