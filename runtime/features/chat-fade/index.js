import { createTLEChatFadeEngine } from './engine.js';

const ENABLED_KEY = 'tle.chatFade.enabled';
const BOTTOM_PADDING_KEY = 'tle.chatFade.bottomPadding';
const SETTING_ENABLED = '[data-tle-setting="chat-fade-enabled"]';
const SETTING_BOTTOM_PADDING = '[data-tle-setting="chat-fade-bottom-padding"]';

function readBoolean(host, key, fallback) {
  try {
    const value = host.getLegacyStorageItem(key);
    if (value === 'true') return true;
    if (value === 'false') return false;
  } catch {}
  return fallback;
}

export function createChatFadeModule(context) {
  if (context?.apiVersion !== 3) throw new Error('渐隐侠需要 Core API v3。');
  if (!context.signal || context.signal.aborted) throw new Error('渐隐侠需要有效的模块生命周期。');

  const host = context.services.get('host');
  const chatContext = context.services.get('chat-context');
  if (!host?.hostWindow || !host?.hostDocument ||
      typeof host.getLegacyStorageItem !== 'function' ||
      typeof host.setLegacyStorageItem !== 'function' ||
      typeof chatContext?.subscribeLifecycle !== 'function') {
    throw new Error('渐隐侠缺少 Core 宿主或聊天生命周期能力。');
  }

  const HOST_DOC = host.hostDocument;
  const moduleWindow = Object.create(host.hostWindow);
  const legacyStorage = Object.freeze({
    getItem(key) {
      if (![ENABLED_KEY, BOTTOM_PADDING_KEY].includes(String(key))) {
        throw new Error('渐隐侠无权访问该旧版存储键。');
      }
      return host.getLegacyStorageItem(String(key));
    },
    setItem(key, value) {
      if (![ENABLED_KEY, BOTTOM_PADDING_KEY].includes(String(key))) {
        throw new Error('渐隐侠无权访问该旧版存储键。');
      }
      return host.setLegacyStorageItem(String(key), String(value));
    },
  });
  Object.defineProperty(moduleWindow, 'localStorage', {
    configurable: false,
    enumerable: true,
    writable: false,
    value: legacyStorage,
  });
  Object.freeze(moduleWindow);

  let disposed = false;
  let lifecycleCleanup = null;
  let resizeBound = false;
  let panelObserver = null;

  const engine = createTLEChatFadeEngine(moduleWindow, HOST_DOC, {
    enabled: readBoolean(host, ENABLED_KEY, false),
    bottomPaddingEnabled: readBoolean(host, BOTTOM_PADDING_KEY, true),
    getPanel: () => HOST_DOC.getElementById('tle-control-panel'),
  });

  function onResize() {
    if (!disposed && engine.getStatus().enabled) engine.refresh();
  }

  function syncLifecycle() {
    if (disposed) return;
    if (engine.getStatus().enabled) {
      if (!lifecycleCleanup) {
        lifecycleCleanup = chatContext.subscribeLifecycle(event => {
          if (event?.type === 'chat-root-changed') engine.refresh();
          else if (['chat-changed', 'chat-loaded'].includes(event?.type)) engine.refreshForChatLifecycle();
        });
      }
      if (!resizeBound) {
        moduleWindow.addEventListener?.('resize', onResize, { passive: true });
        resizeBound = true;
      }
      return;
    }

    lifecycleCleanup?.();
    lifecycleCleanup = null;
    if (resizeBound) {
      moduleWindow.removeEventListener?.('resize', onResize);
      resizeBound = false;
    }
  }

  function setEnabled(enabled) {
    if (disposed) return false;
    const result = engine.setEnabled(Boolean(enabled));
    syncLifecycle();
    return result;
  }

  function setBottomPaddingEnabled(enabled) {
    if (disposed) return false;
    return engine.setBottomPaddingEnabled(Boolean(enabled));
  }

  function syncExistingControls() {
    const enabledInput = HOST_DOC.querySelector(SETTING_ENABLED);
    const paddingInput = HOST_DOC.querySelector(SETTING_BOTTOM_PADDING);
    const status = HOST_DOC.querySelector('#tle-control-panel [data-tle-fade-status]');
    const current = engine.getStatus();
    if (enabledInput) enabledInput.checked = current.enabled;
    if (paddingInput) paddingInput.checked = current.bottomPaddingEnabled;
    if (status && !current.enabled && !status.textContent.trim()) {
      status.textContent = '渐隐侠默认关闭。';
    }
    if (current.enabled) engine.refresh();
    return Boolean(enabledInput || paddingInput || status);
  }

  function onSettingsChange(event) {
    const target = event.target;
    if (target?.matches?.(SETTING_ENABLED)) setEnabled(target.checked);
    else if (target?.matches?.(SETTING_BOTTOM_PADDING)) setBottomPaddingEnabled(target.checked);
  }

  HOST_DOC.addEventListener('change', onSettingsChange);
  engine.start();
  syncLifecycle();

  if (!syncExistingControls() && HOST_DOC.body && typeof moduleWindow.MutationObserver === 'function') {
    panelObserver = new moduleWindow.MutationObserver(() => {
      if (!syncExistingControls()) return;
      panelObserver?.disconnect();
      panelObserver = null;
    });
    panelObserver.observe(HOST_DOC.body, { childList: true, subtree: true });
  }

  function destroy() {
    if (disposed) return false;
    disposed = true;
    HOST_DOC.removeEventListener('change', onSettingsChange);
    panelObserver?.disconnect();
    panelObserver = null;
    lifecycleCleanup?.();
    lifecycleCleanup = null;
    if (resizeBound) {
      moduleWindow.removeEventListener?.('resize', onResize);
      resizeBound = false;
    }
    engine.destroy();
    return true;
  }

  return {
    api: Object.freeze({
      version: '1.0.3',
      setEnabled,
      setBottomPaddingEnabled,
      refresh: engine.refresh,
      syncWallpaper: engine.syncWallpaper,
      containsWallpaperNode: engine.containsWallpaperNode,
      getStatus: engine.getStatus,
    }),
    dispose: destroy,
  };
}
