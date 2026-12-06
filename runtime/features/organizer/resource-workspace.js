import { createOrganizerContentPage } from './content/page.js';
import { resolveOrganizerContentScopeState } from './content/workspace-scope.js';
import {
  autoGroupResources as runAutoGroupResources,
  convertThemeManagerGroups,
  createStableResourceGroupId,
} from './group-tools.js';

const STYLE_ID = 'tle-v3-organizer-style';

const STYLE = `
#tle-v3-organizer-workspace {
  position: fixed;
  inset: 0;
  z-index: 5000;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  min-height: 0;
  padding: clamp(10px, 1.8vw, 22px);
  overflow: hidden;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777));
}
#tle-v3-organizer-workspace[hidden] { display: none !important; }
#tle-v3-organizer-workspace :is(button,input,select) { font: inherit; }
#tle-v3-organizer-workspace button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 34px;
  padding: 6px 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 28%));
  border-radius: 8px;
  color: inherit;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, currentColor) 24%, transparent);
  cursor: pointer;
}
#tle-v3-organizer-workspace button:disabled { opacity: .4; cursor: not-allowed; }
#tle-v3-organizer-workspace button[aria-current="page"],
#tle-v3-organizer-workspace button[aria-pressed="true"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 13%, transparent);
}
#tle-v3-organizer-workspace .tle-v3-organizer-header {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 24%));
}
#tle-v3-organizer-workspace .tle-v3-organizer-heading { min-width: 0; }
#tle-v3-organizer-workspace h2 { margin: 0; font-size: 1.12rem; line-height: 1.3; }
#tle-v3-organizer-workspace .tle-v3-organizer-subtitle { margin-top: 3px; font-size: .82em; opacity: .68; }
#tle-v3-organizer-workspace .tle-v3-organizer-actions { display: flex; align-items: center; gap: 6px; }
#tle-v3-organizer-workspace .tle-v3-organizer-layout {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: minmax(118px, 156px) minmax(168px, 220px) minmax(0, 1fr);
  gap: 10px;
  min-height: 0;
}
#tle-v3-organizer-workspace .tle-v3-organizer-pane {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  padding: 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
  border-radius: 11px;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, currentColor) 13%, transparent);
}
#tle-v3-organizer-workspace .tle-v3-pane-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 28px;
  font-size: .86em;
  font-weight: 700;
}
#tle-v3-organizer-workspace .tle-v3-category-list,
#tle-v3-organizer-workspace .tle-v3-group-list,
#tle-v3-organizer-workspace .tle-v3-resource-list {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 5px;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}
#tle-v3-organizer-workspace .tle-v3-category-button {
  justify-content: flex-start;
  width: 100%;
  min-height: 39px;
  text-align: start;
}
#tle-v3-organizer-workspace .tle-v3-category-button i { width: 18px; text-align: center; }
#tle-v3-organizer-workspace .tle-v3-group-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 3px;
  min-width: 0;
}
#tle-v3-organizer-workspace .tle-v3-group-row > button:first-of-type {
  justify-content: flex-start;
  min-width: 0;
  border-color: transparent;
  background: transparent;
  text-align: start;
}
#tle-v3-organizer-workspace .tle-v3-group-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 2px;
  overflow: hidden;
}
#tle-v3-organizer-workspace .tle-v3-group-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#tle-v3-organizer-workspace .tle-v3-group-meta {
  overflow: hidden;
  font-size: .72em;
  opacity: .58;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#tle-v3-organizer-workspace .tle-v3-icon-button {
  width: 28px;
  min-width: 28px;
  min-height: 28px;
  padding: 3px;
  border-color: transparent;
  background: transparent;
  opacity: .68;
}
#tle-v3-organizer-workspace .tle-v3-icon-button:hover { opacity: 1; }
#tle-v3-organizer-workspace .tle-v3-group-editor {
  display: grid;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 24%));
  border-radius: 9px;
}
#tle-v3-organizer-workspace .tle-v3-group-editor[hidden] { display: none !important; }
#tle-v3-organizer-workspace .tle-v3-group-editor input,
#tle-v3-organizer-workspace .tle-v3-resource-search,
#tle-v3-organizer-workspace .tle-v3-assign-select {
  width: 100%;
  min-width: 0;
  min-height: 34px;
  padding: 6px 9px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 30%));
  border-radius: 8px;
  color: inherit;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, currentColor) 22%, transparent);
  box-sizing: border-box;
}
#tle-v3-organizer-workspace .tle-v3-group-editor-actions { display: flex; justify-content: flex-end; gap: 5px; }
#tle-v3-organizer-workspace .tle-v3-group-tools {
  display: flex; flex: 0 0 auto; flex-wrap: wrap; align-items: center; gap: 5px;
  min-width: 0; font-size: .76em;
}
#tle-v3-organizer-workspace .tle-v3-group-tools[hidden] { display: none !important; }
#tle-v3-organizer-workspace .tle-v3-group-tools label {
  display: inline-flex; align-items: center; gap: 4px; white-space: nowrap;
}
#tle-v3-organizer-workspace .tle-v3-group-tools input { margin: 0; }
#tle-v3-organizer-workspace .tle-v3-group-tools button {
  min-height: 27px; padding: 3px 7px; font-size: inherit;
}
#tle-v3-organizer-workspace .tle-v3-group-tools-count { opacity: .65; white-space: nowrap; }
#tle-v3-organizer-workspace .tle-v3-group-row.has-group-select {
  grid-template-columns: 18px minmax(0, 1fr) auto auto;
}
#tle-v3-organizer-workspace .tle-v3-world-info-toolbar {
  display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between;
  flex-wrap: wrap; gap: 7px; min-width: 0;
}
#tle-v3-organizer-workspace .tle-v3-world-info-toolbar[hidden] { display: none !important; }
#tle-v3-organizer-workspace .tle-v3-world-info-filters {
  display: flex; flex: 1 1 auto; align-items: center; flex-wrap: wrap; gap: 5px; min-width: 0;
}
#tle-v3-organizer-workspace .tle-v3-world-info-filters button {
  min-height: 29px; padding: 4px 8px; font-size: .78em;
}
#tle-v3-organizer-workspace .tle-v3-resource-toolbar {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
#tle-v3-organizer-workspace .tle-v3-resource-search { flex: 1 1 180px; }
#tle-v3-organizer-workspace .tle-v3-assign-select { flex: 0 1 150px; }
#tle-v3-organizer-workspace .tle-v3-select-all {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 3px;
  font-size: .82em;
  white-space: nowrap;
}
#tle-v3-organizer-workspace .tle-v3-resource-count {
  flex: 0 0 auto;
  font-size: .8em;
  opacity: .68;
  white-space: nowrap;
}
#tle-v3-organizer-workspace .tle-v3-resource-row {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  min-width: 0;
  min-height: 46px;
  padding: 7px 9px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 20%));
  border-radius: 9px;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, currentColor) 12%, transparent);
}
#tle-v3-organizer-workspace .tle-v3-resource-row[aria-disabled="true"] { opacity: .55; }
#tle-v3-organizer-workspace .tle-v3-resource-row.has-avatar {
  grid-template-columns: 18px 38px minmax(0, 1fr) auto;
}
#tle-v3-organizer-workspace .tle-v3-resource-preview {
  display: block; width: 58px; height: 42px; flex: 0 0 auto;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 20%));
  border-radius: 7px; object-fit: cover;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, currentColor) 14%, transparent);
}
#tle-v3-organizer-workspace .tle-v3-background-row {
  grid-template-columns: 18px 58px minmax(0, 1fr) auto;
}
#tle-v3-organizer-workspace .tle-v3-resource-avatar {
  display: block;
  width: 38px;
  height: 38px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 20%));
  border-radius: 8px;
  object-fit: cover;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, currentColor) 14%, transparent);
}
#tle-v3-organizer-workspace .tle-v3-resource-check {
  appearance: none;
  -webkit-appearance: none;
  display: grid;
  place-items: center;
  width: 17px;
  height: 17px;
  margin: 0;
  border: 1px solid var(--SmartThemeBorderColor, currentColor);
  border-radius: 5px;
  background: transparent;
  cursor: pointer;
}
#tle-v3-organizer-workspace .tle-v3-resource-check::after {
  content: '';
  width: 7px;
  height: 4px;
  border: solid currentColor;
  border-width: 0 0 2px 2px;
  transform: rotate(-45deg) scale(0);
}
#tle-v3-organizer-workspace .tle-v3-resource-check:checked {
  color: var(--SmartThemeQuoteColor, currentColor);
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 18%, transparent);
}
#tle-v3-organizer-workspace .tle-v3-resource-check:checked::after { transform: rotate(-45deg) scale(1); }
#tle-v3-organizer-workspace .tle-v3-resource-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
#tle-v3-organizer-workspace .tle-v3-resource-name {
  overflow: hidden;
  font-size: .9em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#tle-v3-organizer-workspace .tle-v3-resource-detail {
  overflow: hidden;
  font-size: .74em;
  opacity: .62;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#tle-v3-organizer-workspace .tle-v3-resource-status {
  max-width: 110px;
  overflow: hidden;
  font-size: .72em;
  opacity: .72;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#tle-v3-organizer-workspace .tle-v3-organizer-status {
  flex: 0 0 auto;
  min-height: 1.35em;
  font-size: .82em;
  opacity: .76;
  overflow-wrap: anywhere;
}
#tle-v3-organizer-workspace .tle-v3-empty {
  padding: 18px 10px;
  font-size: .84em;
  text-align: center;
  opacity: .58;
}
#tle-v3-organizer-workspace .tle-v3-hidden-file { display: none !important; }
@media (max-width: 760px) {
  #tle-v3-organizer-workspace { gap: 8px; padding: max(8px, env(safe-area-inset-top)) 8px max(8px, env(safe-area-inset-bottom)); }
  #tle-v3-organizer-workspace .tle-v3-organizer-layout {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto auto minmax(0, 1fr);
    gap: 7px;
  }
  #tle-v3-organizer-workspace .tle-v3-organizer-pane { padding: 7px; }
  #tle-v3-organizer-workspace .tle-v3-category-list,
  #tle-v3-organizer-workspace .tle-v3-group-list {
    flex: 0 0 auto;
    flex-direction: row;
    gap: 5px;
    max-height: 76px;
    overflow-x: auto;
    overflow-y: hidden;
  }
  #tle-v3-organizer-workspace .tle-v3-category-button { flex: 0 0 auto; width: auto; min-height: 34px; }
  #tle-v3-organizer-workspace .tle-v3-group-row { flex: 0 0 auto; display: flex; }
  #tle-v3-organizer-workspace .tle-v3-group-row > button:first-of-type { min-width: 90px; }
  #tle-v3-organizer-workspace .tle-v3-pane-title { min-height: 22px; }
  #tle-v3-organizer-workspace .tle-v3-resource-toolbar { gap: 5px; }
  #tle-v3-organizer-workspace .tle-v3-organizer-actions button { padding-inline: 8px; }
}
#tle-v3-organizer-workspace .tle-v3-organizer-tabs {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  min-height: 34px;
}
#tle-v3-organizer-workspace .tle-v3-organizer-tabs button {
  min-height: 32px;
  padding: 5px 12px;
  font-size: .84em;
}
#tle-v3-organizer-workspace .tle-v3-organizer-tabs button[aria-current="page"] {
  border-color: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 45%, transparent);
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 13%, transparent);
}
#tle-v3-organizer-workspace .tle-v3-organizer-layout[hidden],
#tle-v3-organizer-workspace [data-role="content-slot"][hidden] { display: none !important; }
#tle-v3-organizer-workspace [data-role="content-slot"] { display: flex; flex: 1 1 auto; flex-direction: column; min-height: 0; }
@media (max-width: 760px) {
  #tle-v3-organizer-workspace .tle-v3-organizer-tabs button { flex: 1 1 0; }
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
  style.textContent = STYLE;
  (doc.head || doc.documentElement).appendChild(style);

  const element = doc.createElement('main');
  element.id = 'tle-v3-organizer-workspace';
  element.className = 'tle-v3-organizer-workspace';
  element.hidden = true;
  element.innerHTML = `
    <header class="tle-v3-organizer-header">
      <div class="tle-v3-organizer-heading">
        <h2>整理侠</h2>
        <div class="tle-v3-organizer-subtitle">资源分组 · 原生资源管理</div>
      </div>
      <div class="tle-v3-organizer-actions">
        <button type="button" data-action="refresh"><i class="fa-solid fa-rotate" aria-hidden="true"></i><span>刷新</span></button>
        <button type="button" data-action="export"><i class="fa-solid fa-file-export" aria-hidden="true"></i><span>备份分组</span></button>
        <button type="button" data-action="import"><i class="fa-solid fa-file-import" aria-hidden="true"></i><span>导入</span></button>
        <button type="button" data-action="close" aria-label="关闭整理侠"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
    </header>
    <nav class="tle-v3-organizer-tabs" aria-label="整理侠功能" role="tablist">
      <button type="button" data-page="resources" aria-current="page" role="tab">资源管理</button>
      <button type="button" data-page="content" aria-current="false" role="tab">内容处理</button>
    </nav>
    <div class="tle-v3-organizer-layout" data-role="resource-page">
      <nav class="tle-v3-organizer-pane" aria-label="资源分类">
        <div class="tle-v3-pane-title">资源分类</div>
        <div class="tle-v3-category-list" data-role="categories"></div>
      </nav>
      <aside class="tle-v3-organizer-pane" aria-label="资源分组">
        <div class="tle-v3-pane-title">
          <span data-role="group-title">分组</span>
          <button type="button" class="tle-v3-icon-button" data-action="add-group" aria-label="新建分组" title="新建分组"><i class="fa-solid fa-plus"></i></button>
        </div>
        <div class="tle-v3-group-editor" data-role="group-editor" hidden>
          <input data-role="group-name" maxlength="80" placeholder="分组名称" aria-label="分组名称">
          <input data-role="group-keyword" maxlength="160" placeholder="关键词（可选）" aria-label="分组关键词">
          <input data-role="group-icon" maxlength="12" placeholder="图标（可选）" aria-label="分组图标">
          <div class="tle-v3-group-editor-actions">
            <button type="button" data-action="cancel-group">取消</button>
            <button type="button" data-action="save-group">保存</button>
          </div>
        </div>
        <div class="tle-v3-group-tools" data-role="group-tools" hidden>
          <label><input data-role="select-all-groups" type="checkbox">全选</label>
          <span class="tle-v3-group-tools-count" data-role="selected-group-count">已选 0 个</span>
          <button type="button" data-action="delete-selected-groups" disabled>删除分组</button>
          <button type="button" data-action="auto-group" disabled>自动分组</button>
          <button type="button" data-action="import-theme-manager" hidden>读取主题管理分组</button>
        </div>
        <div class="tle-v3-group-list" data-role="groups"></div>
      </aside>
      <section class="tle-v3-organizer-pane" aria-label="资源列表">
        <div class="tle-v3-resource-toolbar">
          <input class="tle-v3-resource-search" data-role="search" type="search" placeholder="搜索资源…" aria-label="搜索资源">
          <label class="tle-v3-select-all"><input data-role="select-all" type="checkbox">全选</label>
          <span class="tle-v3-resource-count" data-role="count">0 项资源</span>
          <select class="tle-v3-assign-select" data-role="assign-group" aria-label="批量分组"></select>
          <button type="button" data-action="assign" disabled>分配分组</button>
          <button type="button" data-action="delete" disabled><i class="fa-regular fa-trash-can" aria-hidden="true"></i><span>删除选中</span></button>
        </div>
        <div class="tle-v3-world-info-toolbar" data-role="world-info-toolbar" hidden>
          <div class="tle-v3-world-info-filters" data-role="world-info-filters"></div>
          <button type="button" data-action="scan-world-info" hidden>扫描绑定</button>
        </div>
        <div class="tle-v3-resource-list" data-role="list"></div>
        <div class="tle-v3-organizer-status" data-role="status" role="status" aria-live="polite"></div>
      </section>
    </div>
    <div data-role="content-slot" hidden></div>
    <input class="tle-v3-hidden-file" data-role="import-file" type="file" accept="application/json,.json">
  `;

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
      button.className = 'tle-v3-category-button';
      button.dataset.category = item.id;
      button.setAttribute('aria-current', category === item.id ? 'page' : 'false');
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
      row.className = 'tle-v3-group-row';
      if (groupSelect) row.classList.add('has-group-select');
      const choose = doc.createElement('button');
      choose.type = 'button';
      choose.dataset.action = category === 'chats' ? 'select-character' : 'select-group';
      if (category === 'chats') choose.dataset.characterId = id;
      else choose.dataset.groupId = id;
      choose.setAttribute('aria-pressed', String(selectedState));
      const copy = doc.createElement('span');
      copy.className = 'tle-v3-group-copy';
      const name = doc.createElement('span');
      name.className = 'tle-v3-group-name';
      name.textContent = label;
      copy.appendChild(name);
      if (meta) {
        const detail = doc.createElement('span');
        detail.className = 'tle-v3-group-meta';
        detail.textContent = meta;
        copy.appendChild(detail);
      }
      choose.appendChild(copy);
      if (groupSelect) row.appendChild(groupSelect);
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
      const actions = doc.createDocumentFragment();
      const edit = doc.createElement('button');
      edit.type = 'button';
      edit.className = 'tle-v3-icon-button';
      edit.dataset.action = 'edit-group';
      edit.dataset.groupId = group.id;
      edit.setAttribute('aria-label', '编辑分组 ' + group.name);
      edit.title = '编辑';
      edit.innerHTML = '<i class="fa-solid fa-pen" aria-hidden="true"></i>';
      const remove = doc.createElement('button');
      remove.type = 'button';
      remove.className = 'tle-v3-icon-button';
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
      row.className = 'tle-v3-resource-row';
      if (category === 'themes') row.classList.add('tle-v3-theme-row');
      if (category === 'backgrounds') row.classList.add('tle-v3-background-row');
      if (category === 'chats') row.classList.add('tle-v3-chat-row');
      const disabled = busy || item.disabled === true || item.isCurrent === true;
      row.setAttribute('aria-disabled', String(disabled));
      const checkbox = doc.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'tle-v3-resource-check';
      if (category === 'themes') checkbox.classList.add('tle-v3-theme-check');
      checkbox.dataset.resourceKey = item.key;
      checkbox.checked = selected.has(item.key);
      checkbox.disabled = disabled;
      const copy = doc.createElement('span');
      copy.className = 'tle-v3-resource-copy';
      const name = doc.createElement('span');
      name.className = 'tle-v3-resource-name';
      name.textContent = item.label || item.chatName || item.value || '未命名资源';
      const detail = doc.createElement('span');
      detail.className = 'tle-v3-resource-detail';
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
        row.appendChild(preview);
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
        row.appendChild(avatar);
      }
      row.appendChild(copy);
      const statusLabel = item.statusLabel || (item.isCurrent ? '当前聊天' : item.active ? '正在使用' : '');
      if (statusLabel) {
        const badge = doc.createElement('span');
        badge.className = 'tle-v3-resource-status';
        badge.textContent = statusLabel;
        row.appendChild(badge);
      }
      fragment.appendChild(row);
    }
    list.replaceChildren(fragment);
    if (!filtered.length) {
      const empty = doc.createElement('div');
      empty.className = 'tle-v3-empty';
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
