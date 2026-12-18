# v0.3.522

# TLE Test Core v0.3.522

## 用户可见更新
- 引擎面板顶部分区标签复用「整理侠」同款按钮风格（`menu_button menu_button_icon`），完整继承当前 UI 主题的按钮样式，并在选中页签时高亮主题引用文字颜色（`--SmartThemeQuoteColor`）。
- 精简冗余折叠：将「聊天界面功能」「折叠侠设置」「版本与更新」以及「扩展脚本」中的「内置扩展模块 / 可选功能包」改为 `.standoutHeader` 常驻标题直接展开；保留「侧栏信息站设置」「兼容性修复」「模块内部版本」「引擎体检仪」4 个长列表或排错区为折叠状态。

## 技术说明
- 仅更新 Core（`runtime/core/engine-panel.js`），全部 14 个独立 Runtime API v3 功能包与可选包保持既有版本和 SHA-256 校验不变。
- Stable Core 0.3.516、Loader 与永久 Bootstrap 1.0.6 不变。
