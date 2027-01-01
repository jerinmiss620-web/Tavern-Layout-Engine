import { createTLEChatScrollBottomEngine } from './engine.js';

const ENABLED_KEY = 'tle.scrollBottom.enabled';
const SETTING_ENABLED = '[data-tle-setting="scroll-bottom-enabled"]';
const EVENT_KEYS = Object.freeze([
  'GENERATION_STARTED', 'GENERATION_ENDED', 'GENERATION_STOPPED',
  'CHAT_CHANGED', 'CHAT_LOADED', 'MESSAGE_SENT', 'MESSAGE_RECEIVED',
  'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED',
  'MORE_MESSAGES_LOADED', 'USER_MESSAGE_RENDERED', 'CHARACTER_MESSAGE_RENDERED',
]);

function readEnabled(host) {
  try {
    const value = host.getLegacyStorageItem(ENABLED_KEY);
    if (value === 'true') return true;
    if (value === 'false') return false;
  } catch {}
  return true;
}

function createEventSourceFacade(chatContext) {
  const handlers = new Map();
  const eventTypes = Object.freeze(Object.fromEntries(EVENT_KEYS.map(key => [key, key])));
  const eventSource = {
    on(type, handler) {
      const key = String(type || '');
      if (!EVENT_KEYS.includes(key) || typeof handler !== 'function') {
        throw new Error('回底侠拒绝未登记的宿主事件：' + key);
      }
      const cleanup = chatContext.subscribeEvents([key], handler);
      const entries = handlers.get(key) || [];
      entries.push({ handler, cleanup });
      handlers.set(key, entries);
    },
    removeListener(type, handler) {
      const key = String(type || '');
      const entries = handlers.get(key);
      if (!entries) return false;
      const index = entries.findIndex(entry => entry.handler === handler);
      if (index < 0) return false;
      const [entry] = entries.splice(index, 1);
      entry.cleanup();
      if (!entries.length) handlers.delete(key);
      return true;
    },
    off(type, handler) {
      return this.removeListener(type, handler);
    },
  };
  return Object.freeze({
    context: Object.freeze({ eventSource, eventTypes }),
    clear() {
      for (const entries of handlers.values()) {
        for (const entry of entries.splice(0).reverse()) {
          try { entry.cleanup(); } catch {}
        }
      }
      handlers.clear();
    },
  });
}

export function createChatScrollBottomModule(context) {
  if (context?.apiVersion !== 3) throw new Error('回底侠需要 Core API v3。');
  if (!context.signal || context.signal.aborted) throw new Error('回底侠需要有效的模块生命周期。');

  const host = context.services.get('host');
  const chatContext = context.services.get('chat-context');
  if (!host?.hostWindow || !host?.hostDocument ||
      typeof host.getLegacyStorageItem !== 'function' ||
      typeof host.setLegacyStorageItem !== 'function' ||
      typeof chatContext?.subscribeEvents !== 'function' ||
      typeof chatContext?.subscribeLifecycle !== 'function' ||
      typeof chatContext?.isGenerating !== 'function') {
    throw new Error('回底侠缺少 Core 宿主或聊天生命周期能力。');
  }

  const HOST_DOC = host.hostDocument;
  const eventFacade = createEventSourceFacade(chatContext);
  const moduleWindow = Object.create(host.hostWindow);
  Object.defineProperty(moduleWindow, 'SillyTavern', {
    configurable: false,
    enumerable: true,
    writable: false,
    value: Object.freeze({ getContext: () => eventFacade.context }),
  });
  Object.freeze(moduleWindow);

  let disposed = false;
  let lifecycleCleanup = null;
  let resizeBound = false;
  let surfaceObserver = null;
  let observedParents = [];
  let panelObserver = null;

  const info = host.getInfo?.();
  const mobileTT = info?.id === 'tt' && (info.hostKind === 'mobile' ||
    (info.hostKind === 'unknown' && moduleWindow.matchMedia?.('(pointer: coarse)')?.matches));
  const engine = createTLEChatScrollBottomEngine(moduleWindow, HOST_DOC, {
    enabled: readEnabled(host), mobileTT,
    isGenerating: () => chatContext.isGenerating(),
  });

  function sameParents(left, right) {
    return left.length === right.length && left.every((node, index) => node === right[index]);
  }

  function bindSurfaceObserver() {
    if (disposed || !engine.getStatus().enabled) return;
    const parents = [...new Set([
      HOST_DOC.getElementById('chat')?.parentElement,
      HOST_DOC.getElementById('form_sheld')?.parentElement,
    ].filter(Boolean))];
    if (surfaceObserver && sameParents(parents, observedParents)) return;
    surfaceObserver?.disconnect();
    surfaceObserver = null;
    observedParents = parents;
    if (!parents.length || typeof moduleWindow.MutationObserver !== 'function') return;

    surfaceObserver = new moduleWindow.MutationObserver(records => {
      const changed = records.some(record => {
        for (const node of [...record.addedNodes, ...record.removedNodes]) {
          if (node.nodeType !== 1) continue;
          if (node.matches?.('#chat, #form_sheld') || node.querySelector?.('#chat, #form_sheld')) return true;
        }
        return false;
      });
      if (!changed || disposed) return;
      engine.refresh();
      bindSurfaceObserver();
    });
    for (const parent of parents) surfaceObserver.observe(parent, { childList: true });
  }

  function onResize() {
    if (!disposed && engine.getStatus().enabled) engine.refresh();
  }

  function syncLifecycle() {
    if (disposed) return;
    if (engine.getStatus().enabled) {
      if (!lifecycleCleanup) {
        lifecycleCleanup = chatContext.subscribeLifecycle(event => {
          if (['chat-changed', 'chat-loaded', 'chat-root-changed'].includes(event?.type)) {
            engine.refresh();
            bindSurfaceObserver();
          }
        });
      }
      if (!resizeBound) {
        moduleWindow.addEventListener?.('resize', onResize, { passive: true });
        resizeBound = true;
      }
      bindSurfaceObserver();
      return;
    }

    lifecycleCleanup?.();
    lifecycleCleanup = null;
    if (resizeBound) {
      moduleWindow.removeEventListener?.('resize', onResize);
      resizeBound = false;
    }
    surfaceObserver?.disconnect();
    surfaceObserver = null;
    observedParents = [];
  }

  function syncControl() {
    const input = HOST_DOC.querySelector(SETTING_ENABLED);
    if (input) input.checked = engine.getStatus().enabled;
    return Boolean(input);
  }

  function setEnabled(enabled) {
    if (disposed) return false;
    const next = Boolean(enabled);
    try { host.setLegacyStorageItem(ENABLED_KEY, String(next)); } catch {}
    engine.setEnabled(next);
    syncControl();
    syncLifecycle();
    return next;
  }

  function onSettingsChange(event) {
    const target = event.target;
    if (target?.matches?.(SETTING_ENABLED)) setEnabled(target.checked);
  }

  HOST_DOC.addEventListener('change', onSettingsChange);
  try {
    engine.start();
    syncLifecycle();
    if (!syncControl() && HOST_DOC.body && typeof moduleWindow.MutationObserver === 'function') {
      panelObserver = new moduleWindow.MutationObserver(() => {
        if (!syncControl()) return;
        panelObserver?.disconnect();
        panelObserver = null;
      });
      panelObserver.observe(HOST_DOC.body, { childList: true, subtree: true });
    }
  } catch (error) {
    HOST_DOC.removeEventListener('change', onSettingsChange);
    panelObserver?.disconnect();
    surfaceObserver?.disconnect();
    lifecycleCleanup?.();
    if (resizeBound) moduleWindow.removeEventListener?.('resize', onResize);
    engine.destroy();
    eventFacade.clear();
    throw error;
  }

  function destroy() {
    if (disposed) return false;
    disposed = true;
    HOST_DOC.removeEventListener('change', onSettingsChange);
    panelObserver?.disconnect();
    panelObserver = null;
    surfaceObserver?.disconnect();
    surfaceObserver = null;
    observedParents = [];
    lifecycleCleanup?.();
    lifecycleCleanup = null;
    if (resizeBound) {
      moduleWindow.removeEventListener?.('resize', onResize);
      resizeBound = false;
    }
    engine.destroy();
    eventFacade.clear();
    return true;
  }

  return {
    api: Object.freeze({
      version: '1.0.6',
      setEnabled,
      refresh() {
        if (disposed) return false;
        const result = engine.refresh();
        bindSurfaceObserver();
        return result;
      },
      getStatus: engine.getStatus,
    }),
    dispose: destroy,
  };
}
