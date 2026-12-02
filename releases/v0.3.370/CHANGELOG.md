# v0.3.370 · Stable API v2 模块清单权威回退

- 修复 TT 中 Core 已更新但 Stable 模块仍读取旧版本的问题。Module Loader 对可变 `main/modules/stable-v2.json` 改为 GitHub Raw → GitHub Contents API → GitHub Raw；不再因 Raw 不可达而转向旧 CDN 分支别名。
- GitHub Contents API 支持 raw media type 与 JSON/base64 响应解码。清单来源会记录为 GitHub Raw、GitHub API 或 IndexedDB cache，便于诊断。
- 固定 Commit 的不可变模块源码仍使用 jsDelivr、Fastly、GitHub Raw 回退。模块源码 SHA-256、UTF-8 字节数、LKG/Previous、启停状态及缓存数据库结构不变。
- Stable API v2 九个模块的发布版本和固定源码引用不变；只更新清单获取链。Stable Loader 0.3.9、Bootstrap 1.0.7 不变。
