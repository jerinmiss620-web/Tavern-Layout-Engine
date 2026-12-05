# v0.3.381

# TLE Test Core v0.3.381

This is a Test-only candidate for validating the Core API v3 remote package update chain.

- Detect the active Test Loader 0.3.8 API and route Test Core to the Test Runtime package manifest on the compatibility branch. Stable Loader routing is left unchanged.
- Publish ten independent Core API v3 feature packages as immutable, versioned IIFE artifacts, each pinned by SHA-256 and UTF-8 byte length.
- Keep Chat Fade and Scroll Bottom as separate packages; preserve package-scoped enable/disable, last-known-good rollback, and per-package failure isolation.
- Validate Test Core and Runtime package manifest arbitration, migration failure recovery, and compatibility-branch synchronization. No production user data is migrated.
- Permanent Bootstrap 1.0.6, Stable Core, Stable Loader, and Stable release pointers are not changed.
