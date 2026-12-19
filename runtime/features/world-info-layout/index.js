// TLE 世界书布局模块 · 改编自「小松鼠的世界书布局（纯净性能优化终版）」
// 功能：移动端 Select2 搜索恢复 + 全局世界书分离标签 + 移动端顶栏分行/防横向溢出 + PC单行/移动端2行条目与双抽屉
export function startWorldInfoLayout(host, signal) {
    'use strict';

    const doc = host?.document;
    const KEY = '__squirrelWorldBookLayout';
    const NS = '.squirrelWiLayout';
    const STYLE_ID = 'squirrel-worldbook-layout-css';

    if (!host || !doc?.head) throw new Error('世界书布局宿主尚未就绪。');
    if (signal?.aborted) throw new Error('世界书布局已停用。');
    if (host[KEY] || host.__squirrelWorldBookNativeV2 || host.__squirrelWorldBookNativeV3 || doc.getElementById(STYLE_ID)) {
        throw new Error('请先在酒馆助手中停用原「世界书布局」脚本，再启用 TLE 世界书布局。');
    }

    // =========================================================================
    // 1. 单一样式表：基础共用 | 全局标签 | 仅 PC (>=521px) | 仅移动端 (<=520px)
    // =========================================================================
    const cssText = `
/* ── 1. 基础共用：细滚动条 + 防幽灵溢出 + 顶栏基础 + 单行关键词 + 透明双抽屉 ── */
#WorldInfo::-webkit-scrollbar,
#WorldInfo *::-webkit-scrollbar {
  width: 4px !important;
  height: 4px !important;
  background: transparent !important;
}

/* 防止原生隐藏的 Select2 <select> 被任何规则撑宽导致隐形横向溢出 */
#WorldInfo select.select2-hidden-accessible {
  width: 1px !important;
  min-width: 0 !important;
  max-width: 1px !important;
  height: 1px !important;
  left: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
}

#WorldInfo .world_entry_form.squirrel-wi-header .inline-drawer-header,
#WorldInfo .world_entry_form.squirrel-wi-header .inline-drawer-header * {
  box-sizing: border-box !important;
}

#WorldInfo .world_entry_form.squirrel-wi-header .WIEntryTitleAndStatus {
  display: flex !important;
  flex-direction: row !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
}

#WorldInfo .world_entry_form.squirrel-wi-header .WIEntryTitleAndStatus > .flex-container.flex1 {
  flex: 1 1 0 !important;
  min-width: 0 !important;
}

#WorldInfo .world_entry_form.squirrel-wi-header .WIEntryTitleAndStatus textarea[name="comment"] {
  width: 100% !important;
  min-width: 0 !important;
  min-height: 28px !important;
  padding: 3px 7px !important;
}

#WorldInfo .world_entry_form.squirrel-wi-header select[name="entryStateSelector"] {
  flex: 0 0 auto !important;
  width: auto !important;
  min-width: 44px !important;
  padding: 2px 4px !important;
}

/* 非 @D 时彻底隐藏深度框，不留空白占位 */
#WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls > .world_entry_form_control:has(input[name="depth"]:disabled) {
  display: none !important;
}

/* 去掉数字框隐藏的上下微调箭头占位，确保数字严格居中不裁切 */
#WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls input[type="number"] {
  -moz-appearance: textfield;
  appearance: textfield;
  text-align: center !important;
}

#WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls input[type="number"]::-webkit-inner-spin-button,
#WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls input[type="number"]::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

#WorldInfo .squirrel-wi-actions-tray .menu_button {
  position: static !important;
  margin: 0 !important;
  flex: 0 0 auto !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
}

/* 正文区骨架 */
#WorldInfo .world_entry_edit.squirrel-wi-body {
  display: flex !important;
  flex-direction: column !important;
  gap: 8px !important;
  width: 100% !important;
  padding-top: 6px !important;
  box-sizing: border-box !important;
}

#WorldInfo .squirrel-wi-core {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

/* 主要关键字：单行直出「主要关键字 [ 输入框 ... ✨ ]」 */
#WorldInfo .squirrel-wi-core .world_entry_form_control.keyprimary {
  position: relative !important;
  display: flex !important;
  flex-direction: row !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  gap: 6px !important;
  width: 100% !important;
  margin: 0 !important;
}

#WorldInfo .squirrel-wi-core .keyprimary > small.textAlignCenter {
  flex: 0 0 auto !important;
  white-space: nowrap !important;
  text-align: left !important;
  margin: 0 !important;
  padding: 0 !important;
  font-size: 12px !important;
  opacity: 0.85;
}

#WorldInfo .squirrel-wi-core .keyprimary > textarea.keyprimarytextpole {
  flex: 1 1 0 !important;
  min-width: 0 !important;
  width: auto !important;
  height: auto !important;
  min-height: 28px !important;
  margin: 0 !important;
  padding: 4px 28px 4px 8px !important;
  line-height: 1.4 !important;
}

#WorldInfo .squirrel-wi-core .keyprimary > .select2-container {
  flex: 1 1 0 !important;
  min-width: 0 !important;
  width: auto !important;
  margin: 0 !important;
}

#WorldInfo .squirrel-wi-core .keyprimary > .select2-container .select2-selection {
  padding-right: 26px !important;
}

#WorldInfo .squirrel-wi-core .keyprimary > button.switch_input_type_icon {
  position: absolute !important;
  right: 5px !important;
  top: 50% !important;
  bottom: auto !important;
  transform: translateY(-50%) !important;
  margin: 0 !important;
  z-index: 2;
}

/* 精简正文栏 */
#WorldInfo .squirrel-wi-core div[name="contentAndCharFilterBlock"],
#WorldInfo .squirrel-wi-core div[name="contentAndCharFilterBlock"] > .world_entry_form_control {
  width: 100% !important;
  margin: 0 !important;
}

#WorldInfo .squirrel-wi-core div[name="contentAndCharFilterBlock"] label > small > span.justifySpaceBetween {
  display: flex !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 6px !important;
  margin-bottom: 4px !important;
}

#WorldInfo .squirrel-wi-core .world_entry_form_uid_value {
  opacity: 0.55;
  font-size: 11px;
}

#WorldInfo .squirrel-wi-core textarea[name="content"] {
  min-height: 165px;
  line-height: 1.5;
}

/* 底部双折叠抽屉：透明无底色，仅留边框 */
#WorldInfo .squirrel-wi-drawer {
  width: 100%;
  border: 1px solid var(--SmartThemeBorderColor, rgba(128, 128, 128, 0.28));
  border-radius: 8px;
  background: transparent !important;
  overflow: visible;
}

#WorldInfo .squirrel-wi-drawer > summary {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  cursor: pointer;
  user-select: none;
  font-size: 12.5px;
  font-weight: 600;
  background: transparent !important;
}

#WorldInfo .squirrel-wi-drawer > summary::-webkit-details-marker {
  display: none;
}

#WorldInfo .squirrel-wi-drawer-head {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

#WorldInfo .squirrel-wi-drawer-arrow {
  font-size: 11px;
  opacity: 0.7;
  transition: transform 0.16s ease;
}

#WorldInfo .squirrel-wi-drawer[open] > summary .squirrel-wi-drawer-arrow {
  transform: rotate(90deg);
}

#WorldInfo .squirrel-wi-drawer-sub {
  font-weight: 400;
  font-size: 11px;
  opacity: 0.6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

#WorldInfo .squirrel-wi-badge {
  display: none;
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 99px;
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, #4a90e2) 85%, transparent);
  color: #fff;
}

#WorldInfo .squirrel-wi-badge.has-value {
  display: inline-flex;
  align-items: center;
}

#WorldInfo .squirrel-wi-drawer-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 9px 10px 10px;
  border-top: 1px solid var(--SmartThemeBorderColor, rgba(128, 128, 128, 0.2));
  background: transparent !important;
}

#WorldInfo .squirrel-wi-section-title {
  font-size: 11px;
  font-weight: 600;
  opacity: 0.68;
  margin-bottom: -4px;
}

#WorldInfo .squirrel-wi-filter-row {
  display: flex;
  align-items: flex-end;
}

#WorldInfo .squirrel-wi-filter-row > .keysecondary {
  flex: 1 1 0;
  min-width: 0;
}

#WorldInfo .squirrel-wi-pro-select2 > div {
  min-width: 0 !important;
  width: 100% !important;
}

#WorldInfo .squirrel-wi-pro-select2 .select2-container {
  width: 100% !important;
}

#WorldInfo .squirrel-wi-drawer-body .world_entry_form_control,
#WorldInfo .squirrel-wi-drawer-body .flex2,
#WorldInfo .squirrel-wi-drawer-body .flex4 {
  min-width: 0 !important;
  margin: 0 !important;
}

#WorldInfo .squirrel-wi-drawer-body input[type="text"],
#WorldInfo .squirrel-wi-drawer-body input[type="number"],
#WorldInfo .squirrel-wi-drawer-body select:not(.select2-hidden-accessible) {
  width: 100% !important;
  box-sizing: border-box !important;
}

/* 抽屉内标签行与复选框：统一高度 + 清除主题偏移，严格垂直居中 */
#WorldInfo .squirrel-wi-grid-group .justifySpaceBetween,
#WorldInfo .squirrel-wi-pro-select2 .justifySpaceBetween {
  display: flex !important;
  align-items: center !important;
  min-height: clamp(24px, 1.8em, 28px);
  margin-bottom: 3px !important;
}

#WorldInfo .squirrel-wi-grid-group .justifySpaceBetween > small,
#WorldInfo .squirrel-wi-pro-select2 .justifySpaceBetween > small {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

#WorldInfo .squirrel-wi-drawer-body label.checkbox {
  display: flex !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  gap: 5px !important;
  margin: 0 !important;
  font-size: 12px !important;
}

#WorldInfo .squirrel-wi-drawer-body label.checkbox > span {
  flex: 1 1 0;
  min-width: 0;
  line-height: 1.3;
}

#WorldInfo .squirrel-wi-drawer-body label.checkbox_label {
  display: inline-flex !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  gap: 6px !important;
  margin: 0 !important;
  line-height: 1.2 !important;
}

#WorldInfo .squirrel-wi-drawer-body label.checkbox_label > span,
#WorldInfo .squirrel-wi-drawer-body label.checkbox_label small {
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px;
  line-height: 1.2 !important;
}

#WorldInfo .squirrel-wi-drawer-body label.checkbox input[type="checkbox"],
#WorldInfo .squirrel-wi-drawer-body label.checkbox_label input[type="checkbox"] {
  flex: 0 0 auto !important;
  margin: 0 !important;
  transform: none !important;
}

#WorldInfo .squirrel-wi-drawer-body .fa-circle-info {
  display: inline-flex;
  align-items: center;
  line-height: 1;
}

/* ── 2. 全局世界书分离标签（完整保留回退色） ────────────────────────────── */
#WIMultiSelector .squirrel-wi-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 4px;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  margin: 0 0 6px;
  padding: 0;
  box-sizing: border-box;
  list-style: none;
}

#WIMultiSelector .squirrel-wi-tags[hidden] {
  display: none !important;
}

#WIMultiSelector .squirrel-wi-tag {
  display: inline-flex;
  align-items: center;
  flex: 0 1 auto;
  min-width: 0;
  min-height: max(22px, 1.6em);
  max-width: 100%;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  line-height: 1.35;
  overflow: hidden;
  border: 1px solid var(--SmartThemeBorderColor);
  border-color: color-mix(in srgb, var(--SmartThemeQuoteColor) 35%, var(--SmartThemeBorderColor));
  border-radius: 6px;
  background: var(--SmartThemeBlurTintColor);
  background: color-mix(in srgb, var(--SmartThemeQuoteColor) 16%, var(--SmartThemeBlurTintColor));
  color: var(--SmartThemeBodyColor);
}

#WIMultiSelector .squirrel-wi-tag-name,
#WIMultiSelector .squirrel-wi-tag-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 0;
  margin: 0;
  border: 0 !important;
  border-radius: 0;
  background: transparent;
  color: inherit;
  box-shadow: none;
  font: inherit;
  line-height: inherit;
  cursor: pointer;
}

#WIMultiSelector .squirrel-wi-tag-name {
  flex: 0 1 auto;
  padding: 0 5px 0 2px;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: start;
}

#WIMultiSelector .squirrel-wi-tag-remove {
  flex: 0 0 auto;
  width: max(18px, 1.25em);
  height: max(20px, 1.4em);
  padding: 0;
  line-height: 1;
}

#WIMultiSelector .squirrel-wi-tag-name:hover,
#WIMultiSelector .squirrel-wi-tag-remove:hover {
  background-color: var(--SmartThemeBlurTintColor);
  background-color: color-mix(in srgb, var(--SmartThemeQuoteColor) 12%, transparent);
}

#WIMultiSelector .squirrel-wi-tag-name:focus-visible,
#WIMultiSelector .squirrel-wi-tag-remove:focus-visible {
  outline: 1px solid var(--SmartThemeQuoteColor);
  outline-offset: -1px;
}

#WIMultiSelector .squirrel-wi-tag button:disabled {
  opacity: 0.5;
  cursor: default;
}

#WIMultiSelector #world_info.squirrel-wi-separated + span.select2-container .select2-selection__rendered {
  display: none !important;
}

#WIMultiSelector #world_info.squirrel-wi-separated + span.select2-container .select2-search--inline {
  display: block;
  float: none;
  width: 100%;
}

#WIMultiSelector #world_info.squirrel-wi-separated + span.select2-container .select2-search__field {
  width: 100% !important;
  max-width: 100%;
  box-sizing: border-box;
}

/* ── 3. 仅 PC 端 (>= 521px)：严格单行顶栏 + 三按钮直接平铺 ──────────────── */
@media screen and (min-width: 521px) {
  #WorldInfo .world_entry_form.squirrel-wi-header .inline-drawer-header,
  #WorldInfo .world_entry_form.squirrel-wi-header .world_entry_thin_controls,
  #WorldInfo .world_entry_form.squirrel-wi-header .world_entry_thin_controls > .flex-container.wide100p {
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: nowrap !important;
    align-items: center !important;
    gap: 5px !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .world_entry_thin_controls,
  #WorldInfo .world_entry_form.squirrel-wi-header .world_entry_thin_controls > .flex-container.wide100p {
    flex: 1 1 0 !important;
    min-width: 0 !important;
    width: auto !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEntryTitleAndStatus {
    gap: 5px !important;
    flex: 1 1 120px !important;
    min-width: 90px !important;
    width: auto !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls {
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: nowrap !important;
    align-items: center !important;
    gap: 5px !important;
    flex: 0 1 auto !important;
    width: auto !important;
    min-width: 0 !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls > .world_entry_form_control {
    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    gap: 3px !important;
    margin: 0 !important;
    flex: 0 0 auto !important;
    width: auto !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls > div[name="PositionBlock"] {
    flex: 0 1 auto !important;
    min-width: 0 !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls select[name="position"] {
    width: auto !important;
    max-width: 175px !important;
    min-width: 0 !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls .WIEntryHeaderTitleMobile {
    display: none !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls input[type="number"] {
    width: 48px !important;
    min-width: 42px !important;
    padding: 2px 4px !important;
  }

  #WorldInfo .squirrel-wi-actions {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
  }

  #WorldInfo .squirrel-wi-more-btn {
    display: none !important;
  }

  #WorldInfo .squirrel-wi-actions-tray {
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: nowrap !important;
    align-items: center !important;
    gap: 3px !important;
  }

  #WorldInfo .squirrel-wi-filter-row { gap: 8px; }
  #WorldInfo .squirrel-wi-filter-row > .world_entry_form_control:first-child { flex: 0 0 112px; }
  #WorldInfo .squirrel-wi-grid-params { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
  #WorldInfo .squirrel-wi-grid-rec,
  #WorldInfo .squirrel-wi-grid-extra { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; }
  #WorldInfo .squirrel-wi-drawer-body label.checkbox { white-space: nowrap; }
  #WorldInfo .squirrel-wi-grid-group { display: grid; grid-template-columns: minmax(0, 2.4fr) minmax(0, 1fr); gap: 8px; }
  #WorldInfo .squirrel-wi-grid-rules { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  #WorldInfo .squirrel-wi-pro-select2 { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 10px !important; width: 100% !important; }
}

/* ── 4. 仅移动端 (<= 520px)：锁死横向晃动 + 顶栏分行 + 2 行条目 + 窄屏抽屉 ─ */
@media screen and (max-width: 520px) {
  /* 4.0 彻底锁死横向溢出与橡皮筋回弹 */
  #top-settings-holder #WI-SP-button #WorldInfo.drawer-content.openDrawer,
  body #WorldInfo {
    width: 100dvw !important;
    max-width: 100dvw !important;
    overflow-x: hidden !important;
    overscroll-behavior-x: none !important;
    touch-action: pan-y !important;
  }

  #WorldInfo,
  #WorldInfo * {
    box-sizing: border-box !important;
  }

  #WorldInfo .drag-handle {
    touch-action: none !important;
    margin-right: unset !important;
  }

  #world_popup {
    width: 100% !important;
    max-width: 100% !important;
    background: transparent !important;
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
  }

  #world_popup,
  #world_popup > .flex-container,
  #world_popup_entries_list,
  #WorldInfo .world_entry,
  #WorldInfo .world_entry_form > .inline-drawer,
  #WorldInfo .squirrel-wi-drawer {
    max-width: 100% !important;
    min-width: 0 !important;
  }

  #WorldInfo .world_entry > .world_entry_form {
    flex: 1 1 0 !important;
    min-width: 0 !important;
    max-width: 100% !important;
  }

  #WorldInfo .select2-container {
    max-width: 100% !important;
    min-width: 0 !important;
  }

  #WorldInfo .select2-container .selection,
  #WorldInfo .select2-container .select2-selection {
    max-width: 100% !important;
    overflow: hidden !important;
  }

  #WorldInfo .margin5 { margin: 0; }

  /* 4.1 书本栏：第 1 行「创建 + 或 + 自适应下拉框」，第 2 行「5 个书本按钮靠右对齐」 */
  #world_popup > .flex-container:has(#world_editor_select) {
    display: flex !important;
    flex-wrap: wrap !important;
    align-items: center !important;
    column-gap: 4px !important;
    row-gap: 0 !important;
    margin-bottom: 6px !important;
  }

  #world_popup > .flex-container:has(#world_editor_select)::after {
    content: "" !important;
    order: 1 !important;
    flex: 1 0 100% !important;
    height: 0 !important;
  }

  #world_popup #world_create_button,
  #world_popup #world_create_button + small {
    order: 0 !important;
    flex: 0 0 auto !important;
  }

  #world_popup #world_editor_select:not(.select2-hidden-accessible),
  #world_popup #world_editor_select + .select2-container {
    order: 0 !important;
    flex: 1 1 0 !important;
    min-width: 0 !important;
    width: auto !important;
    max-width: 100% !important;
  }

  #world_popup #world_import_button,
  #world_popup #world_popup_export,
  #world_popup #world_popup_name_button,
  #world_popup #world_duplicate,
  #world_popup #world_popup_delete {
    order: 2 !important;
    margin-top: 6px !important;
  }

  #world_popup #world_import_button {
    margin-left: auto !important;
  }

  /* 4.2 条目工具栏：第 1 行「5 按钮 + 搜索撑满右侧」，第 2 行保持原生顺序「排序 + 刷新 + 右对齐页码」 */
  #world_popup > .flex-container:has(#world_info_search) {
    display: flex !important;
    flex-wrap: wrap !important;
    align-items: center !important;
    column-gap: 4px !important;
    row-gap: 0 !important;
  }

  #world_popup > .flex-container:has(#world_info_search)::after {
    content: "" !important;
    order: 1 !important;
    flex: 1 0 100% !important;
    height: 0 !important;
  }

  #world_popup #world_info_search {
    order: 0 !important;
    flex: 1 1 0 !important;
    min-width: 72px !important;
    width: auto !important;
    margin: 0 !important;
  }

  #world_popup #world_info_sort_order {
    order: 2 !important;
    flex: 0 1 auto !important;
    width: auto !important;
    max-width: 108px !important;
    min-width: 0 !important;
    margin: 6px 0 0 0 !important;
    font-size: 11.5px !important;
  }

  #world_popup #world_refresh {
    order: 2 !important;
    flex: 0 0 auto !important;
    margin: 6px 0 0 0 !important;
  }

  #world_popup #world_info_pagination {
    order: 2 !important;
    flex: 1 1 auto !important;
    width: auto !important;
    min-width: 0 !important;
    overflow: hidden !important;
    margin: 6px 0 0 0 !important;
  }

  #world_popup #world_info_pagination .paginationjs {
    display: flex !important;
    flex-wrap: nowrap !important;
    align-items: center !important;
    justify-content: flex-end !important;
    gap: 3px !important;
    width: 100% !important;
  }

  #world_popup #world_info_pagination .paginationjs-nav {
    font-size: 11px !important;
    white-space: nowrap !important;
    margin: 0 !important;
  }

  /* 移动端隐藏首尾页 « »，确保第 2 行不挤换行 */
  #world_popup #world_info_pagination .paginationjs-first,
  #world_popup #world_info_pagination .paginationjs-last {
    display: none !important;
  }

  #world_popup #world_info_pagination .J-paginationjs-size-select {
    font-size: 11.5px !important;
    max-width: 86px !important;
  }

  .world_entry .inline-drawer-content { padding: 0 !important; }

  #WI-SP-button #WorldInfo .alignitemscenter,
  #WI-SP-button #WorldInfo .alignItemsCenter { padding: 0 1px 0 2px !important; }

  .world_entry .world_entry_form div[name="entryKillSwitch"]::before { font-size: 18px !important; }

  #top-settings-holder #WI-SP-button #world_popup .world_entry .inline-drawer-icon.fa-circle-chevron-up,
  #top-settings-holder #WI-SP-button #world_popup .world_entry .inline-drawer-icon.fa-circle-chevron-down {
    max-width: 24px !important;
    max-height: 24px !important;
    margin: 0 !important;
    transform: unset !important;
  }

  .text_pole.keysecondarytextpole.mobile { height: auto !important; }

  /* 4.3 移动端条目顶栏 2 行 */
  #WorldInfo .world_entry_form.squirrel-wi-header .inline-drawer-header {
    position: relative;
    width: 100% !important;
    max-width: 100% !important;
    margin: 3px auto !important;
    padding: 4px 2px !important;
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: wrap !important;
    align-items: center !important;
    gap: 4px !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .world_entry_thin_controls,
  #WorldInfo .world_entry_form.squirrel-wi-header .world_entry_thin_controls > .flex-container.wide100p {
    display: contents !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .drag-handle,
  #WorldInfo .world_entry_form.squirrel-wi-header .inline-drawer-toggle,
  #WorldInfo .world_entry_form.squirrel-wi-header .killSwitch {
    order: 0;
    flex: 0 0 auto !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEntryTitleAndStatus {
    order: 0;
    flex: 1 1 0 !important;
    min-width: 110px !important;
    gap: 4px !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEntryTitleAndStatus textarea[name="comment"] {
    font-size: 13px !important;
  }

  /* 第 1 行最右侧 ⋮ 按钮 + 无额外装饰的向左展开操作条 */
  #WorldInfo .squirrel-wi-actions {
    order: 1;
    position: relative;
    flex: 0 0 auto !important;
    display: inline-flex;
    align-items: center;
    z-index: 15;
  }

  #WorldInfo .squirrel-wi-more-btn {
    width: 24px;
    height: 28px;
    display: inline-flex !important;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    cursor: pointer;
    opacity: 0.78;
    font-size: 14px;
    transition: background-color 0.15s ease, opacity 0.15s ease;
  }

  #WorldInfo .squirrel-wi-actions.is-open .squirrel-wi-more-btn {
    opacity: 1;
    background: color-mix(in srgb, var(--SmartThemeQuoteColor, #4a90e2) 18%, transparent);
  }

  #WorldInfo .squirrel-wi-actions-tray {
    position: absolute;
    right: calc(100% + 4px);
    top: 50%;
    transform: translate(8px, -50%) scale(0.94);
    transform-origin: right center;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    align-items: center;
    gap: 4px;
    background: var(--SmartThemeBlurTintColor);
    transition: opacity 0.15s ease, transform 0.15s ease, visibility 0.15s;
    z-index: 20;
  }

  #WorldInfo .squirrel-wi-actions.is-open .squirrel-wi-actions-tray {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translate(0, -50%) scale(1);
  }

  #WorldInfo .squirrel-wi-actions-tray .menu_button {
    width: 26px !important;
    height: 26px !important;
    min-width: 26px !important;
    padding: 0 !important;
    font-size: 13px !important;
  }

  #WorldInfo .squirrel-wi-actions-tray .delete_entry_button {
    color: color-mix(in srgb, #e05a5a 85%, currentColor) !important;
  }

  /* 第 2 行：位置下拉与(深度/顺序/触发%)舒展平铺 */
  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls {
    order: 2;
    flex: 1 0 100% !important;
    width: 100% !important;
    display: flex !important;
    flex-wrap: nowrap !important;
    align-items: flex-end !important;
    gap: 5px !important;
    padding-top: 2px !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls > div[name="PositionBlock"] {
    flex: 1.8 1 135px !important;
    min-width: 120px !important;
    margin: 0 !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls select[name="position"] {
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    height: 28px !important;
    font-size: 12px !important;
    padding: 2px 6px !important;
    text-overflow: ellipsis;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls > .world_entry_form_control:not([name="PositionBlock"]) {
    flex: 1 1 48px !important;
    min-width: 44px !important;
    max-width: 72px !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 1px !important;
    margin: 0 !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls .WIEntryHeaderTitleMobile {
    display: block !important;
    font-size: 10px !important;
    line-height: 1.15 !important;
    text-align: center !important;
    opacity: 0.72;
    white-space: nowrap;
    margin: 0 !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls > div[name="PositionBlock"] .WIEntryHeaderTitleMobile {
    display: none !important;
  }

  #WorldInfo .world_entry_form.squirrel-wi-header .WIEnteryHeaderControls input[type="number"] {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    height: 28px !important;
    font-size: 12px !important;
    padding: 2px 4px !important;
    margin: 0 !important;
  }

  /* 4.4 移动端抽屉栅格 */
  #WorldInfo .squirrel-wi-drawer-sub { display: none; }
  #WorldInfo .squirrel-wi-filter-row { gap: 6px; }
  #WorldInfo .squirrel-wi-filter-row > .world_entry_form_control:first-child { flex: 0 0 88px; }
  #WorldInfo .squirrel-wi-grid-params { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 8px; }
  #WorldInfo .squirrel-wi-grid-rec { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); gap: 6px 8px; align-items: center; }
  #WorldInfo .squirrel-wi-grid-extra { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 8px; align-items: center; }
  #WorldInfo .squirrel-wi-drawer-body label.checkbox { white-space: normal; }
  #WorldInfo .squirrel-wi-grid-group { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 6px; }
  #WorldInfo .squirrel-wi-grid-rules { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 8px; }
  #WorldInfo .squirrel-wi-pro-select2 { display: grid !important; grid-template-columns: 1fr !important; gap: 8px !important; width: 100% !important; }
  #WorldInfo .squirrel-wi-drawer-body label.checkbox_label[for="__invisible"] { display: none !important; }
  #WorldInfo .squirrel-wi-drawer-body input[type="text"],
  #WorldInfo .squirrel-wi-drawer-body input[type="number"],
  #WorldInfo .squirrel-wi-drawer-body select:not(.select2-hidden-accessible) { font-size: 12px !important; }
}
`;

    const styleEl = doc.createElement('style');
    styleEl.id = STYLE_ID;
    styleEl.textContent = cssText;
    doc.head.appendChild(styleEl);

    // =========================================================================
    // 2. 状态表与公共辅助
    // =========================================================================
    const ownedSelect2 = new Map();
    const tagBars = new Map();
    const enhancedHeaders = new Map();
    const enhancedBodies = new Map();
    let entryObserver = null;
    let drawerOpenObserver = null;
    let observedRoot = null;
    let openedActions = null;
    let bootTimers = [];
    let stopped = false;

    function openWorldBookByName(bookName, jq) {
        const editor = doc.getElementById('world_editor_select');
        if (!editor || editor.disabled) return;
        const target = Array.from(editor.options).find(item => item.value !== '' && item.text === bookName);
        if (!target || target.disabled || (target.parentElement?.tagName === 'OPTGROUP' && target.parentElement.disabled)) return;
        if (editor.value !== target.value) jq(editor).val(target.value).trigger('change');
    }

    function closeActionTray() {
        if (!openedActions) return;
        openedActions.classList.remove('is-open');
        openedActions = null;
    }

    function moveNode(node, target, restores) {
        if (!node || !target) return;
        restores.push({ node, parent: node.parentNode, next: node.nextSibling });
        target.appendChild(node);
    }

    function hideShell(node, hiddenList) {
        if (!node) return;
        hiddenList.push({ node, prevDisplay: node.style.display });
        node.style.display = 'none';
    }

    function restoreNodes(restores, hiddenList = []) {
        for (let i = restores.length - 1; i >= 0; i--) {
            const { node, parent, next } = restores[i];
            if (parent) parent.insertBefore(node, next && next.parentNode === parent ? next : null);
        }
        for (const { node, prevDisplay } of hiddenList) {
            node.style.display = prevDisplay;
        }
    }

    function setBadgeCount(badge, count) {
        badge.textContent = count ? `${count} 项生效` : '';
        badge.classList.toggle('has-value', count > 0);
    }

    // =========================================================================
    // 3. 移动端 Select2 搜索恢复 + 全局世界书分离标签栏
    // =========================================================================
    function attachTagBar(select, jq) {
        const field = jq(select);
        const instance = field.data('select2');
        if (!instance || !select.multiple || tagBars.has(select)) return;

        const bar = doc.createElement('ul');
        bar.className = 'squirrel-wi-tags';
        bar.setAttribute('aria-label', '已启用的全局世界书');
        bar.hidden = true;
        select.before(bar);

        const addedClass = !select.classList.contains('squirrel-wi-separated');
        select.classList.add('squirrel-wi-separated');

        let signature = '';
        let queued = false;
        let destroyed = false;
        let holdingClear = false;
        let clearReleaseTimer;

        const isOptDisabled = opt => select.disabled || opt.disabled || (opt.parentElement?.tagName === 'OPTGROUP' && opt.parentElement.disabled);

        function render() {
            if (destroyed || stopped || holdingClear) return;
            field.next('span.select2-container').find('.select2-search__field').attr('placeholder', '搜索并添加全局世界书…');
            const selected = Array.from(select.selectedOptions).filter(opt => opt.value !== '');
            const next = JSON.stringify([select.disabled, selected.map(opt => [opt.value, opt.text, isOptDisabled(opt)])]);
            if (next === signature) return;
            signature = next;

            const frag = doc.createDocumentFragment();
            for (const opt of selected) {
                const tag = doc.createElement('li');
                tag.className = 'squirrel-wi-tag';

                const remove = doc.createElement('button');
                remove.type = 'button';
                remove.className = 'squirrel-wi-tag-remove';
                remove.textContent = '×';
                remove.disabled = isOptDisabled(opt);
                remove.title = '仅取消全局启用，不删除世界书';
                remove.setAttribute('aria-label', `从全局世界书移除 ${opt.text}`);
                remove.addEventListener('click', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!select.contains(opt) || isOptDisabled(opt)) return;
                    opt.selected = false;
                    field.trigger('change');
                });

                const name = doc.createElement('button');
                name.type = 'button';
                name.className = 'squirrel-wi-tag-name';
                name.textContent = opt.text;
                name.title = `打开世界书：${opt.text}`;
                name.disabled = select.disabled;
                name.addEventListener('click', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (select.disabled || !select.contains(opt)) return;
                    field.select2('close');
                    field.next('span.select2-container').find('.select2-search__field').trigger('blur');
                    openWorldBookByName(opt.text, jq);
                });

                tag.append(remove, name);
                frag.append(tag);
            }
            bar.replaceChildren(frag);
            bar.hidden = selected.length === 0;
        }

        function schedule() {
            if (queued || destroyed) return;
            queued = true;
            host.queueMicrotask(() => { queued = false; render(); });
        }

        function finishClear() {
            doc.removeEventListener('click', finishClear, true);
            doc.removeEventListener('pointerup', finishClear, true);
            doc.removeEventListener('pointercancel', finishClear, true);
            clearReleaseTimer = host.setTimeout(() => { holdingClear = false; render(); }, 0);
        }

        field.on(`change${NS}`, render);
        const observer = new host.MutationObserver(schedule);
        observer.observe(select, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['selected', 'disabled', 'value', 'label'],
        });

        const search = field.next('span.select2-container').find('.select2-search__field');
        const oldPlaceholder = search.attr('placeholder');

        tagBars.set(select, {
            instance,
            bar,
            holdClear() {
                holdingClear = true;
                doc.addEventListener('click', finishClear, { capture: true, once: true });
                doc.addEventListener('pointerup', finishClear, { capture: true, once: true });
                doc.addEventListener('pointercancel', finishClear, { capture: true, once: true });
            },
            destroy() {
                destroyed = true;
                host.clearTimeout(clearReleaseTimer);
                doc.removeEventListener('click', finishClear, true);
                doc.removeEventListener('pointerup', finishClear, true);
                doc.removeEventListener('pointercancel', finishClear, true);
                observer.disconnect();
                field.off(`change${NS}`, render);
                if (field.data('select2') === instance) {
                    const hasSel = Array.from(select.selectedOptions).some(opt => opt.value !== '');
                    search.attr('placeholder', hasSel ? '' : (instance.selection.placeholder?.text ?? oldPlaceholder ?? ''));
                }
                if (addedClass) select.classList.remove('squirrel-wi-separated');
                bar.remove();
                tagBars.delete(select);
            },
        });
        render();
    }

    function releaseSelect2(select, record) {
        record.drawerObserver?.disconnect();
        record.dropdown.off(NS);
        record.container.off(NS);
        if (record.jq(select).data('select2') === record.instance) {
            record.jq(select).select2('destroy');
        }
        for (const cls of record.addedClasses) select.classList.remove(cls);
        ownedSelect2.delete(select);
    }

    function enhanceSelect2(select, jq) {
        const field = jq(select);
        if (field.data('select2')) return;
        const multi = select.id === 'world_info';
        if (select.multiple !== multi) return;
        const empty = !multi && Array.from(select.options).find(opt => opt.value === '');
        if (!multi && !empty) return;

        field.select2(multi ? {
            width: '100%',
            placeholder: '未启用全局世界书，点击选择',
            allowClear: true,
            closeOnSelect: false,
        } : {
            placeholder: empty.textContent || '--- 选择以编辑 ---',
            searchInputPlaceholder: '搜索…',
            allowClear: true,
            closeOnSelect: true,
            multiple: false,
        });

        const instance = field.data('select2');
        const container = field.next('span.select2-container');
        const dropdown = instance.$dropdown;
        dropdown.on(`touchstart${NS}`, e => e.stopPropagation());

        const record = { jq, instance, container, dropdown, addedClasses: [] };
        ownedSelect2.set(select, record);

        const drawer = select.closest('#WorldInfo');
        if (drawer) {
            let wasOpen = drawer.classList.contains('openDrawer') && !drawer.hidden;
            record.drawerObserver = new host.MutationObserver(() => {
                const isOpen = drawer.classList.contains('openDrawer') && !drawer.hidden;
                if (wasOpen && !isOpen && field.data('select2') === instance && instance.isOpen()) {
                    field.select2('close');
                }
                wasOpen = isOpen;
            });
            record.drawerObserver.observe(drawer, { attributes: true, attributeFilter: ['class', 'hidden'] });
        }

        if (multi) {
            for (const cls of ['select2_choice_clickable', 'select2_choice_clickable_buttonstyle']) {
                if (!select.classList.contains(cls)) {
                    select.classList.add(cls);
                    record.addedClasses.push(cls);
                }
            }
            container.on(`click${NS}`, '.select2-selection__choice__display', function (e) {
                e.preventDefault();
                field.select2('close');
                container.find('textarea').trigger('blur');
                openWorldBookByName(this.textContent, jq);
            });
        }
    }

    // =========================================================================
    // 4. 条目 Header 与 Body 一次性无损重组
    // =========================================================================
    function createDrawer(iconClass, titleText, subText) {
        const details = doc.createElement('details');
        details.className = 'squirrel-wi-drawer';

        const summary = doc.createElement('summary');
        summary.innerHTML = `
            <span class="squirrel-wi-drawer-head">
                <i class="fa-solid fa-chevron-right squirrel-wi-drawer-arrow"></i>
                <i class="fa-solid ${iconClass}" style="opacity:0.8;"></i>
                <span>${titleText}</span>
                <span class="squirrel-wi-drawer-sub">${subText}</span>
            </span>
            <span class="squirrel-wi-badge"></span>
        `;

        const body = doc.createElement('div');
        body.className = 'squirrel-wi-drawer-body';
        details.append(summary, body);
        return { details, body, badge: summary.querySelector('.squirrel-wi-badge') };
    }

    function enhanceEntryHeader(form) {
        if (!form || enhancedHeaders.has(form)) return;
        const header = form.querySelector(':scope > .inline-drawer > .inline-drawer-header');
        if (!header) return;

        form.classList.add('squirrel-wi-header');
        const restores = [];
        const buttons = [
            header.querySelector(':scope > .move_entry_button'),
            header.querySelector(':scope > .duplicate_entry_button'),
            header.querySelector(':scope > .delete_entry_button'),
        ].filter(Boolean);

        let actionsWrap = null;
        if (buttons.length) {
            actionsWrap = doc.createElement('div');
            actionsWrap.className = 'squirrel-wi-actions';

            const tray = doc.createElement('div');
            tray.className = 'squirrel-wi-actions-tray';
            buttons.forEach(btn => moveNode(btn, tray, restores));

            const moreBtn = doc.createElement('i');
            moreBtn.className = 'squirrel-wi-more-btn fa-solid fa-ellipsis-vertical';
            moreBtn.title = '更多操作';
            moreBtn.setAttribute('role', 'button');
            moreBtn.setAttribute('aria-label', '更多操作');

            moreBtn.addEventListener('click', e => {
                e.preventDefault();
                e.stopPropagation();
                const willOpen = openedActions !== actionsWrap;
                closeActionTray();
                if (willOpen) {
                    actionsWrap.classList.add('is-open');
                    openedActions = actionsWrap;
                }
            });

            tray.addEventListener('click', () => {
                host.setTimeout(() => {
                    if (openedActions === actionsWrap) closeActionTray();
                }, 0);
            });

            actionsWrap.append(tray, moreBtn);
            header.appendChild(actionsWrap);
        }

        enhancedHeaders.set(form, {
            destroy() {
                if (openedActions === actionsWrap) openedActions = null;
                restoreNodes(restores);
                actionsWrap?.remove();
                form.classList.remove('squirrel-wi-header');
                enhancedHeaders.delete(form);
            },
        });
    }

    function enhanceEntryBody(edit) {
        if (!edit || enhancedBodies.has(edit)) return;
        const form = edit.closest('form.world_entry_form');
        if (form) enhanceEntryHeader(form);

        edit.classList.add('squirrel-wi-body');
        const restores = [];
        const hiddenList = [];
        const jq = host.jQuery || host.$;

        const kwBlock = edit.querySelector('div[name="keywordsAndLogicBlock"]');
        const overridesBlock = edit.querySelector('div[name="perEntryOverridesBlock"]');
        const contentBlock = edit.querySelector('div[name="contentAndCharFilterBlock"]');

        const primaryKey = kwBlock?.querySelector('.keyprimary');
        const logicCtrl = kwBlock?.querySelector('select[name="entryLogicType"]')?.closest('.world_entry_form_control');
        const secondaryKey = kwBlock?.querySelector('.keysecondary');

        const overrideCtrl = name => overridesBlock?.querySelector(`[name="${name}"]`)?.closest('.world_entry_form_control');
        const recNames = ['excludeRecursion', 'preventRecursion', 'delay_until_recursion', 'ignoreBudget'];
        const extraNames = [
            'matchCharacterDescription', 'matchCharacterPersonality', 'matchScenario',
            'matchPersonaDescription', 'matchCharacterDepthPrompt', 'matchCreatorNotes',
        ];

        const recLabels = recNames.map(n => edit.querySelector(`input[name="${n}"]`)?.closest('label.checkbox')).filter(Boolean);
        const recOldBox = recLabels[0]?.parentElement?.parentElement;

        const extraLabels = extraNames.map(n => edit.querySelector(`input[name="${n}"]`)?.closest('label.checkbox')).filter(Boolean);
        const extraOldDrawer = edit.querySelector('input[name="matchCharacterDescription"]')?.closest('.inline-drawer');

        const groupCtrl = edit.querySelector('input[name="group"]')?.closest('.flex4');
        const groupWeightCtrl = edit.querySelector('input[name="groupWeight"]')?.closest('.flex2');
        const stickyCtrl = edit.querySelector('input[name="sticky"]')?.closest('.flex2');
        const cooldownCtrl = edit.querySelector('input[name="cooldown"]')?.closest('.flex2');
        const delayCtrl = edit.querySelector('input[name="delay"]')?.closest('.flex2');
        const groupStickyOldRow = groupCtrl?.parentElement;

        const charTriggersRow = edit.querySelector('select[name="characterFilter"]')?.closest('.flex-container.wide100p');

        // A. 核心区：锚点（按需显隐）+ 单行主要关键字 + 正文
        const coreWrap = doc.createElement('div');
        coreWrap.className = 'squirrel-wi-core';
        moveNode(overrideCtrl('outletName'), coreWrap, restores);
        moveNode(primaryKey, coreWrap, restores);
        moveNode(contentBlock, coreWrap, restores);

        // B. 抽屉 1：进阶触发
        const advDrawer = createDrawer('fa-sliders', '进阶触发', '过滤 / 黏性 / 深度 / 递归 / 额外来源');

        if (logicCtrl || secondaryKey) {
            const filterRow = doc.createElement('div');
            filterRow.className = 'squirrel-wi-filter-row';
            moveNode(logicCtrl, filterRow, restores);
            moveNode(secondaryKey, filterRow, restores);
            advDrawer.body.appendChild(filterRow);
        }

        const paramNodes = [overrideCtrl('scanDepth'), stickyCtrl, cooldownCtrl, delayCtrl, overrideCtrl('delayUntilRecursionLevel')].filter(Boolean);
        if (paramNodes.length) {
            const paramGrid = doc.createElement('div');
            paramGrid.className = 'squirrel-wi-grid-params';
            paramNodes.forEach(n => moveNode(n, paramGrid, restores));
            advDrawer.body.appendChild(paramGrid);
        }

        if (recLabels.length) {
            const title = doc.createElement('div');
            title.className = 'squirrel-wi-section-title';
            title.textContent = '递归与限额控制';
            const grid = doc.createElement('div');
            grid.className = 'squirrel-wi-grid-rec';
            recLabels.forEach(lbl => moveNode(lbl, grid, restores));
            advDrawer.body.append(title, grid);
            hideShell(recOldBox, hiddenList);
        }

        if (extraLabels.length) {
            const title = doc.createElement('div');
            title.className = 'squirrel-wi-section-title';
            title.textContent = '额外匹配来源';
            const grid = doc.createElement('div');
            grid.className = 'squirrel-wi-grid-extra';
            extraLabels.forEach(lbl => moveNode(lbl, grid, restores));
            advDrawer.body.append(title, grid);
            hideShell(extraOldDrawer, hiddenList);
        }

        // C. 抽屉 2：高级选项
        const proDrawer = createDrawer('fa-gear', '高级选项', '包含组 / 匹配规则 / 角色绑定 / 触发器');

        if (groupCtrl || groupWeightCtrl) {
            const grid = doc.createElement('div');
            grid.className = 'squirrel-wi-grid-group';
            moveNode(groupCtrl, grid, restores);
            moveNode(groupWeightCtrl, grid, restores);
            proDrawer.body.appendChild(grid);
        }

        const ruleNodes = ['caseSensitive', 'matchWholeWords', 'useGroupScoring', 'automationId']
            .map(overrideCtrl)
            .filter(Boolean);
        if (ruleNodes.length) {
            const grid = doc.createElement('div');
            grid.className = 'squirrel-wi-grid-rules';
            ruleNodes.forEach(n => moveNode(n, grid, restores));
            proDrawer.body.appendChild(grid);
        }

        if (charTriggersRow) {
            charTriggersRow.classList.add('squirrel-wi-pro-select2');
            moveNode(charTriggersRow, proDrawer.body, restores);
        }

        const firstOuterRow = kwBlock?.parentElement;
        hideShell(kwBlock, hiddenList);
        hideShell(overridesBlock, hiddenList);
        if (firstOuterRow && firstOuterRow !== edit) hideShell(firstOuterRow, hiddenList);
        hideShell(groupStickyOldRow, hiddenList);

        edit.prepend(coreWrap, advDrawer.details, proDrawer.details);

        // D. 缓存控件引用 + 分抽屉精准监听（正文/主关键词输入时零触发）
        const advFields = {
            secText: advDrawer.body.querySelector('textarea[name="keysecondary"]'),
            secSel: advDrawer.body.querySelector('select[name="keysecondary"]'),
            scanDepth: advDrawer.body.querySelector('input[name="scanDepth"]'),
            timings: ['sticky', 'cooldown', 'delay']
                .map(n => advDrawer.body.querySelector(`input[name="${n}"]`))
                .filter(Boolean),
            checks: [...recNames, ...extraNames]
                .map(n => advDrawer.body.querySelector(`input[name="${n}"]`))
                .filter(Boolean),
        };

        const proFields = {
            group: proDrawer.body.querySelector('input[name="group"]'),
            groupOverride: proDrawer.body.querySelector('input[name="groupOverride"]'),
            groupWeight: proDrawer.body.querySelector('input[name="groupWeight"]'),
            automationId: proDrawer.body.querySelector('input[name="automationId"]'),
            triSelects: ['caseSensitive', 'matchWholeWords', 'useGroupScoring']
                .map(n => proDrawer.body.querySelector(`select[name="${n}"]`))
                .filter(Boolean),
            multiSelects: ['characterFilter', 'triggers']
                .map(n => proDrawer.body.querySelector(`select[name="${n}"]`))
                .filter(Boolean),
        };

        const updateAdvBadge = () => {
            if (stopped || !edit.isConnected) return;
            let count = 0;
            if (advFields.secText?.value.trim() || (advFields.secSel && Array.from(advFields.secSel.selectedOptions).some(o => o.value !== ''))) count++;
            if (advFields.scanDepth?.value.trim()) count++;
            for (const el of advFields.timings) if (Number(el.value || 0) > 0) count++;
            for (const el of advFields.checks) if (el.checked) count++;
            setBadgeCount(advDrawer.badge, count);
        };

        const updateProBadge = () => {
            if (stopped || !edit.isConnected) return;
            let count = 0;
            if (proFields.group?.value.trim()) count++;
            if (proFields.groupOverride?.checked) count++;
            const gw = proFields.groupWeight?.value.trim();
            if (gw && gw !== '100') count++;
            if (proFields.automationId?.value.trim()) count++;
            for (const sel of proFields.triSelects) if (sel.value && sel.value !== 'null') count++;
            for (const sel of proFields.multiSelects) {
                if (Array.from(sel.selectedOptions).some(o => o.value !== '')) count++;
            }
            setBadgeCount(proDrawer.badge, count);
        };

        if (typeof jq === 'function') {
            jq(advDrawer.body).on(`input${NS} change${NS}`, updateAdvBadge);
            jq(proDrawer.body).on(`input${NS} change${NS}`, updateProBadge);
        } else {
            advDrawer.body.addEventListener('input', updateAdvBadge);
            advDrawer.body.addEventListener('change', updateAdvBadge);
            proDrawer.body.addEventListener('input', updateProBadge);
            proDrawer.body.addEventListener('change', updateProBadge);
        }

        updateAdvBadge();
        updateProBadge();
        const syncTimer = host.setTimeout(() => {
            updateAdvBadge();
            updateProBadge();
        }, 160);

        enhancedBodies.set(edit, {
            destroy() {
                host.clearTimeout(syncTimer);
                if (typeof jq === 'function') {
                    jq(advDrawer.body).off(`input${NS} change${NS}`, updateAdvBadge);
                    jq(proDrawer.body).off(`input${NS} change${NS}`, updateProBadge);
                } else {
                    advDrawer.body.removeEventListener('input', updateAdvBadge);
                    advDrawer.body.removeEventListener('change', updateAdvBadge);
                    proDrawer.body.removeEventListener('input', updateProBadge);
                    proDrawer.body.removeEventListener('change', updateProBadge);
                }
                charTriggersRow?.classList.remove('squirrel-wi-pro-select2');
                restoreNodes(restores, hiddenList);
                coreWrap.remove();
                advDrawer.details.remove();
                proDrawer.details.remove();
                edit.classList.remove('squirrel-wi-body');
                enhancedBodies.delete(edit);
            },
        });
    }

    function scanEntries(root) {
        if (!root || root.nodeType !== 1) return;
        if (root.matches?.('form.world_entry_form')) enhanceEntryHeader(root);
        if (root.matches?.('.world_entry_edit')) enhanceEntryBody(root);
        root.querySelectorAll?.('form.world_entry_form').forEach(enhanceEntryHeader);
        root.querySelectorAll?.('.world_entry_edit').forEach(enhanceEntryBody);
    }

    function ensureDrawerObserver() {
        if (stopped || drawerOpenObserver) return;
        const drawer = doc.getElementById('WorldInfo');
        if (!drawer) return;
        drawerOpenObserver = new host.MutationObserver(() => {
            if (stopped) return;
            if (drawer.classList.contains('openDrawer') && !drawer.hidden) ensure();
        });
        drawerOpenObserver.observe(drawer, { attributes: true, attributeFilter: ['class', 'hidden'] });
    }

    function ensureEntryObserver() {
        if (stopped) return;
        const target = doc.getElementById('world_popup_entries_list') || doc.getElementById('WorldInfo');
        if (!target) return;
        if (observedRoot === target && entryObserver) return;

        entryObserver?.disconnect();
        observedRoot = target;
        scanEntries(target);

        entryObserver = new host.MutationObserver(mutations => {
            if (stopped) return;
            let removed = false;
            for (const m of mutations) {
                if (m.removedNodes.length) removed = true;
                for (const node of m.addedNodes) {
                    if (node.nodeType === 1) scanEntries(node);
                }
            }
            if (removed) {
                for (const [el, rec] of enhancedBodies) if (!el.isConnected) rec.destroy();
                for (const [el, rec] of enhancedHeaders) if (!el.isConnected) rec.destroy();
            }
        });
        entryObserver.observe(target, { childList: true, subtree: true });
    }

    // =========================================================================
    // 5. 调度与无损卸载
    // =========================================================================
    function ensure() {
        if (stopped) return;
        ensureDrawerObserver();
        try {
            ensureEntryObserver();
        } catch (err) {
            console.error('[小松鼠世界书] 条目布局初始化异常：', err);
        }

        const jq = host.jQuery || host.$;
        if (typeof jq !== 'function' || typeof jq.fn?.select2 !== 'function') return;

        for (const [select, rec] of ownedSelect2) {
            if (!select.isConnected || jq(select).data('select2') !== rec.instance) releaseSelect2(select, rec);
        }
        for (const [select, rec] of tagBars) {
            if (!select.isConnected || !rec.bar.isConnected || rec.bar.parentElement !== select.parentElement || jq(select).data('select2') !== rec.instance) {
                rec.destroy();
            }
        }
        for (const id of ['world_editor_select', 'world_info']) {
            const select = doc.getElementById(id);
            if (select?.tagName !== 'SELECT') continue;
            try {
                enhanceSelect2(select, jq);
                if (id === 'world_info') attachTagBar(select, jq);
            } catch (err) {
                console.error('[小松鼠世界书] 初始化下拉框失败：', id, err);
            }
        }
    }

    function onWorldInfoInteraction(e) {
        const el = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
        if (!el?.closest?.('#WI-SP-button, #WorldInfo')) return;
        ensure();
        if (e.type === 'pointerdown' && e.button === 0 && el.closest('.select2-selection__clear')) {
            const select = doc.getElementById('world_info');
            if (select?.nextElementSibling?.contains(el)) tagBars.get(select)?.holdClear();
        }
    }

    function onDocClick(e) {
        if (!openedActions) return;
        if (!openedActions.contains(e.target)) closeActionTray();
    }

    function cleanup() {
        if (stopped) return;
        stopped = true;
        for (const id of bootTimers) host.clearTimeout(id);
        bootTimers = [];
        closeActionTray();
        drawerOpenObserver?.disconnect();
        drawerOpenObserver = null;
        entryObserver?.disconnect();
        entryObserver = null;
        observedRoot = null;

        host.removeEventListener?.('load', ensure);
        doc.removeEventListener('DOMContentLoaded', scheduleBootEnsure);
        doc.removeEventListener('pointerdown', onWorldInfoInteraction, true);
        doc.removeEventListener('focusin', onWorldInfoInteraction, true);
        doc.removeEventListener('click', onWorldInfoInteraction, true);
        doc.removeEventListener('click', onDocClick, true);
        host.removeEventListener?.('pagehide', cleanup);
        signal?.removeEventListener?.('abort', cleanup);

        for (const rec of enhancedBodies.values()) rec.destroy();
        for (const rec of enhancedHeaders.values()) rec.destroy();
        for (const rec of tagBars.values()) rec.destroy();
        for (const [select, rec] of ownedSelect2) releaseSelect2(select, rec);

        styleEl.remove();
        if (host[KEY]?.cleanup === cleanup) delete host[KEY];
    }

    function scheduleBootEnsure() {
        ensure();
        bootTimers.push(host.setTimeout(ensure, 600));
        bootTimers.push(host.setTimeout(ensure, 1800));
    }

    host[KEY] = { cleanup };
    host.addEventListener?.('pagehide', cleanup);
    signal?.addEventListener?.('abort', cleanup, { once: true });
    host.addEventListener?.('load', ensure, { once: true });
    doc.addEventListener('pointerdown', onWorldInfoInteraction, true);
    doc.addEventListener('focusin', onWorldInfoInteraction, true);
    doc.addEventListener('click', onWorldInfoInteraction, true);
    doc.addEventListener('click', onDocClick, true);

    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', scheduleBootEnsure, { once: true });
    else scheduleBootEnsure();
    return cleanup;
}

