# TLE Test Core v0.3.322

## Gallery Home 1.1.1 · Record Detail Corrections

- Make the character-name action select the target character, invoke the native selected-character editor entry, and verify the real `character_edit` panel plus the displayed character name. Do not trust a potentially stale context `menuType`.
- Remove the unsupported import-age calculation. Show the card author from `data.creator`; when absent, fall back to card tags; show a clear empty state if neither exists.
- Redesign the greeting surface as a read-only preview. Remove per-entry edit/navigation actions and all edit controls from the preview.
- Put the greeting count beside the popup title. Give each greeting a readable preview area; let the whole list scroll, and allow long greeting text to expand naturally instead of trapping it in a tiny nested viewport.
- Use the Tavern-native `#popup_template` / `.popup` structure and theme border tokens.
- Add regression coverage for stale context state, exact editor target verification, author/tag fallback, and read-only greeting layout/teardown.

## Compatibility and release boundary

- Gallery Home module: `1.1.1`, pinned by immutable Commit, SHA-256 and UTF-8 byte size in the Test Manifest.
- Test Core: `0.3.322`; Test Loader: `0.3.8` (unchanged).
- Stable Core `0.3.314`, Stable Loader `0.3.6`, Bootstrap `1.0.6` and published Stable release files remain unchanged.
- Greeting content is displayed as text only; the preview does not mutate the character card, switch chats or open an editor.
