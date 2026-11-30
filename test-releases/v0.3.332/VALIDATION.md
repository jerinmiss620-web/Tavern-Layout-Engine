# TLE Test Core v0.3.332 · 验收说明

## 版本确认

在 TLE 引擎面板「首页 · 记录预览」后查看 Gallery Home 版本。
在「引擎体检仪」中查看「模块内部版本与状态（只读）」：所有独立模块和子模块均应显示各自内部版本；列表按模块清单顺序排列。

当前 Test 模块版本基线：

| 模块 | 内部版本 |
|---|---:|
| HD Avatar Engine | 1.0.0 |
| Core Services Smoke Test | 1.0.1 |
| Session Parent / Page Registry | 1.0.0 |
| Session Companion | 1.0.2 |
| Session Floor | 1.0.0 |
| Session Mask | 1.0.0 |
| Organizer Content | 1.0.0 |
| Gallery Home | 1.1.16 |
| Chat Fade Engine | 1.0.0 |
| Chat Scroll Bottom | 1.0.0 |

## 角色编辑跳转

1. 从首页「记录预览」进入一个角色的「记录详情」。
2. 选择一个不是当前角色的目标角色，点击名字旁边的「···」。
3. 目标聊天加载期间，不应看到默认角色管理列表，也不应先显示「最近聊天」页面。
4. 原生编辑表单填充完成后，应直接显示目标角色的编辑界面。
5. 核对编辑表单名称与记录详情中的目标角色一致。

## 必测状态

- 抽屉原本关闭。
- 抽屉原本已打开。
- 当前角色与目标角色不同。
- 目标角色已经是当前角色。
- 从群组状态切换到目标角色。
- ST 1.19.0 与 TT 2.4.0 分别测试。

本次隐藏的是过渡期间的默认管理面板；最终编辑界面仍由酒馆原生按钮及原生角色选择 API 提供。TT 2.5 暂不纳入本轮验收。

## 版本边界

- Test Core：`0.3.332`
- Gallery Home：`1.1.16`
- Test Loader：`0.3.8`（不变）
- Stable Core、Stable Loader、Bootstrap：不修改
