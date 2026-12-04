# TLE Development Efficiency Roadmap

> **Primary objective:** make a small, isolated TLE change take a small, isolated development/test/release path. Module count and directory layout are not success metrics. The success metric is a repeatable end-to-end workflow that avoids unnecessary Core builds, unrelated tests, full-repository rewrites, and ambiguous ST/TT updates.

- Tracking issue: [#121 — Engineering efficiency: independent module tests, selective CI and independent releases](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/issues/121)
- Related current work: [PR #120 — Organizer workspace extraction](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/120)
- Last baseline verification: 2026-12-04
- Status: plan recorded; Phase 1 implementation not started.

## 1. What problem this plan must solve

The user-visible failure pattern has four parts:

1. A small change takes a disproportionately long time because the correct code boundary, test scope and release path are not isolated.
2. Work is repeatedly interrupted by tool/session timeouts; after resuming, completed work is re-audited or repeated because the authoritative checkpoint is unclear or stale.
3. A successful source change/CI run does not guarantee that the intended version reaches both SillyTavern (ST) and TavernAI (TT).
4. Previous modularization improved some runtime code ownership, but did not yet provide a complete developer workflow: discover module → edit module → test module → publish module → verify both clients.

The plan therefore has two equally important delivery tracks:

- **Development efficiency:** module boundaries, test selection, CI selection and independent release tooling.
- **Delivery reliability:** update-chain observability, cache/source verification, and separate ST/TT acceptance.

A change is not considered complete merely because it compiles, passes CI, or appears in a remote manifest.

## 2. Verified repository baseline

The following is a point-in-time baseline, not a substitute for rechecking GitHub before each resumed task:

| Item | Verified state |
|---|---|
| `main` | `86bb2e7eb44c7ca47a993ff76bd72853dce159fa` |
| PR #120 | Draft, open, not merged |
| PR #120 branch | `feat/organizer-workspace-module-20261204` |
| PR #120 head | `21d08d83673d52a5838b6fd774f13a7cb7abdd57` |
| PR #120 latest matching CI | [Run 47338647167](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47338647167), success on the exact head above |
| Test Core | `0.3.372` |
| Stable Core | `0.3.369` |
| Test Loader | `0.3.8` |
| Stable Loader | `0.3.9` |
| Permanent Bootstrap | `1.0.6` (fixed install entry; do not replace or repackage) |
| Existing test files | 71 files under `tests/` |
| Test Core manifest | `channels/test.json` |
| Test module manifest | `modules/test.json` (Test Module Loader defaults to `main/modules/test.json`) |
| Stable module manifest | `modules/stable-v2.json` |

Important distinction: the Core update manifest and the module manifest are separate. A pure module release must not be routed through the Test Core release pipeline.

PR #120 moves the Organizer three-pane workspace and related logic into modules and introduces the Organizer parent module. It is a first-time Core integration and is **not** proof that a future module-only change can avoid Core publication. Keep its existing Draft/user-acceptance boundary; do not silently merge it as part of this roadmap.

The branch `feat/organizer-workspace-extraction-20261204` is a stale divergent predecessor. Do not merge or cherry-pick it into PR #120.

## 3. Design principles and non-goals

### Required principles

- A module is an independently testable and, where its manifest contract permits, independently publishable unit.
- Tests follow declared dependency and contract edges, not broad directory guesses.
- Unknown or unclassified changed files widen validation; they never cause tests to be skipped.
- Shared runtime contracts are explicit, versioned, documented and covered by consumer tests.
- Core owns bootstrap/runtime coordination and explicit host adapters; feature modules own their feature behavior and lifecycle.
- Every release is tied to an immutable source commit, SHA-256 and exact UTF-8 byte length.
- CI success, remote artifact verification and real ST/TT acceptance are separate states.
- Every resumed task starts from the latest GitHub state, not from conversational recollection.

### Explicit non-goals

- No one-shot rewrite or mass extraction of the entire Core.
- No “one giant parent module” or universal service that absorbs every feature.
- No forced Core build/version bump for a pure module change.
- No full `npm test` as the default local test for every small module edit.
- No promotion to Stable before the user accepts the Test behavior.
- No merging of historical test-branch commits wholesale.
- No modification, replacement, repackaging, version bump or reinstallation requirement for Permanent Bootstrap 1.0.6.

## 4. Implementation phases

### Phase 0 — Establish the source-of-truth map

**Status:** initial repository baseline completed during planning; machine-readable mapping remains to be implemented.

Deliverables:
- A machine-readable module registry containing, for each module: module ID, source entry, focused test files, direct module dependencies, shared service/API contracts, browser-test requirements and host-runtime requirements.
- A changed-path classifier that maps files to module, shared-contract, Core/runtime, loader/release or documentation scope.
- A documented rule for unknown paths: fail closed and run the broader Core/full validation path.

Exit criteria:
- Every currently published module has an explicit mapping or an explicit “not independently testable yet” status.
- No module test is silently omitted because a mapping is absent.

### Phase 1 — Module-level local test runner

**Status: implemented in PR #123; exact-head CI passed.**

Deliverables completed:
- Added `npm run test:module -- <module-id>` and `npm run test:module -- --list`.
- Added the machine-readable registry `development/module-test-registry.json`.
- The runner invokes only the selected module's registered focused tests plus explicitly declared contract tests; it does not build Core or run the full suite.
- The runner validates module IDs, Test manifest source paths, source/test file existence, duplicate mappings and normalized repository-relative paths. Unknown or incomplete mappings fail closed.
- Tests run sequentially and fail fast, reporting the exact failing file and exit code.
- `scripts/test.mjs` now routes registered pilot module tests through the same runner and skips them in the generic test loop, so the full suite does not execute them twice.

Pilot mappings:
1. `organizer.resources`: module behavior + Core/module boundary contract.
2. `organizer.content`: module factory and lifecycle teardown. The legacy batch content controller remains Core-owned and is not falsely labelled as an independent module test.
3. `session.floor`: module integration + Hidden Floor Guard + Module Kernel and Session Page Registry contract tests.

Verification:
- Runner unit tests cover selected-plan resolution, unknown modules, manifest/source mismatch, duplicate/invalid/missing paths, actual focused execution and fail-fast behavior.
- Full regression workflow passed on exact PR #123 head `db9a63b41766b7515ca8f3a5430ae5d684d28b2f`: [run 47353181322](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47353181322) and [run 47353170375](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47353170375).
- PR #123 is Draft, one clean commit and five changed files: https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/123.

Exit criteria met for the three pilot modules. This phase does not yet provide changed-path selection in CI; that is Phase 2.

### Phase 2 — Make CI select tests from the real change impact

Deliverables:
- A deterministic classifier for changed files and a dependency-closure resolver based on the module registry.
- CI jobs for:
  1. **Module-only changes:** focused module tests + declared dependent/contract tests + relevant browser tests.
  2. **Shared service/API contract changes:** all registered consumer contract tests and affected module tests.
  3. **Core, Module Kernel, Module Loader, global host adapter or unknown changes:** full regression.
  4. **Release/Stable promotion:** full regression, manifest validation, immutable artifact byte verification and runtime update-chain replay.
- A test matrix proving the classifier behaves correctly.
- Retain broad full-suite validation for release/Stable promotion and an appropriate periodic/mainline safety net.

Required classification tests:
- Single module source change.
- Shared service contract change.
- Core/runtime change.
- Loader/manifest/release change.
- Unknown/unmapped file change.

Exit criteria:
- The first case does not run unrelated module suites.
- Shared contract changes run every declared consumer test.
- Core/Loader/release and unknown changes widen to full validation.
- No path-filter configuration can silently convert an unknown change into a narrow test run.

### Phase 3 — Add an independent Test module release pipeline

**This phase must not reuse `release:test` for pure module changes.**

Deliverables:
- A module-specific release command, for example:
  `npm run release:module:test -- organizer.resources`.
- Pre-release focused tests and dependency/contract tests.
- Immutable module source commit pinning.
- SHA-256 and UTF-8 byte-size calculation and verification.
- A minimal update to only the selected entry in `modules/test.json`.
- A controlled PR/merge process for publishing the Test module manifest.
- A remote verifier that fetches the published manifest and the exact immutable source, then checks commit, hash and byte length.
- A release diff guard that proves Core, Core version, `channels/test.json`, Loader, Bootstrap, Stable manifest and unrelated module entries did not change.
- A Stable promotion operation that reuses the exact accepted immutable module bytes and changes only the Stable module manifest; no rebuild into different bytes.

Expected pure-module release behavior:
- Test module version changes.
- Test module source commit/hash changes.
- Core version does not change.
- Core release manifest does not change.
- Loader and Bootstrap do not change.
- Unrelated module versions and source pins do not change.

Exit criteria:
- One actual module Test release completes without a Core build or Core version change.
- Remote manifest and source bytes match the local immutable artifact exactly.
- The release diff guard proves all unrelated release surfaces stayed unchanged.

### Phase 4 — Make ST/TT update behavior observable and verifiable

Deliverables:
- An update diagnostic report containing, as applicable:
  - client/runtime identity and selected channel;
  - Core and Loader versions;
  - module ID and installed/manifest versions;
  - manifest URL, fetch time and manifest revision;
  - immutable source commit and URL;
  - expected and actual SHA-256;
  - cache hit/miss and cache source;
  - selected network route/fallback;
  - download, verification, activation and rollback stage;
  - exact failure stage and error.
- A one-click copy action for the report.
- Privacy boundary: never include chat text, character-card contents, prompts, credentials or API keys.
- Separate ST and TT acceptance records. Passing one client does not imply the other passed.

Failure categories must be distinguishable:
1. Manifest was not refreshed or wrong channel/feed was read.
2. Stale local/IndexedDB cache.
3. Network route/download failure.
4. Immutable source hash/size mismatch.
5. Module factory/activation failure.
6. Dependency/API contract failure.
7. Host-specific ST/TT compatibility failure.

Exit criteria:
- One published Test module reaches the exact intended version in both ST and TT.
- Each client report proves the installed module source commit/hash.
- If an update fails, the report narrows the failure to a specific stage instead of only saying “no update available”.

### Phase 5 — Reduce Core coupling incrementally, based on evidence

This is an ongoing architecture track, not a prerequisite for the test runner.

First pilot: Organizer.

Current PR #120 still passes several Core-owned callbacks/services into the Resources workspace, including catalog/import/theme helpers and host context. That is partial extraction, not a fully independent boundary.

Deliverables:
- Identify the actual Core-private dependencies used by the selected module.
- Define the smallest explicit host-service contract needed by that module.
- Centralize host-specific SillyTavern/TavernAI behavior in adapters behind that contract.
- Replace ad-hoc callback collections only when the replacement reduces coupling and has tests.
- Version the contract and maintain a consumer list.
- Keep feature logic and lifecycle inside the feature module.
- Avoid a universal service API or broad rewrite.

Exit criteria:
- A selected module's internal feature change does not edit Core source.
- The module's focused tests can run without assembling Core.
- Its Test release does not build or version-bump Core.
- Any host adapter/contract change has explicit dependent tests.

### Phase 6 — Prove the workflow with a real small change

Do not invent a feature or use a version-only bump as proof.

When the next real, low-risk user-requested change clearly belongs to one existing module:
1. Identify the module from the registry.
2. Change only its source and focused tests.
3. Run its standard focused test command.
4. Let CI select the dependency closure.
5. Publish only that Test module.
6. Verify remote immutable bytes.
7. Update and inspect ST.
8. Update and inspect TT.
9. Compare changed-file count, test count, Core builds, release steps and elapsed time with the old workflow.
10. Record remaining bottlenecks.

Only after this end-to-end proof may the project claim that modularization has delivered the intended development-efficiency improvement.

## 5. Global definition of done

All conditions are required:

- [ ] A pure module change does not modify Core source/version, Core Test release manifest, Loader or Bootstrap.
- [ ] A module has a standard focused local test command.
- [ ] The default focused test excludes unrelated modules but includes declared dependencies/contracts.
- [ ] CI uses the same dependency map and widens safely for Core/shared/unknown changes.
- [ ] A pure module Test release changes only that module's immutable source pin and Test module manifest entry.
- [ ] Remote manifest/source commit/hash/byte length are verified.
- [ ] Both ST and TT install the exact intended module version and expose enough diagnostics to prove it.
- [ ] A real user-requested small change completes the whole path.
- [ ] Resume after interruption uses the latest pushed checkpoint and does not repeat completed work.

## 6. Interruption recovery protocol

At the start of every new or resumed work session, read and cross-check:

1. This roadmap and tracking issue #121.
2. `development/WORK-STATE.json` (machine-readable state) and `development/WORK-STATE.md` (human-readable history).
3. Current `main` SHA.
4. Active branch and exact HEAD SHA.
5. Related PR state and latest CI run whose `head_sha` exactly matches that HEAD.
6. Current phase, completed deliverables, pending work and the one next action.

After each independently verifiable work unit:
- run the required focused test;
- commit and push the source/test change;
- update machine-readable and human-readable checkpoints in the same checkpoint operation;
- record exact commit SHA, command, result, CI URL/head SHA, unresolved issue and one next action.

If branch, PR, CI and checkpoint disagree, stop and reconcile against GitHub. Never guess. Never rerun an already-passed test or repeat an audit unless the source commit or test inputs changed. Do not overwrite an unfinished checkpoint with a new task. If a command is interrupted after a commit, resume from the committed state; if push failed, push the existing commit rather than recreating the work.

The checkpoint is a recovery aid, not a claim that network or chat interruptions can be prevented. The required outcome is that committed work and the exact continuation point remain recoverable.

## 7. Release and compatibility guardrails

- Permanent Bootstrap 1.0.6 remains the one fixed installation entry. No 1.0.7 or replacement installer is part of this plan.
- Test and Stable channels remain separate.
- Test-only code is not promoted before user acceptance.
- Core releases remain necessary when Core/runtime/shared host contracts change, not for ordinary module-internal changes.
- Full regression remains mandatory for Core/Kernel/Loader changes and release/Stable promotion.
- Real ST and TT results are recorded independently.
- No broad cleanup or branch deletion is bundled into these phases unless explicitly required and verified safe.

## 8. Current status and next action

**Current status:** Phase 0 baseline review completed. Phase 1 module test registry and focused runner are implemented in PR #123 and pass exact-head CI. PR #123 remains Draft and unmerged.

**PR #120:** remains Draft and unmerged. Latest verified head is `21d08d83673d52a5838b6fd774f13a7cb7abdd57`; Actions run [47338647167](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47338647167) passed on that exact head. This is CI evidence only; ST/TT acceptance is still separate.

**Single next action:** implement Phase 2's changed-path impact classifier and selective CI. Pure module changes should run only registered affected module/contract tests; Core, Kernel, Loader, shared contracts, release files and unknown paths must widen to full regression. Test the classifier independently before wiring it into GitHub Actions.
