const STYLE_ID = 'tle-information-station-style';
const PERSISTENT_DRAWER_OWNERS = new Set(['organizer', 'engine-hub']);

const STYLE = `
#top-settings-holder > .tle-sidebar-info[hidden],
#top-settings-holder > .tle-sidebar-info .tle-info-item[hidden] { display: none !important; }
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


#top-settings-holder > .tle-sidebar-info .tle-info-streaming-mode {
  grid-template-columns: auto auto;
  justify-content: start;
}
#top-settings-holder > .tle-sidebar-info .tle-info-streaming-mode .tle-info-title {
  max-width: none;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  margin: 0;
  padding: 2px 9px;
  border: 1px solid color-mix(in srgb, var(--SmartThemeBodyColor, currentColor) 28%, transparent);
  border-radius: 999px;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  box-shadow: none;
  font: inherit;
  line-height: 1.2;
  opacity: .62;
  cursor: pointer;
  transition: background-color .16s ease, border-color .16s ease, color .16s ease, opacity .16s ease;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state {
  font-size: 0.8em;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state:hover,
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state:focus-visible {
  opacity: 1;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state.is-streaming {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  border-color: var(--SmartThemeQuoteColor, currentColor);
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 14%, transparent);
  opacity: 1;
}
#top-settings-holder > .tle-sidebar-info button.tle-info-stream-state:disabled {
  cursor: default;
  opacity: .5;
}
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
  style.textContent = STYLE;
  (doc.head || doc.documentElement).appendChild(style);

  const station = doc.createElement('section');
  station.className = 'tle-sidebar-info';
  station.setAttribute('aria-label', '侧栏信息站');
  station.hidden = true;
  station.dataset.tleOwner = 'information-station';
  const streamingModeRow = doc.createElement('div');
  streamingModeRow.className = 'tle-info-item tle-info-streaming-mode';
  streamingModeRow.dataset.infoId = 'streaming-mode';
  const streamingModeTitle = doc.createElement('span');
  streamingModeTitle.className = 'tle-info-title';
  streamingModeTitle.textContent = '当前传输模式';
  const streamingModeButton = doc.createElement('button');
  streamingModeButton.type = 'button';
  streamingModeButton.className = 'tle-info-stream-state';
  streamingModeButton.dataset.tleStreamModeToggle = 'true';
  const streamingModeValue = doc.createElement('span');
  streamingModeValue.className = 'tle-info-stream-state-label';
  streamingModeButton.append(streamingModeValue);
  streamingModeRow.append(streamingModeTitle, streamingModeButton);
  const rows = doc.createElement('div');
  rows.className = 'tle-info-list';
  station.append(streamingModeRow, rows);
  const engineHubEntry = holder.querySelector(':scope > #tle-nav-entry');
  if (engineHubEntry) holder.insertBefore(station, engineHubEntry);
  else holder.appendChild(station);

  const unregisterSurface = surfaces.register('information-station', station);
  const unregisterProviders = [];
  const PROVIDERS = Object.freeze([
    { id: 'preset', key: 'preset', label: '当前预设', order: 10, panelId: 'preset', catalogId: 'preset', quick: true, jump: true },
    { id: 'preset-scheme', key: 'presetScheme', label: '当前预设方案', order: 15, panelId: 'preset', catalogId: 'preset-scheme', quick: false, jump: true },
    { id: 'reasoning', key: 'reasoning', label: '当前推理格式', order: 30, panelId: 'reasoning', catalogId: 'reasoning', quick: true, jump: true },
    { id: 'api', key: 'api', label: '当前模型', order: 20, panelId: 'api', catalogId: 'api', quick: true, jump: true },
    { id: 'world-info', key: 'worldInfo', label: '全局世界书', order: 40, panelId: 'worldInfo', catalogId: 'worldInfo', quick: true, jump: true },
    { id: 'theme', key: 'theme', label: '当前 UI 主题', order: 50, panelId: 'theme', catalogId: 'theme', quick: true, jump: true },
    { id: 'character', key: 'character', label: '当前角色', order: 60, panelId: 'character', catalogId: 'character', quick: true, jump: true },
    { id: 'character-world-book', key: 'characterWorldBook', label: '当前角色世界书', order: 70, panelId: 'characterWorldBook', catalogId: null, quick: false, jump: true },
  ]);
  const providerById = new Map(PROVIDERS.map(item => [item.id, item]));
  function normalizeSettings(raw) {
    const result = Object.create(null);
    for (const provider of PROVIDERS) {
      const saved = raw && typeof raw === 'object'
        ? (raw[provider.key] ?? (provider.id === 'preset-scheme' ? raw.preset : null))
        : null;
      result[provider.key] = saved && typeof saved === 'object'
        ? {
          visible: saved.visible !== false,
          jump: provider.jump && saved.jump !== false,
          quick: provider.quick && saved.quick === true,
        }
        : { visible: true, jump: provider.jump, quick: provider.quick };
    }
    result.streamingShortcutEnabled = raw?.streamingShortcutEnabled !== false;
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
    const result = Object.fromEntries(PROVIDERS.map(provider => [
      provider.id, Object.freeze({ ...providerSettings[provider.key] }),
    ]));
    result.streamingShortcut = Object.freeze({ enabled: providerSettings.streamingShortcutEnabled });
    return Object.freeze(result);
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
      invalidateProviderValues();
      render();
      return true;
    } catch (error) {
      providerSettings[provider.key][key] = previous;
      context.reportError(error, { action: 'information.settings.write', item: provider.id, setting: key });
      return false;
    }
  }
  function setStreamingShortcutEnabled(value) {
    if (typeof value !== 'boolean') return false;
    const previous = providerSettings.streamingShortcutEnabled;
    if (previous === value) return true;
    providerSettings.streamingShortcutEnabled = value;
    try {
      persistSettings();
    } catch (error) {
      providerSettings.streamingShortcutEnabled = previous;
      context.reportError(error, { action: 'information.settings.streaming-shortcut' });
      return false;
    }
    try { render(); }
    catch (error) {
      context.reportError(error, { action: 'information.settings.streaming-shortcut.render' });
    }
    return true;
  }
  function selectedLabel(selectorList) {
    for (const selector of selectorList) {
      const nodes = doc.querySelectorAll(selector);
      if (!nodes.length) continue;
      const readValue = node => node.tagName === 'SELECT'
        ? String(node.selectedOptions?.[0]?.textContent || node.selectedOptions?.[0]?.label || node.value || '').trim()
        : String(node.value || node.textContent || node.getAttribute('aria-label') || '').trim();

      // A unique ID/data selector cannot benefit from visibility ranking. Reading
      // its geometry here forces synchronous layout on every Information Station
      // snapshot (the common preset selector was measured hundreds of times).
      // Preserve the old return semantics: a single match is returned even when
      // its drawer is currently hidden.
      if (nodes.length === 1) {
        const value = readValue(nodes[0]);
        if (value) return value;
        continue;
      }

      // Only ambiguous selectors need visibility ranking. Keep the previous
      // behavior for hosts that expose multiple native controls for one field.
      const ranked = [...nodes].map((node, index) => {
        const value = readValue(node);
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
  // Layout-only renders reuse provider values. Host navigation/input/mutations,
  // provider invalidation and explicit refresh clear this cache.
  const providerReadCache = new Map();
  let tavernContextSnapshot = null;
  let tavernContextRead = false;
  let renderFrame = 0;
  function invalidateProviderValues() {
    schemeRevision++;
    providerReadCache.clear();
    tavernContextSnapshot = null;
    tavernContextRead = false;
  }
  function getTavernContext() {
    if (tavernContextRead) return tavernContextSnapshot;
    tavernContextRead = true;
    try { tavernContextSnapshot = host.getInformationContext(); }
    catch { tavernContextSnapshot = null; }
    return tavernContextSnapshot;
  }
  function readPreset() {
    return selectedLabel([
      '#settings_preset_openai', '#settings_preset_textgenerationwebui',
      '#settings_preset', '[data-preset-name]',
    ]) || '未读取';
  }
  const schemeButton = () => doc.querySelector('[data-tle-preset-scheme-entry]');
  let schemeRevision = 0;
  let schemeReadState = null;
  function readScheme() {
    const bridge = schemeButton()?.tlePresetSchemes;
    if (!bridge) {
      schemeReadState = null;
      return '预设配套未就绪';
    }
    const name = readPreset();
    // Reuse the last result for the same preset/bridge. Layout renders and
    // unrelated Information Station invalidations must not restart async reads.
    if (schemeReadState?.bridge === bridge && schemeReadState.name === name) {
      return schemeReadState.label || '读取中…';
    }
    const revision = ++schemeRevision;
    schemeReadState = { bridge, name, label: '', revision };
    const update = label => {
      if (context.signal.aborted || revision !== schemeRevision
        || schemeReadState?.revision !== revision
        || bridge !== schemeButton()?.tlePresetSchemes) return;
      schemeReadState.label = label;
      providerReadCache.set('preset-scheme', label);
      scheduleRender();
    };
    void bridge.read(name).then(snapshot => {
      const scheme = String(snapshot?.label || '').trim();
      update(scheme || '尚未配置');
    }, () => update('当前状态未读取'));
    return '读取中…';
  }
  function readApi() {
    const apiPanel = doc.querySelector('#rm_api_block');
    let model = '';
    if (apiPanel) {
      // Native API controls often share the same wrapper chain. Resolve each
      // ancestor once per snapshot, not once for every model selector.
      // This cache is deliberately local: host visibility may change between renders.
      const visibility = new Map();
      function isDisplayed(node) {
        if (!node || node === apiPanel) return true;
        if (visibility.has(node)) return visibility.get(node);
        let displayed = !node.hidden;
        if (displayed) {
          try { displayed = host.hostWindow.getComputedStyle?.(node)?.display !== 'none'; } catch {}
        }
        const result = displayed && isDisplayed(node.parentElement);
        visibility.set(node, result);
        return result;
      }
      const candidates = [...apiPanel.querySelectorAll('select')].filter(select => {
        if (select.id === 'connection_profiles' || select.id === 'chat_completion_source' || select.disabled) return false;
        const id = String(select.id || '').toLowerCase();
        const label = select.labels?.[0]?.textContent || select.getAttribute('aria-label') || '';
        if (!/model/i.test(id) && !/model|模型/i.test(label)) return false;
        return isDisplayed(select);
      });
      // A single candidate is already the only model control that passed the
      // native panel/hidden-ancestor filters. Do not force layout just to rank it.
      const active = candidates.length === 1 ? candidates[0] : candidates.find(select => {
        try { return Boolean(select.getClientRects().length && select.getBoundingClientRect().width > 0); }
        catch { return false; }
      }) || candidates[0];
      model = String(active?.selectedOptions?.[0]?.textContent || '').trim();
    }
    return model || '未读取到模型';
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
      return context.group?.name ? '群组：' + context.group.name : '当前群聊';
    }
    return String(context.character?.name || '未选择角色');
  }
  function readCharacterWorldBook() {
    const context = getTavernContext();
    if (!context) return '未读取';
    if (context.groupId != null) return '群聊不适用';
    const world = String(context.character?.world || '').trim();
    return world || '未绑定';
  }
  function readPersona() {
    const context = getTavernContext();
    return String(context?.name1 || doc.querySelector('#your_name')?.value || doc.querySelector('#your_name')?.textContent || 'User').trim();
  }
  function registerProvider(id, label, order, panelId, read) {
    const routeId = 'information.' + id;
    const unregisterRoute = uiRouter.register(routeId, () => {
      if (id === 'preset-scheme') {
        const entry = schemeButton();
        if (!entry) return false;
        entry.click();
        return true;
      }
      if (panelId === 'characterWorldBook') return nativeNavigation.openCharacterWorldBook();
      return nativeNavigation.openPanel(panelId);
    });
    try {
      const cachedRead = () => {
        if (providerReadCache.has(id)) return providerReadCache.get(id);
        const value = read();
        providerReadCache.set(id, value);
        return value;
      };
      const unregisterInfo = uiInfo.register({ id, label, order, routeId, read: cachedRead });
      unregisterProviders.push(() => {
        providerReadCache.delete(id);
        unregisterInfo();
        unregisterRoute();
      });
    } catch (error) {
      unregisterRoute();
      throw error;
    }
  }
  registerProvider('preset', '当前预设', 10, 'preset', readPreset);
  registerProvider('preset-scheme', '当前预设方案', 15, 'preset', readScheme);
  registerProvider('reasoning', '当前推理格式', 30, 'reasoning', readReasoning);
  registerProvider('api', '当前模型', 20, 'api', readApi);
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
    if (!provider || !getRenderSettings(id).quick) return false;
    const moduleName = 'information.quick.' + id;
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
    search.className = 'tle-search-field text_pole';
    search.placeholder = provider.id === 'character' ? '搜索角色…' : '搜索选项或分组…';
    search.autocomplete = 'off';
    search.spellcheck = false;
    search.setAttribute('aria-label', '搜索' + provider.label);

    const searchWrap = doc.createElement('div');
    searchWrap.className = 'tle-search-field-wrap';
    const searchIcon = doc.createElement('i');
    searchIcon.className = 'fa-solid fa-magnifying-glass';
    searchIcon.setAttribute('aria-hidden', 'true');
    searchWrap.append(searchIcon, search);

    const list = doc.createElement('div');
    list.className = 'flex-container flexFlowColumn flexNoGap scrollableInner';
    list.setAttribute('role', 'group');
    list.style.overflowY = 'auto';
    list.style.minHeight = '0';
    list.style.flex = '1 1 auto';

    const status = doc.createElement('small');
    status.setAttribute('role', 'status');
    status.textContent = '正在读取…';

    const footer = doc.createElement('div');
    footer.className = 'flex-container';

    let entries = [];
    let busy = false;
    let mountCatalogOnLoad = true;
    let load = async () => false;

    async function loadEntries() {
      const mount = mountCatalogOnLoad;
      mountCatalogOnLoad = false;
      if (id === 'preset-scheme') {
        const bridge = schemeButton()?.tlePresetSchemes;
        if (!bridge) throw new Error('请先启用或更新预设配套。');
        return (await bridge.read(readPreset())).entries;
      }
      return resourceCatalog.list(provider.catalogId, { mount });
    }
    const refreshButton = quickUI.button('刷新', () => { void load(); });
    refreshButton.classList.remove('menu_button_icon');
    footer.appendChild(refreshButton);
    if (getRenderSettings(id).jump) {
      const jumpButton = quickUI.button(id === 'preset-scheme' ? '管理方案' : '跳转原面板', () => {
        closeQuickPicker();
        activateInfo(id);
      });
      jumpButton.classList.remove('menu_button_icon');
      footer.appendChild(jumpButton);
    }
    current.body.append(searchWrap, list, status, footer);

    const groupState = id === 'preset-scheme' ? [] : resourceCatalog.groupsFor(resourceCatalog.readGroups(), provider.catalogId);
    const collapsed = new Set(groupState.filter(group => group.collapsed).map(group => group.id));

    function renderChoicesImpl() {
      if (!quickUI.isCurrentPanel(current)) return;
      const query = search.value.trim().toLocaleLowerCase();
      const groupData = id === 'preset-scheme' ? null : resourceCatalog.readGroups();
      const groups = groupData ? resourceCatalog.groupsFor(groupData, provider.catalogId) : [];
      const grouped = new Map(groups.map(group => [group.id, []]));
      grouped.set('ungrouped', []);
      const groupById = new Map(groups.map(group => [group.id, group]));
      for (const item of entries) {
        const groupId = groupData && resourceCatalog.assignmentFor(groupData, provider.catalogId, item.key, item.legacyKey);
        const group = groupById.get(groupId) ? groupId : 'ungrouped';
        const haystack = [item.label, item.detail, item.section, item.search, groupById.get(group)?.name]
          .filter(Boolean).join(' ').toLocaleLowerCase();
        if (!query || haystack.includes(query)) grouped.get(group).push(item);
      }

      const fragment = doc.createDocumentFragment();
      let total = 0;
      const sections = [...groups, { id: 'ungrouped', name: '未分组', icon: '', collapsed: false }];
      for (const group of sections) {
        const matches = grouped.get(group.id) || [];
        if (!matches.length) continue;
        total += matches.length;
        const details = doc.createElement('details');
        details.className = 'wide100p';
        details.open = Boolean(query) || !collapsed.has(group.id);
        const summary = doc.createElement('summary');
        summary.className = 'inline-drawer-header';
        const groupLabel = id === 'preset-scheme' ? '条目方案' : group.id === 'ungrouped'
          ? '未分组'
          : resourceCatalog.groupLabel(group);
        summary.textContent = groupLabel + '（' + matches.length + '）';
        details.appendChild(summary);
        details.addEventListener('toggle', () => {
          if (search.value.trim()) return;
          if (details.open) collapsed.delete(group.id);
          else collapsed.add(group.id);
        }, { signal: current.abort.signal });

        for (const item of matches) {
          const button = quickUI.button('', () => { void choose(item); }, 'tle-quick-option');
          button.classList.remove('menu_button_icon');
          button.dataset.quickKey = String(item.key ?? item.value ?? item.id ?? '');
          button.setAttribute('aria-pressed', String(item.selected === true));
          button.disabled = busy || item.disabled === true;
          if (item.detail) button.title = item.detail;

          const row = doc.createElement('span');
          row.className = 'tle-quick-option-row';
          if (item.avatarUrl) {
            const avatar = doc.createElement('span');
            avatar.className = 'tle-quick-avatar';
            if (item.avatarKind) avatar.dataset.kind = item.avatarKind;
            const image = doc.createElement('img');
            image.src = item.avatarUrl;
            image.alt = '';
            image.loading = 'lazy';
            avatar.appendChild(image);
            row.appendChild(avatar);
          }
          const copy = doc.createElement('span');
          copy.className = 'tle-quick-option-copy';
          const name = doc.createElement('span');
          name.className = 'tle-quick-option-name';
          const prefix = item.selected === true ? '✓ ' : '';
          const section = item.section ? item.section + ' · ' : '';
          name.textContent = prefix + section + (item.label || item.value || '未命名选项');
          copy.appendChild(name);
          if (item.detail) {
            const detail = doc.createElement('small');
            detail.textContent = item.detail;
            copy.appendChild(detail);
          }
          if (Array.isArray(item.tags) && item.tags.length) {
            const tags = doc.createElement('span');
            tags.className = 'tle-quick-tags';
            for (const tagText of item.tags) {
              const tag = doc.createElement('small');
              tag.className = 'tle-quick-tag';
              tag.textContent = String(tagText);
              tags.appendChild(tag);
            }
            copy.appendChild(tags);
          }
          row.appendChild(copy);
          button.appendChild(row);
          details.appendChild(button);
        }
        fragment.appendChild(details);
      }
      if (!total) {
        const empty = doc.createElement('p');
        empty.className = 'tle-muted';
        empty.textContent = entries.length ? '没有匹配的选项。' : '没有可用选项。';
        fragment.appendChild(empty);
      }
      list.replaceChildren(fragment);
      const countLabel = provider.catalogId === 'worldInfo'
        ? ' 项 · 点击勾选或取消，保留其他世界书'
        : ' 项';
      status.textContent = entries.length ? total + countLabel : '未读取到可用选项，可刷新或跳转原面板。';
    }

    const renderChoices = () => context.performanceSampler?.measure
      ? context.performanceSampler.measure('information.quick.render', renderChoicesImpl)
      : renderChoicesImpl();

    async function choose(item) {
      if (busy || item.disabled) return;
      const key = String(item.key ?? item.value ?? item.id ?? '');
      let statusAfterRender = '';
      busy = true;
      for (const button of list.querySelectorAll('button[data-quick-key]')) button.disabled = true;
      status.textContent = '正在应用…';
      try {
        const fresh = await loadEntries();
        const candidate = fresh.find(entry => String(entry.key ?? entry.value ?? entry.id ?? '') === key);
        if (!candidate) {
          entries = fresh;
          statusAfterRender = '选项已变化，请重新选择。';
          return;
        }
        if (id === 'preset-scheme') {
          if (!quickUI.isCurrentPanel(current) || item.presetName !== candidate.presetName) return;
          await schemeButton().tlePresetSchemes.choose(item.presetName, key);
        } else await resourceCatalog.apply(provider.catalogId, candidate);
        if (!quickUI.isCurrentPanel(current)) return;
        if (provider.catalogId === 'api' || provider.catalogId === 'worldInfo') {
          entries = await loadEntries();
        } else {
          closeQuickPicker();
        }
      } catch (error) {
        statusAfterRender = error?.message || '操作失败。';
      } finally {
        if (id === 'preset-scheme' || id === 'preset') { invalidateProviderValues(); scheduleRender(); }
        busy = false;
        renderChoices();
        if (statusAfterRender && quickUI.isCurrentPanel(current)) status.textContent = statusAfterRender;
      }
    }

    load = async () => {
      if (busy || !quickUI.isCurrentPanel(current)) return false;
      busy = true;
      status.textContent = '正在读取…';
      for (const button of footer.querySelectorAll('button')) button.disabled = true;
      renderChoices();
      try {
        entries = await loadEntries();
        status.textContent = entries.length ? entries.length + ' 项' : '没有可用选项。';
        renderChoices();
        return true;
      } catch (error) {
        status.textContent = error?.message || '读取失败。';
        list.replaceChildren();
        return false;
      } finally {
        busy = false;
        for (const button of footer.querySelectorAll('button')) button.disabled = false;
        renderChoices();
      }
    };

    search.addEventListener('input', renderChoices, { signal: current.abort.signal });
    search.addEventListener('compositionend', renderChoices, { signal: current.abort.signal });
    current.node.addEventListener('keydown', event => {
      if (event.isComposing || event.keyCode === 229) return;
      const buttons = [...list.querySelectorAll('button[data-quick-key]:not(:disabled)')];
      if (!buttons.length) return;
      const activeIndex = buttons.indexOf(doc.activeElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        buttons[(activeIndex + 1 + buttons.length) % buttons.length].focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        buttons[(activeIndex - 1 + buttons.length) % buttons.length].focus();
      } else if (event.key === 'Enter' && event.target === search) {
        event.preventDefault();
        buttons[0].click();
      }
    }, { signal: current.abort.signal });
    void load();
    return true;
  }

  function readNativeStreamingState() {
    try { return host.getNativeStreamingState(); }
    catch { return { enabled: null, writable: false }; }
  }

  function syncNativeStreamingModeView(state = readNativeStreamingState()) {
    const enabled = typeof state?.enabled === 'boolean' ? state.enabled : null;
    const label = enabled === null ? '不可用' : (enabled ? '流式' : '非流式');
    const active = enabled === true;
    const pressed = enabled === null ? 'mixed' : String(enabled);
    const ariaLabel = enabled === null
      ? '当前传输模式不可用'
      : '当前传输模式 ' + label + '，点击切换为' + (active ? '非流式' : '流式');
    const title = state?.writable && enabled !== null
      ? '点击切换为' + (active ? '非流式' : '流式')
      : '未找到可用的酒馆原生流式输出设置。';

    if (streamingModeValue.textContent !== label) streamingModeValue.textContent = label;
    const disabled = !state?.writable || enabled === null;
    if (streamingModeButton.disabled !== disabled) streamingModeButton.disabled = disabled;
    if (streamingModeButton.classList.contains('is-streaming') !== active) {
      streamingModeButton.classList.toggle('is-streaming', active);
    }
    if (streamingModeButton.getAttribute('aria-pressed') !== pressed) {
      streamingModeButton.setAttribute('aria-pressed', pressed);
    }
    if (streamingModeButton.getAttribute('aria-label') !== ariaLabel) {
      streamingModeButton.setAttribute('aria-label', ariaLabel);
    }
    if (streamingModeButton.title !== title) streamingModeButton.title = title;
    return enabled;
  }

  function toggleNativeStreamingMode() {
    const state = readNativeStreamingState();
    if (!state?.writable || typeof state.enabled !== 'boolean') {
      syncNativeStreamingModeView(state);
      return false;
    }
    try {
      host.setNativeStreamingEnabled(!state.enabled);
    } catch (error) {
      host.notify?.('error', error?.message || '传输模式切换失败。', 'TLE');
      syncNativeStreamingModeView();
      return false;
    }
    syncNativeStreamingModeView();
    return true;
  }

  function syncStreamingShortcutVisibility(row) {
    if (row && row.hidden !== !providerSettings.streamingShortcutEnabled) {
      row.hidden = !providerSettings.streamingShortcutEnabled;
    }
  }

  function render() {
    syncStreamingShortcutVisibility(streamingModeRow);
    const ownerId = surfaces.getState().ownerId;
    const visible = uiNavigation.getMode() === 'info'
      && (!ownerId || ownerId === 'information-station' || PERSISTENT_DRAWER_OWNERS.has(ownerId));
    if (!visible) {
      if (!station.hidden) station.hidden = true;
      if (station.getAttribute('aria-hidden') !== 'true') station.setAttribute('aria-hidden', 'true');
      return;
    }

    const visibleIds = PROVIDERS.filter(provider => getRenderSettings(provider.id).visible)
      .map(provider => provider.id);
    const visibleBuiltInIds = new Set(visibleIds);
    const snapshotIds = uiInfo.list()
      .filter(item => !providerById.has(item.id) || visibleBuiltInIds.has(item.id))
      .map(item => item.id);
    const snapshot = uiInfo.snapshot({ ids: snapshotIds });
    const hidden = snapshot.length === 0 && !providerSettings.streamingShortcutEnabled;
    if (station.hidden !== hidden) station.hidden = hidden;
    const ariaHidden = String(hidden);
    if (station.getAttribute('aria-hidden') !== ariaHidden) station.setAttribute('aria-hidden', ariaHidden);
    if (!streamingModeRow.hidden) syncNativeStreamingModeView();
    const existing = new Map([...rows.children].map(node => [node.dataset.infoId, node]));
    const desiredIds = new Set(snapshot.map(item => item.id));
    for (const [id, row] of existing) {
      if (!desiredIds.has(id)) {
        row.remove();
        existing.delete(id);
      }
    }
    // Registry snapshots already follow provider order. Reconcile in place
    // instead of appending re-enabled items or moving unchanged rows.
    let nextRow = rows.firstElementChild;
    for (const item of snapshot) {
      let row = existing.get(item.id);
      if (!row) {
        row = doc.createElement('div');
        row.className = 'tle-info-item';
        row.dataset.infoId = item.id;
        const copy = doc.createElement('button');
        copy.type = 'button';
        copy.className = 'tle-info-copy';
        copy.addEventListener('click', () => {
          const setting = getRenderSettings(item.id);
          if (setting.quick && providerById.has(item.id)) openQuickPicker(item.id, copy);
          else if (setting.jump) activateInfo(item.id);
        });
        const title = doc.createElement('span');
        title.className = 'tle-info-title';
        const value = doc.createElement('span');
        value.className = 'tle-info-value';
        copy.append(title, value);
        row.appendChild(copy);
        const jump = doc.createElement('button');
        jump.type = 'button';
        jump.className = 'tle-info-arrow fa-solid fa-chevron-right';
        jump.setAttribute('aria-label', '跳转到' + item.label);
        jump.addEventListener('click', () => {
          if (item.routeId && getRenderSettings(item.id).jump) {
            closeQuickPicker(false);
            activateInfo(item.id);
          }
        });
        row.appendChild(jump);
      }
      if (row !== nextRow) rows.insertBefore(row, nextRow);
      nextRow = row.nextElementSibling;

      const setting = getRenderSettings(item.id);
      const main = row.querySelector('.tle-info-copy');
      const jump = row.querySelector('.tle-info-arrow');
      const disabled = !setting.quick && !setting.jump;
      if (main.disabled !== disabled) main.disabled = disabled;
      const hasPopup = setting.quick ? 'dialog' : 'false';
      if (main.getAttribute('aria-haspopup') !== hasPopup) main.setAttribute('aria-haspopup', hasPopup);
      const expanded = String(quickUI.getCurrentPanelModule() === 'information.quick.' + item.id);
      if (main.getAttribute('aria-expanded') !== expanded) main.setAttribute('aria-expanded', expanded);
      const jumpHidden = !item.routeId || !setting.jump;
      if (jump && jump.hidden !== jumpHidden) jump.hidden = jumpHidden;
      const quick = String(setting.quick);
      const jumpSetting = String(setting.jump);
      if (row.dataset.quick !== quick) row.dataset.quick = quick;
      if (row.dataset.jump !== jumpSetting) row.dataset.jump = jumpSetting;
      const title = row.querySelector('.tle-info-title');
      if (title.textContent !== item.label) title.textContent = item.label;
      const value = row.querySelector('.tle-info-value');
      const valueText = item.error ? '暂不可用' : (item.value || '—');
      if (value.textContent !== valueText) value.textContent = valueText;
    }
  }

  streamingModeButton.addEventListener('click', event => {
    event.stopPropagation();
    toggleNativeStreamingMode();
  }, { signal: context.signal });

  function scheduleRender() {
    if (renderFrame || context.signal.aborted) return;
    const requestFrame = host.hostWindow.requestAnimationFrame;
    if (typeof requestFrame !== 'function') {
      render();
      return;
    }
    renderFrame = requestFrame.call(host.hostWindow, () => {
      renderFrame = 0;
      if (!context.signal.aborted) render();
    });
  }

  const unsubscribeInfo = uiInfo.subscribe(event => {
    if (event?.type === 'invalidate') invalidateProviderValues();
    scheduleRender();
  });
  station.addEventListener('tle-preset-scheme-change', () => {
    schemeRevision++;
    schemeReadState = null;
    providerReadCache.delete('preset-scheme');
    scheduleRender();
  }, { signal: context.signal });
  const unsubscribeNavigation = uiNavigation.subscribe(() => {
    providerReadCache.delete('preset-scheme');
    render();
  });
  // A released surface may restore a stale hidden snapshot. Recompute visibility from the current mode.
  const unsubscribeSurfaceChanges = surfaces.subscribe?.(render) || (() => {});
  const nativeInfoChangeRoots = '#top-settings-holder, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement';
  const onChange = event => {
    const target = event?.target?.nodeType === 1 ? event.target : event?.target?.parentElement;
    if (target) {
      if (station.contains(target) || target.closest?.('.tle-sidebar-info')) return;
      if (!target.closest?.(nativeInfoChangeRoots)) return;
    }
    invalidateProviderValues();
    scheduleRender();
  };
  doc.addEventListener('change', onChange, { signal: context.signal });
  doc.addEventListener('input', onChange, { signal: context.signal });
  let unsubscribeHostEvents = () => false;
  try { unsubscribeHostEvents = host.subscribeNavigationEvents(onChange); } catch {}
  const observer = host.hostWindow.MutationObserver ? new host.hostWindow.MutationObserver(records => {
    const relevant = records.some(record => {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (!target || station.contains(target) || target.closest?.('.tle-sidebar-info')
        || target.closest?.('#chat, #chat-container, #chat-messages, .mes')) return false;
      if (target.closest?.('#top-settings-holder, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement')) return true;
      return [...(record.addedNodes || [])].some(node => {
        if (node.nodeType !== 1) return false;
        return node.matches?.('.drawer, #rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement')
          || Boolean(node.querySelector?.('#rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement'));
      });
    });
    if (relevant) {
      invalidateProviderValues();
      scheduleRender();
    }
  }) : null;
  const observedRoots = new Set([
    holder,
    ...doc.querySelectorAll('#rm_api_block, #AdvancedFormatting, #advanced_formatting, #WorldInfo, #user-settings-block, #PersonaManagement'),
  ]);
  for (const root of observedRoots) {
    try { observer?.observe(root, { childList: true, subtree: true }); } catch {}
  }
  render();

  function refresh() {
    invalidateProviderValues();
    render();
  }
  const api = Object.freeze({ getSettings, setProviderSetting, setStreamingShortcutEnabled, refresh });
  function dispose() {
    // Core invalidates service views and closes Quick UI through the module AbortSignal.
    observer?.disconnect();
    if (renderFrame && typeof host.hostWindow.cancelAnimationFrame === 'function') {
      host.hostWindow.cancelAnimationFrame(renderFrame);
    }
    renderFrame = 0;
    doc.removeEventListener('change', onChange);
    doc.removeEventListener('input', onChange);
    try { unsubscribeHostEvents?.(); } catch {}
    for (const unregister of unregisterProviders.reverse()) {
      try { unregister(); } catch {}
    }
    unsubscribeSurfaceChanges();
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
