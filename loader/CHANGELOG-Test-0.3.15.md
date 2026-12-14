# Test Loader 0.3.15

## 目标

为个人 Test 通道解除 Stable 更新链对 Test Core 更新的阻塞，不再要求先手动清理 Bootstrap / Stable Loader。

## 变更

- Test 启动时主动调用 Bootstrap / Stable Loader 的销毁接口，并清理仍存活的非当前 Test Core。
- 移除“发现 Stable 全局对象就拒绝启动”的互斥策略。
- Stable 与 Test 自动恢复授权改用独立存储键；迁移时忽略 Stable 旧版共享键写入的 `false`，只要存在已校验的 Test 缓存即可恢复 Test 授权。
- Test 手动停止状态独立持久化，避免授权迁移破坏用户明确的手动停止操作。
- Test 每次 Loader 启动都检查远程 Test Core，不再使用 120 秒启动检查节流；未变化的 Core 不重复下载。
- 允许在没有匹配 LKG 的情况下继续 Test 更新；备份维护失败不再直接阻断更新，仍会尝试所有可用历史缓存。
- 启动失败、接管失败和远程检查失败提供可见诊断，不再静默结束。
- 保留 SHA-256、SRI、宿主引用、Core ready 与健康检查。

## 不变

- Stable Loader 2.0.5 不修改。
- Permanent Bootstrap 1.0.6 不修改。
- Stable Core 不修改。
