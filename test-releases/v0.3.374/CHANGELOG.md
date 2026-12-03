# v0.3.374

- 将三栏资源工作区迁移至独立模块 `organizer.resources` v1.1.0，Core 仅保留模块生命周期与抽屉入口桥接。
- 资源工作区通过 Resource Catalog 服务读取分类目录、分组状态和备份；分组读写、备份校验与回滚继续使用统一服务接口。
- Organizer Resources 声明对 Organizer Content 的模块依赖，并通过 Quick UI 服务使用原生主题控件与脚本导入能力。
- 资源、聊天文件、查找替换继续保持三个同级页面；保留原有三栏布局、分组管理、批量删除与保护逻辑。
- 为工作区迁移增加模块级生命周期测试，验证服务边界、页面创建和关闭清理。
- Test-only。Stable Core 0.3.369、Stable Loader 0.3.9、Test Loader 0.3.8、Permanent Bootstrap 1.0.6 保持不变。
