# v0.3.411

# TLE Test Core v0.3.411

## 本轮修正

- 保留 0.3.410 已恢复的控制中心抽屉结构与样式。
- 保留整理侠分组管理、批量资源操作及自动分组能力。
- 保留控制中心、整理侠连续打开/关闭/重新打开的回归修复。
- 保留信息站在其他抽屉打开期间的可见性修复。
- 保留 Core 销毁时清理导航、工作区、样式与布局状态的卸载流程。
- Test Loader 升级至 0.3.11，修正 Stable 基线版本号校验，确保 0.3.369 等标准 SemVer 值可以通过校验。
- 将 Loader 源码、安装 JSON、版本号、SHA-256 与 UTF-8 字节数绑定到同一不可变提交；旧版 0.3.10 文件保持原样。

## 升级提示

- 从 Test Loader 0.3.9 或 0.3.10 升级时，先导入并启用 `loader/TLE-Remote-Loader-Test-0.3.11.json`，确认旧 Test Loader 已停用；不要同时运行两个 Test Loader。
- 新 Loader 接管后，再检查并安装 Test Core 0.3.411。ST 与 TT 使用同一份 Test 清单。

## 发布边界

- Test Core：0.3.411
- Test Loader：0.3.11
- Stable Core：0.3.369（不变）
- Stable Loader：0.3.9（不变）
- Permanent Bootstrap：1.0.6（不变）
