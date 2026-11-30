# TLE Test Core v0.3.327

## Gallery Home · 角色编辑导航回归修复

- Gallery Home 升级为 **v1.1.9**。
- 不再从 Blob ESM 模块动态导入酒馆主入口 `/script.js`，避免重新进入此前出现过循环初始化错误的主模块图。
- 先通过 `SillyTavern.getContext().selectCharacterById()` 选中目标角色，再复用酒馆原生 `#rm_button_selected_ch` 点击处理器打开角色编辑器。
- 通过目标 avatar、当前角色、菜单类型、编辑面板可见性及名称字段共同确认跳转结果。
- 若失败，提示会显示失败阶段、当前角色索引、菜单状态、编辑区状态和当前名称，便于直接定位，不需要控制台。

## 自动化测试修正

- 不再用模拟的 `/script.js` 模块替代真实导航路径。
- 测试改为模拟 TauriTavern 2.5.0 原生当前角色按钮的处理逻辑，并验证 Gallery Home 确实调用该原生入口。
- 新增防回归断言：角色编辑导航不得动态导入 `/script.js`。

## 版本边界

- Test Core：**0.3.327**。
- Gallery Home：**1.1.9**。
- Test Loader：**0.3.8**，无需重新导入。
- Stable Core、Stable Loader、Bootstrap 和 Stable Manifest 均不修改。

## 验收说明

CI 通过只代表自动化契约通过。实机只需做一次针对性确认：在记录详情页点击角色名，必须打开目标角色的原生编辑面板。若失败，直接提供页面提示截图即可。
