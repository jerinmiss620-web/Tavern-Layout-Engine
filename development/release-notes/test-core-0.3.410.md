# TLE Test Core 0.3.410

## 恢复与修正

- 恢复正式版导航兼容层：层级修复、原生导航点击区域、侧栏文字颜色、结构修复和面板背景修复。
- 恢复整理侠分组管理模式：进入/退出管理、分组多选、单组重命名、批量删除分组。
- 恢复资源批量操作：全选当前筛选结果、清空选择、归入目标分组、移回未分组、批量删除。
- 保留自动分组、关键词规则、手动分组归属、分组导入和导出。
- 将真实导航按钮加入回归测试，验证控制中心与整理侠可反复打开、关闭和重新打开。
- 增加信息站在控制中心占用抽屉期间的可见性回归，以及 Core 销毁后的完整布局卸载检查。
- 将 Test Core 产物中的高清头像引擎纳入发布产物回归验证，保留桃mini 4.5.14 行为。

## 发布边界

- Test Core：0.3.410
- Navigation：1.0.14
- Organizer：1.0.14
- Information Station：1.0.9
- Stable 发布指针不变。
- Test Loader：0.3.10（主动停止时卸载 Core 并恢复原始布局）。
- Bootstrap 1.0.6 不变。

## 0.3.409 实机拒收后的追加修复

- 宿主直接关闭抽屉（class、hidden、inline display）时释放控制中心、整理侠的独占租约；下一次点击直接重新打开。
- 信息站在独占界面状态变化后重新计算显示状态，无需手动刷新。
- 控制中心恢复与 Stable Core 0.3.369 一致的 body-level 原生抽屉挂载：由 Core UI Root 的 `mountToBody()` 管理挂载与卸载，保留 Tavern 原生 `.drawer-content` 样式，不再套用卡片式外观。
- 控制中心回归测试覆盖正式版抽屉的 DOM 挂载位置、宽高、内边距、层级、打开/关闭/重新打开，以及宿主直接关闭抽屉后的租约释放。
- Organizer 回归测试连续执行三轮打开/关闭/重新打开，并确认每轮分组工具栏保持可见。
- Information Station 回归测试覆盖 Organizer / Engine Hub 占用抽屉期间、释放后及重复开关后的持续显示。
- Test Loader 0.3.10 提供「停止 Test 并恢复酒馆原始布局」接口；停止时销毁其管理的 Core，由 Core teardown 清理功能包、导航覆盖、控制中心和 UI Root。
- 0.3.409 的实机验收仅确认高清头像恢复；其余缺陷不能追认成 0.3.409 已修复。0.3.410 仍须在 ST/TT 实机验收，自动化 PASS 不等于实机 PASS。
- 本候选已通过 Core API v3 完整回归、受影响运行时包构建/测试及发布兼容性检查；Stable Core、Stable Loader 和 Bootstrap 1.0.6 不变。
## 发布授权

本次仅发布 Test Core 0.3.410 与 Test Loader 0.3.10；Stable、Stable Loader 及 Bootstrap 1.0.6 保持不变。
