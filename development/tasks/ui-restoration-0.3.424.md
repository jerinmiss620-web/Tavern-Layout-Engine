# Engine Hub layout follow-up — Test Core 0.3.424

**Status:** Source and regression changes committed; guarded Test release pending.

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/tle-runtime-20261206`
- Previous published candidate: Test Core `0.3.423`
- New candidate: Test Core `0.3.424`
- Visual baseline: Stable Core `0.3.369`

## Requested changes

1. Increase the Engine Hub drawer width cap from 420px to 480px while retaining the viewport-safe calculation based on `--tle-panel-left`.
2. Only while the Engine Hub drawer is open under TLE navigation, reset native checkbox transforms with the exact high-specificity selector and `transform: none !important`.
3. Stack the Engine Hub title and author line vertically; left-align the header; use an 8px gap and centered cross-axis layout.
4. Keep the title at 1.15rem / weight 700.
5. Set only the header's muted author line to .76em, .5 opacity and .015em letter spacing.
6. Align every `label.tle-row` in Engine Hub to `flex-start`, so checkbox text stays beside its control.

## Regression coverage

- Exact 480px viewport-safe drawer width.
- Scoped checkbox transform reset, including a computed-style test with a simulated theme transform.
- Header flex direction, alignment and gap.
- Header muted typography and title typography.
- Generic checkbox label alignment, while version/update value rows remain `space-between`.
- Existing six-point 0.3.423 corrections and Stable 0.3.369 visual contracts remain covered.

## Release guardrails

- Build the next immutable Test candidate as `0.3.424`; do not overwrite 0.3.423.
- Run affected Engine Hub tests, incremental regression, full release regression and guarded Test-only publication.
- Verify Test Core, Test Loader 0.3.11 and all Runtime package hashes/byte lengths on the shared ST/TT Test feed.
- Keep Stable Core 0.3.369, Stable Loader 0.3.9 and permanent Bootstrap 1.0.6 unchanged.
- Keep PR #125 Draft and unmerged until same-candidate ST and TT 2.4 visual acceptance.
