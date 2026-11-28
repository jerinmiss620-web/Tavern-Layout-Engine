# TLE v0.3.307 · Core Services lifecycle hardening

- Module Kernel 1.1.1 retains Core API v2 and adds module-generation service leases.
- Retained Core service facades become unusable when their owner begins stopping; stale references remain invalid after restart, update, uninstall and Kernel destruction.
- Resource Catalog creates a module-specific service view, binds all asynchronous operations to that module's AbortSignal, and rejects missing or foreign signals.
- Automated coverage includes stop/restart revocation, Kernel destruction, per-module signal binding and foreign-signal rejection.
- Preserves the existing Core update-summary text; no unrelated UI copy changes.
- Test-only candidate. Stable Core v0.3.304, Stable Loader Runtime v0.3.6, Bootstrap v1.0.6, latest.json and modules/stable.json remain unchanged.
- ST / TT real-device validation is pending.
