import { createDirectoryPicker } from './directory-picker.js';
import { planNames, renameThemes } from './theme-rename.js';
import { exportOriginals } from './background-export.js';
import { createOrganizerContentPage } from './content/page.js';
import { resolveOrganizerContentScopeState } from './content/workspace-scope.js';
import {
  autoGroupResources as runAutoGroupResources,
  convertThemeManagerGroups,
  createStableResourceGroupId,
} from './group-tools.js';
import { ORGANIZER_RESOURCE_STYLE } from './resource-styles.js';

const STYLE_ID = 'tle-v3-organizer-style';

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

function splitBackgroundFilename(filename) {
  const value = String(filename || '');
  const dot = value.lastIndexOf('.');
  return dot > 0
    ? { stem: value.slice(0, dot), extension: value.slice(dot) }
    : { stem: value, extension: '' };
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
  const themeScripts = options.themeScripts;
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
  style.textContent = ORGANIZER_RESOURCE_STYLE + `
    #tle-organizer-panel [data-role="theme-rename"] { min-height: 0; overflow: auto; }
    #tle-organizer-panel [data-role="theme-names"] { max-height: 30vh; overflow: auto; overflow-wrap: anywhere; }
    #tle-organizer-panel [data-role="theme-names"] input { min-width: 10em; }
    #tle-organizer-panel [data-role="theme-names"] small:first-child { flex: 1 1 9em; }
    #tle-organizer-panel .tle-quick-background-actions { flex-wrap: wrap; }
    #tle-organizer-panel .tle-quick-background-actions .tle-quick-group-tag { max-width: calc(100% - 76px); }
  `;
  (doc.head || doc.documentElement).appendChild(style);

  const element = doc.createElement('section');
  element.id = 'tle-organizer-panel';
  element.className = 'drawer-content closedDrawer';
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', '整理侠');
  element.setAttribute('aria-hidden', 'true');
  element.innerHTML = `

<header class="tle-search-heading">
  <div class="tle-search-heading-copy">
    <strong class="tle-search-title">整理侠</strong>
    <span class="tle-search-subtitle">资源分组 · 批量管理</span>
  </div>
  <div class="tle-organizer-tabs" aria-label="整理侠功能" role="group">
    <button type="button" class="menu_button menu_button_icon tle-organizer-tab" data-page="resources" aria-current="page" aria-pressed="true">资源整理</button>
    <button type="button" class="menu_button menu_button_icon tle-organizer-tab" data-page="content" aria-current="false" aria-pressed="false">查找替换</button>
  </div>
  <div class="tle-search-heading-tools" role="group" aria-label="整理侠工具">
    <div class="tle-quick-theme-import">
      <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="import-theme-manager" title="同步 UI 主题分组：从主题管理读取现有分组与归属" aria-label="同步 UI 主题分组，仅替换 TLE 当前 UI 主题分类">
        <i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i><span>同步主题</span>
      </button>
    </div>
    <div class="tle-quick-backup-row">
      <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="import" title="导入分组方案" aria-label="导入全部分组方案文件"><i class="fa-solid fa-file-import" aria-hidden="true"></i></button>
      <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="export" title="导出全部分组" aria-label="导出全部快切分类的分组方案"><i class="fa-solid fa-file-export" aria-hidden="true"></i></button>
      <input class="" data-role="import-file" type="file" accept="application/json,.json" hidden>
    </div>
  </div>
</header>
<div class="tle-organizer-resources tle-quick-manager" data-role="resource-page">
  <section class="tle-organizer-resource-page" aria-label="资源整理">
    <nav class="tle-organizer-category-bar" aria-label="资源类型">
      <div class="tle-quick-category-row">
        <div class="flex-container tle-quick-tabs" data-role="categories"></div>
      </div>
    </nav>
    <div class="tle-organizer-workspace">
      <section class="tle-organizer-pane tle-organizer-group-pane" aria-label="分组目录">
        <div class="tle-quick-group-heading">
          <strong class="tle-organizer-pane-title standoutHeader" data-role="group-title">分组目录</strong>
        <div data-role="character-directory-controls" class="flex-container flexFlowColumn" hidden>
          <div class="flex-container flexWrap tle-character-directory-tabs" role="group" aria-label="角色目录视图">
            <button type="button" class="menu_button" data-action="character-directory" data-source="tags">标签</button>
            <button type="button" class="menu_button" data-action="character-directory" data-source="custom">分组</button>
            <button type="button" class="menu_button" data-action="character-directory" data-source="world">世界书</button>
          </div>
          <small data-role="character-tag-status" hidden></small>
          <div data-role="native-tag-tools" class="flex-container flexWrap alignItemsCenter" hidden>
            <button type="button" class="menu_button" data-action="native-tag-create">新建标签</button>
            <button type="button" class="menu_button" data-action="native-tag-rename">重命名</button>
            <button type="button" class="menu_button" data-action="native-tag-delete">删除标签</button>
          </div>
          <div data-role="native-tag-editor" class="flex-container flexWrap alignItemsCenter" hidden>
            <input class="text_pole flex1" data-role="native-tag-name" maxlength="80" placeholder="标签名称" aria-label="标签名称">
            <small data-role="native-tag-confirm-text" class="flex1"></small>
            <button type="button" class="menu_button" data-action="native-tag-confirm">确定</button>
            <button type="button" class="menu_button" data-action="native-tag-cancel">取消</button>
          </div>
        </div>
          <div class="tle-quick-group-actions" data-role="group-tools" hidden>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="add-group" aria-label="新建分组" title="新建分组"><i class="fa-solid fa-folder-plus" aria-hidden="true"></i></button>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="auto-group" aria-label="自动分组" title="自动分组" disabled><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i></button>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="manage-groups" aria-label="管理分组" title="管理分组" aria-pressed="false"><i class="fa-solid fa-folder-open" aria-hidden="true"></i></button>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="rename-selected-group" aria-label="重命名已勾选的分组" title="重命名已勾选的分组" aria-description="仅当恰好勾选一个自定义分组时可用。" hidden disabled><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i></button>
          <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="delete-selected-groups" aria-label="批量删除已勾选的分组" title="批量删除已勾选的分组" aria-description="可同时删除多个自定义分组；不会删除其中的资源。" hidden disabled><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
        </div>
        </div>
        <div class="tle-quick-group-editor flex-container flexFlowColumn" data-role="group-editor" hidden>
          <div class="tle-quick-group-create-row flex-container flexWrap alignItemsCenter" hidden>
            <input class="text_pole" data-role="group-name" maxlength="80" placeholder="输入分组名称" aria-label="输入分组名称">
            <input type="hidden" data-role="group-keyword">
            <input type="hidden" data-role="group-icon">
            <button type="button" class="menu_button menu_button_icon" data-action="save-group">创建</button>
            <button type="button" class="menu_button menu_button_icon" data-action="cancel-group">取消</button>
          </div>
          <div class="flex-container flexFlowColumn tle-quick-group-selection" data-role="group-selection" hidden>
            <small class="tle-quick-group-management-hint">勾选 1 个自定义分组后点铅笔重命名；勾选多个后点垃圾桶批量删除。「全部项目」和「未分组」不可操作。</small>
            <div class="flex-container flexWrap alignItemsCenter tle-quick-group-selection-summary">
              <small>当前视图：</small>
              <strong class="tle-quick-group-selection-name" data-role="selected-group-name">全部项目</strong>
              <small class="tle-quick-group-selection-count" data-role="selected-group-count">已选 0 个分组</small>
            </div>
            <div class="tle-quick-group-rename-row flex-container alignItemsCenter" data-role="rename-editor" hidden>
              <input class="text_pole" data-role="rename-group-name" maxlength="80" placeholder="输入新的分组名称" aria-label="修改后的分组名称">
              <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="confirm-rename" title="确认改名" aria-label="确认改名"><i class="fa-solid fa-check" aria-hidden="true"></i></button>
              <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="cancel-rename" title="取消重命名" aria-label="取消重命名"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
            </div>
            <div class="flex-container flexFlowColumn tle-quick-group-delete-confirm" data-role="group-delete-confirm" hidden>
              <small class="tle-quick-group-delete-message" data-role="group-delete-message"></small>
              <div class="flex-container alignItemsCenter tle-quick-group-delete-actions">
                <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="confirm-delete-groups" title="确认删除所选分组" aria-label="确认删除所选分组" aria-description="确认后删除已选自定义分组；其中的资源不会删除，会移回「未分组」。"><i class="fa-solid fa-check" aria-hidden="true"></i></button>
                <button type="button" class="menu_button menu_button_icon tle-quick-icon-action" data-action="cancel-delete-groups" title="取消删除" aria-label="取消删除"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
              </div>
            </div>
          </div>
        </div>
        <div class="tle-quick-filter-bar" data-role="groups"></div>
      </section>
      <section class="tle-organizer-pane tle-organizer-resource-pane" aria-label="资源列表">
        <div class="tle-content-heading standoutHeader flex-container alignItemsCenter">
          <strong>资源列表</strong>
          <div class="tle-quick-resource-view-switch" data-role="resource-view-switch" role="group" aria-label="资源列表查看方式">
            <button type="button" class="menu_button menu_button_icon" data-action="resource-view" data-view="auto" aria-pressed="false" title="自适应多列" aria-label="自适应多列"><i class="fa-solid fa-table-cells-large" aria-hidden="true"></i></button>
            <button type="button" class="menu_button menu_button_icon" data-action="resource-view" data-view="two" aria-pressed="false" title="锁定双列" aria-label="锁定双列"><i class="fa-solid fa-table-columns" aria-hidden="true"></i></button>
            <button type="button" class="menu_button menu_button_icon" data-action="resource-view" data-view="list" aria-pressed="true" title="单列视图" aria-label="单列视图"><i class="fa-solid fa-bars" aria-hidden="true"></i></button>
            <button type="button" class="menu_button menu_button_icon" data-action="resource-view" data-view="grid" aria-pressed="false" title="卡片网格" aria-label="卡片网格"><i class="fa-solid fa-th" aria-hidden="true"></i></button>
          </div>
        </div>
        <div class="tle-worldbook-filter-bar" data-role="world-info-toolbar" hidden></div>
        <div class="tle-quick-toolbar" role="group" aria-label="资源列表工具">
          <div class="flex-container flexWrap tle-quick-operations">
            <button type="button" class="menu_button menu_button_icon" data-action="select-visible" title="全选当前结果" aria-label="全选当前结果"><i class="fa-solid fa-list-check" aria-hidden="true"></i><span>全选</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="refresh" title="刷新列表" aria-label="刷新列表"><i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i><span>刷新</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="scan-world-info" title="扫描绑定" aria-label="扫描绑定" hidden><i class="fa-solid fa-link" aria-hidden="true"></i><span>扫描绑定</span></button>
          </div>
          <div class="tle-organizer-resource-search-row">
            <div class="tle-search-input-wrap flex-container flexnowrap flex1">
              <input class="tle-search-field text_pole flex1" data-role="search" type="search" size="1" enterkeyhint="search"
                autocomplete="off" spellcheck="false" placeholder="搜索、筛选…"
                aria-label="筛选当前分类资源名称、备注或标签">
            </div>
          </div>
          <div class="flex-container alignItemsCenter" data-role="selection-actions" role="group" aria-label="所选资源操作" hidden>
            <button type="button" class="menu_button menu_button_icon" data-action="rename-themes" title="批量添加前缀或重命名" aria-label="批量添加前缀或重命名" hidden><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i><span>重命名</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="export-backgrounds" title="导出所选背景原图" aria-label="导出所选背景原图" hidden><i class="fa-solid fa-download" aria-hidden="true"></i><span>导出</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="toggle-move-targets" title="移动到分组" aria-label="移动到分组" aria-controls="tle-organizer-move-targets" aria-expanded="false" disabled><i class="fa-solid fa-folder-open" aria-hidden="true"></i><span>移动</span></button>
            <button type="button" class="menu_button menu_button_icon" data-action="delete" title="删除选中资源" aria-label="删除选中资源" aria-expanded="false" disabled><i class="fa-regular fa-trash-can" aria-hidden="true"></i><span>删除</span></button>
          </div>
        </div>
        <div data-role="theme-rename" hidden>
          <div class="flex-container alignItemsCenter flexWrap">
            <input type="text" class="text_pole flex1" data-role="theme-prefix" placeholder="统一前缀（可留空）" aria-label="统一主题前缀">
            <button type="button" class="menu_button" data-action="apply-theme-names">确认改名</button>
            <button type="button" class="menu_button" data-action="cancel-theme-names">取消</button>
          </div>
          <small>可逐项修改新名称。确认后会替换旧文件，请刷新酒馆后再使用新主题。</small>
          <div data-role="theme-names"></div>
        </div>
        <div id="tle-organizer-move-targets" data-role="move-targets" role="group" aria-label="移动资源" hidden>
          <select class="text_pole" data-role="move-destination" aria-label="选择目标分组"></select>
          <small data-role="move-message" role="status" aria-live="polite"></small>
        </div>
        <div class="tle-quick-delete-confirm" data-role="delete-confirm" hidden>
          <button type="button" class="menu_button menu_button_icon" data-action="confirm-delete">确定</button>
          <button type="button" class="menu_button menu_button_icon" data-action="cancel-delete">取消</button>
          <small data-role="delete-message" role="status" aria-live="polite"></small>
        </div>
        <div class="tle-quick-transfer-confirm tle-quick-import-confirm" data-role="transfer-confirm" hidden>
          <p class="tle-quick-transfer-message" data-role="transfer-message"></p>
          <div class="tle-quick-transfer-actions flex-container">
            <button type="button" class="menu_button menu_button_icon" data-action="cancel-transfer">取消</button>
            <button type="button" class="menu_button menu_button_icon" data-action="confirm-transfer">确认导入</button>
          </div>
        </div>
        <div class="tle-quick-list" data-role="list"></div>
        <small class="tle-quick-status" data-role="status" role="status" aria-live="polite"></small>
      </section>
    </div>
  </section>
</div>
<section data-role="theme-scripts" class="tle-quick-chat-preview" aria-label="主题配套" hidden>
  <div class="flex-container alignItemsCenter">
    <button type="button" class="menu_button menu_button_icon" data-action="close-theme-scripts"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> 返回</button>
    <strong class="flex1" data-role="theme-script-title"></strong>
  </div>
  <small data-role="theme-script-wallpapers"></small>
  <div class="flex-container alignItemsCenter flexWrap">
    <strong>酒馆助手全局脚本</strong>
    <button type="button" class="menu_button" data-action="toggle-theme-scripts" aria-pressed="false">全局自动配套：关闭</button>
    <button type="button" class="menu_button" data-action="refresh-theme-scripts">刷新</button>
  </div>
  <small data-role="theme-script-status" aria-live="polite"></small>
  <div class="tle-quick-chat-messages" data-role="theme-script-list"></div>
  <div class="flex-container alignItemsCenter">
    <button type="button" class="menu_button" data-action="save-theme-scripts">保存绑定</button>
    <button type="button" class="menu_button" data-action="close-theme-scripts">取消</button>
  </div>
</section>
<section data-role="chat-preview" class="tle-quick-chat-preview" aria-label="只读聊天文件预览" hidden>
  <div class="flex-container alignItemsCenter">
    <button type="button" class="menu_button menu_button_icon" data-action="close-chat-preview" title="返回资源列表"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> 返回</button>
    <strong data-role="chat-preview-title" class="flex1"></strong>
    <button type="button" class="menu_button menu_button_icon" data-action="open-chat" title="打开聊天" hidden><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> 打开</button>
    <button type="button" class="menu_button menu_button_icon" data-action="rename-preview-chat" title="重命名"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i></button>
    <button type="button" class="menu_button menu_button_icon" data-action="delete-preview-chat" title="删除"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
  </div>
  <small data-role="chat-preview-meta"></small>
  <div class="flex-container alignItemsCenter flexWrap" role="group" aria-label="预览范围">
    <button type="button" class="menu_button" data-action="chat-preview-range" data-range="first">开头</button>
    <button type="button" class="menu_button" data-action="chat-preview-range" data-range="last">结尾</button>
    <button type="button" class="menu_button" data-action="chat-preview-range" data-range="all">全部</button>
  </div>
  <div data-role="chat-preview-messages" class="tle-quick-chat-messages" aria-live="polite"></div>
  <div data-role="chat-preview-pagination" class="flex-container alignItemsCenter" hidden>
    <button type="button" class="menu_button" data-action="chat-preview-prev">上一页</button>
    <small class="flex1" data-role="chat-preview-page"></small>
    <button type="button" class="menu_button" data-action="chat-preview-next">下一页</button>
  </div>
</section>
<div data-role="content-slot" hidden></div>
  `;

    const categoriesRoot = element.querySelector('[data-role="categories"]');
  const groupsRoot = element.querySelector('[data-role="groups"]');
  const groupTitle = element.querySelector('[data-role="group-title"]');
  const groupEditor = element.querySelector('[data-role="group-editor"]');
  const groupCreateRow = element.querySelector('.tle-quick-group-create-row');
  const groupName = element.querySelector('[data-role="group-name"]');
  const groupKeyword = element.querySelector('[data-role="group-keyword"]');
  const groupIcon = element.querySelector('[data-role="group-icon"]');
  const renameEditor = element.querySelector('[data-role="rename-editor"]');
  const renameInput = element.querySelector('[data-role="rename-group-name"]');
  const renameConfirmButton = element.querySelector('[data-action="confirm-rename"]');
  const groupDeleteConfirm = element.querySelector('[data-role="group-delete-confirm"]');
  const groupDeleteMessage = element.querySelector('[data-role="group-delete-message"]');
  const groupDeleteConfirmButton = element.querySelector('[data-action="confirm-delete-groups"]');
  const groupTools = element.querySelector('[data-role="group-tools"]');
  const addGroupButton = element.querySelector('[data-action="add-group"]');
  const groupSelection = element.querySelector('[data-role="group-selection"]');
  const selectedGroupName = element.querySelector('[data-role="selected-group-name"]');
  const manageGroupsButton = element.querySelector('[data-action="manage-groups"]');
  const selectedGroupCount = element.querySelector('[data-role="selected-group-count"]');
  const renameSelectedGroupButton = element.querySelector('[data-action="rename-selected-group"]');
  const deleteSelectedGroupsButton = element.querySelector('[data-action="delete-selected-groups"]');
  const autoGroupButton = element.querySelector('[data-action="auto-group"]');
  const searchInput = element.querySelector('[data-role="search"]');
  const selectionActions = element.querySelector('[data-role="selection-actions"]');
  const moveButton = element.querySelector('[data-action="toggle-move-targets"]');
  const moveTargets = element.querySelector('[data-role="move-targets"]');
  const moveDestination = element.querySelector('[data-role="move-destination"]');
  const moveMessage = element.querySelector('[data-role="move-message"]');
  let moveTargetsOpen = false;
  let moveResult = '';
  let deleteSnapshot = null;
  const selectVisibleButton = element.querySelector('[data-action="select-visible"]');
  const renameThemesButton = element.querySelector('[data-action="rename-themes"]');
  const nameEditor = element.querySelector('[data-role="theme-rename"]');
  const prefixInput = nameEditor.querySelector('[data-role="theme-prefix"]');
  const nameRows = nameEditor.querySelector('[data-role="theme-names"]');
  const applyNames = nameEditor.querySelector('[data-action="apply-theme-names"]');
  const exportButton = element.querySelector('[data-action="export-backgrounds"]');
  const deleteButton = element.querySelector('[data-action="delete"]');
  const refreshButton = element.querySelector('[data-action="refresh"]');
  const status = element.querySelector('[data-role="status"]');
  const list = element.querySelector('[data-role="list"]');
  const resourceViewSwitch = element.querySelector('[data-role="resource-view-switch"]');
  const importFile = element.querySelector('[data-role="import-file"]');
  const worldInfoToolbar = element.querySelector('[data-role="world-info-toolbar"]');
  const worldInfoFilters = worldInfoToolbar;
  const worldInfoScanButton = element.querySelector('[data-action="scan-world-info"]');
  const transferConfirm = element.querySelector('[data-role="transfer-confirm"]');
  const transferMessage = element.querySelector('[data-role="transfer-message"]');
  const transferConfirmButton = element.querySelector('[data-action="confirm-transfer"]');
  const deleteConfirm = element.querySelector('[data-role="delete-confirm"]');
  const deleteMessage = element.querySelector('[data-role="delete-message"]');
  const deleteConfirmButton = element.querySelector('[data-action="confirm-delete"]');
  const resourcePage = element.querySelector('[data-role="resource-page"]');
  const contentSlot = element.querySelector('[data-role="content-slot"]');
  const pageTabs = [...element.querySelectorAll('button[data-page]')];

  let contentPage = null;
  let contentBusy = false;
  let disposed = false;
  let currentPage = 'resources';

  let category = 'themes';
  let boundScriptThemes = new Map(), boundWallpaperThemes = new Map();
  let themeScriptsEnabled = false;
  let themeEditor = null, themeEditorGeneration = 0;
  const themePanel = element.querySelector('[data-role="theme-scripts"]');
  let themeWallpaperData = { available: false, themes: [], staleCount: 0, ambiguousCount: 0 };
  let backgroundView = 'list';
  let resourceView = 'list';
  let groupFilter = 'all';
  let characterDirectory = 'custom';
  let characterTagFilter = 'all';
  let characterWorldFilter = 'all';
  let characterDirectoryMeta = { tagsAvailable: false, tags: [], canEditMembership: false };
  const characterDirectoryControls = element.querySelector('[data-role="character-directory-controls"]');
  const nativeTagMode = () => category === 'character' && characterDirectory === 'tags' && characterDirectoryMeta.tagsAvailable;
  const worldBindingMode = () => category === 'character' && characterDirectory === 'world';
  let nativeTagEdit = null;
  const tagTools = element.querySelector('[data-role="native-tag-tools"]');
  const tagEditor = element.querySelector('[data-role="native-tag-editor"]');
  const tagName = tagEditor.querySelector('[data-role="native-tag-name"]');
  const tagConfirmText = tagEditor.querySelector('[data-role="native-tag-confirm-text"]');
  let characterFilter = 'all';
  let worldInfoFilter = 'all';
  let worldInfoMeta = resourceCatalog.getWorldInfoMeta?.() || { unloadedCount: 0 };
  let worldInfoScanBusy = false;
  let worldInfoScanProgress = '';
  let groups = resourceCatalog.readGroups();
  let resources = [];
  let loadedResourcesCategory = null;
  let chatFailures = [];
  let selected = new Set();
  let busy = false;
  let listSummary = '';
  let statusMessage = '';
  let refreshQueued = false;
  let editingGroupId = null;
  let editingBackground = null;
  let editingChat = null;
  let previewState = null;
  let previewAbort = null;
  const chatPreview = element.querySelector('[data-role="chat-preview"]');
  const previewMessages = chatPreview.querySelector('[data-role="chat-preview-messages"]');
  const previewPagination = chatPreview.querySelector('[data-role="chat-preview-pagination"]');
  const previewTitle = chatPreview.querySelector('[data-role="chat-preview-title"]');
  const previewMeta = chatPreview.querySelector('[data-role="chat-preview-meta"]');
  const previewPage = chatPreview.querySelector('[data-role="chat-preview-page"]');
  let managingGroups = false;
  let selectedGroupIds = new Set();
  let deletingGroupIds = [];
  let resolveTransferConfirm = null;
  let closeHandler = () => {};

  function moduleId() {
    if (category === 'chats') return '';
    return category === 'themes' ? 'theme' : category;
  }

  function themeBindingGroupId(name) {
    return 'theme-binding:' + encodeURIComponent(String(name || ''));
  }

  function parseThemeBindingGroupId(id) {
    const value = String(id || '');
    if (!value.startsWith('theme-binding:')) return '';
    try { return decodeURIComponent(value.slice('theme-binding:'.length)); }
    catch { return ''; }
  }

  function isThemeBindingGroupFilter(id = groupFilter) {
    return category === 'backgrounds' &&
      (id === 'theme-bound' || String(id || '').startsWith('theme-binding:'));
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
    if (!['resources', 'content'].includes(page) || busy || contentBusy || signal.aborted) return false;
    directory.close();
    closeChatPreview();
    closeThemeScripts();
    editingChat = null;
    currentPage = page;
    if (page !== 'resources') {
      resetResourceOperation();
    }
    resourcePage.hidden = page !== 'resources';
    contentSlot.hidden = page !== 'content';
    if (contentPage) contentPage.element.hidden = page !== 'content';
    for (const tab of pageTabs) {
      tab.setAttribute('aria-current', tab.dataset.page === page ? 'page' : 'false');
      tab.setAttribute('aria-selected', String(tab.dataset.page === page));
      tab.setAttribute('aria-pressed', String(tab.dataset.page === page));
      tab.classList.toggle('active', tab.dataset.page === page);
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

  function resetCategoryState(nextCategory) {
    resetResourceOperation();
    directory.close();
    closeChatPreview();
    closeThemeScripts();
    editingChat = null;
    category = nextCategory;
    editingBackground = null;
    managingGroups = false;
    selectedGroupIds.clear();
    editingGroupId = null;
    deletingGroupIds = [];
    groupCreateRow.hidden = true;
    groupSelection.hidden = true;
    renameEditor.hidden = true;
    groupDeleteConfirm.hidden = true;
    deleteConfirm.hidden = true;
    settleTransferConfirm(false);
    groupFilter = 'all';
    characterFilter = 'all';
    characterTagFilter = 'all';
    nativeTagEdit = null;
    characterWorldFilter = 'all';
    worldInfoFilter = 'all';
    searchInput.value = '';
    selected.clear();
    resources = [];
    loadedResourcesCategory = null;
    chatFailures = [];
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
    worldInfoFilters.querySelectorAll('[data-action="world-filter"]').forEach(button => button.remove());
    if (category !== 'worldInfo') {
      worldInfoScanButton.hidden = true;
      return;
    }
    worldInfoMeta = resourceCatalog.getWorldInfoMeta?.() || worldInfoMeta || { unloadedCount: 0 };
    const unloadedCount = Number(worldInfoMeta.unloadedCount || 0);
    const filters = [['all', '全部'], ['bound', '已绑定'], ['unbound', '未绑定'],
      ['orphan', '疑似孤儿'], ['global', '全局启用']];
    for (const [id, label] of filters) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'menu_button interactable tle-worldbook-filter';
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
    const scanLabel = worldInfoScanBusy ? '扫描 ' + worldInfoScanProgress : '扫描绑定 · ' + unloadedCount;
    worldInfoScanButton.querySelector('span').textContent = scanLabel;
    worldInfoScanButton.title = scanLabel;
    worldInfoScanButton.setAttribute('aria-label', scanLabel);
  }

  function visibleResources() {
    const query = String(searchInput.value || '').trim().toLocaleLowerCase();
    const groupModule = moduleId();
    const themeVirtual = isThemeBindingGroupFilter();
    const selectedTheme = themeVirtual ? parseThemeBindingGroupId(groupFilter) : '';
    return resources.filter(item => {
      if (category === 'worldInfo' && !matchesWorldInfoFilter(item)) return false;
      if (category === 'chats' && characterFilter !== 'all' && item.avatar !== characterFilter) return false;
      if (worldBindingMode() && characterWorldFilter !== 'all' && (item.worldBinding || 'unknown') !== characterWorldFilter) return false;
      if (nativeTagMode() && characterTagFilter !== 'all') {
        if (characterTagFilter === 'untagged' ? !item.nativeTagsKnown || item.nativeTagIds?.length : !item.nativeTagIds?.includes(characterTagFilter)) return false;
      }
      if (themeVirtual && !item.themeBindings?.length) return false;
      if (selectedTheme && !item.themeBindings?.includes(selectedTheme)) return false;
      const themeCompanionFilter = category === 'themes' && ['theme-script-bound', 'theme-wallpaper-bound'].includes(groupFilter);
      if (themeCompanionFilter && !(groupFilter === 'theme-script-bound' ? boundScriptThemes : boundWallpaperThemes).get(item.value)?.length) return false;
      if (!themeVirtual && !themeCompanionFilter && !nativeTagMode() && !worldBindingMode() && groupModule && groupFilter !== 'all') {
        const assignment = resourceCatalog.assignmentFor(groups, groupModule, item.key);
        if (groupFilter === 'ungrouped' ? Boolean(assignment) : assignment !== groupFilter) return false;
      }
      if (!query) return true;
      const haystack = [
        item.label, item.value, item.detail, item.search, item.chatName,
        item.characterName, item.fileName, item.preview, ...(item.themeBindings || []),
      ].filter(Boolean).join(' ').toLocaleLowerCase();
      return haystack.includes(query);
    });
  }

  function renderCategories() {
    categoriesRoot.replaceChildren();
    for (const item of CATEGORIES) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'menu_button menu_button_icon tle-quick-tab';
      button.dataset.category = item.id;
      button.setAttribute('aria-current', category === item.id ? 'page' : 'false');
      button.setAttribute('aria-pressed', String(category === item.id));
      button.classList.toggle('active', category === item.id);
      const icon = doc.createElement('i');
      icon.className = item.icon;
      icon.setAttribute('aria-hidden', 'true');
      const label = doc.createElement('span');
      label.className = 'tle-quick-tab-label';
      label.textContent = item.label;
      button.setAttribute('aria-label', item.label);
      button.append(icon, label);
      categoriesRoot.appendChild(button);
    }
  }

  const directory = createDirectoryPicker({ element, sidebar: groupsRoot, title: groupTitle, createRow, signal });

  function renderGroupList() {
    const rows = [];
    collectGroupRows((id, label, meta, selectedState, group = null) => {
      rows.push({ id, label, meta, selectedState, group });
    });
    directory.update(rows, category === 'chats', busy);
  }

  function collectGroupRows(makeRow) {
    const module = moduleId();
    groupTitle.textContent = category === 'chats' ? '角色' : '分组目录';
    characterDirectoryControls.hidden = category !== 'character';
    for (const button of characterDirectoryControls.querySelectorAll('[data-action="character-directory"]')) {
      const active = button.dataset.source === characterDirectory;
      button.disabled = button.dataset.source === 'tags' && !characterDirectoryMeta.tagsAvailable;
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('active', active);
    }
    const tagStatus = characterDirectoryControls.querySelector('[data-role="character-tag-status"]');
    tagStatus.hidden = characterDirectoryMeta.tagsAvailable;
    tagStatus.textContent = '宿主未提供原生标签映射，保留自定义分组。';
    const tagSelected = characterDirectoryMeta.tags.find(tag => tag.id === characterTagFilter);
    tagTools.hidden = !nativeTagMode() || !characterDirectoryMeta.canEditDefinitions;
    tagTools.querySelector('[data-action="native-tag-create"]').disabled = busy;
    for (const action of ['rename','delete']) tagTools.querySelector('[data-action="native-tag-' + action + '"]').disabled = busy || !tagSelected;
    tagEditor.hidden = tagTools.hidden || !nativeTagEdit;
    tagName.hidden = nativeTagEdit?.action === 'delete';
    tagConfirmText.hidden = nativeTagEdit?.action !== 'delete';
    if (category === 'chats') {
      groupTools.hidden = true;
      groupEditor.hidden = true;
      managingGroups = false;
      selectedGroupIds.clear();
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
      makeRow('all', '全部角色', resources.length + '个', characterFilter === 'all');
      for (const [id, item] of characterMap) {
        makeRow(id, item.label, item.failed ? '读取失败' : item.count + '个', characterFilter === id);
      }
      return;
    }

    if (nativeTagMode()) {
      groupTools.hidden = true;
      groupEditor.hidden = true;
      makeRow('all', '全部角色', String(resources.length), characterTagFilter === 'all');
      makeRow('untagged', '无标签', String(resources.filter(item => item.nativeTagsKnown && !item.nativeTagIds?.length).length), characterTagFilter === 'untagged');
      for (const tag of characterDirectoryMeta.tags) {
        makeRow(tag.id, tag.name, String(resources.filter(item => item.nativeTagIds?.includes(tag.id)).length), characterTagFilter === tag.id);
      }
      return;
    }

    if (worldBindingMode()) {
      groupTools.hidden = true;
      groupEditor.hidden = true;
      managingGroups = false;
      selectedGroupIds.clear();
      const count = filter => resources.filter(item =>
        filter === 'all' || (item.worldBinding || 'unknown') === filter).length;
      makeRow('all', '全部角色', String(count('all')), characterWorldFilter === 'all');
      makeRow('bound', '已绑定', String(count('bound')), characterWorldFilter === 'bound');
      makeRow('unbound', '未绑定', String(count('unbound')), characterWorldFilter === 'unbound');
      makeRow('unknown', '待核对', String(count('unknown')), characterWorldFilter === 'unknown');
      return;
    }
    if (!module) {
      groupTools.hidden = true;
      groupEditor.hidden = true;
      managingGroups = false;
      selectedGroupIds.clear();
      return;
    }

    groupTools.hidden = false;
    addGroupButton.hidden = false;
    const groupsForModule = resourceCatalog.groupsFor(groups, module);
    selectedGroupIds = new Set([...selectedGroupIds].filter(id => groupsForModule.some(group => group.id === id)));
    const activeGroup = groupsForModule.find(group => group.id === groupFilter);
    const selectedTheme = category === 'backgrounds' ? parseThemeBindingGroupId(groupFilter) : '';
    const isThemeVirtual = isThemeBindingGroupFilter();
    selectedGroupName.textContent = activeGroup?.name ||
      (groupFilter === 'all' ? '全部项目' :
        groupFilter === 'ungrouped' ? '未分组' :
          groupFilter === 'theme-script-bound' ? '已绑定脚本' :
          groupFilter === 'theme-wallpaper-bound' ? '已绑定背景' :
          groupFilter === 'theme-bound' ? '已绑定主题' :
            selectedTheme || '虚拟分组');
    const counts = new Map();
    for (const item of resources) {
      const id = resourceCatalog.assignmentFor(groups, module, item.key) || '';
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    const activeGroupResourceCount = counts.get(activeGroup?.id) || 0;
    selectedGroupCount.textContent = activeGroup
      ? activeGroupResourceCount + ' 项资源 · 已勾选 ' + selectedGroupIds.size + ' 个分组'
      : (isThemeVirtual ? '只读虚拟分组 · 已勾选 ' : '系统目录视图 · 已勾选 ') +
        selectedGroupIds.size + ' 个自定义分组';
    renameSelectedGroupButton.hidden = !managingGroups;
    deleteSelectedGroupsButton.hidden = !managingGroups;
    renameSelectedGroupButton.disabled = busy || selectedGroupIds.size !== 1;
    deleteSelectedGroupsButton.disabled = busy || selectedGroupIds.size === 0;
    autoGroupButton.disabled = busy || resources.length === 0;
    renameConfirmButton.disabled = busy || !editingGroupId;
    groupDeleteConfirmButton.disabled = busy || !deletingGroupIds.length;
    groupName.disabled = busy;
    renameInput.disabled = busy;
    groupSelection.hidden = !managingGroups;
    renameEditor.hidden = !managingGroups || !editingGroupId;
    groupDeleteConfirm.hidden = !managingGroups || !deletingGroupIds.length;
    groupEditor.hidden = !managingGroups && groupCreateRow.hidden;
    addGroupButton.setAttribute('aria-expanded', String(!groupCreateRow.hidden));
    syncManageGroupsButton();

    const assignedCount = groupId => counts.get(groupId) || 0;
    const ungroupedCount = assignedCount('');
    makeRow('all', '全部项目', String(resources.length), groupFilter === 'all');
    makeRow('ungrouped', '未分组', String(ungroupedCount), groupFilter === 'ungrouped');
    if (category === 'themes') {
      makeRow('theme-wallpaper-bound', '已绑定背景', String(resources.filter(item => boundWallpaperThemes.get(item.value)?.length).length), groupFilter === 'theme-wallpaper-bound');
      if (themeScripts) makeRow('theme-script-bound', '已绑定脚本', String(resources.filter(item => boundScriptThemes.get(item.value)?.length).length), groupFilter === 'theme-script-bound');
    }
    if (category === 'backgrounds' && themeWallpaperData.available && themeWallpaperData.themes.length) {
      const themeBoundCount = resources.filter(item => item.themeBindings?.length).length;
      makeRow('theme-bound', '已绑定主题', String(themeBoundCount), groupFilter === 'theme-bound');
      for (const theme of themeWallpaperData.themes) {
        makeRow(themeBindingGroupId(theme.name), theme.name, String(theme.matchedCount),
          groupFilter === themeBindingGroupId(theme.name));
      }
    }
    for (const group of groupsForModule) {
      makeRow(group.id, (group.icon ? group.icon + ' ' : '') + group.name,
        String(assignedCount(group.id)), groupFilter === group.id, group);
    }
  }

  function createRow({ id, label, meta, selectedState, group, detail }, mobile = false) {
    const row = doc.createElement('div');
    row.className = 'tle-quick-filter-item';
    row.dataset.groupId = id;
    const choose = doc.createElement(mobile ? 'div' : 'button');
    if (mobile) {
      choose.className = 'tle-directory-option';
      choose.setAttribute('role', 'option');
      choose.setAttribute('aria-selected', String(selectedState));
      choose.tabIndex = -1;
    } else {
      choose.type = 'button';
      choose.className = 'menu_button menu_button_icon tle-quick-filter';
      choose.setAttribute('aria-pressed', String(selectedState));
      choose.classList.toggle('active', selectedState);
    }
    choose.dataset.action = category === 'chats' ? 'select-character'
      : nativeTagMode() ? 'select-native-tag'
        : worldBindingMode() ? 'select-character-world-filter' : 'select-group';
    if (category === 'chats') choose.dataset.characterId = id;
    else if (worldBindingMode()) choose.dataset.filter = id;
    else choose.dataset.groupId = id;
    const accessibleMeta = category === 'chats'
      ? (/^\d+个$/.test(meta) ? meta + '聊天文件' : meta)
      : (meta ? meta + ' 项' : '');
    choose.setAttribute('aria-label', label + (accessibleMeta ? '，' + accessibleMeta : ''));
    choose.title = worldBindingMode()
      ? ({ all: '查看全部角色', bound: '查看已绑定世界书的角色', unbound: '查看未绑定世界书的角色', unknown: '查看绑定状态待核对的角色' }[id] || label)
      : group
        ? (managingGroups
          ? '查看「' + group.name + '」；勾选右侧复选框可加入批量删除。'
          : '查看「' + group.name + '」；点击「管理分组」可重命名或批量删除。')
        : id === 'ungrouped'
          ? '查看尚未归组的项目；系统目录不可重命名或删除。'
          : '查看全部项目；系统目录不可重命名或删除。';
    if (isThemeBindingGroupFilter(id)) choose.title = '查看已绑定的背景，绑定关系只读。';
    const labelNode = doc.createElement('span');
    labelNode.className = 'tle-quick-filter-label';
    labelNode.textContent = label;
    labelNode.title = label;
    if (detail && mobile) {
      const file = doc.createElement('small');
      file.textContent = detail;
      labelNode.appendChild(file);
      choose.setAttribute('aria-label', label + '，' + detail + '，' + accessibleMeta);
    }
    choose.appendChild(labelNode);
    if (meta) {
      const countNode = doc.createElement('small');
      countNode.className = 'tle-quick-filter-count';
      countNode.textContent = meta;
      choose.appendChild(countNode);
    }
    row.appendChild(choose);
    if (group) {
      const selectLabel = doc.createElement('label');
      selectLabel.className = 'tle-quick-filter-select';
      selectLabel.hidden = !managingGroups;
      const checkbox = doc.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.dataset.groupSelectId = group.id;
      checkbox.checked = selectedGroupIds.has(group.id);
      checkbox.disabled = busy;
      checkbox.setAttribute('aria-label', '选择分组「' + group.name + '」用于批量删除');
      selectLabel.appendChild(checkbox);
      row.appendChild(selectLabel);
    }
    return row;
  }

  function renderMoveTargets() {
    const module = moduleId();
    if (!module || !selected.size || busy) {
      moveTargetsOpen = false;
      moveResult = '';
    }
    const tagsMode = nativeTagMode();
    const canMove = Boolean(module && (!tagsMode || characterDirectoryMeta.canEditMembership));
    moveButton.hidden = !canMove || !selected.size;
    moveButton.disabled = !canMove || !selected.size || busy;
    moveButton.querySelector('span').textContent = tagsMode ? '标签' : '移动';
    moveButton.title = tagsMode ? '添加或移除标签' : '移动到分组';
    moveButton.setAttribute('aria-label', moveButton.title);
    moveButton.setAttribute('aria-expanded', String(moveTargetsOpen));
    moveButton.classList.toggle('active', moveTargetsOpen);
    moveTargets.hidden = !moveTargetsOpen;
    if (!moveTargetsOpen) return;
    if (tagsMode) {
      moveDestination.replaceChildren();
      const placeholder = doc.createElement('option');
      placeholder.value = ''; placeholder.textContent = '选择标签操作'; placeholder.disabled = true; placeholder.selected = true;
      moveDestination.appendChild(placeholder);
      const entries = resources.filter(item => selected.has(item.key));
      for (const tag of characterDirectoryMeta.tags) {
        for (const action of ['add', 'remove']) {
          const option = doc.createElement('option');
          option.value = action + ':' + tag.id;
          option.textContent = (action === 'add' ? '添加：' : '移除：') + tag.name;
          option.disabled = action === 'add' ? entries.every(item => item.nativeTagIds?.includes(tag.id)) : entries.every(item => !item.nativeTagIds?.includes(tag.id));
          moveDestination.appendChild(option);
        }
      }
      moveMessage.textContent = moveResult || '为所选 ' + selected.size + ' 个角色添加或移除标签，不影响其他标签。';
      return;
    }
    const available = resourceCatalog.groupsFor(groups, module);
    const groupNames = new Map(available.map(group => [group.id, group.name]));
    const selectedKeys = [...selected];
    const sourceIds = new Set(selectedKeys.map(key => resourceCatalog.assignmentFor(groups, module, key) || ''));
    const source = sourceIds.size === 1 ? (groupNames.get([...sourceIds][0]) || '未分组') : '多个分组';
    moveDestination.replaceChildren();
    const placeholder = doc.createElement('option');
    placeholder.textContent = '选择分组';
    placeholder.disabled = true;
    placeholder.value = '';
    placeholder.selected = true;
    moveDestination.appendChild(placeholder);
    const destinations = [{ id: '', name: '未分组' }, ...available];
    for (const group of destinations) {
      const option = doc.createElement('option');
      option.value = 'group:' + group.id;
      option.textContent = (group.icon ? group.icon + ' ' : '') + group.name;
      option.disabled = selectedKeys.every(key => (resourceCatalog.assignmentFor(groups, module, key) || '') === group.id);
      moveDestination.appendChild(option);
    }
    moveDestination.value = '';
    moveMessage.textContent = moveResult || ('将 ' + selectedKeys.length + ' 项从「' + source + '」移入所选分组');
  }

  function resetResourceOperation() {
    closeNameEditor();
    moveTargetsOpen = false;
    moveResult = '';
    renderMoveTargets();
    cancelDeleteSelected();
  }

  function allVisibleSelected() {
    const visible = visibleResources().filter(item => !item.disabled && !item.isCurrent);
    return selected.size > 0 && (!visible.length || visible.every(item => selected.has(item.key)));
  }

  function renderResources() {
    const filtered = visibleResources();
    selectionActions.hidden = selected.size === 0;
    renderMoveTargets();
    const isBackgrounds = category === 'backgrounds';
    const isBackgroundGrid = isBackgrounds && backgroundView === 'grid';
    const view = isBackgrounds ? backgroundView : resourceView;
    list.dataset.view = view;
    list.dataset.category = category;
    for (const button of resourceViewSwitch.querySelectorAll('button[data-view]')) {
      const active = button.dataset.view === view;
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('active', active);
      button.disabled = busy;
    }
    selectVisibleButton.disabled = busy || !filtered.some(item => !item.disabled && !item.isCurrent);
    const fragment = doc.createDocumentFragment();
    for (const item of filtered) {
      const row = doc.createElement('div');
      row.className = 'tle-quick-item';
      row.classList.toggle('tle-quick-item-worldbook', category === 'worldInfo');
      row.classList.toggle('tle-quick-item-background', category === 'backgrounds');
      const disabled = busy || item.disabled === true || item.isCurrent === true;
      row.setAttribute('aria-disabled', String(disabled));
      const checkbox = doc.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'tle-quick-item-check';
      checkbox.dataset.resourceKey = item.key;
      checkbox.checked = selected.has(item.key);
      checkbox.disabled = disabled;
      const copy = doc.createElement('div');
      copy.className = 'tle-quick-item-copy';
      copy.title = category === 'backgrounds'
        ? item.label || item.value || ''
        : item.detail || item.label || item.chatName || '';
      const name = doc.createElement('span');
      name.className = 'tle-quick-item-title';
      name.textContent = (item.section ? String(item.section) + ' · ' : '') +
        (item.label || item.chatName || item.value || '未命名资源');
      const detail = doc.createElement('small');
      detail.className = 'tle-quick-item-detail';
      if (category === 'chats') {
        detail.textContent = [
          item.characterName,
          item.messageCount ? item.messageCount + ' 条消息' : '',
          item.fileSize,
          item.timestamp ? new Date(item.timestamp).toLocaleString() : '',
        ].filter(Boolean).join(' · ');
      } else if (category === 'backgrounds') {
        const note = item.themeBindingAmbiguous ? '主题绑定文件名不唯一，未自动关联'
          : item.themeBindings?.length ? '绑定主题：' + item.themeBindings.join('、') : '';
        if (note) {
          copy.title += ' · ' + note;
          if (!isBackgroundGrid && item.themeBindingAmbiguous) detail.textContent = note;
        }
      } else {
        detail.textContent = item.detail || item.search || '';
      }
      const themeScriptCount = category === 'themes' ? (boundScriptThemes.get(item.value)?.length || 0) : 0;
      const themeBackgrounds = category === 'themes' ? boundWallpaperThemes.get(item.value) : null;
      const linkedThemes = isBackgrounds && !item.themeBindingAmbiguous ? item.themeBindings : null;
      const hasBindings = Boolean(themeScriptCount || themeBackgrounds?.length || linkedThemes?.length);
      const statusLabel = item.statusLabel || (item.isCurrent ? '当前聊天' : item.active ? '正在使用' : '');
      let titleRow;
      if (statusLabel || (hasBindings && !isBackgroundGrid) || category === 'themes') {
        titleRow = doc.createElement('div');
        titleRow.className = 'tle-quick-item-title-row';
        if (category === 'themes') titleRow.classList.add('tle-resource-bindings');
        titleRow.appendChild(name);
        if (statusLabel) {
          const badge = doc.createElement('span');
          badge.className = 'tle-quick-item-status is-' + (item.statusTone || 'neutral');
          badge.textContent = statusLabel;
          titleRow.appendChild(badge);
        }
        if (item.binding?.global) {
          const globalBadge = doc.createElement('span');
          globalBadge.className = 'tle-quick-item-status is-global';
          globalBadge.textContent = '全局启用';
          globalBadge.title = '已加入全局启用列表；此状态与角色卡绑定相互独立。';
          titleRow.appendChild(globalBadge);
        }
        copy.appendChild(titleRow);
      } else {
        copy.appendChild(name);
      }
      if (detail.textContent) copy.appendChild(detail);
      if (category === 'chats' && item.preview) {
        const excerpt = doc.createElement('small');
        excerpt.className = 'tle-quick-chat-excerpt';
        excerpt.textContent = item.preview;
        copy.appendChild(excerpt);
      }
      if (category === 'chats' && editingChat?.key === item.key) {
        const editor = doc.createElement('div');
        editor.className = 'tle-quick-background-rename-row';
        const input = doc.createElement('input');
        input.type = 'text';
        input.className = 'text_pole';
        input.dataset.role = 'chat-rename-name';
        input.value = editingChat.name;
        input.maxLength = 200;
        input.setAttribute('aria-label', '新聊天文件名');
        input.disabled = busy;
        editor.append(input, chatAction('confirm-chat-rename', '确认重命名', 'fa-check'), chatAction('cancel-chat-rename', '取消重命名', 'fa-xmark'));
        copy.appendChild(editor);
      }
      if (category === 'backgrounds' && editingBackground?.key === item.key) {
        const editor = doc.createElement('div');
        editor.className = 'tle-quick-background-rename-row';
        editor.dataset.role = 'background-rename-editor';
        const input = doc.createElement('input');
        input.type = 'text';
        input.className = 'text_pole';
        input.dataset.role = 'background-rename-name';
        input.maxLength = Math.max(1, 240 - editingBackground.extension.length);
        input.value = editingBackground.stem;
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.setAttribute('aria-label', '新背景文件名（不含扩展名）');
        const confirm = doc.createElement('button');
        confirm.type = 'button';
        confirm.className = 'menu_button menu_button_icon tle-quick-icon-action';
        confirm.dataset.action = 'confirm-background-rename';
        confirm.title = '确认重命名';
        confirm.setAttribute('aria-label', '确认重命名背景文件');
        const confirmIcon = doc.createElement('i');
        confirmIcon.className = 'fa-solid fa-check';
        confirmIcon.setAttribute('aria-hidden', 'true');
        confirm.appendChild(confirmIcon);
        const cancel = doc.createElement('button');
        cancel.type = 'button';
        cancel.className = 'menu_button menu_button_icon tle-quick-icon-action';
        cancel.dataset.action = 'cancel-background-rename';
        cancel.title = '取消重命名';
        cancel.setAttribute('aria-label', '取消重命名背景文件');
        const cancelIcon = doc.createElement('i');
        cancelIcon.className = 'fa-solid fa-xmark';
        cancelIcon.setAttribute('aria-hidden', 'true');
        cancel.appendChild(cancelIcon);
        editor.append(input, confirm, cancel);
        copy.appendChild(editor);
        const extensionHint = doc.createElement('small');
        extensionHint.className = 'tle-quick-item-detail';
        extensionHint.textContent = editingBackground.extension
          ? '扩展名保持为 ' + editingBackground.extension
          : '此文件没有扩展名';
        copy.appendChild(extensionHint);
        const referenceWarning = doc.createElement('small');
        referenceWarning.className = 'tle-quick-item-detail';
        referenceWarning.textContent = '其他聊天的锁定背景和第三方「主题绑定壁纸」引用不会自动更新旧文件名；如有使用，请手动同步。';
        copy.appendChild(referenceWarning);
      }
      if (category === 'backgrounds') {
        const previewWrap = doc.createElement('div');
        previewWrap.className = 'tle-quick-avatar tle-quick-background-preview';
        previewWrap.dataset.kind = 'background';
        if (item.previewUrl) {
          const preview = doc.createElement('img');
          preview.alt = '';
          preview.loading = 'lazy';
          preview.decoding = 'async';
          preview.setAttribute('fetchpriority', 'low');
          preview.referrerPolicy = 'no-referrer';
          preview.src = String(item.previewUrl);
          preview.addEventListener('error', () => {
            previewWrap.classList.add('is-fallback');
            preview.remove();
          }, { once: true });
          previewWrap.appendChild(preview);
        } else {
          previewWrap.classList.add('is-fallback');
        }
        row.append(checkbox, previewWrap);
      } else {
        row.appendChild(checkbox);
      }
      if (item.avatarKind) {
        const avatarWrap = doc.createElement('span');
        avatarWrap.className = 'tle-quick-avatar';
        avatarWrap.dataset.kind = item.avatarKind;
        if (item.avatarUrl) {
          const avatar = doc.createElement('img');
          avatar.alt = '';
          avatar.loading = 'lazy';
          avatar.decoding = 'async';
          avatar.src = String(item.avatarUrl);
          avatar.addEventListener('error', () => {
            avatarWrap.classList.add('is-fallback');
            avatar.remove();
          }, { once: true });
          avatarWrap.appendChild(avatar);
        } else {
          avatarWrap.classList.add('is-fallback');
        }
        row.appendChild(avatarWrap);
      }
      row.appendChild(copy);
      const backgroundActions = isBackgroundGrid ? doc.createElement('div') : null;
      if (backgroundActions) backgroundActions.className = 'tle-quick-background-actions';
      const module = moduleId();
      if (nativeTagMode()) {
        const tags = characterDirectoryMeta.tags.filter(tag => item.nativeTagIds?.includes(tag.id));
        for (const tag of tags.slice(0, 3)) {
          const chip = doc.createElement('button');
          chip.type = 'button'; chip.className = 'tle-quick-group-tag';
          chip.dataset.action = 'select-native-tag'; chip.dataset.groupId = tag.id;
          chip.textContent = tag.name; row.appendChild(chip);
        }
      } else if (module && !worldBindingMode()) {
        const assignment = resourceCatalog.assignmentFor(groups, module, item.key);
        const assignedGroup = resourceCatalog.groupsFor(groups, module).find(group => group.id === assignment);
        const groupLabel = assignedGroup
          ? (assignedGroup.icon ? assignedGroup.icon + ' ' : '') + assignedGroup.name
          : '未分组';
        const groupTag = doc.createElement('button');
        groupTag.type = 'button';
        groupTag.className = 'tle-quick-group-tag';
        groupTag.dataset.action = 'filter-resource-group';
        groupTag.dataset.groupId = assignedGroup?.id || 'ungrouped';
        groupTag.textContent = groupLabel;
        groupTag.title = '点击查看该分组中的全部项目';
        groupTag.setAttribute('aria-label', '筛选分组：' + (assignedGroup?.name || '未分组'));
        const groupParent = backgroundActions || (hasBindings || category === 'themes' ? titleRow : row);
        groupParent.appendChild(groupTag);
      }
      if (category === 'themes') {
        const count = themeScriptCount;
        const description = count
          ? '已绑定 ' + count + ' 个脚本 · ' + (themeScriptsEnabled ? '自动配套开启' : '自动配套关闭') + '；点击管理主题脚本配套'
          : '尚未绑定主题脚本；点击添加主题脚本配套';
        const button = chatAction('edit-theme-scripts', description, 'fa-link', item.key);
        button.classList.add('tle-quick-item-status', 'tle-binding-status');
        const label = doc.createElement('span');
        label.textContent = '脚本';
        button.appendChild(label);
        button.disabled = busy;
        titleRow.appendChild(button);
      }
      if (hasBindings) {
        const parent = backgroundActions || titleRow;
        parent.classList.add('tle-resource-bindings');
        const addBadge = (label, description) => {
          const badge = doc.createElement('span');
          badge.className = 'tle-quick-item-status tle-binding-status';
          badge.title = description;
          badge.setAttribute('aria-label', description);
          const icon = doc.createElement('i');
          icon.className = 'fa-solid fa-link';
          icon.setAttribute('aria-hidden', 'true');
          badge.append(icon, doc.createTextNode(label));
          parent.appendChild(badge);
        };
        if (themeBackgrounds?.length) addBadge('背景', '绑定背景：' + themeBackgrounds.join('、'));
        if (linkedThemes?.length) addBadge('主题', '绑定主题：' + linkedThemes.join('、'));
      }
      if (isBackgrounds && !editingBackground && resourceManagement.readBackgroundOriginal) {
        (backgroundActions || row).append(chatAction('export-background', '导出背景原图', 'fa-download', item.key));
      }
      if (category === 'backgrounds' && !editingBackground &&
          !item.active && !item.disabled && typeof resourceManagement.renameBackground === 'function') {
        const renameButton = doc.createElement('button');
        renameButton.type = 'button';
        renameButton.className = 'menu_button menu_button_icon tle-quick-icon-action';
        renameButton.dataset.action = 'rename-background';
        renameButton.dataset.resourceKey = item.key;
        renameButton.title = '重命名背景文件';
        renameButton.setAttribute('aria-label', '重命名背景文件：' + item.value);
        const renameIcon = doc.createElement('i');
        renameIcon.className = 'fa-solid fa-pen-to-square';
        renameIcon.setAttribute('aria-hidden', 'true');
        renameButton.appendChild(renameIcon);
        (backgroundActions || row).appendChild(renameButton);
      }
      if (category === 'chats') {
        const actions = doc.createElement('div');
        actions.className = 'tle-quick-chat-actions';
        if (resourceManagement.openCharacterChat && !editingChat) {
          actions.append(chatAction('open-chat', '打开聊天', 'fa-arrow-up-right-from-square', item.key));
        }
        if (typeof resourceManagement.readCharacterChat === 'function') actions.append(chatAction('preview-chat', '查看聊天正文', 'fa-eye', item.key));
        if (!disabled && !editingChat && typeof resourceManagement.renameCharacterChat === 'function') actions.append(chatAction('rename-chat', '重命名聊天文件', 'fa-pen-to-square', item.key));
        row.appendChild(actions);
      }
      // Keep every title-row capsule together as one flex item on compact screens.
      // display: contents preserves the existing desktop layout and handlers.
      if (titleRow?.classList.contains('tle-resource-bindings') && !isBackgroundGrid) {
        const badges = [...titleRow.children].filter(node => node.matches('.tle-quick-group-tag, .tle-quick-item-status'));
        if (badges.length) {
          const badgeGroup = doc.createElement('div');
          badgeGroup.className = 'tle-resource-badge-group';
          badgeGroup.append(...badges);
          titleRow.appendChild(badgeGroup);
        }
      }
      if (backgroundActions?.childElementCount) row.appendChild(backgroundActions);
      fragment.appendChild(row);
    }
    list.replaceChildren(fragment);
    if (!filtered.length) {
      const empty = doc.createElement('div');
      empty.className = 'tle-quick-empty';
      empty.textContent = resources.length ? '当前筛选条件下没有资源。' : '当前分类没有可管理的资源。';
      list.appendChild(empty);
    }
    const selectable = filtered.filter(item => !item.disabled && !item.isCurrent);
    const allSelected = allVisibleSelected();
    selectVisibleButton.disabled = busy || (!selectable.length && !selected.size);
    selectVisibleButton.setAttribute('aria-pressed', String(allSelected));
    selectVisibleButton.title = allSelected ? '清空选择' : '全选当前结果';
    selectVisibleButton.setAttribute('aria-label', selectVisibleButton.title);
    selectVisibleButton.querySelector('span').textContent = allSelected ? '取消全选' : '全选';
    selectVisibleButton.querySelector('i').className = allSelected ? 'fa-solid fa-square-xmark' : 'fa-solid fa-list-check';
    listSummary = filtered.length + ' / ' + resources.length + ' 项 · 已选 ' + selected.size + ' 项' +
      (groupFilter === 'all' ? '' : ' · 已按分组筛选');
    if (category === 'worldInfo' && worldInfoMeta.unloadedCount) {
      listSummary += ' · ' + worldInfoMeta.unloadedCount + ' 张角色卡尚未加载，主要绑定待核对';
    }
    status.textContent = [listSummary, statusMessage].filter(Boolean).join(' · ');
    const deleteSupported = ['themes', 'backgrounds', 'chats', 'character', 'preset', 'reasoning', 'persona', 'worldInfo'].includes(category);
    const selectedResources = resources.filter(item => selected.has(item.key));
    const reservedOnly = ['preset', 'reasoning'].includes(category) && selectedResources.length > 0 &&
      selectedResources.every(item =>
        String(item.value || '').toLocaleLowerCase() === 'gui' ||
        String(item.label || '').toLocaleLowerCase() === 'gui'
      );
    renameThemesButton.hidden = category !== 'themes' || !selected.size || !themeScripts?.renameThemes || !resourceCatalog.moveThemeReferences;
    renameThemesButton.disabled = busy;
    if (!selected.size || category !== 'themes') closeNameEditor();
    exportButton.hidden = !isBackgrounds || !selected.size || !resourceManagement.readBackgroundOriginal;
    exportButton.disabled = busy;
    deleteButton.hidden = !deleteSupported || !selected.size;
    deleteButton.disabled = busy || !selected.size || !deleteSupported || reservedOnly;
    deleteButton.title = reservedOnly ? 'GUI 预设是酒馆原生保留项，不能删除。' : '删除选中资源';
    if (deleteSnapshot && (busy || deleteSnapshot.category !== category ||
        deleteSnapshot.keys.length !== selected.size || deleteSnapshot.keys.some(key => !selected.has(key)))) {
      cancelDeleteSelected();
    }
  }

  function render() {
    if (disposed || signal.aborted) return;
    renderCategories();
    renderGroupList();
    renderWorldInfoFilters();
    renderResources();
    refreshButton.disabled = busy;
  }

  function setStatus(message) {
    statusMessage = String(message || '');
    status.textContent = [listSummary, statusMessage].filter(Boolean).join(' · ');
  }

  function isMobileBackgroundRename() {
    try {
      if (typeof win.matchMedia === 'function') {
        return win.matchMedia('(max-width: 700px)').matches;
      }
    } catch {
      // Fall back to the actual viewport width when matchMedia is unavailable.
    }
    return Number(win.innerWidth) <= 700;
  }

  function bindBackgroundRenamePopupViewport(popup) {
    const viewport = win.visualViewport;
    const dialog = popup?.dlg;
    if (!viewport || !dialog?.style || typeof viewport.addEventListener !== 'function') {
      return () => {};
    }
    const update = () => {
      const height = Math.max(1, Number(viewport.height) || Number(win.innerHeight) || 1);
      const width = Math.max(1, Number(viewport.width) || Number(win.innerWidth) || 1);
      const offsetTop = Number(viewport.offsetTop) || 0;
      const maxHeight = Math.max(1, Math.floor(height - 16));
      const measuredHeight = Number(dialog.getBoundingClientRect?.().height) ||
        Number(dialog.offsetHeight) || 0;
      const effectiveHeight = Math.min(Math.max(measuredHeight, Math.min(180, maxHeight)), maxHeight);
      dialog.style.position = 'fixed';
      dialog.style.left = '50%';
      dialog.style.right = 'auto';
      dialog.style.top = Math.round(offsetTop + Math.max(8, (height - effectiveHeight) / 2)) + 'px';
      dialog.style.bottom = 'auto';
      dialog.style.margin = '0';
      dialog.style.transform = 'translateX(-50%)';
      dialog.style.maxHeight = maxHeight + 'px';
      dialog.style.maxWidth = Math.max(1, Math.floor(width - 24)) + 'px';
      const body = dialog.querySelector('.popup-body');
      if (body) body.style.maxHeight = Math.max(1, maxHeight - 8) + 'px';
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    win.addEventListener('resize', update);
    update();
    return () => {
      viewport.removeEventListener?.('resize', update);
      viewport.removeEventListener?.('scroll', update);
      win.removeEventListener('resize', update);
    };
  }

  async function requestBackgroundRenamePopup(editing) {
    const showNativeInputPopup = host?.showNativeInputPopup;
    if (typeof showNativeInputPopup !== 'function') {
      setStatus('当前 Core 未提供整理侠原生输入弹窗能力；移动端无法安全重命名背景文件。');
      return false;
    }

    const content = doc.createElement('div');
    const extensionHint = doc.createElement('p');
    extensionHint.textContent = editing.extension
      ? '文件扩展名将保持为 ' + editing.extension + '。'
      : '此文件没有扩展名。';
    const referenceWarning = doc.createElement('small');
    referenceWarning.textContent = '其他聊天的锁定背景和第三方「主题绑定壁纸」引用不会自动更新旧文件名；如有使用，请手动同步。';
    content.append(extensionHint, referenceWarning);

    let cleanupViewport = () => {};
    let result;
    try {
      result = await showNativeInputPopup.call(host, content, editing.stem, {
        okButton: '确认',
        cancelButton: '取消',
        placeholder: '新背景文件名（不含扩展名）',
        animation: 'fast',
        onOpen(popup) {
          const input = popup?.mainInput;
          if (input) {
            input.maxLength = Math.max(1, 240 - editing.extension.length);
            input.autocomplete = 'off';
            input.spellcheck = false;
            input.setAttribute('aria-label', '新背景文件名（不含扩展名）');
          }
          cleanupViewport = bindBackgroundRenamePopupViewport(popup);
        },
        onClose() {
          cleanupViewport();
          cleanupViewport = () => {};
        },
      });
    } catch (error) {
      cleanupViewport();
      setStatus('打开背景重命名窗口失败：' + (error?.message || error));
      return false;
    }
    if (result == null || result === false) {
      setStatus('已取消重命名，文件未修改。');
      return false;
    }
    const stem = String(result).trim();
    if (!stem) {
      setStatus('文件名不能为空。');
      return false;
    }
    return commitBackgroundRename(editing, stem);
  }

  async function beginRenameBackground(key) {
    if (category !== 'backgrounds' || busy || signal.aborted) return false;
    if (typeof resourceManagement.renameBackground !== 'function') {
      setStatus('当前 Core 尚未提供背景重命名接口；请先更新 Test Core。');
      return false;
    }
    const item = resources.find(candidate => candidate.key === String(key || ''));
    if (!item) {
      setStatus('背景文件已不在当前列表中，请刷新后重试。');
      return false;
    }
    if (item.active || item.disabled) {
      setStatus('当前正在使用的背景不可重命名；请先切换到其他背景。');
      return false;
    }
    const { stem, extension } = splitBackgroundFilename(item.value);
    const editing = { key: item.key, value: item.value, stem, extension };
    if (isMobileBackgroundRename()) return requestBackgroundRenamePopup(editing);
    editingBackground = editing;
    renderResources();
    const input = list.querySelector('[data-role="background-rename-name"]');
    input?.focus();
    input?.select();
    return true;
  }

  function cancelBackgroundRename() {
    if (!editingBackground) return false;
    editingBackground = null;
    renderResources();
    setStatus('已取消重命名，文件未修改。');
    return true;
  }

  async function commitBackgroundRename(editing, rawStem) {
    if (!editing || busy || signal.aborted) return false;
    const stem = String(rawStem ?? '').trim();
    if (!stem) {
      setStatus('文件名不能为空。');
      return false;
    }
    const nextName = stem + editing.extension;
    if (nextName === editing.value) {
      if (editingBackground?.key === editing.key) {
        editingBackground = null;
        renderResources();
      }
      setStatus('文件名没有变化，未执行重命名。');
      return false;
    }
    const item = resources.find(candidate => candidate.key === editing.key);
    if (!item || item.active || item.disabled) {
      if (editingBackground?.key === editing.key) {
        editingBackground = null;
        renderResources();
      }
      setStatus('背景状态已变化或文件已不存在；未执行重命名，请刷新列表。');
      return false;
    }
    editingBackground = null;
    busy = true;
    render();
    setStatus('正在重命名背景文件…');
    let summary = '';
    try {
      const result = await resourceManagement.renameBackground(item, nextName, { signal });
      const module = moduleId();
      if (module) {
        const assignment = resourceCatalog.assignmentFor(groups, module, item.key);
        const next = cloneGroups(groups);
        const assignments = next.assignments[module] || {};
        delete assignments[item.key];
        if (assignment) assignments[result.newKey] = assignment;
        next.assignments[module] = assignments;
        try {
          saveGroups(next);
        } catch (error) {
          summary += '背景已重命名，但分组归属迁移失败：' + (error?.message || error) + '。';
        }
      }
      selected.delete(item.key);
      summary += '背景已重命名：' + editing.value + ' → ' + result.newName + '。';
      if (result.selectorRefreshFailed) summary += '酒馆原生背景选择器刷新失败，请手动刷新背景列表。';
    } catch (error) {
      if (error?.name !== 'AbortError') summary = '背景重命名失败：' + (error?.message || error);
    } finally {
      busy = false;
      await refresh();
      if (summary) setStatus(summary);
    }
    return true;
  }

  async function confirmBackgroundRename() {
    const editing = editingBackground;
    if (!editing || busy || signal.aborted) return false;
    const input = list.querySelector('[data-role="background-rename-name"]');
    const stem = String(input?.value ?? '').trim();
    if (!stem) {
      setStatus('文件名不能为空。');
      input?.focus();
      return false;
    }
    return commitBackgroundRename(editing, stem);
  }

  function chatAction(action, title, icon, key) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'menu_button menu_button_icon tle-quick-icon-action';
    button.dataset.action = action;
    if (key) button.dataset.resourceKey = key;
    button.title = title;
    button.setAttribute('aria-label', title);
    const image = doc.createElement('i');
    image.className = 'fa-solid ' + icon;
    image.setAttribute('aria-hidden', 'true');
    button.appendChild(image);
    return button;
  }

  function closeThemeScripts() {
    themeEditorGeneration++;
    themeEditor = null;
    if (!themePanel.hidden) {
      themePanel.hidden = true;
      resourcePage.hidden = currentPage !== 'resources';
      themePanel.querySelector('[data-role="theme-script-list"]').replaceChildren();
    }
  }

  async function openThemeScripts(key) {
    const item = resources.find(resource => resource.key === key);
    if (!item || category !== 'themes') return;
    const generation = ++themeEditorGeneration;
    themeEditor = { item, state: null, selected: new Set(), loading: true };
    resourcePage.hidden = true;
    themePanel.hidden = false;
    themePanel.querySelector('[data-role="theme-script-title"]').textContent = item.label || item.value;
    themePanel.querySelector('[data-role="theme-script-wallpapers"]').textContent =
      '绑定背景（只读）：' + ((boundWallpaperThemes.get(item.value) || []).join('、') || '无或不可读取');
    const listNode = themePanel.querySelector('[data-role="theme-script-list"]');
    const statusNode = themePanel.querySelector('[data-role="theme-script-status"]');
    const toggle = themePanel.querySelector('[data-action="toggle-theme-scripts"]');
    const save = themePanel.querySelector('[data-action="save-theme-scripts"]');
    toggle.disabled = save.disabled = true;
    listNode.replaceChildren();
    statusNode.textContent = '正在读取全局脚本…';
    if (!themeScripts) {
      statusNode.textContent = '当前 Core 不支持主题脚本配套；背景仍可查看。';
      return;
    }
    try {
      const state = await themeScripts.readState();
      themeScriptsEnabled = state.enabled === true;
      let scripts = [], readError = '';
      try { scripts = (await themeScripts.snapshot()).scripts; }
      catch (error) { readError = String(error?.message || error); }
      if (generation !== themeEditorGeneration || signal.aborted) return;
      themeEditor = { item, state, selected: new Set(state.bindings.find(row => row.theme === item.value)?.scripts || []), loading: false };
      toggle.textContent = '全局自动配套：' + (state.enabled ? '开启' : '关闭');
      toggle.setAttribute('aria-pressed', String(state.enabled));
      toggle.disabled = Boolean(readError) && !state.enabled;
      save.disabled = false;
      const existing = new Set(scripts.map(script => script.id));
      const rows = [...scripts, ...[...themeEditor.selected].filter(id => !existing.has(id)).map(id => ({ id, name: id, missing: true }))];
      for (const script of rows) {
        const row = doc.createElement('label');
        row.className = 'flex-container alignItemsCenter tle-theme-script-row';
        const check = doc.createElement('input');
        check.type = 'checkbox';
        check.dataset.themeScriptId = script.id;
        check.checked = themeEditor.selected.has(script.id);
        check.disabled = !check.checked && (script.excluded || script.duplicate || !script.valid || script.missing);
        const copy = doc.createElement('div');
        copy.className = 'flex1 tle-theme-script-copy';
        const name = doc.createElement('strong');
        name.textContent = script.name;
        const detail = doc.createElement('small');
        const stateLabel = script.missing ? '未找到 / 无法读取' : script.excluded ? '受保护脚本' : script.duplicate ? 'ID 重复' : !script.valid ? '状态不可读取' : script.blocked ? '父文件夹未启用' : script.enabled ? '已启用' : '未启用';
        detail.textContent = [script.folder || '全局', stateLabel].join(' · ');
        copy.append(name, detail);
        row.append(check, copy); listNode.appendChild(row);
      }
      statusNode.textContent = readError ? '脚本目录不可用：' + readError + '；可解除已有绑定。' : '启用自动配套时会执行已授权脚本的 JavaScript；TLE 不审查第三方脚本。';
    } catch (error) {
      if (generation === themeEditorGeneration) statusNode.textContent = String(error?.message || error);
    }
  }

  async function commitThemeScripts(toggleMode = false) {
    const editor = themeEditor;
    if (!editor?.state || editor.loading || !themeScripts) return;
    const statusNode = themePanel.querySelector('[data-role="theme-script-status"]');
    const previous = editor.state.bindings.find(row => row.theme === editor.item.value)?.scripts || [];
    const selectedScripts = [...themePanel.querySelectorAll('input[data-theme-script-id]:checked')].map(input => input.dataset.themeScriptId);
    const enabling = toggleMode && !editor.state.enabled;
    const additions = !toggleMode && selectedScripts.some(id => !previous.includes(id));
    if ((enabling || additions) && !host.confirm('开启主题自动配套会在切换主题时启用对应的酒馆助手脚本，并执行其 JavaScript。只绑定你信任的脚本。是否授权？')) return;
    editor.loading = true;
    try {
      if (toggleMode) {
        await themeScripts.setEnabled(!editor.state.enabled, { authorized: enabling });
      } else {
        await themeScripts.setBinding(editor.item.value, selectedScripts, { authorized: additions });
        if (additions && !(await themeScripts.readState()).enabled) {
          await themeScripts.setEnabled(true, { authorized: true });
        }
      }
      const state = await themeScripts.readState();
      themeScriptsEnabled = state.enabled === true;
      boundScriptThemes = new Map(state.bindings.map(row => [row.theme, row.scripts]));
      if (themeEditor !== editor || signal.aborted) return;
      if (toggleMode) await openThemeScripts(editor.item.key);
      else { closeThemeScripts(); render(); setStatus('主题脚本绑定已保存。'); }
    } catch (error) {
      if (themeEditor === editor) {
        editor.loading = false;
        statusNode.textContent = '操作未完全完成：' + String(error?.message || error) + '；请刷新核对已保存的绑定和脚本实际状态。';
      }
    }
  }

  function closeChatPreview() {
    previewAbort?.abort();
    previewAbort = null;
    previewState = null;
    if (!chatPreview.hidden) {
      chatPreview.hidden = true;
      resourcePage.hidden = currentPage !== 'resources';
      previewMessages.replaceChildren();
      previewTitle.textContent = '';
      previewMeta.textContent = '';
      previewPagination.hidden = true;
    }
  }

  function renderChatPreview() {
    const state = previewState;
    if (!state) return;
    const rows = state.messages;
    const pageSize = 10;
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    state.page = Math.min(pages - 1, Math.max(0, state.page));
    const start = state.range === 'first' ? 0 : state.range === 'last' ? Math.max(0, rows.length - pageSize) : state.page * pageSize;
    for (const button of chatPreview.querySelectorAll('[data-action="chat-preview-range"]')) {
      const active = button.dataset.range === state.range;
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('active', active);
      button.disabled = state.loading || Boolean(state.error);
    }
    previewPagination.hidden = state.range !== 'all' || state.loading || Boolean(state.error);
    previewPage.textContent = (state.page + 1) + ' / ' + pages;
    chatPreview.querySelector('[data-action="chat-preview-prev"]').disabled = state.page === 0;
    chatPreview.querySelector('[data-action="chat-preview-next"]').disabled = state.page >= pages - 1;
    previewMessages.replaceChildren();
    if (state.loading || state.error || !rows.length) {
      previewMessages.textContent = state.loading ? '正在读取所选聊天文件…' : state.error || '此聊天没有可预览的消息。';
      return;
    }
    const fragment = doc.createDocumentFragment();
    for (const message of rows.slice(start, start + pageSize)) {
      const row = doc.createElement('article');
      row.className = 'tle-quick-chat-message';
      const heading = doc.createElement('strong');
      heading.textContent = '#' + message.index + ' · ' + message.name;
      const body = doc.createElement('div');
      body.className = 'tle-quick-chat-message-text';
      body.textContent = message.text;
      row.append(heading, body);
      fragment.appendChild(row);
    }
    previewMessages.appendChild(fragment);
    previewMessages.scrollTop = 0;
  }

  function closeNameEditor() {
    nameEditor.hidden = true;
    if (nameRows.childElementCount) nameRows.replaceChildren();
  }

  function beginNameEditor() {
    if (category !== 'themes' || !selected.size) return;
    resetResourceOperation();
    prefixInput.value = '';
    for (const item of resources.filter(row => selected.has(row.key))) {
      const row = doc.createElement('label');
      row.className = 'flex-container alignItemsCenter flexWrap';
      const original = doc.createElement('small');
      original.textContent = item.value;
      const input = doc.createElement('input');
      input.className = 'text_pole flex1';
      input.value = input.defaultValue = item.value;
      input.setAttribute('aria-label', item.value + ' 的新名称');
      row.append(original, input, doc.createElement('small'));
      nameRows.append(row);
    }
    nameEditor.hidden = false;
    previewNames();
    prefixInput.focus();
  }

  function previewNames() {
    const inputs = [...nameRows.querySelectorAll('input')];
    const plan = planNames(inputs.map(input => [input.defaultValue, input.value.trim()]),
      resources.map(item => item.value), host.getActiveTheme());
    const pairs = [];
    plan.forEach(({ from, to, reason }, i) => {
      inputs[i].nextElementSibling.textContent = reason ? '跳过 · ' + reason : '';
      if (!reason) pairs.push([from, to]);
    });
    applyNames.disabled = !pairs.length || busy;
    applyNames.textContent = '确认改名（' + pairs.length + '）';
    return pairs;
  }

  nameEditor.addEventListener('input', event => {
    if (event.target === prefixInput) {
      const prefix = prefixInput.value;
      for (const input of nameRows.querySelectorAll('input')) {
        const base = input.dataset.base ?? input.defaultValue;
        input.value = base.startsWith(prefix) ? base : prefix + base;
      }
    } else {
      const value = event.target.value;
      const prefix = prefixInput.value;
      event.target.dataset.base = value.startsWith(prefix) ? value.slice(prefix.length) : value;
    }
    previewNames();
  }, { signal });

  async function commitNames() {
    if (category !== 'themes' || nameEditor.hidden || busy) return;
    const pairs = previewNames();
    if (!pairs.length) return;
    closeNameEditor();
    busy = true;
    render();
    let message;
    try {
      const result = await renameThemes(host, resourceCatalog, themeScripts, pairs, signal, setStatus);
      message = '已改名 ' + result.count + ' 项。' +
        (result.kept.length ? '以下旧文件仍保留：' + result.kept.join('、') + '。' : '') +
        '请刷新酒馆以加载新主题。';
    } catch (error) {
      message = '改名中止：' + error.message + ' 请刷新酒馆核对新旧文件和绑定。';
    } finally {
      busy = false;
    }
    if (signal.aborted) return;
    await refresh();
    setStatus(message);
  }

  async function runResourceAction(action, key) {
    if (busy || signal.aborted) return;
    const entries = resources.filter(item => key ? item.key === key : selected.has(item.key));
    if (!entries.length) return;
    const opening = action === 'open-chat';
    if (category !== (opening ? 'chats' : 'backgrounds')) return;
    if (opening && (!key || entries.length !== 1)) return;
    resetResourceOperation();
    busy = true;
    // Reading original images must not rebuild the thumbnail grid twice per export.
    resourcePage.inert = true;
    chatPreview.inert = true;
    try {
      if (opening) {
        const target = entries[0];
        setStatus('正在打开 ' + target.chatName);
        await resourceManagement.openCharacterChat(target, { signal });
        if (signal.aborted) return;
        selected.clear();
        resources = resources.map(item => ({ ...item, isCurrent: item.key === key }));
        setStatus('');
        closeHandler();
      } else {
        await exportOriginals(host, resourceManagement, entries, signal, setStatus);
      }
    } catch (error) {
      if (signal.aborted) return;
      const message = (opening ? '打开失败：' : '导出失败：') + (error?.message || error);
      setStatus(message);
      if (opening && previewState) previewMeta.textContent = message;
    } finally {
      busy = false;
      resourcePage.inert = false;
      chatPreview.inert = false;
      if (opening && !signal.aborted) renderResources();
    }
  }

  async function openChatPreview(key) {
    if (category !== 'chats' || busy || signal.aborted) return;
    const item = resources.find(candidate => candidate.key === key);
    if (!item || typeof resourceManagement.readCharacterChat !== 'function') return;
    closeChatPreview();
    const controller = new win.AbortController();
    previewAbort = controller;
    const state = { item, messages: [], range: 'last', page: 0, loading: true, error: '' };
    previewState = state;
    previewTitle.textContent = item.chatName;
    previewMeta.textContent = [item.characterName, item.messageCount + ' 条消息', item.fileSize].filter(Boolean).join(' · ');
    const openButton = chatPreview.querySelector('[data-action="open-chat"]');
    openButton.hidden = !resourceManagement.openCharacterChat;
    openButton.dataset.resourceKey = key;
    chatPreview.querySelector('[data-action="rename-preview-chat"]').hidden = item.isCurrent || item.disabled || typeof resourceManagement.renameCharacterChat !== 'function';
    chatPreview.querySelector('[data-action="delete-preview-chat"]').hidden = item.isCurrent || item.disabled;
    resourcePage.hidden = true;
    chatPreview.hidden = false;
    renderChatPreview();
    try {
      const messages = await resourceManagement.readCharacterChat(item, { signal: controller.signal });
      if (previewState !== state || controller.signal.aborted || signal.aborted) return;
      state.messages = messages;
    } catch (error) {
      if (previewState !== state || controller.signal.aborted || signal.aborted) return;
      state.error = '预览读取失败：' + (error?.message || error);
    } finally {
      if (previewState === state && !controller.signal.aborted && !signal.aborted) {
        state.loading = false;
        renderChatPreview();
      }
    }
  }

  function beginChatRename(key) {
    if (category !== 'chats' || busy || typeof resourceManagement.renameCharacterChat !== 'function') return;
    const item = resources.find(candidate => candidate.key === key);
    if (!item || item.isCurrent || item.disabled) return;
    resetResourceOperation();
    editingChat = { key, name: item.chatName };
    renderResources();
    const input = list.querySelector('[data-role="chat-rename-name"]');
    input?.focus();
    input?.select();
  }

  function cancelChatRename() {
    editingChat = null;
    renderResources();
  }

  async function confirmChatRename() {
    if (!editingChat || busy || signal.aborted) return;
    const item = resources.find(candidate => candidate.key === editingChat.key);
    const newName = String(list.querySelector('[data-role="chat-rename-name"]')?.value || '').trim();
    if (!item || !newName) { setStatus('聊天文件名不能为空。'); return; }
    if (newName === item.chatName) { cancelChatRename(); return; }
    const oldScroll = list.scrollTop;
    editingChat = null;
    busy = true;
    render();
    try {
      const result = await resourceManagement.renameCharacterChat(item, newName, { signal });
      if (signal.aborted) return;
      resources = resources.map(candidate => candidate.key === item.key ? {
        ...candidate, key: result.newKey, chatName: result.newName, fileName: result.newName + '.jsonl',
      } : candidate);
      if (selected.delete(item.key)) selected.add(result.newKey);
      setStatus('聊天已重命名：' + result.oldName + ' → ' + result.newName + '。' + result.warnings.join(' '));
    } catch (error) {
      if (!signal.aborted) setStatus('聊天重命名失败：' + (error?.message || error) + '；如文件状态已变化请刷新。');
    } finally {
      busy = false;
      if (!signal.aborted) { render(); list.scrollTop = oldScroll; }
    }
  }

  async function refresh() {
    if (signal.aborted) return false;
    if (busy) {
      refreshQueued = true;
      return false;
    }
    closeChatPreview();
    editingChat = null;
    busy = true;
    const requestedCategory = category;
    selected.clear();
    setStatus('正在读取资源目录…');
    render();
    try {
      groups = resourceCatalog.readGroups();
      if (requestedCategory === 'themes') {
        const [result, scriptState, wallpapers] = await Promise.all([
          host.listThemes(),
          themeScripts ? themeScripts.readState().catch(() => null) : null,
          Promise.resolve().then(() => resourceCatalog.readThemeWallpaperBindings?.()).catch(() => null),
        ]);
        if (signal.aborted) return false;
        boundScriptThemes = new Map((scriptState?.bindings || []).map(row => [row.theme, row.scripts]));
        themeScriptsEnabled = scriptState?.enabled === true;
        boundWallpaperThemes = new Map((wallpapers?.themes || []).map(row => [row.name, row.filenames || []]));
        if (category !== requestedCategory) { refreshQueued = true; return false; }
        const active = host.getActiveTheme();
        resources = result.map(item => ({
          ...item,
          active: item.value === active,
          isCurrent: item.value === active,
          statusLabel: item.value === active ? '正在使用 · 请先切换后删除' : '',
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
        if (requestedCategory === 'character') {
          const previousAvailable = characterDirectoryMeta.tagsAvailable;
          characterDirectoryMeta = resourceCatalog.getCharacterDirectoryMeta?.() || { tagsAvailable: false, tags: [], canEditMembership: false };
          if (!characterDirectoryMeta.tagsAvailable) characterDirectory = 'custom';
          else if (!previousAvailable) characterDirectory = 'tags';
          if (!['all','untagged'].includes(characterTagFilter) && !characterDirectoryMeta.tags.some(tag => tag.id === characterTagFilter)) characterTagFilter = 'all';
        }
        chatFailures = [];
      } else if (requestedCategory === 'backgrounds') {
        const [result, bindingSnapshot] = await Promise.all([
          resourceManagement.listBackgrounds({ signal }),
          Promise.resolve().then(() => resourceCatalog.readThemeWallpaperBindings?.()).catch(() => null),
        ]);
        if (signal.aborted) return false;
        if (category !== requestedCategory) { refreshQueued = true; return false; }
        const byFilename = new Map();
        for (const item of result) {
          const list = byFilename.get(item.value) || [];
          list.push(item);
          byFilename.set(item.value, list);
        }
        const themesByFilename = new Map();
        const ambiguousFilenames = new Set();
        const staleFilenames = new Set();
        const themeEntries = [];
        for (const theme of bindingSnapshot?.themes || []) {
          let matchedCount = 0;
          for (const filename of theme.filenames || []) {
            const matches = byFilename.get(filename) || [];
            if (matches.length === 1) {
              const names = themesByFilename.get(filename) || [];
              if (!names.includes(theme.name)) names.push(theme.name);
              themesByFilename.set(filename, names);
              matchedCount++;
            } else if (matches.length > 1) {
              ambiguousFilenames.add(filename);
            } else {
              staleFilenames.add(filename);
            }
          }
          themeEntries.push({ name: theme.name, matchedCount });
        }
        themeWallpaperData = {
          available: bindingSnapshot?.available === true,
          themes: bindingSnapshot?.available === true ? themeEntries : [],
          staleCount: staleFilenames.size,
          ambiguousCount: ambiguousFilenames.size,
        };
        resources = result.map(item => ({
          ...item,
          themeBindings: themesByFilename.get(item.value) || [],
          themeBindingAmbiguous: ambiguousFilenames.has(item.value),
        }));
        if (isThemeBindingGroupFilter(groupFilter) &&
            (!themeWallpaperData.available || !themeWallpaperData.themes.length ||
             (groupFilter !== 'theme-bound' && !themeEntries.some(t => themeBindingGroupId(t.name) === groupFilter)))) groupFilter = 'all';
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
      loadedResourcesCategory = requestedCategory;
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
      loadedResourcesCategory = null;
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

  function syncManageGroupsButton() {
    const icon = manageGroupsButton.querySelector('i');
    if (icon) icon.className = managingGroups ? 'fa-solid fa-check' : 'fa-solid fa-folder-open';
    manageGroupsButton.setAttribute('aria-pressed', String(managingGroups));
    manageGroupsButton.classList.toggle('active', managingGroups);
    manageGroupsButton.title = managingGroups ? '完成管理' : '管理分组';
    manageGroupsButton.setAttribute('aria-label', manageGroupsButton.title);
  }

  function setGroupManagementMode(enabled) {
    managingGroups = Boolean(enabled);
    selectedGroupIds.clear();
    editingGroupId = null;
    deletingGroupIds = [];
    groupCreateRow.hidden = true;
    groupSelection.hidden = !managingGroups;
    renameEditor.hidden = true;
    groupDeleteConfirm.hidden = true;
    renameConfirmButton.disabled = true;
    groupDeleteConfirmButton.disabled = true;
    groupEditor.hidden = !managingGroups;
    addGroupButton.setAttribute('aria-expanded', 'false');
    syncManageGroupsButton();
    renderGroupList();
  }

  function openGroupEditor() {
    setGroupManagementMode(false);
    groupName.value = '';
    groupKeyword.value = '';
    groupIcon.value = '';
    groupCreateRow.hidden = false;
    groupEditor.hidden = false;
    groupSelection.hidden = true;
    addGroupButton.setAttribute('aria-expanded', 'true');
    groupName.focus();
  }

  function closeGroupEditor() {
    groupCreateRow.hidden = true;
    addGroupButton.setAttribute('aria-expanded', 'false');
    groupEditor.hidden = !managingGroups;
  }

  function saveGroupEditor() {
    const name = groupName.value.trim();
    const keyword = groupKeyword.value.trim();
    const icon = groupIcon.value.trim();
    if (!name) {
      setStatus('分组名称不能为空。');
      groupName.focus();
      return false;
    }
    const module = moduleId();
    if (!module) return false;
    const next = cloneGroups(groups);
    const list = next.groupsByModule[module] || (next.groupsByModule[module] = []);
    if (list.some(item => item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setStatus('已经存在同名分组，请更换名称。');
      groupName.focus();
      return false;
    }
    list.push({ id: makeGroupId(win), name, keyword, icon, collapsed: false });
    closeGroupEditor();
    saveGroups(next);
    setStatus('已创建分组「' + name + '」。');
    return true;
  }

  function renameSelectedGroup() {
    const module = moduleId();
    const chosen = module
      ? resourceCatalog.groupsFor(groups, module).filter(group => selectedGroupIds.has(group.id))
      : [];
    if (chosen.length !== 1) {
      setStatus('重命名需要且只能选择一个自定义分组。');
      return false;
    }
    editingGroupId = chosen[0].id;
    renameInput.value = chosen[0].name;
    renameEditor.hidden = false;
    renameConfirmButton.disabled = busy;
    groupDeleteConfirm.hidden = true;
    renameInput.focus();
    renameInput.select();
    return true;
  }

  function saveRenameGroup() {
    const module = moduleId();
    const name = renameInput.value.trim();
    if (!module || !editingGroupId) return false;
    if (!name) {
      setStatus('分组名称不能为空。');
      renameInput.focus();
      return false;
    }
    const next = cloneGroups(groups);
    const list = next.groupsByModule[module] || [];
    if (list.some(group => group.id !== editingGroupId
      && group.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setStatus('已经存在同名分组，请更换名称。');
      renameInput.focus();
      return false;
    }
    const target = list.find(group => group.id === editingGroupId);
    if (!target) return false;
    next.groupsByModule[module] = list.map(group => group.id === editingGroupId
      ? { ...group, name }
      : group);
    editingGroupId = null;
    selectedGroupIds.clear();
    renameEditor.hidden = true;
    renameConfirmButton.disabled = true;
    saveGroups(next);
    setStatus('分组已重命名为「' + name + '」。');
    return true;
  }

  function cancelRenameGroup() {
    editingGroupId = null;
    renameEditor.hidden = true;
    renameConfirmButton.disabled = true;
    groupEditor.hidden = !managingGroups && groupCreateRow.hidden;
  }

  function beginDeleteGroups() {
    const module = moduleId();
    if (!module || !selectedGroupIds.size) {
      setStatus('请先勾选需要删除的自定义分组。');
      return false;
    }
    const selectedGroups = resourceCatalog.groupsFor(groups, module)
      .filter(group => selectedGroupIds.has(group.id));
    deletingGroupIds = selectedGroups.map(group => group.id);
    if (!deletingGroupIds.length) return false;
    const assignments = groups.assignments?.[module] || Object.create(null);
    const assignedCount = Object.values(assignments).filter(id => deletingGroupIds.includes(id)).length;
    const names = selectedGroups.slice(0, 5).map(group => group.name).join('、');
    const extra = selectedGroups.length > 5 ? ' 等另外 ' + (selectedGroups.length - 5) + ' 个分组' : '';
    groupDeleteMessage.textContent = '确认删除 ' + selectedGroups.length + ' 个自定义分组（' + names + extra +
      '）？不会删除其中的资源；' + assignedCount + ' 项资源将移回「未分组」。';
    groupDeleteConfirm.hidden = false;
    groupDeleteConfirmButton.disabled = busy;
    renameEditor.hidden = true;
    return true;
  }

  function cancelDeleteGroups() {
    deletingGroupIds = [];
    groupDeleteConfirm.hidden = true;
    groupDeleteConfirmButton.disabled = true;
  }

  function confirmDeleteGroups() {
    const module = moduleId();
    if (!module || !deletingGroupIds.length) return false;
    const result = resourceCatalog.deleteGroups(groups, module, deletingGroupIds);
    if (!result.deletedGroups.length) {
      cancelDeleteGroups();
      setStatus('没有可删除的自定义分组。');
      return false;
    }
    if (result.deletedGroups.some(group => group.id === groupFilter)) groupFilter = 'all';
    const deletedCount = result.deletedGroups.length;
    const ungroupedCount = result.ungroupedCount;
    selectedGroupIds.clear();
    deletingGroupIds = [];
    groupDeleteConfirm.hidden = true;
    editingGroupId = null;
    renameEditor.hidden = true;
    saveGroups(result.data);
    setStatus('已删除 ' + deletedCount + ' 个分组；' + ungroupedCount + ' 项资源已移回未分组，资源文件未删除。');
    return true;
  }

  function selectVisibleResources() {
    if (allVisibleSelected()) return clearSelectedResources();
    resetResourceOperation();
    const visible = visibleResources().filter(item => !item.disabled && !item.isCurrent);
    for (const item of visible) selected.add(item.key);
    render();
    setStatus('已选择当前筛选结果中的 ' + visible.length + ' 项资源。');
    return visible.length > 0;
  }

  function clearSelectedResources() {
    resetResourceOperation();
    const count = selected.size;
    selected.clear();
    render();
    setStatus('已清空选择' + (count ? '（' + count + ' 项）' : '') + '。');
    return count > 0;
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

  function settleTransferConfirm(confirmed) {
    const resolve = resolveTransferConfirm;
    resolveTransferConfirm = null;
    transferConfirm.hidden = true;
    if (resolve) resolve(Boolean(confirmed));
    return Boolean(resolve);
  }

  function confirmGroupTransfer(message, okLabel) {
    if (resolveTransferConfirm) settleTransferConfirm(false);
    resetResourceOperation();
    transferMessage.textContent = message;
    transferConfirmButton.textContent = okLabel || '确认导入';
    transferConfirm.hidden = false;
    return new Promise(resolve => { resolveTransferConfirm = resolve; });
  }

  function beginDeleteSelected() {
    if (busy || signal.aborted) return false;
    const chosen = resources.filter(item => selected.has(item.key) && !item.disabled && !item.isCurrent);
    if (!chosen.length) {
      setStatus('请先选择可删除的资源。');
      return false;
    }
    const categoryLabels = {
      themes: 'UI 主题', backgrounds: '背景图片', chats: '角色聊天文件',
      character: '角色卡', preset: '预设', reasoning: '推理格式', persona: 'User 身份',
      worldInfo: '世界书',
    };
    const title = categoryLabels[category] || '资源';
    const warning = category === 'worldInfo'
      ? '将通过酒馆原生接口删除，并先清理、保存角色卡的额外世界书绑定；主要绑定由酒馆原生逻辑处理。'
      : '此操作不可撤销。';
    moveTargetsOpen = false;
    moveResult = '';
    renderMoveTargets();
    deleteSnapshot = { category, keys: [...selected] };
    deleteMessage.textContent = '将删除 ' + chosen.length + ' 项' + title + '。' + warning;
    deleteConfirmButton.textContent = '确定';
    settleTransferConfirm(false);
    deleteConfirm.hidden = false;
    deleteButton.setAttribute('aria-expanded', 'true');
    deleteButton.classList.add('active');
    return true;
  }

  function cancelDeleteSelected() {
    deleteSnapshot = null;
    deleteConfirm.hidden = true;
    deleteButton.setAttribute('aria-expanded', 'false');
    deleteButton.classList.remove('active');
  }

  async function importThemeManagerGroups() {
    if (moduleId() !== 'theme' || busy) return false;
    let phase = '读取美化管理脚本的本机分组数据';
    try {
      const source = resourceCatalog.readThemeManagerSource();
      phase = '校验分组名称与主题归属';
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
      if (!await confirmGroupTransfer(message, '导入 UI 主题分组')) return false;
      if (signal.aborted) return false;
      phase = '保存 TLE 的 UI 主题分组';
      groups = resourceCatalog.saveGroups(next);
      groupFilter = 'all';
      selectedGroupIds.clear();
      selected.clear();
      setStatus('已导入 ' + converted.groups.length + ' 个主题分组、' +
        Object.keys(converted.assignments).length + ' 条主题归属；其他分类未改变。');
      render();
      return true;
    } catch (error) {
      setStatus('同步 UI 主题分组失败（' + phase + '）：' + (error?.message || error));
      return false;
    }
  }

  async function syncThemeManagerGroupsFromHeader() {
    if (busy || signal.aborted || !switchPage('resources')) return false;
    if (category !== 'themes') {
      resetCategoryState('themes');
      render();
      const loaded = await refresh();
      if (!loaded || signal.aborted || category !== 'themes') return false;
    } else if (loadedResourcesCategory !== 'themes') {
      const loaded = await refresh();
      if (!loaded || signal.aborted || category !== 'themes') return false;
    }
    return importThemeManagerGroups();
  }

  async function commitNativeTagEdit() {
    if (busy || !nativeTagMode() || !nativeTagEdit) return;
    const edit = nativeTagEdit;
    const name = tagName.value;
    busy = true; render();
    try {
      const next = await resourceCatalog.editCharacterTagDefinition(edit.action, edit.id, name);
      if (signal.aborted || category !== 'character') return;
      resources = [...next];
      characterDirectoryMeta = resourceCatalog.getCharacterDirectoryMeta();
      if (edit.action === 'delete') characterTagFilter = 'all';
      nativeTagEdit = null;
      setStatus('原生标签已更新。');
    } catch (error) { if (!signal.aborted) setStatus('标签管理失败：' + (error?.message || error)); }
    finally { busy = false; if (!signal.aborted) render(); }
  }

  async function updateNativeTagMembership(action, id) {
    if (busy || !nativeTagMode() || !characterDirectoryMeta.canEditMembership || !selected.size) return;
    const keys = [...selected];
    busy = true; render();
    try {
      const next = await resourceCatalog.changeCharacterTagMembership(action, id, keys);
      if (signal.aborted || category !== 'character') return;
      resources = [...next];
      characterDirectoryMeta = resourceCatalog.getCharacterDirectoryMeta();
      setStatus('已更新 ' + keys.length + ' 个角色的原生标签。');
    } catch (error) { if (!signal.aborted) setStatus('标签操作失败：' + (error?.message || error)); }
    finally { busy = false; if (!signal.aborted) render(); }
  }

  function moveSelectedToGroup(groupId) {
    const module = moduleId();
    if (busy || !module || !selected.size || !moveTargetsOpen) return false;
    const target = groupId === '' ? { name: '未分组' } : resourceCatalog.groupsFor(groups, module).find(group => group.id === groupId);
    if (!target) return false;
    const keys = [...selected];
    const previous = new Set(keys.map(key => resourceCatalog.assignmentFor(groups, module, key) || ''));
    const sourceId = [...previous][0];
    const source = previous.size === 1 ? (resourceCatalog.groupsFor(groups, module).find(group => group.id === sourceId)?.name || '未分组') : '多个分组';
    let next = groups;
    for (const key of keys) next = resourceCatalog.setAssignment(next, module, key, groupId);
    moveResult = '已将 ' + keys.length + ' 项从「' + source + '」移入「' + target.name + '」。';
    saveGroups(next);
    setStatus(moveResult);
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
          const scanLabel = '扫描 ' + worldInfoScanProgress;
          worldInfoScanButton.querySelector('span').textContent = scanLabel;
          worldInfoScanButton.title = scanLabel;
          worldInfoScanButton.setAttribute('aria-label', scanLabel);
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
      if (result.failed) setStatus((statusMessage ? statusMessage + ' ' : '') + '读取失败 ' + result.failed + ' 张。');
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
    if (busy || signal.aborted || deleteConfirm.hidden || !deleteSnapshot ||
        deleteSnapshot.category !== category || deleteSnapshot.keys.length !== selected.size ||
        deleteSnapshot.keys.some(key => !selected.has(key))) return false;
    const chosen = resources.filter(item => selected.has(item.key) && !item.disabled && !item.isCurrent);
    if (!chosen.length) {
      cancelDeleteSelected();
      return false;
    }
    cancelDeleteSelected();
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
        if (result.activeSkipped) summary += ' 正在使用的主题已跳过；请先切换到其他主题后再删除。';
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
      if (category === 'themes' && successfulKeys.length && themeScripts) {
        try { await themeScripts.removeThemes(chosen.filter(item => successfulKeys.includes(item.key)).map(item => item.value)); }
        catch (error) { summary += ' 主题脚本绑定清理未完全完成：' + String(error?.message || error); }
      }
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
      deleteConfirm.hidden = true;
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
      if (!await confirmGroupTransfer('导入分组备份将替换当前全部分类的分组和归属，是否继续？', '替换全部分组')) return;
      if (signal.aborted) return;
      groups = resourceCatalog.saveGroups(normalized);
      groupFilter = 'all';
      selected.clear();
      render();
      setStatus('分组备份已导入。');
    } catch (error) {
      if (error?.name !== 'AbortError') setStatus('导入失败：' + (error?.message || error));
    }
  }

  signal.addEventListener('abort', () => {
    settleTransferConfirm(false);
    cancelDeleteSelected();
  }, { once: true });

  element.addEventListener('click', event => {
    const button = event.target.closest?.('button[data-action],button[data-category],button[data-page],.tle-directory-option[data-action]');
    if (!button || !element.contains(button)) return;
    if (button.dataset.page) { switchPage(button.dataset.page); return; }
    if (button.dataset.category) {
      if (busy || category === button.dataset.category) return;
      resetCategoryState(button.dataset.category);
      render();
      void refresh();
      return;
    }
    if (busy) return;
    const action = button.dataset.action;
    directory.close();
    if (action === 'edit-theme-scripts') void openThemeScripts(button.dataset.resourceKey);
    else if (action === 'close-theme-scripts') { closeThemeScripts(); render(); }
    else if (action === 'refresh-theme-scripts' && themeEditor && !themeEditor.loading) void openThemeScripts(themeEditor.item.key);
    else if (action === 'toggle-theme-scripts') void commitThemeScripts(true);
    else if (action === 'save-theme-scripts') void commitThemeScripts(false);
    else if (action === 'close-chat-preview') closeChatPreview();
    else if (['open-chat', 'export-background', 'export-backgrounds'].includes(action)) void runResourceAction(action, button.dataset.resourceKey);
    else if (action === 'preview-chat') void openChatPreview(button.dataset.resourceKey);
    else if (action === 'chat-preview-range' && previewState) {
      previewState.range = button.dataset.range;
      previewState.page = 0;
      renderChatPreview();
    } else if (action === 'chat-preview-prev' && previewState) {
      previewState.page--;
      renderChatPreview();
    } else if (action === 'chat-preview-next' && previewState) {
      previewState.page++;
      renderChatPreview();
    } else if (action === 'rename-preview-chat' && previewState) {
      const key = previewState.item.key;
      closeChatPreview();
      beginChatRename(key);
    } else if (action === 'delete-preview-chat' && previewState) {
      const item = previewState.item;
      closeChatPreview();
      if (!item.isCurrent && !item.disabled) {
        selected.clear();
        selected.add(item.key);
        renderResources();
        beginDeleteSelected();
      }
    } else if (action === 'rename-chat') beginChatRename(button.dataset.resourceKey);
    else if (action === 'confirm-chat-rename') void confirmChatRename();
    else if (action === 'cancel-chat-rename') cancelChatRename();
    else if (action === 'close') closeHandler();
    else if (action === 'refresh') void refresh();
    else if (action === 'resource-view') {
      const view = button.dataset.view;
      if (['auto', 'two', 'list', 'grid'].includes(view)) {
        if (category === 'backgrounds') backgroundView = view;
        else resourceView = view;
        renderResources();
      }
    }
    else if (action === 'rename-themes') beginNameEditor();
    else if (action === 'apply-theme-names') void commitNames();
    else if (action === 'cancel-theme-names') closeNameEditor();
    else if (action === 'rename-background') void beginRenameBackground(button.dataset.resourceKey);
    else if (action === 'confirm-background-rename') void confirmBackgroundRename();
    else if (action === 'cancel-background-rename') cancelBackgroundRename();
    else if (action === 'delete') {
      closeNameEditor();
      if (deleteConfirm.hidden) beginDeleteSelected();
      else cancelDeleteSelected();
    }
    else if (action === 'confirm-delete') void deleteSelected();
    else if (action === 'cancel-delete') cancelDeleteSelected();
    else if (action === 'confirm-transfer') settleTransferConfirm(true);
    else if (action === 'cancel-transfer') settleTransferConfirm(false);
    else if (action === 'scan-world-info') void scanWorldInfoBindings();
    else if (action === 'world-filter') {
      worldInfoFilter = button.dataset.filter || 'all';
      selected.clear();
      render();
    } else if (action === 'toggle-move-targets') {
      closeNameEditor();
      if (moduleId() && selected.size) {
        cancelDeleteSelected();
        settleTransferConfirm(false);
        moveTargetsOpen = !moveTargetsOpen;
        moveResult = '';
        renderMoveTargets();
      }
    } else if (action === 'select-visible') selectVisibleResources();
    else if (action === 'manage-groups') setGroupManagementMode(!managingGroups);
    else if (action === 'rename-selected-group') renameSelectedGroup();
    else if (action === 'delete-selected-groups') beginDeleteGroups();
    else if (action === 'add-group') {
      if (groupCreateRow.hidden) openGroupEditor();
      else closeGroupEditor();
    } else if (action === 'auto-group') {
      setGroupManagementMode(false);
      autoGroupResources();
    } else if (action === 'confirm-rename') saveRenameGroup();
    else if (action === 'cancel-rename') cancelRenameGroup();
    else if (action === 'confirm-delete-groups') confirmDeleteGroups();
    else if (action === 'cancel-delete-groups') cancelDeleteGroups();
    else if (action === 'import-theme-manager') void syncThemeManagerGroupsFromHeader();
    else if (action === 'save-group') saveGroupEditor();
    else if (action === 'cancel-group') closeGroupEditor();
    else if (action === 'export') exportGroups();
    else if (action === 'import') importFile.click();
    else if (action === 'filter-resource-group') {
      groupFilter = button.dataset.groupId || 'ungrouped';
      selected.clear();
      render();
    } else if (['native-tag-create','native-tag-rename','native-tag-delete'].includes(action) && nativeTagMode() && characterDirectoryMeta.canEditDefinitions) {
      const operation = action.slice('native-tag-'.length);
      const tag = characterDirectoryMeta.tags.find(item => item.id === characterTagFilter);
      if (operation !== 'create' && !tag) return;
      nativeTagEdit = { action: operation, id: tag?.id || '' };
      tagName.value = operation === 'rename' ? tag.name : '';
      tagConfirmText.textContent = operation === 'delete' ? '删除原生标签「' + tag.name + '」及其全部归属，不删除角色。' : '';
      renderGroupList();
      if (operation !== 'delete') tagName.focus();
    } else if (action === 'native-tag-cancel') {
      nativeTagEdit = null; renderGroupList();
    } else if (action === 'native-tag-confirm' && nativeTagEdit && nativeTagMode()) {
      void commitNativeTagEdit();
    } else if (action === 'character-directory' && category === 'character') {
      if (button.dataset.source === 'tags' && !characterDirectoryMeta.tagsAvailable) return;
      resetResourceOperation();
      nativeTagEdit = null;
      characterDirectory = button.dataset.source;
      selected.clear();
      managingGroups = false;
      selectedGroupIds.clear();
      render();
    } else if (action === 'select-character-world-filter' && worldBindingMode()) {
      resetResourceOperation(); characterWorldFilter = button.dataset.filter || 'all'; selected.clear(); render();
    } else if (action === 'select-native-tag' && nativeTagMode()) {
      resetResourceOperation(); nativeTagEdit = null; characterTagFilter = button.dataset.groupId; selected.clear(); render();
    } else if (action === 'select-group') {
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
    if (target === moveDestination) {
      if (nativeTagMode() && /^(add|remove):/.test(target.value)) {
        const [action, ...id] = target.value.split(':');
        void updateNativeTagMembership(action, id.join(':'));
      } else if (target.value.startsWith('group:')) moveSelectedToGroup(target.value.slice(6));
      return;
    }
    const selectedGroupId = target?.dataset?.groupSelectId;
    if (selectedGroupId) {
      if (target.checked) selectedGroupIds.add(selectedGroupId);
      else selectedGroupIds.delete(selectedGroupId);
      renderGroupList();
      return;
    }
    const key = target?.dataset?.resourceKey;
    if (key) {
      resetResourceOperation();
      if (target.checked) selected.add(key);
      else selected.delete(key);
      renderResources();
    }
  }, { signal });

  element.addEventListener('input', event => {
    if (event.target === searchInput) renderResources();
  }, { signal });

  element.addEventListener('keydown', event => {
    if (event.target?.dataset?.role === 'chat-rename-name') {
      if (event.key === 'Enter' && !event.repeat) { event.preventDefault(); void confirmChatRename(); }
      else if (event.key === 'Escape') { event.preventDefault(); cancelChatRename(); }
      return;
    }
    if (event.target?.dataset?.role !== 'background-rename-name') return;
    if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault();
      void confirmBackgroundRename();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelBackgroundRename();
    }
  }, { signal });

  groupName.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault();
      saveGroupEditor();
    }
  }, { signal });
  renameInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault();
      saveRenameGroup();
    }
  }, { signal });

  render();
  void refresh();

  return Object.freeze({
    element,
    refresh,
    closeDirectory: directory.close,
    closeChatPreview,
    closeThemeScripts,
    setCloseHandler(handler) { closeHandler = typeof handler === 'function' ? handler : () => {}; },
    dispose() {
      if (disposed) return false;
      disposed = true;
      try {
        directory.close();
        closeChatPreview();
        closeThemeScripts();
        contentPage?.dispose();
      } finally {
        // The module owns this style node. Always remove it even if a child
        // content page reports a teardown error.
        style.remove();
        element.remove();
        resources = [];
        loadedResourcesCategory = null;
        selected.clear();
        selectedGroupIds.clear();
        chatFailures = [];
      }
      return true;
    },
  });
}
