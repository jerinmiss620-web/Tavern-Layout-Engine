# v0.3.318

- Extract Gallery Home into independently downloadable `gallery.home@1.0.0`.
- Core retains the existing Gallery Home implementation as an offline fallback.
- Core automatically promotes the remote module after `module:started` and returns to the Core fallback after module stop, failure or uninstall.
- Gallery Home module teardown is bound to both module and Core host AbortSignals.
- Test Loader 0.3.6 is pinned to the Phase 3.6 manifest; all eight Test modules are immutably pinned.
- Stable Core v0.3.313, Stable Loader 0.3.6, Bootstrap 1.0.6 and Stable Manifest remain unchanged.
