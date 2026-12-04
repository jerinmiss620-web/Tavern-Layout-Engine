const ALLOWED_HOST_EVENTS = new Set([
  'APP_READY',
  'CHAT_CHANGED',
  'CHAT_LOADED',
  'CHAT_RENAMED',
  'CHAT_DELETED',
  'CHARACTER_RENAMED',
  'CHARACTER_DELETED',
  'MESSAGE_SENT',
  'MESSAGE_RECEIVED',
  'MESSAGE_UPDATED',
  'MESSAGE_SWIPED',
  'MESSAGE_DELETED',
  'MORE_MESSAGES_LOADED',
  'GENERATION_STARTED',
  'GENERATION_ENDED',
  'GENERATION_STOPPED',
  'PERSONA_CHANGED',
  'PERSONA_UPDATED',
  'USER_MESSAGE_RENDERED',
  'CHARACTER_MESSAGE_RENDERED',
]);

function fail(message, cause) {
  const error = new Error('[TLE Chat Context] ' + message);
  if (cause !== undefined) error.cause = cause;
  return error;
}

export function createChatContextService(options = {}) {
  const hostAdapter = options.hostAdapter || null;
  const onError = typeof options.onError === 'function' ? options.onError : () => {};
  const cleanups = new Set();
  let destroyed = false;

  function report(error, details = {}) {
    try { onError(error instanceof Error ? error : new Error(String(error)), Object.freeze(details)); } catch {}
  }
  function assertAlive() {
    if (destroyed) throw fail('Service 已销毁。');
  }
  function requireAdapter(method) {
    assertAlive();
    if (!hostAdapter || typeof hostAdapter[method] !== 'function') {
      const error = fail('当前宿主不支持能力：' + method);
      error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
      error.capability = 'chat:' + method;
      throw error;
    }
    return hostAdapter;
  }

  function createModuleView({ id, signal } = {}) {
    assertAlive();
    const ownerId = String(id || '').trim();
    if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail('无效模块 ID：' + ownerId);
    if (!signal || typeof signal.aborted !== 'boolean' ||
        typeof signal.addEventListener !== 'function' || typeof signal.removeEventListener !== 'function' ||
        signal.aborted) {
      throw fail('必须绑定有效且尚未终止的模块 AbortSignal。');
    }
    const ownedCleanups = new Set();
    let viewDestroyed = false;

    function assertActive() {
      assertAlive();
      if (viewDestroyed || signal.aborted) throw fail('模块服务引用已失效：' + ownerId);
    }
    function bindCleanup(cleanup) {
      let active = true;
      const dispose = () => {
        if (!active) return false;
        active = false;
        signal.removeEventListener('abort', dispose);
        ownedCleanups.delete(dispose);
        cleanups.delete(dispose);
        try { cleanup(); }
        catch (error) { report(error, { type: 'cleanup', ownerId }); }
        return true;
      };
      ownedCleanups.add(dispose);
      cleanups.add(dispose);
      signal.addEventListener('abort', dispose, { once: true });
      return dispose;
    }
    function deliver(handler, event) {
      if (destroyed || viewDestroyed || signal.aborted) return;
      try { handler(Object.freeze(event)); }
      catch (error) { report(error, { type: 'lifecycle-handler', ownerId, event: event.type }); }
    }

    const view = {
      getActive() {
        assertActive();
        return requireAdapter('getChatSnapshot').getChatSnapshot();
      },
      getCurrentRole() {
        assertActive();
        return requireAdapter('getCurrentRole').getCurrentRole();
      },
      isGenerating() {
        assertActive();
        return Boolean(requireAdapter('isGenerating').isGenerating());
      },
      async executeSlashCommand(command, expectedChatKey) {
        assertActive();
        const result = await requireAdapter('executeSlashCommand')
          .executeSlashCommand(String(command || ''), expectedChatKey, { signal });
        assertActive();
        return result;
      },
      subscribeLifecycle(handler) {
        assertActive();
        if (typeof handler !== 'function') throw fail('生命周期处理器必须是函数。');
        const adapter = requireAdapter('subscribe');
        const subscriptions = [];
        for (const [eventKey, type] of [['CHAT_CHANGED', 'chat-changed'], ['CHAT_LOADED', 'chat-loaded']]) {
          try {
            subscriptions.push(adapter.subscribe(eventKey, () => {
              let snapshot = null;
              try { snapshot = adapter.getChatSnapshot?.(); } catch {}
              deliver(handler, { type, chatKey: snapshot?.chatKey || null });
            }));
          } catch (error) {
            if (error?.code !== 'TLE_HOST_CAPABILITY_UNSUPPORTED') {
              for (const unsubscribe of subscriptions.splice(0).reverse()) { try { unsubscribe(); } catch {} }
              throw error;
            }
          }
        }
        try {
          if (typeof adapter.observeChatRoot === 'function') {
            subscriptions.push(adapter.observeChatRoot(() => {
              let snapshot = null;
              try { snapshot = adapter.getChatSnapshot?.(); } catch {}
              deliver(handler, { type: 'chat-root-changed', chatKey: snapshot?.chatKey || null });
            }));
          }
        } catch (error) {
          if (error?.code !== 'TLE_HOST_CAPABILITY_UNSUPPORTED') {
            for (const unsubscribe of subscriptions.splice(0).reverse()) { try { unsubscribe(); } catch {} }
            throw error;
          }
        }
        if (!subscriptions.length) throw fail('当前宿主没有可用的聊天生命周期通知能力。');
        const unsubscribe = bindCleanup(() => {
          for (const cleanup of subscriptions.splice(0).reverse()) {
            try { cleanup(); } catch (error) { report(error, { type: 'event-unsubscribe', ownerId }); }
          }
        });
        return unsubscribe;
      },
      subscribeEvents(eventKeys, handler) {
        assertActive();
        if (!Array.isArray(eventKeys) || !eventKeys.length || typeof handler !== 'function') {
          throw fail('subscribeEvents 需要非空事件列表和处理函数。');
        }
        const keys = [...new Set(eventKeys.map(value => String(value || '').trim()))];
        const invalid = keys.find(key => !ALLOWED_HOST_EVENTS.has(key));
        if (invalid) throw fail('不允许订阅未登记的宿主事件：' + invalid);
        const adapter = requireAdapter('subscribe');
        const subscriptions = [];
        try {
          for (const key of keys) {
            subscriptions.push(adapter.subscribe(key, (...args) => {
              if (destroyed || viewDestroyed || signal.aborted) return;
              try { handler(...args); }
              catch (error) { report(error, { type: 'host-event-handler', ownerId, event: key }); }
            }));
          }
        } catch (error) {
          for (const unsubscribe of subscriptions.splice(0).reverse()) { try { unsubscribe(); } catch {} }
          throw error;
        }
        return bindCleanup(() => {
          for (const unsubscribe of subscriptions.splice(0).reverse()) {
            try { unsubscribe(); } catch (error) { report(error, { type: 'event-unsubscribe', ownerId }); }
          }
        });
      },
      destroy() {
        if (viewDestroyed) return false;
        viewDestroyed = true;
        for (const dispose of [...ownedCleanups]) dispose();
        return true;
      },
    };
    return Object.freeze(view);
  }

  return Object.freeze({
    createModuleView,
    destroy() {
      if (destroyed) return false;
      destroyed = true;
      for (const dispose of [...cleanups]) dispose();
      cleanups.clear();
      return true;
    },
    get destroyed() { return destroyed; },
  });
}
