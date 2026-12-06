const STYLE_ID = 'tle-v3-information-station-style';

const STYLE = `
.tle-v3-sidebar-info {
  display: grid;
  flex: 0 1 auto;
  align-content: start;
  gap: 3px;
  width: 100%;
  min-width: 0;
  max-height: min(38dvh, 320px);
  margin: 4px 0 0;
  padding: 5px 2px 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-top: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
  box-sizing: border-box;
}
.tle-v3-sidebar-info[hidden] { display: none !important; }
.tle-v3-info-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 22px;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 4px 1px;
}
.tle-v3-info-copy {
  display: grid;
  grid-template-columns: minmax(0, .7fr) minmax(0, 1fr);
  align-items: baseline;
  gap: 5px;
  min-width: 0;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: start;
  font: inherit;
}
.tle-v3-info-title {
  min-width: 0;
  overflow: hidden;
  font-size: .78em;
  line-height: 1.25;
  opacity: .58;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tle-v3-info-value {
  min-width: 0;
  overflow: hidden;
  font-size: .9em;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tle-v3-info-jump {
  display: grid;
  place-items: center;
  width: 22px;
  min-width: 22px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  color: inherit;
  background: transparent;
  opacity: .55;
}
.tle-v3-info-jump:hover,
.tle-v3-info-jump:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  opacity: 1;
  outline: none;
}
`;

export function createInformationStationModule(context) {
  const host = context.services.get('host');
  const uiInfo = context.services.get('ui-info');
  const uiNavigation = context.services.get('ui-navigation');
  const uiRouter = context.services.get('ui-router');
  const nativeNavigation = context.services.get('native-navigation');
  const surfaces = context.services.get('ui-surface');
  const doc = host.hostDocument;
  const holder = doc?.getElementById('top-settings-holder');
  if (!holder) throw new Error('信息站初始化失败：未找到原生 #top-settings-holder。');
  if (doc.getElementById(STYLE_ID)) throw new Error('检测到重复的 TLE v3 Information Station 样式。');

  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE;
  (doc.head || doc.documentElement).appendChild(style);

  const station = doc.createElement('section');
  station.className = 'tle-v3-sidebar-info';
  station.setAttribute('aria-label', '侧栏信息站');
  station.hidden = true;
  station.dataset.tleOwner = 'information-station';
  const rows = doc.createElement('div');
  rows.className = 'tle-v3-info-list';
  station.appendChild(rows);
  const customNavigation = holder.querySelector(':scope > .tle-v3-nav-items');
  if (customNavigation?.nextSibling) holder.insertBefore(station, customNavigation.nextSibling);
  else holder.appendChild(station);

  const unregisterSurface = surfaces.register('information-station', station);
  const unregisterProviders = [];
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
  registerProvider('persona', '当前 User 身份', 80, 'persona', readPersona);

  function activateInfo(id) {
    const state = surfaces.getState();
    if (station.hidden || station.hasAttribute('inert')
      || (state.ownerId && state.ownerId !== 'information-station')) return false;
    try { return uiInfo.activate(id, { source: 'information-station' }); }
    catch (error) {
      context.reportError(error, { action: 'information.activate', item: id });
      return false;
    }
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
    const snapshot = uiInfo.snapshot();
    station.hidden = snapshot.length === 0;
    if (station.hidden) return;

    const existing = new Map([...rows.children].map(node => [node.dataset.infoId, node]));
    for (const item of snapshot) {
      let row = existing.get(item.id);
      if (!row) {
        row = doc.createElement('div');
        row.className = 'tle-v3-info-row';
        row.dataset.infoId = item.id;
        const copy = doc.createElement('button');
        copy.type = 'button';
        copy.className = 'tle-v3-info-copy';
        copy.addEventListener('click', () => activateInfo(item.id));
        const title = doc.createElement('span');
        title.className = 'tle-v3-info-title';
        const value = doc.createElement('span');
        value.className = 'tle-v3-info-value';
        copy.append(title, value);
        row.appendChild(copy);
        if (item.routeId) {
          const jump = doc.createElement('button');
          jump.type = 'button';
          jump.className = 'tle-v3-info-jump fa-solid fa-chevron-right';
          jump.setAttribute('aria-label', '打开' + item.label);
          jump.addEventListener('click', () => activateInfo(item.id));
          row.appendChild(jump);
        }
        rows.appendChild(row);
      }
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

  return () => {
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
  };
}

export const INFORMATION_STATION_PACKAGE = Object.freeze({
  id: 'information-station',
  apiVersion: 3,
  dependencies: Object.freeze([]),
  description: 'Independent information station rendering Core-registered status providers.',
});
