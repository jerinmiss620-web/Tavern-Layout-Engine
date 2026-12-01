# v0.3.352 Test Core

- 新增手动性能采样入口，集成在现有「引擎体检仪」中；默认不运行。
- 采集帧间隔分位数、Long Task 次数/耗时、#chat 子节点变更计数、JS Heap 起止摘要与 TLE 资源加载汇总。
- 采样最长 180 秒自动停止；停止后可复制独立性能报告。
- 不读取聊天正文、DOM 文本/属性、角色卡、世界书、提示词、API 密钥或完整资源 URL。
- 仅更新 Test Core；Stable Core 0.3.351、Stable Loader 0.3.7、Test Loader 0.3.8、Bootstrap 1.0.6 均保持不变。
