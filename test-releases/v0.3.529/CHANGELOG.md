# v0.3.529

# TLE Test Core v0.3.529

## 用户可见更新
- 同步更新 **「世界书布局（`world-info.layout@1.0.1`）」**：
  - 补充移动端顶部书本控制栏分行布局优化；
  - 为全局世界书分离标签补充 `--SmartThemeBorderColor` / `--SmartThemeBlurTintColor` 回退颜色，兼容不支持 `color-mix()` 的旧内核 WebView；
  - 新增 `#WorldInfo` 抽屉开关监听（`drawerOpenObserver`）及延迟初始化补偿定时（600ms / 1800ms），并在停用卸载时完整清理；
  - 修复点击文本框等非元素节点时的交互目标判断。

## 技术说明
- `world-info.layout` 升级为 `1.0.1`（仍默认关闭）；Core API v3 独立功能包与无损卸载契约通过全套测试。
- Stable Core 0.3.524、Stable Loader 2.0.16 与永久 Bootstrap 1.0.6 保持不变。
