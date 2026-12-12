const PANEL_TARGETS = Object.freeze({
  preset: '#left-nav-panel.drawer-content',
  api: '#rm_api_block',
  reasoning: '#AdvancedFormatting, #advanced_formatting',
  worldInfo: '#WorldInfo',
  theme: '#user-settings-block',
  character: '#right-nav-panel',
  persona: '#PersonaManagement',
  extensions: '#extensions_settings',
});

function fail(message) {
  return new Error('[TLE Native Navigation] ' + message);
}

export function createNativeNavigationService(options = {}) {
  const hostAdapter = options.hostAdapter || null;
  const hostWindow = options.hostWindow || hostAdapter?.hostWindow || null;
  const hostDocument = options.hostDocument || hostAdapter?.hostDocument || null;
  let destroyed = false;

  function assertAlive() {
    if (destroyed) throw fail('Service 已销毁。');
  }
  function requireHost() {
    assertAlive();
    if (!hostAdapter || !hostWindow || !hostDocument) {
      const error = fail('当前没有可用的 ST/TT 原生 DOM 适配器。');
      error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
      error.capability = 'navigation:native-panel';
      throw error;
    }
  }
  function findPanel(id) {
    const selector = PANEL_TARGETS[id];
    if (!selector) return null;
    const target = hostDocument.querySelector(selector);
    const drawer = target?.closest('.drawer');
    const toggle = drawer?.querySelector(':scope > .drawer-toggle');
    const panel = drawer?.querySelector(':scope > .drawer-content');
    if (!target || !drawer || !toggle || !panel) return null;
    return { target, drawer, toggle, panel };
  }
  function isAvailable(id) {
    requireHost();
    if (id === 'characterWorldBook') {
      return Boolean(findPanel('worldInfo') || findPanel('character'));
    }
    return Boolean(findPanel(String(id || '')));
  }
  function openPanel(id, { signal } = {}) {
    requireHost();
    const key = String(id || '');
    if (key === 'characterWorldBook') return openCharacterWorldBook({ signal });
    const found = findPanel(key);
    if (!found) return Object.freeze({
      available: false, opened: false, id: key, reason: '原生面板或 drawer-toggle 不存在；没有创建替代面板。',
    });
    if (signal?.aborted) return Object.freeze({
      available: true, opened: false, id: key, reason: '模块操作已取消。',
    });
    const wasOpen = found.panel.classList.contains('openDrawer');
    if (!wasOpen) found.toggle.click();
    return Object.freeze({
      available: true,
      opened: !wasOpen,
      id: key,
      reason: null,
    });
  }
  function nextFrame(signal) {
    return new Promise(resolve => {
      if (signal?.aborted) { resolve(false); return; }
      let settled = false;
      let timer = 0;
      let frame = 0;
      const finish = value => {
        if (settled) return;
        settled = true;
        if (timer) hostWindow.clearTimeout(timer);
        if (frame && typeof hostWindow.cancelAnimationFrame === 'function') hostWindow.cancelAnimationFrame(frame);
        signal?.removeEventListener('abort', onAbort);
        resolve(value);
      };
      const onAbort = () => finish(false);
      signal?.addEventListener('abort', onAbort, { once: true });
      if (typeof hostWindow.requestAnimationFrame === 'function') {
        frame = hostWindow.requestAnimationFrame(() => finish(true));
      } else {
        timer = hostWindow.setTimeout(() => finish(true), 16);
      }
    });
  }
  function getCharacterWorldBookInfo() {
    requireHost();
    const context = hostAdapter.getContext();
    if (!context) return Object.freeze({ available: false, worldName: '', reason: '无法读取当前酒馆聊天上下文。' });
    if (context.groupId != null) return Object.freeze({
      available: false, worldName: '', reason: '当前为群聊，无法确定单个角色绑定的世界书。',
    });
    const characterId = context.characterId;
    const character = characterId !== undefined && characterId !== null
      ? context.characters?.[characterId] : null;
    const worldName = String(character?.data?.extensions?.world || '').trim();
    if (!worldName) return Object.freeze({
      available: false, worldName: '', reason: '当前角色没有绑定世界书。',
    });
    return Object.freeze({ available: true, worldName, reason: null });
  }

  async function openCharacterWorldBook({ signal } = {}) {
    requireHost();
    const context = hostAdapter.getContext();
    if (!context || context.groupId != null) {
      return Object.freeze({ available: false, opened: false, id: 'characterWorldBook', reason: '当前没有单角色会话。' });
    }
    const characterId = context.characterId;
    const character = characterId !== undefined && characterId !== null
      ? context.characters?.[characterId] : null;
    const worldName = String(character?.data?.extensions?.world || '').trim();
    if (!worldName) {
      const result = openPanel('character', { signal });
      return Object.freeze({ ...result, id: 'characterWorldBook', targetId: 'character' });
    }

    const opened = openPanel('worldInfo', { signal });
    if (!opened.available || signal?.aborted) return Object.freeze({
      available: opened.available, opened: opened.opened, id: 'characterWorldBook', reason: opened.reason,
    });
    await nextFrame(signal);
    if (signal?.aborted) return Object.freeze({
      available: true, opened: opened.opened, id: 'characterWorldBook', reason: '模块操作已取消。',
    });
    await nextFrame(signal);
    if (signal?.aborted) return Object.freeze({
      available: true, opened: opened.opened, id: 'characterWorldBook', reason: '模块操作已取消。',
    });

    const select = hostDocument.querySelector('#WorldInfo #world_editor_select, #world_editor_select');
    if (!select) return Object.freeze({
      available: false, opened: opened.opened, id: 'characterWorldBook', reason: '原生世界书编辑器选择器未挂载。',
    });
    const option = [...select.options].find(item => String(item.textContent || '').trim() === worldName);
    if (!option) return Object.freeze({
      available: false, opened: opened.opened, id: 'characterWorldBook', reason: '当前角色绑定的世界书不在原生编辑器列表中。',
    });
    const jquery = hostWindow.jQuery || hostWindow.$;
    if (typeof jquery !== 'function') return Object.freeze({
      available: false, opened: opened.opened, id: 'characterWorldBook', reason: '原生世界书编辑事件不可用：jQuery 未就绪。',
    });
    const currentContext = hostAdapter.getContext();
    if (currentContext.groupId != null ||
        String(currentContext.characters?.[currentContext.characterId]?.data?.extensions?.world || '').trim() !== worldName) {
      return Object.freeze({
        available: false, opened: opened.opened, id: 'characterWorldBook', reason: '角色已切换，已取消打开旧角色世界书。',
      });
    }
    jquery(select).val(option.value).trigger('change');
    return Object.freeze({ available: true, opened: opened.opened, id: 'characterWorldBook', reason: null });
  }

  return Object.freeze({
    createModuleView({ id, signal } = {}) {
      assertAlive();
      const ownerId = String(id || '').trim();
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail('无效模块 ID。');
      if (!signal || typeof signal.aborted !== 'boolean' || typeof signal.addEventListener !== 'function' || signal.aborted) {
        throw fail('必须绑定有效的模块 AbortSignal。');
      }
      let viewDestroyed = false;
      const onAbort = () => { viewDestroyed = true; };
      const assertActive = () => {
        if (destroyed || viewDestroyed || signal.aborted) throw fail('模块服务引用已失效：' + ownerId);
      };
      const view = Object.freeze({
        isAvailable(id) { assertActive(); return isAvailable(id); },
        openPanel(id) { assertActive(); return openPanel(id, { signal }); },
        openCharacterWorldBook() { assertActive(); return openCharacterWorldBook({ signal }); },
        getCharacterWorldBookInfo() { assertActive(); return getCharacterWorldBookInfo(); },
        destroy() {
          if (viewDestroyed) return false;
          viewDestroyed = true;
          signal.removeEventListener('abort', onAbort);
          return true;
        },
      });
      signal.addEventListener('abort', onAbort, { once: true });
      return view;
    },
    isAvailable,
    openPanel,
    openCharacterWorldBook,
    getCharacterWorldBookInfo,
    destroy() { if (destroyed) return false; destroyed = true; return true; },
  });
}
