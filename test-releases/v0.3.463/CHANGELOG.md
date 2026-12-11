# v0.3.463

# Test Core 0.3.463

本次针对 0.3.462 实机启动采样发现的主线程让出等待开销进行修正。

- 支持 `scheduler.yield()` 时优先使用浏览器调度器，让出主线程后优先恢复启动事务。
- 不支持或未提供有效调度 Promise 时，改用 `MessageChannel` 完成宏任务交接；仅在该能力不可用时保留 `setTimeout(0)` 兜底。
- 保留 32ms Test-only 分段预算、功能包原有初始化顺序、失败隔离、LKG 回滚和 Core Ready 屏障。
- 新增自动化覆盖，验证调度器路径、MessageChannel 兜底路径及端口清理。

本候选已通过受影响功能包测试、Core API v3 产物检查及完整自动化回归。现用于 ST Windows 与 TT iOS 的实机复测；当前尚无 0.3.463 实机数据，不预先宣称启动耗时或流畅度已改善。

Stable Core 0.3.369、Stable Loader 0.3.9、Test Loader 0.3.12、Permanent Bootstrap 1.0.6 均保持不变。
