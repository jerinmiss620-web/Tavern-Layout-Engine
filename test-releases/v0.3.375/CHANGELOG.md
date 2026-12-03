# v0.3.375

- Core 将可用的 Organizer Content API 作为可选能力传入 Organizer Resources；不再要求资源模块硬依赖内容模块。
- Organizer Content 未加载时，三栏资源整理与聊天文件管理仍可使用；仅禁用查找替换入口并给出说明。
- Organizer Resources v1.1.0 独立拥有三栏资源工作区、背景图片管理与角色聊天文件批量管理；分组与备份通过 Resource Catalog 服务。
- 增加回归测试，覆盖 Organizer Content 缺失时资源工作区仍能正常创建和清理。
- Test-only。Stable Core 0.3.369、Stable Loader 0.3.9、Test Loader 0.3.8、Permanent Bootstrap 1.0.6 保持不变。
