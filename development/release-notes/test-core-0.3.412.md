# Test Core 0.3.412 — SUPERSEDED, DO NOT INSTALL

This candidate's immutable Navigation, Information Station and Organizer bundles contain internal `definition.version` values older than their package manifest versions. The Core loader rejects these required packages at startup. Do not install or use Test Core 0.3.412 for acceptance. Existing immutable artifacts remain untouched.

The corrected candidate is Test Core 0.3.413 with Navigation 1.0.16, Information Station 1.0.11 and Organizer 1.0.16. Test Loader remains 0.3.11.

---

# TLE Test Core v0.3.412

## 本轮修复

- 控制中心恢复为酒馆原生抽屉结构，与正式版 0.3.369 的展开方式和样式保持一致。
- 模块内部版本列表重新放回「版本与更新」抽屉。
- 「引擎状态」恢复为独立区域，暂停、恢复和紧急恢复按钮不再混在诊断设置里。
- 宿主环境信息重新归入「引擎体检仪」抽屉。
- 恢复控制中心底部作者署名。
- TLE 自有面板中的 `.menu_button` 文字保持单行显示，不改变按钮组原有换行方式，也不增加横向滚动。
- 补充控制中心、整理侠、信息站、全局搜索、快捷选择器、抽屉、弹窗及独立 TLE 按钮的回归测试。

## 升级提示

- Test Core 候选版本：0.3.412。
- Test Loader：0.3.11（不变）。
- SillyTavern 与 TavernAI 使用同一份 Test 更新清单。
- 本版本用于两端实机验收；尚未通过用户验收前，不提升为 Stable。

## 发布边界

- Stable Core：0.3.369（不变）
- Stable Loader：0.3.9（不变）
- Permanent Bootstrap：1.0.6（不变）
- 不覆盖任何既有 Test/Stable 不可变版本。

## Independent Runtime package versions

This candidate advances only the three changed feature packages, preserving immutable prior artifacts:
- Navigation 1.0.15 (previously 1.0.14)
- Information Station 1.0.10 (previously 1.0.9)
- Organizer 1.0.15 (previously 1.0.14)

Other Runtime package versions and Test Loader 0.3.11 remain unchanged. Organizer 1.0.15 contains the UI-parity source from PR #125; the separate Issue #130 theme-deletion fix is reserved for Organizer 1.0.16 after rebase.
