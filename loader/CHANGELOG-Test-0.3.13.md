# Test Loader 0.3.13

## 用户可见更新

- 移除每次自动恢复前固定等待 900 ms 的旧式启动延迟。
- Test Loader 会先检查是否存在已运行的 Core，以及 Permanent Bootstrap / Stable Loader 是否仍处于活动状态。
- 检测到 Stable 更新链仍在运行时，明确阻止 Test 自动恢复，避免 Stable / Test 同时争抢 Core 实例。
- 没有 Stable 链冲突时，只让出一次事件循环并复查活动实例，然后直接读取已验证的 Last Known Good 缓存。
- 保留手动停止、自动恢复授权、SHA-256 校验、LKG/Previous 回滚、静默启动和失败诊断。

## 工程边界

- 只更新独立 Test Loader；不修改 Stable Loader 0.3.9、Stable Core 0.3.369 或 Permanent Bootstrap 1.0.6。
- Test Core 0.3.463 与 11 个 Runtime 功能包字节保持不变。
- 测试时仍须先禁用 Permanent Bootstrap / Stable Loader，并完整刷新酒馆，再启用 Test Loader。

- Release checkpoint metadata follows the repository schema: PR references are stored as strings.


**Superseded:** 0.3.13 was not accepted for real-host use because Stable Loader 0.3.9 does not expose a `channel` field. Use Test Loader 0.3.14 instead.
