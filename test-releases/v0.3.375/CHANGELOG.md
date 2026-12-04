# v0.3.375

# Test Core v0.3.375

本次为整理侠工作区模块化与入口修复的 Test 验收候选版本。

## 变更

- 修复整理侠抽屉入口的点击事件被宿主容器提前拦截、导致 ST/TT 无法打开工作区的问题。
- 将整理侠三栏资源工作区、页签切换、分组交互及其响应式样式集中交由 `organizer.resources@1.3.1` 管理。
- 由 `organizer@1.0.0` 父模块协调 `organizer.resources` 与 `organizer.content` 的启动、生命周期和清理。
- 保留 Core 的原生抽屉外壳、宿主适配和兼容回退，不改变永久安装入口。

## 自动化验收

- Organizer 抽屉真实点击与宿主捕获顺序。
- 资源、聊天文件、查找替换页签切换。
- 内容扫描、提取预览与分组管理。
- 移动端/桌面端响应式布局。
- 工作区初始化失败后的错误展示、重试与恢复。
- 完整源码回归、远程模块清单、Test/Stable 发布清单及下载字节校验。

## 验收边界

这是 Test 通道候选版本，不是 Stable 发布。请分别在 SillyTavern（ST）与 TavernAI（TT）验证整理侠入口、工作区与资源操作。Stable Core、Stable Loader、Test Loader 和 Permanent Bootstrap 1.0.6 均不在本次更新范围内。
