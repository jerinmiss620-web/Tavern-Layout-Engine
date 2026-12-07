# TLE Core API v3 UI parity and navigation regression audit — 2026-12-07

## Current status

- Last remotely published Test Core: 0.3.398. Stable remains 0.3.369.
- Navigation controls and edge-swipe source were added in Core 0.3.388 / Navigation 1.0.4. The first run exposed a missing `syncEdgeSwipe`; commit `b522b145` added the initializer and the incremental and full release regressions passed (47686225057 / 47686225086).
- Current source candidate Core 0.3.394 / Navigation 1.0.5 / Information Station 1.0.3 / Organizer 1.0.3 restores Engine Hub Native Fold, optional script management, and default-off Host Compatibility settings. Four CI workflows passed for code commit f9826d7e after one transient PR-only Session Floor test failure was rerun successfully; no Test publication or ST/TT acceptance is claimed.
- Bootstrap 1.0.6 remains immutable. PR #125 remains Draft. No Test publication or ST/TT acceptance is claimed.

## Restored so far

1. Theme-aware TLE flower SVG brand mark and legacy rail order: Organizer -> Information Station -> TLE Engine Hub.
2. Original `#tle-control-panel` compatibility anchor.
3. Session Tools master, Mask Hero, Chat Quick Actions, Scroll Bottom, Chat Fade and bottom-padding controls.
4. Navigation controls: PC hamburger, Organizer/global-search visibility, edge swipe and adjustable 160–420px rail width.
5. Dedicated return-to-chat button, visible when a TLE surface, native drawer or modal overlay is active.
6. Return destination setting: current chat preserves the conversation; welcome mode invokes Tavern-native `/closechat` using the captured chat key.
7. Engine Hub exposes the destination selector; Organizer and Navigation expose narrow close APIs to the Core-owned return control.
8. Engine Hub restores Fold Hero master control and five independent native-section fold options, preserving the legacy `tle.optionalFolds.v2` preferences.
9. Engine Hub restores independent Theme Wallpaper and Freesia Override script cards with install/enable/disable/remove actions, recursive global script-tree management, per-script cleanup, and no automatic installation.
10. Engine Hub restores default-off Host Compatibility controls for layer repair, navigation hitbox/icon repair and opacity, session-only chat structure repair, TLE panel background, and sidebar text color. Core snapshots and restores its owned DOM attributes and CSS variables.

## Remaining Engine Hub parity gaps

- Engine Diagnostics/performance sampling/error management and Loader update-management controls remain absent.
- Host compatibility settings remain absent.
- Diagnostics/performance sampling, copyable diagnostics, debugger/error clearing, host environment status and emergency Core restore remain absent.
- Loader automatic-update/adopt/update controls remain absent.

Information Station provider preferences are no longer a remaining gap: the v3 Engine Hub now exposes all seven providers' independent visibility, quick-switch and jump controls, with quick-switch disabled only for Character World Book.

## Regression scope

- Chat Tools: return button visibility, native drawer closure, close-active-TLE-surface callbacks, current-chat preservation, welcome-mode native `/closechat`, destination persistence and teardown.
- Engine Hub: destination selector writes to Chat Tools API and reflects current state on refresh.
- Organizer: public module API only exposes open/close/isOpen; no internal workspace state is leaked.
- Navigation: public API can close its overlay for return-to-chat.
- Full Core entry-cutover and release regression must pass before proceeding.

## Guardrails

- Continue only on `rebuild/tle-runtime-20261206` and PR #125.
- Do not update or replace Permanent Bootstrap 1.0.6.
- Do not modify Stable Core 0.3.369, Stable Loader 0.3.9, Stable manifests or Stable pointers.
- Do not overwrite immutable published artifacts.
- Do not publish Test until source parity and all CI checks pass.
- Do not claim real ST or TT 2.4 acceptance without same-candidate host evidence.


## Update 2026-12-07 — Information Station provider settings source candidate

Source candidate: Core `0.3.390`, Information Station `1.0.3`.

Restored in source:
- Reads legacy `tle.sidebarInfo.v1` as fallback when the Information Station v3 config is absent; does not delete the legacy key.
- Persists changes in the Information Station Core v3 settings namespace.
- Restores the seven original Information Station providers. User Persona remains outside the station list, as in the legacy `INFO_STATION_MODULES` list.
- Adds independent per-provider visibility, quick-switch and jump settings to the Engine Hub.
- Main row click invokes quick-switch when enabled, otherwise native jump when enabled; the arrow invokes native jump only.
- Quick-switch uses the Core Resource Catalog and Quick UI services, revalidates the selected entry before applying, and preserves existing Organizer quick-switch group assignments and collapsed state.
- Character World Book remains quick-switch-disabled and jump-only.
- Adds targeted tests for legacy settings restore, visibility, quick-switch selection, native jump, persistence and Engine Hub controls.

Package changes:
- Core `0.3.390`
- Information Station `1.0.3`
- Navigation `1.0.5` unchanged
- Organizer `1.0.3` unchanged

CI and release:
- The previous candidate's Information Station, Navigation, Organizer, affected package builds and full release regression passed.
- The PR incremental run then timed out in the Session Floor integration test after its assertions had passed. Source inspection found that the second test omitted the bounded Core/JSDOM cleanup used by the first test.
- Added the missing cleanup in commit `d99e44d7`.
- Follow-up source review found the Engine Hub was disabling quick-switch and jump controls whenever visibility was off. This coupled three settings that must remain independent. Removed that coupling and added regression coverage in commits `9eaacf58` and `24035518`.
- CI for the latest candidate is running; earlier PASS results do not validate these newest commits.
- No new Test release publication.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, Stable pointers and Bootstrap `1.0.6` unchanged.
- ST and TT 2.4 host acceptance not performed.
Next: run targeted Information Station / Engine Panel tests, package builds, Navigation / Organizer / Chat Tools integration and full Core/release regression. Do not publish until all pass.


## Update 2026-12-07 — Native Fold restoration

Source commit: `c1798158d582d9a54f4cfbca45fdebeee775ad2a` · Core candidate `0.3.391`.

Restored the Engine Hub Fold Hero section and its native-section fold behavior:
- Preserved the existing `tle.optionalFolds.v2` storage key and all five independent option keys.
- Added a Core-owned `native-folds.js` service; the Engine Panel only owns controls and status presentation.
- Restored four user-settings folds: Interface Behavior, Character Handling, Miscellaneous, and Chat/Message Handling.
- Restored the Preset Model/Request Options fold using an allowlist of known parameter controls; Continue Postfix and unrelated prompt/name regions are excluded.
- Preset fold uses in-place attributes and does not rewrite native parameter values, native source visibility, or host control events.
- Added a bounded observer for late-mounted preset controls, click/keyboard expansion, and deterministic teardown that restores wrapped DOM and removes observer/listener/style state.

Validation:
- Native Fold tests: 3/3 PASS.
- Engine Hub controls and independent-option regression: PASS.
- Full Runtime scope sweep: all 14 scopes PASS.
- Push incremental run 47695868117: PASS.
- PR incremental run 47695872040: PASS.
- Push full release regression run 47695868060: PASS.
- PR full release regression run 47695871978: PASS.
- Guarded Test release run 47695868078: SKIPPED; Test 0.3.385 remains the latest published Test Core.
- Stable Core 0.3.369, Stable Loader 0.3.9, Stable pointers and Permanent Bootstrap 1.0.6 remain unchanged.
- No ST / TT 2.4 real-host acceptance is claimed.

Next: restore Engine Diagnostics with opt-in error capture, privacy-filtered reports, performance sampling, debugger/error controls, and safe Core pause/resume. Keep Loader update management as a separate follow-up scope.


## Checkpoint mirror follow-up

- Documentation commit `d3987329` updated `WORK-STATE.json` but initially omitted the matching `REBUILD-STATE.json` mirror. The clean-branch resume test correctly rejected the split task IDs; this was not a Runtime or Native Fold failure.
- Commit `f2320e6a` synchronized `REBUILD-STATE.json.latest_checkpoint` with `WORK-STATE.json`. The clean GitHub branch clone and resume check passed.
- On `f2320e6a`, Push incremental (47696390104), PR incremental (47696395333), Push full release regression (47696390057) and PR full release regression (47696395462) all passed.
- Guarded Test release was skipped. No Test or Stable artifact was changed.


## Update 2026-12-07 — Optional script manager restoration

Source commit: `4527072ca40acd364dd9f7c88e19220ddd160cfd` · Core candidate `0.3.393`.

Restored the Engine Hub management cards for:
- Theme Wallpaper v4.1 (`d354e7f5-1719-4942-a63d-71f6db16c059`)
- Freesia Override v1.88.7 (`66c0243c-e963-48a3-a960-ed641bbb332e`)

Implementation and safety boundaries:
- Added a Core-owned `optional-script-manager.js`; Engine Hub only renders status and invokes explicit actions.
- Reads and updates only the TavernHelper global script tree; recursively handles scripts inside folders and rechecks IDs/names inside the write callback to avoid overwriting concurrent changes.
- Manual install, enable, disable and confirmed remove actions are independent for each script. Refreshing/opening Engine Hub never installs either script.
- Disable/remove invokes only that script's cleanup entry point. Uninstall does not delete user-saved wallpaper bindings, font settings or theme data.
- Core hard-pins the expected source commit, exact UTF-8 byte size and SHA-256 for each script, in addition to validating the remote manifest, script ID, name, version, file type and allowed host/path. A changed manifest hash or commit is rejected before the payload is downloaded.
- Existing optional script JSON files and their published paths were not modified.

Immutable source pins:
- Theme Wallpaper: commit `0dce101ee37f53dbc1e324bb4f027ffba7908105`, 42,582 bytes, SHA-256 `e51d1a5be296a67d2c3d120e294111cc43b5830fd940f651d7f2c8ee64a608d8`.
- Freesia Override: commit `9d48d95b115a45489093c564b77ae6b8b2bd0121`, 234,373 bytes, SHA-256 `42602b507ce4b7d789820576d310f1f817cec6605a48ae1a93fe69312c116554`.

Validation on Core 0.3.393:
- Optional script manager tests: 5/5 PASS, including both real repository JSON payloads, independent lifecycle operations, nested folders, collision rejection, missing bridge handling, and manifest hash/commit tampering.
- Native Fold tests: 3/3 PASS.
- Engine Hub UI tests: PASS; no automatic installation on refresh.
- All 14 Runtime scopes PASS.
- Push incremental run 47697726082: PASS.
- PR incremental run 47697730249: PASS.
- Push full release regression run 47697726106: PASS.
- PR full release regression run 47697730215: PASS.
- Guarded Test release run 47697726064: SKIPPED. Test Core 0.3.385 remains the latest published Test Core.
- Stable Core 0.3.369, Stable Loader 0.3.9, Stable pointers and Permanent Bootstrap 1.0.6 remain unchanged.
- No ST / TT 2.4 real-host acceptance is claimed.

Next: restore Host Compatibility settings as a separate, default-off service with reversible DOM/CSS changes and focused tests. Then restore diagnostics/performance and Loader update management.


## Update 2026-12-07 — Host Compatibility restoration

Source commit: `f9826d7e4a29ffd44ca4bb25e0e3b64509d1dd41` · Core candidate `0.3.394`.

Restored the Host Compatibility settings as a separate Core-owned service and Engine Hub section. All settings default off and remain independent:
- Layer/z-index repair.
- Native/TLE navigation hitbox and icon visibility repair, with independently persisted icon opacity.
- Chat structure repair for `#chat` and `#form_sheld`; session-only and automatically disabled when the host `#themes` selector changes.
- TLE rail/Engine Hub solid background, with smart theme background or custom color.
- Sidebar text color override, scoped to navigation labels/text and not native icon trees.

Implementation boundaries:
- Added `runtime/core/host-compatibility.js`; settings preserve the legacy storage keys.
- Compatibility CSS is injected under a dedicated style ID and activated only by explicit body data attributes.
- Core snapshots prior body attributes and CSS custom properties before taking ownership. Disabling a setting restores its pre-Core value; Core teardown restores all captured host values and removes only the owned stylesheet.
- Selectors are scoped to TLE/host navigation and the two documented chat layout nodes. No chat text, message content, prompt, form values, API credentials or third-party panel content is read or modified.
- The temporary structure repair is never persisted and closes on a host theme change.

Validation on Core 0.3.394:
- Host Compatibility service tests: 5/5 PASS (default-off, independent settings, persistence, session-only theme-change behavior, color/opacity validation, teardown restoration).
- Engine Hub UI tests passed for every control, dependent-field enablement, and independent setting updates.
- All 14 Runtime scopes passed on the successful PR incremental attempt.
- Push incremental run 47699069723: PASS.
- PR incremental run 47699074861: initial attempt failed in the pre-existing Session Floor protected-message deletion timing assertion; job rerun attempt 2 passed. The Session Floor test file then passed 6/6; no Session Floor production or test code was changed.
- Push full release regression run 47699069836: PASS.
- PR full release regression run 47699074809: PASS.
- Guarded Test Core release run 47699069772: SKIPPED. Test Core 0.3.385 remains the latest published Test Core.
- Stable Core 0.3.369, Stable Loader 0.3.9, Stable pointers and Permanent Bootstrap 1.0.6 remain unchanged.
- No ST / TT 2.4 real-host acceptance is claimed.

Next: restore Engine Diagnostics as a separate opt-in service, including privacy-filtered reports, bounded in-memory error capture, performance sampling, debugger/error controls, and safe Core pause/resume. Then restore Loader update management.


## Update 2026-12-07 — Engine Diagnostics and Performance Sample v6

Source candidate Core 0.3.395, later hardened through 0.3.396.

- Restored `runtime/core/engine-diagnostics.js` as an independent Core service. Diagnostic mode defaults off; only explicit opt-in installs window error/unhandled-rejection listeners and the floating diagnostic button.
- Keeps no more than 30 sanitized error records in page memory. Reports contain bounded Core/module health metadata, viewport/host metadata, diagnostic records and an explicit privacy inventory; they do not read chat text, prompts, character cards, world-book content, form values, raw local/session storage or credentials.
- Added copy report, debugger textarea fallback, clear errors and floating report entry.
- Integrated the existing Performance Sample v6 implementation into Core. Runtime init/dispose, Core event listeners and module-scoped instrumentation are attributed by package ID; verified Blob source identity is registered only after the package's ID and version match.
- Added the sampler to the Runtime test scope and hardened redaction for spaced API-key labels and sensitive chat/prompt markers.
- Diagnostics privacy tests and Performance Sample v6 Runtime tests passed. No Test release was triggered by this source work.

## Update 2026-12-07 — Loader update management restoration

Source candidate Core 0.3.397.

- Added `runtime/core/update-management.js` as a Core-owned service; Engine Hub only renders status and calls the service.
- Active Test Loader takes precedence. Test mode can explicitly check/install Test Core and use available rollback, but never offers Stable Loader self-update, Stable Loader installation or silent auto-install.
- Stable mode exposes auto-update preference, Core check/install, adopt-current and rollback where supported. Stable Loader self-update is delegated to the independently owned Bootstrap API.
- Bootstrap 1.0.6 remains fixed; Core never replaces, destroys or upgrades Bootstrap.
- A Loader startup banner is not treated as a remote Core check. Remote check time is set only after an explicit successful check.
- Explicitly disabled auto-update preference is preserved; opening/refreshing Engine Hub performs no network update check or installation.
- Update-management service tests cover Test precedence and Stable actions. Engine Hub integration verifies Test-channel controls and action gating.

## Update 2026-12-07 — Core pause/resume and emergency restore

Source candidate Core 0.3.398 at `153d6a3a`.

- Engine Hub exposes pause all enabled packages, resume and confirmed emergency restore.
- Pause retains Engine Hub so the user can resume without reloading. Resume starts the same enabled packages and exposes partial failure state.
- Emergency restore destroys the current Core-owned services, feature packages, UI root and host modifications; it does not destroy the independently owned Loader or mutate Bootstrap 1.0.6.
- Added direct integration coverage for package init/dispose across pause/resume and emergency Core destruction. Added confirmation-cancel coverage.

## Update 2026-12-07 — Engine Hub surface isolation regression

Test commits `2d82bcf2` and `f5b2bffe`.

- Verified an active Organizer exclusive lease prevents Engine Hub from taking over.
- Verified Engine Hub's exclusive lease hides/inerts Navigation, Information Station, Quick Switch and Organizer and blocks their captured click actions.
- Closing Engine Hub restores the surfaces' original hidden, ARIA, inert and inline-style values.
- Core safety tests passed **2/2**; Engine Hub panel tests passed **5/5**; the affected Core scope ran **29 test files**.

Validation on Core 0.3.398 at `f5b2bffe`:
- Push incremental **47708001951 — PASS**.
- PR incremental **47708006269 — PASS**.
- Push release regression **47708001962 — PASS**.
- PR release regression **47708006308 — PASS**.
- Guarded Test release **47708001981 — SKIPPED**.
- Release regression verified published Test Core **0.3.385**, Test Loader **0.3.9**, Stable Core **0.3.369**, Stable Loader **0.3.9** and Permanent Bootstrap **1.0.6**. Core 0.3.398 remains source-only; no Test/Stable/Bootstrap artifact was changed.
- No same-candidate real ST or TT 2.4 acceptance is claimed.

Remaining: finish the final Engine Hub parity matrix for settings round-trip, route/overlay lifecycle, complete teardown and host-specific capability behavior, then prepare one guarded Test candidate for same-candidate ST/TT acceptance.


## Update 2026-12-07 — Test Core 0.3.398 remote publication and acceptance gate

- Current source candidate: Core **0.3.398**, source commit `f5b2bffeab45ea33589a58c78473cf74e06f4fcb`; branch checkpoint before this update: `d5df76bab60e031ac2169cdf8756cf7ceeecb81c`.
- Guarded Test release workflow **47710005348 — SUCCESS**. The workflow built Core 0.3.398, passed full npm regression and local Test-channel verification, pushed the compatibility feed, and verified remote Core/Loader SHA-256 and byte lengths.
- Test Core artifact: immutable commit `54519dd3d26532299dd9a62e1f71aeab13304cdd`, 626,442 bytes, SHA-256 `04ea040a2cb82858cade9c9b80d2430b3a7b282c24ae82728a326df6ed280228`.
- Test Loader 0.3.9 artifact: immutable commit `65f485e72eea5d3debf5a3f67e3d98bae072e899`, 41,334 bytes, SHA-256 `d892f7a0c414710742e150fb10628d02de00460bb2cf71a2a08b09e1871f4ec9`; installer synchronization passed.
- Test manifest and Runtime feed on `integration/phase-3.6.3-scroll-bottom-20261130` report version **0.3.398**; Runtime feed contains ten immutable packages. Stable Core **0.3.369**, Stable Loader **0.3.9**, their pointers and Bootstrap 1.0.6 JS/installer blobs remain unchanged.
- Automated Engine Hub parity is covered: settings refresh on reopen, route registration/removal, exclusive surface ownership and restoration, teardown while open, Core pause/resume, and emergency restore. Core safety 2/2, Engine Hub panel 5/5, Host Compatibility 5/5 and update-management 3/3 passed. The affected Core scope ran 29 test files.
- Source candidate at `f5b2bffe`: Push incremental **47708001951 PASS**, PR incremental **47708006269 PASS**, Push release regression **47708001962 PASS**, PR release regression **47708006308 PASS**.
- PR #125 description and title were updated to current 0.3.398 status. Latest checkpoint HEAD `d5df76ba` has PR incremental **47710140070** and PR release regression **47710140075** marked `action_required`, both with zero jobs created. They are not test failures and must not be reported as PASS. An owner-authored checkpoint commit is being used to retrigger the path-filtered PR workflows; if GitHub still requires approval, approve the runs in Actions.
- No same-candidate real ST or TT 2.4 acceptance is claimed. PR #125 remains Draft; Stable promotion remains blocked.
- Next: current-head PR CI, then same-candidate ST and TT 2.4 acceptance. Do not modify Stable or Bootstrap and do not overwrite the immutable Test 0.3.398 artifact.


## Update 2026-12-07 — Current-head CI pass and host acceptance gate

- Current source/test commit `70c1cdd3bd1d5cfe8fe48eda97e0da0e5c8d16fb`, Core **0.3.398**.
- Current-head Push incremental **47713351927 PASS**; PR incremental **47713355823 PASS**; Push full release regression **47713351951 PASS**; PR full release regression **47713355904 PASS**.
- Test-only follow-up guarded release **47713351946 SKIPPED**; no new Test publication.
- Session Floor protected-message test now waits for quick-hide async completion and checks the actual status label `当前保护 3 条隐藏消息` before simulating deletion. Session Floor tests **6/6 PASS**. Only the test file changed; no Session Floor production code changed, and the protected-message deletion assertion remains active.
- Test Core **0.3.398** remains remotely verified (626,442 bytes; SHA-256 `04ea040a2cb82858cade9c9b80d2430b3a7b282c24ae82728a326df6ed280228`). Test Loader **0.3.9** remains remotely verified (41,334 bytes; SHA-256 `d892f7a0c414710742e150fb10628d02de00460bb2cf71a2a08b09e1871f4ec9`). Ten immutable Runtime package pins remain on Test feed 0.3.398.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, all Stable pointers and Bootstrap 1.0.6 JS/installer blobs remain unchanged.
- PR #125 description now reflects current HEAD and all four PASS results; PR remains Draft.
- Remaining: same-candidate real ST and TT 2.4 acceptance. No real-host acceptance or Stable promotion is claimed.


## Update 2026-12-07 — Core 0.3.405 UI parity regression remediation

Source/test HEAD: `0f06bde3ea905a8020964c532b6e445537bb9bfa` · source-only Core candidate `0.3.405` · PR #125 remains Draft.

Resolved incremental regressions without changing the affected production UI contracts:
- Navigation: expose the existing verified thumbnail URL helper through the scoped Host Service with module-lifecycle protection; User quick-switch portrait and Host Service lifecycle tests pass.
- Rail order: assert the current direct native Drawer / Information Station / Engine Hub DOM structure instead of the removed synthetic navigation wrapper.
- Information Station: assert provider rows after switching from its intentional hidden mode into Information mode.
- Surface isolation: exercise the actual Core-owned Engine Hub through `core.enginePanel.open()`; only Organizer uses a synthetic test surface, avoiding duplicate registration of the already-registered `engine-hub` surface.
- Session Companion: update two stale version expectations from `1.0.0` to the existing package/entry version `1.0.1`; no Session Companion production code changed.

Validation on the same HEAD `0f06bde3ea905a8020964c532b6e445537bb9bfa`:
- Push incremental `47790342695`: PASS.
- Push full release regression `47790342516`: PASS.
- PR incremental `47790352087`: PASS; full affected Runtime scopes and isolated package builds passed.
- PR full release regression `47790352062`: PASS; downloaded remote release-byte replay passed.
- Guarded Test release `47790342481`: SKIPPED; no new Test publication.
- Published Test Core `0.3.398` and Test Loader `0.3.9` remain unchanged. Stable Core `0.3.369`, Stable Loader `0.3.9`, Stable pointers and Permanent Bootstrap `1.0.6` remain unchanged.

Next: complete the remaining surface-by-surface parity audit against `releases/v0.3.369/TLE.js` before publishing a new guarded Test candidate. Then perform same-candidate SillyTavern and TavernAI 2.4 acceptance. No real-host acceptance or Stable promotion is claimed.


## Update 2026-12-07 — Navigation/User persona parity follow-up

Runtime source/test HEAD: `643017151c3d8857e146e5412668ed8ad530f9fd` · Core source candidate `0.3.405` · Navigation package `1.0.12` · PR #125 remains Draft.

The 0.3.369 baseline's User persona quick picker used the shared quick-resource catalog: independent `persona` group assignments, collapsed groups, group-aware search, a manual Refresh action, and a Jump to native Persona Management action. The first Core API v3 header picker had retained search and selection but omitted those existing behaviors. Navigation now consumes the Core Resource Catalog service and restores the missing group and native-panel actions. The picker also refreshes its persona catalog on every open and before manual refresh, prefers the current Tavern context over a stale imported module object, and revalidates that the selected persona still exists immediately before applying it.

Regression coverage verifies group assignment/display, refresh without closing the picker, catalog replacement while open, rejection of a persona deleted after rendering, and jump to the native `#PersonaManagement` drawer. Navigation is versioned `1.0.12` in its entry, manifest and test fixtures.

Validation on the same source/test HEAD `643017151c3d8857e146e5412668ed8ad530f9fd`:
- Push incremental `47792988672`: PASS; all 15 Runtime scopes and isolated package builds passed.
- Push full release regression `47792988719`: PASS.
- PR incremental `47792996485`: PASS; all 15 Runtime scopes and isolated package builds passed.
- PR full release regression `47792996474`: PASS; downloaded remote release-byte replay passed.
- Guarded Test release `47792988635`: SKIPPED; no new Test publication.

Published Test Core `0.3.398` and Test Loader `0.3.9` remain unchanged. Stable Core `0.3.369`, Stable Loader `0.3.9`, Stable pointers and Permanent Bootstrap `1.0.6` remain unchanged. Next: continue the remaining surface-by-surface parity audit before any new Test publication.


## Update 2026-12-07 — Engine Hub control parity follow-up

Runtime source/test HEAD: `6e284f37fe8211547412cb647d7f4293ad5d7d85` · source-only Core candidate `0.3.406` · PR #125 remains Draft.

The 0.3.369 control panel exposed several operations that were not present in the Core API v3 Engine Hub. Restored without duplicating existing module functionality:
- Home Record Preview checkbox writes the existing `tle.home.recordPreview.enabled` setting and calls Gallery Home `setEnabled`; closing it does not delete records or chat files.
- Companion save/manage shortcuts use the existing Session Companion `data-tle-companion-open` event contract.
- Preset two-column and character management three-column status rows read the live Host Workspaces `getStatus()` API.
- Host environment rows expose Host Window and main Document connection state.
- The Runtime feature package version/status list already existed and remains intact; no duplicate module-health list was created.

The Engine Hub test now checks the restored toggles, API wiring, persistence, live workspace status refresh, host connection rows and retained module version list. A selector collision with the existing generic Engine Hub status message was found and corrected by giving layout status rows dedicated classes/data attributes.

Validation on the same source/test HEAD `6e284f37fe8211547412cb647d7f4293ad5d7d85`:
- Push incremental `47795795170`: PASS.
- Push full release regression `47795794974`: PASS.
- PR incremental `47795810574`: PASS.
- PR full release regression `47795810589`: PASS; downloaded remote release-byte replay passed.
- Guarded Test release `47795795088`: SKIPPED; no new Test publication.

Published Test Core `0.3.398` and Test Loader `0.3.9` remain unchanged. Stable Core `0.3.369`, Stable Loader `0.3.9`, Stable pointers and Permanent Bootstrap `1.0.6` remain unchanged. Next: continue the remaining Recent Chats, Chat Tools/Quick UI, desktop workspace geometry and Gallery Home avatar-sizing parity audit.


## Update 2026-12-07 — Source parity gate complete; Test 0.3.407 ready

Verified Runtime source/test HEAD: `dd34878fb86f4537ea8bfc930b9f06a43383c2e3` · Core candidate `0.3.407` · PR #125 remains Draft.

The source-level parity audit against Stable Core 0.3.369 is complete. Navigation/User persona and Engine Hub controls are restored. Recent Chats now verifies search, current character/group filters, manual refresh, pinned/current markers, native avatar URLs, character/group switching, no-op when clicking the already-current chat, active filter styling, filter reset on reopen and refresh after successful switching. Existing suites verify Information Station's row geometry and independent display/quick/jump contracts; Host Workspaces desktop preset two-column and character editor geometry; Quick UI modal/focus/owner isolation and TT private panel safety; Gallery Home 2:3 card/avatar ratio, 12px avatar radius, borderless card styling and high-resolution image handling; Organizer and Session Floor lifecycle contracts.

All four required checks passed on the same source/test HEAD `dd34878fb86f4537ea8bfc930b9f06a43383c2e3`:
- Push incremental `47798690315`: PASS.
- Push full release regression `47798690448`: PASS.
- PR incremental `47798699113`: PASS.
- PR full release regression `47798699177`: PASS.
- Ordinary-push guarded Test release `47798690515`: SKIPPED by design; no Test artifact was published.

Candidate `0.3.407` is ready for the guarded Test-only release workflow. Release notes are `development/release-notes/test-core-0.3.407.md`; workflow defaults will target this candidate so a tagged `[release-test]` push triggers the guarded publish. This must update only the Test compatibility feed and create a new immutable artifact. Stable Core `0.3.369`, Stable Loader `0.3.9`, published Test `0.3.398` and Permanent Bootstrap `1.0.6` remain unchanged.

## Update 2026-12-07 — Test Core 0.3.407 published and remotely verified

Current Test Core: `0.3.407` · Test Runtime Feed: `0.3.407` · Runtime packages: `11` · Test Loader: `0.3.9`.

The first guarded release attempt stopped before compatibility-feed synchronization because stale package-count contracts still expected ten independent Runtime packages. The Core build test, Test Runtime verifier and release checkpoint labels were aligned to the actual eleven-package manifest. The existing `manifest-pushed` candidate was resumed; the immutable artifact was not rebuilt or overwritten.

Guarded Test release workflow `47800518516`: PASS. The compatibility branch `integration/phase-3.6.3-scroll-bottom-20261130` now points to Test Core `0.3.407` and Runtime feed `0.3.407` at commit `8d4437cef6df5c414c75c9a7c62a1df8be63f043`. The feed contains exactly these 11 independent packages: `host.workspaces`, `navigation`, `information-station`, `organizer`, `session.companion`, `session.floor`, `session.shortcuts`, `session.mask`, `gallery.home`, `chat.fade`, and `chat.scroll-bottom`.

Core artifact:
- Immutable artifact commit: `225138c3f0152d8866de7c2bb46b9d664087ef31`.
- Source path: `test-releases/v0.3.407/TLE.js`.
- SHA-256: `9390f6e0570cd049f635fb0395b5a4be7758c5553aad28ecd43eb34131f5f870`.
- UTF-8 byte length: `666941`.
- Remote SHA-256 and byte-length verification: PASS.
- Test Loader `0.3.9` remote verification: PASS.

The candidate validation commit `15037ab6c926ce05ba0c9646846305db1552e282` passed all four Push/PR gates:
- Push incremental `47800518401`: PASS.
- Push full release regression `47800518414`: PASS.
- PR incremental `47800528195`: PASS.
- PR full release regression `47800528206`: PASS.

Published Test Core `0.3.398` remains an immutable prior artifact. Stable Core `0.3.369`, Stable Loader `0.3.9`, all Stable pointers and Permanent Bootstrap `1.0.6` remain unchanged. Source-level UI parity is complete; only same-candidate real SillyTavern and TavernAI 2.4 acceptance remains before PR promotion can be considered.
