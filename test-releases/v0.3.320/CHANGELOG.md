# TLE Test Core v0.3.320

## Phase 3.6.3 · Chat Scroll Bottom / 回底侠

- Extract the existing return-to-latest button, composer mounting, scroll threshold, smooth-scroll behavior and generation indicator into independently downloadable `chat.scroll-bottom@1.0.0`.
- Preserve the existing TLE settings control and `tle.scrollBottom.enabled` setting key.
- Move Scroll Bottom CSS into the module-owned stylesheet; the Core fallback is generated from the same authoritative engine source.
- Preserve normal-generation filtering, chat/message event refresh, reduced-motion behavior and synchronous cleanup.
- Keep Stable Core v0.3.313, Stable Loader 0.3.6, Bootstrap 1.0.6 and Stable Manifest unchanged.
