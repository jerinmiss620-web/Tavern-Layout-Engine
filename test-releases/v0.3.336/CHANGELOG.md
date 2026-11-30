# TLE Test Core v0.3.336 · 原生描述编辑器大弹窗与自适应输入区

- 恢复酒馆原生 `POPUP_TYPE.INPUT`、`wide: true` 与 `large: true`，使用原生 `large_dialogue_popup` 的 90dvh 高度。
- 给描述编辑弹窗添加专属 class，不影响其他酒馆原生弹窗。
- 专属布局将标题区设为自然高度，textarea 作为纵向 flex 剩余项填满中间区域，保存/取消按钮固定留在底部。
- textarea 保留原生边框、字体、背景、主题变量与内部滚动；不重排 DOM、不改全局 popup CSS、不使用 `allowVerticalScrolling`。
- 保存/取消、目标角色 avatar 精确定位、V1/V2 描述字段更新与失败保留草稿逻辑不变。

## 版本边界

- Test Core：**v0.3.336**
- Gallery Home：**v1.1.20**
- Test Loader：**v0.3.8**（不变）
- Stable Core、Stable Loader、Bootstrap：不修改
