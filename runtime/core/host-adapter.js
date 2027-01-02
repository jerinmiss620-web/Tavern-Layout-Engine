// Core is injected into the host document by Stable Loader. Use the loader's
// explicit host bridge and canonical document.defaultView; parent.document is
// a fallback when the injected lexical bridge is unavailable in WebKit.
export function resolveCoreHostContext(runtimeWindow, injectedScriptWindow = null, injectedHostWindow = null) {
  const scriptWindow = injectedScriptWindow || runtimeWindow;
  let parentWindow = null;
  let parentDocument = null;
  try {
    parentWindow = runtimeWindow?.parent || null;
    parentDocument = parentWindow?.document || null;
  } catch {}
  const fallbackDocument = injectedHostWindow?.document ||
    parentDocument || runtimeWindow?.document || scriptWindow?.document || null;
  const defaultView = fallbackDocument?.defaultView || null;
  let canonicalWindow = null;
  try {
    const defaultDocument = defaultView?.document;
    const sameDocument = defaultDocument === fallbackDocument ||
      Boolean(defaultDocument?.documentElement &&
        fallbackDocument?.documentElement &&
        (defaultDocument.documentElement === fallbackDocument.documentElement ||
          defaultDocument.documentElement.isSameNode?.(fallbackDocument.documentElement) === true));
    if (sameDocument) canonicalWindow = defaultView;
  } catch {}
  // The explicit Loader bridge is preferred, but parent.document.defaultView
  // remains a deterministic fallback if the injected lexical bridge is absent.
  const hostWindow = canonicalWindow || injectedHostWindow || parentWindow || runtimeWindow || scriptWindow;
  const hostDocument = hostWindow?.document || fallbackDocument;
  if (!hostWindow || !hostDocument?.documentElement) {
    throw new Error('[TLE Core] 无法从 Loader 握手确认宿主 Window/Document。');
  }
  return Object.freeze({ scriptWindow, hostWindow, hostDocument });
}

// TT ABI 1 exposes the verified base host surface (context, fetch, invoke and assets).
// ABI 2 adds extension APIs such as the extension store. Keep those capabilities
// separately gated; do not reject the entire TLE Core on an otherwise valid ABI 1 host.
const SUPPORTED_TT_ABI_VERSIONS = Object.freeze([1, 2]);

// TT 2.3 / ABI 1 predates the optional native host identity global. Read the
// authoritative marker from the current, parent or top-level Window when it
// exists; never infer desktop/mobile from UA, viewport or touch heuristics.
function readTTHostKind(hostWindow) {
  const candidates = [hostWindow];
  try { candidates.push(hostWindow?.parent); } catch {}
  try { candidates.push(hostWindow?.top); } catch {}
  for (const candidate of new Set(candidates)) {
    try {
      const kind = candidate?.__TAURITAVERN_HOST__?.kind;
      if (kind === 'desktop' || kind === 'mobile') return kind;
    } catch {}
  }
  return 'unknown';
}

function assertWindow(hostWindow, hostDocument) {
  if (!hostWindow || !hostDocument?.documentElement) {
    throw new Error('[TLE Host Adapter] 宿主 window/document 不可用。');
  }
  if (typeof hostWindow.fetch !== 'function') {
    throw new Error('[TLE Host Adapter] 宿主 fetch 不可用。');
  }
  if (typeof hostWindow.SillyTavern?.getContext !== 'function') {
    throw new Error('[TLE Host Adapter] SillyTavern.getContext 不可用；拒绝猜测其他接口。');
  }
  const context = hostWindow.SillyTavern.getContext();
  if (!context || typeof context.getRequestHeaders !== 'function') {
    throw new Error('[TLE Host Adapter] 当前宿主未提供 getRequestHeaders。');
  }
  return context;
}

function importHostScript(hostWindow, path) {
  const source = String(path || '');
  if (!(source === '/script.js' || /^\/scripts\/[a-z0-9._/-]+\.js$/i.test(source)) || source.includes('..')) {
    throw new Error('[TLE Host Adapter] 仅允许导入酒馆 /scripts/ 下的模块。');
  }
  const url = new URL(source, hostWindow.location.href);
  if (url.origin !== hostWindow.location.origin) {
    throw new Error('[TLE Host Adapter] 脚本导入必须保持同源。');
  }
  if (typeof hostWindow.Function !== 'function') {
    const error = new Error('[TLE Host Adapter] 当前宿主不支持已验证的脚本模块导入桥。');
    error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
    error.capability = 'script:import';
    throw error;
  }
  return hostWindow.Function('url', 'return import(url)')(url.href);
}

function readChatIdentity(context) {
  const groupActive = context.groupId !== undefined && context.groupId !== null && context.groupId !== '';
  const characterId = Number(context.characterId);
  const characterActive = context.characterId !== undefined && context.characterId !== null &&
    context.characterId !== '' && Number.isInteger(characterId) && characterId >= 0 &&
    (Boolean(context.characters?.[characterId]) || Boolean(context.name2));
  const chat = Array.isArray(context.chat) ? context.chat : null;
  let currentChatId = context.chatId;
  try {
    if (typeof context.getCurrentChatId === 'function') currentChatId = context.getCurrentChatId();
  } catch {}
  const hasActiveChat = Boolean(String(currentChatId ?? '').trim()) || (chat?.length ?? 0) > 0;
  if ((!groupActive && !characterActive) || !hasActiveChat) return null;
  const ownerType = groupActive ? 'group' : 'character';
  const ownerId = String(groupActive ? context.groupId : context.characterId);
  return Object.freeze({
    chatKey: ownerType + ':' + ownerId + ':' + (currentChatId ?? ''),
    ownerType,
    ownerId,
    currentChatId: currentChatId == null ? '' : String(currentChatId),
    lastMessageId: chat ? chat.length - 1 : -1,
  });
}

function createAdapter(id, hostWindow, hostDocument, extra = {}) {
  const readyThemeControls = new WeakSet();
  const adapter = {
    id,
    version: '1.0.0',
    hostWindow,
    hostDocument,
    getContext() {
      const context = hostWindow.SillyTavern.getContext();
      if (!context || typeof context.getRequestHeaders !== 'function') {
        throw new Error('[TLE Host Adapter ' + id + '] 当前酒馆上下文尚未就绪。');
      }
      return context;
    },
    getRequestHeaders() {
      const headers = adapter.getContext().getRequestHeaders();
      if (!headers || typeof headers !== 'object') {
        throw new Error('[TLE Host Adapter ' + id + '] 原生请求凭证格式无效。');
      }
      return headers;
    },
    async moveThemeWallpapers(moves) {
      const runtime = typeof window === 'object' ? window : null;
      const owner = [hostWindow, hostWindow.TavernHelper, runtime, runtime?.TavernHelper]
        .find(candidate => typeof candidate?.getVariables === 'function');
      if (typeof owner?.updateVariablesWith !== 'function') throw new Error('无法写入主题壁纸绑定。');
      await owner.updateVariablesWith(vars => {
        const bindings = { ...vars.squirrel_theme_bg_bindings };
        for (const [from, to, expected] of moves) {
          if (Object.hasOwn(bindings, to) || bindings[from] !== expected || typeof expected !== 'string') {
            throw new Error('主题壁纸绑定已变化，请刷新后重试。');
          }
          bindings[to] = expected;
          delete bindings[from];
        }
        vars.squirrel_theme_bg_bindings = bindings;
        return vars;
      }, { type: 'global' });
      const result = adapter.getGlobalVariables().squirrel_theme_bg_bindings;
      if (moves.some(([from, to, value]) => result?.[to] !== value || Object.hasOwn(result, from))) {
        throw new Error('无法确认壁纸绑定已迁移。');
      }
    },
    getGlobalVariables() {
      const runtimeWindow = typeof window === 'object' ? window : null;
      const owner = [hostWindow, hostWindow.TavernHelper, runtimeWindow, runtimeWindow?.TavernHelper]
        .find(candidate => typeof candidate?.getVariables === 'function');
      const reader = owner?.getVariables;
      if (typeof reader !== 'function') {
        const error = new Error('[TLE Host Adapter ' + id + '] Tavern Helper getVariables 全局变量读取接口不可用。');
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'variables:global-read';
        throw error;
      }
      const result = reader.call(owner, { type: 'global' });
      if (!result || typeof result !== 'object' || Array.isArray(result) ||
          (typeof result.then === 'function')) {
        throw new Error('[TLE Host Adapter ' + id + '] getVariables 未返回同步全局变量对象。');
      }
      return result;
    },
    getChatIdentity() {
      return readChatIdentity(adapter.getContext());
    },
    getChatSummary() {
      const context = adapter.getContext();
      const identity = readChatIdentity(context);
      if (!identity) return null;
      const chat = Array.isArray(context.chat) ? context.chat : [];
      const hiddenMessageIds = [];
      for (let index = 0; index < chat.length; index++) {
        const message = chat[index];
        if (message?.is_system === true || message?.is_system === 'true' || message?.is_system === 1) {
          hiddenMessageIds.push(index);
        }
      }
      return Object.freeze({
        ...identity,
        messageCount: chat.length,
        hiddenMessageIds: Object.freeze(hiddenMessageIds),
      });
    },
    getChatSnapshot() {
      const context = adapter.getContext();
      const identity = readChatIdentity(context);
      if (!identity || !Array.isArray(context.chat)) return null;
      const messages = context.chat.map(message => {
        const extra = message?.extra && typeof message.extra === 'object' ? message.extra : {};
        const genId = extra.gen_id ?? message?.gen_id ?? '';
        const sendDate = message?.send_date ?? message?.sendDate ?? extra.send_date ?? '';
        return Object.freeze({
          is_system: message?.is_system,
          is_user: message?.is_user,
          mes: message?.mes ?? message?.message ?? '',
          message: message?.message ?? '',
          name: message?.name ?? message?.name2 ?? '',
          name2: message?.name2 ?? '',
          send_date: sendDate,
          sendDate: message?.sendDate ?? '',
          gen_id: genId,
          extra: Object.freeze({ gen_id: genId, send_date: sendDate }),
        });
      });
      return Object.freeze({ ...identity, chat: Object.freeze(messages) });
    },
    getCurrentRole() {
      const context = adapter.getContext();
      if (!context || context.groupId != null) return null;
      const character = context.characters?.[context.characterId];
      return character?.avatar ? Object.freeze({
        key: String(character.avatar),
        name: String(character.name || '未命名角色'),
      }) : null;
    },
    isGenerating() {
      const stop = hostDocument.querySelector('#mes_stop');
      if (!stop || stop.hidden) return false;
      let style;
      try { style = hostWindow.getComputedStyle(stop); } catch { return false; }
      return style.display !== 'none' && style.visibility !== 'hidden' && stop.getClientRects().length > 0;
    },
    async executeSlashCommand(command, expectedChatKey, options = {}) {
      const signal = options?.signal || null;
      const assertActive = () => {
        if (signal?.aborted) throw new Error('[TLE Host Adapter ' + id + '] Slash command 已随模块生命周期取消。');
      };
      assertActive();
      const initial = adapter.getChatSnapshot();
      if (!initial) throw new Error('请先进入一个角色或群聊。');
      if (expectedChatKey && initial.chatKey !== expectedChatKey) throw new Error('聊天已切换，已取消操作。');
      let context = adapter.getContext();
      let executor = context.executeSlashCommandsWithOptions;
      if (typeof executor !== 'function') {
        const module = await importHostScript('/scripts/slash-commands.js');
        assertActive();
        const current = adapter.getChatSnapshot();
        if (!current || current.chatKey !== initial.chatKey ||
            (expectedChatKey && current.chatKey !== expectedChatKey)) {
          throw new Error('加载斜杠命令期间聊天已切换，已取消操作。');
        }
        context = adapter.getContext();
        executor = module.executeSlashCommandsWithOptions || module.executeSlashCommands;
      }
      if (typeof executor !== 'function') {
        throw new Error('当前酒馆没有提供可用的斜杠命令执行接口。');
      }
      assertActive();
      const current = adapter.getChatSnapshot();
      if (!current || current.chatKey !== initial.chatKey ||
          (expectedChatKey && current.chatKey !== expectedChatKey)) {
        throw new Error('聊天已切换，已取消操作。');
      }
      context = adapter.getContext();
      const result = await executor.call(context, String(command || ''));
      assertActive();
      return result;
    },
    supportsEvent(eventKey) {
      const context = adapter.getContext();
      const types = context.eventTypes || context.event_types;
      const type = types?.[String(eventKey || '')];
      const source = context.eventSource;
      const remove = source?.removeListener || source?.off;
      return Boolean(source && typeof source.on === 'function' && typeof remove === 'function' &&
        typeof type === 'string' && type);
    },
    observeChatRoot(handler) {
      if (typeof handler !== 'function') throw new Error('聊天根节点观察器必须提供回调。');
      const MutationObserverCtor = hostWindow.MutationObserver;
      if (typeof MutationObserverCtor !== 'function') {
        const error = new Error('[TLE Host Adapter ' + id + '] MutationObserver 不可用。');
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'chat:root-observer';
        throw error;
      }
      let previous = hostDocument.getElementById('chat');
      let active = true;
      let observed = false;
      const attach = () => {
        if (!active) return;
        if (observed) observer.disconnect();
        observed = false;
        if (previous) {
          for (let ancestor = previous.parentNode; ancestor && ancestor !== hostDocument; ancestor = ancestor.parentNode) {
            observer.observe(ancestor, { childList: true });
            observed = true;
          }
          if (observed) return;
        }
        const fallbackRoot = hostDocument.body || hostDocument.documentElement;
        if (fallbackRoot) {
          observer.observe(fallbackRoot, { childList: true, subtree: true });
          observed = true;
        }
      };
      const observer = new MutationObserverCtor(() => {
        if (!active) return;
        const current = hostDocument.getElementById('chat');
        if (current === previous) {
          if (previous && !previous.isConnected) attach();
          return;
        }
        const hadRoot = Boolean(previous);
        const hasRoot = Boolean(current);
        previous = current;
        attach();
        try { handler(Object.freeze({ hadRoot, hasRoot })); } catch {}
      });
      attach();
      return () => {
        if (!active) return false;
        active = false;
        observer.disconnect();
        return true;
      };
    },
    fetch(path, init = {}) {
      const target = String(path || '');
      if (!target.startsWith('/api/') || target.startsWith('//') || target.includes('\\')) {
        throw new Error('[TLE Host Adapter ' + id + '] 仅允许同源 /api/ 请求。');
      }
      return hostWindow.fetch(target, { ...init, credentials: 'same-origin' });
    },
    fetchResourceAsset(path, init = {}) {
      const method = String(init.method || 'GET').toUpperCase();
      const target = new URL(String(path || ''), hostWindow.location?.origin);
      const allowedPath = /^\/(?:User%20Avatars|characters)\/[^/]+$/i.test(target.pathname);
      if (method !== 'GET' || target.origin !== hostWindow.location?.origin ||
          !allowedPath || target.search || target.hash) {
        throw new Error('[TLE Host Adapter ' + id + '] 资源图片读取目标不在允许范围内。');
      }
      return hostWindow.fetch(target.href, { ...init, method: 'GET', credentials: 'same-origin' });
    },
    importHostModule(path) {
      const source = String(path || '');
      const allowed = new Set([
        '/script.js',
        '/scripts/backgrounds.js',
        '/scripts/utils.js',
        '/scripts/world-info.js',
        '/scripts/personas.js',
        '/scripts/power-user.js',
        '/scripts/preset-manager.js',
        '/scripts/openai.js',
        '/scripts/slash-commands.js',
        '/scripts/group-chats.js',
      ]);
      if (!allowed.has(source)) {
        const error = new Error('[TLE Host Adapter ' + id + '] 仅允许导入酒馆已登记的宿主模块：' + source);
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'script:import';
        throw error;
      }
      return importHostScript(hostWindow, source);
    },
    withThemeControl(action) {
      if (typeof action !== 'function') throw new Error('主题控件回调必须是函数。');
      const getSelect = () => {
        const select = hostDocument.getElementById('themes');
        return select?.tagName === 'SELECT' && select.isConnected ? select : null;
      };
      const connected = getSelect();
      if (connected) return action(connected);
      if (id !== 'tt') return action(null);

      const panel = hostDocument.getElementById('user-settings-block');
      const runtime = hostWindow.__TAURITAVERN_PANEL_RUNTIME__;
      const slot = panel?.dataset?.ttRuntimeSlotId;
      if (!slot || typeof runtime?.setVisible !== 'function' || typeof runtime?.reconcile !== 'function') {
        return action(null);
      }

      // TT parks the closed settings drawer and disconnects its native theme
      // select. Temporarily lease the real control without clicking the drawer
      // toggle (which would interfere with the active TLE picker), then restore
      // the drawer's original open/closed state even when the callback throws.
      const restoreVisible = panel.classList.contains('openDrawer');
      try {
        runtime.setVisible(slot, true);
        runtime.reconcile();
        return action(getSelect());
      } finally {
        runtime.setVisible(slot, restoreVisible);
        runtime.reconcile();
      }
    },
    getThemeSelect() {
      return adapter.withThemeControl(select => select);
    },
    listThemes() {
      return adapter.withThemeControl(select => {
        if (!select) throw new Error('[TLE Host Adapter ' + id + '] 原生主题控件当前不可用。');
        return [...select.options].filter(option => Boolean(option.value)).map(option => ({
          key: JSON.stringify(['themes', option.value]),
          value: option.value,
          label: option.textContent?.trim() || option.value,
          selected: option.selected,
          disabled: Boolean(select.disabled || option.disabled || option.parentElement?.disabled),
        }));
      });
    },
    getActiveTheme(changedControl = null) {
      const context = adapter.getContext();
      const candidates = [
        hostWindow.power_user?.theme,
        hostWindow.powerUserSettings?.theme,
        context.powerUserSettings?.theme,
      ];
      const active = candidates.find(value => typeof value === 'string' && value.trim());
      const saved = active?.trim() || '';
      const control = hostDocument.getElementById('themes');
      if (control?.tagName === 'SELECT') {
        const selected = control.value.trim();
        // A newly populated select can still have the browser's implicit first
        // option. Once synchronized, the live selection leads async settings.
        if (selected && (control === changedControl || selected === saved ||
            control.selectedIndex > 0 || control.selectedOptions[0]?.defaultSelected)) {
          readyThemeControls.add(control);
        }
        if (selected && (!saved || readyThemeControls.has(control))) return selected;
      }
      // Reading the active theme must not mount a parked TT drawer again.
      if (saved || control) return saved;
      return adapter.withThemeControl(select => String(select?.value || '').trim());
    },
    getPowerUserSettings() {
      const context = adapter.getContext();
      return context.powerUserSettings || hostWindow.power_user || hostWindow.powerUserSettings || null;
    },
    getThumbnailUrl(type, file, context = null) {
      try {
        if (!file) return '';
        if (id === 'tt') {
          const assets = hostWindow.__TAURITAVERN__?.assets;
          const helper = typeof assets?.thumbnailUrl === 'function'
            ? assets.thumbnailUrl
            : hostWindow.__TAURITAVERN_THUMBNAIL__;
          if (typeof helper !== 'function') return '';
          const source = String(helper.call(assets, type, file) || '').trim();
          if (!source) return '';
          const resolved = new URL(source, hostWindow.location.href);
          const tauriHost = id === 'tt' && hostWindow.location?.protocol === 'tauri:';
          const sameOrigin = tauriHost
            ? resolved.protocol === 'tauri:' &&
              resolved.host === hostWindow.location.host &&
              !resolved.username && !resolved.password
            : resolved.origin === hostWindow.location.origin &&
              ['http:', 'https:'].includes(resolved.protocol);
          if (!sameOrigin) return '';
          return resolved.href;
        }
        const hostContext = context || adapter.getContext();
        const helper = hostContext?.getThumbnailUrl || hostWindow.getThumbnailUrl;
        return typeof helper === 'function' ? String(helper(type, file) || '') : '';
      } catch { return ''; }
    },

    getExtensionStore() {
      if (id !== 'tt') {
        const error = new Error('[TLE Host Adapter ' + id + '] TT 扩展存储仅适用于 TT 宿主。');
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'extension:store';
        throw error;
      }
      const store = hostWindow.__TAURITAVERN__?.api?.extension?.store;
      const required = ['tryGetJson', 'getJson', 'setJson', 'listKeys', 'getBlob', 'setBlob'];
      const missing = required.filter(method => typeof store?.[method] !== 'function');
      if (missing.length) {
        const error = new Error('[TLE Host Adapter tt] TT 扩展存储缺少已验证方法：' + missing.join(', '));
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'extension:store';
        throw error;
      }
      return store;
    },
    getHostKind() {
      return extra.hostKind || 'web';
    },

    async saveSettingsDebounced() {
      const context = adapter.getContext();
      if (typeof context.saveSettingsDebounced !== 'function') {
        throw new Error('[TLE Host Adapter ' + id + '] 宿主未提供 saveSettingsDebounced，无法安全保存主题回退。');
      }
      return context.saveSettingsDebounced();
    },
    async resetActiveTheme() {
      const settings = adapter.getPowerUserSettings();
      if (!settings || typeof settings !== 'object') {
        throw new Error('[TLE Host Adapter ' + id + '] 无法读取原生主题设置，未重置活动主题。');
      }
      settings.theme = undefined;
      return adapter.saveSettingsDebounced();
    },
    subscribe(eventKey, handler) {
      if (typeof handler !== 'function') throw new Error('事件处理器必须是函数。');
      const context = adapter.getContext();
      const source = context.eventSource;
      const types = context.eventTypes || context.event_types;
      const type = types?.[String(eventKey || '')];
      const remove = source?.removeListener || source?.off;
      if (!source || typeof source.on !== 'function' || typeof remove !== 'function' ||
          typeof type !== 'string' || !type) {
        const error = new Error('[TLE Host Adapter ' + id + '] 不支持事件：' + eventKey);
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'event:' + String(eventKey || '');
        throw error;
      }
      source.on(type, handler);
      let active = true;
      return () => {
        if (!active) return false;
        active = false;
        remove.call(source, type, handler);
        return true;
      };
    },
    emitEvent(eventKey, ...args) {
      const key = String(eventKey || '');
      if (!['CHAT_RENAMED', 'CHAT_DELETED'].includes(key)) {
        const error = new Error('[TLE Host Adapter ' + id + '] 不允许发布宿主事件：' + key);
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'event:emit:' + key;
        throw error;
      }
      const context = adapter.getContext();
      const source = context.eventSource;
      const types = context.eventTypes || context.event_types;
      const type = types?.[key];
      if (!source || typeof source.emit !== 'function' || typeof type !== 'string' || !type) {
        const error = new Error('[TLE Host Adapter ' + id + '] 当前宿主不支持发布事件：' + key);
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'event:emit:' + key;
        throw error;
      }
      return source.emit(type, ...args);
    },
    getInfo() {
      return Object.freeze({
        id,
        version: '1.0.0',
        contextAvailable: true,
        requestHeadersAvailable: true,
        eventSourceAvailable: (() => {
          const context = adapter.getContext();
          const source = context.eventSource;
          const types = context.eventTypes || context.event_types;
          const remove = source?.removeListener || source?.off;
          return Boolean(source && typeof source.on === 'function' &&
            typeof remove === 'function' && types && Object.values(types).some(type => typeof type === 'string' && type));
        })(),
        themeControlAvailable: Boolean(
          hostDocument.getElementById('themes')?.tagName === 'SELECT' ||
          id === 'tt' && (() => {
            const panel = hostDocument.getElementById('user-settings-block');
            const runtime = hostWindow.__TAURITAVERN_PANEL_RUNTIME__;
            return Boolean(panel?.dataset?.ttRuntimeSlotId &&
              typeof runtime?.setVisible === 'function' && typeof runtime?.reconcile === 'function');
          })()
        ),
        extensionStoreAvailable: id === 'tt' && (() => { const store = hostWindow.__TAURITAVERN__?.api?.extension?.store; return ['tryGetJson', 'getJson', 'setJson', 'listKeys', 'getBlob', 'setBlob'].every(method => typeof store?.[method] === 'function'); })(),
        ...extra,
      });
    },
  };
  return Object.freeze(adapter);
}

export function createSillyTavernAdapter(hostWindow, hostDocument = hostWindow?.document) {
  if (hostWindow?.__TAURITAVERN__ || hostWindow?.__TAURI_RUNNING__ === true ||
      hostWindow?.__TAURI__ || hostWindow?.__TAURI_INTERNALS__) {
    throw new Error('[TLE Host Adapter] 当前不是可确认的 PC SillyTavern 宿主。');
  }
  assertWindow(hostWindow, hostDocument);
  return createAdapter('st', hostWindow, hostDocument, { runtimeAbi: null, hostKind: 'web' });
}

export async function createTauriTavernAdapter(hostWindow, hostDocument = hostWindow?.document) {
  const initialRuntime = hostWindow?.__TAURITAVERN__;
  if (!initialRuntime || typeof initialRuntime !== 'object') {
    throw new Error('[TLE Host Adapter] TT 原生运行时未就绪。');
  }

  // ABI 1 publishes ready after the composition root creates its host object.
  // Use the public main-ready promise as a fallback when ready is still null.
  const ready = initialRuntime.ready ?? hostWindow.__TAURITAVERN_MAIN_READY__;
  if (!ready || typeof ready.then !== 'function') {
    throw new Error('[TLE Host Adapter] TT 主应用就绪信号不可用；停止启动。');
  }
  await ready;

  // Read the live object after readiness rather than trusting an early snapshot.
  const tt = hostWindow.__TAURITAVERN__;
  if (!tt || typeof tt !== 'object') {
    throw new Error('[TLE Host Adapter] TT 原生运行时在启动期间消失。');
  }
  if (!SUPPORTED_TT_ABI_VERSIONS.includes(tt.abiVersion)) {
    throw new Error('[TLE Host Adapter] 未验证的 TT ABI：' + String(tt.abiVersion) +
      '（当前兼容 ABI 1/2）。');
  }
  // Host kind is supplemental metadata, not a prerequisite for the verified
  // TT base ABI. Older TT builds do not publish it; host-kind-specific
  // capabilities remain disabled when the result is 'unknown'.
  const hostKind = readTTHostKind(hostWindow);
  assertWindow(hostWindow, hostDocument);
  return createAdapter('tt', hostWindow, hostDocument, {
    runtimeAbi: tt.abiVersion,
    hostKind,
  });
}

export async function resolveHostAdapter(hostWindow, hostDocument = hostWindow?.document) {
  if (!hostWindow) throw new Error('[TLE Host Adapter] 缺少宿主 window。');
  if (hostWindow.__TAURITAVERN__ || hostWindow.__TAURI_RUNNING__ === true) {
    return createTauriTavernAdapter(hostWindow, hostDocument);
  }
  if (hostWindow.__TAURI__ || hostWindow.__TAURI_INTERNALS__) {
    throw new Error('[TLE Host Adapter] 检测到未知 Tauri 宿主；停止启动，禁止回退到 PC API。');
  }
  return createSillyTavernAdapter(hostWindow, hostDocument);
}
