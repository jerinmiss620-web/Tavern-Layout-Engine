# TLE Test Core v0.3.330

## 记录详情角色编辑跳转修复

- 补齐 Gallery Home 打开目标角色编辑表单前的原生外层角色管理抽屉展开步骤
- 复用 `.drawer-toggle` 原生事件；抽屉已打开时不重复切换
- 等待 `openDrawer`、计算样式和可视矩形确认抽屉真实可见
- 最终成功条件同时校验目标角色、`character_edit`、编辑表单可见性和名称
- Gallery Home 独立模块升级至 v1.1.14
- Core 内置 Gallery 回退同步至同一修复，并与 Core 版本号一致

## 版本边界

- Test Core：**v0.3.330**
- Gallery Home：**v1.1.14**
- Test Loader：**v0.3.8**（不变）
- Stable Core、Stable Loader、Bootstrap：不修改
