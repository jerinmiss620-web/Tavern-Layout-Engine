# Durable development checkpoints · 2026-12-04

## Current checkpoint · PR #116 group-store extraction

- Active task: finish the remaining Organizer Resources separation.
- Working branch: `feat/organizer-resources-followup-20261204`.
- Base main commit: `cb0872ca5f9a0c16280561b1a4a776f25e48c794`.
- PR #116: [extract Organizer group storage into the resources module](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/116).
- `organizer.resources@1.1.0` now owns v1→v2 group migration, v2 persistence, TLE backup validation, backup-envelope creation and group diagnostics. Existing localStorage keys and schema are unchanged.
- Core delegates group read/write, backup import/export normalization and diagnostics to the verified module API. A compatibility fallback remains for Core builds that do not yet activate the module.
- PR #116 Push CI `47297014413` and PR CI `47297024289` passed. This includes full `npm test`, branch-mode Core checks, clean-main-worktree immutable baseline checks, remote module pin verification and runtime-chain replay.
- Test Core `0.3.372`, Stable Core `0.3.369`, Stable Loader `0.3.9`, Test Loader `0.3.8` and Permanent Bootstrap `1.0.6` have not been republished or changed.
- Remaining work: move the three-pane resource workspace into `organizer.resources`, then add an Organizer parent module coordinating `organizer.resources` and `organizer.content`.
- **Unique next step:** merge PR #116 at head `90a641702e3676c5823dd51fba6ae3c6f989243d`, then create a fresh branch from the merge commit for the three-pane workspace extraction.
- Do not claim full Organizer separation until the group store, workspace and parent module are all migrated.

The machine-readable active task record is `development/WORK-STATE.json`. It is authoritative for branch, SHA, CI, completed work, pending work and the unique next step.

## Required workflow

- Work only on a named feature branch created from the current `main`; never write checkpoints to `main`.
- Finish and commit one meaningful source/test unit at a time.
- After each meaningful unit, run the focused tests and save a checkpoint.
- Use `npm run checkpoint -- resume` before continuing after a context switch; do not infer progress from chat history.
- If a checkpoint commit was created locally but the network push failed, use `npm run checkpoint -- push`.
- Every checkpoint records one concrete next step. Do not repeat completed audits, edits, builds or tests.

## Historical checkpoints

Earlier development notes below are retained for traceability. They do not override the current JSON checkpoint.
