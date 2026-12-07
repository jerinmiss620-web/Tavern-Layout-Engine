# TLE UI Restoration Task — Test Core 0.3.411

Status: **In progress — visual acceptance failed**
PR: [#125](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/125)
Branch: `rebuild/tle-runtime-20261206`
Starting HEAD: `80fbe2d76f01273934e87737c75bc1387d204745`

## User-confirmed state

The user has verified that Control Center and Organizer repeatedly open/close, Organizer group operations and Information Station work, and stopping Test Loader restores the original host layout in ST and TT.

The user has **not** accepted the UI. The TLE panel styles still do not match Stable Core 0.3.369. Opening panels visibly triggers what appears to be Tavern's native drawer transition (panel expands/slides, then appears beside the TLE navigation rail). This is an outstanding release-blocking regression.

## Scope and invariants

- Restore the complete TLE-owned appearance and layout from the actual Stable 0.3.369 source.
- Cover Control Center, Organizer, all TLE-owned custom panels, drawers, dialogs, popovers, modal surfaces, and their internal controls.
- Explicit no-wrap rule: **all buttons in the TLE Control Center, Organizer, and every TLE-owned panel/dialog remain on one line**. Button labels must not wrap and button rows must not flow to a second row. On narrow viewports use compact sizing and horizontal scrolling/overflow.
- Preserve all functional fixes in Test Core 0.3.411 and current Core API v3 service boundaries.
- Do not modify Stable Core 0.3.369, Stable Loader 0.3.9, permanent Bootstrap 1.0.6, or Stable release pointers.
- Continue on this branch and PR; no replacement branch, no wholesale rollback, no monolithic source copy, no global CSS patch.

## Execution plan

- [ ] **A. Stable baseline inventory:** compare authoritative Stable 0.3.369 DOM/CSS for Control Center, Organizer, and each TLE-owned surface with current Core v3 modules. Build a selector/component parity inventory and identify omitted rules.
- [ ] **B. Animation root cause:** trace panel creation, mounting, Surface lease acquisition, open/close class changes, and native Tavern drawer selectors. Identify the exact transition/transform causing the slide-and-jump. Ensure TLE-owned panels are at their final position on the first visible frame, with no native drawer animation. Preserve Surface lifecycle, repeated open/close, Information Station visibility, and teardown restoration.
- [ ] **C. Restore styles by ownership:** restore missing styles in their owning Core v3 UI modules (Engine Panel, Organizer, and other affected TLE surfaces). Do not copy the entire Stable monolith or add duplicate/global override layers.
- [ ] **D. Enforce no-wrap:** audit all TLE-owned button rows, toolbars, tabs, action groups, modal footers, optional-package controls, and nested dialogs. Set button non-wrapping and prevent row wrapping; use horizontal overflow/scroll at constrained widths.
- [ ] **E. Targeted regression tests:** assert Stable 0.3.369 visual/DOM parity, desktop and mobile layout, no-wrap for all TLE-owned buttons, no native drawer transition and correct first-frame panel position, repeated open/close, Organizer three-column and mobile views, Information Station persistence, and full Loader shutdown/layout restoration.
- [ ] **F. Verification:** run focused UI tests, affected package tests, then full Core/Loader/release regression. Do not bump version or alter manifests until code and tests are complete. Only publish a new immutable Test candidate after all gates pass.
- [ ] **G. Report:** record exact commit, files, test commands/results, and remaining ST/TT acceptance. Keep PR Draft until the user confirms visual recovery in both hosts.

## Initial source findings (starting HEAD)

- `runtime/core/engine-panel.js` creates the control center with native `drawer-content` and toggles `openDrawer`; its base style set is materially thinner than Stable 0.3.369's embedded Control Center stylesheet.
- Engine Panel action groups and optional-package actions currently use `flex-wrap: wrap`, conflicting with the user's explicit no-wrap contract.
- Organizer stylesheet currently includes `.tle-v3-group-tools { flex-wrap: wrap; }`, also conflicting with the no-wrap contract.
- Navigation styles reposition native Tavern drawers beside the rail. This behavior must remain separate from TLE-owned panel presentation.
- Automated "parity covered" assertions do not count as visual acceptance. Completion requires code restoration, passing automated tests, and the user's ST/TT confirmation.
