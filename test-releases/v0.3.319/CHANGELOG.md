# TLE Test Core v0.3.319

## Phase 3.6.2 · Chat Fade Engine

- Extract the Fade Engine into independently downloadable `chat.fade@1.0.0`.
- Preserve the existing Core fallback, generated from the same authoritative source.
- Move Fade-specific CSS into the module-owned stylesheet and remove it on disable / unload.
- Keep the existing TLE settings controls and localStorage keys unchanged.
- Preserve wallpaper and CSS-only theme background detection, gradient priority, observer rebinding, bottom padding and cleanup.
- Test Loader 0.3.7 points to this Phase 3.6.2 manifest.

Stable Core v0.3.313, Stable Loader Runtime 0.3.6, Bootstrap 1.0.6 and Stable Manifest remain unchanged.
