# Durable development checkpoints · 2026-12-05

## Current checkpoint · Organizer workspace extraction

- Active task: move the three-pane Organizer resource workspace into `organizer.resources` and coordinate it with `organizer.content` through the `organizer` parent module.
- Active branch: `feat/organizer-workspace-module-20261204`; clean base: `main@86bb2e7eb44c7ca47a993ff76bd72853dce159fa`.
- PR #120: [feat(organizer): extract three-pane workspace into modules](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/120); Draft, open, not merged.
- PR head: `a9e236168de1ae19d46fa98305f8b17f1e50c092`.
- Organizer Resources: `1.3.1`; immutable source Commit `79f09bfbcade4d431d9837dd3a09d0be435ed503`; SHA-256 `7f5fdb35725237bbc95b7adf415c84d73a703d1fb1a8cdbca2b52019b202742f`; 154,953 UTF-8 bytes.
- Organizer parent: `1.0.0`; immutable source Commit `e483209fea233b72f7752a3e840247e9e8413b4c`; SHA-256 `996576dbabb6dc9fd11d564516f3aa7f9b01b2a19056962352fe490bdea6b5be`; 3,059 UTF-8 bytes.
- PR #120 full CI run [47383975580](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47383975580) passed on the current head: full npm/source regression, Chromium workspace interactions, clean-main baseline, Test/Stable manifest checks and runtime update-chain replay.
- Test Core **v0.3.374 is published and remotely verified** by release workflow [47382869718](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47382869718). Immutable Core Commit `c2dcca50c35f389d913ba033d75ed9b1a9e1fd5d`; 911,375 UTF-8 bytes; SHA-256 `ecf69ee881ea18ed39592611e61a8c2d64154d3a569eaf736fdbccd9202371db`.
- Test Loader `0.3.8` remains unchanged. Test Core v0.3.374 reads the 13-entry Test manifest from `integration/phase-3.6.3-scroll-bottom-20261130/modules/test.json`; the release workflow verified the remote manifest bytes, Core hash/length and Loader installer.
- The 13-entry Test manifest includes `organizer.resources@1.3.1` and `organizer@1.0.0`; neither is in Stable API v2.
- Test Core `0.3.373` is an immutable superseded artifact with the earlier `main/modules/test.json` route. **Do not install 0.3.373.** The current Test compatibility feed points to `0.3.374`.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, Stable API v2 (9 modules), and Permanent Bootstrap `1.0.6` remain unchanged.
- Browser regression covers page switching, content scan/preview, resource deletion, group creation/re-entry/rename/multi-select deletion, and 320/375/390/768px responsive layouts. Browser fixtures do not replace real ST/TT acceptance.
- Related branch `feat/organizer-workspace-extraction-20261204` is an obsolete divergent predecessor: its Test manifest still pins `organizer.resources@1.2.0`, and it has no associated open PR. It is not part of PR #120. Do not merge or cherry-pick it.
- **Unique next step:** install Test Core `0.3.374` through Test Loader `0.3.8` in both ST and TT and verify the Organizer workspace. Keep PR #120 Draft until the user explicitly accepts the Test-only module/Core changes. After acceptance, merge PR #120; then rebase PR #123, add the `organizer` parent module's focused-test mapping, and rerun CI.

The machine-readable active task record is `development/WORK-STATE.json`. It is authoritative for branch, SHA, CI, completed work, pending work and the unique next step.

## Required workflow

- Work only on a named feature branch created from the current `main`; never write checkpoints to `main`.
- Finish and commit one meaningful source/test unit at a time.
- After each meaningful unit, run `npm test` or the focused test, then save a checkpoint. The checkpoint command commits only the state file and pushes immediately.
- Use `npm run checkpoint -- resume` before continuing after a context switch. It verifies the exact branch and Git ancestry; it refuses to guess when the branch or commit history differs.
- If the checkpoint commit was created locally but the network push failed, use `npm run checkpoint -- push`. Do not discard the local commit.
- A new task cannot silently overwrite an unfinished checkpoint. Pass `--replace` only after deliberately switching tasks.
- Every checkpoint records a single concrete next step. Do not repeat completed audits, edits, builds or tests.

## Commands

```bash
npm run checkpoint -- save --task-id organizer-resources-20261204 --task "Organizer Resources" --phase "module-ci" --status "ci-passed" --completed "background catalog|chat-file deletion|jsdom tests" --pending "group persistence|parent module" --next-step "Extend resource-catalog with safe group read/write and backup operations." --pr "https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/..." --ci "GitHub Actions run ..."
npm run checkpoint -- resume
npm run checkpoint -- show
npm run checkpoint -- push

# Resume a Test Core release after a context switch or interrupted command:
npm run release:test -- resume
```

The Test release command pushes the immutable artifact, pinned manifest and each checkpoint as separate commits. If a process stops after the artifact commit but before the checkpoint, resume detects that exact commit message and reconstructs the manifest from the already committed artifact. If a checkpoint push itself fails, retry it with `npm run checkpoint -- push`, then run `npm run release:test -- resume`.

This mechanism does not prevent GitHub, network or chat sessions from disconnecting. It prevents committed work and its exact continuation point from being lost, and makes unsafe or ambiguous resumes fail closed.

---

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


## 2026-12-05 · Organizer workspace interruption recovery

- Active branch: `feat/organizer-workspace-module-20261204`; PR #120 remains Draft. Inspected HEAD `65767646e13be0975d873d228f9faf2634623abb`, 22 commits ahead of `main@86bb2e7`, 0 behind. Do not switch to or mix `feat/organizer-workspace-extraction-20261204`.
- Device state: user has already installed Test Core 0.3.374 / Test Loader 0.3.8 in both ST and TT. Thirteen modules are running; `organizer.resources@1.3.1` and `organizer@1.0.0` are present. User reports the Organizer entry does not open in either host. The published 0.3.374 artifact predates the later branch click-interception commits; it is not the candidate containing the current fix.
- CI audit: the latest Push run 47396935060 and PR run 47396943703 both fail only at `Organizer workspace Chromium interaction regression`, line 154 of `tests/organizer-browser.mjs` (`aria-pressed`: expected `true`, actual `false`). The preceding full-source/npm validation steps pass; the subsequent release checks are skipped because the browser step fails. A historical CI PASS on `2a718f6` does not validate the current HEAD.
- Ten recent Push failures were classified from their actual logs:
  - 47390948955 / `456aad6c`: fixture visibility assertion at line 99; later replaced with a real DOM click dispatch.
  - 47391368159, 47392408339, 47392735907, 47393025682, 47393361700, 47395704317: repeated 30-second waits for `[data-organizer-retry]` timed out during the simulated workspace-retry path. These are repeated browser-harness retry-path failures, not six independently confirmed product defects.
  - 47396091856 / `333c85dc`: `hostCaptureClicks` was undefined in the test harness at line 118; later harness code added the getter.
  - 47396499151 / `a325538e` and 47396935060 / `65767646`: Find/Replace click did not change `aria-pressed` at line 154.
- Confirmed cause of the current failure: the test fixture attached a capture listener to `#top-settings-holder` that unconditionally called `stopPropagation()` for every click in that subtree. The Organizer panel is nested under `#tle-organizer-entry`, so this synthetic listener swallowed Find/Replace tab clicks before the target's `quickButton` listener. Core's `switchOrganizerView()` correctly updates all three `aria-pressed` states when invoked. The fixture was over-broad; this failure is not evidence that the Resources module's view-switch logic is broken.
- Correction committed with this checkpoint: use `window` capture for `handleOrganizerNavigationClick`, matching production Core ordering, and scope the simulated host capture interception to the Organizer drawer toggle/label only. Panel controls must reach their target listeners.
- Verification boundary: this correction is not yet CI-verified and does not constitute ST/TT runtime acceptance. Run the corrected browser regression/full PR CI once. If it passes, build and remotely verify a new immutable Test Core candidate (expected next version 0.3.375); never overwrite 0.3.374. Then test the new candidate in ST and TT. Keep PR #120 Draft and Stable/Loader/Bootstrap artifacts unchanged until explicit acceptance.


## 2026-12-05 · Follow-up after host-capture fixture correction

- Commit `92691a416c7199a3d0e0c2b5051706513c5bec63` corrected the browser fixture's capture ordering and scope. The previous line-154 Find/Replace assertion is now passed; the browser test proceeds through resource tabs, find/replace preview, group management, and responsive screenshots.
- New Push run 47399217012 and PR run 47399229420 fail later at `tests/organizer-browser.mjs:296`: after clicking `[data-organizer-retry]`, the 30-second wait for `window.harness.content` and an open Organizer panel times out.
- Browser artifact 15877255709 contains screenshots through group management, confirming the earlier interaction sections were reached. It has no retry-state JSON because the test only writes its final result after all assertions pass.
- Root cause of the retry failure is **not yet established**. Do not label it a product defect or a fixture defect without the actual post-click state.
- Next diagnostic change: replace the opaque 30-second wait with a bounded 3-second wait, then always write `retry-state.json` and `retry-state.png` before asserting. Include `organizerWorkspaceError`, `quickPanelState`, failure-injection state, panel open/aria-hidden state, retry-button presence, parent module status, Resources module status, Content API readiness, page errors and Organizer console errors. Use that one artifact to choose the smallest confirmed fix.


## 2026-12-05 · Retry-test helper omission confirmed

- Commit `e6d2a925c70873e5524479048c2bd4e239f13c81` corrected the host-capture fixture and added bounded retry-state diagnostics.
- Push run 47400454125 and PR run 47400464830 passed the full-source/update simulation step and reached the Organizer Chromium regression. The previous Find/Replace tab assertion remained cleared.
- Both failed at `tests/organizer-browser.mjs:299`, waiting for `[data-organizer-retry]` after injecting an initialization failure.
- Source comparison confirmed the exact test-harness omission: the test assembled `openQuickGroupManager()` from Core but did not include the preceding `let organizerWorkspaceError = null` and `showOrganizerWorkspaceError()` helper. The caught initialization exception therefore reached an undefined helper in the isolated test page; the retry notice could not be created. This explains the repeated earlier retry-notice timeouts as a shared harness assembly defect, not six separate application errors.
- Correction in the next checkpoint: expand the harness slice to begin at `let organizerWorkspaceError = null;` and end at `const FOLD_STORAGE_KEY`, so both the error helper and `openQuickGroupManager` are loaded together. Keep the bounded retry-state JSON/screenshot instrumentation.
- The root cause is now confirmed at the test-harness layer. Do not modify the production retry flow unless the corrected harness produces a new, concrete runtime error.


## 2026-12-05 · Browser fixture duplicate declaration confirmed

- Commit `84e98c681bcccdcaaafde8d0bbba12398f34fc3a` included the missing Core workspace-error helper. Push run 47401245772 and PR run 47401260279 then failed at `tests/organizer-browser.mjs:122`, before the browser harness could expose `window.harness`.
- Confirmed cause: the test fixture already declared `const moduleLoaderReady = Promise.resolve()`; the newly expanded Core slice also declared `let moduleLoaderReady = Promise.resolve(false)`. Because both are inserted into the same inline script scope, the duplicate lexical declaration prevents the script from initializing.
- Correction: remove the test-only stub and use the Core declaration included with the helper. The initial page-ready wait is also bounded to five seconds and writes `bootstrap-state.json` plus `bootstrap-state.png` (including page/console errors) before asserting, so a future script-load failure cannot become another opaque 30-second timeout.


## 2026-12-05 · Test Core v0.3.375 published and CI verified

- Artifact commit: `dd679bdf0d99fa3d3ca297e9018db6e5226d47f1`.
- Feature-branch manifest commit: `1556532c9e350c889daaf7d9488023784d97204c`.
- Test Loader 0.3.8 compatibility-feed commit: `ee719716aceb65805c0ffbb3694a7e3fefa2ce65`.
- `channels/test.json` now advertises Test Core `0.3.375` on both the feature branch and compatibility branch. `modules/test.json` is unchanged and identical between the two branches; it includes `organizer@1.0.0` and `organizer.resources@1.3.1`.
- Pinned source: `test-releases/v0.3.375/TLE.js`; SHA-256 `8e68b252a7708f0cbfc2ed087e7c0baf0833eed94ffa41d847f7a4edb6437d25`; UTF-8 size `915326` bytes. The manifest points to the immutable artifact commit, not a moving branch URL.
- Test installer backup `test-releases/v0.3.375/TLE-0.3.375-TEST-import.json` is disabled by default. Normal update remains through Test Loader 0.3.8; do not manually enable the backup or re-import Bootstrap.
- Final CI for source/manifest commit `1556532c`: Push run 47406022973 PASS; full PR run 47406035156 PASS. This includes Core build/source-of-truth checks, Organizer Chromium interaction regression, Test/Stable manifest verification, immutable remote source SHA/size, Stable API v2 pinned modules, and runtime-chain replay using downloaded release bytes.
- Release-stage failures retained for traceability:
  - 47404895975 and 47404907622: expected intermediate state after artifact commit but before manifest pin; development Core had advanced to 0.3.375 while the feature branch manifest still advertised 0.3.372. The guard correctly rejected the temporary state; the final manifest commit resolved it.
  - 47405119412 and 47405130173: first manifest attempt had incorrect SHA `2ca0f522...`; CI reported actual `8e68b252...`. Corrected in `1556532c`; both final CI runs pass.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, Test Loader `0.3.8`, and Permanent Bootstrap `1.0.6` remain unchanged. No Stable release or Stable manifest was touched.
- Acceptance boundary: user previously tested `0.3.374` on both ST and TT and reported the Organizer entry did not open. The new `0.3.375` candidate is now published and CI-verified, but real-device acceptance is still pending. Keep PR #120 Draft and do not merge/promote until both hosts are tested.


## 2026-12-05 · Organizer host-context ReferenceError fixed; CI passed

- ST screenshot confirmed the exact runtime error: `整理侠资源工作区加载失败：context is not defined`.
- Source inspection found `openQuickGroupManager()` passed `hostContext: context` without a `context` binding in its lexical scope. This is the direct cause of the reported ReferenceError.
- Core correction in commit `a7c16efbaed2458c97225d6d186e8ded22dbbf3b`: pass `HOST_WIN.SillyTavern?.getContext?.() || {}` to the Organizer parent module.
- The prior browser fixture masked this defect with its own top-level `const context`. Commit `5096ce6fc4fc7ba62ae4db04b55efd308b693c0a` removes that fixture global, wraps the Resources API to observe the passed host context, and asserts identity with the object returned by `SillyTavern.getContext()`.
- Push run `47409981196` and PR check `47409992476` both passed.
- The Test Loader 0.3.8 manifest URL was fetched from the exact public raw endpoint. It currently advertises Test Core `0.3.375`; the companion module manifest has 13 entries, including `organizer.resources@1.3.1` and `organizer@1.0.0`. Therefore the remote Test feed itself is current; the TT-side failure still needs its live Loader diagnostic state (`lastStatus`, `scriptInjectionAvailable`, `activeVersion`, `remoteScriptError`).
- The fix is source- and CI-verified but is not yet packaged as an installable Test Core. Build a new immutable `0.3.376` candidate; do not overwrite `0.3.375`.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, Test Loader `0.3.8`, and Permanent Bootstrap `1.0.6` remain unchanged. PR #120 remains Draft pending real ST/TT acceptance.


## 2026-12-05 · Test Core v0.3.376 published and remotely verified

- Corrected Core source fix is packaged in immutable Test Core `0.3.376`.
- Artifact commit: `6908fc31358aec13eb32c893ae127b4250baa069`.
- Feature-branch manifest commit: `25a0471ddc2ff7ae77b7ec854c490526cf5bc061`.
- Test Loader 0.3.8 compatibility-feed commit: `92e8fcb1684656151e2efc1590b8d20b15cf8ba7`.
- Immutable source path: `test-releases/v0.3.376/TLE.js`.
- SHA-256: `1f665a47bc8110f71f21fd63b9a8a1bb92e01dad5aeb9e9792fbf0dfb7bec89a`; UTF-8 size: `915361` bytes.
- Both feature and compatibility `channels/test.json` advertise `0.3.376` with the same immutable source Commit, SHA-256 and byte size. The exact raw URL used by Test Loader 0.3.8 now returns `0.3.376`.
- `modules/test.json` is byte-identical on both branches and contains 13 modules, including `organizer.resources@1.3.1` and `organizer@1.0.0`.
- GitHub Actions run `47412144691` passed. The release script completed local regression, Test channel verification, compatibility-feed synchronization, remote SHA/byte-size verification, and remote Loader verification.
- The release job is opt-in: it runs only after the full `validate` job passes and only for a feature-branch push with an explicit `release-test-candidate: X.Y.Z` commit subject. It calls the existing guarded `release:test` script.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, Test Loader `0.3.8`, and Permanent Bootstrap `1.0.6` remain unchanged. No Stable manifest or release was modified.
- Device acceptance remains pending. Install Test Core `0.3.376` in ST and TT, verify Organizer opens and resource interactions work, and capture the TT Loader diagnostic state if TT still fails to update. Keep PR #120 Draft until both hosts pass.
