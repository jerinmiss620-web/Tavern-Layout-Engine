# TLE Test Core v0.3.321

## Gallery Home 1.1.0 · Record Detail Upgrade

- Fix the record-detail character-name action so it opens the selected character's native edit panel after selecting the character.
- Replace the unreliable native greeting page-counter popup with a TLE-owned preview list built from the host's `#popup_template` and `.popup` styles.
- Keep each greeting preview in a bounded, independently scrollable area; use SmartTheme/native popup colors instead of fixed colors.
- Add a per-entry `定位编辑` action: the default greeting focuses `#firstmessage_textarea`; alternate greetings open the native alternate-greeting editor and focus the matching indexed textarea.
- Greeting previews remain read-only and do not switch chats or start generation.
- Show host favorite status and the number of calendar days since the character was added to the current Tavern library.
- Arrange detail content into three rows: name/worldbook, metadata/actions, description.
- Define desktop description spacing defaults while retaining mobile-specific overrides.
- Rebuild the Core-owned Gallery fallback from the same authoritative source as the remote module.

## Compatibility and release boundary

- Gallery Home module: `1.1.0`, pinned by immutable Commit, SHA-256 and UTF-8 byte size in the Test Manifest.
- Test Core: `0.3.321`; Test Loader: `0.3.8` (unchanged).
- Stable Core `0.3.314`, Stable Loader `0.3.6`, Bootstrap `1.0.6` and the published Stable release files remain unchanged.
- Older host versions without the alternate-greetings field continue to show the default first message when available.
- Greeting content is displayed as text only; this feature does not mutate the character card, switch chats or start generation.
