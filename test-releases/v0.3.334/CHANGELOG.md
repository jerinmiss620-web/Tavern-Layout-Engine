# TLE Test Core v0.3.334

## 记录详情：描述弹窗编辑与原生收藏星标

- 移除角色名称旁的「···」编辑跳转入口；单纯查看资料不再切换当前角色或打开目标聊天
- 收藏状态改为角色名称前的酒馆原生金色星星（`fa-solid fa-star fav_on`）；未收藏角色不显示星星，也不显示收藏状态文字
- 描述放大图标绝对定位在原描述区域右上角，不增加按钮行，不改变记录详情现有三行布局
- 点击图标使用酒馆原生 `callGenericPopup` / `POPUP_TYPE.INPUT` 打开宽敞编辑弹窗，支持保存与取消
- 保存只更新头像标识对应角色的描述字段；V1 卡更新顶层 `description`，V2 卡更新 `data.description`
- 保存失败时阻止弹窗关闭并保留草稿；取消不写入
- 保留开场白列表中用户主动选择的「跳转」编辑动作；它与单纯查看角色描述分离
- Gallery Home 独立模块升级至 v1.1.18，Core 内置回退同步

## 版本边界

- Test Core：**v0.3.334**
- Gallery Home：**v1.1.18**
- Test Loader：**v0.3.8**（不变）
- Stable Core、Stable Loader、Bootstrap：不修改
