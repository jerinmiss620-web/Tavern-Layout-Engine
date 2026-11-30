# TLE Test Core v0.3.323

## 验收重点：记录详情页导航与开场白

- 记录详情头像统一为严格的 **宽 2 : 高 3**，而不是旧版的 3:4；只作用于 TLE 记录展示头像。
- 点击记录详情的角色名称时，先核对目标角色，再调用 SillyTavern/TauriTavern 原生的 `select_selected_character(index, { switchMenu: true })` 打开角色编辑面板；不能把选择角色后出现的最近聊天当成导航完成。
- 开场白每条仍用只读的 `textarea.text_pole` 展示；逐条“跳转”进入原生编辑器；不在记录预览内编辑角色卡。
- 开场白弹窗移除大叉号，底部使用继承酒馆主题的 `button.menu_button`“取消”。
- 移动端取消开场白与跳转按钮的缩小字号，改为 1em，并提高触控区最小高度。
- Gallery Home 远程模块版本：**1.1.3**；Test Manifest 在 `modules/test.json` 中独立发布。Core v0.3.323 内嵌同源功能作为远程模块离线回退。

## 让测试版本可验收

- 测试 Core 从 **v0.3.322** 提升为 **v0.3.323**，使 **Test Loader 0.3.8** 显示实际新版本并弹出正常的版本升级确认。
- 用户在“版本与更新”看到 **v0.3.323** 才算已安装本轮可验收的 Core，不再把“模块已经更新”和“Core 仍然是 0.3.322”混淆。
- 保持 Stable Core v0.3.314、Stable Loader 0.3.6、Bootstrap 1.0.6 原样，不合并旧测试分支到 main。

## 说明

- CI 自动化通过不代表 ST/TT 实机导航已验收。测试必须确认进入目标角色的原生编辑页面，不能仅验证 `selectCharacterById` 是否被调用。
