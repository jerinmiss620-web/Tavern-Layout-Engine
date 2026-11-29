# TLE Core Module System · Phase 2

## Phase 3 现有功能盘点

现有功能的源码边界、跨模块依赖、会话侠父子模块设计及迁移顺序见 [PHASE-3-INVENTORY.md](./PHASE-3-INVENTORY.md)。该文件是架构审计与计划记录；未获独立验收前，不代表已迁移或已进入 Stable。

## 目标与交付边界

TLE 继续以**单份 SillyTavern Assistant JSON**作为用户安装入口。Core 内置 Module Kernel，负责模块注册、依赖解析、生命周期、事件、模块设置命名空间与更新替换回滚。模块源码与版本清单可以独立发布；Loader 在后续阶段按清单下载、校验并交给 Core 注册。

Phase 2 建立 Kernel 与 Loader，并以 HD Avatar 作为受控试点；其他现有功能当时暂未迁移。当前正式 Core v0.3.313、Loader Runtime v0.3.6、Bootstrap v1.0.6；Phase 3.2.1 已将 Session Page Registry 与楼层侠独立模块提升到 Stable。

## 当前实现

统一构建入口为 `npm run build:core`；使用 `npm run build:core -- --check` 进行只读一致性核验。底层 Kernel / Loader 构建脚本由统一入口调用，不需要分别执行。

- Kernel 源码：development/core/module-kernel.js
- 嵌入构建：npm run build:core
- 嵌入位置：TLE_MODULE_KERNEL_START / TLE_MODULE_KERNEL_END
- Core API：api.modules
- Kernel API：2
- Kernel 版本：1.1.1
- Stable 模块清单：modules/stable.json
- 清单 Schema：modules/manifest.schema.json
- 回归：tests/tle-module-kernel.test.mjs、tests/tle-module-manifest.test.mjs

Stable 清单当前包含 `session` 父模块与 `session.floor@1.0.0` 楼层侠子模块。Test 分支已提取 `session.mask@1.0.0` 打码侠与 `session.companion@1.0.2` 配套侠，均作为 `session` 子模块独立注册；另有 `organizer.content@1.0.0` 从 Organizer Batch 业务源码构建为自包含远程模块。所有模块源码均以不可变 Commit、SHA-256、UTF-8 字节数固定在 Test Manifest。Organizer Content 继续复用原 Organizer Drawer 与 host-injected UI，不另建资源管理界面。以上模块均未进入 Stable。新增模块须完成独立源码提取、依赖检查、生命周期回归和失败回滚测试，才允许加入 Stable。HD Avatar 继续保留 Core fallback，不在 Stable Manifest 中；Core Services Smoke 仅用于 Test 回归。

## 模块定义

模块定义至少包含：

- id：永久稳定 ID，不随显示名称或版本变化。
- name：面向用户/开发者的名称。
- version：独立 SemVer 版本。
- apiVersion：所依赖的 Core Module API 版本。
- parentId：可选父模块 ID，用于功能层级和生命周期归属。
- dependencies：必须先启动的模块依赖。
- permissions：声明使用的 Core 能力。
- settingsSchemaVersion：模块设置结构版本。
- init(context)：初始化入口，可异步；收到 AbortSignal。
- destroy(context)：同步清理入口，可选。

## 生命周期与依赖语义

- register(definition)：注册但不自动启动。
- start(id)：先启动父模块与依赖，再启动目标模块。
- stop(id)：停止目标模块及所有依赖它或归属于它的活动子模块；逆依赖顺序清理。
- unregister(id)：默认拒绝删除仍被引用的模块；只有显式 { cascade: true } 才级联卸载。
- replace(definition)：原子替换同 ID 模块。先停止目标及其活动子树/依赖方，再启动候选版本；候选失败时恢复旧定义并重新启动此前活动的模块集合。
- destroy()：Core 退出时同步终止模块、AbortSignal 和事件订阅，再由 Core 执行自身 DOM 恢复。

parentId 表示层级归属，不等同于技术依赖。比如会话侠可以是楼层侠的父模块；楼层侠停止不应卸载会话侠，停止会话侠则会级联停止楼层侠。技术依赖使用 dependencies 单独表达。

## Context API

模块初始化时接收冻结的 Context：

- signal：模块生命周期 AbortSignal。
- host.scriptWindow / host.window / host.document：分别要求 host:script-window、host:window、host:document 权限；用于兼容现有组件的宿主访问。该能力声明仍不是沙箱。
- events.on/emit：事件订阅和发布，分别要求 events:subscribe、events:emit 权限；模块停止时自动移除订阅。
- settings.get/set/remove/clear：按模块 ID 与设置 Schema 版本隔离的 JSON 存储；分别要求 settings:read、settings:write 权限。
- modules.getAPI(id)：仅可读取已声明为直接父模块或直接依赖、且当前处于 active 状态的模块 API。
- hasPermission/requirePermission：能力声明检查。
- services.get(id)：读取按模块生命周期绑定的冻结服务 facade；必须声明对应的 `services:<id>` 权限。模块停止、更新、卸载后，已取得的 facade 立即失效；重新启动后旧引用仍不可复用。Core 服务可通过内部 `createModuleView({ signal })` 为每个模块创建专属视图。当前服务：`chat-context`（只读聊天快照、当前角色、生成状态、按聊天标识校验后执行原生命令与生命周期订阅）、`resource-catalog`（统一目录、管理目录和快切；异步方法必须传入当前模块自己的 `context.signal`，拒绝其他 AbortSignal）与 `quick-ui`（受模块 AbortSignal 约束的原生 Quick Picker 控件、主题/世界书临时控件租约、模态面板和脚本导入桥）。

模块 destroy 与 init 返回的 cleanup 必须同步完成，不能依赖异步清理。异步初始化应监听 context.signal；若 Core 在初始化完成前卸载，Kernel 会立即调用定义级 destroy 清理部分初始化，再在异步结果返回后执行返回值 cleanup。定义级 destroy 必须可重复调用且能安全处理部分初始化状态；Kernel 会避免对同一个定义级 destroy 重复调用。

## 权限边界说明

permissions 是 Core API 的能力声明与调用门槛，**不是 JavaScript 沙箱**。模块脚本与 TLE 在同一宿主页面执行；恶意或被篡改的脚本仍可能直接访问页面全局对象。因此安全更新必须依赖不可变 Commit URL、SHA-256、字节数、来源校验与 Loader 的已验证加载链。不能把权限数组宣传为浏览器级隔离。

## Phase 2.2 当前实现

- Module Loader 源码：development/core/module-loader.js
- Core 嵌入构建：npm run build:core
- Core 嵌入位置：TLE_MODULE_LOADER_START / TLE_MODULE_LOADER_END
- Core API：api.moduleLoader（refresh / update / updateAll / enable / disable / uninstall；Kernel 仍通过 api.modules 暴露）
- Manifest：modules/stable.json 与 modules/test.json 分通道管理
- 缓存：IndexedDB，分别保存模块源码、Manifest 与模块安装状态
- LKG：仅在模块成功初始化后推进；失败候选不会覆盖 Last Known Good
- 依赖生命周期：按 parent/dependencies 拓扑加载；停用父模块会级联停用依赖模块，重新启用父模块会恢复此前处于启用状态的子模块
- 模块源码：必须绑定完整 Commit SHA、仓库内路径、SHA-256 与 UTF-8 字节数；相同 SemVer 不允许更换源码摘要
- 加载方式：只对校验后的源码创建 Blob ESM URL，不使用 eval / new Function；模块源码必须自包含，不允许静态 import
- 回退：Core 内置 HD Avatar Engine 4.5.14 作为离线 fallback；远程候选失败时保留或恢复可用版本
- 试点：avatar.hd，模块自身版本独立于引擎显示版本；TT 保留原生绕过

## 隔离边界

模块错误隔离指加载、初始化、替换、停止和依赖生命周期隔离，不是安全沙箱。模块以 Blob ESM 运行在 Core 所在的页面 JavaScript Realm；因此只加载仓库内固定 Commit 且通过摘要验证的可信模块。模块必须遵守 Kernel 的宿主能力接口，并在 destroy 中清理事件、观察器、计时器和 DOM 改动。不能把权限列表描述为对任意恶意代码的安全隔离。

## Phase 2.2 实机验收结果与后续边界

- 2026-11-29，ST 与 TT 实机验收全部通过。验收覆盖 Manifest 获取、Blob ESM 模块加载、HD Avatar 显示与切换、Last Known Good、刷新/重进恢复、断网恢复、错误哈希/字节数/初始化失败回滚、模块独立停用/启用/卸载、TT 原生头像绕过，以及完整卸载 TLE 后的模块资源清理。
- 本轮验收对象为 Test Core v0.3.304 与 Test Loader 0.3.1；固定源码 Commit、SHA-256 与字节数记录在 `VALIDATION.md`。
- 以上是 Phase 2.2 当时的验收结论：`avatar.hd@1.0.0` 暂留 Test Manifest。后续 Phase 3.2.1 已单独完成 Session / Floor 的 Stable promotion；HD Avatar 仍不在 Stable Manifest。
- Core 内置 HD Avatar Engine 4.5.14 fallback 继续保留，确保离线与模块加载失败时仍有可用头像处理。
- Gallery Home、打码侠、配套侠及其他模块仍按 Phase 3 迁移计划分模块推进。


## Phase 3.1 Core Services Smoke

- Test-only module: `core.services-smoke@1.0.0`.
- Requires Core API v2 and declares `services:chat-context` plus `services:resource-catalog`.
- Starts automatically in the Test channel, creates no UI, and does not mutate chat state.
- Verifies immutable chat/role snapshots, generation-state access, service method availability and mandatory module AbortSignal enforcement.
- Logs `[TLE Core Services Smoke] PASS` when the service contract is available. It must remain out of `modules/stable.json`.


## Phase 3.2 · Session Page Registry

The Test-only Core v0.3.310 introduces the Core-owned `session-pages` service and a registry-backed Session tab shell. Existing Session pages remain Core-owned legacy pages for this first step; their business logic has not been extracted.

### Page registration contract

- A module requests `services:session-pages` and receives a lifecycle-scoped facade bound to its own AbortSignal.
- A page definition contains a stable namespaced `id`, a 1–32 character `label`, numeric `order`, a synchronous `mount(container)` function, and optional `onActivate` / `onDeactivate` hooks.
- The registry exposes frozen page snapshots and change subscriptions. Duplicate IDs, invalid definitions and cross-module unregister/visibility changes are rejected.
- Registration returns an idempotent cleanup function. The page is also unregistered automatically when its owner module is stopped, updated or unloaded.
- The Session UI creates/removes tabs and page containers from registry changes. Removing a mounted page runs its cleanup and removes its DOM container; hiding the active page returns to the first visible page.
- The `session` parent module provides a read-only page-registry view to its children. Child modules register directly through their own `services:session-pages` facade so ownership and AbortSignal cleanup remain correctly scoped to the child.

### Test-only verification

`session.registry-smoke@1.0.0` is a child of `session` and registers a temporary 「模块测试」 tab. It verifies parent visibility, frozen snapshots, registry notifications, dynamic page mounting and lifecycle cleanup. This module and its visible test page must not enter `modules/stable.json`.

This is infrastructure only. Floor Hero, Hidden Floor Guard, Companion Hero and Mask Hero have not been extracted. The existing Session enable switch remains a UI-visibility switch and must never stop the `session` parent or Companion background auto-apply.


## Phase 3.2.1 · Session Floor extraction

The Stable `session.floor@1.0.0` child module owns the Floor page and its complete business behavior. The Core retains only the Session Page Registry shell, the Session parent lifecycle and shared `chat-context` / `session-pages` services.

- `session.floor` is a child of `session`; stopping or uninstalling Floor does not stop the Session parent or sibling modules.
- The Floor page is registered dynamically through Session Page Registry and removed with the module AbortSignal.
- The module owns native `/chat-jump`, `/hide`, `/unhide` actions, range paste helpers, hidden-floor fingerprints, recovery-batch calculation, IndexedDB backup and the protection observer.
- `chat-context.subscribeLifecycle(handler)` notifies modules about `CHAT_CHANGED`, `CHAT_LOADED` and Core-detected `#chat` root replacement. Subscriptions are tied to the owning module AbortSignal.
- The existing `TLEHiddenFloorGuard` IndexedDB database, `chats` object store, `schemaVersion: 1` records and fingerprint/recovery algorithms are preserved.
- Module stop aborts pending animation-frame waits and IndexedDB transactions, disconnects observers, unsubscribes lifecycle listeners, closes the database and unregisters only the Floor page.
- The temporary `session.registry-smoke` page is no longer included in the Test manifest; registry lifecycle coverage now lives in automated tests for the actual child module.

Stable Core v0.3.313 promotes `session` and `session.floor` through `modules/stable.json`. The existing Stable Loader Runtime v0.3.6 and Bootstrap v1.0.6 remain unchanged; Test Core v0.3.312 / Test Loader 0.3.4 are retained for automated regression only and are not the production update path.

## Phase 3.5 / 3.6 · Organizer Content and Gallery Home

- `organizer.content@1.0.0` is independently downloadable from the Test manifest. The existing Organizer host UI and three-column layout remain Core-owned; the content controller is sourced only from `development/organizer/batch/`.
- PR #41 merged Phase 3.5 into main as `893f03516ce50781de4601c0acdaef1aadb4e569`. Stable release artifacts were not changed.
- Candidate `gallery.home@1.1.0` adds the record-detail editor route, a host-native `.popup` for greeting previews, bounded per-greeting scroll areas and exact `定位编辑` jumps into the native default/alternate greeting editors, plus favorite/import-age metadata and theme-safe description spacing. It does not depend on the native greeting page counter. Its authoritative source remains `development/gallery-home/gallery-home.js`; the Core fallback is rebuilt from that same source.
- If the Gallery module stops, fails, or is unregistered, Core restores its fallback. Module and host AbortSignals own cleanup.
- Stable baseline after Phase 3 closeout: Core v0.3.314 / Stable Loader 0.3.6 / Bootstrap 1.0.6. Test Core v0.3.321 / Test Loader 0.3.8 carry this Gallery candidate; the Stable API v2 manifest deliberately remains on Gallery Home 1.0.0 until the Test candidate is accepted.
- Chat Fade and Chat Scroll Bottom have since completed their separate Stable migrations.
