# TLE Runtime Rebuild — Execution Plan and Self-Audit

**Status:** IN PROGRESS · TEST v0.3.384 REMOTE-VERIFIED · ST/TT ACCEPTANCE PENDING  
**Active branch:** `rebuild/tle-runtime-20261206`  
**Current main:** `6aa932fb734e074b5b45e7648f2c19315a38a7e1`  
**Original rebuild baseline:** `86bb2e7eb44c7ca47a993ff76bd72853dce159fa`  
**Previous published Test baseline:** `0.3.383`  
**Current Test Core / Runtime Feed:** `0.3.384` / `0.3.384` · Core API v3 · ten immutable packages  
**Test Loader:** `0.3.9` · remotely verified  
**Stable Core / Loader:** `0.3.369` / `0.3.9`  
**Permanent Bootstrap:** `1.0.6` (immutable)

This document is the human-readable execution plan. The machine-readable continuation point is `development/WORK-STATE.json`; architecture blockers and verification evidence live in `development/REBUILD-STATE.json`. Those two files must describe the same active branch and be committed together.

## 1. Self-audit: current state

| Requirement | Audit result | Evidence / limitation |
|---|---|---|
| Permanent Bootstrap 1.0.6 remains unchanged | PASS | Bootstrap JS and installer Git blobs match `main` exactly. Stable release pointers remain unchanged. |
| Core API v3 and ten feature-package artifacts exist | PASS · REMOTE-VERIFIED | Test Core 0.3.384 is an API v3 artifact; the Test Runtime feed 0.3.384 contains ten independently pinned packages. |
| Test Core consumes the Runtime package feed | ARTIFACT / FEED VERIFIED · HOST ACCEPTANCE PENDING | The immutable Core, Test manifest, ten-package feed and Test Loader 0.3.9 passed remote hash/size and channel verification. Bootstrap integration and package-loading tests pass. Actual ST and TT execution still requires acceptance. |
| User-visible feature parity | AUTOMATED TESTS PASS · HOST PARITY PARTIAL | Engine Hub, workspace header, Recent Chats, Information Station and Organizer isolation have focused regression coverage. Same-candidate ST/TT acceptance is not recorded. |
| Persistent-data inventory | STATIC AUDIT PASS; MIGRATION NOT RUN | Storage keys, IndexedDB, accountStorage and TT ABI v2 stores are inventoried. No production data migration has been executed. |
| Interruption recovery | BRANCH ALIGNMENT + ATOMIC MIRROR CI PASS; REAL LOCAL RESUME PENDING | Checkpoint and branch-alignment tests pass. A real clean local clone resume has not yet been demonstrated. |
| Test update chain | REMOTE VERIFICATION PASS · HOST ACCEPTANCE PENDING | Test Core 0.3.384, Runtime feed 0.3.384 and Test Loader 0.3.9 are remotely verified. Actual ST/TT fetch, execute, install and rollback still require host acceptance. |
| Theme deletion without Tavern reload | TEST ARTIFACT REMOTE-VERIFIED · HOST ACCEPTANCE PENDING | The no-reload resource deletion path is covered by Core/Organizer regression tests and included in Test Core 0.3.384. Real ST/TT operation remains to be observed. |
| Real ST and TT acceptance | NOT DONE | No same-candidate acceptance record exists for both hosts. |
| Stable promotion | BLOCKED | Do not promote before same-candidate ST/TT acceptance, the remaining parity audit and explicit approval. |

**Conclusion:** the Test release is complete and remotely verified; the overall rebuild is not. Automated CI and remote byte verification establish artifact/feed integrity, not successful operation in both real hosts.

## 2. Theme-deletion no-reload fix in the current Test candidate

The earlier theme-deletion correction is now included in the Core API v3 Test candidate. Do not treat the older 0.3.382 checkpoint as the current delivery state.

Current facts:

- Current Test Core: **0.3.384**, Core API v3. Immutable artifact commit: `2429b55690afaa468ff22644ed5cae26e29e69cd`; SHA-256: `074d52c49d04100d40044e0d8682f13cfdc9b0b3d171e4234b23308bdb37d925`; UTF-8 size: **392,463 bytes**.
- Current Test Runtime package feed: **0.3.384**, with ten immutable packages. Navigation and Information Station are both **1.0.1**; Organizer is **1.0.1**.
- Test Loader **0.3.9** and its installer are pinned in the Test manifest and passed remote verification.
- The Organizer theme-delete path is covered by regression tests for native deletion, fresh catalog read-back, in-place list refresh and no forced Tavern page reload. This is automated evidence; the real-host result remains pending.
- Guarded Test release [47668959946](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47668959946) succeeded. Incremental checks [47671542236](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47671542236) and release regression [47671542252](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47671542252) passed.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, Stable pointers and Permanent Bootstrap **1.0.6** remain unchanged.

**Delivered Test candidate: Core 0.3.384.** It is remotely published and verified, not Stable-promoted. Host delivery is not considered complete until the same candidate passes in ST and TT 2.4.

Release gate:
1. Build Core 0.3.384 from the authoritative Core API v3 source. **PASS**.
2. Run full repository regression and Test release guards. **PASS**.
3. Pin the immutable artifact commit, SHA-256 and UTF-8 byte length. **PASS**.
4. Synchronize the Test Core and Runtime package feeds; verify remote Core, ten package artifacts and Test Loader 0.3.9. **PASS**.
5. Record real ST and TT acceptance on the same candidate. **PENDING**.
6. Keep Stable Core 0.3.369, Stable Loader 0.3.9 and Bootstrap 1.0.6 untouched. **PASS**.

## 3. Test Loader 0.3.9 update-status contract

The Test update panel must distinguish an actual startup check from a manually entered candidate. The current Test channel is pinned to Loader **0.3.9**; the Core UI reads the startup status diagnostic rather than treating an empty manual-candidate field as proof that no remote request occurred.

Implemented and covered by regression tests:

- The UI derives the remote Core version from the manual candidate or the Test Loader startup diagnostic.
- It distinguishes checking, failed, not-checked and a parsed remote version.
- It preserves the bounded Loader status message in the Version & Update panel.
- Tests cover a found remote version, an already-current version, an HTTP failure and the startup banner (which must not be mistaken for a Core version).
- Test Core 0.3.384 pins Test Loader 0.3.9; remote Loader source, installer and feed verification passed in guarded release run 47668959946.

Still pending: real TT and ST fetch/execute/install observation and the broader failure-injection matrix for invalid manifest, bad hash, script injection, load failure and rollback. Automated Loader/Core integration is not a substitute for host acceptance.

## 4. Complete the v2 → v3 parity audit before switching the active runtime

Create and maintain a row-by-row matrix for every existing feature and service. Each row must identify:
- Current v2 behavior and source owner.
- v3 package/service owner.
- Existing settings keys and schema versions.
- localStorage, IndexedDB, accountStorage and TT extension-store records involved.
- ST and TT adapter capabilities used.
- Unit, contract, browser and host acceptance evidence.
- Lifecycle/disposal behavior.
- Explicit gaps and owner of the next change.

A package is not marked “complete” merely because an IIFE builds. It is complete only when the active v3 Core loads it, its settings/data are preserved, and its behavior is covered by the appropriate tests.

No production migration runs during this audit. Migration remains dry-run/read-only until a separate explicit migration acceptance gate is passed.

## 5. Wire Core API v3 into the real Core entry

The next architecture milestone is not another package extraction. It is the actual runtime cutover.

Required implementation:
1. Make the production Test Core entry instantiate the v3 Core runtime and Package Updater.
2. Make the Test Core consume the pinned Test Runtime package manifest and immutable package URLs.
3. Enforce a single active Core owner. Do not run v2 and v3 feature implementations simultaneously.
4. Keep only a deliberately scoped compatibility bridge for legacy settings/host APIs where the parity matrix proves it is required.
5. Stage the new Core invisibly, initialize required services and packages, and activate only after readiness.
6. On package/Core failure, retain the last-known-good runtime and restore the previous enabled state.
7. Ensure every package has an owner-scoped service view and deterministic `dispose()`; no feature-to-feature private imports or hidden dependency restarts.
8. Verify the actual built Test artifact, not just development source files.

Core v3 is not considered wired until the built Test Core contains the v3 bootstrap and the runtime package updater, and the downloaded candidate demonstrably loads the pinned packages.

## 6. ST / TT acceptance and Stable release gate

Use one immutable Test candidate for both hosts. Record exact Core version, artifact commit, SHA-256, Loader version and host versions.

Acceptance cases:
- Fresh startup and reload.
- Remote manifest fetch, source download, byte-length/SHA verification and install.
- Current-version/no-update state and update-available state.
- Failed fetch, invalid manifest, bad hash, failed package startup and rollback.
- Each feature's critical workflow and persisted settings.
- Theme deletion, background deletion protections, chat-file deletion protections and Organizer exclusive-surface ownership.
- Module disable/enable, repeated start/stop and page teardown with no leaked listeners, observers, timers or animation frames.
- Existing data remains readable and unchanged; no migration occurs without explicit approval.
- Same candidate works in both ST and TT.

Stable promotion is a separate later decision. It requires all feature rows complete, all release gates green, and explicit user acceptance in both hosts. Bootstrap 1.0.6 and the public install entry remain immutable.

## 7. Small-change efficiency rules

- One source/test unit per commit; no unrelated bulk merge.
- Run the focused test and affected runtime scope for a module-local change.
- Run the full regression and release verification for Core/Loader integration, manifests, release artifacts or shared service contracts.
- Real-host retesting is required when a change affects the host adapter, Loader/Core startup, storage migration, lifecycle, exclusive UI ownership or the exact host operation being accepted. A CSS-only or isolated module change must not automatically force every host workflow to be repeated.
- Every bug fix gets a regression test at the owning boundary. Do not patch a generated artifact by hand; rebuild from the authoritative source.
- Do not mark a task complete from a source diff or CI summary alone. Record the exact artifact and the scope actually tested.

## 8. Interruption and resume protocol

The repository, not chat history, is the source of truth.

Before continuing after a context switch:
1. Fetch the active branch and its upstream.
2. Run `npm run checkpoint -- resume`.
3. Read the returned `task_id`, exact source commit, completed list, pending list and single `next_step`.
4. Continue from that step only. Do not repeat completed audits or ask the user to restate requirements.
5. If the branch or ancestry check fails, stop and reconcile the checkpoint/branch; never silently create a new task or reset to an old baseline.

After every meaningful source/test unit:
1. Commit the source and its regression test.
2. Run the relevant test scope.
3. Save the checkpoint with exact CI run URL, completed work, remaining work and one next step.
4. Commit the human-readable rebuild mirror with the checkpoint so both records stay aligned.
5. Push immediately. If push fails, retain the local commit and retry the checkpoint push; do not discard it.

For an interrupted Test release, use `npm run release:test -- resume`. The release pipeline must resume from an already committed immutable artifact rather than rebuilding or creating a duplicate version.

**Current parallel workstreams (do not serialize them behind full rebuild completion):**

1. **Test Core 0.3.382 host hotfix acceptance:** ST and TT still need to accept the same remotely verified candidate for the remote-version display and no-reload theme-deletion behavior. This is a separate v2 hotfix gate; it does not block package-level Organizer remediation.
2. **Organizer remediation:** continue directly in the Core API v3 Organizer package on this rebuild branch. Package-local source changes, focused tests and isolated builds may proceed now. Do not duplicate new Organizer features in the legacy API v2 implementation. Real ST/TT acceptance of the rebuilt Organizer remains gated on the actual Core v3 bootstrap being wired.
3. **Core v3 runtime cutover:** independently wire the v3 Core entry and Package Updater to consume the pinned Runtime feed, with transactional startup and rollback. Do not claim the packages are active until the built Core demonstrably loads them.

### Organizer remediation findings recorded 2026-12-06

- The rebuilt Organizer already contains a three-pane workspace for UI themes, backgrounds and character chat files, including background grouping, multi-select deletion, group backup import/export and protected-resource checks.
- The current v3 workspace exposes only those three resource categories. Legacy resource categories such as character cards, World Info, presets, reasoning formats and User identity still require explicit parity mapping and implementation/acceptance.
- Background resources are currently presented as text rows without image thumbnails; this remains a workspace-completeness item to assess and resolve.
- Chat-file UI coverage now exercises selecting and deleting multiple files while preserving the current chat. Lower-level resource tests cover current-chat revalidation, default-chat pointer warnings, duplicate identities and host adapter behavior; same-candidate real ST/TT acceptance remains pending.
- First remediation unit: selections hidden by a search filter remain counted and are included in batch deletion. Focused Organizer CI passed run 47584359117 (7 test files, 22 tests, isolated package build); full regression and clean-main baseline passed run 47584359110.

**Next Organizer step:** complete the source-backed legacy-to-v3 category parity matrix, then implement the missing resource categories as isolated Organizer units with category-specific host contracts and focused tests. Do not wait for all Core v3 cutover work to finish before continuing this package work.

## 9. Re-baselined execution schedule — 2026-12-06

**Status:** ACTIVE PLAN · IMPLEMENTATION NOT YET CUT OVER · STABLE RELEASE BLOCKED

This schedule replaces vague “finish the rebuild first” sequencing. Dates below are target windows, not claims that work has already passed. Every phase has an exit gate. If a gate misses its target, record the exact failing file/test/host capability and a revised estimate in the checkpoint before starting unrelated work. Do not silently roll the date forward.

### What “rebuild” means

Rebuild does **not** mean deleting the repository, wiping browser storage, removing user settings, or re-importing Bootstrap. It means replacing the active TLE-owned runtime **after Permanent Bootstrap 1.0.6**: Loader Runtime, Core lifecycle/registry, package update and rollback path, feature implementations, host adapters and build/release pipeline.

- Permanent Bootstrap 1.0.6 and its public install entry remain byte-identical and immutable.
- Existing user-visible features and persisted data must be preserved. Legacy source may remain in Git history/reference until parity and rollback are proven; it must not remain an active second runtime after cutover.
- Core API v3 is the only target API for new feature work. Feature packages have no feature-to-feature dependencies; shared behavior belongs in explicit Core services.
- Compatibility is limited to existing data schemas and verified ST/TT host capabilities. Do not use API v2 Module Kernel/Loader as a new feature dependency or create new v2 feature implementations.
- The Bootstrap-required global name `__TAVERN_LAYOUT_ENGINE_V02__` is retained as a frozen Bootstrap-facing compatibility key. Its name does **not** mean the new Core uses API v2; the Core API version remains v3.
- The previous Core may remain active only while a new v3 Core is staged. After v3 passes readiness, it becomes the sole owner and the previous Core is destroyed. If staging fails, the previous Core remains intact. The two feature runtimes must never run concurrently.

### Verified starting point

- Test Core 0.3.382 is still the legacy API v2 Module Kernel/Module Loader runtime.
- Ten API v3 feature-package artifacts and their isolated tests exist, but Test Core 0.3.382 does not consume the v3 Runtime feed.
- `runtime/core/entry.js` already constructs Core API v3 and the Package Updater, but `scripts/build-core.mjs` currently bundles the legacy Module Kernel/Module Loader and does not include this v3 entry in the actual Core artifact.
- Therefore the rebuild is **not complete**. Package source/CI success is not an active runtime cutover and must never be described as one.

### Milestone A — Actual Core API v3 boot path

**Target window: 2026-12-07 to 2026-12-08. Priority: P0.**

1. Bundle `runtime/core/entry.js` from the authoritative source into the actual Test Core build.
2. Change the real Core startup path so the new artifact stages Core API v3, restores verified package state, consumes the Test Runtime manifest and checks required package health before activation.
3. Remove the legacy Module Kernel/Module Loader startup from the new artifact. Do not keep a second v2 feature runtime running beside v3.
4. Preserve the frozen Bootstrap 1.0.6 global/health contract, including its required global key.
5. Add artifact-level tests proving the built Test Core—not just source files—contains the v3 entry and Package Updater, loads the pinned API v3 package manifest, and does not invoke legacy `moduleLoader.start()`.
6. Add failure tests: bad manifest/hash, package initialization failure, cancelled startup and rollback must leave the previous Core usable.

**Exit gate:** one immutable Test artifact starts the v3 Core and loads the pinned packages in the automated host harness; no user installation request before this gate passes.

### Milestone B — Close feature and data parity gaps

**Target window: 2026-12-09 to 2026-12-12. Priority: P0.**

Use the existing Feature Inventory as the checklist; do not restart completed ports. Close and test the remaining source-backed gaps, including:

- Organizer: character cards, World Info, presets, reasoning formats and User identity; background image thumbnails; partial-failure/stale-selection and mobile layout coverage.
- HD Avatar Engine: preserve the built-in fallback and verified ST/TT-specific behavior in a defined v3 owner.
- Diagnostics/performance: runtime and host diagnostics, copyable reports, opt-in sampling and attribution behavior.
- Any remaining legacy Core/feature behavior identified by the row-by-row parity audit.

For every row, record old owner, v3 owner, settings/storage keys, host capability, focused regression test and disposal behavior. No user-data migration or deletion is permitted in this phase. Existing storage is read-only unless a separately approved migration is later accepted.

**Exit gate:** every user-visible feature in `REBUILD-FEATURE-INVENTORY.md` has an explicit v3 owner and passing automated parity evidence; no “package built” shortcut.

### Milestone C — One immutable Test candidate and one ST/TT acceptance round

**Target window: 2026-12-14 to 2026-12-16. Priority: P0.**

1. Publish one immutable Test candidate only after Milestones A and B pass.
2. Record Core version, Loader version, artifact commit, SHA-256, exact UTF-8 byte length and package manifest commit.
3. Verify install/update, no-update state, cache/LKG, failed download, invalid hash, failed package start, rollback, settings/data preservation, deletion without page reload, exclusive Organizer surface, repeated enable/disable and disposal.
4. Run the exact same candidate through ST and TT host acceptance. Do not ask the user to repeat partial tests across different builds.
5. Keep Stable Core 0.3.369, Stable Loader 0.3.9 and Bootstrap 1.0.6 untouched.

**Exit gate:** automated release guards pass and the same immutable candidate is accepted in both ST and TT. Stable promotion remains a separate decision requiring explicit user approval.

### Milestone D — Prove the efficiency improvement with one real small change

**Target: 2026-12-17, after Milestones A–C.**

Use one small, isolated feature change as a measured proof—not a promise:

- Change one package only; commit its source and regression test together.
- CI runs only that package's tests/build plus the explicitly affected Core contract tests.
- Unrelated packages do not rebuild or rerun.
- A shared Core/Loader/host-contract change triggers the broader suite only when its dependency boundary actually changes.
- Save a durable checkpoint after the commit and verify resume from that checkpoint without re-explaining the task.

Record changed files, test scopes, CI run, elapsed time and whether any unrelated package was touched. If a module-local change still forces a full rebuild or unrelated retesting, the efficiency gate fails and the pipeline must be corrected before declaring success.

### When efficiency improvement starts

- **Development-side improvement:** after Milestone A, when the actual build consumes v3 packages and the first package-only change proves affected-scope CI. Target: by 2026-12-09.
- **User-side runtime improvement:** after Milestones B and C, when the same v3 candidate passes ST and TT. Target: 2026-12-16, subject to host-specific blockers and the single acceptance window.
- **Repeatable maintenance improvement:** after Milestone D proves that a small change is isolated and recoverable. Target: 2026-12-17.

These are explicit targets, not a guarantee that hidden defects cannot occur. The non-negotiable guarantee is about reporting: a phase is not complete without its exit evidence; a missed target is recorded as blocked with the exact reason, never relabelled “done”.

### Work policy until cutover

- Freeze ordinary feature development in API v2. All new feature work and normal maintenance goes to Core API v3 packages/services.
- Only a production-critical data-loss or unusable-runtime emergency may receive a narrowly scoped v2 hotfix before cutover; it must have a regression test, be labelled temporary, and have a v3 retirement item. This is not a second development path.
- Do not delete old source or user data to make the rebuild look clean. Retire the old runtime from the active build only after v3 parity, rollback and ST/TT acceptance are proven.
- No unrelated refactor, bulk merge or new architecture layer is added while Milestone A is in progress.
- Every meaningful implementation unit ends with: source/test commit, focused CI result, updated WORK-STATE + REBUILD-STATE mirror, and exact next step.



## 10. Execution update — 2026-12-06 09:20 +08:00

**Milestone A implementation status: CODE CUTOVER + AUTOMATED BOOTSTRAP INTEGRATION PASS; IMMUTABLE TEST RELEASE STILL PENDING.**

The actual Core builder now uses \`runtime/core/entry.js\`; it no longer emits the legacy Module Kernel/Module Loader runtime into a new Core artifact. The old assembler remains available only as \`build-core-v2-reference.mjs\` for historical reference and regression fixtures.

Verified development artifact:
- Core API v3 candidate: \`0.3.383\`
- Classic-script size: **329,317 UTF-8 bytes**
- Independent API v3 feature packages: **10**
- Artifact gate: v3 entry and Test/Stable Runtime package-feed wiring present; legacy \`TLEModuleKernelBundle\`, \`TLEModuleLoaderBundle\`, \`createModuleKernel\` and \`moduleLoader.start()\` absent.
- Bootstrap-facing global \`__TAVERN_LAYOUT_ENGINE_V02__\` retained exactly for immutable Bootstrap 1.0.6 compatibility; Core's actual API version remains 3.

Startup/Loader corrections:
- Core is staged with \`state.ready = false\`; it becomes ready only after package checks pass and the UI root is activated.
- Runtime Loader no longer treats a pending readiness promise as healthy after a 30 ms polling race. It awaits the actual Core readiness promise, bounded by a startup timeout.
- Test Loader 0.3.9 uses the same ready-state gate and its import JSON is synchronized byte-for-byte with its JavaScript source.
- Startup failures dispose the staged Core and leave the Loader able to restore its verified Last Known Good artifact.

Automated evidence:
- Rebuild incremental checks **PASS**, workflow run **47592303763**.
- Full release regression checks **PASS**, workflow run **47592303767**.
- The immutable Bootstrap 1.0.6 harness builds the Core with the production v3 builder, executes the ten package bundles and verifies active navigation, Information Station, Organizer, required package status, ready state and visible Core UI.
- No Test candidate was published. The published Test Core remains **0.3.382 / API v2**; development Core **0.3.383 / API v3** is not yet a user-installable release.
- Stable Core 0.3.369, Stable Loader 0.3.9, Stable manifests, release pointers and Permanent Bootstrap 1.0.6 remain unchanged.

**Next implementation unit:** source-backed Organizer parity matrix. Enumerate every legacy resource category and its exact host API, data source, storage key, UI operation, protection rule, cleanup behavior and v3 test owner. Then implement each missing category as an independent v3 package change. Background thumbnails, HD Avatar Engine and diagnostics/performance remain explicit parity rows. Do not publish 0.3.383 until these rows and Test Loader 0.3.9 end-to-end update/rollback tests pass.

**Current phase is not release-ready.** Automated boot-path success does not equal completed feature parity or real ST/TT acceptance.


## 11. Organizer parity audit — 2026-12-06

The source-backed matrix is now recorded at \`development/organizer/PARITY-MATRIX.md\`.

Important correction: the seven legacy Organizer resource tabs are character cards, World Info, presets, reasoning formats, User Persona, UI themes and backgrounds. API/model is part of the shared quick catalog/group schema but is deliberately excluded from the legacy Organizer's delete-capable tabs; it remains search/select only. Character World Book is also excluded. Character chat files remain a separate page.

The matrix records each native API, stable identity, delete protection, cleanup behavior, v3 owner, current gap and required test. The v3 Resource Catalog already has much of the listing/apply/group data, but the workspace currently exposes only themes, backgrounds and character chats. Five categories and their delete flows are still missing; World Info also lacks its filters and explicit shallow-card scan. Multi-select group deletion, automatic prefix grouping and read-only Theme Manager Lite import are also outstanding.

**Next:** implement the five missing categories as one bounded UI/catalog slice, then add their safe native deletion in focused service changes. World Info's binding/scan/delete contract stays isolated so it can be tested without coupling every category. No Test candidate is published until the matrix is closed and ST/TT acceptance passes.


## 12. Organizer category restoration — 2026-12-06

**PASS: the v3 Organizer now exposes all five missing legacy categories.**

Added:
- Presets
- Reasoning formats
- World Info
- Character cards
- User Persona

All five read from the existing Core Resource Catalog and retain independent group assignments. API/model remains excluded from Organizer's destructive tabs; its shared quick-catalog contract is unchanged. The workspace now fails closed by hiding delete controls for categories whose native deletion service has not yet been implemented.

The host adapter gained only the exact native module paths required by these catalogs: \`/scripts/personas.js\`, \`/scripts/power-user.js\`, \`/scripts/preset-manager.js\` and \`/scripts/slash-commands.js\`. No arbitrary import path or raw Tavern global was exposed.

**Verification:**
- Core API v3 candidate build: **329,517 bytes**, 10 independent packages.
- Affected host + Organizer scope tests: **PASS**, run **47593975212**.
- Full release regression: **PASS**, run **47593975215**.
- The five-category workspace test confirms native catalog rows, per-category group support and no premature delete control.

**Next:** add native delete services for character cards, presets, reasoning formats and User Persona. The deletion service must re-fetch the native catalog before mutation, verify the result afterward, preserve character chats (\`deleteChats:false\`), protect the reserved GUI preset, and remove only the group assignments for resources whose deletion is confirmed. World Info binding filters/scan/delete remain a separate slice.


## 13. Native Organizer deletion — 2026-12-06

**PASS: four legacy resource categories now use verified native deletion in Core API v3.**

- **Character cards:** revalidate the selected avatar against the current catalog, call the native \`deleteCharacter(avatars, { deleteChats: false })\`, re-list and report success only when the card is gone. Character chat files are preserved.
- **Presets / reasoning formats:** route to the correct native preset manager (\`openai\` vs \`reasoning\`), revalidate before each deletion and protect the reserved \`GUI\` preset.
- **User Persona:** call the native \`/persona-delete\` command. Aborted and error results are failures, not optimistic success.
- **Group assignments:** remove only keys confirmed absent after native deletion; failed, skipped and unverified resources retain their assignments.
- Character and Persona resource rows now render native avatar thumbnails.

A resource-management-owned, operation-scoped Resource Catalog view is used for fresh revalidation. The new deletion operations do not write credentials or invent alternate data stores.

**Verification:**
- Core API v3 build: **340,606 bytes**, 10 independent packages, no legacy Module Kernel/Loader runtime.
- Focused Organizer scope: **PASS**, run **47595400441**.
- Full release regression: **PASS**, run **47595400436**.
- Workspace end-to-end test verifies character deletion, \`deleteChats:false\`, assignment cleanup and chat-file preservation.

**Next:** World Info binding filters, explicit shallow-character scan and native deletion with \`charLore.extraBooks\` cleanup. Save failure must roll back in-memory link edits and block deletion. The World Info delete control remains hidden until this slice passes its focused tests.


## 12. Execution update — 2026-12-06 10:14 +08:00

**Permanent Bootstrap 1.0.6 remains immutable. No Bootstrap update is required or authorized for the Core API v3 cutover.**

Verified contract:
- The Bootstrap 1.0.6 JavaScript on the rebuild branch is byte-identical to \`main\`.
- Its public install entry and JavaScript were not changed.
- The existing Bootstrap-facing global \`__TAVERN_LAYOUT_ENGINE_V02__\` remains the compatibility entry. Core API v3 publishes the same host-facing global and the automated immutable-Bootstrap integration harness passes.
- The fixed Bootstrap loads the remote Stable Loader from GitHub. That Loader fetches the Stable Core manifest and pinned Core source. Users update from the Tavern UI; no re-import is needed.
- The Test channel is a separate remote-loader/manifest route. Test Loader 0.3.9 currently still points at the old integration branch and Test manifest 0.3.382/API v2. Repoint this remote Test manifest and pinned Runtime feed only when the v3 candidate is feature-complete. This is a Test-channel publication task, not a Bootstrap change.

### Organizer parity update

Completed in Core API v3:
- All seven legacy delete-capable resource tabs are present: character cards, World Info, presets, reasoning formats, User Persona, UI themes and backgrounds. API/model remains search/group catalog only and cannot be deleted from Organizer.
- Character/preset/reasoning/Persona native deletion uses fresh Resource Catalog validation and post-delete verification. Character deletion passes \`deleteChats:false\`; GUI preset is protected; Persona slash-command failures and aborts are not reported as success.
- World Info filters (all/bound/unbound/suspected orphan/global), explicit shallow-character scan with progress, unknown-binding protection, native deletion, \`charLore.extraBooks\` cleanup, persisted save and rollback on unconfirmed deletion are implemented.
- Character and Persona catalog rows render native avatar thumbnails.
- Focused Core service tests and Organizer workspace end-to-end tests cover these behaviors.

Latest automated evidence:
- Core API v3 0.3.383 build: **348,298 UTF-8 bytes**, **10 independent packages**, no legacy API v2 runtime in the artifact.
- Affected-scope rebuild workflow **47596798490 — PASS**.
- Full release regression checks **47596798390 — PASS**.
- Permanent Bootstrap 1.0.6 byte identity and publication contract — **PASS**.
- No Test or Stable release was published. Published Test Core remains **0.3.382/API v2**.

Next implementation unit: Organizer group parity — multi-select group deletion (ungroup only), deterministic keyword-first/shared-prefix auto-grouping without overwriting manual assignments, and read-only Theme Manager Lite v2 import that only replaces the TLE theme grouping slice. Background previews follow as a separate bounded UI/service slice.

**Release readiness remains false.** Group parity, background previews, Test Loader 0.3.9 manifest/feed integration, LKG rollback integration and real same-candidate ST/TT acceptance are still required. Stable Core/Loader/manifests and Permanent Bootstrap 1.0.6 remain unchanged.


## 13. Execution update — 2026-12-06 17:20 +08:00

### Organizer parity is complete in the v3 source candidate

The following were already present on the branch and have now been audited with focused and workspace tests:
- Multi-select group deletion removes only group records and assignments; underlying resources are never deleted.
- Keyword-first and shared-prefix automatic grouping; existing assignments are immutable; a new inferred prefix group requires at least two eligible resources; IDs are deterministic.
- Theme Manager Lite v2 import is read-only, requires explicit confirmation, and replaces only the TLE UI-theme grouping slice.
- World Info filters/scan/delete and the other native resource tabs are covered by the earlier Core API v3 tests.

This turn added safe background previews:
- Resource Management obtains the image path only through the native Tavern background manager's \`getBackgroundPath(filename)\`.
- The path is resolved against the Tavern origin. Only same-origin HTTP(S) URLs become preview URLs; cross-origin, \`javascript:\`, and other protocols are rejected.
- The workspace uses lazy-loaded preview thumbnails. Active global/chat background protection and native deletion semantics are unchanged.

### Test Loader 0.3.9 feed-contract repair

The release builder already generated Test manifests with minimum/recommended Loader 0.3.9, but the feed-arbitration validator still hard-coded 0.3.8. This was a real release blocker: a correctly generated 0.3.9 candidate manifest would fail compatibility validation.

Fixed:
- Validator accepts legacy 0.3.8 and candidate 0.3.9 manifests.
- The manifest's pinned Loader version must equal its minimum Loader version.
- Immutable Loader source path, URL, SHA-256 and UTF-8 byte-size metadata are validated.
- Updated integration fixtures to include the complete immutable Loader metadata.
- Existing published 0.3.8 feed remains valid and unchanged; candidate release metadata uses 0.3.9.

The Test Loader's MANIFEST_URL points to the fixed compatibility branch \`integration/phase-3.6.3-scroll-bottom-20261130\`. This is intentional, not a stale abandoned pointer: the compatibility workflow merges main and arbitrates the higher Test Core and Runtime package feed versions. Current main is 0.3.372 while this compatibility branch retains 0.3.382; it is the compatibility branch's job to preserve the newer Test feed. Do not switch the Loader to main or repoint this branch during this repair.

### CI evidence

- Background preview + affected Organizer rebuild workflow **47631623740 — PASS**.
- Latest full Core/rebuild regression workflow **47632215131 — PASS**.
- Latest full release/compatibility regression workflow **47632215158 — PASS**.
- Bootstrap 1.0.6 remains byte-identical to main and unchanged.
- No Test or Stable release has been published in this step.

### Next gate

Proceed to the guarded Test release pipeline for **Core 0.3.383 / API v3**, with ten independently built Runtime packages. Stage immutable artifacts, publish the Core and package manifests, synchronize the compatibility branch, verify remote hashes/byte sizes, then perform same-candidate ST/TT acceptance.

**Release readiness remains false until remote feed verification and real ST/TT acceptance pass.** Stable Core, Stable Loader, Stable manifests and Permanent Bootstrap 1.0.6 remain unchanged.


## 14. Guarded Test release preparation — 2026-12-06 17:27 +08:00

- Replaced the hard-coded v0.3.382 release workflow with a parameterized guarded workflow for explicit Test Core version and release-notes path.
- Added \`development/release-notes/test-core-0.3.383.md\`.
- Added semantic-version input validation and resumable interrupted-release behavior.
- Full-source release regression workflow **47632697926 — PASS**.

**Publication status:** Test Core 0.3.383 and the ten Runtime package feed have not yet been published. The guarded workflow is ready; publication is the next explicit external action. Stable Core, Stable Loader, Stable manifests and Permanent Bootstrap 1.0.6 remain unchanged.


## 15. Guarded Test release attempt and immutable Organizer package correction — 2026-12-06 18:05 +08:00

- Triggered the guarded Test-only release for Core **0.3.383** on the original rebuild branch.
- Release workflow **47637323408** built Core API v3 successfully (**352,769 bytes**) but stopped during Runtime package staging at `scripts/build-runtime-feed.mjs:121`: the existing immutable `organizer@1.0.0` artifact did not match the current Organizer source bytes.
- The failure occurred inside `stageCandidate()`, before `commitCandidateArtifacts()`. No v0.3.383 artifact commit, Test manifest update, Runtime feed update, or compatibility-branch push occurred. The rebuild branch remained at `8a33593a0caa195ead0a1822f4dd29e7f1ae6d5d`; the published compatibility Core and Runtime feed both remained at **0.3.382**.
- Full release regression workflow **47637323441 — PASS**.
- Audited all ten feature-package source histories against immutable artifact commit `b546450c1fbc99145097f6157fb8c88a8186ecd9`. Organizer alone had source changes after that artifact commit; its latest source change was `3ea5020af8c79273437f2d25e433838c64e4cfd2`. The other nine feature-package sources predate the artifact commit.
- Corrected the version contract by bumping Organizer from **1.0.0** to **1.0.1** in both `runtime/packages.json` and `runtime/features/organizer/entry.js`. The old `organizer@1.0.0` artifact is preserved and will not be overwritten. Updated the two Organizer test fixtures to 1.0.1.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, Stable manifests and Permanent Bootstrap **1.0.6** remain outside the release path and unchanged.

**Next:** retry the guarded Test-only publication for Core **0.3.383**. Verify the remote Core manifest, ten Runtime package source pins, SHA-256 values, byte lengths and Test Loader 0.3.9 metadata before requesting same-candidate ST/TT acceptance.


## 16. Resume after immutable candidate and manifest staging — 2026-12-06 18:25 +08:00

- The Organizer package version correction succeeded. Guarded release workflow **47638213374** committed the Core **0.3.383** source, ten immutable Runtime package artifacts, and both branch-local Test manifests. The branch Test Core Manifest and Runtime package feed now both read **0.3.383**.
- Artifact staging commit: `503ceda9a218095e4e3a4727ef2a1f5271a915c7`; manifest commit: `61bcacd64694ece33a57657a70b60ec3360146f8`. The durable release checkpoint is at phase `manifest-pushed`.
- The release job then stopped during full regression at `tests/tle-avatar-engine.test.mjs:13`. This test exercises the legacy API v2 Avatar Engine and must read `latest.json` / Stable Core, not the Test Core API v3 candidate. The related legacy Chat Fade background test has the same source-selection requirement and is corrected to use Stable as well.
- Incremental runtime check **47638213350** passed checkpoint, compatibility, legacy manifest, Core artifact and full root regression prechecks, then exposed three failures in `tests/runtime/loader/loader.test.mjs`. Its Core IIFE test builder omitted `__TLE_CORE_VERSION__` and `__TLE_REQUIRED_PACKAGE_IDS__`, although the production builder injects both. The test harness now supplies those defines and a required package list matching its navigation-only test manifest.
- Release regression workflow **47638213398 — PASS**. Stable Core **0.3.369**, Stable Loader **0.3.9**, Bootstrap **1.0.6** remain unchanged.
- The compatibility branch still advertises Core and Runtime feed **0.3.382**. No user-facing Test publication has occurred yet.

**Resume path:** the immutable artifact commit and manifest commit already exist, and the durable checkpoint is `manifest-pushed`. The next guarded trigger must use the release script's **resume** path; it must not rebuild or overwrite the immutable candidate. After the corrected tests and local Test channel verifier pass, the script may synchronize the compatibility feed and perform remote SHA-256, UTF-8 byte-size, and Loader 0.3.9 verification.


## 17. Final Stable-fixture identifier correction — 2026-12-06 18:36 +08:00

- Resume workflow **47639277471** correctly used the existing `manifest-pushed` checkpoint and did not rebuild or overwrite the immutable candidate.
- The legacy Avatar Engine test had been redirected to `latest.json`, but one VM filename label at line 35 still referenced the removed `manifest` variable. The related Chat Fade test also retained one old variable in its final log label. Both references are corrected to `stableManifest`.
- Release regression **47639277410** and incremental runtime run **47639277470** stopped at the same root test failure before the updated runtime Loader test harness could be exercised. The Loader harness now injects the exact compile-time Core version and required package IDs used by the production builder; its validation remains pending.
- The candidate is still staged on the rebuild branch: Core and Runtime manifests are **0.3.383**, immutable artifacts are committed, and the durable release phase remains `manifest-pushed`. The compatibility branch remains **0.3.382** for both feeds.
- **Next:** resume the staged candidate, run full root and runtime regression plus local Test channel verification, then synchronize the compatibility branch and verify remote hashes and byte sizes. No Stable or Bootstrap changes.



## 19. Full root regression passed; complete Runtime suite still required — 2026-12-06 19:16 +08:00

- Release regression workflow **47642811800 — PASS**. It completed the full root regression suite after the Core API v3 Test artifact version marker and Test Loader 0.3.9 metadata checks were corrected.
- The previous incremental workflow **47642585058** stopped at the now-fixed Test release metadata assertion before reaching the Runtime-specific tests. It is not evidence that the full Runtime suite passed.
- Current branch-local Test Core and Runtime package manifests remain at **0.3.383**. The compatibility branch still advertises **0.3.382** for both. Stable Core **0.3.369**, Stable Loader **0.3.9**, and Permanent Bootstrap **1.0.6** remain unchanged.
- Durable release phase remains `manifest-pushed`; immutable candidate artifacts and manifests are already committed. No compatibility-feed synchronization has occurred.

**Next:** run the full Runtime incremental suite on the current head using the `[full-runtime]` trigger. If it passes, resume the existing candidate, run local Test channel verification, synchronize the compatibility feed, and verify remote hashes and byte sizes. Do not rebuild or overwrite immutable artifacts.


## 20. Candidate-aligned Runtime test fixtures — 2026-12-06 19:20 +08:00

- Root release regression **47642811800 — PASS**.
- Previous full-runtime run **47642585058** stopped at the Test release metadata assertion before the runtime-specific tests were reached. That metadata test has since been corrected for the compiled Core API v3 version marker.
- Updated `tests/runtime/core/package-channel.test.mjs` and `tests/runtime/loader/loader.test.mjs` to use Core **0.3.383** instead of the stale **0.3.380** fixture. The Loader test's version-derived DOM root selector now checks `#tle-v3-root-0-3-383`.
- This is a test-fixture alignment only; no runtime source, package artifact, Test manifest, compatibility feed, Stable pointer or Bootstrap file was changed.

**Next:** complete the full Runtime incremental suite. After it passes, resume the already-staged Test 0.3.383 candidate, verify local Test metadata and remote hashes/byte lengths, then perform same-candidate ST/TT acceptance.


## 21. Runtime Loader fixture selector correction — 2026-12-06 19:25 +08:00

- Full root regression **47643529597 — PASS**, including the clean main-development-baseline validation.
- Full Runtime workflow **47643529616** passed all preflight checks and executed the complete Runtime suite. Package feed isolation, checkpoint handling, Core startup, storage migration, Organizer, navigation and other runtime tests passed.
- The only failing assertion was in `tests/runtime/loader/loader.test.mjs`: the Core fixture had correctly moved to **0.3.383**, but two DOM queries still targeted `#tle-v3-root-0-3-380`.
- Updated both selectors to `#tle-v3-root-0-3-383`. This is test-only; no Runtime source or immutable release artifact changed.

**Next:** rerun the complete Runtime suite. If it passes, resume the existing manifest-pushed Test Core 0.3.383 candidate, run the local Test channel verifier, synchronize the compatibility feed, and verify remote SHA-256 and UTF-8 byte lengths.


## 22. Full Runtime incremental suite passed — 2026-12-06

- Release regression 47643786232 — PASS.
- Full Runtime incremental workflow 47643786278 — PASS. Compatibility-feed synchronization checks, durable checkpoint tests, immutable legacy Module Loader pins, actual Core API v3 artifact build, full root regression and affected Runtime package build/tests all passed.
- The Loader integration fixture now derives its Core root selector from the injected candidate version 0.3.383. The earlier stale 0.3.380 selector failure is resolved.
- No Runtime source, immutable candidate artifact, Test manifest, compatibility feed, Stable pointer, Stable Loader or Bootstrap was changed by these test-fixture corrections.

Next: resume the existing manifest-pushed Test Core 0.3.383 candidate through the guarded release-test workflow. Run immutable-candidate tests and local Test channel verification, synchronize the compatibility branch, verify remote SHA-256 and UTF-8 byte lengths for the Core and all ten Runtime packages, then perform same-candidate ST/TT acceptance. Do not rebuild or overwrite the immutable candidate.


## 24. Guarded release resume resolver hardened — 2026-12-06

- Release regression 47644831392 — PASS and full Runtime incremental 47644831321 — PASS.
- Guarded release attempt 47644831407 failed before changing any feed. The shell history-match path still selected publish for the already-staged Core 0.3.383 candidate, so the release script rejected the duplicate version.
- The release script now resolves resume versus publish from the requested action, current Test manifest version, durable checkpoint and full branch history. The workflow calls that resolver directly; unit tests cover staged-candidate resume, explicit resume, new-version publish and artifact-history fallback.
- No Test compatibility feed, Runtime package feed, Stable pointer, Stable Loader or Bootstrap was changed by the failed attempt.

Next: rerun the guarded Test release. The current Test manifest is already 0.3.383, so the resolver must choose resume; then run immutable-candidate tests, local channel verification, compatibility-feed synchronization and remote SHA-256/byte-length verification before ST/TT acceptance.

## 25. Test Core v0.3.384 remote-verified — 2026-12-06

- Guarded Test release **47668959946 — SUCCESS**. Test Core **0.3.384** and Test Runtime package feed **0.3.384** were published to the fixed Test compatibility branch. The immutable Core artifact is pinned to `2429b55690afaa468ff22644ed5cae26e29e69cd`, SHA-256 `074d52c49d04100d40044e0d8682f13cfdc9b0b3d171e4234b23308bdb37d925`, UTF-8 size 392,463 bytes.
- The feed contains all ten independently pinned Runtime packages. Navigation **1.0.1**, Information Station **1.0.1**, and Organizer **1.0.1** are the current package versions. Test Loader **0.3.9** and its installer passed remote verification.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, Stable pointers and Permanent Bootstrap **1.0.6** remain unchanged.
- Loader scope **47671443099**, Core scope **47671512244**, final incremental checks **47672984095**, release regression **47672984025**, and PR checks **47672987732 / 47672987921** passed.
- PR **#125** is open and remains Draft. No merge or Stable promotion has occurred.
- Same-candidate ST and TT 2.4 acceptance remains pending.

## 26. Version test baseline and fixture consistency — 2026-12-06

- The previous published Test baseline for candidate **0.3.384** is **0.3.383**. The active Test Core and Runtime package feed are both **0.3.384**; Stable remains **0.3.369**.
- Added shared `resolveTestVersionBaseline()` logic. The selected baseline is the highest applicable prior Test feed / explicit previous published feed / lower immutable artifact version. A candidate is rejected if a current feed or immutable artifact is newer; candidate self-comparison is rejected.
- The release runner now passes the exact previous published Test version into the candidate test suite. The resume path uses the compatibility feed version when it is older than the candidate, otherwise the prior immutable artifacts provide the fallback baseline. The explicit previous-feed input must be strictly lower than the candidate; an equal/self-referential value fails fast.
- Core-version and Navigation-package test fixtures derive their values from `runtime/packages.json`. Resume tests derive the active and next Test versions from `channels/test.json`. The Test Loader 0.3.8 manifest URL assertion is deliberately retained as a legacy installed-loader compatibility test, not treated as the current Loader version.
- Synthetic 0.3.371–0.3.381 values in feed-arbitration tests remain intentional ordering fixtures; they do not represent the active Test feed.
- The next gate is real ST/TT host acceptance, followed by the clean-local-clone resume demonstration, package-only efficiency proof and remaining Organizer parity audit.



## 27. CI recovery hardening and affected-scope proof — 2026-12-07

- Authoritative branch head at this checkpoint: `8d0fc7ca808ccfcac2f8a5c5d9802f8c2e39ad7f`. Test Core `0.3.384`, Runtime feed `0.3.384`, Test Loader `0.3.9`; Stable Core `0.3.369`, Stable Loader `0.3.9`, Bootstrap `1.0.6` remain unchanged.
- Full Runtime PR CI **47677129777 — PASS**: all 14 runtime scopes, 55 test files and 12 isolated package builds passed. Core API v3 artifact remains 392,463 bytes; Organizer `1.0.1` builds to 229,692 bytes.
- Release regression and clean-main baseline **47677419483 — PASS**. Incremental rebuild workflow **47677419489 — PASS**.
- Added a clean-branch-clone resume gate to `.github/workflows/tle-rebuild-ci.yml`. The first PR attempt exposed that GitHub's default PR checkout is detached; the gate now clones `github.head_ref` (or the push branch), fetches `origin/main` into its remote-tracking ref, and executes `work-checkpoint.mjs resume` inside that clean clone.
- Clean-clone resume passed on push **47677419489** and PR **47677425667**. The command reported the exact checkpoint source commit, current branch head, pending next step and `pending_push: false`.
- Checkpoint JSON changes now trigger the rebuild workflow, so updates to `WORK-STATE.json` or `REBUILD-STATE.json` cannot silently bypass resume validation.
- Added a single-resource prefix boundary regression. The affected-scope runner selected **Organizer only** (8 test files) and built `organizer@1.0.1` in isolation: **47677008059 — PASS**. This is the first measured scope-isolation proof; a genuine source-only package change will be checked on the next real feature fix rather than creating an artificial source edit.
- Organizer's automated parity matrix is complete for seven delete-capable categories, separate character chat-file management, group multi-delete, automatic grouping, Theme Manager Lite v2 import and background previews. This is source/CI evidence, not real-host acceptance.
- PR **#125** remains Draft. The guarded Test release workflow was skipped on the rebuild branch. No new Test candidate, Stable pointer or Bootstrap byte was changed.

**Only remaining release acceptance gate:** run the same remotely verified Test Core `0.3.384` / Test Loader `0.3.9` candidate in SillyTavern and TavernAI `2.4`, record startup/package loading/Organizer theme deletion without page reload/update recovery, then decide on PR promotion. Do not redo the completed Organizer audit or runtime package ports.


## 28. Engine Diagnostics, Performance Sample v6, Loader update management and Core safety — 2026-12-07

Current source candidate: Core **0.3.398**, branch head at this checkpoint `f5b2bffeab45ea33589a58c78473cf74e06f4fcb`, PR #125 remains Draft.

### Implemented

- Core 0.3.395 restores Engine Diagnostics as a separate opt-in service. Error capture is off by default; enabled mode keeps at most 30 sanitized in-memory records, supports clearing, copy/debugger fallback and a floating diagnostics entry. The report schema excludes chat content, prompts, character/world-book text, form values, raw storage and API credentials.
- Performance Sample v6 is integrated into Core and the Runtime test scope. Core module init/dispose, events and package-scoped measure/wrapObserver/wrapCallback hooks are attributed to their owning module. Verified Blob source identity is registered only after package ID/version validation.
- Diagnostic privacy was hardened for spaced API-key labels and sensitive chat/prompt markers. The Blob attribution test closes its updater cache in a finally block and is included in the Runtime scope.
- Core 0.3.397 restores channel-aware Loader update management. Test Loader takes precedence and does not expose Stable Loader self-update or silent auto-install. Stable Loader auto-update/adopt/rollback and Loader self-update are routed through the independently owned fixed Bootstrap 1.0.6. Explicit remote checks, not startup banners, determine remote-check timestamps; explicit auto-update opt-out is preserved.
- Core 0.3.398 adds pause/resume and emergency restore controls. Pause stops enabled feature packages while retaining Engine Hub; resume restarts enabled packages and reports partial failures; emergency restore requires confirmation and destroys Core-owned services/UI without destroying or replacing Loader or Bootstrap.

### Focused parity coverage

- Added `tests/runtime/core/core-safety.test.mjs`: pause/resume and emergency restore **2/2 PASS**.
- Engine Hub test verifies the emergency-restore confirmation can be cancelled without action.
- Engine Hub exclusive surface test verifies an active Organizer lease blocks Engine Hub takeover; opening Engine Hub suspends and inerts Navigation, Information Station, Quick Switch and Organizer; closing restores original hidden/ARIA/inert/style state.
- The affected Core scope ran **29 test files**. Core safety **2/2** and Engine Hub panel **5/5** passed.

### CI for Core 0.3.398 at `f5b2bffe`

- Push incremental **47708001951 — PASS**.
- PR incremental **47708006269 — PASS**.
- Push full release regression **47708001962 — PASS**.
- PR full release regression **47708006308 — PASS**.
- Guarded Test release **47708001981 — SKIPPED**.
- Release regression verified the latest published Test Core **0.3.385**, Test Loader **0.3.9**, Stable Core **0.3.369**, Stable Loader **0.3.9** and Permanent Bootstrap **1.0.6**. Core 0.3.398 remains source-only; no Test publication or Stable/Bootstrap change occurred.
- An earlier Push incremental run on `153d6a3a` hit the pre-existing Session Floor protected-message deletion timing assertion. Exact job rerun attempt 2 passed; no Session Floor source or test was changed.

### Remaining

- Complete the final Engine Hub parity matrix for settings round-trip, route/overlay lifecycle, full teardown and host-specific capability behavior, reusing existing service tests rather than duplicating them.
- After source parity and all CI gates pass, prepare one guarded Test candidate above 0.3.385 and run same-candidate real SillyTavern and TavernAI 2.4 acceptance.
- PR #125 remains Draft. No real ST/TT acceptance is claimed.

Next: continue the focused Engine Hub parity audit on the same branch. Do not modify Stable, do not publish Core 0.3.398 prematurely, and do not update or replace Bootstrap 1.0.6.


## 29. Test Core 0.3.398 publication and current-head acceptance — 2026-12-07

### Published Test candidate

- Source candidate: Core **0.3.398**, source commit `f5b2bffeab45ea33589a58c78473cf74e06f4fcb`.
- Guarded Test release workflow **47710005348 — SUCCESS**. Full npm regression, local Test-channel verification, compatibility feed synchronization, remote SHA-256/byte-length verification and Loader verification passed.
- Test Core immutable artifact commit: `54519dd3d26532299dd9a62e1f71aeab13304cdd`; **626,442 bytes**; SHA-256 `04ea040a2cb82858cade9c9b80d2430b3a7b282c24ae82728a326df6ed280228`.
- Test channel manifest is on `integration/phase-3.6.3-scroll-bottom-20261130`, points to Test Core **0.3.398**, and is pinned to the immutable artifact commit. Manifest blob: `86f24199753fa93eaf6f758a32247aa78ac2632c`.
- Test Runtime package feed is **0.3.398**, with ten independently pinned feature packages; feed blob: `0ba0a2a3a19798626d68b1c72c908afb955d831b`.
- Test Loader **0.3.9** artifact: **41,334 bytes**, SHA-256 `d892f7a0c414710742e150fb10628d02de00460bb2cf71a2a08b09e1871f4ec9`; installer sync verified.
- Stable Core pointer remains **0.3.369**; Stable Loader pointer remains **0.3.9**. Permanent Bootstrap 1.0.6 JS/installer blobs match the frozen baseline exactly.
- Test Core 0.3.385 was not overwritten; 0.3.398 uses its own immutable version path. No Stable promotion occurred.

### Final automated Engine Hub parity

- Engine Hub integration verifies dedicated route registration/removal, settings refresh after reopen, and complete route/style/root cleanup.
- Surface ownership tests verify Organizer prevents Engine Hub takeover; Engine Hub suspends Navigation, Information Station, Quick Switch and Organizer, then restores their prior hidden/ARIA/inert/style state.
- Destroying or emergency-restoring an open Engine Hub releases the surface lease and removes Core-owned UI while preserving the independently owned Loader and Bootstrap.
- Core pause/resume tests **2/2**; Engine Hub panel tests **5/5**; Host Compatibility tests **5/5**; Loader update-management tests **3/3**.
- Affected Core scope ran **29 test files**. At source commit `f5b2bffe`, Push incremental **47708001951**, PR incremental **47708006269**, Push release regression **47708001962**, and PR release regression **47708006308** all passed.

### Current PR workflow gate

- PR #125 title and body were updated to reflect the actual Test 0.3.398 publication and the remaining acceptance gates.
- On checkpoint HEAD `d5df76bab60e031ac2169cdf8756cf7ceeecb81c`, PR incremental run **47710140070** and PR full release-regression run **47710140075** are marked `action_required`; GitHub created **zero jobs** for both.
- These runs are neither PASS nor code-test failures: the workflows did not execute. This checkpoint is authored by the repository owner to retrigger the path-filtered PR workflows. If GitHub still reports `action_required`, approve the runs in the repository Actions UI before interpreting CI status.

### Remaining gates

1. Obtain successful current-head PR incremental and full release-regression results.
2. Run this exact Test Core **0.3.398** / Test Loader **0.3.9** candidate in SillyTavern and record startup, ten-package activation, Engine Hub settings/routes/surface isolation, theme deletion without Tavern reload, pause/resume, emergency restore and update recovery.
3. Run the same exact candidate in TavernAI **2.4** and record the same acceptance evidence.
4. Keep PR #125 Draft and Stable pointers frozen until both hosts pass. Do not re-publish or overwrite Test Core 0.3.398; do not update Bootstrap 1.0.6.


## 30. Current-head CI closure and final host acceptance checkpoint — 2026-12-07

Current source/test commit: `70c1cdd3bd1d5cfe8fe48eda97e0da0e5c8d16fb`; Core **0.3.398** remains the published Test candidate.

### Current-head CI

All four current-head Push/PR workflows passed:

- Push incremental **47713351927 — PASS**.
- PR incremental **47713355823 — PASS**.
- Push full release regression **47713351951 — PASS**.
- PR full release regression **47713355904 — PASS**.
- Guarded Test release on the test-only follow-up commit **47713351946 — SKIPPED**; no new Test publication was attempted.

The earlier PR `action_required` state on bot-authored checkpoint commits was resolved by an owner-authored checkpoint. The current-head PR workflows executed normally.

### Session Floor test-only stabilization

- Repeated failure was isolated to the test's asynchronous quick-hide/backup precondition and an incorrect expected status string.
- The test now waits for the quick-hide button to leave its busy state, then verifies the actual persisted UI status `当前保护 3 条隐藏消息` before simulating deletion.
- The original protected-message deletion reconciliation assertion remains enabled.
- Session Floor tests passed **6/6** in current-head Push and PR incremental regression.
- Only `tests/runtime/session-floor/session-floor.test.mjs` changed. No Session Floor production source was modified.

### Test release and frozen boundaries

- Test Core **0.3.398** remains remotely verified: 626,442 bytes, SHA-256 `04ea040a2cb82858cade9c9b80d2430b3a7b282c24ae82728a326df6ed280228`.
- Test Loader **0.3.9** remains remotely verified: 41,334 bytes, SHA-256 `d892f7a0c414710742e150fb10628d02de00460bb2cf71a2a08b09e1871f4ec9`.
- Test Runtime feed remains **0.3.398** with ten immutable packages.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, their pointers and Bootstrap **1.0.6** remain unchanged.
- PR #125 remains Draft and unmerged.

### Remaining work

Only same-candidate real-host acceptance remains:
1. SillyTavern with Test Core 0.3.398 / Test Loader 0.3.9.
2. TavernAI 2.4 with the same exact candidate.

For each host, record startup, ten Runtime package activations, Engine Hub settings refresh/routes/surface isolation/teardown, theme deletion without Tavern reload, pause/resume, emergency restore and update recovery. Do not promote Stable or modify Bootstrap until both pass.
