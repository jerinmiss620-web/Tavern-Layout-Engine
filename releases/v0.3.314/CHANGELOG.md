# TLE v0.3.314

## Phase 3 modularization closeout

- Complete the existing feature-module migration: Session parent with Floor, Mask and Companion children; Organizer Content; Gallery Home; Chat Fade; Chat Scroll Bottom.
- Promote eight production modules through the new Stable API v2 manifest at `modules/stable-v2.json`.
- Keep the HD Avatar independent pilot and Core Services Smoke test harness out of Stable.
- Keep the legacy `modules/stable.json` unchanged for Core v0.3.313 and earlier. Core v0.3.314+ reads the versioned Stable API v2 manifest, preventing older Core versions from loading the newly promoted modules before updating.
- Preserve a same-source Core fallback for Fade and Scroll Bottom; remote module failure or unload restores the Core-owned engine.
- Keep Stable Loader Runtime 0.3.6 and Bootstrap 1.0.6 unchanged.

## Validation

- Full automated regression and source-of-truth build checks.
- Stable/Test manifest contract and immutable Commit / SHA-256 / UTF-8 byte-size verification.
- Module lifecycle, failure fallback, teardown, update-stage simulation and full-source update-chain checks.
- No manual Test Loader or TT real-device acceptance is required as a gate for this modularization closeout.
