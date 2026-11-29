# v0.3.315

## Phase 3.3 · Session Mask
- Keep Mask Hero extracted as the independent `session.mask@1.0.0` child module.
- Preserve the existing Mask Hero plan storage, avatar IndexedDB, unified scope and reversible DOM transforms.

## Phase 3.4 · Session Companion
- Extract Companion role plans, default plans, day/night scheduling and preset-entry role state into `session.companion@1.0.0`.
- Preserve the existing `tle.companion.v1` localStorage schema and saved role/preset data.
- Move Companion page rendering, CSS, click handling, startup and teardown out of Core.
- Add a lifecycle-scoped Quick UI Core service for native resource controls and modal ownership.
- Route chat-change handling through the Core `chat-context` lifecycle service.
- Keep `session.floor`, `session.mask` and `session.companion` as independently downloadable children of `session`.

## Validation
Automated module lifecycle, storage compatibility, Core baseline and full regression checks are pending. This Test candidate does not change Stable Core v0.3.313, Stable Loader v0.3.6, Bootstrap v1.0.6 or `modules/stable.json`.
