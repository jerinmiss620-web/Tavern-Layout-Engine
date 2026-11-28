# TLE v0.3.306 · Core Services lifecycle hardening

- Module Kernel upgraded to 1.1.1 while retaining Core API v2.
- Core service facades are scoped to a module generation and become invalid immediately when that module stops, updates or uninstalls; stale references do not revive after restart.
- Resource Catalog creates a module-specific service view and verifies that each operation receives the owning module's exact AbortSignal.
- Expanded automated tests for stale-reference revocation, restart isolation, Kernel destruction and foreign AbortSignal rejection.
- Test-only candidate. Stable Core v0.3.304, Stable Loader Runtime v0.3.6, Bootstrap v1.0.6, latest.json and modules/stable.json remain unchanged.
- ST / TT real-device validation is pending.
