# v0.3.375

修复整理侠工作区入口点击无响应，并交付模块化工作区 Test 候选。

- Core 在 window capture 阶段优先处理整理侠 Drawer Toggle 与标题点击，避免宿主祖先捕获处理器提前吞掉入口事件。
- 保留原生 Drawer 外壳；organizer、organizer.resources 与 organizer.content 继续独立维护。
- 浏览器回归覆盖工作区打开、资源与查找替换页签、内容扫描与预览、分组操作、响应式布局、初始化错误提示及重试。
- 不修改 Stable Core、Stable Loader、Test Loader 或 Permanent Bootstrap 1.0.6。
