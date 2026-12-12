# UI restoration corrections — Test Core 0.3.423

**Status:** Published and remotely verified. Awaiting same-candidate ST/TT 2.4 visual acceptance.

Branch: `rebuild/tle-runtime-20261206`  
Baseline: Stable Core `0.3.369`  
Published Test candidate: `0.3.423`

## Completed corrections

1. **Engine Hub text wrapping:** The exact selector `small:not(small#version_display)` with `white-space: nowrap` was absent from the published 0.3.422 Core artifact and all 11 pinned Runtime packages. A scoped Engine Hub small-text wrapping rule now prevents inherited no-wrap behavior from widening the fixed-width panel. No horizontal scrolling workaround was introduced.
2. **Fold Assistant checkbox alignment:** `#tle-control-panel .tle-fold-options .tle-row` aligns checkbox and label text at the start with a normal gap. Unrelated rows are unchanged.
3. **Version/update alignment:** `.tle-update-content .tle-row` spans the available width and aligns labels/values at opposite ends; long values wrap.
4. **Navigation width:** Default PC/tablet width is 260px in Navigation and Engine Hub display/fallback.
5. **Information Station label:** API provider is named `当前模型` in both provider registration and Engine Hub configuration.
6. **Streaming shortcut:** Removed 0.72em text, fixed 13px checkbox dimensions, compressed line-height and extra padding. Flex centering remains; checkbox sizing is inherited from the active UI theme.

## Package versions

- Core: `0.3.423`
- Navigation: `1.0.25`
- Information Station: `1.0.18`
- Test Loader: `0.3.11`
- Runtime package feed: `0.3.423`, 11 packages

## Automated validation and publication

- Push full regression [48303163758](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48303163758) — PASS.
- Push incremental regression [48303163818](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48303163818) — PASS.
- PR full regression [48303174116](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48303174116) — PASS.
- PR incremental regression [48303174140](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48303174140) — PASS.
- Guarded Test release [48304904629](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48304904629) — SUCCESS.
- Push release regression [48304904613](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48304904613) — SUCCESS.
- Test Core: 721,827 bytes; SHA-256 `9099749db64781fb0018ad8a20a46a8cac24bc70fc80bbf881102d9e01cef8b0`.
- Test Loader: 47,511 bytes; SHA-256 `61f867c70bd36108e60219f49a7721db856943e0195d9416833e909a16e6f7ce`.
- All 11 Runtime package hashes and byte lengths were verified remotely on the shared Test Loader 0.3.11 compatibility feed.

## Remaining host acceptance

- Install this same immutable Test Core 0.3.423 / Test Loader 0.3.11 candidate in SillyTavern and TavernAI 2.4.
- Compare the six corrections and remaining Issue #141 visual parity requirements against Stable Core 0.3.369.
- Record and fix any remaining screenshot-backed mismatches.
- Keep PR #125 Draft and Stable unchanged until explicit acceptance on both hosts.
