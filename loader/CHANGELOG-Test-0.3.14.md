# Test Loader 0.3.14

## 用户可见更新

- 不再无条件等待 900 ms；没有 Stable 链冲突时，一次事件循环检查后直接恢复已验证缓存。
- 检测已运行的 Core、Permanent Bootstrap 1.0.6 和 Stable Loader 0.3.9，存在冲突时明确阻止 Test 自动恢复。
- 修正 Stable Loader 0.3.9 的兼容识别：使用其专属全局实例键和真实 API，不依赖不存在的 `channel` 属性。
- 保留手动停止、自动恢复授权、SHA-256 校验、LKG/Previous 回滚、静默启动和失败诊断。

## 工程边界

- 只更新独立 Test Loader；不修改 Stable Loader 0.3.9、Stable Core 0.3.369 或 Permanent Bootstrap 1.0.6。
- Test Core 0.3.463 与 11 个 Runtime 功能包字节保持不变。
- 测试时仍须先禁用 Permanent Bootstrap / Stable Loader，并完整刷新酒馆，再启用 Test Loader。
