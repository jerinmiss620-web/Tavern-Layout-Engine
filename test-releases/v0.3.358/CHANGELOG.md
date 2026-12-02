# v0.3.358

- Core 性能：根据流式与非流式采样，将 Advanced Formatting 与 Reasoning Format 观察器缩小到酒馆原生设置区域 `#top-settings-holder`；仅在原生设置容器缺失时回退到 `document.body`。保留延迟挂载、展开状态识别和成功初始化后的自动断开行为。
- 楼层侠 `session.floor@1.0.6`：隐藏楼层保护验证新增 IndexedDB 读取、指纹生成、匹配分析、IndexedDB 写入与 UI 更新五个独立计时阶段。
- 分阶段计时仅用于定位性能开销，不改变隐藏楼层识别、备份、恢复或用户操作。
- Test Loader `0.3.8` 保持不变；Stable Core `0.3.351`、Stable Loader `0.3.7` 与 Bootstrap `1.0.6` 均不变。
