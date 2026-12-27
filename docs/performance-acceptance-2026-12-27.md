# #158 / #143 性能验收收尾（2026-12-27）

审查基准：main `6c0554b16f3fc7750b75aaaae8b3657f0aafd25f`，Stable Core 0.3.537 / Stable Loader 2.0.22 / 签名整包 r34；Bootstrap 1.0.6 不变。两项分别回答启动和长聊天运行问题。遵循 [RELEASE-POLICY.md](../RELEASE-POLICY.md)：性能研究仍需真实证据，但不重新将旧 Test 发行或三端验收变为 Stable 发布门禁。

## #158 启动链

已实现：`runtime/core/startup-performance.js`、`runtime/core/startup.js`、`runtime/core/package-updater.js`、`loader/stable-v2/startup-timing.js` 及诊断导出。Loader/Core-ready/Loader completion、必需包检查、不同来源、阶段和包 init 排行有界采集。现行签名整包恢复替代旧逐包下载/Blob 执行的快路径；旧包更新路径仍有缓存、网络和回退测量。整包路径应按 bundle 恢复/校验/执行、包激活和偏好缓存归因，而不是人为拆成虚构的逐包网络耗时。

历史实测（不同版本、不同时间的诊断，不能混为同条件 A/B）：
- #158 既有 0.3.458 / 0.3.12 热启动各 5 次：ST Windows ready 中位 2670.5 ms、P95 3020.1 ms；TT iPhone 中位 1453 ms、P95 1457.6 ms（5 样本估计）。
- 12-15 Freesia-Turbo-TLE-1797361235559.json：ST Windows / Stable Loader 2.0.14 / Core 0.3.494，热启动 1 次，Core Ready 774.4 ms，restore 6.7 ms；不把 2.0.10/11/12/13 的单次数据合并为同一版本样本。
- 12-22 诊断报告.txt：TT iPhone / Stable 0.3.533 / Loader 2.0.19 / signed-bundle r31 / LKG，热启动 1 次。Loader→Core 288 ms；Core→Ready 413 ms；合计 701 ms；Loader completion 734 ms。loader.refresh-automatic 从 733 ms 开始，持续 180 ms，结束约 913 ms，不等同于 loader completion，更不计入 701 ms ready。偏好 batch-read 11 ms；Core activation 143 ms；最慢包 init 是 information-station 1.0.43（31 ms）。旧固定延迟、阻塞远程清单和反复逐包加载已有实测定位及架构整改。

这些证据足以证明启动诊断和多轮针对性整改已交付；不能证明当前 0.3.537 / r34 的冷/热 P95 或严格优于 0.3.369。历史 #143 已明确不要求回装已不可作为正常安装目标的 0.3.369；历史基线保留，不混用测量终点。旧版探针如果无法获得可比较数据，记录 unavailable，不伪造按钮点击全链或资源网络阶段。没有真实冷启动样本时不将 LKG 热启动写成冷启动。签名包 revision/hash 与 Loader/Core 版本固定后再比较。

**剩余验收**：用现有诊断报告/加速侠即可，无需新 Test 发行。优先同一 Windows ST 环境，现行 Stable 普通热启动 5 次（可合并已具有相同构建、环境和计时边界的报告），自然发生的首次/无有效 LKG 冷启动单独归档；不为测试删除用户数据或要求回装旧版。计算中位/P95，确认 Ready、后台检查结束与失败/回退分开；如出现可归因异常才修改对应代码。冷样本不足和历史原始 A/B 不可比时明确记为限制，不能宣称严格历史性能门槛通过。仅在真实验收证据充分或项目维护者明确接受这些限制后关闭 #158。

## #143 1800 楼运行

原始对照 #143 comment v2.1.0（同一长聊天、虚拟化开启）完整开关绘制：无 TLE 3.766s、0.3.369 4.422s、0.3.427 测试组合 5.679s。它们是历史数据（当时 Test Core 识别受限），不是现行版本结论。

已存在的针对性整改：信息站 provider 缓存、唯一 selector 跳过几何排名、限域原生面板观察且忽略聊天/预设条目重绘；聊天 identity 与全量 snapshot 区分、统一 chat-context 事件扇出及释放；楼层侠只读 IndexedDB request success 返回且写入保持事务提交；搜索按需、分页。源码及 tests/tle-performance-audit.test.mjs、tests/runtime/core/chat-search.test.mjs、tests/runtime/core/chat-context.test.mjs、tests/runtime/core/chat-visibility-store.test.mjs 可追溯。不能根据源码单独断言实际性能已恢复。

12-15 加速侠原始报告 Freesia-Turbo-TLE-1797339703033.json / 1797337187683.json（相同 ID 的累计导出只算一次）包含 Windows ST 的 1800 楼 warm、虚拟化开启测试。使用报告的 roundtripFrameMs（打开/关闭 secondFrame 合计；不同于 v2.1.0 指标）：
|环境|回合 frame|滚动最大帧间隔|
|---|---:|---:|
|关闭 TLE（首个样本）|1543.1 ms|116.7 ms|
|Stable Core 0.3.485 / Loader 2.0.8|3379.9 ms|291.9 ms|
|Test Core 0.3.493 / Loader 0.3.16|3462.2 ms|291.9 ms|
|关闭 TLE（第二个样本）|1656.6 ms|未在本次读取范围内核实|

对照标记 eligible，但每 TLE 版本只有这一轮，不能从开关差额直接归因 TLE CPU；宿主网络/事件/浏览器布局及虚拟化冲突必须区分。12-17 0.3.510–0.3.514 的快切、方案、楼层隐藏和 lifecycle 导出标为 guided-behavior-confirmation（部分聊天楼数改变），并非可直接比较的完整性能回合。用户已查实删除最后一楼卡顿由加速侠虚拟化和酒馆助手“要渲染 X 条消息”冲突；固定使用一种虚拟化方案，不再要求无虚拟化专项，也不把该冲突记作 TLE 未修 bug。

**新增回归守卫（纯合成，无真实聊天或持续运行探针）**：`tests/runtime/core/performance-regression.test.mjs` 执行 1800 条合成消息、短/长切换 50 轮、两个消费者、5 轮销毁/重建；保证普通生命周期不读取任何消息条目、宿主每事件仅一个监听、停止后释放。另测重叠 init 时间、缓存失败事件、来源、包排行以及 Core Ready、Loader completion、后台更新分离。针对当前 main 源码本地 Node 24 运行新文件与既有 Core/Loader startup timing 测试：6/6 PASS。属于工作量/生命周期确定性防回归，不是浏览器 FPS 基准。

**剩余验收**：优先 Windows ST，无需新版本。固定同一约1800楼聊天、主题/配置和一种虚拟化、同一任务标识，使用加速侠现有 TLE 专项，交替关闭 TLE/当前 Stable 5 轮（有确实可获得的同协议上次 Stable 对照时复用，不要求旧版回装；若无则以本次 Stable 建立后续同协议基线）。重点采集 roundtrip、连续滚动、静置与发送/删除、面板操作和生命周期；输出中位/P95、长任务、帧间隔、阻塞、内存/监听器变化；不支持指标标为不可用，不把 API 生成等待当 TLE CPU。若新版本相对已接受的同条件基线有可重复的明显退化，优先按加速侠归因修复 TLE 增量成本后重测；关闭 TLE 是宿主底噪而非要求启用 TLE 后零成本。当前尚不能判断现行 Stable 是否仍有该性能回归，不以自动化或早期单次样本替代作者真实验收。将 #143 保留开放，待实机确认后关闭。

不修改 Runtime/Loader/Bootstrap、发行文件或版本号；原始历史讨论保留。本收尾不阻塞其他 Stable 发布。
