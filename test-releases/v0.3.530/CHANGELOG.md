# v0.3.530

# TLE Test Core v0.3.530

## 用户可见更新
- 修复 **TLE 移动端调试台（独立弹窗 `#tle-mobile-debugger` 及最小化悬浮入口 `#tle-debugger-restore`）点击时会导致后方酒馆原生面板或 TLE 面板自动收起** 的问题：
  - 阻止调试台弹窗和悬浮恢复按钮内部的指针/鼠标/触摸/点击事件继续冒泡到宿主 `document`，避免触发酒馆和第三方脚本的空白处关闭抽屉逻辑；
  - 让 TLE 自身的捕获阶段面板收起监听（侧边移动遮罩、会话工具栏、快切弹窗、快捷条）忽略调试台及其悬浮入口。

## 技术说明
- Core 升级至 `0.3.530`，`navigation` 升级至 `1.0.41`，`session.shortcuts` 升级至 `1.0.11`。
- Stable Core 0.3.524、Stable Loader 2.0.16 与永久 Bootstrap 1.0.6 保持不变。
