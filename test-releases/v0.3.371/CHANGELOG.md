# v0.3.371 · 信息站与预设快切流式输出同步控制

- 信息站「当前预设」名称同行新增「流式」复选框，直接控制酒馆原生 `#stream_toggle`。
- 预设快切弹窗标题栏右侧新增「流式输出」复选框，仅在预设快切弹窗显示。
- 两处共用原生流式输出状态；手动切换触发原生 `change` 事件，沿用酒馆原生 `stream_openai` 保存行为。TT 收起原生设置面板时，改从 `chatCompletionSettings` 读取并通过 `saveSettingsDebounced` 保存。
- 预设加载由原生预设逻辑更新 `#stream_toggle` 并触发 jQuery `input` 事件；TLE 使用一个带命名空间的委托监听同步两处界面，Core 销毁时解除监听。
- 不另存或自动覆盖预设文件；用户仍按酒馆原生方式保存预设。
- 不增加定时器、轮询或 MutationObserver；复用现有 Core 事件生命周期。
- Stable Core 0.3.369、Stable Loader 0.3.9、Test Loader 0.3.8、Bootstrap 1.0.6 保持不变。
- 本版本为 Test 候选；ST / TT 实机验证待完成。
