# v0.3.359

- HD Avatar Engine：普通 DOM 变更改为增量处理，只处理新增或发生属性变化的头像节点；首次启动仍执行完整扫描。
- 减少单张头像变化导致的全页面头像选择器扫描，保留桃 mini URL 兼容、AvatarDeblur 兼容、临时身份头像排除、TT 原生头像处理绕过、失败回退与卸载恢复。
- 新增回归测试，验证新增头像可正常加载，且增量插入不会再次触发 document-wide avatar querySelectorAll。
- 本版本为 Test 通道候选；Stable Core v0.3.351、Stable Loader 0.3.7、Test Loader 0.3.8 与 Bootstrap 1.0.6 不变。
