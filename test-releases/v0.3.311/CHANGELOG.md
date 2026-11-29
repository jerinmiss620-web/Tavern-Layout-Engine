# TLE Test Core v0.3.311

## Phase 3.2.1 · Session Floor extraction

- Extracted Floor Hero into the independently downloadable `session.floor@1.0.0` child module under the Session parent.
- Moved native chat-jump/hide/unhide actions, range-paste helpers, hidden-floor fingerprinting, recovery-batch selection and IndexedDB protection into the module's authoritative source.
- Preserved the existing `TLEHiddenFloorGuard` database name, `chats` object store, schema version 1 and fingerprint/recovery record format.
- Added module-scoped `chat-context.subscribeLifecycle(handler)` for CHAT_CHANGED, CHAT_LOADED and #chat root replacement notifications.
- Tied lifecycle listeners, DOM observers, animation-frame waits and IndexedDB transactions to the owning module AbortSignal.
- Removed Floor business logic and its legacy page from the Core; Session Page Registry now mounts the child module page.
- Stable Core v0.3.304, Stable Loader v0.3.6, Bootstrap v1.0.6 and modules/stable.json remain unchanged.

Test-only candidate. Requires Test Loader 0.3.4. ST / TT real-device acceptance is pending.
