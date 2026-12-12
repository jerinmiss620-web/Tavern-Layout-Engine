# Navigation 1.0.36 — Issue #159 desktop zoomed-avatar positioning

- Replace the superseded desktop `.zoomed_avatar` left-position override with the exact user-approved viewport-centred positioning and dimensions.
- Apply only at `min-width: 1000px`; screens below 1000px remain untouched.
- Preserve the independent `.zoomed_avatar.draggable { z-index: 31 !important; }` rule unchanged.
- Add regression assertions for the exact CSS values, single positioning rule, and removal of the old left override.
- No Core, Loader, Stable, or Bootstrap changes.
