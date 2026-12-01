# Test v0.3.347 validation

## Automated verification
- PASS — GitHub Actions push validation: full-source update simulation and compatibility/publication guards.
- PASS — GitHub Actions PR validation: main-branch Stable baseline checks.
- PASS — Test channel manifest, pinned remote Core and module artifacts.
- PASS — Published release metadata, immutable hashes and UTF-8 byte-size checks.
- PASS — Stable API v2 manifest and every pinned Stable module source.
- PASS — Runtime-chain replay using downloaded release bytes.
- PASS — Session Mask 1.0.1 page-registry integration, parent-panel query scope and teardown.
- PASS — Session Shortcuts 2.4.2 fold icon and settings behavior.
- PASS — Engine Panel fold structure, 12px nested module versions and Gallery Home version-label migration.

## Manual device verification
- Pending — SillyTavern / TauriTavern desktop: enable Session Mask and confirm the full page renders.
- Pending — PC / mobile: expand and collapse custom shortcut settings; confirm the chevron changes direction.
- Pending — Engine Panel: Chat Interface Features starts expanded; Engine Diagnostics starts collapsed; module versions are nested under Version & Update and collapsed by default.
- Pending — Confirm the Test Loader 0.3.8 feed mirror exposes this candidate to the installed Loader.

## Release boundary
- Test Core v0.3.347; Session Mask Test candidate 1.0.1; Session Shortcuts 2.4.2.
- Stable Session Mask 1.0.0 remains pinned to `modules/src/session-mask.js`; Test candidate uses `modules/candidates/session-mask.js`.
- Stable Core v0.3.315, Stable Loader 0.3.7, Bootstrap 1.0.6 and Test Loader 0.3.8 are unchanged.
- PR #61 remains Draft; nothing is merged into `main`.
