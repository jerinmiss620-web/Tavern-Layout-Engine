# TLE Runtime Rebuild

**Status:** Source-level ports for ten independent Core API v3 packages and isolated CI are complete. Test Core 0.3.382 is published for the no-reload theme fix, but the active Core still runs the legacy API v2 Module Kernel/Loader and does not consume the v3 Runtime feed. Real ST/TT acceptance is pending; rebuild is NOT RELEASE-READY.  
**Branch:** `rebuild/tle-runtime-20261206`  
**Current main ancestry:** `main@6aa932fb734e074b5b45e7648f2c19315a38a7e1`  
**Original rebuild baseline:** `86bb2e7eb44c7ca47a993ff76bd72853dce159fa`  
**Date:** 2026-12-06

## 1. Decision and scope

The current TLE runtime, Loader Runtime, Core, module lifecycle, UI shell, manifests, tests and supporting delivery code are being treated as a rebuild scope. This is not another incremental patch series and is not a request to merge the current Organizer extraction.

The only immutable implementation/install artifact is **Permanent Bootstrap 1.0.6**. Everything after it may be redesigned, provided the public Bootstrap contract and existing user data remain compatible.

A rebuild must preserve existing user-visible capabilities. No feature is removed merely because its current implementation is inconvenient to port. No new runtime is promoted to Stable until the user has accepted it in both SillyTavern and TauriTavern.

## 2. Frozen Bootstrap contract

The following published artifacts are immutable and must not be edited, regenerated, renamed, replaced, or require re-import:

- `loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js` — Git blob `29dc8fe6205153ff808fc18757427c1cf538fd92`.
- `loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.json` — Git blob `4312934ca1bf3c09d281cd50a35162388816d39d`.
- Public install entry remains the existing Bootstrap 1.0.6 entry.

Bootstrap's observed Loader contract must remain satisfied:

- Host global: `window.__TLE_REMOTE_LOADER_STABLE_V1__`.
- `bootstrapManaged === true`.
- `version` matches the pinned Loader release.
- `channel === 'stable'`.
- `getInfo()`, `checkRemote()`, `loadRemote()`, and `destroy()` are callable.
- `diagnostics.destroyed !== true`.
- A `ready` promise is awaited during startup.

Bootstrap's Core health contract must remain satisfied:

- Host global: `window.__TAVERN_LAYOUT_ENGINE_V02__`.
- `ready !== false`.
- `state.destroyed === false`.
- `hostWindow` and `hostDocument` identify the actual host page.

The Loader manifest schema and Bootstrap-managed storage/cache contract remain compatible. The Loader implementation itself may be replaced. Any additional Bootstrap-facing behavior must be proven from the immutable Bootstrap source before implementation; do not guess.

## 3. Baseline and release boundary

- Rebuild branch starts from the exact current `main` commit `86bb2e7eb44c7ca47a993ff76bd72853dce159fa`, not from the unfinished Organizer feature branch.
- Stable baseline at branch creation: Core `0.3.369`, Stable Loader `0.3.9`, Bootstrap `1.0.6`.
- Test Core `0.3.376` exists on the Test compatibility feed and contains the recent Organizer host-context correction. It is a diagnostic/reference candidate only; it is not a Stable baseline and is not an accepted final architecture.
- PR #120 (Organizer extraction with an `organizer` parent depending on `organizer.resources` and `organizer.content`) is superseded by this rebuild direction. Do not merge or cherry-pick it into the rebuild.
- Existing feature branches, PRs and immutable releases remain available as reference evidence. They are not automatically merged.
- Stable Core, Stable Loader, Test Loader and Bootstrap release pointers are not changed as part of architecture planning.

## 4. Root causes already evidenced

### 4.1 Resource deletion can force a full page reload

In the Test Organizer Resources source, successful deletion of a UI theme sets `reloadAfterThemeDelete = true`; the `finally` block then executes `win.location.reload()` after 900 ms. This happens for any successful theme deletion, not only deletion of the currently active theme.

This is not an acceptable generic resource-deletion policy. The rebuilt deletion path must not reload the Tavern page for ordinary resource deletion. Theme deletion must reconcile the selected theme through the host adapter and refresh the relevant catalog. If a host-specific operation truly cannot complete without a reload, it must be an explicitly identified, narrowly scoped exception with user-visible confirmation—not an unconditional timer.

If the user's observed restart followed deletion of a non-theme resource, trace that resource's native host API separately; do not misattribute it to the theme-only path.

### 4.2 Organizer does not own an exclusive UI surface

Current Core positions the navigation rail at z-index 3005 and the Organizer panel at 3006. This establishes visual stacking but does not revoke the navigation rail's visibility, pointer interaction, keyboard focus, or event handling.

The rebuilt UI must have one surface owner/coordinator. An exclusive workspace such as Organizer must hide and make the navigation rail and Information Station non-interactive for the lifetime of that surface, then restore the exact prior navigation state on close. CSS z-index escalation alone is not an implementation.

## 5. Target architecture

### Layer A — Permanent Bootstrap 1.0.6

Immutable installer and Loader entry point only. No changes.

### Layer B — Remote Loader Runtime

A single runtime responsible for:

- Reading and validating the Loader/Core manifests.
- Downloading immutable Commit-pinned artifacts.
- SHA-256 and exact UTF-8 byte-length validation.
- Durable candidate storage, Last Known Good and Previous slots.
- Transactional activation: validate and persist candidate before retiring a working runtime.
- Startup health checks, rollback, diagnostics and retry policy.
- One active Loader and one active Core owner; reject competing standalone runtimes.

The new Loader must preserve the Bootstrap-facing API above. Loader internals, cache implementation and Core delivery orchestration may be redesigned, but cache migration and rollback behavior must be tested before release.

### Layer C — Core Runtime

Core is a small runtime kernel, not a container for all feature implementations. It owns only:

- Runtime lifecycle and generation guards.
- Typed service registry and capability contracts.
- Event bus with subscription ownership and automatic disposal.
- ST/TT host adapter selection.
- UI root and exclusive surface coordinator.
- Error/diagnostic reporting and feature registration.
- Storage service and migration orchestration.

Core must not import feature implementation internals or become a second copy of every feature.

### Layer D — Host adapters

Separate ST and TT adapters implement the same narrow host contract. Feature packages must not reach directly into arbitrary host globals or undocumented DOM when a declared adapter capability exists.

Capabilities are explicit and testable, for example resource catalogs, native deletion, theme selection, chat identity, preset access, world-info access, download/save, and native event subscription. Unsupported capabilities return a typed unsupported result; they do not silently fall through to a different host's private implementation.

### Layer E — Feature packages

Each top-level feature package:

- Starts and stops independently.
- Receives only the Core service contract and its own settings/storage namespace.
- Owns its DOM, event listeners, observers, timers and abort controllers.
- Has a deterministic `dispose()` that releases all owned resources.
- Does not import or call another feature package's private API.
- Communicates with other features only through documented Core services or typed events.
- Has focused unit, contract and browser tests.

Sub-pages that form one product surface may be internal parts of the same package. Do not create a parent module whose only purpose is to coordinate several runtime modules through hidden dependencies. Display grouping metadata must not silently become a runtime dependency.

## 6. UI ownership and interaction rules

- One TLE-owned UI root is mounted at a known host-document location, outside the native navigation subtree and its stacking contexts.
- One surface coordinator controls rail, native drawer bridge, modal and exclusive workspace states.
- Only one exclusive surface may own interaction at a time.
- Opening Organizer acquires an exclusive surface lease: navigation rail, Information Station and quick-switch controls become hidden and inert; pointer, keyboard and focus interaction cannot reach them.
- Closing Organizer releases the lease and restores the exact previous state, including navigation mode, dock state, selected native drawer and scroll position where applicable.
- Surface ownership is enforced in both DOM state and event routing; `pointer-events:none` or a high z-index alone is insufficient.
- Avoid reparenting native ST/TT drawers unless the host adapter explicitly documents and tests that operation.
- No feature may independently mutate global navigation visibility or stacking order.

## 7. Dependency policy

The runtime dependency graph must be deliberately boring:

1. Bootstrap -> Loader -> Core.
2. Feature packages -> Core public service contracts.
3. Host adapters -> host APIs and DOM.
4. No feature package -> another feature package's private implementation.
5. No circular imports, implicit globals, hidden parent-module startup, or automatic dependent-module restart as a substitute for an explicit lifecycle contract.

Any unavoidable shared behavior belongs in a small, versioned Core capability with an owner, schema, tests and deprecation policy. If two feature packages need a shared capability, they use that contract; they do not acquire each other's implementation.

## 8. Resource deletion contract

All deletion flows use one explicit operation lifecycle:

1. Read and validate selected identities.
2. Re-fetch the target catalog immediately before deletion.
3. Apply resource-specific protections (active theme/background, current chat, built-in GUI preset, default persona, group chat, etc.).
4. Invoke only the matching ST/TT host-adapter capability.
5. Confirm the server/native result; do not infer success from a button click.
6. Reconcile host state and refresh the affected catalog.
7. Report success, failure and skipped protected items separately.
8. Dispose operation state without restarting Core, Loader or the Tavern page.

No generic `location.reload()`, `window.location.reload()`, or timed page refresh is permitted in a resource deletion path. Static checks and runtime tests must enforce this.

## 9. Data compatibility and migration

Rebuild must preserve, not reset:

- Navigation mode, width, docking and other UI preferences.
- Feature settings and per-device settings.
- Organizer groups, assignments, background groups and backups.
- Session/Floor/Mask/Companion/Shortcut settings.
- Gallery Home preferences and recent-chat behavior.
- Fade/Scroll-Bottom settings.
- Existing IndexedDB and localStorage records used by Loader/Core/modules.

Migration rules:

- Inventory all existing keys, schemas and IndexedDB stores before changing them.
- New storage schemas are versioned and namespaced.
- Migrate through explicit, idempotent adapters.
- Validate migrated record counts and representative values.
- Keep old data readable and untouched until the new runtime has passed acceptance.
- Never clear site data, reset settings, or delete legacy keys as a migration shortcut.
- Rollback must leave both the old runtime and original data recoverable.

## 10. Feature preservation inventory

Every item below must be mapped to an implementation owner and acceptance test before the corresponding legacy implementation is retired.

- Navigation: icon / icon+text / icon+text+Information Station modes, navigation width and item sizing, mobile hamburger, docking, native drawer bridge, quick-switch, Information Station, search and compatibility repairs.
- Organizer: resource catalog/search/filter, grouping and assignment, batch selection, batch delete, import/export and backups, backgrounds catalog/grouping, character chat-file management, content search/replace and three-pane workspace.
- Session: session tools, Companion profiles and per-character plans, Floor navigation/hide/restore/automatic hide/latest-X-visible behavior, reversible Mask display layer, custom shortcuts and their double-tap/swipe behavior.
- Gallery Home: record preview, recent chats, character details and existing card/grid behavior.
- Chat presentation: Fade wallpaper mirror/overlays and Scroll-Bottom.
- HD Avatar Engine: built-in 桃 mini 4.5.14 behavior across its supported lists/previews.
- Diagnostics: module health, runtime diagnostics, performance sampling, long-task attribution and copyable reports.
- Preset quick controls: Information Station preset switching and native streaming toggle synchronization.
- Existing theme compatibility behavior and documented ST/TT fallbacks.

Freesia Messenger, Archive/Planner and other separately maintained projects remain separate products; this rebuild does not merge them into TLE.

## 11. Verification gates

Every package must pass:

- Unit tests for pure logic and data migration.
- Host-contract tests for supported and unsupported capabilities.
- DOM/lifecycle tests proving listeners, observers, timers and styles are disposed.
- Browser interaction tests at desktop and mobile widths.
- Negative tests for duplicate initialization, missing host APIs, aborted operations, stale selections, failed writes, network loss and rollback.
- Resource deletion tests asserting that no page reload occurs for every resource category, including theme deletion.
- Exclusive-surface tests asserting that Information Station and quick-switch cannot be seen, focused, clicked or keyboard-triggered while Organizer owns the surface.
- Full update-chain tests against immutable downloaded bytes.
- Real ST and TT acceptance before Stable promotion.

CI success is not a substitute for real ST/TT acceptance.

## 12. Rebuild sequence

0. Freeze the current Test candidate and all existing release pointers; inventory features, settings, storage and host contracts.
1. Finalize Core service contracts, module registration, lifecycle and error semantics.
2. Build compatibility tests for the immutable Bootstrap -> new Loader -> new Core chain.
3. Rebuild Loader Runtime behind the unchanged Bootstrap contract.
4. Build the minimal Core kernel and host adapters.
5. Build the single UI root and exclusive surface coordinator; validate Organizer/Information Station isolation before porting the full feature set.
6. Port feature packages one at a time, with no cross-feature private dependencies.
7. Add idempotent data migration and rollback tests.
8. Publish an isolated Test candidate and run ST/TT acceptance.
9. Only after explicit acceptance, plan Stable promotion and cleanup.

Do not batch all feature ports into one unreviewable change. Do not delete old implementations until their replacement passes the same acceptance matrix.

## 13. Current known issues to keep visible

- The legacy Organizer Resources candidate triggers a delayed page reload after successful theme deletion; the rebuild Resource Management path instead verifies the native deletion and refreshes the catalog without reloading.
- The legacy Organizer panel does not own an exclusive surface; the rebuild Core surface coordinator and Organizer tests now enforce an exclusive lease.
- The latest Organizer extraction PR #120 is superseded by this rebuild and must not be merged.
- Rebuild Core candidate 0.3.380 is verified by its 14-file Core scope; it is not promoted to Stable.


## 14. First executable rebuild slice — 2026-12-05

The rebuild is no longer documentation-only. The isolated branch now contains executable Core API v3 foundations and package-scoped CI.

### Implemented source

- `runtime/core/index.js`: Core API v3 lifecycle, permission-gated Core services, per-package settings namespaces, system-only event subscriptions, independent package start/stop/failure handling, and the exclusive surface coordinator.
- `runtime/core/host-adapter.js`: explicit ST/TT adapter selection and capability allowlists. Missing capabilities fail closed; host detection is not guessed.
- `runtime/features/organizer/index.js`: UI-theme deletion using the existing native `POST /api/themes/delete` operation, selected-theme fallback, post-delete catalog verification and `requiresReload: false`. The rebuilt service has no reference to `window.location` or a reload timer.
- `runtime/packages.json`: independent package roots and entries; all current package dependencies are empty.
- `scripts/build-runtime-package.mjs`: builds one package in memory and rejects imports outside that package's root or external runtime dependencies.
- `scripts/test-runtime-scope.mjs` and `scripts/test-runtime-affected.mjs`: run only the affected package's tests/build based on changed paths.
- `tests/runtime/{core,ui,host,organizer}`: focused tests for isolated lifecycle, surface exclusivity, host capability contracts and theme deletion.

### Incremental CI contract

- Pushes to `rebuild/**` run both the affected-scope rebuild workflow and the full-source regression workflow.
- The rebuild workflow runs only runtime scopes whose source/tests changed.
- Changing shared package metadata, the package builder, test runner or package configuration deliberately runs all runtime scopes.
- The full regression workflow validates the current main baseline; the guarded Test release workflow separately builds and verifies immutable Test artifacts.

### Important boundary

This remains an isolated rebuild candidate, not a completed TLE replacement. Test Core 0.3.382 and the ten-package Test Runtime feed are published and remote-verified, but the active Test Core still runs API v2 and does not consume the v3 feed. Source-level feature ports are complete; real ST/TT host acceptance, actual Core v3 entry integration, migration failure-injection and end-to-end host update acceptance remain pending. Test feed pointers changed to 0.3.382; Stable pointers and Bootstrap 1.0.6 remain byte-identical to main.

## 15. Historical verified feature-port checkpoint — 2026-12-05

### Session Shortcuts

- `runtime/features/session-shortcuts/index.js` and `entry.js` implement `session.shortcuts@1.0.0` as an independent Core API v3 package.
- The package declares only `service:host` and `service:native-navigation`; it has no dependency on Session Parent, Organizer or another feature implementation.
- Preserves the existing four-entry limit, PC/mobile configuration separation, direct presentation, native ellipsis double-click, swipe from the ellipsis origin, fixed Tavern Helper/Regex/character World Info targets and dynamic native top-bar targets.
- Keeps legacy `tle.sessionShortcuts.config.v2` and `tle.chatTools.doubleClickTarget.v1` behind the package-scoped Host Service allowlist. Raw `localStorage`, raw `SillyTavern`, and raw `toastr` are not exposed.
- Double-click tests prove a single tap still reaches Session Hero once and a double-click consumes the two physical clicks without duplicate Session Hero activation. Swipe tests reject gestures that do not begin on the ellipsis.
- Session Shortcuts scope passed; the package built independently at 65,640 bytes.

### Core API v3 support

- Core candidate is `0.3.380`.
- Host Service provides the bounded browser primitives needed by Session Shortcuts and its two legacy storage keys only.
- Native Navigation provides read-only bound-World-Info eligibility and the existing native drawer/selector operation; it does not create a replacement editor.
- Core scope passed 61 tests across 14 test files and built `core@0.3.380` independently at 286,547 bytes.
- Loader/Bootstrap compatibility scope passed 11 tests with the Core `0.3.380` fixture and the unchanged Permanent Bootstrap 1.0.6.
- Session Floor, Session Companion and Session Mask focused scopes also passed with the `0.3.380` fixture.

### Next implementation boundary (historical at 2026-12-05)

At this checkpoint, Organizer Content, Gallery Home, Chat Fade and Scroll Bottom were still listed as future ports. Those source-level ports have since been completed and independently tested. Do not treat this historical list as the current backlog.

## 16. Current verified state — 2026-12-06

### Test Core hotfix

- Test Core `0.3.382` was published to the Test Loader 0.3.8 compatibility feed by guarded release run 47583154974.
- Immutable Core artifact commit: `37e0dccc99cffe87af08895e0453676bc3d9fc3e`.
- SHA-256: `3123c1fc7bf8ac13945fff27aebd30a102ecfbe6da780f94255d99fb59792606`; UTF-8 size: `1,023,796` bytes.
- The Core includes the Organizer theme-delete no-reload fix and the Test Loader startup-status/remote-version UI correction.
- Full npm test, Test manifest verification, compatibility-feed synchronization, remote SHA/byte-length verification and Loader compatibility passed.
- Stable Core 0.3.369, Stable Loader 0.3.9 and Permanent Bootstrap 1.0.6 were not modified.

### Ten staged Core API v3 packages

The Test Runtime feed 0.3.382 contains independent packages:

- `navigation@1.0.0`
- `information-station@1.0.0`
- `organizer@1.0.0`
- `session.companion@1.0.0`
- `session.floor@1.0.0`
- `session.shortcuts@1.0.0`
- `session.mask@1.0.0`
- `gallery.home@1.0.0`
- `chat.fade@1.0.0`
- `chat.scroll-bottom@1.0.0`

These packages have source builds and isolated CI coverage. **They are not yet active in Test Core 0.3.382.** Inspection of the immutable Core artifact confirms it still instantiates `TLEModuleKernelBundle` and `TLEModuleLoaderBundle`; it has no v3 Core bootstrap, Package Updater or Test Runtime feed consumer.

### Current gates

1. Real ST and TT acceptance of the same remotely verified Test Core 0.3.382 candidate is pending.
2. Complete the v2-to-v3 feature/settings/storage parity matrix.
3. Wire the v3 Core bootstrap and Package Updater into the actual Core entry; prove that the built artifact consumes the ten pinned packages.
4. Run same-candidate ST/TT acceptance for the actual v3 Core, including update, rollback, data preservation and disposal.
5. Stable promotion remains blocked until the user accepts the new runtime in both hosts.
