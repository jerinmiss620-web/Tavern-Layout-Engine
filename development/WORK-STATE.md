# TLE Development Work State

Updated: 2026-11-30

## Authoritative repository state

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Latest merged phase: Phase 3.6.2 Chat Fade, PR #43, merge commit `23b4a5485570d8487a9ebca1e1f451abbe0f52ca`.
- Active branch: `integration/phase-3.6.3-scroll-bottom-20261130`
- Phase 3.6.3 baseline: `main@23b4a5485570d8487a9ebca1e1f451abbe0f52ca`; the branch was verified identical to main before work started.
- Latest implementation checkpoint: `6daee1434a0ba3488ab7627cda8de5d0e328ef86`.
- Push CI: PASS, GitHub Actions run `46303552817`.
- Test-channel remote manifest / immutable source verification: PASS in the same run.
- Stable Core: `0.3.313` (unchanged).
- Stable Loader Runtime: `0.3.6` (unchanged).
- Bootstrap: `1.0.6` (unchanged).
- Stable Manifest remains unchanged and contains only `session` and `session.floor`.

## Phase 3.6.3 · Chat Scroll Bottom / 回底侠

### Completed implementation

- Added authoritative engine source: `development/chat-scroll-bottom/chat-scroll-bottom.js`.
- Added independent module: `chat.scroll-bottom@1.0.0`, remote bundle `modules/src/chat-scroll-bottom.js`, lifecycle wrapper and deterministic build script.
- Added Core same-source offline fallback and remote module promotion / stop / failure / unload lifecycle bridge.
- Removed Scroll Bottom runtime state and dedicated CSS ownership from Core; preserved existing settings UI and `tle.scrollBottom.enabled` key.
- Preserved composer-anchored button, 100px threshold, smooth return-to-latest, reduced-motion behavior, normal-generation indicator, and quiet / impersonate / dry-run filtering.
- Added module tests for creation, settings, scroll behavior, native event subscriptions and AbortSignal cleanup.
- Test Manifest now contains 10 modules and pins the Scroll Bottom bundle by immutable source Commit, SHA-256 and UTF-8 byte count.
- Test Core candidate: `0.3.320`; Test Loader: `0.3.8`, pinned to this branch's Test manifest.
- Updated `modules/PHASE-3-INVENTORY.md` and this restart record.

### Verification

- Full-source update simulation, compatibility checks, module build checks, Core build assembly, Stable-equivalence normalization and regression suite: PASS.
- Test-channel manifest, Test Core, Test Loader and all pinned immutable remote artifacts: PASS.
- No manual Test Loader acceptance or TT real-device acceptance was required.
- No Stable Core, Stable Loader, Bootstrap or Stable Manifest files were changed.

### Next action

- Open PR from this branch into `main`; verify PR CI, then merge Phase 3.6.3.
- After merge, the existing module extraction list is complete. Only one final full-module integration / Stable promotion review remains.
- Do not start shortcuts or preset-entry grouping until the moduleization closeout is finished unless explicitly reprioritized.

## Non-negotiable release boundaries

- Keep Stable Core `0.3.313`, Stable Loader `0.3.6`, Bootstrap `1.0.6`, and `modules/stable.json` unchanged until final promotion is explicitly performed.
- Use this branch and the latest durable commit after any interruption; do not restart the phase or create a duplicate branch.


## 2026-11-30 · Gallery Home Blob ESM navigation regression

- Root cause: Gallery Home v1.1.4 used `import('/script.js')` from a module loaded through a Blob URL. The opaque Blob module base cannot resolve that root-relative module specifier.
- Fix: resolve `/script.js` against the host page with `new window.URL('/script.js', window.location.href).href` before dynamic import.
- Test-only Gallery Home module v1.1.5 is pinned to immutable source commit 974cdd0d69000ebb0750c0d77d71059032ff17bf (SHA-256 2dc22a4a90bdff976239ed58037992b58d12b7a8be5953aa1c21684fe8b501ef; 132201 UTF-8 bytes). Test Core v0.3.324 and Test Loader 0.3.8 remain unchanged.
- Regression coverage asserts the absolute URL form and the jsdom test verifies resolution against the host page URL.
- Full regression CI passed: run `46366344033` (`release regression checks`). The remote Test Manifest, immutable module source pin, SHA-256 and byte count all verified. The v0.3.324 validation card and channel status now identify remote Gallery Home v1.1.5.


## 2026-11-30 · Gallery Home host-module import boundary v1.1.6

- Replaced Gallery Home's direct Blob-context imports of `/script.js` and `/scripts/world-info.js` with a shared `importHostModule()` helper. The helper uses `window.Function('url', 'return import(url)')`, matching the existing Core `HOST_WIN.Function` pattern used by `quickImport`; pending imports are cached and failed promises are evicted.
- The previous v1.1.5 absolute-URL fix addressed only specifier resolution. The new error `Cannot access 'SlashCommandParser' before initialization` points to the host app module graph being evaluated from the wrong import boundary; the host app contains cyclic imports through the slash-command parser.
- Gallery Home v1.1.6 is pinned to immutable source commit `03eca2eed2b7ec7643e70e084b86845cc16c6302`, SHA-256 `9457c0b695805fb7bfd58dba1752a7c99aa8ab47cb6a0debe42367d1101ddabc`, 132986 UTF-8 bytes. Test Core v0.3.324 and Test Loader 0.3.8 remain unchanged.


## 2026-11-30 · Gallery Home character editor navigation v1.1.7

- Verified TauriTavern 2.5.0 `src/script.js`: `selectCharacterById(id, { switchMenu: true })` loads the target character's chat when switching from a different character. It only calls `select_selected_character()` in the already-selected-character branch. Therefore `switchMenu:true` does not guarantee that a cross-character switch opens the editor.
- Replaced Gallery Home's direct `/script.js` import and direct `select_selected_character()` invocation with the supported `SillyTavern.getContext().selectCharacterById()` selection followed by a click on the native `#rm_button_selected_ch` header. TauriTavern binds this header's click handler to `select_selected_character(this_chid)` and the native `character_edit` menu transition.
- Editor readiness now requires `#right-nav-panel.dataset.menuType === 'character_edit'`, visible `#rm_ch_create_block`, and the target name in `#character_name_pole`. This prevents a recent-chat view from being treated as success.
- The development Core source is synchronized with this navigation implementation, but the published Test Core v0.3.324 artifact and its offline fallback remain unchanged. Gallery Home remote module v1.1.7 is pinned to immutable source commit `11894fd7a700d0c21c074a1c705ac140dd692400`, SHA-256 `d9a3e0ff5b0c858261a461b8a64c9e9ce91172081ad5416a23f25c6277032cba`, 133022 UTF-8 bytes. Test Loader 0.3.8 and Stable production artifacts remain unchanged.

## 2026-11-30 · Gallery Home 1.1.9 native editor navigation regression fix

- Root cause in Test Core v0.3.326: Gallery Home v1.1.8 reintroduced `importHostModule('/script.js')` from the Blob ESM module. This repeated the host-module import boundary that had previously produced `Cannot access 'SlashCommandParser' before initialization`.
- The v0.3.326 and v0.3.325 character-navigation functions were byte-identical; v0.3.326 primarily corrected the Record Preview runtime-version label and did not change the failing navigation path.
- The previous automated test replaced `window.Function(... import(url))` with a fake `/script.js` namespace, so it never exercised the real host module graph.
- Gallery Home v1.1.9 removes the `/script.js` import from character navigation. It uses `SillyTavern.getContext().selectCharacterById()`, then reuses TauriTavern 2.5.0's native `#rm_button_selected_ch` click handler, which calls `select_selected_character(this_chid)`.
- Selection and editor readiness are verified by stable avatar, active character, group state, native menu type, visible editor panel and target name field. Failure toasts include stage and current UI diagnostics.
- Test Core v0.3.327 embeds the same updated Gallery fallback. Test Manifest pins Gallery Home 1.1.9 to immutable source commit `49adec7755c97230f9c0719fef4abba598ef284a` (SHA-256 `2aa013e8b10e140fbbaba2ff9f23abb9b977683c26b86d5338da326e7fb2d94b`; 135088 UTF-8 bytes).
- Test Loader 0.3.8 remains unchanged. Stable Core, Stable Loader, Bootstrap and Stable manifests remain untouched.
- Automated display tests now simulate the actual TauriTavern native header handler rather than a mocked `/script.js` module. Real ST/TT confirmation remains a separate final acceptance step.

## 2026-11-30 · Gallery Home 记录详情查看/编辑改造 v1.1.18

- 根据用户反馈，记录详情中的角色名称不再提供角色编辑跳转：该动作会切换目标角色并加载聊天，不适合单纯查看资料。
- 收藏状态改为角色名称前的酒馆原生 `fa-solid fa-star fav_on` 星标，颜色继承 `var(--golden)`；未收藏角色不显示星标，不再输出收藏状态文字。
- 描述放大图标绝对定位在原描述区域右上角；仍保持原有三行详情结构，不增加独立按钮行、不改变头像和元信息布局。
- 点击图标调用宿主 `callGenericPopup` / `POPUP_TYPE.INPUT`，宽屏、多行，带「保存/取消」。保存通过 `/api/characters/merge-attributes` 按 avatar 精确定位目标卡，只修改描述：V1 更新顶层 `description`，V2 更新 `data.description`。
- 取消不写入；保存失败时 `onClosing` 阻止弹窗关闭，草稿保留供重试。查看/编辑描述不调用角色选择 API，不切换当前聊天。
- 开场白列表中的主动编辑跳转保留；`selectCharacterForEditor` 仅用于用户明确选择开场白后进入实际编辑流程。
- Test Core **v0.3.334**，Gallery Home **v1.1.18**，Test Loader **0.3.8**。Test Manifest 已固定模块源码 Commit、SHA-256 与 UTF-8 字节数；Test channel 已指向 v0.3.334。
- GitHub Actions 回归与模块化 Test channel 远程固定源码校验通过：run `46434548744`。尚待 ST 1.19.0 / TT 2.4.0 实机验收。
- Stable Core、Stable Loader、Bootstrap 与 Stable Manifest 未修改；本分支尚未合并到 `main`。

## 2026-11-30 · Gallery Home 原生描述弹窗尺寸修复 v1.1.19

- 对照 SillyTavern 1.19.0 与 TauriTavern 2.4.0 原生 `popup.js` / `popup.css`：`POPUP_TYPE.INPUT` 的标题位于 `.popup-content`，textarea 是 `.popup-body` 的直接子元素；这是原生结构，不应重排 DOM。
- 空白区域根因是 Gallery 同时传入 `large: true` 与 `allowVerticalScrolling: true`：前者添加 `large_dialogue_popup`，强制弹窗高达 90dvh；后者只控制 `.popup-content` 的滚动，不能控制独立的 `.popup-input`。
- 修复：保留原生 INPUT、`wide: true`、`rows: 18`、保存/取消与 onClosing 保存保护；移除 `large: true` 和 `allowVerticalScrolling: true`。不改原生 CSS、不注入全局样式、不重写 DOM，弹窗按标题、textarea 和按钮的自然高度展开。
- 新增自动化断言：检查描述编辑器仍为 18 行宽屏 INPUT，并禁止重新引入 large 90dvh 和无效的 popup-content 纵向滚动选项。
- Test Core **v0.3.335**，Gallery Home **v1.1.19**，Test Loader **0.3.8**。Test Manifest 固定模块源码 Commit、SHA-256、字节数；Test channel 已指向 v0.3.335。
- Stable Core、Stable Loader、Bootstrap 与 Stable Manifest 未修改；仍在原开发分支，未合并到 `main`。

## 2026-11-30 · Gallery Home 原生描述编辑器大弹窗与输入区自适应 v1.1.20

- 纠正 v1.1.19 的尺寸回归：移除 `large: true` 后，原生 INPUT 弹窗只按 18 行 textarea 的自然高度展开，失去用户要求的酒馆大弹窗尺寸。
- 恢复 `wide: true` + `large: true`，继续使用宿主原生 `POPUP_TYPE.INPUT` 和 `large_dialogue_popup`（90dvh）。
- 不重排原生 DOM；通过 `onOpen` 仅给本次描述弹窗添加专属 class。标题区自然高度，textarea 使用 `flex: 1 1 auto` 与 `min-height: 0` 填满剩余空间，按钮区保持底部自然高度。
- 专属 CSS 只匹配 `dialog.popup.freesia-gallery-description-editor-popup`，不改变其他原生弹窗；textarea 继续使用原生主题外观和内部滚动。
- 自动化回归覆盖大弹窗参数、onOpen 专属 class、textarea flex 布局、V1/V2 保存与取消/失败重试。
- Test Core **v0.3.336**，Gallery Home **v1.1.20**，Test Loader **0.3.8**。Stable Core、Stable Loader、Bootstrap 与 Stable Manifest 均未修改。
