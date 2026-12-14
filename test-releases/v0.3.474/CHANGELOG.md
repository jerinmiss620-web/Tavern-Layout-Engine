# v0.3.474

# Core v0.3.474 — iPhone WebCrypto compatibility

## Fixes

- Retain SHA-256 integrity verification when WebCrypto SubtleCrypto is unavailable or its digest operation fails.
- Add the same deterministic pure-JavaScript SHA-256 fallback already used by the permanent Stable Loader.
- Preserve exact byte-length and SHA-256 checks against immutable package manifest pins; no integrity bypass.
- Include per-package cache-restore and remote-update failure reasons in Core startup rollback diagnostics.

## Validation

- Exercise package installation without `crypto.subtle`.
- Verify a tampered package remains rejected by the fallback digest.
- Verify startup failure diagnostics retain the individual package error.
- Validate Core readiness and rollback on supported Stable/Test hosts.

This is a Test candidate. It does not change the Stable Core, Stable Loader, or Bootstrap 1.0.6.
