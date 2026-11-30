# TLE Test Core v0.3.335

## 记录详情：修正原生描述编辑弹窗高度

- 保留酒馆原生 `POPUP_TYPE.INPUT`、宽屏设置和 18 行文本框
- 移除 `large: true`：不再给原生 INPUT 弹窗强制添加 `large_dialogue_popup`，避免固定为 90dvh
- 移除 `allowVerticalScrolling: true`：该选项只控制 `.popup-content` 的纵向滚动，不控制独立的 `.popup-input`
- 弹窗高度改为由标题、原生 textarea 行数和底部按钮自然决定；长文本继续在 textarea 自身滚动
- 不修改酒馆原生 DOM、不注入全局 popup CSS、不重写弹窗结构
- 保存/取消、目标角色 avatar 精确定位、V1/V2 描述字段更新与失败保留草稿逻辑不变

## 版本边界

- Test Core：**v0.3.335**
- Gallery Home：**v1.1.19**
- Test Loader：**v0.3.8**（不变）
- Stable Core、Stable Loader、Bootstrap：不修改
