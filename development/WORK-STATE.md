# TLE Development Work State

Updated: 2026-12-01

## Current Stable promotion

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`.
- Release branch: `release/stable-core-0.3.350-clean-promotion-20261201`, created from current `main`.
- Candidate Stable Core: `v0.3.350`.
- Stable Loader Runtime: `0.3.7` (unchanged).
- Bootstrap: `1.0.6` (unchanged).
- Legacy `modules/stable.json`: unchanged for Core v0.3.313 and earlier.
- Test Core: `v0.3.349`; Test Loader: `0.3.8`; Test compatibility branch: `integration/phase-3.6.3-scroll-bottom-20261130`. Keep that branch until no supported Test Loader depends on its URL.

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
- Session Mask v1.0.1 is consolidated into the canonical `modules/src/` source path; no candidate copy is published.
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
