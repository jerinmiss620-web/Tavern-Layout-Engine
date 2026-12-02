# Permanent Bootstrap v1.0.7 — 2026-12-03

- 修复 Bootstrap 1.0.6 在 TT 冷启动或 GitHub Raw 请求失败时回退 jsDelivr / Fastly 分支别名，接受陈旧 Loader 版本清单的问题。
- `main/loader/latest.json` 与 `main/latest.json` 只允许 GitHub Raw → GitHub Contents API → GitHub Raw 三次有界请求；不再使用 CDN 分支别名作为版本指针。
- GitHub Contents API 使用 raw media type；兼容 JSON/base64 响应解码。清单下载成功状态现在明确显示实际清单线路与源码线路。
- 增加单调版本保护：远程 Loader 清单低于当前运行版本时拒绝接受，防止陈旧清单被误报为最新版。
- 固定 Commit 的不可变 Loader/Core 源码继续使用 jsDelivr、Fastly、GitHub Raw 回退；SHA-256、UTF-8 字节数、持久缓存和 Previous/LKG 回滚机制不变。
- 本次更换固定 Bootstrap 安装包，v1.0.6 用户需一次性停用旧版并导入 v1.0.7；保留原有 IndexedDB、localStorage 和聊天数据，无需清缓存。后续 Core/Loader 更新仍自动完成。

作者：小松鼠 & ChatGPT（小松7）。
