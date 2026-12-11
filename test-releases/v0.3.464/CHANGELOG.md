# v0.3.464

# TLE Test Core 0.3.464

- Information Station 升级至 1.0.27：缓存未变化的 UI Info 快照，避免布局刷新重复执行所有 provider 的同步读取。
- 收窄原生状态变化监听，避免普通 TLE 面板及通用 Drawer 的无关 DOM 变化触发信息站刷新。
- 信息站不是当前活动导航表面时，不再安排数据刷新帧；待执行帧会再次核对可见状态。
- 保留现有信息项、跳转、快切、流式开关和面板行为。
- Test Loader 保持 0.3.14；Stable Core 0.3.369、Stable Loader 0.3.9 与 Permanent Bootstrap 1.0.6 不变。

本候选用于验证信息站日常运行性能。自动化测试通过不代表实机性能收益已确认，仍需在 ST / TT 上按相同场景复测。
