const STYLE_ID = 'tle-v3-information-station-style';
const PERSISTENT_DRAWER_OWNERS = new Set(['organizer', 'engine-hub']);

const STYLE = `
#top-settings-holder > .tle-sidebar-info[hidden] { display: none !important; }
      #top-settings-holder > .tle-sidebar-info {
        pointer-events: auto;
        display: grid;
        flex: 0 1 auto;
        align-content: start;
        gap: 2px;
        width: 100%;
        min-width: 0;
        min-height: 0;
        max-height: none;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        margin: 2px 0 0;
        padding: 2px 0 0;
        box-sizing: border-box;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-item {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 22px;
        align-items: center;
        gap: 6px;
        width: 100%;
        min-width: 0;
        padding: 5px 2px;
        margin: 0;
        border: 0;
        border-radius: 0;
        color: inherit;
        background: transparent;
        text-align: left;
        font: inherit;
        box-shadow: none;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy {
        display: flex;
        flex-direction: row;
        align-items: baseline;
        justify-content: flex-start;
        gap: 6px;
        width: 100%;
        min-width: 0;
        margin: 0;
        padding: 1px 0;
        border: 0 !important;
        border-radius: 0 !important;
        color: inherit;
        background: transparent !important;
        box-shadow: none !important;
        font: inherit;
        text-align: left;
        cursor: default;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:enabled { cursor: pointer; }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:hover,
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:focus-visible {
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
        background: transparent !important;
        box-shadow: none !important;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:disabled {
        opacity: 1;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-copy { min-width: 0; }
      #top-settings-holder > .tle-sidebar-info .tle-info-title {
        display: block;
        flex: 0 1 auto;
        min-width: 0;
        max-width: 44%;
        margin: 0;
        overflow: hidden;
        font-size: .80em;
        line-height: 1.25;
        letter-spacing: .015em;
        opacity: .58;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-value {
        display: block;
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        font-size: .95em;
        line-height: 1.3;
        white-space: nowrap;
        text-overflow: ellipsis;
      }

      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow {
        display: grid;
        place-items: center;
        width: 22px;
        min-width: 22px;
        height: 26px;
        margin: 0;
        padding: 0;
        border: 0 !important;
        border-radius: 5px !important;
        color: inherit;
        background: transparent !important;
        box-shadow: none !important;
        font-size: .8em;
        line-height: 1;
        opacity: .52;
        cursor: pointer;
        transition: color .16s ease, opacity .16s ease, transform .16s ease;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow:hover,
      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow:focus-visible {
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
        background: transparent !important;
        opacity: 1;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-item[data-jump="false"] .tle-info-arrow { display: none; }
      #top-settings-holder > .tle-sidebar-info .tle-info-empty {
        margin: 2px 6px;
        font-size: .8em;
        opacity: .65;
      }

.tle-v3-info-quick-search { width: 100%; min-width: 0; box-sizing: border-box; }
.tle-v3-info-quick-list { display: flex; flex-direction: column; gap: 5px; min-height: 0; max-height: min(56dvh, 520px); overflow: auto; }
.tle-v3-info-quick-section { margin: 8px 0 2px; font-size: .76em; opacity: .65; }
.tle-v3-info-quick-option { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-width: 0; padding: 8px 10px; text-align: start; }
.tle-v3-info-quick-option[aria-pressed="true"] { border-color: var(--SmartThemeQuoteColor, currentColor); }
.tle-v3-info-quick-option-copy { display: grid; gap: 2px; min-width: 0; }
.tle-v3-info-quick-option-copy span { overflow-wrap: anywhere; }
.tle-v3-info-quick-option-copy small { opacity: .65; overflow-wrap: anywhere; }
.tle-v3-info-quick-option:disabled { opacity: .48; }
.tle-v3-info-quick-footer { display: flex; flex-wrap: wrap; gap: 7px; }
`;

export function createInformationStationModule(context) {
  const host = context.services.get('host');
  const uiInfo = context.services.get('ui-info');
  const uiNavigation = context.services.get('ui-navigation');
  const uiRouter = context.services.get('ui-router');
  const nativeNavigation = context.services.get('native-navigation');
  const surfaces = context.services.get('ui-surface');
  // Core already injects module-scoped service views bound to this package's AbortSignal.
  const resourceCatalog = context.services.get('resource-catalog');
  const quickUI = context.services.get('quick-ui');
  const doc = host.hostDocument;
  const holder = doc?.getElementById('top-settings-holder');
  if (!holder) throw new Error('信息站初始化失败：未找到原生 #top-settings-holder。');
  if (doc.getElementById(STYLE_ID)) throw new Error('检测到重复的 TLE v3 Information Station 样式。');

  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE + "#top-settings-holder > .tle-sidebar-info[hidden] { display: none !important; }\n      #top-settings-holder > .tle-sidebar-info {\n        pointer-events: auto;\n        display: grid;\n        flex: 0 1 auto;\n        align-content: start;\n        gap: 2px;\n        width: 100%;\n        min-width: 0;\n        min-height: 0;\n        max-height: none;\n        overflow-x: hidden;\n        overflow-y: auto;\n        overscroll-behavior: contain;\n        -webkit-overflow-scrolling: touch;\n        margin: 2px 0 0;\n        padding: 2px 0 0;\n        box-sizing: border-box;\n      }\n      #top-settings-holder > .tle-sidebar-info .tle-info-item {\n        display: grid;\n        grid-template-columns: minmax(0, 1fr) 22px;\n        align-items: center;\n        gap: 6px;\n        width: 100%;\n        min-width: 0;\n        padding: 5px 2px;\n        margin: 0;\n        border: 0;\n        border-radius: 0;\n        color: inherit;\n        background: transparent;\n        text-align: left;\n        font: inherit;\n        box-shadow: none;\n      }\n      #top-settings-holder > .tle-sidebar-info button.tle-info-copy {\n        display: flex;\n        flex-direction: row;\n        align-items: baseline;\n        justify-content: flex-start;\n        gap: 6px;\n        width: 100%;\n        min-width: 0;\n        margin: 0;\n        padding: 1px 0;\n        border: 0 !important;\n        border-radius: 0 !important;\n        color: inherit;\n        background: transparent !important;\n        box-shadow: none !important;\n        font: inherit;\n        text-align: left;\n        cursor: default;\n      }\n      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:enabled { cursor: pointer; }\n      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:hover,\n      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:focus-visible {\n        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));\n        background: transparent !important;\n        box-shadow: none !important;\n      }\n      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:disabled {\n        opacity: 1;\n      }\n      #top-settings-holder > .tle-sidebar-info .tle-info-copy { min-width: 0; }\n      #top-settings-holder > .tle-sidebar-info .tle-info-title {\n        display: block;\n        flex: 0 1 auto;\n        min-width: 0;\n        max-width: 44%;\n        margin: 0;\n        overflow: hidden;\n        font-size: .80em;\n        line-height: 1.25;\n        letter-spacing: .015em;\n        opacity: .58;\n        white-space: nowrap;\n        text-overflow: ellipsis;\n      }\n      #top-settings-holder > .tle-sidebar-info .tle-info-value {\n        display: block;\n        flex: 1 1 auto;\n        min-width: 0;\n        overflow: hidden;\n        font-size: .95em;\n        line-height: 1.3;\n        white-space: nowrap;\n        text-overflow: ellipsis;\n      }\n\n      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow {\n        display: grid;\n        place-items: center;\n        width: 22px;\n        min-width: 22px;\n        height: 26px;\n        margin: 0;\n        padding: 0;\n        border: 0 !important;\n        border-radius: 5px !important;\n        color: inherit;\n        background: transparent !important;\n        box-shadow: none !important;\n        font-size: .8em;\n        line-height: 1;\n        opacity: .52;\n        cursor: pointer;\n        transition: color .16s ease, opacity .16s ease, transform .16s ease;\n      }\n      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow:hover,\n      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow:focus-visible {\n        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));\n        background: transparent !important;\n        opacity: 1;\n      }\n      #top-settings-holder > .tle-sidebar-info .tle-info-item[data-jump=\"false\"] .tle-info-arrow { display: none; }\n      #top-settings-holder > .tle-sidebar-info .tle-info-empty {\n        margin: 2px 6px;\n        font-size: .8em;\n        opacity: .65;\n      }\n";
  (doc.head || doc.documentElement).appendChild(style);

  const station = doc.createElement('section');
  station.className = 'tle-sidebar-info tle-v3-sidebar-info';
  station.setAttribute('aria-label', '侧栏信息站');
  station.hidden = true;
  station.dataset.tleOwner = 'information-station';
  const rows = doc.createElement('div');
  rows.className = 'tle-v3-info-list';
  station.appendChild(rows);
  const engineHubEntry = holder.querySelector(':scope > #tle-nav-entry');
  if (engineHubEntry) holder.insertBefore(station, engineHubEntry);
  else holder.appendChild(station);

  const unregisterSurface = surfaces.register('information-station', station);
  const unregisterProviders = [];
  const PROVIDERS = Object.freeze([
    { id: 'preset', key: 'preset', label: '当前预设', order: 10, panelId: 'preset', catalogId: 'preset', quick: true, jump: true },
    { id: 'api', key: 'api', label: 'API 连接与模型', order: 20, panelId: 'api', catalogId: 'api', quick: true, jump: true },
    { id: 'reasoning', key: 'reasoning', label: '当前推理格式', order: 30, panelId: 'reasoning', catalogId: 'reasoning', quick: true, jump: true },
    { id: 'world-info', key: 'worldInfo', label: '全局世界书', order: 40, panelId: 'worldInfo', catalogId: 'worldInfo', quick: true, jump: true },
    { id: 'theme', key: 'theme', label: '当前 UI 主题', order: 50, panelId: 'theme', catalogId: 'theme', quick: true, jump: true },
    { id: 'character', key: 'character', label: '当前角色', order: 60, panelId: 'character', catalogId: 'character', quick: true, jump: true },
    { id: 'character-world-book', key: 'characterWorldBook', label: '当前角色世界书', order: 70, panelId: 'characterWorldBook', catalogId: null, quick: false, jump: true },
  ]);
  const providerById = new Map(PROVIDERS.map(item => [item.id, item]));
  function normalizeSettings(raw) {
    const result = Object.create(null);
    for (const provider of PROVIDERS) {
      const saved = raw && typeof raw === 'object' ? raw[provider.key] : null;
      result[provider.key] = saved && typeof saved === 'object'
        ? {
          visible: saved.visible !== false,
          jump: provider.jump && saved.jump !== false,
          quick: provider.quick && saved.quick === true,
        }
        : { visible: true, jump: provider.jump, quick: provider.quick };
    }
    return result;
  }
  function readLegacySettings() {
    try {
      const raw = host.getLegacyStorageItem('tle.sidebarInfo.v1');
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      context.reportError(error, { action: 'information.settings.legacy-read' });
      return null;
    }
  }
  const migratedSettings = context.settings.get('config', null);
  const providerSettings = normalizeSettings(
    migratedSettings && typeof migratedSettings === 'object' ? migratedSettings : readLegacySettings(),
  );
  function getSettings() {
    return Object.freeze(Object.fromEntries(PROVIDERS.map(provider => [
      provider.id, Object.freeze({ ...providerSettings[provider.key] }),
    ])));
  }
  function getRenderSettings(id) {
    const provider = providerById.get(String(id || ''));
    return provider
      ? providerSettings[provider.key]
      : { visible: true, quick: false, jump: true };
  }
  function persistSettings() {
    context.settings.set('config', providerSettings);
  }
  function setProviderSetting(id, key, value) {
    const provider = providerById.get(String(id || ''));
    if (!provider || !['visible', 'quick', 'jump'].includes(String(key || ''))
      || typeof value !== 'boolean') return false;
    if (key === 'quick' && !provider.quick) return false;
    if (key === 'jump' && !provider.jump) return false;
    const previous = providerSettings[provider.key][key];
    providerSettings[provider.key][key] = value;
    try {
      persistSettings();
      closeQuickPicker(false);
      render();
      return true;
    } catch (error) {
      providerSettings[provider.key][key] = previous;
      context.reportError(error, { action: 'information.settings.write', item: provider.id, setting: key });
      return false;
    }
  }
  function selectedLabel(selectorList) {
    for (const selector of selectorList) {
      const nodes = [...doc.querySelectorAll(selector)];
      if (!nodes.length) continue;
      const ranked = nodes.map((node, index) => {
        const value = node.tagName === 'SELECT'
          ? String(node.selectedOptions?.[0]?.textContent || node.selectedOptions?.[0]?.label || node.value || '').trim()
          : String(node.value || node.textContent || node.getAttribute('aria-label') || '').trim();
        let visible = false;
        try {
          const rect = node.getBoundingClientRect();
          const style = host.hostWindow.getComputedStyle?.(node);
          visible = Boolean(node.getClientRects().length && rect.width > 0 && rect.height > 0
            && style?.display !== 'none' && style?.visibility !== 'hidden');
        } catch {}
        return { value, visible, index };
      }).filter(item => item.value);
      ranked.sort((a, b) => Number(b.visible) - Number(a.visible) || a.index - b.index);
      if (ranked[0]?.value) return ranked[0].value;
    }
    return '';
  }
  let tavernContextSnapshot = null;
  let tavernContextRead = false;
  function getTavernContext() {
    if (tavernContextRead) return tavernContextSnapshot;
    tavernContextRead = true;
    try { tavernContextSnapshot = host.getNavigationContext(); }
    catch { tavernContextSnapshot = null; }
    return tavernContextSnapshot;
  }
  function readPreset() {
    return selectedLabel([
      '#settings_preset_openai', '#settings_preset_textgenerationwebui',
      '#settings_preset', '[data-preset-name]',
    ]) || '未读取';
  }
  function readApi() {
    const profile = selectedLabel(['#rm_api_block #connection_profiles', '#connection_profiles']);
    const source = selectedLabel(['#rm_api_block #chat_completion_source', '#chat_completion_source']);
    const apiPanel = doc.querySelector('#rm_api_block');
    let model = '';
    if (apiPanel) {
      const candidates = [...apiPanel.querySelectorAll('select')].filter(select => {
        if (select.id === 'connection_profiles' || select.id === 'chat_completion_source' || select.disabled) return false;
        const id = String(select.id || '').toLowerCase();
        const label = select.labels?.[0]?.textContent || select.getAttribute('aria-label') || '';
        if (!/model/i.test(id) && !/model|模型/i.test(label)) return false;
        for (let node = select; node && node !== apiPanel; node = node.parentElement) {
          if (node.hidden) return false;
          try { if (host.hostWindow.getComputedStyle?.(node)?.display === 'none') return false; } catch {}
        }
        return true;
      });
      const active = candidates.find(select => {
        try { return Boolean(select.getClientRects().length && select.getBoundingClientRect().width > 0); }
        catch { return false; }
      }) || candidates[0];
      model = String(active?.selectedOptions?.[0]?.textContent || '').trim();
    }
    return [profile || '未读取到连接配置', model || source || '未读取到模型'].join(' · ');
  }
  function readReasoning() {
    const current = selectedLabel(['#reasoning_select', '#reasoning_format_select', '#reasoning_format']);
    if (current) {
      try { host.setLegacyStorageItem('tle.sidebarInfo.reasoningFormat.v1', current); } catch {}
      return current;
    }
    const context = getTavernContext();
    const active = String(context?.powerUserSettings?.reasoning?.name || '').trim();
    if (active) return active;
    try {
      return String(host.getLegacyStorageItem('tle.sidebarInfo.reasoningFormat.v1') || '').trim() || '未读取';
    } catch { return '未读取'; }
  }
  function readWorldInfo() {
    return selectedLabel(['#WorldInfo #world_info', '#world_info', '#world_editor_select']) || '未选择全局世界书';
  }
  function readTheme() {
    const context = getTavernContext();
    const active = String(context?.powerUserSettings?.theme || '').trim();
    return active || selectedLabel(['#themes']) || '未读取';
  }
  function readCharacter() {
    const context = getTavernContext();
    if (!context) return '未读取';
    if (context.groupId != null) {
      const group = context.groups?.find(item => String(item.id) === String(context.groupId));
      return group?.name ? '群组：' + group.name : '当前群聊';
    }
    const character = context.characters?.[Number(context.characterId)];
    return String(character?.name || '未选择角色');
  }
  function readCharacterWorldBook() {
    const context = getTavernContext();
    if (!context) return '未读取';
    if (context.groupId != null) return '群聊不适用';
    const character = context.characters?.[Number(context.characterId)];
    const world = String(character?.data?.extensions?.world || '').trim();
    return world || '未绑定';
  }
  function readPersona() {
    const context = getTavernContext();
    return String(context?.name1 || doc.querySelector('#your_name')?.value || doc.querySelector('#your_name')?.textContent || 'User').trim();
  }
  function registerProvider(id, label, order, panelId, read) {
    const routeId = 'information.' + id;
    const unregisterRoute = uiRouter.register(routeId, () => {
      if (panelId === 'characterWorldBook') return nativeNavigation.openCharacterWorldBook();
      return nativeNavigation.openPanel(panelId);
    });
    try {
      const unregisterInfo = uiInfo.register({ id, label, order, routeId, read });
      unregisterProviders.push(() => { unregisterInfo(); unregisterRoute(); });
    } catch (error) {
      unregisterRoute();
      throw error;
    }
  }
  registerProvider('preset', '当前预设', 10, 'preset', readPreset);
  registerProvider('api', 'API 连接与模型', 20, 'api', readApi);
  registerProvider('reasoning', '当前推理格式', 30, 'reasoning', readReasoning);
  registerProvider('world-info', '全局世界书', 40, 'worldInfo', readWorldInfo);
  registerProvider('theme', '当前 UI 主题', 50, 'theme', readTheme);
  registerProvider('character', '当前角色', 60, 'character', readCharacter);
  registerProvider('character-world-book', '当前角色世界书', 70, 'characterWorldBook', readCharacterWorldBook);

  function activateInfo(id) {
    const state = surfaces.getState();
    if (station.hidden || station.hasAttribute('inert')
      || (state.ownerId && state.ownerId !== 'information-station'
        && !PERSISTENT_DRAWER_OWNERS.has(state.ownerId))) return false;
    try { return uiInfo.activate(id, { source: 'information-station' }); }
    catch (error) {
      context.reportError(error, { action: 'information.activate', item: id });
      return false;
    }
  }

  let activeQuickPanel = null;
  function closeQuickPicker(restoreFocus = false) {
    activeQuickPanel = null;
    return quickUI.closePanel(restoreFocus);
  }
  function openQuickPicker(id, trigger) {
    const provider = providerById.get(String(id || ''));
    if (!provider?.quick || !provider.catalogId || !providerSettings[provider.key].quick) return false;
    const moduleName = 'information.quick.' + provider.id;
    if (quickUI.getCurrentPanelModule() === moduleName) {
      closeQuickPicker();
      return true;
    }
    closeQuickPicker(false);
    const current = quickUI.makePanel(provider.label + ' · 快速切换', trigger, moduleName);
    activeQuickPanel = current;
    current.abort.signal.addEventListener('abort', () => {
      if (activeQuickPanel === current) activeQuickPanel = null;
    }, { once: true });

    const search = doc.createElement('input');
    search.type = 'search';
    search.className = 'text_pole tle-v3-info-quick-search';
    search.placeholder = provider.id === 'character' ? '搜索角色…' : '搜索选项…';
    search.setAttribute('aria-label', search.placeholder);
    search.autocomplete = 'off';
    const list = doc.createElement('div');
    list.className = 'tle-v3-info-quick-list';
    list.setAttribute('role', 'list');
    const status = doc.createElement('small');
    status.setAttribute('role', 'status');
    status.textContent = '正在读取…';
    const footer = doc.createElement('div');
    footer.className = 'tle-v3-info-quick-footer';
    let entries = [];
    let busy = false;
    let request = 0;
    let load = async () => false;
    const refreshButton = quickUI.button('刷新', () => { void load(); });
    footer.appendChild(refreshButton);
    if (providerSettings[provider.key].jump) {
      const jumpButton = quickUI.button('跳转原面板', () => {
        closeQuickPicker(false);
        activateInfo(provider.id);
      });
      footer.appendChild(jumpButton);
    }
    current.body.append(search, list, status, footer);

    function renderChoices() {
      if (!quickUI.isCurrentPanel(current)) return;
      const query = search.value.trim().toLocaleLowerCase();
      const groupData = resourceCatalog.readGroups();
      const groups = resourceCatalog.groupsFor(groupData, provider.catalogId);
      const sections = [...groups, { id: '', name: '未分组', icon: '', collapsed: false }];
      const sectionsById = new Map(sections.map(group => [group.id, group]));
      const grouped = new Map();
      let matchCount = 0;
      for (const item of entries) {
        const groupId = resourceCatalog.assignmentFor(groupData, provider.catalogId, item.key, item.legacyKey);
        const group = sectionsById.get(groupId) || sectionsById.get('');
        const haystack = [item.label, item.detail, item.section, item.search, group.name]
          .filter(Boolean).join(' ').toLocaleLowerCase();
        if (query && !haystack.includes(query)) continue;
        if (!grouped.has(group.id)) grouped.set(group.id, []);
        grouped.get(group.id).push(item);
        matchCount++;
      }
      list.replaceChildren();
      for (const group of sections) {
        const matches = grouped.get(group.id) || [];
        if (!matches.length) continue;
        const details = doc.createElement('details');
        details.className = 'tle-v3-info-quick-group';
        details.open = Boolean(query) || group.collapsed !== true;
        const summary = doc.createElement('summary');
        summary.className = 'tle-v3-info-quick-section';
        summary.textContent = resourceCatalog.groupLabel(group) + '（' + matches.length + '）';
        details.appendChild(summary);
        for (const item of matches) {
          const button = doc.createElement('button');
          button.type = 'button';
          button.className = 'menu_button tle-v3-info-quick-option';
          button.dataset.quickKey = String(item.key || '');
          button.disabled = busy || item.disabled === true;
          button.setAttribute('aria-pressed', String(item.selected === true));
          const copy = doc.createElement('span');
          copy.className = 'tle-v3-info-quick-option-copy';
          const label = doc.createElement('span');
          label.textContent = (item.selected ? '✓ ' : '') + String(item.label || item.value || '未命名选项');
          copy.appendChild(label);
          if (item.detail) {
            const detail = doc.createElement('small');
            detail.textContent = String(item.detail);
            copy.appendChild(detail);
          }
          const marker = doc.createElement('span');
          marker.setAttribute('aria-hidden', 'true');
          marker.textContent = item.selected ? '✓' : '›';
          button.append(copy, marker);
          button.addEventListener('click', () => { void choose(item); }, { signal: current.abort.signal });
          details.appendChild(button);
        }
        list.appendChild(details);
      }
      if (!matchCount) {
        const empty = doc.createElement('p');
        empty.textContent = entries.length ? '没有匹配的选项。' : '没有可用选项。';
        list.appendChild(empty);
      }
      status.textContent = busy ? '正在处理…'
        : entries.length ? String(matchCount) + ' / ' + String(entries.length) + ' 项'
        : '未读取到可用选项，可刷新或跳转原面板。';
    }

    async function choose(item) {
      if (busy || item.disabled || !quickUI.isCurrentPanel(current)) return;
      busy = true;
      renderChoices();
      try {
        const fresh = await resourceCatalog.list(provider.catalogId, { mount: false });
        if (!quickUI.isCurrentPanel(current)) return;
        const choice = fresh.find(candidate => candidate.key === item.key
          && candidate.value === item.value && candidate.disabled !== true);
        if (!choice) throw new Error('选项已变化或不可用，请刷新列表。');
        await resourceCatalog.apply(provider.catalogId, choice);
        if (!quickUI.isCurrentPanel(current)) return;
        if (choice.multiple === true || provider.catalogId === 'api') {
          busy = false;
          await load();
        } else {
          closeQuickPicker(false);
        }
      } catch (error) {
        busy = false;
        context.reportError(error, { action: 'information.quick.apply', item: provider.id });
        renderChoices();
        if (quickUI.isCurrentPanel(current)) status.textContent = '切换失败：' + (error?.message || error);
      }
    }

    load = async () => {
      if (!quickUI.isCurrentPanel(current)) return false;
      const token = ++request;
      busy = true;
      status.textContent = '正在读取…';
      try {
        const result = await resourceCatalog.list(provider.catalogId, { mount: true });
        if (!quickUI.isCurrentPanel(current) || token !== request) return false;
        entries = Array.isArray(result) ? result : [];
        busy = false;
        renderChoices();
        return true;
      } catch (error) {
        if (!quickUI.isCurrentPanel(current) || token !== request) return false;
        busy = false;
        entries = [];
        status.textContent = '读取失败：' + (error?.message || error);
        return false;
      }
    };
    search.addEventListener('input', event => {
      if (!event.isComposing) renderChoices();
    }, { signal: current.abort.signal });
    search.addEventListener('compositionend', renderChoices, { signal: current.abort.signal });
    void load();
    return true;
  }

  function render() {
    tavernContextSnapshot = null;
    tavernContextRead = false;
    const ownerId = surfaces.getState().ownerId;
    const visible = uiNavigation.getMode() === 'info'
      && (!ownerId || ownerId === 'information-station');
    if (!visible) {
      station.hidden = true;
      return;
    }
    const snapshot = uiInfo.snapshot().filter(item => getRenderSettings(item.id).visible);
    station.hidden = snapshot.length === 0;
    if (station.hidden) return;

    const existing = new Map([...rows.children].map(node => [node.dataset.infoId, node]));
    for (const item of snapshot) {
      let row = existing.get(item.id);
      if (!row) {
        row = doc.createElement('div');
        row.className = 'tle-info-item tle-v3-info-row';
        row.dataset.infoId = item.id;
        const copy = doc.createElement('button');
        copy.type = 'button';
        copy.className = 'tle-info-copy tle-v3-info-copy';
        copy.addEventListener('click', () => {
          const setting = getRenderSettings(item.id);
          if (setting.quick && providerById.has(item.id)) openQuickPicker(item.id, copy);
          else if (setting.jump) activateInfo(item.id);
        });
        const title = doc.createElement('span');
        title.className = 'tle-info-title tle-v3-info-title';
        const value = doc.createElement('span');
        value.className = 'tle-info-value tle-v3-info-value';
        copy.append(title, value);
        row.appendChild(copy);
        const jump = doc.createElement('button');
        jump.type = 'button';
        jump.className = 'tle-info-arrow tle-v3-info-jump fa-solid fa-chevron-right';
        jump.setAttribute('aria-label', '跳转到' + item.label);
        jump.addEventListener('click', () => {
          if (item.routeId && getRenderSettings(item.id).jump) {
            closeQuickPicker(false);
            activateInfo(item.id);
          }
        });
        row.appendChild(jump);
        rows.appendChild(row);
      }
      const setting = getRenderSettings(item.id);
      const main = row.querySelector('.tle-v3-info-copy');
      const jump = row.querySelector('.tle-v3-info-jump');
      main.disabled = !setting.quick && !setting.jump;
      main.setAttribute('aria-haspopup', setting.quick ? 'dialog' : 'false');
      main.setAttribute('aria-expanded', String(quickUI.getCurrentPanelModule() === 'information.quick.' + item.id));
      if (jump) jump.hidden = !item.routeId || !setting.jump;
      row.dataset.quick = String(setting.quick);
      row.dataset.jump = String(setting.jump);
      row.querySelector('.tle-v3-info-title').textContent = item.label;
      row.querySelector('.tle-v3-info-value').textContent = item.error ? '暂不可用' : (item.value || '—');
      existing.delete(item.id);
    }
    for (const stale of existing.values()) stale.remove();
  }

  const unsubscribeInfo = uiInfo.subscribe(render);
  const unsubscribeNavigation = uiNavigation.subscribe(render);
  const onChange = () => render();
  doc.addEventListener('change', onChange, { signal: context.signal });
  doc.addEventListener('input', onChange, { signal: context.signal });
  let unsubscribeHostEvents = () => false;
  try { unsubscribeHostEvents = host.subscribeNavigationEvents(onChange); } catch {}
  const observer = host.hostWindow.MutationObserver ? new host.hostWindow.MutationObserver(records => {
    const relevant = records.some(record => {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (!target || station.contains(target) || target.closest?.('.tle-v3-sidebar-info')
        || target.closest?.('#chat, #chat-container, #chat-messages, .mes')) return false;
      if (target.closest?.('#top-settings-holder, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement')) return true;
      return [...(record.addedNodes || [])].some(node => {
        if (node.nodeType !== 1) return false;
        return node.matches?.('.drawer, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement')
          || Boolean(node.querySelector?.('#rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement'));
      });
    });
    if (relevant) render();
  }) : null;
  const observedRoots = new Set([
    holder,
    ...doc.querySelectorAll('#rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement'),
  ]);
  for (const root of observedRoots) {
    try { observer?.observe(root, { childList: true, subtree: true }); } catch {}
  }
  render();

  const api = Object.freeze({ getSettings, setProviderSetting, refresh: render });
  function dispose() {
    // Core invalidates service views and closes Quick UI through the module AbortSignal.
    observer?.disconnect();
    doc.removeEventListener('change', onChange);
    doc.removeEventListener('input', onChange);
    try { unsubscribeHostEvents?.(); } catch {}
    for (const unregister of unregisterProviders.reverse()) {
      try { unregister(); } catch {}
    }
    unsubscribeNavigation();
    unsubscribeInfo();
    unregisterSurface();
    station.remove();
    style.remove();
  }
  return Object.freeze({ api, dispose });
}

export const INFORMATION_STATION_PACKAGE = Object.freeze({
  id: 'information-station',
  apiVersion: 3,
  dependencies: Object.freeze([]),
  description: 'Independent information station rendering Core-registered status providers.',
});
