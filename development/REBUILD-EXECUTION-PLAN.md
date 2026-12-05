# TLE Runtime Rebuild — Execution Plan and Self-Audit

**Status:** IN PROGRESS · NOT RELEASE-READY  
**Active branch:** `rebuild/tle-runtime-20261206`  
**Current main:** `6aa932fb734e074b5b45e7648f2c19315a38a7e1`  
**Original rebuild baseline:** `86bb2e7eb44c7ca47a993ff76bd72853dce159fa`  
**Current Test Core:** `0.3.382` · Test feed published and remote-verified; ST/TT acceptance pending  
**Stable Core / Loader:** `0.3.369` / `0.3.9`  
**Permanent Bootstrap:** `1.0.6` (immutable)

This document is the human-readable execution plan. The machine-readable continuation point is `development/WORK-STATE.json`; architecture blockers and verification evidence live in `development/REBUILD-STATE.json`. Those two files must describe the same active branch and be committed together.

## 1. Self-audit: current state

| Requirement | Audit result | Evidence / limitation |
|---|---|---|
| Permanent Bootstrap 1.0.6 remains unchanged | PASS | The pinned JS and installer blobs remain the original values. Stable release pointers are unchanged. |
| Core API v3 and ten feature-package sources exist | SOURCE/CI PASS | Ten immutable package artifacts and focused tests exist. The last recorded full runtime sweep passed 169 tests across 14 scopes. |
| The actual Test Core starts Core API v3 and consumes the Runtime package feed | FAIL | Test Core 0.3.382 still starts the legacy Module Kernel / Module Loader API v2. It does not instantiate `runtime/core/index.js` plus `runtime/core/package-updater.js`, and it does not consume `channels/test-runtime-packages.json`. The ten packages are published/staged artifacts, not active runtime modules. |
| User-visible feature parity | PARTIAL | Source ports and isolated tests exist for the listed feature packages. Full parity is not proven until the v3 Core actually starts them and the same candidate passes ST and TT host acceptance. |
| Persistent-data inventory | STATIC AUDIT PASS; MIGRATION NOT RUN | Storage keys, IndexedDB, accountStorage and TT ABI v2 stores are inventoried. No production data migration has been executed. |
| Interruption recovery | BRANCH ALIGNMENT + ATOMIC MIRROR CI PASS; real local resume still unverified | The active branch is now `rebuild/tle-runtime-20261206`, and both state files point to it. `work-checkpoint.mjs` now writes the work record and a full `latest_checkpoint` mirror into `REBUILD-STATE.json` in the same commit; resume/show/push reject split records. The integration test passed in run 47582132197. A real local checkout resume has not yet been executed. |
| Test update chain | REMOTE RELEASE PASS; REAL HOST ACCEPTANCE PENDING | Test Core 0.3.382 and the ten-package Test Runtime feed are published to the Test Loader 0.3.8 compatibility feed. Full release CI verified remote SHA-256, UTF-8 byte length and Loader compatibility. The Core status UI correction is included. Actual TT and ST device fetch/execute/install still need one same-candidate acceptance. |
| Theme deletion without Tavern reload | TEST ARTIFACT REMOTE-VERIFIED; HOST ACCEPTANCE PENDING | Test Core 0.3.382 is published and remotely verified. Its immutable artifact has no `reloadAfterThemeDelete` flag or delayed `location.reload()` in the delete flow; the resource catalog refreshes in place. Existing clients must update to 0.3.382, then the same candidate must pass real ST and TT operation checks. |
| Real ST and TT acceptance | NOT DONE | No same-candidate acceptance record exists for both hosts. |
| Stable promotion | BLOCKED | No rebuild candidate may be promoted to Stable before feature parity and explicit ST/TT acceptance. |

**Conclusion:** the rebuild is not complete and does not yet meet the user's delivery requirements. Passing package-level CI is necessary evidence, not proof that the new runtime is active or usable in either host.

## 2. Immediate delivery: theme-deletion hotfix, independent of the full rebuild

Do not make the user wait for the entire Core v3 migration to receive this isolated correction.

Current facts:

- Authoritative development source: `development/organizer/TLE.js`.
- Test Core 0.3.382 is published to the Test Loader 0.3.8 compatibility feed. Immutable artifact commit: `37e0dccc99cffe87af08895e0453676bc3d9fc3e`; SHA-256: `3123c1fc7bf8ac13945fff27aebd30a102ecfbe6da780f94255d99fb59792606`; UTF-8 size: `1,023,796` bytes.
- The theme-delete path now revalidates selected resources, calls the native delete API, re-reads the catalog and updates the Organizer list in place.
- The old `reloadAfterThemeDelete` flag and delayed `HOST_WIN.location.reload()` call are absent from that development path.
- `tests/tle-organizer.test.mjs` rejects any reload in the actual resource-deletion flow.
- Focused source/test CI passed in runs 47578698100 and 47578701641; full regression and remote verification passed in run 47578877881. The latest branch regression run 47580252049 also passed.
- Immutable Test Core 0.3.381 is still the old artifact and still contains the forced reload.

**Delivered Test candidate: Core 0.3.382.** The guarded release pipeline completed successfully, including full npm test, local Test channel verification, compatibility-feed synchronization, remote SHA-256/byte-length verification and remote Loader verification. This is a Test-only hotfix, not Stable promotion and not a claim that Core v3 is complete.

Release gate:
1. Build Core 0.3.382 from the authoritative source. **PASS**.
2. Run full repository regression and Test release guards. **PASS**.
3. Pin the immutable artifact commit, SHA-256 and UTF-8 byte length. **PASS**.
4. Synchronize both Test feeds and verify remote bytes and Loader compatibility. **PASS**.
5. Record one real ST and one real TT acceptance on the same candidate. **PENDING**. Verify resource disappearance, in-place catalog refresh, active-theme fallback and no Tavern page reload.
6. Keep Stable Core 0.3.369, Stable Loader 0.3.9 and Bootstrap 1.0.6 untouched. **PASS**; the pinned Stable manifests and Bootstrap JS/installer blobs are byte-identical to main.

The hotfix is remotely published, but host delivery is not considered complete until step 5 passes.

## 3. Correct the update-status contract

The current Test Core reads the Test Loader remote version from the local `legacyCandidate` variable. That variable is populated by the manual-check path, not by the Test Loader's startup check. Test Loader 0.3.8 diagnostics expose `lastStatus` but not a structured `availableVersion`. Consequently, the UI can display “远程版本尚未获取” even when the startup request succeeded.

Implemented in the development Core and covered by the full regression suite:
- The UI derives the remote Core version from the manual candidate or the Test Loader 0.3.8 startup diagnostic message.
- It no longer labels a missing candidate as proof that no request occurred; it distinguishes checking, failed, not-checked and a parsed remote version.
- It preserves the exact bounded Loader status message in the Version & Update panel.
- Tests cover a found remote version, an already-current version, an HTTP failure and the Loader startup banner (which must not be mistaken for a Core version).

Still pending: real TT fetch/execute/install observation and the broader failure-injection matrix for invalid manifest, bad hash, script injection, load failure and rollback. This Core-owned UI correction does not prove TT host compatibility by itself.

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
