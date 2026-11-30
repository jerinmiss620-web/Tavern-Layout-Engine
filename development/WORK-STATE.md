## Authoritative repository state · 2026-12-01

- Current base: `main@ec37e33ea8b1142a2ea8059bfc04dae5b304c0df`.
- Candidate branch: `release/core-0.3.315-test-0.3.339-cleanup-20261201`.
- Stable Core candidate: v0.3.315; Stable Loader Runtime 0.3.7; Bootstrap 1.0.6.
- Test Core candidate: v0.3.339; Test Loader 0.3.8.
- Gallery Home legacy-panel migration adds the missing version marker when an older checkbox already exists.
- Module version label reads the active Gallery Home version or the current module manifest version; Core fallback is explicit.
- Historical Test Core source/import packages are removed from the candidate tree; historical changelogs remain.
- PR #58 is stale and must not be merged as-is; its useful release and cleanup changes are rebuilt on the current main baseline.

# TLE Development Work State

Updated: 2026-12-01

## Authoritative repository state

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Stable promotion merge commit: `f2ee46ba5f2e56af6f161ecfdc24e7fb148b1317`.
- Stable promotion PR #45: merged; merge commit `f2ee46ba5f2e56af6f161ecfdc24e7fb148b1317`.
- Stable Core: `v0.3.315`; release source is pinned by immutable Commit, SHA-256 and UTF-8 byte size in `latest.json`.
- Stable API v2 Manifest: `modules/stable-v2.json`, eight approved production modules.
- Legacy `modules/stable.json` remains unchanged for Stable Core v0.3.313 and earlier.
- Stable Loader Runtime: `0.3.7` (unchanged); Bootstrap: `1.0.6` (unchanged).
- Test Core: `0.3.339`; Test Loader: `0.3.8`; Test Manifest: 11 modules.
- Test Core v0.3.338 displays read-only versions and runtime states for all modules on both Core channels; current Stable Core v0.3.314 remains immutable and does not include the new display yet.
- Test Core uses `main/modules/test.json`. The Test Loader 0.3.8 compatibility branch `integration/phase-3.6.3-scroll-bottom-20261130` is synchronized with main and must remain until a future Loader no longer references it.
- PR #57 merged; superseded Test Core source/import artifacts v0.3.304–0.3.321 and v0.3.337 were removed while historical changelogs were retained.
- PR CI run `46308907238`: PASS, including remote Core / Loader manifests, Stable API v2 manifest, all eight pinned module sources and downloaded-byte update-chain replay.
- Post-merge Main CI run `46309043291`: PASS, including remote Stable verification and downloaded-release runtime replay.

## Existing feature-module migration — COMPLETE

- Core Services API v2 and Module Kernel / Module Loader infrastructure: complete.
- Session parent, Floor, Mask and Companion child modules: complete.
- Organizer Content / Organizer Batch: merged.
- Gallery Home / 记录预览: merged.
- Chat Fade / 渐隐侠: PR #43 merged.
- Chat Scroll Bottom / 回底侠: PR #44 merged.
- No existing feature module remains to be extracted.

## Stable API v2 release

- Stable Core v0.3.314 reads `main/modules/stable-v2.json`.
- Stable Core v0.3.313 and earlier continue reading `main/modules/stable.json`; old Core versions therefore cannot start newly promoted modules before they update.
- The Core-embedded Module Loader accepts both the legacy Stable Manifest path and the versioned Stable API v2 path. The Test channel remains restricted to its Test Manifest.
- Stable API v2 contains exactly: Session, Session Companion, Session Floor, Session Mask, Organizer Content, Gallery Home, Chat Fade and Chat Scroll Bottom.
- HD Avatar remains an independent pilot; Core Services Smoke remains test scaffolding. Neither enters Stable.
- Stable Loader 0.3.6 and Bootstrap 1.0.6 passed the full update-chain compatibility checks; neither required an upgrade.

## Final verification

- Full-source update simulation and compatibility / publication guards: PASS.
- Module source build parity and Core bundle parity: PASS.
- Module lifecycle, parent-child startup, failure fallback and teardown tests: PASS.
- Core version isolation and staged Stable / immutable Test source comparison: PASS.
- Stable release-plan, Core artifact, installer and manifest local verification: PASS.
- Remote Stable API v2 Manifest and all eight immutable module-source SHA-256 / byte-size checks: PASS.
- Downloaded Stable Core / Loader runtime-chain replay: PASS.
- No manual Test Loader acceptance or TT real-device acceptance was required for this modularization closeout.

## Remaining scope

The existing-feature modularization and Stable release are complete. Quick Entry and Preset Entry Grouping are separate future features and are not part of this release. Plan and develop them independently after this closeout.

## Release boundaries

- Do not rewrite Stable Core v0.3.313, Stable Loader Runtime 0.3.6 or Bootstrap 1.0.6.
- Keep legacy `modules/stable.json` unchanged.
- Keep Test-only HD Avatar and Core Services Smoke out of Stable.
- Do not repeat completed module migrations or recreate completed feature branches.
