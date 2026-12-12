# Latest checkpoint · Issue #159 PC enlarged-avatar positioning and dimensions · 2026-12-12

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/issue-159-desktop-avatar-20261212`; base: `rebuild/organizer-test-integration-20261211` at `fe253343d17d415538fd5dab2db0ad07733a87dd`.
- Functional-only change. Navigation package **1.0.36**; this branch's Core baseline remains **0.3.463** / Test Loader **0.3.14**.
- Replaced the superseded desktop avatar left override with the exact Issue #159 CSS: `top: 50dvh`, `--leftPosition: 50dvw !important`, `translate: -50% -50% !important`, `width: max(400px,30dvw)`, `height: max(600px,45dvw)`.
- Scope: `@media screen and (min-width: 1000px)` only. The independent `.zoomed_avatar.draggable { z-index: 31 !important; }` rule is unchanged. No Core / Loader / Stable / Bootstrap changes.
- Regression assertions require the exact CSS, exactly one positioning rule, and no superseded `left: var(--leftPosition)` override.
- CI and Test host acceptance are pending; no pass or publication is claimed.
- **Priority decision:** functional Issues first. Performance Issues #143 / #158 and PR #161 remain deferred; no additional performance sampling or optimization before functional backlog completion.
- Next step: focused Navigation runtime tests and affected-runtime CI. Stable Core 0.3.369, Stable Loader 0.3.9 and Permanent Bootstrap 1.0.6 remain unchanged.

---

# Latest checkpoint · Combined Organizer Test candidate · Core 0.3.446 / Organizer 1.0.32 · 2026-12-11

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/organizer-test-integration-20261211`; base `rebuild/tle-runtime-20261206`.
- Test candidate source now includes:
  - Issue #127: responsive background list/grid view, preview fallback, lazy thumbnails and 64-item coverage.
  - Issue #146: direct background rename with no second confirmation, preserving extension and safety checks.
  - Issue #144: Theme Manager Lite UI theme group names preserved case-sensitively through Core persistence; stage-specific failure reporting.
- Test Core **0.3.446**; Organizer **1.0.32**; Test Loader remains **0.3.12**.
- Affected-runtime CI workflow now runs the runtime scopes even when shared Core changes trigger the full classification.
- Integrated CI, guarded Test publication and remote artifact verification are pending. Do not claim the 0.3.446 candidate is published yet.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, Permanent Bootstrap **1.0.6** remain unchanged.

## Next acceptance steps

1. Create the Draft integration PR against `rebuild/tle-runtime-20261206`.
2. Pass affected-runtime Core + Organizer scopes and full release regression.
3. Pass guarded Test release and remote verification for Core 0.3.446 / Organizer 1.0.32.
4. Verify background grid and direct rename in ST / TT, and Theme Manager Lite group sync in TT.
5. Only after all three features pass the same Test candidate in both hosts, consider Stable integration.


---

## Historical checkpoint · Test Core 0.3.427 published and remotely verified; Issue #141 visual acceptance pending · 2026-12-10

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/tle-runtime-20261206`; PR #125 remains Draft and unmerged.
- Current PR head before this checkpoint update: `22b47d092469c2911f9d44fe2a38d14a7853666b`.
- **Test Core 0.3.427** is published and remotely verified on the shared Test Loader 0.3.11 compatibility feed.
- Runtime package feed: **0.3.427**, 11 immutable packages. Navigation **1.0.26**; Information Station **1.0.20**.
- Core artifact source commit: `e7ae9a00e695589162fdf102496f0f399f4380d2`; 721,672 bytes; SHA-256 `4074715fa053ffb13ea4749f2b0f9eb878316083f36cbddd4752271ebebe3817`.
- Navigation artifact: 112,237 bytes; SHA-256 `6e1800e3c892a6771ea676d7025225ab9bb33c43c94000dd2c89a945e2205ab5`.
- Information Station artifact remains 1.0.20; SHA-256 `a5c3e5157138e2ab22529090eaa067838819ccd24ded0121898b04a332f9829a`.
- Test Loader **0.3.11** source commit: `1fb56cdd591d154ec9934d6504627323647d4ab9`; 47,511 bytes; SHA-256 `61f867c70bd36108e60219f49a7721db856943e0195d9416833e909a16e6f7ce`.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, and permanent Bootstrap **1.0.6** remain unchanged.

## Test Core 0.3.426 — Information Station button size

The exact user-requested rule is included in Test Core 0.3.427 through Information Station 1.0.20:

```css
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state {
  font-size: 0.8em;
}
```

No other Information Station row, button, panel width, spacing or layout style was changed for that request.

## Test Core 0.3.427 — Issue #141 additional CSS corrections

1. Chat Tools panel now uses `z-index: 10043 !important` so the compatibility-layer popup reset cannot override its layer.
2. Zoomed avatar positioning applies only at `min-width: 1000px` and uses the exact approved values:
   - `.zoomed_avatar.draggable { z-index: 31 !important; }`
   - `--leftPosition: 50dvw !important;`
   - `translate: -50% -50% !important;`
   - `left: var(--leftPosition) !important;`
   No additional width calculations or variables were added.
3. Navigation package advanced to **1.0.26**. Exact regression assertions cover the Chat Tools layer and desktop-only avatar rule.

## Validation and publication

- Affected Runtime / Chat Tools / Navigation tests: PASS.
- Push incremental regression [48361363618](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48361363618): PASS.
- Push full release regression [48361939151](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48361939151): PASS.
- Guarded Test release [48361938980](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48361938980): PASS.
- Remote Core, Test Loader and all 11 Runtime package SHA-256 / byte-length checks: PASS.
- Permanent Bootstrap 1.0.6 byte identity and publication contract: PASS.

## Remaining work and issue order

1. Continue Issue #141, the P0 Stable 0.3.369 visual-parity audit. The font-size, Chat Tools z-index and PC zoomed-avatar code changes are implemented and published, but still need visual confirmation. The remaining Engine Hub, Information Station, Quick Switch and Organizer parity checklist must be completed against `releases/v0.3.369/TLE.js`.
2. Issue #130's active-theme batch-delete/no-reload fix already exists in Draft PR [#140](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/140). Do not reimplement it; after the #141 parity gate, rebase/integrate its existing fix and complete Test delivery and host verification.
3. Preserve independent issues #126–#138; do not merge their scopes into the visual-parity work.

## Release invariants

- Do not promote Stable or alter Stable publication pointers.
- Do not update permanent Bootstrap 1.0.6.
- Keep ST and TT on the same shared Test feed.
- Keep PR #125 Draft until the user explicitly accepts the same candidate in both hosts.
- Test Core 0.3.421 remains rejected and must not be installed.

---

# Archived checkpoint · Test Core 0.3.417 remote-verified; ST/TT visual acceptance pending · Issue #141 · 2026-12-09

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/tle-runtime-20261206`
- PR #125 remains Draft and unmerged. Issue #141 remains open.
- Source/test commit: `77c43d14b518b8f9e88ac7709e89e633b9f927dc`; generated Core bundle commit: `4182299e3643adbce2f9367b492109eb558fa3c2`.
- Test artifact source commit: `8ff6b7b734ebb78e0119b74ab4036b219ccd0ae7`; manifest commit: `6b8b07fd17a9fb63df80c5e79453651c322cfa7e`.
- **Test Core 0.3.417 is published and remotely verified.** Test Loader 0.3.11 is pinned.
- Core SHA-256: `89e02e815899ed6db896ce85f7523949f7e6c57aebc5e84230bb2f085656c841`; UTF-8 bytes: 724,369.
- Runtime package feed: **0.3.417**, 11 immutable packages. Navigation **1.0.19**; Custom Quick Entry **1.0.1**.
- Shared compatibility branch head: `cee834f1debc015d0ba7f02a473363fc7838b420`.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, permanent Bootstrap **1.0.6** and Stable pointers remain unchanged.

## Canonical native navigation titles

The same nine names must appear in both the navigation rail and the Custom Quick Entry dropdown:

1. AI响应配置
2. API连接配置
3. 高级格式化设置
4. 世界书
5. 用户设置
6. 背景
7. 扩展程序
8. 用户设定管理
9. 角色管理

Legacy visible labels are normalized to these exact names.

## Release verification

- Guarded Test-only release: [workflow 48166676894](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48166676894) — PASS.
- Push release regression: [workflow 48166676916](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48166676916) — PASS.
- Full `npm test`: PASS.
- Local Test channel verification: PASS.
- Shared compatibility feed synchronization: PASS.
- Remote Core, Loader and all 11 Runtime package SHA-256 / byte-length checks: PASS.
- Source code head `77c43d14` previously passed all four Push/PR incremental and release-regression checks.
- PR checks on subsequent GitHub Actions-generated release commits returned `action_required` with no jobs; this is an approval gate, not a reported test failure.

## Remaining work

1. Install the same immutable Test Core **0.3.417** and Test Loader **0.3.11** in SillyTavern and TavernAI 2.4.
2. Verify the nine navigation labels and matching Custom Quick Entry dropdown options in both hosts.
3. Complete Engine Hub and remaining Issue #141 visual acceptance against `releases/v0.3.369/TLE.js`.
4. Keep PR #125 Draft and do not promote Stable until both hosts are accepted.

Issue #121 efficiency closure remains separate and incomplete.

## Guardrails

- Do not modify Stable Core 0.3.369, Stable Loader 0.3.9 or Bootstrap 1.0.6.
- Do not merge PR #125 or promote Stable before real ST and TT 2.4 visual acceptance.
- Do not mark Issue #141 complete until the same Test artifact passes visual acceptance in both ST and TT 2.4.
- Keep the nine navigation titles and Custom Quick Entry dropdown labels identical.

---

# Archived checkpoint · Native navigation labels and shortcut dropdown · Issue #141 · 2026-12-09

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/tle-runtime-20261206`
- PR #125 remains Draft and unmerged. Issue #141 remains open.
- Source commit: `77c43d14b518b8f9e88ac7709e89e633b9f927dc`; generated Core bundle commit: `4182299e3643adbce2f9367b492109eb558fa3c2`.
- Core API v3 candidate: **0.3.417**, build PASS, 724,369 bytes, 11 independent Runtime packages. It is not published.
- Candidate Navigation package: **1.0.19**. Candidate Session Shortcuts package: **1.0.1**.
- Published Test Core: **0.3.416**; Test Loader: **0.3.11**.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, permanent Bootstrap **1.0.6**, Stable manifests and Stable pointers remain unchanged.

## Canonical native navigation titles

The same nine names must appear in both the navigation rail and the Custom Quick Entry dropdown:

1. AI响应配置
2. API连接配置
3. 高级格式化设置
4. 世界书
5. 用户设置
6. 背景
7. 扩展程序
8. 用户设定管理
9. 角色管理

The label resolver covers native panel IDs, drawer IDs, nested drawer-content IDs, English titles and legacy labels. It normalizes older values such as 「AI 响应配置」「API 连接配置」 and 「世界/知识书」 to the approved names.

## Implementation

- `runtime/features/navigation/index.js`: standardized the native drawer title map and accessible title text.
- `runtime/features/session-shortcuts/index.js`: synchronized the native target dropdown with the same nine canonical names and normalized legacy visible labels.
- `runtime/features/navigation/entry.js` and `runtime/packages.json`: Navigation version **1.0.19**.
- `runtime/features/session-shortcuts/entry.js` and `runtime/packages.json`: Session Shortcuts version **1.0.1**.
- Added tests for all nine visible navigation titles, all nine dropdown options, legacy label normalization and package version consistency.
- The published `channels/test-runtime-packages.json` feed was not modified. New immutable package artifacts will be staged only during an approved Test-only release.

## Latest verified CI

- Push full release regression: [48163828143](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48163828143) — PASS.
- PR incremental regression: [48163840096](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48163840096) — PASS. Includes affected Runtime package tests, Core API v3 classic-script artifact and clean-clone checkpoint resume.
- PR full release regression: [48163840176](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48163840176) — PASS. Includes full `npm test`, update simulation, compatibility and publication guards.
- The Test release workflow was skipped as intended; no release was authorized or published.

## Remaining work

- Await explicit approval before publishing Test-only Core **0.3.417** with Navigation **1.0.19** and Session Shortcuts **1.0.1**.
- After approval, install the same immutable Test candidate in SillyTavern and TavernAI 2.4 and obtain explicit visual acceptance against Stable Core 0.3.369.
- Issue #121 remains separate and incomplete: migrate the API v2 module test/independent-release prototype to Core API v3 Runtime feeds, then prove one real module-only test/publish/ST+TT update cycle.

## Guardrails

- Do not merge PR #125 or promote Stable.
- Do not modify Stable Core 0.3.369, Stable Loader 0.3.9, Bootstrap 1.0.6 or Stable publication pointers.
- Do not publish Test 0.3.417 without explicit approval.
- Do not call Issue #141 complete until the same Test artifact passes visual acceptance in both ST and TT 2.4.
- Keep the nine native navigation titles and the Custom Quick Entry dropdown labels identical.

---

# Archived checkpoint · Engine Hub compatibility/help restoration · Issue #141 · 2026-12-09

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/tle-runtime-20261206`
- PR #125 remains Draft and unmerged. Issue #141 remains open.
- Source commit: `46d53bd314802d3841a4f153968b2f9fcc36e5eb`; generated Core bundle commit: `4182299e3643adbce2f9367b492109eb558fa3c2`.
- Core API v3 candidate: **0.3.417**, build PASS, 724,369 bytes, 11 independent Runtime packages. It is not published.
- Published Test Core: **0.3.416**; Test Loader: **0.3.11**.
- Stable Core **0.3.369**, Stable Loader **0.3.9**, permanent Bootstrap **1.0.6**, Stable manifests and Stable pointers remain unchanged.

## Latest verified CI

- PR release regression: [48155768655](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48155768655) — PASS. Includes full `npm test`, release guards, remote update-chain replay, Test feed and Stable artifact verification.
- PR incremental: [48155768741](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48155768741) — PASS. Affected runtime package tests, Core API v3 classic-script artifact, clean-clone checkpoint resume and full Core entry-cutover regression all passed.
- Core bundle synchronization: commit `4182299e` generated from the 0.3.417 Core build.

## Engine Hub restoration completed in source

1. **Compatibility Repair:** restored one native inline-drawer matching Stable 0.3.369. Removed the rebuild-only three-group grid and subheadings. The intro, individual checkbox explanations and dependent controls are back in their original vertical order.
2. **Compatibility controls:** restored opacity percentage display, panel-background source, color picker + HEX input, navigation text color picker + HEX input. Existing Host Compatibility API and persisted settings remain the owner.
3. **Explanatory copy:** restored Stable 0.3.369 descriptions and activation guidance for Home, Navigation Interaction, Navigation Style, Chat features, Information Station, optional packages, Fold and Diagnostics.
4. **Streaming row:** remains a single 「启用」 checkbox in the original first option column. Its description explicitly says it does not change Tavern's native streaming state.
5. **Layout details:** restored navigation width label/output/range/help order, Home and Navigation row spacing, Chat row spacing and the indented Fade bottom-padding option.
6. **Regression tests:** added checks for compatibility drawer structure, per-option help text, color/HEX synchronization, percentage output, navigation width DOM order and spacing.

## Remaining work

- Wait for explicit approval before publishing Test-only Core 0.3.417; do not overwrite the published Test 0.3.416 artifact.
- After approval, install the same immutable candidate in SillyTavern and TavernAI 2.4 and obtain explicit visual acceptance against Stable 0.3.369. CI is not real-host visual acceptance.
- Issue #121 remains separate and incomplete: migrate the API v2 module test/independent release prototype to Core API v3 Runtime feeds, then prove one real module-only test/publish/ST+TT update cycle.

## Guardrails

- Do not merge PR #125 or promote Stable.
- Do not modify Stable Core 0.3.369, Stable Loader 0.3.9, Bootstrap 1.0.6 or Stable publication pointers.
- Do not publish Test 0.3.417 without explicit approval.
- Do not call Issue #141 complete until the same Test artifact passes visual acceptance in both ST and TT 2.4.
- Keep the compatibility section as a single Stable-style native drawer; do not reintroduce grid grouping or remove explanatory text.

---

# Archived checkpoint · Stable 0.3.369 visual restoration · Issue #141 · 2026-12-08

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Branch: `rebuild/tle-runtime-20261206`
- Latest verified source/test HEAD: `ea7a9d3157b5273b2748d592d646ac2c191a6932`.
- Latest generated Core bundle: `9c6c04e8c65f8f9ac61bb58d545776434ed36f0d`; the latest Push sync job reports the generated bundle is already current, so no new bundle-only commit was required.
- PR #125 remains Draft and unmerged. Issue [#141](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/issues/141) remains open.
- Authoritative visual baseline: `releases/v0.3.369/TLE.js` (blob `28bde707cbcf4f8108fd1e15871b375d65973dcb`).
- Published Test Core `0.3.413` / Test Loader `0.3.11` predates the latest source fixes in `ea7a9d31`; it has not been overwritten or republished. A new immutable Test candidate is required after source-level parity work is complete.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, permanent Bootstrap `1.0.6`, Stable manifests and Stable publication pointers are unchanged.
- Automated CI success is not visual acceptance. The same final Test candidate still needs explicit acceptance in ST and TT 2.4.

## Latest verified CI — source/test HEAD ea7a9d31

All four workflows passed:

- Push incremental: [48078585575](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48078585575) — PASS.
- PR incremental: [48078594866](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48078594866) — PASS.
- Push release regression: [48078585561](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48078585561) — PASS.
- PR release regression: [48078595301](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48078595301) — PASS.

The Push `sync-generated-bundle` job reports “Generated Core bundle is already current.” No new generated artifact commit was needed.

## Code-level restoration completed in this pass

1. **World Info rendering:** fixed the invalid `insertBefore` reference that threw `NotFoundError`; five filter buttons append to their own filter bar, while “扫描绑定” remains in the original resource-operations row.
2. **Quick UI:** restored the dedicated `.tle-quick-close` class without Tavern `.menu_button` skin; desktop and iPhone popup dimensions are covered by assertions.
3. **Information Station:** quick-picker options use plain `.tle-quick-option` buttons, matching Stable rather than inheriting menu-button classes. 当前 API continues to show the model name only.
4. **Organizer heading/status:** removed the rebuild-only count badge from the resource heading and restored totals/selection summary to the original footer status row; restored the theme-sync icon-action class.
5. **Organizer resource rows:** restored section prefixes, World Info row class, avatar fallback structure, neutral status badge, global-status tooltip and group-tag accessibility/title text.
6. **Organizer group management:** restored the selected-group summary, bare numeric filter counts, original tooltips, confirmation wording, message class and icon-action button classes.
7. **Organizer header:** compared title/subtitle, tab order, right-side action group and relevant header CSS with Stable 0.3.369; the theme-sync control now retains its original icon-action class.
8. **Popup CSS:** compared the audited Global Search and Quick UI base selectors with Stable 0.3.369; no declaration differences were found in the audited rules.
9. **All TLE menu-button labels** retain `white-space: nowrap`; parent Flex/Grid wrapping and horizontal overflow behavior remain unchanged.

## Remaining work

- Continue the final surface-by-surface audit of every TLE-owned Quick Picker, popup and dialog, including exact iPhone geometry, selected states, scrolling and close behavior.
- Preserve the passing source/test baseline; do not redesign or add another CSS override layer.
- After source-level parity is complete, build a new immutable Test Core candidate newer than `0.3.413`; never overwrite an existing immutable artifact.
- Install the same new candidate in SillyTavern and TavernAI 2.4 and obtain explicit visual acceptance in both. Until then, keep PR #125 Draft and Issue #141 open.

## Guardrails

- Do not merge PR #125 or promote Stable.
- Do not modify Stable Core 0.3.369, Stable Loader 0.3.9, Bootstrap 1.0.6, or Stable publication pointers.
- Do not force parent `flex-wrap: nowrap`, add horizontal scrolling, or substitute parent wrapping for button-text no-wrap.
- Resume from the actual GitHub branch HEAD, not a SHA copied from an older chat.

## 2026-12-04 · Organizer Resources extraction — Test candidate

- Clean working branch: `feat/organizer-resources-module-20261204`, based on current `main` (`bded9c720e666f3ef264401198ebaabd463e550a`), merged into the feature branch with a two-parent commit.
- Test Core candidate: `v0.3.372`; Core now contains only a bridge to `organizer.resources` for background catalog/deletion and the chat-files page. The background/chat-file request, deletion, page rendering and lifecycle implementation live in `modules/src/organizer-resources.js`.
- Test-only module: `organizer.resources@1.0.0`, pinned in `modules/test.json` to immutable source Commit `f9f28b0fc9ba944ec907d69282275a52e315e521` (28,125 UTF-8 bytes; SHA-256 `6de6b440c58535f0f5ccbe9fca66968223bd3cfa7474d306fc2fb8a876f6b4e5`). It is not in Stable API v2.
- Background module protects both the global active background and the current chat-locked background. Chat-file module excludes group chats, protects the currently open chat, revalidates before deletion, loads shallow character metadata before checking default-chat pointers, repairs the default pointer, emits `CHAT_DELETED`, and removes Gallery pinned-chat references.
- Added module-level jsdom regression coverage and a Core boundary guard. PR #112 was merged; PR #113 and PR #114 subsequently corrected main-mode candidate validation and were merged. Post-merge main CI runs `47214478592` and `47213179617`, plus Test compatibility sync run `47213083403`, passed. The Test feed is pinned to Core v0.3.372.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, Test Loader `0.3.8`, and Permanent Bootstrap `1.0.6` remain unchanged.
- **Remaining Core separation:** Resource grouping, group assignment persistence/import/export, three-pane Organizer workspace and the Organizer parent drawer are still Core-owned. Next phase: extend `resource-catalog` with safe group read/write/backup operations, migrate the three-pane resource manager to `organizer.resources`, then introduce an `organizer` parent module to coordinate `organizer.resources` and `organizer.content`. Do not claim the full Organizer split is complete.
## 2026-12-04 · Clean Test candidate PR — preset streaming quick controls

- Clean branch: `feat/preset-stream-toggle-clean-20261204`, created directly from current `main` at `39512fb7ce71aef24e835e41b5a3aa124b1943b7`.
- Rebuilt the prior draft PR #107 as a minimal two-commit change instead of carrying its 49-commit history. Retained only the active v0.3.371 candidate; omitted the superseded, never-promoted v0.3.370 artifacts.
- Test Core candidate: v0.3.371; immutable artifact commit: `9e2ed614f3b0f5d828d163412560e1f950e91ba1`; UTF-8 bytes: 1,015,744; SHA-256: `9d47dca39c5e559fc1e1d9d44dd6a5773e446a93b7082742b500e7e44a578d08`.
- Information Station and preset quick-picker streaming controls share the native `stream_openai` state. The parked-panel TT fallback reads `chatCompletionSettings` and persists through `saveSettingsDebounced`.
- The earlier draft PR CI run `47166976561` passed. A fresh CI run is required for this clean branch before promotion or feed repointing.
- Added `tests/tle-stream-toggle-runtime.test.mjs`: executes the actual Core helper functions in jsdom and verifies native change/save, asynchronous preset `input`, both UI views, abort cleanup, TT parked-panel persistence and disabled fallback. This complements the structural placement guard; it does not replace real ST/TT device acceptance.
- Stable Core 0.3.369, Stable Loader 0.3.9, Test Loader 0.3.8 and Permanent Bootstrap 1.0.6 remain unchanged. Real ST / TT 2.4 device acceptance remains outstanding; do not promote to Stable before that check.

## 2026-12-03 · Stable module promotion and repository cleanup — Session Floor 1.0.11

- User confirmed the Test 1.0.11 deletion recovery and immediate Auto Hide behavior work in the target client.
- PR #104 promoted the exact Test module bytes to Stable API v2; merged Commit `3f9d2815b4b3684757d7eb76bed25921ddb9ae95`. Candidate CI `47087293042`, post-merge main CI `47087574083`, and Test Loader 0.3.8 feed sync `47087573929` passed.
- Immutable pin: Commit `50943f3a61365d0078d6950f4d2cc172fd5b7e33` (85,007 bytes; SHA-256 `0f8e3e8916d0bdbdc35fe6fdb84143e77a5a12c3a2cba0bc9b666b36abc39786`).
- Performance review: only two native event listeners while Auto Hide is enabled; no added polling, timer, or MutationObserver. Deletion reconciliation is event-driven and serialized through the existing Quick Hide path. The existing Hidden Floor Guard observer remains scoped to `is_system`.
- PR #105 merged at `3f54b8aab39dd1041ce0a447c1c0ad7944eefd97`. Candidate CI `47088252058`, post-merge main CI `47088477669`, and compatibility feed sync `47088477739` passed. Guarded cleanup run `47088477640` deleted five exact-SHA merged branches, including the temporary cleanup branch.
- Preserved the Test Loader 0.3.8 compatibility feed, historical archive, TT ChatSurface compatibility ref, and all unmerged performance / diagnostics / feature candidates.
- Stable API v2 only updates `session.floor@1.0.11`. Legacy `modules/stable.json`, Core 0.3.369, Stable Loader 0.3.9, Test Loader 0.3.8 and Bootstrap 1.0.6 remain unchanged.

## 2026-12-03 · Stable Loader v0.3.9 · 修复 0.3.351 被误判为最新版

- GitHub Raw 的 `main/latest.json` 与兼容 Test Feed 均已实测返回 0.3.368；发布文件和不可变 Core 源码版本正确。
- 根因位于 Stable Loader v0.3.7：首次启动 / Core 尚未注册时，`getActiveInstance()` 为 null，版本清单路由先请求 jsDelivr / Fastly 的 `@main` 分支别名；该缓存可能滞后并返回历史 0.3.351。
- 新 Stable Loader v0.3.9 将可变 `main/latest.json` 与 `main/loader/latest.json` 改为 GitHub Raw-only、有界重试；不可变源码仍保留 CDN 回退。新增真实 v0.3.351 历史清单回归模拟。
- Core 保持 0.3.368，最低 Loader 兼容要求仍为 0.3.7；Test Loader 0.3.8、Bootstrap 1.0.6 不变。现有 Bootstrap 1.0.6 会先恢复已缓存 Loader，再从 Raw 检查新 Loader 清单；不应要求用户重新导入 Core。
- 必须等 PR CI 完成后再确认 ST / TT 实机更新；若两端仍显示 0.3.351，收集版本与更新面板诊断报告，不再让用户重复采样。

## 2026-12-03 · Stable v0.3.368 published / historical artifact cleanup

- PR #96 merged at `86cd0db12bfe8ff8de3c7a6c683a5555165851fe`. Candidate CI 46929489502, main CI 46929737825 and Test Loader compatibility feed sync 46929737836 all passed, including downloaded-byte update-chain replay. Stable and Test Core are v0.3.368; Stable Loader 0.3.9 is a manifest-origin hotfix; Test Loader 0.3.8 and Bootstrap 1.0.6 unchanged.
- Performance phases 1–7 source/promotion complete; no repeat source audit or sampling required. Real-device theme coverage remains separate.
- Cleanup candidate removes only 30 superseded Test payload files (15 source/disabled-import pairs, 29,426,990 bytes from the current tree), preserving their CHANGELOGs and immutable Git history. Retain Stable 0.3.351 and Test 0.3.367 for convenient rollback, both active 0.3.368 artifacts, all active manifests, pinned source commits, loaders, Bootstrap, and fixtures. Require full cleanup CI before merging. Branch cleanup remains separately guarded; never delete unmerged work or the compatibility feed.

## 2026-12-03 · Phase 7 active checkpoint — Stable v0.3.368

- Phase 6 PR #95 merged at `fe0988afdcfe72be40cb067d5266893240044dc4`; full main CI 46927645589 and compatibility sync 46927645506 passed. Test v0.3.368 published.
- Stable promotion branch `release/stable-core-0.3.368-clean-promotion-20261203` starts at that exact main. No runtime changes, no performance re-audit, no new sampling. Stable artifact source commit `06f267c8d980f85bef07fd9b600b7711794c347d` holds byte-identical tested Core (SHA-256 6a0be37c0ab394d00f5b3f7d1cc7068df51d2b1638a58a2c34a4be6adb6cb73b). Nine production module pins match verified Test; two Test-only modules excluded.
- Stable 0.3.368 candidate manifests, installer, release-plan and fixed-pin regression expectations staged; all prior immutable artifacts retained for now. Loader/Bootstrap/legacy manifest unchanged. Do not merge until candidate CI passes; verify post-merge main CI and compatibility feed, then clean stale payloads/branches with exact references and open-PR guards. Real-device coverage remains separate.

# TLE Development Work State

Updated: 2026-12-02

## Current Stable promotion

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`.
- Release branch: `release/stable-core-0.3.350-clean-promotion-20261201`, created from current `main`.
- Current Stable Core: `v0.3.368`.
- Stable Loader Runtime: `0.3.9`.
- Bootstrap: `1.0.6` (unchanged).
- Legacy `modules/stable.json`: unchanged for Core v0.3.313 and earlier.
- Current published Test Core: `v0.3.366`; staged Phase 5 candidate: `v0.3.367`; Test Loader: `0.3.8`.
- Staged Test modules: `avatar.hd@1.0.1`, `gallery.home@1.1.21`, `session.floor@1.0.8`, `session.mask@1.0.6` (伪装侠), `session.companion@1.0.8`, `session.shortcuts@2.4.8`, `chat.fade@1.0.1`, `chat.scroll-bottom@1.0.1`.
- Stable Core `v0.3.368`, Stable Loader `0.3.9` and Bootstrap `1.0.6` are current.

## Stable API v2 — 9 production modules

1. `session@1.0.0`
2. `session.companion@1.0.3`
3. `session.shortcuts@2.4.2` — independent top-level module using Core `native-navigation`.
4. `session.floor@1.0.0`
5. `session.mask@1.0.1` — canonical source: `modules/src/session-mask.js`.
6. `organizer.content@1.0.0`
7. `gallery.home@1.1.20`
8. `chat.fade@1.0.0`
9. `chat.scroll-bottom@1.0.0`

HD Avatar and Core Services Smoke remain Test-only.

## Clean-source rules applied

- The promotion branch starts from current `main`; the 149-commit integration history is not merged wholesale.
- Test release snapshots v0.3.340–v0.3.349 are not copied into the Stable release tree.
- 伪装侠（Session Mask）v1.0.1 is consolidated into the canonical `modules/src/` source path; no candidate copy is published.
- Session Shortcuts v2.4.2 is promoted as an independent module and pinned by immutable Commit, SHA-256 and UTF-8 byte size.
- Core v0.3.350 is assembled from the authoritative Core source and module build inputs. New panels render native fold structures directly; legacy DOM migration runs only for panels retained from an older Core.
- Stable and Test manifests share identical pins for all nine production modules.

## Release verification gates

- Full `npm test` and Core build parity.
- Stable release-plan, Core source, disabled import package and `latest.json` consistency.
- Stable API v2 / Test Manifest production-module pin equality.
- Remote Core and all nine module source Commit / SHA-256 / UTF-8 byte-size checks.
- Downloaded Bootstrap → Stable Loader → Core update-chain replay.
- Post-merge Main CI must pass before declaring the release complete.

## Boundaries

- Do not modify Stable Loader Runtime 0.3.7 or Bootstrap 1.0.6.
- Do not rewrite legacy `modules/stable.json`.
- Do not promote HD Avatar or Core Services Smoke.
- Do not merge historical Test snapshots or abandoned feature branches into `main`.
- Keep the Test compatibility branch until its pinned loader dependency is retired.


## 2026-12-01 · Stable 0.3.351 clean promotion

- 从 main 单一基线建立清洁晋升分支；未合并旧测试分支的 45 个提交历史。
- 纳入 Stable 0.3.350 已完成的最终有效源码、9 个生产模块、Gallery Home 1.1.20、Companion 1.0.3、Session Mask 1.0.1 与对应回归。
- Session Shortcuts 2.4.3 新增按需原生扩展顶层折叠互斥托管；不操作嵌套子折叠，停用后移除监听。
- Stable Core 候选提升至 0.3.351；Stable Loader 0.3.7 与 Bootstrap 1.0.6 保持不变。
- 旧 Test Loader 0.3.8 仍依赖的测试兼容分支暂不删除；其余废弃分支与测试快照待正式合并及引用审计后清理。


## 2026-12-02 · Floor status consolidation and Session Mask rename

- Test-only `session.floor@1.0.5`: one dynamic status line is placed at the top of the Floor tab; it reports the active chat message count/mesid or Quick Hide validation/preview. The duplicate helper under Quick Hide and the repeated count below the hidden-range panel are removed.
- All original Floor actions remain: jump, range hide/restore, hidden-range summary/copy and Hidden Floor Guard recovery/acceptance controls. Quick Hide is additive.
- Test-only `session.mask@1.0.3` is displayed as **伪装侠**. The stable module ID, existing localStorage plan key, avatar IndexedDB store, saved plans and reversible display-layer behavior remain unchanged.
- Test Core `v0.3.355` carries the Core setting-label rename. Test Loader `0.3.8` remains unchanged. Stable Core `v0.3.351`, Stable Loader `0.3.7`, Bootstrap `1.0.6` and Stable API v2 pins remain unchanged.
- Next phase: real-data performance optimization using opt-in sampler reports. Priorities: narrow/merge overlapping Core observers; process HD Avatar mutations incrementally; reduce Session Shortcuts DOM triggers; profile Gallery Home observers; then optimize active Disguise Hero and Hidden Floor Guard work on long chats without weakening restoration/protection correctness. The old PR #74 is based on a stale main commit and is not to be merged as-is; recreate only validated changes on a fresh main-based branch.


## 2026-12-02 · Performance phase 1

- Test Core `v0.3.356` applies two low-risk observer cleanups: the theme/info observer no longer subscribes to `characterData`; the Advanced Formatting reasoning-disclosure observer disconnects and releases itself after successful initialization.
- Added `tests/tle-performance-audit.test.mjs` to protect both changes and assert Global Search's observer remains untouched in this patch.
- The static audit report is anchored to `main@247408df2faaa767f919ac7bfa2e28cca2eb9bb1`.
- Next performance target: Global Search observer lifecycle/scope, preserving highlight recovery after navigation. Then HD Avatar incremental mutation processing, Session Shortcuts body-observer guards, Gallery popup observer guards. Mask Hero/伪装侠 and Hidden Floor Guard full-scope processing require opt-in sample evidence before higher-risk refactors.


## 2026-12-02 · Streamed / non-streamed performance samples

- User supplied two opt-in samples: first is streamed generation (555.8 s, 2,981 browser Long Tasks, 395.0 s aggregate Long Task duration); second is non-streamed (154.7 s, 188 Long Tasks, 21.8 s aggregate duration). Long Tasks are page-wide and must not be attributed solely to TLE.
- Streamed sample's largest measured TLE observer was `core.advanced-formatting.body` (6,603 calls / 2,297.8 ms), followed by `core.chat-shortcut.body` (10,001 / 394.2 ms) and `core.reasoning-format.body` (6,565 / 294.1 ms). Global Search was only 7.1 ms; do not prioritize it ahead of these findings.
- Non-streamed sample's largest observer totals were `core.chat-shortcut.body` (235 ms) and `session.shortcuts.native-targets` (166.9 ms). `session.floor.verify` ran 3 times, averaging 831.2 ms with a 2,005.6 ms maximum.
- Test Core v0.3.357 scopes Advanced Formatting and Reasoning Format observers to `#top-settings-holder` (with `document.body` compatibility fallback). Session Floor v1.0.6 adds nested phase timings for IndexedDB read/write, fingerprint generation, analysis and UI update. No protection algorithm or user-visible action was changed.
- Next: user recollects comparable streamed/non-streamed samples on v0.3.357. Use the new `session.floor.verify.*` phase rows to determine whether the long verification is IndexedDB latency or synchronous matching work before changing its algorithm.

## 2026-12-02 · Performance phase 2 · Test Core v0.3.358

- Streamed sample showed core.advanced-formatting.body at 6,603 callbacks / 2,297.8 ms; non-streamed sample showed core.chat-shortcut.body at 235 ms and session.shortcuts.native-targets at 166.9 ms.
- Advanced Formatting and Reasoning Format observers now share the native #top-settings-holder mutation root, with a document.body fallback only when the native root is absent. This removes chat-stream mutations from their observed subtree while preserving settings mount/unmount detection.
- session.floor@1.0.6 reports separate session.floor.verify.indexeddb-read, fingerprints, analysis, indexeddb-write and ui timings. Protection matching, backup and restore behavior are unchanged.
- Test Core v0.3.358 is pinned to the immutable staged artifact; Test Loader 0.3.8 remains unchanged. Stable Core v0.3.351, Stable Loader v0.3.7 and Bootstrap 1.0.6 remain unchanged.
- Next user validation: repeat comparable streamed/non-streamed samples on v0.3.358; use the new Floor phase rows before deciding whether IndexedDB latency or synchronous matching needs further optimization. Continue with Chat Shortcut and Session Shortcuts observer scope after collecting a new sample.


## 2026-12-02 · Performance phase 4D · Disguise Hero incremental processing

- Test-only `session.mask@1.0.5` replaces per-mutation full-chat `.mes` scans with message-level mutation batches. Initial apply and explicit full invalidation retain a full scan; ordinary text/attribute mutations process only the affected message.
- Latest-N scope uses a cached ordered message array, index map and scope-membership set. Added, removed and moved messages update the cache from MutationRecords; processing is limited to directly changed messages and the exact floors entering or leaving the latest-N window. Unchanged in-scope messages are not reprocessed.
- Removed messages restore reversible name, body and avatar overlays before detached references are released. Disable, chat switch and module destroy clear pending frames, observers, listeners, message-order/scope caches and object URLs.
- Regression coverage includes streamed text, no full-chat query during latest-N updates, append/delete boundary transitions, unchanged in-scope floor isolation, removed-message restoration, existing global/range/floor rules and reversible avatar/name/body handling. Test Manifest pins the immutable source Commit, SHA-256 and UTF-8 byte size.
- Test Core `v0.3.361`, Test Loader `0.3.8`, Stable Core `v0.3.351`, Stable Loader `0.3.7` and Bootstrap `1.0.6` remain unchanged. This is a Test-only module update. Real-device performance sampling is still required before claiming a numerical speedup.


## 2026-12-02 · Performance phase 4C · Gallery Home popup observer

- Test Core v0.3.361 and Test Gallery Home module 1.1.21 narrow the native settings-popup observer from body-wide subtree observation to direct document.body childList changes.
- Existing dialogs are still scanned once at initialization. Newly added body nodes are inspected for a dialog.popup themselves or inside a newly added wrapper; removed dialogs/wrappers still run cleanup. The callback no longer inspects record.target or scans the body on every mutation.
- Stable Gallery Home remains pinned at 1.1.20 in Stable API v2; the Test manifest alone advances to 1.1.21. The Stable pin is explicitly protected in the module-manifest and Stable-release verifiers.
- Full-source regression, dynamic popup attachment, module build/source parity, Test manifest hashes, immutable Stable pins and remote update-chain checks passed on push run 46843094161.
- Stable Core v0.3.351, Stable Loader 0.3.7, Test Loader 0.3.8 and Bootstrap 1.0.6 remain unchanged.
- Next: optimize 伪装侠 so ordinary message mutations reprocess only affected message nodes, with correct latest-scope boundary transitions and removed-message cleanup.


## 2026-12-02 · Performance phase 4B · Core Chat Shortcut

- Test Core v0.3.360 keeps the same body MutationObserver roots and options, including childList/subtree plus class/style/hidden/aria-hidden attribute detection.
- The callback now iterates MutationRecord NodeLists directly, removes temporary array spreads, and hoists routine-chat/node filters out of the callback. Native drawer, popup, #form_sheld, #chat, TLE-owned surface and external fullscreen checks retain their previous branches.
- This is a per-callback allocation/processing optimization; it does not claim to reduce observer callback count. A comparable post-update sample is still required to quantify the runtime change.
- Full-source regression, Core build parity, Stable-equivalence normalization, Test Core/import metadata, pinned module checks and remote update-chain simulation passed on push run 46841108216.
- Stable Core v0.3.351, Stable Loader 0.3.7, Test Loader 0.3.8 and Bootstrap 1.0.6 remain unchanged.
- Next: narrow Gallery Home's native settings-popup observer to actual popup insertion/removal events, then reduce 伪装侠 repeated whole-chat processing using per-message mutation batches.


## 2026-12-02 · Performance phase 4A · HD Avatar incremental processing

- Test Core v0.3.359 keeps the initial full avatar scan, but ordinary DOM mutations now process only newly inserted avatar images or existing avatar images whose attributes changed; it no longer re-runs the document-wide avatar selector scan for each such mutation.
- Test-only avatar.hd@1.0.1 is synchronized to the same authoritative engine source as the Core fallback and pinned by immutable Commit, SHA-256 and UTF-8 byte size.
- Regression coverage verifies dynamically inserted Gallery/Home avatars still load, TT native handling remains bypassed, AvatarDeblur compatibility and failure fallback remain intact, and incremental insertion does not invoke a document-wide avatar query.
- The Stable Core v0.3.351, Stable Loader 0.3.7, Test Loader 0.3.8, Bootstrap 1.0.6 and Stable Manifest remain unchanged.
- Push regression CI Run 46838866957 passed; the matching PR checks are in progress.
- Next: investigate Core Chat Shortcut observer callback cost without weakening native drawer, popup or external fullscreen-surface detection; then narrow Gallery Home popup observation and reduce 伪装侠 whole-chat reprocessing.


## 2026-12-02 · Performance phase 3 · Test module follow-up

- User's post-v0.3.358 sample: 138.8 s; 148 browser-wide Long Tasks / 17.66 s aggregate / 825 ms maximum. These are host-page totals, not TLE attribution. JS Heap increased by 70.9 MB between snapshots; this alone is not leak evidence.
- Advanced Formatting measured 37.9 ms / 119 calls and Reasoning Format 7.4 ms / 105 calls. Compared with the earlier streamed sample, time-normalized rates are substantially lower, but the workloads were not controlled A/B tests.
- Hidden Floor Guard verification: 951.1 ms across 4 calls; IndexedDB read accounted for 948.1 ms across 3 calls. Fingerprint/analysis and UI work totaled about 1.4 ms. Do not rewrite fingerprint matching or protection semantics; first split open, get-request and transaction-tail waits.
- Test-only `session.floor@1.0.7` adds `session.floor.verify.indexeddb-open`, `.indexeddb-get` and `.indexeddb-transaction-tail` timing. No storage schema, backup, matching, restore or protection behavior changed.
- Test-only `session.shortcuts@2.4.8` observes only `#top-settings-holder` direct children, direct drawer structure and each native toggle subtree; drawer content mutations no longer trigger target discovery. Regression covers late top-level drawers, nested extension content and replaced icons.
- `session.companion@1.0.5` and `session.mask@1.0.4` add first-line `<small>` descriptions within their Session tabs. No panel nesting, data keys or feature behavior changed.
- Test Core v0.3.358 / Test Loader 0.3.8 remain unchanged. Stable Core v0.3.351, Stable Loader 0.3.7, Bootstrap 1.0.6 and Stable Manifest remain unchanged.
- Next validation: collect another comparable sample after these module updates. Use the three new IndexedDB subphases to identify whether time is spent opening the database, completing the get request or waiting for transaction completion. Do not add a cache or skip durable reads until cross-tab and protection correctness are verified.


## 2026-12-02 · Long Task attribution diagnostics

- Test Core v0.3.362: opt-in performance report v2 with bounded Long Task/LoAF details, sanitized script and function attribution, synchronous TLE overlap, generation-event windows and stream-event counts (never event payloads).
- Generation overlap is temporal evidence, not causal attribution; unsupported browser APIs degrade independently. Async wait time is not treated as synchronous execution.
- Stable and module pins remain unchanged. New real-world samples are required to identify the dominant page-wide cost.


## 2026-12-02 · Session Companion preset restoration regression

- Test-only `session.companion@1.0.6`: defer prompt-state preflight until after the plan's native preset field is applied; when a plan stores only role-specific prompt state, automatically load the preset named by that snapshot before restoring identifiers.
- Reject inconsistent explicit preset selection vs. prompt snapshot instead of silently applying state to the wrong preset. Wait for native preset application and verify the loaded preset before restoring role-specific switches.
- Remove the redundant API source selector from Companion. The native connection profile remains the single source of truth for API source; model choices are read after profile application.
- Stable Companion `1.0.3`, Stable Core `0.3.351`, Stable Loader `0.3.7`, Test Core `0.3.362`, Test Loader `0.3.8` and Bootstrap `1.0.6` remain unchanged.


## 2026-12-02 · Performance sampler v3 correction

- Test Core `v0.3.363`: cap expensive Long Task/LoAF detail generation and TLE overlap scans at retained detail limits while preserving full aggregate counts and durations.
- Record each generation interval independently with its own stream-event count and timing; distinguish successful listener registration from actual event receipt.
- Treat generation attribution as unknown until a real generation-start event is observed; absence of stream events is explicitly not proof of non-streaming.
- Add sample-window and generation-window per-minute normalization to make differently sized samples more comparable.
- Regression coverage exercises detail overflow, per-generation stream evidence, no-event fallback and normalized metrics.
- Test Loader `0.3.8`, Stable Core `0.3.351`, Stable Loader `0.3.7`, Bootstrap `1.0.6` and independent module pins remain unchanged.


## 2026-12-02 · Performance sampler v4 follow-up

- Test Core `0.3.364`: resolve pre-first-generation Long Task / LoAF entries as generation-outside after the first real generation-start event is observed.
- Keep generation-unknown classification when no generation-start event is observed for the entire sample.
- Backfill both summary counts/durations and retained detail `duringGeneration` fields; expose `preGenerationEventsReclassifiedAsOutside`.
- Regression tests cover pre-generation entries, in-generation entries and a silent sample with no generation events.
- Test Loader `0.3.8`, Stable Core `0.3.351`, Stable Loader `0.3.7`, Bootstrap `1.0.6` and independent module pins remain unchanged.


## Active checkpoint · Performance attribution v5 (2026-12-02)

- Base: main b7a0d784, Test Core 0.3.364. User requires actionable attribution, not another timing-window-only fix; no repeated user sampling prerequisite.
- Acceptance: aggregate EVERY delivered LoAF script entry independently of detail cap; bounded source/function/entry rankings and explicit overflow; retain worst long tasks/frames; distinguish per-sample opaque Blob identities, unknown sources and path-based ownership evidence; retain browser source character position when exposed; report measured TLE synchronous callbacks separately from async elapsed waits, rendering/layout, and profiler processing overhead. Never add overlapping measurements into a purported CPU share.
- Preserve privacy, no global monkeypatch or polling, browser fallback; verify overflow, late hot source, anonymous/Blob separation, no attribution, duration accounting and release parity. Browser LoAF cannot expose all task stacks; named ownership of opaque external scripts and full TLE deferred-work instrumentation remain separate evidence/coverage tasks until verified.
- Status: source, focused mock regression, Core, release artifacts and manifest committed; GitHub full CI and compat feed verification pending; not yet published. Stable, loader, Bootstrap and module pins unchanged. Resume from this branch, not another audit.

- Implemented in branch: all delivered LoAF script entries aggregate independently of detail cap; bounded identity and rank maps with overflow; worst 20 events; verified loader module Blob ID/version mapping, opaque sample-local IDs for unregistered sources; Core deferred-work labels; observer processing overhead and panel top-three source summary. Focused mock tests passed including 132+ frames, late hot source, identity overflow and absence of exposed script details. Full call-stack ownership, complete instrumentation of all TLE functions and phase-specific rankings beyond generation overlap remain limitations, not falsely marked complete. No new user sampling required for source-level progress.


## 2026-12-02 · Phase 5 measured-hotspot continuation (development only)

- Baseline main `705887d` / Test v0.3.366, report v5: 120.9 s, 124 Long Tasks (17.89 s), 161 LoAF (29.14 s); second generation observed 4,705 stream events. User supplied the previous analysis; no additional baseline resampling is required.
- Reported hotspots: Core chat-shortcut refresh 2,302 ms / 149 calls; floor-zero 915 ms; quick-picker click 1,034 ms; Companion role switch 502.7 ms; Fade 660 ms; Scroll Bottom 415 ms. These are attributed elapsed observations, not disjoint CPU shares.
- This development checkpoint fixes sync generation classification, increases LoAF details to 200, and records actual Core version. Includes focused regression cases; full CI not yet verified. No channel promotion, release pin, Loader or Stable changes.
- Next: instrument quick-picker catalog/render/apply; optimize Core chat-shortcut refresh and floor-zero first; then Fade, Scroll Bottom, Companion and quick-picker based on evidence. Treat IndexedDB elapsed waits separately. Preserve functionality and clean authoritative sources; verify full regression before publishing Test; one final comparable runtime sample after implementation.


## Active checkpoint · Phase 5 source changes staged as v0.3.367

- Development branch `perf/phase-5-diagnostics-20261202`, base main `705887d`. All six measured hot paths have a first-round source-level improvement; diagnostic v6 includes generation classification, 200 LoAF details and runtime Core version.
- Core: read-only hit-stack detection (legacy exact pointer-events restore fallback), duplicate visibility/layout read elimination, idempotent shortcut state writes; floor-zero geometry read batching and text-only mutation filtering; quick-picker per-phase timings, single-pass group assignment, detached list assembly and busy-state in-place disabling.
- Fade 1.0.1: coalesced refresh frames, unchanged native mask retention and reused wallpaper variables with cleanup on mode/chat transitions. Scroll Bottom 1.0.1: idempotent attribute writes. Companion 1.0.8: reused role snapshot, batched render, skip inactive-page apply-state rebuilds.
- Test manifest pins the three updated modules by immutable Commit, SHA-256 and byte length; v0.3.367 Core/importer/authoritative source checked equal byte-for-byte; Stable pins untouched. Regression tests cover generation classification, hit stack/fallback, geometry cleanup, picker order/filter/busy state, Fade coalescing/cleanup, Scroll Bottom no-op mutations and Companion single-read role change.
- Status: candidate staged, not released; full GitHub CI/remote verification not yet observed. Do not advance the compatibility feed or merge before verification passes. Container cannot clone GitHub (DNS unavailable), so use GitHub Actions. If CI fails, fix on this branch, preserve immutable artifacts (increment candidate version if changing their bytes), and resume from this checkpoint rather than re-audit. No repeated baseline sample prerequisite. Final comparable runtime sample after successful Test publication; numerical speedup not yet claimed. After Phase 5 validation, finish lifecycle audit and clean Stable promotion separately.


## 2026-12-03 · Phase 6 checkpoint — v0.3.368 candidate

- Phase 5 PR #94 merged `2de2966ad8d7f3466ffc862fb0db4fee83d91485`; CI run 46915081242 passed, Test Loader 0.3.8 compatibility feed confirmed v0.3.367.
- User supplied v0.3.367 report v6: 290.3 s sample, 267.4 s single swipe generation, 4708 stream events. Shortcut frame 254.5 ms / 75 calls (baseline 2300.9 ms / 149), floor-zero frame 39.1 ms / 8 (baseline 914.3 ms / 26). Identified Fade 26 ms and Scroll Bottom 28.6 ms in LoAF; Companion role callback 515.8 ms; info-station-associated frame callback 677.8 ms. Different sampling windows prevent attributing entire page changes to the version.
- User decision: do not investigate the unexposed timer source further. No global timer interception, diagnostic expansion or new baseline sampling. Unknown ownership is not proof of non-TLE ownership.
- Phase 6 source candidate: info-station hidden-resource reads skipped; existing rows indexed once and unchanged DOM/storage writes suppressed; row identity, keyboard focus, native navigation preserved. Companion 1.0.9 shares data snapshots within synchronous role selection and baseline restoration; no redundant save for absent active record; native render retained when changed. Cancel pending info RAF on unload; clear role timer handle after execution/unload. Remaining general lifecycle audit and release cleanup are separate from this targeted change.
- Candidate v0.3.368 Core `2694371d` and companion `b5383907` pinned on development branch; Core/installer/source byte parity and SHA-256 verified. Tests added for no-op DOM writes, hidden data reads, RAF cancellation and snapshot reuse. Full CI not yet verified. Stable 0.3.351 and loaders unchanged. Do not merge/publish without CI. No claim of measured v0.3.368 speedup. Proceed from CI outcome rather than repeat source work; then complete bounded lifecycle cleanup and Stable integration.


## Phase 6 final candidate checkpoint

- PR #95 still open. The published main and Test Loader compatibility channel were both verified at v0.3.367; no v0.3.368 publication has occurred. Keep the unpublished v0.3.368 version and rebuild only its candidate artifacts, preserving prior commit history.
- Final candidate source commit `7a8228abf905b37ad8c81c9bb19a310f88ffafc7`, SHA-256 `6a0be37c0ab394d00f5b3f7d1cc7068df51d2b1638a58a2c34a4be6adb6cb73b`, 1,008,163 bytes; source, importer and release artifact match. Companion 1.0.9 unchanged.
- Added reasoning disclosure abort/restore on both frames and regression coverage (abort before each frame, normal finish, originally-open state), reasoning-cache no-op writes, actual-role auto-apply snapshot and same-role non-application tests.
- Bounded lifecycle review: existing Core destroys layout/shortcut/floor/diagnostic RAFs, search observers and timers, native fold/workspace state and module resources; global-search observer remains deliberately unchanged (10.3 ms over the latest entire sample; retains highlight recovery). No unknown-timer attribution work.
- CI blocker: GitHub API returned no pull_request/push workflow runs for earlier candidate heads, including PR merge ref, and local git access fails DNS. Full CI is not verified; do not merge or promote Stable until the new candidate passes. Resume from latest PR #95 head; no repeated source audit or user resampling.

## 2026-12-09 · Core 0.3.415 native drawer regression fixes

- Working branch: `rebuild/tle-runtime-20261206`; PR #125 remains Draft. Base Test Core 0.3.414 remains published and immutable.
- Commit `80103c61`: Engine Hub `makeInlineDrawer()` no longer registers a second pointer-click handler for Tavern's native `.inline-drawer-toggle`. The native host owns pointer clicks; the local Enter/Space fallback remains and stops propagation. Programmatic `setOpen()` remains available.
- Commit `69c374f2`: while TLE navigation is active, disable the original Tavern drawer's `hide-scroll` animation and `height/display` transition, scoped to `#top-settings-holder > .drawer > .drawer-content`. TLE-owned Engine Hub drawers are outside this selector.
- Commit `46f6c911`: source candidate advanced to Core 0.3.415 and Navigation 1.0.18. Stable Core 0.3.369, Stable Loader 0.3.9, Test Loader 0.3.11 and Bootstrap 1.0.6 are unchanged.
- Added focused runtime tests for native click ownership and the scoped drawer-motion override.
- CI: push full release-regression run 48130829585 passed. Push incremental run 48130829805 was cancelled by subsequent commits; the full release-regression workflow does not execute the runtime-scope test runner, so the two new runtime tests are **not yet verified**. A `[full-runtime]` checkpoint commit is required to run all runtime scopes.
- Next: run and inspect the full runtime-scope regression; fix any failures before starting the separate Information Station streaming-toggle work from Issue #136. Do not publish 0.3.415 or promote Stable before the required checks pass.

## 2026-12-09 · Issue #136 — Information Station streaming shortcut

- Separate tracking branch: `feat/information-station-stream-toggle-20261209`.
- PR #142 was merged as `82191e29` into `rebuild/tle-runtime-20261206`; Issue #136 remains separately tracked from PR #125, and its implementation is now integrated into the rebuild branch.
- Confirmed the functional toggle race: the Information Station document-level `input` listener called `render()` before the checkbox's `change` handler. That render read the old native `stream_openai` value and restored it over the user's new checkbox value. The document refresh now ignores events originating from `[data-tle-stream-toggle]`; the toggle's own change handler remains responsible for writing and synchronizing native state.
- The preset row now gives the preset button, streaming checkbox, and jump button explicit grid tracks; the checkbox label and input stop click propagation so the toggle cannot activate surrounding drawer / quick-picker click handlers.
- Added the Issue #136 setting: one `流式传输 → 启用` switch, default enabled, persisted as `streamingShortcutEnabled` in Information Station module settings. It hides only the Information Station shortcut. It does not change native `stream_openai`, does not create TLE-owned streaming state, and does not hide or modify the preset quick-picker toggle.
- Core source candidate: 0.3.416; Information Station package: 1.0.13. Test 0.3.414 remains immutable; Stable Core 0.3.369, Stable Loader 0.3.9, Test Loader 0.3.11 and Bootstrap 1.0.6 remain unchanged.
- Added module-level persistence / rollback / visibility tests, Engine Hub UI tests, and real checkbox input-order / click-propagation regression coverage. Runtime-scope CI and ST / TT 2.4 visual acceptance are still pending; do not merge or publish until those checks pass.
- PR #142's affected-runtime job was skipped while it was a stacked PR; after it merged, PR #125 ran the main-targeted runtime checks. This was integration into the rebuild branch only, not a Test publication or Stable promotion.


## 2026-12-09 · Core 0.3.416 runtime CI passed; awaiting host acceptance

- Latest verified source/test commit: `52a995cc3a44d19a10a92db09537f960eecabdbf`; PR #125 remains Draft.
- Issue #136 PR #142 merged as `82191e29` into `rebuild/tle-runtime-20261206`; Information Station package `1.0.13`, Navigation `1.0.18`, Core `0.3.416`.
- Corrected the existing Engine Hub test harness to model Tavern's document-level `.inline-drawer-toggle` delegate. The runtime code continues to leave pointer clicks to Tavern; no duplicate click handler was reintroduced.
- Push release regression `48136769732`: PASS.
- PR release regression `48136782906`: PASS.
- Push incremental regression `48136769588`: PASS.
- PR incremental regression `48136782725`: PASS. All 15 isolated runtime scopes passed, including Core, Navigation and Information Station.
- Core API v3 build: PASS, `706561` bytes, 11 independent packages. Bootstrap `1.0.6` byte-identity contract: PASS.
- The three requested source-level fixes are implemented and automated regression-verified. This does not constitute visual acceptance.
- Still pending: explicit same-candidate visual acceptance in SillyTavern and TavernAI 2.4. Do not publish Test Core `0.3.416`, merge PR #125 into `main`, or change Stable `0.3.369` until the user accepts the actual UI.

## 2026-12-09 · Core 0.3.416 CI validation passed

- PR #142 (Issue #136) is merged into `rebuild/tle-runtime-20261206`; PR #125 remains Draft and unmerged.
- PR incremental run `48136782725`: PASS. The full affected-runtime job executed and passed Core, Navigation, Information Station, and the other runtime scopes.
- Confirmed in the job log: `engine-panel-native-fold.test.mjs`, `native-drawer-motion.test.mjs`, `stream-toggle-visibility.test.mjs`, and `engine-panel.test.mjs` all executed and passed.
- Full Core entry-cutover regression: PASS. Full release regression: PASS. Core API v3 classic-script artifact and immutable Bootstrap 1.0.6 contract: PASS.
- Working candidate is Core `0.3.416`, Information Station `1.0.13`, Navigation `1.0.18`. Published Test remains `0.3.414` until the guarded Test-only release finishes.
- Next: publish Test Core `0.3.416` with the guarded release pipeline. After remote SHA-256 / byte-length / Loader verification, request ST and TT 2.4 real-host validation. Stable Core `0.3.369`, Stable Loader `0.3.9`, Test Loader `0.3.11`, and Bootstrap `1.0.6` remain unchanged.

## 2026-12-09 · Guarded Test Core 0.3.416 release completed

- GitHub Actions run `48139346673`: PASS. Test Core `0.3.416` was published to the Test Loader `0.3.11` compatibility feed.
- Immutable Core artifact: `test-releases/v0.3.416/TLE.js`; source commit `3362e2ef7ee3f615717b6e7bf5cad3a838305c99`.
- Remote Core artifact verification: `706561` UTF-8 bytes; SHA-256 `569c8e0fcccbd9ca4618b3124016d8731e62b8b17c6b61410196496dd365634f`.
- Test Runtime package feed: `0.3.416`; Navigation `1.0.18`; Information Station `1.0.13`; all pinned package artifacts verified.
- Test Loader `0.3.11` remote artifact and installer synchronization: PASS.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, and Bootstrap `1.0.6` were not changed.
- Next: explicit visual acceptance of this same Test candidate in SillyTavern and TavernAI 2.4. Keep PR #125 Draft and do not promote Stable until acceptance.



## 2026-12-09 · Issue #141 — Engine Hub heading parity and streaming row layout

- Baseline: `releases/v0.3.369/TLE.js`; working branch: `rebuild/tle-runtime-20261206`.
- Confirmed mismatch: Stable section headings use native `<strong>` / `<b>`; rebuild used eight `<h3>` headings, inheriting browser-default larger font and margins. Restored the original semantic elements and adjusted the drawer wrapper to preserve the heading correctly.
- Confirmed streaming row mismatch: its two-column override put the only `启用` checkbox in the far-right Jump column. Removed that override and the unused modifier class. The row now inherits the original provider grid, so its single checkbox occupies the first option column; no placeholder controls are created.
- Added Engine Hub tests for original heading semantics, expected section labels, one streaming Enable control, and the original grid contract.
- Core source candidate advanced from `0.3.416` to `0.3.417`; generated bundle and CI are pending.
- No Test release yet for 0.3.417. Published Test 0.3.416 remains immutable. Stable Core `0.3.369`, Stable Loader `0.3.9`, and Bootstrap `1.0.6` remain unchanged.
- Next: wait for generated bundle sync and both PR/push regression workflows; then guarded Test-only publication and ST/TT 2.4 visual acceptance. Continue the remaining Issue #141 audit; PR #125 stays Draft.

- Follow-up CI finding: the existing `engine-panel.test.mjs` still asserted that the streaming row must have its own compact two-column layout. Replaced that stale assertion with a check that the streaming row uses the original provider grid. This corrects the test expectation; the source change remains as designed.


## 2026-12-09 · Core 0.3.417 source parity fixes — CI passed

- PR #125 head: `3547fbb7d06657358f0f1a46f470da369cb380c8` (Draft, not merged).
- Engine Hub: restored eight section headings from browser-default `<h3>` to the Stable 0.3.369 `<strong>` treatment; adjusted the drawer wrapper accordingly.
- Information Station: removed the streaming row's special two-column grid override and unused class. The single `启用` control now occupies the first provider-option column; no Display/Quick/Jump placeholders.
- Updated the stale test that required the incorrect two-column layout.
- Generated Core API v3 bundle: `0.3.417`, `706439` bytes, 11 independent Runtime packages.
- CI PASS: push affected-runtime `48147375506`; push release regression `48147375496`; PR affected-runtime `48147391017`; PR release regression `48147391091`.
- Test Core `0.3.417` is built but not published. Test `0.3.416` remains the current immutable published candidate. Stable `0.3.369`, Stable Loader `0.3.9`, and Bootstrap `1.0.6` unchanged.
- Next: await explicit approval for Test-only `0.3.417` publication, then validate that same candidate in ST and TT 2.4. Continue remaining Issue #141 parity audit. PR #125 remains Draft.


## 2026-12-10 · Issue #134 — Test / Stable Loader quiet-update candidates

- Working branch: `rebuild/tle-runtime-20261206`; candidate code checkpoint: `d69973c4ac2ae0343c9d9b86ae7fc60b745d9982`.
- Test Loader 0.3.12 remains an unpublished candidate. Real Loader IIFE lifecycle tests cover verified Blob fallback after remote script transport failure, rollback after Core ready-barrier failure, HTTP 503 preservation of the running Core, same-byte-length SHA-256 tampering rejection, first-install authorization, quiet healthy-cache restoration, 120-second persisted startup throttling, and persistent manual stop.
- Test Loader lifecycle suite: 5/5 passed; all 12 Loader runtime test files passed; isolated Loader package build passed (40556 bytes).
- Stable Loader 0.3.9 source inspection found automatic restore / no-update checks emit routine toasts and do not persist a short startup-check throttle. Prepared unpublished Stable Loader 0.3.10 candidate under `loader/candidates/v0.3.10/`.
- Stable candidate behavior: automatic checks are quiet while diagnostics and console records remain; only confirmed successful Core activation with verified LKG persistence notifies; healthy same-version startup checks are throttled for 120 seconds. Enabling auto-update clears the throttle key so a newly enabled preference triggers a fresh check.
- Stable candidate policy tests: 4/4 passed. Loader-only incremental CI run `48503351245`: PASS; Loader package build isolated and passed.
- Candidate CI routing was corrected so unpublished `loader/candidates/**` files run the Loader scope; published Loader artifacts still require full validation.
- Publication guardrails unchanged: Test Loader 0.3.11, Stable Loader 0.3.9, Stable Core 0.3.369, Test Core 0.3.442, Permanent Bootstrap 1.0.6. No public pointer moved and no Bootstrap bytes changed.
- Next: inspect the guarded Test-feed publication path for Test Loader 0.3.12, including manifest minimum/recommended versions, immutable source pin, installer JSON byte identity, and remote verification. Do not publish until the entire guard passes. Stable Loader 0.3.10 remains candidate-only pending separate ST / TT host validation.


## 2026-12-11 · Scrollbar theme inheritance · Test Core 0.3.453 candidate

- Branch `rebuild/organizer-test-integration-20261211`; PR #152 remains Draft. Previous candidate commit `99fbcb1c0d600c169363e52637aad4e82eb0d7e0` removed the Core-wide thin/5px scrollbar skin and four Organizer `scrollbar-width: thin` declarations; added source-level regression coverage. Issue #155 tracks this work.
- CI diagnosis: guarded release failed because `runtime/packages.json` Core package was `0.3.453` while its root `version` remained `0.3.452`, and Organizer package manifest was advanced to `1.0.36` while `runtime/features/organizer/entry.js` still declared `1.0.35`. The incremental Bootstrap smoke also ran against the still-published `0.3.452` Test package feed and reported Organizer not active; it must be re-evaluated after the guarded candidate pipeline stages the matching `0.3.453` Core and `1.0.36` package feed.
- Corrective source checkpoint: align root Runtime version to `0.3.453`, Organizer entry version to `1.0.36`, and include `resource-workspace.js` in the scrollbar skin regression scan. This is a version-contract correction, not a feature rollback.
- User acceptance recorded: Issue #127 responsive background grid and corrected layout complete; TT background preview works. Issue #146 single-file real rename complete. TT theme-group synchronization works; Issue #144 remains open only for separate ST regression.
- Guardrails: Stable Core `0.3.369`, Stable Loader `0.3.9`, Test Loader `0.3.11`, and Permanent Bootstrap `1.0.6` remain unchanged. Do not promote Stable before same-candidate ST/TT acceptance.


## 2026-12-11 · Test Core 0.3.453 published · scrollbar bundle regression

- Guarded Test Core release run `48707769021`: **SUCCESS**. Published Test Core `0.3.453` and Runtime package feed `0.3.453`; 11 immutable package artifacts pinned. Organizer `1.0.36` is pinned at `runtime/packages/organizer/v1.0.36/organizer.js`.
- Core artifact: `test-releases/v0.3.453/TLE.js`, source commit `9f83b4c63563feadb3c66a40595f61ca1d7df110`, `806810` UTF-8 bytes, SHA-256 `0a02f771f9dbbeff29d8619d0fe1db1411b00958d3c56fdb882fb97c0ed2366e`.
- Organizer `1.0.36` artifact: SHA-256 `a7f8e99d7cbf65b20ba71d326bdad3114cfad960452054c5dd1805301fe4ccdb`, `285637` bytes. Test Loader `0.3.12`; Stable Core `0.3.369`, Stable Loader `0.3.9`, Bootstrap `1.0.6` unchanged.
- Verified the actual generated Core and Organizer artifacts contain no `scrollbar-width`, `scrollbar-color`, or WebKit scrollbar pseudo-element skin declarations. Added this compiled-artifact check to `tests/runtime/core/ui-theme-contract.test.mjs`, in addition to source-level checks. This prevents source cleanup from passing while an old generated package still ships the override.
- User acceptance: #127 responsive background grid, preview and corrected layout complete; #146 real background-file rename complete; TT theme-group sync and TT background previews confirmed fixed. #144 remains open only for separate ST regression. #156 is a separate TT iPhone keyboard occlusion issue for the rename editor; do not confuse it with the file rename API, which is working.
- Next: run post-publication push / PR full runtime regression against the aligned Test feed, then obtain ST/TT visual acceptance for scrollbar inheritance. No Stable promotion.


## 2026-12-11 · Checkpoint schema correction after post-release CI

- Post-publication incremental run `48708430968` and PR run `48708437871` stopped before Runtime scope tests because `development/WORK-STATE.json` stored numeric `pr: 152`; the checkpoint validator requires `pr` to be `null` or a string. This is a checkpoint metadata schema error, not a Core / Organizer runtime failure.
- Corrected the value to string `"152"`. The compiled Core and Organizer artifacts were already verified to contain no scrollbar skin declarations. Rerun the full runtime regression against the published Test feed `0.3.453` / Organizer `1.0.36`.


## 2026-12-11 · 用户验收状态纠正与任务清理

- 用户确认 Issue #133（导航图标 / 文字间距）、#136（信息站流式快捷控制启用开关）、#137（回底侠按钮外观）早已完成；三项均已在 GitHub 关闭，不再列为待办。
- 用户确认 Issue #153 的 TT Session Companion 兼容问题在修复 TT UI 主题读取后已一并解决；已关闭，不再要求重复验收。
- 用户确认 Issue #141 的 TLE 面板外观 / 布局恢复暂时按完成处理；已关闭。未来若用户发现具体遗漏，按新问题定点处理，不重新启动整套 0.3.369 视觉恢复审计。
- 此前用户确认 #127 背景网格 / 图片预览 / 排版、#146 单文件背景重命名完成；两项继续保持关闭。
- Test Core `0.3.453` / Runtime feed `0.3.453` 已发布并远程验证；Organizer `1.0.36`；Test Loader `0.3.12`。PR #152 增量回归 `48708962758` 的 15 个 Runtime scopes 全部 PASS。
- 仍待实机验收 / 跟进：#155 滚动条继承 UI 主题（ST / TT）；#144 仅剩 ST 主题分组同步；#156 TT iPhone 重命名编辑器键盘遮挡；移动端调试台、诊断成功 Toast、世界书筛选胶囊主题状态，以及 ST 对 #127 / #146 的独立验收。
- 不得重复启动 #127、#133、#136、#137、#141、#146、#153；除非用户之后报告新的具体回归。


## 2026-12-11 · Issue #156 mobile rename popup · Test Core 0.3.454

- Mobile background rename now uses Tavern's native input popup via a narrowly scoped `showNativeInputPopup` Host Service capability available only to Organizer. Raw Tavern Context is not exposed to Organizer or other modules.
- On mobile, the popup retains the filename stem and original extension, exposes Confirm / Cancel, includes the existing reference warning, and repositions against `window.visualViewport` resize / scroll events while the iOS keyboard opens. Listeners are removed when the popup closes. PC keeps the existing inline editor.
- Added resource-workspace tests for mobile cancellation, extension length, keyboard-driven repositioning, listener cleanup, successful real rename and list refresh. Added Host Service tests for both ST and TT ABI v2.
- Guarded Test release run `48714527506`: **SUCCESS**. Test Core `0.3.454` and Runtime feed `0.3.454` published and remotely verified; 11 immutable packages; Organizer `1.0.37`; Test Loader `0.3.12`.
- Core artifact: `test-releases/v0.3.454/TLE.js`, source commit `6ab53fbb67b6e5d6084264a879e28e9c26782c48`, `807916` bytes, SHA-256 `8cb232f0773dd964e2fa248a4adf3e4279d9cbddf24fa62bff4e381e2c33bed7`.
- Organizer `1.0.37` artifact: `291040` bytes, SHA-256 `01dedaa3bc4fb4e79594a80f8f4c9361e0255fd259c5eeb813b613474c6bb8f2`.
- Full `npm test`: PASS. Affected-runtime run `48714862041`: PASS, including 14/14 Host Service tests and ST / TT native popup capability checks.
- Issue #156 remains open for real TT iPhone keyboard acceptance. Issue #155 remains open for ST / TT scrollbar-theme visual acceptance. Issue #144 remains open only for ST Theme Manager Lite group-sync acceptance.
- Next code task: Issue #157 Organizer resource-workspace layout redesign. PR #152 remains Draft; Stable Core `0.3.369`, Stable Loader `0.3.9`, and Permanent Bootstrap `1.0.6` unchanged.


## 2026-12-11 · Issue #158 startup performance tracing · Test Core 0.3.455 candidate

- Added a low-overhead startup trace to Core API v3. The trace starts from the existing Loader diagnostics.startedAt timestamp exposed by Stable Loader 0.3.9 and Test Loader 0.3.12. Permanent Bootstrap 1.0.6, Stable Loader 0.3.9 and Stable Core 0.3.369 are unchanged.
- The Engine Hub copied diagnostics JSON now includes startupPerformance: Loader entry → Core entry, Host Adapter / package feed / updater setup, old Core teardown, Core creation, package restore, remote update, required-package check, activation, Core ready, Loader ready completion, and per-Runtime-package init timing / ranking.
- Core ready and Loader startup completion are separate measurements; the latter can include post-ready silent update checks and must not be confused with the time until the UI is usable.
- Instrumentation uses bounded performance.now() records only. No recurring timer, polling, MutationObserver, PerformanceObserver, extra network request or chat-content collection was added.
- Candidate Core `0.3.455` source commit `d06405ba56343bdf79448179b1102a6cd4e77a73`; generated Core IIFE includes the new trace. Affected-runtime run `48721626318`: **PASS** (full Core scope, Core artifact contract, full regression suite).
- This first pass measures package restore/update as separate aggregate phases and each package's init. If restore/update dominates, a second slice will instrument per-package IndexedDB/cache/download/hash/execute stages. No startup optimization is selected before real measurements.
- Next: guarded Test Core `0.3.455` release, then collect a warm-start startupPerformance report from TT and compare with a same-condition Stable `0.3.369` baseline. Issue #158 remains open pending real-host data and measured optimization.


## 2026-12-11 · Issue #158 startup performance diagnostics · Test Core 0.3.455 published

- Test Core **0.3.455** and Runtime package feed **0.3.455** are published and remotely verified. Test Loader `0.3.12`; all **11 immutable Runtime packages** pinned. Organizer remains `1.0.37`.
- Core artifact: `test-releases/v0.3.455/TLE.js`, source commit `5ebb3065ea8fa38a792a2465c3a51afd77c60a4c`, **817,055 bytes**, SHA-256 `1b7042cd8f56cb0fa4686649ad1e7f5e7fa041d893fafcf8e9b0664496ddb400`.
- Guarded Test release run `48722259779`: **SUCCESS**. Full `npm test`, Test feed synchronization, immutable artifact checks, remote SHA-256 / byte-length verification and Loader verification passed. Affected-runtime regression run `48721626318`: **SUCCESS**.
- The existing Engine Hub copied diagnostics JSON now includes `startupPerformance`: Loader entry → Core entry; Core setup, old Core teardown, Core creation, package restore/update, required-package check, activation and ready barrier; per-Runtime-package init duration/ranking; Loader completion separately from Core ready.
- Measurement uses bounded `performance.now()` records. No recurring timer, polling, MutationObserver, PerformanceObserver, extra network request or Bootstrap change. The first pass aggregates package restore/update; if either dominates, drill down into per-package cache/network/hash/execute stages.
- User confirmed TT iPhone background rename popup and actual rename work; Issue #156 closed. Issue #158 remains open pending a real TT startup report and same-condition Stable 0.3.369 comparison.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, and Permanent Bootstrap `1.0.6` unchanged. PR #152 remains Draft; no Stable promotion.


## 2026-12-11 · Startup performance follow-up · Test Core 0.3.456

- User's first 0.3.455 report: Loader → Core entry `940 ms`; Core → ready `2043.3 ms`; total `2983.3 ms`. `core.packages.restore` is `1604.5 ms`, remote package update `377 ms`, Core activation `41.1 ms`. All 11 package `init()` calls total only `45.4 ms`; the slowest is `session.shortcuts` at `15.5 ms`. This does not implicate any feature package's own init.
- Static source audit found the production restore path reads and verifies each cached package, then `executeSource()` attempts immutable remote `<script src>` routes before using the already verified cached Blob fallback. The package update path also fetches/verifies source text and then attempts a second remote script load for execution. The report's network hints show `effectiveType=3g`, `rtt=1000 ms`, `downlink=0.5 Mbps`; remote script loads are a plausible contributor, not yet proven as the only cause.
- Test Core `0.3.456` changes execution order for already SHA-256-verified source: execute the local Blob first, retain immutable remote SRI routes as fallback. No module order or enable policy change. Adds per-step timing for IndexedDB, cached hash verification, Blob/CDN script load, Core start, manifest fetch/parse, package source fetch/read/verify and cache/state writes.
- Adds regression coverage that a restored verified LKG package uses Blob without a remote script request and records per-package restore timings. Stable Core `0.3.369`, Stable Loader `0.3.9`, and Permanent Bootstrap `1.0.6` remain unchanged.
- Test candidate release pending CI. User report used Test Loader `0.3.11`; Test Loader `0.3.12` is required for the optional Loader-completion timing fields because it exposes `api.ready`.


## 2026-12-11 · First startup report analysis · Test Core 0.3.455

- User's real-host report (SillyTavern / Windows / Chrome 158, Test Loader 0.3.11): Loader entry → Core entry `940 ms`; Core → ready `2043.3 ms`; total Core-ready `2983.3 ms`; package restore `1604.5 ms`; package update `377 ms`; Core activation `41.1 ms`.
- All 11 Runtime package `init()` calls total `45.4 ms`. Slowest: Session Shortcuts `15.5 ms`; Navigation `6.7 ms`; Organizer `4.7 ms`. No individual package init is the multi-second bottleneck.
- Browser Network Information API reported `effectiveType=3g`, `rtt=1000 ms`, `downlink=0.5 Mbps` (a browser hint, not an independent speed test).
- Source audit found restore was network-first even after reading and SHA-256-verifying cached LKG source; update fetched and verified source text and then attempted another remote script request for execution. This is a concrete avoidable path and a plausible contributor to restore/update latency.

## 2026-12-11 · Test Core 0.3.456 · verified cached-source Blob-first restore

- Production package execution now runs already SHA-256-verified source from local Blob first; immutable remote script routes with SRI remain as fallback when host CSP blocks Blob scripts. This removes the normal-path remote script request during LKG restore and avoids re-fetching source after update already downloaded and verified it.
- Added detailed stage timings for IndexedDB open/state list/read, per-package cached hash verification, Blob/CDN script route and Core start, remote manifest fetch/read/parse, package source fetch/read/verify, module cache writes and state writes.
- Regression test `restores verified cached package sources through Blob first and records per-package restore timings` passes and asserts no remote script request is made when Blob is available.
- Affected-runtime run `48729458057`: **PASS**. Full Core scope, generated Core API v3 classic-script artifact verification and full regression passed. The test log explicitly confirms the new restore test passed.
- Test Core `0.3.456` release is prepared but not yet published. Test Core `0.3.455` remains the current published candidate. Stable Core `0.3.369`, Stable Loader `0.3.9` and Permanent Bootstrap `1.0.6` unchanged.
- Report used Test Loader `0.3.11`, which does not expose `api.ready`; Loader completion fields are null. Test Loader `0.3.12` is recommended for the next report so Loader completion can be measured separately.


## 2026-12-11 · Test Core 0.3.456 published and remotely verified

- Guarded Test release workflow `48730269747`: **SUCCESS**. Full `npm test`, local Test-channel verification, remote Core SHA-256 / UTF-8 byte-length verification and Test Loader verification passed. Release regression validator `48730269920`: **SUCCESS**. Affected-runtime run `48729458057`: **SUCCESS**.
- Test Core **0.3.456** source commit `82d98371f550d718041a849a8cf066edc80543eb`; artifact `test-releases/v0.3.456/TLE.js`; **820,566 bytes**; SHA-256 `3653c29089a51ab1839ba600762ffaff9575f2dfe09a5113e83a0996af69f902`.
- Test Runtime package feed **0.3.456**, 11 immutable packages; Organizer `1.0.37`; Test Loader `0.3.12`. Stable Core `0.3.369`, Stable Loader `0.3.9` and Permanent Bootstrap `1.0.6` unchanged; no Stable promotion.
- The candidate executes already SHA-256-verified cached / fetched package source from Blob first; immutable remote SRI routes remain a CSP fallback. It includes detailed timings for IndexedDB, cached verification, script route, Core start, manifest fetch/parse, source fetch/read/verify and cache/state writes.
- Next: user updates Test Core `0.3.456` and Test Loader `0.3.12`, performs a warm TT startup and sends the copied diagnostics JSON. Compare with Stable `0.3.369` under the same host/cache conditions. Issue #158 remains open for real-host validation and measurement of the remaining delay.


## 2026-12-11 · Issue #158 · paired ST / TT startup reports and Test Core 0.3.457

- Paired reports used Test Core `0.3.456` / Test Loader `0.3.12`, captured 18 seconds apart: ST Windows `Core Ready 4,810.6 ms`, Loader complete `6,176.4 ms`; TT iPhone `Core Ready 40,967 ms`, Loader complete `41,437 ms`.
- TT's `core.packages.restore` was only `373 ms`; all 11 package `init()` calls total `89 ms`; `core.packages.update` took `39,522 ms`, of which `package.update.manifest-fetch` took `39,475 ms`. This isolated the blocking remote Manifest request as the direct delay. ST's Manifest fetch was `1,622.9 ms`; its 11 package init calls total `55.4 ms`. Both reports showed zero recent JS errors.
- Source audit confirmed `runtime/core/startup.js` awaited remote `core.updatePackages()` before `core.activate()` / Core Ready, while `runtime/core/package-updater.js` had no independent Manifest request timeout.
- Startup optimization commit `598a5968a32d0e3b560a286c651884ace3ea7f38`: when verified LKG cache contains every required package, Core now activates and resolves Ready before starting remote package update in the background (`core.packages.update.background`). If a required package is absent, the synchronous remote recovery path remains. Manifest fetch has a 12-second default timeout and aborts on expiry.
- New tests cover warm-cache non-blocking Core Ready and bounded Manifest timeout/abort. Push + PR incremental runs `48791942740` / `48791951930` passed; guarded release `48793185700`, release regression `48793185714` and rebuild incremental `48793185655` passed.
- Test Core **0.3.457** is published and remotely verified: source commit `e2f41548e98f785fb832296d747027dcde2a25eb`; artifact `test-releases/v0.3.457/TLE.js`; **823,280 bytes**; SHA-256 `57353702e8d9a6415ed32a4ad9088212beda0ced9afb1041782ac757e03f5949`. Test Runtime feed `0.3.457`, 11 packages; Organizer `1.0.37`; Test Loader `0.3.12`. Stable Core `0.3.369`, Stable Loader `0.3.9` and Permanent Bootstrap `1.0.6` unchanged.
- Next real-host validation: update Test Core `0.3.457` and Test Loader `0.3.12`, perform a warm TT startup, and send the copied diagnostics JSON. Confirm Core Ready is no longer delayed by the Manifest request and that the background stage is separately recorded. Issue #158 remains open until this host validation is complete.
