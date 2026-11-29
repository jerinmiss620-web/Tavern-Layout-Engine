# TLE Test Core v0.3.310

## Phase 3.2 · Session Page Registry

- Introduces the Core-owned Session Page Registry service for module-scoped page registration, ordering, visibility, subscriptions and AbortSignal-bound cleanup.
- Replaces the hard-coded Session tab list with registry-backed tabs while retaining the existing four Core-owned pages and their current behavior.
- Adds the Test-only Session parent module and a child registry-smoke page named 「模块测试」 to verify dynamic mounting and removal.
- Adds dedicated registry unit tests and Core build parity checks.
- Test Loader 0.3.3 points to this Phase 3.2 branch. One-time import is required because Test Loader 0.3.2 is pinned to the previous test-manifest URL.
- No existing Session business feature has been migrated yet. Floor Hero, Companion Hero and Mask Hero remain in the existing Core implementation.
- Stable Core v0.3.304, Stable Loader Runtime v0.3.6, Bootstrap v1.0.6 and Stable Manifest are unchanged.

ST / TT real-device validation is pending. This is a Test-only candidate.
