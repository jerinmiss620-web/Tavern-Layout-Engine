# v0.3.527

# TLE Test Core v0.3.527

## 用户可见更新
- 引擎体检仪诊断报告现可区分「仍在磁盘上但未启用的扩展（`disabled`）」与「扩展已卸载但仍残留在设置 `disabledExtensions` 中的历史记录（`staleDisabledEntries` / `staleDisabledCount`）」，不再把已卸载的旧扩展残留算入 `disabledCount` 和 `totalCount`。

## 技术说明
- 仅在获取 `/api/extensions/discover`、已安装扩展 manifest 或扩展管理 DOM 列表时拆出 `staleDisabledEntries`；保留只读诊断原则，不主动修改酒馆设置。
- Stable Core 0.3.524、Stable Loader 2.0.16 与永久 Bootstrap 1.0.6 保持不变。
