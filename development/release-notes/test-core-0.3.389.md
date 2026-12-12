# Test Core 0.3.389

## Restore the return-to-chat shortcut and destination setting

- Restore the dedicated top-right return-to-chat control when a TLE surface, native drawer, prompt editor or modal overlay is active.
- Keep the control separate from the Chat Tools ellipsis and from custom Session Shortcuts.
- "Current chat" closes active TLE surfaces, native drawers and the prompt editor without changing the current conversation.
- "Welcome screen" performs the same cleanup, then invokes the Tavern-native `/closechat` command with the captured chat key to prevent acting on a newly switched chat.
- Add the original destination selector to the Core Engine Hub and persist `tle.chatShortcutDestination`.
- Expose narrow close APIs from Organizer and Navigation so the Core-owned return shortcut can close active TLE workspaces without reaching into package internals.
- Observe relevant surface/drawer state changes to keep the return shortcut visibility synchronized.

## Versions

- Core 0.3.389
- Navigation 1.0.5
- Information Station 1.0.2
- Organizer 1.0.3
- Test Loader 0.3.9

## Release constraints

- Test-only source candidate; not published by this commit.
- Stable Core 0.3.369 and Stable Loader 0.3.9 unchanged.
- Permanent Bootstrap 1.0.6 unchanged.
- Real ST and TT 2.4 host acceptance remains required.
