# TLE Development Work State

Updated: 2026-11-30

## Current repository state

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Main baseline for final promotion: `main@a50dd17845697b0e2026a6609f68212dab6f0440`.
- Active branch: `release/stable-promotion-v0.3.321-20261130`.
- Phase 3.6.3 Chat Scroll Bottom was merged by PR #44 at `82a71cdffd097174c7eefc6593ff12c0e00f44fc`.
- All planned feature-module extraction phases are complete.
- Promotion candidate: Stable Core `0.3.321`; Test Core `0.3.321`; Test Loader `0.3.8`.
- Stable Loader Runtime `0.3.6` and Bootstrap `1.0.6` remain unchanged.
- Candidate Core SHA-256: `19b543d0f6e7c2c661391c7f032aec1bf895239c6b4d7e887fe23fd7485f7366`; size `888806` UTF-8 bytes.

## Final Stable promotion candidate

### Stable Manifest — eight production modules

1. `session`
2. `session.floor`
3. `session.mask`
4. `session.companion`
5. `organizer.content`
6. `gallery.home`
7. `chat.fade`
8. `chat.scroll-bottom`

- `avatar.hd` and `core.services-smoke` remain Test-only.
- All module source pins are immutable Commit + SHA-256 + UTF-8 byte size.
- Core selects Stable or Test Manifest based on the active loader channel.
- Core keeps same-source offline fallbacks for Fade and Scroll Bottom.

### Verification already passed

- GitHub Actions run `46305960525`: full-source regression and Core assembly PASS.
- Stable-equivalence normalization PASS for the fully modular Core.
- Stable module manifest tests PASS, including Test-only exclusion.
- Test channel remote immutable source verification PASS.
- Stable release candidate and Test release candidate both point to Core v0.3.321 source bytes.

### Remaining work

1. Open PR from this branch to `main`.
2. Wait for PR CI.
3. Merge without squashing, preserving the immutable source commits pinned by the manifests.
4. Main CI must pass remote Stable manifest verification and the real Bootstrap → Stable Loader 0.3.6 → Core 0.3.321 update-chain replay.
5. If Main CI passes, Stable promotion is complete. Do not require manual Test Loader acceptance or TT real-device checks.

## Release boundaries

- Stable Loader Runtime `0.3.6` and Bootstrap `1.0.6` are intentionally unchanged.
- Do not delete the Phase 3.6.3 source branch: Test-channel immutable URLs pin commits from it.
- Do not squash-merge this promotion PR: stable/test manifests pin immutable source commits from the branch.
- Do not restart Phase 3.6 feature extraction or recreate old branches.
