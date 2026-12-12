# TLE Stable v0.3.468

- 修复 Core v3 首次安装或本地功能包缓存缺失时，Stable Runtime 清单只请求 GitHub Raw、12 秒超时即导致 11 个必需功能包全部未就绪的问题。现在依次尝试 jsDelivr、Fastly 和 GitHub Raw，单一路由失败不会立即判定整个功能包系统不可用。
- 清单版本必须与当前 Core 版本一致；若 CDN 返回陈旧的 main 分支清单，会自动继续尝试下一个来源，不会误用旧包版本。
- 修复记录预览 Gallery Home 未向 Core API v3 暴露 `setEnabled` 的接口契约；独立功能包升级至 1.0.4，恢复 Engine Hub 的启停控制。
- 保留原有 11 个功能包的独立加载、固定 Commit、SHA-256 与字节数校验。
- Permanent Bootstrap 1.0.6、Stable Loader 0.3.11 均不修改；0.3.467 原始发布文件保持不变。

已有 Bootstrap 1.0.6 用户无需重新导入。