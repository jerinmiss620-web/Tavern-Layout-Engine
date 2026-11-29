# v0.3.313

## Phase 3.2.1 · Session Floor and official update-chain integration

- Promote the Session parent and `session.floor@1.0.0` into the Stable module manifest.
- The independently downloadable Floor module owns the Floor page, native jump/hide/unhide actions, range-paste helpers and Hidden Floor Guard lifecycle.
- Preserve the existing `TLEHiddenFloorGuard` IndexedDB database, `chats` object store, schema version 1, fingerprints and recovery record format.
- Preserve independent child-module stop/restart and parent cascade semantics; stopping Floor does not unload Session or sibling modules.
- Add jsDelivr → Fastly → pinned GitHub Raw fallback for Stable module manifests and immutable module sources. Every downloaded source is still checked against its exact UTF-8 byte count and SHA-256.
- Uses the existing Bootstrap 1.0.6 and Stable Loader Runtime 0.3.6; no Loader or Bootstrap re-import is required.
- ST real-host acceptance passed. TT verification is being completed through the official Stable Loader chain; Test Loader 0.3.4 is no longer the production validation path.
- Stable Loader Runtime 0.3.6 and Bootstrap 1.0.6 remain unchanged.
