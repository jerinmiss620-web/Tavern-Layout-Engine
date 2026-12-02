# v0.3.360

- Core Chat Shortcut：优化 body MutationObserver 回调，直接遍历 MutationRecord 的 addedNodes/removedNodes，移除临时数组分配与每次回调重复创建的筛选函数。
- 保留原生抽屉、弹窗、#form_sheld、#chat 与 TLE 自有界面的原有判断顺序和识别范围；observer 仍监听 body 子树的 childList、class/style/hidden/aria-hidden 变化，不缩减外部全屏界面检测覆盖。
- 延续 v0.3.359 的 HD Avatar 增量处理与 avatar.hd@1.0.1。
- Stable Core v0.3.351、Stable Loader 0.3.7、Test Loader 0.3.8、Bootstrap 1.0.6 不变。
