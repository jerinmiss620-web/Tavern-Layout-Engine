# TLE Core API v3 UI parity and navigation regression audit — 2026-12-07

## Decision

Test Core 0.3.385 is remotely published and integrity-verified, but the UI parity rebuild is not functionally complete. Keep PR #125 draft. Do not promote Stable or treat CI as host acceptance.

This audit was triggered by the user's screenshot and report that the TLE/Organizer entries, proprietary icons and previously completed control-panel changes are missing or disordered.

## Confirmed source-level regressions

### 1. The TLE brand mark was replaced

- Legacy source: `development/organizer/TLE.js`, `createRailControls()` around line 15130. The TLE Engine Hub entry contains a custom SVG flower/petal mark with theme-aware gradients and a ring.
- Active v3 source: `runtime/core/engine-panel.js`, navigation registration around line 174. The entry now uses `fa-solid fa-gears`.
- Result: the TLE-owned brand mark is not present in the active Core API v3 navigation entry. This is a source replacement, not merely a CSS visibility failure.

### 2. Organizer / Information Station / Engine Hub placement is not deterministic

- Core `startAll()` uses `Promise.allSettled(targets.map(...))`. The current Navigation and Information Station initializers are synchronous and the current feed registers Navigation before Information Station, so a clean startup follows that registration order; however, the rail layout is not encoded as a Core-owned mount contract and is fragile to initializer-order changes or late native-drawer insertion by ST/TT.
- Navigation `runtime/features/navigation/index.js` appends one `.tle-v3-nav-items` container to `#top-settings-holder`.
- Information Station `runtime/features/information-station/index.js` inserts itself relative to the custom navigation container's current next sibling, otherwise appending itself. Neither module owns a shared rail-layout coordinator or performs final sibling-order normalization after host drawers are inserted.
- The active v3 code places Engine Hub (`order: 5`) and Organizer (`order: 100`) in the same custom navigation container, before Information Station. That does not match the legacy `syncRail()` sequence: native drawers -> Organizer drawer -> Information Station -> TLE Engine Hub.
- The current v3 registry sorts only within its own list; it cannot express the required interleaving around Information Station.
- The navigation tests assert that both entries exist and can activate, but do not assert the full rail sibling order, late native-drawer insertion, or both module registration orders.

### 3. The active Engine Hub panel is a reduced replacement, not a parity port

Legacy source: `development/organizer/TLE.js`, `createPanel()` around lines 11302–11623 (v0.3.382 reference).

Legacy panel sections include:
- Remote Core/Loader update status, automatic update preference, check/install/adopt Loader actions, and nested module health.
- Engine status, pause and emergency layout restore.
- Navigation interaction settings: PC hamburger and edge-swipe.
- Chat shortcut destination.
- Chat feature controls: Session tools, Mask Hero, chat quick actions, Scroll Bottom, Chat Fade and Chat Fade bottom padding.
- Navigation mode, global-search/Organizer entry visibility and adjustable rail width.
- Information Station per-provider display/quick-switch settings and Companion save/manage actions.
- Optional package management.
- Optional native-section folding settings.
- Layout module status.
- Diagnostic mode, performance sampling, copyable diagnostics, debugger and error clearing.
- Host environment status and author credit.

Active v3 source: `runtime/core/engine-panel.js` (322 lines). It currently renders only Core/API/Loader summary, navigation mode, a Runtime package list, refresh and package-update actions. It does not render the legacy settings/diagnostic sections above.

Some behaviors have moved into feature modules (for example, the workspace header still reads PC-hamburger and global-search settings; Information Station has eight built-in providers; Chat Fade and Mask Hero expose internal setters). That does not restore the missing user-facing controls or prove full parity.

### 4. Migrated setting keys are being confused with migrated behavior

`runtime/core/legacy-settings-migrations.js` contains mappings for legacy keys including edge-swipe, rail width, chat shortcut destination, diagnostic mode, host compatibility and optional folds. These mappings preserve/move settings data; they do not themselves recreate the old controls or apply the old runtime behavior.

Confirmed active-path observations:
- PC hamburger and global search are read by `runtime/features/navigation/workspace-header.js`.
- Navigation mode is read/written by `runtime/features/navigation/index.js`.
- The active Navigation module has no edge-swipe or adjustable-width implementation.
- The active Engine Hub has no chat shortcut destination, chat feature toggles, compatibility controls, optional-fold controls or diagnostics/performance UI.
- Chat Fade's v3 module still listens for the legacy `[data-tle-setting="chat-fade-bottom-padding"]` checkbox, but the active Engine Hub does not render that checkbox.
- Mask Hero has a `setEnabled()` path and reads the legacy enabled key, but the active Engine Hub does not expose its old toggle.
- The old panel's per-provider Information Station preferences are not represented in the current eight-provider renderer; the current renderer registers the eight built-in providers directly.

Do not describe a setting as functionally migrated merely because its key appears in the migration registry.

## What is not yet proven

- The screenshot and source audit prove layout/brand/control-panel regressions, but do not by themselves identify every reported inactive feature.
- Real SillyTavern and TavernAI 2.4 acceptance for Test Core 0.3.385 has not been performed in this audit.
- The current exclusive-surface coordinator has unit coverage, but its real-host interaction with all ST/TT native drawers still needs host acceptance.
- No claim is made that all 90% of reported failures share one root cause.

## Required remediation order

1. Restore the original TLE SVG mark and the legacy entry sequence. Introduce deterministic rail mount points/placement metadata so Navigation, Organizer and Information Station produce the same order regardless of package registration order or late host drawer insertion. Add tests for both startup orders and exact DOM order.
2. Restore the complete Engine Hub panel parity from the v0.3.382 reference. Preserve all prior controls and settings; controls may be grouped into detail pages, but they must not silently disappear. Each control must be wired to its actual active v3 owner, not a decorative checkbox.
3. Audit every legacy setting key against an active v3 reader/writer and visible control. Record one of: preserved and wired, intentionally retired with user approval, or missing. Do not count migration registration as feature completion.
4. Audit Organizer entry, workspace mount, exclusive-surface acquisition/release, and all category/page controls against the legacy behavior. Keep existing Organizer implementation work; do not re-port completed grouping/deletion features.
5. Add explicit UI parity tests for branded icon, nav order, panel sections, settings round-trip, route activation, surface isolation and cleanup.
6. Run targeted package tests, full Core regression and release regression. Then run the same Test candidate in real ST and TT 2.4. Only after both hosts pass may PR #125 leave draft or Stable be considered.

## Release and architecture guardrails

- Current remote Test candidate: Core 0.3.385, Test Loader 0.3.9, Runtime feed 0.3.385, Navigation 1.0.2, Organizer 1.0.1, Information Station 1.0.1.
- Permanent Bootstrap 1.0.6 remains immutable.
- Stable Core 0.3.369, Stable Loader 0.3.9, Stable manifests and Stable pointers remain unchanged.
- Continue on `rebuild/tle-runtime-20261206` and PR #125. Do not create a replacement branch or discard prior commits.
- New immutable package artifacts require new package versions; never overwrite a published package path.
- Test publication is not proof of host acceptance.
