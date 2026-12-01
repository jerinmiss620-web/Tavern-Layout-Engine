# v0.3.356

- Core 性能：主题信息观察器不再监听 characterData，避免生成过程中的流式聊天文本变化触发无用回调。
- Core 性能：推理格式首次成功初始化后立即断开并释放 Advanced Formatting 一次性 MutationObserver。
- 不改动 Global Search、高清头像、Session Shortcuts、伪装侠、楼层保护等其他观察器或处理路径；它们保留为后续独立优化项。
- 继承 Test Core v0.3.355 的楼层侠顶部单一状态提示与伪装侠命名。
- Test Loader 0.3.8 unchanged. Stable Core 0.3.351, Stable API v2, Stable Loader 0.3.7 and Bootstrap 1.0.6 unchanged.
