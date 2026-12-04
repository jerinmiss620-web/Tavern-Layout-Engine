function assertNotAborted(signal) {
  if (signal?.aborted) {
    const error = new Error('主题删除已取消。');
    error.name = 'AbortError';
    throw error;
  }
}
function requireHost(host, name) {
  if (!host || typeof host[name] !== 'function') throw new Error('Organizer Host Adapter 缺少方法：' + name);
  return host[name].bind(host);
}

export async function deleteThemes(host, selectedEntries, options = {}) {
  const listThemes = requireHost(host, 'listThemes');
  const getRequestHeaders = requireHost(host, 'getRequestHeaders');
  const withThemeControl = requireHost(host, 'withThemeControl');
  const getActiveTheme = requireHost(host, 'getActiveTheme');
  const request = requireHost(host, 'fetch');
  const signal = options.signal;
  if (!Array.isArray(selectedEntries)) throw new Error('所选主题列表无效。');
  assertNotAborted(signal);

  const freshEntries = await listThemes();
  assertNotAborted(signal);
  if (!Array.isArray(freshEntries)) throw new Error('酒馆返回的主题目录无效。');
  const freshByKey = new Map(freshEntries.map(entry => [String(entry.key), entry]));
  const chosen = [];
  let skipped = 0;
  const seen = new Set();
  for (const entry of selectedEntries) {
    const key = String(entry?.key || '');
    if (!key || seen.has(key)) { skipped += 1; continue; }
    seen.add(key);
    const fresh = freshByKey.get(key);
    if (!fresh) { skipped += 1; continue; }
    chosen.push(fresh);
  }
  if (!chosen.length) {
    return Object.freeze({
      successfulKeys: Object.freeze([]), failed: 0, skipped,
      refreshed: Object.freeze(freshEntries), requiresReload: false,
    });
  }

  const headers = getRequestHeaders();
  if (!headers || typeof headers !== 'object') throw new Error('当前酒馆未提供原生请求凭证，未执行主题删除。');
  const successful = new Set();
  let failed = 0;

  for (const entry of chosen) {
    assertNotAborted(signal);
    const name = String(entry.value || '');
    if (!name) { skipped += 1; continue; }
    try {
      const wasActive = getActiveTheme() === name;
      const response = await request('/api/themes/delete', {
        method: 'POST', headers, body: JSON.stringify({ name }),
        cache: 'no-cache', signal,
      });
      if (!response?.ok) { failed += 1; continue; }

      let mustSavePowerUser = false;
      withThemeControl(select => {
        if (!select || !select.options || typeof select.dispatchEvent !== 'function') {
          throw new Error('主题删除后无法访问原生主题控件。');
        }
        const option = [...select.options].find(item => item.value === name);
        if (option) option.remove();
        if (!wasActive) return;
        const fallback = [...select.options].find(item => Boolean(item.value));
        if (fallback) {
          select.value = fallback.value;
          const EventCtor = select.ownerDocument?.defaultView?.Event;
          if (typeof EventCtor !== 'function') throw new Error('无法创建原生主题切换事件。');
          select.dispatchEvent(new EventCtor('change', { bubbles: true }));
        } else {
          const powerUser = typeof host.getPowerUserSettings === 'function'
            ? host.getPowerUserSettings() : null;
          if (!powerUser) throw new Error('无法读取原生 power_user 设置，未保存主题回退。');
          powerUser.theme = undefined;
          mustSavePowerUser = true;
        }
      });
      if (mustSavePowerUser) {
        const saveSettingsDebounced = requireHost(host, 'saveSettingsDebounced');
        await saveSettingsDebounced();
      }
      successful.add(String(entry.key));
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      failed += 1;
    }
  }

  assertNotAborted(signal);
  const refreshed = await listThemes();
  assertNotAborted(signal);
  if (!Array.isArray(refreshed)) throw new Error('主题删除后刷新目录失败。');
  const remainingKeys = new Set(refreshed.map(entry => String(entry.key)));
  const successfulKeys = [...successful].filter(key => !remainingKeys.has(key));
  failed += successful.size - successfulKeys.length;
  return Object.freeze({
    successfulKeys: Object.freeze(successfulKeys), failed, skipped,
    refreshed: Object.freeze(refreshed), requiresReload: false,
  });
}

export const ORGANIZER_PACKAGE = Object.freeze({
  id: 'organizer',
  apiVersion: 3,
  dependencies: Object.freeze([]),
  description: 'Organizer uses Core services and explicit host capabilities; it does not call another feature package.',
});


export function createOrganizerWorkspace(options = {}) {
  const uiRoot = options.uiRoot;
  const surfaceCoordinator = options.surfaceCoordinator;
  const router = options.router;
  const navigationRegistry = options.navigationRegistry;
  const element = options.element;
  if (!uiRoot || typeof uiRoot.mount !== 'function' ||
      !surfaceCoordinator || typeof surfaceCoordinator.register !== 'function' ||
      typeof surfaceCoordinator.acquireExclusive !== 'function' ||
      !router || typeof router.register !== 'function' ||
      !navigationRegistry || typeof navigationRegistry.register !== 'function' ||
      !element || element.nodeType !== 1) {
    throw new Error('Organizer Workspace 缺少 Core UI service 或工作区 DOM。');
  }

  const unmount = uiRoot.mount('workspace', element);
  let unregisterSurface;
  let unregisterRoute;
  let unregisterNavigation;
  let lease = null;
  let disposed = false;

  function open() {
    if (disposed) throw new Error('Organizer Workspace 已销毁。');
    if (lease && !lease.released) return true;
    element.hidden = false;
    try {
      lease = surfaceCoordinator.acquireExclusive('organizer');
      return true;
    } catch (error) {
      element.hidden = true;
      throw error;
    }
  }

  function close() {
    if (!lease || lease.released) return false;
    element.hidden = true;
    lease.release();
    lease = null;
    return true;
  }

  function dispose() {
    if (disposed) return false;
    close();
    unregisterNavigation?.();
    unregisterRoute?.();
    unregisterSurface?.();
    unmount();
    disposed = true;
    return true;
  }

  try {
    unregisterSurface = surfaceCoordinator.register('organizer', element);
    unregisterRoute = router.register('organizer', open);
    unregisterNavigation = navigationRegistry.register({
      id: 'organizer', label: '整理侠', icon: 'fa-solid fa-layer-group',
      routeId: 'organizer', order: 100,
    });
  } catch (error) {
    unregisterNavigation?.();
    unregisterRoute?.();
    unregisterSurface?.();
    unmount();
    throw error;
  }

  return Object.freeze({
    open,
    close,
    dispose,
    get isOpen() { return Boolean(lease && !lease.released); },
    element,
  });
}


const ORGANIZER_STYLE_ID = 'tle-v3-organizer-style';

const ORGANIZER_STYLE = `
#tle-v3-organizer-workspace {
  position: fixed;
  inset: 0;
  z-index: 5000;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  min-height: 0;
  padding: clamp(12px, 2vw, 24px);
  overflow: auto;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777));
}
#tle-v3-organizer-workspace[hidden] { display: none !important; }
#tle-v3-organizer-workspace .tle-v3-organizer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 24%));
}
#tle-v3-organizer-workspace .tle-v3-organizer-heading { min-width: 0; }
#tle-v3-organizer-workspace h2 { margin: 0; font-size: 1.15rem; line-height: 1.3; }
#tle-v3-organizer-workspace .tle-v3-organizer-subtitle { margin-top: 4px; font-size: .84em; opacity: .68; }
#tle-v3-organizer-workspace .tle-v3-organizer-actions { display: flex; align-items: center; gap: 8px; }
#tle-v3-organizer-workspace button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 7px 12px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 28%));
  border-radius: 9px;
  color: inherit;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, currentColor) 24%, transparent);
  font: inherit;
  cursor: pointer;
}
#tle-v3-organizer-workspace button:disabled { opacity: .45; cursor: not-allowed; }
#tle-v3-organizer-workspace .tle-v3-theme-section {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}
#tle-v3-organizer-workspace .tle-v3-theme-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
#tle-v3-organizer-workspace .tle-v3-theme-count { font-size: .86em; opacity: .72; }
#tle-v3-organizer-workspace .tle-v3-theme-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr));
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-workspace .tle-v3-theme-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
  border-radius: 10px;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, currentColor) 16%, transparent);
}
#tle-v3-organizer-workspace .tle-v3-theme-check {
  appearance: none;
  -webkit-appearance: none;
  display: grid;
  flex: 0 0 18px;
  place-items: center;
  width: 18px;
  height: 18px;
  margin: 0;
  border: 1px solid var(--SmartThemeBorderColor, currentColor);
  border-radius: 5px;
  background: transparent;
  cursor: pointer;
}
#tle-v3-organizer-workspace .tle-v3-theme-check::after {
  content: '';
  width: 8px;
  height: 4px;
  border: solid currentColor;
  border-width: 0 0 2px 2px;
  transform: rotate(-45deg) scale(0);
  transition: transform .12s ease;
}
#tle-v3-organizer-workspace .tle-v3-theme-check:checked {
  color: var(--SmartThemeQuoteColor, currentColor);
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 18%, transparent);
}
#tle-v3-organizer-workspace .tle-v3-theme-check:checked::after { transform: rotate(-45deg) scale(1); }
#tle-v3-organizer-workspace .tle-v3-theme-check:disabled { opacity: .4; cursor: not-allowed; }
#tle-v3-organizer-workspace .tle-v3-theme-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#tle-v3-organizer-workspace .tle-v3-theme-active {
  flex: 0 0 auto;
  padding: 3px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent);
  font-size: .72em;
  white-space: nowrap;
}
#tle-v3-organizer-workspace .tle-v3-organizer-status {
  min-height: 1.4em;
  font-size: .86em;
  opacity: .78;
}
@media (max-width: 640px) {
  #tle-v3-organizer-workspace { padding: max(10px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom)); }
  #tle-v3-organizer-workspace .tle-v3-organizer-header { align-items: flex-start; }
  #tle-v3-organizer-workspace .tle-v3-organizer-actions { gap: 5px; }
  #tle-v3-organizer-workspace .tle-v3-organizer-actions button { padding-inline: 9px; }
}
`;

export function createThemeManagerView(host, options = {}) {
  const doc = host?.hostDocument;
  if (!doc?.createElement) throw new Error('主题管理界面缺少宿主 document。');
  const signal = options.signal;
  if (doc.getElementById(ORGANIZER_STYLE_ID)) throw new Error('检测到重复的整理侠样式。');
  const style = doc.createElement('style');
  style.id = ORGANIZER_STYLE_ID;
  style.textContent = ORGANIZER_STYLE;
  (doc.head || doc.documentElement).appendChild(style);

  const element = doc.createElement('main');
  element.id = 'tle-v3-organizer-workspace';
  element.className = 'tle-v3-organizer-workspace';
  element.hidden = true;
  element.innerHTML = `
    <header class="tle-v3-organizer-header">
      <div class="tle-v3-organizer-heading">
        <h2>整理侠</h2>
        <div class="tle-v3-organizer-subtitle">资源管理 · UI 主题</div>
      </div>
      <div class="tle-v3-organizer-actions">
        <button type="button" data-action="refresh"><i class="fa-solid fa-rotate" aria-hidden="true"></i><span>刷新</span></button>
        <button type="button" data-action="close" aria-label="关闭整理侠"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
    </header>
    <section class="tle-v3-theme-section" aria-label="UI 主题管理">
      <div class="tle-v3-theme-toolbar">
        <span class="tle-v3-theme-count" data-role="count">正在读取主题目录…</span>
        <button type="button" data-action="delete" disabled><i class="fa-regular fa-trash-can" aria-hidden="true"></i><span>删除选中主题</span></button>
      </div>
      <div class="tle-v3-theme-list" data-role="list"></div>
      <div class="tle-v3-organizer-status" data-role="status" role="status" aria-live="polite"></div>
    </section>
  `;

  const list = element.querySelector('[data-role="list"]');
  const count = element.querySelector('[data-role="count"]');
  const status = element.querySelector('[data-role="status"]');
  const deleteButton = element.querySelector('[data-action="delete"]');
  const refreshButton = element.querySelector('[data-action="refresh"]');
  const closeButton = element.querySelector('[data-action="close"]');
  let themes = [];
  let activeTheme = '';
  let selected = new Set();
  let busy = false;
  let closeHandler = () => {};

  function render() {
    list.replaceChildren();
    const fragment = doc.createDocumentFragment();
    for (const theme of themes) {
      const row = doc.createElement('label');
      row.className = 'tle-v3-theme-row';
      const checkbox = doc.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'tle-v3-theme-check';
      checkbox.checked = selected.has(theme.key);
      checkbox.disabled = busy || theme.disabled === true;
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(theme.key);
        else selected.delete(theme.key);
        renderToolbar();
      }, { signal });
      const name = doc.createElement('span');
      name.className = 'tle-v3-theme-name';
      name.textContent = theme.label || theme.value;
      row.append(checkbox, name);
      if (theme.value === activeTheme) {
        const badge = doc.createElement('span');
        badge.className = 'tle-v3-theme-active';
        badge.textContent = '正在使用';
        row.appendChild(badge);
      }
      fragment.appendChild(row);
    }
    list.appendChild(fragment);
    renderToolbar();
  }

  function renderToolbar() {
    count.textContent = themes.length + ' 个主题 · 已选择 ' + selected.size + ' 个';
    deleteButton.disabled = busy || selected.size === 0;
    refreshButton.disabled = busy;
  }

  async function refresh() {
    if (busy || signal?.aborted) return false;
    busy = true;
    renderToolbar();
    status.textContent = '正在读取原生主题目录…';
    try {
      const result = await host.listThemes();
      if (signal?.aborted) return false;
      if (!Array.isArray(result)) throw new Error('原生主题目录格式无效。');
      themes = result;
      activeTheme = host.getActiveTheme();
      selected.clear();
      status.textContent = themes.length ? '' : '当前没有可管理的 UI 主题。';
      render();
      return true;
    } catch (error) {
      if (error?.name !== 'AbortError') status.textContent = '读取失败：' + (error?.message || error);
      return false;
    } finally {
      busy = false;
      renderToolbar();
    }
  }

  async function deleteSelected() {
    if (busy || signal?.aborted) return false;
    const chosen = themes.filter(theme => selected.has(theme.key));
    if (!chosen.length) return false;
    const confirm = host.hostWindow?.confirm;
    if (typeof confirm !== 'function' ||
        !confirm.call(host.hostWindow, '确定删除选中的 ' + chosen.length + ' 个 UI 主题吗？删除当前使用的主题时，将自动切换到可用主题。')) {
      return false;
    }
    busy = true;
    renderToolbar();
    status.textContent = '正在删除主题…';
    try {
      const result = await deleteThemes(host, chosen, { signal });
      themes = [...result.refreshed];
      selected.clear();
      activeTheme = host.getActiveTheme();
      const success = result.successfulKeys.length;
      status.textContent = '删除完成：成功 ' + success + ' 个，失败 ' + result.failed + ' 个，跳过 ' + result.skipped + ' 个。';
      render();
      return result;
    } catch (error) {
      if (error?.name !== 'AbortError') status.textContent = '删除失败：' + (error?.message || error);
      return false;
    } finally {
      busy = false;
      renderToolbar();
    }
  }

  refreshButton.addEventListener('click', () => { void refresh(); }, { signal });
  deleteButton.addEventListener('click', () => { void deleteSelected(); }, { signal });
  closeButton.addEventListener('click', () => closeHandler(), { signal });

  return Object.freeze({
    element,
    refresh,
    deleteSelected,
    setCloseHandler(handler) { closeHandler = typeof handler === 'function' ? handler : () => {}; },
    dispose() {
      style.remove();
      element.remove();
      themes = [];
      selected.clear();
      return true;
    },
  });
}

export function createOrganizerModule(context) {
  const host = context.services.get('host');
  const uiRoot = context.services.get('ui-root');
  const surfaceCoordinator = context.services.get('ui-surface');
  const router = context.services.get('ui-router');
  const navigationRegistry = context.services.get('ui-navigation');
  const view = createThemeManagerView(host, { signal: context.signal });
  const workspace = createOrganizerWorkspace({
    uiRoot, surfaceCoordinator, router, navigationRegistry, element: view.element,
  });
  view.setCloseHandler(workspace.close);
  void view.refresh();
  return () => {
    view.dispose();
    workspace.dispose();
  };
}
