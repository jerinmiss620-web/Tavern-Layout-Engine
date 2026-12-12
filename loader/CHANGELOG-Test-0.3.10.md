# Test Loader 0.3.10

- Loader 显式停止时销毁其管理的 Core 实例，触发所有功能包 teardown，恢复酒馆原始布局与原生导航。
- 新增 `stopRuntime()`，可从 TLE 控制中心停止 Test Core 并恢复原始布局。
- 区分主动停止、Loader 替换与页面刷新：主动停止关闭自动恢复；替换和刷新保留自动恢复授权。
- 记录并接管当前 Test 基线版本，避免更新 Loader 后无法清理旧 Test Core。
