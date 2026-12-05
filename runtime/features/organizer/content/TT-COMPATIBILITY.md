# TauriTavern 适配

本独立版沿用本地批量处理增补的 TT 原生适配，不需要 Node 服务端、不修改 TT 本体。

- `batch-runtime.js` 显式识别 TT；未知 Tauri 宿主停止，不尝试 PC 服务端。
- `batch-tt.js` 检查 ABI 2、扩展持久存储接口、桌面/手机宿主类型。桌面读取当前 runtime data_root，手机只使用当前沙盒标识。
- dataset 标记将备份绑定到当前资料集及数据根目录。导入后发现旧路径时显示登记入口，先归档旧标记并复读校验，再建立新的资料集 ID。旧备份保留且隔离恢复。
- 身份按头像 ID 区分；仅更新明确绑定的当前身份缓存，不按同名推断身份。设置保存携带 TT 的版本信息并校验。
- 角色卡使用保存的原始 json_data，不把导出时根据绑定世界书投影的内容误当成原卡。保留未知扩展字段、V1/V2 兼容正文和卡内世界书；修改前备份原始 PNG。
- 单人/群组聊天及全部分支分别处理；滑动候选、当前正文的别名、推理文本保留原有语义，元数据 ID 与引用不参与替换。
- 扫描只读业务资料。仅查找任务在 TT 处理层再次禁止 apply。
- 提交前备份原文、预期结果和可用原图，复读校验，再逐资源检查扫描哈希并保存。保存后再次读取校验；失败停止，尝试恢复已提交项，并记录逐项状态。不是跨资源原子事务。
- 恢复检查当前值是否仍与预期结果或原值一致；出现新变化时保留冲突文件，并在用户明确选择后仅恢复其余资源。
- ZIP 含清单、原文、预期结果和可用原图；导入检查当前资料集、路径/结构、预算、内容哈希，使用新的存储键隔离，不覆盖现有恢复资料。原生文件保存流程确认交付后才报告导出成功。
- TT 单资源预算 32 MiB，整批 128 MiB，最多修改 1000 个资源、十万处匹配；聊天列表超过上限时停止，不能安全往返的数字显示跳过原因。

TT 已开放身份、聊天、角色设定、开场白、世界书。预设、提示词、全局正则及自定义文本文件仍仅在 PC 适配开放；界面“全选”不会启用未支持范围。

独立版的扩展存储 namespace 为 `global-batch-replace`；不访问旧工作台的规则库或备份。原工作台可单独继续使用或卸载。

自动检查覆盖目录变化、资料迁移登记、手机沙盒、身份缓存、角色卡原文/原图、响应丢失后的恢复、ZIP 损坏与跨资料集拒绝。真实手机设备尚未实机验证。


## 已核对的 TT ABI v2 原生接口契约

核对来源：上游 [Darkatse/TauriTavern](https://github.com/Darkatse/TauriTavern)，提交 `9e19cdfae3044ec95ca99b84e220abb5d3ca37d7`。

- `list_recent_chat_summaries` 在 Desktop / Mobile 的命令注册表中均可用，返回 `ChatSearchResultDto[]`。用于资源身份映射的必需字段为 `character_name`（角色稳定 ID）与 `file_name`（聊天文件名）；DTO 同时包含 `file_size`、`message_count`、`preview`、`date`、`chat_id` 与可选 `chat_metadata`。
- 此命令只列出角色聊天。群聊摘要由独立命令处理；整理侠当前通过群组目录清单建立群聊资源，不把角色聊天摘要误当群聊。
- `get_runtime_paths` 只在 Desktop 命令注册中启用（Rust 注册处使用 `#[cfg(desktop)]`）。Desktop DTO 字段为 `mode`、`data_root`、`configured_data_root`、`migration_pending`、`migration_error`。数据根目录迁移待处理或失败时必须停止写入。
- Mobile 不得调用 `get_runtime_paths`；移动端使用独立沙盒数据集标识。Core Host Service 也按宿主类型限制命令能力。
- `safeInvoke(command, args)` 接受命令名及可选参数对象；TT invoke service 会为 snake_case 参数补充 camelCase 别名，以满足 Tauri 参数映射。整理侠仍只通过 Core 授权的有限命令门面调用，不暴露任意原生命令。

自动化测试以以上上游 DTO 字段和平台命令注册边界为固定夹具；它们验证接口契约，不代替真实 TT Desktop / Mobile 设备验收。
