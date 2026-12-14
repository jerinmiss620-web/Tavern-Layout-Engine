# Active checkpoint · Mobile debugger incident capture · Test Core 0.3.477

- Branch: `rebuild/mobile-debugger-incident-capture-test-20261214`; base: `integration/phase-3.6.3-scroll-bottom-20261130@e32971f3e480982bf77c898d5f88023c1e400263`.
- Test baseline: Core 0.3.476; Test Runtime packages include `preset.companion 1.0.7` and `session.companion 1.0.7`.
- Scope: capture a read-only incident snapshot before restoring the minimized mobile debugger; exclude the debugger itself from Chat Tools external-modal avoidance; provide a one-tap capture action.
- Privacy: collect only TLE corner-button state, safe computed styles, ancestor geometry, overlay candidates and hit-test stacks. Do not collect page text, chat content, form values, API keys, cookies or storage contents.
- Added regression tests for capture-before-open ordering, self-exclusion, and diagnostic privacy.
- Next: incremental/full Core regression, classic-script artifact verification, then guarded Test Core 0.3.477 release. Real iPhone ST/TT acceptance remains required.
- Guardrails: Stable Core 0.3.473, Stable Loader, and Permanent Bootstrap 1.0.6 unchanged.

---

# Active checkpoint · Issue #131 + Issue #200 · Test Core 0.3.475 published

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Feature branch: `rebuild/issue-131-preset-reasoning-20261214`
- PR #207 remains Draft and is stacked on Issue #200 / PR #206 (`rebuild/issue-200-companion-manager-desktop-sizing-20261214`).
- Test Core **0.3.475** and Test Loader **0.3.14** are published to the Test compatibility feed.
- Test Runtime Feed **0.3.475** contains 12 independent packages, including `preset.companion 1.0.0`.
- Issue #131: per-preset reasoning-format bindings and preset/role-plan transition arbitration.
- Issue #200 dependency: Session Companion desktop plan-manager sizing correction; included in this combined Test candidate.
- Other package pins: `session.companion 1.0.7`, `information-station 1.0.27`.
- Guarded Test release workflow 49177569288 passed; the release checkpoint is `remote-verified`, status `complete`.
- The release pipeline passed candidate regression, local feed verification, compatibility-feed synchronization, remote SHA-256/byte-length verification, and remote Loader verification.
- Incremental runtime CI 49177819947 passed after updating the negative unpublished-package fixture for the now-published 12-package feed.
- Stable Core **0.3.473** is unchanged (SHA-256 `62b57f1cf5fa859279bd135ecdc88c93499cc7f78361d0d703fa9f36465c8712`).
- Stable Loader **2.0.0** is unchanged (SHA-256 `43506ddac9d7682adcf7614e8824ed0f684f7e87f546418682163f9afef724fa`).
- Permanent Bootstrap **1.0.6** is unchanged.
- ST Windows, ST iPhone, and TT iPhone real-host acceptance remains pending. Keep PR #207 Draft and do not promote this candidate to Stable until that acceptance is complete.


## Issue #131 UI refinement · preset.companion 1.0.1 · CI passed

- PR #207 head: `d26d3f42fbb1b34050bb4df61a45facb13ba6635`; PR remains Draft and stacked on PR #206.
- The preset-level entry is now **🧠 推理**, inserted in the native Chat Completion Presets header immediately before the API-connection binding control.
- The independent manager is a SillyTavern native Popup using native Tavern controls and theme styling; the former Session Pages entry was removed.
- Each preset row supports bind/unbind and inline creation of a native reasoning format.
- Inline creation copies the selected/bound format (or current active format) into editable name/prefix/suffix/separator fields, saves through the native Reasoning PresetManager with `skipUpdate: true`, registers the option without firing a global reasoning change, and binds it to the selected preset.
- Popup lifecycle is guarded: nested dialogs close on module stop, and stale actions cannot continue binding after the manager closes.
- Local package catalog and entry are pinned to `preset.companion 1.0.1`; the already-published Test Runtime Feed 0.3.475 remains unchanged at `preset.companion 1.0.0`. No new package release was published by this change.
- Incremental runtime CI **49184451738** passed: Preset Companion scope 1/1, isolated package build 21,981 bytes.
- Remaining: real-host acceptance on ST Windows, ST iPhone, and TT iPhone. Keep PR #207 Draft; do not promote Stable. Stable Core, Stable Loader, and Permanent Bootstrap 1.0.6 remain unchanged.


## Independent Test package release request · preset.companion 1.0.1

- User approved publishing the selected feature package to Test.
- Release only `preset.companion@1.0.1`; preserve the existing package identity and permission contract.
- Keep Test Core, Test Loader, Stable Core, Stable Loader, and Bootstrap unchanged.
- Run the guarded independent-package release workflow, which validates the release baseline, builds only the selected package, atomically advances the source branch and Test compatibility feed, and verifies remote SHA-256 / byte length.


## Independent Test package publication complete · preset.companion 1.0.1

- Guarded independent package release workflow **49187536909 — SUCCESS**.
- Published only `preset.companion@1.0.1` to the Test compatibility feed; feed remains Core **0.3.475**, revision **1**.
- Immutable artifact: `runtime/packages/preset.companion/v1.0.1/preset.companion.js`; SHA-256 `0da045fbeb66cf642f089302ac9c671fe9cd3f5f35b72e14b26bc6181d1bb1cc`; **22,024 bytes**.
- The release workflow passed all 17 independent-release infrastructure tests, the Preset Companion scope test (1/1), isolated package build, atomic source/feed publication, and remote SHA-256 / byte-length verification.
- Test Core 0.3.475 and Test Loader were not changed. Stable Core, Stable Loader, and Permanent Bootstrap 1.0.6 remain unchanged.
- PR #207 remains Draft pending real-host acceptance on ST Windows, ST iPhone and TT iPhone. The visible preset-header action is **🧠 推理**; package identity remains `预设配套` to preserve the published feed contract.


## Preset Companion UI copy refinement · Test 1.0.2

- Keep the full transition and native-save explanations in the popup's top guidance.
- Shorten every preset binding dropdown's unbound option to exactly `未绑定`; do not repeat role-plan explanation in each option.
- Regression test asserts both top guidance paragraphs and the concise first option for every preset dropdown.
- Release only `preset.companion@1.0.2` to Test after the package scope test passes.


## Preset Companion UI copy refinement · Test publication complete

- Dropdown unbound option is exactly `未绑定`; long role-plan wording was removed from each option.
- Both full explanation paragraphs remain above the list: transition behavior and native Advanced Formatting storage.
- Regression coverage asserts the two top guidance paragraphs and every preset dropdown's concise unbound option.
- Test release workflow **49192035755 — SUCCESS**; published `preset.companion@1.0.2` only.
- Test Core remains **0.3.475**, Runtime package feed revision **2**.
- Artifact: `runtime/packages/preset.companion/v1.0.2/preset.companion.js`; SHA-256 `aff3b84b6a5304c31f8e59559211285b208dbe56f72865bcf5ded607f5e0412f`; **21,970 bytes**.
- 17/17 release-infrastructure tests and 1/1 Preset Companion scope test passed; isolated build and remote artifact verification passed.
- Stable Core, Stable Loader and Bootstrap 1.0.6 unchanged. PR #207 remains Draft pending real-host acceptance.


## Preset Companion popup layout correction · Test 1.0.3

- Screenshot annotations translated into implementation:
  - Move the Refresh action from its own toolbar row into the title row, immediately beside the centered modal heading.
  - Left-align both explanatory paragraphs, the loaded-count/status line, and each preset name; preserve Tavern theme colors and native controls.
  - Keep the concise `未绑定` option from 1.0.2.
- Regression test asserts title-row placement, all requested left alignment, and the short unbound option.
- Publish only `preset.companion@1.0.3` to Test after scoped CI passes.


## Preset Companion popup visual corrections · Test 1.0.3 published

- Screenshot annotations implemented:
  - Refresh button moved to the title row, immediately beside the centered modal heading.
  - Both top guidance paragraphs, loaded-count/status text, and every preset name are left-aligned.
  - Unbound dropdown option remains `未绑定`; explanation stays in the top guidance.
- Regression test verifies title-row placement and all specified left alignment, in addition to the short unbound option.
- Guarded independent package release **49193419276 — SUCCESS**.
- Published only `preset.companion@1.0.3`; Test Core remains **0.3.475**, feed revision **3**.
- Immutable artifact `runtime/packages/preset.companion/v1.0.3/preset.companion.js`, SHA-256 `8b7978fda148c159fedb9905661a0659c732cb73a6a39e5ce224f8b39e24374c`, **22,410 bytes**.
- Release infra tests 17/17; Preset Companion scope 1/1; isolated build and remote artifact verification passed.
- Stable Core, Stable Loader, Bootstrap 1.0.6 unchanged. PR #207 remains Draft pending real-host acceptance.


## Preset Companion mobile layout · Test 1.0.4

- Mobile preset rows now use a two-line layout: preset name spans the full first row; the native reasoning-format dropdown and **新建** action share the second row.
- This is a scoped `max-width: 700px` layout rule. Desktop row layout remains unchanged; all colors, controls, and theme styling continue to come from SillyTavern.
- Regression test checks the mobile breakpoint, grid areas, row child structure, and concise `未绑定` option.
- Native field clarification: the bottom multiline field is `分隔符`; SillyTavern inserts it between reasoning content (after suffix) and the ordinary response body. It remains a native saved field, with copied defaults preserved.
- Publish only `preset.companion@1.0.4` to Test after package-scope CI passes.

release(package): request preset.companion 1.0.4 [release-package:preset.companion]


## Preset Companion reasoning-format help · Test 1.0.5 release request

- New-format popup now explains the native reasoning-format behavior:
  - With Advanced Formatting `自动解析` enabled, a response beginning with the configured prefix and closing with the suffix can be parsed into a separate reasoning block; remaining text stays as the normal reply.
  - Explicitly clarifies that formatting does not force the model to generate hidden chain-of-thought or reveal reasoning the model did not return.
  - Prefix and suffix field help identify the opening and closing markers and require matching the model's actual output.
  - Separator field help explains it is inserted between reasoning and normal reply when Tavern assembles conversation context, commonly a newline, and is not a parsing marker.
- The same package retains the mobile two-row preset layout: preset name on its own line, dropdown and Create button on the next line.
- Regression tests cover the explanatory copy, field-level help, and mobile layout rules.
- Publish only `preset.companion@1.0.5` to Test after the scoped CI passes.


## Preset Companion 1.0.5 release retry

- The first release attempt ran all 17 infrastructure tests successfully and built the package scope, but the feature test failed because the test queried a data-attribute helper selector instead of locating the helper inside its native label wrapper.
- The implementation itself renders the prefix/suffix/separator helper nodes; the regression assertion now locates each helper through the corresponding field's native label.
- Retry the guarded Test-only release for preset.companion@1.0.5; do not change Core, Loader, Stable, or Bootstrap.


## Preset Companion 1.0.5 editor-label correction

- Release attempt 49196062177 failed the scoped feature test: `createField()` constructed native label wrappers but returned only the input, so the wrappers (and newly added field-help text) were not attached to the popup.
- Corrected `createField()` to return both wrapper and input; the editor now appends the full native label wrappers, preserving the input values used by save/bind logic.
- The existing regression test now verifies that the prefix, suffix and separator explanations are actually rendered inside their fields.
- Retry only the guarded Test release for preset.companion@1.0.5.


## Preset Companion 1.0.5 Test publication complete

- Published `preset.companion@1.0.5` through guarded workflow **49196198844 — SUCCESS**.
- Test Core remains **0.3.475**; Test package feed revision **5**. Stable Core, Stable Loader and Bootstrap 1.0.6 unchanged.
- Immutable artifact: `runtime/packages/preset.companion/v1.0.5/preset.companion.js`; SHA-256 `025d325a9aad599be7bfd384f2a38bd0cae042bc48bb06f0c03eb3afcee7ab60`; **25,863 bytes**.
- Validation: release infrastructure tests 17/17; Preset Companion scope 1/1; isolated package build and atomic Test-feed verification passed.
- Mobile two-row preset list layout included: preset name on its own row; dropdown and Create button on the following row. Desktop layout unchanged.
- New-format popup explains reasoning-block marking, prefix/suffix matching and the Advanced Formatting `自动解析` requirement; clarifies it cannot force or reveal hidden thoughts; explains the separator's position between reasoning and normal reply in assembled conversation context.
- Prefix/suffix/separator field labels and contextual help are now rendered inside the native Tavern popup.
- PR #207 remains Draft pending real-host acceptance.

## Test Core 0.3.477 release gate — passed

- Release regression run **49213241712 — SUCCESS**.
- Stable Loader 2 distribution workflow **49213241627 — SUCCESS**. It correctly ran general npm/runtime tests and skipped Stable-only distribution build/promotion checks because working Core 0.3.477 differs from pinned Stable Core 0.3.473.
- Generated Core API v3 and Organizer bundles were rebuilt from the candidate source; both generated files carry the current candidate build.
- Runtime catalog top-level version and Core package version both equal **0.3.477**.
- Ready for guarded Test Core publication only. Stable Core 0.3.473, Stable Loader, and Permanent Bootstrap 1.0.6 remain unchanged.
- Real iPhone ST/TT acceptance remains required after publication.

## Canonical Test release retry

- The same validated Test Core 0.3.477 tree is now on canonical branch `rebuild/issue-194-mobile-debugger-incident-capture-20261214` so the guarded release workflow can verify its approved checkpoint ancestry.
- This is a branch-governance correction only; no source changes were made after the successful regression runs.

Checkpoint base reconciliation: the approved common ancestor with current main is `e32971f3e480982bf77c898d5f88023c1e400263`; the Test integration head remains a descendant on this issue branch.
