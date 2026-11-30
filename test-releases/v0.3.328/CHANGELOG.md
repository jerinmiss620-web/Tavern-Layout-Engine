# TLE Test Core v0.3.328

## 角色编辑跳转改为独立按钮

- 记录详情页角色名恢复为纯文本，不再承担跳转。
- 在名字旁边增加紧凑的「···」按钮，作为唯一的角色编辑跳转入口。
- 按钮复用已验证的角色选择 API，再触发酒馆原生 `#rm_button_selected_ch` 事件处理器。
- 增加目标角色、编辑面板类型和名称字段的就绪校验。
- 不再通过点击角色名或直接调用编辑函数导航。

## 版本

- Test Core：**v0.3.328**
- Gallery Home：**v1.1.10**
- Test Loader：**v0.3.8**（不变）

Stable Core、Stable Loader 与 Bootstrap 均未修改。
