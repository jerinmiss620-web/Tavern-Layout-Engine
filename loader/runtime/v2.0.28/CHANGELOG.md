# Stable Loader v2.0.28

- 修复 · 宿主兼容性 / 侧边导航 1.0.44：结构修复选择器补齐 `="true"` 防止 `="false"` 误命中，并将 `#chat` 保持为 `flex: 1 1 0px !important`，避免容器查询主题回退到固有 `flex-basis: auto`。
- 修复 · 渐隐侠 1.0.9：`hasChatThemeGlass()` 优先检查已挂载消息的实际 `backdrop-filter`，仅在尚无消息挂载时回退读取 `--SmartThemeBlurStrength > 0`。
- 修复 · 渐隐侠 1.0.9：`sticky-pseudo` 壁纸镜像模式下为 `#chat` 补充 `overflow-x: hidden !important`，避免全视口 `#bg1` 伪元素在窄 `#chat` 中挤出横向滚动条。
- Core 0.3.539 · package revision 40；保持 Bootstrap 1.0.6 和 Test 通道不变。
