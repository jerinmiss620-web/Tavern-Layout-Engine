# TLE Development Work State

Updated: 2026-11-30

## Authoritative repository state

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Latest merged feature phase: Phase 3.6.3 Chat Scroll Bottom / 回底侠.
- PR #44 merge commit: `82a71cdffd097174c7eefc6593ff12c0e00f44fc`.
- Current main before Stable promotion: `main@a50dd17845697b0e2026a6609f68212dab6f0440`.
- Final Stable promotion branch: `release/stable-modules-v0.3.314-20261130`.
- Test Core: `0.3.320`; Test Loader: `0.3.8`; Test Manifest: 10 modules.
- Stable release candidate on this branch: Core `0.3.314`.
- Stable API v2 Manifest: `modules/stable-v2.json`, eight approved production modules with immutable source Commit, SHA-256 and UTF-8 byte size.
- Legacy `modules/stable.json` remains unchanged for Stable Core v0.3.313 and earlier.
- Stable Loader Runtime `0.3.6` and Bootstrap `1.0.6` remain unchanged.
- Latest full-source regression CI: run `46307989680`, PASS.
- The candidate is not yet merged into main or publicly promoted.

## Existing feature-module migration — COMPLETE

- Core Services API v2 and Module Kernel / Module Loader infrastructure: complete.
- Session parent, Floor, Mask and Companion child modules: complete.
- Organizer Content / Organizer Batch: merged.
- Gallery Home / 记录预览: merged.
- Chat Fade / 渐隐侠: PR #43 merged.
- Chat Scroll Bottom / 回底侠: PR #44 merged.
- No existing feature module remains to be extracted.

## Stable API v2 compatibility design

- Stable Core v0.3.314 reads `main/modules/stable-v2.json`.
- Stable Core v0.3.313 and earlier continue reading `main/modules/stable.json`; old Core versions therefore cannot start newly promoted modules before they update.
- The Core-embedded Module Loader accepts both the legacy Stable Manifest path and the versioned Stable API v2 path. The Test channel remains restricted to its Test Manifest.
- Stable Loader 0.3.6 and Bootstrap 1.0.6 pass the local full-source update-chain compatibility simulation; no upgrade to either is required.
- Stable API v2 contains: Session, Session Companion, Session Floor, Session Mask, Organizer Content, Gallery Home, Chat Fade and Chat Scroll Bottom.
- HD Avatar remains an independent pilot; Core Services Smoke remains test scaffolding. Neither enters Stable.

## Current verification

- Full-source update simulation and compatibility / publication guards: PASS.
- Module source build parity and Core bundle parity: PASS.
- Module lifecycle, parent-child startup, failure fallback and teardown tests: PASS.
- Core version isolation and staged Stable / immutable Test source comparison: PASS.
- Stable release-plan, Core artifact, installer and manifest local verification: PASS.
- Remote Stable API v2 Manifest and pinned-module verification is reserved for PR CI before merge.
- No manual Test Loader acceptance or TT real-device acceptance is required for this modularization closeout.

## Remaining closeout

1. Open the Stable promotion PR from this branch into main.
2. Require PR CI to pass, including remote Stable API v2 Manifest and all eight immutable module-source checks, published-artifact verification and downloaded-byte update-chain replay.
3. Review the complete PR diff and release boundaries.
4. Merge to main, then verify post-merge Main CI and the final Stable pointer.

Do not start Quick Entry or Preset Entry Grouping in this release. They remain later feature work outside the modularization closeout.

## Release boundaries

- Do not rewrite Stable Core v0.3.313, Stable Loader Runtime 0.3.6 or Bootstrap 1.0.6.
- Keep legacy `modules/stable.json` unchanged.
- Keep Test-only HD Avatar and Core Services Smoke out of Stable.
- Do not repeat completed module migrations or recreate completed feature branches.
