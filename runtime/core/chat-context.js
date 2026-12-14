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
  'SETTINGS_UPDATED',
  'PRESET_RENAMED',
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
  const eventSubscriptions = new Map();
  const lifecycleSubscribers = new Set();
  let lifecycleSourceCleanup = null;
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

  function readIdentity() {
    try {
      if (typeof hostAdapter?.getChatIdentity === 'function') return hostAdapter.getChatIdentity();
      const snapshot = hostAdapter?.getChatSnapshot?.();
      if (!snapshot) return null;
      const { chat, ...identity } = snapshot;
      return Object.freeze(identity);
    } catch { return null; }
  }

  function addHostEventSubscriber(eventKey, callback, ownerId) {
    const adapter = requireAdapter('subscribe');
    let entry = eventSubscriptions.get(eventKey);
    if (!entry) {
      const subscribers = new Set();
      const dispatch = (...args) => {
        for (const subscriber of [...subscribers]) {
          try { subscriber(...args); }
          catch (error) { report(error, { type: 'host-event-dispatch', ownerId, event: eventKey }); }
        }
      };
      const unsubscribe = adapter.subscribe(eventKey, dispatch);
      entry = { subscribers, unsubscribe };
      eventSubscriptions.set(eventKey, entry);
    }
    entry.subscribers.add(callback);
    let active = true;
    return () => {
      if (!active) return false;
      active = false;
      const current = eventSubscriptions.get(eventKey);
      if (!current) return false;
      current.subscribers.delete(callback);
      if (!current.subscribers.size) {
        eventSubscriptions.delete(eventKey);
        try { current.unsubscribe?.(); }
        catch (error) { report(error, { type: 'event-unsubscribe', ownerId, event: eventKey }); }
      }
      return true;
    };
  }

  function dispatchLifecycle(type) {
    const identity = readIdentity();
    const currentChatId = String(identity?.currentChatId ?? '').trim();
    const lastMessageId = Number.isSafeInteger(identity?.lastMessageId) ? identity.lastMessageId : -1;
    const hasActiveChat = Boolean(currentChatId) || lastMessageId >= 0;
    const event = Object.freeze({
      type,
      chatKey: hasActiveChat ? (identity?.chatKey || null) : null,
      ownerType: identity?.ownerType || null,
      ownerId: identity?.ownerId || null,
      currentChatId: identity?.currentChatId ?? '',
      lastMessageId,
    });
    for (const subscriber of [...lifecycleSubscribers]) {
      try { subscriber.deliver(event); }
      catch (error) { report(error, { type: 'lifecycle-dispatch', ownerId: subscriber.ownerId, event: type }); }
    }
  }

  function ensureLifecycleSource() {
    if (lifecycleSourceCleanup) return true;
    const adapter = requireAdapter('subscribe');
    const subscriptions = [];
    const cleanupAll = () => {
      for (const cleanup of subscriptions.splice(0).reverse()) {
        try { cleanup?.(); } catch (error) { report(error, { type: 'lifecycle-source-cleanup' }); }
      }
    };
    for (const [eventKey, type] of [['CHAT_CHANGED', 'chat-changed'], ['CHAT_LOADED', 'chat-loaded']]) {
      try {
        subscriptions.push(addHostEventSubscriber(eventKey, () => dispatchLifecycle(type), 'core.chat-context'));
      } catch (error) {
        if (error?.code !== 'TLE_HOST_CAPABILITY_UNSUPPORTED') {
          cleanupAll();
          throw error;
        }
      }
    }
    try {
      if (typeof adapter.observeChatRoot === 'function') {
        const unsubscribe = adapter.observeChatRoot(() => dispatchLifecycle('chat-root-changed'));
        if (typeof unsubscribe === 'function') subscriptions.push(unsubscribe);
      }
    } catch (error) {
      if (error?.code !== 'TLE_HOST_CAPABILITY_UNSUPPORTED') {
        cleanupAll();
        throw error;
      }
    }
    if (!subscriptions.length) throw fail('当前宿主没有可用的聊天生命周期通知能力。');
    lifecycleSourceCleanup = cleanupAll;
    return true;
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
      getIdentity() {
        assertActive();
        return readIdentity();
      },
      getSummary() {
        assertActive();
        if (typeof hostAdapter?.getChatSummary === 'function') {
          return hostAdapter.getChatSummary();
        }
        const snapshot = requireAdapter('getChatSnapshot').getChatSnapshot();
        if (!snapshot) return null;
        const hiddenMessageIds = [];
        const chat = Array.isArray(snapshot.chat) ? snapshot.chat : [];
        for (let index = 0; index < chat.length; index++) {
          const message = chat[index];
          if (message?.is_system === true || message?.is_system === 'true' || message?.is_system === 1) {
            hiddenMessageIds.push(index);
          }
        }
        return Object.freeze({
          chatKey: snapshot.chatKey,
          ownerType: snapshot.ownerType,
          ownerId: snapshot.ownerId,
          currentChatId: snapshot.currentChatId,
          lastMessageId: snapshot.lastMessageId,
          messageCount: chat.length,
          hiddenMessageIds: Object.freeze(hiddenMessageIds),
        });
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
        const subscriber = { ownerId, deliver: event => deliver(handler, event) };
        lifecycleSubscribers.add(subscriber);
        try { ensureLifecycleSource(); }
        catch (error) {
          lifecycleSubscribers.delete(subscriber);
          if (!lifecycleSubscribers.size && lifecycleSourceCleanup) {
            const cleanup = lifecycleSourceCleanup;
            lifecycleSourceCleanup = null;
            cleanup();
          }
          throw error;
        }
        return bindCleanup(() => {
          lifecycleSubscribers.delete(subscriber);
          if (!lifecycleSubscribers.size && lifecycleSourceCleanup) {
            const cleanup = lifecycleSourceCleanup;
            lifecycleSourceCleanup = null;
            cleanup();
          }
        });
      },
      subscribeEvents(eventKeys, handler) {
        assertActive();
        if (!Array.isArray(eventKeys) || !eventKeys.length || typeof handler !== 'function') {
          throw fail('subscribeEvents 需要非空事件列表和处理函数。');
        }
        const keys = [...new Set(eventKeys.map(value => String(value || '').trim()))];
        const invalid = keys.find(key => !ALLOWED_HOST_EVENTS.has(key));
        if (invalid) throw fail('不允许订阅未登记的宿主事件：' + invalid);
        requireAdapter('subscribe');
        const subscriptions = [];
        try {
          for (const key of keys) {
            const callback = (...args) => {
              if (destroyed || viewDestroyed || signal.aborted) return;
              try { handler(...args); }
              catch (error) { report(error, { type: 'host-event-handler', ownerId, event: key }); }
            };
            subscriptions.push(addHostEventSubscriber(key, callback, ownerId));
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
      for (const entry of eventSubscriptions.values()) {
        try { entry.unsubscribe?.(); } catch {}
      }
      eventSubscriptions.clear();
      lifecycleSubscribers.clear();
      lifecycleSourceCleanup = null;
      return true;
    },
  });
}
