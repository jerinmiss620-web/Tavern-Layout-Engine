# v0.3.350

- 从最新 main 重新建立 Stable 发布候选，不合并历史 Test 整合分支的提交与多轮测试快照。
- 正式晋升独立模块 `session.shortcuts@2.4.2`：复用酒馆原生脚本管理、角色绑定世界书与动态顶栏图标，最多 4 个自定义入口，默认关闭。
- 将 `session.mask@1.0.1` 统一到唯一权威源码 `modules/src/session-mask.js`，不再从候选目录发布。
- Stable API v2 更新为 9 个生产模块；HD Avatar 与 Core Services Smoke 仍仅在 Test 通道。
- 引擎面板的新实例直接渲染原生折叠结构；旧面板只执行集中、幂等的兼容迁移。模块内部版本显示真实模块版本。
- 可选功能包使用独立卡片；侧栏信息站采用固定三列，当前角色世界书不支持的快切位置显示禁用图标。
- Stable Loader Runtime 0.3.7、Bootstrap 1.0.6 与 legacy `modules/stable.json` 不变。
- 自动化回归、远程不可变源码验证和下载字节更新链重放结果以根目录 `VALIDATION.md` 为准。
