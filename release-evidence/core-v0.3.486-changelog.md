# TLE Core v0.3.486

- 修复 · Stable Runtime 清单不再通过不可可靠清理的 jsDelivr `@main` 分支别名获取。
- 修复 · Stable Runtime 清单改用每个 revision 对应的 SemVer `@latest` 传输标签。
- 优化 · 发布工作流为每个 feed revision 创建不可变 SemVer 标签，清理 `@latest` CDN 缓存，并验证 Cloudflare/jsDelivr、Fastly 与 GitHub Raw 三条线路的内容一致。
- 保持 · Runtime 功能包仍使用固定 Git commit 与 SHA-256 校验；Bootstrap 1.0.6 不变。
