# Test v0.3.348 validation

## Automated verification
- PASS — Full-source regression suite, Core build consistency, compatibility checks and release metadata validation (GitHub Actions run #46616450056).
- PASS — Dedicated UI regression tests for the regular f27a chat icon, compact optional-package action layout/visibility, and API profile/model-only quick switch.
- PASS — Test channel manifest and immutable Test Core v0.3.348 remote source, SHA-256 and UTF-8 byte-size verification.
- PASS — Test Loader 0.3.8 pinned source and installer synchronization.
- PASS — Stable Core v0.3.315 baseline and Stable module/API verification; Stable Loader 0.3.7 and Bootstrap 1.0.6 remain unchanged.
- PASS — Test feed publication PR validation, including remote artifact verification (GitHub Actions run #46616595019).

## Manual device verification
- Pending — SillyTavern / TauriTavern: confirm the chat return shortcut uses the hollow regular message icon.
- Pending — PC / mobile: confirm optional package actions appear in a compact horizontal row, wrap only when necessary, and only show actions valid for the installed state.
- Pending — API quick switch: confirm it lists saved native connection profiles and loaded models only; confirm there is no interface-source option and no change to the native API profile's source setting.

## Release boundary
- Test Core v0.3.348.
- Session Mask Test candidate 1.0.1 and Session Shortcuts 2.4.2 are unchanged.
- Test Loader 0.3.8, Stable Core v0.3.315, Stable Loader 0.3.7 and Bootstrap 1.0.6 are unchanged.
- PR #61 remains Draft; nothing is merged into `main`.
