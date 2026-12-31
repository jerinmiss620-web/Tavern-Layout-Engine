var TLEPackages;
(TLEPackages ||= {}).sessionShortcuts = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // runtime/features/session-shortcuts/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/session-shortcuts/helper-script-menu.js
  function createHelperScriptMenu({ host, panel, signal, onJump }) {
    const parentWin = host?.hostWindow, parentDoc = host?.hostDocument;
    const apiWindow = parentDoc?.defaultView || null;
    if (!parentWin || !parentDoc || !apiWindow || !panel?.body || !panel?.headingActions || !signal || signal.aborted) throw new Error("\u9152\u9986\u52A9\u624B\u5FEB\u6377\u83DC\u5355\u7F3A\u5C11\u6709\u6548\u7684\u5BBF\u4E3B\u6216\u5F39\u7A97\u4E0A\u4E0B\u6587\u3002");
    const ROOT_ID = "tle-helper-quick-menu-root", STYLE_ID = "tle-helper-quick-menu-style";
    const GROUP_ALL = "__all__", GROUP_UNGROUPED = "__ungrouped__", DEFAULT_LAST = "__last__";
    const TAB_LABELS = { global: "\u5168\u5C40", preset: "\u9884\u8BBE", character: "\u89D2\u8272" };
    const STORAGE_KEYS = { activeTab: "th_quick_menu_active_tab_v1", collapsed: "th_quick_menu_collapsed_v1", activeGroups: "th_quick_menu_active_groups_v2", defaultConfig: "th_quick_menu_default_config_v3" };
    const TH = apiWindow.TavernHelper || apiWindow.parent?.TavernHelper || null;
    const apiGetScriptTrees = typeof apiWindow.getScriptTrees === "function" ? apiWindow.getScriptTrees.bind(apiWindow) : typeof TH?.getScriptTrees === "function" ? TH.getScriptTrees.bind(TH) : null;
    const apiUpdateScriptTreesWith = typeof apiWindow.updateScriptTreesWith === "function" ? apiWindow.updateScriptTreesWith.bind(apiWindow) : typeof TH?.updateScriptTreesWith === "function" ? TH.updateScriptTreesWith.bind(TH) : null;
    const currentScriptId = (() => {
      try {
        return typeof apiWindow.getScriptId === "function" ? apiWindow.getScriptId() : null;
      } catch {
        return null;
      }
    })();
    const ICONS = {
      grab: '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><circle cx="5.5" cy="3.5" r="1.2"/><circle cx="10.5" cy="3.5" r="1.2"/><circle cx="5.5" cy="8" r="1.2"/><circle cx="10.5" cy="8" r="1.2"/><circle cx="5.5" cy="12.5" r="1.2"/><circle cx="10.5" cy="12.5" r="1.2"/></svg>',
      jump: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
      settings: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
      refresh: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
      close: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
      search: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
      clear: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
      pin: '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor"><path d="M16 3H8v2h1v5l-2 2v2h4v7l1 1 1-1v-7h4v-2l-2-2V5h1V3z"/></svg>'
    };
    function loadJSON(key, fallback) {
      try {
        const raw = host.getLegacyStorageItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    }
    function saveJSON(key, value) {
      try {
        host.setLegacyStorageItem(key, JSON.stringify(value));
      } catch {
      }
    }
    function loadDefaultConfig() {
      const raw = loadJSON(STORAGE_KEYS.defaultConfig, null);
      const base = {
        tab: DEFAULT_LAST,
        groups: {
          global: DEFAULT_LAST,
          preset: DEFAULT_LAST,
          character: DEFAULT_LAST
        }
      };
      if (!raw || typeof raw !== "object") return base;
      if ([DEFAULT_LAST, "global", "preset", "character"].includes(raw.tab)) {
        base.tab = raw.tab;
      }
      if (raw.groups && typeof raw.groups === "object") {
        ["global", "preset", "character"].forEach((k) => {
          if (typeof raw.groups[k] === "string" && raw.groups[k]) {
            base.groups[k] = raw.groups[k];
          }
        });
      }
      return base;
    }
    function appendHighlightedText(container, text, keyword) {
      const content = String(text || "");
      const query = String(keyword || "").trim();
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
        const mark = parentDoc.createElement("mark");
        mark.className = "thq-mark";
        mark.textContent = content.slice(idx, idx + query.length);
        container.appendChild(mark);
        cursor = idx + query.length;
        idx = lowerText.indexOf(lowerQuery, cursor);
      }
      if (cursor < content.length) {
        container.appendChild(parentDoc.createTextNode(content.slice(cursor)));
      }
    }
    const savedActiveGroups = loadJSON(STORAGE_KEYS.activeGroups, {});
    const state = {
      searchOpen: false,
      settingsOpen: false,
      activeTab: loadJSON(STORAGE_KEYS.activeTab, "global"),
      activeGroups: savedActiveGroups && typeof savedActiveGroups === "object" ? savedActiveGroups : {},
      defaultConfig: loadDefaultConfig(),
      searchQuery: "",
      collapsedFolders: new Set(loadJSON(STORAGE_KEYS.collapsed, [])),
      destroyed: false
    };
    if (!["global", "preset", "character"].includes(state.activeTab)) {
      state.activeTab = "global";
    }
    const styleEl = parentDoc.createElement("style");
    styleEl.id = STYLE_ID;
    styleEl.textContent = `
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
    const rootEl = parentDoc.createElement("div");
    rootEl.id = ROOT_ID;
    rootEl.className = "thq-root";
    rootEl.innerHTML = `
    <div class="thq-tabs">
      <button type="button" class="menu_button thq-tab" data-tab="global" aria-pressed="false">\u5168\u5C40</button>
      <button type="button" class="menu_button thq-tab" data-tab="preset" aria-pressed="false">\u9884\u8BBE</button>
      <button type="button" class="menu_button thq-tab" data-tab="character" aria-pressed="false">\u89D2\u8272</button>
    </div>
    <div class="thq-search-wrap"><div class="thq-search-box">
      <input type="text" class="text_pole thq-search-input" placeholder="\u641C\u7D22\u811A\u672C\u540D\u6216\u5206\u7EC4\uFF08\u8DE8\u6240\u6709\u5206\u7EC4\uFF09..." autocomplete="off" spellcheck="false" />
      <button type="button" class="menu_button menu_button_icon thq-search-clear" title="\u6E05\u7A7A\u641C\u7D22" aria-label="\u6E05\u7A7A\u641C\u7D22">${ICONS.clear}</button>
    </div></div>
    <div class="thq-settings-wrap">
      <div class="thq-setting-row"><label class="thq-setting-label" for="thq-def-tab">\u6253\u5F00\u65F6\u9ED8\u8BA4\u5E93</label>
        <select id="thq-def-tab" class="text_pole thq-setting-select thq-select-default-tab">
          <option value="${DEFAULT_LAST}">\u8BB0\u4F4F\u4E0A\u6B21</option><option value="global">\u5168\u5C40</option><option value="preset">\u9884\u8BBE</option><option value="character">\u89D2\u8272</option>
        </select>
      </div>
      <div class="thq-setting-row"><label class="thq-setting-label thq-def-group-label" for="thq-def-group">\u5F53\u524D\u5E93\u9ED8\u8BA4\u9875</label>
        <select id="thq-def-group" class="text_pole thq-setting-select thq-select-default-group"></select>
      </div>
      <div class="thq-setting-actions">
        <button type="button" class="menu_button thq-setting-btn is-primary thq-btn-pin-current">\u8BBE\u5F53\u524D\u9875\u4E3A\u9ED8\u8BA4</button>
        <button type="button" class="menu_button thq-setting-btn thq-btn-reset-default">\u6062\u590D\u8BB0\u4F4F\u4E0A\u6B21</button>
      </div>
    </div>
    <div class="thq-group-tabs is-hidden"></div><div class="thq-body scrollableInner"></div>
    <div class="thq-toast" role="status" aria-live="polite"></div>
  `;
    panel.body.appendChild(rootEl);
    const headerActions = panel.headingActions;
    headerActions.hidden = false;
    headerActions.innerHTML = `
    <button type="button" class="thq-icon-btn thq-btn-jump" title="\u76F4\u8FBE\u6269\u5C55\u7A0B\u5E8F \u2192 \u9152\u9986\u52A9\u624B\u811A\u672C" aria-label="\u76F4\u8FBE\u6269\u5C55\u7A0B\u5E8F \u2192 \u9152\u9986\u52A9\u624B\u811A\u672C">${ICONS.jump}</button>
    <button type="button" class="thq-icon-btn thq-btn-settings" title="\u81EA\u5B9A\u4E49\u9ED8\u8BA4\u6253\u5F00\u9875" aria-label="\u81EA\u5B9A\u4E49\u9ED8\u8BA4\u6253\u5F00\u9875">${ICONS.settings}</button>
    <button type="button" class="thq-icon-btn thq-btn-search" title="\u641C\u7D22\u811A\u672C" aria-label="\u641C\u7D22\u811A\u672C">${ICONS.search}</button>
    <button type="button" class="thq-icon-btn thq-btn-refresh" title="\u5237\u65B0\u5217\u8868" aria-label="\u5237\u65B0\u5217\u8868">${ICONS.refresh}</button>
  `;
    const jumpBtnEl = headerActions.querySelector(".thq-btn-jump"), refreshBtnEl = headerActions.querySelector(".thq-btn-refresh");
    const searchBtnEl = headerActions.querySelector(".thq-btn-search"), settingsBtnEl = headerActions.querySelector(".thq-btn-settings");
    const searchWrapEl = rootEl.querySelector(".thq-search-wrap"), searchInputEl = rootEl.querySelector(".thq-search-input"), searchClearEl = rootEl.querySelector(".thq-search-clear");
    const settingsWrapEl = rootEl.querySelector(".thq-settings-wrap"), defaultTabSelectEl = rootEl.querySelector(".thq-select-default-tab");
    const defaultGroupLabelEl = rootEl.querySelector(".thq-def-group-label"), defaultGroupSelectEl = rootEl.querySelector(".thq-select-default-group");
    const groupTabsEl = rootEl.querySelector(".thq-group-tabs"), bodyEl = rootEl.querySelector(".thq-body"), toastEl = rootEl.querySelector(".thq-toast");
    const tabBtns = Array.from(rootEl.querySelectorAll(".thq-tab"));
    let toastTimer = null, activeDragCleanup = null;
    function showToast(msg, type = "error") {
      toastEl.textContent = msg;
      toastEl.classList.toggle("is-info", type === "info");
      toastEl.classList.add("is-show");
      if (toastTimer) parentWin.clearTimeout(toastTimer);
      toastTimer = parentWin.setTimeout(() => {
        toastEl.classList.remove("is-show");
        toastTimer = null;
      }, 2600);
    }
    function ensurePanelInViewport() {
    }
    function updateTabUI() {
      tabBtns.forEach((btn) => {
        const active = btn.dataset.tab === state.activeTab;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    }
    function setSearchOpen(open) {
      state.searchOpen = Boolean(open);
      searchWrapEl.classList.toggle("is-open", state.searchOpen);
      searchBtnEl.classList.toggle("is-active", state.searchOpen);
      if (state.searchOpen) {
        if (state.settingsOpen) setSettingsOpen(false);
        searchInputEl.focus();
        searchInputEl.select();
      } else if (state.searchQuery) {
        state.searchQuery = "";
        searchInputEl.value = "";
        searchClearEl.classList.remove("is-visible");
        renderList();
      }
      ensurePanelInViewport();
    }
    function setSettingsOpen(open) {
      state.settingsOpen = Boolean(open);
      settingsWrapEl.classList.toggle("is-open", state.settingsOpen);
      settingsBtnEl.classList.toggle("is-active", state.settingsOpen);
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
    function syncSettingsUI(trees) {
      defaultTabSelectEl.value = state.defaultConfig.tab || DEFAULT_LAST;
      defaultGroupLabelEl.textContent = `${TAB_LABELS[state.activeTab] || "\u5F53\u524D"}\u9ED8\u8BA4\u9875`;
      const folders = Array.isArray(trees) ? trees.filter((x) => x.type === "folder") : [];
      const ungrouped = Array.isArray(trees) ? trees.filter((x) => x.type === "script") : [];
      defaultGroupSelectEl.innerHTML = "";
      const addOption = (value, text) => {
        const opt = parentDoc.createElement("option");
        opt.value = value;
        opt.textContent = text;
        defaultGroupSelectEl.appendChild(opt);
      };
      addOption(DEFAULT_LAST, "\u8BB0\u4F4F\u4E0A\u6B21");
      addOption(GROUP_ALL, "\u5168\u90E8");
      folders.forEach((f) => {
        addOption(f.id, `\u5206\u7EC4\uFF1A${f.name || "\u672A\u547D\u540D\u5206\u7EC4"}`);
      });
      if (ungrouped.length > 0) {
        addOption(GROUP_UNGROUPED, "\u672A\u5206\u7EC4");
      }
      const savedPref = state.defaultConfig.groups[state.activeTab] || DEFAULT_LAST;
      const hasOption = Array.from(defaultGroupSelectEl.options).some(
        (opt) => opt.value === savedPref
      );
      defaultGroupSelectEl.value = hasOption ? savedPref : DEFAULT_LAST;
    }
    function readTrees(tabType) {
      if (!apiGetScriptTrees) {
        return {
          error: "\u672A\u68C0\u6D4B\u5230 getScriptTrees \u63A5\u53E3\uFF0C\u8BF7\u786E\u8BA4\u9152\u9986\u52A9\u624B\u5DF2\u66F4\u65B0\u5230\u652F\u6301\u811A\u672C\u6811 API \u7684\u7248\u672C\u3002",
          trees: []
        };
      }
      try {
        const trees = apiGetScriptTrees({ type: tabType });
        return { error: null, trees: Array.isArray(trees) ? trees : [] };
      } catch {
        if (tabType === "character") {
          return { error: "\u5F53\u524D\u672A\u6253\u5F00\u89D2\u8272\u5361\uFF0C\u6682\u65E0\u89D2\u8272\u811A\u672C\u3002", trees: [] };
        }
        if (tabType === "preset") {
          return { error: "\u5F53\u524D\u9884\u8BBE\u6682\u65E0\u811A\u672C\u6216\u672A\u52A0\u8F7D\u9884\u8BBE\u3002", trees: [] };
        }
        return { error: "\u65E0\u6CD5\u8BFB\u53D6\u811A\u672C\u5217\u8868\uFF0C\u8BF7\u7A0D\u540E\u5237\u65B0\u91CD\u8BD5\u3002", trees: [] };
      }
    }
    function resolveActiveGroup(trees) {
      const folders = trees.filter((x) => x.type === "folder");
      const ungrouped = trees.filter((x) => x.type === "script");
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
      return GROUP_ALL;
    }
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
    function createSwitch(checked, name, titleOn, titleOff, onChange) {
      const button = parentDoc.createElement("i");
      button.setAttribute("role", "switch");
      button.setAttribute("aria-label", name);
      button.tabIndex = 0;
      function render(enabled) {
        button.setAttribute("aria-checked", String(enabled));
        button.title = enabled ? titleOn : titleOff;
        button.className = "fa-solid interactable thq-switch " + (enabled ? "fa-toggle-on" : "fa-toggle-off");
      }
      render(checked);
      button.addEventListener("click", async () => {
        const next = button.getAttribute("aria-checked") !== "true";
        render(next);
        await onChange(next);
      }, { signal });
      button.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          button.click();
        }
      }, { signal });
      return button;
    }
    function createScriptRow(script, options = {}) {
      const {
        folderId = null,
        dragMode = "all",
        isTopItem = false,
        searchKeyword = "",
        groupMeta = null
      } = options;
      const row = parentDoc.createElement("div");
      row.className = isTopItem ? "thq-script-row thq-top-item" : "thq-script-row";
      if (groupMeta && groupMeta.enabled === false) {
        row.classList.add("is-parent-off");
      }
      row.dataset.kind = "script";
      row.dataset.id = script.id;
      row.dataset.folderId = folderId || "";
      const grab = parentDoc.createElement("span");
      grab.className = dragMode === "disabled" ? "thq-grab is-disabled" : "thq-grab";
      grab.title = dragMode === "disabled" ? "\u6E05\u7A7A\u641C\u7D22\u540E\u53EF\u62D6\u52A8\u6392\u5E8F" : "\u6309\u4F4F\u62D6\u52A8\u8C03\u6574\u987A\u5E8F";
      grab.innerHTML = ICONS.grab;
      row.appendChild(grab);
      const displayName = script.name || "\u672A\u547D\u540D\u811A\u672C";
      if (groupMeta) {
        const mainWrap = parentDoc.createElement("div");
        mainWrap.className = "thq-script-main";
        const nameEl = parentDoc.createElement("span");
        nameEl.className = "thq-script-name";
        nameEl.title = displayName;
        appendHighlightedText(nameEl, displayName, searchKeyword);
        const metaEl = parentDoc.createElement("div");
        metaEl.className = "thq-result-meta";
        if (groupMeta.color) {
          const dot = parentDoc.createElement("span");
          dot.className = "thq-folder-dot";
          dot.style.background = groupMeta.color;
          metaEl.appendChild(dot);
        }
        const groupNameSpan = parentDoc.createElement("span");
        const labelText = groupMeta.enabled === false ? `${groupMeta.name}\uFF08\u5206\u7EC4\u5DF2\u5173\uFF09` : groupMeta.name;
        appendHighlightedText(groupNameSpan, labelText, searchKeyword);
        metaEl.appendChild(groupNameSpan);
        mainWrap.appendChild(nameEl);
        mainWrap.appendChild(metaEl);
        row.appendChild(mainWrap);
      } else {
        const nameEl = parentDoc.createElement("span");
        nameEl.className = "thq-script-name";
        nameEl.textContent = displayName;
        nameEl.title = displayName;
        row.appendChild(nameEl);
      }
      if (currentScriptId && script.id === currentScriptId) {
        const badge = parentDoc.createElement("span");
        badge.className = "thq-self-badge";
        badge.textContent = "\u5F53\u524D";
        row.appendChild(badge);
      }
      const sw = createSwitch(
        Boolean(script.enabled),
        displayName,
        "\u70B9\u51FB\u5173\u95ED\u811A\u672C",
        "\u70B9\u51FB\u542F\u7528\u811A\u672C",
        async (nextEnabled) => {
          await toggleScriptEnabled(script.id, folderId, nextEnabled);
        }
      );
      row.appendChild(sw);
      if (dragMode !== "disabled") {
        grab.addEventListener("pointerdown", (e) => {
          startListDrag(e, {
            kind: "script",
            id: script.id,
            sourceFolderId: folderId || null,
            dragMode,
            el: row
          });
        });
      }
      return row;
    }
    function createFolderNode(folder) {
      const wrap = parentDoc.createElement("div");
      const collapsedKey = `${state.activeTab}:${folder.id}`;
      const isCollapsed = state.collapsedFolders.has(collapsedKey);
      wrap.className = `thq-folder thq-top-item${isCollapsed ? " is-collapsed" : ""}${folder.enabled ? "" : " is-disabled"}`;
      wrap.dataset.kind = "folder";
      wrap.dataset.id = folder.id;
      const header = parentDoc.createElement("div");
      header.className = "thq-folder-header";
      const grab = parentDoc.createElement("span");
      grab.className = "thq-grab";
      grab.title = "\u6309\u4F4F\u62D6\u52A8\u8C03\u6574\u5206\u7EC4\u987A\u5E8F";
      grab.innerHTML = ICONS.grab;
      const toggleBtn = parentDoc.createElement("i");
      toggleBtn.setAttribute("role", "button");
      toggleBtn.tabIndex = 0;
      const renderCollapse = (collapsed) => {
        toggleBtn.className = "fa-solid interactable thq-folder-toggle " + (collapsed ? "fa-chevron-down" : "fa-chevron-up");
        toggleBtn.title = collapsed ? "\u5C55\u5F00\u5206\u7EC4" : "\u6298\u53E0\u5206\u7EC4";
        toggleBtn.setAttribute("aria-label", toggleBtn.title);
        toggleBtn.setAttribute("aria-expanded", String(!collapsed));
      };
      renderCollapse(isCollapsed);
      const dot = parentDoc.createElement("span");
      dot.className = "thq-folder-dot";
      if (folder.color) {
        dot.style.background = folder.color;
      }
      const nameEl = parentDoc.createElement("span");
      nameEl.className = "thq-folder-name";
      nameEl.textContent = folder.name || "\u672A\u547D\u540D\u5206\u7EC4";
      nameEl.title = folder.name || "\u672A\u547D\u540D\u5206\u7EC4";
      const sw = createSwitch(
        Boolean(folder.enabled),
        folder.name || "\u672A\u547D\u540D\u5206\u7EC4",
        "\u70B9\u51FB\u5173\u95ED\u6B64\u5206\u7EC4",
        "\u70B9\u51FB\u542F\u7528\u6B64\u5206\u7EC4",
        async (nextEnabled) => {
          wrap.classList.toggle("is-disabled", !nextEnabled);
          await toggleFolderEnabled(folder.id, nextEnabled);
        }
      );
      header.appendChild(grab);
      header.appendChild(toggleBtn);
      header.appendChild(dot);
      header.appendChild(nameEl);
      header.appendChild(sw);
      const childrenEl = parentDoc.createElement("div");
      childrenEl.className = "thq-folder-children";
      childrenEl.dataset.folderId = folder.id;
      const scripts = Array.isArray(folder.scripts) ? folder.scripts : [];
      if (scripts.length === 0) {
        const emptyHint = parentDoc.createElement("div");
        emptyHint.className = "thq-folder-empty";
        emptyHint.textContent = "\u7A7A\u5206\u7EC4\uFF08\u53EF\u5C06\u811A\u672C\u62D6\u5165\uFF09";
        childrenEl.appendChild(emptyHint);
      } else {
        scripts.forEach((sc) => {
          childrenEl.appendChild(
            createScriptRow(sc, {
              folderId: folder.id,
              dragMode: "all",
              isTopItem: false
            })
          );
        });
      }
      wrap.appendChild(header);
      wrap.appendChild(childrenEl);
      const handleCollapse = () => {
        const nowCollapsed = wrap.classList.toggle("is-collapsed");
        renderCollapse(nowCollapsed);
        if (nowCollapsed) {
          state.collapsedFolders.add(collapsedKey);
        } else {
          state.collapsedFolders.delete(collapsedKey);
        }
        saveJSON(STORAGE_KEYS.collapsed, Array.from(state.collapsedFolders));
      };
      toggleBtn.addEventListener("click", handleCollapse);
      toggleBtn.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleCollapse();
        }
      }, { signal });
      nameEl.addEventListener("click", handleCollapse);
      grab.addEventListener("pointerdown", (e) => {
        startListDrag(e, {
          kind: "folder",
          id: folder.id,
          sourceFolderId: null,
          dragMode: "all",
          el: wrap
        });
      });
      return wrap;
    }
    function renderGroupTabs(trees, activeGroup, isSearching) {
      const prevScrollLeft = groupTabsEl.scrollLeft;
      groupTabsEl.innerHTML = "";
      const folders = trees.filter((x) => x.type === "folder");
      const ungrouped = trees.filter((x) => x.type === "script");
      if (isSearching || folders.length === 0) {
        groupTabsEl.classList.add("is-hidden");
        return;
      }
      groupTabsEl.classList.remove("is-hidden");
      const pinnedGroup = state.defaultConfig.groups[state.activeTab] || DEFAULT_LAST;
      const addGroupTab = ({ id, label, count, color, folderOff }) => {
        const isDefault = pinnedGroup === id;
        const btn = parentDoc.createElement("button");
        btn.type = "button";
        btn.className = `menu_button thq-group-tab${activeGroup === id ? " is-active" : ""}${folderOff ? " is-folder-off" : ""}`;
        btn.title = `${label}${folderOff ? "\uFF08\u5206\u7EC4\u5DF2\u5173\u95ED\uFF09" : ""}${isDefault ? " \xB7 \u9ED8\u8BA4\u6253\u5F00\u9875" : ""}\uFF08\u53F3\u952E\u8BBE\u4E3A\u9ED8\u8BA4\u6253\u5F00\u9875\uFF09`;
        if (color) {
          const dot = parentDoc.createElement("span");
          dot.className = "thq-folder-dot";
          dot.style.background = activeGroup === id ? "#ffffff" : color;
          btn.appendChild(dot);
        }
        const textSpan = parentDoc.createElement("span");
        textSpan.textContent = label;
        btn.appendChild(textSpan);
        if (typeof count === "number") {
          const countSpan = parentDoc.createElement("span");
          countSpan.className = "thq-group-tab-count";
          countSpan.textContent = String(count);
          btn.appendChild(countSpan);
        }
        if (isDefault) {
          const pinSpan = parentDoc.createElement("span");
          pinSpan.className = "thq-group-tab-pin";
          pinSpan.innerHTML = ICONS.pin;
          btn.appendChild(pinSpan);
        }
        btn.addEventListener("click", () => setActiveGroup(id));
        btn.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          if (state.defaultConfig.groups[state.activeTab] === id) {
            state.defaultConfig.groups[state.activeTab] = DEFAULT_LAST;
            saveDefaultConfig();
            showToast(`\u5DF2\u53D6\u6D88\u300C${label}\u300D\u9ED8\u8BA4\u9875\uFF0C\u6539\u4E3A\u8BB0\u4F4F\u4E0A\u6B21`, "info");
          } else {
            state.defaultConfig.groups[state.activeTab] = id;
            saveDefaultConfig();
            showToast(`\u5DF2\u5C06\u300C${label}\u300D\u8BBE\u4E3A${TAB_LABELS[state.activeTab]}\u9ED8\u8BA4\u6253\u5F00\u9875`, "info");
          }
          renderList();
        });
        groupTabsEl.appendChild(btn);
      };
      addGroupTab({
        id: GROUP_ALL,
        label: "\u5168\u90E8",
        count: null,
        color: null,
        folderOff: false
      });
      folders.forEach((folder) => {
        const count = Array.isArray(folder.scripts) ? folder.scripts.length : 0;
        addGroupTab({
          id: folder.id,
          label: folder.name || "\u672A\u547D\u540D\u5206\u7EC4",
          count,
          color: folder.color || "#5b8def",
          folderOff: !folder.enabled
        });
      });
      if (ungrouped.length > 0) {
        addGroupTab({
          id: GROUP_UNGROUPED,
          label: "\u672A\u5206\u7EC4",
          count: ungrouped.length,
          color: null,
          folderOff: false
        });
      }
      groupTabsEl.scrollLeft = prevScrollLeft;
    }
    function renderSearchResults(trees, rawKeyword) {
      const keyword = rawKeyword.trim();
      const lower = keyword.toLowerCase();
      const matches = [];
      trees.forEach((item) => {
        if (item.type === "folder") {
          const folderName = item.name || "\u672A\u547D\u540D\u5206\u7EC4";
          const folderMatched = folderName.toLowerCase().includes(lower);
          const scripts = Array.isArray(item.scripts) ? item.scripts : [];
          scripts.forEach((sc) => {
            const scriptName = sc.name || "\u672A\u547D\u540D\u811A\u672C";
            if (folderMatched || scriptName.toLowerCase().includes(lower)) {
              matches.push({
                script: sc,
                folderId: item.id,
                groupMeta: {
                  name: folderName,
                  color: item.color || "#5b8def",
                  enabled: Boolean(item.enabled)
                }
              });
            }
          });
        } else if (item.type === "script") {
          const scriptName = item.name || "\u672A\u547D\u540D\u811A\u672C";
          if (scriptName.toLowerCase().includes(lower) || "\u672A\u5206\u7EC4".includes(lower)) {
            matches.push({
              script: item,
              folderId: null,
              groupMeta: {
                name: "\u672A\u5206\u7EC4",
                color: null,
                enabled: true
              }
            });
          }
        }
      });
      if (matches.length === 0) {
        const empty = parentDoc.createElement("div");
        empty.className = "thq-empty";
        empty.textContent = `\u672A\u627E\u5230\u5305\u542B\u300C${keyword}\u300D\u7684\u811A\u672C`;
        bodyEl.appendChild(empty);
        return;
      }
      const statusEl = parentDoc.createElement("div");
      statusEl.className = "thq-search-status";
      statusEl.textContent = `\u5171\u627E\u5230 ${matches.length} \u4E2A\u811A\u672C\uFF08\u6240\u6709\u5206\u7EC4\uFF09`;
      bodyEl.appendChild(statusEl);
      const listEl = parentDoc.createElement("div");
      listEl.className = "thq-top-list";
      matches.forEach(({ script, folderId, groupMeta }) => {
        listEl.appendChild(
          createScriptRow(script, {
            folderId,
            dragMode: "disabled",
            isTopItem: false,
            searchKeyword: keyword,
            groupMeta
          })
        );
      });
      bodyEl.appendChild(listEl);
    }
    function renderSingleFolderView(folder) {
      const scripts = Array.isArray(folder.scripts) ? folder.scripts : [];
      const enabledCount = scripts.filter((s) => s.enabled).length;
      const bar = parentDoc.createElement("div");
      bar.className = "thq-active-folder-bar";
      const dot = parentDoc.createElement("span");
      dot.className = "thq-folder-dot";
      if (folder.color) dot.style.background = folder.color;
      const title = parentDoc.createElement("span");
      title.className = "thq-active-folder-title";
      title.textContent = folder.name || "\u672A\u547D\u540D\u5206\u7EC4";
      title.title = folder.name || "\u672A\u547D\u540D\u5206\u7EC4";
      const stat = parentDoc.createElement("span");
      stat.className = "thq-active-folder-stat";
      stat.textContent = `${enabledCount}/${scripts.length}`;
      const listEl = parentDoc.createElement("div");
      listEl.className = `thq-folder-script-list${folder.enabled ? "" : " is-disabled"}`;
      listEl.dataset.folderId = folder.id;
      const sw = createSwitch(
        Boolean(folder.enabled),
        folder.name || "\u672A\u547D\u540D\u5206\u7EC4",
        "\u70B9\u51FB\u5173\u95ED\u6B64\u5206\u7EC4",
        "\u70B9\u51FB\u542F\u7528\u6B64\u5206\u7EC4",
        async (nextEnabled) => {
          listEl.classList.toggle("is-disabled", !nextEnabled);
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
        const empty = parentDoc.createElement("div");
        empty.className = "thq-empty";
        empty.textContent = "\u6B64\u5206\u7EC4\u6682\u65E0\u811A\u672C";
        bodyEl.appendChild(empty);
        return;
      }
      scripts.forEach((sc) => {
        listEl.appendChild(
          createScriptRow(sc, {
            folderId: folder.id,
            dragMode: "single-folder",
            isTopItem: false
          })
        );
      });
      bodyEl.appendChild(listEl);
    }
    function renderUngroupedView(trees) {
      const scripts = trees.filter((x) => x.type === "script");
      if (scripts.length === 0) {
        const empty = parentDoc.createElement("div");
        empty.className = "thq-empty";
        empty.textContent = "\u5F53\u524D\u6CA1\u6709\u672A\u5206\u7EC4\u811A\u672C";
        bodyEl.appendChild(empty);
        return;
      }
      const listEl = parentDoc.createElement("div");
      listEl.className = "thq-top-list thq-ungrouped-list";
      scripts.forEach((sc) => {
        listEl.appendChild(
          createScriptRow(sc, {
            folderId: null,
            dragMode: "ungrouped",
            isTopItem: true
          })
        );
      });
      bodyEl.appendChild(listEl);
    }
    function renderAllTreeView(trees) {
      const topList = parentDoc.createElement("div");
      topList.className = "thq-top-list";
      trees.forEach((item) => {
        if (item.type === "folder") {
          topList.appendChild(createFolderNode(item));
        } else if (item.type === "script") {
          topList.appendChild(
            createScriptRow(item, {
              folderId: null,
              dragMode: "all",
              isTopItem: true
            })
          );
        }
      });
      bodyEl.appendChild(topList);
    }
    function renderList() {
      if (state.destroyed) return;
      updateTabUI();
      const prevScrollTop = bodyEl.scrollTop;
      const { error, trees } = readTrees(state.activeTab);
      const isSearching = state.searchOpen && state.searchQuery.trim().length > 0;
      if (state.settingsOpen) {
        syncSettingsUI(trees);
      }
      bodyEl.innerHTML = "";
      if (error) {
        groupTabsEl.classList.add("is-hidden");
        const empty = parentDoc.createElement("div");
        empty.className = "thq-empty";
        empty.textContent = error;
        bodyEl.appendChild(empty);
        ensurePanelInViewport();
        return;
      }
      if (trees.length === 0) {
        groupTabsEl.classList.add("is-hidden");
        const empty = parentDoc.createElement("div");
        empty.className = "thq-empty";
        empty.textContent = "\u5F53\u524D\u811A\u672C\u5E93\u4E3A\u7A7A";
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
        const folder = trees.find((x) => x.type === "folder" && x.id === activeGroup);
        if (folder) {
          renderSingleFolderView(folder);
        } else {
          renderAllTreeView(trees);
        }
      }
      bodyEl.scrollTop = prevScrollTop;
      ensurePanelInViewport();
    }
    async function toggleScriptEnabled(scriptId, folderId, nextEnabled) {
      if (!apiUpdateScriptTreesWith) {
        showToast("\u7F3A\u5C11 updateScriptTreesWith \u63A5\u53E3\uFF0C\u65E0\u6CD5\u4FDD\u5B58\u72B6\u6001");
        renderList();
        return;
      }
      try {
        await apiUpdateScriptTreesWith(
          (trees) => {
            if (folderId) {
              const folder = trees.find((x) => x.type === "folder" && x.id === folderId);
              const target = folder && Array.isArray(folder.scripts) ? folder.scripts.find((s) => s.id === scriptId) : null;
              if (target) target.enabled = nextEnabled;
            } else {
              const target = trees.find((x) => x.type === "script" && x.id === scriptId);
              if (target) target.enabled = nextEnabled;
            }
            return trees;
          },
          { type: state.activeTab }
        );
        if (!state.searchQuery.trim() && state.activeGroups[state.activeTab] !== GROUP_ALL) {
          const statEl = bodyEl.querySelector(".thq-active-folder-stat");
          if (statEl && folderId) {
            const { trees } = readTrees(state.activeTab);
            const folder = trees.find((x) => x.type === "folder" && x.id === folderId);
            if (folder && Array.isArray(folder.scripts)) {
              const onCount = folder.scripts.filter((s) => s.enabled).length;
              statEl.textContent = `${onCount}/${folder.scripts.length}`;
            }
          }
        }
      } catch (err) {
        console.error("[TH Quick Menu] \u5207\u6362\u811A\u672C\u72B6\u6001\u5931\u8D25:", err);
        showToast("\u4FDD\u5B58\u811A\u672C\u5F00\u5173\u5931\u8D25\uFF0C\u5DF2\u6062\u590D\u539F\u72B6\u6001");
        renderList();
      }
    }
    async function toggleFolderEnabled(folderId, nextEnabled) {
      if (!apiUpdateScriptTreesWith) {
        showToast("\u7F3A\u5C11 updateScriptTreesWith \u63A5\u53E3\uFF0C\u65E0\u6CD5\u4FDD\u5B58\u72B6\u6001");
        renderList();
        return;
      }
      try {
        await apiUpdateScriptTreesWith(
          (trees) => {
            const folder = trees.find((x) => x.type === "folder" && x.id === folderId);
            if (folder) folder.enabled = nextEnabled;
            return trees;
          },
          { type: state.activeTab }
        );
      } catch (err) {
        console.error("[TH Quick Menu] \u5207\u6362\u5206\u7EC4\u72B6\u6001\u5931\u8D25:", err);
        showToast("\u4FDD\u5B58\u5206\u7EC4\u5F00\u5173\u5931\u8D25\uFF0C\u5DF2\u6062\u590D\u539F\u72B6\u6001");
        renderList();
      }
    }
    function clampIndex(value, min, max) {
      return Math.min(Math.max(value, min), Math.max(min, max));
    }
    async function commitMove(dragInfo, targetFolderId, targetIndex) {
      if (!apiUpdateScriptTreesWith) {
        showToast("\u7F3A\u5C11 updateScriptTreesWith \u63A5\u53E3\uFF0C\u65E0\u6CD5\u4FDD\u5B58\u987A\u5E8F");
        renderList();
        return;
      }
      try {
        await apiUpdateScriptTreesWith(
          (trees) => {
            let movedItem = null;
            if (dragInfo.sourceFolderId) {
              const srcFolder = trees.find(
                (x) => x.type === "folder" && x.id === dragInfo.sourceFolderId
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
            if (dragInfo.dragMode === "ungrouped") {
              const remainingScripts = trees.filter((x) => x.type === "script");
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
            } else if (dragInfo.kind === "folder" || !targetFolderId) {
              const safeIdx = clampIndex(targetIndex, 0, trees.length);
              trees.splice(safeIdx, 0, movedItem);
            } else {
              const dstFolder = trees.find(
                (x) => x.type === "folder" && x.id === targetFolderId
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
        console.error("[TH Quick Menu] \u4FDD\u5B58\u6392\u5E8F\u5931\u8D25:", err);
        showToast("\u4FDD\u5B58\u987A\u5E8F\u5931\u8D25\uFF0C\u5DF2\u6062\u590D\u539F\u5217\u8868");
      } finally {
        renderList();
      }
    }
    function startListDrag(startEvent, dragInfo) {
      if (startEvent.button !== 0 && startEvent.pointerType === "mouse") return;
      startEvent.preventDefault();
      startEvent.stopPropagation();
      const draggedEl = dragInfo.el;
      const origParent = draggedEl.parentElement;
      if (!origParent) return;
      const topList = dragInfo.dragMode === "all" ? bodyEl.querySelector(".thq-top-list") : origParent;
      if (!topList) return;
      const itemSelector = (container) => container.classList.contains("thq-top-list") ? ":scope > .thq-top-item" : ":scope > .thq-script-row";
      const origSiblings = Array.from(origParent.querySelectorAll(itemSelector(origParent)));
      const sourceIndex = origSiblings.indexOf(draggedEl);
      const rect = draggedEl.getBoundingClientRect();
      const offsetY = startEvent.clientY - rect.top;
      const placeholder = parentDoc.createElement("div");
      placeholder.className = "thq-placeholder";
      placeholder.style.height = `${Math.max(36, Math.round(rect.height))}px`;
      const ghost = parentDoc.createElement("div");
      ghost.className = "thq-drag-ghost";
      ghost.style.width = `${Math.round(rect.width)}px`;
      ghost.style.left = `${Math.round(rect.left)}px`;
      ghost.style.top = `${Math.round(rect.top)}px`;
      ghost.appendChild(draggedEl.cloneNode(true));
      rootEl.appendChild(ghost);
      origParent.insertBefore(placeholder, draggedEl);
      draggedEl.style.display = "none";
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
        if (dragInfo.dragMode === "all" && dragInfo.kind === "script") {
          const openFolderBodies = Array.from(
            topList.querySelectorAll(".thq-folder:not(.is-collapsed) > .thq-folder-children")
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
      let dragFinished = false;
      const cleanupDrag = async (cancelled) => {
        if (dragFinished) return;
        dragFinished = true;
        parentWin.removeEventListener("pointermove", onMove, { passive: false });
        parentWin.removeEventListener("pointerup", onUp);
        parentWin.removeEventListener("pointercancel", onCancel);
        signal.removeEventListener("abort", onAbort);
        if (activeDragCleanup === onAbort) activeDragCleanup = null;
        const finalContainer = placeholder.parentElement;
        let targetFolderId = dragInfo.sourceFolderId;
        let targetIndex = sourceIndex;
        if (!cancelled && finalContainer) {
          if (finalContainer.classList.contains("thq-folder-children") || finalContainer.classList.contains("thq-folder-script-list")) {
            targetFolderId = finalContainer.dataset.folderId || null;
          } else {
            targetFolderId = null;
          }
          let countBefore = 0;
          for (const child of Array.from(finalContainer.children)) {
            if (child === placeholder) break;
            if (child === draggedEl) continue;
            if (child.classList.contains("thq-top-item") || child.classList.contains("thq-script-row")) {
              countBefore++;
            }
          }
          targetIndex = countBefore;
        }
        ghost.remove();
        placeholder.remove();
        draggedEl.style.display = "";
        const unchanged = cancelled || targetFolderId === dragInfo.sourceFolderId && targetIndex === sourceIndex;
        if (!unchanged) {
          await commitMove(dragInfo, targetFolderId, targetIndex);
        }
      };
      const onUp = () => cleanupDrag(false), onCancel = () => cleanupDrag(true);
      const onAbort = () => {
        void cleanupDrag(true);
      };
      activeDragCleanup = onAbort;
      signal.addEventListener("abort", onAbort, { once: true });
      parentWin.addEventListener("pointermove", onMove, { passive: false });
      parentWin.addEventListener("pointerup", onUp);
      parentWin.addEventListener("pointercancel", onCancel);
    }
    function updateSearch(val) {
      state.searchQuery = val;
      searchClearEl.classList.toggle("is-visible", val.length > 0);
      renderList();
    }
    searchBtnEl.addEventListener("click", () => {
      setSearchOpen(!state.searchOpen);
    });
    searchInputEl.addEventListener("input", (e) => {
      updateSearch(e.target.value);
    });
    searchInputEl.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (searchInputEl.value) {
          searchInputEl.value = "";
          updateSearch("");
        } else {
          setSearchOpen(false);
        }
      }
    });
    searchClearEl.addEventListener("click", () => {
      searchInputEl.value = "";
      updateSearch("");
      searchInputEl.focus();
    });
    settingsBtnEl.addEventListener("click", () => {
      setSettingsOpen(!state.settingsOpen);
    });
    defaultTabSelectEl.addEventListener("change", () => {
      state.defaultConfig.tab = defaultTabSelectEl.value;
      saveDefaultConfig();
      const label = state.defaultConfig.tab === DEFAULT_LAST ? "\u8BB0\u4F4F\u4E0A\u6B21" : TAB_LABELS[state.defaultConfig.tab];
      showToast(`\u6253\u5F00\u83DC\u5355\u9ED8\u8BA4\u5E93\u5DF2\u8BBE\u4E3A\uFF1A${label}`, "info");
    });
    defaultGroupSelectEl.addEventListener("change", () => {
      const val = defaultGroupSelectEl.value;
      state.defaultConfig.groups[state.activeTab] = val;
      saveDefaultConfig();
      if (val !== DEFAULT_LAST) {
        state.activeGroups[state.activeTab] = val;
        saveJSON(STORAGE_KEYS.activeGroups, state.activeGroups);
      }
      const text = defaultGroupSelectEl.options[defaultGroupSelectEl.selectedIndex]?.textContent || val;
      showToast(`${TAB_LABELS[state.activeTab]}\u9ED8\u8BA4\u9875\u5DF2\u8BBE\u4E3A\uFF1A${text}`, "info");
      renderList();
    });
    rootEl.querySelector(".thq-btn-pin-current").addEventListener("click", () => {
      const { trees } = readTrees(state.activeTab);
      const currentGroup = resolveActiveGroup(trees);
      state.defaultConfig.tab = state.activeTab;
      state.defaultConfig.groups[state.activeTab] = currentGroup;
      saveDefaultConfig();
      syncSettingsUI(trees);
      setSettingsOpen(false);
      renderList();
      let groupLabel = "\u5168\u90E8";
      if (currentGroup === GROUP_UNGROUPED) {
        groupLabel = "\u672A\u5206\u7EC4";
      } else if (currentGroup !== GROUP_ALL) {
        const f = trees.find((x) => x.type === "folder" && x.id === currentGroup);
        groupLabel = f ? f.name || "\u672A\u547D\u540D\u5206\u7EC4" : "\u5F53\u524D\u5206\u7EC4";
      }
      showToast(`\u5DF2\u8BBE\u9ED8\u8BA4\u6253\u5F00\uFF1A${TAB_LABELS[state.activeTab]} \u2192 ${groupLabel}`, "info");
    });
    rootEl.querySelector(".thq-btn-reset-default").addEventListener("click", () => {
      state.defaultConfig.tab = DEFAULT_LAST;
      state.defaultConfig.groups[state.activeTab] = DEFAULT_LAST;
      saveDefaultConfig();
      const { trees } = readTrees(state.activeTab);
      syncSettingsUI(trees);
      renderList();
      showToast("\u5DF2\u6062\u590D\u4E3A\u8BB0\u4F4F\u4E0A\u6B21\u6D4F\u89C8\u4F4D\u7F6E", "info");
    });
    groupTabsEl.addEventListener(
      "wheel",
      (e) => {
        if (groupTabsEl.scrollWidth > groupTabsEl.clientWidth && Math.abs(e.deltaY) > 0) {
          e.preventDefault();
          groupTabsEl.scrollLeft += e.deltaY;
        }
      },
      { passive: false }
    );
    jumpBtnEl.addEventListener("click", () => {
      try {
        onJump?.();
      } catch (error) {
        showToast(error?.message || "\u65E0\u6CD5\u8DF3\u8F6C\u5230\u9152\u9986\u52A9\u624B\u3002");
      }
    });
    refreshBtnEl.addEventListener("click", () => renderList());
    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.dataset.tab;
        saveJSON(STORAGE_KEYS.activeTab, state.activeTab);
        applyDefaultGroupForTab(state.activeTab);
        bodyEl.scrollTop = 0;
        renderList();
      });
    });
    function destroy() {
      if (state.destroyed) return false;
      state.destroyed = true;
      if (toastTimer) parentWin.clearTimeout(toastTimer);
      toastTimer = null;
      activeDragCleanup?.();
      activeDragCleanup = null;
      rootEl.remove();
      styleEl.remove();
      signal.removeEventListener("abort", destroy);
      return true;
    }
    function refresh() {
      if (state.destroyed) return false;
      renderList();
      return true;
    }
    signal.addEventListener("abort", destroy, { once: true });
    renderList();
    return Object.freeze({ refresh, destroy });
  }

  // runtime/features/session-shortcuts/index.js
  function createSessionShortcutsModule(context) {
    if (context?.apiVersion !== 3) throw new Error("Session Shortcuts requires Core API v3.");
    const host = context.services.get("host");
    const WIN = host?.hostWindow, DOC = host?.hostDocument, signal = context.signal;
    const nav = context.services.get("native-navigation");
    const quickView = context.services.get("quick-ui");
    if (!host?.getLegacyStorageItem || !host?.setLegacyStorageItem || !WIN || !DOC || !signal || signal.aborted || !nav?.openPanel || !nav?.openCharacterWorldBook || !nav?.getCharacterWorldBookInfo || !quickView?.makePanel || !quickView?.isCurrentPanel || !quickView?.closePanel || !quickView?.destroy) {
      throw new Error("Session Shortcuts is missing a required Core API v3 service.");
    }
    const performanceSampler = WIN?.__TLE_PERFORMANCE_SAMPLER_V1__ || null;
    const VERSION = "1.0.10", CONFIG_KEY = "tle.sessionShortcuts.config.v2";
    const LEGACY_KEY = "tle.chatTools.doubleClickTarget.v1", CONFIG_EVENT = "tle-session-shortcuts-config-change";
    const TARGETS = [
      { id: "tavern-helper", label: "\u9152\u9986\u52A9\u624B \xB7 \u811A\u672C\u7BA1\u7406", icon: "fa-toolbox" },
      { id: "tavern-helper-menu", label: "\u9152\u9986\u52A9\u624B\u5FEB\u6377\u64CD\u4F5C\u83DC\u5355", icon: "fa-list-check" },
      { id: "regex", label: "\u539F\u751F\u6B63\u5219", icon: "fa-table-list" },
      { id: "character-worldbook", label: "\u89D2\u8272\u7ED1\u5B9A\u4E16\u754C\u4E66", icon: "fa-book-tanakh" }
    ];
    const TARGET_IDS = new Set(TARGETS.map((x) => x.id)), MODES = /* @__PURE__ */ new Set(["off", "direct", "swipe", "double"]);
    const NATIVE_TARGET_PATTERN = /^native:(?:drawer|icon):[A-Za-z0-9][A-Za-z0-9_.:-]*$/;
    function isTargetId(value) {
      const id = String(value || "");
      return TARGET_IDS.has(id) || NATIVE_TARGET_PATTERN.test(id);
    }
    function nativeTargetKey(drawer, icon) {
      if (drawer?.id) return "native:drawer:" + drawer.id;
      if (icon?.id) return "native:icon:" + icon.id;
      return "";
    }
    const DRAWER_LABELS = {
      "left-nav-panel": "AI\u54CD\u5E94\u914D\u7F6E",
      "sys-settings-panel": "API\u8FDE\u63A5\u914D\u7F6E",
      rm_api_block: "API\u8FDE\u63A5\u914D\u7F6E",
      API: "API\u8FDE\u63A5\u914D\u7F6E",
      AdvancedFormatting: "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E",
      WorldInfo: "\u4E16\u754C\u4E66",
      "user-settings-block": "\u7528\u6237\u8BBE\u7F6E",
      Backgrounds: "\u80CC\u666F",
      "bg-menu": "\u80CC\u666F",
      rm_extensions_block: "\u6269\u5C55\u7A0B\u5E8F",
      extensions_settings: "\u6269\u5C55\u7A0B\u5E8F",
      PersonaManagement: "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406",
      "right-nav-panel": "\u89D2\u8272\u7BA1\u7406"
    };
    const DRAWER_BUTTON_LABELS = {
      "ai-config-button": "AI\u54CD\u5E94\u914D\u7F6E",
      leftNavDrawer: "AI\u54CD\u5E94\u914D\u7F6E",
      "sys-settings-button": "API\u8FDE\u63A5\u914D\u7F6E",
      "api-config-button": "API\u8FDE\u63A5\u914D\u7F6E",
      "advanced-formatting-button": "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E",
      "WI-SP-button": "\u4E16\u754C\u4E66",
      "world-info-button": "\u4E16\u754C\u4E66",
      "user-settings-button": "\u7528\u6237\u8BBE\u7F6E",
      "backgrounds-button": "\u80CC\u666F",
      "extensions-settings-button": "\u6269\u5C55\u7A0B\u5E8F",
      "persona-management-button": "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406",
      "persona-drawer": "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406",
      rightNavHolder: "\u89D2\u8272\u7BA1\u7406",
      "character-management-button": "\u89D2\u8272\u7BA1\u7406",
      "tle-organizer-entry": "\u6574\u7406\u4FA0"
    };
    const DRAWER_LABEL_ALIASES = /* @__PURE__ */ new Map([
      ["ai response configuration", "AI\u54CD\u5E94\u914D\u7F6E"],
      ["ai \u54CD\u5E94\u914D\u7F6E", "AI\u54CD\u5E94\u914D\u7F6E"],
      ["\u9884\u8BBE\u7BA1\u7406", "AI\u54CD\u5E94\u914D\u7F6E"],
      ["api connections", "API\u8FDE\u63A5\u914D\u7F6E"],
      ["api connection configuration", "API\u8FDE\u63A5\u914D\u7F6E"],
      ["api configuration", "API\u8FDE\u63A5\u914D\u7F6E"],
      ["api \u914D\u7F6E", "API\u8FDE\u63A5\u914D\u7F6E"],
      ["api \u8FDE\u63A5\u914D\u7F6E", "API\u8FDE\u63A5\u914D\u7F6E"],
      ["advanced formatting", "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E"],
      ["\u9AD8\u7EA7\u683C\u5F0F\u5316", "\u9AD8\u7EA7\u683C\u5F0F\u5316\u8BBE\u7F6E"],
      ["world info", "\u4E16\u754C\u4E66"],
      ["world lore", "\u4E16\u754C\u4E66"],
      ["world book", "\u4E16\u754C\u4E66"],
      ["\u4E16\u754C/\u77E5\u8BC6\u4E66", "\u4E16\u754C\u4E66"],
      ["\u4E16\u754C\u4E66\u7BA1\u7406", "\u4E16\u754C\u4E66"],
      ["user settings", "\u7528\u6237\u8BBE\u7F6E"],
      ["background", "\u80CC\u666F"],
      ["backgrounds", "\u80CC\u666F"],
      ["change background image", "\u80CC\u666F"],
      ["\u80CC\u666F\u8BBE\u7F6E", "\u80CC\u666F"],
      ["extension", "\u6269\u5C55\u7A0B\u5E8F"],
      ["extensions", "\u6269\u5C55\u7A0B\u5E8F"],
      ["\u6269\u5C55", "\u6269\u5C55\u7A0B\u5E8F"],
      ["persona management", "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406"],
      ["user persona", "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406"],
      ["user identity management", "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406"],
      ["user \u8EAB\u4EFD\u7BA1\u7406", "\u7528\u6237\u8BBE\u5B9A\u7BA1\u7406"],
      ["character management", "\u89D2\u8272\u7BA1\u7406"]
    ]);
    function normalizeNativeTargetLabel(value) {
      const label = String(value || "").replace(/\s+/g, " ").trim();
      if (!label) return "";
      return DRAWER_LABEL_ALIASES.get(label.toLowerCase()) || label;
    }
    function nativeTargetLabel(drawer, icon, toggle) {
      const navLabel = String(drawer?.querySelector?.(":scope > .tle-v3-drawer-label, :scope > .tle-drawer-label")?.textContent || "").trim();
      if (navLabel) return normalizeNativeTargetLabel(navLabel);
      const panels = [...drawer?.querySelectorAll?.(".drawer-content[id]") || []];
      const known = panels.map((panel) => DRAWER_LABELS[panel.id]).find(Boolean) || DRAWER_BUTTON_LABELS[drawer?.id];
      const title = [toggle, icon, drawer, ...panels].flatMap((element) => [
        element?.getAttribute?.("aria-label"),
        element?.getAttribute?.("title"),
        element?.getAttribute?.("data-i18n")?.replace(/^\[title\]/, "")
      ]).find((value) => String(value || "").trim());
      const normalized = normalizeNativeTargetLabel(title);
      return known || normalized || "\u9152\u9986\u539F\u751F\u9876\u680F\u56FE\u6807";
    }
    function nativeTargetIconClass(icon) {
      const classes = [...icon?.classList || []].filter((name) => name.startsWith("fa-"));
      if (!classes.some((name) => /^fa-(?:solid|regular|brands|light|thin|duotone|sharp)$/.test(name))) classes.unshift("fa-solid");
      if (!classes.some((name) => /^fa-[a-z0-9-]+$/.test(name) && !/^fa-(?:solid|regular|brands|light|thin|duotone|sharp|fw|spin|pulse|flip|rotate)/.test(name))) classes.push("fa-arrow-up-right-from-square");
      if (!classes.includes("fa-fw")) classes.push("fa-fw");
      return classes.join(" ");
    }
    function findNativeTarget(targetId) {
      const match = String(targetId || "").match(/^native:(drawer|icon):(.+)$/);
      if (!match) return null;
      const holder = DOC.getElementById("top-settings-holder");
      if (!holder) return null;
      for (const drawer of [...holder.children]) {
        if (!drawer?.classList?.contains("drawer") || drawer.classList.contains("tle-session-shortcut-drawer")) continue;
        const toggle = [...drawer.children].find((child) => child.classList?.contains("drawer-toggle")) || drawer.querySelector?.(".drawer-toggle");
        const icon = toggle?.querySelector?.(".drawer-icon");
        if (!toggle || !icon) continue;
        const key = match[1] === "drawer" ? drawer.id : icon.id;
        if (key !== match[2]) continue;
        return { id: String(targetId), drawer, toggle, icon, label: nativeTargetLabel(drawer, icon, toggle), iconClass: nativeTargetIconClass(icon), native: true };
      }
      return null;
    }
    function discoverNativeTargets() {
      const holder = DOC.getElementById("top-settings-holder");
      if (!holder) return [];
      const result = [], seen = /* @__PURE__ */ new Set();
      for (const drawer of [...holder.children]) {
        if (!drawer?.classList?.contains("drawer") || drawer.classList.contains("tle-session-shortcut-drawer")) continue;
        const toggle = [...drawer.children].find((child) => child.classList?.contains("drawer-toggle")) || drawer.querySelector?.(".drawer-toggle");
        const icon = toggle?.querySelector?.(".drawer-icon");
        if (!toggle || !icon) continue;
        const id = nativeTargetKey(drawer, icon);
        if (!id || seen.has(id)) continue;
        seen.add(id);
        result.push({ id, label: nativeTargetLabel(drawer, icon, toggle), iconClass: nativeTargetIconClass(icon), native: true });
      }
      return result;
    }
    function getTargetDescriptor(targetId) {
      const fixed = TARGETS.find((item) => item.id === targetId);
      if (fixed) return { id: fixed.id, label: fixed.label, iconClass: "fa-solid fa-fw " + fixed.icon, native: false };
      return findNativeTarget(targetId);
    }
    function populateTargetSelect(select, selected = "") {
      if (!select) return;
      const value = String(selected || "");
      select.replaceChildren();
      const add = (parent, id, label) => {
        const option = DOC.createElement("option");
        option.value = id;
        option.textContent = label;
        parent.appendChild(option);
      };
      add(select, "", "\u4E0D\u4F7F\u7528");
      for (const item of TARGETS) add(select, item.id, item.label);
      const native = discoverNativeTargets();
      if (native.length) {
        const group = DOC.createElement("optgroup");
        group.label = "\u9152\u9986\u539F\u751F\u9876\u680F\u56FE\u6807";
        for (const item of native) add(group, item.id, item.label);
        select.appendChild(group);
      }
      if (value && !Array.from(select.options).some((option) => option.value === value)) {
        const group = DOC.createElement("optgroup");
        group.label = "\u5DF2\u4FDD\u5B58\u4F46\u5F53\u524D\u4E0D\u53EF\u7528";
        add(group, value, "\u539F\u751F\u9876\u680F\u56FE\u6807\uFF08\u5F53\u524D\u4E0D\u53EF\u7528\uFF09");
        group.lastElementChild.disabled = true;
        select.appendChild(group);
      }
      select.value = value;
    }
    const DEFAULT = { enabled: false, desktop: { mode: "direct", targets: ["", "", "", ""] }, mobile: { mode: "double", targets: ["", "", "", ""] } };
    let destroyed = false, activeNavigation = null, activeNavigationController = null, activeNavigationTarget = "", clickTimer = 0, suppressTimer = 0, suppressNextClick = null;
    let settingsRoot = null, rail = null, activeButton = null, activeKey = "";
    let helperMenuPanel = null, helperMenuInstance = null;
    let presentationController = null, buttonObserver = null, bodyObserver = null, nativeTargetObserver = null, lastMobile = isMobile();
    let foldManagerActive = false, foldObserver = null, foldRoot = null, foldContainer = null, foldHolder = null, foldPanelOpen = false, foldTimer = 0, foldPending = null, programmaticFoldDepth = 0;
    function isMobile() {
      try {
        if (WIN.matchMedia) return WIN.matchMedia("(max-width: 1000px)").matches;
      } catch {
      }
      return Number(WIN.innerWidth || 0) <= 1e3;
    }
    function cleanProfile(value, fallback) {
      const raw = value && typeof value === "object" ? value : {}, mode = MODES.has(raw.mode) ? raw.mode : fallback.mode;
      const seen = /* @__PURE__ */ new Set(), targets = ["", "", "", ""], items = Array.isArray(raw.targets) ? raw.targets : [];
      for (let i = 0; i < 4; i++) {
        const item = String(items[i] || "");
        if (isTargetId(item) && !seen.has(item)) {
          targets[i] = item;
          seen.add(item);
        }
      }
      return { mode, targets };
    }
    function normalize(value) {
      const raw = value && typeof value === "object" ? value : {};
      return { enabled: raw.enabled === true, desktop: cleanProfile(raw.desktop, DEFAULT.desktop), mobile: cleanProfile(raw.mobile, DEFAULT.mobile) };
    }
    function loadConfig() {
      try {
        const saved = host.getLegacyStorageItem(CONFIG_KEY);
        if (saved) return normalize(JSON.parse(saved));
      } catch {
      }
      const next = normalize(DEFAULT);
      try {
        const old = host.getLegacyStorageItem(LEGACY_KEY);
        if (old === "tavern-helper" || old === "character-worldbook") {
          next.mobile.mode = "double";
          next.mobile.targets[0] = old;
        } else if (old === "off") next.mobile.mode = "off";
      } catch {
      }
      return next;
    }
    let config = loadConfig();
    function removeLegacyNavigationShortcuts() {
      const holder = DOC.getElementById("top-settings-holder");
      holder?.querySelectorAll?.(":scope > .tle-session-shortcut-drawer").forEach((drawer) => drawer.remove());
    }
    removeLegacyNavigationShortcuts();
    function clearClick() {
      if (clickTimer) WIN.clearTimeout(clickTimer);
      clickTimer = 0;
    }
    function clearSuppression() {
      if (suppressTimer) WIN.clearTimeout(suppressTimer);
      suppressTimer = 0;
      suppressNextClick = null;
    }
    function currentProfile() {
      return config[isMobile() ? "mobile" : "desktop"];
    }
    function requiresEllipsisTrigger() {
      const p = currentProfile();
      return config.enabled && (p.mode === "double" || p.mode === "swipe") && Boolean(getTargetDescriptor(p.targets[0]));
    }
    function renderSettings(root = settingsRoot) {
      if (!root) return;
      const enabled = root.querySelector("[data-shortcuts-enabled]");
      if (enabled) enabled.checked = config.enabled;
      for (const device of ["desktop", "mobile"]) {
        const p = config[device], mode = root.querySelector('[data-shortcuts-mode="' + device + '"]');
        if (mode) mode.value = p.mode;
        const rows = [...root.querySelectorAll('[data-shortcuts-target-row][data-profile="' + device + '"]')];
        rows.forEach((row, i) => {
          const select = row.querySelector("[data-shortcuts-target]");
          if (select) populateTargetSelect(select, p.targets[i] || "");
          row.hidden = p.mode === "off" || p.mode === "double" && i > 0;
        });
        const swipeHelp = root.querySelector('[data-shortcuts-swipe-help="' + device + '"]');
        if (swipeHelp) swipeHelp.hidden = p.mode !== "swipe";
      }
      const hint = root.querySelector("[data-shortcuts-hint]");
      const selected = [...config.desktop.targets, ...config.mobile.targets].filter(Boolean);
      const missingNative = selected.some((id) => NATIVE_TARGET_PATTERN.test(id) && !findNativeTarget(id));
      if (hint) hint.textContent = !config.enabled ? "\u914D\u7F6E\u4F1A\u4FDD\u7559\uFF1B\u5F00\u542F\u603B\u5F00\u5173\u540E\uFF0C\u624D\u4F1A\u5728\u5BF9\u5E94\u8BBE\u5907\u5E94\u7528\u8BBE\u7F6E\u3002" : missingNative ? "\u67D0\u4E2A\u5DF2\u4FDD\u5B58\u7684\u9152\u9986\u539F\u751F\u9876\u680F\u56FE\u6807\u5F53\u524D\u4E0D\u53EF\u7528\uFF1B\u8BF7\u91CD\u65B0\u9009\u62E9\u4ECD\u5B58\u5728\u7684\u56FE\u6807\u3002" : !selected.length ? "\u5C1A\u672A\u9009\u62E9\u5FEB\u6377\u76EE\u6807\u3002\u8BF7\u9009\u62E9\u81F3\u5C11\u4E00\u4E2A\u76EE\u6807\u540E\uFF0C\u5FEB\u6377\u5165\u53E3\u624D\u4F1A\u663E\u793A\u6216\u54CD\u5E94\u3002" : "\u6BCF\u53F0\u8BBE\u5907\u6700\u591A\u56DB\u4E2A\u5FEB\u6377\u5165\u53E3\uFF1B\u53CC\u51FB\u6A21\u5F0F\u4EC5\u4F7F\u7528\u5165\u53E3 1\uFF0C\u76F4\u63A5\u5448\u73B0\u4E0E\u6ED1\u52A8\u6536\u7EB3\u680F\u53EF\u4F7F\u7528\u5168\u90E8\u56DB\u4E2A\u5165\u53E3\u3002";
    }
    function saveConfig() {
      clearClick();
      clearSuppression();
      try {
        host.setLegacyStorageItem(CONFIG_KEY, JSON.stringify(config));
      } catch (error) {
        notify(error);
      }
      renderSettings();
      syncPresentation();
      try {
        DOC.dispatchEvent(new WIN.Event(CONFIG_EVENT));
      } catch {
      }
    }
    function onSettingsChange(event) {
      const target = event.target;
      if (target?.matches?.("[data-shortcuts-enabled]")) {
        config.enabled = target.checked;
        saveConfig();
        return;
      }
      const mode = target?.closest?.("[data-shortcuts-mode]");
      if (mode) {
        config[mode.dataset.shortcutsMode].mode = MODES.has(mode.value) ? mode.value : "off";
        saveConfig();
        return;
      }
      const select = target?.closest?.("[data-shortcuts-target]");
      if (select) {
        const device = select.dataset.profile, index = Number(select.dataset.shortcutsTarget);
        if (!["desktop", "mobile"].includes(device) || !Number.isInteger(index) || index < 0 || index > 3) return;
        const next = [...config[device].targets];
        next[index] = select.value;
        const seen = /* @__PURE__ */ new Set();
        config[device].targets = next.map((item) => {
          if (!isTargetId(item) || seen.has(item)) return "";
          seen.add(item);
          return item;
        });
        saveConfig();
      }
    }
    function installStyles() {
      if (DOC.getElementById("tle-session-shortcuts-style")) return;
      const style = DOC.createElement("style");
      style.id = "tle-session-shortcuts-style";
      style.textContent = [
        ".tle-session-shortcuts-rail{position:fixed;z-index:10041;display:flex;align-items:center;gap:4px;}",
        '.tle-session-shortcuts-rail[data-direction="left"]{top:calc(env(safe-area-inset-top,0px) + 4px);right:52px;flex-direction:row;}',
        '.tle-session-shortcuts-rail[data-direction="down"]{top:calc(env(safe-area-inset-top,0px) + 48px);right:8px;flex-direction:column;}',
        ".tle-session-shortcut-button{display:grid;place-items:center;flex:0 0 36px;width:36px;height:36px;min-width:36px;max-width:36px;padding:0;border:0;border-radius:50%;box-sizing:border-box;color:var(--SmartThemeBodyColor,inherit);background-color:var(--SmartThemeBlurTintColor,#282027);background-color:rgb(from var(--SmartThemeBlurTintColor,#282027) r g b / 1);box-shadow:0 0 2px rgba(0 0 0 / 22%);font-size:16px;line-height:1;cursor:pointer;transition:color .16s ease,background-color .16s ease,transform .16s ease;}",
        ".tle-session-shortcut-button:hover,.tle-session-shortcut-button:focus-visible{color:var(--SmartThemeQuoteColor,var(--SmartThemeBodyColor,inherit));outline:none;}",
        ".tle-session-shortcut-button:active{transform:translateY(1px);}",
        ".tle-session-shortcuts-rail[hidden]{display:none!important;}",
        'body[data-tle-chat-tools-blocked="true"] .tle-session-shortcuts-rail{display:none!important;pointer-events:none!important;}',
        '.tle-session-shortcuts-rail[data-persistent="true"]{pointer-events:auto;}',
        "#tle-control-panel .tle-shortcuts-settings{margin-top:10px;}",
        "#tle-control-panel .tle-shortcuts-settings>.inline-drawer-toggle{margin-bottom:0;}",
        "#tle-control-panel .tle-shortcuts-content{padding-top:6px;}",
        "#tle-control-panel .tle-shortcuts-profile{margin-top:12px;padding:0;border:0;border-radius:0;}",
        "#tle-control-panel .tle-shortcuts-profile-title{font-weight:600;margin-bottom:6px;}",
        "#tle-control-panel .tle-shortcuts-mode-row,#tle-control-panel .tle-shortcuts-target-row{display:grid;grid-template-columns:4.6em minmax(0,1fr);align-items:center;gap:8px;}",
        "#tle-control-panel .tle-shortcuts-mode-row>span,#tle-control-panel .tle-shortcuts-target-row>span{min-width:0;white-space:nowrap;font-size:12px;color:var(--SmartThemeEmColor,var(--SmartThemeBodyColor,inherit));}",
        "#tle-control-panel .tle-shortcuts-mode-row>select,#tle-control-panel .tle-shortcuts-target-row>select{width:100%;min-width:0;box-sizing:border-box;}",
        "#tle-control-panel .tle-shortcuts-target-row{margin-top:6px;}",
        "#tle-control-panel .tle-shortcuts-target-row[hidden],#tle-control-panel .tle-shortcuts-swipe-help[hidden]{display:none!important;}",
        "#tle-control-panel .tle-shortcuts-swipe-help{font-size:12px;line-height:1.5;margin:5px 0 8px;}"
      ].join("\n");
      DOC.head?.appendChild(style);
    }
    function createSettings() {
      const root = DOC.createElement("div");
      root.className = "inline-drawer wide100p flexFlowColumn tle-shortcuts-settings";
      root.dataset.tleSessionShortcutsSettings = "true";
      const heading = DOC.createElement("div");
      heading.className = "inline-drawer-toggle inline-drawer-header interactable";
      heading.setAttribute("role", "button");
      heading.tabIndex = 0;
      heading.setAttribute("aria-expanded", "false");
      const title = DOC.createElement("b");
      title.textContent = "\u81EA\u5B9A\u4E49\u5FEB\u6377\u5165\u53E3";
      const chevron = DOC.createElement("div");
      chevron.className = "fa-solid fa-circle-chevron-down inline-drawer-icon down interactable";
      chevron.setAttribute("aria-hidden", "true");
      heading.append(title, chevron);
      root.appendChild(heading);
      const content = DOC.createElement("div");
      content.className = "inline-drawer-content tle-shortcuts-content";
      content.style.display = "none";
      root.appendChild(content);
      const toggleContent = () => {
        const expanded = content.style.display !== "none";
        content.style.display = expanded ? "none" : "block";
        if (!expanded) renderSettings(root);
        heading.setAttribute("aria-expanded", String(!expanded));
        chevron.className = "fa-solid inline-drawer-icon interactable " + (!expanded ? "fa-circle-chevron-up up" : "fa-circle-chevron-down down");
      };
      heading.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleContent();
      }, { signal });
      heading.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        toggleContent();
      }, { signal });
      const label = DOC.createElement("label");
      label.className = "tle-row";
      label.style.cssText = "justify-content:flex-start;gap:10px;margin-top:8px;";
      const enabled = DOC.createElement("input");
      enabled.type = "checkbox";
      enabled.dataset.shortcutsEnabled = "true";
      const text = DOC.createElement("span");
      text.textContent = "\u542F\u7528\u81EA\u5B9A\u4E49\u5FEB\u6377\u5165\u53E3";
      label.append(enabled, text);
      content.appendChild(label);
      const desc = DOC.createElement("p");
      desc.className = "tle-muted";
      desc.textContent = "\u9ED8\u8BA4\u5173\u95ED\u3002PC \u4E0E\u624B\u673A\u5206\u522B\u914D\u7F6E\uFF1B\u5165\u53E3\u987A\u5E8F\u5C31\u662F\u56FE\u6807\u987A\u5E8F\u3002\u76F4\u63A5\u5448\u73B0\u4F1A\u5728\u804A\u5929\u754C\u9762\u53F3\u4E0A\u89D2\u300C\xB7\xB7\xB7\u300D\u5DE6\u4FA7\u663E\u793A\u56FE\u6807\uFF0C\u4E0D\u4F1A\u52A0\u5165\u9152\u9986\u5BFC\u822A\u680F\u3002\u6ED1\u52A8\u65B9\u5F0F\u7684\u8D77\u70B9\u548C\u65B9\u5411\u89C1\u5BF9\u5E94\u8BBE\u5907\u7684\u64CD\u4F5C\u8BF4\u660E\u3002";
      content.appendChild(desc);
      for (const device of ["desktop", "mobile"]) {
        const profile = DOC.createElement("div");
        profile.className = "tle-shortcuts-profile";
        profile.dataset.shortcutsProfile = device;
        const profileTitle = DOC.createElement("div");
        profileTitle.className = "tle-shortcuts-profile-title";
        profileTitle.textContent = device === "desktop" ? "\u684C\u9762\u7AEF\uFF08PC\uFF09" : "\u79FB\u52A8\u7AEF\uFF08\u624B\u673A\uFF09";
        profile.appendChild(profileTitle);
        const modeLabel = DOC.createElement("label");
        modeLabel.className = "tle-shortcuts-mode-row";
        const modeText = DOC.createElement("span");
        modeText.textContent = "\u5448\u73B0\u65B9\u5F0F";
        const mode = DOC.createElement("select");
        mode.className = "tle-section-select";
        mode.dataset.shortcutsMode = device;
        for (const [value, labelText] of [["off", "\u5173\u95ED"], ["direct", "\u76F4\u63A5\u5448\u73B0\u56FE\u6807"], ["swipe", "\u4ECE\u300C\xB7\xB7\xB7\u300D\u8D77\u6ED1\u5C55\u5F00"], ["double", "\u53CC\u51FB\u300C\xB7\xB7\xB7\u300D"]]) {
          const option = DOC.createElement("option");
          option.value = value;
          option.textContent = labelText;
          mode.appendChild(option);
        }
        modeLabel.append(modeText, mode);
        profile.appendChild(modeLabel);
        const swipeHelp = DOC.createElement("p");
        swipeHelp.className = "tle-muted tle-shortcuts-swipe-help";
        swipeHelp.dataset.shortcutsSwipeHelp = device;
        swipeHelp.textContent = "\u64CD\u4F5C\uFF1A\u624B\u6307\u6216\u89E6\u63A7\u7B14\u6309\u4F4F\u804A\u5929\u754C\u9762\u53F3\u4E0A\u89D2\u300C\xB7\xB7\xB7\u300D\u6309\u94AE\uFF0C\u4ECE\u6309\u94AE\u4E0A\u5411\u5DE6\u6216\u5411\u4E0B\u6ED1\u52A8\uFF0C\u677E\u624B\u540E\u5C55\u5F00\u5FEB\u6377\u680F\u3002\u4E0D\u662F\u4ECE\u5C4F\u5E55\u8FB9\u7F18\u6216\u804A\u5929\u7A7A\u767D\u5904\u6ED1\u52A8\u3002" + (device === "desktop" ? " \u666E\u901A\u9F20\u6807\u62D6\u52A8\u4E0D\u89E6\u53D1\u3002" : "");
        profile.appendChild(swipeHelp);
        for (let i = 0; i < 4; i++) {
          const row = DOC.createElement("label");
          row.className = "tle-shortcuts-target-row";
          row.dataset.shortcutsTargetRow = String(i);
          row.dataset.profile = device;
          const rowLabel = DOC.createElement("span");
          rowLabel.textContent = "\u5165\u53E3 " + (i + 1);
          const select = DOC.createElement("select");
          select.className = "tle-section-select";
          select.dataset.shortcutsTarget = String(i);
          select.dataset.profile = device;
          populateTargetSelect(select, "");
          row.append(rowLabel, select);
          profile.appendChild(row);
        }
        content.appendChild(profile);
      }
      const hint = DOC.createElement("p");
      hint.className = "tle-muted";
      hint.dataset.shortcutsHint = "true";
      hint.style.marginTop = "8px";
      content.appendChild(hint);
      root.addEventListener("change", onSettingsChange, { signal });
      renderSettings(root);
      return root;
    }
    function attachSettings() {
      const panel = DOC.getElementById("tle-control-panel");
      if (!panel) return;
      if (settingsRoot?.isConnected && settingsRoot.closest("#tle-control-panel") === panel) return;
      const input = panel.querySelector('[data-tle-setting="chat-tools-enabled"]'), label = input?.closest("label");
      if (!label) return;
      const anchor = label.nextElementSibling;
      installStyles();
      settingsRoot = createSettings();
      if (anchor?.parentElement) anchor.after(settingsRoot);
      else label.parentElement?.appendChild(settingsRoot);
    }
    function isVisibleWithin(element, boundary) {
      if (!element?.isConnected) return false;
      for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
        if (node.hidden) return false;
        let style = null;
        try {
          style = WIN.getComputedStyle(node);
        } catch {
        }
        if (style && (style.display === "none" || style.visibility === "hidden" || style.contentVisibility === "hidden")) return false;
        if (node === boundary) return true;
      }
      return false;
    }
    function isExpandedWithin(toggle, content) {
      if (!content?.isConnected || content.hidden || content.getAttribute?.("aria-hidden") === "true") return false;
      const inlineDisplay = String(content.style?.display || "").trim().toLowerCase();
      if (inlineDisplay) return inlineDisplay !== "none";
      let display = "";
      try {
        display = WIN.getComputedStyle(content).display;
      } catch {
      }
      if (display) return display !== "none";
      return toggle?.getAttribute?.("aria-expanded") === "true";
    }
    function getExtensionsRoot() {
      return DOC.querySelector("#rm_extensions_block") || DOC.querySelector("#extensions_settings");
    }
    function getExtensionsContainer(root = getExtensionsRoot()) {
      return root?.closest(".drawer-content") || root || null;
    }
    function isExtensionsPanelOpen() {
      const container = getExtensionsContainer();
      if (!container) return false;
      if (container.classList?.contains("openDrawer")) return true;
      if (container.classList?.contains("closedDrawer")) return false;
      return isVisibleWithin(container, container.parentElement);
    }
    function isExtensionsDrawer(drawer) {
      if (!drawer) return false;
      const root = getExtensionsRoot(), icon = drawer.querySelector?.(".drawer-icon");
      return Boolean(root && (drawer === root.closest(".drawer") || drawer.contains(root)) || /extension|扩展/i.test(String(drawer.id || "") + " " + String(icon?.getAttribute?.("title") || "")));
    }
    function isExtensionsNativeTarget(target) {
      return Boolean(target?.drawer && isExtensionsDrawer(target.drawer));
    }
    function requiresFoldManagement() {
      if (!config.enabled) return false;
      const profile = currentProfile();
      if (profile.mode === "off") return false;
      const targets = profile.mode === "double" ? [profile.targets[0]] : profile.targets;
      return targets.some((id) => id === "tavern-helper" || id === "tavern-helper-menu" || id === "regex" || isExtensionsNativeTarget(findNativeTarget(id)));
    }
    function getExtensionFoldEntries(root = getExtensionsRoot()) {
      if (!root?.isConnected) return [];
      return [...root.querySelectorAll(".inline-drawer")].filter((drawer) => {
        for (let node2 = drawer.parentElement; node2 && node2 !== root; node2 = node2.parentElement) if (node2.classList?.contains("inline-drawer-content")) return false;
        let node = drawer.parentElement;
        while (node && node !== root) node = node.parentElement;
        if (node !== root) return false;
        const toggle = drawer.querySelector(":scope > .inline-drawer-toggle") || drawer.querySelector(".inline-drawer-toggle");
        const content = drawer.querySelector(":scope > .inline-drawer-content") || drawer.querySelector(".inline-drawer-content");
        return Boolean(toggle && content);
      }).map((drawer) => ({
        drawer,
        toggle: drawer.querySelector(":scope > .inline-drawer-toggle") || drawer.querySelector(".inline-drawer-toggle"),
        content: drawer.querySelector(":scope > .inline-drawer-content") || drawer.querySelector(".inline-drawer-content")
      }));
    }
    function findExtensionFoldEntry(scope, selector) {
      const candidate = scope?.matches?.(selector) ? scope : scope?.querySelector?.(selector);
      if (!candidate) return null;
      const drawer = candidate.classList?.contains("inline-drawer") ? candidate : candidate.closest?.(".inline-drawer");
      return getExtensionFoldEntries().find((entry) => entry.drawer === drawer) || null;
    }
    function isExpandedFold(entry) {
      return Boolean(entry && isExpandedWithin(entry.toggle, entry.content));
    }
    function clickExtensionFold(entry) {
      if (!entry?.toggle?.isConnected) return false;
      programmaticFoldDepth++;
      try {
        entry.toggle.click();
        return true;
      } finally {
        programmaticFoldDepth--;
      }
    }
    async function setExtensionFoldState(except = null, navigationSignal = signal) {
      const root = getExtensionsRoot();
      if (!root) return Object.freeze({ foldCount: 0, expanded: null });
      const entries = getExtensionFoldEntries(root);
      const target = except ? entries.find((entry) => entry.drawer === (except.drawer || except)) : null;
      if (except && !target) throw new Error("\u76EE\u6807\u6269\u5C55\u6298\u53E0\u533A\u57DF\u5DF2\u88AB\u66FF\u6362\uFF0C\u65E0\u6CD5\u5B8C\u6210\u5BFC\u822A\u3002");
      let changed = false;
      for (const entry of entries) {
        const shouldExpand = Boolean(target && entry.drawer === target.drawer);
        if (isExpandedFold(entry) !== shouldExpand) changed = clickExtensionFold(entry) || changed;
      }
      const matches = () => {
        const current = getExtensionFoldEntries(root);
        const currentTarget = target ? current.find((entry) => entry.drawer === target.drawer) : null;
        if (target && !currentTarget) return false;
        return current.every((entry) => isExpandedFold(entry) === Boolean(currentTarget && currentTarget.drawer === entry.drawer));
      };
      if (changed) {
        await waitFor(() => matches() ? true : null, 3e3, target ? "\u76EE\u6807\u6269\u5C55\u6298\u53E0\u533A\u57DF\u672A\u80FD\u5B8C\u6210\u5C55\u5F00\u3002" : "\u5176\u4ED6\u6269\u5C55\u6298\u53E0\u533A\u57DF\u672A\u80FD\u5168\u90E8\u95ED\u5408\u3002", navigationSignal);
        if (!matches()) throw new Error("\u6269\u5C55\u6298\u53E0\u72B6\u6001\u672A\u80FD\u540C\u6B65\u3002");
      }
      return Object.freeze({ foldCount: entries.length, expanded: target?.drawer?.id || null });
    }
    function scheduleExtensionFoldState(entry = null) {
      if (!foldManagerActive) return;
      if (foldTimer) WIN.clearTimeout(foldTimer);
      foldPending = entry?.drawer || null;
      foldTimer = WIN.setTimeout(() => {
        foldTimer = 0;
        const requested = foldPending;
        foldPending = null;
        const target = requested ? getExtensionFoldEntries().find((item) => item.drawer === requested) : null;
        void setExtensionFoldState(target && isExpandedFold(target) ? target : null).catch((error) => {
          if (error?.name !== "AbortError") WIN.console?.warn?.("[TLE Session Shortcuts] \u6269\u5C55\u6298\u53E0\u72B6\u6001\u540C\u6B65\u5931\u8D25\uFF1A", error);
        });
      }, 0);
    }
    function onExtensionFoldClick(event) {
      if (!foldManagerActive || programmaticFoldDepth) return;
      const toggle = event.target?.closest?.(".inline-drawer-toggle");
      if (!toggle) return;
      const entry = getExtensionFoldEntries().find((item) => item.toggle === toggle);
      if (entry) scheduleExtensionFoldState(entry);
    }
    function onNativeDrawerClick(event) {
      if (!foldManagerActive || programmaticFoldDepth) return;
      const toggle = event.target?.closest?.(".drawer-toggle");
      if (!toggle) return;
      const drawer = toggle.closest?.(".drawer");
      if (!drawer || activeNavigationTarget) return;
      if (isExtensionsDrawer(drawer) || isExtensionsPanelOpen()) scheduleExtensionFoldState(null);
    }
    function onTleNavigationClick(event) {
      if (!foldManagerActive || activeNavigationTarget) return;
      if (event.target?.closest?.(".tle-session-shortcuts-rail")) return;
      const inPanel = event.target?.closest?.("#tle-control-panel, #tle-chat-tools-panel");
      const trigger = event.target?.closest?.("#tle-chat-tools-toggle");
      if (!inPanel && !(trigger && (Number(event.detail) || 0) < 2)) return;
      if (foldPanelOpen || isExtensionsPanelOpen()) scheduleExtensionFoldState(null);
    }
    function onExtensionsPanelMutation() {
      if (!foldManagerActive) return;
      const open2 = isExtensionsPanelOpen(), changed = open2 !== foldPanelOpen;
      foldPanelOpen = open2;
      if (changed && !activeNavigationTarget) scheduleExtensionFoldState(null);
    }
    function detachFoldManager() {
      DOC.removeEventListener("click", onTleNavigationClick, true);
      if (foldTimer) WIN.clearTimeout(foldTimer);
      foldTimer = 0;
      foldPending = null;
      foldRoot?.removeEventListener("click", onExtensionFoldClick, true);
      foldHolder?.removeEventListener("click", onNativeDrawerClick, true);
      foldObserver?.disconnect();
      foldObserver = null;
      foldRoot = null;
      foldContainer = null;
      foldHolder = null;
      foldPanelOpen = false;
      foldManagerActive = false;
    }
    function syncFoldManager() {
      if (!requiresFoldManagement()) {
        if (foldManagerActive) detachFoldManager();
        return;
      }
      if (!foldManagerActive) DOC.addEventListener("click", onTleNavigationClick, true);
      foldManagerActive = true;
      const holder = DOC.getElementById("top-settings-holder");
      if (holder !== foldHolder) {
        foldHolder?.removeEventListener("click", onNativeDrawerClick, true);
        foldHolder = holder;
        foldHolder?.addEventListener("click", onNativeDrawerClick, true);
      }
      const root = getExtensionsRoot(), container = getExtensionsContainer(root);
      if (root !== foldRoot || container !== foldContainer) {
        foldRoot?.removeEventListener("click", onExtensionFoldClick, true);
        foldObserver?.disconnect();
        foldObserver = null;
        foldRoot = root;
        foldContainer = container;
        foldRoot?.addEventListener("click", onExtensionFoldClick, true);
        if (foldRoot || foldContainer) {
          foldObserver = new WIN.MutationObserver(onExtensionsPanelMutation);
          if (foldRoot && foldContainer === foldRoot) foldObserver.observe(foldRoot, { attributes: true, attributeFilter: ["class", "style", "hidden", "aria-hidden"], childList: true });
          else {
            if (foldContainer) foldObserver.observe(foldContainer, { attributes: true, attributeFilter: ["class", "style", "hidden", "aria-hidden"] });
            if (foldRoot) foldObserver.observe(foldRoot, { childList: true });
          }
        }
        foldPanelOpen = isExtensionsPanelOpen();
        if (foldPanelOpen && !activeNavigationTarget) scheduleExtensionFoldState(null);
      }
    }
    async function ensureExtensionsPanelOpen(navigationSignal) {
      let root = getExtensionsRoot();
      if (root && isExtensionsPanelOpen()) {
        if (foldManagerActive) foldPanelOpen = true;
        return root;
      }
      const result = nav.openPanel("extensions");
      if (!result?.available) throw new Error(result?.reason || "\u5F53\u524D\u9152\u9986\u672A\u627E\u5230\u539F\u751F\u300C\u6269\u5C55\u300D\u9762\u677F\u3002");
      const opened = await waitFor(() => {
        root = getExtensionsRoot();
        return root && isExtensionsPanelOpen() ? root : null;
      }, 5e3, "\u539F\u751F\u300C\u6269\u5C55\u300D\u9762\u677F\u672A\u80FD\u6253\u5F00\u3002", navigationSignal);
      if (foldManagerActive) foldPanelOpen = isExtensionsPanelOpen();
      return opened;
    }
    function createAbortError() {
      const error = new Error("\u5FEB\u6377\u5165\u53E3\u8DF3\u8F6C\u5DF2\u88AB\u65B0\u7684\u64CD\u4F5C\u53D6\u4EE3\u3002");
      error.name = "AbortError";
      return error;
    }
    function assertActive(navigationSignal) {
      if (destroyed || signal.aborted) throw createAbortError();
      if (navigationSignal?.aborted) throw createAbortError();
    }
    function waitFor(predicate, timeout, message, navigationSignal = signal) {
      return new Promise((resolve, reject) => {
        let settled = false, observer = null, timer = 0;
        const cleanup = () => {
          observer?.disconnect();
          if (timer) WIN.clearTimeout(timer);
          signal.removeEventListener("abort", abort);
          if (navigationSignal && navigationSignal !== signal) navigationSignal.removeEventListener("abort", abort);
        };
        const finish = (error, value) => {
          if (settled) return;
          settled = true;
          cleanup();
          if (error) reject(error);
          else resolve(value);
        };
        const abort = () => finish(createAbortError());
        const check = () => {
          if (signal.aborted || destroyed || navigationSignal?.aborted) return abort();
          let value = null;
          try {
            value = predicate();
          } catch {
          }
          if (value) finish(null, value);
        };
        try {
          observer = new WIN.MutationObserver(check);
          observer.observe(DOC.documentElement || DOC.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "aria-expanded"] });
        } catch {
        }
        timer = WIN.setTimeout(() => finish(new Error(message)), timeout);
        signal.addEventListener("abort", abort, { once: true });
        if (navigationSignal && navigationSignal !== signal) navigationSignal.addEventListener("abort", abort, { once: true });
        check();
      });
    }
    function findScriptTab(helper) {
      const themed = helper?.querySelector(".TH-custom-tailwind");
      if (!themed) return null;
      for (const candidate of themed.querySelectorAll("div")) {
        const tabs = [...candidate.children];
        if (tabs.length < 2) continue;
        const labels = tabs.map((tab) => tab.querySelector("span")?.textContent?.trim() || "");
        if (labels.some((x) => x === "\u6E32\u67D3" || /^render$/i.test(x))) {
          const index = labels.findIndex((x) => x === "\u811A\u672C" || /^scripts?$/i.test(x));
          if (index >= 0) return tabs[index];
        }
      }
      return null;
    }
    async function openTavernHelper(navigationSignal) {
      assertActive(navigationSignal);
      await ensureExtensionsPanelOpen(navigationSignal);
      const helper = await waitFor(() => {
        const root = DOC.querySelector("#tavern_helper");
        if (!root) return null;
        const drawer = root.closest(".drawer-content");
        if (drawer && !drawer.classList.contains("openDrawer")) return null;
        return root;
      }, 5e3, "\u672A\u68C0\u6D4B\u5230\u9152\u9986\u52A9\u624B\u3002\u8BF7\u786E\u8BA4\u5DF2\u5B89\u88C5\u5E76\u542F\u7528\u9152\u9986\u52A9\u624B\u6269\u5C55\u3002", navigationSignal);
      const fold = await waitFor(() => findExtensionFoldEntry(helper, ".inline-drawer"), 3e3, "\u627E\u5230\u4E86\u9152\u9986\u52A9\u624B\uFF0C\u4F46\u6CA1\u6709\u8BC6\u522B\u5230\u5B83\u7684\u539F\u751F\u9876\u5C42\u6298\u53E0\u533A\u57DF\u3002", navigationSignal);
      await setExtensionFoldState(fold, navigationSignal);
      assertActive(navigationSignal);
      const tab = await waitFor(() => findScriptTab(helper), 3e3, "\u672A\u627E\u5230\u9152\u9986\u52A9\u624B\u539F\u751F\u300C\u811A\u672C\u300D\u6807\u7B7E\u3002", navigationSignal);
      tab.click();
      const containers = await waitFor(() => {
        const visible = [...helper.querySelectorAll("[data-container-type]")].filter((x) => isVisibleWithin(x, helper));
        const loaded = visible.some((x) => x.querySelector('[data-type="script"]') || x.querySelector('[data-type="folder"]') || /暂无脚本|no scripts/i.test(x.textContent || ""));
        return visible.length >= 2 && loaded ? visible : null;
      }, 5e3, "\u9152\u9986\u52A9\u624B\u811A\u672C\u5217\u8868\u672A\u80FD\u5B8C\u6210\u52A0\u8F7D\u3002", navigationSignal);
      await new Promise((resolve) => {
        let quiet = 0, max = 0, observer = null, done = false;
        const cleanup = () => {
          observer?.disconnect();
          if (quiet) WIN.clearTimeout(quiet);
          if (max) WIN.clearTimeout(max);
          signal.removeEventListener("abort", finish);
          if (navigationSignal && navigationSignal !== signal) navigationSignal.removeEventListener("abort", finish);
        };
        const finish = () => {
          if (done) return;
          done = true;
          cleanup();
          resolve();
        };
        const schedule = () => {
          if (quiet) WIN.clearTimeout(quiet);
          quiet = WIN.setTimeout(finish, 320);
        };
        try {
          observer = new WIN.MutationObserver(schedule);
          observer.observe(helper, { childList: true, subtree: true, attributes: true, characterData: true, attributeFilter: ["class", "style", "hidden"] });
        } catch {
        }
        quiet = WIN.setTimeout(finish, 520);
        max = WIN.setTimeout(finish, 2600);
        signal.addEventListener("abort", finish, { once: true });
        if (navigationSignal && navigationSignal !== signal) navigationSignal.addEventListener("abort", finish, { once: true });
      });
      assertActive(navigationSignal);
      const scripts = [...helper.querySelectorAll('[data-type="script"]')].filter((x) => isVisibleWithin(x, helper));
      const folders = [...helper.querySelectorAll('[data-type="folder"]')].filter((x) => isVisibleWithin(x, helper));
      const target = scripts.at(-1) || folders.at(-1) || containers.at(-1);
      target?.scrollIntoView?.({ block: "end", inline: "nearest", behavior: "auto" });
      return Object.freeze({ target: "tavern-helper", visibleScripts: scripts.length, scrolled: Boolean(target?.scrollIntoView) });
    }
    async function openRegex(navigationSignal) {
      assertActive(navigationSignal);
      await ensureExtensionsPanelOpen(navigationSignal);
      const regex = await waitFor(() => {
        const root = DOC.querySelector("#regex_container");
        if (!root) return null;
        const drawer = root.closest(".drawer-content");
        if (drawer && !drawer.classList.contains("openDrawer")) return null;
        return root;
      }, 5e3, "\u672A\u627E\u5230\u539F\u751F\u6B63\u5219\u6269\u5C55\u3002\u8BF7\u786E\u8BA4\u5F53\u524D\u9152\u9986\u5DF2\u5B89\u88C5\u5E76\u542F\u7528 Regex\u3002", navigationSignal);
      const fold = await waitFor(() => findExtensionFoldEntry(regex, ".regex_settings .inline-drawer") || findExtensionFoldEntry(regex, ".inline-drawer"), 3e3, "\u627E\u5230\u4E86\u6B63\u5219\u6269\u5C55\uFF0C\u4F46\u65E0\u6CD5\u8BC6\u522B\u539F\u751F\u9876\u5C42\u6298\u53E0\u533A\u57DF\u3002", navigationSignal);
      await setExtensionFoldState(fold, navigationSignal);
      assertActive(navigationSignal);
      regex.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "auto" });
      return Object.freeze({ target: "regex" });
    }
    async function openWorldbook(navigationSignal) {
      assertActive(navigationSignal);
      const info = nav.getCharacterWorldBookInfo();
      if (!info?.available) throw new Error(info?.reason || "\u5F53\u524D\u89D2\u8272\u6CA1\u6709\u53EF\u7528\u7684\u7ED1\u5B9A\u4E16\u754C\u4E66\u3002");
      if (foldManagerActive) await setExtensionFoldState(null, navigationSignal);
      const result = await nav.openCharacterWorldBook();
      if (!result?.available || result.targetId === "character") {
        throw new Error(result?.reason || "\u89D2\u8272\u7ED1\u5B9A\u4E16\u754C\u4E66\u5DF2\u53D8\u5316\uFF0C\u65E0\u6CD5\u5B8C\u6210\u8DF3\u8F6C\u3002");
      }
      assertActive(navigationSignal);
      return Object.freeze({ target: "character-worldbook", worldName: info.worldName });
    }
    async function openNativeTarget(targetId, navigationSignal) {
      assertActive(navigationSignal);
      const target = findNativeTarget(targetId);
      if (!target) throw new Error("\u5F53\u524D\u9152\u9986\u5DF2\u627E\u4E0D\u5230\u6240\u9009\u7684\u539F\u751F\u9876\u680F\u56FE\u6807\u3002\u8BF7\u91CD\u65B0\u6253\u5F00\u8BBE\u7F6E\u5E76\u9009\u62E9\u4ECD\u5B58\u5728\u7684\u56FE\u6807\u3002");
      if (isExtensionsNativeTarget(target)) {
        if (!isExtensionsPanelOpen()) target.icon.click();
        await waitFor(() => {
          const root = getExtensionsRoot();
          return root && isExtensionsPanelOpen() ? root : null;
        }, 5e3, "\u539F\u751F\u300C\u6269\u5C55\u300D\u9762\u677F\u672A\u80FD\u663E\u793A\u3002", navigationSignal);
        if (foldManagerActive) foldPanelOpen = isExtensionsPanelOpen();
        await setExtensionFoldState(null, navigationSignal);
      } else {
        if (foldManagerActive) await setExtensionFoldState(null, navigationSignal);
        target.icon.click();
      }
      assertActive(navigationSignal);
      return Object.freeze({ target: targetId, native: true });
    }
    function cancelNavigation() {
      const controller = activeNavigationController;
      activeNavigationController = null;
      activeNavigationTarget = "";
      activeNavigation = null;
      controller?.abort();
    }
    function toggleHelperQuickMenu(trigger = null) {
      assertActive();
      if (helperMenuPanel && quickView.isCurrentPanel(helperMenuPanel)) {
        quickView.closePanel(false);
        return Object.freeze({ target: "tavern-helper-menu", opened: false });
      }
      const panel = quickView.makePanel("\u9152\u9986\u52A9\u624B\u811A\u672C", trigger?.isConnected ? trigger : null, "helper-script-menu");
      helperMenuPanel = panel;
      panel.abort.signal.addEventListener("abort", () => {
        helperMenuInstance?.destroy();
        helperMenuInstance = null;
        if (helperMenuPanel === panel) helperMenuPanel = null;
      }, { once: true });
      try {
        helperMenuInstance = createHelperScriptMenu({ host, panel, signal: panel.abort.signal, onJump: () => {
          if (quickView.isCurrentPanel(panel)) quickView.closePanel(false);
          void open("tavern-helper").catch((error) => notify(error));
        } });
      } catch (error) {
        if (quickView.isCurrentPanel(panel)) quickView.closePanel(false);
        throw error;
      }
      return Object.freeze({ target: "tavern-helper-menu", opened: true });
    }
    function open(target, options = {}) {
      assertActive();
      const id = String(target || "");
      if (!isTargetId(id)) return Promise.reject(new Error("\u672A\u77E5\u7684\u5FEB\u6377\u5165\u53E3\u76EE\u6807\u3002"));
      if (id === "tavern-helper-menu") {
        cancelNavigation();
        try {
          return Promise.resolve(toggleHelperQuickMenu(options?.trigger || null));
        } catch (error) {
          return Promise.reject(error);
        }
      }
      if (foldTimer) WIN.clearTimeout(foldTimer);
      foldTimer = 0;
      foldPending = null;
      if (activeNavigation && activeNavigationTarget === id) return activeNavigation;
      cancelNavigation();
      const controller = new WIN.AbortController();
      activeNavigationController = controller;
      activeNavigationTarget = id;
      const task = (async () => {
        assertActive(controller.signal);
        return id === "tavern-helper" ? await openTavernHelper(controller.signal) : id === "regex" ? await openRegex(controller.signal) : id === "character-worldbook" ? await openWorldbook(controller.signal) : await openNativeTarget(id, controller.signal);
      })();
      let tracked;
      tracked = task.finally(() => {
        if (activeNavigation === tracked) {
          activeNavigation = null;
          activeNavigationController = null;
          activeNavigationTarget = "";
        }
      });
      activeNavigation = tracked;
      return tracked;
    }
    function notify(error, callback) {
      if (error?.name === "AbortError") return;
      const message = error?.message || String(error || "\u5FEB\u6377\u5165\u53E3\u8DF3\u8F6C\u5931\u8D25\u3002");
      if (typeof callback === "function") {
        try {
          callback("error", message);
          return;
        } catch {
        }
      }
      try {
        host.notify("error", message, "TLE \u5FEB\u6377\u5165\u53E3");
      } catch {
        try {
          WIN.console?.error?.("[TLE Session Shortcuts]", message);
        } catch {
        }
      }
    }
    function handleEllipsisClick(event, callbacks = {}) {
      if (destroyed || signal.aborted) return false;
      if (consumeSwipeClick(event)) return true;
      const profile = currentProfile(), target = profile.targets[0];
      if (!config.enabled || profile.mode !== "double" || !target || !getTargetDescriptor(target) || (Number(event?.detail) || 0) === 0) return false;
      if (clickTimer || Number(event?.detail) >= 2) {
        clearClick();
        try {
          callbacks.close?.();
        } catch {
        }
        void open(target).catch((error) => notify(error, callbacks.notify));
        return true;
      }
      clickTimer = WIN.setTimeout(() => {
        clickTimer = 0;
        try {
          callbacks.toggle?.();
        } catch {
        }
      }, 280);
      return true;
    }
    function makeButton(targetId) {
      const item = getTargetDescriptor(targetId);
      if (!item) return null;
      const button = DOC.createElement("button");
      button.type = "button";
      button.className = "tle-session-shortcut-button";
      button.dataset.tleSessionShortcut = "true";
      button.dataset.target = item.id;
      button.title = item.label;
      button.setAttribute("aria-label", item.label);
      const icon = DOC.createElement("i");
      icon.className = item.iconClass;
      icon.setAttribute("aria-hidden", "true");
      button.appendChild(icon);
      return button;
    }
    function closeRail() {
      rail?.remove();
      rail = null;
    }
    function closeSessionHero() {
      const close = DOC.querySelector("#tle-chat-tools-panel [data-chat-tools-close]");
      if (close?.isConnected) close.click();
    }
    function runShortcut(target, keepRail = false, trigger = null) {
      if (!keepRail) closeRail();
      closeSessionHero();
      void open(target, { trigger }).catch((error) => notify(error));
    }
    function openRail(direction, targets, button, persistent = false) {
      closeRail();
      const container = DOC.createElement("div");
      container.className = "tle-session-shortcuts-rail";
      container.dataset.direction = direction;
      container.dataset.persistent = persistent ? "true" : "false";
      container.setAttribute("role", "toolbar");
      container.setAttribute("aria-label", "\u81EA\u5B9A\u4E49\u5FEB\u6377\u5165\u53E3");
      for (const target of targets) {
        const child = makeButton(target);
        if (child) container.appendChild(child);
      }
      if (!container.childElementCount) return;
      let pointerPress = null, ignorePointerClick = null;
      const railSignal = presentationController?.signal || signal;
      container.addEventListener("pointerdown", (event) => {
        const child = event.target?.closest?.("[data-tle-session-shortcut]");
        if (!child || !container.contains(child) || event.isPrimary === false) return;
        if (Number.isFinite(Number(event.button)) && Number(event.button) !== 0) return;
        ignorePointerClick = null;
        pointerPress = { button: child, pointerId: event.pointerId ?? null, x: Number(event.clientX), y: Number(event.clientY) };
      }, { signal: railSignal });
      container.addEventListener("pointerup", (event) => {
        const press = pointerPress;
        pointerPress = null;
        if (!press || !press.button?.isConnected || !container.contains(press.button)) return;
        const child = event.target?.closest?.("[data-tle-session-shortcut]");
        if (child !== press.button || press.pointerId != null && event.pointerId != null && press.pointerId !== event.pointerId) return;
        const x = Number(event.clientX), y = Number(event.clientY);
        const moved = Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(press.x) && Number.isFinite(press.y) ? Math.hypot(x - press.x, y - press.y) : 0;
        ignorePointerClick = { button: child, at: WIN.performance?.now?.() ?? WIN.Date.now() };
        event.preventDefault?.();
        event.stopPropagation?.();
        if (moved <= 24) runShortcut(child.dataset.target, persistent, child);
      }, { signal: railSignal });
      container.addEventListener("pointercancel", () => {
        pointerPress = null;
      }, { signal: railSignal });
      container.addEventListener("click", (event) => {
        const child = event.target?.closest?.("[data-tle-session-shortcut]");
        if (!child || !container.contains(child)) return;
        const pending = ignorePointerClick;
        if (pending) {
          const age = (WIN.performance?.now?.() ?? WIN.Date.now()) - pending.at;
          if (pending.button === child && age <= 500 && Number(event.detail) > 0) {
            ignorePointerClick = null;
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          if (age > 500 || pending.button !== child) ignorePointerClick = null;
        }
        event.preventDefault();
        event.stopPropagation();
        runShortcut(child.dataset.target, persistent, child);
      }, { signal: railSignal });
      DOC.body.appendChild(container);
      rail = container;
      container.hidden = !chatAvailable(button);
    }
    function suppressSyntheticClick() {
      clearSuppression();
      suppressNextClick = true;
      suppressTimer = WIN.setTimeout(clearSuppression, 350);
    }
    function consumeSwipeClick(event) {
      if (!suppressNextClick) return false;
      const shouldSuppress = Number(event?.detail) > 0;
      clearSuppression();
      return shouldSuppress;
    }
    function attachSwipe(button, targets) {
      const swipeSignal = presentationController?.signal || signal;
      button.style.touchAction = "none";
      let start = null;
      button.addEventListener("pointerdown", (event) => {
        if (suppressNextClick) clearSuppression();
        if (event.isPrimary === false || event.pointerType && event.pointerType !== "touch" && event.pointerType !== "pen") return;
        start = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
      }, { signal: swipeSignal });
      DOC.addEventListener("pointerup", (event) => {
        if (!start || start.pointerId != null && event.pointerId !== start.pointerId) return;
        const dx = event.clientX - start.x, dy = event.clientY - start.y;
        start = null;
        const left = dx <= -28 && Math.abs(dx) >= Math.abs(dy) * 1.15, down = dy >= 28 && Math.abs(dy) >= Math.abs(dx) * 1.15;
        if (!left && !down) return;
        event.preventDefault?.();
        event.stopPropagation?.();
        suppressSyntheticClick();
        openRail(left ? "left" : "down", targets, button);
      }, { signal: swipeSignal });
      DOC.addEventListener("pointercancel", () => {
        start = null;
      }, { signal: swipeSignal });
    }
    function chatAvailable(button) {
      if (!button?.isConnected) return false;
      if (button.dataset.tleChatToolsBlocked === "true") return false;
      if (button.dataset.tleChatContextAvailable === "true") return true;
      if (button.dataset.tleChatContextAvailable === "false") return false;
      return !button.hidden;
    }
    function syncTriggerLabel(button, mode) {
      const sessionEnabled = button.dataset.tleChatToolsEnabled !== "false";
      if (!sessionEnabled && (mode === "double" || mode === "swipe")) {
        const label = mode === "double" ? "\u5FEB\u6377\u5165\u53E3\uFF08\u53CC\u51FB\u300C\xB7\xB7\xB7\u300D\uFF09" : "\u5FEB\u6377\u5165\u53E3\uFF08\u4ECE\u300C\xB7\xB7\xB7\u300D\u5411\u5DE6\u6216\u5411\u4E0B\u6ED1\u52A8\uFF09";
        button.setAttribute("aria-label", label);
        button.title = label;
      } else if (sessionEnabled && button.getAttribute("aria-label")?.startsWith("\u5FEB\u6377\u5165\u53E3\uFF08")) {
        button.setAttribute("aria-label", "\u6253\u5F00\u4F1A\u8BDD\u4FA0");
        button.title = "\u4F1A\u8BDD\u4FA0";
      }
    }
    function teardownPresentation() {
      presentationController?.abort();
      presentationController = null;
      buttonObserver?.disconnect();
      buttonObserver = null;
      closeRail();
      clearSuppression();
      if (activeButton?.isConnected) activeButton.style.touchAction = "manipulation";
      activeButton = null;
      activeKey = "";
    }
    function syncPresentation() {
      syncFoldManager();
      if (destroyed || !config.enabled) {
        teardownPresentation();
        return;
      }
      const device = isMobile() ? "mobile" : "desktop", profile = config[device];
      const targets = (profile.mode === "double" ? [profile.targets[0]] : profile.targets).filter((id) => Boolean(getTargetDescriptor(id))).slice(0, 4);
      if (profile.mode === "off" || !targets.length) {
        teardownPresentation();
        return;
      }
      const button = DOC.getElementById("tle-chat-tools-toggle");
      if (!button) {
        teardownPresentation();
        return;
      }
      const key = device + ":" + profile.mode + ":" + targets.join(",") + ":" + button.id;
      const directReady = profile.mode !== "direct" || Boolean(rail?.isConnected && rail.dataset.persistent === "true");
      if (key === activeKey && button === activeButton && directReady) {
        syncTriggerLabel(button, profile.mode);
        const unavailable = !chatAvailable(button);
        if (rail?.dataset.persistent === "true") rail.hidden = unavailable;
        else if (unavailable) closeRail();
        return;
      }
      teardownPresentation();
      activeButton = button;
      activeKey = key;
      syncTriggerLabel(button, profile.mode);
      presentationController = new WIN.AbortController();
      button.addEventListener("click", (event) => {
        if (handleEllipsisClick(event, {
          toggle: () => {
            try {
              button.click();
            } catch {
            }
          },
          close: closeSessionHero,
          notify: (kind, message) => host.notify(kind, message, "TLE \u5FEB\u6377\u5165\u53E3")
        })) {
          event.preventDefault?.();
          event.stopImmediatePropagation?.();
        }
      }, { capture: true, signal: presentationController.signal });
      buttonObserver = new WIN.MutationObserver(() => {
        syncTriggerLabel(button, profile.mode);
        const unavailable = !chatAvailable(button);
        if (rail?.dataset.persistent === "true") rail.hidden = unavailable;
        else if (unavailable) closeRail();
      });
      buttonObserver.observe(button, { attributes: true, attributeFilter: ["hidden", "data-tle-chat-context-available", "data-tle-chat-tools-enabled", "data-tle-chat-tools-blocked"] });
      if (profile.mode === "double") return;
      if (profile.mode === "direct") {
        installStyles();
        openRail("left", targets, button, true);
        return;
      }
      if (profile.mode === "swipe") {
        installStyles();
        attachSwipe(button, targets);
      }
    }
    function handleOutsidePointerDown(event) {
      if (!rail || rail.dataset.persistent === "true") return;
      if (event.target?.closest?.(".tle-session-shortcuts-rail, #tle-mobile-debugger, #tle-debugger-restore")) return;
      closeRail();
    }
    function onEscape(event) {
      if (event.key === "Escape" && rail && rail.dataset.persistent !== "true") closeRail();
    }
    function onChatChanged() {
      if (rail?.dataset.persistent !== "true") closeRail();
      clearClick();
      clearSuppression();
      cancelNavigation();
      if (foldManagerActive && (foldPanelOpen || isExtensionsPanelOpen())) scheduleExtensionFoldState(null);
      helperMenuInstance?.refresh();
    }
    function onResize() {
      const mobile = isMobile();
      if (mobile !== lastMobile) {
        lastMobile = mobile;
        clearClick();
        closeRail();
        syncPresentation();
        try {
          DOC.dispatchEvent(new WIN.Event(CONFIG_EVENT));
        } catch {
        }
      }
    }
    function watchNativeTargets() {
      nativeTargetObserver?.disconnect();
      nativeTargetObserver = null;
      const holder = DOC.getElementById("top-settings-holder");
      if (!holder) return;
      removeLegacyNavigationShortcuts();
      const drawers = new Set([...holder.children].filter((drawer) => drawer?.classList?.contains("drawer") && !drawer.classList.contains("tle-session-shortcut-drawer")));
      const toggles = /* @__PURE__ */ new Set(), unreadyDrawers = /* @__PURE__ */ new Set();
      const onNativeTargetMutations = (records) => {
        if (destroyed || signal.aborted) return;
        const structureChanged = records.some((record) => record.target === holder || drawers.has(record.target) || [...unreadyDrawers].some((drawer) => drawer.contains(record.target)));
        const toggleChanged = records.some((record) => {
          const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
          return [...toggles].some((toggle) => toggle === target || toggle.contains(target));
        });
        if (!structureChanged && !toggleChanged) return;
        if (structureChanged) watchNativeTargets();
        renderSettings();
        if (config.enabled) syncPresentation();
      };
      nativeTargetObserver = new WIN.MutationObserver(
        performanceSampler?.wrapObserver("session.shortcuts.native-targets", onNativeTargetMutations) || onNativeTargetMutations
      );
      nativeTargetObserver.observe(holder, { childList: true });
      for (const drawer of drawers) {
        const toggle = [...drawer.children].find((child) => child.classList?.contains("drawer-toggle")) || drawer.querySelector?.(".drawer-toggle");
        if (toggle) {
          nativeTargetObserver.observe(drawer, { childList: true });
          nativeTargetObserver.observe(toggle, { childList: true, subtree: true });
          toggles.add(toggle);
        } else {
          nativeTargetObserver.observe(drawer, { childList: true, subtree: true });
          unreadyDrawers.add(drawer);
        }
      }
    }
    function onBodyMutations(records) {
      let relevant = false;
      for (const record of records) {
        if (!record.addedNodes?.length) continue;
        if (record.target?.closest?.("#chat, #chat-container, #chat-messages, .mes, #completion_prompt_manager_list")) continue;
        if (record.target?.closest?.("#bg1, #form_sheld")) continue;
        for (const node of record.addedNodes) {
          if (node?.nodeType !== 1) continue;
          if (node.id === "top-settings-holder" || node.querySelector?.("#top-settings-holder")) watchNativeTargets();
          if (node.id === "tle-control-panel" || node.id === "tle-chat-tools-toggle" || node.id === "top-settings-holder" || node.id === "extensions_settings" || node.id === "rm_extensions_block" || node.id === "regex_container" || node.querySelector?.("#tle-control-panel, #tle-chat-tools-toggle, #top-settings-holder, #extensions_settings, #rm_extensions_block, #regex_container")) {
            relevant = true;
            break;
          }
        }
      }
      if (relevant) {
        attachSettings();
        syncPresentation();
      }
    }
    function setConfig(next) {
      assertActive();
      config = normalize({ enabled: next?.enabled ?? config.enabled, desktop: { ...config.desktop, ...next?.desktop || {} }, mobile: { ...config.mobile, ...next?.mobile || {} } });
      saveConfig();
      return getStatus();
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      detachFoldManager();
      cancelNavigation();
      clearClick();
      clearSuppression();
      closeRail();
      teardownPresentation();
      helperMenuInstance = null;
      helperMenuPanel = null;
      bodyObserver?.disconnect();
      bodyObserver = null;
      WIN.removeEventListener("resize", onResize);
      WIN.removeEventListener("chat_changed", onChatChanged);
      DOC.removeEventListener("keydown", onEscape);
      WIN.removeEventListener("pointerdown", handleOutsidePointerDown, true);
      nativeTargetObserver?.disconnect();
      nativeTargetObserver = null;
      settingsRoot?.remove();
      settingsRoot = null;
      DOC.getElementById("tle-session-shortcuts-style")?.remove();
      try {
        DOC.dispatchEvent(new WIN.Event(CONFIG_EVENT));
      } catch {
      }
      signal.removeEventListener("abort", destroy);
      return true;
    }
    function getStatus() {
      return Object.freeze({
        version: VERSION,
        destroyed,
        enabled: config.enabled,
        desktop: Object.freeze({ mode: config.desktop.mode, targets: Object.freeze([...config.desktop.targets]) }),
        mobile: Object.freeze({ mode: config.mobile.mode, targets: Object.freeze([...config.mobile.targets]) }),
        navigating: Boolean(activeNavigation)
      });
    }
    bodyObserver = new WIN.MutationObserver(performanceSampler?.wrapObserver("session.shortcuts.body", onBodyMutations) || onBodyMutations);
    bodyObserver.observe(DOC.body, { childList: true, subtree: true });
    attachSettings();
    watchNativeTargets();
    syncPresentation();
    WIN.addEventListener("resize", onResize);
    WIN.addEventListener("chat_changed", onChatChanged);
    DOC.addEventListener("keydown", onEscape);
    WIN.addEventListener("pointerdown", handleOutsidePointerDown, true);
    signal.addEventListener("abort", destroy, { once: true });
    try {
      DOC.dispatchEvent(new WIN.Event(CONFIG_EVENT));
    } catch {
    }
    const api = Object.freeze({ version: VERSION, open, handleEllipsisClick, requiresEllipsisTrigger, setConfig, destroy, getStatus });
    return Object.freeze({ dispose: destroy, api });
  }

  // runtime/features/session-shortcuts/entry.js
  var definition = Object.freeze({
    id: "session.shortcuts",
    name: "\u81EA\u5B9A\u4E49\u5FEB\u6377\u5165\u53E3",
    version: "1.0.13",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: [
      "service:host",
      "service:native-navigation",
      "service:quick-ui"
    ],
    init: createSessionShortcutsModule
  });
  return __toCommonJS(entry_exports);
})();
