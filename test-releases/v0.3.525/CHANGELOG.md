# v0.3.525

# TLE Test Core v0.3.525

## 用户可见更新
- 引擎体检仪诊断报告新增「第三方扩展（`extensions`）」清单与启用/停用统计，支持识别已启用、已停用及内置系统扩展，便于快速定位扩展冲突。
- 引擎体检仪诊断报告新增「酒馆助手脚本（`tavernHelperScripts`）」清单与状态统计，覆盖全局（`global`）、当前预设（`preset`）与当前角色卡（`character`）三个作用域，支持同步/异步脚本树与分组阻塞（所在分组已停用）标注。

## 技术说明
- 仅采集扩展名称、脚本名称、分组阻塞与开关统计，不采集脚本源码、脚本数据、扩展隐私设置、完整 URL 或查询参数。
- 同步 `collectReport()` 保持兼容；通过异步 `collectReportAsync()` 在复制完整诊断报告时等待异步 `getScriptTrees` 结果。
- Stable Core 0.3.524、Stable Loader 2.0.16 与永久 Bootstrap 1.0.6 保持不变。
