# TLE Test Core v0.3.321

## Session Shortcuts · 会话侠双击快捷入口

- Reuse the existing chat ellipsis button: single click opens Session Hero; double click executes the configured native jump.
- Add an existing-settings selector for Tavern Helper script management (default), current-character bound World Book, or disabled.
- Open SillyTavern's native Extensions drawer, expand Tavern Helper's native collapsible section, switch to its native Script tab, wait for the script lists to settle, and scroll the last visible script to the bottom of the viewport.
- Reuse Core's existing character-bound World Book navigation; no replacement editor or duplicate script manager is created.
- Keep the new navigation logic in the independently downloadable `session.shortcuts@1.0.0` child module.

## Compatibility and release boundaries

- Stable Core v0.3.314, Stable Loader 0.3.6, Bootstrap 1.0.6 and Stable API v2 manifest remain unchanged.
- Test Loader 0.3.8 is retained; no loader replacement is required.
- The unresolved Gallery Home / Record Detail navigation issue remains a separate workstream and does not gate this shortcut module's automated regression.
