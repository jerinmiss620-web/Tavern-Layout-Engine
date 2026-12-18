# v0.3.491

# TLE Test Core v0.3.491 — 预设推理格式启动同步与一键配置保存

## 用户可见更新
- 启动时，如果当前预设已有绑定的推理格式，会自动应用，不再需要先切换到其他预设再切回来。
- 手动切换预设时，仍按目标预设的独立绑定自动应用推理格式；没有绑定的预设不会擅自覆盖当前格式。
- 在预设管理中为当前预设更改推理格式绑定，或新建并绑定推理格式时，会立即切换到新格式；编辑其他预设不会改变当前全局格式。
- 预设方案管理中的「保存当前配置为方案」会一次保存当前实际应用的推理格式和当前条目启用状态，并将两者绑定到当前预设。
- 一键保存采用成组写入；任一项保存失败时会回滚另一项，避免出现只保存一半的配置。

## 保持不变
- 推理格式仍按预设独立绑定；条目方案仍只保存可切换条目的标识与启用状态。
- 单独新建、切换或绑定推理格式，以及单独应用、覆盖、重命名和删除条目方案的原有入口保留。
- 不增加后台轮询或持续检测；自动同步仅在预设绑定服务启动和预设切换时执行。
- 不修改 Stable Core、Stable Loader 或永久入口 Bootstrap 1.0.6。

本次仅发布 Test 候选，待 ST Windows、ST iPhone、TT iPhone 实机验收后再决定是否晋升 Stable。

## Verification
- Preset Companion focused UI regression: 1 test passed, 0 failed; package build passed at 58,404 bytes.
- Core preset/resource-catalog regression: 9 tests passed, 0 failed, including initial binding activation, immediate current-preset apply, paired save and rollback.
- All affected runtime package scopes passed; Core API v3 classic-script artifact verification passed.
- Full repository regression suite passed. Stable manifests and Stable artifacts were not changed.
