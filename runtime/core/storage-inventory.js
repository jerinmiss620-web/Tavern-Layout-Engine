const LOCAL_KEYS = Object.freeze([
  'tle.desktopNavLabels',
  'tle.navigationMode',
  'tle.navigationDocked',
  'tle.navigation.iconOpacity',
  'tle.navigation.edgeSwipe',
  'tle.navigation.restoreNativeGestures',
  'tle.pcHamburgerEnabled',
  'tle.globalSearch.enabled',
  'tle.chatShortcutDestination',
  'tle.sidebarInfo.v1',
  'tle.sidebarInfo.navWidth',
  'tle.sidebarInfo.reasoningFormat.v1',
  'tle.home.recordPreview.enabled',
  'tle.chatTools.enabled',
  'tle.chatQuickActions.enabled',
  'tle.chatFade.enabled',
  'tle.chatFade.bottomPadding',
  'tle.scrollBottom.enabled',
  'tle.maskHero.enabled',
  'tle.diagnosticMode',
  'tle.compatibility.layerRepair',
  'tle.compatibility.navigationRepair',
  'tle.compatibility.panelBackground',
  'tle.compatibility.panelBackgroundMode',
  'tle.compatibility.panelBackgroundColor',
  'tle.compatibility.navTextEnabled',
  'tle.compatibility.navTextColor',
  'tle.optionalFolds.v2',
  'tle.companion.v1',
  'tle.presetPromptEntryLastApplied.v1',
  'tle.presetPromptEntrySchemes.v1',
  'tle.presetReasoningBindings.v1',
  'tle.sessionShortcuts.config.v2',
  'tle.chatTools.doubleClickTarget.v1',
  'tle.sessionFloor.autoQuickHide.v1',
  'tle.sessionFloor.quickHideCount.v1',
  'tle.maskHero.plans.v1',
  'tle.quickGroups.v2',
  'tle.quickGroups.v1',
  '__ThemeManagerLite_groups_v2',
  '__ThemeManagerLite_favs',
  '__ThemeManagerLite_icon',
  'tle.loader.stable.autoUpdate.v1',
  'tle.loader.test.lastKnownGood.v1',
  'tle.loader.test.previousKnownGood.v1',
  'tle.loader.test.autoRestore.v1',
  'tle.chatActions.v1',
]);
const SESSION_KEYS = Object.freeze(['tle.organizer.content.resume.v1']);
const ACCOUNT_KEYS = Object.freeze([
  'recentChatsSettings',
  'pinnedChats',
  'freesiaGallerySettings',
  'freesiaGalleryPinnedCharacters',
  'freesiaGalleryDetailPinnedChats',
  'global-batch-replace-browser-key',
]);
const DATABASES = Object.freeze([
  { name: 'TLE_Remote_Bootstrap_Cache', stores: ['records'] },
  { name: 'TLE_Remote_Loader_Test_Cache', stores: ['records'] },
  { name: 'TLE_Core_Module_Cache', stores: ['modules', 'manifests', 'states'] },
  { name: 'global-batch-replace', stores: ['config'] },
  { name: 'TLEMaskHeroAssets', stores: ['assets'] },
  { name: 'TLEHiddenFloorGuard', stores: ['chats'] },
]);
const MODULE_SETTINGS_PREFIX = 'tle.module.';
const V3_MODULE_SETTINGS_PREFIX = 'tle.v3.module.';
const BATCH_FALLBACK_PREFIX = 'gbr:';

function safeKeys(storage) {
  const keys = new Set();
  if (!storage || typeof storage.length !== 'number' || typeof storage.key !== 'function') return null;
  try {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (typeof key === 'string') keys.add(key);
    }
    return keys;
  } catch {
    return null;
  }
}
function keyPresence(keys, allowlist) {
  return allowlist.map(key => Object.freeze({ key, present: keys?.has(key) === true }));
}
function safeAccountStorage(hostAdapter) {
  try {
    const storage = hostAdapter?.getContext?.()?.accountStorage;
    if (!storage || typeof storage.getItem !== 'function') return { available: false, keys: [] };
    return {
      available: true,
      keys: ACCOUNT_KEYS.map(key => {
        try { return Object.freeze({ key, present: storage.getItem(key) != null }); }
        catch { return Object.freeze({ key, present: false, unreadable: true }); }
      }),
    };
  } catch {
    return { available: false, keys: [] };
  }
}
function openExistingDatabase(factory, name, version) {
  return new Promise((resolve, reject) => {
    let request;
    try { request = factory.open(name, version); }
    catch (error) { reject(error); return; }
    request.onupgradeneeded = () => {
      // A database that disappeared after databases() must not be recreated by
      // a diagnostic scan. Abort the implicit create/version upgrade.
      try { request.transaction?.abort(); } catch {}
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
    request.onblocked = () => reject(new Error('IndexedDB open blocked'));
  });
}
function countStore(db, storeName) {
  if (!db.objectStoreNames.contains(storeName)) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    let transaction;
    let count = null;
    try {
      transaction = db.transaction(storeName, 'readonly');
      const request = transaction.objectStore(storeName).count();
      request.onsuccess = () => { count = request.result; };
      request.onerror = () => reject(request.error || new Error('IndexedDB count failed'));
      transaction.oncomplete = () => resolve(count);
      transaction.onerror = () => reject(transaction.error || new Error('IndexedDB transaction failed'));
      transaction.onabort = () => reject(transaction.error || new Error('IndexedDB transaction aborted'));
    } catch (error) { reject(error); }
  });
}

export function createStorageInventoryService(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostAdapter = options.hostAdapter || null;
  let destroyed = false;

  function assertActive() {
    if (destroyed) throw new Error('[TLE Storage Inventory] Service 已销毁。');
  }

  async function inspect() {
    assertActive();
    let localKeys = null;
    let localAvailable = false;
    try {
      const storage = hostWindow?.localStorage;
      localKeys = safeKeys(storage);
      localAvailable = localKeys !== null;
    } catch {}
    const local = {
      available: localAvailable,
      keys: keyPresence(localKeys, LOCAL_KEYS),
      moduleSettingsCount: localKeys
        ? [...localKeys].filter(key => key.startsWith(MODULE_SETTINGS_PREFIX)).length : null,
      v3ModuleSettingsCount: localKeys
        ? [...localKeys].filter(key => key.startsWith(V3_MODULE_SETTINGS_PREFIX)).length : null,
      batchFallbackCount: localKeys
        ? [...localKeys].filter(key => key.startsWith(BATCH_FALLBACK_PREFIX)).length : null,
      migrationMarkerCount: localKeys
        ? [...localKeys].filter(key => key.startsWith('tle.storageMigration.v1.')).length : null,
      unclassifiedTleKeyCount: localKeys
        ? [...localKeys].filter(key => key.startsWith('tle.') && !LOCAL_KEYS.includes(key) &&
          !key.startsWith(MODULE_SETTINGS_PREFIX) && !key.startsWith(V3_MODULE_SETTINGS_PREFIX) &&
          !key.startsWith('tle.storageMigration.v1.')).length : null,
    };

    let sessionKeys = null;
    try { sessionKeys = safeKeys(hostWindow?.sessionStorage); } catch {}
    const session = {
      available: sessionKeys !== null,
      keys: keyPresence(sessionKeys, SESSION_KEYS),
    };

    const accountStorage = safeAccountStorage(hostAdapter);
    const adapterInfo = (() => {
      try { return hostAdapter?.getInfo?.() || null; } catch { return null; }
    })();

    const indexedDBReport = { enumerationSupported: false, databases: [], unclassifiedDatabaseCount: null };
    const factory = (() => { try { return hostWindow?.indexedDB || null; } catch { return null; } })();
    if (typeof factory?.databases === 'function') {
      try {
        const listed = await factory.databases();
        assertActive();
        indexedDBReport.enumerationSupported = true;
        const knownDatabaseNames = new Set(DATABASES.map(item => item.name));
        indexedDBReport.unclassifiedDatabaseCount = listed.filter(item =>
          typeof item?.name === 'string' && !knownDatabaseNames.has(item.name)).length;
        for (const definition of DATABASES) {
          const found = listed.find(item => item?.name === definition.name);
          if (!found) {
            indexedDBReport.databases.push(Object.freeze({
              name: definition.name, present: false, version: null, stores: Object.freeze([]),
            }));
            continue;
          }
          let db = null;
          const stores = [];
          try {
            db = await openExistingDatabase(factory, definition.name, Number(found.version) || 1);
            assertActive();
            for (const storeName of definition.stores) {
              if (!db.objectStoreNames.contains(storeName)) {
                stores.push(Object.freeze({ name: storeName, present: false, count: null }));
                continue;
              }
              try {
                const count = await countStore(db, storeName);
                stores.push(Object.freeze({ name: storeName, present: true, count }));
              } catch {
                stores.push(Object.freeze({ name: storeName, present: true, count: null, countAvailable: false }));
              }
            }
            indexedDBReport.databases.push(Object.freeze({
              name: definition.name, present: true, version: db.version, stores: Object.freeze(stores),
            }));
          } catch {
            indexedDBReport.databases.push(Object.freeze({
              name: definition.name, present: true, version: Number(found.version) || null,
              stores: Object.freeze([]), readable: false,
            }));
          } finally {
            try { db?.close(); } catch {}
          }
        }
      } catch {
        indexedDBReport.enumerationSupported = false;
        indexedDBReport.databases = [];
      }
    }

    assertActive();
    return Object.freeze({
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      host: Object.freeze({
        id: adapterInfo?.id || 'unknown',
        hostKind: adapterInfo?.hostKind || 'unknown',
        ttExtensionStoreAvailable: adapterInfo?.extensionStoreAvailable === true,
      }),
      localStorage: Object.freeze({
        ...local,
        keys: Object.freeze(local.keys),
      }),
      sessionStorage: Object.freeze({
        ...session,
        keys: Object.freeze(session.keys),
      }),
      accountStorage: Object.freeze({
        available: accountStorage.available,
        keys: Object.freeze(accountStorage.keys),
      }),
      indexedDB: Object.freeze({
        enumerationSupported: indexedDBReport.enumerationSupported,
        databases: Object.freeze(indexedDBReport.databases),
        unclassifiedDatabaseCount: indexedDBReport.unclassifiedDatabaseCount,
      }),
      ttExtensionStore: Object.freeze({
        available: adapterInfo?.id === 'tt' && adapterInfo?.extensionStoreAvailable === true,
        namespace: adapterInfo?.id === 'tt' ? 'global-batch-replace' : null,
        recordKeysEnumerated: false,
        valuesRead: false,
      }),
      privacy: Object.freeze({
        rawValuesReturned: false,
        databaseRecordsReturned: false,
        ttBackupContentsRead: false,
        unrelatedStorageKeysReturned: false,
      }),
    });
  }

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    return true;
  }

  return Object.freeze({ inspect, destroy });
}
