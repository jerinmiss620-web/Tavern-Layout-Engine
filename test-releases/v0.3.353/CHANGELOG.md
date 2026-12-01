# Test Core v0.3.353

- Fixes the Test module manifest route: Test Core now reads `main/modules/test.json` instead of a frozen historical Commit.
- Restores independent Test module discovery and updates for Test Loader 0.3.8.
- Exposes the already-published Session Floor v1.0.3 module, including event-scoped hidden-floor protection verification and native-layout Quick Hide.
- Adds regression assertions for the exact Test manifest route and runs remote Test channel artifact verification on main-target pull requests and main pushes.
- Test Loader remains v0.3.8. Stable Core remains v0.3.351; Stable API v2, Stable Loader v0.3.7 and Bootstrap v1.0.6 are unchanged.
