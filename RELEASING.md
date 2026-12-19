# Core API v3 正式发布

单功能包开发、选择性回归、同一 Core 下的签名整包晋升与中断恢复，见 [#121 v3 开发流程](docs/DEVELOPMENT-EFFICIENCY-ROADMAP.md)。设备验证遵循 [RELEASE-POLICY.md](RELEASE-POLICY.md)。

发布以已核验的 Test Core 为基础。使用 Node 24 运行 `npm ci` 和 `node scripts/build-core.mjs --check`，确认 Core 与 Test 的 SHA-256、字节数相同。将不可变 Core、禁用的备用导入包和 Loader 分别放入正式版本目录。维护历史回滚文件与 Bootstrap 1.0.6 的原始字节。

先提交产物，再以真实提交固定地址。同步检查 `release-plan.json`、`loader/latest.json`、`channels/stable.json` 和 `runtime/packages/latest.json`。正式功能包使用 stable 通道，逐包固定提交和校验值。使用 `npm test` 和 `node --test tests/runtime/*/*.test.mjs` 验证，所有正式清单随同一次 main 更新生效。发布后核对远程文件，并重放 `node tests/tle-update-chain.test.mjs --remote`。

根目录 `latest.json` 固定为同步 0.3.369 兼容清单，禁止用 API v3 覆盖。Loader 0.3.11 起读取 `channels/stable.json`，内置 gzip 恢复副本需解压校验原始 0.3.369，并保持 Loader 小于 Bootstrap 的 512 KiB 限制。

下文单体 Core 的 stage 流程只保留作为 API v2 历史记录，不能用于 API v3。

# 统一正式发布流程

使用 Node 24 和有仓库写权限的 Git 凭据。保持独立的 main 发布工作副本，开始时 HEAD 必须等于 origin/main。

1. `npm ci`。
2. **只修改权威开发源码**：完整 Core 位于 `development/organizer/TLE.js`；独立组件分别位于 `development/organizer/batch/`、`development/avatar-engine/avatar-engine.js`、`development/gallery-home/gallery-home.js`。不要直接编辑 `releases/v*/` 中的发布快照。
3. 运行 `npm run build:core`。统一构建器会从 Batch、Avatar、Gallery 三份组件源码重新装配 Core，并保持可重复、幂等；`npm run build:core -- --check` 只检查、不写入。旧命令 `node scripts/build-organizer-content.mjs` 仅作为兼容别名，实际调用统一构建器。
4. 准备变更日志文件，再运行 `node scripts/release.mjs stage core 0.3.305 notes.md` 或 `node scripts/release.mjs stage loader 0.3.7 notes.md`。版本号仅为示例，必须高于当前版本且目录不存在。Core stage 会再次运行统一构建器，从 `development/organizer/TLE.js` 生成新发布源码，并将开发 Core 与候选包的版本标记同步推进，再更新 `release-plan.json`；正式清单仍保持旧版本，直到最终发布。**生成后不要再手工修改发布目录**。
5. 运行 `npm run release`。发布前会逐字节核对候选 Core 是否由当前权威开发源码生成，再生成匹配安装包、校验候选版本、运行全部测试、提交不可变产物、取得真实 Commit、计算两份清单中的真实 UTF-8 长度与 SHA-256、再次运行完整测试，最后将产物提交和清单提交在同一次 fast-forward push 中发布到 main。
6. 发布命令随后核验 GitHub 两份远程清单、Commit 固定地址、安装包和源码，并用远程发布字节重放更新链模拟。远程核验失败时命令失败，不宣告发布成功.

两个清单在同一最终提交中激活。已有版本保留原 Commit pin；只有增加版本号的新源码可以获得新 pin。任何缺失清单更新、源码/安装包不匹配、未推进 release-plan、哈希/字节数错误、缺失日志都会使校验失败。发布期间远端 main 有变化时 Git 拒绝非 fast-forward 推送，需整合后重新运行。

分步骤恢复入口：`prepare` 只生成安装包；`pin <artifact-commit>` 核对 Git 中源码字节并生成清单；`verify` 校验本地发布组合；`verify --remote` 核验远端。不要单独推送产物提交到 main。通过 GitHub API 发布时同样先创建不可变产物提交，再创建同时更新两份清单的子提交，最后只移动一次 main 引用。

CI 对 main 和 PR 运行全部测试与清单守卫；main 还核验 GitHub 远端。真实 ST/TT 手动验证范围记录在 VALIDATION.md，不能把源码模拟称为真机通过。

## 历史产物维护

正式发布后，`releases/v*/` 下的历史版本仅保留 `CHANGELOG.md`；当前正式版本保留 `TLE.js` 和可导入 JSON。对自动化回归确有必要的旧源码，按原字节移至 `tests/fixtures/legacy/`，并同步修改测试引用。旧版本不可变 Commit URL 仍可用于检验与追溯，不要重写发布历史。Loader 和 Bootstrap 采用相同原则；兼容旧版的 Test 通道清单暂时保留，不再作为下载入口。`npm test` / `release.mjs verify` 必须同时检查：所有低于当前版本的历史发布目录仅含 `CHANGELOG.md`；当前 Core 目录仅含 `TLE.js`、禁用状态导入 JSON 与 `CHANGELOG.md`；当前 Loader 目录仅含 Loader 源码与 `CHANGELOG.md`。

清理之后必须运行 `npm test` 和远端发布校验，确保主清单、更新链和未来 `scripts/release.mjs` 的模板选取均保持正常。

## 模块化前的源码边界

- `development/organizer/TLE.js` 当前是完整 TLE Core 单体源码，不是 Organizer 单独模块；模块化前不得按目录名推断它只包含整理侠。
- `development/organizer/batch/`、`development/avatar-engine/avatar-engine.js` 与 `development/gallery-home/gallery-home.js` 是独立权威组件源码；Core 中的嵌入区由 `scripts/build-core.mjs` 统一生成。
- `npm run build:core` 是唯一正式构建入口，负责 Batch 打包、Avatar/Gallery 源码装配与版本适配；`--check` 模式不写文件。旧 Organizer 构建命令只保留兼容转发。
- Gallery 源码的组件版本号与 Core 发布版本不是同一概念；构建时只把内嵌副本的 `VERSION` 调整为开发 Core 版本，独立组件源码不被改写。
- `tests/tle-core-build.test.mjs` 对开发 Core、正式 Core 与组件权威源码进行逐字节核验；发布 stage 还会核对候选发布源码是否由开发 Core 生成。
- 后续模块化必须把源码构建、模块清单、版本与哈希校验纳入统一流程；不得手工维护两份互不校验的同名实现.

## 固定 Bootstrap 1.0.6：不可变安装契约

Bootstrap 1.0.6 是唯一公开安装入口；已安装用户不需要再次下载、导入、替换或修改脚本。禁止修改其 JS/JSON 原始字节、推进 release-plan.bootstrap、另发 Bootstrap 或提高 Loader 清单的 minimum_bootstrap_version 超过 1.0.6。更新故障应在 Loader Runtime、Core、清单、兼容 Feed 和服务端缓存路径解决。若固定安装器自身存在无法远程消除的限制，记录限制并停止擅自变更安装协议；不得宣称所有 TT 实机已修复。保持固定 Commit、SHA-256、字节数、缓存与回滚校验。

每次发布必须运行固定安装契约回归和原始 1.0.6 → Loader → Core 更新链。CI 模拟通过不等于 TT 实机通过。

## Test Core 一键候选发布

- 在已提交的功能分支上执行 `npm run release:test -- X.Y.Z notes.md`。命令拒绝在 `main` 上发布、拒绝脏工作树、拒绝复用版本目录，并要求候选版本高于 main 与 Test Loader 0.3.8 兼容 Feed 中较新的版本。
- 命令通过唯一 Core 构建器生成候选，并构建全部 10 个独立 Core API v3 功能包 IIFE，写入 `runtime/packages/<id>/v<version>/<id>.js`；Test Core、功能包、CHANGELOG 与禁用状态备用导入包先作为不可变产物提交，取得真实 artifact Commit 后，再生成 `channels/test.json` 和 `channels/test-runtime-packages.json`。两份清单均固定指向该产物 Commit，避免清单自引用。
- 自动运行完整 `npm test` 与 Test channel 本地验证；同步两份 Test 清单到 Test Loader 0.3.8 兼容 Feed，并逐包核验 10 个不可变远程功能包的 SHA-256 与 UTF-8 字节数。Stable `latest.json`、Stable Runtime `runtime/packages/latest.json`、Stable Loader、Stable API v2、release-plan 与 Bootstrap 1.0.6 均不改动。
- 若推送后 Feed 同步中断，执行 `npm run release:test -- sync` 从已提交的候选恢复，不重建产物、不重复推进版本。
- 兼容 Feed 分支不再是 main 的纯快进镜像。每次 main 更新时，工作流将 main 合并进兼容分支；分别保留版本号较新的 Test Core Manifest 与 Test Runtime package Manifest。同版本若指向不同 Core 或功能包字节，必须失败并人工调查，禁止静默覆盖。
- Test Loader 0.3.8 的固定 `channels/test.json` Manifest URL 不变；Core API v3 的 Test 功能包清单固定读取同一兼容分支的 `channels/test-runtime-packages.json`。兼容分支仍是运行时依赖，不能删除，直到新 Test Loader 与 Core 都不再依赖这些地址。

## 分支与 Test Loader 生命周期

- 每项新开发从最新 `main` 建立独立分支；不要从已合并的旧功能分支继续开发。
- 一个明确任务原则上只保留一条活动开发分支。PR 合并或被后续实现取代后，先核对 Manifest、Loader URL、CI 条件和其他活动 PR 是否仍引用该分支，再删除分支引用。
- 已合并代码、PR 讨论和提交记录仍保留在 GitHub 历史中；不需要为了保留 PR 记录而长期保留已合并分支。
- `loader/` 根目录只保留与 `channels/test.json` 当前 `loader_release.version` 对应的一组 Test Loader JS + JSON 导入文件。旧版本 CHANGELOG 可以保留；旧导入包不得继续堆积。
- 任何 Test Loader 使用分支路径读取 Test Manifest 时，该分支属于运行时依赖，不能仅因其 PR 已合并就删除。必须先迁移 Loader 的 Manifest URL、验证新的远程清单与完整更新链，再清理旧分支。
- Test Loader 0.3.8 的固定 Core Manifest URL 仍指向 `integration/phase-3.6.3-scroll-bottom-20261130/channels/test.json`；Core API v3 的 Test package feed 位于同分支 `channels/test-runtime-packages.json`。该兼容分支由 `.github/workflows/sync-test-feed-compat.yml` 自动合并 main，并分别保留版本号较新的两份 Test 清单。不要删除此运行时分支或同步工作流，直到新 Test Loader 与 Core 都不再引用它们。
- 清理分支使用一次性、显式 allowlist 的工作流；必须保护 `main`、所有开放 PR 的 head 分支、当前 Test feed 依赖分支及明确保留的历史工作分支。每条待删分支都要核对预期 SHA；任一分支已移动时整批中止。工作流成功后自动移除自身。

## Test Loader 单独发布（不升级 Core）

当 Test Core 已经发布，但需要单独更新测试通道 Loader 时，在已提交的 `rebuild/**` 功能分支执行：

`npm run release:test-loader`

该命令只更新 Test Manifest 中的 Loader 推荐版本与不可变源码 / 导入包指针；保持当前 Test Core 版本、Core 源码哈希、Runtime package feed、Stable Core、Stable Loader 和 Bootstrap 1.0.6 不变。最低兼容 Loader 版本与推荐 Loader 版本分开管理：旧 Loader 在满足最低版本时仍可继续读取 Test Core；推荐新 Loader 通过禁用状态 JSON 导入包手动替换。命令会同步固定兼容分支，并验证远程 Manifest、Loader 源码 SHA-256 / UTF-8 字节数及导入 JSON 内容一致后才报告完成。
