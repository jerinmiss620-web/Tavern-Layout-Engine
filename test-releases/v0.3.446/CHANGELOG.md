# v0.3.446

# TLE Core 0.3.446

## 用户可见更新

- 整理侠「背景图片」新增只读的「已绑定主题」虚拟分组，可按 Theme Manager Lite 中的主题名称筛选对应壁纸。
- 背景条目会显示绑定它的主题名称；同一张壁纸可以同时属于多个主题。
- 只读取 Theme Manager Lite 的全局变量 `squirrel_theme_bg_bindings`，不会修改来源脚本或其设置。
- 已不存在的旧文件名不会错误匹配；如果不同背景条目出现同名歧义，整理侠会跳过关联，不会猜测绑定到哪一个文件。
- 如果当前宿主没有提供全局变量读取接口，或绑定数据不可读取，普通背景管理仍可正常使用。

## 工程记录

- Host Adapter 新增只读的 Tavern Helper 全局变量读取能力，仅请求 `getVariables({ type: 'global' })`。
- Resource Catalog 负责读取并规范化主题壁纸绑定快照；Organizer 提供虚拟分组和每主题筛选。
- 绑定数据只在进入/刷新背景资源列表时读取，不进行高频轮询。
- 新增 ST / TT Host Adapter、Core Resource Catalog 和 Organizer 虚拟分组专项测试，覆盖缺少接口、旧文件名、重复文件名、多主题绑定和只读约束。
- 本候选包含 Core API v3 与 Organizer 1.0.32。Stable Core 0.3.369、Stable Loader 0.3.9、Test Loader 0.3.12、Permanent Bootstrap 1.0.6 不变。
