# UI restoration corrections — Test Core 0.3.423

Branch: `rebuild/tle-runtime-20261206`  
Baseline: Stable Core `0.3.369`  
Previous Test candidate: `0.3.422`

## Required corrections

1. **Engine Hub text wrapping:** The exact selector `small:not(small#version_display)` with `white-space: nowrap` is absent from the published 0.3.422 Core artifact and all 11 pinned Runtime packages. Add a scoped Engine Hub small-text wrapping rule so help text cannot widen the fixed-width panel. Do not introduce horizontal scrolling as a workaround.
2. **Fold Assistant checkbox alignment:** Override only `#tle-control-panel .tle-fold-options .tle-row` to align checkbox and label text at the start with a normal gap. Do not change unrelated rows.
3. **Version/update alignment:** Make each `.tle-update-content .tle-row` span the available width and align its label/value at opposite ends; allow long values to wrap.
4. **Navigation width:** Change the default PC/tablet width from 220px to 260px in the Navigation module and Engine Hub display/fallback.
5. **Information Station label:** Rename the API provider to `当前模型` in the station provider and Engine Hub settings list.
6. **Streaming shortcut:** Remove the 0.72em text, fixed 13px checkbox dimensions, compressed line-height and extra padding. Keep flex centering and let the native checkbox inherit the active UI theme size.

## Validation

- Add regression assertions for Engine Hub wrapping, fold checkbox alignment and version row alignment.
- Verify the default rail width is 260px in Navigation and Engine Hub.
- Verify the Information Station provider label is `当前模型`.
- Verify the streaming shortcut has no forced small font or checkbox dimensions and keeps vertical centering.
- Build Core and the changed Runtime packages; run affected tests, full release regression and guarded Test publication.
- Keep PR #125 Draft and Stable unchanged until the same Test candidate is visually accepted in SillyTavern and TavernAI 2.4.
