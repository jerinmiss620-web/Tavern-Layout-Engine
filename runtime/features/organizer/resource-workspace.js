import { createOrganizerContentPage } from './content/page.js';
import { resolveOrganizerContentScopeState } from './content/workspace-scope.js';
import {
  autoGroupResources as runAutoGroupResources,
  convertThemeManagerGroups,
  createStableResourceGroupId,
} from './group-tools.js';

const STYLE_ID = 'tle-v3-organizer-style';

const STYLE = String.raw`
#tle-organizer-panel.drawer-content {
  position: fixed !important;
  inset: var(--tle-native-top, 0px) auto auto var(--tle-native-left, 0px) !important;
  display: none !important;
  width: var(--tle-drawer-width, var(--tle-native-width)) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: calc(100dvh - var(--tle-native-top, 0px)) !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  overflow: auto !important;
  visibility: visible !important;
  pointer-events: auto !important;
  z-index: 3005 !important;
}
#tle-organizer-panel.drawer-content.openDrawer { display: flex !important; }
#tle-organizer-panel.drawer-content[hidden] { display: none !important; }
@media (max-width: 1000px) {
  #tle-organizer-panel.drawer-content.openDrawer {
    padding-block-start: calc(var(--tle-rail-top) + 44px) !important;
  }
}
#tle-organizer-panel .tle-v3-hidden-file { display: none !important; }
#tle-organizer-panel .tle-v3-world-info-filters {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
#tle-organizer-panel .tle-v3-resource-preview,
#tle-organizer-panel .tle-v3-resource-avatar {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}
`;

const CATEGORIES = Object.freeze([
  { id: 'preset', label: '预设', icon: 'fa-solid fa-sliders' },
  { id: 'reasoning', label: '推理格式', icon: 'fa-solid fa-brain' },
  { id: 'worldInfo', label: '世界书', icon: 'fa-solid fa-book-open' },
  { id: 'themes', label: 'UI 主题', icon: 'fa-solid fa-palette' },
  { id: 'character', label: '角色卡', icon: 'fa-solid fa-user' },
  { id: 'persona', label: 'User 身份', icon: 'fa-solid fa-id-card' },
  { id: 'backgrounds', label: '背景图片', icon: 'fa-regular fa-image' },
  { id: 'chats', label: '角色聊天', icon: 'fa-regular fa-comments' },
]);

function cloneGroups(data) {
  return {
    schema: 2,
    groupsByModule: Object.fromEntries(Object.entries(data?.groupsByModule || {}).map(([id, groups]) =>
      [id, Array.isArray(groups) ? groups.map(group => ({ ...group })) : []])),
    assignments: Object.fromEntries(Object.entries(data?.assignments || {}).map(([id, map]) =>
      [id, map && typeof map === 'object' ? { ...map } : {}])),
  };
}

function makeGroupId(win) {
  try {
    if (typeof win?.crypto?.randomUUID === 'function') return 'g-' + win.crypto.randomUUID();
  } catch {}
  return 'g-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

export function createOrganizerResourceView(options = {}) {
  const host = options.host;
  const resourceManagement = options.resourceManagement;
  const resourceCatalog = options.resourceCatalog;
  const deleteThemes = options.deleteThemes;
  const signal = options.signal;
  const doc = host?.hostDocument;
  const win = doc?.defaultView;
  if (!doc?.createElement || !host || typeof host.listThemes !== 'function' ||
      typeof host.confirm !== 'function' || !resourceManagement ||
      typeof resourceManagement.listBackgrounds !== 'function' ||
      typeof resourceCatalog?.listForManagement !== 'function' ||
      typeof resourceCatalog?.readGroups !== 'function' ||
      typeof resourceCatalog?.deleteGroups !== 'function' ||
      typeof resourceCatalog?.readThemeManagerSource !== 'function' ||
      typeof deleteThemes !== 'function' || !signal || signal.aborted) {
    throw new Error('Organizer Resources 缺少已验证的宿主、资源目录或分组服务。');
  }
  if (doc.getElementById(STYLE_ID)) throw new Error('检测到重复的整理侠资源工作区样式。');

  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE + "/* Organizer workspace: desktop gets three independently scrollable columns.\n         Narrow screens flatten the same controls back into the existing single-column flow. */\n      .tle-quick-manager .tle-organizer-workspace,\n      .tle-quick-manager .tle-organizer-pane {\n        display: contents;\n      }\n      .tle-quick-manager .tle-organizer-pane-title { display: none; }\n      /* Only result wrapping belongs to TLE; input/button visuals and sizing\n         come from the host's search controls, menu_button and flex utilities. */\n      .tle-quick-manager .tle-content-text { white-space: pre-wrap; overflow-wrap: anywhere; }\n      .tle-quick-manager .tle-quick-group-heading {\n        display: flex;\n        flex: 0 0 auto;\n        align-items: center;\n        justify-content: space-between;\n        gap: 8px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-category-row {\n        display: flex;\n        flex: 0 0 auto;\n        align-items: center;\n        gap: 8px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-category-row .tle-quick-tabs {\n        flex: 1 1 auto;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-group-actions {\n        display: flex;\n        flex: 0 0 auto;\n        flex-wrap: wrap;\n        align-items: center;\n        justify-content: flex-start;\n        gap: 4px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-group-actions > button { flex: 0 0 auto; }\n      .tle-quick-manager .tle-quick-group-editor { gap: 6px; min-width: 0; }\n      .tle-quick-manager .tle-quick-group-create-row,\n      .tle-quick-manager .tle-quick-group-rename-row {\n        display: flex;\n        align-items: center;\n        gap: 6px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-group-create-row { flex-wrap: wrap; }\n      .tle-quick-manager .tle-quick-group-rename-row { flex-wrap: nowrap; }\n      .tle-quick-manager .tle-quick-group-create-row > .text_pole,\n      .tle-quick-manager .tle-quick-group-rename-row > .text_pole {\n        flex: 1 1 9rem;\n        width: auto;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-group-create-row > button,\n      .tle-quick-manager .tle-quick-group-rename-row > button,\n      .tle-quick-manager .tle-quick-group-delete-actions > button {\n        flex: 0 0 auto;\n        width: auto;\n        max-width: 100%;\n        white-space: nowrap;\n      }\n      .tle-quick-manager .tle-quick-group-selection { gap: 6px; min-width: 0; }\n      .tle-quick-manager .tle-quick-group-selection-summary { gap: 4px 8px; min-width: 0; }\n      .tle-quick-manager .tle-quick-group-selection-name { overflow-wrap: anywhere; }\n      .tle-quick-manager .tle-quick-group-selection-count { min-width: 0; opacity: .72; }\n      .tle-quick-manager .tle-quick-group-management-hint {\n        display: block;\n        min-width: 0;\n        opacity: .72;\n        font-size: .82em;\n        line-height: 1.4;\n      }\n      .tle-quick-manager .tle-quick-group-delete-actions { gap: 6px; min-width: 0; flex-wrap: nowrap; }\n      .tle-quick-manager .tle-quick-group-delete-confirm { gap: 6px; min-width: 0; }\n      .tle-quick-manager .tle-quick-group-delete-message { display: block; min-width: 0; white-space: normal; }\n      .tle-quick-manager .tle-quick-filter-bar {\n        display: flex;\n        flex: 1 1 auto;\n        flex-wrap: nowrap;\n        gap: 6px;\n        min-width: 0;\n        max-height: none;\n        overflow-x: auto;\n        overflow-y: hidden;\n        padding: 0 0 2px;\n      }\n      .tle-quick-manager .tle-quick-toolbar {\n        display: grid;\n        grid-template-columns: minmax(0, 1fr);\n        align-items: center;\n        gap: 7px;\n        flex: 0 0 auto;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-toolbar > select {\n        width: 100%;\n        min-width: 0;\n        margin: 0;\n      }\n      #tle-organizer-panel .tle-search-heading-tools .tle-quick-backup-row {\n        display: flex;\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        align-items: center;\n        justify-content: flex-end;\n        gap: 3px;\n        min-width: 0;\n      }\n      #tle-organizer-panel .tle-search-heading-tools .tle-quick-backup-row > .tle-quick-icon-action {\n        display: inline-flex;\n        align-items: center;\n        justify-content: center;\n        flex: 0 0 auto;\n        min-width: 28px;\n        min-height: 28px;\n      }\n      #tle-organizer-panel .tle-search-heading-tools .tle-quick-theme-import {\n        display: flex;\n        flex: 0 0 auto;\n        align-items: center;\n        min-width: 0;\n      }\n      #tle-organizer-panel .tle-search-heading-tools .tle-quick-theme-import > button {\n        display: inline-flex;\n        align-items: center;\n        justify-content: center;\n        gap: 4px;\n        white-space: nowrap;\n      }\n      .tle-quick-manager .tle-content-rule-details {\n        display: flex;\n        flex-direction: column;\n        gap: 8px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-content-rule-toolbar {\n        display: flex;\n        flex-wrap: wrap;\n        align-items: center;\n        gap: 6px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-content-rule-toolbar > .text_pole {\n        flex: 1 1 12rem;\n        min-width: 0;\n        width: auto;\n      }\n      .tle-quick-manager .tle-content-rule-toolbar > button {\n        flex: 0 0 auto;\n        width: auto;\n        max-width: 100%;\n        white-space: nowrap;\n      }\n      .tle-quick-manager .tle-content-rule-list {\n        display: flex;\n        flex-direction: column;\n        gap: 6px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-content-rule {\n        display: flex;\n        flex-wrap: wrap;\n        align-items: center;\n        gap: 6px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-content-rule > .text_pole {\n        flex: 1 1 12rem;\n        min-width: 0;\n        width: auto;\n      }\n      .tle-quick-manager .tle-content-rule > button {\n        flex: 0 0 auto;\n        width: auto;\n        white-space: nowrap;\n      }\n      .tle-quick-manager .tle-content-rule-help { display: block; min-width: 0; }\n      .tle-quick-manager .tle-content-rule-paths { width: 100%; min-width: 0; box-sizing: border-box; }\n\n      @media screen and (min-width: 1001px) {\n        .tle-quick-manager .tle-organizer-workspace {\n          display: grid;\n          grid-template-columns: minmax(138px, .78fr) minmax(168px, .92fr) minmax(360px, 2.3fr);\n          column-gap: 0;\n          row-gap: 0;\n          flex: 1 1 auto;\n          min-width: 0;\n          min-height: 0;\n        }\n        /* Real HR elements use vertical writing mode so their logical block-start\n           border becomes a full-height vertical rule without transform geometry. */\n        .tle-quick-manager .tle-organizer-pane {\n          display: flex;\n          flex-direction: column;\n          gap: 8px;\n          min-width: 0;\n          min-height: 0;\n          overflow: hidden;\n          padding: 10px;\n          border: 0;\n          border-radius: 0;\n          background: transparent;\n        }\n        /* Both pane headings fill their own column; the group heading is nested in a flex row. */\n        .tle-quick-manager .tle-organizer-pane-title {\n          display: block;\n          flex: 0 0 auto;\n          width: 100%;\n          min-width: 0;\n          box-sizing: border-box;\n        }\n        .tle-quick-manager .tle-quick-category-row {\n          flex: 1 1 auto;\n          flex-direction: column;\n          align-items: stretch;\n          gap: 8px;\n          min-height: 0;\n          overflow: hidden;\n        }\n        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs {\n          display: flex;\n          flex: 1 1 auto;\n          flex-direction: column;\n          flex-wrap: nowrap;\n          align-items: flex-start;\n          gap: 5px;\n          min-width: 0;\n          min-height: 0;\n          overflow-x: hidden;\n          overflow-y: auto;\n          padding: 0 2px 2px 0;\n        }\n        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs > button {\n          flex: 0 0 auto;\n          align-self: flex-start;\n          width: auto;\n          max-width: 100%;\n          min-width: 0;\n          justify-content: flex-start;\n          text-align: left;\n          white-space: nowrap;\n        }\n        .tle-quick-manager .tle-quick-filter-bar {\n          display: flex;\n          flex: 1 1 auto;\n          flex-direction: column;\n          flex-wrap: nowrap;\n          align-items: stretch;\n          gap: 5px;\n          min-width: 0;\n          min-height: 0;\n          max-height: none;\n          overflow-x: hidden;\n          overflow-y: auto;\n          padding: 0 2px 2px 0;\n        }\n        .tle-quick-manager .tle-quick-filter-bar > .tle-quick-filter-item {\n          flex: 0 0 auto;\n          width: 100%;\n          max-width: none;\n        }\n        .tle-quick-manager .tle-quick-filter-item > .tle-quick-filter {\n          flex: 1 1 auto;\n          width: auto;\n          max-width: 100%;\n          justify-content: space-between;\n          text-align: left;\n          white-space: normal;\n        }\n        .tle-quick-manager .tle-quick-group-actions {\n          display: flex;\n          flex-wrap: wrap;\n          align-items: center;\n          justify-content: flex-start;\n          gap: 4px;\n        }\n        .tle-quick-manager .tle-quick-group-actions > button {\n          flex: 0 0 auto;\n          min-width: 0;\n          white-space: nowrap;\n        }\n        .tle-quick-manager .tle-quick-toolbar {\n          display: flex;\n          flex: 0 0 auto;\n          min-width: 0;\n        }\n        .tle-quick-manager .tle-quick-operations { flex: 0 0 auto; }\n        .tle-quick-manager .tle-quick-list { flex: 1 1 auto; min-height: 0 !important; }\n      }\n      @media (max-width: 1000px) {\n        /* Keep the mobile controls compact; the list owns the remaining height. */\n        #tle-organizer-panel.drawer-content > .tle-organizer-resources.tle-quick-manager > .tle-organizer-resource-page {\n          display: grid;\n          grid-template-columns: minmax(0, 1fr) auto;\n          grid-template-rows: auto auto 38px 36px 34px auto auto auto auto auto minmax(0, 1fr) auto;\n          grid-template-areas:\n            \"heading heading\"\n            \"search search\"\n            \"categories categories\"\n            \"groups groups\"\n            \"target actions\"\n            \"manage manage\"\n            \"world world\"\n            \"operations operations\"\n            \"import import\"\n            \"delete delete\"\n            \"list list\"\n            \"status status\";\n          align-content: stretch;\n          align-items: stretch;\n          gap: 5px 7px;\n          min-width: 0;\n          min-height: 0;\n        }\n        .tle-quick-manager .tle-content-heading { grid-area: heading; }\n        .tle-quick-manager .tle-organizer-resource-search-row { grid-area: search; }\n        .tle-quick-manager .tle-quick-category-row {\n          grid-area: categories;\n          display: flex;\n          align-items: stretch;\n          height: 38px;\n          min-height: 38px;\n          max-height: 38px;\n          min-width: 0;\n          overflow: hidden;\n        }\n        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs {\n          position: relative;\n          display: flex;\n          align-items: flex-start;\n          height: 38px;\n          min-height: 38px;\n          max-height: 38px;\n          min-width: 0;\n          overflow-x: auto;\n          overflow-y: hidden;\n          padding: 0 0 5px;\n          scrollbar-width: none;\n          -ms-overflow-style: none;\n          -webkit-overflow-scrolling: touch;\n        }\n        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs::-webkit-scrollbar,\n        .tle-quick-manager .tle-quick-filter-bar::-webkit-scrollbar,\n        .tle-quick-manager .tle-worldbook-filter-bar::-webkit-scrollbar {\n          display: none;\n          width: 0;\n          height: 0;\n        }\n        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs > button {\n          flex: 0 0 auto;\n          height: 30px;\n          min-height: 30px;\n          margin: 0;\n          padding-block: 4px;\n        }\n        .tle-quick-manager .tle-quick-filter-bar {\n          grid-area: groups;\n          position: relative;\n          display: flex;\n          flex: 1 1 auto;\n          flex-wrap: nowrap;\n          align-items: flex-start;\n          height: 36px;\n          min-height: 36px;\n          max-height: 36px;\n          min-width: 0;\n          overflow-x: auto;\n          overflow-y: hidden;\n          padding: 0 0 5px;\n          gap: 4px;\n          scrollbar-width: none;\n          -ms-overflow-style: none;\n          -webkit-overflow-scrolling: touch;\n        }\n        .tle-quick-manager .tle-quick-filter-bar > .tle-quick-filter-item {\n          width: auto;\n          max-width: min(72vw, 260px);\n          flex: 0 0 auto;\n        }\n        .tle-quick-manager .tle-quick-filter-item > .tle-quick-filter {\n          width: auto;\n          max-width: 100%;\n          flex: 1 1 auto;\n        }\n        .tle-quick-manager .tle-quick-filter-label {\n          overflow: hidden;\n          text-overflow: ellipsis;\n          white-space: nowrap;\n        }\n        .tle-quick-manager .tle-quick-group-heading { display: none; }\n        .tle-quick-manager .tle-quick-toolbar {\n          grid-area: target;\n          display: flex;\n          flex: 1 1 auto;\n          min-width: 0;\n        }\n        .tle-quick-manager .tle-quick-toolbar > select {\n          width: 100%;\n          min-width: 0;\n          height: 34px;\n          min-height: 34px;\n          margin: 0;\n        }\n        .tle-quick-manager .tle-quick-group-actions {\n          grid-area: actions;\n          display: flex;\n          flex: 0 0 auto;\n          align-items: center;\n          justify-content: flex-end;\n          gap: 4px;\n          min-width: 0;\n        }\n        .tle-quick-manager .tle-quick-group-actions > button {\n          flex: 0 0 auto;\n          min-height: 34px;\n          margin: 0;\n          white-space: nowrap;\n        }\n        .tle-quick-manager .tle-quick-group-editor { grid-area: manage; }\n        .tle-quick-manager .tle-worldbook-filter-bar {\n          grid-area: world;\n          position: relative;\n          height: 36px;\n          min-height: 36px;\n          max-height: 36px;\n          padding: 0 0 5px;\n          scrollbar-width: none;\n          -ms-overflow-style: none;\n        }\n        .tle-quick-manager .tle-quick-tabs.tle-has-horizontal-overflow,\n        .tle-quick-manager .tle-quick-filter-bar.tle-has-horizontal-overflow,\n        .tle-quick-manager .tle-worldbook-filter-bar.tle-has-horizontal-overflow {\n          background-image:\n            linear-gradient(rgb(127 127 127 / 16%), rgb(127 127 127 / 16%)),\n            linear-gradient(rgb(from var(--SmartThemeQuoteColor, #8bbfd0) r g b / .62), rgb(from var(--SmartThemeQuoteColor, #8bbfd0) r g b / .62));\n          background-position: left bottom, var(--tle-scrollbar-thumb-left, 0px) bottom;\n          background-size: 100% 3px, var(--tle-scrollbar-thumb-width, 0px) 3px;\n          background-repeat: no-repeat;\n        }\n        .tle-quick-manager .tle-quick-operations {\n          grid-area: operations;\n          display: grid;\n          grid-template-columns: repeat(3, minmax(0, 1fr));\n          grid-auto-rows: 30px;\n          align-content: start;\n          align-items: stretch;\n          gap: 3px 4px;\n          width: 100%;\n          min-width: 0;\n          margin: 0;\n          padding: 0;\n        }\n        .tle-quick-manager .tle-quick-operations > button {\n          width: 100%;\n          min-width: 0;\n          height: 30px;\n          min-height: 30px;\n          margin: 0;\n          padding: 3px 2px;\n          box-sizing: border-box;\n          font-size: .76em;\n          line-height: 1.1;\n          white-space: nowrap;\n          overflow: hidden;\n          text-overflow: ellipsis;\n        }\n        .tle-quick-manager .tle-quick-import-confirm { grid-area: import; }\n        .tle-quick-manager .tle-quick-delete-confirm { grid-area: delete; }\n        .tle-quick-manager .tle-quick-list {\n          grid-area: list;\n          min-height: 0 !important;\n          align-self: stretch;\n        }\n        .tle-quick-manager .tle-quick-status { grid-area: status; }\n      }\n\n      .tle-quick-manager .tle-quick-filter-item {\n        display: flex;\n        flex: 0 0 auto;\n        align-items: center;\n        gap: 5px;\n        width: 100%;\n        min-width: 0;\n        max-width: 100%;\n      }\n      .tle-quick-manager .tle-quick-filter-item > .tle-quick-filter {\n        display: flex;\n        flex: 1 1 auto;\n        align-items: center;\n        justify-content: space-between;\n        gap: 8px;\n        width: auto;\n        min-width: 0;\n        max-width: 100%;\n        text-align: left;\n        cursor: pointer;\n      }\n      .tle-quick-manager .tle-quick-filter-select {\n        display: flex;\n        flex: 0 0 28px;\n        align-items: center;\n        justify-content: center;\n        min-width: 28px;\n        min-height: 28px;\n        cursor: pointer;\n      }\n      .tle-quick-manager .tle-quick-filter-select[hidden] { display: none !important; }\n      .tle-quick-manager .tle-quick-filter-select > input { margin: 0; }\n      .tle-quick-manager .tle-quick-filter[aria-pressed=\"true\"] {\n        color: var(--SmartThemeQuoteColor, inherit);\n        font-weight: 600;\n      }\n      .tle-quick-manager .tle-quick-filter-label { min-width: 0; overflow-wrap: anywhere; }\n      .tle-quick-manager .tle-quick-filter-count { flex: 0 0 auto; opacity: .72; }\n      .tle-quick-manager .tle-quick-group-tag {\n        appearance: none;\n        -webkit-appearance: none;\n        flex: 0 0 auto;\n        max-width: 100%;\n        padding: 4px 9px;\n        border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 24%));\n        border-radius: 999px;\n        color: var(--SmartThemeBodyColor, inherit);\n        background: rgb(127 127 127 / 7%);\n        font: inherit;\n        font-size: .8em;\n        line-height: 1.3;\n        cursor: pointer;\n      }\n      .tle-quick-manager .tle-quick-list {\n        flex: 1 1 auto;\n        min-height: 100px !important;\n        padding: 5px 8px;\n        border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n        border-radius: 10px;\n        box-sizing: border-box;\n        overflow: auto;\n        overscroll-behavior: contain;\n        background: rgb(127 127 127 / 5%);\n      }\n      .tle-quick-manager .tle-quick-item {\n        display: flex;\n        align-items: center;\n        gap: 9px;\n        width: 100%;\n        min-width: 0;\n        margin: 0;\n        padding: 7px 3px;\n        border-bottom: 1px solid rgb(127 127 127 / 11%);\n        box-sizing: border-box;\n      }\n      .tle-quick-manager .tle-quick-item:last-child { border-bottom: 0; }\n      .tle-quick-manager .tle-quick-item-check { flex: 0 0 auto; margin: 0; }\n      .tle-quick-manager .tle-quick-item-copy {\n        display: flex;\n        flex: 1 1 auto;\n        flex-direction: column;\n        gap: 2px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-item-title {\n        overflow: hidden;\n        text-overflow: ellipsis;\n        white-space: nowrap;\n      }\n      .tle-quick-manager \n.tle-quick-item-title-row {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 6px;\n  min-width: 0;\n}\n.tle-quick-item-title-row .tle-quick-item-title { min-width: 0; }\n.tle-quick-item-status {\n  display: inline-flex;\n  flex: 0 0 auto;\n  align-items: center;\n  padding: 1px 6px;\n  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 25%));\n  border-radius: 999px;\n  font-size: 10px;\n  line-height: 1.35;\n  white-space: nowrap;\n  opacity: .82;\n}\n.tle-quick-item-status.is-orphan {\n  color: var(--SmartThemeEmColor, #c66);\n  border-color: color-mix(in srgb, var(--SmartThemeEmColor, #c66) 38%, transparent);\n}\n.tle-quick-item-status.is-warning { color: var(--SmartThemeQuoteColor, currentColor); }\n.tle-quick-item-status.is-pending { opacity: .64; }\n.tle-quick-manager .tle-quick-item-worldbook .tle-quick-item-detail {\n  white-space: normal;\n  overflow-wrap: anywhere;\n  line-height: 1.35;\n}\n.tle-quick-item-detail {\n        overflow: hidden;\n        text-overflow: ellipsis;\n        white-space: nowrap;\n        font-size: .8em;\n        opacity: .62;\n      }\n      .tle-quick-manager .tle-quick-group-tag {\n        flex: 0 0 auto;\n        max-width: min(34%, 180px);\n        overflow: hidden;\n        text-overflow: ellipsis;\n        white-space: nowrap;\n        margin-left: auto;\n        font-size: .76em;\n      }\n      .tle-quick-manager .tle-quick-group-tag:hover {\n        border-color: var(--SmartThemeQuoteColor, currentColor);\n        color: var(--SmartThemeQuoteColor, inherit);\n      }\n      .tle-quick-manager .tle-quick-empty {\n        margin: 12px 4px;\n        opacity: .62;\n        text-align: center;\n        font-size: .88em;\n      }\n      .tle-quick-avatar {\n        display: inline-flex;\n        flex: 0 0 32px;\n        align-items: center;\n        justify-content: center;\n        width: 32px;\n        height: 32px;\n        overflow: hidden;\n        border-radius: 7px;\n        background: rgb(127 127 127 / 13%);\n      }\n      .tle-quick-avatar img {\n        display: block;\n        width: 100%;\n        height: 100%;\n        object-fit: cover;\n        object-position: center;\n      }\n      .tle-quick-avatar.is-fallback::before {\n        content: '♙';\n        font-size: 17px;\n        opacity: .5;\n      }\n\n      \n#tle-organizer-panel {\n  display: flex !important;\n  flex-direction: column;\n  gap: 12px;\n  min-width: 0;\n  min-height: 0;\n  padding: 16px;\n  box-sizing: border-box;\n}\n#tle-global-search-panel .tle-search-heading,\n#tle-organizer-panel > .tle-search-heading {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  min-width: 0;\n  padding-bottom: 10px;\n  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n}\n#tle-organizer-panel > .tle-search-heading .tle-search-heading-copy {\n  display: flex;\n  flex: 0 1 auto;\n  flex-direction: row;\n  flex-wrap: nowrap;\n  align-items: baseline;\n  min-width: 0;\n  gap: 8px;\n}\n#tle-global-search-panel .tle-search-title,\n#tle-organizer-panel > .tle-search-heading .tle-search-title { font-size: 1.08em; font-weight: 700; }\n#tle-organizer-panel > .tle-search-heading .tle-search-subtitle {\n  flex: 0 1 auto;\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-size: .78em;\n  opacity: .62;\n}\n#tle-organizer-panel > .tle-search-heading .tle-search-heading-tools {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 3px;\n  min-width: 0;\n  margin-inline-start: auto;\n}\n#tle-organizer-panel > .tle-search-heading .tle-organizer-tabs {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  gap: 4px;\n  min-width: 0;\n}\n#tle-organizer-panel > .tle-search-heading .tle-organizer-tab {\n  flex: 0 0 auto;\n  margin: 0;\n  white-space: nowrap;\n}\n#tle-organizer-panel > .tle-search-heading .tle-organizer-tab[aria-pressed=\"true\"] {\n  border-color: var(--SmartThemeQuoteColor, currentColor);\n  color: var(--SmartThemeQuoteColor, inherit);\n}\n#tle-organizer-panel button:not(.menu_button) { color: inherit; border: 0; cursor: pointer; font: inherit; }\n#tle-global-search-panel [hidden],\n#tle-organizer-panel [hidden] { display: none !important; }\n#tle-global-search-panel .tle-organizer-search-view,\n#tle-organizer-panel > .tle-organizer-resources {\n  display: flex;\n  flex: 1 1 auto;\n  flex-direction: column;\n  min-width: 0;\n  min-height: 0;\n  overflow: hidden;\n}\n#tle-organizer-panel > .tle-organizer-resources { gap: 5px; }\n#tle-organizer-panel .tle-organizer-resource-page,\n#tle-organizer-panel .tle-organizer-findreplace-page {\n  display: flex;\n  flex: 1 1 auto;\n  flex-direction: column;\n  min-width: 0;\n  min-height: 0;\n  overflow: hidden;\n}\n#tle-organizer-panel .tle-organizer-resource-search-row {\n  display: flex;\n  flex: 0 0 auto;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page { gap: 7px; }\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-search-row {\n  display: flex;\n  flex: 0 0 auto;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-search-row > .tle-content-find-row,\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-search-row > .tle-content-replace-row {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  gap: 6px;\n  width: 100%;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-find-row > .tle-search-input-wrap {\n  flex: 1 1 auto;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-find-row > .tle-search-input-wrap input,\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-replace-label > input {\n  flex: 1 1 auto;\n  width: 100%;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-find-row > button,\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-replace-row > button {\n  flex: 0 0 auto;\n  white-space: nowrap;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-replace-label {\n  display: flex;\n  flex: 1 1 auto;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-replace-label > span {\n  flex: 0 0 auto;\n  white-space: nowrap;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-controls {\n  display: flex;\n  flex: 0 0 auto;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n  overflow: visible;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-action-row {\n  display: flex;\n  flex: 0 0 auto;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-scope-select {\n  flex: 1 1 220px;\n  width: auto;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-backup-button {\n  flex: 0 0 auto;\n  white-space: nowrap;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-rule-details {\n  flex: 0 0 auto;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-selection-tools {\n  display: flex;\n  flex: 0 0 auto;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-result-list {\n  flex: 1 1 auto;\n  min-height: 0 !important;\n  overflow: auto;\n  overscroll-behavior: contain;\n}\n#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-status { flex: 0 0 auto; }\n#tle-organizer-panel .tle-quick-manager .tle-quick-list { flex: 1 1 auto; min-height: 0; }\n.tle-worldbook-filter-bar {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  gap: 5px;\n  min-width: 0;\n  max-width: 100%;\n  overflow-x: auto;\n  overflow-y: hidden;\n  padding: 0 1px 3px;\n  overscroll-behavior-x: contain;\n  -webkit-overflow-scrolling: touch;\n  scrollbar-width: thin;\n}\n.tle-worldbook-filter-bar[hidden] { display: none !important; }\n.tle-worldbook-filter {
  flex: 0 0 auto;
  padding: 5px 9px !important;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%)) !important;
  border-radius: 999px;
  background: rgb(127 127 127 / 8%);
  font-size: .82em !important;
  white-space: nowrap;
}
.tle-worldbook-filter[aria-pressed="true"] {
  border-color: var(--SmartThemeQuoteColor, currentColor) !important;
  background: rgb(127 127 127 / 15%);
}
.tle-quick-item-status.is-global {\n  color: var(--SmartThemeQuoteColor, inherit);\n  border-color: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 35%, transparent);\n}\n@media (max-width: 700px) {\n#tle-organizer-panel { padding: 12px; gap: 10px; }\n#tle-organizer-panel > .tle-search-heading {\n    flex-wrap: nowrap;\n    align-items: center;\n    gap: 7px;\n    row-gap: 0;\n  }\n#tle-organizer-panel > .tle-search-heading .tle-search-heading-copy {\n    order: 0;\n    flex: 0 0 auto;\n    min-width: 0;\n  }\n#tle-organizer-panel > .tle-search-heading .tle-search-subtitle { display: none; }\n#tle-organizer-panel > .tle-search-heading .tle-organizer-tabs {\n    order: 1;\n    flex: 1 1 auto;\n    justify-content: flex-start;\n    gap: 2px;\n  }\n#tle-organizer-panel > .tle-search-heading .tle-organizer-tab { padding-inline: 6px; }\n#tle-organizer-panel > .tle-search-heading .tle-search-heading-tools {\n    order: 2;\n    flex: 0 0 auto;\n    margin-inline-start: auto;\n  }\n}\n.tle-search-highlight {\n  outline: 3px solid var(--SmartThemeQuoteColor, #78b7ff) !important;\n  outline-offset: -2px !important;\n  box-shadow: 0 0 0 5px rgb(120 183 255 / 22%) !important;\n  scroll-margin-block: 64px;\n}\n.tle-search-location {\n  padding: 8px 10px;\n  margin: 6px 0;\n  border-radius: 8px;\n  background: rgb(120 183 255 / 18%);\n  overflow-wrap: anywhere;\n}\n.tle-quick-manager .tle-organizer-workspace,\n      .tle-quick-manager .tle-organizer-pane {\n        display: contents;\n      }\n.tle-quick-manager .tle-organizer-pane-title { display: none; }\n@media screen and (min-width: 1001px) {\n.tle-quick-manager .tle-organizer-workspace {\n          display: grid;\n          grid-template-columns: minmax(138px, .78fr) minmax(168px, .92fr) minmax(360px, 2.3fr);\n          column-gap: 0;\n          row-gap: 0;\n          flex: 1 1 auto;\n          min-width: 0;\n          min-height: 0;\n        }\n.tle-quick-manager .tle-organizer-pane {\n          display: flex;\n          flex-direction: column;\n          gap: 8px;\n          min-width: 0;\n          min-height: 0;\n          overflow: hidden;\n          padding: 10px;\n          border: 0;\n          border-radius: 0;\n          background: transparent;\n        }\n.tle-quick-manager .tle-organizer-pane-title {\n          display: block;\n          flex: 0 0 auto;\n          width: 100%;\n          min-width: 0;\n          box-sizing: border-box;\n        }\n}";
  (doc.head || doc.documentElement).appendChild(style);

  const element = doc.createElement('section');
  element.id = 'tle-organizer-panel';
  element.className = 'drawer-content closedDrawer';
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', '整理侠');
  element.setAttribute('aria-hidden', 'true');
  element.innerHTML = \`
    <header class="tle-search-heading">
      <div class="tle-search-heading-copy">
        <h2 class="tle-search-title">整理侠</h2>
        <div class="tle-search-subtitle">资源分组 · 原生资源管理</div>
      </div>
      <nav class="tle-organizer-tabs" aria-label="整理侠功能" role="tablist">
        <button type="button" class="menu_button tle-organizer-tab" data-page="resources" aria-current="page" aria-pressed="true" role="tab">资源管理</button>
        <button type="button" class="menu_button tle-organizer-tab" data-page="content" aria-current="false" aria-pressed="false" role="tab">内容处理</button>
      </nav>
      <div class="tle-search-heading-tools">
        <div class="tle-quick-backup-row">
          <button type="button" class="menu_button tle-quick-icon-action" data-action="refresh" title="刷新" aria-label="刷新"><i class="fa-solid fa-rotate" aria-hidden="true"></i></button>
          <button type="button" class="menu_button tle-quick-icon-action" data-action="export" title="备份分组" aria-label="备份分组"><i class="fa-solid fa-file-export" aria-hidden="true"></i></button>
          <button type="button" class="menu_button tle-quick-icon-action" data-action="import" title="导入分组" aria-label="导入分组"><i class="fa-solid fa-file-import" aria-hidden="true"></i></button>
        </div>
        <button type="button" class="menu_button tle-quick-icon-action" data-action="close" title="关闭整理侠" aria-label="关闭整理侠"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
    </header>
    <div class="tle-organizer-resources tle-quick-manager" data-role="resource-page">
      <section class="tle-organizer-resource-page" aria-label="资源整理">
        <div class="tle-organizer-workspace">
          <nav class="tle-organizer-pane tle-organizer-category-pane" aria-label="资源分类">
            <strong class="tle-organizer-pane-title standoutHeader">资源类型</strong>
            <div class="tle-quick-category-row">
              <div class="flex-container flexWrap tle-quick-tabs tle-v3-category-list" data-role="categories"></div>
            </div>
          </nav>
          <aside class="tle-organizer-pane tle-organizer-group-pane" aria-label="资源分组">
            <div class="tle-quick-group-heading">
              <strong class="tle-organizer-pane-title standoutHeader" data-role="group-title">分组目录</strong>
              <button type="button" class="menu_button tle-quick-icon-action" data-action="add-group" aria-label="新建分组" title="新建分组"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>
            </div>
            <div class="tle-quick-group-editor tle-v3-group-editor" data-role="group-editor" hidden>
              <div class="tle-quick-group-create-row">
                <input class="text_pole" data-role="group-name" maxlength="80" placeholder="分组名称" aria-label="分组名称">
                <input class="text_pole" data-role="group-keyword" maxlength="160" placeholder="关键词（可选）" aria-label="关键词（可选）">
                <input class="text_pole" data-role="group-icon" maxlength="12" placeholder="图标（可选）" aria-label="图标（可选）">
                <div class="tle-quick-group-actions tle-v3-group-editor-actions">
                  <button type="button" class="menu_button" data-action="cancel-group">取消</button>
                  <button type="button" class="menu_button" data-action="save-group">保存</button>
                </div>
              </div>
            </div>
            <div class="tle-quick-group-actions tle-v3-group-tools" data-role="group-tools" hidden>
              <label class="checkbox_label"><input data-role="select-all-groups" type="checkbox">全选</label>
              <span class="tle-quick-filter-count tle-v3-group-tools-count" data-role="selected-group-count">已选 0 个</span>
              <button type="button" class="menu_button" data-action="delete-selected-groups" disabled>删除分组</button>
              <button type="button" class="menu_button" data-action="auto-group" disabled>自动分组</button>
              <button type="button" class="menu_button" data-action="import-theme-manager" hidden>读取主题管理分组</button>
            </div>
            <div class="tle-quick-filter-bar tle-v3-group-list" data-role="groups"></div>
          </aside>
          <section class="tle-organizer-pane tle-organizer-resource-pane" aria-label="资源列表">
            <div class="tle-content-heading standoutHeader flex-container alignItemsCenter justifySpaceBetween">
              <strong>资源列表</strong>
              <small class="tle-v3-resource-count" data-role="count">0 项资源</small>
            </div>
            <div class="tle-organizer-resource-search-row">
              <input class="text_pole flex1 tle-v3-resource-search" data-role="search" type="search" placeholder="搜索资源…" aria-label="搜索资源">
              <label class="checkbox_label tle-v3-select-all"><input data-role="select-all" type="checkbox">全选</label>
            </div>
            <div class="tle-quick-toolbar">
              <select class="text_pole tle-v3-assign-select" data-role="assign-group" aria-label="批量分组"></select>
            </div>
            <div class="tle-quick-operations">
              <button type="button" class="menu_button" data-action="assign" disabled>分配分组</button>
              <button type="button" class="menu_button" data-action="delete" disabled><i class="fa-regular fa-trash-can" aria-hidden="true"></i><span>删除选中</span></button>
            </div>
            <div class="tle-worldbook-filter-bar tle-v3-world-info-toolbar" data-role="world-info-toolbar" hidden>
              <div class="tle-v3-world-info-filters" data-role="world-info-filters"></div>
              <button type="button" class="menu_button" data-action="scan-world-info" hidden>扫描绑定</button>
            </div>
            <div class="tle-quick-list tle-v3-resource-list tle-organizer-resource-list" data-role="list"></div>
            <small class="tle-quick-status tle-v3-organizer-status" data-role="status" role="status" aria-live="polite"></small>
          </section>
        </div>
      </section>
    </div>
    <div data-role="content-slot" hidden></div>
    <input class="tle-v3-hidden-file" data-role="import-file" type="file" accept="application/json,.json">
  \`;

    const categoriesRoot = element.querySelector('[data-role="categories"]');
  const groupsRoot = element.querySelector('[data-role="groups"]');
  const groupTitle = element.querySelector('[data-role="group-title"]');
  const groupEditor = element.querySelector('[data-role="group-editor"]');
  const groupName = element.querySelector('[data-role="group-name"]');
  const groupKeyword = element.querySelector('[data-role="group-keyword"]');
  const groupIcon = element.querySelector('[data-role="group-icon"]');
  const groupTools = element.querySelector('[data-role="group-tools"]');
  const selectAllGroups = element.querySelector('[data-role="select-all-groups"]');
  const selectedGroupCount = element.querySelector('[data-role="selected-group-count"]');
  const deleteSelectedGroupsButton = element.querySelector('[data-action="delete-selected-groups"]');
  const autoGroupButton = element.querySelector('[data-action="auto-group"]');
  const importThemeManagerButton = element.querySelector('[data-action="import-theme-manager"]');
  const searchInput = element.querySelector('[data-role="search"]');
  const selectAll = element.querySelector('[data-role="select-all"]');
  const count = element.querySelector('[data-role="count"]');
  const assignSelect = element.querySelector('[data-role="assign-group"]');
  const assignButton = element.querySelector('[data-action="assign"]');
  const deleteButton = element.querySelector('[data-action="delete"]');
  const refreshButton = element.querySelector('[data-action="refresh"]');
  const status = element.querySelector('[data-role="status"]');
  const list = element.querySelector('[data-role="list"]');
  const importFile = element.querySelector('[data-role="import-file"]');
  const worldInfoToolbar = element.querySelector('[data-role="world-info-toolbar"]');
  const worldInfoFilters = element.querySelector('[data-role="world-info-filters"]');
  const worldInfoScanButton = element.querySelector('[data-action="scan-world-info"]');
  const resourcePage = element.querySelector('[data-role="resource-page"]');
  const contentSlot = element.querySelector('[data-role="content-slot"]');
  const pageTabs = [...element.querySelectorAll('button[data-page]')];

  let contentPage = null;
  let contentBusy = false;
  let currentPage = 'resources';

  let category = 'themes';
  let groupFilter = 'all';
  let characterFilter = 'all';
  let worldInfoFilter = 'all';
  let worldInfoMeta = resourceCatalog.getWorldInfoMeta?.() || { unloadedCount: 0 };
  let worldInfoScanBusy = false;
  let worldInfoScanProgress = '';
  let groups = resourceCatalog.readGroups();
  let resources = [];
  let chatFailures = [];
  let selected = new Set();
  let busy = false;
  let refreshQueued = false;
  let editingGroupId = null;
  let selectedGroupIds = new Set();
  let closeHandler = () => {};

  function moduleId() {
    if (category === 'chats') return '';
    return category === 'themes' ? 'theme' : category;
  }

  function contentScopeState(inventory) {
    return resolveOrganizerContentScopeState({
      category,
      resources,
      visibleResources: visibleResources(),
      selected,
      inventory,
    });
  }

  function switchPage(page) {
    if (!['resources', 'content'].includes(page) || contentBusy || signal.aborted) return false;
    currentPage = page;
    resourcePage.hidden = page !== 'resources';
    contentSlot.hidden = page !== 'content';
    if (contentPage) contentPage.element.hidden = page !== 'content';
    for (const tab of pageTabs) {
      tab.setAttribute('aria-current', tab.dataset.page === page ? 'page' : 'false');
      tab.setAttribute('aria-selected', String(tab.dataset.page === page));
      tab.setAttribute('aria-pressed', String(tab.dataset.page === page));
    }
    if (page === 'content') {
      if (!contentPage) {
        contentPage = createOrganizerContentPage({
          host,
          signal,
          scopeState: inventory => contentScopeState(inventory),
          onBusy(value) {
            contentBusy = value;
            for (const tab of pageTabs) tab.disabled = value;
            element.querySelector('[data-action="close"]').disabled = value;
          },
        });
        contentSlot.append(contentPage.element);
      }
      contentPage.element.hidden = false;
      contentPage.contextChanged();
      void contentPage.activate();
    }
    return true;
  }

  function matchesWorldInfoFilter(item, filter = worldInfoFilter) {
    const binding = item?.binding || {};
    const hasOrphan = item?.statusLabel === '疑似孤儿' || item?.statusLabel === '含遗留关联';
    if (filter === 'bound') return Boolean(binding.bound);
    if (filter === 'unbound') return !binding.bound && !binding.orphan?.length && !worldInfoMeta.unloadedCount;
    if (filter === 'orphan') return hasOrphan;
    if (filter === 'global') return Boolean(binding.global);
    return true;
  }

  function renderWorldInfoFilters() {
    worldInfoToolbar.hidden = category !== 'worldInfo';
    if (category !== 'worldInfo') {
      worldInfoFilters.replaceChildren();
      worldInfoScanButton.hidden = true;
      return;
    }
    worldInfoMeta = resourceCatalog.getWorldInfoMeta?.() || worldInfoMeta || { unloadedCount: 0 };
    const unloadedCount = Number(worldInfoMeta.unloadedCount || 0);
    const filters = [['all', '全部'], ['bound', '已绑定'], ['unbound', '未绑定'],
      ['orphan', '疑似孤儿'], ['global', '全局启用']];
    worldInfoFilters.replaceChildren();
    for (const [id, label] of filters) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.dataset.action = 'world-filter';
      button.dataset.filter = id;
      button.setAttribute('aria-pressed', String(worldInfoFilter === id));
      button.textContent = label + ' · ' + resources.filter(item => matchesWorldInfoFilter(item, id)).length;
      if (id === 'unbound' && unloadedCount) {
        button.title = '仍有 ' + unloadedCount + ' 张角色卡未加载；扫描完成前不将未知绑定误判为未绑定。';
      }
      worldInfoFilters.appendChild(button);
    }
    worldInfoScanButton.hidden = unloadedCount === 0;
    worldInfoScanButton.disabled = busy || worldInfoScanBusy;
    worldInfoScanButton.textContent = worldInfoScanBusy ? '扫描 ' + worldInfoScanProgress : '扫描绑定 · ' + unloadedCount;
  }

  function visibleResources() {
    const query = String(searchInput.value || '').trim().toLocaleLowerCase();
    const groupModule = moduleId();
    return resources.filter(item => {
      if (category === 'worldInfo' && !matchesWorldInfoFilter(item)) return false;
      if (category === 'chats' && characterFilter !== 'all' && item.avatar !== characterFilter) return false;
      if (groupModule && groupFilter !== 'all') {
        const assignment = resourceCatalog.assignmentFor(groups, groupModule, item.key);
        if (groupFilter === 'ungrouped' ? Boolean(assignment) : assignment !== groupFilter) return false;
      }
      if (!query) return true;
      const haystack = [
        item.label, item.value, item.detail, item.search, item.chatName,
        item.characterName, item.fileName,
      ].filter(Boolean).join(' ').toLocaleLowerCase();
      return haystack.includes(query);
    });
  }

  function renderCategories() {
    categoriesRoot.replaceChildren();
    for (const item of CATEGORIES) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'menu_button tle-v3-category-button';
      button.dataset.category = item.id;
      button.setAttribute('aria-current', category === item.id ? 'page' : 'false');
      button.setAttribute('aria-pressed', String(category === item.id));
      const icon = doc.createElement('i');
      icon.className = item.icon;
      icon.setAttribute('aria-hidden', 'true');
      const label = doc.createElement('span');
      label.textContent = item.label;
      button.append(icon, label);
      categoriesRoot.appendChild(button);
    }
  }

  function renderGroupList() {
    const grouped = Boolean(moduleId());
    groupTitle.textContent = category === 'chats' ? '角色' : '资源分组';
    element.querySelector('[data-action="add-group"]').hidden = !grouped;
    groupTools.hidden = !grouped;
    importThemeManagerButton.hidden = category !== 'themes';
    groupEditor.hidden = true;
    groupsRoot.replaceChildren();
    const makeRow = (id, label, meta, selectedState, actions = null, groupSelect = null) => {
      const row = doc.createElement('div');
      row.className = 'tle-quick-filter-item tle-v3-group-row';
      if (groupSelect) row.classList.add('has-group-select');
      const choose = doc.createElement('button');
      choose.type = 'button';
      choose.className = 'menu_button tle-quick-filter';
      choose.dataset.action = category === 'chats' ? 'select-character' : 'select-group';
      if (category === 'chats') choose.dataset.characterId = id;
      else choose.dataset.groupId = id;
      choose.setAttribute('aria-pressed', String(selectedState));
      const copy = doc.createElement('span');
      copy.className = 'tle-quick-filter-label tle-v3-group-copy';
      const name = doc.createElement('span');
      name.className = 'tle-v3-group-name';
      name.textContent = label;
      copy.appendChild(name);
      if (meta) {
        const detail = doc.createElement('span');
        detail.className = 'tle-quick-filter-count tle-v3-group-meta';
        detail.textContent = meta;
        copy.appendChild(detail);
      }
      choose.appendChild(copy);
      if (groupSelect) {
        const selectLabel = doc.createElement('label');
        selectLabel.className = 'tle-quick-filter-select';
        selectLabel.appendChild(groupSelect);
        row.appendChild(selectLabel);
      }
      row.appendChild(choose);
      if (actions) row.appendChild(actions);
      groupsRoot.appendChild(row);
    };

    if (category === 'chats') {
      const characterMap = new Map();
      for (const item of resources) {
        const id = item.avatar;
        const current = characterMap.get(id) || { label: item.characterName || id, count: 0 };
        current.count++;
        characterMap.set(id, current);
      }
      for (const failure of chatFailures) {
        const id = failure.avatar;
        if (!characterMap.has(id)) characterMap.set(id, { label: failure.characterName || id, count: 0, failed: true });
      }
      makeRow('all', '全部角色', resources.length + ' 个聊天文件', characterFilter === 'all');
      for (const [id, item] of characterMap) {
        makeRow(id, item.label, item.failed ? '读取失败' : item.count + ' 个聊天文件', characterFilter === id);
      }
      return;
    }

    const module = moduleId();
    const groupsForModule = resourceCatalog.groupsFor(groups, module);
    selectedGroupIds = new Set([...selectedGroupIds].filter(id => groupsForModule.some(group => group.id === id)));
    selectAllGroups.disabled = busy || !groupsForModule.length;
    selectAllGroups.checked = groupsForModule.length > 0 && groupsForModule.every(group => selectedGroupIds.has(group.id));
    selectedGroupCount.textContent = '已选 ' + selectedGroupIds.size + ' 个';
    deleteSelectedGroupsButton.disabled = busy || selectedGroupIds.size === 0;
    autoGroupButton.disabled = busy || resources.length === 0;
    const assigned = Object.values(groups.assignments?.[module] || {});
    const ungroupedCount = resources.filter(item =>
      !resourceCatalog.assignmentFor(groups, module, item.key)).length;
    makeRow('all', '全部资源', resources.length + ' 项', groupFilter === 'all');
    makeRow('ungrouped', '未分组', ungroupedCount + ' 项', groupFilter === 'ungrouped');
    for (const group of groupsForModule) {
      const assignedCount = assigned.filter(id => id === group.id).length;
      const actions = doc.createElement('div');
      actions.className = 'tle-quick-group-actions';
      const edit = doc.createElement('button');
      edit.type = 'button';
      edit.className = 'menu_button tle-quick-icon-action tle-v3-icon-button';
      edit.dataset.action = 'edit-group';
      edit.dataset.groupId = group.id;
      edit.setAttribute('aria-label', '编辑分组 ' + group.name);
      edit.title = '编辑';
      edit.innerHTML = '<i class="fa-solid fa-pen" aria-hidden="true"></i>';
      const remove = doc.createElement('button');
      remove.type = 'button';
      remove.className = 'menu_button tle-quick-icon-action tle-v3-icon-button';
      remove.dataset.action = 'delete-group';
      remove.dataset.groupId = group.id;
      remove.setAttribute('aria-label', '删除分组 ' + group.name);
      remove.title = '删除分组';
      remove.innerHTML = '<i class="fa-regular fa-trash-can" aria-hidden="true"></i>';
      actions.append(edit, remove);
      const groupSelect = doc.createElement('input');
      groupSelect.type = 'checkbox';
      groupSelect.className = 'tle-v3-group-check';
      groupSelect.dataset.groupSelectId = group.id;
      groupSelect.checked = selectedGroupIds.has(group.id);
      groupSelect.disabled = busy;
      groupSelect.setAttribute('aria-label', '选择分组 ' + group.name);
      makeRow(group.id, (group.icon ? group.icon + ' ' : '') + group.name,
        [group.keyword, assignedCount + ' 项'].filter(Boolean).join(' · '),
        groupFilter === group.id, actions, groupSelect);
    }
  }

  function renderAssignOptions() {
    assignSelect.replaceChildren();
    const module = moduleId();
    if (!module) {
      assignSelect.hidden = true;
      assignButton.hidden = true;
      return;
    }
    assignSelect.hidden = false;
    assignButton.hidden = false;
    const placeholder = doc.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '移出分组';
    assignSelect.appendChild(placeholder);
    for (const group of resourceCatalog.groupsFor(groups, module)) {
      const option = doc.createElement('option');
      option.value = group.id;
      option.textContent = (group.icon ? group.icon + ' ' : '') + group.name;
      assignSelect.appendChild(option);
    }
  }

  function renderResources() {
    const filtered = visibleResources();
    const fragment = doc.createDocumentFragment();
    for (const item of filtered) {
      const row = doc.createElement('label');
      row.className = 'tle-quick-item checkbox_label tle-v3-resource-row tle-organizer-resource-row';
      if (category === 'themes') row.classList.add('tle-v3-theme-row');
      if (category === 'backgrounds') row.classList.add('tle-v3-background-row');
      if (category === 'chats') row.classList.add('tle-v3-chat-row');
      const disabled = busy || item.disabled === true || item.isCurrent === true;
      row.setAttribute('aria-disabled', String(disabled));
      const checkbox = doc.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'tle-quick-item-check tle-v3-resource-check';
      if (category === 'themes') checkbox.classList.add('tle-v3-theme-check');
      checkbox.dataset.resourceKey = item.key;
      checkbox.checked = selected.has(item.key);
      checkbox.disabled = disabled;
      const copy = doc.createElement('span');
      copy.className = 'tle-quick-item-copy tle-v3-resource-copy';
      const name = doc.createElement('span');
      name.className = 'tle-quick-item-title tle-v3-resource-name';
      name.textContent = item.label || item.chatName || item.value || '未命名资源';
      const detail = doc.createElement('span');
      detail.className = 'tle-quick-item-detail tle-v3-resource-detail';
      if (category === 'chats') {
        detail.textContent = [
          item.characterName,
          item.messageCount ? item.messageCount + ' 条消息' : '',
          item.fileSize,
          item.timestamp ? new Date(item.timestamp).toLocaleString() : '',
        ].filter(Boolean).join(' · ');
      } else {
        detail.textContent = item.detail || item.search || '';
      }
      copy.append(name, detail);
      row.append(checkbox);
      if (category === 'backgrounds' && item.previewUrl) {
        const preview = doc.createElement('img');
        preview.className = 'tle-v3-resource-preview';
        preview.alt = '';
        preview.loading = 'lazy';
        preview.decoding = 'async';
        preview.referrerPolicy = 'no-referrer';
        preview.src = String(item.previewUrl);
        preview.addEventListener('error', () => preview.remove(), { once: true });
        const previewWrap = doc.createElement('span');
        previewWrap.className = 'tle-quick-avatar';
        previewWrap.appendChild(preview);
        row.appendChild(previewWrap);
      }
      if (item.avatarUrl) {
        row.classList.add('has-avatar');
        const avatar = doc.createElement('img');
        avatar.className = 'tle-v3-resource-avatar';
        avatar.alt = '';
        avatar.loading = 'lazy';
        avatar.decoding = 'async';
        avatar.referrerPolicy = 'no-referrer';
        avatar.src = String(item.avatarUrl);
        avatar.addEventListener('error', () => avatar.remove(), { once: true });
        const avatarWrap = doc.createElement('span');
        avatarWrap.className = 'tle-quick-avatar';
        avatarWrap.appendChild(avatar);
        row.appendChild(avatarWrap);
      }
      row.appendChild(copy);
      const statusLabel = item.statusLabel || (item.isCurrent ? '当前聊天' : item.active ? '正在使用' : '');
      if (statusLabel) {
        const badge = doc.createElement('span');
        badge.className = 'tle-quick-item-status tle-v3-resource-status';
        badge.textContent = statusLabel;
        row.appendChild(badge);
      }
      fragment.appendChild(row);
    }
    list.replaceChildren(fragment);
    if (!filtered.length) {
      const empty = doc.createElement('div');
      empty.className = 'tle-quick-empty tle-v3-empty';
      empty.textContent = resources.length ? '当前筛选条件下没有资源。' : '当前分类没有可管理的资源。';
      list.appendChild(empty);
    }
    const selectable = filtered.filter(item => !item.disabled && !item.isCurrent);
    selectAll.disabled = busy || selectable.length === 0;
    selectAll.checked = selectable.length > 0 && selectable.every(item => selected.has(item.key));
    count.textContent = filtered.length + ' 项资源 · 已选 ' + selected.size + ' 项';
    const deleteSupported = ['themes', 'backgrounds', 'chats', 'character', 'preset', 'reasoning', 'persona', 'worldInfo'].includes(category);
    const selectedResources = resources.filter(item => selected.has(item.key));
    const reservedOnly = ['preset', 'reasoning'].includes(category) && selectedResources.length > 0 &&
      selectedResources.every(item =>
        String(item.value || '').toLocaleLowerCase() === 'gui' ||
        String(item.label || '').toLocaleLowerCase() === 'gui'
      );
    deleteButton.hidden = !deleteSupported;
    deleteButton.disabled = busy || !selected.size || !deleteSupported || reservedOnly;
    deleteButton.title = reservedOnly ? 'GUI 预设是酒馆原生保留项，不能删除。' : '删除选中资源';
    assignButton.disabled = busy || !selected.size || !moduleId();
  }

  function render() {
    renderCategories();
    renderGroupList();
    renderAssignOptions();
    renderWorldInfoFilters();
    renderResources();
    refreshButton.disabled = busy;
  }

  function setStatus(message) {
    status.textContent = String(message || '');
  }

  async function refresh() {
    if (signal.aborted) return false;
    if (busy) {
      refreshQueued = true;
      return false;
    }
    busy = true;
    const requestedCategory = category;
    selected.clear();
    setStatus('正在读取资源目录…');
    render();
    try {
      groups = resourceCatalog.readGroups();
      if (requestedCategory === 'themes') {
        const result = await host.listThemes();
        if (signal.aborted) return false;
        if (category !== requestedCategory) { refreshQueued = true; return false; }
        const active = host.getActiveTheme();
        resources = result.map(item => ({
          ...item,
          active: item.value === active,
          statusLabel: item.value === active ? '正在使用' : '',
        }));
        chatFailures = [];
      } else if (requestedCategory === 'preset' || requestedCategory === 'reasoning' ||
          requestedCategory === 'worldInfo' || requestedCategory === 'character' ||
          requestedCategory === 'persona') {
        const result = await resourceCatalog.listForManagement(requestedCategory);
        if (signal.aborted) return false;
        if (category !== requestedCategory) { refreshQueued = true; return false; }
        resources = [...result];
        if (requestedCategory === 'worldInfo') worldInfoMeta = resourceCatalog.getWorldInfoMeta?.() || worldInfoMeta;
        chatFailures = [];
      } else if (requestedCategory === 'backgrounds') {
        const result = await resourceManagement.listBackgrounds({ signal });
        if (signal.aborted) return false;
        if (category !== requestedCategory) { refreshQueued = true; return false; }
        resources = [...result];
        chatFailures = [];
      } else {
        const result = await resourceManagement.listCharacterChatFiles({ signal });
        if (signal.aborted) return false;
        if (category !== requestedCategory) { refreshQueued = true; return false; }
        resources = [...result.entries];
        chatFailures = [...result.failures];
      }
      setStatus(chatFailures.length
        ? '已读取 ' + resources.length + ' 个聊天文件；' + chatFailures.length + ' 个角色读取失败。'
        : '');
      render();
      return true;
    } catch (error) {
      if (category !== requestedCategory) {
        refreshQueued = true;
        return false;
      }
      if (error?.name !== 'AbortError') setStatus('读取失败：' + (error?.message || error));
      resources = [];
      chatFailures = [];
      render();
      return false;
    } finally {
      busy = false;
      if (refreshQueued && !signal.aborted) {
        refreshQueued = false;
        void refresh();
      } else {
        render();
      }
    }
  }

  function saveGroups(next) {
    groups = resourceCatalog.saveGroups(next);
    render();
  }

  function openGroupEditor(group = null) {
    editingGroupId = group?.id || null;
    groupName.value = group?.name || '';
    groupKeyword.value = group?.keyword || '';
    groupIcon.value = group?.icon || '';
    groupEditor.hidden = false;
    groupName.focus();
  }

  function saveGroupEditor() {
    const name = groupName.value.trim();
    if (!name) {
      setStatus('分组名称不能为空。');
      groupName.focus();
      return false;
    }
    const module = moduleId();
    if (!module) return false;
    const next = cloneGroups(groups);
    const list = next.groupsByModule[module] || (next.groupsByModule[module] = []);
    if (editingGroupId) {
      const index = list.findIndex(item => item.id === editingGroupId);
      if (index < 0) return false;
      list[index] = { ...list[index], name, keyword: groupKeyword.value.trim(), icon: groupIcon.value.trim() };
    } else {
      list.push({
        id: makeGroupId(win), name, keyword: groupKeyword.value.trim(),
        icon: groupIcon.value.trim(), collapsed: false,
      });
    }
    saveGroups(next);
    groupEditor.hidden = true;
    editingGroupId = null;
    setStatus('分组已保存。');
    return true;
  }

  function deleteGroups(groupIds) {
    const module = moduleId();
    if (!module || !Array.isArray(groupIds) || !groupIds.length) return false;
    const result = resourceCatalog.deleteGroups(groups, module, groupIds);
    if (!result.deletedGroups.length) return false;
    const names = result.deletedGroups.slice(0, 5).map(group => group.name).join('、');
    const extra = result.deletedGroups.length > 5 ? ' 等另外 ' + (result.deletedGroups.length - 5) + ' 个分组' : '';
    const message = '确定删除 ' + result.deletedGroups.length + ' 个分组（' + names + extra + '）？' +
      '将有 ' + result.ungroupedCount + ' 项资源移回「未分组」。资源文件本身不会删除。';
    if (!host.confirm(message)) return false;
    groups = resourceCatalog.saveGroups(result.data);
    if (result.deletedGroups.some(group => group.id === groupFilter)) groupFilter = 'all';
    selectedGroupIds.clear();
    setStatus('已删除 ' + result.deletedGroups.length + ' 个分组；' + result.ungroupedCount + ' 项资源已移回未分组，资源文件未删除。');
    render();
    return true;
  }

  function deleteGroup(groupId) {
    return deleteGroups([groupId]);
  }

  function autoGroupResources() {
    const module = moduleId();
    if (!module || busy || !resources.length) return false;
    const result = runAutoGroupResources({
      groups: resourceCatalog.groupsFor(groups, module),
      assignments: groups.assignments?.[module] || {},
      entries: resources.map(item => ({
        key: item.key,
        label: item.label || item.value || item.fileName || item.chatName || '',
      })),
      createId: (name, currentGroups) => createStableResourceGroupId(name, currentGroups),
    });
    const stats = result.stats;
    if (!stats.keywordMoved && !stats.created && !stats.moved) {
      setStatus('没有可自动归组的新资源；已有手动归属保持不变。');
      return false;
    }
    const next = cloneGroups(groups);
    next.groupsByModule[module] = result.groups.map(group => ({ ...group }));
    next.assignments[module] = { ...result.assignments };
    groups = resourceCatalog.saveGroups(next);
    selected.clear();
    groupFilter = 'all';
    setStatus('自动分组完成：关键词归入 ' + stats.keywordMoved + ' 项；识别 ' +
      stats.candidates + ' 组共同前缀，创建 ' + stats.created + ' 个分组，按前缀归入 ' +
      stats.moved + ' 项；保留已有归属 ' + stats.preserved + ' 项。');
    render();
    return true;
  }

  function importThemeManagerGroups() {
    if (moduleId() !== 'theme' || busy) return false;
    try {
      const source = resourceCatalog.readThemeManagerSource();
      const converted = convertThemeManagerGroups(source);
      if (!converted.groups.length) throw new Error('Theme Manager Lite v2 中没有可导入的主题分组。');
      const currentCount = resourceCatalog.groupsFor(groups, 'theme').length;
      const next = cloneGroups(groups);
      next.groupsByModule.theme = converted.groups.map(group => ({ ...group }));
      next.assignments.theme = { ...converted.assignments };
      const present = new Set(resources.map(item => item.key));
      const missing = Object.keys(next.assignments.theme).filter(key => !present.has(key)).length;
      const message = [
        '检测到 ' + converted.groups.length + ' 个 Theme Manager Lite 分组、' + Object.keys(converted.assignments).length + ' 条主题归属。',
        '确认后只替换 TLE「UI 主题」分类的 ' + currentCount + ' 个分组及归属，其他分类完全不变。',
        missing
          ? missing + ' 个主题当前未安装或不可见，归属会保留，之后可匹配同名主题。'
          : '所有主题归属均能在当前主题列表中找到。',
        '此操作只读取 Theme Manager Lite 数据，不会修改来源脚本或其本地设置。',
      ].join('\n');
      if (!host.confirm(message)) return false;
      groups = resourceCatalog.saveGroups(next);
      groupFilter = 'all';
      selectedGroupIds.clear();
      selected.clear();
      setStatus('已导入 ' + converted.groups.length + ' 个主题分组、' +
        Object.keys(converted.assignments).length + ' 条主题归属；其他分类未改变。');
      render();
      return true;
    } catch (error) {
      setStatus('读取主题管理分组失败：' + (error?.message || error));
      return false;
    }
  }

  function assignSelected() {
    const module = moduleId();
    if (!module || !selected.size) return false;
    let next = groups;
    for (const key of selected) next = resourceCatalog.setAssignment(next, module, key, assignSelect.value);
    saveGroups(next);
    setStatus(assignSelect.value ? '已更新分组归属。' : '已移出分组。');
    return true;
  }

  async function scanWorldInfoBindings() {
    if (busy || signal.aborted || category !== 'worldInfo') return false;
    if (typeof resourceCatalog.scanWorldInfo !== 'function') {
      setStatus('当前 Core 未提供安全的角色卡绑定扫描接口。');
      return false;
    }
    busy = true;
    worldInfoScanBusy = true;
    worldInfoScanProgress = '';
    render();
    setStatus('正在准备世界书绑定扫描…');
    try {
      const result = await resourceCatalog.scanWorldInfo({
        onProgress(progress) {
          worldInfoScanProgress = progress.current + '/' + progress.total;
          worldInfoScanButton.textContent = '扫描 ' + worldInfoScanProgress;
          setStatus('正在读取角色卡元数据 ' + worldInfoScanProgress + '…');
        },
      });
      if (signal.aborted || category !== 'worldInfo') return false;
      resources = [...result.entries];
      worldInfoMeta = result.meta;
      selected = new Set([...selected].filter(key => resources.some(item => item.key === key)));
      setStatus(result.remaining
        ? '扫描结束：已读取 ' + result.loaded + ' 张，仍有 ' + result.remaining + ' 张未加载。'
        : '已读取 ' + result.loaded + ' 张角色卡，主要世界书绑定已重新核对。');
      if (result.failed) setStatus(status.textContent + ' 读取失败 ' + result.failed + ' 张。');
      return true;
    } catch (error) {
      if (error?.name !== 'AbortError') setStatus('扫描失败：' + (error?.message || error));
      return false;
    } finally {
      busy = false;
      worldInfoScanBusy = false;
      worldInfoScanProgress = '';
      if (!signal.aborted) render();
    }
  }

  async function deleteSelected() {
    if (busy || signal.aborted) return false;
    const chosen = resources.filter(item => selected.has(item.key) && !item.disabled && !item.isCurrent);
    if (!chosen.length) return false;
    const categoryLabels = {
      themes: 'UI 主题', backgrounds: '背景图片', chats: '角色聊天文件',
      character: '角色卡', preset: '预设', reasoning: '推理格式', persona: 'User 身份',
    };
    const title = categoryLabels[category] || '资源';
    const warning = category === 'worldInfo'
      ? '将通过酒馆原生接口删除，并先清理、保存角色卡的额外世界书绑定；主要绑定由酒馆原生逻辑处理。'
      : '此操作不可撤销。';
    if (!host.confirm('确定删除选中的 ' + chosen.length + ' 个' + title + '吗？' + warning)) return false;
    busy = true;
    render();
    setStatus('正在删除资源…');
    let summary = '';
    let deletionResult = null;
    try {
      if (category === 'themes') {
        const result = await deleteThemes(host, chosen, { signal });
        deletionResult = result;
        summary = '删除完成：成功 ' + result.successfulKeys.length + ' 个，失败 ' + result.failed + ' 个，跳过 ' + result.skipped + ' 个。';
      } else if (category === 'backgrounds') {
        const result = await resourceManagement.deleteBackgrounds(chosen, { signal });
        deletionResult = result;
        summary = '删除完成：成功 ' + result.successfulKeys.length + ' 个，失败 ' + result.failed + ' 个，跳过 ' + result.skipped + ' 个。';
      } else if (category === 'chats') {
        const result = await resourceManagement.deleteCharacterChats(chosen, { signal });
        deletionResult = result;
        summary = '删除完成：成功 ' + result.successfulKeys.length + ' 个，失败 ' + result.failed.length + ' 个，跳过 ' + result.skipped + ' 个。';
        if (result.pointerWarnings.length) summary += ' 默认聊天指针警告 ' + result.pointerWarnings.length + ' 项。';
        if (result.failed.length) summary += ' ' + result.failed[0].label + '：' + result.failed[0].message;
      } else if (['character', 'preset', 'reasoning', 'persona', 'worldInfo'].includes(category)) {
        const result = await resourceManagement.deleteQuickResources(category, chosen, { signal });
        deletionResult = result;
        summary = '删除完成：成功 ' + result.successfulKeys.length + ' 个，失败 ' + result.failed + ' 个，跳过 ' + result.skipped + ' 个。';
        if (result.failures?.length) summary += ' ' + result.failures[0].label + '：' + result.failures[0].message;
      } else {
        summary = '此分类的原生删除接口尚未完成；没有执行任何删除。';
      }
      const groupModule = moduleId();
      const successfulKeys = Array.isArray(deletionResult?.successfulKeys) ? deletionResult.successfulKeys : [];
      if (groupModule && successfulKeys.length) {
        const next = cloneGroups(groups);
        const assignments = next.assignments[groupModule] || {};
        for (const key of successfulKeys) delete assignments[key];
        next.assignments[groupModule] = assignments;
        try {
          saveGroups(next);
        } catch (error) {
          summary += ' 资源已删除，但分组归属清理失败：' + (error?.message || error);
        }
      }
    } catch (error) {
      if (error?.name !== 'AbortError') summary = '删除失败：' + (error?.message || error);
    } finally {
      busy = false;
      await refresh();
      setStatus(summary);
    }
    return true;
  }

  function exportGroups() {
    try {
      const backup = resourceCatalog.createGroupBackup(groups, { exportedAt: new Date().toISOString() });
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = doc.createElement('a');
      anchor.href = url;
      anchor.download = 'tle-organizer-groups-v2.json';
      doc.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setStatus('分组备份已导出。');
    } catch (error) {
      setStatus('导出失败：' + (error?.message || error));
    }
  }

  async function importGroups() {
    const file = importFile.files?.[0];
    importFile.value = '';
    if (!file || signal.aborted) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (signal.aborted) return;
      const normalized = resourceCatalog.normalizeGroupBackup(parsed);
      if (!host.confirm('导入分组备份将替换当前全部分类的分组和归属，是否继续？')) return;
      groups = resourceCatalog.saveGroups(normalized);
      groupFilter = 'all';
      selected.clear();
      render();
      setStatus('分组备份已导入。');
    } catch (error) {
      if (error?.name !== 'AbortError') setStatus('导入失败：' + (error?.message || error));
    }
  }

  element.addEventListener('click', event => {
    const button = event.target.closest?.('button[data-action],button[data-category],button[data-page]');
    if (!button || !element.contains(button)) return;
    if (button.dataset.page) { switchPage(button.dataset.page); return; }
    if (button.dataset.category) {
      if (busy || category === button.dataset.category) return;
      category = button.dataset.category;
      groupFilter = 'all';
      characterFilter = 'all';
      worldInfoFilter = 'all';
      searchInput.value = '';
      selected.clear();
      selectedGroupIds.clear();
      resources = [];
      chatFailures = [];
      render();
      void refresh();
      return;
    }
    if (busy) return;
    const action = button.dataset.action;
    if (action === 'close') closeHandler();
    else if (action === 'refresh') void refresh();
    else if (action === 'delete') void deleteSelected();
    else if (action === 'scan-world-info') void scanWorldInfoBindings();
    else if (action === 'world-filter') {
      worldInfoFilter = button.dataset.filter || 'all';
      selected.clear();
      render();
    }
    else if (action === 'assign') assignSelected();
    else if (action === 'add-group') openGroupEditor();
    else if (action === 'edit-group') {
      const group = resourceCatalog.groupsFor(groups, moduleId()).find(item => item.id === button.dataset.groupId);
      if (group) openGroupEditor(group);
    } else if (action === 'delete-group') deleteGroup(button.dataset.groupId);
    else if (action === 'delete-selected-groups') deleteGroups([...selectedGroupIds]);
    else if (action === 'auto-group') autoGroupResources();
    else if (action === 'import-theme-manager') importThemeManagerGroups();
    else if (action === 'save-group') saveGroupEditor();
    else if (action === 'cancel-group') { groupEditor.hidden = true; editingGroupId = null; }
    else if (action === 'export') exportGroups();
    else if (action === 'import') importFile.click();
    else if (action === 'select-group') {
      groupFilter = button.dataset.groupId;
      selected.clear();
      render();
    } else if (action === 'select-character') {
      characterFilter = button.dataset.characterId;
      selected.clear();
      render();
    }
  }, { signal });

  element.addEventListener('change', event => {
    const target = event.target;
    if (target === importFile) { void importGroups(); return; }
    if (target === selectAllGroups) {
      const module = moduleId();
      const allGroups = module ? resourceCatalog.groupsFor(groups, module) : [];
      if (selectAllGroups.checked) selectedGroupIds = new Set(allGroups.map(group => group.id));
      else selectedGroupIds.clear();
      renderGroupList();
      return;
    }
    const selectedGroupId = target?.dataset?.groupSelectId;
    if (selectedGroupId) {
      if (target.checked) selectedGroupIds.add(selectedGroupId);
      else selectedGroupIds.delete(selectedGroupId);
      renderGroupList();
      return;
    }
    if (target === selectAll) {
      const visible = visibleResources().filter(item => !item.disabled && !item.isCurrent);
      if (selectAll.checked) for (const item of visible) selected.add(item.key);
      else for (const item of visible) selected.delete(item.key);
      renderResources();
      return;
    }
    const key = target?.dataset?.resourceKey;
    if (key) {
      if (target.checked) selected.add(key);
      else selected.delete(key);
      renderResources();
    }
  }, { signal });

  element.addEventListener('input', event => {
    if (event.target === searchInput) renderResources();
  }, { signal });

  groupName.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault();
      saveGroupEditor();
    }
  }, { signal });

  render();
  void refresh();

  return Object.freeze({
    element,
    refresh,
    setCloseHandler(handler) { closeHandler = typeof handler === 'function' ? handler : () => {}; },
    dispose() {
      contentPage?.dispose();
      style.remove();
      element.remove();
      resources = [];
      selected.clear();
      selectedGroupIds.clear();
      chatFailures = [];
      return true;
    },
  });
}
