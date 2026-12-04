const HOST_IDS = new Set(['st', 'tt']);
const TT_ABI_VERSION = 2;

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

function createAdapter(id, hostWindow, hostDocument, extra = {}) {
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
    fetch(path, init = {}) {
      const target = String(path || '');
      if (!target.startsWith('/api/') || target.startsWith('//') || target.includes('\\')) {
        throw new Error('[TLE Host Adapter ' + id + '] 仅允许同源 /api/ 请求。');
      }
      return hostWindow.fetch(target, { ...init, credentials: 'same-origin' });
    },
    withThemeControl(action) {
      if (typeof action !== 'function') throw new Error('主题控件回调必须是函数。');
      const select = hostDocument.getElementById('themes');
      return action(select?.tagName === 'SELECT' && select.isConnected ? select : null);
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
    getActiveTheme() {
      const context = adapter.getContext();
      const candidates = [
        hostWindow.power_user?.theme,
        hostWindow.powerUserSettings?.theme,
        context.powerUserSettings?.theme,
      ];
      const active = candidates.find(value => typeof value === 'string' && value.trim());
      if (active) return active.trim();
      return adapter.withThemeControl(select => String(select?.value || '').trim());
    },
    getPowerUserSettings() {
      const context = adapter.getContext();
      return context.powerUserSettings || hostWindow.power_user || hostWindow.powerUserSettings || null;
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
          false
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
  const tt = hostWindow?.__TAURITAVERN__;
  if (!tt || typeof tt !== 'object') {
    throw new Error('[TLE Host Adapter] TT 原生运行时未就绪。');
  }
  await tt.ready;
  if (tt.abiVersion !== TT_ABI_VERSION) {
    throw new Error('[TLE Host Adapter] 未验证的 TT ABI：' + String(tt.abiVersion));
  }
  const hostKind = hostWindow.__TAURITAVERN_HOST__?.kind;
  if (!['desktop', 'mobile'].includes(hostKind)) {
    throw new Error('[TLE Host Adapter] 无法确认 TT 宿主类型。');
  }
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
