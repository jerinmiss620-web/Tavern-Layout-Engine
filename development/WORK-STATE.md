# TLE Development Work State

Updated: 2026-11-30

## Authoritative repository state

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Latest merged phase: Phase 3.6.3 Chat Scroll Bottom.
- PR #44 merge commit: `82a71cdffd097174c7eefc6593ff12c0e00f44fc`.
- Current main: `main@82a71cdffd097174c7eefc6593ff12c0e00f44fc`.
- Phase 3.6.3 source branch: `integration/phase-3.6.3-scroll-bottom-20261130` (retained because Test-channel immutable URLs pin commits from it).
- Push CI, PR CI and post-merge Main CI: PASS. Main CI run `46303870446`.
- Stable Core: `0.3.313` (unchanged).
- Stable Loader Runtime: `0.3.6` (unchanged).
- Bootstrap: `1.0.6` (unchanged).
- `latest.json` and `modules/stable.json` remain unchanged; Stable Manifest still contains only `session` and `session.floor`.

## Phase 3.6.3 · Chat Scroll Bottom / 回底侠 — COMPLETE

- Authoritative engine source: `development/chat-scroll-bottom/chat-scroll-bottom.js`.
- Independent module: `chat.scroll-bottom@1.0.0`; bundle: `modules/src/chat-scroll-bottom.js`.
- Core embeds the same source as an offline fallback; remote module promotion / stop / failure / unload lifecycle is integrated.
- Existing settings UI and `tle.scrollBottom.enabled` key are preserved.
- Preserved composer-anchored button, 100px threshold, smooth scrolling, reduced-motion handling, normal-generation indicator and quiet / impersonate / dry-run filtering.
- Module-owned CSS and synchronous cleanup of button, stylesheet, scroll listener, native event subscriptions and pending RAF.
- Test Manifest has 10 modules and pins the Scroll Bottom source by immutable Commit, SHA-256 and UTF-8 byte count.
- Test Core `0.3.320`, Test Loader `0.3.8`; remote Test-channel verification passed.
- PR #44 merged; merge commit `82a71cdffd097174c7eefc6593ff12c0e00f44fc`.

## Remaining work — final integration and Stable promotion review

The existing feature-extraction sequence is complete. There are no remaining modules in Phase 3.6 to extract.

Only one closeout stage remains:
1. Audit the complete Test Manifest against the intended production module set; keep test scaffolding such as `core.services-smoke` and `avatar.hd` out of Stable unless separately approved.
2. Confirm parent/child dependency order and every immutable module pin.
3. Prepare the next Stable Core release and promote the approved modules into `modules/stable.json`.
4. Verify Stable Loader compatibility, immutable source hashes / byte sizes, rollback and full update-chain CI.
5. Keep Bootstrap unchanged unless the compatibility audit proves a concrete requirement.

Do not start lightweight shortcuts or optional preset-entry grouping until this closeout is complete; they remain later feature work.

## Release boundaries before final promotion

- Do not modify Stable Core `0.3.313`, Stable Loader `0.3.6`, Bootstrap `1.0.6`, `latest.json` or `modules/stable.json` until the final promotion plan is validated.
- Do not require manual Test Loader acceptance or TT real-device checks as a development gate.
- Continue from `main@82a71cd`; do not recreate completed feature branches or re-run Phase 3.6.3.
