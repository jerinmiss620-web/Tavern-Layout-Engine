## 2026-12-13 · Stable Core 0.3.468 · Core v3 更新链紧急修复

- Stable Runtime 清单增加 jsDelivr、Fastly、GitHub Raw 多源回退；单一 Raw 请求超时不再直接使 11 个必需功能包全部未就绪。
- 清单版本必须匹配当前 Core；拒绝 CDN 返回的陈旧版本并继续尝试其他来源。
- Gallery Home 1.0.4 补齐 Core API v3 的 `setEnabled` 控制接口，修复 Engine Hub 将记录预览判为未就绪的问题。
- Permanent Bootstrap 1.0.6、Stable Loader 0.3.11 不变；0.3.467 原始发布文件保持不变。

## 2026-12-13 · Stable Core 0.3.467 · Loader 0.3.10

- 整理侠支持背景网格和改名、角色聊天文件管理、角色标签、自定义分组与世界书绑定筛选，调整移动端布局和查找替换。
- 聊天右上角快捷入口可打开酒馆助手脚本菜单，支持分组、开关、搜索与排序。会话侠可指定默认标签页。
- 信息站支持切换流式传输，恢复导航栏点击外部收起，改进移动端面板与主题适配。
- Core API v3 将 11 个功能包独立加载和校验。正式通道使用独立清单，保留旧版回滚资源。

已有 Bootstrap 1.0.6 用户无需重新导入。最低 Stable Loader 版本为 0.3.10。
- 整理侠 1.0.59 修复回滚过程中面板销毁后仍尝试刷新资源的问题。

## 2026-12-03 · Stable Module · 楼层侠 1.0.11 正式发布

- 将已在 Test 通道完成自动化回归并经用户实机确认有效的楼层侠 1.0.11 晋升至 Stable API v2。
- 修复删除消息后未重新维护最新 X 层可见窗口的问题；原生消息删除事件触发后，自动恢复因楼层索引变化而进入最新窗口的消息。
- 开启自动隐藏时立即整理当前聊天；启动和切换聊天时也会按已保存设置校准。
- 性能审计：自动模式关闭时不注册自动隐藏事件监听；开启时仅注册 `MESSAGE_RECEIVED` / `MESSAGE_DELETED` 两个事件监听。没有新增轮询、定时任务或 MutationObserver；删除路径仅按事件触发，并复用现有串行快速隐藏流程。
- Stable API v2 仅更新 `session.floor` 固定引用至 Commit `50943f3a61365d0078d6950f4d2cc172fd5b7e33`（85,007 bytes；SHA-256 `0f8e3e8916d0bdbdc35fe6fdb84143e77a5a12c3a2cba0bc9b666b36abc39786`）。
- 不重建 Core，不升级 Loader，不修改 Bootstrap 1.0.6；旧版 Core 使用的 legacy `modules/stable.json` 保持不变。

## 2026-12-03 · 楼层侠 1.0.11 · 删除后维持最新窗口与自动启动（Test 模块候选）

- 自动隐藏开启时立即对当前聊天执行一次快速隐藏，不再要求用户先手动点击「隐藏其余楼层」；持久化开启状态在模块启动、切换聊天时也会自动校准当前聊天。
- 新增原生 `MESSAGE_DELETED` 事件监听。通过消息操作删除、删除模式批量删除或删除最后一条消息后，重新计算最新 X 层并恢复刚进入可见窗口的隐藏楼层。
- 删除后同步重置新消息事件游标，避免下一条 AI 回复因楼层索引回退而被去重逻辑误丢弃。
- 快速隐藏只对仍可见的旧楼层范围执行 `/hide`；若旧范围已正确隐藏且最新窗口也可见，则不重复执行命令。
- 自动模式需要宿主同时提供 `MESSAGE_RECEIVED` 与 `MESSAGE_DELETED` 事件；缺失时明确拒绝启用，不提供半失效状态。
- 仅升级 Test Manifest 中的 session.floor 1.0.11；Stable 固定引用、Core、Loader 与 Bootstrap 1.0.6 不变。

## 2026-12-03 · 楼层侠 1.0.10 · 快速隐藏恢复最新窗口（Test 模块候选）

- 快速隐藏旧楼层后，重新读取当前聊天；若最近 X 层中存在此前已隐藏的消息，则执行原生 `/unhide` 恢复，并核验恢复结果。
- 同步清理这些已恢复消息对应的隐藏楼层保护记录，避免保护机制把它们继续视为应隐藏楼层。
- 当聊天总楼层数尚未超过 X 时，自动模式也会检查并恢复当前窗口内已隐藏的楼层。
- 自动模式继续只监听 `MESSAGE_RECEIVED`，不增加轮询或 MutationObserver；手动快速隐藏同样保证最近 X 层可见。
- 仅升级 Test Manifest 中的 session.floor 1.0.10；Stable 模块固定引用、Core、Loader 与 Bootstrap 1.0.6 均不变。

# v0.3.369 · 高清头像引擎内置版显示修正

- 模块内部版本列表中，Stable Core 内置的高清头像 fallback 不再向用户显示内部占位版本 `0.0.0`。
- 当当前运行实现为 Core 内置 fallback 时，名称显示为「高清头像引擎 · 内置版」，版本从头像引擎运行时 API 读取，显示为「桃mini 4.5.14 · 运行中」。
- 只有 Test 通道的独立 `avatar.hd` 模块仍按独立模块版本显示；若独立候选初始化失败并回退到 Core 内置实现，则准确显示内置版，并保留可用版本提示。
- 仅调整模块状态展示和诊断快照的只读版本字段；不改变头像处理逻辑、生命周期、模块清单、模块版本或 SHA-256 固定引用。
- Stable Core v0.3.369；Stable Loader 0.3.9、Test Loader 0.3.8、Bootstrap 1.0.6 与 9 个 Stable 模块固定引用不变。

## 2026-12-03 · 楼层侠 1.0.9 · 可选自动快速隐藏（Test 模块候选）

- 「快速隐藏」标题右侧新增默认关闭的「自动隐藏」复选框；复用现有「保留最新 X 层」数量。酒馆记录到新的 AI 消息（MESSAGE_RECEIVED）后，自动执行一次快速隐藏，始终维持最近 X 层可见。
- 仅监听 MESSAGE_RECEIVED；同一楼层的重复事件不会重复隐藏。自动模式关闭或模块卸载时解除监听；手动快速隐藏保持不变，不使用轮询或新增 MutationObserver。
- 仅升级 Test Manifest 中的 session.floor 1.0.9；Stable Manifest 保持 1.0.8，Core、Loader 与 Bootstrap 均不变。

## 2026-12-03 · Stable Loader Runtime v0.3.9 · 可变清单陈旧 CDN 修复

- 根因：Stable Loader v0.3.7 在 Core 尚未初始化时优先请求 jsDelivr / Fastly 的 `main/latest.json` 分支别名；CDN 缓存可能仍返回历史 v0.3.351 清单，导致已发布的 v0.3.368 被误判为不存在。
- v0.3.9 对 `main/latest.json` 与 `main/loader/latest.json` 只请求 GitHub Raw，并对该权威来源进行三次有界重试；不再将 CDN 分支缓存作为版本指针。
- 固定 Commit 的 Core / Loader 源码仍保留 CDN 优先、GitHub Raw 回退；SHA-256、字节数、来源校验与 LKG / Previous 回滚机制不变。
- 新增真实 v0.3.351 历史清单的陈旧 CDN 回归模拟，覆盖 Core 尚未初始化的启动路径。
- Stable Core v0.3.368 不重新构建；Test Loader 0.3.8、Bootstrap 1.0.6 不变。Stable Core manifest 的最低 Loader 要求仍为 0.3.7，因为 Core 0.3.368 与该版本兼容。

## 2026-12-03 · Stable Core v0.3.368 正式发布

- 将 PR #95 已通过 main CI 46927645589 的 Core 原始字节与 9 个生产模块晋升正式通道；没有新的运行时代码修改。
- Stable Loader Runtime 0.3.9、Test Loader 0.3.8、Bootstrap 1.0.6。
- 独立 HD Avatar 与 Core Services Smoke 继续仅用于 Test；内置头像 fallback 随 Core 晋升。
- 正式版候选完整 CI、远程更新链与合并后 main CI 是发布门槛；实机主题覆盖不由自动化替代。

## 2026-12-03 · Test Core v0.3.368 · 第六阶段性能收尾

- 保留 v0.3.367 第五阶段全部优化，实机报告 v6 已确认快捷状态和楼层零间距单次平均耗时明显降低。
- 信息站：仅查询显示的资源；每轮单次索引现有行；仅在内容、状态或顺序改变时写入 DOM；保持行节点与焦点；避免重复写入推理格式缓存、问候与停靠按钮状态。
- 配套侠 1.0.9：角色切换使用同一数据快照进入自动应用；异步准备原生管理器后读取最新数据，复用原始条目恢复与激活记录清理的数据；已不存在的激活记录不再写入本地存储。保留原生渲染、预设恢复、角色隔离及定时方案安全约束。
- 生命周期：信息站待执行 RAF 在卸载时取消，执行前重新检查导航模式；配套侠角色切换定时器运行后及卸载时清零。
- 生命周期补充：TT 推理格式临时展开的双帧任务在卸载时取消并恢复原始折叠状态，包括已停放的节点；增加四条行为回归。
- 性能报告仍为 v6。不追查无法归属的定时器，不新增全局拦截、不扩大诊断范围。未知来源没有被证明属于或不属于 TLE。
- Stable Core 0.3.351、Stable Loader 0.3.7、Test Loader 0.3.8、Bootstrap 1.0.6 不变。候选待完整 CI 验证，未宣称新版实机耗时收益。

## 2026-12-02 · Test Core v0.3.367 · 实测热点性能优化

- 性能报告 v6：记录实际 Core 版本，修正 TLE 同步活动生成阶段归属，长帧明细上限提高至 200；保留全周期有界聚合。
- Core 聊天快捷状态刷新使用只读命中栈，旧宿主保留精确恢复 pointer-events 的兼容路径；减少重复样式读取和未变化的 DOM 写入。
- 楼层零间距合并几何读取，跳过纯文本直接子节点变动，保留 TT 虚拟楼层与主题样式兼容。
- 快捷选择器按组一次分配、离线构建并一次挂载列表；切换期间仅禁用现有按钮；单列目录读取、选项渲染、重新验证和实际应用耗时。
- 渐隐侠 1.0.1 合并刷新帧、保留同一聊天的可复用壁纸变量；回底侠 1.0.1 避免无变化的按钮属性写入；配套侠 1.0.8 复用角色切换数据并批量挂载列表。
- 稳定版 Core 0.3.351、Stable Loader 0.3.7、Test Loader 0.3.8、Bootstrap 1.0.6 不变。性能收益须通过最终实机采样验证；当前为待 CI 验证候选。

## 2026-12-02 · Test Core v0.3.365 · Performance attribution v5

- 性能报告 v5：所有浏览器交付的长帧继续累计脚本、来源、函数、入口、布局耗时，独立于明细上限；最严重长帧/长任务另外保留。来源与排行容量有界，超限明确统计。
- 按本次采样匿名 ID 区分不透明 Blob；TLE 已校验模块通过加载器登记真实模块 ID 和版本；其他来源仅提供路径或未知证据，不推测所属脚本。
- 记录可用的源码字符位置、强制布局、暂停、渲染阶段与阻塞耗时；不将重叠指标相加或解释为 CPU 份额。
- 单列 TLE 同步埋点、异步操作总耗时、诊断观察器处理时间；新增 Core 布局、快捷入口、预设折叠、楼层间距和诊断按钮的延迟回调埋点。
- 停止采样后面板直接展示脚本证据覆盖率和前三来源；完整报告仍可复制。
- 不劫持全局 API、不轮询、不读取聊天正文；不改变 Stable、Loader、Bootstrap 或模块版本。

限制：LoAF 不能提供每个长任务的完整调用栈，跨域或没有脚本条目时仍未知；未登记的第三方 Blob 只能区分身份，不能保证识别具体名字；TLE 埋点尚非完整函数级覆盖。

## 2026-12-02 · Performance diagnosis v4 · Test Core 0.3.364

- 在采样期间至少观察到一次真实生成开始事件后，将首轮生成开始前已记录的 Long Task / Long Animation Frame 回溯归类为“生成之外”，不再将它们长期留在“生成阶段未知”。
- 若整次采样未观察到真实生成事件，仍保留未知分类，避免把监听器注册成功误当成实际生成。
- 报告明细中的 `duringGeneration` 与汇总计数/时长同步回溯修正；新增 `preGenerationEventsReclassifiedAsOutside`。
- 回归覆盖生成前、生成中和无生成事件三种情况。
- Test Loader `0.3.8`、Stable Core `0.3.351`、Stable Loader `0.3.7`、Bootstrap `1.0.6` 与独立模块不变。

## 2026-12-02 · Performance diagnosis v3 · Test Core v0.3.363

- Long Task / Long Animation Frame 总量继续完整累计；达到明细上限后跳过后续脚本归因与 TLE 活动重叠扫描，限制诊断器自身的额外工作量。
- 生成事件按每轮独立记录；区分监听器注册成功与真实生成事件到达。没有生成事件时，长任务分类为未知，不再错误归为生成外。
- 每轮生成单独记录流式事件证据；没有观察到流式事件不再被解释为确定的非流式状态。
- 报告新增 sampleWindow / generationWindow 每分钟归一化指标，避免不同采样时长直接比较原始计数。
- Test Core v0.3.363；Test Loader 0.3.8、Stable Core v0.3.351、Stable Loader 0.3.7、Bootstrap 1.0.6 与独立模块不变。

## 2026-12-02 · Performance diagnosis · Test Core v0.3.362

## 2026-12-02 · Test-only 配套侠 1.0.6 · 预设恢复回归修复

- 修复角色专属预设条目状态在目标预设切换前执行预检的问题。现在先完成方案中的原生预设切换，再检查并恢复角色专属条目。
- 若方案只保存条目快照而未单独勾选预设，也会按快照记录的预设名称查找并加载；显式预设与快照不一致时安全停止，避免把开关写入错误预设。
- 删除配套侠独立的接口来源选择项；接口来源由原生连接配置方案管理，配套侠只保留连接配置和模型。
- Test Manifest 更新 `session.companion@1.0.6` 不可变源码引用。Stable Companion `1.0.3`、Stable Core `0.3.351`、Stable Loader `0.3.7`、Test Core `0.3.362`、Test Loader `0.3.8` 与 Bootstrap `1.0.6` 不变。


- 性能采样报告 v2：Long Task 明细、LoAF 脚本归因、TLE 同步活动重叠、生成事件关联与流式事件计数。
- 明细有上限，按需启用，停止或销毁时释放监听；不读取流式正文。Stable、Loader、Bootstrap 及独立模块均不变。

## 2026-12-02 · Performance phase 4D · Test-only 伪装侠 1.0.5

- 伪装侠改为按 MutationRecord 增量处理：普通正文、名称和头像变化只处理受影响的楼层，不再每次重新查询整份聊天记录。
- 「最新 N 层」使用缓存的楼层顺序、索引与范围成员集合；新增、删除或移动楼层时只处理真正进入或退出范围的楼层，未变化的范围内楼层不重复处理。
- 删除楼层前恢复其原始名称、正文和头像；关闭功能、切换聊天及模块销毁时清理监听器、待执行帧、缓存与对象 URL。
- 新增回归覆盖流式文本、最新 N 层新增/删除、无整聊天 DOM 查询、未变化楼层隔离、删除恢复，以及原有全局范围、区间范围、单楼层规则和头像覆盖。
- 仅更新 Test Manifest 中的 `session.mask@1.0.5` 不可变源码 Commit、SHA-256 与 UTF-8 字节数；Test Core v0.3.361、Test Loader 0.3.8、Stable Core v0.3.351、Stable Loader 0.3.7、Bootstrap 1.0.6 均不变。真实运行收益仍待新的性能采样报告量化。

## 2026-12-02 · Performance phase 4C · Test Core v0.3.361

- Gallery Home 原生设置弹窗观察器从 document.body 全子树监听收窄为 body 直接子节点 childList 监听，避免聊天楼层和普通子树变化触发弹窗观察器。
- 初始化仍扫描现有 dialog.popup；新增 body 节点仍检查自身及新包装容器内的弹窗；移除弹窗或包装容器仍执行清理。
- Test Gallery Home 模块升级至 1.1.21；Stable API v2 仍固定使用 1.1.20，Stable Core 与 Stable Manifest 不变。

## 2026-12-02 · Performance phase 4B · Test Core v0.3.360

- Core Chat Shortcut body MutationObserver 回调改为直接遍历 MutationRecord 节点列表，移除临时数组展开和重复创建的筛选函数。
- 保持原有 body/subtree 监听配置、原生抽屉与弹窗选择器、TLE 自有界面排除、聊天区域过滤及外部全屏检测分支不变。
- 延续 v0.3.359 的 HD Avatar 增量处理与 avatar.hd@1.0.1；本次不修改 Stable。

## 2026-12-02 · Performance phase 4A · Test Core v0.3.359

- HD Avatar Engine 将普通 DOM 变化改为增量处理：新增头像只扫描新增节点，头像属性变化只处理对应图片；首次启动仍保留完整扫描。
- Test-only avatar.hd@1.0.1 与 Core fallback 同步，保留 TT 原生头像绕过、AvatarDeblur 兼容、临时身份头像排除、失败回退与卸载恢复。
- 新增回归检查，确保动态头像正常加载，且增量插入不会触发 document-wide avatar querySelectorAll。
- Stable Core v0.3.351、Stable Loader 0.3.7、Test Loader 0.3.8、Bootstrap 1.0.6 不变。

## 2026-12-02 · Test modules · Session tab guidance and measured performance follow-up

- 配套侠新增首行 `small` 说明，解释角色专属方案、切换自动应用与日夜时段方案；伪装侠新增首行 `small` 说明，解释名称/正文替换、头像覆盖、多方案保存及卸除恢复。
- `session.shortcuts@2.4.8` 将原生顶栏目标观察范围缩小到顶栏直接子项、抽屉结构和图标区域；不再因抽屉正文内容变化反复触发目标扫描，并保留动态顶栏图标发现。
- `session.floor@1.0.7` 将保护验证中的 IndexedDB 打开、get 请求和事务完成等待分别计时；未改变备份数据结构、身份匹配、恢复或保护规则。
- Test Manifest 更新 `session.companion@1.0.5`、`session.mask@1.0.4`、`session.shortcuts@2.4.8`、`session.floor@1.0.7` 的不可变源码 Commit、SHA-256 与 UTF-8 字节数。
- 继续使用 Test Core v0.3.358、Test Loader 0.3.8；Stable Core v0.3.351、Stable Loader Runtime 0.3.7、Bootstrap 1.0.6 与 Stable Manifest 不变。
## 2026-12-01 · Stable module refresh · Session Shortcuts 2.4.6

- 修复移动端快捷入口需要连续点击两次的问题：在快捷图标的首次 `pointerup` 直接执行导航，不再等待浏览器合成 `click`。
- 对已处理的 Pointer 兼容 click 按具体按钮抑制，防止重复导航；保留键盘辅助 click 路径。
- 滑动展开后，仅等待紧随滑动的原生兼容 click；下一次真实 `pointerdown` 会清除待抑制标记，不会吞掉后续正常操作。
- 增加触摸保护监听开启时的单击回归，以及滑动 click、下一次真实点击和键盘回退测试。
- 保留 2.4.5 的 TauriTavern 正则独立挂载点修复。
- 仅发布 `session.shortcuts@2.4.6`；Stable Core 0.3.351、Stable Loader Runtime 0.3.7、Bootstrap 1.0.6 不变。

## v0.3.351 · Optional package metadata refinement

- 可选功能包卡片明确显示版本、作者与原生入口；摘要与元信息分层，操作按钮保留横向自适应布局。

## v0.3.351 · 2026-12-01

- Session Shortcuts 2.4.3：按需接管酒馆原生扩展的顶层折叠状态；快捷目标独占展开，其余顶层扩展闭合。
- 手动展开其他顶层扩展时自动互斥；打开原生扩展入口、离开扩展面板或进入 TLE 导航时全部闭合。
- 不递归操作扩展内部折叠；未启用相关快捷目标时不安装托管监听；停用快捷入口即解除监听。
- 修正移动端扩展面板已打开时重复调用原生打开服务可能导致反向关闭的问题。
- Stable Core 0.3.351；Stable Loader Runtime 0.3.7；Bootstrap 1.0.6。

# TLE 更新日志

目前正式版：**Core v0.3.351 / Stable Loader Runtime v0.3.7 / Bootstrap v1.0.6**。

本索引只列已记录的发布版本。历史版本的源码及安装包已从展示目录清理；原始 Git 提交仍保留，回归测试必要的旧源码位于 `tests/fixtures/legacy/`。请从 [README](README.md) 进入最新安装流程，不要导入历史测试脚本。

## 2026-12-01 · Stable Core v0.3.350 · 模块晋升与面板布局整合

- 从最新 `main` 重新建立正式发布分支；不合并 149 个提交的测试整合历史，不把多轮 Test Core 快照或临时修复提交带入正式版。
- 将 `session.shortcuts@2.4.2` 晋升为 Stable API v2 独立模块，复用酒馆原生脚本管理、角色绑定世界书与动态顶栏图标；最多 4 个自定义入口，保留默认关闭与原生导航行为。
- 将 `session.mask@1.0.1` 归一到唯一权威源码 `modules/src/session-mask.js`，移除候选目录作为正式源码入口的做法。
- Stable API v2 现包含 9 个生产模块；Stable 与 Test Manifest 对共同生产模块使用相同的不可变 Commit、SHA-256 和 UTF-8 字节数。HD Avatar 与 Core Services Smoke 仍为 Test-only。
- 整理引擎面板：新面板直接渲染原生折叠结构；旧面板保留集中、幂等的兼容迁移。模块内部版本列表显示真实模块版本。
- 可选功能包改为独立卡片；侧栏信息站采用固定三列，当前角色世界书不支持的快切位置显示禁用图标。
- Stable Core v0.3.350 由统一构建源生成；Stable Loader Runtime 0.3.7、Bootstrap 1.0.6 与 legacy `modules/stable.json` 不变。
- 自动化回归、远程不可变源码核验与下载字节更新链重放结果见 [VALIDATION.md](VALIDATION.md)。


## 2026-12-01 · Test Core v0.3.339 · 旧面板版本标记迁移与仓库清理

- 修复旧版引擎面板迁移：已有「首页 · 记录预览」复选框时，仍会补入 Gallery Home 内部版本标签。
- Gallery Home 版本从实际运行模块或当前 Manifest 读取；独立模块未接管时明确标注 Core 回退。
- 查明 Test Loader 0.3.8 固定读取兼容分支，导致 Test Core v0.3.339 未被发现；已将兼容分支快进至 main，并新增自动同步工作流，防止后续再次落后。
- 清理已合并、已关闭且被后续实现取代的 10 条开发/发布分支；保留 main、Test Loader 运行时依赖及经审查保留的历史工作分支。
- 已退役 Test Core v0.3.304–0.3.338 的源码与导入包清理完成；历史 CHANGELOG 与正式 Stable 发布档案保留。
- Stable Core v0.3.315、Stable Loader Runtime 0.3.7、Test Loader 0.3.8、Bootstrap 1.0.6。

## 2026-12-01 · Test Core v0.3.338 · 模块版本展示与更新链修复

- 引擎面板的模块版本列表不再限定 Test 通道；Stable/Test 两种 Core 构建均显示独立模块、子模块内部版本与运行状态。
- 面板初始化时自动读取一次模块状态，保留手动刷新；该区域只读，不执行模块启停或更新。
- Test Core 改为通过 `main/modules/test.json` 读取 Test Manifest，移除过期的固定 Commit。
- Test Loader 0.3.8、Stable Loader Runtime 0.3.7、Bootstrap 1.0.6 和 Stable Core v0.3.314 不变。

## 2026-12-01 · Stable module refresh · Gallery Home 1.1.20 / Session Companion 1.0.3

正式晋升 `gallery.home@1.1.20` 与 `session.companion@1.0.3` 至 Stable API v2。Gallery Home 修复原生角色编辑抽屉跳转与大描述弹窗布局；配套侠通过原生预设管理器缓存、并发请求合并和条目索引复用，降低角色专属预设条目方案加载耗时。Stable Manifest 与 Test Manifest 使用相同的固定源码 Commit、SHA-256 与 UTF-8 字节数。Stable Core v0.3.315、Stable Loader Runtime 0.3.7、Bootstrap 1.0.6 未修改；不通过 Core 补丁实现模块更新。

## 2026-11-29 · Core v0.3.313 · 楼层侠独立模块与正式更新链整合

详见 [本版完整日志](releases/v0.3.313/CHANGELOG.md)。PR #39 已将 Session Page Registry 与 `session.floor@1.0.0` 正式纳入 Stable Manifest；Core 模块下载新增 jsDelivr、Fastly 与 GitHub Raw 回退，保留固定 Commit、SHA-256 和字节数校验。继续使用 Stable Loader Runtime 0.3.6 与 Bootstrap 1.0.6。Main CI Run `46263965195` 的远程源码核验与完整更新链重放通过；ST 实机验收通过，TT 正式链路实机确认待完成。

## 2026-11-28 · Core v0.3.304 · Freesia 覆盖侠正式功能包同步

详见 [本版完整日志](releases/v0.3.304/CHANGELOG.md)。更新 Freesia 覆盖侠 v1.88.7 的正式功能包名称、文件名、展示版本及固定清单快照；TLE 其他功能模块、Loader Runtime v0.3.6 与 Bootstrap v1.0.6 不变。

## 2026-11-28 · Core v0.3.303 · 打码侠与隐藏楼层保护正式整合

详见 [本版完整日志](releases/v0.3.303/CHANGELOG.md)。正式整合打码侠、统一作用范围与隐藏楼层身份保护；新增正文替换字段高度回归修复。Loader Runtime v0.3.6、Bootstrap v1.0.6 不变。自动化发布验证与实机验收边界见 VALIDATION.md。

## 2026-11-28 · Core v0.3.294 · 角色专属预设条目方案与全局世界书多选（正式发布）

详见 [本版完整日志](releases/v0.3.294/CHANGELOG.md)。新增角色专属预设条目开关方案，按稳定 identifier 保存并保护共享预设的原始状态；全局世界书改为折叠式独立复选下拉，保留缺失条目。PR #28 已合并；正式 main Run #46048318255 通过全量回归、远端不可变源码核验与更新链重放。Stable Loader Runtime v0.3.6 与 Bootstrap v1.0.6 不变。

## 2026-11-27 · Core v0.3.291 · 导航图标可见性与透明度完整修复（正式发布）

- 修复兼容性规则把 `.closedIcon` 排除在透明度控制之外的问题；闭合状态与打开状态统一应用透明度变量。
- 图标选择器由直接子元素改为后代匹配，兼容主题在图标外增加包装元素的 DOM 结构。
- 对图标内部 glyph 与 `::before` 贴图补充可见性、透明度恢复规则。
- 透明度变量仍由滑杆实时写入 `body` 的 `--tle-nav-icon-opacity`；兼容规则由宿主文档 `<head>` 中的 `#tle-core-style` 注入。
- 新增 JSDOM 回归：模拟主题将 open/closed 图标及内部 glyph 隐藏，验证恢复显示、可见性、透明度与包装层 DOM。
- 候选分支 Node 24 全量回归 Run #46032465127 通过；正式 main 远端更新链核验待整合后执行。
- Loader Runtime v0.3.6、Bootstrap v1.0.6 不变。

## 2026-11-27 · Core v0.3.290 · 导航兼容修复图标居中

- 将导航兼容性修复中 `.drawer-icon` 的 `display: block` 改为 `display: flex`，恢复主题原有的 Flex 图标居中机制。
- 明确设置 `align-items: center` 与 `justify-content: center`，修复开启导航兼容性修复后图标靠上、不居中的问题。
- 保留原有图标尺寸、点击区域、可见性与透明度规则；不改变导航交互和其他兼容性选项。
- 新增回归断言，检查图标 Flex 布局、双轴居中及开发源码与正式源码逐字节一致。
- Loader Runtime v0.3.6、Bootstrap v1.0.6 不变。

Node 24 全量回归、正式清单远端核验及下载发布字节后的更新链重放，以本次正式发布工作流结果为准。ST/TT 全主题实机视觉矩阵仍未全部覆盖；自动化回归不替代真实宿主验收。

## 2026-11-27 · Core v0.3.289 · 记录预览与主样式历史补丁清理（正式发布）

详见 [本版完整日志](releases/v0.3.289/CHANGELOG.md)。清理记录预览未使用状态与等价 CSS 历史覆盖；移动端详情区内部间距保持 5px、头像列宽 104px、列间距 8px。保留高清头像引擎、角色记录、配套侠与整理侠完整功能。Loader Runtime v0.3.6、Bootstrap v1.0.6 不变。

## 2026-11-27 · Core v0.3.264 · 配套侠修复与紧凑预览、更新按钮原生化（正式发布）

详见 [本版完整日志](releases/v0.3.264/CHANGELOG.md)。将全局世界书纳入配套方案完整保存/同步，修复宿主恢复上次聊天时默认方案未自动恢复的问题；方案预览取消横向分割线并压缩间距；五个更新相关操作统一继承酒馆原生按钮。保留整理侠查找替换布局优化。Loader Runtime v0.3.6、Bootstrap v1.0.6 不变。

## 2026-11-26 · Core v0.3.259 · 整理侠分组管理与更新面板原生按钮（正式发布）

详见 [本版完整日志](releases/v0.3.259/CHANGELOG.md)。整理侠分组管理交互重整、世界书状态筛选与内容查找替换继续整合；管理确认图标语义统一，更新面板操作按钮继承酒馆原生 `.menu_button`。Loader Runtime v0.3.6 与 Bootstrap v1.0.6 不变。

## 2026-11-26 · Core v0.3.239 · 整理侠三栏分隔线与稳定性修复（正式发布）

详见 [本版完整日志](releases/v0.3.239/CHANGELOG.md)。PC 三栏改用纵向 HR 分隔；同时包含整理侠工具栏防重复挂载、配套侠逐项应用与缺项提示、渐隐侠壁纸镜像按需同步修复。

## Core 更新记录

- [v0.3.304](releases/v0.3.304/CHANGELOG.md)
- [v0.3.303](releases/v0.3.303/CHANGELOG.md)
- [v0.3.294](releases/v0.3.294/CHANGELOG.md)
- [v0.3.291](releases/v0.3.291/CHANGELOG.md)
- [v0.3.290](releases/v0.3.290/CHANGELOG.md)
- [v0.3.289](releases/v0.3.289/CHANGELOG.md)
- [v0.3.259](releases/v0.3.259/CHANGELOG.md)
- [v0.3.239](releases/v0.3.239/CHANGELOG.md)
- [v0.3.220](releases/v0.3.220/CHANGELOG.md)
- [v0.3.219](releases/v0.3.219/CHANGELOG.md)
- [v0.3.218](releases/v0.3.218/CHANGELOG.md)
- [v0.3.217](releases/v0.3.217/CHANGELOG.md)

- [v0.3.215](releases/v0.3.215/CHANGELOG.md)

- [v0.3.214](releases/v0.3.214/CHANGELOG.md)

- [v0.3.213](releases/v0.3.213/CHANGELOG.md)

- [v0.3.212](releases/v0.3.212/CHANGELOG.md)

- [v0.3.211](releases/v0.3.211/CHANGELOG.md)
- [v0.3.210](releases/v0.3.210/CHANGELOG.md)
- [v0.3.209](releases/v0.3.209/CHANGELOG.md)
- [v0.3.208](releases/v0.3.208/CHANGELOG.md)
- [v0.3.207](releases/v0.3.207/CHANGELOG.md)
- [v0.3.206](releases/v0.3.206/CHANGELOG.md)
- [v0.3.205](releases/v0.3.205/CHANGELOG.md)
- [v0.3.204](releases/v0.3.204/CHANGELOG.md)
- [v0.3.203](releases/v0.3.203/CHANGELOG.md)
- [v0.3.202](releases/v0.3.202/CHANGELOG.md)
- [v0.3.198](releases/v0.3.198/CHANGELOG.md)
- [v0.3.197](releases/v0.3.197/CHANGELOG.md)
- [v0.3.196](releases/v0.3.196/CHANGELOG.md)
- [v0.3.195](releases/v0.3.195/CHANGELOG.md)
- [v0.3.194](releases/v0.3.194/CHANGELOG.md)
- [v0.3.193](releases/v0.3.193/CHANGELOG.md)
- [v0.3.192](releases/v0.3.192/CHANGELOG.md)
- [v0.3.191](releases/v0.3.191/CHANGELOG.md)

## Loader / Bootstrap 更新记录

- [Loader Runtime v0.3.6](loader/runtime/v0.3.6/CHANGELOG.md)
- [Loader Runtime v0.3.5](loader/runtime/v0.3.5/CHANGELOG.md)
- [Loader Runtime v0.3.4](loader/runtime/v0.3.4/CHANGELOG.md)
- [Loader Runtime v0.3.3](loader/runtime/v0.3.3/CHANGELOG.md)
- [Stable Loader v0.3.2 测试记录](loader/CHANGELOG-Stable-0.3.2-TEST.md)
- [Stable Loader v0.3.1](loader/CHANGELOG-Stable-0.3.1.md)
- [Test Loader v0.3.0](loader/CHANGELOG-0.3.0.md)
- [Test Loader v0.2.2](loader/CHANGELOG-0.2.2.md)
- [Bootstrap v1.0.6](loader/bootstrap/CHANGELOG-1.0.6.md)
- [Bootstrap v1.0.5](loader/bootstrap/CHANGELOG-1.0.5.md)
- [Bootstrap v1.0.4](loader/bootstrap/CHANGELOG-1.0.4.md)
- [Bootstrap v1.0.3](loader/bootstrap/CHANGELOG-1.0.3.md)
- [Bootstrap v1.0.2](loader/bootstrap/CHANGELOG-1.0.2.md)
- [Bootstrap v1.0.1](loader/bootstrap/CHANGELOG-1.0.1.md)

## 2026-11-21 · 仓库维护

- 清理已弃用的历史 Core 和 Loader 可执行文件与导入包，发布目录只留对应版本更新日志。
- 保留最新正式版与 Bootstrap 安装入口；历史兼容测试样本原字节迁至 `tests/fixtures/legacy/`。
- 保留旧 Test 通道清单兼容历史客户端，修正主仓库版本指引和发布模板。

## 2026-11-27 · 历史发布产物清理

- 按 RELEASING.md 统一规则，移除 v0.3.217、v0.3.218、v0.3.219、v0.3.220、v0.3.239、v0.3.259 中遗留的 Core 可执行源码与导入包；各版本 CHANGELOG.md 保留。
- 第一阶段清理保留了当时仍在使用的 v0.3.264；v0.3.289 晋升后，v0.3.264 源码与导入包也转为历史产物并从发布目录移除，原始不可变 Commit 仍可追溯。
- 不改写 Git 历史；旧版不可变 Commit 仍可追溯，回归所需样本继续保留在 tests/fixtures/legacy/。
- latest.json、旧 Loader 兼容用 channels/test.json、Loader Runtime 与 Bootstrap 均不变。

## 2026-11-24 · 历史产物归档

- v0.3.211～v0.3.215 的旧源码与独立安装包从 main 展示目录移除，各版本 CHANGELOG.md 保留；固定 Commit 中的历史发布字节仍可追溯。
- v0.3.216 独立测试阶段的说明保留于 v0.3.217 更新日志与 VALIDATION.md，不作为公开安装入口。
- 当前 Core v0.3.217、Loader v0.3.6、Bootstrap v1.0.6、旧通道兼容清单与回归样本保持不变。
