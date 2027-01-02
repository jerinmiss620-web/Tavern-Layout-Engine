import { createOrganizerResourceView } from './resource-workspace.js';
import { createThemeScriptCoordinator } from './theme-script-coordinator.js';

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
      successfulKeys: Object.freeze([]), failed: 0, skipped, activeSkipped: 0,
      refreshed: Object.freeze(freshEntries), requiresReload: false,
    });
  }

  const headers = getRequestHeaders();
  if (!headers || typeof headers !== 'object') throw new Error('当前酒馆未提供原生请求凭证，未执行主题删除。');
  const successful = new Set();
  let failed = 0;
  let activeSkipped = 0;

  for (const entry of chosen) {
    assertNotAborted(signal);
    const name = String(entry.value || '');
    if (!name) { skipped += 1; continue; }
    try {
      // Re-read the active theme immediately before each destructive request.
      // Deleting the active theme and dispatching the native select "change"
      // event makes ST/TT apply the fallback theme and can reload the whole UI.
      // The active theme is therefore skipped; the user must switch first.
      if (String(getActiveTheme() || '') === name) {
        skipped += 1;
        activeSkipped += 1;
        continue;
      }
      const response = await request('/api/themes/delete', {
        method: 'POST', headers, body: JSON.stringify({ name }),
        cache: 'no-cache', signal,
      });
      if (!response?.ok) { failed += 1; continue; }

      withThemeControl(select => {
        if (!select || !select.options) {
          throw new Error('主题删除后无法访问原生主题控件。');
        }
        const option = [...select.options].find(item => item.value === name);
        if (option) option.remove();
      });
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
    successfulKeys: Object.freeze(successfulKeys), failed, skipped, activeSkipped,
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
  const hostDocument = options.hostDocument;
  const surfaceCoordinator = options.surfaceCoordinator;
  const router = options.router;
  const navigationRegistry = options.navigationRegistry;
  const element = options.element;
  if (!hostDocument?.querySelector ||
      !surfaceCoordinator || typeof surfaceCoordinator.register !== 'function' ||
      typeof surfaceCoordinator.acquireExclusive !== 'function' ||
      !router || typeof router.register !== 'function' ||
      !navigationRegistry || typeof navigationRegistry.register !== 'function' ||
      !element || element.nodeType !== 1) {
    throw new Error('Organizer Workspace 缺少宿主文档、Core UI service 或工作区 DOM。');
  }

  const holder = hostDocument.getElementById('top-settings-holder');
  if (!holder) throw new Error('Organizer Workspace 未找到原生 #top-settings-holder。');

  let unregisterSurface;
  let unregisterRoute;
  let unregisterNavigation;
  let drawer = null;
  let toggle = null;
  let lease = null;
  let disposed = false;
  element.classList.add('drawer-content', 'closedDrawer');
  element.setAttribute('aria-hidden', 'true');
  element.hidden = true;

  function setToggleExpanded(value) {
    toggle?.setAttribute('aria-expanded', String(Boolean(value)));
    const icon = toggle?.querySelector(':scope > .drawer-icon');
    icon?.classList.toggle('openIcon', Boolean(value));
    icon?.classList.toggle('closedIcon', !value);
  }

  function isDrawerOpen() {
    return element.isConnected && element.parentElement === drawer
      && !element.hidden && element.classList.contains('openDrawer')
      && !element.classList.contains('closedDrawer') && element.style.display !== 'none';
  }

  // Navigation may be replaced independently while Organizer stays active.
  // Its old Drawer is removed along with our child; rebind to the new owner
  // without rebuilding resources, adding a second route or keeping a stale lease.
  function ensureDrawerMount() {
    const next = holder.querySelector(':scope > .drawer[data-nav-id="organizer"]');
    const nextToggle = next?.querySelector(':scope > .drawer-toggle') || null;
    if (drawer === next && toggle === nextToggle && next && element.parentElement === next) return true;
    if (drawer || lease) close();
    drawer = next;
    toggle = nextToggle;
    if (!drawer || !toggle) return false;
    toggle.setAttribute('aria-controls', element.id || 'tle-organizer-panel');
    setToggleExpanded(false);
    drawer.appendChild(element);
    return true;
  }

  const Observer = hostDocument.defaultView?.MutationObserver;
  const drawerObserver = typeof Observer === 'function' ? new Observer(records => {
    if (disposed) return;
    if (records.some(record => record.target === holder && record.type === 'childList')) {
      ensureDrawerMount();
    }
    if (lease && !lease.released && !isDrawerOpen()) close();
  }) : null;

  function open() {
    if (disposed) throw new Error('Organizer Workspace 已销毁。');
    if (!ensureDrawerMount()) return false;
    if (lease?.released) lease = null;
    try {
      // Acquire the exclusive surface before revealing the drawer-content.
      // The host must never paint the Organizer in its native drawer position.
      if (!lease || lease.released) {
        lease = surfaceCoordinator.acquireExclusive('organizer', {
          preserve: ['top-bar', 'navigation', 'information-station', 'quick-switch'],
        });
      }
      element.hidden = false;
      if (element.style.display === 'none') element.style.removeProperty('display');
      element.classList.add('openDrawer');
      element.classList.remove('closedDrawer');
      element.setAttribute('aria-hidden', 'false');
      setToggleExpanded(true);
      return true;
    } catch (error) {
      element.hidden = true;
      element.classList.remove('openDrawer');
      element.classList.add('closedDrawer');
      element.setAttribute('aria-hidden', 'true');
      setToggleExpanded(false);
      try { if (lease && !lease.released) lease.release(); } catch {}
      lease = null;
      throw error;
    }
  }

  function close() {
    options.onClose?.();
    const wasOpen = !element.hidden || Boolean(lease && !lease.released);
    element.hidden = true;
    element.classList.remove('openDrawer');
    element.classList.add('closedDrawer');
    element.setAttribute('aria-hidden', 'true');
    setToggleExpanded(false);
    try { if (lease && !lease.released) lease.release(); } catch {}
    lease = null;
    return wasOpen;
  }

  function dispose() {
    if (disposed) return false;
    close();
    drawerObserver?.disconnect();
    element.remove();
    unregisterNavigation?.();
    unregisterRoute?.();
    unregisterSurface?.();
    disposed = true;
    return true;
  }

  try {
    unregisterSurface = surfaceCoordinator.register('organizer', element);
    unregisterRoute = router.register('organizer', () => {
      if (!ensureDrawerMount()) return false;
      return isDrawerOpen() ? close() : open();
    });
    unregisterNavigation = navigationRegistry.register({
      id: 'organizer', label: '整理侠', icon: 'fa-solid fa-layer-group',
      routeId: 'organizer', order: 100, placement: 'before-info',
    });

    // The navigation feature owns the native Drawer node. Organizer only owns
    // its drawer-content child; it never mounts into the fullscreen workspace slot.
    if (!ensureDrawerMount()) {
      throw new Error('Organizer Workspace 未找到导航模块创建的原生整理侠 Drawer。');
    }
    drawerObserver?.observe(element, { attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
    // Reuse the existing observer, scoped to direct rail children only.
    drawerObserver?.observe(holder, { childList: true });
  } catch (error) {
    drawerObserver?.disconnect();
    element.remove();
    unregisterNavigation?.();
    unregisterRoute?.();
    unregisterSurface?.();
    throw error;
  }

  return Object.freeze({
    open,
    close,
    dispose,
    get isOpen() { return isDrawerOpen(); },
    element,
    get drawer() { return drawer; },
  });
}

export function createOrganizerModule(context) {
  const host = context.services.get('host');
  const resourceManagement = context.services.get('resource-management');
  const resourceCatalog = context.services.get('resource-catalog');
  const surfaceCoordinator = context.services.get('ui-surface');
  const router = context.services.get('ui-router');
  const navigationRegistry = context.services.get('ui-navigation');
  let themeScripts = null, themeBridge = null;
  try {
    themeBridge = host.getThemeScriptBridge?.();
    if (themeBridge) themeScripts = createThemeScriptCoordinator(themeBridge);
  } catch {}
  const view = createOrganizerResourceView({
    host, resourceManagement, resourceCatalog, deleteThemes, signal: context.signal, themeScripts,
  });
  let workspace;
  try {
    workspace = createOrganizerWorkspace({
      hostDocument: host?.hostDocument, surfaceCoordinator, router, navigationRegistry, element: view.element, onClose: () => { view.closeDirectory(); view.closeChatPreview(); view.closeThemeScripts(); },
    });
  } catch (error) {
    view.dispose();
    throw error;
  }
  view.setCloseHandler(workspace.close);
  let disposed = false;
  let running = false, queued = false, lastError = '';
  const reconcile = async () => {
    if (disposed || context.signal.aborted || !themeScripts) return;
    if (running) { queued = true; return; }
    running = true;
    try {
      do {
        queued = false;
        try { await themeScripts.reconcile(); lastError = ''; }
        catch (error) {
          const message = String(error?.message || error);
          if (message !== lastError && !context.signal.aborted) host.notify?.('warning', '主题脚本配套：' + message);
          lastError = message;
        }
      } while (queued && !disposed && !context.signal.aborted);
    } finally { running = false; }
  };
  let stopThemeEvents = null;
  if (themeBridge) {
    try { stopThemeEvents = themeBridge.subscribe(() => { void reconcile(); }); } catch {}
    void reconcile();
  }
  const dispose = () => {
    if (disposed) return false;
    disposed = true;
    stopThemeEvents?.();
    try {
      view.dispose();
    } finally {
      workspace.dispose();
    }
    return true;
  };
  context.signal.addEventListener('abort', dispose, { once: true });
  const api = Object.freeze({
    open: workspace.open,
    close: workspace.close,
    get isOpen() { return workspace.isOpen; },
  });
  return Object.freeze({ api, dispose });
}
