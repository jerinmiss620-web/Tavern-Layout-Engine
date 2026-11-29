# TLE Development Work State

Updated: 2026-11-30

## Authoritative repository state

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Latest merged phase: Phase 3.6.2 Chat Fade, PR #43, merge commit `23b4a5485570d8487a9ebca1e1f451abbe0f52ca`.
- Active branch: `integration/phase-3.6.3-scroll-bottom-20261130`
- Phase 3.6.3 baseline: `main@23b4a5485570d8487a9ebca1e1f451abbe0f52ca`; the branch was verified identical to main before work started.
- Latest durable checkpoint: `7a1242f78137443a8bb78d579b495bc78da29f3d`.
- Stable Core: `0.3.313` (unchanged).
- Stable Loader Runtime: `0.3.6` (unchanged).
- Bootstrap: `1.0.6` (unchanged).
- Stable Manifest remains unchanged and contains only `session` and `session.floor`.

## Phase 3.6.3 · Chat Scroll Bottom / 回底侠

### Completed implementation work

- Added authoritative engine source: `development/chat-scroll-bottom/chat-scroll-bottom.js`.
- Added independent remote module: `chat.scroll-bottom@1.0.0`, bundle `modules/src/chat-scroll-bottom.js`, lifecycle wrapper and deterministic build script.
- Added Core same-source offline fallback and remote module promotion / stop / failure / unload lifecycle bridge.
- Removed Scroll Bottom's runtime state and dedicated CSS ownership from the Core; the existing setting UI and `tle.scrollBottom.enabled` key are preserved.
- Preserved the composer-anchored button, 100px threshold, smooth return-to-latest, reduced-motion behavior, normal-generation indicator and quiet / impersonate / dry-run filtering.
- Added `tests/tle-chat-scroll-bottom-module.test.mjs` for module creation, settings, scroll behavior, native event subscriptions and AbortSignal cleanup.
- Test Manifest contains 10 modules and pins the Scroll Bottom bundle by immutable source Commit, SHA-256 and UTF-8 byte count.
- Test Core candidate: `0.3.320`; Test Loader: `0.3.8`, pinned to this branch's Test manifest.
- Updated `modules/PHASE-3-INVENTORY.md` to record Phase 3.6.2 as merged and Phase 3.6.3 as active.

### Automated regression status

- The module factory / bundle check and the Core source assembly check have progressed past their earlier failures.
- The latest Stable-equivalence attempt exposed that the Fade normalizer also captured the adjacent Scroll Bottom factory. The helper now temporarily relocates that factory outside the legacy Fade range before normalizing; fix committed at `7a1242f`.
- The rerun for `7a1242f` is pending. Do not claim the full regression has passed until the GitHub Actions run and remote Test-channel verification both pass.
- Next action: inspect the new Push CI run, fix only the reported failing assertion or behavior, then rerun full regression. Do not restart the phase or create another branch.

## Non-negotiable release boundaries

- Do not modify Stable Core `0.3.313`, Stable Loader `0.3.6`, Bootstrap `1.0.6`, or `modules/stable.json` during this phase.
- Do not require manual Test Loader acceptance or TT real-device checks as a development gate.
- Commit each completed work unit to this branch; use this file as the restart point after any interruption.

## Remaining closeout

- Existing feature migration: only this final module, Phase 3.6.3, remains.
- After it passes: one final full-module regression and Stable promotion review.
- Later backlog, outside the existing moduleization closeout: lightweight native shortcuts and optional preset-entry grouping.
