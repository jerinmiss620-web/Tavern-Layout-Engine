# TLE Core API v3 UI parity and navigation regression audit — 2026-12-07

## Executive status

Test Core **0.3.385** is the last remotely published Test candidate. Its release bytes and manifest were verified, but it does not contain the later source fixes.

Source candidate **Core 0.3.387** now restores the TLE brand mark, legacy rail order, legacy Engine Hub anchor and first set of chat controls. Targeted Core build, the full Core entry-cutover regression suite and the release regression suite passed. Core 0.3.387 has **not** been published to Test and has **not** passed real ST/TT host acceptance.

Keep PR #125 draft. Do not promote Stable.

## Confirmed regressions and current fixes

### 1. TLE brand mark

Baseline 0.3.385:
- Legacy source `development/organizer/TLE.js`, `createRailControls()` around line 15130, contains the theme-aware flower/petal SVG mark.
- Active v3 `runtime/core/engine-panel.js` replaced it with `fa-solid fa-gears`.

Source correction in 0.3.386:
- Restored the original SVG geometry, gradients and theme variables.
- Engine Hub registers the explicit icon token `tle-engine-mark`; Navigation renders the SVG instead of treating it as a Font Awesome class.
- Regression test asserts the SVG and viewBox.

### 2. Organizer / Information Station / Engine Hub order

Baseline 0.3.385:
- Legacy `syncRail()` explicitly arranged: native Tavern drawers -> Organizer drawer -> Information Station -> TLE Engine Hub.
- The v3 registry sorted only within one custom navigation container. Engine Hub (`order: 5`) and Organizer (`order: 100`) shared that container, while Information Station was inserted as a sibling. That structure could not represent the legacy interleaving.
- Navigation and Information Station each modified `#top-settings-holder` directly, with no explicit cross-module placement contract. The layout was also vulnerable to host-native drawers being inserted late.

Source correction in 0.3.386:
- Core navigation registry now supports explicit `before-info` / `after-info` placement.
- Organizer renders in the before-info slot; Information Station occupies the middle; Engine Hub renders in the after-info slot.
- Navigation normalizes slot placement after native drawer mutations.
- Information Station mounts into the after-info gap when present and has a stable fallback when it starts first.
- New tests exercise both Navigation/Information Station registration orders and assert exact DOM order.
- CI verified both registration-order tests.

### 3. The active Engine Hub panel is a reduced replacement

Legacy source: `development/organizer/TLE.js`, `createPanel()` around lines 11302–11623 (v0.3.382 reference).

Legacy panel sections included:
- Core/Loader update status, automatic update preference, check/install/adopt Loader actions, and nested module health.
- Engine pause and emergency layout restore.
- Navigation interaction settings: PC hamburger and edge-swipe.
- Chat shortcut destination.
- Chat feature controls: Session tools, Mask Hero, chat quick actions, Scroll Bottom, Chat Fade and Chat Fade bottom padding.
- Navigation mode, Organizer/global-search availability and adjustable PC/tablet rail width.
- Information Station per-provider visibility/quick-switch preferences and Companion save/manage actions.
- Optional wallpaper/override packages.
- Optional native-section folding settings.
- Layout module status.
- Diagnostic mode, performance sampling, copyable diagnostics, debugger and error clearing.
- Host environment status and author credit.

Active v3 source at baseline 0.3.385 rendered only Core/API/Loader summary, navigation mode, Runtime package status, refresh and package-update actions. Source candidate 0.3.387 has restored the `#tle-control-panel` anchor and the first chat feature controls (Session Tools, Mask Hero, Chat Quick Actions, Scroll Bottom, Chat Fade and Chat Fade bottom padding), but the remaining navigation, Information Station, optional-package/fold, compatibility and diagnostic sections are still missing. This is a partial parity restoration, not completion.

### 4. Confirmed controls that no longer have an active UI hook

- Baseline 0.3.385 Engine Hub had no `id="tle-control-panel"` and no legacy `data-tle-setting` controls. Source 0.3.387 restores the ID and the six chat feature controls.
- `runtime/features/session-shortcuts/index.js` requires `#tle-control-panel [data-tle-setting="chat-tools-enabled"]` to mount its custom-shortcut settings block. That anchor and checkbox now exist in source 0.3.387; this restores the missing mount point.
- Chat Fade and Scroll Bottom still listen for `[data-tle-setting="chat-fade-enabled"]`, `[data-tle-setting="chat-fade-bottom-padding"]` and `[data-tle-setting="scroll-bottom-enabled"]`. Those controls now exist in Engine Hub and the change events bubble to their owning modules.
- Session Mask exposes `setEnabled()` and uses it to control page visibility. Source 0.3.387 adds a Core-private module API callback and wires the Mask Hero toggle to the active Session Mask API.
- Core Chat Tools now has a master enable/disable API wired to the Engine Hub control.
- The old chat quick-actions container and New / Close / Files buttons are restored in active `runtime/core/chat-tools.js`, with a working enable/disable control.
- The old chat shortcut destination key `tle.chatShortcutDestination` has no active v3 reader. Session Shortcuts uses a different key for its per-device drawer targets; that is not the same setting.
- The active Navigation module does not implement the old edge-swipe gesture or read the old `tle.sidebarInfo.navWidth` setting.
- The active Information Station registers eight built-in providers directly, but does not read the old `tle.sidebarInfo.v1` per-provider visibility/quick-switch configuration.
- The active v3 Engine Hub still has no optional-fold settings, optional wallpaper/override package manager, host-compatibility controls, diagnostic mode or performance-sampling UI.

### 5. Behaviors that remain present

These are not being rewritten unless host evidence shows a regression:
- PC hamburger and global-search visibility preferences are read by the active workspace header.
- Navigation display mode is persisted and applied by Navigation.
- Information Station's eight built-in providers and native jump routes are present.
- Session Companion still contains Save Current / Manage Plans actions in its Chat Tools page.
- Organizer's three-pane workspace, resource grouping, background catalog, batch deletion and content processing modules remain in the active feature tree and have dedicated tests.
- Session Floor, Session Companion, Session Mask, Session Shortcuts, Gallery Home, Chat Fade and Scroll Bottom packages remain in the Test package manifest.

## CI evidence for source candidate 0.3.386

- Full Core entry-cutover regression: PASS.
- Core package build: `core@0.3.386`, 392,711 bytes.
- Navigation package build: `navigation@1.0.3`, 50,993 bytes.
- Information Station package build: `information-station@1.0.2`, 16,966 bytes.
- Organizer package build: `organizer@1.0.2`, 229,726 bytes.
- Both rail-order registration-order tests: PASS.
- Release regression: PASS.
- These are automated tests; they do not prove ST/TT host acceptance.

## Required remediation order

1. [x] Restore the TLE flower SVG mark and legacy rail sequence in source candidate 0.3.386.
2. [ ] Restore Engine Hub panel parity, retaining the old controls and wiring each one to a real active v3 owner. A compact settings/detail-page layout is acceptable; decorative or inert toggles are not.
3. [ ] Audit every legacy setting key against an active v3 reader/writer and visible control. Classify each as preserved and wired, missing, or intentionally retired only with user approval.
4. [ ] Restore the chat-tools master toggle, Mask Hero toggle, chat quick actions, Scroll Bottom, Chat Fade and custom-shortcut settings UI.
5. [ ] Restore edge-swipe, adjustable rail width, chat shortcut destination, per-provider Information Station preferences, optional packages/folds and diagnostics/performance tools.
6. [ ] Audit Organizer entry, workspace mount, exclusive-surface acquisition/release and all page controls against legacy behavior. Do not re-port already-completed grouping/deletion features.
7. [ ] Add panel parity tests for all controls, settings round-trip, route activation, surface isolation and cleanup.
8. [ ] Run targeted package tests, full Core/release regressions, then the same Test candidate in real ST and TT 2.4. Keep PR #125 draft until both hosts pass.

## Release and architecture guardrails

- Last remote Test candidate: Core 0.3.385, Test Loader 0.3.9, Runtime feed 0.3.385, Navigation 1.0.2, Information Station 1.0.1, Organizer 1.0.1.
- Source candidate 0.3.386: Navigation 1.0.3, Information Station 1.0.2, Organizer 1.0.2. Not yet published.
- Permanent Bootstrap 1.0.6 remains immutable.
- Stable Core 0.3.369, Stable Loader 0.3.9, Stable manifests and Stable pointers remain unchanged.
- Continue on `rebuild/tle-runtime-20261206` and PR #125. Do not create a replacement branch or discard prior commits.
- New immutable package artifacts require new package versions; never overwrite a published package path.
- Test publication is not proof of host acceptance.


## Update 2026-12-07 — Core 0.3.387 source candidate

Restored in source and verified by CI:
- `#tle-control-panel` compatibility anchor.
- Session Tools master toggle.
- Mask Hero toggle wired through the Core-private module API callback.
- Chat Quick Actions toggle and New / Close / Files native actions.
- Scroll Bottom, Chat Fade and Chat Fade bottom-padding controls, using the existing owning-module change listeners.
- Core module APIs are now available to Core-owned controls while their package is active, but are not exposed on the feature-package runtime object.

CI:
- Full Core entry-cutover regression: PASS.
- Affected Core scope: 23 test files, PASS.
- Core build: `core@0.3.387`, 404,150 bytes.
- Chat Tools master/quick-action test: PASS.
- Core module API lifecycle/privacy test: PASS.
- Release regression: PASS.

Still missing from Engine Hub parity:
- PC hamburger, Organizer/global-search, edge-swipe and adjustable rail-width controls.
- Chat shortcut destination.
- Information Station per-provider visibility and quick-switch preferences.
- Optional packages, optional folds and host-compatibility settings.
- Diagnostic mode, performance sampling, copyable diagnostics, debugger/error clearing and host environment status.
- Full automatic-update/Loader controls and emergency Core restore.

Core 0.3.387 is a source candidate only. It has not been published to Test; real ST and TT 2.4 acceptance has not occurred.


## Correction to the affected-scope diagnosis

The affected-scope script already maps `runtime/features/navigation/` and `tests/runtime/navigation/` to the Navigation scope. The earlier Navigation test did not appear in the log because `runtime/packages.json` changed, which intentionally selected all scopes, and the Organizer integration test stopped the suite before the later Navigation scope. This was not a missing path mapping. The actual startup defect was the Navigation module calling `syncEdgeSwipe()` before that function had been inserted. The missing implementation is now added; the full suite must pass before this source candidate is considered valid.
