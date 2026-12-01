# Test v0.3.347 validation

## Automated verification
- Pending — GitHub Actions full regression suite on PR #61.
- Pending — Test channel immutable Core source SHA-256 and UTF-8 byte-size verification.
- Pending — Session Mask real page-registry integration test, including parent-panel query scope, and Session Shortcuts fold-icon test.

## Manual device verification
- Pending — SillyTavern / TauriTavern desktop: enable Session Mask and confirm the page renders all controls.
- Pending — PC / mobile: expand and collapse the custom shortcut settings; confirm the chevron changes direction.
- Pending — Engine Panel: confirm Chat Interface Features starts expanded, Engine Diagnostics starts collapsed, and module versions are nested under Version & Update.

Stable Session Mask 1.0.0 source pin, Stable Core v0.3.315, Stable Loader 0.3.7, Bootstrap 1.0.6 and Test Loader 0.3.8 remain unchanged. Test Session Mask 1.0.1 is isolated at `modules/candidates/session-mask.js`.
