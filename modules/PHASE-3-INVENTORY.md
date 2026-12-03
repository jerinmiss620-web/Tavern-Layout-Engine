# Phase 3 · TLE 现有功能模块盘点与迁移边界

> 当前状态（2026-12-01）：Stable Core v0.3.351 已从最新 `main` 清洁晋升并正式发布，不直接合并 45 个提交的历史整合分支。正式版采用 9 个生产模块；Session Shortcuts v2.4.6 与 Session Mask v1.0.1 已纳入 Stable API v2。
>
> 模块源码已归一到唯一权威路径：`session.mask` 使用 `modules/src/session-mask.js`，`session.shortcuts` 使用 `modules/src/session-shortcuts.js`。不发布候选目录副本、临时 Test Core 快照或补丁式覆盖文件。
>
> Test Core v0.3.351 / Test Loader 0.3.8 仍由 `integration/phase-3.6.3-scroll-bottom-20261130` 提供兼容测试入口；该分支在旧 Test Loader 不再引用前必须保留。HD Avatar 与 Core Services Smoke 继续为 Test-only，不进入 Stable。
>
> Stable Loader Runtime 0.3.7、Bootstrap 1.0.6 与 legacy `modules/stable.json` 保持不变。Stable API v2 仅更新新 Core 使用的 `modules/stable-v2.json`。
>
> Stable promotion PR #66 与 Session Shortcuts 修复 PR #69 已合并；CI、远程不可变源码验证与下载字节更新链回放通过，详情见根目录 `VALIDATION.md`。
>
> 第一轮功能域行号审计参考：`main@cb4f241a54a5890f11e0b0f8ac1bbc5f12fb9330`。
>
> 原则：保留现有 SillyTavern / TauriTavern 原生面板与交互，不另建一套角色、世界书、预设或设置管理系统；不改变现有 UI 布局和功能语义；所有提取均从权威源码进行，禁止在生成后的 Core 内叠加补丁。

## 2026-12-01 · Stable module refresh

- Test Core v0.3.349 将「模块内部版本与状态」改为通道无关的只读区域；Stable Core v0.3.350 已继承该只读模块版本展示。
- Test Loader 0.3.8 继续使用兼容分支 `integration/phase-3.6.3-scroll-bottom-20261130`；该分支与 main 有意分离，必须保留至旧 Loader 不再引用。
- main 中历史 Test 快照清理规则继续生效；当前 Test Core v0.3.349 的源码、导入包与 CHANGELOG 保留在独立兼容测试分支，不复制进 Stable 发布目录。

- `gallery.home@1.1.20` 与 `session.companion@1.0.3` 已晋升到 Stable API v2；Stable Manifest 与 Test Manifest 对这两个模块使用完全相同的不可变 Commit、SHA-256 与 UTF-8 字节数。
- Gallery Home 修复原生角色管理抽屉与角色编辑表单的打开顺序，并恢复原生大描述弹窗的尺寸与内部布局；模块版本在引擎面板显示。
- 配套侠缓存原生预设管理器导入、合并并发初始化请求，并在预设上下文未变化时复用条目索引，避免角色切换时重复加载与扫描。
- Test Core v0.3.349 使用固定的 Test Manifest Commit `d2bd9be79fcc94ee6199d656bdf9fdbc4972aa54`。Test Loader 0.3.8 仍从 `integration/phase-3.6.3-scroll-bottom-20261130` 读取测试通道；不得在旧 Loader 退役前删除该分支。
- Stable Core v0.3.350 使用 Stable API v2 的 9 个生产模块；Stable Loader Runtime 0.3.7、Bootstrap 1.0.6 与 legacy `modules/stable.json` 保持不变。

## 1. 审计结论

当前 TLE 已经具备可用的 Module Kernel、Module Loader、独立 Manifest、模块级更新/回滚和父子生命周期能力，但**绝大多数业务功能仍集中在完整 Core 单体源码中**。

- 历史快照：Test Core v0.3.310 曾为 26,024 行、1,232,785 bytes；Phase 3.2.1 Test Core v0.3.312 当前构建产物为 1,180,938 bytes。Stable 发布候选 Core v0.3.313 为 1,180,938 bytes；原始功能域审计基线仍为 main@cb4f241a。
- 当前 Core 里已经有明确的生成边界：Organizer Batch、Module Kernel、Module Loader、HD Avatar、Gallery Home。
- 其中 Batch、Avatar、Gallery 已有独立权威源码；Kernel / Loader 也由独立源码构建。
- `session` 与 `session.floor@1.0.0` 在早期 Stable Core v0.3.313 已独立交付；当前 Stable API v2 共 9 个生产模块。`avatar.hd` 与 Core Services Smoke 继续留在 Test，不进入 Stable。
- `modules/stable.json` 是旧 Core 的兼容清单，继续只包含 Session 父模块与楼层侠；Core v0.3.350 使用 `modules/stable-v2.json`，推广 Session 子模块、独立 Session Shortcuts、Organizer Content、Gallery Home、Chat Fade 与 Chat Scroll Bottom。

**Phase 3 的核心工作不是把一个大文件机械切成很多小文件，而是把功能边界、共享服务、生命周期和 UI 挂载接口先定义清楚。** 否则只会把原来的跨文件耦合搬到跨模块耦合，反而增加更新和排错成本。

## 2. 历史源码分层快照（Test Core v0.3.310）

> 本节行号与分层范围是 Phase 3.2 / Test Core v0.3.310 的历史快照；Phase 3.2.1 已将楼层业务和 Hidden Floor Guard 移出 Core。当前权威边界以源码路径、构建标记和 Test Manifest 为准，不以旧行号作为迁移依据。

| Core 区域 | 当前行范围 | 现状 / 权威来源 |
|---|---:|---|
| Organizer Batch bundle | 21–2766 | 由 `development/organizer/batch/controller.js` 及其依赖打包生成，嵌入 `TLE_CONTENT_BUNDLE` |
| Module Kernel bundle | 2767–3545 | 由 `development/core/module-kernel.js` 生成 |
| Module Loader bundle | 3547–4497 | 由 `development/core/module-loader.js` 生成 |
| Core 业务单体 | 4498–22588 | 导航、设置、信息站、资源快切、整理侠、渐隐侠、隐藏楼层保护、配套侠、伪装侠、会话侠、诊断、全局搜索、工作区布局等 |
| HD Avatar | 22589–22885 | 由 `development/avatar-engine/avatar-engine.js` 生成；另有远程 Test 模块源码 |
| Gallery Home | 22886–24809 | 由 `development/gallery-home/gallery-home.js` 生成 |
| Core Services registry / 销毁与启动接线 | 24810–25507 | 全局事件、Observer、模块启动、功能清理和 Core destroy |

### 现有独立源码目录

| 源码 | 文件大小（Git Blob） | 当前用途 |
|---|---:|---|
| `development/core/module-kernel.js` | 30,537 bytes | 模块注册、依赖、生命周期、Context、事件与设置 |
| `development/core/module-loader.js` | 38,491 bytes | Manifest、固定 Commit、SHA-256、字节数、IndexedDB、LKG、回滚 |
| `development/core/session-page-registry.js` | 12,184 bytes | Session 页面注册、权限化模块视图、Tab / DOM 挂载、卸载清理 |
| `development/organizer/batch/controller.js` | 34,746 bytes | Organizer 内容查找与替换控制器，使用宿主注入接口 |
| `development/organizer/batch/batch-engine.js` | 6,019 bytes | 纯文本规则、匹配、预览与替换算法 |
| `development/organizer/batch/batch-runtime.js` | 2,175 bytes | PC / TT 批处理客户端运行时 |
| `development/organizer/batch/batch-adapters.js` | 9,045 bytes | 明确的可编辑字段与资源适配 |
| `development/organizer/batch/batch-tt.js` | 40,420 bytes | TT 原生资源适配、校验、备份与恢复 |
| `development/organizer/batch/storage.js` | 3,494 bytes | IndexedDB 规则存储 |
| `development/organizer/batch/catalog.js` | 3,447 bytes | 资源身份到 Organizer 目录的映射 |
| `development/avatar-engine/avatar-engine.js` | 13,261 bytes | Core 内置 HD Avatar fallback |
| `modules/src/hd-avatar-engine.js` | 13,717 bytes | Test-only 远程模块 `avatar.hd@1.0.0` |
| `modules/src/core-services-smoke.js` | 3,507 bytes | Test-only `core.services-smoke@1.0.1`，无 UI 服务契约冒烟模块 |
| `modules/src/session-parent.js` | 721 bytes | Test-only `session@1.0.0` 父模块，只读共享页面注册表 |
| `modules/src/session-registry-smoke.js` | 2,295 bytes | Phase 3.2 历史验收子模块，当前不在 Test Manifest |
| `modules/src/session-floor.js` | 60,855 bytes | Test-only `session.floor@1.0.0`，楼层操作与 Hidden Floor Guard 唯一权威源码 |
| `development/gallery-home/gallery-home.js` | 107,819 bytes | Gallery Home 独立工厂，具有 start / stop 生命周期 |

`scripts/build-core.mjs` 是唯一正式 Core 构建入口。它负责装配 Kernel、Loader、Session Page Registry、Batch、Avatar 和 Gallery。生成区必须继续由 `npm run build:core` 管理，不得手工编辑嵌入后的副本。

## 3. 功能域盘点

> 本节及第 4 节中的业务代码行范围，以唯一历史审计基线 `main@cb4f241a` 为准；第 2 节的源码分层行范围对应 Test Core v0.3.310 历史快照。两组行号均仅用于追溯，不作为当前源码边界；当前边界以权威源码路径、构建标记和 Manifest 为准。

### A. Core 基础设施：第一轮不迁移

| 功能域 | 当前实现 | 处理建议 | 原因 |
|---|---|---|---|
| Core 启动 / 销毁 / Host 识别 | Core IIFE、`state`、`destroy()` | 留在 Core | 是所有模块的生命周期根节点 |
| 导航 Drawer / 左侧栏 / 汉堡导航 / 停靠 / 手势 | `createRailControls`、`syncRail` 等 | 留在 Core | 直接管理 ST / TT 原生导航 DOM，影响整个工作区 |
| 预设与角色双栏工作区 | `applyPresetWorkspace`、`applyCharacterWorkspace` 及恢复流程 | 留在 Core | TLE 的基础布局接管能力，不是普通可选页面 |
| 兼容性修复 | 导航图标、结构、背景和主题兼容 | 留在 Core | 直接修改宿主原生 DOM / 样式，必须由 Core 统一协调 |
| 全局诊断 / 移动调试台 | 诊断浮球、事件捕获、报告采集 | 留在 Core | 是模块故障排查和 Core 恢复的基础设施 |
| 折叠侠 | 原生抽屉折叠、预设区域折叠 | 暂留 Core | 直接包裹原生 DOM，跨多个宿主区域 |
| 全局共享 CSS | `createStyle()`，约 3,840 行 | 先拆分归属，不急于远程化 | 目前模块样式与 Core 样式混在同一大段样式表中 |

### B. 会话侠：采用父模块 + 子模块

当前会话侠不是一个独立页面函数，而是由父级浮窗、页面路由、共享聊天上下文和多个功能页组成。

当前页面结构（保持不变）：

- 楼层侠
- 最近聊天
- 配套方案
- 伪装侠（默认关闭）

建议模块层级：

```text
session                         会话侠父模块 / 页面容器
├── session.floor               楼层侠
├── session.companion            配套侠
└── session.mask                 伪装侠
```

最近聊天先作为父模块的内置页面保留，不在第一轮额外拆成独立远程模块。会话快捷操作也先由父模块管理。

| 模块 | 当前代码范围 | 主要职责 | 主要依赖 / 风险 |
|---|---|---|---|
| `session` | `createChatTools`、`openChatTools`、`closeChatTools`、`setChatToolsPage`，约 19421–19582 | 浮窗、按钮、标题栏、Tab、页面挂载与切换、点击外部关闭 | 需要稳定的页面注册接口；不得由子模块重复创建第二个浮窗 |
| `session.floor` | 聊天操作、范围解析、隐藏楼层保护，约 9177–9370 与 14865–15567 | 跳转 / 隐藏 / 恢复 / 复制范围、隐藏楼层指纹和保护记录 | 需要共享聊天快照、原生 slash command、事件源；保护存储与恢复算法必须原样保留 |
| `session.companion` | 约 15903–17752，约 2,185 行 | 角色方案、预设条目状态、全局世界书、自动套用、日夜计划、手动保持 | 复杂度最高；依赖角色 / 预设 / 快切目录 / 生成状态；异步角色切换、提示词保存桥接和启动恢复必须保持 |
| `session.mask` | 约 17753–18919，约 1,167 行 | 名称、头像、正文与楼层替换；方案；头像资产历史；显示层恢复 | 需要聊天上下文与父页面挂载；必须保留对象 URL、Observer、IndexedDB 和原生编辑前卸除效果 |
| 父模块内置：最近聊天 | 约 15568–15902 中的最近聊天部分 | 最近聊天列表、搜索、当前角色过滤和打开聊天 | 依赖 ST / TT 原生聊天 API；先留父模块，后续再判断是否独立 |

#### 会话侠有一个必须保留的行为边界

当前「启用会话侠」设置是**入口 / 面板可见性开关，不等同于 Module Kernel 的 parent stop**：

- `setChatToolsEnabled(false)` 会隐藏入口、关闭浮窗，并关闭伪装侠。
- 它不会调用 `companionCleanup()`；配套侠仍会监听角色 / 聊天变化并执行已配置的自动方案。
- 隐藏楼层保护目前在会话侠创建时启动，Core 完整卸载时才执行停止。
- 配套侠的方案页虽然挂在会话侠里，但它的后台自动套用不依赖浮窗处于打开状态。

因此，未来 `session` 父模块必须常驻运行；用户关闭会话侠入口时，只改变现有 UI / 功能开关，不得直接执行 `moduleKernel.stop('session')`，否则会意外停止配套侠自动套用。父子模块关系用于生命周期归属和级联卸载，不可直接替代现有用户设置语义。

### C. 整理侠：先抽共享服务，再拆父子模块

当前整理侠包括：

1. 导航入口与资源管理抽屉；
2. 资源分类、分组、批量删除；
3. 内容查找与替换；
4. 与侧栏信息站共用的资源目录、快切和分组能力。

建议的目标层级：

```text
organizer                       整理侠父模块 / 原生抽屉
├── organizer.resources         资源分组与批量管理
└── organizer.content           内容查找与替换（Batch）
```

但当前不能直接把 `quick*` 函数整体搬进 Organizer：`quickCatalog`、`quickGroups`、`quickPanel` 等能力同时服务侧栏信息站、配套侠和整理侠。若直接迁移，会造成信息站或配套侠失去资源目录 / 快切能力。

**先建立 Core Resource Catalog / Quick Picker 服务契约，再迁移 Organizer。**

#### 2026-12-04 · Organizer Resources 第一轮提取（Test-only）

- 新增独立模块 `organizer.resources@1.0.0`，权威源码为 `modules/src/organizer-resources.js`，当前只进入 Test Manifest，不进入 Stable API v2。
- 背景图片目录读取、全局当前背景/当前聊天锁定背景保护、原生背景删除，以及跨角色角色聊天文件读取/批量删除，均由该模块负责。
- 聊天文件页面由模块创建和销毁；当前聊天受保护、群聊不纳入列表、删除默认聊天前先加载角色元数据、更新默认聊天指针，并清理记录预览的聊天收藏引用。
- Core 只保留调用模块 API 的薄桥接；不再内嵌背景与聊天文件的请求、删除和页面实现。没有新增后台轮询或常驻扫描。
- **本轮不是 Organizer 全量拆分。** 资源分组、分组存储/导入导出、三栏工作区和 Organizer 父抽屉仍在 Core。下一步先扩展 Resource Catalog 的分组 API，再把工作区迁入资源模块，最后建立 Organizer 父模块并将 `organizer.content` 纳入其子模块生命周期。

其中 `organizer.content` 是较好的候选：现有 `OrganizerContent` 已采用宿主注入接口，控制器与 Batch Engine / Adapter / Storage / TT Runtime 分文件维护。迁移时必须继续复用整理侠原生搜索框、资源列表、分组筛选和选择状态，不得另建第二套资源管理界面。


#### 2026-12-04 · Organizer Resources Phase 2 workspace extraction（Test-only）

- 将 `organizer.resources` 从 1.0.0 升级到 1.1.2；独立模块现在拥有三栏资源工作区、背景图片管理、角色聊天文件批量管理，以及与资源整理并列的聊天文件/查找替换页面。
- 分组目录、归属、备份导入/导出和校验继续通过 Core `resource-catalog` 服务访问；模块不复制一套分组存储。
- `organizer.content` 改为可选能力：Core 仅在模块已加载时传入 API；Resources Manifest 不声明硬依赖。Content 未加载时，资源整理和聊天文件管理仍可用，只禁用查找替换入口。
- 增加三栏工作区提取、模块生命周期和 Content 缺失场景测试；v1.1.1 补齐 Content 缺失时的 `syncScope()` 空适配器；v1.1.2 对 `syncScope` 方法调用增加可选链，兼容旧版 Content API；Test Core v0.3.375 是本阶段候选，Stable Core/Loader 与 Bootstrap 均不变。
- **Organizer 仍未全量拆分。**原生入口、父级抽屉与模块协调仍由 Core 提供；下一步建立 `organizer` 父模块并验证独立生命周期。Test feed 仅在候选合并到 main 后由兼容通道同步；ST/TT 实机验收仍待进行。

### D. 其它独立候选

| 候选模块 | 当前范围 | 可拆程度 | 处理建议 |
|---|---|---|---|
| `chat.fade` 渐隐侠 | 约 14242–14864，另有共享 CSS、设置和宿主事件接线 | 中高 | 有独立开关、状态和 Observer；需先分离样式并提供背景 / 主题变化事件 |
| `chat.scroll-bottom` 回底侠 | 约 19152–19349，另有设置与 DOM 同步入口 | 高 | 有明确 enable / destroy，适合在会话模块之后迁移 |
| `home.gallery` 记录预览 | 已有独立 `gallery-home.js` 工厂 | 高（源码边界已存在） | 先审计其对 Core 全局对象的引用，再决定远程化；保持现有首页开关与原生首页切换 |
| `avatar.hd` 高清头像 | 已有 Test-only 模块和 Core fallback | 已完成试点 | 维持 Test-only；Stable promotion 另行审议 |
| `search.global` 全局搜索 | `createGlobalSearch` 与搜索索引 / 跳转逻辑 | 中 | 与工作区顶栏、导航入口、整理侠跳转存在耦合，待导航扩展 API 稳定后再拆 |
| 可选功能包管理 | 壁纸绑定、覆盖侠脚本下载 / 校验 / 更新 | 中 | 这是独立脚本包管理器，不应与 TLE Core Module Loader 混为一谈；暂留 Core |

## 4. 已确认的跨模块耦合

### 4.1 共享状态

当前 `state` 对象直接保存多个功能的运行状态，包括：

- `state.chatTools`：父浮窗、隐藏楼层保护、最近聊天、伪装侠。
- `state.chatFade`：渐隐侠壁纸镜像、伪元素、Observer 和动画帧。
- `state.scrollBottom`：回底按钮、聊天节点、生成状态与事件监听。
- `state.organizerPanel` / `state.organizerObserver`。
- `state.globalSearchPanel` / 搜索索引与跳转状态。
- `state.abort`：当前大量 Core 事件监听共用的 AbortSignal。

迁移后不能让子模块继续读写整个 Core `state`。每个模块应拥有私有状态，只通过父模块或 Core service 暴露的窄 API 访问共享数据。

### 4.2 共享函数

至少以下能力被多个功能共同使用，不能复制成多份：

- `getActiveChatActionContext()`：会话操作、隐藏楼层保护、伪装侠、聊天工具都使用。
- `isNativeGenerationVisible()`：配套侠和回底侠等功能使用。
- `quickCatalog()` / `applyQuickChoice()`：配套侠、信息站快切和资源管理共用。
- 原生聊天事件源、角色身份、当前聊天标识、slash command 和通知能力。

这些应先形成 Core service 接口，再由模块声明需要的权限 / 能力。

### 4.3 共享样式

当前 `createStyle()` 约 3,840 行，包含导航、会话侠、整理侠、渐隐侠、回底侠、诊断、搜索和其他 UI 样式。若只拆 JS 而把模块样式继续硬编码在 Core，模块将无法完整独立更新或卸载。

迁移前需建立样式归属表：

- Core 基础布局、导航、原生兼容规则留在 Core；
- 子模块专属样式随模块源码交付；
- 模块停止 / 卸载时移除自己的 style 节点；
- 不新增全局强制统一主题，不覆盖 ST / TT 原生控件样式。

### 4.4 设置面板与事件路由

当前 `createPanel()` 一次性生成大量功能设置；Core 的集中 `change` 监听按 `data-tle-setting` 分发所有功能开关。模块化后需要提供注册接口，让模块把设置行挂进**现有 TLE 原生控制面板**，并由模块自身处理其设置事件；不新建第二个设置管理器。

### 4.5 生命周期与清理

当前 Core `destroy()` 显式调用：

- `hiddenFloorGuardStop()`
- `maskHeroClearEffects()`
- `closeChatTools()`
- `companionCleanup()`
- 渐隐侠清理
- `destroyScrollBottom()`
- Organizer / Search Observer 清理

迁移后应逐项移交给模块自己的 `destroy` / cleanup，并验证 Kernel 在 Core DOM 恢复前完成同步卸载。不能让 Core 与模块同时清理同一资源，也不能留下重复监听、Observer、计时器、Object URL、IndexedDB 连接或 DOM 标记。

## 5. Phase 3 需要先建立的 Core service 契约

第一轮业务功能提取前，Core service 契约状态如下：

1. **Host Context / `chat-context`：已实现 API v2**。提供冻结聊天 / 消息快照、当前角色快照、生成状态，以及通过预期 `chatKey` 校验后执行原生 slash command。User Persona、完整 eventSource 订阅与 toast 仍需按模块迁移需求补齐。
2. **Session Page Registry：已实现首版**。Core 提供 `session-pages` 生命周期服务；模块按自身 AbortSignal 注册 / 注销页面、标签、顺序、可见性与挂载点；现有唯一浮窗通过注册表生成 Tab 和动态页面容器。现有业务页暂保留为 Core-owned legacy pages。
3. **Settings Registry：待实现**。模块向现有 TLE 控制面板注册设置区 / 控件；设置数据使用模块独立命名空间。
4. **Resource Catalog / `resource-catalog`：已实现 API v2**。提供统一目录、管理目录与快切接口；异步调用必须传入模块自己的 AbortSignal。后续迁移仍须验证旧 UI 与原生资源适配语义不变。
5. **Navigation Registry：待实现**。需要导航入口的模块通过 Core 注册；导航 DOM 和 ST / TT Drawer 仍由 Core 唯一管理。
6. **Style Ownership：待实现**。模块专属样式由模块创建和清理；Core 样式保留在 Core。
7. **Lifecycle Helpers：部分具备**。Kernel 已提供模块 AbortSignal 与同步 destroy/cleanup 机制；Observer、计时器、RAF、Object URL、DB 连接的便捷注册器仍待补齐。

Kernel Context API v2 已由 PR #35 合并到 main：除 `signal`、权限化 host 引用、事件订阅和模块设置命名空间外，增加权限门控的 `context.services.get(id)`。服务以模块专属 facade 暴露，调用时检查 generation lease；模块停止、更新、卸载后旧 facade 立即失效，重新启动也不会复活旧引用。`resource-catalog` 通过内部 `createModuleView({ signal })` 绑定当前模块的 AbortSignal，并拒绝其他模块的 signal。Core 提供 `chat-context` 与 `resource-catalog`；Test Manifest 中的 `core.services-smoke` 检查权限、冻结快照和 AbortSignal 所有权。Session Page Registry 已在 Phase 3.2 建立首版；Settings Registry、Navigation Registry 和模块样式注册仍待后续实现。

## 6. 建议迁移顺序

### Phase 3.1 · Core Services API v2 与测试候选

- 已实现 `chat-context` 与 `resource-catalog` 两项权限门控共享服务，Kernel API v2 / 1.1.1；服务引用按模块 generation lease 撤销，Resource Catalog 自动绑定并校验所属模块 AbortSignal。
- Core Services Smoke 已在 ST / TT 实机通过；PR #35 已合并，Main 版本守卫由 PR #36 修复，Main 全量 CI 通过。Stable Core、Loader、Bootstrap 和 Stable Manifest 均未修改。
- Session Page Registry 在 Phase 3.2 独立实现；Settings Registry、Navigation Registry、Style Ownership 等服务只在后续模块确实需要时再补，不作为当前楼层侠提取的前置阻塞。
- 本阶段建立共享服务边界，不迁移用户功能，不改变 UI、开关默认值和数据格式。

### Phase 3.2 · 会话侠父模块 + Session Page Registry

- 已完成：Core-owned Session Page Registry，现有会话侠唯一浮窗使用动态 Tab / 页面注册；Test-only `session` 父模块与 `session.registry-smoke` 子模块曾用于注册、挂载和清理验收。
- ST / TT 双宿主实机验收已通过：Test Core v0.3.310 与 Test Loader 0.3.3 正常加载；临时「模块测试」页显示 Registry PASS；原有楼层侠、最近聊天、配套方案、伪装侠均正常；刷新和重新进入聊天后无重复标签、空白页面。
- Phase 3.2 只建立页面注册基础，既有业务逻辑当时仍留在 Core；当前 `session.registry-smoke` 是历史验收模块，不再是 Phase 3.2.1 当前 Test Manifest 的活动模块。
- 不得把「启用会话侠」开关改成 Module Kernel parent stop；关闭面板入口不能停止配套侠后台自动套用。

### Phase 3.2.1 · 楼层侠 + Hidden Floor Guard

- 将楼层操作、范围粘贴、隐藏楼层保护整体提取为 `session.floor` 子模块，唯一权威源码为 `modules/src/session-floor.js`。
- 使用 Core 的 Session Page Registry 注册楼层页面；通过模块级 `chat-context.subscribeLifecycle()` 接收聊天切换、聊天加载和 `#chat` 根节点重建通知。
- 保留原有 IndexedDB 数据库 / 对象仓库 / schema、消息指纹匹配、歧义拒绝、恢复批次与安全校验，不重写用户数据格式。
- 子模块独立停止 / 重启只清理自己的页面、样式、观察器、RAF、数据库事务和生命周期订阅；停止父模块时才级联停止子模块；停止楼层侠不得影响会话侠容器或兄弟模块。
- Stable 发布候选为 Core v0.3.313 / Stable Loader 0.3.6 / Bootstrap 1.0.6；Stable Manifest 已固定 `session` 与 `session.floor` 的 Commit、SHA-256 和字节数。
- Test Loader 0.3.4 仅支持 GitHub Raw 单线路；TT 未能通过该 Test Loader 加载 v0.3.312，因此不再投入时间修补 Test Loader。正式 Loader 0.3.6 已有 jsDelivr → Fastly → GitHub Raw 多线路，Core 模块下载器也已补齐相同回退。
- ST 实机验收通过；TT 正式更新链尚未通过实机确认，独立列为技术事项。**该事项不再阻塞 Phase 3.3 开发；发布验收状态必须如实记录。**

### Phase 3.3 · 伪装侠

**状态：已完成代码提取与自动化回归；随 PR #40 集成**

- 已将方案、规则、消息显示层替换、头像资产、IndexedDB、统一作用范围和页面样式提取为唯一权威源码 `modules/src/session-mask.js`。
- 已注册为 `session.mask@1.0.0`，父模块为 `session`；Test Manifest 已固定源码 Commit、SHA-256 与 UTF-8 字节数。
- Core 已删除原有 1,200+ 行伪装侠业务实现，改由模块 API 接管设置开关；模块独立持有页面、样式、监听、Observer、RAF、Object URL 与清理生命周期。
- 保留原有 `tle.maskHero.plans.v1` 本地方案存储与 `TLEMaskHeroAssets` IndexedDB 数据结构，不迁移或重置用户数据。
- 已新增 Manifest pin 检查与模块 UI / 生命周期 smoke test；PR #40 已建立。
- 当前仍须闭环自动化 CI、构建一致性、重复应用 / 快速切换 / 资源回收回归；未完成前不进入 Stable promotion，也不宣称 TT 实机通过。

### Phase 3.4 · 配套侠

**状态：已完成代码提取与自动化回归；随 PR #40 集成**

- `modules/src/session-companion.js` 是唯一权威源码，Test Manifest 固定 Commit、SHA-256 与 UTF-8 字节数。
- 保留角色切换触发规则、启动恢复、日夜计划、手动保持、提示词条目基线和保存桥接。
- 特别验证：会话侠面板关闭时，配套侠的后台自动套用仍正常工作。
- 这是本组风险最高的迁移，不与其他子模块同时改动。

### Phase 3.5 · Organizer Content / Batch

<badge color="success">已完成并合并</badge>

- PR #41 已合并到 `main`，合并提交 `893f03516ce50781de4601c0acdaef1aadb4e569`。
- `organizer.content@1.0.0` 复用 `development/organizer/batch/` 唯一权威源码，通过确定性构建生成自包含模块。
- 原 Organizer Drawer、三栏资源管理、查找替换页签、原搜索框、资源选择、范围选择、预览、备份恢复与 ST / TT 宿主适配保持不变。
- Core 通过 `moduleKernel.getAPI('organizer.content').create(host)` 注入现有 UI 与面板 AbortSignal；面板关闭或模块卸载都会清理控制器实例。
- 重复的 141 KB Organizer Batch 实现已从 Core 移除，Core 不再携带第二份业务副本。
- Test Core v0.3.317 / Test Loader 0.3.5 的完整自动化与远程固定源码校验通过；Stable Core v0.3.313、Stable Loader 0.3.6、Bootstrap 1.0.6 与 Stable Manifest 未修改。

### Phase 3.6 · Gallery / Fade / Scroll Bottom

**按单模块顺序推进，不把三个功能打包迁移。**

#### Phase 3.6.1 · Gallery Home

**状态：已完成并合并。**

- PR #42 已合并到 `main`，合并提交 `c12a1776393e27f80a9fe3a1cf27749b79ea8c5b`；PR Push CI 与 PR CI 均 PASS。
- `gallery.home@1.0.0` 的唯一权威源码为 `development/gallery-home/gallery-home.js`，由确定性构建生成独立模块；Test Manifest 固定不可变 Commit、SHA-256 与 UTF-8 字节数。
- Core 保留由同一权威源码构建的 fallback；远程模块启动后接管，停止、失败或卸载时自动回退；重复回退激活幂等，远程启动失败后也能恢复。
- 模块实例同时绑定模块 AbortSignal 与 Core 宿主 AbortSignal；卸载清理观察器、事件订阅、计时器、样式与 Gallery DOM。
- 原有首页记录预览、角色详情、聊天文件、布局设置、显示范围与主题兼容行为保留；未重做 UI。
- Test Core v0.3.318 / Test Loader 0.3.6 / 八模块 Manifest 的自动化回归与远程固定源码校验全部通过；未安排手动 Test Loader 或 TT 实机验收。
- Stable Core v0.3.313、Stable Loader 0.3.6、Bootstrap 1.0.6 与 Stable Manifest 未修改。

- `gallery.home@1.0.0` 从 `development/gallery-home/gallery-home.js` 生成自包含远程模块，Test Manifest 固定 Commit、SHA-256 与 UTF-8 字节数。
- Core 继续保留同一权威 Gallery 源码构建的 fallback；启动时先显示 fallback，远程模块成功启动后再切换为远程实例。
- 监听 `module:started`、`module:stopped`、`module:failed` 与 `module:unregistered`：远程模块可接管；停止、失败或卸载时自动回退 Core 实现。
- 模块实例绑定模块 AbortSignal 与 Core 宿主 AbortSignal；停止时清理观察器、事件订阅、计时器、样式与 Gallery DOM。
- 保留现有首页记录预览、角色详情、聊天文件、布局设置、显示范围与主题兼容行为；不重做 UI。
- Test Core 候选 v0.3.318 / Test Loader 0.3.6；Stable Core v0.3.313、Stable Loader 0.3.6、Bootstrap 1.0.6 与 Stable Manifest 不变。

#### Phase 3.6.2 · 渐隐侠

**状态：已完成并合并。** PR #43 合并提交 `23b4a5485570d8487a9ebca1e1f451abbe0f52ca`；原分支：`integration/phase-3.6.2-chat-fade-20261130`。

- 已建立唯一权威源码 `development/chat-fade/chat-fade.js`，独立模块 `chat.fade@1.0.0`，Test Manifest 已固定源码 Commit、SHA-256 与 UTF-8 字节数。
- Core 已改为通过 Fade Engine API 管理开关、状态、刷新和底部留白；远程模块启动后接管，停止 / 失败 / 卸载时恢复 Core fallback。
- Fade 专属 CSS 已移入模块自有样式节点；关闭或卸载时同步清理样式、壁纸变量、遮罩 class、Observer、RAF 和底部留白。
- 保留双背景源识别：优先识别主题 html/body CSS 背景（包括渐变），同时保留 #bg1 壁纸镜像、背景层替换检测、主题样式变更检测与 ResizeObserver。
- 保留 TLE 原设置面板的两个设置项及 `tle.chatFade.enabled`、`tle.chatFade.bottomPadding` 两个 localStorage 键；不新建设置界面。
- 现有 `tests/tle-chat-fade-background.test.mjs` 已改为针对 Test Core 候选运行；新增 `tests/tle-chat-fade-module.test.mjs` 覆盖模块创建、开关、样式所有权与 AbortSignal 清理；新增 Stable-equivalence 测试验证迁移没有改变 Stable 行为。
- Test Core v0.3.319 / Test Loader 0.3.7 / 九模块 Manifest 已建立；Test Core、Test Loader 与九个模块均固定不可变 Commit、SHA-256 和 UTF-8 字节数。
- 2026-11-30 · Push CI run `46295264287` 全量 PASS：Core 构建同步、Fade 背景与模块生命周期、Stable-equivalence、发布暂存模拟、Manifest 和远程 Test 更新链校验全部通过。
- Stable Core v0.3.313、Stable Loader 0.3.6、Bootstrap 1.0.6 与 Stable Manifest 均未修改。

#### Phase 3.6.3 · 回底侠

**状态：已完成并合并。** PR #44 合并提交：`82a71cdffd097174c7eefc6593ff12c0e00f44fc`；分支：`integration/phase-3.6.3-scroll-bottom-20261130`。

- 唯一权威源码：`development/chat-scroll-bottom/chat-scroll-bottom.js`；独立模块：`chat.scroll-bottom@1.0.0`，Test Manifest 固定源码 Commit、SHA-256 与 UTF-8 字节数。
- Core 使用同一权威源码保留离线 fallback；远程模块启动后接管，停止、失败或卸载时恢复 fallback。
- 保留现有 TLE 设置面板和 `tle.scrollBottom.enabled`；按钮仍锚定在 `#form_sheld` 上方，不改变聊天输入区布局。
- 保留 100px 回底阈值、平滑滚动、prefers-reduced-motion、正常生成状态提示，以及 quiet / impersonate / dry-run 过滤。
- CSS 归模块所有；模块停止时清理按钮、样式、滚动监听、生成事件订阅与待处理 RAF。
- Test Core v0.3.320 / Test Loader 0.3.8 / 十模块 Manifest 已建立；Push CI、PR CI、Main CI、完整自动化回归与远程固定源码校验全部通过。
- Stable Core v0.3.313、Stable Loader 0.3.6、Bootstrap 1.0.6 未在模块迁移阶段修改。

每个子阶段分别构建、固定源码、跑专项测试与完整回归；不安排用户反复进行 Test Loader 或 TT 实机验收。

### 最终收尾验收 · 全模块回归与 Stable promotion

**状态：已完成。**

- Stable promotion PR #45 已合并至 main，合并提交 `f2ee46ba5f2e56af6f161ecfdc24e7fb148b1317`；Stable Core v0.3.315 已正式发布。
- Stable Core v0.3.315 使用独立的 `modules/stable-v2.json`；旧 Core v0.3.313 及更早版本继续读取原 `modules/stable.json`，避免旧 Core 在升级前启动新模块。
- PR CI run `46308907238` 与合并后 Main CI run `46309043291` 均通过，覆盖模块依赖图、父子启停、独立更新 / 卸载、LKG、失败回滚、离线恢复、资源清理、远程 Manifest / 模块哈希与下载后完整更新链。
- Stable Loader 0.3.6 与 Bootstrap 1.0.6 保持不变；兼容性测试证明无需升级。
## 7. 每个模块的独立验收门槛

每个模块独立迁移与审查。Stable promotion 的门槛为自动化 CI、固定 Commit / SHA-256 / 字节数验证、模块生命周期与回滚测试；不把用户手动 Test Loader 或 TT 实机验收设为开发 / 发布阻塞项。

- 模块源码有唯一权威来源；Core 不再保留未同步的第二份业务实现。
- Manifest 固定完整 Commit、source path、SHA-256 和 UTF-8 字节数。
- 父模块 / 技术依赖分别声明；不能把 parent_id 当成技术依赖。
- 单独 enable / disable / update / uninstall；无关模块保持运行。
- 初始化失败、下载错误、哈希错误、字节数错误、运行时异常均能回滚。
- LKG 只在初始化成功后推进。
- 刷新、重进、断网和 TT / ST 宿主行为符合既有语义。
- DOM、CSS、Observer、监听、计时器、RAF、Object URL、IndexedDB 和事件订阅完整清理。
- 模块设置和用户数据跨升级保留；不得因拆文件而重置现有配置。
- Core 全量卸载后恢复原生布局，且无模块残留。
- Stable promotion 必须经过独立审查；Test Loader 不是正式发布的前置依赖，正式更新链使用 Stable Loader Runtime 0.3.7。

## 8. 本轮不做的事情

- 不在生成后的 Core / Test release 副本中直接拆改业务代码；必须修改权威开发源码，并通过统一构建流程生成 Core。
- 不把整个导航、布局、兼容修复或诊断系统远程化。
- 不重新开发角色、世界书、预设、设置等酒馆已有管理功能。
- 不重写整理侠 UI，不改变现有三栏 / 移动端布局。
- 不把 `permissions` 当作 JavaScript 沙箱。
- 不把旧测试分支作为开发基线。
- 不覆盖历史 Stable Core、Loader Runtime 或 Bootstrap。Stable Core v0.3.350 已发布；Stable Loader Runtime 0.3.7 与 Bootstrap 1.0.6 不变。
- 不在本轮将 `avatar.hd` 推广到 Stable。

## 9. 当前阶段结论

**Phase 3.1 Core Services API v2、Phase 3.2 Session Page Registry 与 Phase 3.2.1 Session Floor extraction 均已完成代码集成及自动化验收。**

**Phase 3.2.1 已完成 Stable promotion：**

- PR #38 将 `session.floor` 独立模块与 Core CDN 回退能力合并到 main。
- PR #39 将 Stable Core v0.3.313、Stable Manifest 与发布文档合并到 main，合并提交 `9ccbbac601cfeb68e3bf3033836cdb5a2c32db9d`。
- Stable Core v0.3.313：1,180,938 bytes，SHA-256 `4dbedca24e87114e78394f8a1d0dede0862667ae92359502f0441bccb34e7296`，不可变源码 Commit `ca7ae52d374e51f1dd8415a54d07e8940d8dbbc7`。
- Stable Manifest 仅包含 `session@1.0.0` 与 `session.floor@1.0.0`；HD Avatar 仍由 Core fallback 保留，Core Services Smoke 仍为 Test-only。
- Stable Loader Runtime v0.3.6 与 Bootstrap v1.0.6 均未修改，不需要重新导入；Test Loader 0.3.4 不再作为正式链路。
- Main CI Run `46263965195` 全量通过：Core 构建同步、模块生命周期、Floor 与 Hidden Floor Guard、Stable/Test Manifest、不可变源码远程校验，以及使用实际下载 Bootstrap / Loader / Core 文件的更新链重放均通过。
- ST 实机验收通过。**TT 最终实机验收改为通过现有 Bootstrap 1.0.6 → Stable Loader 0.3.6 → Stable Core v0.3.313 正式链路进行**；不再要求用户修复或重测 Test Loader 0.3.4。

**Phase 3.3 · 伪装侠（Session Mask）**

- 已将伪装侠约 1,200 行业务逻辑与专属样式从 Core 移出，唯一权威源码为 `modules/src/session-mask.js`。
- `session.mask@1.0.1` 作为 `session` 子模块注册，保留原方案存储 `tle.maskHero.plans.v1`、头像 IndexedDB、统一作用范围与可逆 DOM 变换。
- Core 不再持有伪装侠页面业务逻辑、点击处理或样式；模块通过 `session-pages` / `chat-context` 服务独立管理页面和聊天切换生命周期。
- 自动化回归覆盖 DOM 规则、作用范围、原生编辑恢复、模块启停、页面卸载和资源清理；PR #40 的首轮完整 CI 已通过。
- Stable Core / Loader / Bootstrap 与 Stable Manifest 未修改；TT 实机更新不作为模块化开发门槛。

**Phase 3.4 · 配套侠（Session Companion）**

- 配套侠已完成独立模块迁移并晋升 Stable API v2：`session.companion@1.0.3`。角色方案、角色默认方案、日夜定时、预设条目角色隔离、原生保存桥、世界书多选与资源应用均由该模块维护。
- 保留现有 `tle.companion.v1` localStorage schema，不复制、不重置用户方案、默认项、日夜时段、手动保持标记、预设基线和活动角色状态。
- 配套侠通过 Session Page Registry 注册为独立子页面；聊天切换使用 Core `chat-context` 生命周期服务；资源目录和原生快切能力通过 `resource-catalog` / `quick-ui` 生命周期服务访问。
- 模块卸载必须恢复原生预设保存桥、取消定时器与事件订阅、关闭自己创建的 Quick Picker，并只卸载自己的页面、样式和资源。
- 自动化回归覆盖现有方案读取、页面注册 / 挂载、聊天生命周期订阅、原生预设保存桥回归、世界书多选、弹窗卸载时事件监听清理及用户数据保留。
- 配套侠独立停止 / 卸载不依赖会话侠面板打开；保留 `tle.companion.v1` 原 schema。已以 `session.companion@1.0.3` 进入 Stable API v2。

**当前模块层级：** `session` 父模块管理 `session.floor`、`session.mask`、`session.companion` 三个子模块；`session.shortcuts` 是独立顶层模块，调用 Core `native-navigation` 服务。快捷入口只负责原生跳转，不拥有第二套脚本或世界书管理界面。

### Phase 3.5–3.6.3 · 既有功能模块迁移总计完成

- Phase 3.5 Organizer Content：已合并。
- Phase 3.6.1 Gallery Home：已合并。
- Phase 3.6.2 Chat Fade：PR #43 已合并。
- Phase 3.6.3 Chat Scroll Bottom：PR #44 已合并。
- Session 父模块、Floor、Mask、Companion 子模块与 Core Services API v2：已完成。
- 当前 Test Manifest 共 11 个模块；Stable API v2 正式发布 9 个生产模块，排除 HD Avatar 独立试点与 Core Services Smoke 测试脚手架。
- Stable Core v0.3.350 使用 `modules/stable-v2.json`；旧 `modules/stable.json` 保留给 v0.3.313 及更早 Core。Stable Loader Runtime 0.3.7 与 Bootstrap 1.0.6 不变。
- PR CI、远程九模块哈希验证、下载后更新链重放与合并后 Main CI 全部通过。预设条目分组继续作为后续独立功能，不计入本轮模块化收尾。

## 10. 模块迁移完成后的新增功能状态

轻量级快捷入口已作为独立模块完成开发并晋升 Stable；预设条目分组仍作为后续独立功能规划。

### 轻量级快捷入口 · Session Shortcuts

- 独立顶层模块：`session.shortcuts@2.4.2`，随 Stable Core v0.3.350 晋升 Stable API v2。
- 复用聊天界面现有「···」：单击打开会话侠；双击执行自定义原生跳转，不增加第二个按钮或悬浮球。
- 最多配置 4 个快捷入口；支持固定功能与动态读取的酒馆原生顶栏图标，入口默认关闭，由用户自行选择。
- 酒馆助手跳转会打开原生扩展面板、展开 `#tavern_helper` 折叠区域、切换原生脚本页，并在列表稳定后滚动至目标位置；双击「···」或按设置的触发方式执行导航。
- 不创建脚本管理器副本，不改变脚本开关、文件夹展开状态或脚本内容；世界书目标复用 Core 已有的原生角色绑定世界书导航。

### 预设条目分组（待办）

- 作为独立可选模块，默认关闭。
- 检测其他扩展 / 脚本是否已启用预设条目分组；若检测到冲突，提示用户并阻止两套分组同时启用。
- 与提供相同功能的第三方扩展保持互斥；不复制或覆盖其他扩展的配置。



## Phase 3.1 device smoke check

- Test-only `core.services-smoke@1.0.1` is enabled by default in the Phase 3 Test manifest. It has no UI and does not mutate chat state.
- 2026-11-29 · ST real-device result: `[TLE Core Services Smoke] PASS`. Test Core v0.3.307 loaded successfully after the remote `script-src` path was rejected by strict MIME checking because GitHub Raw returned `text/plain`; the Test Loader fell back to the SHA-256-verified cached source using `verified-blob-script-fallback`. Core initialized, the HD Avatar pilot started, and the Smoke module passed.
- The MIME rejection is a failed native external-script path, not a failed Core startup or Smoke test. Keep it recorded as a transport compatibility observation; do not weaken source hashing or verification.
- TT does not expose a developer console to the user. Test Core v0.3.309 therefore adds a Test-channel-only, read-only module health block inside the existing TLE `引擎体检仪`. It reports Kernel/API version, Loader/Manifest state, module status, Core Services Smoke PASS, and HD Avatar host ownership (including the expected TT-native bypass). Refresh only reads status; it does not start, stop, enable, disable, update, uninstall modules, or write user settings.
- 2026-11-29 · TT real-device result: the existing `引擎体检仪` showed Module Kernel v1.1.1 / API v2 / 2 modules; Test Loader started with Manifest loaded / 2 items; HD Avatar v1.0.0 running with TT-native host ownership; and Core Services Smoke Test v1.0.1 running with `Smoke PASS`. The user also confirmed diagnostic mode had closed, the floating diagnostic button was removed and page error listeners had stopped. This is expected diagnostic cleanup and does not affect module runtime. TT Core Services Smoke is accepted as PASS.
- The smoke module is test scaffolding only; it must not be added to `modules/stable.json`.


## 2026-11-29 · Main merge follow-up

PR #35 merged to `main` as `be544dde55d28a12ce6fa11528bd34239b6cd36f`; PR #36 corrected the active Test candidate version guard and merged as `a1d623b47faeb73cc934ba2db3beecc3742a4997`. Main full CI passed. Phase 3.2 branch `integration/phase-3.2-session-page-registry-20261129` is based on that exact Main commit; it contains only Phase 3.2 implementation work and Test-channel artifacts. Stable release artifacts remain unchanged.


## Phase 3.2.1 · `session.floor` 提取

### 完成边界

- `modules/src/session-floor.js` 是楼层侠的唯一权威源码；Test Manifest 以不可变 Commit、SHA-256 和 UTF-8 字节数固定它。
- `session.floor` 作为 `session` 的子模块注册动态页面。独立停用/卸载只清理自己的页面、观察器、数据库连接与生命周期订阅，不触碰会话侠容器、配套侠、伪装侠或其他兄弟模块。
- Core `chat-context` 提供只读聊天快照、原生命令执行及模块级 `subscribeLifecycle(handler)`；订阅接收 `CHAT_CHANGED`、`CHAT_LOADED` 和 `#chat` 根节点重建通知，并绑定模块 AbortSignal。
- 原有隐藏楼层保护 IndexedDB 数据库 `TLEHiddenFloorGuard`、对象仓库 `chats`、记录 `schemaVersion: 1`、消息指纹匹配、恢复批次计算和安全校验算法保持不变。
- 模块停止会中断待处理的 RAF、取消正在进行的 IndexedDB 事务、断开 MutationObserver、移除宿主事件订阅、关闭数据库并卸载动态页面。
- 原 Core 不再包含 `CHAT_ACTIONS`、`hiddenFloorGuard*` 或楼层页面 DOM；会话侠只保留页面容器和公共服务。

### 本轮专项验证

- 直接从 `modules/src/session-floor.js` 执行隐藏楼层指纹、歧义拒绝、插入后重定位、分批恢复与范围粘贴测试。
- Kernel + Session Page Registry 集成测试覆盖：独立停用、独立重启、兄弟模块保留、父模块级联停止、页面与样式清理、AbortSignal 订阅清理。
- Test channel 当前为 Core v0.3.312 / Loader 0.3.4；`session.floor@1.0.0` 固定到 Commit `a3af891d67b007ae61fd5739764ab098317c21bb`，SHA-256 `7db028a0e6cfbe84bbf0096697944639f1b3650d77b539db37888f783a068c79`，UTF-8 大小 60,855 bytes。Stable 通道不变；自动化验收已通过，ST / TT 实机验收仍待进行。


## 2026-12-01 · Stable 0.3.351

- Session Shortcuts 2.4.3：独立顶层折叠状态管理；只在用户启用相关快捷目标时接管。
- 目标扩展展开，其余顶层扩展闭合；手动切换仍保持互斥；离开扩展界面或进入 TLE 导航时全部闭合。
- 内部嵌套折叠不属于托管范围；监听随快捷入口配置启停，不使用轮询。
- Stable Core 0.3.351 继承 Stable 0.3.350 的 9 个生产模块；Loader 0.3.7、Bootstrap 1.0.6 不变。
