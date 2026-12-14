# Test Core 0.3.480 — Current chat search hardening (#222)

- Add a dedicated current-chat search action beside New / Close / Files in Session Tools; search opens in its own Quick UI modal.
- Search user and character messages only, excluding system messages.
- Reuse the bounded 8 MB plain-text cache across repeated queries. Create the optional Worker only on the first search, reuse it for the open search session, and terminate it / revoke its Blob URL when the popup closes.
- Preserve literal case-insensitive matching, highlighted excerpts, full plain-text preview, 30-result pages, IME composition handling, batched work and cooperative main-thread fallback.
- Invalidate stale results after message changes; verify chat identity, target message and adjacent message identities before preview or native /chat-jump.
- No previous/next chat, full-history browser, renderer takeover, virtualization changes, permanent index, Stable, Loader or Bootstrap changes.
- Test channel only. ST / TT real-host acceptance remains pending.
