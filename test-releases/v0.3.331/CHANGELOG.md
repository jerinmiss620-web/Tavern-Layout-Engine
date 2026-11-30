# TLE Test Core v0.3.331

## 记录详情角色编辑跳转顺序优化

- 将原生角色管理抽屉提前到角色切换之前展开
- 避免等待目标聊天加载完成后才打开抽屉，减少先展示「最近聊天」的中间步骤
- 保留 ST/TT 原生角色选择 API、原生编辑按钮及目标角色身份校验
- Gallery Home 独立模块升级至 v1.1.15
- Core 内置 Gallery 回退与独立模块同步

## 版本边界

- Test Core：**v0.3.331**
- Gallery Home：**v1.1.15**
- Test Loader：**v0.3.8**（不变）
- Stable Core、Stable Loader、Bootstrap：不修改
