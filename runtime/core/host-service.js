import { createThemeScriptHostBridge } from './theme-script-host.js';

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
    IntersectionObserver: typeof rawWindow.IntersectionObserver === 'function' ? rawWindow.IntersectionObserver : null,
    ResizeObserver: typeof rawWindow.ResizeObserver === 'function' ? rawWindow.ResizeObserver : null,
    CSS: rawWindow.CSS && typeof rawWindow.CSS.supports === 'function'
      ? Object.freeze({ supports: rawWindow.CSS.supports.bind(rawWindow.CSS) }) : null,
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
    navigation: new Set([
      'tle.navigationMode',
      'tle.desktopNavLabels',
      'tle.navigationDocked',
      'tle.pcHamburgerEnabled',
      'tle.globalSearch.enabled',
    ]),
    'information-station': new Set([
      'tle.sidebarInfo.v1',
      'tle.sidebarInfo.reasoningFormat.v1',
    ]),
    'gallery.home': new Set(['tle.home.recordPreview.enabled']),
    'chat.fade': new Set(['tle.chatFade.enabled', 'tle.chatFade.bottomPadding']),
    'chat.scroll-bottom': new Set(['tle.scrollBottom.enabled']),
    'session.companion': new Set(['tle.companion.v1']),
    'session.mask': new Set(['tle.maskHero.plans.v1', 'tle.maskHero.enabled']),
    'session.shortcuts': new Set(['tle.sessionShortcuts.config.v2', 'tle.chatTools.doubleClickTarget.v1']),
  });
  const runtimeFlagKeys = Object.freeze({
    'session.companion': new Set(['__TLE_COMPANION_PAGE_STARTUP_V1__']),
  });
  const legacySessionStorageKeys = Object.freeze({
    organizer: new Set(['tle.organizer.content.resume.v1']),
  });

  const methods = Object.freeze({
    getInfo: (...args) => hostAdapter.getInfo(...args),
    getHostKind: (...args) => hostAdapter.getHostKind(...args),
    fetch: (...args) => hostAdapter.fetch(...args),
    getRequestHeaders: (...args) => hostAdapter.getRequestHeaders(...args),
    importHostModule: (...args) => hostAdapter.importHostModule(...args),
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
      let organizerConfigDbPromise = null;
      let organizerConfigDb = null;
      const ORGANIZER_CONFIG_DB = 'global-batch-replace';
      const ORGANIZER_CONFIG_STORE = 'config';
      const ORGANIZER_CONFIG_KEY = /^gbr:[A-Za-z0-9._-]{1,128}:batch-config$/;
      const closeLegacyAssetDb = () => {
        try { legacyAssetDb?.close(); } catch {}
        legacyAssetDb = null;
        legacyAssetDbPromise = null;
      };
      const closeOrganizerConfigDb = () => {
        try { organizerConfigDb?.close(); } catch {}
        organizerConfigDb = null;
        organizerConfigDbPromise = null;
      };
      const onAbort = () => {
        destroyed = true;
        closeLegacyAssetDb();
        closeOrganizerConfigDb();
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
      function requireOrganizerContent() {
        assertActive();
        if (ownerId !== 'organizer') throw fail('此模块无权访问 Organizer 内容工具能力。');
      }
      function validateOrganizerConfigKey(key) {
        const value = String(key || '');
        if (!ORGANIZER_CONFIG_KEY.test(value)) throw fail('Organizer 内容规则存储键无效。');
        return value;
      }
      function openOrganizerConfigDb() {
        requireOrganizerContent();
        if (organizerConfigDb) return Promise.resolve(organizerConfigDb);
        if (!rawWindow.indexedDB || typeof rawWindow.indexedDB.open !== 'function') return Promise.resolve(null);
        if (!organizerConfigDbPromise) {
          organizerConfigDbPromise = new Promise((resolve, reject) => {
            let request;
            try { request = rawWindow.indexedDB.open(ORGANIZER_CONFIG_DB, 1); }
            catch (error) { reject(error); return; }
            request.onupgradeneeded = () => {
              const db = request.result;
              if (!db.objectStoreNames.contains(ORGANIZER_CONFIG_STORE)) {
                db.createObjectStore(ORGANIZER_CONFIG_STORE);
              }
            };
            request.onerror = () => reject(request.error || fail('Organizer 内容规则库打开失败。'));
            request.onblocked = () => reject(fail('Organizer 内容规则库被其他酒馆窗口占用。'));
            request.onsuccess = () => {
              const db = request.result;
              if (destroyed || signal.aborted) {
                try { db.close(); } catch {}
                reject(fail('模块服务引用已失效：' + ownerId));
                return;
              }
              organizerConfigDb = db;
              db.onversionchange = () => {
                try { db.close(); } catch {}
                if (organizerConfigDb === db) {
                  organizerConfigDb = null;
                  organizerConfigDbPromise = null;
                }
              };
              resolve(db);
            };
          }).catch(error => {
            organizerConfigDbPromise = null;
            throw error;
          });
        }
        return organizerConfigDbPromise;
      }
      const organizerContentConfigStore = Object.freeze({
        async get(key) {
          requireOrganizerContent();
          const storageKey = validateOrganizerConfigKey(key);
          const db = await openOrganizerConfigDb();
          assertActive();
          if (db) {
            const stored = await new Promise((resolve, reject) => {
              let transaction, request, result;
              try {
                transaction = db.transaction(ORGANIZER_CONFIG_STORE, 'readonly');
                request = transaction.objectStore(ORGANIZER_CONFIG_STORE).get(storageKey);
                request.onsuccess = () => { result = request.result; };
                request.onerror = () => reject(request.error || fail('Organizer 内容规则读取失败。'));
                transaction.oncomplete = () => resolve(result);
                transaction.onabort = () => reject(transaction.error || fail('Organizer 内容规则读取事务中断。'));
                transaction.onerror = () => {};
              } catch (error) { reject(error); }
            });
            if (stored !== undefined) return stored;
          }
          let raw = null;
          try { raw = rawWindow.localStorage?.getItem(storageKey) ?? null; }
          catch (error) { if (!db) throw error; }
          return raw ? JSON.parse(raw) : null;
        },
        async set(key, value) {
          requireOrganizerContent();
          const storageKey = validateOrganizerConfigKey(key);
          const copy = structuredClone(value);
          const db = await openOrganizerConfigDb();
          assertActive();
          if (!db) {
            if (!rawWindow.localStorage || typeof rawWindow.localStorage.setItem !== 'function') {
              throw fail('当前宿主没有可用的 Organizer 内容规则存储。');
            }
            rawWindow.localStorage.setItem(storageKey, JSON.stringify(copy));
            return true;
          }
          await new Promise((resolve, reject) => {
            let transaction, request;
            try {
              transaction = db.transaction(ORGANIZER_CONFIG_STORE, 'readwrite');
              request = transaction.objectStore(ORGANIZER_CONFIG_STORE).put(copy, storageKey);
              request.onerror = () => reject(request.error || fail('Organizer 内容规则写入失败。'));
              transaction.oncomplete = resolve;
              transaction.onabort = () => reject(transaction.error || fail('Organizer 内容规则写入事务中断。'));
              transaction.onerror = () => {};
            } catch (error) { reject(error); }
          });
          assertActive();
          return true;
        },
        close() {
          requireOrganizerContent();
          closeOrganizerConfigDb();
          return true;
        },
      });
      function createOrganizerContentRuntime() {
        requireOrganizerContent();
        const info = hostAdapter.getInfo();
        const base = {
          kind: info?.id,
          fetch: (path, init) => hostAdapter.fetch(path, init),
          fetchAsset: (path, init) => {
            if (typeof hostAdapter.fetchResourceAsset !== 'function') {
              const error = fail('当前宿主不支持受限资源图片读取。');
              error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
              error.capability = 'resource:asset-read';
              throw error;
            }
            return hostAdapter.fetchResourceAsset(path, init);
          },
        };
        if (info?.id === 'st') return Object.freeze(base);
        if (info?.id !== 'tt') {
          const error = fail('无法确认当前宿主类型，内容工具已停止。');
          error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
          error.capability = 'organizer:content-runtime';
          throw error;
        }
        const tt = rawWindow.__TAURITAVERN__;
        const hostKind = typeof hostAdapter.getHostKind === 'function' ? hostAdapter.getHostKind() : 'unknown';
        if (!tt || tt.abiVersion !== 2 || !['desktop', 'mobile'].includes(hostKind) ||
            typeof tt.invoke?.safeInvoke !== 'function') {
          const error = fail('TT ABI、宿主类型或运行时路径能力尚未验证，内容工具已停止。');
          error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
          error.capability = 'tt:batch-runtime';
          throw error;
        }
        const rawStore = hostAdapter.getExtensionStore();
        const validateStoreArgs = args => {
          if (!args || args.namespace !== 'global-batch-replace') throw fail('Organizer 内容工具只能访问 global-batch-replace 扩展存储命名空间。');
          if (args.table != null && !['datasets', 'transactions'].includes(String(args.table))) {
            throw fail('Organizer 内容工具不允许访问该扩展存储表。');
          }
          if (args.key != null && !/^[A-Za-z0-9._-]{1,256}$/.test(String(args.key))) {
            throw fail('Organizer 内容工具存储键无效。');
          }
        };
        const store = Object.freeze({
          tryGetJson(args) { requireOrganizerContent(); validateStoreArgs(args); return rawStore.tryGetJson(args); },
          getJson(args) { requireOrganizerContent(); validateStoreArgs(args); return rawStore.getJson(args); },
          setJson(args) { requireOrganizerContent(); validateStoreArgs(args); return rawStore.setJson(args); },
          listKeys(args) { requireOrganizerContent(); validateStoreArgs(args); if (args.table !== 'transactions') throw fail('Organizer 内容工具只能列出自己的事务清单。'); return rawStore.listKeys(args); },
          getBlob(args) { requireOrganizerContent(); validateStoreArgs(args); return rawStore.getBlob(args); },
          setBlob(args) { requireOrganizerContent(); validateStoreArgs(args); return rawStore.setBlob(args); },
        });
        const withLock = (name, task) => {
          requireOrganizerContent();
          if (typeof task !== 'function') throw fail('TT 内容写入锁回调无效。');
          const locks = rawWindow.navigator?.locks;
          if (typeof locks?.request !== 'function') return task();
          return locks.request(String(name), { ifAvailable: true }, lock => {
            if (!lock) throw fail('其他窗口正在执行批量操作。');
            return task();
          });
        };
        const allowedCommands = hostKind === 'desktop'
          ? ['get_runtime_paths', 'list_recent_chat_summaries']
          : ['list_recent_chat_summaries'];
        const safeInvoke = (command, ...args) => {
          requireOrganizerContent();
          const name = String(command || '');
          if (!allowedCommands.includes(name)) {
            const error = fail('Organizer 内容工具不允许在当前 TT 宿主调用该命令：' + name);
            error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
            error.capability = 'tt:invoke:' + name;
            throw error;
          }
          return tt.invoke.safeInvoke(name, ...args);
        };
        return Object.freeze({
          ...base,
          tt: Object.freeze({
            abiVersion: tt.abiVersion,
            ready: tt.ready,
            hostKind,
            store,
            invoke: Object.freeze({ safeInvoke }),
            withLock,
          }),
        });
      }
      function createOrganizerContentContext() {
        requireOrganizerContent();
        const context = typeof hostAdapter.getContext === 'function' ? hostAdapter.getContext() : null;
        const account = context?.accountStorage;
        const accountStorage = account ? Object.freeze({
          getItem(key) {
            requireOrganizerContent();
            if (String(key || '') !== 'global-batch-replace-browser-key') throw fail('Organizer 内容工具无权访问该账号存储键。');
            return typeof account.getItem === 'function' ? account.getItem.call(account, key) : null;
          },
          setItem(key, value) {
            requireOrganizerContent();
            if (String(key || '') !== 'global-batch-replace-browser-key') throw fail('Organizer 内容工具无权访问该账号存储键。');
            if (typeof account.setItem !== 'function') throw fail('酒馆账号存储不支持写入。');
            return account.setItem.call(account, key, String(value));
          },
        }) : null;
        return Object.freeze({
          accountStorage,
          getRequestHeaders: () => hostAdapter.getRequestHeaders(),
          isGenerating: Boolean(hostAdapter.isGenerating?.()),
          streamingProcessor: Boolean(context?.streamingProcessor),
        });
      }
      function importOrganizerContentHostModule(path) {
        requireOrganizerContent();
        if (String(path || '') !== '/scripts/utils.js') throw fail('Organizer 内容工具只能导入已登记的下载工具。');
        if (typeof hostAdapter.importHostModule !== 'function') throw fail('当前宿主不支持原生下载工具。');
        return hostAdapter.importHostModule('/scripts/utils.js');
      }

      const galleryHomeReadKeys = new Set([
        'recentChatsSettings', 'pinnedChats', 'freesiaGallerySettings',
        'freesiaGalleryPinnedCharacters', 'freesiaGalleryDetailPinnedChats',
      ]);
      const galleryHomeWriteKeys = new Set([
        'freesiaGallerySettings', 'freesiaGalleryPinnedCharacters',
        'freesiaGalleryDetailPinnedChats',
      ]);
      function requireGalleryHome() {
        assertActive();
        if (ownerId !== 'gallery.home') throw fail('此模块无权访问 Gallery Home 宿主能力。');
      }
      function galleryCharacterSnapshot(character) {
        if (!character || typeof character !== 'object') return null;
        const source = character.data && typeof character.data === 'object' ? character.data : null;
        const sourceExtensions = source?.extensions && typeof source.extensions === 'object'
          ? source.extensions : character.extensions;
        const world = sourceExtensions && typeof sourceExtensions === 'object'
          ? String(sourceExtensions.world || '') : '';
        const alternates = source?.alternate_greetings ?? character.alternate_greetings;
        const tags = source?.tags ?? character.tags;
        const data = source ? {
          name: source.name,
          description: source.description,
          spec: source.spec,
          first_mes: source.first_mes,
          alternate_greetings: Array.isArray(alternates) ? [...alternates] : alternates,
          extensions: { world },
          creator: source.creator,
          tags: Array.isArray(tags) ? [...tags] : [],
        } : null;
        return {
          avatar: String(character.avatar || ''),
          name: String(character.name || source?.name || ''),
          fav: character.fav,
          chat: String(character.chat || ''),
          description: typeof character.description === 'string'
            ? character.description : (typeof source?.description === 'string' ? source.description : ''),
          shallow: Boolean(character.shallow),
          spec: String(character.spec || source?.spec || ''),
          first_mes: typeof character.first_mes === 'string'
            ? character.first_mes : (typeof source?.first_mes === 'string' ? source.first_mes : ''),
          alternate_greetings: Array.isArray(alternates) ? [...alternates] : alternates,
          creator: String(character.creator || source?.creator || ''),
          tags: Array.isArray(tags) ? [...tags] : [],
          extensions: { world },
          data,
        };
      }
      function createGalleryHomeContext() {
        requireGalleryHome();
        const context = typeof hostAdapter.getContext === 'function' ? hostAdapter.getContext() : null;
        if (!context) return null;
        const account = context.accountStorage;
        const accountStorage = Object.freeze({
          getItem(key) {
            requireGalleryHome();
            const name = String(key || '');
            if (!galleryHomeReadKeys.has(name)) throw fail('Gallery Home 无权读取账号存储键：' + name);
            return typeof account?.getItem === 'function' ? account.getItem.call(account, name) : null;
          },
          setItem(key, value) {
            requireGalleryHome();
            const name = String(key || '');
            if (!galleryHomeWriteKeys.has(name)) throw fail('Gallery Home 无权写入账号存储键：' + name);
            if (typeof account?.setItem !== 'function') throw fail('当前宿主账号存储不支持写入。');
            return account.setItem.call(account, name, String(value));
          },
        });
        const popupTypes = context.POPUP_TYPE && typeof context.POPUP_TYPE === 'object'
          ? Object.freeze({
            INPUT: context.POPUP_TYPE.INPUT,
            CONFIRM: context.POPUP_TYPE.CONFIRM,
          }) : null;
        return Object.freeze({
          characters: Array.isArray(context.characters)
            ? context.characters.map(galleryCharacterSnapshot).filter(Boolean) : [],
          characterId: context.characterId,
          this_chid: context.this_chid,
          groupId: context.groupId,
          accountStorage,
          getRequestHeaders: () => {
            requireGalleryHome();
            return hostAdapter.getRequestHeaders();
          },
          getThumbnailUrl: (type, file) => {
            requireGalleryHome();
            return typeof hostAdapter.getThumbnailUrl === 'function'
              ? hostAdapter.getThumbnailUrl(String(type || ''), String(file || '')) : '';
          },
          getWorldInfoNames: () => {
            requireGalleryHome();
            if (typeof context.getWorldInfoNames !== 'function') return [];
            const names = context.getWorldInfoNames();
            return Array.isArray(names) ? [...names] : [];
          },
          selectCharacterById: index => {
            requireGalleryHome();
            const value = Number(index);
            if (!Number.isInteger(value) || value < 0 || value >= (context.characters?.length || 0) ||
                typeof context.selectCharacterById !== 'function') throw fail('Gallery Home 角色选择目标无效。');
            return context.selectCharacterById(value);
          },
          openCharacterChat: name => {
            requireGalleryHome();
            const value = String(name || '');
            if (!value || /[\\x00-\\x1f/\\\\]/.test(value) || value === '.' || value === '..' ||
                typeof context.openCharacterChat !== 'function') throw fail('Gallery Home 聊天打开目标无效或宿主不支持。');
            return context.openCharacterChat(value);
          },
          unshallowCharacter: index => {
            requireGalleryHome();
            const value = Number(index);
            if (!Number.isInteger(value) || value < 0 || value >= (context.characters?.length || 0) ||
                typeof context.unshallowCharacter !== 'function') throw fail('Gallery Home 角色详情加载目标无效。');
            return context.unshallowCharacter(String(value));
          },
          getOneCharacter: avatar => {
            requireGalleryHome();
            const value = String(avatar || '');
            if (!value || typeof context.getOneCharacter !== 'function') throw fail('当前宿主不支持按头像加载角色详情。');
            return context.getOneCharacter(value);
          },
          callGenericPopup: (...args) => {
            requireGalleryHome();
            if (!popupTypes || ![popupTypes.INPUT, popupTypes.CONFIRM].includes(args[1]) ||
                typeof context.callGenericPopup !== 'function') throw fail('Gallery Home 只能使用原生输入和确认弹窗。');
            return context.callGenericPopup(...args);
          },
          POPUP_TYPE: popupTypes,
          setCharacterChatPointer: (avatar, chatName) => {
            requireGalleryHome();
            const target = String(avatar || '');
            const character = context.characters?.find(item => item?.avatar === target);
            if (!character) throw fail('更新当前聊天指针时角色已不存在。');
            character.chat = String(chatName || '');
            return true;
          },
          updateCharacterDescription: (avatar, value, isV2Card) => {
            requireGalleryHome();
            const target = String(avatar || '');
            const character = context.characters?.find(item => item?.avatar === target);
            if (!character) throw fail('保存角色描述时角色已不存在。');
            const description = String(value ?? '');
            if (isV2Card) {
              character.data = {
                ...(character.data && typeof character.data === 'object' ? character.data : {}),
                description,
              };
            }
            character.description = description;
            return true;
          },
        });
      }
      function fetchGalleryHome(path, init = {}) {
        requireGalleryHome();
        const target = String(path || '');
        const allowed = new Set([
          '/api/chats/recent', '/api/characters/chats', '/api/chats/search',
          '/api/characters/merge-attributes', '/api/chats/rename', '/api/chats/delete',
        ]);
        if (!allowed.has(target) || String(init.method || 'GET').toUpperCase() !== 'POST') {
          throw fail('Gallery Home 请求目标不在允许范围内：' + target);
        }
        const headers = init.headers;
        if (!headers || typeof headers !== 'object') throw fail('Gallery Home 请求缺少酒馆原生请求凭证。');
        return hostAdapter.fetch(target, { ...init, method: 'POST', signal: init.signal || signal });
      }
      function emitGalleryHomeEvent(name, data) {
        requireGalleryHome();
        const key = String(name || '');
        if (!['CHAT_RENAMED', 'CHAT_DELETED'].includes(key) ||
            typeof hostAdapter.emitEvent !== 'function') throw fail('Gallery Home 不允许发布该宿主事件：' + key);
        return hostAdapter.emitEvent(key, data);
      }
      function importGalleryHomeHostModule(path) {
        requireGalleryHome();
        if (String(path || '') !== '/scripts/world-info.js' ||
            typeof hostAdapter.importHostModule !== 'function') throw fail('Gallery Home 只能导入已登记的世界书编辑模块。');
        return hostAdapter.importHostModule('/scripts/world-info.js');
      }
      function promptGalleryHome(message, defaultValue = '') {
        requireGalleryHome();
        if (typeof rawWindow.prompt !== 'function') return null;
        return rawWindow.prompt(String(message || ''), String(defaultValue ?? ''));
      }
      function reloadAfterOrganizerContentWrite(delay = 1800) {
        requireOrganizerContent();
        const milliseconds = Math.max(0, Math.min(5000, Number(delay) || 0));
        if (typeof rawWindow.location?.reload !== 'function') throw fail('当前宿主不支持写入后的页面刷新。');
        return rawWindow.setTimeout(() => {
          try { rawWindow.location.reload(); } catch (error) { methods.notify('error', error?.message || error, '整理侠内容工具'); }
        }, milliseconds);
      }
      function createNavigationContext() {
        assertActive();
        if (ownerId !== 'navigation' && ownerId !== 'information-station') {
          throw fail('此模块未获准读取导航所需的最小 Tavern 上下文。');
        }
        const context = typeof hostAdapter.getContext === 'function' ? hostAdapter.getContext() : null;
        if (!context) return null;
        const normalizeRegexRules = scripts => Array.isArray(scripts) ? Object.freeze(scripts.map(rule => Object.freeze({
          id: String(rule?.id || rule?.scriptName || ''),
          scriptName: String(rule?.scriptName || ''),
        })).filter(rule => rule.scriptName)) : Object.freeze([]);
        const characters = Array.isArray(context.characters) ? context.characters.map(character => {
          const world = String(character?.data?.extensions?.world || '').trim();
          const regexScripts = normalizeRegexRules(character?.data?.extensions?.regex_scripts);
          const tags = Array.isArray(character?.tags) ? character.tags
            : Array.isArray(character?.data?.tags) ? character.data.tags : [];
          return Object.freeze({
            avatar: String(character?.avatar || ''),
            name: String(character?.name || ''),
            tags: Object.freeze(tags.map(tag => typeof tag === 'string' ? tag : String(tag?.name || ''))
              .map(tag => tag.trim()).filter(Boolean)),
            data: Object.freeze({ extensions: Object.freeze({ world, regex_scripts: regexScripts }) }),
          });
        }) : [];
        const extensionSettings = context.extensionSettings || context.extension_settings || {};
        const globalRegex = normalizeRegexRules(extensionSettings.regex);
        let presetRegex = Object.freeze([]);
        try {
          presetRegex = normalizeRegexRules(
            context.getPresetManager?.()?.readPresetExtensionField?.({ path: 'regex_scripts' }),
          );
        } catch {}
        const groups = Array.isArray(context.groups) ? context.groups.map(group => Object.freeze({
          id: group?.id == null ? '' : String(group.id),
          name: String(group?.name || ''),
          avatar: String(group?.avatar || ''),
          avatar_url: String(group?.avatar_url || ''),
        })) : [];
        const power = context.powerUserSettings || {};
        const personas = Object.fromEntries(Object.entries(power.personas || {}).map(([key, value]) => [
          String(key), String(value || ''),
        ]));
        const personaDescriptions = Object.fromEntries(Object.entries(power.persona_descriptions || {}).map(([key, value]) => [
          String(key), Object.freeze({
            title: String(value?.title || ''),
            description: String(value?.description || ''),
          }),
        ]));
        return Object.freeze({
          name1: String(context.name1 || ''),
          getThumbnailUrl(type, file) {
            assertActive();
            return typeof hostAdapter.getThumbnailUrl === 'function'
              ? hostAdapter.getThumbnailUrl(String(type || ''), String(file || '')) : '';
          },
          characterId: context.characterId,
          groupId: context.groupId ?? null,
          characters: Object.freeze(characters),
          groups: Object.freeze(groups),
          regex: Object.freeze({ global: globalRegex, preset: presetRegex }),
          powerUserSettings: Object.freeze({
            theme: String(power.theme || ''),
            reasoning: Object.freeze({ name: String(power.reasoning?.name || '') }),
            personas: Object.freeze(personas),
            persona_descriptions: Object.freeze(personaDescriptions),
          }),
        });
      }

      function createInformationContext() {
        assertActive();
        if (ownerId !== 'information-station') {
          throw fail('此模块未获准读取信息站所需的最小 Tavern 上下文。');
        }
        const context = typeof hostAdapter.getContext === 'function' ? hostAdapter.getContext() : null;
        if (!context) return null;
        const groupId = context.groupId ?? null;
        const currentCharacter = groupId == null && Array.isArray(context.characters)
          ? context.characters[Number(context.characterId)] : null;
        const currentGroup = groupId != null && Array.isArray(context.groups)
          ? context.groups.find(group => String(group?.id) === String(groupId)) : null;
        const power = context.powerUserSettings || {};
        return Object.freeze({
          name1: String(context.name1 || ''),
          characterId: context.characterId,
          groupId,
          character: currentCharacter ? Object.freeze({
            name: String(currentCharacter.name || ''),
            world: String(currentCharacter.data?.extensions?.world || '').trim(),
          }) : null,
          group: currentGroup ? Object.freeze({ name: String(currentGroup.name || '') }) : null,
          powerUserSettings: Object.freeze({
            theme: String(power.theme || ''),
            reasoning: Object.freeze({ name: String(power.reasoning?.name || '') }),
          }),
        });
      }

      function subscribeNavigationEvents(listener) {
        assertActive();
        if (ownerId !== 'navigation' && ownerId !== 'information-station') {
          throw fail('此模块未获准订阅导航上下文事件。');
        }
        if (typeof listener !== 'function') throw fail('导航事件订阅必须提供回调。');
        const context = typeof hostAdapter.getContext === 'function' ? hostAdapter.getContext() : null;
        const source = context?.eventSource;
        const types = context?.eventTypes || context?.event_types || {};
        const remove = source?.removeListener || source?.off;
        if (!source || typeof source.on !== 'function' || typeof remove !== 'function') return () => false;
        const subscribed = [];
        for (const key of ['CHAT_CHANGED', 'CHAT_LOADED', 'GROUP_CHAT_CHANGED']) {
          const type = types[key];
          if (typeof type !== 'string' || !type) continue;
          source.on(type, listener);
          subscribed.push(type);
        }
        let active = true;
        const unsubscribe = () => {
          if (!active) return false;
          active = false;
          for (const type of subscribed) {
            try { remove.call(source, type, listener); } catch {}
          }
          return true;
        };
        signal.addEventListener('abort', unsubscribe, { once: true });
        return unsubscribe;
      }

      function requireInformationStation() {
        assertActive();
        if (ownerId !== 'information-station') {
          throw fail('只有信息站可以访问原生流式输出设置。');
        }
      }
      function findNativeStreamingControl() {
        requireInformationStation();
        const controls = [...hostAdapter.hostDocument.querySelectorAll('#stream_toggle')]
          .filter(control => control?.tagName === 'INPUT' && control.type === 'checkbox' && control.isConnected);
        if (!controls.length) return null;
        // Ranking cannot change the result for a single native control.
        // Avoid forcing style/layout on every Information Station refresh.
        if (controls.length === 1) return controls[0];
        const visible = controls.find(control => {
          try {
            const rect = control.getBoundingClientRect();
            const style = rawWindow.getComputedStyle(control);
            return control.getClientRects().length > 0 && rect.width > 0 && rect.height > 0
              && style.display !== 'none' && style.visibility !== 'hidden';
          } catch { return false; }
        });
        return visible || controls[0];
      }
      function readNativeStreamingState() {
        requireInformationStation();
        const context = typeof hostAdapter.getContext === 'function' ? hostAdapter.getContext() : null;
        const settings = context?.chatCompletionSettings;
        const nativeContext = settings && typeof settings === 'object' ? context : null;
        const control = findNativeStreamingControl();
        const enabled = typeof nativeContext?.chatCompletionSettings?.stream_openai === 'boolean'
          ? nativeContext.chatCompletionSettings.stream_openai
          : control ? Boolean(control.checked) : null;
        const canSave = typeof nativeContext?.saveSettingsDebounced === 'function';
        return Object.freeze({
          enabled,
          writable: Boolean((control && !control.disabled) || canSave),
        });
      }
      function writeNativeStreamingState(enabled) {
        requireInformationStation();
        const state = readNativeStreamingState();
        if (!state.writable) throw fail('未找到可用的酒馆原生流式输出设置。');
        const context = typeof hostAdapter.getContext === 'function' ? hostAdapter.getContext() : null;
        const settings = context?.chatCompletionSettings;
        const control = findNativeStreamingControl();
        const next = Boolean(enabled);
        if (settings && typeof settings === 'object') settings.stream_openai = next;
        if (control && !control.disabled) {
          if (Boolean(control.checked) !== next) {
            control.checked = next;
            control.dispatchEvent(new rawWindow.Event('change', { bubbles: true }));
          } else if (settings && typeof context?.saveSettingsDebounced === 'function') {
            context.saveSettingsDebounced();
          }
        } else if (settings && typeof context?.saveSettingsDebounced === 'function') {
          context.saveSettingsDebounced();
        }
        return next;
      }

      const view = {
        hostDocument: hostAdapter.hostDocument,
        hostWindow,
        getNavigationContext() {
          return createNavigationContext();
        },
        getInformationContext() {
          return createInformationContext();
        },
        subscribeNavigationEvents(listener) {
          return subscribeNavigationEvents(listener);
        },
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
        getOrganizerContentContext() {
          return createOrganizerContentContext();
        },
        getGalleryHomeContext() {
          return createGalleryHomeContext();
        },
        fetchGalleryHome(path, init) {
          return fetchGalleryHome(path, init);
        },
        emitGalleryHomeEvent(name, data) {
          return emitGalleryHomeEvent(name, data);
        },
        importGalleryHomeHostModule(path) {
          return importGalleryHomeHostModule(path);
        },
        prompt(message, defaultValue) {
          return promptGalleryHome(message, defaultValue);
        },
        getOrganizerContentRuntime() {
          return createOrganizerContentRuntime();
        },
        getOrganizerContentConfigStore() {
          requireOrganizerContent();
          return organizerContentConfigStore;
        },
        getLegacySessionStorageItem(key) {
          assertActive();
          if (!legacySessionStorageKeys[ownerId]?.has(String(key || ''))) throw fail('此模块无权读取该会话存储键。');
          return rawWindow.sessionStorage?.getItem(String(key)) ?? null;
        },
        setLegacySessionStorageItem(key, value) {
          assertActive();
          if (!legacySessionStorageKeys[ownerId]?.has(String(key || ''))) throw fail('此模块无权写入该会话存储键。');
          if (!rawWindow.sessionStorage || typeof rawWindow.sessionStorage.setItem !== 'function') throw fail('宿主会话存储不可用。');
          rawWindow.sessionStorage.setItem(String(key), String(value));
          return true;
        },
        removeLegacySessionStorageItem(key) {
          assertActive();
          if (!legacySessionStorageKeys[ownerId]?.has(String(key || ''))) throw fail('此模块无权删除该会话存储键。');
          rawWindow.sessionStorage?.removeItem(String(key));
          return true;
        },
        importOrganizerContentHostModule(path) {
          return importOrganizerContentHostModule(path);
        },
        reloadAfterContentWrite(delay) {
          return reloadAfterOrganizerContentWrite(delay);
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
      if (ownerId === 'organizer') {
        view.getThemeScriptBridge = () => {
          assertActive();
          return createThemeScriptHostBridge({ win: rawWindow, adapter: hostAdapter, signal, assertActive });
        };
        Object.defineProperty(view, 'showNativeInputPopup', {
          enumerable: true,
          configurable: false,
          writable: false,
          value(content, initialValue = '', popupOptions = {}) {
            assertActive();
            const context = typeof hostAdapter.getContext === 'function' ? hostAdapter.getContext() : null;
            const inputType = context?.POPUP_TYPE?.INPUT;
            if (!context || inputType == null || typeof context.callGenericPopup !== 'function') {
              const error = fail('当前宿主不支持原生输入弹窗。');
              error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
              error.capability = 'ui:input-popup';
              throw error;
            }
            const options = popupOptions && typeof popupOptions === 'object' ? popupOptions : {};
            return context.callGenericPopup.call(context, content, inputType, String(initialValue ?? ''), options);
          },
        });
      }
      if (ownerId === 'information-station') {
        view.getNativeStreamingState = () => readNativeStreamingState();
        view.setNativeStreamingEnabled = value => writeNativeStreamingState(value);
      }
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
