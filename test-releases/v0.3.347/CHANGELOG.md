# v0.3.347

- 修复打码侠页面空白：打码侠直接使用 Session Page Registry 提供的 `session.mask` 容器，并从父级会话面板查询页面与控件；不再创建会被注册表隐藏的内层 `mask` 页面。
- 将 Test-only Session Mask 1.0.1 移至 `modules/candidates/session-mask.js`；Stable v2 继续使用 `modules/src/session-mask.js` 的 1.0.0 不可变源码 pin。
- 同步修正会话侠打码侠页面的 PC / 手机高度选择器，统一使用 `session.mask` 页面 ID。
- Session Mask 升级至 `1.0.1`；通过真实 Session Page Registry 集成测试覆盖页面挂载、激活、隐藏和卸载。
- Session Shortcuts 升级至 `2.4.2`；修复自定义快捷入口折叠标题栏只显示向下图标的问题，展开时正确切换为向上图标。
- 「聊天界面功能」改为酒馆原生折叠标题栏，默认展开；「引擎体检仪」独立折叠，诊断与宿主环境信息全部收纳其中。
- 模块内部版本移入「版本与更新」的第二层折叠区域，默认收起；采用 12px 紧凑排版和易读的功能名称，不再占用诊断区常驻空间。
- 移除「首页 · 记录预览」旁重复的版本标记；Gallery Home 版本统一在模块内部版本列表查看。
- Test Loader 0.3.8、Stable Core v0.3.315、Stable Loader 0.3.7 与 Bootstrap 1.0.6 均不修改。
