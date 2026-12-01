# Test v0.3.349 validation

## Automated verification
- PASS — Full-source regression suite, Core build consistency, compatibility checks and release metadata validation (GitHub Actions run #46622757768).
- PASS — Pull request regression run for the same candidate commit (GitHub Actions run #46622769761).
- PASS — Dedicated UI regression tests for the optional-package card hierarchy, separated card actions, fixed information-station columns and disabled worldbook quick-switch icon.
- PASS — Test channel manifest, immutable Test Core v0.3.349 source, SHA-256 and UTF-8 byte-size verification.
- PASS — Test Loader 0.3.8 pinned source and installer synchronization.
- PASS — Stable Core v0.3.315 baseline remains unchanged; Stable Loader 0.3.7 and Bootstrap 1.0.6 remain unchanged.

## Manual device verification
- Pending — ST / TT: inspect the two independent optional-package cards at desktop and mobile widths; confirm title, summary, author, entry, status and actions remain grouped.
- Pending — ST / TT: confirm the wallpaper package's action buttons are visually separated from the Freesia Override card.
- Pending — ST / TT: confirm the information-station options align in three fixed columns and the current-character-worldbook quick-switch cell shows a disabled icon.

## Release boundary
- Test Core v0.3.349.
- Session Mask Test candidate 1.0.1 and Session Shortcuts 2.4.2 are unchanged.
- Test Loader 0.3.8, Stable Core v0.3.315, Stable Loader 0.3.7 and Bootstrap 1.0.6 are unchanged.
- Stable main branch is not modified.
