# Current authoritative status — 2026-12-08

**This section supersedes older progress statements below whenever they conflict.**

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/tle-runtime-20261206`
- Source/test commit: `1f63e470662afe7ecbe8be045fb3fb4397fc809f`
- Generated Core bundle commit: `00649380132a5a5d98742b7fda487d3e000b70f1`
- PR: [#125](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/125) — Draft, unmerged
- Stable Core `0.3.369`, Stable Loader `0.3.9`, Test Loader `0.3.11`, and permanent Bootstrap `1.0.6`: unchanged
- Current published Test Core `0.3.411` is an older unaccepted artifact and does not contain the latest Engine Hub restoration.
- Planned next candidate: Test Core `0.3.412`; not yet published. Do not request host acceptance against 0.3.411.

## Completed source-level restoration

1. **Stable Engine Hub drawer DOM**
   - Replaced custom `<details>` cards with the Stable host-native `.inline-drawer`, `.inline-drawer-toggle`, and `.inline-drawer-content` structure.
   - Added explicit click and keyboard toggle behavior, `aria-expanded`, and chevron state.
   - Removed the custom details-card CSS so ST/TT native inline-drawer styles apply.

2. **Stable control placement**
   - Module internal versions are nested inside Version and Updates.
   - Core pause/resume/emergency controls are in their own Engine Status section.
   - Host environment status is inside Engine Diagnostics.
   - Restored the Stable author-credit footer and status/module-summary markers.

3. **Exhaustive TLE menu-button text rule**
   - Shared selector covers every `tle-*` panel root, plus `[data-tle-quick-panel]`, `.tle-sidebar-info`, and explicit standalone TLE controls.
   - The only layout property is `white-space: nowrap` on `.menu_button` itself.
   - Tests verify Control Center, Organizer, Global Search, Chat Tools, Information Station, Quick Picker, modal/drawer roots, standalone controls, parent `flex-wrap: wrap` preservation, and no leakage to unrelated native Tavern buttons.
   - No forced single-row layout, no horizontal scrolling, and no parent Flex/Grid changes.

4. **Generated Core**
   - `development/organizer/TLE.js` regenerated at commit `00649380132a5a5d98742b7fda487d3e000b70f1`.
   - Artifact inspection confirms native inline-drawer markup, no remaining Engine Hub `<details>` disclosures, and the shared no-wrap rule.

## Automated verification

- PR incremental [47956320214](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47956320214): PASS.
- PR release regression [47956320320](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47956320320): PASS.
- Push release regression [47956312237](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47956312237): PASS.
- Push incremental [47956290249](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47956290249): PASS on the preceding source checkpoint.
- Duplicate push incremental [47956312342](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47956312342) was stopped before affected-runtime tests because another parallel workflow had already pushed the generated bundle. This is a non-fast-forward bundle-sync race, not a source/test failure.
- The first clean-clone checkpoint run [47957106610](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47957106610) caught a `next_step` mismatch between `WORK-STATE.json` and `REBUILD-STATE.json`; both records are being aligned before rerunning. Build and checkpoint schema checks passed.

## Test Core 0.3.412 release — PASS

Test Core 0.3.412 is published and remotely verified through the shared compatibility branch. Test Loader 0.3.11 remains unchanged. All 11 immutable Runtime package pins are verified.

- Core: 704,931 bytes; SHA-256 `9ccddd7e8d26538b6f77052aa2fc29f47737ddb75a0287b6c72d4b2938a51ce5`.
- Loader: 47,511 bytes; SHA-256 `61f867c70bd36108e60219f49a7721db856943e0195d9416833e909a16e6f7ce`.
- Runtime package feed: 11 pins, remote SHA-256 and byte-length checks passed.
- Navigation 1.0.15, Information Station 1.0.10, Organizer 1.0.15.
- Stable Core 0.3.369, Stable Loader 0.3.9, Bootstrap 1.0.6 unchanged.
- Release workflow [47959426868](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47959426868): PASS.
- Post-release push incremental [47959426972](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47959426972): PASS.
- Post-release push release regression [47959426814](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47959426814): PASS.

## Post-release PR test stability

The latest PR incremental run [47960220896](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47960220896) hit the 7s `waitFor` timeout in `bootstrap-compat.test.mjs`. The same commit passed push incremental [47960212639](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47960212639), push release regression [47960212668](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47960212668), and PR release regression [47960220936](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47960220936). The test-only wait is being increased to 20s to avoid CI scheduling noise; no product code or published Test artifact is changed.


## Acceptance and release gates

- [x] Source code and Stable 0.3.369 panel parity.
- [x] TLE-wide `.menu_button` text no-wrap rule and parent-wrap isolation tests.
- [x] Focused Runtime, Core, Loader and full release regression.
- [x] Publish Test Core 0.3.412 and Test Loader 0.3.11 to the shared ST/TT compatibility feed.
- [x] Verify all 11 immutable Runtime package pins and remote artifact hashes/lengths.
- [ ] Verify the same candidate in SillyTavern.
- [ ] Verify the exact same candidate in TavernAI 2.4.
- [ ] User confirms visual recovery in both hosts; only then consider closing PR #125 or promoting Stable.

Issue #130 remains separate: its Organizer deletion fix is not included in Organizer 1.0.15 and must use Organizer 1.0.16 after rebasing on this UI candidate.
## Parallel-work rule

This UI restoration is a bounded workstream, **not a blocker for unrelated development**. Continue other queued issues from the existing task backlog in parallel. Do not wait for ST/TT visual acceptance to begin unrelated tasks. Do not repeatedly reopen already completed UI areas unless a concrete regression is found.

## Non-negotiable invariants

- Do not update or replace Bootstrap `1.0.6`.
- Do not change Stable `0.3.369`, Stable Loader `0.3.9`, or Stable publication pointers.
- Keep ST and TT on the same remote Test/Stable package chain.
- Keep `.menu_button { white-space: nowrap; }` scoped to button text; never substitute `flex-wrap: nowrap`.
- Do not request user acceptance for a partial or stale Test artifact.

---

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
- Explicit no-wrap rule: **only TLE-owned `.menu_button` labels receive `white-space: nowrap`**. This prevents the button text itself from splitting. Do not add `flex-wrap: nowrap`, `flex-flow: row nowrap`, forced horizontal scrolling, or any other parent-row layout override for this requirement. Preserve each panel's existing Flexbox/Grid layout.
- Preserve all functional fixes in Test Core 0.3.411 and current Core API v3 service boundaries.
- Do not modify Stable Core 0.3.369, Stable Loader 0.3.9, permanent Bootstrap 1.0.6, or Stable release pointers.
- Continue on this branch and PR; no replacement branch, no wholesale rollback, no monolithic source copy, no global CSS patch.

## Execution plan

- [x] **A. Stable baseline inventory:** compare authoritative Stable 0.3.369 DOM/CSS for Control Center, Organizer, and each TLE-owned surface with current Core v3 modules. Build a selector/component parity inventory and identify omitted rules.
- [x] **B. Animation root cause:** trace panel creation, mounting, Surface lease acquisition, open/close class changes, and native Tavern drawer selectors. Identify the exact transition/transform causing the slide-and-jump. Ensure TLE-owned panels are at their final position on the first visible frame, with no native drawer animation. Preserve Surface lifecycle, repeated open/close, Information Station visibility, and teardown restoration.
- [x] **C. Restore styles by ownership:** restore missing styles in their owning Core v3 UI modules (Engine Panel, Organizer, and other affected TLE surfaces). Do not copy the entire Stable monolith or add duplicate/global override layers.
- [x] **D. Menu-button text rule:** apply scoped `.menu_button { white-space: nowrap; }` to TLE-owned panels and standalone controls. Do not alter parent flex/grid wrapping.
- [x] **E. Targeted regression tests:** assert Stable 0.3.369 visual/DOM parity, desktop and mobile layout, no-wrap for all TLE-owned buttons, no native drawer transition and correct first-frame panel position, repeated open/close, Organizer three-column and mobile views, Information Station persistence, and full Loader shutdown/layout restoration.
- [x] **F. Verification:** run focused UI tests, affected package tests, then full Core/Loader/release regression. Do not bump version or alter manifests until code and tests are complete. Only publish a new immutable Test candidate after all gates pass.
- [x] **G. Report:** record exact commit, files, test commands/results, and remaining ST/TT acceptance. Keep PR Draft until the user confirms visual recovery in both hosts.

## Initial source findings (starting HEAD)

- `runtime/core/engine-panel.js` creates the control center with native `drawer-content` and toggles `openDrawer`; its base style set is materially thinner than Stable 0.3.369's embedded Control Center stylesheet.
- Initial audit incorrectly conflated button-text wrapping with parent-row wrapping. The user's actual requirement is only `.menu_button { white-space: nowrap; }`; existing `flex-wrap` and Grid/Flex layout must remain unchanged.
- Navigation styles reposition native Tavern drawers beside the rail. This behavior must remain separate from TLE-owned panel presentation.
- Automated "parity covered" assertions do not count as visual acceptance. Completion requires code restoration, passing automated tests, and the user's ST/TT confirmation.

## Progress checkpoint — 2026-12-08

### Source findings confirmed
- Stable 0.3.369's Control Center uses the legacy inline-drawer visual structure (heading row, summary, availability badge, chevron, content body, module-health rows, action classes).
- Core v3 had retained some legacy CSS selectors but rebuilt much of the DOM with new `tle-v3-*` classes, so several Stable styles had no matching element. This explains why merely retaining the stylesheet did not restore the visual appearance.
- Engine Hub and Organizer were still opening by revealing `.drawer-content.openDrawer` before acquiring their exclusive Surface lease. Both now acquire the lease first, then reveal the panel.
- Both TLE-owned drawer roots now explicitly neutralize native drawer `transition`, `transform`, `translate`, and `animation`.

### Code changes committed on this branch
- Engine Hub: restored Stable class aliases for update header/summary/badge/content, action buttons, optional-package cards, fold groups, and module-health rows.
- Engine Hub: restored the Stable inline-drawer disclosure presentation using native `details` with the original chevron/icon language.
- Engine Hub: removed the accidental parent-row `flex-flow: row nowrap` and horizontal-overflow overrides. Scoped `.menu_button { white-space: nowrap; }` to TLE-owned surfaces and standalone controls.
- Organizer: removed the accidental broad button selector and parent-row wrapping/scroll overrides. Scoped the text rule to `#tle-organizer-panel .menu_button`.
- Quick UI: popup buttons use the same scoped `.menu_button` text rule; no parent layout is changed.
- Existing Flexbox/Grid behavior is preserved; no `flex-flow: row nowrap !important` override remains in Engine Hub's appended contract.
- Regression assertions now verify the `.menu_button` selectors and reject the accidental parent-row override.

### Current verification status
- Latest branch HEAD at this checkpoint: 36a6b362e98bd3028df597869ebd5ee055aabe0c.
- Incremental workflow 47887186797 and release workflow 47887186768 both reached the build verification step, then failed at tests/tle-core-v3-build.test.mjs:102 because the generated classic-script artifact does not match the checked-in development/organizer/TLE.js.
- scripts/build-core.mjs --check itself passed. The workflow diagnostic artifact contains generated-TLE.js (691,376 bytes) and current-TLE.js (1,023,796 bytes), confirming a stale generated artifact synchronization gate rather than a failure in the menu-button CSS.
- Do not weaken or remove the artifact equality test. Refresh the generated artifact from the exact current source before rerunning full regression.
- The previous workflow attempt stopped at `tests/tle-core-v3-build.test.mjs:102` because the checked-in generated `development/organizer/TLE.js` artifact does not yet match the newly built source. The build itself completed and produced a diagnostic artifact. This is a generated-artifact synchronization gate, not evidence that the UI assertions failed.
- The generated artifact must be refreshed from the final source after remaining UI edits, then the full regression suite must be rerun.

### Remaining work
- [ ] Finish the visual parity audit of all current Engine Hub controls and every TLE-owned dialog/popup.
- [ ] Review Organizer's complete selector/DOM parity, including desktop three-column and mobile layouts.
- [ ] Refresh the generated classic-script artifact from the final Core source.
- [ ] Run targeted UI tests, affected package tests, full Core/Loader/release regression.
- [ ] Keep PR Draft until the user visually confirms both ST and TT.


## User correction — 2026-12-08

The user clarified that “no-wrap” means exactly the following CSS behavior:

```css
.menu_button {
  white-space: nowrap;
}
```

This is a text-only rule. It must not be implemented by forcing the parent container to `flex-wrap: nowrap`, `flex-flow: row nowrap`, horizontal scrolling, fixed flex-basis, or altered Grid/Flex layout. The previous broad overrides were removed from Engine Hub, Organizer, and Quick UI. The scoped `.menu_button` rule is now applied to TLE-owned roots/controls only. This correction supersedes the earlier mistaken no-wrap interpretation above.


## Latest correction and CI record — 2026-12-08

- Corrected implementation commits: Engine Hub 8233e526; Organizer b7e87460; Quick UI 67c09789; Engine UI test 1c3a50bb; Organizer UI test 4d137c34; task record 36a6b362.
- Static source audit: scoped .menu_button selectors are present for all listed TLE-owned roots/standalone controls. Engine Hub has no flex-flow: row nowrap !important override; the broad parent-row override block was removed. Organizer's added global button/parent-row contract was removed; pre-existing component-specific layout rules remain unchanged.
- The two CI failures are currently explained by the generated classic-script artifact mismatch at line 102, not by a confirmed failure in the revised UI tests. Full CI remains NOT PASSING until the artifact is synchronized and the workflows rerun.


## Latest user correction — 2026-12-08: exhaustive TLE panel button no-wrap

The previous implementation was incomplete. It used a hand-maintained list of 15 selectors, and its regression test merely checked that same list. That did not guarantee coverage for every TLE-owned panel or future panel root. The user had already repeated the requirement; the earlier claim of completion was incorrect.

### Corrected implementation
- Replaced the finite panel allowlist with the shared selector `[id^='tle-'] .menu_button`, covering every TLE-owned panel whose root follows the `tle-*` ID namespace.
- Also covers `[data-tle-quick-panel] .menu_button` and `.tle-sidebar-info .menu_button`.
- Retains explicit selectors for standalone TLE buttons that are not children of a panel.
- The only layout property added is `white-space: nowrap;` on the button itself. No parent `flex-wrap`, `flex-flow`, fixed flex sizing, or horizontal scrolling is introduced.

### Regression coverage
- Updated the Engine Panel test to assert the generic ID selector and Quick UI marker selector.
- Added computed-style checks using a new arbitrary `tle-future-panel` fixture and a Quick UI marker fixture. Both must resolve to `white-space: nowrap`.
- Existing assertions continue to reject parent Flexbox no-wrap overrides.

### Commits and CI
- `5875086d`: replace the finite selector list with the shared TLE panel-root rule.
- `14bb5ae5`: update the selector contract test.
- `3220e6e4` and `1ace6072`: correct JavaScript string escaping discovered by the first Core build.
- `8881be00`: align the generic selector assertion.
- `59c6be95`: CI-generated Core bundle refresh; the generated artifact now contains the generic rule.
- `95d56bb0`: add computed-style regression checks for arbitrary TLE panel roots and Quick UI markers.
- Core API v3 build passed after the string-escaping correction. The PR release-regression workflow completed successfully on the preceding code checkpoint. One incremental workflow's generated-bundle push raced with the parallel workflow that had already committed the same generated bundle; the incremental affected-runtime job was skipped, so it is not counted as a passing test.
- A fresh incremental/affected-runtime run is required for the latest test commit. This no-wrap item is not marked fully verified until that run passes.


## Final verification — 2026-12-08: panel button no-wrap

**The no-wrap requirement is now implemented and its automated regression checks pass.**

- Authoritative runtime rule: `[id^='tle-'] .menu_button, [data-tle-quick-panel] .menu_button, .tle-sidebar-info .menu_button { white-space: nowrap; }` plus explicit selectors for standalone TLE buttons.
- The test creates an arbitrary `tle-future-panel` and a Quick UI marker panel, then verifies each button's computed `white-space` is `nowrap`.
- Tests also verify that this rule does not introduce parent `flex-wrap` or `flex-flow` overrides.
- Verified the generated `development/organizer/TLE.js` bundle contains the same generic selectors.
- Final code/test commits: `5875086d` (generic selector), `14bb5ae5` (contract test), `95d56bb0` (computed-style coverage), `4abfd2f6` (comment assertion), `bb5d0525` (Quick UI marker assertion).
- Full Core API v3 build and affected-runtime package tests: PASS.
- Full Core entry-cutover regression: PASS.
- Push incremental workflow `47937530249`: PASS.
- PR incremental workflow `47937541873`: PASS.
- Push release-regression workflow `47937530171`: PASS.
- PR release-regression workflow `47937541910`: PASS.

This closes only the menu-button no-wrap requirement. It does **not** close the separate full Stable 0.3.369 visual-parity work or the all-panel Drawer animation issue. PR #125 remains Draft; no Stable release pointer or Bootstrap 1.0.6 was changed.


## User correction — 2026-12-08: shared TLE Drawer motion contract

A source/test audit found that the previous Drawer animation fix was incomplete:
- Engine Hub disabled host motion only in its closed state and retained a TLE slide transform when open.
- Organizer disabled host motion only under `:not(.openDrawer)`; the open state had no override, so Tavern's native Drawer transition could still run.
- Existing tests inspected only the closed-state CSS and did not apply a competing Tavern-style transition/transform rule to an open TLE panel.

Correction being applied on this branch:
- One Core-owned selector, `[id^='tle-'].drawer-content`, covers current and future TLE-owned Drawer roots.
- Host `transition`, `transform` and individual `translate` are neutralized in both open and closed states.
- The only optional entrance feedback is opacity-only; the panel is at its final position from the first visible frame.
- Organizer no longer carries a separate closed-only animation workaround.
- Regression fixtures inject competing Tavern Drawer CSS and verify computed styles for both open and closed TLE drawers.

This closes only the shared Drawer motion defect. It does not close the remaining full Stable 0.3.369 visual parity audit, generated-artifact synchronization, complete Core/Loader/release regression, or ST/TT host acceptance.
