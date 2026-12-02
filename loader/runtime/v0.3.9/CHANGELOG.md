# v0.3.9

- 修复首次启动时正式版 Core 版本清单优先读取 jsDelivr `main` 分支缓存、可能误判旧版仍为最新版的问题。
- `latest.json` 与 `loader/latest.json` 等可变分支清单只从 GitHub Raw 获取，并对同一权威源进行有界重试；不再接受 CDN 分支缓存作为版本指针。
- 固定 Commit 的 Core/Loader 源码仍保留 jsDelivr、Fastly 与 GitHub Raw 的回退顺序；SHA-256、字节数、来源和回滚校验不变。
- 增加真实旧版 v0.3.351 清单的陈旧 CDN 回归模拟，覆盖 Core 尚未初始化的首次启动路径。
