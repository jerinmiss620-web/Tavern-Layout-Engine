# TLE Test Core v0.3.492 — 主题继承统一

- #247：TLE 共用弹窗、全局搜索及 TLE 所拥有的原生弹窗遮罩采用 `rgb(from var(--SmartThemeBlurTintColor) r g b / .5)`；不改变原生或第三方独立弹窗。
- #248：会话侠、整理侠资源分类和角色目录视图、聊天搜索、酒馆助手快捷菜单选中态文字使用 `var(--SmartThemeQuoteColor, inherit)`；保留整理侠主标签已有规则。
- 保持原按钮背景、边框、布局、交互；无新增常驻监听、轮询或检测。仅 Test，待实机验收。
