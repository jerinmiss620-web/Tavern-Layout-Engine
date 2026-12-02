# v0.3.364

- 修正性能报告 v4 的生成阶段回溯归类：采样开始后、首轮真实生成事件到达前的 Long Task 与 Long Animation Frame，在之后确认观察到生成事件时回溯归为“生成之外”。
- 若整次采样从未观察到真实生成开始事件，相关事件继续保留为“生成阶段未知”，不将监听器注册成功误当成生成已发生。
- 报告新增 `preGenerationEventsReclassifiedAsOutside`，并同步修正明细条目的 `duringGeneration` 标记与 outside/unknown 汇总时长。
- 增加回归测试覆盖：生成前事件、生成中事件、整次采样没有生成事件三种情形。
- 不改变有界明细处理、流式事件证据、隐私边界、Stable、Loader、Bootstrap 或独立模块。
