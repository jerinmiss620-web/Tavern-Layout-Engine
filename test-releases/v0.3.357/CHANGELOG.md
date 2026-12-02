# v0.3.357

- Core 性能：将 Advanced Formatting 初始化观察器与 Reasoning Format 挂载观察器从整个 `document.body` 缩小到 `#top-settings-holder`；保留找不到原生设置容器时的兼容回退。
- Core 行为：保留高级格式化抽屉打开检测、延迟挂载重试、推理格式读取及成功后释放一次性观察器。
- 楼层侠 `session.floor@1.0.6`：为保护验证增加 IndexedDB 读取、指纹生成、指纹匹配分析、IndexedDB 写入与 UI 更新的分阶段计时；原有保护流程不变。
- 依据 2026-12-02 流式/非流式样本调整优化优先级；Global Search 当前采样耗时很低，不作为本轮首要优化目标。
- Test Loader 0.3.8 unchanged. Stable Core 0.3.351, Stable Loader 0.3.7 and Bootstrap 1.0.6 unchanged.
