# TLE Development Work State

Updated: 2026-11-30

## Authoritative repository state

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Latest merged phase: Phase 3.6.1 Gallery Home
- PR #42 merge commit: `c12a1776393e27f80a9fe3a1cf27749b79ea8c5b`
- Current main baseline: `9b4e093f5e19ce254fe13e25724b77c6a63c0ae0` (documentation-only recovery checkpoint after PR #42)
- Active development branch: `integration/phase-3.6.2-chat-fade-20261130`
- Phase 3.6.2 baseline: current main above
- Test Core: `0.3.319`
- Test Loader: `0.3.7`
- Test Manifest: 9 pinned modules, including `chat.fade@1.0.0`
- Stable Core: `0.3.313`
- Stable Loader Runtime: `0.3.6`
- Bootstrap: `1.0.6`
- Stable Manifest: only `session` and `session.floor`; unchanged by Phase 3.5, 3.6.1 and current Phase 3.6.2 work

## Latest completed phase

- Phase 3.6.1 Gallery Home merged in PR #42 at `c12a1776393e27f80a9fe3a1cf27749b79ea8c5b`.
- PR CI and Push CI passed.
- `gallery.home@1.0.0` is independently downloadable and retains a Core fallback generated from the same authoritative source.
- No manual Test Loader acceptance or TT real-device update was required.

## Active work: Phase 3.6.2 Chat Fade

- Authoritative source: `development/chat-fade/chat-fade.js`.
- Remote module: `modules/src/chat-fade.js`, module id `chat.fade@1.0.0`.
- Core fallback and remote module are generated from the same source.
- Test Core `0.3.319`, Test Loader `0.3.7`, Test Manifest 9 modules.
- Existing TLE settings panel and localStorage keys remain unchanged:
  - `tle.chatFade.enabled`
  - `tle.chatFade.bottomPadding`
- Preserve CSS-only page backgrounds, gradient priority, wallpaper mirror, no-`#bg1` observation, theme stylesheet observation, ResizeObserver, bottom padding and complete cleanup.
- Fade CSS is owned by the active engine instance and removed on disable / unload.
- Automated regression files: `tests/tle-chat-fade-background.test.mjs`, `tests/tle-chat-fade-module.test.mjs`, `tests/tle-core-build.test.mjs`, `tests/tle-core-stable-equivalence.test.mjs`, manifest and remote channel verification.
- Latest branch head: `8d1ed03c1f4304a0f9a26f1bcd55a4335cff4a83`.
- Latest Push CI: run `46295264287` completed with `success`; full-source regression and Phase 3 modular Test-channel immutable artifact verification both passed.
- Fixed during this recovery: literal newline corruption in the Fade source, CSS marker indentation mismatch, Core diagnostics private-state access, Stable-equivalence normalization, stale module pin/hash, missing Test Core importer, and release-stage fixture source list.
- Next: open the dedicated Phase 3.6.2 PR from this branch, verify PR CI, then merge. After merge, create Phase 3.6.3 for Scroll Bottom / 回底侠 from the new main baseline.

## Next phase after Fade

- Phase 3.6.3: Scroll Bottom / 回底侠.
- Do not bundle Scroll Bottom into the Fade migration.

## Non-negotiable constraints

- Do not modify Stable Core `0.3.313`, Stable Loader Runtime `0.3.6`, Bootstrap `1.0.6`, or `modules/stable.json` during Test-channel development.
- Do not require manual Test Loader acceptance or TT real-device updating before development.
- Use `main` as the only formal baseline.
- Keep one authoritative source per module; generated Core fallback and remote module must be deterministic outputs of that source.
- Commit each completed work unit to GitHub before moving to the next.
- Run automated regression after each code change; repair code/test failures rather than skipping tests.
- Do not repeat phases already merged and passing.

## Recovery protocol

When resuming after a disconnected conversation:
1. Read this file and `modules/PHASE-3-INVENTORY.md`.
2. Read current `main` SHA, active branch SHA, open PR state, and latest GitHub Actions runs.
3. Compare remote repository state against the checkpoint; GitHub is authoritative.
4. Continue from the first incomplete work unit only. Never re-run completed migrations as new work.
5. Update this checkpoint after each phase merge and after any material change to the next-step plan.

This file is a repository checkpoint, not proof that work is running in the background. GitHub Actions performs CI; continuation of coding requires an active ChatGPT Work session or a resumed conversation.
