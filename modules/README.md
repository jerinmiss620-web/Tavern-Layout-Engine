# TLE 模块系统 · 当前架构与维护指南

> 文档基准：2026-12-04。本文描述 Stable Core v0.3.369 发布后的实际架构与 Organizer Resources Test 候选；模块版本、不可变源码 Commit、SHA-256 与字节数以对应 Manifest 为准，不在本文重复维护。

## 1. 当前正式状态

TLE 的用户安装入口仍然是一份 SillyTavern Assistant JSON。模块化改变的是仓库内部的源码边界、构建方式和运行时更新方式，不要求用户逐个导入模块。

| 组件 | 当前版本 | 说明 |
| --- | --- | --- |
| Stable Core | **0.3.369** | 正式 Core；包含 Module Kernel、Module Loader、Core Services 与宿主 UI 框架 |
| Stable Module API | **v2** | 使用版本化清单 `modules/stable-v2.json` |
| Module Kernel | **1.1.1** | 模块注册、依赖、生命周期、权限门槛与服务租约 |
| Stable Loader Runtime | **0.3.9** | 负责正式 Core 更新；模块源码由 Core 内置 Module Loader 管理 |
| Bootstrap | **1.0.6** | 保持原安装入口，负责启动及接收 Loader 更新 |

### Stable 正式模块

Stable API v2 当前发布 **9 个模块**：

| 模块 ID | 功能边界 | 层级 |
| --- | --- | --- |
| `session` | 会话侠父模块、Session 页面注册 | 父模块 |
| `session.floor` | 楼层侠 | `session` 子模块 |
| `session.companion` | 配套侠 | `session` 子模块 |
| `session.mask` | 伪装侠 | `session` 子模块 |
| `session.shortcuts` | 自定义快捷入口；复用酒馆原生顶栏与抽屉导航，不复制管理界面 | 独立模块 |
| `organizer.content` | 整理侠内容管理 | 独立模块 |
| `gallery.home` | 记录预览 | 独立模块 |
| `chat.fade` | 渐隐侠 | 独立模块 |
| `chat.scroll-bottom` | 回底侠及生成状态指示 | 独立模块 |

会话侠采用父子层级：停止某个子模块不会停止父模块或兄弟模块；停止父模块则会按生命周期规则停止其活动子模块。父子归属与技术依赖是两套不同关系。

正式清单：[`modules/stable-v2.json`](./stable-v2.json)。

### Test 通道

当前 Test 候选为 **Core v0.3.372 / Loader 0.3.8 / Manifest 12 个条目**。Test Manifest 包含上述 9 个正式模块的测试清单，以及三个 Test-only 项目：

- `avatar.hd`：HD Avatar 独立试点；正式版仍保留 Core 内置实现，不代表它已进入 Stable。
- `core.services-smoke`：Core Services API 的无 UI 自动化冒烟测试模块，不进入 Stable。
- `organizer.resources`：Organizer Resources 1.0.0，独立承载背景图片目录/删除与角色聊天文件管理；当前仅为 Test 候选，尚未晋升 Stable。

Test 清单：[`modules/test.json`](./test.json)。

**Test Manifest 中出现一个模块，不等于它已正式发布。** Stable 与 Test 使用不同清单和更新通道；Test 候选不得被当作 Stable 发布依据。

### 旧清单兼容

- `modules/stable-v2.json`：Core v0.3.315 及之后版本使用的正式清单。
- `modules/stable.json`：为 Core v0.3.313 及更早版本保留的旧版 Stable 清单，不应为了“统一”而删除或改写。
- `modules/test.json`：Test 通道清单。
- `modules/manifest.schema.json`：Manifest 结构定义。

## 2. 模块边界与 Core 职责

模块化不是把所有代码机械切成小文件。**模块拥有可独立维护的业务功能；Core 保留宿主集成、公共基础设施和必要的离线 fallback。**

当前主要边界如下：

- **Session**：Core 提供 Session 页面框架与 Page Registry；会话侠父模块管理页面层级，Floor、Companion、Mask 分别拥有自己的业务页面和生命周期。
- **Session Shortcuts**：独立模块，调用 Core 的 `native-navigation` 服务，复用酒馆原生脚本管理、角色绑定世界书及动态顶栏入口；不复制原生管理界面。
- **Organizer**：`organizer.content` 独立管理内容查找/替换逻辑；Test-only `organizer.resources` 已将背景图片管理与角色聊天文件管理移出 Core。Organizer 原生入口、抽屉、三栏分组管理与共享分组状态仍由 Core 承载，尚未完成整个 Organizer 模块化。
- **Gallery Home**：`gallery.home` 独立承载记录预览；Core 保留 fallback，只有远程模块成功启动后才由模块接管。
- **Chat Fade**：`chat.fade` 独立承载渐隐功能。
- **Chat Scroll Bottom**：`chat.scroll-bottom` 独立承载回底与生成状态指示；Core 保留同源 fallback，以便模块不可用时恢复基础功能。

因此，修复一个模块内部的问题时，通常只需修改该模块；如果问题实际位于 Core 框架、共享服务、页面注册机制或 fallback，则必须扩大修改范围。不能为了追求“只改一个文件”而把跨模块问题硬塞进某个模块。

**Organizer 分离仍处于中间阶段：**背景图片和聊天文件操作已由 `organizer.resources` 接管；资源分组、分组备份/恢复、三栏资源工作区与 Organizer 父级抽屉仍在 Core。下一步必须扩展现有 `resource-catalog` 服务的分组读写契约，再迁移资源工作区，最后建立 `organizer` 父模块协调 `organizer.resources` 与 `organizer.content`。不能把本次局部迁移称为 Organizer 全量拆分完成。

## 3. 权威源码与构建

模块清单是运行时发布信息的权威来源；各功能的开发源码以仓库中对应源文件为准。

| 功能 / 基础设施 | 权威源码 |
| --- | --- |
| Module Kernel | `development/core/module-kernel.js` |
| Module Loader | `development/core/module-loader.js` |
| Session Page Registry | `development/core/session-page-registry.js` |
| Session 父模块 | `modules/src/session-parent.js` |
| 楼层侠 | `modules/src/session-floor.js` |
| 配套侠 | `modules/src/session-companion.js` |
| 伪装侠 | `modules/src/session-mask.js` |
| 自定义快捷入口 | `modules/src/session-shortcuts.js` |
| 整理侠内容管理 | `modules/src/organizer-content.js` |
| 整理侠资源管理（Test-only） | `modules/src/organizer-resources.js` |
| 记录预览 | `development/gallery-home/gallery-home.js` |
| 渐隐侠 | `development/chat-fade/chat-fade.js` |
| 回底侠 | `development/chat-scroll-bottom/chat-scroll-bottom.js` |
| HD Avatar 试点 | `modules/src/hd-avatar-engine.js` |
| Core Services Smoke | `modules/src/core-services-smoke.js` |

统一 Core 构建入口：

```bash
npm run build:core
```

只读检查开发源码与 Core 构建产物是否一致：

```bash
npm run build:core -- --check
```

底层 Kernel、Loader 与 Session Page Registry 的构建由统一入口调用。Organizer Content、Gallery Home、Chat Fade、Chat Scroll Bottom 另有各自的模块构建脚本；具体命令以根目录 `package.json` 的 scripts 为准。不要手工复制一份旧代码覆盖构建产物，也不要把 Core 构建文件误当成模块的唯一权威源码。

## 4. Manifest 与模块发布完整性

每个模块条目使用以下字段描述其身份、兼容性和可信源码：

- `id`：永久稳定 ID，不随显示名称变化。
- `version`：模块独立 SemVer 版本。
- `api_version`：所需的 Core Module API 版本。
- `settings_schema_version`：模块设置结构版本。
- `parent_id`：可选父模块 ID；表示生命周期归属，不等同于技术依赖。
- `dependencies`：必须先注册、启动的技术依赖。
- `permissions`：模块调用 Core 能力时所需的权限声明。
- `source_commit`、`source_path`、`source_url`：将源码固定到仓库内的不可变 Commit 与路径。
- `sha256`、`size_bytes`：下载后必须通过的完整性校验值。
- `enabled_by_default`：首次安装时的默认启用状态。

发布规则：

1. 修改模块权威源码，不直接编辑生成后的远程产物。
2. 模块源码变更后提升该模块版本；不能用相同 SemVer 替换不同源码内容。
3. 将源码固定到完整的 40 位 Commit SHA，并更新 Manifest 中的源码 URL、SHA-256 与 UTF-8 字节数。
4. 确认父模块、技术依赖、Core API 与权限声明仍然正确。
5. 完成模块专项测试、生命周期测试和必要的跨模块回归后，才将新条目或新版本纳入 Stable Manifest。

Core v0.3.350+ 的 Stable Manifest 必须更新 `modules/stable-v2.json`，不能误改仅供旧 Core 使用的 `modules/stable.json`。

### 独立 Test 模块发布

模块内部修复且不改变 Core API、共享服务、权限、父子关系、依赖或设置 Schema 时，使用独立模块发布流程，不提升 Core 版本。

命令：`npm run release:module:test -- test <module-id> <X.Y.Z>`

流程约束：
1. 模块源码先通过正常功能 PR 合入 `main`；发布脚本只从 `main` 读取已合入的最新源码 Commit。
2. 脚本从最新 `origin/main` 创建专用 `release/module-test-<id>-<version>` 分支。
3. 只更新 `modules/test.json` 中目标模块的 SemVer、不可变 Commit、Raw URL、SHA-256 和 UTF-8 字节数。
4. 运行目标模块专项测试、模块清单测试、Loader 测试与 Test 清单完整性验证，并验证目标源码的远程字节。
5. 只提交并推送 `modules/test.json`，随后通过脚本输出的 compare 链接创建 manifest-only PR。

**该流程不会构建或升版 Core，不会修改 `channels/test.json`、`modules/stable-v2.json`、Loader 或 Bootstrap 1.0.6。** Test Manifest PR 的 CI 会运行全部模块专项测试、Manifest / Loader 验证及远程不可变字节校验，但不会重建 Core。

只有改变模块公共契约（Core API、服务、权限、父子关系、依赖或设置 Schema）时，才扩大到对应基础设施和完整回归；这些契约字段不允许由普通模块发布命令顺手修改。
## 5. Kernel 生命周期与模块 API

模块定义至少包含稳定的 `id`、`name`、`version`、`init(context)`，并按需声明 `apiVersion`、`parentId`、`dependencies`、`permissions`、`settingsSchemaVersion` 与 `destroy(context)`。

核心生命周期语义：

- `register(definition)`：注册模块，不自动启动。
- `start(id)`：先满足父模块和技术依赖，再启动目标模块。
- `stop(id)`：停止目标模块及受其生命周期约束的活动子模块/依赖方，并按逆序清理。
- `unregister(id)`：默认拒绝移除仍被引用的模块；级联卸载必须显式授权。
- `replace(definition)`：替换同 ID 模块；候选启动失败时恢复旧定义及此前活动的模块集合。
- `destroy()`：终止模块、生命周期信号和事件订阅，再由 Core 清理宿主资源。

`parentId` 表示功能层级，`dependencies` 表示技术依赖。例如停止 `session.floor` 不应卸载 `session`；停止 `session` 则会按父子生命周期规则停止其活动子模块。

模块初始化时接收冻结的 Context：

- `signal`：模块生命周期 AbortSignal。
- `host.scriptWindow`、`host.window`、`host.document`：按权限声明访问宿主对象。
- `events.on/emit`：事件订阅与发布；模块停止时清理订阅。
- `settings.get/set/remove/clear`：按模块 ID 与设置 Schema 版本隔离的 JSON 设置。
- `modules.getAPI(id)`：读取已声明的直接父模块或直接依赖的活动 API。
- `services.get(id)`：读取声明授权的 Core 服务 facade。

当前共享服务包括：

- `chat-context`：只读聊天/角色快照、生成状态、经校验的原生命令与宿主生命周期通知。
- `resource-catalog`：资源目录、管理目录与快速切换。
- `quick-ui`：受模块生命周期约束的原生选择器、临时控件租约、模态面板和脚本导入桥。
- `session-pages`：Session 页面注册与生命周期管理。

服务 facade 与所属模块的 AbortSignal 绑定。模块停止、替换或卸载后，旧 facade 立即失效；重新启动后必须获取新引用，不能继续使用旧引用。

异步初始化必须监听 `context.signal`。模块的 `destroy` 与初始化返回的 cleanup 必须同步、可重复且能安全处理部分初始化状态；观察器、事件、计时器、DOM 改动、待处理异步任务和数据库连接都必须由所属模块清理。

## 6. 隔离与安全边界

模块错误隔离覆盖加载、初始化、替换、停止和依赖生命周期；**这不是 JavaScript 安全沙箱**。

所有模块仍运行在 TLE 所在的宿主页面 JavaScript Realm 中。权限列表是 Core API 的能力声明与调用门槛，不会阻止任意模块代码直接访问页面全局对象。因此：

- 只加载仓库内可信的固定 Commit 源码。
- 必须校验 HTTPS 来源、Commit 路径、SHA-256 与 UTF-8 字节数。
- 不允许用可变分支内容代替正式 Manifest 中固定的模块源码。
- 模块必须遵守自己的生命周期边界，并完整清理宿主资源。
- 发现模块故障时，应先定位模块状态、错误和依赖链，不要直接清除用户的 IndexedDB 或 LKG 缓存。

## 7. 日常 Bug 修复与回归流程

以后默认以**模块为开发工作单元**，而不是每次从整份 TLE 开始排查：

1. **定位归属**：先根据模块 ID、Manifest 和权威源码确定问题属于哪个模块，还是 Core / 共享服务 / 宿主 UI。
2. **检查边界**：检查该模块的父模块、技术依赖、共享服务、fallback 和设置 Schema；不要无理由改动无关模块。
3. **局部修改**：只改权威源码与确实受影响的清单/构建文件；需要改公共契约时，明确扩大影响范围。
4. **专项回归**：运行目标模块的行为、生命周期、卸载清理、失败回滚测试。
5. **系统回归**：运行 `npm test` 与 `npm run build:core -- --check`；涉及发布清单或远程源码时，再执行远端产物与更新链验证。
6. **正式发布**：从最新 `main` 建分支，提交、检查 CI，通过后再合并 Stable；不要从旧测试分支或历史 Core 版本重新迁移。

### 什么时候可以只发布模块？

当修改完全位于一个模块内部，且没有改变 Core API、共享服务契约、父子关系、Manifest Schema、Core fallback 或其他模块依赖时，通常只需要提升该模块版本并更新 Stable API v2 Manifest，不需要仅为这个 Bug 提升 Core 版本。

### 什么时候必须扩大范围？

- 修改 Module Kernel、Module Loader 或 Core Services。
- 修改 Session Page Registry、公共页面框架或父子模块生命周期。
- 修改共享服务的参数、返回值、权限或生命周期契约。
- 修改某个模块的 fallback，或 fallback 与远程实现之间的同步规则。
- 修改 Manifest Schema、Core API 版本或跨模块依赖关系。

扩大回归范围不等于所有模块都要重写；它是为了验证公共契约变化没有破坏其他模块。

## 8. 验证记录

模块化收尾与正式发布证据统一记录在根目录 [`VALIDATION.md`](../VALIDATION.md)。其中包含 Stable Core v0.3.369、Stable API v2 九个模块的远程 Commit / SHA-256 / 字节数验证，以及完整更新链重放结果。

自动化 CI 通过不等于所有主题、设备与宿主组合都已完成实机视觉验收；涉及界面呈现、主题覆盖、ST/TT 差异或移动端交互的改动，仍应根据风险安排对应实机验证。


### Stable Core 0.3.351

Session Shortcuts 2.4.3 为原生扩展顶层折叠提供按需互斥托管。模块只调用酒馆原生折叠按钮，不复制管理 UI；不递归内部子折叠；配置不相关或快捷入口关闭时不保留托管监听。


### Session Shortcuts 2.4.5 · 2026-12-01

- 滑动后只抑制与本次 Pointer Up 位置、指针身份及短时间窗口匹配的兼容 click；不再用宽泛的 650ms 全局标记吞掉用户下一次正常点击。
- 原生扩展折叠根优先识别 TauriTavern 的 `#rm_extensions_block`，同时保留 SillyTavern / 旧结构的 `#extensions_settings` 回退。
- 正则扩展的 `#regex_container` 即使作为独立 extension container 挂载，也能识别其原生顶层 `.inline-drawer`；只互斥管理顶层折叠，不触碰内部嵌套折叠。
- 仅更新 `session.shortcuts` 模块及 Stable API v2 / Test Manifest 固定源码 Pin；不提升 Core、Loader 或 Bootstrap。


### Session Shortcuts 2.4.6 · 2026-12-01

- 快捷栏按钮在 `pointerup` 时执行一次导航，不再依赖移动浏览器后续合成的 `click` 才触发。
- 已处理的 Pointer 兼容 click 会被按按钮身份抑制，避免一次触摸重复导航；键盘辅助操作仍保留 click 路径。
- 滑动手势结束后的原生兼容 click 仅在下一次真实按压前等待；新的 `pointerdown` 会清除待抑制状态，避免把下一次正常点击吞掉。
- 新增移动端回归：单次 pointerdown / touchstart / pointerup 即导航，后续兼容 click 不重复执行；模拟 Core 的触摸保护监听仍可正常导航。
- 仅更新 `session.shortcuts` 及 Stable API v2 / Test Manifest 固定源码 Pin；Core、Loader、Bootstrap 不变。
