# v0.3.383

# Test Core v0.3.383 — Core API v3 rebuild candidate

This is a Test-only candidate. Stable Core, Stable Loader, Stable manifests and Permanent Bootstrap 1.0.6 are unchanged.

## Runtime architecture

- Replace the Core API v2 runtime implementation with the Core API v3 runtime while retaining the existing `__TAVERN_LAYOUT_ENGINE_V02__` host-facing compatibility entry.
- Keep the ten feature packages independently built and pinned in the Test Runtime package manifest.
- Preserve the permanent Bootstrap 1.0.6 byte identity. No Bootstrap re-import or update is required.
- Require the Loader to await the Core ready promise and verify required package startup plus UI-root activation before reporting success.
- Keep immutable source Commit pins, SHA-256 and UTF-8 byte-size verification, cached last-known-good recovery and Test-only publication.

## Organizer parity

- Restore the legacy resource categories and their native host operations, with API/model remaining non-destructive.
- Restore World Info bound/unbound/orphan/global filters, explicit shallow-character scan, native deletion, persisted extra-link cleanup and rollback when deletion is not confirmed.
- Restore multi-select group deletion as ungroup-only; underlying resources are never deleted.
- Restore keyword-first and shared-prefix automatic grouping without overwriting manual assignments.
- Import Theme Manager Lite v2 groups read-only, replacing only TLE UI-theme grouping data.
- Add same-origin verified background previews while retaining active-background deletion protections.

## Release boundary

- This release is for Test acceptance only.
- ST and TT must accept the same immutable Core and Runtime package feed before any Stable promotion.
- No Stable manifest, Stable Loader, or Permanent Bootstrap 1.0.6 artifact may be modified.
