# TLE v0.3.539

- 修复 · `host-compatibility` / `navigation 1.0.44`：结构修复选择器补齐 `="true"` 防止 `="false"` 误命中，并将 `#chat#chat` 的 `flex` 统一为 `1 1 0px !important`，避免容器查询主题回退到固有 `flex-basis: auto` 造成长聊 O(N²) 重排。
- 修复 · `chat.fade 1.0.9`：`hasChatThemeGlass()` 优先检查已挂载消息的实际计算 `backdrop-filter`，仅在尚无消息挂载时回退读取 `--SmartThemeBlurStrength > 0`。
- 修复 · `chat.fade 1.0.9`：`sticky-pseudo` 壁纸镜像模式下为 `#chat` 补充 `overflow-x: hidden !important`，避免全视口 `#bg1` 伪元素在窄 `#chat` 容器中产生横向滚动条。
- 保持 Bootstrap 1.0.6 不变；Stable Loader v2 使用独立签名整包 `r40` 交付。
