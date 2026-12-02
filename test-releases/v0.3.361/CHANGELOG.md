# v0.3.361

- Gallery Home：将原生设置弹窗观察器从 document.body 全子树监听收窄为 body 直接子节点 childList 监听。
- 移除每次 MutationObserver 回调对 record.target 的重复 inspect；首次初始化仍扫描已存在的 dialog.popup，新增节点仍检查自身及新插入包装容器内的 dialog.popup，移除节点仍执行弹窗清理。
- Gallery Home 独立 Test 模块升级至 1.1.21，Core fallback 与独立模块使用同一权威源码。
- 延续 v0.3.360 的 Core Chat Shortcut 回调优化，以及 v0.3.359 的 HD Avatar 增量处理。
- Stable Core v0.3.351、Stable Loader 0.3.7、Test Loader 0.3.8、Bootstrap 1.0.6 不变。
