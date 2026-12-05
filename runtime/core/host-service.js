function fail(message) {
  return new Error('[TLE Host Service] ' + message);
}

export function createHostService(hostAdapter) {
  if (!hostAdapter || !hostAdapter.hostWindow || !hostAdapter.hostDocument) {
    throw fail('需要已验证的 ST/TT Host Adapter。');
  }
  const rawWindow = hostAdapter.hostWindow;
  const hostWindow = Object.freeze({
    MutationObserver: typeof rawWindow.MutationObserver === 'function' ? rawWindow.MutationObserver : null,
    Event: typeof rawWindow.Event === 'function' ? rawWindow.Event : null,
    AbortController: typeof rawWindow.AbortController === 'function' ? rawWindow.AbortController : null,
    Date: Object.freeze({
      now: typeof rawWindow.Date?.now === 'function' ? rawWindow.Date.now.bind(rawWindow.Date) : Date.now,
    }),
    performance: rawWindow.performance && typeof rawWindow.performance.now === 'function'
      ? Object.freeze({ now: rawWindow.performance.now.bind(rawWindow.performance) }) : null,
    matchMedia: typeof rawWindow.matchMedia === 'function' ? rawWindow.matchMedia.bind(rawWindow) : null,
    getComputedStyle: typeof rawWindow.getComputedStyle === 'function'
      ? rawWindow.getComputedStyle.bind(rawWindow) : null,
    Node: rawWindow.Node ? Object.freeze({
      DOCUMENT_POSITION_FOLLOWING: rawWindow.Node.DOCUMENT_POSITION_FOLLOWING,
    }) : null,
    NodeFilter: rawWindow.NodeFilter ? Object.freeze({
      SHOW_TEXT: rawWindow.NodeFilter.SHOW_TEXT,
    }) : null,
    URL: rawWindow.URL ? Object.freeze({
      createObjectURL: typeof rawWindow.URL.createObjectURL === 'function'
        ? rawWindow.URL.createObjectURL.bind(rawWindow.URL) : null,
      revokeObjectURL: typeof rawWindow.URL.revokeObjectURL === 'function'
        ? rawWindow.URL.revokeObjectURL.bind(rawWindow.URL) : null,
    }) : null,
    crypto: rawWindow.crypto ? Object.freeze({
      randomUUID: typeof rawWindow.crypto.randomUUID === 'function'
        ? rawWindow.crypto.randomUUID.bind(rawWindow.crypto) : null,
    }) : null,
    requestAnimationFrame: typeof rawWindow.requestAnimationFrame === 'function'
      ? rawWindow.requestAnimationFrame.bind(rawWindow) : null,
    cancelAnimationFrame: typeof rawWindow.cancelAnimationFrame === 'function'
      ? rawWindow.cancelAnimationFrame.bind(rawWindow) : null,
    setTimeout: typeof rawWindow.setTimeout === 'function' ? rawWindow.setTimeout.bind(rawWindow) : null,
    clearTimeout: typeof rawWindow.clearTimeout === 'function' ? rawWindow.clearTimeout.bind(rawWindow) : null,
    addEventListener: typeof rawWindow.addEventListener === 'function'
      ? rawWindow.addEventListener.bind(rawWindow) : null,
    removeEventListener: typeof rawWindow.removeEventListener === 'function'
      ? rawWindow.removeEventListener.bind(rawWindow) : null,
    get innerWidth() { return Number(rawWindow.innerWidth) || 0; },
    get innerHeight() { return Number(rawWindow.innerHeight) || 0; },
    console: rawWindow.console || null,
    __TLE_PERFORMANCE_SAMPLER_V1__: rawWindow.__TLE_PERFORMANCE_SAMPLER_V1__ || null,
  });
  const legacyStorageKeys = Object.freeze({
    'session.companion': new Set(['tle.companion.v1']),
    'session.mask': new Set(['tle.maskHero.plans.v1', 'tle.maskHero.enabled']),
    'session.shortcuts': new Set(['tle.sessionShortcuts.config.v2', 'tle.chatTools.doubleClickTarget.v1']),
  });
  const runtimeFlagKeys = Object.freeze({
    'session.companion': new Set(['__TLE_COMPANION_PAGE_STARTUP_V1__']),
  });

  const methods = Object.freeze({
    getInfo: (...args) => hostAdapter.getInfo(...args),
    getHostKind: (...args) => hostAdapter.getHostKind(...args),
    fetch: (...args) => hostAdapter.fetch(...args),
    getRequestHeaders: (...args) => hostAdapter.getRequestHeaders(...args),
    withThemeControl: (...args) => hostAdapter.withThemeControl(...args),
    getThemeSelect: (...args) => hostAdapter.getThemeSelect(...args),
    listThemes: (...args) => hostAdapter.listThemes(...args),
    getActiveTheme: (...args) => hostAdapter.getActiveTheme(...args),
    saveSettingsDebounced: (...args) => hostAdapter.saveSettingsDebounced(...args),
    resetActiveTheme: (...args) => hostAdapter.resetActiveTheme(...args),
    confirm(message) {
      if (typeof rawWindow.confirm !== 'function') return false;
      return Boolean(rawWindow.confirm(String(message || '')));
    },
    notify(kind, message, title = 'Tavern Layout Engine') {
      const type = String(kind || 'info');
      const text = String(message || '');
      const toastr = rawWindow.toastr;
      const toast = toastr?.[type] || (type === 'warning' ? toastr?.warning : null);
      if (typeof toast === 'function') {
        toast.call(toastr, text, String(title || 'Tavern Layout Engine'));
        return true;
      }
      const method = type === 'error' ? 'error' : type === 'warning' ? 'warn' : 'info';
      rawWindow.console?.[method]?.('[TLE] ' + text);
      return false;
    },
    async copyText(value) {
      const text = String(value ?? '');
      const writeText = rawWindow.navigator?.clipboard?.writeText;
      if (typeof writeText !== 'function') {
        const error = fail('当前宿主不支持剪贴板写入。');
        error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
        error.capability = 'clipboard:write';
        throw error;
      }
      return writeText.call(rawWindow.navigator.clipboard, text);
    },
  });

  return Object.freeze({
    createModuleView({ id, signal } = {}) {
      const ownerId = String(id || '').trim();
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail('无效模块 ID。');
      if (!signal || typeof signal.aborted !== 'boolean' ||
          typeof signal.addEventListener !== 'function' || signal.aborted) {
        throw fail('必须绑定有效的模块 AbortSignal。');
      }
      let destroyed = false;
      let legacyAssetDbPromise = null;
      let legacyAssetDb = null;
      const closeLegacyAssetDb = () => {
        try { legacyAssetDb?.close(); } catch {}
        legacyAssetDb = null;
        legacyAssetDbPromise = null;
      };
      const onAbort = () => {
        destroyed = true;
        closeLegacyAssetDb();
      };
      const assertActive = () => {
        if (destroyed || signal.aborted) throw fail('模块服务引用已失效：' + ownerId);
      };
      const openLegacyAssetDb = () => {
        assertActive();
        if (ownerId !== 'session.mask') throw fail('此模块无权访问伪装侠头像资源库。');
        if (legacyAssetDb) return Promise.resolve(legacyAssetDb);
        if (legacyAssetDbPromise) return legacyAssetDbPromise;
        const indexedDB = rawWindow.indexedDB;
        if (!indexedDB || typeof indexedDB.open !== 'function') {
          const error = fail('当前浏览器不支持 IndexedDB，无法持久保存头像文件。');
          error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
          error.capability = 'indexeddb:legacy-mask-assets';
          return Promise.reject(error);
        }
        legacyAssetDbPromise = new Promise((resolve, reject) => {
          let settled = false;
          const finishError = error => {
            if (settled) return;
            settled = true;
            legacyAssetDbPromise = null;
            reject(error);
          };
          let request;
          try { request = indexedDB.open('TLEMaskHeroAssets', 1); }
          catch (error) { finishError(error); return; }
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'id' });
          };
          request.onsuccess = () => {
            const db = request.result;
            if (settled || destroyed || signal.aborted) {
              try { db.close(); } catch {}
              finishError(fail('模块服务引用已失效：' + ownerId));
              return;
            }
            settled = true;
            legacyAssetDb = db;
            db.onversionchange = () => {
              try { db.close(); } catch {}
              if (legacyAssetDb === db) {
                legacyAssetDb = null;
                legacyAssetDbPromise = null;
              }
            };
            resolve(db);
          };
          request.onerror = () => finishError(request.error || fail('伪装侠头像资源库打开失败。'));
          request.onblocked = () => finishError(fail('伪装侠头像资源库被其他页面占用，请关闭重复的酒馆页面后重试。'));
        });
        return legacyAssetDbPromise;
      };
      const runLegacyAssetTransaction = async (mode, operation) => {
        assertActive();
        const db = await openLegacyAssetDb();
        assertActive();
        return await new Promise((resolve, reject) => {
          let transaction;
          let result;
          try {
            transaction = db.transaction('assets', mode);
            const request = operation(transaction.objectStore('assets'));
            if (request && typeof request === 'object') {
              request.onsuccess = () => { result = request.result; };
              request.onerror = () => reject(request.error || fail('伪装侠头像资源请求失败。'));
            }
          } catch (error) {
            reject(error);
            return;
          }
          transaction.oncomplete = () => {
            try { assertActive(); resolve(result); }
            catch (error) { reject(error); }
          };
          transaction.onerror = () => reject(transaction.error || fail('伪装侠头像资源事务失败。'));
          transaction.onabort = () => reject(transaction.error || fail('伪装侠头像资源事务已中断。'));
        });
      };
      const legacyAssetStore = Object.freeze({
        put(record) {
          assertActive();
          if (ownerId !== 'session.mask') throw fail('此模块无权写入伪装侠头像资源。');
          if (!record || typeof record.id !== 'string' || !record.id) throw fail('头像资源必须具有稳定 ID。');
          return runLegacyAssetTransaction('readwrite', store => {
            store.put(record);
            return null;
          }).then(() => record);
        },
        get(id) {
          assertActive();
          if (ownerId !== 'session.mask') throw fail('此模块无权读取伪装侠头像资源。');
          return runLegacyAssetTransaction('readonly', store => store.get(String(id || '')));
        },
        list() {
          assertActive();
          if (ownerId !== 'session.mask') throw fail('此模块无权列出伪装侠头像资源。');
          return runLegacyAssetTransaction('readonly', store => store.getAll());
        },
        delete(id) {
          assertActive();
          if (ownerId !== 'session.mask') throw fail('此模块无权删除伪装侠头像资源。');
          return runLegacyAssetTransaction('readwrite', store => {
            store.delete(String(id || ''));
            return null;
          });
        },
      });
      const view = {
        hostDocument: hostAdapter.hostDocument,
        hostWindow,
        getTavernContext() {
          assertActive();
          if (ownerId !== 'session.companion') throw fail('此模块未获准访问受限 Tavern 上下文。');
          const context = typeof hostAdapter.getContext === 'function' ? hostAdapter.getContext() : null;
          if (!context) return null;
          const view = {};
          Object.defineProperties(view, {
            groupId: { enumerable: true, get: () => context.groupId },
            characterId: { enumerable: true, get: () => context.characterId },
            characters: { enumerable: true, get: () => context.characters },
            chatCompletionSettings: { enumerable: true, get: () => context.chatCompletionSettings },
            getPresetManager: {
              enumerable: true,
              value(name) {
                if (String(name || '') !== 'openai' || typeof context.getPresetManager !== 'function') return null;
                const manager = context.getPresetManager('openai');
                if (!manager) return null;
                return Object.freeze({
                  getSelectedPresetName: typeof manager.getSelectedPresetName === 'function'
                    ? (...args) => manager.getSelectedPresetName(...args) : undefined,
                });
              },
            },
            saveSettingsDebounced: {
              enumerable: true,
              value: (...args) => typeof context.saveSettingsDebounced === 'function'
                ? context.saveSettingsDebounced.apply(context, args) : false,
            },
          });
          return Object.freeze(view);
        },
        getLegacyStorageItem(key) {
          assertActive();
          if (!legacyStorageKeys[ownerId]?.has(String(key || ''))) {
            throw fail('此模块无权读取该旧版存储键。');
          }
          return rawWindow.localStorage?.getItem(String(key)) ?? null;
        },
        setLegacyStorageItem(key, value) {
          assertActive();
          if (!legacyStorageKeys[ownerId]?.has(String(key || ''))) {
            throw fail('此模块无权写入该旧版存储键。');
          }
          if (!rawWindow.localStorage || typeof rawWindow.localStorage.setItem !== 'function') {
            throw fail('宿主本地存储不可用。');
          }
          rawWindow.localStorage.setItem(String(key), String(value));
          return true;
        },
        getLegacyAssetStore() {
          assertActive();
          if (ownerId !== 'session.mask') throw fail('此模块无权访问伪装侠头像资源库。');
          return legacyAssetStore;
        },
        getRuntimeFlag(key) {
          assertActive();
          if (!runtimeFlagKeys[ownerId]?.has(String(key || ''))) {
            throw fail('此模块无权读取该宿主运行标记。');
          }
          return rawWindow[String(key)] ?? null;
        },
        setRuntimeFlag(key, value) {
          assertActive();
          if (!runtimeFlagKeys[ownerId]?.has(String(key || ''))) {
            throw fail('此模块无权写入该宿主运行标记。');
          }
          rawWindow[String(key)] = value;
          return true;
        },
        destroy() {
          if (destroyed) return false;
          destroyed = true;
          closeLegacyAssetDb();
          signal.removeEventListener('abort', onAbort);
          return true;
        },
      };
      for (const [name, invoke] of Object.entries(methods)) {
        Object.defineProperty(view, name, {
          enumerable: true,
          configurable: false,
          writable: false,
          value: (...args) => {
            assertActive();
            return invoke(...args);
          },
        });
      }
      signal.addEventListener('abort', onAbort, { once: true });
      return Object.freeze(view);
    },
  });
}
