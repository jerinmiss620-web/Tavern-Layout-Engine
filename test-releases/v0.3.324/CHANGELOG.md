# TLE Test Core v0.3.324

## 记录详情页导航与开场白按钮回归修正

- 修复角色编辑跳转的过早判定：调用原生编辑入口后，等待原生编辑面板显示且角色名称字段匹配目标角色，再判定成功。
- 优先使用 `/script.js` 导出的原生角色列表和 `selectCharacterById`，避免角色索引来源不一致。
- 导航失败时把可识别的具体原因显示在提示中，不再只显示笼统错误。
- 移除移动端开场白入口、开场白跳转及取消按钮的强制 36px 最小高度；保留 1em 字号，让酒馆原生按钮尺寸和主题样式自然接管。
- Gallery Home 远程模块升级为 **v1.1.8**，Core 内嵌 Gallery fallback 与权威开发源码同步。

## Gallery Home v1.1.8 · 角色编辑导航

- 不再模拟点击 `#rm_button_selected_ch`，避免第二条 DOM 点击事件路径。
- 通过 `/script.js` 导出的 `selectCharacterById` 切换目标角色，再直接调用 `select_selected_character` 打开原生编辑器。
- 角色索引在异步切换后按 avatar 重新解析，并等待编辑面板和目标名称字段就绪。
- 自动化回归改为模拟原生模块导出函数，并确认导航不会触发原生标题按钮的 click 事件。

## 版本边界

- Test Loader：**0.3.8**，无需重新导入。
- Test Core：**0.3.324**。
- Gallery Home：**1.1.8**。
- 正式通道、Stable Loader 与 Bootstrap 均不在本轮改动范围内。

## 验收说明

CI 通过只代表代码与自动化契约通过。角色编辑界面必须在 ST/TT 实机确认：点击角色名后，确实显示目标角色的原生编辑面板，而不是最近聊天。
