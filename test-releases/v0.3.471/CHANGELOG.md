# v0.3.471

# TLE Test Core v0.3.471

## 修复
- 修复外部全屏应用状态变化后，TLE 导航汉堡按钮与会话侠按钮可能继续受过期外部面标记抑制的问题。现有 body-level 状态监听现在覆盖 class、style、hidden、inert 与 aria-hidden 变化，并通过既有 requestAnimationFrame 合并刷新重新计算外部面状态。
- 未新增轮询、定时器、全局子树扫描或额外 MutationObserver；未改变按钮位置、样式、点击行为及外部全屏检测阈值。

## 验收说明
- 自动化回归覆盖外部固定根节点仍在 DOM、通过 body class 表示最小化/关闭后恢复状态的情形。
- 实际通讯侠组合仍需在 ST Windows 与 TT iPhone 分别验收；本版本不预先宣称第三方应用的具体 DOM 状态信号已被确认。
- Stable Core、Stable Loader 与 Permanent Bootstrap 1.0.6 均未修改。
