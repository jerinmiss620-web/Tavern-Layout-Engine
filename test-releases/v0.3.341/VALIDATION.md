# Test v0.3.341 验证记录

## 自动化验证

- 完整 `npm test`：PASS。
- Core 构建与源码一致性：PASS。
- Stable 等价基线检查：PASS；未修改 Stable Core v0.3.315。
- Session Shortcuts 2.0.0 模块与 Core 集成专项测试：PASS。
- Test 频道不可变 Core、Loader 与模块源码哈希：PASS。
- PR 基线检查、Stable API v2 Manifest、远程模块与更新链回放：PASS。

## 发布边界

- Test Core：v0.3.341。
- Session Shortcuts：v2.0.0，独立顶层模块，功能总开关默认关闭。
- Test Loader：0.3.8，未修改。
- Stable Core：v0.3.315，未修改、未晋升。

## 尚未完成

- SillyTavern / TauriTavern 实机 UI 验收尚未执行。自动化通过不等于 iPhone、PC 实际交互已验收。
