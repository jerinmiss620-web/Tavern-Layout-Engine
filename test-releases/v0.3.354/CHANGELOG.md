# Test Core v0.3.354

- Fixes stale Test/Stable module manifests by adding a cache-busting query to every mutable manifest request.
- Requests mutable `main/modules/*.json` manifests from GitHub Raw before trying CDN mirrors; immutable module source downloads retain the existing CDN-first fallback strategy.
- Adds a regression test that simulates a stale CDN response and verifies the fresh Test manifest wins.
- Keeps Test Loader v0.3.8 and the Test module manifest (including Session Floor v1.0.3) unchanged.
- Stable Core v0.3.351, Stable API v2, Stable Loader v0.3.7 and Bootstrap v1.0.6 remain unchanged.
