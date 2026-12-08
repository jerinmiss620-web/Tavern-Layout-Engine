# Current authoritative status — 2026-12-08 · Visual restoration rejected · Issue #141

**This section supersedes every older “completed visual parity” or “source restoration complete” statement below.**

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/tle-runtime-20261206`
- PR: [#125](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/125) — Draft, unmerged
- Current Test candidate: Core `0.3.413` / Loader `0.3.11`, published and integrity-verified.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, permanent Bootstrap `1.0.6`: unchanged.
- Authoritative visual source: `releases/v0.3.369/TLE.js`, blob `28bde707cbcf4f8108fd1e15871b375d65973dcb`.
- User rejected the current appearance on 2026-12-08. **Full visual restoration is incomplete.**
- Authoritative task: [Issue #141](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/issues/141).

## User's eight outstanding requirements

1. Sidebar text under the TLE mark must say **Engine Hub**, not “控制中心”.
2. Engine Hub must restore all 0.3.369 folded sections and the original initial/persisted collapsed state. Do not expand all sections or replace original disclosures with new cards.
3. Information Station “当前 API” quick switch shows the model name only; no profile name or API source.
4. All quick-switch popup surfaces must match 0.3.369 in DOM, dimensions, spacing, backgrounds, borders, header, controls, rows, selected state, scrolling and mobile layout.
5. Organizer resource-list buttons must retain the original flow (not one per row); resource-list content must not be centered; group operation buttons/toolbar/order/spacing must match 0.3.369.
6. Remove rebuild-invented CSS and replacement layouts that do not exist in 0.3.369. Clean owning stylesheets; do not layer corrective patches.
7. Organizer header/title typography, vertical alignment and right-side button group must match 0.3.369.
8. Restore the Engine Hub optional-package card's **更多** button and its original information popup; preserve package install/enable behavior.

## Confirmed source mismatches

- `runtime/features/navigation/index.js` still assigns `small.textContent = '控制中心'`.
- `runtime/features/information-station/index.js` still returns profile plus model/API source from `readApi()`; this must become model-only.
- Current Organizer CSS has desktop/mobile-specific category and action layouts. These must be audited against the Stable release source; automated tests do not establish visual parity.
- Existing Engine Hub tests verify only selected disclosure behavior (e.g. Version and Updates starts collapsed). They do not prove all 0.3.369 disclosure states or persisted state have been restored.

## Release result is not visual acceptance

Test Core `0.3.413` / Test Loader `0.3.11` release workflow [47962497948](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47962497948) passed full npm test, feed sync, remote artifact SHA-256/byte-length checks and all 11 immutable package pins. This proves release integrity only. The user has not accepted the appearance; no UI completion claim is permitted.

## Required workflow

1. Compare each affected component's Stable DOM/CSS/default state with current Core API v3 owner files.
2. Record a selector/DOM/state parity matrix: original behavior, current behavior, exact difference, owning file and regression test.
3. Restore original styles and state. Remove non-baseline styling instead of adding overriding patches.
4. Run targeted module tests and then the necessary full CI.
5. User must accept the same Test candidate in both ST and TT 2.4.
6. Keep PR #125 Draft and Stable/Bootstrap frozen until that acceptance.

## Acceptance checklist

- [ ] Engine Hub label.
- [ ] All Engine Hub fold sections and original collapsed/expanded state.
- [ ] Information Station 当前 API shows model only.
- [ ] Quick-switch popup full visual parity.
- [ ] Organizer resource list button flow and text alignment.
- [ ] Organizer group operation toolbar/buttons parity.
- [ ] Organizer header/title/right action group parity.
- [ ] Engine Hub optional-package 更多 button and information popup.
- [ ] Rebuild-invented CSS/layout removed; no patch-over-patch.
- [ ] Focused DOM/CSS/state regression tests.
- [ ] User accepts ST visual result.
- [ ] User accepts TT 2.4 visual result.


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
