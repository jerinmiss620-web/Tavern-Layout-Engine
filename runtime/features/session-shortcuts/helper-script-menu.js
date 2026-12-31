// Integrated Tavern Helper Quick Script Menu · owned by Session Shortcuts.
export function createHelperScriptMenu({ host, panel, signal, onJump }) {
  const parentWin=host?.hostWindow, parentDoc=host?.hostDocument;
  // host.hostWindow is intentionally capability-limited. Resolve only the
  // documented Tavern Helper script-tree APIs from the owning document window.
  const apiWindow=parentDoc?.defaultView||null;
  if(!parentWin||!parentDoc||!apiWindow||!panel?.body||!panel?.headingActions||!signal||signal.aborted)throw new Error('酒馆助手快捷菜单缺少有效的宿主或弹窗上下文。');
  const ROOT_ID='tle-helper-quick-menu-root',STYLE_ID='tle-helper-quick-menu-style';
  const GROUP_ALL='__all__',GROUP_UNGROUPED='__ungrouped__',DEFAULT_LAST='__last__';
  const TAB_LABELS={global:'全局',preset:'预设',character:'角色'};
  const STORAGE_KEYS={activeTab:'th_quick_menu_active_tab_v1',collapsed:'th_quick_menu_collapsed_v1',activeGroups:'th_quick_menu_active_groups_v2',defaultConfig:'th_quick_menu_default_config_v3'};
  const TH=apiWindow.TavernHelper||apiWindow.parent?.TavernHelper||null;
  const apiGetScriptTrees=typeof apiWindow.getScriptTrees==='function'?apiWindow.getScriptTrees.bind(apiWindow):typeof TH?.getScriptTrees==='function'?TH.getScriptTrees.bind(TH):null;
  const apiUpdateScriptTreesWith=typeof apiWindow.updateScriptTreesWith==='function'?apiWindow.updateScriptTreesWith.bind(apiWindow):typeof TH?.updateScriptTreesWith==='function'?TH.updateScriptTreesWith.bind(TH):null;
  const currentScriptId=(()=>{try{return typeof apiWindow.getScriptId==='function'?apiWindow.getScriptId():null;}catch{return null;}})();

  // SVG 图标（纯矢量，不依赖外部图标库版本）
  const ICONS = {
    grab: '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><circle cx="5.5" cy="3.5" r="1.2"/><circle cx="10.5" cy="3.5" r="1.2"/><circle cx="5.5" cy="8" r="1.2"/><circle cx="10.5" cy="8" r="1.2"/><circle cx="5.5" cy="12.5" r="1.2"/><circle cx="10.5" cy="12.5" r="1.2"/></svg>',
    jump: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
    settings: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    clear: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor"><path d="M16 3H8v2h1v5l-2 2v2h4v7l1 1 1-1v-7h4v-2l-2-2V5h1V3z"/></svg>',
  };

  // 工具函数：安全读写 localStorage
  function loadJSON(key, fallback) {
    try { const raw=host.getLegacyStorageItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch { return fallback; }
  }
  function saveJSON(key, value) {
    try { host.setLegacyStorageItem(key, JSON.stringify(value)); } catch {}
  }

  // 读取并规范化默认打开配置
  function loadDefaultConfig() {
    const raw = loadJSON(STORAGE_KEYS.defaultConfig, null);
    const base = {
      tab: DEFAULT_LAST,
      groups: {
        global: DEFAULT_LAST,
        preset: DEFAULT_LAST,
        character: DEFAULT_LAST,
      },
    };
    if (!raw || typeof raw !== 'object') return base;
    if ([DEFAULT_LAST, 'global', 'preset', 'character'].includes(raw.tab)) {
      base.tab = raw.tab;
    }
    if (raw.groups && typeof raw.groups === 'object') {
      ['global', 'preset', 'character'].forEach((k) => {
        if (typeof raw.groups[k] === 'string' && raw.groups[k]) {
          base.groups[k] = raw.groups[k];
        }
      });
    }
    return base;
  }

  // 安全渲染高亮关键词文本（防 XSS）
  function appendHighlightedText(container, text, keyword) {
    const content = String(text || '');
    const query = String(keyword || '').trim();
    if (!query) {
      container.textContent = content;
      return;
    }
    const lowerText = content.toLowerCase();
    const lowerQuery = query.toLowerCase();
    let cursor = 0;
    let idx = lowerText.indexOf(lowerQuery, cursor);
    if (idx === -1) {
      container.textContent = content;
      return;
    }
    while (idx !== -1) {
      if (idx > cursor) {
        container.appendChild(parentDoc.createTextNode(content.slice(cursor, idx)));
      }
      const mark = parentDoc.createElement('mark');
      mark.className = 'thq-mark';
      mark.textContent = content.slice(idx, idx + query.length);
      container.appendChild(mark);
      cursor = idx + query.length;
      idx = lowerText.indexOf(lowerQuery, cursor);
    }
    if (cursor < content.length) {
      container.appendChild(parentDoc.createTextNode(content.slice(cursor)));
    }
  }

  // 状态管理
  const savedActiveGroups = loadJSON(STORAGE_KEYS.activeGroups, {});
  const state = {
    searchOpen: false,
    settingsOpen: false,
    activeTab: loadJSON(STORAGE_KEYS.activeTab, 'global'),
    activeGroups:
      savedActiveGroups && typeof savedActiveGroups === 'object' ? savedActiveGroups : {},
    defaultConfig: loadDefaultConfig(),
    searchQuery: '',
    collapsedFolders: new Set(loadJSON(STORAGE_KEYS.collapsed, [])),
    destroyed: false,
  };

  if (!['global', 'preset', 'character'].includes(state.activeTab)) {
    state.activeTab = 'global';
  }

  // Layout-only styles; buttons, selects and switches use the active Tavern theme.
  const styleEl=parentDoc.createElement('style');styleEl.id=STYLE_ID;
  styleEl.textContent=`
    #tle-quick-picker[data-tle-quick-panel="helper-script-menu"]>.tle-quick-picker-surface{width:min(760px,calc(100vw - 32px));height:min(760px,82dvh);max-height:calc(100dvh - 32px);min-height:280px}
    #tle-quick-picker[data-tle-quick-panel="helper-script-menu"] .tle-quick-heading{gap:6px}
    #tle-quick-picker[data-tle-quick-panel="helper-script-menu"] .tle-quick-title{margin-inline-end:auto}
    #tle-quick-picker[data-tle-quick-panel="helper-script-menu"] .tle-quick-heading-actions{gap:6px}
    #tle-quick-picker[data-tle-quick-panel="helper-script-menu"] .tle-quick-heading-actions>button{display:grid;flex:0 0 34px;place-items:center;width:34px;min-width:34px;height:34px;min-height:34px;padding:0;margin:0;border:0;border-radius:9px;color:inherit;background:rgb(127 127 127 / 12%);line-height:1;box-shadow:none;cursor:pointer}
    #tle-quick-picker[data-tle-quick-panel="helper-script-menu"] .tle-quick-heading-actions>button:hover{background:rgb(127 127 127 / 22%)}
    #tle-quick-picker[data-tle-quick-panel="helper-script-menu"] .tle-quick-heading-actions>button.is-active{color:var(--SmartThemeQuoteColor,inherit);background:color-mix(in srgb,var(--SmartThemeQuoteColor,currentColor) 18%,transparent);outline:1px solid color-mix(in srgb,var(--SmartThemeQuoteColor,currentColor) 55%,transparent);outline-offset:-1px}
    #tle-quick-picker[data-tle-quick-panel="helper-script-menu"] .tle-quick-heading-actions>button>svg{display:block;width:15px;height:15px;flex:none}
    #tle-quick-picker[data-tle-quick-panel="helper-script-menu"] .tle-quick-heading-actions>button:focus-visible{outline:2px solid var(--SmartThemeQuoteColor,currentColor);outline-offset:-2px}
    #${ROOT_ID}{display:flex;flex:1 1 auto;flex-direction:column;gap:8px;width:100%;min-width:0;min-height:0;color:var(--SmartThemeBodyColor,inherit);font:inherit}
    #${ROOT_ID} *,#${ROOT_ID} *::before,#${ROOT_ID} *::after{box-sizing:border-box}
    #${ROOT_ID} .thq-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;flex:0 0 auto}
    #${ROOT_ID} .thq-tabs>button{width:100%;min-width:0}
    #${ROOT_ID} .thq-tab.is-active,#${ROOT_ID} .thq-group-tab.is-active{color:var(--SmartThemeQuoteColor,inherit);outline:1px solid var(--SmartThemeQuoteColor,currentColor);outline-offset:-1px}
    #${ROOT_ID} .thq-search-wrap,#${ROOT_ID} .thq-settings-wrap{display:none;flex:0 0 auto;min-width:0}
    #${ROOT_ID} .thq-search-wrap.is-open{display:block}
    #${ROOT_ID} .thq-search-box{display:flex;align-items:center;gap:6px;min-width:0}
    #${ROOT_ID} .thq-search-input{flex:1 1 auto;width:100%;min-width:0}
    #${ROOT_ID} .thq-search-clear{display:none;flex:0 0 auto}
    #${ROOT_ID} .thq-search-clear.is-visible{display:inline-flex}
    #${ROOT_ID} .thq-settings-wrap.is-open{display:grid;gap:8px;padding:8px 0;border-block:1px solid var(--SmartThemeBorderColor,rgb(127 127 127 / 22%))}
    #${ROOT_ID} .thq-setting-row{display:grid;grid-template-columns:minmax(6em,8em) minmax(0,1fr);align-items:center;gap:8px;min-width:0}
    #${ROOT_ID} .thq-setting-label{min-width:0}
    #${ROOT_ID} .thq-setting-select{width:100%;min-width:0}
    #${ROOT_ID} .thq-setting-actions{display:flex;flex-wrap:wrap;gap:6px}
    #${ROOT_ID} .thq-setting-actions>button{flex:1 1 auto;min-width:0}
    #${ROOT_ID} .thq-group-tabs{display:flex;flex:0 0 auto;align-items:center;gap:6px;min-width:0;overflow-x:auto;overflow-y:hidden;padding:2px 0 6px}
    #${ROOT_ID} .thq-group-tabs.is-hidden{display:none}
    #${ROOT_ID} .thq-group-tab{display:inline-flex;flex:0 0 auto;align-items:center;gap:5px;max-width:100%}
    #${ROOT_ID} .thq-group-tab>span{min-width:0}
    #${ROOT_ID} .thq-group-tab.is-folder-off{opacity:.62}
    #${ROOT_ID} .thq-body{flex:1 1 auto;min-width:0;min-height:0;overflow:auto;overscroll-behavior:contain}
    #${ROOT_ID} .thq-top-list,#${ROOT_ID} .thq-folder-script-list{display:flex;flex-direction:column;gap:4px;min-width:0}
    #${ROOT_ID} .thq-script-row,#${ROOT_ID} .thq-folder-header{display:flex;align-items:center;gap:8px;min-width:0;padding:6px 8px;border-bottom:1px solid var(--SmartThemeBorderColor,rgb(127 127 127 / 16%))}
    #${ROOT_ID} .thq-script-row:hover,#${ROOT_ID} .thq-folder-header:hover{background:color-mix(in srgb,var(--SmartThemeQuoteColor,currentColor) 6%,transparent)}
    #${ROOT_ID} .thq-grab{display:inline-flex;flex:0 0 16px;align-items:center;justify-content:center;opacity:.62;cursor:grab;touch-action:none}
    #${ROOT_ID} .thq-grab.is-disabled{opacity:.28;cursor:default}
    #${ROOT_ID} .thq-script-name,#${ROOT_ID} .thq-folder-name{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
    #${ROOT_ID} .thq-script-main{display:flex;flex:1 1 auto;flex-direction:column;gap:2px;min-width:0}
    #${ROOT_ID} .thq-result-meta{display:flex;align-items:center;gap:5px;min-width:0;font-size:.82em;opacity:.7}
    #${ROOT_ID} .thq-folder-dot{display:inline-block;flex:0 0 8px;width:8px;height:8px;border-radius:50%;background:var(--SmartThemeQuoteColor,currentColor)}
    #${ROOT_ID} .thq-switch{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;margin:0;cursor:pointer}
    #${ROOT_ID} .thq-self-badge{flex:0 0 auto;font-size:.78em;opacity:.7}
    #${ROOT_ID} .thq-folder{min-width:0;border:1px solid var(--SmartThemeBorderColor,rgb(127 127 127 / 22%));border-radius:6px;overflow:hidden}
    #${ROOT_ID} .thq-folder.is-disabled,#${ROOT_ID} .thq-folder-script-list.is-disabled{opacity:.65}
    #${ROOT_ID} .thq-folder-header{border:0}
    #${ROOT_ID} .thq-folder-toggle{flex:0 0 auto;cursor:pointer;font-size:clamp(12px, 0.8em, 14px);display:inline-flex}
    #${ROOT_ID} .thq-folder-children{display:flex;flex-direction:column;gap:2px;padding:0 0 4px 12px}
    #${ROOT_ID} .thq-folder.is-collapsed>.thq-folder-children{display:none}
    #${ROOT_ID} .thq-folder-empty,#${ROOT_ID} .thq-empty{padding:18px 10px;text-align:center;opacity:.68}
    #${ROOT_ID} .thq-active-folder-bar{display:flex;align-items:center;gap:8px;min-width:0;padding:6px 8px;border-bottom:1px solid var(--SmartThemeBorderColor,rgb(127 127 127 / 22%))}
    #${ROOT_ID} .thq-active-folder-title{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
    #${ROOT_ID} .thq-active-folder-stat,#${ROOT_ID} .thq-search-status{flex:0 0 auto;font-size:.82em;opacity:.68}
    #${ROOT_ID} .thq-mark{background:color-mix(in srgb,var(--SmartThemeQuoteColor,currentColor) 22%,transparent);color:inherit}
    #${ROOT_ID} .thq-placeholder{min-height:36px;border:1px dashed var(--SmartThemeQuoteColor,currentColor);border-radius:5px;opacity:.55}
    #${ROOT_ID} .thq-drag-ghost{position:fixed;z-index:10090;pointer-events:none;opacity:.92;border:1px solid var(--SmartThemeQuoteColor,currentColor);border-radius:6px;background:var(--SmartThemeBlurTintColor,var(--SmartThemeBodyColor,transparent));overflow:hidden}
    #${ROOT_ID} .thq-toast{display:none;flex:0 0 auto;padding:6px 8px;border-top:1px solid var(--SmartThemeBorderColor,rgb(127 127 127 / 22%));font-size:.85em}
    #${ROOT_ID} .thq-toast.is-show{display:block}
    #${ROOT_ID} .thq-toast.is-info{color:var(--SmartThemeQuoteColor,inherit)}
    @media(max-width:700px){
      #tle-quick-picker[data-tle-quick-panel="helper-script-menu"]>.tle-quick-picker-surface{width:calc(100vw - 16px);max-width:calc(100vw - 16px);height:min(84dvh,760px);max-height:calc(100dvh - 16px);min-height:240px}
      #${ROOT_ID} .thq-setting-row{grid-template-columns:minmax(5.5em,6.5em) minmax(0,1fr)}
      #${ROOT_ID} .thq-script-row,#${ROOT_ID} .thq-folder-header{gap:6px;padding:7px 5px}
    }
  `;
  parentDoc.head?.appendChild(styleEl);

  const rootEl=parentDoc.createElement('div');rootEl.id=ROOT_ID;rootEl.className='thq-root';
  rootEl.innerHTML=`
    <div class="thq-tabs">
      <button type="button" class="menu_button thq-tab" data-tab="global" aria-pressed="false">全局</button>
      <button type="button" class="menu_button thq-tab" data-tab="preset" aria-pressed="false">预设</button>
      <button type="button" class="menu_button thq-tab" data-tab="character" aria-pressed="false">角色</button>
    </div>
    <div class="thq-search-wrap"><div class="thq-search-box">
      <input type="text" class="text_pole thq-search-input" placeholder="搜索脚本名或分组（跨所有分组）..." autocomplete="off" spellcheck="false" />
      <button type="button" class="menu_button menu_button_icon thq-search-clear" title="清空搜索" aria-label="清空搜索">${ICONS.clear}</button>
    </div></div>
    <div class="thq-settings-wrap">
      <div class="thq-setting-row"><label class="thq-setting-label" for="thq-def-tab">打开时默认库</label>
        <select id="thq-def-tab" class="text_pole thq-setting-select thq-select-default-tab">
          <option value="${DEFAULT_LAST}">记住上次</option><option value="global">全局</option><option value="preset">预设</option><option value="character">角色</option>
        </select>
      </div>
      <div class="thq-setting-row"><label class="thq-setting-label thq-def-group-label" for="thq-def-group">当前库默认页</label>
        <select id="thq-def-group" class="text_pole thq-setting-select thq-select-default-group"></select>
      </div>
      <div class="thq-setting-actions">
        <button type="button" class="menu_button thq-setting-btn is-primary thq-btn-pin-current">设当前页为默认</button>
        <button type="button" class="menu_button thq-setting-btn thq-btn-reset-default">恢复记住上次</button>
      </div>
    </div>
    <div class="thq-group-tabs is-hidden"></div><div class="thq-body scrollableInner"></div>
    <div class="thq-toast" role="status" aria-live="polite"></div>
  `;
  panel.body.appendChild(rootEl);
  const headerActions=panel.headingActions;headerActions.hidden=false;
  headerActions.innerHTML=`
    <button type="button" class="thq-icon-btn thq-btn-jump" title="直达扩展程序 → 酒馆助手脚本" aria-label="直达扩展程序 → 酒馆助手脚本">${ICONS.jump}</button>
    <button type="button" class="thq-icon-btn thq-btn-settings" title="自定义默认打开页" aria-label="自定义默认打开页">${ICONS.settings}</button>
    <button type="button" class="thq-icon-btn thq-btn-search" title="搜索脚本" aria-label="搜索脚本">${ICONS.search}</button>
    <button type="button" class="thq-icon-btn thq-btn-refresh" title="刷新列表" aria-label="刷新列表">${ICONS.refresh}</button>
  `;
  const jumpBtnEl=headerActions.querySelector('.thq-btn-jump'),refreshBtnEl=headerActions.querySelector('.thq-btn-refresh');
  const searchBtnEl=headerActions.querySelector('.thq-btn-search'),settingsBtnEl=headerActions.querySelector('.thq-btn-settings');
  const searchWrapEl=rootEl.querySelector('.thq-search-wrap'),searchInputEl=rootEl.querySelector('.thq-search-input'),searchClearEl=rootEl.querySelector('.thq-search-clear');
  const settingsWrapEl=rootEl.querySelector('.thq-settings-wrap'),defaultTabSelectEl=rootEl.querySelector('.thq-select-default-tab');
  const defaultGroupLabelEl=rootEl.querySelector('.thq-def-group-label'),defaultGroupSelectEl=rootEl.querySelector('.thq-select-default-group');
  const groupTabsEl=rootEl.querySelector('.thq-group-tabs'),bodyEl=rootEl.querySelector('.thq-body'),toastEl=rootEl.querySelector('.thq-toast');
  const tabBtns=Array.from(rootEl.querySelectorAll('.thq-tab'));

  let toastTimer=null,activeDragCleanup=null;
  function showToast(msg,type='error'){
    toastEl.textContent=msg;toastEl.classList.toggle('is-info',type==='info');toastEl.classList.add('is-show');
    if(toastTimer)parentWin.clearTimeout(toastTimer);
    toastTimer=parentWin.setTimeout(()=>{toastEl.classList.remove('is-show');toastTimer=null;},2600);
  }
  function ensurePanelInViewport(){}
  function updateTabUI() {
    tabBtns.forEach((btn) => {
      const active = btn.dataset.tab === state.activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function setSearchOpen(open) {
    state.searchOpen = Boolean(open);
    searchWrapEl.classList.toggle('is-open', state.searchOpen);
    searchBtnEl.classList.toggle('is-active', state.searchOpen);
    if (state.searchOpen) {
      if (state.settingsOpen) setSettingsOpen(false);
      searchInputEl.focus();
      searchInputEl.select();
    } else if (state.searchQuery) {
      state.searchQuery = '';
      searchInputEl.value = '';
      searchClearEl.classList.remove('is-visible');
      renderList();
    }
    ensurePanelInViewport();
  }

  function setSettingsOpen(open) {
    state.settingsOpen = Boolean(open);
    settingsWrapEl.classList.toggle('is-open', state.settingsOpen);
    settingsBtnEl.classList.toggle('is-active', state.settingsOpen);
    if (state.settingsOpen) {
      if (state.searchOpen) setSearchOpen(false);
      const { trees } = readTrees(state.activeTab);
      syncSettingsUI(trees);
    }
    ensurePanelInViewport();
  }

  function saveDefaultConfig() {
    saveJSON(STORAGE_KEYS.defaultConfig, state.defaultConfig);
  }

  // 同步默认页设置面板的选项与当前值
  function syncSettingsUI(trees) {
    defaultTabSelectEl.value = state.defaultConfig.tab || DEFAULT_LAST;
    defaultGroupLabelEl.textContent = `${TAB_LABELS[state.activeTab] || '当前'}默认页`;

    const folders = Array.isArray(trees) ? trees.filter((x) => x.type === 'folder') : [];
    const ungrouped = Array.isArray(trees) ? trees.filter((x) => x.type === 'script') : [];

    defaultGroupSelectEl.innerHTML = '';

    const addOption = (value, text) => {
      const opt = parentDoc.createElement('option');
      opt.value = value;
      opt.textContent = text;
      defaultGroupSelectEl.appendChild(opt);
    };

    addOption(DEFAULT_LAST, '记住上次');
    addOption(GROUP_ALL, '全部');
    folders.forEach((f) => {
      addOption(f.id, `分组：${f.name || '未命名分组'}`);
    });
    if (ungrouped.length > 0) {
      addOption(GROUP_UNGROUPED, '未分组');
    }

    const savedPref = state.defaultConfig.groups[state.activeTab] || DEFAULT_LAST;
    const hasOption = Array.from(defaultGroupSelectEl.options).some(
      (opt) => opt.value === savedPref
    );
    defaultGroupSelectEl.value = hasOption ? savedPref : DEFAULT_LAST;
  }

  // 读取当前脚本库树
  function readTrees(tabType) {
    if (!apiGetScriptTrees) {
      return {
        error: '未检测到 getScriptTrees 接口，请确认酒馆助手已更新到支持脚本树 API 的版本。',
        trees: [],
      };
    }
    try {
      const trees = apiGetScriptTrees({ type: tabType });
      return { error: null, trees: Array.isArray(trees) ? trees : [] };
    } catch {
      if (tabType === 'character') {
        return { error: '当前未打开角色卡，暂无角色脚本。', trees: [] };
      }
      if (tabType === 'preset') {
        return { error: '当前预设暂无脚本或未加载预设。', trees: [] };
      }
      return { error: '无法读取脚本列表，请稍后刷新重试。', trees: [] };
    }
  }

  // 解析当前脚本库应选中的分组标签页（首次默认「全部」）
  function resolveActiveGroup(trees) {
    const folders = trees.filter((x) => x.type === 'folder');
    const ungrouped = trees.filter((x) => x.type === 'script');
    if (folders.length === 0) {
      return GROUP_ALL;
    }

    const saved = state.activeGroups[state.activeTab];
    const validIds = new Set(folders.map((f) => f.id));
    validIds.add(GROUP_ALL);
    if (ungrouped.length > 0) {
      validIds.add(GROUP_UNGROUPED);
    }

    if (saved && validIds.has(saved)) {
      return saved;
    }
    // 「全部」在标签页第一项，未指定/原分组已删除时回退到「全部」
    return GROUP_ALL;
  }

  // 应用该脚本库的默认分组（当用户设置了自定义默认分组而非「记住上次」时生效）
  function applyDefaultGroupForTab(tabType) {
    const prefGroup = state.defaultConfig.groups[tabType];
    if (prefGroup && prefGroup !== DEFAULT_LAST) {
      state.activeGroups[tabType] = prefGroup;
    }
  }

  function setActiveGroup(groupId) {
    state.activeGroups[state.activeTab] = groupId;
    saveJSON(STORAGE_KEYS.activeGroups, state.activeGroups);
    renderList();
  }

  // 构建开关控件
  function createSwitch(checked, name, titleOn, titleOff, onChange) {
    const button = parentDoc.createElement('i');
    button.setAttribute('role', 'switch');
    button.setAttribute('aria-label', name);
    button.tabIndex = 0;

    function render(enabled) {
      button.setAttribute('aria-checked', String(enabled));
      button.title = enabled ? titleOn : titleOff;
      button.className = 'fa-solid interactable thq-switch ' + (enabled ? 'fa-toggle-on' : 'fa-toggle-off');
    }

    render(checked);
    button.addEventListener('click', async () => {
      const next = button.getAttribute('aria-checked') !== 'true';
      render(next);
      await onChange(next);
    }, { signal });
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); button.click(); }
    }, { signal });
    return button;
  }

  // 构建单条脚本行（支持分组视图、未分组视图、全部视图与搜索结果视图）
  function createScriptRow(script, options = {}) {
    const {
      folderId = null,
      dragMode = 'all',
      isTopItem = false,
      searchKeyword = '',
      groupMeta = null,
    } = options;

    const row = parentDoc.createElement('div');
    row.className = isTopItem ? 'thq-script-row thq-top-item' : 'thq-script-row';
    if (groupMeta && groupMeta.enabled === false) {
      row.classList.add('is-parent-off');
    }
    row.dataset.kind = 'script';
    row.dataset.id = script.id;
    row.dataset.folderId = folderId || '';

    const grab = parentDoc.createElement('span');
    grab.className = dragMode === 'disabled' ? 'thq-grab is-disabled' : 'thq-grab';
    grab.title = dragMode === 'disabled' ? '清空搜索后可拖动排序' : '按住拖动调整顺序';
    grab.innerHTML = ICONS.grab;
    row.appendChild(grab);

    const displayName = script.name || '未命名脚本';
    if (groupMeta) {
      const mainWrap = parentDoc.createElement('div');
      mainWrap.className = 'thq-script-main';

      const nameEl = parentDoc.createElement('span');
      nameEl.className = 'thq-script-name';
      nameEl.title = displayName;
      appendHighlightedText(nameEl, displayName, searchKeyword);

      const metaEl = parentDoc.createElement('div');
      metaEl.className = 'thq-result-meta';

      if (groupMeta.color) {
        const dot = parentDoc.createElement('span');
        dot.className = 'thq-folder-dot';
        dot.style.background = groupMeta.color;
        metaEl.appendChild(dot);
      }

      const groupNameSpan = parentDoc.createElement('span');
      const labelText =
        groupMeta.enabled === false ? `${groupMeta.name}（分组已关）` : groupMeta.name;
      appendHighlightedText(groupNameSpan, labelText, searchKeyword);
      metaEl.appendChild(groupNameSpan);

      mainWrap.appendChild(nameEl);
      mainWrap.appendChild(metaEl);
      row.appendChild(mainWrap);
    } else {
      const nameEl = parentDoc.createElement('span');
      nameEl.className = 'thq-script-name';
      nameEl.textContent = displayName;
      nameEl.title = displayName;
      row.appendChild(nameEl);
    }

    if (currentScriptId && script.id === currentScriptId) {
      const badge = parentDoc.createElement('span');
      badge.className = 'thq-self-badge';
      badge.textContent = '当前';
      row.appendChild(badge);
    }

    const sw = createSwitch(
      Boolean(script.enabled),
      displayName,
      '点击关闭脚本',
      '点击启用脚本',
      async (nextEnabled) => {
        await toggleScriptEnabled(script.id, folderId, nextEnabled);
      }
    );
    row.appendChild(sw);

    if (dragMode !== 'disabled') {
      grab.addEventListener('pointerdown', (e) => {
        startListDrag(e, {
          kind: 'script',
          id: script.id,
          sourceFolderId: folderId || null,
          dragMode,
          el: row,
        });
      });
    }

    return row;
  }

  // 构建「全部」视图中的分组 DOM
  function createFolderNode(folder) {
    const wrap = parentDoc.createElement('div');
    const collapsedKey = `${state.activeTab}:${folder.id}`;
    const isCollapsed = state.collapsedFolders.has(collapsedKey);

    wrap.className = `thq-folder thq-top-item${isCollapsed ? ' is-collapsed' : ''}${folder.enabled ? '' : ' is-disabled'}`;
    wrap.dataset.kind = 'folder';
    wrap.dataset.id = folder.id;

    const header = parentDoc.createElement('div');
    header.className = 'thq-folder-header';

    const grab = parentDoc.createElement('span');
    grab.className = 'thq-grab';
    grab.title = '按住拖动调整分组顺序';
    grab.innerHTML = ICONS.grab;

    const toggleBtn = parentDoc.createElement('i');
    toggleBtn.setAttribute('role', 'button');
    toggleBtn.tabIndex = 0;
    const renderCollapse = (collapsed) => {
      toggleBtn.className = 'fa-solid interactable thq-folder-toggle ' + (collapsed ? 'fa-chevron-down' : 'fa-chevron-up');
      toggleBtn.title = collapsed ? '展开分组' : '折叠分组';
      toggleBtn.setAttribute('aria-label', toggleBtn.title);
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    };
    renderCollapse(isCollapsed);

    const dot = parentDoc.createElement('span');
    dot.className = 'thq-folder-dot';
    if (folder.color) {
      dot.style.background = folder.color;
    }

    const nameEl = parentDoc.createElement('span');
    nameEl.className = 'thq-folder-name';
    nameEl.textContent = folder.name || '未命名分组';
    nameEl.title = folder.name || '未命名分组';

    const sw = createSwitch(
      Boolean(folder.enabled),
      folder.name || '未命名分组',
      '点击关闭此分组',
      '点击启用此分组',
      async (nextEnabled) => {
        wrap.classList.toggle('is-disabled', !nextEnabled);
        await toggleFolderEnabled(folder.id, nextEnabled);
      }
    );

    header.appendChild(grab);
    header.appendChild(toggleBtn);
    header.appendChild(dot);
    header.appendChild(nameEl);
    header.appendChild(sw);

    const childrenEl = parentDoc.createElement('div');
    childrenEl.className = 'thq-folder-children';
    childrenEl.dataset.folderId = folder.id;

    const scripts = Array.isArray(folder.scripts) ? folder.scripts : [];
    if (scripts.length === 0) {
      const emptyHint = parentDoc.createElement('div');
      emptyHint.className = 'thq-folder-empty';
      emptyHint.textContent = '空分组（可将脚本拖入）';
      childrenEl.appendChild(emptyHint);
    } else {
      scripts.forEach((sc) => {
        childrenEl.appendChild(
          createScriptRow(sc, {
            folderId: folder.id,
            dragMode: 'all',
            isTopItem: false,
          })
        );
      });
    }

    wrap.appendChild(header);
    wrap.appendChild(childrenEl);

    const handleCollapse = () => {
      const nowCollapsed = wrap.classList.toggle('is-collapsed');
      renderCollapse(nowCollapsed);
      if (nowCollapsed) {
        state.collapsedFolders.add(collapsedKey);
      } else {
        state.collapsedFolders.delete(collapsedKey);
      }
      saveJSON(STORAGE_KEYS.collapsed, Array.from(state.collapsedFolders));
    };

    toggleBtn.addEventListener('click', handleCollapse);
    toggleBtn.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleCollapse(); }
    }, { signal });
    nameEl.addEventListener('click', handleCollapse);

    grab.addEventListener('pointerdown', (e) => {
      startListDrag(e, {
        kind: 'folder',
        id: folder.id,
        sourceFolderId: null,
        dragMode: 'all',
        el: wrap,
      });
    });

    return wrap;
  }

  // 渲染分组标签页栏（「全部」置顶第一项，支持右键快捷设为默认页）
  function renderGroupTabs(trees, activeGroup, isSearching) {
    const prevScrollLeft = groupTabsEl.scrollLeft;
    groupTabsEl.innerHTML = '';

    const folders = trees.filter((x) => x.type === 'folder');
    const ungrouped = trees.filter((x) => x.type === 'script');

    if (isSearching || folders.length === 0) {
      groupTabsEl.classList.add('is-hidden');
      return;
    }

    groupTabsEl.classList.remove('is-hidden');
    const pinnedGroup = state.defaultConfig.groups[state.activeTab] || DEFAULT_LAST;

    const addGroupTab = ({ id, label, count, color, folderOff }) => {
      const isDefault = pinnedGroup === id;
      const btn = parentDoc.createElement('button');
      btn.type = 'button';
      btn.className = `menu_button thq-group-tab${activeGroup === id ? ' is-active' : ''}${folderOff ? ' is-folder-off' : ''}`;
      btn.title = `${label}${folderOff ? '（分组已关闭）' : ''}${isDefault ? ' · 默认打开页' : ''}（右键设为默认打开页）`;

      if (color) {
        const dot = parentDoc.createElement('span');
        dot.className = 'thq-folder-dot';
        dot.style.background = activeGroup === id ? '#ffffff' : color;
        btn.appendChild(dot);
      }

      const textSpan = parentDoc.createElement('span');
      textSpan.textContent = label;
      btn.appendChild(textSpan);

      if (typeof count === 'number') {
        const countSpan = parentDoc.createElement('span');
        countSpan.className = 'thq-group-tab-count';
        countSpan.textContent = String(count);
        btn.appendChild(countSpan);
      }

      if (isDefault) {
        const pinSpan = parentDoc.createElement('span');
        pinSpan.className = 'thq-group-tab-pin';
        pinSpan.innerHTML = ICONS.pin;
        btn.appendChild(pinSpan);
      }

      btn.addEventListener('click', () => setActiveGroup(id));

      // PC 端右键分组标签直接切换为当前库的默认打开页
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (state.defaultConfig.groups[state.activeTab] === id) {
          state.defaultConfig.groups[state.activeTab] = DEFAULT_LAST;
          saveDefaultConfig();
          showToast(`已取消「${label}」默认页，改为记住上次`, 'info');
        } else {
          state.defaultConfig.groups[state.activeTab] = id;
          saveDefaultConfig();
          showToast(`已将「${label}」设为${TAB_LABELS[state.activeTab]}默认打开页`, 'info');
        }
        renderList();
      });

      groupTabsEl.appendChild(btn);
    };

    // 1. 「全部」放在第一项
    addGroupTab({
      id: GROUP_ALL,
      label: '全部',
      count: null,
      color: null,
      folderOff: false,
    });

    // 2. 每个脚本分组依次排开
    folders.forEach((folder) => {
      const count = Array.isArray(folder.scripts) ? folder.scripts.length : 0;
      addGroupTab({
        id: folder.id,
        label: folder.name || '未命名分组',
        count,
        color: folder.color || '#5b8def',
        folderOff: !folder.enabled,
      });
    });

    // 3. 若存在未分组脚本，放末尾
    if (ungrouped.length > 0) {
      addGroupTab({
        id: GROUP_UNGROUPED,
        label: '未分组',
        count: ungrouped.length,
        color: null,
        folderOff: false,
      });
    }

    groupTabsEl.scrollLeft = prevScrollLeft;
  }

  // 渲染跨分组搜索结果
  function renderSearchResults(trees, rawKeyword) {
    const keyword = rawKeyword.trim();
    const lower = keyword.toLowerCase();
    const matches = [];

    trees.forEach((item) => {
      if (item.type === 'folder') {
        const folderName = item.name || '未命名分组';
        const folderMatched = folderName.toLowerCase().includes(lower);
        const scripts = Array.isArray(item.scripts) ? item.scripts : [];
        scripts.forEach((sc) => {
          const scriptName = sc.name || '未命名脚本';
          if (folderMatched || scriptName.toLowerCase().includes(lower)) {
            matches.push({
              script: sc,
              folderId: item.id,
              groupMeta: {
                name: folderName,
                color: item.color || '#5b8def',
                enabled: Boolean(item.enabled),
              },
            });
          }
        });
      } else if (item.type === 'script') {
        const scriptName = item.name || '未命名脚本';
        if (scriptName.toLowerCase().includes(lower) || '未分组'.includes(lower)) {
          matches.push({
            script: item,
            folderId: null,
            groupMeta: {
              name: '未分组',
              color: null,
              enabled: true,
            },
          });
        }
      }
    });

    if (matches.length === 0) {
      const empty = parentDoc.createElement('div');
      empty.className = 'thq-empty';
      empty.textContent = `未找到包含「${keyword}」的脚本`;
      bodyEl.appendChild(empty);
      return;
    }

    const statusEl = parentDoc.createElement('div');
    statusEl.className = 'thq-search-status';
    statusEl.textContent = `共找到 ${matches.length} 个脚本（所有分组）`;
    bodyEl.appendChild(statusEl);

    const listEl = parentDoc.createElement('div');
    listEl.className = 'thq-top-list';

    matches.forEach(({ script, folderId, groupMeta }) => {
      listEl.appendChild(
        createScriptRow(script, {
          folderId,
          dragMode: 'disabled',
          isTopItem: false,
          searchKeyword: keyword,
          groupMeta,
        })
      );
    });

    bodyEl.appendChild(listEl);
  }

  // 渲染单个分组标签页内容
  function renderSingleFolderView(folder) {
    const scripts = Array.isArray(folder.scripts) ? folder.scripts : [];
    const enabledCount = scripts.filter((s) => s.enabled).length;

    const bar = parentDoc.createElement('div');
    bar.className = 'thq-active-folder-bar';

    const dot = parentDoc.createElement('span');
    dot.className = 'thq-folder-dot';
    if (folder.color) dot.style.background = folder.color;

    const title = parentDoc.createElement('span');
    title.className = 'thq-active-folder-title';
    title.textContent = folder.name || '未命名分组';
    title.title = folder.name || '未命名分组';

    const stat = parentDoc.createElement('span');
    stat.className = 'thq-active-folder-stat';
    stat.textContent = `${enabledCount}/${scripts.length}`;

    const listEl = parentDoc.createElement('div');
    listEl.className = `thq-folder-script-list${folder.enabled ? '' : ' is-disabled'}`;
    listEl.dataset.folderId = folder.id;

    const sw = createSwitch(
      Boolean(folder.enabled),
      folder.name || '未命名分组',
      '点击关闭此分组',
      '点击启用此分组',
      async (nextEnabled) => {
        listEl.classList.toggle('is-disabled', !nextEnabled);
        await toggleFolderEnabled(folder.id, nextEnabled);
        renderList();
      }
    );

    bar.appendChild(dot);
    bar.appendChild(title);
    bar.appendChild(stat);
    bar.appendChild(sw);
    bodyEl.appendChild(bar);

    if (scripts.length === 0) {
      const empty = parentDoc.createElement('div');
      empty.className = 'thq-empty';
      empty.textContent = '此分组暂无脚本';
      bodyEl.appendChild(empty);
      return;
    }

    scripts.forEach((sc) => {
      listEl.appendChild(
        createScriptRow(sc, {
          folderId: folder.id,
          dragMode: 'single-folder',
          isTopItem: false,
        })
      );
    });
    bodyEl.appendChild(listEl);
  }

  // 渲染「未分组」标签页内容
  function renderUngroupedView(trees) {
    const scripts = trees.filter((x) => x.type === 'script');
    if (scripts.length === 0) {
      const empty = parentDoc.createElement('div');
      empty.className = 'thq-empty';
      empty.textContent = '当前没有未分组脚本';
      bodyEl.appendChild(empty);
      return;
    }

    const listEl = parentDoc.createElement('div');
    listEl.className = 'thq-top-list thq-ungrouped-list';

    scripts.forEach((sc) => {
      listEl.appendChild(
        createScriptRow(sc, {
          folderId: null,
          dragMode: 'ungrouped',
          isTopItem: true,
        })
      );
    });
    bodyEl.appendChild(listEl);
  }

  // 渲染「全部」视图（支持分组排序与跨分组拖拽）
  function renderAllTreeView(trees) {
    const topList = parentDoc.createElement('div');
    topList.className = 'thq-top-list';

    trees.forEach((item) => {
      if (item.type === 'folder') {
        topList.appendChild(createFolderNode(item));
      } else if (item.type === 'script') {
        topList.appendChild(
          createScriptRow(item, {
            folderId: null,
            dragMode: 'all',
            isTopItem: true,
          })
        );
      }
    });

    bodyEl.appendChild(topList);
  }

  // 渲染主入口
  function renderList() {
    if (state.destroyed) return;
    updateTabUI();

    const prevScrollTop = bodyEl.scrollTop;
    const { error, trees } = readTrees(state.activeTab);
    const isSearching = state.searchOpen && state.searchQuery.trim().length > 0;

    if (state.settingsOpen) {
      syncSettingsUI(trees);
    }

    bodyEl.innerHTML = '';

    if (error) {
      groupTabsEl.classList.add('is-hidden');
      const empty = parentDoc.createElement('div');
      empty.className = 'thq-empty';
      empty.textContent = error;
      bodyEl.appendChild(empty);
      ensurePanelInViewport();
      return;
    }

    if (trees.length === 0) {
      groupTabsEl.classList.add('is-hidden');
      const empty = parentDoc.createElement('div');
      empty.className = 'thq-empty';
      empty.textContent = '当前脚本库为空';
      bodyEl.appendChild(empty);
      ensurePanelInViewport();
      return;
    }

    const activeGroup = resolveActiveGroup(trees);
    renderGroupTabs(trees, activeGroup, isSearching);

    if (isSearching) {
      renderSearchResults(trees, state.searchQuery);
    } else if (activeGroup === GROUP_ALL) {
      renderAllTreeView(trees);
    } else if (activeGroup === GROUP_UNGROUPED) {
      renderUngroupedView(trees);
    } else {
      const folder = trees.find((x) => x.type === 'folder' && x.id === activeGroup);
      if (folder) {
        renderSingleFolderView(folder);
      } else {
        renderAllTreeView(trees);
      }
    }

    bodyEl.scrollTop = prevScrollTop;
    ensurePanelInViewport();
  }

  // 写回脚本开关
  async function toggleScriptEnabled(scriptId, folderId, nextEnabled) {
    if (!apiUpdateScriptTreesWith) {
      showToast('缺少 updateScriptTreesWith 接口，无法保存状态');
      renderList();
      return;
    }
    try {
      await apiUpdateScriptTreesWith(
        (trees) => {
          if (folderId) {
            const folder = trees.find((x) => x.type === 'folder' && x.id === folderId);
            const target =
              folder && Array.isArray(folder.scripts)
                ? folder.scripts.find((s) => s.id === scriptId)
                : null;
            if (target) target.enabled = nextEnabled;
          } else {
            const target = trees.find((x) => x.type === 'script' && x.id === scriptId);
            if (target) target.enabled = nextEnabled;
          }
          return trees;
        },
        { type: state.activeTab }
      );
      if (!state.searchQuery.trim() && state.activeGroups[state.activeTab] !== GROUP_ALL) {
        const statEl = bodyEl.querySelector('.thq-active-folder-stat');
        if (statEl && folderId) {
          const { trees } = readTrees(state.activeTab);
          const folder = trees.find((x) => x.type === 'folder' && x.id === folderId);
          if (folder && Array.isArray(folder.scripts)) {
            const onCount = folder.scripts.filter((s) => s.enabled).length;
            statEl.textContent = `${onCount}/${folder.scripts.length}`;
          }
        }
      }
    } catch (err) {
      console.error('[TH Quick Menu] 切换脚本状态失败:', err);
      showToast('保存脚本开关失败，已恢复原状态');
      renderList();
    }
  }

  // 写回分组开关
  async function toggleFolderEnabled(folderId, nextEnabled) {
    if (!apiUpdateScriptTreesWith) {
      showToast('缺少 updateScriptTreesWith 接口，无法保存状态');
      renderList();
      return;
    }
    try {
      await apiUpdateScriptTreesWith(
        (trees) => {
          const folder = trees.find((x) => x.type === 'folder' && x.id === folderId);
          if (folder) folder.enabled = nextEnabled;
          return trees;
        },
        { type: state.activeTab }
      );
    } catch (err) {
      console.error('[TH Quick Menu] 切换分组状态失败:', err);
      showToast('保存分组开关失败，已恢复原状态');
      renderList();
    }
  }

  // 写回排序结果（支持单分组内排序、未分组排序、以及全部视图的顶层与跨分组拖拽）
  function clampIndex(value, min, max) {
    return Math.min(Math.max(value, min), Math.max(min, max));
  }

  async function commitMove(dragInfo, targetFolderId, targetIndex) {
    if (!apiUpdateScriptTreesWith) {
      showToast('缺少 updateScriptTreesWith 接口，无法保存顺序');
      renderList();
      return;
    }
    try {
      await apiUpdateScriptTreesWith(
        (trees) => {
          let movedItem = null;

          if (dragInfo.sourceFolderId) {
            const srcFolder = trees.find(
              (x) => x.type === 'folder' && x.id === dragInfo.sourceFolderId
            );
            if (!srcFolder || !Array.isArray(srcFolder.scripts)) return trees;
            const idx = srcFolder.scripts.findIndex((s) => s.id === dragInfo.id);
            if (idx === -1) return trees;
            movedItem = srcFolder.scripts.splice(idx, 1)[0];
          } else {
            const idx = trees.findIndex(
              (x) => x.type === dragInfo.kind && x.id === dragInfo.id
            );
            if (idx === -1) return trees;
            movedItem = trees.splice(idx, 1)[0];
          }

          if (!movedItem) return trees;

          if (dragInfo.dragMode === 'ungrouped') {
            const remainingScripts = trees.filter((x) => x.type === 'script');
            if (targetIndex < remainingScripts.length) {
              const anchor = remainingScripts[targetIndex];
              const anchorIdx = trees.indexOf(anchor);
              trees.splice(anchorIdx, 0, movedItem);
            } else if (remainingScripts.length > 0) {
              const lastScript = remainingScripts[remainingScripts.length - 1];
              const lastIdx = trees.indexOf(lastScript);
              trees.splice(lastIdx + 1, 0, movedItem);
            } else {
              trees.push(movedItem);
            }
          } else if (dragInfo.kind === 'folder' || !targetFolderId) {
            const safeIdx = clampIndex(targetIndex, 0, trees.length);
            trees.splice(safeIdx, 0, movedItem);
          } else {
            const dstFolder = trees.find(
              (x) => x.type === 'folder' && x.id === targetFolderId
            );
            if (dstFolder) {
              if (!Array.isArray(dstFolder.scripts)) dstFolder.scripts = [];
              const safeIdx = clampIndex(targetIndex, 0, dstFolder.scripts.length);
              dstFolder.scripts.splice(safeIdx, 0, movedItem);
            } else {
              trees.push(movedItem);
            }
          }

          return trees;
        },
        { type: state.activeTab }
      );
    } catch (err) {
      console.error('[TH Quick Menu] 保存排序失败:', err);
      showToast('保存顺序失败，已恢复原列表');
    } finally {
      renderList();
    }
  }

  // 基于 Pointer Events 的列表拖拽排序（兼容 PC 鼠标与移动端触屏）
  function startListDrag(startEvent, dragInfo) {
    if (startEvent.button !== 0 && startEvent.pointerType === 'mouse') return;
    startEvent.preventDefault();
    startEvent.stopPropagation();

    const draggedEl = dragInfo.el;
    const origParent = draggedEl.parentElement;
    if (!origParent) return;

    const topList =
      dragInfo.dragMode === 'all' ? bodyEl.querySelector('.thq-top-list') : origParent;
    if (!topList) return;

    const itemSelector = (container) =>
      container.classList.contains('thq-top-list')
        ? ':scope > .thq-top-item'
        : ':scope > .thq-script-row';

    const origSiblings = Array.from(origParent.querySelectorAll(itemSelector(origParent)));
    const sourceIndex = origSiblings.indexOf(draggedEl);

    const rect = draggedEl.getBoundingClientRect();
    const offsetY = startEvent.clientY - rect.top;

    const placeholder = parentDoc.createElement('div');
    placeholder.className = 'thq-placeholder';
    placeholder.style.height = `${Math.max(36, Math.round(rect.height))}px`;

    const ghost = parentDoc.createElement('div');
    ghost.className = 'thq-drag-ghost';
    ghost.style.width = `${Math.round(rect.width)}px`;
    ghost.style.left = `${Math.round(rect.left)}px`;
    ghost.style.top = `${Math.round(rect.top)}px`;
    ghost.appendChild(draggedEl.cloneNode(true));
    rootEl.appendChild(ghost);

    origParent.insertBefore(placeholder, draggedEl);
    draggedEl.style.display = 'none';

    const onMove = (ev) => {
      ev.preventDefault();
      ghost.style.top = `${Math.round(ev.clientY - offsetY)}px`;

      const bodyRect = bodyEl.getBoundingClientRect();
      if (ev.clientY < bodyRect.top + 34) {
        bodyEl.scrollTop -= 8;
      } else if (ev.clientY > bodyRect.bottom - 34) {
        bodyEl.scrollTop += 8;
      }

      let targetContainer = topList;
      if (dragInfo.dragMode === 'all' && dragInfo.kind === 'script') {
        const openFolderBodies = Array.from(
          topList.querySelectorAll('.thq-folder:not(.is-collapsed) > .thq-folder-children')
        );
        for (const folderBody of openFolderBodies) {
          const fbRect = folderBody.getBoundingClientRect();
          if (ev.clientY >= fbRect.top - 4 && ev.clientY <= fbRect.bottom + 4) {
            targetContainer = folderBody;
            break;
          }
        }
      }

      const siblings = Array.from(
        targetContainer.querySelectorAll(itemSelector(targetContainer))
      ).filter((node) => node !== draggedEl);

      let insertBeforeNode = null;
      for (const node of siblings) {
        const nRect = node.getBoundingClientRect();
        if (ev.clientY < nRect.top + nRect.height / 2) {
          insertBeforeNode = node;
          break;
        }
      }

      if (insertBeforeNode) {
        targetContainer.insertBefore(placeholder, insertBeforeNode);
      } else {
        targetContainer.appendChild(placeholder);
      }
    };

    let dragFinished=false;
    const cleanupDrag=async(cancelled)=>{
      if(dragFinished)return;dragFinished=true;
      parentWin.removeEventListener('pointermove',onMove,{passive:false});
      parentWin.removeEventListener('pointerup',onUp);
      parentWin.removeEventListener('pointercancel',onCancel);
      signal.removeEventListener('abort',onAbort);
      if(activeDragCleanup===onAbort)activeDragCleanup=null;

      const finalContainer = placeholder.parentElement;
      let targetFolderId = dragInfo.sourceFolderId;
      let targetIndex = sourceIndex;

      if (!cancelled && finalContainer) {
        if (
          finalContainer.classList.contains('thq-folder-children') ||
          finalContainer.classList.contains('thq-folder-script-list')
        ) {
          targetFolderId = finalContainer.dataset.folderId || null;
        } else {
          targetFolderId = null;
        }

        let countBefore = 0;
        for (const child of Array.from(finalContainer.children)) {
          if (child === placeholder) break;
          if (child === draggedEl) continue;
          if (
            child.classList.contains('thq-top-item') ||
            child.classList.contains('thq-script-row')
          ) {
            countBefore++;
          }
        }
        targetIndex = countBefore;
      }

      ghost.remove();
      placeholder.remove();
      draggedEl.style.display = '';

      const unchanged =
        cancelled ||
        (targetFolderId === dragInfo.sourceFolderId && targetIndex === sourceIndex);

      if (!unchanged) {
        await commitMove(dragInfo, targetFolderId, targetIndex);
      }
    };

    const onUp=()=>cleanupDrag(false),onCancel=()=>cleanupDrag(true);
    const onAbort=()=>{void cleanupDrag(true);};activeDragCleanup=onAbort;
    signal.addEventListener('abort',onAbort,{once:true});
    parentWin.addEventListener('pointermove',onMove,{passive:false});
    parentWin.addEventListener('pointerup', onUp);
    parentWin.addEventListener('pointercancel', onCancel);
  }

  // 搜索按钮与搜索框交互
  function updateSearch(val) {
    state.searchQuery = val;
    searchClearEl.classList.toggle('is-visible', val.length > 0);
    renderList();
  }

  searchBtnEl.addEventListener('click', () => {
    setSearchOpen(!state.searchOpen);
  });

  searchInputEl.addEventListener('input', (e) => {
    updateSearch(e.target.value);
  });

  searchInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (searchInputEl.value) {
        searchInputEl.value = '';
        updateSearch('');
      } else {
        setSearchOpen(false);
      }
    }
  });

  searchClearEl.addEventListener('click', () => {
    searchInputEl.value = '';
    updateSearch('');
    searchInputEl.focus();
  });

  // 默认页设置按钮与配置交互
  settingsBtnEl.addEventListener('click', () => {
    setSettingsOpen(!state.settingsOpen);
  });

  defaultTabSelectEl.addEventListener('change', () => {
    state.defaultConfig.tab = defaultTabSelectEl.value;
    saveDefaultConfig();
    const label =
      state.defaultConfig.tab === DEFAULT_LAST
        ? '记住上次'
        : TAB_LABELS[state.defaultConfig.tab];
    showToast(`打开菜单默认库已设为：${label}`, 'info');
  });

  defaultGroupSelectEl.addEventListener('change', () => {
    const val = defaultGroupSelectEl.value;
    state.defaultConfig.groups[state.activeTab] = val;
    saveDefaultConfig();
    if (val !== DEFAULT_LAST) {
      state.activeGroups[state.activeTab] = val;
      saveJSON(STORAGE_KEYS.activeGroups, state.activeGroups);
    }
    const text =
      defaultGroupSelectEl.options[defaultGroupSelectEl.selectedIndex]?.textContent || val;
    showToast(`${TAB_LABELS[state.activeTab]}默认页已设为：${text}`, 'info');
    renderList();
  });

  rootEl.querySelector('.thq-btn-pin-current').addEventListener('click', () => {
    const { trees } = readTrees(state.activeTab);
    const currentGroup = resolveActiveGroup(trees);
    state.defaultConfig.tab = state.activeTab;
    state.defaultConfig.groups[state.activeTab] = currentGroup;
    saveDefaultConfig();
    syncSettingsUI(trees);
    setSettingsOpen(false);
    renderList();

    let groupLabel = '全部';
    if (currentGroup === GROUP_UNGROUPED) {
      groupLabel = '未分组';
    } else if (currentGroup !== GROUP_ALL) {
      const f = trees.find((x) => x.type === 'folder' && x.id === currentGroup);
      groupLabel = f ? f.name || '未命名分组' : '当前分组';
    }
    showToast(`已设默认打开：${TAB_LABELS[state.activeTab]} → ${groupLabel}`, 'info');
  });

  rootEl.querySelector('.thq-btn-reset-default').addEventListener('click', () => {
    state.defaultConfig.tab = DEFAULT_LAST;
    state.defaultConfig.groups[state.activeTab] = DEFAULT_LAST;
    saveDefaultConfig();
    const { trees } = readTrees(state.activeTab);
    syncSettingsUI(trees);
    renderList();
    showToast('已恢复为记住上次浏览位置', 'info');
  });

  // PC 端在分组标签栏上滚轮即可横向切换滚动
  groupTabsEl.addEventListener(
    'wheel',
    (e) => {
      if (groupTabsEl.scrollWidth > groupTabsEl.clientWidth && Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        groupTabsEl.scrollLeft += e.deltaY;
      }
    },
    { passive: false }
  );

  // Header actions are owned by the Core Quick UI modal.
  jumpBtnEl.addEventListener('click',()=>{try{onJump?.();}catch(error){showToast(error?.message||'无法跳转到酒馆助手。');}});
  refreshBtnEl.addEventListener('click',()=>renderList());
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      saveJSON(STORAGE_KEYS.activeTab, state.activeTab);
      applyDefaultGroupForTab(state.activeTab);
      bodyEl.scrollTop = 0;
      renderList();
    });
  });

  function destroy(){
    if(state.destroyed)return false;state.destroyed=true;
    if(toastTimer)parentWin.clearTimeout(toastTimer);toastTimer=null;
    activeDragCleanup?.();activeDragCleanup=null;rootEl.remove();styleEl.remove();
    signal.removeEventListener('abort',destroy);return true;
  }
  function refresh(){if(state.destroyed)return false;renderList();return true;}
  signal.addEventListener('abort',destroy,{once:true});renderList();
  return Object.freeze({refresh,destroy});
}
