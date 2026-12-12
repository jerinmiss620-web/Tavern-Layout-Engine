# TLE Core API v3 functional-parity audit — 2026-12-06

## Decision

Test Core v0.3.383 is not ready for ST/TT host acceptance, merge, or Stable promotion. Integrity and release regression checks do not prove feature parity.

## Confirmed omissions

1. **TLE Engine Hub / dedicated control panel**
   - The legacy implementation creates the TLE rail entry and dedicated control panel in `development/organizer/TLE.js` (`createRailControls()`, `createPanel()`).
   - The v3 `runtime/features/navigation/index.js` only positions native drawers and renders items from `ui-navigation`.
   - The v3 runtime package catalog has no Engine Hub / control-panel package or equivalent route contribution.

2. **Workspace header and navigation controls**
   - The legacy implementation creates `Hello, User`, persona switch, global search trigger, dock toggle, and hamburger in `createRailControls()`.
   - The v3 Navigation package does not create these controls or their interaction handlers.

3. **Information Station**
   - The v3 `information-station` package renders only items from `ui-info.snapshot()` and hides itself when the snapshot is empty.
   - Core creates an empty `ui-info` registry. No current v3 feature package registers migrated information providers.
   - Therefore the station has no rows and remains hidden even when the Information Station package is active.

4. **Session Recent Chats**
   - Core Chat Tools creates the existing panel and builds tabs exclusively from the Session Page Registry.
   - Current v3 Session modules register Floor, Companion, and Mask pages; no Recent Chats page is registered.
   - The old Recent Chats implementation was part of the legacy Session parent/Core page and was not migrated.

## Evidence paths

- `runtime/packages.json`
- `runtime/core/index.js`
- `runtime/core/chat-tools.js`
- `runtime/core/ui-registries.js`
- `runtime/features/navigation/index.js`
- `runtime/features/information-station/index.js`
- `runtime/features/session-floor/index.js`
- `runtime/features/session-companion/index.js`
- `runtime/features/session-mask/index.js`
- `development/organizer/TLE.js` (legacy reference implementation)
- `modules/PHASE-3-INVENTORY.md` (legacy feature ownership and Recent Chats contract)

## Required implementation order

1. Restore Engine Hub entry and dedicated panel as v3-owned surfaces.
2. Restore workspace header, persona switch, global search, dock and hamburger controls.
3. Restore Information Station providers, settings, quick actions and navigation mode behavior.
4. Restore Recent Chats as a page in the existing Core Chat Tools UI, preserving ST/TT native chat switching.
5. Add tests that fail if any of the above surfaces are absent, hidden unexpectedly, unregistered or non-actionable.
6. Run full CI and affected-package CI; only then perform same-candidate ST and TT 2.4 acceptance.

## Release guardrails

- Keep this work on `rebuild/tle-runtime-20261206`.
- Keep PR #125 draft.
- Do not merge or promote Test v0.3.383 to Stable in its current state.
- Do not change Stable Core, Stable Loader, Stable manifests or Stable pointers.
- Permanent Bootstrap 1.0.6 remains byte-for-byte unchanged.
- Do not load the old monolithic Core alongside Core API v3.
