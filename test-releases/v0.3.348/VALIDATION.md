# Test v0.3.348 validation

## Automated verification
- Pending — Full-source regression suite and Core build consistency.
- Pending — Test channel manifest, immutable Core hash/byte-size and remote pinned artifact verification.
- Pending — Stable API v2 manifest and runtime-chain regression checks.
- Pending — Dedicated UI regression checks for the f27a icon, optional-package action layout/visibility and API profile/model-only catalog.

## Manual device verification
- Pending — SillyTavern / TauriTavern: confirm the chat return shortcut uses the hollow regular message icon.
- Pending — PC / mobile: confirm optional package actions appear in a compact horizontal row, wrap only when necessary, and only show actions valid for the installed state.
- Pending — API quick switch: confirm it lists saved native connection profiles and loaded models only; confirm there is no interface-source option and no change to the native API profile's source setting.

## Release boundary
- Test Core v0.3.348.
- Session Mask Test candidate 1.0.1 and Session Shortcuts 2.4.2 are unchanged.
- Test Loader 0.3.8, Stable Core v0.3.315, Stable Loader 0.3.7 and Bootstrap 1.0.6 are unchanged.
- PR #61 remains Draft; nothing is merged into `main`.
