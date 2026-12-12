# v0.3.443

# TLE Core 0.3.443

## 用户可见更新

- 修复整理侠世界书绑定扫描：当宿主角色列表使用懒加载数据时，支持通过 `unshallowCharacter` 或 `getOneCharacter(avatar)` 读取角色卡。
- 角色卡数据尚未真正加载时继续显示「待核对」，不把读取不到的数据误判为「未绑定」。

## 工程记录

- 仅调整 Core Resource Catalog 的角色卡加载与绑定扫描路径。
- 扫描仍按角色逐个执行，不增加常驻轮询，不改写酒馆原生世界书绑定。
- Organizer 专项测试覆盖 TT 风格的 `getOneCharacter` 回退路径。
- Stable Core、Stable Loader 与 Permanent Bootstrap 1.0.6 不变。
