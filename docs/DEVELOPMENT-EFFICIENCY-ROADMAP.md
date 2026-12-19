# TLE 单包开发与交付 · #121

适用于 Core API v3 和 Loader 2。当前正式版本取自 [release-plan.json](../release-plan.json)，运行包取自 [Stable 清单](../runtime/packages/latest.json)。Test 以 [兼容分支](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/blob/integration/phase-3.6.3-scroll-bottom-20261130/channels/test-runtime-packages.json) 为准。设备验收遵循 [发布策略](../RELEASE-POLICY.md)。永久安装入口保持 Bootstrap 1.0.6。

## 先确定改动范围

1. 从最新 main 创建 rebuild/issue-编号-描述 分支。执行 `npm run test:runtime -- --list` 查找功能包 ID、源码目录、测试目录和使用的服务。目录来自 runtime/packages.json。
2. 仅改动单个功能包时，修改该包源码、对应测试、入口版本和目录中该包的版本。无需修改 Core 版本、生成文件、Loader 或安装入口。示例命令为 `npm run test:runtime -- world-info.layout`，也接受目录名 world-info-layout。
3. 提交后运行 `GITHUB_BASE_REF=main npm run test:runtime:affected -- --plan` 查看与主线共同起点以来的变更。未设置基线时本地默认比较上一提交。仅业务包变化时运行目标范围。公共服务、权限、注册顺序、未知路径或无法确定差异时扩大验证。单包内部改动也要检查对外公开的接口及其调用者。
4. 新包初次接入会改变 Core 必需列表，按 Core 变更处理。在 tests/runtime/同名目录 放置专项测试。分类器回归会检查每个已登记包的源码、专项测试和版本变更。全量范围汇总失败，单包发布遇到失败立即停止。

## 两条发布路径

### Test 独立发布

仅在确有发布需求时使用提交标记 `[release-package:包ID]`。同一提交不得混用 Core 发布标记。工作流共用发布锁，要求包含已发布目标包的来源提交，执行目标专项测试和发布契约测试，校验其他记录，原子推送并核对远程清单和目标字节。保留公共 Test 分支，不能将整个历史分支合入 main。

### Stable 复用不可变产物

在独立工作区准备目标包已通过验收的源码、目录版本、Test 清单记录和原始产物，保留正式 Core 版本与其余正式包。先获取 origin/main 和上述 Test 兼容分支的最新 Git 引用。

- `npm run stage:runtime:stable -- world-info.layout` 仅预检。核对目标的 Test 来源提交、清单、所有待签名包的哈希与字节数。相同记录无需发布。若签名构建会夹带其他更新，回到目标包的独立候选准备阶段。
- 获得正式发布指令后，追加 `--stage` 只在本地暂存 runtime/packages/latest.json。单包晋升不得改变权限、注册顺序、默认开关、存储契约或同版源码。修订号跟随已签名历史递增。
- 随后使用现有 Loader 2 整包流程。使用 `node scripts/build-stable-v2.mjs --staged-free-rehearsal` 检查已暂存的版本和修订号，固定候选整包，然后走现有签名、产物校验、清单提交和远程更新链回放。免费签名流程会推进 Loader 补丁版本。禁止只发布暂存清单或绕过签名。
- 覆盖侠等可选脚本使用另一套可信清单，不能通过以上命令晋升。

## 恢复与验收

以 [#121](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/issues/121) 最新状态、任务分支、PR 和准确提交对应的 CI 为准。已合并任务不从旧分支恢复。任务分支使用 `npm run checkpoint -- resume` 检查记录、祖先关系和待推送状态。保存检查点时 WORK-STATE.json 同步生成人类可读摘要，旧摘要保留为历史。

已验证案例为 [整理侠 1.0.61](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/49040237140)。下一次真实单包更新记录改动文件、测试范围、构建次数、耗时、发布前后版本、来源提交与远程验证结果。按风险复用已有 ST 和 TT 证据，区分自动化与实机。后续优先完善包来源诊断和预设方案服务边界，按实际修改频率决定是否继续拆分。

## 读取更新诊断

在「引擎体检仪」复制报告，查看 `core.packageEvidence`。

- `signed-bundle` 表示 Loader 2 已校验的整包。对照 revision、sourceCommit 和 verifiedSha256，再检查 status。未注册或停用的包不能据此认定已运行。
- `runtime-feed` 表示使用独立功能包清单。顶层 route 是清单线路，包记录的 route 说明已验证源码来自哪个下载源、缓存或回退。没有刷新清单时不编造远程修订号。packages 只显示与当前注册版本吻合的记录。
- attempts 记录未采用的候选。stale 表示旧版本被拒绝，integrity 表示校验失败，activation 表示加载或启用失败。还可能出现下载、缓存、状态写入或恢复失败。出现回退时以当前注册状态和实际版本为准。
- 报告不保存脚本正文、请求参数或新的异常原文。卸载后清理内存记录。诊断不会额外下载功能包。
