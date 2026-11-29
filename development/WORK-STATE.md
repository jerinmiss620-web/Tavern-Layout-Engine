# TLE Development Work State

Updated: 2026-11-30

## Authoritative repository state

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Latest completed phase: Phase 3.6.1 Gallery Home
- PR #42: merged; merge commit `c12a1776393e27f80a9fe3a1cf27749b79ea8c5b`
- PR CI: PASS; Push CI: PASS
- Test Core: `0.3.318`
- Test Loader: `0.3.6`
- Test Manifest: 8 pinned modules; source commits, SHA-256 and UTF-8 byte sizes verified
- Stable Core: `0.3.313`
- Stable Loader Runtime: `0.3.6`
- Bootstrap: `1.0.6`
- Stable Manifest: only `session` and `session.floor`; unchanged by Phase 3.5 and 3.6.1

## Next work

- Phase 3.6.2: extract Fade Engine as an independently downloadable module.
- Start a fresh branch from the latest `main`; do not reuse an old test branch.
- Keep the existing Core implementation as an offline fallback generated from the same authoritative Fade source.
- Preserve existing TLE settings UI, localStorage keys, background-source detection, CSS-only theme support, wallpaper mirror, observers and bottom-padding behavior.
- Extend `tests/tle-chat-fade-background.test.mjs`; retain all current CSS-gradient / no-`#bg1` coverage.
- Phase 3.6.3 Scroll Bottom remains after Fade; do not bundle both migrations.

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
