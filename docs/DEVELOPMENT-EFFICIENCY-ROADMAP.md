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

发布任务和增量检查按相同规则选择专项测试。普通增量检查构建目标包一次。发布任务只构建目标包两次，第一次验证候选，第二次写入版本目录并逐字节核对。固定的回底侠构建样例只参加 Loader 回归。

原子推送后，日志记录触发提交、测试文件、构建摘要、版本变化、产物提交、清单修订号和耗时。此时仍须等待远程核验。若推送成功但 HTTP 核验超时，重跑原任务即可。脚本依据原事件提交识别连续的产物和清单提交，核对发布分支、其他包、Core、Loader 与历史记录，然后只读取远程文件核验。分支已有其他提交时停止，先检查最新清单，避免重放旧发布。临时仓库演练使用本地 Git 与模拟 HTTP，不能替代线上验收。

### Stable 复用不可变产物

在独立工作区准备目标包已通过验收的源码、目录版本、Test 清单记录和原始产物，保留正式 Core 版本与其余正式包。先获取 origin/main 和上述 Test 兼容分支的最新 Git 引用。

- `npm run stage:runtime:stable -- world-info.layout` 仅预检。核对目标的 Test 来源提交、清单、所有待签名包的哈希与字节数。相同记录无需发布。若签名构建会夹带其他更新，回到目标包的独立候选准备阶段。
- 获得正式发布指令后，追加 `--stage` 只在本地暂存 runtime/packages/latest.json。单包晋升不得改变权限、注册顺序、默认开关、存储契约或同版源码。修订号跟随已签名历史递增。
- 随后使用现有 Loader 2 整包流程。使用 `node scripts/build-stable-v2.mjs --staged-free-rehearsal` 检查已暂存的版本和修订号，固定候选整包，然后走现有签名、产物校验、清单提交和远程更新链回放。免费签名流程会推进 Loader 补丁版本。禁止只发布暂存清单或绕过签名。
- 覆盖侠等可选脚本使用另一套可信清单，不能通过以上命令晋升。

## 恢复与验收

以 [#121](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/issues/121) 最新状态、任务分支、PR 和准确提交对应的 CI 为准。已合并任务不从旧分支恢复。任务分支使用 `npm run checkpoint -- resume` 检查记录、祖先关系和待推送状态。保存检查点时 WORK-STATE.json 同步生成人类可读摘要，旧摘要保留为历史。

已验证案例为 [整理侠 1.0.61](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/49040237140)。下一次真实单包更新记录改动文件、测试范围、构建次数、耗时、发布前后版本、来源提交与远程验证结果。按风险复用已有 ST 和 TT 证据，区分自动化与实机。按实际修改频率决定后续拆分范围。

### 跨包集成与中断恢复

改动共享 Core 服务并同时升级协作包时，走 Core Test 发行流程。若已推送产物但中断在首次记录进度之前，恢复时按构建器选出的功能包逐一检查原产物提交中的版本路径。清单增加或减少功能包时无需调整包数常量。某个版本缺失时先核对提交和清单，不能用其他版本或后来补入的文件替代。

[0.3.533 发行记录](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/50614133100) 对应 [#276](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/276) 的包来源诊断、设置注册和预设方案服务。对比 [Test 0.3.531](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/blob/34e2835ae7dcc65473648213ae91ba6d364cc320/channels/test-runtime-packages.json) 和 [Test 0.3.533](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/blob/df8bdaeb94a7b6e80563022f266f966b7f0e97e8/channels/test-runtime-packages.json)，15 个包重新绑定到同一产物提交。仅信息站 1.0.43、预设配套 1.0.29、配套侠 1.0.18 的内容变化，另外 12 个包的摘要与长度保持一致。判断实际改动范围时应同时比较版本、摘要和字节数。该次结果用于跨包 Test 发行核验，单包独立发布、Stable 分发和实机验收分别记录。

## 读取更新诊断

在「引擎体检仪」复制报告，查看 `core.packageEvidence`。

- `signed-bundle` 表示 Loader 2 已校验的整包。对照 revision、sourceCommit 和 verifiedSha256，再检查 status。未注册或停用的包不能据此认定已运行。
- `runtime-feed` 表示使用独立功能包清单。顶层 route 是清单线路，包记录的 route 说明已验证源码来自哪个下载源、缓存或回退。没有刷新清单时不编造远程修订号。packages 只显示与当前注册版本吻合的记录。
- attempts 记录未采用的候选。stale 表示旧版本被拒绝，integrity 表示校验失败，activation 表示加载或启用失败。还可能出现下载、缓存、状态写入或恢复失败。出现回退时以当前注册状态和实际版本为准。
- 报告不保存脚本正文、请求参数或新的异常原文。卸载后清理内存记录。诊断不会额外下载功能包。

## 可选脚本独立更新

适用于已集成本方案的 Core。旧 Core 仍只认原来固定的版本。三款脚本继续由酒馆助手独立管理，已有脚本不会被 TLE 自动替换。

1. 将新脚本按原目录和文件名规范提交，保留已发布的不可变文件。先取得该提交完整 SHA。脚本 ID、名称前缀和大小上限由 Core 固定。
2. 在干净工作区运行 `node scripts/optional-catalog.mjs --prepare <key> <version> <commit>`。只改 optional-modules/manifest.json 目标项，输出清单的发行标记。使用 `node scripts/optional-catalog.mjs --check` 复核 Git 原件、本地字节和 SHA-256。
3. 获授权发布时，进入 main 的最终提交第一行须完整使用输出的 `optional-v1 <清单 SHA-256>`。合并时勿追加 PR 编号。核对 Verify optional script catalog 的 main push 检查，失败或仅有 PR 验证的版本不会被选中。若标记有误，修正清单并通过正式检查后再确认分发。
4. 引擎首次进入扩展页或手动刷新时，匿名读取指定仓库的成功工作流记录，再按固定提交及清单摘要校验各脚本。信任边界为 GitHub API 和本仓库 main 的发布权限。它与 Loader 2 签名整包相互独立。API 受限或校验失败时本次会话保留上次可信版本，重新启动时以 Core 固定快照为基线。点击安装才请求脚本正文。

后续同一身份的正常脚本升版无需改动 Core、Loader、Bootstrap 或 Runtime 清单。仅调整基础信任范围、增删脚本或变更管理行为时需要重新评估 Core。禁止把移动分支或 CDN 中的清单单独作为安装授权。

## 预设方案接口 v1

接口按现有 resource-catalog 的模块身份分配。引擎设置和信息站不依赖原生工具栏是否展开。旧 Core 或旧功能包仍可使用原生按钮和事件。原生预设选择器、宿主上下文和弹窗能力仍由预设配套调用。

| 调用方 | 可用接口 | 生命周期 |
| --- | --- | --- |
| preset.companion | registerPresetSchemeManager 注册打开、名称、列表和应用操作 | 同一时间只允许一个提供方，注销或停用后旧引用失效 |
| information-station | getPresetSchemeManager、subscribePresetSchemes | 闲置时仅读取上一次应用的方案名称，收到变更后清理对应缓存 |
| session.companion | notifyPresetSchemeChange | 切换预设时发出变更通知，保持已有记录和原生开关行为 |
| 引擎设置 | openPresetSchemeManager | 直接打开已注册的管理页，未注册时兼容旧包 |

正常改动只跑对应模块专项测试。修改接口、缓存或生命周期时，还要运行下列交叉测试，并由 CI 执行共享 Core 回归。

```sh
node --test tests/runtime/core/preset-scheme-service.test.mjs tests/runtime/information-station/preset-scheme.test.mjs tests/information-station-preset-scheme-read-cache.test.mjs
```

## 引擎设置注册 · Test 0.3.533 起

### 增加或维护整包开关

已接入的功能包在自己的 entry.js 的 definition 上声明 `engineToggle`。以下写法取自预设配套，帮助文字为缩略示例。

```js
engineToggle: Object.freeze({
  version: 1,
  section: 'preset-scheme',
  label: '预设推理配套',
  help: '为对话补全预设绑定推理格式。',
}),
```

- 支持 layout、grouping、chat、preset-scheme 四个已有分区。label 限 80 字符，help 限 512 字符。只接受上述四个字段。渲染使用纯文本，不接受 HTML、脚本回调、目标包 ID 或任意存储键。
- Core 从已注册定义读取开关，停用的包无需运行 init。操作目标就是该包，启停结果以更新器保存后的状态为准。启停进行中统一锁定整包开关，暂停后禁用，恢复后重新读取。替换失败沿用原定义。
- 旧版正则分组、预设分组、世界书布局、预设配套保留原有键和说明作为兼容默认值。新增声明可覆盖本包展示信息。其他包撤销声明后，下次刷新移除对应控件。
- 仅支持新契约的 Core 会读取新声明。向已有功能包增加整包开关时，仍要判断旧 Core 的用户是否需要同步入口。首次新增包、改权限或改变默认启用状态继续按共享变更处理。

### 维护包内偏好和信息站

导航、记录预览、聊天等 10 个内部开关由 engine-feature-settings.js 处理。保留原存储键与默认值，导航由自身 API 保存，回底侠和渐隐侠继续消费原有 change 事件，避免重复调用。包内偏好不通过整包更新器切换。

信息站从自身 providers.js 导出有序列表，公开的 api.providerControls v1 只含 id、label、quick、jump。信息站可在包内调整顺序和可用操作。流式传输仍单列置顶，旧包使用兼容列表。普通刷新复用已挂载控件，替换列表时移除旧行。

### 专项回归

```sh
npm run test:runtime -- preset.companion information-station
node --test tests/runtime/core/engine-settings.test.mjs tests/runtime/core/engine-panel.test.mjs tests/information-station-preset-scheme-navigation.test.mjs
```

只改动预设配套或信息站时按实际包选择范围。首次接入及共享 Core 改动运行完整回归。模拟增加功能包、替换失败、旧面板兼容和暂停恢复均属于自动化验证，不能替代真实单包分发记录。
