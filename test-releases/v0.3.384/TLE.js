(() => {
  // <define:__TLE_REQUIRED_PACKAGE_IDS__>
  var define_TLE_REQUIRED_PACKAGE_IDS_default = ["navigation", "information-station", "organizer", "session.companion", "session.floor", "session.shortcuts", "session.mask", "gallery.home", "chat.fade", "chat.scroll-bottom"];

  // runtime/core/storage-migrations.js
  var ID_PATTERN = /^[a-z][a-z0-9.-]{0,95}$/;
  var VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
  var MARKER_PREFIX = "tle.storageMigration.v1.";
  function compareVersions(left, right) {
    const a = String(left).split(/[.+-]/, 1)[0].split(".").map(Number);
    const b = String(right).split(/[.+-]/, 1)[0].split(".").map(Number);
    for (let index = 0; index < 3; index++) {
      const av = Number.isFinite(a[index]) ? a[index] : 0;
      const bv = Number.isFinite(b[index]) ? b[index] : 0;
      if (av !== bv) return av > bv ? 1 : -1;
    }
    return 0;
  }
  function assertSignal(signal) {
    if (signal?.aborted) {
      const error = new Error("Storage migration \u5DF2\u53D6\u6D88\u3002");
      error.name = "AbortError";
      throw error;
    }
  }
  function safeInspection(value) {
    const input = value && typeof value === "object" ? value : {};
    return Object.freeze({
      sourcePresent: input.sourcePresent === true,
      targetPresent: input.targetPresent === true,
      sourceSchemaVersion: Number.isInteger(input.sourceSchemaVersion) ? input.sourceSchemaVersion : null,
      targetSchemaVersion: Number.isInteger(input.targetSchemaVersion) ? input.targetSchemaVersion : null,
      status: typeof input.status === "string" ? input.status.slice(0, 48) : null,
      reason: typeof input.reason === "string" ? input.reason.slice(0, 240) : null
    });
  }
  function createStorageMigrationRegistry(options = {}) {
    const storage = options.storage || null;
    const AbortControllerCtor = options.AbortController || globalThis.AbortController;
    const now = typeof options.now === "function" ? options.now : () => (/* @__PURE__ */ new Date()).toISOString();
    const definitions = /* @__PURE__ */ new Map();
    const running = /* @__PURE__ */ new Map();
    const controllers = /* @__PURE__ */ new Map();
    let destroyed = false;
    function assertAlive() {
      if (destroyed) throw new Error("[TLE Storage Migrations] Registry \u5DF2\u9500\u6BC1\u3002");
    }
    function markerKey(id) {
      return MARKER_PREFIX + id;
    }
    function readMarker(id) {
      if (!storage || typeof storage.getItem !== "function") return null;
      let raw;
      try {
        raw = storage.getItem(markerKey(id));
      } catch {
        throw new Error("\u65E0\u6CD5\u8BFB\u53D6\u8FC1\u79FB\u6807\u8BB0\uFF1A" + id);
      }
      if (raw == null) return null;
      let marker;
      try {
        marker = JSON.parse(raw);
      } catch {
        throw new Error("\u8FC1\u79FB\u6807\u8BB0\u683C\u5F0F\u635F\u574F\uFF0C\u62D2\u7EDD\u8986\u76D6\uFF1A" + id);
      }
      if (!marker || marker.schemaVersion !== 1 || marker.id !== id || !VERSION_PATTERN.test(String(marker.migrationVersion || "")) || marker.verified !== true || typeof marker.completedAt !== "string") {
        throw new Error("\u8FC1\u79FB\u6807\u8BB0\u6821\u9A8C\u5931\u8D25\uFF0C\u62D2\u7EDD\u8986\u76D6\uFF1A" + id);
      }
      return marker;
    }
    function createRunController(ownerSignal) {
      if (typeof AbortControllerCtor !== "function") throw new Error("AbortController \u4E0D\u53EF\u7528\uFF0C\u65E0\u6CD5\u5B89\u5168\u8FD0\u884C\u8FC1\u79FB\u3002");
      const controller = new AbortControllerCtor();
      const abort = () => {
        try {
          controller.abort();
        } catch {
        }
      };
      const cleanup = () => ownerSignal?.removeEventListener?.("abort", abort);
      if (ownerSignal?.aborted) abort();
      else ownerSignal?.addEventListener?.("abort", abort, { once: true });
      return { controller, cleanup };
    }
    function normalizeDefinition(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("\u8FC1\u79FB\u5B9A\u4E49\u5FC5\u987B\u662F\u5BF9\u8C61\u3002");
      const id = String(input.id || "").trim();
      const version2 = String(input.version || "").trim();
      const description = String(input.description || "").trim();
      if (!ID_PATTERN.test(id)) throw new Error("\u8FC1\u79FB ID \u65E0\u6548\uFF1A" + id);
      if (!VERSION_PATTERN.test(version2)) throw new Error("\u8FC1\u79FB\u7248\u672C\u53F7\u65E0\u6548\uFF1A" + version2);
      if (description.length > 200) throw new Error("\u8FC1\u79FB\u8BF4\u660E\u4E0D\u80FD\u8D85\u8FC7 200 \u4E2A\u5B57\u7B26\u3002");
      if (typeof input.inspect !== "function" || typeof input.migrate !== "function" || typeof input.verify !== "function") {
        throw new Error("\u8FC1\u79FB\u5B9A\u4E49\u5FC5\u987B\u63D0\u4F9B inspect\u3001migrate \u548C verify\u3002");
      }
      return Object.freeze({
        id,
        version: version2,
        description,
        inspect: input.inspect,
        migrate: input.migrate,
        verify: input.verify,
        signal: input.signal || null
      });
    }
    function register(input) {
      assertAlive();
      const definition = normalizeDefinition(input);
      if (definitions.has(definition.id)) throw new Error("\u8FC1\u79FB\u5DF2\u6CE8\u518C\uFF1A" + definition.id);
      definitions.set(definition.id, definition);
      let active = true;
      return () => {
        if (!active) return false;
        active = false;
        const controller = controllers.get(definition.id);
        try {
          controller?.abort();
        } catch {
        }
        if (definitions.get(definition.id) === definition) definitions.delete(definition.id);
        return true;
      };
    }
    function list() {
      assertAlive();
      return Object.freeze([...definitions.values()].sort((a, b) => a.id.localeCompare(b.id)).map((item) => Object.freeze({
        id: item.id,
        version: item.version,
        description: item.description
      })));
    }
    async function inspectOne(definition) {
      assertAlive();
      const linked = createRunController(definition.signal);
      try {
        const marker = readMarker(definition.id);
        const raw = await definition.inspect({ signal: linked.controller.signal, phase: "plan" });
        assertSignal(linked.controller.signal);
        const inspection = safeInspection(raw);
        const markerCompleted = marker && compareVersions(marker.migrationVersion, definition.version) >= 0;
        if (markerCompleted) {
          const inconsistent = inspection.status === "conflict" || !inspection.sourcePresent || !inspection.targetPresent;
          return Object.freeze({
            id: definition.id,
            version: definition.version,
            status: inconsistent ? "conflict" : "completed",
            sourcePresent: inspection.sourcePresent,
            targetPresent: inspection.targetPresent,
            sourceSchemaVersion: inspection.sourceSchemaVersion,
            targetSchemaVersion: inspection.targetSchemaVersion,
            reason: inconsistent ? inspection.reason || "\u8FC1\u79FB\u6807\u8BB0\u663E\u793A\u5DF2\u5B8C\u6210\uFF0C\u4F46\u539F\u59CB\u6570\u636E\u6216\u76EE\u6807\u6570\u636E\u5DF2\u4E0D\u53EF\u89C1\u3002" : null,
            markerVersion: marker.migrationVersion,
            completedAt: marker.completedAt
          });
        }
        const status = inspection.status === "conflict" ? "conflict" : !inspection.sourcePresent ? "not-needed" : "ready";
        return Object.freeze({
          id: definition.id,
          version: definition.version,
          status,
          sourcePresent: inspection.sourcePresent,
          targetPresent: inspection.targetPresent,
          sourceSchemaVersion: inspection.sourceSchemaVersion,
          targetSchemaVersion: inspection.targetSchemaVersion,
          reason: inspection.reason,
          markerVersion: marker?.migrationVersion || null
        });
      } catch (error) {
        return Object.freeze({
          id: definition.id,
          version: definition.version,
          status: "inspect-error",
          reason: String(error?.message || error).slice(0, 240)
        });
      } finally {
        linked.cleanup();
      }
    }
    async function plan() {
      assertAlive();
      const result = [];
      for (const definition of definitions.values()) {
        result.push(await inspectOne(definition));
      }
      return Object.freeze(result.sort((a, b) => a.id.localeCompare(b.id)));
    }
    async function run(id, options2 = {}) {
      assertAlive();
      const key = String(id || "");
      const definition = definitions.get(key);
      if (!definition) throw new Error("\u8FC1\u79FB\u672A\u6CE8\u518C\uFF1A" + key);
      if (options2.confirm !== true) throw new Error("\u6267\u884C\u8FC1\u79FB\u5FC5\u987B\u7531\u7528\u6237\u660E\u786E\u786E\u8BA4\u3002");
      if (running.has(key)) throw new Error("\u8FC1\u79FB\u6B63\u5728\u6267\u884C\uFF1A" + key);
      if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
        throw new Error("\u8FC1\u79FB\u6807\u8BB0\u5B58\u50A8\u4E0D\u53EF\u7528\uFF1B\u4E0D\u4F1A\u5F00\u59CB\u5199\u5165\u3002");
      }
      const marker = readMarker(key);
      const linked = createRunController(definition.signal);
      const controller = linked.controller;
      controllers.set(key, controller);
      const task = (async () => {
        const signal = controller.signal;
        try {
          assertSignal(signal);
          const rawInspection = await definition.inspect({ signal });
          assertSignal(signal);
          const inspection = safeInspection(rawInspection);
          if (marker && compareVersions(marker.migrationVersion, definition.version) >= 0) {
            if (inspection.status === "conflict" || !inspection.sourcePresent || !inspection.targetPresent) {
              throw new Error(inspection.reason || "\u8FC1\u79FB\u5B8C\u6210\u6807\u8BB0\u4E0E\u5B9E\u9645\u6570\u636E\u72B6\u6001\u4E0D\u4E00\u81F4\uFF1B\u62D2\u7EDD\u8DF3\u8FC7\u68C0\u67E5\u3002");
            }
            return Object.freeze({
              id: key,
              version: definition.version,
              status: "already-completed",
              verified: true
            });
          }
          if (inspection.status === "conflict") {
            throw new Error(inspection.reason || "\u6E90\u6570\u636E\u4E0E\u76EE\u6807\u6570\u636E\u5B58\u5728\u51B2\u7A81\uFF0C\u8FC1\u79FB\u5DF2\u505C\u6B62\u3002");
          }
          if (!inspection.sourcePresent) {
            return Object.freeze({ id: key, version: definition.version, status: "not-needed", verified: false });
          }
          const migrationResult = await definition.migrate({ signal, inspection });
          assertSignal(signal);
          const postInspection = safeInspection(await definition.inspect({
            signal,
            phase: "post-migration",
            previousInspection: inspection,
            result: migrationResult
          }));
          assertSignal(signal);
          if (!postInspection.sourcePresent) {
            throw new Error("\u8FC1\u79FB\u540E\u539F\u59CB\u6570\u636E\u4E0D\u53EF\u89C1\uFF1B\u62D2\u7EDD\u5199\u5165\u5B8C\u6210\u6807\u8BB0\u3002");
          }
          if (!postInspection.targetPresent) {
            throw new Error("\u8FC1\u79FB\u540E\u76EE\u6807\u6570\u636E\u4E0D\u53EF\u89C1\uFF1B\u62D2\u7EDD\u5199\u5165\u5B8C\u6210\u6807\u8BB0\u3002");
          }
          if (postInspection.status === "conflict") {
            throw new Error(postInspection.reason || "\u8FC1\u79FB\u540E\u6E90\u6570\u636E\u4E0E\u76EE\u6807\u6570\u636E\u51B2\u7A81\u3002");
          }
          const verification = await definition.verify({
            signal,
            inspection,
            postInspection,
            result: migrationResult
          });
          assertSignal(signal);
          if (verification?.verified !== true || verification?.sourceRetained !== true || verification?.targetReadBack !== true) {
            throw new Error("\u8FC1\u79FB\u5FC5\u987B\u660E\u786E\u901A\u8FC7\u76EE\u6807\u8BFB\u56DE\u6821\u9A8C\u5E76\u786E\u8BA4\u539F\u59CB\u6570\u636E\u4FDD\u7559\uFF1B\u672A\u5199\u5165\u5B8C\u6210\u6807\u8BB0\uFF08\u76EE\u6807\u8BFB\u56DE\u6821\u9A8C\u672A\u901A\u8FC7\u6216\u6E90\u6570\u636E\u672A\u4FDD\u7559\uFF09\u3002");
          }
          const completedAt = String(now());
          if (!completedAt) throw new Error("\u8FC1\u79FB\u5B8C\u6210\u65F6\u95F4\u65E0\u6548\uFF0C\u672A\u5199\u5165\u8FC1\u79FB\u6807\u8BB0\u3002");
          const nextMarker = {
            schemaVersion: 1,
            id: key,
            migrationVersion: definition.version,
            completedAt,
            verified: true
          };
          const serialized = JSON.stringify(nextMarker);
          storage.setItem(markerKey(key), serialized);
          const readback = readMarker(key);
          if (!readback || readback.migrationVersion !== definition.version || readback.completedAt !== completedAt || readback.verified !== true) {
            throw new Error("\u8FC1\u79FB\u6807\u8BB0\u8BFB\u56DE\u6821\u9A8C\u5931\u8D25\uFF1B\u539F\u59CB\u6570\u636E\u4FDD\u6301\u4E0D\u53D8\u3002");
          }
          return Object.freeze({
            id: key,
            version: definition.version,
            status: "completed",
            verified: true,
            completedAt
          });
        } finally {
          linked.cleanup();
          if (controllers.get(key) === controller) controllers.delete(key);
        }
      })();
      running.set(key, task);
      try {
        return await task;
      } finally {
        if (running.get(key) === task) running.delete(key);
      }
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      for (const controller of controllers.values()) {
        try {
          controller.abort();
        } catch {
        }
      }
      controllers.clear();
      definitions.clear();
      return true;
    }
    return Object.freeze({ register, list, plan, run, destroy });
  }

  // runtime/core/storage-inventory.js
  var LOCAL_KEYS = Object.freeze([
    "tle.desktopNavLabels",
    "tle.navigationMode",
    "tle.navigationDocked",
    "tle.navigation.iconOpacity",
    "tle.navigation.edgeSwipe",
    "tle.navigation.restoreNativeGestures",
    "tle.pcHamburgerEnabled",
    "tle.globalSearch.enabled",
    "tle.chatShortcutDestination",
    "tle.sidebarInfo.v1",
    "tle.sidebarInfo.navWidth",
    "tle.sidebarInfo.reasoningFormat.v1",
    "tle.home.recordPreview.enabled",
    "tle.chatTools.enabled",
    "tle.chatQuickActions.enabled",
    "tle.chatFade.enabled",
    "tle.chatFade.bottomPadding",
    "tle.scrollBottom.enabled",
    "tle.maskHero.enabled",
    "tle.diagnosticMode",
    "tle.compatibility.layerRepair",
    "tle.compatibility.navigationRepair",
    "tle.compatibility.panelBackground",
    "tle.compatibility.panelBackgroundMode",
    "tle.compatibility.panelBackgroundColor",
    "tle.compatibility.navTextEnabled",
    "tle.compatibility.navTextColor",
    "tle.optionalFolds.v2",
    "tle.companion.v1",
    "tle.sessionShortcuts.config.v2",
    "tle.chatTools.doubleClickTarget.v1",
    "tle.sessionFloor.autoQuickHide.v1",
    "tle.sessionFloor.quickHideCount.v1",
    "tle.maskHero.plans.v1",
    "tle.quickGroups.v2",
    "tle.quickGroups.v1",
    "__ThemeManagerLite_groups_v2",
    "__ThemeManagerLite_favs",
    "__ThemeManagerLite_icon",
    "tle.loader.stable.autoUpdate.v1",
    "tle.loader.test.lastKnownGood.v1",
    "tle.loader.test.previousKnownGood.v1",
    "tle.loader.test.autoRestore.v1",
    "tle.chatActions.v1"
  ]);
  var SESSION_KEYS = Object.freeze(["tle.organizer.content.resume.v1"]);
  var ACCOUNT_KEYS = Object.freeze([
    "recentChatsSettings",
    "pinnedChats",
    "freesiaGallerySettings",
    "freesiaGalleryPinnedCharacters",
    "freesiaGalleryDetailPinnedChats",
    "global-batch-replace-browser-key"
  ]);
  var DATABASES = Object.freeze([
    { name: "TLE_Remote_Bootstrap_Cache", stores: ["records"] },
    { name: "TLE_Remote_Loader_Test_Cache", stores: ["records"] },
    { name: "TLE_Core_Module_Cache", stores: ["modules", "manifests", "states"] },
    { name: "global-batch-replace", stores: ["config"] },
    { name: "TLEMaskHeroAssets", stores: ["assets"] },
    { name: "TLEHiddenFloorGuard", stores: ["chats"] }
  ]);
  var MODULE_SETTINGS_PREFIX = "tle.module.";
  var V3_MODULE_SETTINGS_PREFIX = "tle.v3.module.";
  var BATCH_FALLBACK_PREFIX = "gbr:";
  function safeKeys(storage) {
    const keys = /* @__PURE__ */ new Set();
    if (!storage || typeof storage.length !== "number" || typeof storage.key !== "function") return null;
    try {
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (typeof key === "string") keys.add(key);
      }
      return keys;
    } catch {
      return null;
    }
  }
  function keyPresence(keys, allowlist) {
    return allowlist.map((key) => Object.freeze({ key, present: keys?.has(key) === true }));
  }
  function safeAccountStorage(hostAdapter) {
    try {
      const storage = hostAdapter?.getContext?.()?.accountStorage;
      if (!storage || typeof storage.getItem !== "function") return { available: false, keys: [] };
      return {
        available: true,
        keys: ACCOUNT_KEYS.map((key) => {
          try {
            return Object.freeze({ key, present: storage.getItem(key) != null });
          } catch {
            return Object.freeze({ key, present: false, unreadable: true });
          }
        })
      };
    } catch {
      return { available: false, keys: [] };
    }
  }
  function openExistingDatabase(factory, name, version2) {
    return new Promise((resolve, reject) => {
      let request;
      try {
        request = factory.open(name, version2);
      } catch (error) {
        reject(error);
        return;
      }
      request.onupgradeneeded = () => {
        try {
          request.transaction?.abort();
        } catch {
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("IndexedDB open failed"));
      request.onblocked = () => reject(new Error("IndexedDB open blocked"));
    });
  }
  function countStore(db, storeName) {
    if (!db.objectStoreNames.contains(storeName)) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      let transaction;
      let count = null;
      try {
        transaction = db.transaction(storeName, "readonly");
        const request = transaction.objectStore(storeName).count();
        request.onsuccess = () => {
          count = request.result;
        };
        request.onerror = () => reject(request.error || new Error("IndexedDB count failed"));
        transaction.oncomplete = () => resolve(count);
        transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed"));
        transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction aborted"));
      } catch (error) {
        reject(error);
      }
    });
  }
  function createStorageInventoryService(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostAdapter = options.hostAdapter || null;
    let destroyed = false;
    function assertActive() {
      if (destroyed) throw new Error("[TLE Storage Inventory] Service \u5DF2\u9500\u6BC1\u3002");
    }
    async function inspect() {
      assertActive();
      let localKeys = null;
      let localAvailable = false;
      try {
        const storage = hostWindow2?.localStorage;
        localKeys = safeKeys(storage);
        localAvailable = localKeys !== null;
      } catch {
      }
      const local = {
        available: localAvailable,
        keys: keyPresence(localKeys, LOCAL_KEYS),
        moduleSettingsCount: localKeys ? [...localKeys].filter((key) => key.startsWith(MODULE_SETTINGS_PREFIX)).length : null,
        v3ModuleSettingsCount: localKeys ? [...localKeys].filter((key) => key.startsWith(V3_MODULE_SETTINGS_PREFIX)).length : null,
        batchFallbackCount: localKeys ? [...localKeys].filter((key) => key.startsWith(BATCH_FALLBACK_PREFIX)).length : null,
        migrationMarkerCount: localKeys ? [...localKeys].filter((key) => key.startsWith("tle.storageMigration.v1.")).length : null,
        unclassifiedTleKeyCount: localKeys ? [...localKeys].filter((key) => key.startsWith("tle.") && !LOCAL_KEYS.includes(key) && !key.startsWith(MODULE_SETTINGS_PREFIX) && !key.startsWith(V3_MODULE_SETTINGS_PREFIX) && !key.startsWith("tle.storageMigration.v1.")).length : null
      };
      let sessionKeys = null;
      try {
        sessionKeys = safeKeys(hostWindow2?.sessionStorage);
      } catch {
      }
      const session = {
        available: sessionKeys !== null,
        keys: keyPresence(sessionKeys, SESSION_KEYS)
      };
      const accountStorage = safeAccountStorage(hostAdapter);
      const adapterInfo = (() => {
        try {
          return hostAdapter?.getInfo?.() || null;
        } catch {
          return null;
        }
      })();
      const indexedDBReport = { enumerationSupported: false, databases: [], unclassifiedDatabaseCount: null };
      const factory = (() => {
        try {
          return hostWindow2?.indexedDB || null;
        } catch {
          return null;
        }
      })();
      if (typeof factory?.databases === "function") {
        try {
          const listed = await factory.databases();
          assertActive();
          indexedDBReport.enumerationSupported = true;
          const knownDatabaseNames = new Set(DATABASES.map((item) => item.name));
          indexedDBReport.unclassifiedDatabaseCount = listed.filter((item) => typeof item?.name === "string" && !knownDatabaseNames.has(item.name)).length;
          for (const definition of DATABASES) {
            const found = listed.find((item) => item?.name === definition.name);
            if (!found) {
              indexedDBReport.databases.push(Object.freeze({
                name: definition.name,
                present: false,
                version: null,
                stores: Object.freeze([])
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
                name: definition.name,
                present: true,
                version: db.version,
                stores: Object.freeze(stores)
              }));
            } catch {
              indexedDBReport.databases.push(Object.freeze({
                name: definition.name,
                present: true,
                version: Number(found.version) || null,
                stores: Object.freeze([]),
                readable: false
              }));
            } finally {
              try {
                db?.close();
              } catch {
              }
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
        generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        host: Object.freeze({
          id: adapterInfo?.id || "unknown",
          hostKind: adapterInfo?.hostKind || "unknown",
          ttExtensionStoreAvailable: adapterInfo?.extensionStoreAvailable === true
        }),
        localStorage: Object.freeze({
          ...local,
          keys: Object.freeze(local.keys)
        }),
        sessionStorage: Object.freeze({
          ...session,
          keys: Object.freeze(session.keys)
        }),
        accountStorage: Object.freeze({
          available: accountStorage.available,
          keys: Object.freeze(accountStorage.keys)
        }),
        indexedDB: Object.freeze({
          enumerationSupported: indexedDBReport.enumerationSupported,
          databases: Object.freeze(indexedDBReport.databases),
          unclassifiedDatabaseCount: indexedDBReport.unclassifiedDatabaseCount
        }),
        ttExtensionStore: Object.freeze({
          available: adapterInfo?.id === "tt" && adapterInfo?.extensionStoreAvailable === true,
          namespace: adapterInfo?.id === "tt" ? "global-batch-replace" : null,
          recordKeysEnumerated: false,
          valuesRead: false
        }),
        privacy: Object.freeze({
          rawValuesReturned: false,
          databaseRecordsReturned: false,
          ttBackupContentsRead: false,
          unrelatedStorageKeysReturned: false
        })
      });
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      return true;
    }
    return Object.freeze({ inspect, destroy });
  }

  // runtime/core/legacy-settings-migrations.js
  var MODULE_SETTINGS_PREFIX2 = "tle.module.";
  var V3_SETTINGS_PREFIX = "tle.v3.module.";
  var MODULE_KEY_PATTERN = /^tle\.module\.([a-z][a-z0-9]*(?:[.-][a-z0-9]+)*)\.settings\.v([1-9]\d*)\.([A-Za-z0-9._-]{1,128})$/;
  var LEGACY_MAPPINGS = Object.freeze([
    {
      id: "legacy.settings.navigation",
      moduleId: "navigation",
      description: "\u8FC1\u79FB\u4FA7\u8FB9\u5BFC\u822A\u504F\u597D\u8BBE\u7F6E\uFF0C\u4FDD\u7559\u539F\u59CB localStorage \u952E\u3002",
      entries: [
        ["tle.navigationMode", "mode"],
        ["tle.desktopNavLabels", "desktopLabels"],
        ["tle.navigationDocked", "docked"],
        ["tle.navigation.iconOpacity", "iconOpacity"],
        ["tle.navigation.edgeSwipe", "edgeSwipe"],
        ["tle.navigation.restoreNativeGestures", "restoreNativeGestures"],
        ["tle.pcHamburgerEnabled", "pcHamburgerEnabled"],
        ["tle.sidebarInfo.navWidth", "railWidth"]
      ]
    },
    {
      id: "legacy.settings.information-station",
      moduleId: "information-station",
      description: "\u8FC1\u79FB\u4FE1\u606F\u7AD9\u914D\u7F6E\u4E0E\u63A8\u7406\u683C\u5F0F\u504F\u597D\u3002",
      entries: [
        ["tle.sidebarInfo.v1", "config"],
        ["tle.sidebarInfo.reasoningFormat.v1", "reasoningFormat"]
      ]
    },
    {
      id: "legacy.settings.global-search",
      moduleId: "global-search",
      description: "\u8FC1\u79FB\u5168\u5C40\u641C\u7D22\u5F00\u5173\u3002",
      entries: [["tle.globalSearch.enabled", "enabled"]]
    },
    {
      id: "legacy.settings.session-chat-shortcut",
      moduleId: "session.chat-shortcut",
      description: "\u8FC1\u79FB\u4F1A\u8BDD\u804A\u5929\u5FEB\u6377\u5165\u53E3\u76EE\u7684\u5730\u3002",
      entries: [["tle.chatShortcutDestination", "destination"]]
    },
    {
      id: "legacy.settings.gallery-home",
      moduleId: "gallery.home",
      description: "\u8FC1\u79FB\u8BB0\u5F55\u9884\u89C8\u5F00\u5173\uFF1B\u56FE\u5E93\u8D26\u6237\u6570\u636E\u7EE7\u7EED\u4FDD\u7559\u5728\u9152\u9986 accountStorage\u3002",
      entries: [["tle.home.recordPreview.enabled", "recordPreviewEnabled"]]
    },
    {
      id: "legacy.settings.session-chat-tools",
      moduleId: "session.chat-tools",
      description: "\u8FC1\u79FB\u4F1A\u8BDD\u5DE5\u5177\u4E0E\u5FEB\u6377\u64CD\u4F5C\u5F00\u5173\u3002",
      entries: [
        ["tle.chatTools.enabled", "enabled"],
        ["tle.chatQuickActions.enabled", "quickActionsEnabled"]
      ]
    },
    {
      id: "legacy.settings.chat-fade",
      moduleId: "chat.fade",
      description: "\u8FC1\u79FB\u6E10\u9690\u4FA0\u5F00\u5173\u4E0E\u5E95\u90E8\u7559\u767D\u8BBE\u7F6E\u3002",
      entries: [
        ["tle.chatFade.enabled", "enabled"],
        ["tle.chatFade.bottomPadding", "bottomPadding"]
      ]
    },
    {
      id: "legacy.settings.chat-scroll-bottom",
      moduleId: "chat.scroll-bottom",
      description: "\u8FC1\u79FB\u56DE\u5E95\u4FA0\u5F00\u5173\u3002",
      entries: [["tle.scrollBottom.enabled", "enabled"]]
    },
    {
      id: "legacy.settings.session-mask",
      moduleId: "session.mask",
      description: "\u8FC1\u79FB\u4F2A\u88C5\u4FA0\u5F00\u5173\u4E0E\u65B9\u6848\uFF1B\u5934\u50CF\u6587\u4EF6\u4ECD\u4FDD\u7559\u5728\u539F IndexedDB\u3002",
      entries: [
        ["tle.maskHero.enabled", "enabled"],
        ["tle.maskHero.plans.v1", "plans"]
      ]
    },
    {
      id: "legacy.settings.diagnostics",
      moduleId: "diagnostics",
      description: "\u8FC1\u79FB\u8BCA\u65AD\u6A21\u5F0F\u5F00\u5173\u3002",
      entries: [["tle.diagnosticMode", "enabled"]]
    },
    {
      id: "legacy.settings.host-compatibility",
      moduleId: "host.compatibility",
      description: "\u8FC1\u79FB\u5BBF\u4E3B\u517C\u5BB9\u6027\u8BBE\u7F6E\u3002",
      entries: [
        ["tle.compatibility.layerRepair", "layerRepair"],
        ["tle.compatibility.navigationRepair", "navigationRepair"],
        ["tle.compatibility.panelBackground", "panelBackground"],
        ["tle.compatibility.panelBackgroundMode", "panelBackgroundMode"],
        ["tle.compatibility.panelBackgroundColor", "panelBackgroundColor"],
        ["tle.compatibility.navTextEnabled", "navTextEnabled"],
        ["tle.compatibility.navTextColor", "navTextColor"]
      ]
    },
    {
      id: "legacy.settings.session-companion",
      moduleId: "session.companion",
      description: "\u8FC1\u79FB\u914D\u5957\u4FA0\u89D2\u8272\u65B9\u6848\u4E0E\u9ED8\u8BA4\u914D\u7F6E\u3002",
      entries: [["tle.companion.v1", "data"]]
    },
    {
      id: "legacy.settings.session-shortcuts",
      moduleId: "session.shortcuts",
      description: "\u8FC1\u79FB\u81EA\u5B9A\u4E49\u5FEB\u6377\u5165\u53E3\u914D\u7F6E\u53CA\u65E7\u7248\u53CC\u51FB\u76EE\u6807\u3002",
      entries: [
        ["tle.sessionShortcuts.config.v2", "config"],
        ["tle.chatTools.doubleClickTarget.v1", "doubleClickTarget"]
      ]
    },
    {
      id: "legacy.settings.session-floor",
      moduleId: "session.floor",
      description: "\u8FC1\u79FB\u697C\u5C42\u4FA0\u81EA\u52A8\u9690\u85CF\u5F00\u5173\u4E0E\u4FDD\u7559\u697C\u5C42\u6570\u91CF\u3002",
      entries: [
        ["tle.sessionFloor.autoQuickHide.v1", "autoQuickHide"],
        ["tle.sessionFloor.quickHideCount.v1", "quickHideCount"]
      ]
    },
    {
      id: "legacy.settings.organizer-folds",
      moduleId: "organizer",
      description: "\u8FC1\u79FB\u6574\u7406\u4FA0\u53EF\u9009\u6298\u53E0\u914D\u7F6E\uFF1B\u5FEB\u901F\u5206\u7EC4 v1/v2 \u4FDD\u7559\u5728\u539F\u547D\u540D\u7A7A\u95F4\u3002",
      entries: [["tle.optionalFolds.v2", "optionalFolds"]]
    }
  ]);
  function assertSignal2(signal) {
    if (signal?.aborted) {
      const error = new Error("Legacy settings migration \u5DF2\u53D6\u6D88\u3002");
      error.name = "AbortError";
      throw error;
    }
  }
  function decodeLegacyValue(raw) {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }
  function stableJson(value) {
    if (value === null || typeof value !== "object") {
      const result = JSON.stringify(value);
      if (result === void 0) throw new Error("Legacy setting contains a non-JSON value.");
      return result;
    }
    if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stableJson(value[key])).join(",") + "}";
  }
  function serializedLegacyValue(raw) {
    return stableJson(decodeLegacyValue(raw));
  }
  function targetMatches(targetRaw, sourceRaw) {
    if (targetRaw === null || targetRaw === void 0) return false;
    try {
      return stableJson(JSON.parse(targetRaw)) === serializedLegacyValue(sourceRaw);
    } catch {
      return false;
    }
  }
  function createMappedMigration(storage, mapping) {
    const prefix = V3_SETTINGS_PREFIX + mapping.moduleId + ".settings.v1.";
    function readEntries() {
      const entries = [];
      for (const [sourceKey, settingKey] of mapping.entries) {
        const sourceRaw = storage.getItem(sourceKey);
        if (sourceRaw === null || sourceRaw === void 0) continue;
        const targetKey = prefix + settingKey;
        const targetRaw = storage.getItem(targetKey);
        entries.push({
          sourceKey,
          targetKey,
          sourceRaw,
          targetRaw,
          matches: targetMatches(targetRaw, sourceRaw)
        });
      }
      return entries;
    }
    function inspect() {
      const entries = readEntries();
      const conflicts = entries.filter((entry) => entry.targetRaw !== null && !entry.matches);
      return {
        sourcePresent: entries.length > 0,
        targetPresent: entries.length > 0 && entries.every((entry) => entry.matches),
        sourceSchemaVersion: null,
        targetSchemaVersion: 1,
        status: conflicts.length ? "conflict" : "ready",
        reason: conflicts.length ? "\u76EE\u6807\u8BBE\u7F6E\u5DF2\u5B58\u5728\u4E0D\u540C\u5185\u5BB9\uFF0C\u62D2\u7EDD\u8986\u76D6\uFF1A" + conflicts.map((item) => item.settingKey || item.targetKey.split(".").at(-1)).join(", ") : null
      };
    }
    return {
      id: mapping.id,
      version: "1.0.0",
      description: mapping.description,
      inspect({ signal } = {}) {
        assertSignal2(signal);
        return inspect();
      },
      migrate({ signal } = {}) {
        assertSignal2(signal);
        const before = inspect();
        if (before.status === "conflict") throw new Error(before.reason);
        const entries = readEntries();
        let copied = 0;
        for (const entry of entries) {
          assertSignal2(signal);
          if (entry.targetRaw !== null) continue;
          const currentSource = storage.getItem(entry.sourceKey);
          if (currentSource !== entry.sourceRaw) throw new Error("\u8FC1\u79FB\u671F\u95F4\u6E90\u8BBE\u7F6E\u53D1\u751F\u53D8\u5316\uFF0C\u5DF2\u505C\u6B62\uFF1A" + entry.sourceKey);
          const currentTarget = storage.getItem(entry.targetKey);
          if (currentTarget !== null && !targetMatches(currentTarget, entry.sourceRaw)) {
            throw new Error("\u8FC1\u79FB\u671F\u95F4\u76EE\u6807\u8BBE\u7F6E\u53D1\u751F\u51B2\u7A81\uFF0C\u5DF2\u505C\u6B62\uFF1A" + entry.targetKey);
          }
          if (currentTarget === null) {
            storage.setItem(entry.targetKey, serializedLegacyValue(entry.sourceRaw));
            copied++;
          }
        }
        return { copied };
      },
      verify({ signal } = {}) {
        assertSignal2(signal);
        const result = inspect();
        return {
          verified: result.sourcePresent && result.targetPresent && result.status !== "conflict",
          sourceRetained: result.sourcePresent,
          targetReadBack: result.targetPresent
        };
      }
    };
  }
  function createLegacyModuleSettingsMigration(storage) {
    function readEntries() {
      const keys = /* @__PURE__ */ new Set();
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (typeof key === "string" && key.startsWith(MODULE_SETTINGS_PREFIX2)) keys.add(key);
      }
      const entries = [];
      const invalid = [];
      for (const sourceKey of keys) {
        const match = sourceKey.match(MODULE_KEY_PATTERN);
        if (!match) {
          invalid.push(sourceKey);
          continue;
        }
        const [, moduleId, schemaVersion, settingKey] = match;
        const targetKey = V3_SETTINGS_PREFIX + moduleId + ".settings.v" + schemaVersion + "." + settingKey;
        const sourceRaw = storage.getItem(sourceKey);
        if (sourceRaw === null || sourceRaw === void 0) {
          invalid.push(sourceKey);
          continue;
        }
        const targetRaw = storage.getItem(targetKey);
        entries.push({
          sourceKey,
          targetKey,
          sourceRaw,
          targetRaw,
          matches: targetMatches(targetRaw, sourceRaw)
        });
      }
      return { entries, invalid };
    }
    function inspect() {
      const { entries, invalid } = readEntries();
      const conflicts = entries.filter((entry) => entry.targetRaw !== null && !entry.matches);
      const hasConflict = invalid.length > 0 || conflicts.length > 0;
      return {
        sourcePresent: entries.length > 0 || invalid.length > 0,
        targetPresent: entries.length > 0 && entries.every((entry) => entry.matches) && invalid.length === 0,
        sourceSchemaVersion: null,
        targetSchemaVersion: null,
        status: hasConflict ? "conflict" : "ready",
        reason: invalid.length ? "\u53D1\u73B0\u65E0\u6CD5\u8BC6\u522B\u7684\u65E7\u6A21\u5757\u8BBE\u7F6E\u952E\uFF0C\u62D2\u7EDD\u8DF3\u8FC7\uFF1A" + invalid.length + " \u9879\u3002" : conflicts.length ? "\u65B0\u6A21\u5757\u8BBE\u7F6E\u5DF2\u5B58\u5728\u4E0D\u540C\u5185\u5BB9\uFF0C\u62D2\u7EDD\u8986\u76D6\uFF1A" + conflicts.length + " \u9879\u3002" : null
      };
    }
    return {
      id: "legacy.module-settings",
      version: "1.0.0",
      description: "\u5C06\u65E7 Core \u7684 tle.module.* \u8BBE\u7F6E\u590D\u5236\u5230 Core v3 \u72EC\u7ACB\u6A21\u5757\u547D\u540D\u7A7A\u95F4\uFF0C\u4FDD\u7559\u5168\u90E8\u65E7\u952E\u548C\u503C\u3002",
      inspect({ signal } = {}) {
        assertSignal2(signal);
        return inspect();
      },
      migrate({ signal } = {}) {
        assertSignal2(signal);
        const before = inspect();
        if (before.status === "conflict") throw new Error(before.reason);
        const { entries } = readEntries();
        let copied = 0;
        for (const entry of entries) {
          assertSignal2(signal);
          if (entry.targetRaw !== null) continue;
          if (storage.getItem(entry.sourceKey) !== entry.sourceRaw) {
            throw new Error("\u8FC1\u79FB\u671F\u95F4\u65E7\u6A21\u5757\u8BBE\u7F6E\u53D1\u751F\u53D8\u5316\uFF0C\u5DF2\u505C\u6B62\u3002");
          }
          const currentTarget = storage.getItem(entry.targetKey);
          if (currentTarget !== null && !targetMatches(currentTarget, entry.sourceRaw)) {
            throw new Error("\u8FC1\u79FB\u671F\u95F4\u65B0\u6A21\u5757\u8BBE\u7F6E\u53D1\u751F\u51B2\u7A81\uFF0C\u5DF2\u505C\u6B62\u3002");
          }
          if (currentTarget === null) {
            storage.setItem(entry.targetKey, serializedLegacyValue(entry.sourceRaw));
            copied++;
          }
        }
        return { copied };
      },
      verify({ signal } = {}) {
        assertSignal2(signal);
        const result = inspect();
        return {
          verified: result.sourcePresent && result.targetPresent && result.status !== "conflict",
          sourceRetained: result.sourcePresent,
          targetReadBack: result.targetPresent
        };
      }
    };
  }
  function registerLegacySettingsMigrations(registry, storage) {
    if (!registry || typeof registry.register !== "function" || !storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
      return Object.freeze([]);
    }
    const unregister = [];
    for (const mapping of LEGACY_MAPPINGS) {
      unregister.push(registry.register(createMappedMigration(storage, mapping)));
    }
    if (typeof storage.key === "function" && typeof storage.length === "number") {
      unregister.push(registry.register(createLegacyModuleSettingsMigration(storage)));
    }
    return Object.freeze(unregister);
  }
  var LEGACY_SETTINGS_MIGRATION_IDS = Object.freeze([
    ...LEGACY_MAPPINGS.map((item) => item.id),
    "legacy.module-settings"
  ]);

  // runtime/core/ui-registries.js
  var ID_PATTERN2 = /^[a-z][a-z0-9.-]{0,95}$/;
  var NAVIGATION_MODES = /* @__PURE__ */ new Set(["icons", "labels", "info"]);
  function makeEmitter() {
    const listeners = /* @__PURE__ */ new Set();
    let destroyed = false;
    function subscribe(listener) {
      if (destroyed) throw new Error("UI registry \u5DF2\u9500\u6BC1\u3002");
      if (typeof listener !== "function") throw new Error("UI registry listener \u5FC5\u987B\u662F\u51FD\u6570\u3002");
      listeners.add(listener);
      let active = true;
      return () => {
        if (!active) return false;
        active = false;
        listeners.delete(listener);
        return true;
      };
    }
    function emit(payload) {
      if (destroyed) return;
      for (const listener of [...listeners]) {
        try {
          listener(payload);
        } catch {
        }
      }
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      listeners.clear();
      return true;
    }
    return { subscribe, emit, destroy };
  }
  function createUINavigationRegistry(router) {
    if (!router || typeof router.dispatch !== "function") throw new Error("UI Navigation \u9700\u8981 Core Router\u3002");
    const items = /* @__PURE__ */ new Map();
    const events = makeEmitter();
    let mode = "icons";
    let destroyed = false;
    function assertAlive() {
      if (destroyed) throw new Error("UI Navigation Registry \u5DF2\u9500\u6BC1\u3002");
    }
    function register(input) {
      assertAlive();
      if (!input || typeof input !== "object") throw new Error("\u5BFC\u822A\u9879\u5B9A\u4E49\u5FC5\u987B\u662F\u5BF9\u8C61\u3002");
      const id = String(input.id || "").trim();
      const label = String(input.label || "").trim();
      const routeId = String(input.routeId || id).trim();
      const icon = String(input.icon || "").trim();
      const order = Number(input.order || 0);
      if (!ID_PATTERN2.test(id) || !ID_PATTERN2.test(routeId)) throw new Error("\u5BFC\u822A\u9879 ID \u6216 routeId \u65E0\u6548\u3002");
      if (!label || label.length > 64) throw new Error("\u5BFC\u822A\u9879 label \u5FC5\u987B\u4E3A 1\u201364 \u4E2A\u5B57\u7B26\u3002");
      if (!icon || icon.length > 96 || /[<>]/.test(icon)) throw new Error("\u5BFC\u822A\u9879 icon \u5FC5\u987B\u662F\u5B89\u5168\u7684\u56FE\u6807 class\u3002");
      if (!Number.isFinite(order)) throw new Error("\u5BFC\u822A\u9879 order \u5FC5\u987B\u662F\u6709\u9650\u6570\u5B57\u3002");
      if (items.has(id)) throw new Error("\u5BFC\u822A\u9879\u5DF2\u6CE8\u518C\uFF1A" + id);
      const item = Object.freeze({ id, label, routeId, icon, order });
      items.set(id, item);
      events.emit({ type: "register", id });
      let active = true;
      return () => {
        if (!active) return false;
        active = false;
        if (items.get(id) === item) {
          items.delete(id);
          events.emit({ type: "unregister", id });
        }
        return true;
      };
    }
    function list() {
      assertAlive();
      return Object.freeze([...items.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)));
    }
    function activate(id, payload) {
      assertAlive();
      const item = items.get(String(id || ""));
      if (!item) throw new Error("\u5BFC\u822A\u9879\u4E0D\u5B58\u5728\uFF1A" + id);
      return router.dispatch(item.routeId, payload);
    }
    function getMode() {
      assertAlive();
      return mode;
    }
    function setMode(value) {
      assertAlive();
      const next = String(value || "");
      if (!NAVIGATION_MODES.has(next)) throw new Error("\u65E0\u6548\u5BFC\u822A\u6A21\u5F0F\uFF1A" + next);
      if (next === mode) return mode;
      mode = next;
      events.emit({ type: "mode", mode });
      return mode;
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      items.clear();
      events.destroy();
      return true;
    }
    return Object.freeze({ register, list, activate, getMode, setMode, subscribe: events.subscribe, destroy });
  }
  function createUIInfoRegistry(router) {
    if (!router || typeof router.dispatch !== "function") throw new Error("UI Info Registry \u9700\u8981 Core Router\u3002");
    const items = /* @__PURE__ */ new Map();
    const events = makeEmitter();
    let destroyed = false;
    function assertAlive() {
      if (destroyed) throw new Error("UI Info Registry \u5DF2\u9500\u6BC1\u3002");
    }
    function register(input) {
      assertAlive();
      if (!input || typeof input !== "object") throw new Error("\u4FE1\u606F\u9879\u5B9A\u4E49\u5FC5\u987B\u662F\u5BF9\u8C61\u3002");
      const id = String(input.id || "").trim();
      const label = String(input.label || "").trim();
      const routeId = input.routeId == null ? null : String(input.routeId).trim();
      const order = Number(input.order || 0);
      if (!ID_PATTERN2.test(id)) throw new Error("\u4FE1\u606F\u9879 ID \u65E0\u6548\u3002");
      if (!label || label.length > 64) throw new Error("\u4FE1\u606F\u9879 label \u5FC5\u987B\u4E3A 1\u201364 \u4E2A\u5B57\u7B26\u3002");
      if (routeId !== null && !ID_PATTERN2.test(routeId)) throw new Error("\u4FE1\u606F\u9879 routeId \u65E0\u6548\u3002");
      if (!Number.isFinite(order) || typeof input.read !== "function") throw new Error("\u4FE1\u606F\u9879\u9700\u8981\u6709\u9650 order \u548C read()\u3002");
      if (items.has(id)) throw new Error("\u4FE1\u606F\u9879\u5DF2\u6CE8\u518C\uFF1A" + id);
      const item = Object.freeze({ id, label, routeId, order, read: input.read });
      items.set(id, item);
      events.emit({ type: "register", id });
      let active = true;
      return () => {
        if (!active) return false;
        active = false;
        if (items.get(id) === item) {
          items.delete(id);
          events.emit({ type: "unregister", id });
        }
        return true;
      };
    }
    function list() {
      assertAlive();
      return Object.freeze([...items.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)).map(({ id, label, routeId, order }) => Object.freeze({ id, label, routeId, order })));
    }
    function snapshot() {
      assertAlive();
      return Object.freeze([...items.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)).map((item) => {
        let value = "";
        let error = false;
        try {
          const result = item.read();
          if (result && typeof result.then === "function") throw new Error("\u4FE1\u606F\u9879 read() \u5FC5\u987B\u540C\u6B65\u8FD4\u56DE\u3002");
          value = String(result ?? "").trim().slice(0, 240);
        } catch {
          error = true;
        }
        return Object.freeze({
          id: item.id,
          label: item.label,
          routeId: item.routeId,
          value,
          error
        });
      }));
    }
    function activate(id, payload) {
      assertAlive();
      const item = items.get(String(id || ""));
      if (!item) throw new Error("\u4FE1\u606F\u9879\u4E0D\u5B58\u5728\uFF1A" + id);
      if (!item.routeId) return false;
      return router.dispatch(item.routeId, payload);
    }
    function invalidate(id = null) {
      assertAlive();
      const key = id == null ? null : String(id);
      if (key !== null && !items.has(key)) return false;
      events.emit({ type: "invalidate", id: key });
      return true;
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      items.clear();
      events.destroy();
      return true;
    }
    return Object.freeze({ register, list, snapshot, activate, invalidate, subscribe: events.subscribe, destroy });
  }

  // runtime/core/session-pages.js
  function createSessionPageRegistry(options = {}) {
    const pages = /* @__PURE__ */ new Map();
    const listeners = /* @__PURE__ */ new Set();
    const idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
    const ownerPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
    const onError = typeof options.onError === "function" ? options.onError : () => {
    };
    let destroyed = false;
    function fail8(message) {
      return new Error("[TLE Session Page Registry] " + message);
    }
    function assertAlive() {
      if (destroyed) throw fail8("Registry \u5DF2\u9500\u6BC1\u3002");
    }
    function assertSignal4(signal) {
      if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function" || typeof signal.removeEventListener !== "function") {
        throw fail8("\u6A21\u5757\u9875\u9762\u5FC5\u987B\u7ED1\u5B9A\u6709\u6548\u7684\u751F\u547D\u5468\u671F AbortSignal\u3002");
      }
      if (signal.aborted) throw fail8("\u6A21\u5757\u751F\u547D\u5468\u671F\u5DF2\u7ED3\u675F\uFF0C\u4E0D\u80FD\u6CE8\u518C\u9875\u9762\u3002");
    }
    function comparePages(a, b) {
      return a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    }
    function snapshot(page) {
      return Object.freeze({
        id: page.id,
        label: page.label,
        order: page.order,
        visible: page.visible,
        ownerId: page.ownerId
      });
    }
    function list() {
      return Object.freeze([...pages.values()].sort(comparePages).map(snapshot));
    }
    function report2(error, details = {}) {
      try {
        onError(error instanceof Error ? error : new Error(String(error)), details);
      } catch {
      }
    }
    function emit(type, page) {
      const event = Object.freeze({
        type,
        page: snapshot(page),
        pages: list()
      });
      for (const listener of [...listeners]) {
        if (!listener.active) continue;
        try {
          listener.handler(event);
        } catch (error) {
          report2(error, { type: "listener", ownerId: listener.ownerId, pageId: page.id });
        }
      }
    }
    function normalize(input, ownerId, legacy) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw fail8("\u9875\u9762\u5B9A\u4E49\u5FC5\u987B\u662F\u5BF9\u8C61\u3002");
      }
      const id = String(input.id || "").trim();
      const label = String(input.label || "").trim();
      const order = input.order === void 0 ? 100 : Number(input.order);
      const mount = input.mount === void 0 ? null : input.mount;
      const onActivate = input.onActivate === void 0 ? null : input.onActivate;
      const onDeactivate = input.onDeactivate === void 0 ? null : input.onDeactivate;
      if (!idPattern.test(id)) throw fail8("\u65E0\u6548\u9875\u9762 ID\uFF1A" + id);
      if (!label || label.length > 32) throw fail8("\u9875\u9762\u6807\u7B7E\u5FC5\u987B\u4E3A 1\u201332 \u4E2A\u5B57\u7B26\uFF1A" + id);
      if (!Number.isFinite(order)) throw fail8("\u9875\u9762\u987A\u5E8F\u5FC5\u987B\u662F\u6709\u9650\u6570\u5B57\uFF1A" + id);
      if (!legacy && typeof mount !== "function") throw fail8("\u6A21\u5757\u9875\u9762\u5FC5\u987B\u63D0\u4F9B mount(container)\uFF1A" + id);
      if (mount !== null && typeof mount !== "function") throw fail8("\u9875\u9762 mount \u5FC5\u987B\u662F\u51FD\u6570\uFF1A" + id);
      if (onActivate !== null && typeof onActivate !== "function") throw fail8("\u9875\u9762 onActivate \u5FC5\u987B\u662F\u51FD\u6570\uFF1A" + id);
      if (onDeactivate !== null && typeof onDeactivate !== "function") throw fail8("\u9875\u9762 onDeactivate \u5FC5\u987B\u662F\u51FD\u6570\uFF1A" + id);
      return {
        id,
        label,
        order,
        visible: input.visible !== false,
        ownerId,
        legacy,
        mount,
        onActivate,
        onDeactivate
      };
    }
    function registerInternal(input, ownerId, signal = null, legacy = false) {
      assertAlive();
      if (signal) assertSignal4(signal);
      const page = normalize(input, ownerId, legacy);
      if (pages.has(page.id)) throw fail8("\u9875\u9762 ID \u5DF2\u6CE8\u518C\uFF1A" + page.id);
      pages.set(page.id, page);
      let active = true;
      const unregister = () => {
        if (!active) return false;
        active = false;
        signal?.removeEventListener("abort", unregister);
        if (pages.get(page.id) !== page) return false;
        pages.delete(page.id);
        emit("unregistered", page);
        return true;
      };
      page.unregister = unregister;
      signal?.addEventListener("abort", unregister, { once: true });
      emit("registered", page);
      return unregister;
    }
    function unregisterInternal(ownerId, id) {
      assertAlive();
      const normalizedId = String(id || "");
      const page = pages.get(normalizedId);
      if (!page) return false;
      if (page.ownerId !== ownerId) {
        throw fail8("\u6A21\u5757 " + ownerId + " \u4E0D\u80FD\u6CE8\u9500\u5176\u4ED6\u6A21\u5757\u7684\u9875\u9762\uFF1A" + normalizedId);
      }
      const remove = page.unregister;
      if (typeof remove === "function") return remove();
      pages.delete(normalizedId);
      emit("unregistered", page);
      return true;
    }
    function setVisibleInternal(ownerId, id, visible) {
      assertAlive();
      const normalizedId = String(id || "");
      const page = pages.get(normalizedId);
      if (!page) return false;
      if (page.ownerId !== ownerId) {
        throw fail8("\u6A21\u5757 " + ownerId + " \u4E0D\u80FD\u4FEE\u6539\u5176\u4ED6\u6A21\u5757\u7684\u9875\u9762\uFF1A" + normalizedId);
      }
      const next = Boolean(visible);
      if (page.visible === next) return true;
      page.visible = next;
      emit("visibility", page);
      return true;
    }
    function subscribeInternal(handler, signal = null, ownerId = "core") {
      assertAlive();
      if (typeof handler !== "function") throw fail8("\u9875\u9762\u8BA2\u9605\u5904\u7406\u5668\u5FC5\u987B\u662F\u51FD\u6570\u3002");
      if (signal) assertSignal4(signal);
      const listener = { handler, ownerId, active: true };
      listeners.add(listener);
      const unsubscribe = () => {
        if (!listener.active) return false;
        listener.active = false;
        listeners.delete(listener);
        signal?.removeEventListener("abort", unsubscribe);
        return true;
      };
      signal?.addEventListener("abort", unsubscribe, { once: true });
      return unsubscribe;
    }
    function createModuleView({ id, signal } = {}) {
      assertAlive();
      const ownerId = String(id || "").trim();
      if (!ownerPattern.test(ownerId)) throw fail8("\u65E0\u6548\u6A21\u5757 ID\uFF1A" + ownerId);
      assertSignal4(signal);
      return Object.freeze({
        register(definition) {
          return registerInternal(definition, ownerId, signal, false);
        },
        unregister(pageId) {
          return unregisterInternal(ownerId, pageId);
        },
        setVisible(pageId, visible) {
          return setVisibleInternal(ownerId, pageId, visible);
        },
        get(pageId) {
          const page = pages.get(String(pageId || ""));
          return page ? snapshot(page) : null;
        },
        list,
        subscribe(handler) {
          return subscribeInternal(handler, signal, ownerId);
        }
      });
    }
    function mountUI(panel, uiOptions = {}) {
      assertAlive();
      if (!panel || typeof panel.querySelector !== "function") throw fail8("\u4F1A\u8BDD\u4FA0\u9762\u677F\u65E0\u6548\u3002");
      const nav = panel.querySelector(".tle-chat-tools-tabs");
      const doc = panel.ownerDocument;
      if (!nav || !doc?.createElement) throw fail8("\u4F1A\u8BDD\u4FA0\u9875\u9762\u5BFC\u822A\u5BB9\u5668\u4E0D\u5B58\u5728\u3002");
      const dynamicSections = /* @__PURE__ */ new Map();
      let uiDestroyed = false;
      let activePage = null;
      function removeDynamic(id, record) {
        try {
          record.cleanup?.();
        } catch (error) {
          report2(error, { type: "page-cleanup", pageId: id });
        }
        record.section.remove();
        dynamicSections.delete(id);
      }
      function setActive(pageId) {
        const id = String(pageId || "");
        const page = id ? pages.get(id) : null;
        if (id && (!page || !page.visible)) return false;
        if (activePage?.id !== (page?.id || null)) {
          const previous = activePage;
          activePage = page;
          try {
            previous?.onDeactivate?.();
          } catch (error) {
            report2(error, { type: "page-deactivate", pageId: previous?.id || "" });
          }
          try {
            activePage?.onActivate?.();
          } catch (error) {
            report2(error, { type: "page-activate", pageId: activePage?.id || "" });
          }
        }
        nav.querySelectorAll("[data-chat-tools-tab]").forEach((button) => {
          const active = button.dataset.chatToolsTab === id;
          button.classList.toggle("active", active);
          button.setAttribute("aria-pressed", String(active));
        });
        panel.querySelectorAll("[data-chat-tools-page]").forEach((section) => {
          section.hidden = section.dataset.chatToolsPage !== id;
        });
        if (id) panel.dataset.page = id;
        else delete panel.dataset.page;
        return true;
      }
      function render() {
        if (uiDestroyed) return;
        const ordered = [...pages.values()].sort(comparePages);
        const ids = new Set(ordered.map((page) => page.id));
        for (const [id, record] of [...dynamicSections]) {
          if (!ids.has(id)) removeDynamic(id, record);
        }
        const oldButtons = new Map(
          [...nav.querySelectorAll("[data-chat-tools-tab]")].map((button) => [button.dataset.chatToolsTab, button])
        );
        const buttons = [];
        for (const page of ordered) {
          let button = oldButtons.get(page.id);
          if (!button) button = doc.createElement("button");
          button.type = "button";
          button.className = "menu_button tle-chat-tools-tab";
          button.dataset.chatToolsTab = page.id;
          button.textContent = page.label;
          button.hidden = !page.visible;
          buttons.push(button);
          let section = [...panel.querySelectorAll("[data-chat-tools-page]")].find((item) => item.dataset.chatToolsPage === page.id);
          if (!section) {
            section = doc.createElement("section");
            section.className = "tle-chat-tools-page";
            section.dataset.chatToolsPage = page.id;
            section.hidden = true;
            panel.appendChild(section);
            if (!page.legacy) {
              const record = { section, cleanup: null, page };
              dynamicSections.set(page.id, record);
              try {
                const cleanup = page.mount(section);
                if (cleanup !== void 0 && typeof cleanup !== "function") {
                  throw fail8("\u9875\u9762 mount \u5FC5\u987B\u8FD4\u56DE\u6E05\u7406\u51FD\u6570\u6216 undefined\uFF1A" + page.id);
                }
                record.cleanup = cleanup || null;
              } catch (error) {
                section.dataset.tlePageMountError = "";
                section.textContent = "\u6B64\u9875\u9762\u6682\u65F6\u65E0\u6CD5\u52A0\u8F7D\u3002";
                report2(error, { type: "page-mount", pageId: page.id, ownerId: page.ownerId });
              }
            } else {
              report2(fail8("Core \u5185\u7F6E\u9875\u9762\u7F3A\u5C11\u5BF9\u5E94\u5BB9\u5668\uFF1A" + page.id), { type: "legacy-page-missing", pageId: page.id });
            }
          }
        }
        nav.replaceChildren(...buttons);
        const requestedId = String(uiOptions.getActivePage?.() || "");
        const requestedPage = pages.get(requestedId);
        if (!requestedPage || !requestedPage.visible) {
          const fallback = ordered.find((page) => page.visible)?.id || "";
          if (fallback) uiOptions.onFallback?.(fallback);
        }
        let currentId = String(uiOptions.getActivePage?.() || "");
        const currentPage = pages.get(currentId);
        if (!currentPage || !currentPage.visible) {
          currentId = ordered.find((page) => page.visible)?.id || "";
          if (currentId) uiOptions.onFallback?.(currentId);
        }
        setActive(currentId);
        for (const [id, record] of [...dynamicSections]) {
          if (!ids.has(id)) removeDynamic(id, record);
        }
      }
      const onTabClick = (event) => {
        const button = event.target?.closest?.("[data-chat-tools-tab]");
        if (!button || !nav.contains(button)) return;
        const id = String(button.dataset.chatToolsTab || "");
        if (!setActive(id)) return;
        event.preventDefault();
        event.stopPropagation();
        try {
          uiOptions.onSelect?.(id);
        } catch (error) {
          report2(error, { type: "page-select", pageId: id });
        }
      };
      nav.addEventListener("click", onTabClick);
      const unsubscribe = subscribeInternal(render);
      render();
      return Object.freeze({
        render,
        setActive,
        destroy() {
          if (uiDestroyed) return false;
          setActive("");
          uiDestroyed = true;
          nav.removeEventListener("click", onTabClick);
          unsubscribe();
          for (const [id, record] of [...dynamicSections]) removeDynamic(id, record);
          nav.replaceChildren();
          return true;
        }
      });
    }
    const service = Object.freeze({ createModuleView });
    const core = Object.freeze({
      register(definition) {
        return registerInternal(definition, "core", null, true);
      },
      unregister(id) {
        return unregisterInternal("core", id);
      },
      setVisible(id, visible) {
        return setVisibleInternal("core", id, visible);
      },
      get(id) {
        return pages.get(String(id || "")) || null;
      },
      list,
      subscribe(handler) {
        return subscribeInternal(handler, null, "core");
      },
      mountUI,
      destroy() {
        if (destroyed) return false;
        for (const page of [...pages.values()]) page.unregister?.();
        destroyed = true;
        for (const listener of listeners) listener.active = false;
        listeners.clear();
        pages.clear();
        return true;
      },
      get destroyed() {
        return destroyed;
      }
    });
    return Object.freeze({ service, core });
  }

  // runtime/core/chat-context.js
  var ALLOWED_HOST_EVENTS = /* @__PURE__ */ new Set([
    "APP_READY",
    "CHAT_CHANGED",
    "CHAT_LOADED",
    "CHAT_RENAMED",
    "CHAT_DELETED",
    "CHARACTER_RENAMED",
    "CHARACTER_DELETED",
    "MESSAGE_SENT",
    "MESSAGE_RECEIVED",
    "MESSAGE_UPDATED",
    "MESSAGE_SWIPED",
    "MESSAGE_DELETED",
    "MORE_MESSAGES_LOADED",
    "GENERATION_STARTED",
    "GENERATION_ENDED",
    "GENERATION_STOPPED",
    "SETTINGS_UPDATED",
    "PERSONA_CHANGED",
    "PERSONA_UPDATED",
    "USER_MESSAGE_RENDERED",
    "CHARACTER_MESSAGE_RENDERED"
  ]);
  function fail(message, cause) {
    const error = new Error("[TLE Chat Context] " + message);
    if (cause !== void 0) error.cause = cause;
    return error;
  }
  function createChatContextService(options = {}) {
    const hostAdapter = options.hostAdapter || null;
    const onError = typeof options.onError === "function" ? options.onError : () => {
    };
    const cleanups = /* @__PURE__ */ new Set();
    let destroyed = false;
    function report2(error, details = {}) {
      try {
        onError(error instanceof Error ? error : new Error(String(error)), Object.freeze(details));
      } catch {
      }
    }
    function assertAlive() {
      if (destroyed) throw fail("Service \u5DF2\u9500\u6BC1\u3002");
    }
    function requireAdapter(method) {
      assertAlive();
      if (!hostAdapter || typeof hostAdapter[method] !== "function") {
        const error = fail("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u80FD\u529B\uFF1A" + method);
        error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
        error.capability = "chat:" + method;
        throw error;
      }
      return hostAdapter;
    }
    function createModuleView({ id, signal } = {}) {
      assertAlive();
      const ownerId = String(id || "").trim();
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail("\u65E0\u6548\u6A21\u5757 ID\uFF1A" + ownerId);
      if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function" || typeof signal.removeEventListener !== "function" || signal.aborted) {
        throw fail("\u5FC5\u987B\u7ED1\u5B9A\u6709\u6548\u4E14\u5C1A\u672A\u7EC8\u6B62\u7684\u6A21\u5757 AbortSignal\u3002");
      }
      const ownedCleanups = /* @__PURE__ */ new Set();
      let viewDestroyed = false;
      function assertActive() {
        assertAlive();
        if (viewDestroyed || signal.aborted) throw fail("\u6A21\u5757\u670D\u52A1\u5F15\u7528\u5DF2\u5931\u6548\uFF1A" + ownerId);
      }
      function bindCleanup(cleanup) {
        let active = true;
        const dispose = () => {
          if (!active) return false;
          active = false;
          signal.removeEventListener("abort", dispose);
          ownedCleanups.delete(dispose);
          cleanups.delete(dispose);
          try {
            cleanup();
          } catch (error) {
            report2(error, { type: "cleanup", ownerId });
          }
          return true;
        };
        ownedCleanups.add(dispose);
        cleanups.add(dispose);
        signal.addEventListener("abort", dispose, { once: true });
        return dispose;
      }
      function deliver(handler, event) {
        if (destroyed || viewDestroyed || signal.aborted) return;
        try {
          handler(Object.freeze(event));
        } catch (error) {
          report2(error, { type: "lifecycle-handler", ownerId, event: event.type });
        }
      }
      const view = {
        getActive() {
          assertActive();
          return requireAdapter("getChatSnapshot").getChatSnapshot();
        },
        getCurrentRole() {
          assertActive();
          return requireAdapter("getCurrentRole").getCurrentRole();
        },
        isGenerating() {
          assertActive();
          return Boolean(requireAdapter("isGenerating").isGenerating());
        },
        async executeSlashCommand(command, expectedChatKey) {
          assertActive();
          const result = await requireAdapter("executeSlashCommand").executeSlashCommand(String(command || ""), expectedChatKey, { signal });
          assertActive();
          return result;
        },
        subscribeLifecycle(handler) {
          assertActive();
          if (typeof handler !== "function") throw fail("\u751F\u547D\u5468\u671F\u5904\u7406\u5668\u5FC5\u987B\u662F\u51FD\u6570\u3002");
          const adapter = requireAdapter("subscribe");
          const subscriptions = [];
          for (const [eventKey, type] of [["CHAT_CHANGED", "chat-changed"], ["CHAT_LOADED", "chat-loaded"]]) {
            try {
              subscriptions.push(adapter.subscribe(eventKey, () => {
                let snapshot = null;
                try {
                  snapshot = adapter.getChatSnapshot?.();
                } catch {
                }
                deliver(handler, { type, chatKey: snapshot?.chatKey || null });
              }));
            } catch (error) {
              if (error?.code !== "TLE_HOST_CAPABILITY_UNSUPPORTED") {
                for (const unsubscribe2 of subscriptions.splice(0).reverse()) {
                  try {
                    unsubscribe2();
                  } catch {
                  }
                }
                throw error;
              }
            }
          }
          try {
            if (typeof adapter.observeChatRoot === "function") {
              subscriptions.push(adapter.observeChatRoot(() => {
                let snapshot = null;
                try {
                  snapshot = adapter.getChatSnapshot?.();
                } catch {
                }
                deliver(handler, { type: "chat-root-changed", chatKey: snapshot?.chatKey || null });
              }));
            }
          } catch (error) {
            if (error?.code !== "TLE_HOST_CAPABILITY_UNSUPPORTED") {
              for (const unsubscribe2 of subscriptions.splice(0).reverse()) {
                try {
                  unsubscribe2();
                } catch {
                }
              }
              throw error;
            }
          }
          if (!subscriptions.length) throw fail("\u5F53\u524D\u5BBF\u4E3B\u6CA1\u6709\u53EF\u7528\u7684\u804A\u5929\u751F\u547D\u5468\u671F\u901A\u77E5\u80FD\u529B\u3002");
          const unsubscribe = bindCleanup(() => {
            for (const cleanup of subscriptions.splice(0).reverse()) {
              try {
                cleanup();
              } catch (error) {
                report2(error, { type: "event-unsubscribe", ownerId });
              }
            }
          });
          return unsubscribe;
        },
        subscribeEvents(eventKeys, handler) {
          assertActive();
          if (!Array.isArray(eventKeys) || !eventKeys.length || typeof handler !== "function") {
            throw fail("subscribeEvents \u9700\u8981\u975E\u7A7A\u4E8B\u4EF6\u5217\u8868\u548C\u5904\u7406\u51FD\u6570\u3002");
          }
          const keys = [...new Set(eventKeys.map((value) => String(value || "").trim()))];
          const invalid = keys.find((key) => !ALLOWED_HOST_EVENTS.has(key));
          if (invalid) throw fail("\u4E0D\u5141\u8BB8\u8BA2\u9605\u672A\u767B\u8BB0\u7684\u5BBF\u4E3B\u4E8B\u4EF6\uFF1A" + invalid);
          const adapter = requireAdapter("subscribe");
          const subscriptions = [];
          try {
            for (const key of keys) {
              subscriptions.push(adapter.subscribe(key, (...args) => {
                if (destroyed || viewDestroyed || signal.aborted) return;
                try {
                  handler(...args);
                } catch (error) {
                  report2(error, { type: "host-event-handler", ownerId, event: key });
                }
              }));
            }
          } catch (error) {
            for (const unsubscribe of subscriptions.splice(0).reverse()) {
              try {
                unsubscribe();
              } catch {
              }
            }
            throw error;
          }
          return bindCleanup(() => {
            for (const unsubscribe of subscriptions.splice(0).reverse()) {
              try {
                unsubscribe();
              } catch (error) {
                report2(error, { type: "event-unsubscribe", ownerId });
              }
            }
          });
        },
        destroy() {
          if (viewDestroyed) return false;
          viewDestroyed = true;
          for (const dispose of [...ownedCleanups]) dispose();
          return true;
        }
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
      }
    });
  }

  // runtime/core/host-service.js
  function fail2(message) {
    return new Error("[TLE Host Service] " + message);
  }
  function createHostService(hostAdapter) {
    if (!hostAdapter || !hostAdapter.hostWindow || !hostAdapter.hostDocument) {
      throw fail2("\u9700\u8981\u5DF2\u9A8C\u8BC1\u7684 ST/TT Host Adapter\u3002");
    }
    const rawWindow = hostAdapter.hostWindow;
    const hostWindow2 = Object.freeze({
      MutationObserver: typeof rawWindow.MutationObserver === "function" ? rawWindow.MutationObserver : null,
      IntersectionObserver: typeof rawWindow.IntersectionObserver === "function" ? rawWindow.IntersectionObserver : null,
      ResizeObserver: typeof rawWindow.ResizeObserver === "function" ? rawWindow.ResizeObserver : null,
      CSS: rawWindow.CSS && typeof rawWindow.CSS.supports === "function" ? Object.freeze({ supports: rawWindow.CSS.supports.bind(rawWindow.CSS) }) : null,
      Event: typeof rawWindow.Event === "function" ? rawWindow.Event : null,
      AbortController: typeof rawWindow.AbortController === "function" ? rawWindow.AbortController : null,
      Date: Object.freeze({
        now: typeof rawWindow.Date?.now === "function" ? rawWindow.Date.now.bind(rawWindow.Date) : Date.now
      }),
      performance: rawWindow.performance && typeof rawWindow.performance.now === "function" ? Object.freeze({ now: rawWindow.performance.now.bind(rawWindow.performance) }) : null,
      matchMedia: typeof rawWindow.matchMedia === "function" ? rawWindow.matchMedia.bind(rawWindow) : null,
      getComputedStyle: typeof rawWindow.getComputedStyle === "function" ? rawWindow.getComputedStyle.bind(rawWindow) : null,
      Node: rawWindow.Node ? Object.freeze({
        DOCUMENT_POSITION_FOLLOWING: rawWindow.Node.DOCUMENT_POSITION_FOLLOWING
      }) : null,
      NodeFilter: rawWindow.NodeFilter ? Object.freeze({
        SHOW_TEXT: rawWindow.NodeFilter.SHOW_TEXT
      }) : null,
      URL: rawWindow.URL ? Object.freeze({
        createObjectURL: typeof rawWindow.URL.createObjectURL === "function" ? rawWindow.URL.createObjectURL.bind(rawWindow.URL) : null,
        revokeObjectURL: typeof rawWindow.URL.revokeObjectURL === "function" ? rawWindow.URL.revokeObjectURL.bind(rawWindow.URL) : null
      }) : null,
      crypto: rawWindow.crypto ? Object.freeze({
        randomUUID: typeof rawWindow.crypto.randomUUID === "function" ? rawWindow.crypto.randomUUID.bind(rawWindow.crypto) : null
      }) : null,
      requestAnimationFrame: typeof rawWindow.requestAnimationFrame === "function" ? rawWindow.requestAnimationFrame.bind(rawWindow) : null,
      cancelAnimationFrame: typeof rawWindow.cancelAnimationFrame === "function" ? rawWindow.cancelAnimationFrame.bind(rawWindow) : null,
      setTimeout: typeof rawWindow.setTimeout === "function" ? rawWindow.setTimeout.bind(rawWindow) : null,
      clearTimeout: typeof rawWindow.clearTimeout === "function" ? rawWindow.clearTimeout.bind(rawWindow) : null,
      addEventListener: typeof rawWindow.addEventListener === "function" ? rawWindow.addEventListener.bind(rawWindow) : null,
      removeEventListener: typeof rawWindow.removeEventListener === "function" ? rawWindow.removeEventListener.bind(rawWindow) : null,
      get innerWidth() {
        return Number(rawWindow.innerWidth) || 0;
      },
      get innerHeight() {
        return Number(rawWindow.innerHeight) || 0;
      },
      console: rawWindow.console || null,
      __TLE_PERFORMANCE_SAMPLER_V1__: rawWindow.__TLE_PERFORMANCE_SAMPLER_V1__ || null
    });
    const legacyStorageKeys = Object.freeze({
      navigation: /* @__PURE__ */ new Set([
        "tle.navigationMode",
        "tle.desktopNavLabels",
        "tle.navigationDocked",
        "tle.pcHamburgerEnabled",
        "tle.globalSearch.enabled"
      ]),
      "information-station": /* @__PURE__ */ new Set([
        "tle.sidebarInfo.v1",
        "tle.sidebarInfo.reasoningFormat.v1"
      ]),
      "gallery.home": /* @__PURE__ */ new Set(["tle.home.recordPreview.enabled"]),
      "chat.fade": /* @__PURE__ */ new Set(["tle.chatFade.enabled", "tle.chatFade.bottomPadding"]),
      "chat.scroll-bottom": /* @__PURE__ */ new Set(["tle.scrollBottom.enabled"]),
      "session.companion": /* @__PURE__ */ new Set(["tle.companion.v1"]),
      "session.mask": /* @__PURE__ */ new Set(["tle.maskHero.plans.v1", "tle.maskHero.enabled"]),
      "session.shortcuts": /* @__PURE__ */ new Set(["tle.sessionShortcuts.config.v2", "tle.chatTools.doubleClickTarget.v1"])
    });
    const runtimeFlagKeys = Object.freeze({
      "session.companion": /* @__PURE__ */ new Set(["__TLE_COMPANION_PAGE_STARTUP_V1__"])
    });
    const legacySessionStorageKeys = Object.freeze({
      organizer: /* @__PURE__ */ new Set(["tle.organizer.content.resume.v1"])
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
        if (typeof rawWindow.confirm !== "function") return false;
        return Boolean(rawWindow.confirm(String(message || "")));
      },
      notify(kind, message, title = "Tavern Layout Engine") {
        const type = String(kind || "info");
        const text = String(message || "");
        const toastr = rawWindow.toastr;
        const toast = toastr?.[type] || (type === "warning" ? toastr?.warning : null);
        if (typeof toast === "function") {
          toast.call(toastr, text, String(title || "Tavern Layout Engine"));
          return true;
        }
        const method = type === "error" ? "error" : type === "warning" ? "warn" : "info";
        rawWindow.console?.[method]?.("[TLE] " + text);
        return false;
      },
      async copyText(value) {
        const text = String(value ?? "");
        const writeText = rawWindow.navigator?.clipboard?.writeText;
        if (typeof writeText !== "function") {
          const error = fail2("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u526A\u8D34\u677F\u5199\u5165\u3002");
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "clipboard:write";
          throw error;
        }
        return writeText.call(rawWindow.navigator.clipboard, text);
      }
    });
    return Object.freeze({
      createModuleView({ id, signal } = {}) {
        const ownerId = String(id || "").trim();
        if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail2("\u65E0\u6548\u6A21\u5757 ID\u3002");
        if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function" || signal.aborted) {
          throw fail2("\u5FC5\u987B\u7ED1\u5B9A\u6709\u6548\u7684\u6A21\u5757 AbortSignal\u3002");
        }
        let destroyed = false;
        let legacyAssetDbPromise = null;
        let legacyAssetDb = null;
        let organizerConfigDbPromise = null;
        let organizerConfigDb = null;
        const ORGANIZER_CONFIG_DB = "global-batch-replace";
        const ORGANIZER_CONFIG_STORE = "config";
        const ORGANIZER_CONFIG_KEY = /^gbr:[A-Za-z0-9._-]{1,128}:batch-config$/;
        const closeLegacyAssetDb = () => {
          try {
            legacyAssetDb?.close();
          } catch {
          }
          legacyAssetDb = null;
          legacyAssetDbPromise = null;
        };
        const closeOrganizerConfigDb = () => {
          try {
            organizerConfigDb?.close();
          } catch {
          }
          organizerConfigDb = null;
          organizerConfigDbPromise = null;
        };
        const onAbort = () => {
          destroyed = true;
          closeLegacyAssetDb();
          closeOrganizerConfigDb();
        };
        const assertActive = () => {
          if (destroyed || signal.aborted) throw fail2("\u6A21\u5757\u670D\u52A1\u5F15\u7528\u5DF2\u5931\u6548\uFF1A" + ownerId);
        };
        const openLegacyAssetDb = () => {
          assertActive();
          if (ownerId !== "session.mask") throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u8BBF\u95EE\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u5E93\u3002");
          if (legacyAssetDb) return Promise.resolve(legacyAssetDb);
          if (legacyAssetDbPromise) return legacyAssetDbPromise;
          const indexedDB = rawWindow.indexedDB;
          if (!indexedDB || typeof indexedDB.open !== "function") {
            const error = fail2("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301 IndexedDB\uFF0C\u65E0\u6CD5\u6301\u4E45\u4FDD\u5B58\u5934\u50CF\u6587\u4EF6\u3002");
            error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
            error.capability = "indexeddb:legacy-mask-assets";
            return Promise.reject(error);
          }
          legacyAssetDbPromise = new Promise((resolve, reject) => {
            let settled = false;
            const finishError = (error) => {
              if (settled) return;
              settled = true;
              legacyAssetDbPromise = null;
              reject(error);
            };
            let request;
            try {
              request = indexedDB.open("TLEMaskHeroAssets", 1);
            } catch (error) {
              finishError(error);
              return;
            }
            request.onupgradeneeded = () => {
              const db = request.result;
              if (!db.objectStoreNames.contains("assets")) db.createObjectStore("assets", { keyPath: "id" });
            };
            request.onsuccess = () => {
              const db = request.result;
              if (settled || destroyed || signal.aborted) {
                try {
                  db.close();
                } catch {
                }
                finishError(fail2("\u6A21\u5757\u670D\u52A1\u5F15\u7528\u5DF2\u5931\u6548\uFF1A" + ownerId));
                return;
              }
              settled = true;
              legacyAssetDb = db;
              db.onversionchange = () => {
                try {
                  db.close();
                } catch {
                }
                if (legacyAssetDb === db) {
                  legacyAssetDb = null;
                  legacyAssetDbPromise = null;
                }
              };
              resolve(db);
            };
            request.onerror = () => finishError(request.error || fail2("\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u5E93\u6253\u5F00\u5931\u8D25\u3002"));
            request.onblocked = () => finishError(fail2("\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u5E93\u88AB\u5176\u4ED6\u9875\u9762\u5360\u7528\uFF0C\u8BF7\u5173\u95ED\u91CD\u590D\u7684\u9152\u9986\u9875\u9762\u540E\u91CD\u8BD5\u3002"));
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
              transaction = db.transaction("assets", mode);
              const request = operation(transaction.objectStore("assets"));
              if (request && typeof request === "object") {
                request.onsuccess = () => {
                  result = request.result;
                };
                request.onerror = () => reject(request.error || fail2("\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u8BF7\u6C42\u5931\u8D25\u3002"));
              }
            } catch (error) {
              reject(error);
              return;
            }
            transaction.oncomplete = () => {
              try {
                assertActive();
                resolve(result);
              } catch (error) {
                reject(error);
              }
            };
            transaction.onerror = () => reject(transaction.error || fail2("\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u4E8B\u52A1\u5931\u8D25\u3002"));
            transaction.onabort = () => reject(transaction.error || fail2("\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u4E8B\u52A1\u5DF2\u4E2D\u65AD\u3002"));
          });
        };
        const legacyAssetStore = Object.freeze({
          put(record) {
            assertActive();
            if (ownerId !== "session.mask") throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u5199\u5165\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u3002");
            if (!record || typeof record.id !== "string" || !record.id) throw fail2("\u5934\u50CF\u8D44\u6E90\u5FC5\u987B\u5177\u6709\u7A33\u5B9A ID\u3002");
            return runLegacyAssetTransaction("readwrite", (store) => {
              store.put(record);
              return null;
            }).then(() => record);
          },
          get(id2) {
            assertActive();
            if (ownerId !== "session.mask") throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u8BFB\u53D6\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u3002");
            return runLegacyAssetTransaction("readonly", (store) => store.get(String(id2 || "")));
          },
          list() {
            assertActive();
            if (ownerId !== "session.mask") throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u5217\u51FA\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u3002");
            return runLegacyAssetTransaction("readonly", (store) => store.getAll());
          },
          delete(id2) {
            assertActive();
            if (ownerId !== "session.mask") throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u5220\u9664\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u3002");
            return runLegacyAssetTransaction("readwrite", (store) => {
              store.delete(String(id2 || ""));
              return null;
            });
          }
        });
        function requireOrganizerContent() {
          assertActive();
          if (ownerId !== "organizer") throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u8BBF\u95EE Organizer \u5185\u5BB9\u5DE5\u5177\u80FD\u529B\u3002");
        }
        function validateOrganizerConfigKey(key) {
          const value = String(key || "");
          if (!ORGANIZER_CONFIG_KEY.test(value)) throw fail2("Organizer \u5185\u5BB9\u89C4\u5219\u5B58\u50A8\u952E\u65E0\u6548\u3002");
          return value;
        }
        function openOrganizerConfigDb() {
          requireOrganizerContent();
          if (organizerConfigDb) return Promise.resolve(organizerConfigDb);
          if (!rawWindow.indexedDB || typeof rawWindow.indexedDB.open !== "function") return Promise.resolve(null);
          if (!organizerConfigDbPromise) {
            organizerConfigDbPromise = new Promise((resolve, reject) => {
              let request;
              try {
                request = rawWindow.indexedDB.open(ORGANIZER_CONFIG_DB, 1);
              } catch (error) {
                reject(error);
                return;
              }
              request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains(ORGANIZER_CONFIG_STORE)) {
                  db.createObjectStore(ORGANIZER_CONFIG_STORE);
                }
              };
              request.onerror = () => reject(request.error || fail2("Organizer \u5185\u5BB9\u89C4\u5219\u5E93\u6253\u5F00\u5931\u8D25\u3002"));
              request.onblocked = () => reject(fail2("Organizer \u5185\u5BB9\u89C4\u5219\u5E93\u88AB\u5176\u4ED6\u9152\u9986\u7A97\u53E3\u5360\u7528\u3002"));
              request.onsuccess = () => {
                const db = request.result;
                if (destroyed || signal.aborted) {
                  try {
                    db.close();
                  } catch {
                  }
                  reject(fail2("\u6A21\u5757\u670D\u52A1\u5F15\u7528\u5DF2\u5931\u6548\uFF1A" + ownerId));
                  return;
                }
                organizerConfigDb = db;
                db.onversionchange = () => {
                  try {
                    db.close();
                  } catch {
                  }
                  if (organizerConfigDb === db) {
                    organizerConfigDb = null;
                    organizerConfigDbPromise = null;
                  }
                };
                resolve(db);
              };
            }).catch((error) => {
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
                  transaction = db.transaction(ORGANIZER_CONFIG_STORE, "readonly");
                  request = transaction.objectStore(ORGANIZER_CONFIG_STORE).get(storageKey);
                  request.onsuccess = () => {
                    result = request.result;
                  };
                  request.onerror = () => reject(request.error || fail2("Organizer \u5185\u5BB9\u89C4\u5219\u8BFB\u53D6\u5931\u8D25\u3002"));
                  transaction.oncomplete = () => resolve(result);
                  transaction.onabort = () => reject(transaction.error || fail2("Organizer \u5185\u5BB9\u89C4\u5219\u8BFB\u53D6\u4E8B\u52A1\u4E2D\u65AD\u3002"));
                  transaction.onerror = () => {
                  };
                } catch (error) {
                  reject(error);
                }
              });
              if (stored !== void 0) return stored;
            }
            let raw = null;
            try {
              raw = rawWindow.localStorage?.getItem(storageKey) ?? null;
            } catch (error) {
              if (!db) throw error;
            }
            return raw ? JSON.parse(raw) : null;
          },
          async set(key, value) {
            requireOrganizerContent();
            const storageKey = validateOrganizerConfigKey(key);
            const copy = structuredClone(value);
            const db = await openOrganizerConfigDb();
            assertActive();
            if (!db) {
              if (!rawWindow.localStorage || typeof rawWindow.localStorage.setItem !== "function") {
                throw fail2("\u5F53\u524D\u5BBF\u4E3B\u6CA1\u6709\u53EF\u7528\u7684 Organizer \u5185\u5BB9\u89C4\u5219\u5B58\u50A8\u3002");
              }
              rawWindow.localStorage.setItem(storageKey, JSON.stringify(copy));
              return true;
            }
            await new Promise((resolve, reject) => {
              let transaction, request;
              try {
                transaction = db.transaction(ORGANIZER_CONFIG_STORE, "readwrite");
                request = transaction.objectStore(ORGANIZER_CONFIG_STORE).put(copy, storageKey);
                request.onerror = () => reject(request.error || fail2("Organizer \u5185\u5BB9\u89C4\u5219\u5199\u5165\u5931\u8D25\u3002"));
                transaction.oncomplete = resolve;
                transaction.onabort = () => reject(transaction.error || fail2("Organizer \u5185\u5BB9\u89C4\u5219\u5199\u5165\u4E8B\u52A1\u4E2D\u65AD\u3002"));
                transaction.onerror = () => {
                };
              } catch (error) {
                reject(error);
              }
            });
            assertActive();
            return true;
          },
          close() {
            requireOrganizerContent();
            closeOrganizerConfigDb();
            return true;
          }
        });
        function createOrganizerContentRuntime() {
          requireOrganizerContent();
          const info = hostAdapter.getInfo();
          const base = {
            kind: info?.id,
            fetch: (path, init) => hostAdapter.fetch(path, init),
            fetchAsset: (path, init) => {
              if (typeof hostAdapter.fetchResourceAsset !== "function") {
                const error = fail2("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u53D7\u9650\u8D44\u6E90\u56FE\u7247\u8BFB\u53D6\u3002");
                error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
                error.capability = "resource:asset-read";
                throw error;
              }
              return hostAdapter.fetchResourceAsset(path, init);
            }
          };
          if (info?.id === "st") return Object.freeze(base);
          if (info?.id !== "tt") {
            const error = fail2("\u65E0\u6CD5\u786E\u8BA4\u5F53\u524D\u5BBF\u4E3B\u7C7B\u578B\uFF0C\u5185\u5BB9\u5DE5\u5177\u5DF2\u505C\u6B62\u3002");
            error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
            error.capability = "organizer:content-runtime";
            throw error;
          }
          const tt = rawWindow.__TAURITAVERN__;
          const hostKind = rawWindow.__TAURITAVERN_HOST__?.kind;
          if (!tt || tt.abiVersion !== 2 || !["desktop", "mobile"].includes(hostKind) || typeof tt.invoke?.safeInvoke !== "function") {
            const error = fail2("TT ABI\u3001\u5BBF\u4E3B\u7C7B\u578B\u6216\u8FD0\u884C\u65F6\u8DEF\u5F84\u80FD\u529B\u5C1A\u672A\u9A8C\u8BC1\uFF0C\u5185\u5BB9\u5DE5\u5177\u5DF2\u505C\u6B62\u3002");
            error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
            error.capability = "tt:batch-runtime";
            throw error;
          }
          const rawStore = hostAdapter.getExtensionStore();
          const validateStoreArgs = (args) => {
            if (!args || args.namespace !== "global-batch-replace") throw fail2("Organizer \u5185\u5BB9\u5DE5\u5177\u53EA\u80FD\u8BBF\u95EE global-batch-replace \u6269\u5C55\u5B58\u50A8\u547D\u540D\u7A7A\u95F4\u3002");
            if (args.table != null && !["datasets", "transactions"].includes(String(args.table))) {
              throw fail2("Organizer \u5185\u5BB9\u5DE5\u5177\u4E0D\u5141\u8BB8\u8BBF\u95EE\u8BE5\u6269\u5C55\u5B58\u50A8\u8868\u3002");
            }
            if (args.key != null && !/^[A-Za-z0-9._-]{1,256}$/.test(String(args.key))) {
              throw fail2("Organizer \u5185\u5BB9\u5DE5\u5177\u5B58\u50A8\u952E\u65E0\u6548\u3002");
            }
          };
          const store = Object.freeze({
            tryGetJson(args) {
              requireOrganizerContent();
              validateStoreArgs(args);
              return rawStore.tryGetJson(args);
            },
            getJson(args) {
              requireOrganizerContent();
              validateStoreArgs(args);
              return rawStore.getJson(args);
            },
            setJson(args) {
              requireOrganizerContent();
              validateStoreArgs(args);
              return rawStore.setJson(args);
            },
            listKeys(args) {
              requireOrganizerContent();
              validateStoreArgs(args);
              if (args.table !== "transactions") throw fail2("Organizer \u5185\u5BB9\u5DE5\u5177\u53EA\u80FD\u5217\u51FA\u81EA\u5DF1\u7684\u4E8B\u52A1\u6E05\u5355\u3002");
              return rawStore.listKeys(args);
            },
            getBlob(args) {
              requireOrganizerContent();
              validateStoreArgs(args);
              return rawStore.getBlob(args);
            },
            setBlob(args) {
              requireOrganizerContent();
              validateStoreArgs(args);
              return rawStore.setBlob(args);
            }
          });
          const withLock = (name, task) => {
            requireOrganizerContent();
            if (typeof task !== "function") throw fail2("TT \u5185\u5BB9\u5199\u5165\u9501\u56DE\u8C03\u65E0\u6548\u3002");
            const locks = rawWindow.navigator?.locks;
            if (typeof locks?.request !== "function") return task();
            return locks.request(String(name), { ifAvailable: true }, (lock) => {
              if (!lock) throw fail2("\u5176\u4ED6\u7A97\u53E3\u6B63\u5728\u6267\u884C\u6279\u91CF\u64CD\u4F5C\u3002");
              return task();
            });
          };
          const allowedCommands = hostKind === "desktop" ? ["get_runtime_paths", "list_recent_chat_summaries"] : ["list_recent_chat_summaries"];
          const safeInvoke = (command, ...args) => {
            requireOrganizerContent();
            const name = String(command || "");
            if (!allowedCommands.includes(name)) {
              const error = fail2("Organizer \u5185\u5BB9\u5DE5\u5177\u4E0D\u5141\u8BB8\u5728\u5F53\u524D TT \u5BBF\u4E3B\u8C03\u7528\u8BE5\u547D\u4EE4\uFF1A" + name);
              error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
              error.capability = "tt:invoke:" + name;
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
              withLock
            })
          });
        }
        function createOrganizerContentContext() {
          requireOrganizerContent();
          const context = typeof hostAdapter.getContext === "function" ? hostAdapter.getContext() : null;
          const account = context?.accountStorage;
          const accountStorage = account ? Object.freeze({
            getItem(key) {
              requireOrganizerContent();
              if (String(key || "") !== "global-batch-replace-browser-key") throw fail2("Organizer \u5185\u5BB9\u5DE5\u5177\u65E0\u6743\u8BBF\u95EE\u8BE5\u8D26\u53F7\u5B58\u50A8\u952E\u3002");
              return typeof account.getItem === "function" ? account.getItem.call(account, key) : null;
            },
            setItem(key, value) {
              requireOrganizerContent();
              if (String(key || "") !== "global-batch-replace-browser-key") throw fail2("Organizer \u5185\u5BB9\u5DE5\u5177\u65E0\u6743\u8BBF\u95EE\u8BE5\u8D26\u53F7\u5B58\u50A8\u952E\u3002");
              if (typeof account.setItem !== "function") throw fail2("\u9152\u9986\u8D26\u53F7\u5B58\u50A8\u4E0D\u652F\u6301\u5199\u5165\u3002");
              return account.setItem.call(account, key, String(value));
            }
          }) : null;
          return Object.freeze({
            accountStorage,
            getRequestHeaders: () => hostAdapter.getRequestHeaders(),
            isGenerating: Boolean(hostAdapter.isGenerating?.()),
            streamingProcessor: Boolean(context?.streamingProcessor)
          });
        }
        function importOrganizerContentHostModule(path) {
          requireOrganizerContent();
          if (String(path || "") !== "/scripts/utils.js") throw fail2("Organizer \u5185\u5BB9\u5DE5\u5177\u53EA\u80FD\u5BFC\u5165\u5DF2\u767B\u8BB0\u7684\u4E0B\u8F7D\u5DE5\u5177\u3002");
          if (typeof hostAdapter.importHostModule !== "function") throw fail2("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u539F\u751F\u4E0B\u8F7D\u5DE5\u5177\u3002");
          return hostAdapter.importHostModule("/scripts/utils.js");
        }
        const galleryHomeReadKeys = /* @__PURE__ */ new Set([
          "recentChatsSettings",
          "pinnedChats",
          "freesiaGallerySettings",
          "freesiaGalleryPinnedCharacters",
          "freesiaGalleryDetailPinnedChats"
        ]);
        const galleryHomeWriteKeys = /* @__PURE__ */ new Set([
          "freesiaGallerySettings",
          "freesiaGalleryPinnedCharacters",
          "freesiaGalleryDetailPinnedChats"
        ]);
        function requireGalleryHome() {
          assertActive();
          if (ownerId !== "gallery.home") throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u8BBF\u95EE Gallery Home \u5BBF\u4E3B\u80FD\u529B\u3002");
        }
        function galleryCharacterSnapshot(character) {
          if (!character || typeof character !== "object") return null;
          const source = character.data && typeof character.data === "object" ? character.data : null;
          const sourceExtensions = source?.extensions && typeof source.extensions === "object" ? source.extensions : character.extensions;
          const world = sourceExtensions && typeof sourceExtensions === "object" ? String(sourceExtensions.world || "") : "";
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
            tags: Array.isArray(tags) ? [...tags] : []
          } : null;
          return {
            avatar: String(character.avatar || ""),
            name: String(character.name || source?.name || ""),
            fav: character.fav,
            chat: String(character.chat || ""),
            description: typeof character.description === "string" ? character.description : typeof source?.description === "string" ? source.description : "",
            shallow: Boolean(character.shallow),
            spec: String(character.spec || source?.spec || ""),
            first_mes: typeof character.first_mes === "string" ? character.first_mes : typeof source?.first_mes === "string" ? source.first_mes : "",
            alternate_greetings: Array.isArray(alternates) ? [...alternates] : alternates,
            creator: String(character.creator || source?.creator || ""),
            tags: Array.isArray(tags) ? [...tags] : [],
            extensions: { world },
            data
          };
        }
        function createGalleryHomeContext() {
          requireGalleryHome();
          const context = typeof hostAdapter.getContext === "function" ? hostAdapter.getContext() : null;
          if (!context) return null;
          const account = context.accountStorage;
          const accountStorage = Object.freeze({
            getItem(key) {
              requireGalleryHome();
              const name = String(key || "");
              if (!galleryHomeReadKeys.has(name)) throw fail2("Gallery Home \u65E0\u6743\u8BFB\u53D6\u8D26\u53F7\u5B58\u50A8\u952E\uFF1A" + name);
              return typeof account?.getItem === "function" ? account.getItem.call(account, name) : null;
            },
            setItem(key, value) {
              requireGalleryHome();
              const name = String(key || "");
              if (!galleryHomeWriteKeys.has(name)) throw fail2("Gallery Home \u65E0\u6743\u5199\u5165\u8D26\u53F7\u5B58\u50A8\u952E\uFF1A" + name);
              if (typeof account?.setItem !== "function") throw fail2("\u5F53\u524D\u5BBF\u4E3B\u8D26\u53F7\u5B58\u50A8\u4E0D\u652F\u6301\u5199\u5165\u3002");
              return account.setItem.call(account, name, String(value));
            }
          });
          const popupTypes = context.POPUP_TYPE && typeof context.POPUP_TYPE === "object" ? Object.freeze({
            INPUT: context.POPUP_TYPE.INPUT,
            CONFIRM: context.POPUP_TYPE.CONFIRM
          }) : null;
          return Object.freeze({
            characters: Array.isArray(context.characters) ? context.characters.map(galleryCharacterSnapshot).filter(Boolean) : [],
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
              return typeof hostAdapter.getThumbnailUrl === "function" ? hostAdapter.getThumbnailUrl(String(type || ""), String(file || "")) : "";
            },
            getWorldInfoNames: () => {
              requireGalleryHome();
              if (typeof context.getWorldInfoNames !== "function") return [];
              const names = context.getWorldInfoNames();
              return Array.isArray(names) ? [...names] : [];
            },
            selectCharacterById: (index) => {
              requireGalleryHome();
              const value = Number(index);
              if (!Number.isInteger(value) || value < 0 || value >= (context.characters?.length || 0) || typeof context.selectCharacterById !== "function") throw fail2("Gallery Home \u89D2\u8272\u9009\u62E9\u76EE\u6807\u65E0\u6548\u3002");
              return context.selectCharacterById(value);
            },
            openCharacterChat: (name) => {
              requireGalleryHome();
              const value = String(name || "");
              if (!value || /[\\x00-\\x1f/\\\\]/.test(value) || value === "." || value === ".." || typeof context.openCharacterChat !== "function") throw fail2("Gallery Home \u804A\u5929\u6253\u5F00\u76EE\u6807\u65E0\u6548\u6216\u5BBF\u4E3B\u4E0D\u652F\u6301\u3002");
              return context.openCharacterChat(value);
            },
            unshallowCharacter: (index) => {
              requireGalleryHome();
              const value = Number(index);
              if (!Number.isInteger(value) || value < 0 || value >= (context.characters?.length || 0) || typeof context.unshallowCharacter !== "function") throw fail2("Gallery Home \u89D2\u8272\u8BE6\u60C5\u52A0\u8F7D\u76EE\u6807\u65E0\u6548\u3002");
              return context.unshallowCharacter(String(value));
            },
            getOneCharacter: (avatar) => {
              requireGalleryHome();
              const value = String(avatar || "");
              if (!value || typeof context.getOneCharacter !== "function") throw fail2("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u6309\u5934\u50CF\u52A0\u8F7D\u89D2\u8272\u8BE6\u60C5\u3002");
              return context.getOneCharacter(value);
            },
            callGenericPopup: (...args) => {
              requireGalleryHome();
              if (!popupTypes || ![popupTypes.INPUT, popupTypes.CONFIRM].includes(args[1]) || typeof context.callGenericPopup !== "function") throw fail2("Gallery Home \u53EA\u80FD\u4F7F\u7528\u539F\u751F\u8F93\u5165\u548C\u786E\u8BA4\u5F39\u7A97\u3002");
              return context.callGenericPopup(...args);
            },
            POPUP_TYPE: popupTypes,
            setCharacterChatPointer: (avatar, chatName) => {
              requireGalleryHome();
              const target = String(avatar || "");
              const character = context.characters?.find((item) => item?.avatar === target);
              if (!character) throw fail2("\u66F4\u65B0\u5F53\u524D\u804A\u5929\u6307\u9488\u65F6\u89D2\u8272\u5DF2\u4E0D\u5B58\u5728\u3002");
              character.chat = String(chatName || "");
              return true;
            },
            updateCharacterDescription: (avatar, value, isV2Card) => {
              requireGalleryHome();
              const target = String(avatar || "");
              const character = context.characters?.find((item) => item?.avatar === target);
              if (!character) throw fail2("\u4FDD\u5B58\u89D2\u8272\u63CF\u8FF0\u65F6\u89D2\u8272\u5DF2\u4E0D\u5B58\u5728\u3002");
              const description = String(value ?? "");
              if (isV2Card) {
                character.data = {
                  ...character.data && typeof character.data === "object" ? character.data : {},
                  description
                };
              }
              character.description = description;
              return true;
            }
          });
        }
        function fetchGalleryHome(path, init = {}) {
          requireGalleryHome();
          const target = String(path || "");
          const allowed = /* @__PURE__ */ new Set([
            "/api/chats/recent",
            "/api/characters/chats",
            "/api/chats/search",
            "/api/characters/merge-attributes",
            "/api/chats/rename",
            "/api/chats/delete"
          ]);
          if (!allowed.has(target) || String(init.method || "GET").toUpperCase() !== "POST") {
            throw fail2("Gallery Home \u8BF7\u6C42\u76EE\u6807\u4E0D\u5728\u5141\u8BB8\u8303\u56F4\u5185\uFF1A" + target);
          }
          const headers = init.headers;
          if (!headers || typeof headers !== "object") throw fail2("Gallery Home \u8BF7\u6C42\u7F3A\u5C11\u9152\u9986\u539F\u751F\u8BF7\u6C42\u51ED\u8BC1\u3002");
          return hostAdapter.fetch(target, { ...init, method: "POST", signal: init.signal || signal });
        }
        function emitGalleryHomeEvent(name, data) {
          requireGalleryHome();
          const key = String(name || "");
          if (!["CHAT_RENAMED", "CHAT_DELETED"].includes(key) || typeof hostAdapter.emitEvent !== "function") throw fail2("Gallery Home \u4E0D\u5141\u8BB8\u53D1\u5E03\u8BE5\u5BBF\u4E3B\u4E8B\u4EF6\uFF1A" + key);
          return hostAdapter.emitEvent(key, data);
        }
        function importGalleryHomeHostModule(path) {
          requireGalleryHome();
          if (String(path || "") !== "/scripts/world-info.js" || typeof hostAdapter.importHostModule !== "function") throw fail2("Gallery Home \u53EA\u80FD\u5BFC\u5165\u5DF2\u767B\u8BB0\u7684\u4E16\u754C\u4E66\u7F16\u8F91\u6A21\u5757\u3002");
          return hostAdapter.importHostModule("/scripts/world-info.js");
        }
        function promptGalleryHome(message, defaultValue = "") {
          requireGalleryHome();
          if (typeof rawWindow.prompt !== "function") return null;
          return rawWindow.prompt(String(message || ""), String(defaultValue ?? ""));
        }
        function reloadAfterOrganizerContentWrite(delay = 1800) {
          requireOrganizerContent();
          const milliseconds = Math.max(0, Math.min(5e3, Number(delay) || 0));
          if (typeof rawWindow.location?.reload !== "function") throw fail2("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u5199\u5165\u540E\u7684\u9875\u9762\u5237\u65B0\u3002");
          return rawWindow.setTimeout(() => {
            try {
              rawWindow.location.reload();
            } catch (error) {
              methods.notify("error", error?.message || error, "\u6574\u7406\u4FA0\u5185\u5BB9\u5DE5\u5177");
            }
          }, milliseconds);
        }
        function createNavigationContext() {
          assertActive();
          if (ownerId !== "navigation" && ownerId !== "information-station") {
            throw fail2("\u6B64\u6A21\u5757\u672A\u83B7\u51C6\u8BFB\u53D6\u5BFC\u822A\u6240\u9700\u7684\u6700\u5C0F Tavern \u4E0A\u4E0B\u6587\u3002");
          }
          const context = typeof hostAdapter.getContext === "function" ? hostAdapter.getContext() : null;
          if (!context) return null;
          const normalizeRegexRules = (scripts) => Array.isArray(scripts) ? Object.freeze(scripts.map((rule) => Object.freeze({
            id: String(rule?.id || rule?.scriptName || ""),
            scriptName: String(rule?.scriptName || "")
          })).filter((rule) => rule.scriptName)) : Object.freeze([]);
          const characters = Array.isArray(context.characters) ? context.characters.map((character) => {
            const world = String(character?.data?.extensions?.world || "").trim();
            const regexScripts = normalizeRegexRules(character?.data?.extensions?.regex_scripts);
            const tags = Array.isArray(character?.tags) ? character.tags : Array.isArray(character?.data?.tags) ? character.data.tags : [];
            return Object.freeze({
              avatar: String(character?.avatar || ""),
              name: String(character?.name || ""),
              tags: Object.freeze(tags.map((tag) => typeof tag === "string" ? tag : String(tag?.name || "")).map((tag) => tag.trim()).filter(Boolean)),
              data: Object.freeze({ extensions: Object.freeze({ world, regex_scripts: regexScripts }) })
            });
          }) : [];
          const extensionSettings = context.extensionSettings || context.extension_settings || {};
          const globalRegex = normalizeRegexRules(extensionSettings.regex);
          const groups = Array.isArray(context.groups) ? context.groups.map((group) => Object.freeze({
            id: group?.id == null ? "" : String(group.id),
            name: String(group?.name || ""),
            avatar: String(group?.avatar || ""),
            avatar_url: String(group?.avatar_url || "")
          })) : [];
          const power = context.powerUserSettings || {};
          const personas = Object.fromEntries(Object.entries(power.personas || {}).map(([key, value]) => [
            String(key),
            String(value || "")
          ]));
          const personaDescriptions = Object.fromEntries(Object.entries(power.persona_descriptions || {}).map(([key, value]) => [
            String(key),
            Object.freeze({
              title: String(value?.title || ""),
              description: String(value?.description || "")
            })
          ]));
          return Object.freeze({
            name1: String(context.name1 || ""),
            characterId: context.characterId,
            groupId: context.groupId ?? null,
            characters: Object.freeze(characters),
            groups: Object.freeze(groups),
            regex: Object.freeze({ global: globalRegex }),
            powerUserSettings: Object.freeze({
              theme: String(power.theme || ""),
              reasoning: Object.freeze({ name: String(power.reasoning?.name || "") }),
              personas: Object.freeze(personas),
              persona_descriptions: Object.freeze(personaDescriptions)
            })
          });
        }
        function subscribeNavigationEvents(listener) {
          assertActive();
          if (ownerId !== "navigation" && ownerId !== "information-station") {
            throw fail2("\u6B64\u6A21\u5757\u672A\u83B7\u51C6\u8BA2\u9605\u5BFC\u822A\u4E0A\u4E0B\u6587\u4E8B\u4EF6\u3002");
          }
          if (typeof listener !== "function") throw fail2("\u5BFC\u822A\u4E8B\u4EF6\u8BA2\u9605\u5FC5\u987B\u63D0\u4F9B\u56DE\u8C03\u3002");
          const context = typeof hostAdapter.getContext === "function" ? hostAdapter.getContext() : null;
          const source = context?.eventSource;
          const types = context?.eventTypes || context?.event_types || {};
          const remove = source?.removeListener || source?.off;
          if (!source || typeof source.on !== "function" || typeof remove !== "function") return () => false;
          const subscribed = [];
          for (const key of ["CHAT_CHANGED", "CHAT_LOADED", "GROUP_CHAT_CHANGED"]) {
            const type = types[key];
            if (typeof type !== "string" || !type) continue;
            source.on(type, listener);
            subscribed.push(type);
          }
          let active = true;
          const unsubscribe = () => {
            if (!active) return false;
            active = false;
            for (const type of subscribed) {
              try {
                remove.call(source, type, listener);
              } catch {
              }
            }
            return true;
          };
          signal.addEventListener("abort", unsubscribe, { once: true });
          return unsubscribe;
        }
        const view = {
          hostDocument: hostAdapter.hostDocument,
          hostWindow: hostWindow2,
          getNavigationContext() {
            return createNavigationContext();
          },
          subscribeNavigationEvents(listener) {
            return subscribeNavigationEvents(listener);
          },
          getTavernContext() {
            assertActive();
            if (ownerId !== "session.companion") throw fail2("\u6B64\u6A21\u5757\u672A\u83B7\u51C6\u8BBF\u95EE\u53D7\u9650 Tavern \u4E0A\u4E0B\u6587\u3002");
            const context = typeof hostAdapter.getContext === "function" ? hostAdapter.getContext() : null;
            if (!context) return null;
            const view2 = {};
            Object.defineProperties(view2, {
              groupId: { enumerable: true, get: () => context.groupId },
              characterId: { enumerable: true, get: () => context.characterId },
              characters: { enumerable: true, get: () => context.characters },
              chatCompletionSettings: { enumerable: true, get: () => context.chatCompletionSettings },
              getPresetManager: {
                enumerable: true,
                value(name) {
                  if (String(name || "") !== "openai" || typeof context.getPresetManager !== "function") return null;
                  const manager = context.getPresetManager("openai");
                  if (!manager) return null;
                  return Object.freeze({
                    getSelectedPresetName: typeof manager.getSelectedPresetName === "function" ? (...args) => manager.getSelectedPresetName(...args) : void 0
                  });
                }
              },
              saveSettingsDebounced: {
                enumerable: true,
                value: (...args) => typeof context.saveSettingsDebounced === "function" ? context.saveSettingsDebounced.apply(context, args) : false
              }
            });
            return Object.freeze(view2);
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
            if (!legacySessionStorageKeys[ownerId]?.has(String(key || ""))) throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u8BFB\u53D6\u8BE5\u4F1A\u8BDD\u5B58\u50A8\u952E\u3002");
            return rawWindow.sessionStorage?.getItem(String(key)) ?? null;
          },
          setLegacySessionStorageItem(key, value) {
            assertActive();
            if (!legacySessionStorageKeys[ownerId]?.has(String(key || ""))) throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u5199\u5165\u8BE5\u4F1A\u8BDD\u5B58\u50A8\u952E\u3002");
            if (!rawWindow.sessionStorage || typeof rawWindow.sessionStorage.setItem !== "function") throw fail2("\u5BBF\u4E3B\u4F1A\u8BDD\u5B58\u50A8\u4E0D\u53EF\u7528\u3002");
            rawWindow.sessionStorage.setItem(String(key), String(value));
            return true;
          },
          removeLegacySessionStorageItem(key) {
            assertActive();
            if (!legacySessionStorageKeys[ownerId]?.has(String(key || ""))) throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u5220\u9664\u8BE5\u4F1A\u8BDD\u5B58\u50A8\u952E\u3002");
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
            if (!legacyStorageKeys[ownerId]?.has(String(key || ""))) {
              throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u8BFB\u53D6\u8BE5\u65E7\u7248\u5B58\u50A8\u952E\u3002");
            }
            return rawWindow.localStorage?.getItem(String(key)) ?? null;
          },
          setLegacyStorageItem(key, value) {
            assertActive();
            if (!legacyStorageKeys[ownerId]?.has(String(key || ""))) {
              throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u5199\u5165\u8BE5\u65E7\u7248\u5B58\u50A8\u952E\u3002");
            }
            if (!rawWindow.localStorage || typeof rawWindow.localStorage.setItem !== "function") {
              throw fail2("\u5BBF\u4E3B\u672C\u5730\u5B58\u50A8\u4E0D\u53EF\u7528\u3002");
            }
            rawWindow.localStorage.setItem(String(key), String(value));
            return true;
          },
          getLegacyAssetStore() {
            assertActive();
            if (ownerId !== "session.mask") throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u8BBF\u95EE\u4F2A\u88C5\u4FA0\u5934\u50CF\u8D44\u6E90\u5E93\u3002");
            return legacyAssetStore;
          },
          getRuntimeFlag(key) {
            assertActive();
            if (!runtimeFlagKeys[ownerId]?.has(String(key || ""))) {
              throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u8BFB\u53D6\u8BE5\u5BBF\u4E3B\u8FD0\u884C\u6807\u8BB0\u3002");
            }
            return rawWindow[String(key)] ?? null;
          },
          setRuntimeFlag(key, value) {
            assertActive();
            if (!runtimeFlagKeys[ownerId]?.has(String(key || ""))) {
              throw fail2("\u6B64\u6A21\u5757\u65E0\u6743\u5199\u5165\u8BE5\u5BBF\u4E3B\u8FD0\u884C\u6807\u8BB0\u3002");
            }
            rawWindow[String(key)] = value;
            return true;
          },
          destroy() {
            if (destroyed) return false;
            destroyed = true;
            closeLegacyAssetDb();
            signal.removeEventListener("abort", onAbort);
            return true;
          }
        };
        for (const [name, invoke] of Object.entries(methods)) {
          Object.defineProperty(view, name, {
            enumerable: true,
            configurable: false,
            writable: false,
            value: (...args) => {
              assertActive();
              return invoke(...args);
            }
          });
        }
        signal.addEventListener("abort", onAbort, { once: true });
        return Object.freeze(view);
      }
    });
  }

  // runtime/core/native-navigation.js
  var PANEL_TARGETS = Object.freeze({
    preset: "#left-nav-panel.drawer-content",
    api: "#rm_api_block",
    reasoning: "#AdvancedFormatting, #advanced_formatting",
    worldInfo: "#WorldInfo",
    theme: "#user-settings-block",
    character: "#right-nav-panel",
    persona: "#PersonaManagement",
    extensions: "#extensions_settings"
  });
  function fail3(message) {
    return new Error("[TLE Native Navigation] " + message);
  }
  function createNativeNavigationService(options = {}) {
    const hostAdapter = options.hostAdapter || null;
    const hostWindow2 = options.hostWindow || hostAdapter?.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostAdapter?.hostDocument || null;
    let destroyed = false;
    function assertAlive() {
      if (destroyed) throw fail3("Service \u5DF2\u9500\u6BC1\u3002");
    }
    function requireHost() {
      assertAlive();
      if (!hostAdapter || !hostWindow2 || !hostDocument2) {
        const error = fail3("\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684 ST/TT \u539F\u751F DOM \u9002\u914D\u5668\u3002");
        error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
        error.capability = "navigation:native-panel";
        throw error;
      }
    }
    function findPanel(id) {
      const selector = PANEL_TARGETS[id];
      if (!selector) return null;
      const target = hostDocument2.querySelector(selector);
      const drawer = target?.closest(".drawer");
      const toggle = drawer?.querySelector(":scope > .drawer-toggle");
      const panel = drawer?.querySelector(":scope > .drawer-content");
      if (!target || !drawer || !toggle || !panel) return null;
      return { target, drawer, toggle, panel };
    }
    function isAvailable(id) {
      requireHost();
      if (id === "characterWorldBook") {
        return Boolean(findPanel("worldInfo") || findPanel("character"));
      }
      return Boolean(findPanel(String(id || "")));
    }
    function openPanel(id, { signal } = {}) {
      requireHost();
      const key = String(id || "");
      if (key === "characterWorldBook") return openCharacterWorldBook({ signal });
      const found = findPanel(key);
      if (!found) return Object.freeze({
        available: false,
        opened: false,
        id: key,
        reason: "\u539F\u751F\u9762\u677F\u6216 drawer-toggle \u4E0D\u5B58\u5728\uFF1B\u6CA1\u6709\u521B\u5EFA\u66FF\u4EE3\u9762\u677F\u3002"
      });
      if (signal?.aborted) return Object.freeze({
        available: true,
        opened: false,
        id: key,
        reason: "\u6A21\u5757\u64CD\u4F5C\u5DF2\u53D6\u6D88\u3002"
      });
      const wasOpen = found.panel.classList.contains("openDrawer");
      if (!wasOpen) found.toggle.click();
      return Object.freeze({
        available: true,
        opened: !wasOpen,
        id: key,
        reason: null
      });
    }
    function nextFrame(signal) {
      return new Promise((resolve) => {
        if (signal?.aborted) {
          resolve(false);
          return;
        }
        let settled = false;
        let timer = 0;
        let frame = 0;
        const finish = (value) => {
          if (settled) return;
          settled = true;
          if (timer) hostWindow2.clearTimeout(timer);
          if (frame && typeof hostWindow2.cancelAnimationFrame === "function") hostWindow2.cancelAnimationFrame(frame);
          signal?.removeEventListener("abort", onAbort);
          resolve(value);
        };
        const onAbort = () => finish(false);
        signal?.addEventListener("abort", onAbort, { once: true });
        if (typeof hostWindow2.requestAnimationFrame === "function") {
          frame = hostWindow2.requestAnimationFrame(() => finish(true));
        } else {
          timer = hostWindow2.setTimeout(() => finish(true), 16);
        }
      });
    }
    function getCharacterWorldBookInfo() {
      requireHost();
      const context = hostAdapter.getContext();
      if (!context) return Object.freeze({ available: false, worldName: "", reason: "\u65E0\u6CD5\u8BFB\u53D6\u5F53\u524D\u9152\u9986\u804A\u5929\u4E0A\u4E0B\u6587\u3002" });
      if (context.groupId != null) return Object.freeze({
        available: false,
        worldName: "",
        reason: "\u5F53\u524D\u4E3A\u7FA4\u804A\uFF0C\u65E0\u6CD5\u786E\u5B9A\u5355\u4E2A\u89D2\u8272\u7ED1\u5B9A\u7684\u4E16\u754C\u4E66\u3002"
      });
      const characterId = context.characterId;
      const character = characterId !== void 0 && characterId !== null ? context.characters?.[characterId] : null;
      const worldName = String(character?.data?.extensions?.world || "").trim();
      if (!worldName) return Object.freeze({
        available: false,
        worldName: "",
        reason: "\u5F53\u524D\u89D2\u8272\u6CA1\u6709\u7ED1\u5B9A\u4E16\u754C\u4E66\u3002"
      });
      return Object.freeze({ available: true, worldName, reason: null });
    }
    async function openCharacterWorldBook({ signal } = {}) {
      requireHost();
      const context = hostAdapter.getContext();
      if (!context || context.groupId != null) {
        return Object.freeze({ available: false, opened: false, id: "characterWorldBook", reason: "\u5F53\u524D\u6CA1\u6709\u5355\u89D2\u8272\u4F1A\u8BDD\u3002" });
      }
      const characterId = context.characterId;
      const character = characterId !== void 0 && characterId !== null ? context.characters?.[characterId] : null;
      const worldName = String(character?.data?.extensions?.world || "").trim();
      if (!worldName) {
        const result = openPanel("character", { signal });
        return Object.freeze({ ...result, id: "characterWorldBook", targetId: "character" });
      }
      const opened = openPanel("worldInfo", { signal });
      if (!opened.available || signal?.aborted) return Object.freeze({
        available: opened.available,
        opened: opened.opened,
        id: "characterWorldBook",
        reason: opened.reason
      });
      await nextFrame(signal);
      if (signal?.aborted) return Object.freeze({
        available: true,
        opened: opened.opened,
        id: "characterWorldBook",
        reason: "\u6A21\u5757\u64CD\u4F5C\u5DF2\u53D6\u6D88\u3002"
      });
      await nextFrame(signal);
      if (signal?.aborted) return Object.freeze({
        available: true,
        opened: opened.opened,
        id: "characterWorldBook",
        reason: "\u6A21\u5757\u64CD\u4F5C\u5DF2\u53D6\u6D88\u3002"
      });
      const select = hostDocument2.querySelector("#WorldInfo #world_editor_select, #world_editor_select");
      if (!select) return Object.freeze({
        available: false,
        opened: opened.opened,
        id: "characterWorldBook",
        reason: "\u539F\u751F\u4E16\u754C\u4E66\u7F16\u8F91\u5668\u9009\u62E9\u5668\u672A\u6302\u8F7D\u3002"
      });
      const option = [...select.options].find((item) => String(item.textContent || "").trim() === worldName);
      if (!option) return Object.freeze({
        available: false,
        opened: opened.opened,
        id: "characterWorldBook",
        reason: "\u5F53\u524D\u89D2\u8272\u7ED1\u5B9A\u7684\u4E16\u754C\u4E66\u4E0D\u5728\u539F\u751F\u7F16\u8F91\u5668\u5217\u8868\u4E2D\u3002"
      });
      const jquery = hostWindow2.jQuery || hostWindow2.$;
      if (typeof jquery !== "function") return Object.freeze({
        available: false,
        opened: opened.opened,
        id: "characterWorldBook",
        reason: "\u539F\u751F\u4E16\u754C\u4E66\u7F16\u8F91\u4E8B\u4EF6\u4E0D\u53EF\u7528\uFF1AjQuery \u672A\u5C31\u7EEA\u3002"
      });
      const currentContext = hostAdapter.getContext();
      if (currentContext.groupId != null || String(currentContext.characters?.[currentContext.characterId]?.data?.extensions?.world || "").trim() !== worldName) {
        return Object.freeze({
          available: false,
          opened: opened.opened,
          id: "characterWorldBook",
          reason: "\u89D2\u8272\u5DF2\u5207\u6362\uFF0C\u5DF2\u53D6\u6D88\u6253\u5F00\u65E7\u89D2\u8272\u4E16\u754C\u4E66\u3002"
        });
      }
      jquery(select).val(option.value).trigger("change");
      return Object.freeze({ available: true, opened: opened.opened, id: "characterWorldBook", reason: null });
    }
    return Object.freeze({
      createModuleView({ id, signal } = {}) {
        assertAlive();
        const ownerId = String(id || "").trim();
        if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail3("\u65E0\u6548\u6A21\u5757 ID\u3002");
        if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function" || signal.aborted) {
          throw fail3("\u5FC5\u987B\u7ED1\u5B9A\u6709\u6548\u7684\u6A21\u5757 AbortSignal\u3002");
        }
        let viewDestroyed = false;
        const onAbort = () => {
          viewDestroyed = true;
        };
        const assertActive = () => {
          if (destroyed || viewDestroyed || signal.aborted) throw fail3("\u6A21\u5757\u670D\u52A1\u5F15\u7528\u5DF2\u5931\u6548\uFF1A" + ownerId);
        };
        const view = Object.freeze({
          isAvailable(id2) {
            assertActive();
            return isAvailable(id2);
          },
          openPanel(id2) {
            assertActive();
            return openPanel(id2, { signal });
          },
          openCharacterWorldBook() {
            assertActive();
            return openCharacterWorldBook({ signal });
          },
          getCharacterWorldBookInfo() {
            assertActive();
            return getCharacterWorldBookInfo();
          },
          destroy() {
            if (viewDestroyed) return false;
            viewDestroyed = true;
            signal.removeEventListener("abort", onAbort);
            return true;
          }
        });
        signal.addEventListener("abort", onAbort, { once: true });
        return view;
      },
      isAvailable,
      openPanel,
      openCharacterWorldBook,
      getCharacterWorldBookInfo,
      destroy() {
        if (destroyed) return false;
        destroyed = true;
        return true;
      }
    });
  }

  // runtime/core/resource-catalog.js
  var QUICK_GROUP_KEY = "tle.quickGroups.v2";
  var QUICK_GROUP_LEGACY_KEY = "tle.quickGroups.v1";
  var REASONING_CACHE_KEY = "tle.sidebarInfo.reasoningFormat.v1";
  var CATALOG_MODULES = Object.freeze([
    Object.freeze({ id: "preset", title: "\u5F53\u524D\u9884\u8BBE", jump: true }),
    Object.freeze({ id: "api", title: "API \u8FDE\u63A5\u4E0E\u6A21\u578B", jump: true }),
    Object.freeze({ id: "reasoning", title: "\u5F53\u524D\u63A8\u7406\u683C\u5F0F", jump: true }),
    Object.freeze({ id: "worldInfo", title: "\u5168\u5C40\u4E16\u754C\u4E66", jump: true }),
    Object.freeze({ id: "theme", title: "\u5F53\u524D UI \u4E3B\u9898", jump: true }),
    Object.freeze({ id: "character", title: "\u5F53\u524D\u89D2\u8272", jump: true }),
    Object.freeze({ id: "persona", title: "\u5F53\u524DUser\u8EAB\u4EFD", jump: true })
  ]);
  var GROUP_MODULES = Object.freeze([
    ...CATALOG_MODULES,
    Object.freeze({ id: "backgrounds", title: "\u80CC\u666F\u56FE\u7247" })
  ]);
  var NATIVE_SELECTS = /* @__PURE__ */ new Set([
    "settings_preset_openai",
    "connection_profiles",
    "world_info",
    "themes",
    "reasoning_select"
  ]);
  function fail4(message) {
    return new Error("[TLE Resource Catalog] " + message);
  }
  function cleanGroupList(value) {
    return Array.isArray(value) ? value.filter((group) => group && typeof group.id === "string" && typeof group.name === "string").map((group) => ({
      id: group.id,
      name: group.name,
      keyword: typeof group.keyword === "string" ? group.keyword : "",
      icon: typeof group.icon === "string" ? group.icon.trim() : "",
      collapsed: group.collapsed === true
    })) : [];
  }
  function emptyGroups() {
    const groupsByModule = /* @__PURE__ */ Object.create(null);
    const assignments = /* @__PURE__ */ Object.create(null);
    for (const item of GROUP_MODULES) {
      groupsByModule[item.id] = [];
      assignments[item.id] = /* @__PURE__ */ Object.create(null);
    }
    return { schema: 2, groupsByModule, assignments, migrationRequired: false };
  }
  function normalizeGroups(raw) {
    const result = emptyGroups();
    if (!raw || raw.schema !== 2 || !raw.groupsByModule || typeof raw.groupsByModule !== "object") return result;
    for (const item of GROUP_MODULES) {
      const groups = cleanGroupList(raw.groupsByModule[item.id]);
      const ids = /* @__PURE__ */ new Set();
      const names = /* @__PURE__ */ new Set();
      for (const group of groups) {
        const name = group.name.trim().toLocaleLowerCase();
        if (!group.id || !group.name.trim() || ids.has(group.id) || names.has(name)) {
          throw fail4("\u300C" + item.title + "\u300D\u5B58\u5728\u91CD\u590D\u6216\u7A7A\u767D\u7684\u5206\u7EC4\u540D\u79F0 / ID\u3002");
        }
        group.name = group.name.trim();
        ids.add(group.id);
        names.add(name);
      }
      result.groupsByModule[item.id] = groups;
      const rawMap = raw.assignments?.[item.id];
      if (rawMap && typeof rawMap === "object" && !Array.isArray(rawMap)) {
        for (const [key, groupId] of Object.entries(rawMap)) {
          if (typeof key === "string" && ids.has(groupId)) result.assignments[item.id][key] = groupId;
        }
      }
    }
    return result;
  }
  function createResourceCatalogService(options = {}) {
    const hostAdapter = options.hostAdapter || null;
    const hostWindow2 = options.hostWindow || hostAdapter?.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostAdapter?.hostDocument || null;
    const nativeNavigation = options.nativeNavigation || null;
    let destroyed = false;
    let worldInfoCatalogMeta = Object.freeze({ totalCharacters: 0, unloadedCount: 0, unloadedIndices: [] });
    let reasoningQueue = Promise.resolve();
    function assertAlive() {
      if (destroyed) throw fail4("Service \u5DF2\u9500\u6BC1\u3002");
    }
    function assertSignal4(signal) {
      assertAlive();
      if (signal?.aborted) throw fail4("\u6A21\u5757\u64CD\u4F5C\u5DF2\u53D6\u6D88\u3002");
    }
    function requireHost() {
      assertAlive();
      if (!hostAdapter || !hostWindow2 || !hostDocument2) {
        const error = fail4("\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684 ST/TT Host Adapter\u3002");
        error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
        error.capability = "resource-catalog";
        throw error;
      }
    }
    function context() {
      requireHost();
      return hostAdapter.getContext();
    }
    function quickSelect(id) {
      if (!NATIVE_SELECTS.has(id) && !/model/i.test(String(id || ""))) return null;
      const select = hostDocument2.getElementById(id);
      if (!select || select.tagName !== "SELECT") return null;
      if (/model/i.test(id) && !hostDocument2.querySelector("#rm_api_block")?.contains(select)) return null;
      return select;
    }
    function quickSelectItems(id, section = "") {
      const select = quickSelect(id);
      if (!select) return [];
      return [...select.options].filter((option) => !option.hidden).map((option) => ({
        key: JSON.stringify([id, option.value]),
        value: option.value,
        selectId: id,
        label: option.textContent.trim() || "\uFF08\u672A\u9009\u62E9\uFF09",
        section: section || option.parentElement?.label || "",
        selected: option.selected,
        disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
        multiple: select.multiple
      }));
    }
    function quickModelSelects() {
      const root = hostDocument2.querySelector("#rm_api_block");
      if (!root) return [];
      return [...root.querySelectorAll("select[id]")].filter((select) => {
        if (!/model/i.test(select.id)) return false;
        for (let node = select; node && node !== root; node = node.parentElement) {
          if (node.hidden || hostWindow2.getComputedStyle(node).display === "none") return false;
        }
        return true;
      });
    }
    function currentReasoningName() {
      try {
        const power = context().powerUserSettings || hostAdapter.getPowerUserSettings?.();
        return typeof power?.reasoning?.name === "string" ? power.reasoning.name.trim() : "";
      } catch {
        return "";
      }
    }
    function rememberReasoningFormat(value) {
      const normalized = String(value || "").trim();
      if (!normalized) return "";
      try {
        hostWindow2.localStorage.setItem(REASONING_CACHE_KEY, normalized);
      } catch {
      }
      return normalized;
    }
    function readReasoningFormat() {
      const select = quickSelect("reasoning_select");
      const current = select?.selectedOptions?.[0]?.textContent?.trim() || select?.value?.trim() || "";
      if (current) return current;
      const active = currentReasoningName();
      if (active) return active;
      try {
        return String(hostWindow2.localStorage.getItem(REASONING_CACHE_KEY) || "").trim();
      } catch {
        return "";
      }
    }
    function quickThemeItems() {
      const select = quickSelect("themes");
      if (!select) return [];
      const active = String(hostAdapter.getActiveTheme?.() || "").trim();
      const hasActive = [...select.options].some((option) => option.value === active);
      return [...select.options].filter((option) => Boolean(option.value)).map((option) => ({
        key: JSON.stringify(["themes", option.value]),
        value: option.value,
        selectId: "themes",
        label: option.textContent.trim() || option.value,
        section: "",
        selected: hasActive ? option.value === active : option.selected,
        disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
        multiple: false
      }));
    }
    function quickReasoningItems() {
      const select = quickSelect("reasoning_select");
      if (!select) return [];
      const active = currentReasoningName();
      return [...select.options].filter((option) => Boolean(option.value)).map((option) => ({
        key: JSON.stringify(["reasoning_select", option.value]),
        value: option.value,
        selectId: "reasoning_select",
        label: option.textContent.trim() || option.value,
        section: "",
        selected: active ? option.value === active || option.textContent.trim() === active : option.selected,
        disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
        multiple: false
      }));
    }
    function quickWorldInfoSelectItems() {
      return quickSelectItems("world_info").map((item) => ({
        ...item,
        legacyKey: item.key,
        key: JSON.stringify(["world_info", item.label]),
        resourceName: item.label,
        selectValue: item.value
      }));
    }
    function quickThumbnailUrl(type, file, hostContext) {
      try {
        return hostAdapter.getThumbnailUrl?.(type, file, hostContext) || "";
      } catch {
        return "";
      }
    }
    async function waitForSelect(id, signal, timeoutMs = 1200) {
      assertSignal4(signal);
      if (quickSelect(id)) return true;
      const MutationObserverCtor = hostWindow2.MutationObserver;
      if (typeof MutationObserverCtor !== "function") return false;
      return await new Promise((resolve) => {
        let settled = false;
        let timer = 0;
        const observer = new MutationObserverCtor(() => {
          if (quickSelect(id)) finish(true);
        });
        const finish = (value) => {
          if (settled) return;
          settled = true;
          observer.disconnect();
          if (timer) hostWindow2.clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
          resolve(value);
        };
        const onAbort = () => finish(false);
        observer.observe(hostDocument2.body || hostDocument2.documentElement, { childList: true, subtree: true });
        signal?.addEventListener("abort", onAbort, { once: true });
        timer = hostWindow2.setTimeout(() => finish(Boolean(quickSelect(id))), timeoutMs);
      });
    }
    async function withReasoningControl(action, signal) {
      const task = reasoningQueue.then(async () => {
        assertSignal4(signal);
        let select = quickSelect("reasoning_select");
        let disclosure = null;
        let wasOpen = true;
        try {
          if (!select && nativeNavigation?.openPanel) {
            nativeNavigation.openPanel("reasoning", { signal });
            const panel = hostDocument2.querySelector("#AdvancedFormatting, #advanced_formatting");
            disclosure = [...panel?.querySelectorAll("details") || []].find((item) => {
              const summary = item.querySelector(":scope > summary");
              return /reasoning\\s*format|推理.{0,8}格式/i.test(
                (summary?.getAttribute("data-i18n") || "") + " " + (summary?.textContent || "")
              );
            });
            wasOpen = disclosure?.open === true;
            if (disclosure && !wasOpen) disclosure.open = true;
            await waitForSelect("reasoning_select", signal, 2500);
          }
          assertSignal4(signal);
          select = quickSelect("reasoning_select");
          if (!select) return null;
          const result = await action(select);
          assertSignal4(signal);
          return result;
        } finally {
          if (disclosure && !wasOpen) disclosure.open = false;
        }
      });
      reasoningQueue = task.catch(() => {
      });
      return await task;
    }
    function buildWorldInfoCatalog(worldNames, hostContext, worldInfo, selectedWorldInfo, worldInfoSelect) {
      const names = [...new Set((Array.isArray(worldNames) ? worldNames : []).map((value) => String(value || "").trim()).filter(Boolean))];
      const options2 = worldInfoSelect ? [...worldInfoSelect.options] : [];
      const optionValues = new Map(options2.map((option) => [String(option.textContent || "").trim(), String(option.value)]));
      const globalNames = new Set([
        ...Array.isArray(selectedWorldInfo) ? selectedWorldInfo : [],
        ...Array.isArray(worldInfo?.globalSelect) ? worldInfo.globalSelect : []
      ].map((value) => String(value || "").trim()).filter(Boolean));
      const characters = Array.isArray(hostContext?.characters) ? hostContext.characters : [];
      const currentByFilename = /* @__PURE__ */ new Map();
      const primaryByBook = new Map(names.map((name) => [name, /* @__PURE__ */ new Set()]));
      const extraByBook = new Map(names.map((name) => [name, /* @__PURE__ */ new Set()]));
      const orphanByBook = new Map(names.map((name) => [name, /* @__PURE__ */ new Set()]));
      const unloadedIndices = [];
      for (const [index, character] of characters.entries()) {
        const avatar = String(character?.avatar || "").trim();
        const filename = avatar.replace(/\.[^/.]+$/, "");
        if (filename) currentByFilename.set(filename, character);
        if (character?.shallow === true) {
          unloadedIndices.push(index);
          continue;
        }
        const primary = String(character?.data?.extensions?.world || character?.json_data?.extensions?.world || "").trim();
        if (primary && primaryByBook.has(primary)) {
          primaryByBook.get(primary).add(String(character?.name || avatar || filename).trim());
        }
      }
      for (const record of Array.isArray(worldInfo?.charLore) ? worldInfo.charLore : []) {
        const ownerName = String(record?.name || "").trim();
        if (!ownerName) continue;
        const currentOwner = currentByFilename.get(ownerName);
        for (const rawBook of Array.isArray(record?.extraBooks) ? record.extraBooks : []) {
          const bookName = String(rawBook || "").trim();
          if (!extraByBook.has(bookName)) continue;
          (currentOwner ? extraByBook : orphanByBook).get(bookName).add(
            currentOwner ? String(currentOwner.name || currentOwner.avatar || ownerName).trim() : ownerName
          );
        }
      }
      const entries = names.map((name, index) => {
        const primary = [...primaryByBook.get(name) || []];
        const extra = [...extraByBook.get(name) || []];
        const orphan = [...orphanByBook.get(name) || []];
        const global = globalNames.has(name);
        const bound = primary.length > 0 || extra.length > 0;
        let statusLabel = "\u672A\u7ED1\u5B9A";
        let statusTone = "neutral";
        if (orphan.length && !bound && unloadedIndices.length === 0) {
          statusLabel = "\u7591\u4F3C\u5B64\u513F";
          statusTone = "orphan";
        } else if (orphan.length && bound) {
          statusLabel = "\u542B\u9057\u7559\u5173\u8054";
          statusTone = "warning";
        } else if (unloadedIndices.length) {
          statusLabel = bound ? "\u5DF2\u7ED1\u5B9A \xB7 \u90E8\u5206\u626B\u63CF" : "\u5F85\u6838\u5BF9";
          statusTone = "pending";
        } else if (bound) {
          statusLabel = "\u5DF2\u7ED1\u5B9A";
          statusTone = "linked";
        }
        const details = [];
        if (global) details.push("\u5168\u5C40\u542F\u7528");
        if (primary.length) details.push("\u4E3B\u8981\u7ED1\u5B9A\uFF1A" + primary.join("\u3001"));
        if (extra.length) details.push("\u989D\u5916\u7ED1\u5B9A\uFF1A" + extra.join("\u3001"));
        if (orphan.length) details.push("\u9057\u7559\u89D2\u8272\u7ED1\u5B9A\uFF1A" + orphan.join("\u3001"));
        if (unloadedIndices.length) details.push("\u5C1A\u6709 " + unloadedIndices.length + " \u5F20\u89D2\u8272\u5361\u672A\u52A0\u8F7D\uFF0C\u7ED1\u5B9A\u72B6\u6001\u5F85\u6838\u5BF9");
        if (!details.length) details.push("\u672A\u53D1\u73B0\u5168\u5C40\u542F\u7528\u6216\u89D2\u8272\u5361\u7ED1\u5B9A\uFF1B\u53EF\u80FD\u662F\u72EC\u7ACB\u4E16\u754C\u4E66\uFF0C\u4E5F\u53EF\u80FD\u662F\u5220\u9664\u89D2\u8272\u5361\u540E\u9057\u7559\uFF0C\u8BF7\u4EBA\u5DE5\u6838\u5BF9");
        const optionValue = optionValues.get(name) ?? String(index);
        const detail = details.join(" \xB7 ");
        return {
          key: JSON.stringify(["world_info", name]),
          legacyKey: JSON.stringify(["world_info", optionValue]),
          value: name,
          selectValue: optionValue,
          selectId: "world_info",
          label: name,
          detail,
          search: [name, detail, statusLabel].join(" "),
          selected: global,
          disabled: false,
          multiple: true,
          statusLabel,
          statusTone,
          binding: { global, bound, primary, extra, orphan }
        };
      });
      return {
        entries,
        meta: Object.freeze({ totalCharacters: characters.length, unloadedCount: unloadedIndices.length, unloadedIndices: Object.freeze(unloadedIndices) })
      };
    }
    function readThemeManagerSource() {
      requireHost();
      const storage = hostWindow2.localStorage;
      const groupKey = "__ThemeManagerLite_groups_v2";
      const legacyFavKey = "__ThemeManagerLite_favs";
      const legacyIconKey = "__ThemeManagerLite_icon";
      let stored;
      try {
        stored = storage.getItem(groupKey);
      } catch (error) {
        throw fail4("\u65E0\u6CD5\u8BFB\u53D6\u4E3B\u9898\u7BA1\u7406\u5206\u7EC4\u5B58\u50A8\uFF1A" + (error?.message || error));
      }
      if (stored !== null) {
        try {
          return JSON.parse(stored);
        } catch (error) {
          throw fail4("\u4E3B\u9898\u7BA1\u7406 v2 \u5206\u7EC4\u6570\u636E\u4E0D\u662F\u6709\u6548 JSON\uFF1A" + (error?.message || error));
        }
      }
      let legacyText;
      try {
        legacyText = storage.getItem(legacyFavKey);
      } catch (error) {
        throw fail4("\u65E0\u6CD5\u8BFB\u53D6\u4E3B\u9898\u7BA1\u7406\u65E7\u7248\u6807\u8BB0\uFF1A" + (error?.message || error));
      }
      if (legacyText !== null) {
        let names;
        try {
          names = JSON.parse(legacyText);
        } catch (error) {
          throw fail4("\u4E3B\u9898\u7BA1\u7406\u65E7\u7248\u6807\u8BB0\u4E0D\u662F\u6709\u6548 JSON\uFF1A" + (error?.message || error));
        }
        if (!Array.isArray(names) || names.some((name) => typeof name !== "string")) {
          throw fail4("\u4E3B\u9898\u7BA1\u7406\u65E7\u7248\u6807\u8BB0\u6570\u636E\u683C\u5F0F\u9519\u8BEF\u3002");
        }
        let icon = "\u2605";
        try {
          icon = storage.getItem(legacyIconKey) || "\u2605";
        } catch {
        }
        const map = /* @__PURE__ */ Object.create(null);
        names.filter(Boolean).forEach((name) => {
          map[name] = "legacy";
        });
        return {
          version: 2,
          enabled: true,
          groups: names.length ? [{ id: "legacy", name: "\u5DF2\u6807\u8BB0", icon, keyword: "", collapsed: false }] : [],
          map
        };
      }
      throw fail4("\u6CA1\u6709\u627E\u5230 Theme Manager Lite \u672C\u673A\u5206\u7EC4\u6570\u636E\u3002\u8BF7\u5148\u8FD0\u884C\u8BE5\u811A\u672C\uFF0C\u6216\u5148\u5728\u5B83\u7684\u5206\u7EC4\u7BA1\u7406\u4E2D\u5EFA\u7ACB\u5206\u7EC4\u3002");
    }
    function readGroups() {
      requireHost();
      try {
        const current = JSON.parse(hostWindow2.localStorage.getItem(QUICK_GROUP_KEY) || "null");
        if (current?.schema === 2 && current.groupsByModule && typeof current.groupsByModule === "object") {
          return normalizeGroups(current);
        }
      } catch {
      }
      try {
        const legacy = JSON.parse(hostWindow2.localStorage.getItem(QUICK_GROUP_LEGACY_KEY) || "{}");
        const legacyGroups = cleanGroupList(legacy.groups);
        const legacyAssignments = legacy.assignments && typeof legacy.assignments === "object" ? legacy.assignments : {};
        const migrated = emptyGroups();
        const used = /* @__PURE__ */ new Set();
        for (const item of GROUP_MODULES) {
          const map = legacyAssignments[item.id] && typeof legacyAssignments[item.id] === "object" ? { ...legacyAssignments[item.id] } : /* @__PURE__ */ Object.create(null);
          const assigned = new Set(Object.values(map).filter((value) => typeof value === "string" && value));
          migrated.groupsByModule[item.id] = legacyGroups.filter((group) => assigned.has(group.id)).map((group) => ({ ...group }));
          for (const group of migrated.groupsByModule[item.id]) used.add(group.id);
          const valid = new Set(migrated.groupsByModule[item.id].map((group) => group.id));
          migrated.assignments[item.id] = Object.fromEntries(Object.entries(map).filter(([, value]) => valid.has(value)));
        }
        const orphaned = legacyGroups.filter((group) => !used.has(group.id));
        if (orphaned.length) {
          const existing = new Set(migrated.groupsByModule.preset.map((group) => group.id));
          for (const group of orphaned) if (!existing.has(group.id)) migrated.groupsByModule.preset.push({ ...group });
        }
        migrated.migrationRequired = legacyGroups.length > 0 || Object.keys(legacyAssignments).length > 0;
        return migrated;
      } catch {
        return emptyGroups();
      }
    }
    function saveGroups(data) {
      requireHost();
      const normalized = normalizeGroups({ schema: 2, groupsByModule: data?.groupsByModule || {}, assignments: data?.assignments || {} });
      hostWindow2.localStorage.setItem(QUICK_GROUP_KEY, JSON.stringify({
        schema: 2,
        groupsByModule: normalized.groupsByModule,
        assignments: normalized.assignments
      }));
      return normalized;
    }
    function groupsFor(data, moduleId) {
      return Array.isArray(data?.groupsByModule?.[moduleId]) ? data.groupsByModule[moduleId] : [];
    }
    function assignmentFor(data, moduleId, key, legacyKey = "") {
      const groups = groupsFor(data, moduleId);
      const map = data?.assignments?.[moduleId] || {};
      const id = map[key] || (legacyKey ? map[legacyKey] : "");
      return groups.some((group) => group.id === id) ? id : "";
    }
    function setAssignment(data, moduleId, key, groupId) {
      if (!GROUP_MODULES.some((item) => item.id === moduleId)) throw fail4("\u672A\u77E5\u8D44\u6E90\u5206\u7C7B\uFF1A" + moduleId);
      if (typeof key !== "string" || !key) throw fail4("\u8D44\u6E90\u5F52\u5C5E key \u65E0\u6548\u3002");
      const next = normalizeGroups({ schema: 2, groupsByModule: data?.groupsByModule || {}, assignments: data?.assignments || {} });
      const groups = groupsFor(next, moduleId);
      if (groupId && !groups.some((group) => group.id === groupId)) throw fail4("\u76EE\u6807\u5206\u7EC4\u4E0D\u5B58\u5728\u3002");
      if (groupId) next.assignments[moduleId][key] = groupId;
      else delete next.assignments[moduleId][key];
      return next;
    }
    function deleteGroups(data, moduleId, groupIds) {
      if (!GROUP_MODULES.some((item) => item.id === moduleId)) throw fail4("\u672A\u77E5\u8D44\u6E90\u5206\u7C7B\uFF1A" + moduleId);
      if (!Array.isArray(groupIds)) throw fail4("\u5F85\u5220\u9664\u5206\u7EC4\u5217\u8868\u683C\u5F0F\u9519\u8BEF\u3002");
      const ids = new Set(groupIds.filter((id) => typeof id === "string" && id));
      const next = normalizeGroups({
        schema: 2,
        groupsByModule: data?.groupsByModule || {},
        assignments: data?.assignments || {}
      });
      const current = next.groupsByModule[moduleId];
      const removed = current.filter((group) => ids.has(group.id));
      const removedIds = new Set(removed.map((group) => group.id));
      let ungroupedCount = 0;
      for (const [key, assigned] of Object.entries(next.assignments[moduleId])) {
        if (removedIds.has(assigned)) {
          delete next.assignments[moduleId][key];
          ungroupedCount++;
        }
      }
      next.groupsByModule[moduleId] = current.filter((group) => !removedIds.has(group.id));
      return Object.freeze({
        data: next,
        deletedGroups: Object.freeze(removed.map((group) => Object.freeze({ ...group }))),
        ungroupedCount
      });
    }
    function groupSummary(data) {
      return GROUP_MODULES.map((item) => {
        const groups = groupsFor(data, item.id);
        const assignments = data?.assignments?.[item.id] || {};
        return Object.freeze({
          id: item.id,
          title: item.title,
          groupCount: groups.length,
          assignedCount: Object.keys(assignments).length,
          groups: Object.freeze(groups.map((group) => Object.freeze({ ...group })))
        });
      });
    }
    function groupLabel(group) {
      const icon = typeof group?.icon === "string" ? group.icon.trim() : "";
      return (icon ? icon + " " : "") + (group?.name || "");
    }
    function normalizeGroupBackup(raw) {
      requireHost();
      if (!raw || raw.schema !== 2 || !raw.groupsByModule || typeof raw.groupsByModule !== "object" || Array.isArray(raw.groupsByModule) || !raw.assignments || typeof raw.assignments !== "object" || Array.isArray(raw.assignments)) {
        throw fail4("\u4E0D\u662F\u6709\u6548\u7684 TLE \u6574\u7406\u4FA0\u5206\u7EC4\u5907\u4EFD\u3002");
      }
      const groupsByModule = /* @__PURE__ */ Object.create(null);
      const assignments = /* @__PURE__ */ Object.create(null);
      for (const item of GROUP_MODULES) {
        const rawGroups = raw.groupsByModule[item.id] ?? [];
        if (!Array.isArray(rawGroups)) throw fail4("\u300C" + item.title + "\u300D\u5206\u7EC4\u5217\u8868\u683C\u5F0F\u9519\u8BEF\u3002");
        const groups = cleanGroupList(rawGroups);
        if (groups.length !== rawGroups.length) throw fail4("\u300C" + item.title + "\u300D\u5305\u542B\u65E0\u6548\u5206\u7EC4\u3002");
        const ids = /* @__PURE__ */ new Set();
        const names = /* @__PURE__ */ new Set();
        for (const group of groups) {
          const name = group.name.trim().toLocaleLowerCase();
          if (!group.id || !group.name.trim() || ids.has(group.id) || names.has(name)) {
            throw fail4("\u300C" + item.title + "\u300D\u5B58\u5728\u91CD\u590D\u6216\u7A7A\u767D\u7684\u5206\u7EC4\u540D\u79F0 / ID\u3002");
          }
          ids.add(group.id);
          names.add(name);
          group.name = group.name.trim();
        }
        groupsByModule[item.id] = groups;
        const rawMap = raw.assignments[item.id] ?? {};
        if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) {
          throw fail4("\u300C" + item.title + "\u300D\u8D44\u6E90\u5F52\u5C5E\u6570\u636E\u683C\u5F0F\u9519\u8BEF\u3002");
        }
        const map = /* @__PURE__ */ Object.create(null);
        for (const [key, groupId] of Object.entries(rawMap)) {
          if (typeof key === "string" && typeof groupId === "string" && ids.has(groupId)) map[key] = groupId;
        }
        assignments[item.id] = map;
      }
      return { schema: 2, groupsByModule, assignments };
    }
    function createGroupBackup(data, { exportedAt = (/* @__PURE__ */ new Date()).toISOString() } = {}) {
      const normalized = normalizeGroupBackup({
        schema: 2,
        groupsByModule: data?.groupsByModule || {},
        assignments: data?.assignments || {}
      });
      return {
        app: "Tavern Layout Engine",
        type: "quick-group-backup",
        schema: 2,
        exportedAt: String(exportedAt),
        groupsByModule: normalized.groupsByModule,
        assignments: normalized.assignments
      };
    }
    function getGroupSummary() {
      requireHost();
      try {
        const raw = JSON.parse(hostWindow2.localStorage.getItem(QUICK_GROUP_KEY) || "null");
        if (!raw || raw.schema !== 2 || !raw.groupsByModule) {
          return {
            status: raw ? "unrecognized-schema" : "not-configured",
            groupCounts: {},
            assignmentCounts: {}
          };
        }
        const groupCounts = {};
        const assignmentCounts = {};
        for (const item of GROUP_MODULES) {
          groupCounts[item.id] = Array.isArray(raw.groupsByModule[item.id]) ? raw.groupsByModule[item.id].length : 0;
          assignmentCounts[item.id] = raw.assignments?.[item.id] && typeof raw.assignments[item.id] === "object" ? Object.keys(raw.assignments[item.id]).length : 0;
        }
        return {
          status: "schema-v2",
          groupCounts,
          assignmentCounts,
          legacyV1Present: hostWindow2.localStorage.getItem(QUICK_GROUP_LEGACY_KEY) !== null
        };
      } catch {
        return { status: "unavailable", groupCounts: {}, assignmentCounts: {} };
      }
    }
    async function quickCatalog(id, { mount = true, signal } = {}) {
      assertSignal4(signal);
      requireHost();
      if (!CATALOG_MODULES.some((item) => item.id === id)) return [];
      if (id === "theme") {
        if (!quickSelect("themes") && mount) await waitForSelect("themes", signal, 2500);
        assertSignal4(signal);
        return quickThemeItems();
      }
      if (id === "reasoning") {
        const items = await withReasoningControl(quickReasoningItems, signal) || [];
        assertSignal4(signal);
        return items;
      }
      if (id === "worldInfo") {
        if (!quickSelect("world_info") && mount && nativeNavigation?.openPanel) {
          nativeNavigation.openPanel("worldInfo", { signal });
          await waitForSelect("world_info", signal, 1e3);
        }
        assertSignal4(signal);
        return quickWorldInfoSelectItems();
      }
      const hostContext = context();
      if (id === "character") {
        const characters = Array.isArray(hostContext.characters) ? hostContext.characters : [];
        return characters.filter((character) => character?.avatar).map((character) => {
          const rawTags = Array.isArray(character.tags) ? character.tags : Array.isArray(character.data?.tags) ? character.data.tags : Array.isArray(character.json_data?.tags) ? character.json_data.tags : [];
          const tags = [...new Set(rawTags.map((tag) => typeof tag === "string" ? tag : String(tag?.name || "")).map((tag) => tag.trim()).filter(Boolean))];
          const visibleTags = tags.slice(0, 3);
          const tagLine = visibleTags.join(" \xB7 ") + (tags.length > 3 ? " +" + (tags.length - 3) : "");
          return {
            key: character.avatar,
            value: character.avatar,
            label: character.name || character.avatar,
            detail: tagLine,
            search: tags.join(" "),
            avatarKind: "character",
            avatarUrl: quickThumbnailUrl("avatar", character.avatar, hostContext),
            selected: hostContext.groupId == null && hostContext.characters?.[hostContext.characterId]?.avatar === character.avatar
          };
        });
      }
      if (id === "persona") {
        let power = hostContext.powerUserSettings || hostAdapter.getPowerUserSettings?.();
        if (!power?.personas) {
          const powerModule = await hostAdapter.importHostModule("/scripts/power-user.js");
          assertSignal4(signal);
          power = powerModule?.power_user || power;
        }
        const personas = await hostAdapter.importHostModule("/scripts/personas.js");
        assertSignal4(signal);
        return Object.entries(power?.personas || {}).map(([avatar, name]) => {
          const data = power?.persona_descriptions?.[avatar] || {};
          const remark = String(data.title || "").trim();
          const description = String(data.description || "");
          return {
            key: avatar,
            value: avatar,
            label: String(name || "\u672A\u547D\u540D\u8EAB\u4EFD"),
            detail: "\u5907\u6CE8\uFF1A" + (remark || "\u672A\u586B\u5199"),
            search: remark + "\n" + description,
            avatarKind: "persona",
            avatarUrl: quickThumbnailUrl("persona", avatar, hostContext),
            selected: personas.user_avatar === avatar
          };
        });
      }
      const selectId = id === "preset" ? "settings_preset_openai" : id === "api" ? "connection_profiles" : "";
      if (!quickSelect(selectId) && mount && nativeNavigation?.openPanel) {
        nativeNavigation.openPanel(id, { signal });
        await waitForSelect(selectId, signal, 1e3);
      }
      assertSignal4(signal);
      if (id === "api") {
        return [
          ...quickSelectItems("connection_profiles", "\u8FDE\u63A5\u914D\u7F6E"),
          ...quickModelSelects().flatMap((select) => quickSelectItems(select.id, "\u6A21\u578B"))
        ];
      }
      return quickSelectItems(selectId);
    }
    async function quickManagerCatalog(id, { signal } = {}) {
      assertSignal4(signal);
      if (id !== "worldInfo") return quickCatalog(id, { mount: false, signal });
      const hostContext = context();
      let native = null;
      try {
        native = await hostAdapter.importHostModule("/scripts/world-info.js");
      } catch {
      }
      assertSignal4(signal);
      const select = quickSelect("world_info");
      const fallbackNames = select ? [...select.options].map((option) => String(option.textContent || "").trim()).filter(Boolean) : [];
      const names = Array.isArray(native?.world_names) && native.world_names.length ? native.world_names : fallbackNames;
      const catalog = buildWorldInfoCatalog(
        names,
        hostContext,
        native?.world_info || {},
        native?.selected_world_info || [],
        select
      );
      worldInfoCatalogMeta = catalog.meta;
      return catalog.entries;
    }
    async function scanWorldInfoBindings({ onProgress = null, signal } = {}) {
      assertSignal4(signal);
      const initial = context();
      const characters = Array.isArray(initial.characters) ? initial.characters : [];
      const pending = characters.map((character, index) => ({
        avatar: String(character?.avatar || ""),
        index
      })).filter((item) => characters[item.index]?.shallow === true);
      if (pending.length && typeof initial.unshallowCharacter !== "function") {
        throw fail4("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u89D2\u8272\u5361\u61D2\u52A0\u8F7D\u8BFB\u53D6\u63A5\u53E3\uFF0C\u65E0\u6CD5\u5B8C\u6574\u626B\u63CF\u4E16\u754C\u4E66\u7ED1\u5B9A\u3002");
      }
      let loaded = 0;
      let failed = 0;
      for (let cursor = 0; cursor < pending.length; cursor++) {
        assertSignal4(signal);
        const target = pending[cursor];
        const live = context();
        const liveCharacters = Array.isArray(live.characters) ? live.characters : [];
        const index = target.avatar ? liveCharacters.findIndex((character) => character?.avatar === target.avatar && character?.shallow === true) : liveCharacters[target.index]?.shallow === true ? target.index : -1;
        if (index >= 0) {
          try {
            await live.unshallowCharacter(index);
            loaded++;
          } catch (error) {
            if (signal?.aborted || error?.name === "AbortError") throw error;
            failed++;
          }
        }
        try {
          onProgress?.(Object.freeze({ current: cursor + 1, total: pending.length, loaded, failed }));
        } catch {
        }
      }
      assertSignal4(signal);
      const entries = await quickManagerCatalog("worldInfo", { signal });
      const meta = worldInfoCatalogMeta;
      return Object.freeze({ loaded, failed, remaining: meta.unloadedCount, meta, entries: Object.freeze([...entries]) });
    }
    async function applyQuickChoice(id, item, { signal } = {}) {
      assertSignal4(signal);
      requireHost();
      if (!item || typeof item !== "object" || typeof item.value !== "string") throw fail4("\u8D44\u6E90\u9009\u9879\u683C\u5F0F\u65E0\u6548\u3002");
      if (id === "character") {
        const hostContext = context();
        const index = hostContext.characters?.findIndex((character) => character?.avatar === item.value);
        if (index == null || index < 0 || typeof hostContext.selectCharacterById !== "function") {
          throw fail4("\u89D2\u8272\u5217\u8868\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002");
        }
        await hostContext.selectCharacterById(index);
        assertSignal4(signal);
        return Object.freeze({ applied: true, id, value: item.value });
      }
      if (id === "persona") {
        const hostContext = context();
        const power = hostContext.powerUserSettings || hostAdapter.getPowerUserSettings?.();
        if (power && !Object.hasOwn(power.personas || {}, item.value)) throw fail4("\u8EAB\u4EFD\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002");
        const module = await hostAdapter.importHostModule("/scripts/personas.js");
        assertSignal4(signal);
        if (typeof module?.setUserAvatar !== "function") throw fail4("\u539F\u751F User Persona API \u4E0D\u53EF\u7528\u3002");
        await module.setUserAvatar(item.value);
        assertSignal4(signal);
        return Object.freeze({ applied: true, id, value: item.value });
      }
      if (id === "reasoning") {
        const result = await withReasoningControl((select2) => {
          const value2 = String(item.selectValue ?? item.value);
          const option2 = [...select2.options].find((option3) => option3.value === value2);
          if (!option2 || select2.disabled || option2.disabled || option2.parentElement?.disabled) {
            throw fail4("\u63A8\u7406\u683C\u5F0F\u5DF2\u53D8\u5316\u6216\u4E0D\u53EF\u7528\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002");
          }
          if (select2.value !== value2) {
            select2.value = value2;
            select2.dispatchEvent(new hostWindow2.Event("change", { bubbles: true }));
          }
          rememberReasoningFormat(option2.textContent.trim() || option2.value);
          return true;
        }, signal);
        assertSignal4(signal);
        if (!result) throw fail4("\u63A8\u7406\u683C\u5F0F\u63A7\u4EF6\u5C1A\u672A\u6302\u8F7D\u3002");
        return Object.freeze({ applied: true, id, value: item.value });
      }
      if (id === "theme") {
        const result = hostAdapter.withThemeControl((select2) => {
          const option2 = select2 && [...select2.options].find((option3) => option3.value === item.value);
          if (!option2 || select2.disabled || option2.disabled || option2.parentElement?.disabled) {
            throw fail4("\u4E3B\u9898\u5DF2\u53D8\u5316\u6216\u63A7\u4EF6\u4E0D\u53EF\u7528\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002");
          }
          if (select2.value !== item.value || hostAdapter.getActiveTheme?.() !== item.value) {
            select2.value = item.value;
            select2.dispatchEvent(new hostWindow2.Event("change", { bubbles: true }));
          }
          return true;
        });
        assertSignal4(signal);
        if (!result) throw fail4("\u4E3B\u9898\u63A7\u4EF6\u5F53\u524D\u4E0D\u53EF\u7528\uFF1B\u4E0D\u4F1A\u8C03\u7528\u672A\u9A8C\u8BC1\u7684 TT \u9762\u677F\u63A5\u53E3\u3002");
        return Object.freeze({ applied: true, id, value: item.value });
      }
      const selectId = String(item.selectId || "");
      const isModel = /model/i.test(selectId) && hostDocument2.querySelector("#rm_api_block")?.contains(quickSelect(selectId));
      if (!NATIVE_SELECTS.has(selectId) && !isModel) throw fail4("\u4E0D\u5141\u8BB8\u4FEE\u6539\u672A\u767B\u8BB0\u7684\u539F\u751F\u9009\u62E9\u5668\uFF1A" + selectId);
      const select = quickSelect(selectId);
      const value = String(item.selectValue ?? item.value);
      const option = select && [...select.options].find((option2) => option2.value === value);
      if (!option || select.disabled || option.disabled || option.parentElement?.disabled) {
        throw fail4("\u9009\u9879\u5DF2\u53D8\u5316\u6216\u4E0D\u53EF\u7528\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002");
      }
      if (select.multiple) option.selected = !option.selected;
      else {
        if (select.value === value) return Object.freeze({ applied: false, id, value });
        select.value = value;
      }
      select.dispatchEvent(new hostWindow2.Event("change", { bubbles: true }));
      assertSignal4(signal);
      return Object.freeze({ applied: true, id, value });
    }
    return Object.freeze({
      createModuleView({ id, signal } = {}) {
        assertAlive();
        const ownerId = String(id || "").trim();
        if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail4("\u65E0\u6548\u6A21\u5757 ID\u3002");
        if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function" || signal.aborted) {
          throw fail4("\u5FC5\u987B\u7ED1\u5B9A\u6709\u6548\u7684\u6A21\u5757 AbortSignal\u3002");
        }
        let viewDestroyed = false;
        const onAbort = () => {
          viewDestroyed = true;
        };
        const assertActive = () => {
          if (destroyed || viewDestroyed || signal.aborted) throw fail4("\u6A21\u5757\u670D\u52A1\u5F15\u7528\u5DF2\u5931\u6548\uFF1A" + ownerId);
        };
        const view = Object.freeze({
          list(id2, options2 = {}) {
            assertActive();
            return quickCatalog(String(id2 || ""), { ...options2, signal });
          },
          listForManagement(id2) {
            assertActive();
            return quickManagerCatalog(String(id2 || ""), { signal });
          },
          readThemeManagerSource() {
            assertActive();
            if (ownerId !== "organizer") throw fail4("\u53EA\u6709 Organizer \u6A21\u5757\u53EF\u4EE5\u8BFB\u53D6 Theme Manager Lite \u5206\u7EC4\u6765\u6E90\u3002");
            return readThemeManagerSource();
          },
          scanWorldInfo(options2 = {}) {
            assertActive();
            return scanWorldInfoBindings({ ...options2, signal });
          },
          apply(id2, item) {
            assertActive();
            return applyQuickChoice(String(id2 || ""), item, { signal });
          },
          listModules() {
            assertActive();
            return CATALOG_MODULES;
          },
          listGroupModules() {
            assertActive();
            return GROUP_MODULES;
          },
          getWorldInfoMeta() {
            assertActive();
            return worldInfoCatalogMeta;
          },
          readGroups() {
            assertActive();
            return readGroups();
          },
          saveGroups(data) {
            assertActive();
            return saveGroups(data);
          },
          normalizeGroupBackup(raw) {
            assertActive();
            return normalizeGroupBackup(raw);
          },
          createGroupBackup(data, options2) {
            assertActive();
            return createGroupBackup(data, options2);
          },
          getGroupSummary() {
            assertActive();
            return getGroupSummary();
          },
          groupsFor(data, moduleId) {
            assertActive();
            return groupsFor(data, moduleId);
          },
          assignmentFor(data, moduleId, key, legacyKey) {
            assertActive();
            return assignmentFor(data, moduleId, key, legacyKey);
          },
          setAssignment(data, moduleId, key, groupId) {
            assertActive();
            return setAssignment(data, moduleId, key, groupId);
          },
          deleteGroups(data, moduleId, groupIds) {
            assertActive();
            return deleteGroups(data, moduleId, groupIds);
          },
          groupSummary(data) {
            assertActive();
            return groupSummary(data);
          },
          groupLabel(group) {
            assertActive();
            return groupLabel(group);
          },
          getReasoningFormat() {
            assertActive();
            return readReasoningFormat();
          },
          destroy() {
            if (viewDestroyed) return false;
            viewDestroyed = true;
            signal.removeEventListener("abort", onAbort);
            return true;
          }
        });
        signal.addEventListener("abort", onAbort, { once: true });
        return view;
      },
      destroy() {
        if (destroyed) return false;
        destroyed = true;
        return true;
      }
    });
  }

  // runtime/core/quick-ui.js
  var PANEL_ID = "tle-quick-picker";
  var STYLE_ID = "tle-v3-quick-ui-style";
  var SELECT_IDS = /* @__PURE__ */ new Set([
    "settings_preset_openai",
    "connection_profiles",
    "world_info",
    "themes",
    "reasoning_select"
  ]);
  var STYLE = `
body.tle-quick-modal-open { overflow: hidden !important; }
.tle-v3-quick-overlay {
  position: fixed;
  inset: 0;
  z-index: 10080;
  display: grid;
  place-items: center;
  padding: 16px;
  box-sizing: border-box;
  background: rgb(0 0 0 / 48%);
}
.tle-v3-quick-surface {
  display: flex !important;
  flex-direction: column;
  gap: 10px;
  width: min(560px, calc(100vw - 32px));
  height: min(680px, 70dvh);
  max-height: calc(100dvh - 32px);
  min-height: 220px;
  min-width: 0;
  padding: 14px;
  box-sizing: border-box;
  overflow: auto;
  color: var(--SmartThemeBodyColor, inherit);
  background: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1);
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
  border-radius: 12px;
  text-align: start;
}
.tle-v3-quick-surface .tle-quick-heading {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
}
.tle-v3-quick-surface .tle-quick-title {
  min-width: 0;
  overflow: hidden;
  font-size: 1.08em;
  font-weight: 700;
  text-overflow: ellipsis;
}
.tle-v3-quick-surface .tle-quick-close {
  display: grid;
  flex: 0 0 34px;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 9px;
  color: inherit;
  background: rgb(127 127 127 / 12%);
  font-size: 21px;
  line-height: 1;
  cursor: pointer;
}
.tle-v3-quick-surface .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }
.tle-v3-quick-surface .tle-quick-heading-actions[hidden] { display: none !important; }
@media (max-width: 700px) {
  .tle-v3-quick-overlay { padding: 8px; }
  .tle-v3-quick-surface {
    width: 100%;
    height: calc(100dvh - 16px);
    max-height: calc(100dvh - 16px);
    min-height: 180px;
    padding: 12px;
  }
}
`;
  function fail5(message) {
    return new Error("[TLE Quick UI] " + message);
  }
  function unsupported(capability, message) {
    const error = fail5(message);
    error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
    error.capability = capability;
    return error;
  }
  function createQuickUIService(options = {}) {
    const hostAdapter = options.hostAdapter || null;
    const hostWindow2 = options.hostWindow || hostAdapter?.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostAdapter?.hostDocument || null;
    const AbortControllerCtor = options.AbortController || hostWindow2?.AbortController;
    const importCache = /* @__PURE__ */ new Map();
    let panel = null;
    let sequence = 0;
    let destroyed = false;
    let styleNode = null;
    if (!hostWindow2 || !hostDocument2?.createElement || !hostDocument2.body) {
      throw fail5("\u9700\u8981\u5B8C\u6574\u7684\u5BBF\u4E3B window/document\u3002");
    }
    if (typeof AbortControllerCtor !== "function") {
      throw fail5("\u5BBF\u4E3B AbortController \u4E0D\u53EF\u7528\u3002");
    }
    function assertAlive() {
      if (destroyed) throw fail5("Service \u5DF2\u9500\u6BC1\u3002");
    }
    function ensureStyle() {
      assertAlive();
      if (styleNode?.isConnected) return styleNode;
      const existing = hostDocument2.getElementById(STYLE_ID);
      if (existing) throw fail5("\u68C0\u6D4B\u5230\u91CD\u590D Quick UI \u6837\u5F0F\u8282\u70B9\u3002");
      styleNode = hostDocument2.createElement("style");
      styleNode.id = STYLE_ID;
      styleNode.textContent = STYLE;
      (hostDocument2.head || hostDocument2.documentElement).appendChild(styleNode);
      return styleNode;
    }
    function createNode(tagName, className = "", text = "") {
      assertAlive();
      const tag = String(tagName || "").toLowerCase();
      if (!/^[a-z][a-z0-9-]{0,30}$/.test(tag)) throw fail5("\u65E0\u6548\u5143\u7D20\u6807\u7B7E\uFF1A" + tag);
      const node = hostDocument2.createElement(tag);
      node.className = String(className || "");
      node.textContent = String(text ?? "");
      return node;
    }
    function closePanelInternal(restoreFocus = true) {
      const current = panel;
      if (!current) return false;
      panel = null;
      try {
        current.abort.abort();
      } catch {
      }
      current.node?.remove();
      hostDocument2.body.classList.remove("tle-quick-modal-open");
      current.trigger?.setAttribute?.("aria-expanded", "false");
      if (restoreFocus && current.trigger?.isConnected) {
        try {
          current.trigger.focus({ preventScroll: true });
        } catch {
        }
      }
      return true;
    }
    function makePanel(ownerId, title, trigger, moduleName) {
      assertAlive();
      closePanelInternal(false);
      ensureStyle();
      const existing = hostDocument2.getElementById(PANEL_ID);
      if (existing) throw fail5("\u53D1\u73B0\u975E Quick UI \u6240\u6709\u7684\u540C ID \u5F39\u7A97\uFF1B\u62D2\u7EDD\u8986\u76D6\u3002");
      const module = String(moduleName || ownerId).trim();
      if (!module || module.length > 96) throw fail5("\u5F39\u7A97\u6A21\u5757\u6807\u8BC6\u65E0\u6548\u3002");
      const node = createNode("div", "tle-quick-overlay tle-v3-quick-overlay");
      node.id = PANEL_ID;
      node.dataset.tleQuickPanel = module;
      node.dataset.tleOwner = ownerId;
      node.setAttribute("role", "presentation");
      const body = createNode("section", "popup tle-quick-surface tle-quick-picker-surface tle-v3-quick-surface");
      body.setAttribute("role", "dialog");
      body.setAttribute("aria-modal", "true");
      body.setAttribute("aria-label", String(title || ""));
      body.tabIndex = -1;
      node.appendChild(body);
      const controller = new AbortControllerCtor();
      const current = {
        node,
        body,
        trigger: trigger || null,
        module,
        ownerId,
        abort: controller,
        sequence: ++sequence,
        headingActions: null
      };
      panel = current;
      hostDocument2.body.classList.add("tle-quick-modal-open");
      trigger?.setAttribute?.("aria-expanded", "true");
      const heading = createNode("div", "flex-container alignItemsCenter justifySpaceBetween tle-quick-heading");
      const headingTitle = createNode("b", "tle-quick-title", title);
      const headingActions = createNode("div", "tle-quick-heading-actions");
      headingActions.hidden = true;
      const closeButton = createNode("button", "tle-quick-close", "\xD7");
      closeButton.type = "button";
      closeButton.setAttribute("aria-label", "\u5173\u95ED");
      closeButton.addEventListener("click", () => closePanelInternal(), { signal: controller.signal });
      heading.append(headingTitle, headingActions, closeButton);
      current.headingActions = headingActions;
      body.appendChild(heading);
      for (const type of ["pointerdown", "mousedown", "touchstart", "click", "dblclick"]) {
        node.addEventListener(type, (event) => event.stopPropagation(), { signal: controller.signal });
      }
      node.addEventListener("click", (event) => {
        if (event.target === node) closePanelInternal();
      }, { signal: controller.signal });
      hostDocument2.addEventListener("pointerdown", (event) => {
        if (panel === current && !node.contains(event.target) && !trigger?.contains?.(event.target)) {
          closePanelInternal(false);
        }
      }, { capture: true, signal: controller.signal });
      hostDocument2.addEventListener("keydown", (event) => {
        if (panel !== current || event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        closePanelInternal();
      }, { capture: true, signal: controller.signal });
      hostDocument2.body.appendChild(node);
      try {
        body.focus({ preventScroll: true });
      } catch {
      }
      return current;
    }
    function select(id) {
      assertAlive();
      const key = String(id || "");
      if (!SELECT_IDS.has(key)) return null;
      const element = hostDocument2.getElementById(key);
      return element?.tagName === "SELECT" && element.isConnected ? element : null;
    }
    function withWorldInfoControl(action) {
      assertAlive();
      if (typeof action !== "function") throw fail5("withWorldInfoControl \u9700\u8981\u56DE\u8C03\u3002");
      return action(select("world_info"));
    }
    function withThemeControl(action) {
      assertAlive();
      if (typeof action !== "function") throw fail5("withThemeControl \u9700\u8981\u56DE\u8C03\u3002");
      if (typeof hostAdapter?.withThemeControl !== "function") return action(null);
      return hostAdapter.withThemeControl(action);
    }
    function modelSelects() {
      assertAlive();
      const root = hostDocument2.querySelector("#rm_api_block");
      if (!root) return Object.freeze([]);
      const result = [...root.querySelectorAll("select[id]")].filter((element) => {
        if (!/model/i.test(element.id)) return false;
        for (let node = element; node && node !== root; node = node.parentElement) {
          if (node.hidden) return false;
          try {
            if (hostWindow2.getComputedStyle(node).display === "none") return false;
          } catch {
            return false;
          }
        }
        return element.isConnected;
      });
      return Object.freeze(result);
    }
    async function importScript(path) {
      assertAlive();
      const source = String(path || "");
      if (!/^\/scripts\/[a-z0-9._/-]+\.js$/i.test(source) || source.includes("..")) {
        throw fail5("\u4EC5\u5141\u8BB8\u5BFC\u5165\u9152\u9986 /scripts/ \u4E0B\u7684\u6A21\u5757\u3002");
      }
      if (importCache.has(source)) return importCache.get(source);
      if (typeof hostAdapter?.importHostModule !== "function") {
        throw unsupported("script:import", "\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u5DF2\u9A8C\u8BC1\u7684\u539F\u751F\u811A\u672C\u5BFC\u5165\u63A5\u53E3\u3002");
      }
      const task = Promise.resolve().then(() => hostAdapter.importHostModule(source)).catch((error) => {
        importCache.delete(source);
        throw error;
      });
      importCache.set(source, task);
      return task;
    }
    function closeChatTools() {
      assertAlive();
      if (typeof options.closeChatTools === "function") return options.closeChatTools();
      const target = hostDocument2.getElementById("tle-chat-tools-panel");
      if (!target) return false;
      target.hidden = true;
      target.setAttribute("aria-hidden", "true");
      return true;
    }
    function createModuleView({ id, signal } = {}) {
      assertAlive();
      const ownerId = String(id || "").trim();
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail5("\u65E0\u6548\u6A21\u5757 ID\u3002");
      if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function" || typeof signal.removeEventListener !== "function" || signal.aborted) {
        throw fail5("\u5FC5\u987B\u7ED1\u5B9A\u6709\u6548\u4E14\u5C1A\u672A\u7EC8\u6B62\u7684\u6A21\u5757 AbortSignal\u3002");
      }
      let viewDestroyed = false;
      function assertActive() {
        assertAlive();
        if (viewDestroyed || signal.aborted) throw fail5("\u6A21\u5757\u670D\u52A1\u5F15\u7528\u5DF2\u5931\u6548\uFF1A" + ownerId);
      }
      function onAbort() {
        viewDestroyed = true;
        if (panel?.ownerId === ownerId) closePanelInternal(false);
      }
      signal.addEventListener("abort", onAbort, { once: true });
      function createButton(label, action, className = "menu_button") {
        assertActive();
        if (typeof action !== "function") throw fail5("button \u9700\u8981\u70B9\u51FB\u56DE\u8C03\u3002");
        const button = createNode("button", className, label);
        if (button.classList.contains("menu_button")) button.classList.add("menu_button_icon");
        button.type = "button";
        button.addEventListener("click", action, { signal });
        return button;
      }
      const view = Object.freeze({
        node(...args) {
          assertActive();
          return createNode(...args);
        },
        button(...args) {
          return createButton(...args);
        },
        select(id2) {
          assertActive();
          return select(id2);
        },
        withWorldInfoControl(action) {
          assertActive();
          return withWorldInfoControl(action);
        },
        withThemeControl(action) {
          assertActive();
          return withThemeControl(action);
        },
        modelSelects() {
          assertActive();
          return modelSelects();
        },
        makePanel(title, trigger, moduleName) {
          assertActive();
          return makePanel(ownerId, title, trigger, moduleName);
        },
        closePanel(restoreFocus = true) {
          assertActive();
          if (panel?.ownerId !== ownerId) return false;
          return closePanelInternal(restoreFocus);
        },
        isCurrentPanel(value) {
          assertActive();
          return panel === value && panel?.ownerId === ownerId;
        },
        getCurrentPanelModule() {
          assertActive();
          return panel?.ownerId === ownerId ? panel.module : null;
        },
        closeOwnedPanel(prefix) {
          assertActive();
          if (panel?.ownerId !== ownerId) return false;
          const value = String(prefix || "");
          if (value && !panel.module.startsWith(value)) return false;
          return closePanelInternal(false);
        },
        closeChatTools() {
          assertActive();
          return closeChatTools();
        },
        importScript(path) {
          assertActive();
          return importScript(path);
        },
        nextSequence() {
          assertActive();
          return ++sequence;
        },
        destroy() {
          if (viewDestroyed) return false;
          viewDestroyed = true;
          signal.removeEventListener("abort", onAbort);
          if (panel?.ownerId === ownerId) closePanelInternal(false);
          return true;
        }
      });
      return view;
    }
    return Object.freeze({
      createModuleView,
      destroy() {
        if (destroyed) return false;
        closePanelInternal(false);
        styleNode?.remove();
        styleNode = null;
        importCache.clear();
        destroyed = true;
        return true;
      }
    });
  }

  // runtime/core/resource-management.js
  var API_PATHS = /* @__PURE__ */ new Set([
    "/api/backgrounds/all",
    "/api/backgrounds/delete",
    "/api/chats/search",
    "/api/chats/delete",
    "/api/characters/merge-attributes"
  ]);
  function fail6(message, cause) {
    const error = new Error("[TLE Resource Management] " + message);
    if (cause !== void 0) error.cause = cause;
    return error;
  }
  function abortedError() {
    const error = fail6("\u64CD\u4F5C\u5DF2\u53D6\u6D88\u3002");
    error.name = "AbortError";
    return error;
  }
  function assertSignal3(signal) {
    if (signal?.aborted) throw abortedError();
  }
  function parseTimestamp(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value < 1e12 ? value * 1e3 : value;
    const numeric = Number(value);
    if (value !== "" && value != null && Number.isFinite(numeric)) return numeric < 1e12 ? numeric * 1e3 : numeric;
    const parsed = Date.parse(String(value || ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  function combineSignals(AbortControllerCtor, ownerSignal, operationSignal) {
    const controller = new AbortControllerCtor();
    const listeners = [];
    for (const source of [ownerSignal, operationSignal].filter(Boolean)) {
      if (source.aborted) controller.abort();
      else {
        const abort = () => {
          try {
            controller.abort();
          } catch {
          }
        };
        source.addEventListener("abort", abort, { once: true });
        listeners.push([source, abort]);
      }
    }
    return {
      signal: controller.signal,
      dispose() {
        for (const [source, listener] of listeners) source.removeEventListener("abort", listener);
        listeners.length = 0;
      }
    };
  }
  function createResourceManagementService(options = {}) {
    const hostAdapter = options.hostAdapter || null;
    const hostWindow2 = options.hostWindow || hostAdapter?.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostAdapter?.hostDocument || null;
    const resourceCatalogService = options.resourceCatalogService || null;
    const AbortControllerCtor = options.AbortController || hostWindow2?.AbortController;
    let destroyed = false;
    if (!hostAdapter || !hostWindow2 || !hostDocument2) throw fail6("\u9700\u8981\u5DF2\u9A8C\u8BC1\u7684 ST/TT Host Adapter\u3002");
    if (typeof AbortControllerCtor !== "function") throw fail6("\u5BBF\u4E3B AbortController \u4E0D\u53EF\u7528\u3002");
    function assertAlive() {
      if (destroyed) throw fail6("Service \u5DF2\u9500\u6BC1\u3002");
    }
    function context() {
      assertAlive();
      if (typeof hostAdapter.getContext !== "function") {
        const error = fail6("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u8BFB\u53D6\u9152\u9986\u4E0A\u4E0B\u6587\u3002");
        error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
        error.capability = "host:context";
        throw error;
      }
      return hostAdapter.getContext();
    }
    async function importHostModule(path, signal) {
      assertAlive();
      assertSignal3(signal);
      if (typeof hostAdapter.importHostModule !== "function") {
        const error = fail6("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u5DF2\u9A8C\u8BC1\u7684\u539F\u751F\u811A\u672C\u6A21\u5757\u5BFC\u5165\u3002");
        error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
        error.capability = "script:import";
        throw error;
      }
      const result = await hostAdapter.importHostModule(path);
      assertSignal3(signal);
      return result;
    }
    async function post(path, body, signal) {
      assertAlive();
      assertSignal3(signal);
      if (!API_PATHS.has(path)) throw fail6("\u62D2\u7EDD\u672A\u767B\u8BB0\u7684\u8D44\u6E90 API\uFF1A" + path);
      if (typeof hostAdapter.getRequestHeaders !== "function" || typeof hostAdapter.fetch !== "function") {
        const error = fail6("\u5F53\u524D\u5BBF\u4E3B\u7F3A\u5C11\u539F\u751F\u8BF7\u6C42\u80FD\u529B\u3002");
        error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
        error.capability = "host:fetch";
        throw error;
      }
      const headers = hostAdapter.getRequestHeaders();
      if (!headers || typeof headers !== "object") throw fail6("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u539F\u751F\u8BF7\u6C42\u51ED\u8BC1\u3002");
      const response = await hostAdapter.fetch(path, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        cache: "no-store",
        signal
      });
      assertSignal3(signal);
      return response;
    }
    async function listBackgroundsImpl(signal) {
      assertAlive();
      assertSignal3(signal);
      const current = context();
      const native = await importHostModule("/scripts/backgrounds.js", signal);
      if (!native?.background_settings || typeof native.getBackgroundPath !== "function") {
        throw fail6("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u53EF\u6838\u5BF9\u4F7F\u7528\u72B6\u6001\u7684\u539F\u751F\u80CC\u666F\u7BA1\u7406\u5668\uFF0C\u672A\u8BFB\u53D6\u80CC\u666F\u56FE\u7247\u3002");
      }
      const response = await post("/api/backgrounds/all", {}, signal);
      if (!response?.ok) throw fail6("\u8BFB\u53D6\u80CC\u666F\u56FE\u7247\u5931\u8D25\uFF08HTTP " + String(response?.status ?? "\u672A\u77E5") + "\uFF09\u3002");
      const data = await response.json();
      assertSignal3(signal);
      if (!Array.isArray(data?.images)) throw fail6("\u80CC\u666F\u56FE\u7247\u63A5\u53E3\u8FD4\u56DE\u7684\u6570\u636E\u683C\u5F0F\u4E0D\u6B63\u786E\u3002");
      const activeName = String(native.background_settings.name || "");
      const activeChatBackgroundUrl = String(current.chatMetadata?.custom_background || "");
      const entries = data.images.map((image) => {
        const filename = (typeof image === "string" ? image : String(image?.filename || "")).trim();
        const isAnimated = typeof image === "object" && image?.isAnimated === true;
        if (!filename) return null;
        const globalActive = filename === activeName;
        let chatActive = false;
        if (activeChatBackgroundUrl) {
          try {
            chatActive = activeChatBackgroundUrl === 'url("' + native.getBackgroundPath(filename) + '")';
          } catch {
          }
        }
        const active = globalActive || chatActive;
        let previewUrl = "";
        try {
          const nativePath = String(native.getBackgroundPath(filename) || "").trim();
          if (nativePath) {
            const resolved = new URL(nativePath, hostWindow2.location.href);
            if (resolved.origin === hostWindow2.location.origin && (resolved.protocol === "http:" || resolved.protocol === "https:")) {
              previewUrl = resolved.href;
            }
          }
        } catch {
        }
        return Object.freeze({
          key: JSON.stringify(["background", filename]),
          value: filename,
          label: filename,
          previewUrl,
          detail: isAnimated ? "\u52A8\u753B\u80CC\u666F" : "\u80CC\u666F\u56FE\u7247",
          search: filename + (isAnimated ? " \u52A8\u753B" : ""),
          active,
          disabled: active,
          statusLabel: chatActive ? "\u5F53\u524D\u804A\u5929\u4F7F\u7528" : active ? "\u5F53\u524D\u4F7F\u7528" : "",
          statusTone: "neutral"
        });
      }).filter(Boolean);
      return Object.freeze(entries);
    }
    async function deleteBackgroundsImpl(entries, signal) {
      assertAlive();
      assertSignal3(signal);
      const selected = Array.isArray(entries) ? entries : [];
      if (!selected.length) return Object.freeze({
        successfulKeys: Object.freeze([]),
        failed: 0,
        skipped: 0,
        refreshed: Object.freeze([])
      });
      const fresh = await listBackgroundsImpl(signal);
      const freshByName = new Map(fresh.map((entry) => [entry.value, entry]));
      const unique = /* @__PURE__ */ new Set();
      const chosen = [];
      let skipped = 0;
      for (const entry of selected) {
        const name = String(entry?.value || "");
        if (!name || unique.has(name)) {
          skipped++;
          continue;
        }
        unique.add(name);
        const latest = freshByName.get(name);
        if (!latest || latest.active || latest.disabled) {
          skipped++;
          continue;
        }
        chosen.push({ key: String(entry?.key || latest.key), value: name });
      }
      let refreshed = fresh;
      const attempted = [];
      let failed = 0;
      for (const entry of chosen) {
        assertSignal3(signal);
        try {
          const latestEntries = await listBackgroundsImpl(signal);
          refreshed = latestEntries;
          const latest = latestEntries.find((item) => item.value === entry.value);
          if (!latest || latest.active || latest.disabled) {
            skipped++;
            continue;
          }
          const response = await post("/api/backgrounds/delete", { bg: entry.value }, signal);
          if (!response?.ok) throw fail6("HTTP " + String(response?.status ?? "\u672A\u77E5"));
          attempted.push(entry);
        } catch (error) {
          if (error?.name === "AbortError" || signal?.aborted) throw abortedError();
          failed++;
        }
      }
      const successfulKeys = [];
      if (attempted.length) {
        try {
          refreshed = await listBackgroundsImpl(signal);
          const remaining = new Set(refreshed.map((entry) => entry.value));
          for (const entry of attempted) {
            if (remaining.has(entry.value)) failed++;
            else successfulKeys.push(entry.key);
          }
          if (successfulKeys.length) {
            try {
              const native = await importHostModule("/scripts/backgrounds.js", signal);
              if (hostDocument2.getElementById("bg_menu_content") && typeof native.getBackgrounds === "function") {
                await native.getBackgrounds();
              }
            } catch {
            }
          }
        } catch (error) {
          if (error?.name === "AbortError" || signal?.aborted) throw abortedError();
          failed += attempted.length;
        }
      }
      return Object.freeze({
        successfulKeys: Object.freeze(successfulKeys),
        failed,
        skipped,
        refreshed: Object.freeze([...refreshed])
      });
    }
    const QUICK_DELETE_CATEGORIES = /* @__PURE__ */ new Set(["character", "preset", "reasoning", "persona", "worldInfo"]);
    async function deleteQuickResourcesImpl(category, entries, signal) {
      assertAlive();
      assertSignal3(signal);
      const id = String(category || "");
      if (!QUICK_DELETE_CATEGORIES.has(id)) throw fail6("\u4E0D\u5141\u8BB8\u4ECE Organizer \u5220\u9664\u6B64\u8D44\u6E90\u7C7B\u522B\uFF1A" + id);
      if (!resourceCatalogService || typeof resourceCatalogService.createModuleView !== "function") {
        throw fail6("Core Resource Catalog \u4E0D\u53EF\u7528\uFF0C\u62D2\u7EDD\u6267\u884C\u8D44\u6E90\u5220\u9664\u3002");
      }
      const selected = Array.isArray(entries) ? entries : [];
      if (!selected.length) return Object.freeze({
        successfulKeys: Object.freeze([]),
        failed: 0,
        failures: Object.freeze([]),
        skipped: 0,
        refreshed: Object.freeze([])
      });
      const catalog = resourceCatalogService.createModuleView({ id: "resource-management", signal });
      try {
        const listFresh = async () => {
          assertSignal3(signal);
          const result = await catalog.listForManagement(id);
          assertSignal3(signal);
          return Array.isArray(result) ? result : [];
        };
        const first = await listFresh();
        const firstByKey = new Map(first.map((item) => [String(item.key || ""), item]));
        const unique = /* @__PURE__ */ new Set();
        const chosen = [];
        let skipped = 0;
        for (const item of selected) {
          const key = String(item?.key || "");
          if (!key || unique.has(key)) {
            skipped++;
            continue;
          }
          unique.add(key);
          const current = firstByKey.get(key);
          if (!current || current.disabled === true) {
            skipped++;
            continue;
          }
          chosen.push(current);
        }
        if (!chosen.length) return Object.freeze({
          successfulKeys: Object.freeze([]),
          failed: 0,
          failures: Object.freeze([]),
          skipped,
          refreshed: Object.freeze(first)
        });
        const failures = /* @__PURE__ */ new Map();
        const attempted = /* @__PURE__ */ new Map();
        const successfulKeys = [];
        if (id === "character") {
          const native = await importHostModule("/script.js", signal);
          if (typeof native?.deleteCharacter !== "function") {
            throw fail6("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u53EF\u7528\u7684\u539F\u751F\u89D2\u8272\u5361\u5220\u9664\u63A5\u53E3\uFF0C\u672A\u6267\u884C\u5220\u9664\u3002");
          }
          const latest = await listFresh();
          const latestByKey = new Map(latest.map((item) => [String(item.key || ""), item]));
          const freshChosen = chosen.filter((item) => latestByKey.has(String(item.key)));
          skipped += chosen.length - freshChosen.length;
          if (!freshChosen.length) return Object.freeze({
            successfulKeys: Object.freeze([]),
            failed: 0,
            failures: Object.freeze([]),
            skipped,
            refreshed: Object.freeze(latest)
          });
          for (const item of freshChosen) attempted.set(String(item.key), item);
          let operationError = null;
          try {
            const result = await native.deleteCharacter(
              freshChosen.map((item) => String(item.value)),
              { deleteChats: false }
            );
            assertSignal3(signal);
            if (result === false) operationError = "\u9152\u9986\u539F\u751F\u63A5\u53E3\u672A\u786E\u8BA4\u89D2\u8272\u5361\u5220\u9664\u3002";
          } catch (error) {
            if (error?.name === "AbortError" || signal?.aborted) throw abortedError();
            operationError = error?.message || String(error);
          }
          const after2 = await listFresh();
          const afterKeys2 = new Set(after2.map((item) => String(item.key || "")));
          for (const [key, item] of attempted) {
            if (!afterKeys2.has(key)) successfulKeys.push(key);
            else failures.set(key, {
              label: String(item.label || item.value || "\u89D2\u8272\u5361"),
              message: operationError || "\u5220\u9664\u540E\u89D2\u8272\u5361\u4ECD\u5B58\u5728\uFF0C\u672A\u786E\u8BA4\u5220\u9664\u3002"
            });
          }
          return Object.freeze({
            successfulKeys: Object.freeze(successfulKeys),
            failed: failures.size,
            failures: Object.freeze([...failures.values()].map((item) => Object.freeze(item))),
            skipped,
            refreshed: Object.freeze(after2)
          });
        }
        if (id === "preset" || id === "reasoning") {
          const apiId = id === "preset" ? "openai" : "reasoning";
          const currentContext2 = context();
          let manager = currentContext2.getPresetManager?.(apiId) || null;
          if (!manager) {
            const module = await importHostModule("/scripts/preset-manager.js", signal);
            manager = module?.getPresetManager?.(apiId) || null;
          }
          if (typeof manager?.deletePreset !== "function") {
            throw fail6("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u53EF\u7528\u7684\u539F\u751F\u9884\u8BBE\u5220\u9664\u63A5\u53E3\uFF0C\u672A\u6267\u884C\u5220\u9664\u3002");
          }
          for (const item of chosen) {
            assertSignal3(signal);
            const value = String(item.value || "");
            const label = String(item.label || value).trim();
            if (value.toLocaleLowerCase() === "gui" || label.toLocaleLowerCase() === "gui") {
              skipped++;
              continue;
            }
            const latest = await listFresh();
            const current = latest.find((candidate) => String(candidate.key || "") === String(item.key));
            if (!current || current.disabled === true) {
              skipped++;
              continue;
            }
            const latestLabel = String(current.label || current.value || "").trim();
            if (!latestLabel || latestLabel.toLocaleLowerCase() === "gui") {
              skipped++;
              continue;
            }
            const key = String(current.key);
            attempted.set(key, current);
            try {
              const result = await manager.deletePreset(latestLabel);
              assertSignal3(signal);
              if (result === false) failures.set(key, {
                label: latestLabel,
                message: "\u9152\u9986\u539F\u751F\u9884\u8BBE\u7BA1\u7406\u5668\u672A\u786E\u8BA4\u5220\u9664\u3002"
              });
            } catch (error) {
              if (error?.name === "AbortError" || signal?.aborted) throw abortedError();
              failures.set(key, { label: latestLabel, message: error?.message || String(error) });
            }
          }
          const after2 = await listFresh();
          const afterKeys2 = new Set(after2.map((item) => String(item.key || "")));
          for (const [key, item] of attempted) {
            if (!afterKeys2.has(key)) {
              successfulKeys.push(key);
              failures.delete(key);
            } else if (!failures.has(key)) {
              failures.set(key, {
                label: String(item.label || item.value || "\u9884\u8BBE"),
                message: "\u5220\u9664\u540E\u8D44\u6E90\u4ECD\u5B58\u5728\uFF0C\u672A\u786E\u8BA4\u5220\u9664\u3002"
              });
            }
          }
          return Object.freeze({
            successfulKeys: Object.freeze(successfulKeys),
            failed: failures.size,
            failures: Object.freeze([...failures.values()].map((item) => Object.freeze(item))),
            skipped,
            refreshed: Object.freeze(after2)
          });
        }
        if (id === "worldInfo") {
          const native = await importHostModule("/scripts/world-info.js", signal);
          if (typeof native?.deleteWorldInfo !== "function") {
            throw fail6("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u53EF\u7528\u7684\u539F\u751F\u4E16\u754C\u4E66\u5220\u9664\u63A5\u53E3\uFF0C\u672A\u6267\u884C\u5220\u9664\u3002");
          }
          const currentContext2 = context();
          const worldInfo = native.world_info || null;
          const failures2 = /* @__PURE__ */ new Map();
          const successfulKeys2 = [];
          let skipped2 = 0;
          const snapshotExtraLinks = () => Array.isArray(worldInfo?.charLore) ? worldInfo.charLore.map((record) => record && typeof record === "object" ? { ...record, extraBooks: Array.isArray(record.extraBooks) ? [...record.extraBooks] : record.extraBooks } : record) : null;
          const restoreExtraLinks = (snapshot) => {
            if (!snapshot) return;
            if (Array.isArray(worldInfo?.charLore)) worldInfo.charLore.splice(0, worldInfo.charLore.length, ...snapshot);
            else if (worldInfo) worldInfo.charLore = [...snapshot];
          };
          const removeExtraLinks = (name) => {
            const records = worldInfo?.charLore;
            if (!Array.isArray(records)) return false;
            let changed = false;
            for (let index = records.length - 1; index >= 0; index--) {
              const record = records[index];
              if (!Array.isArray(record?.extraBooks) || !record.extraBooks.includes(name)) continue;
              const remaining = record.extraBooks.filter((value) => value !== name);
              if (remaining.length) record.extraBooks = remaining;
              else records.splice(index, 1);
              changed = true;
            }
            return changed;
          };
          const persistExtraLinks = async () => {
            if (typeof currentContext2.saveSettingsDebounced !== "function") {
              throw fail6("\u9152\u9986\u672A\u63D0\u4F9B\u8BBE\u7F6E\u4FDD\u5B58\u63A5\u53E3\uFF1B\u4E3A\u907F\u514D\u7559\u4E0B\u5931\u6548\u7ED1\u5B9A\uFF0C\u5DF2\u53D6\u6D88\u4E16\u754C\u4E66\u5220\u9664\u3002");
            }
            const saved = await currentContext2.saveSettingsDebounced();
            if (saved === false) throw fail6("\u9152\u9986\u672A\u786E\u8BA4\u4E16\u754C\u4E66\u989D\u5916\u7ED1\u5B9A\u6E05\u7406\u5DF2\u4FDD\u5B58\u3002");
          };
          const restoreAndPersist = async (snapshot) => {
            restoreExtraLinks(snapshot);
            try {
              await persistExtraLinks();
              return "";
            } catch (error) {
              return "\uFF1B\u6062\u590D\u539F\u989D\u5916\u7ED1\u5B9A\u65F6\u4FDD\u5B58\u5931\u8D25\uFF1A" + (error?.message || error);
            }
          };
          for (const item of chosen) {
            assertSignal3(signal);
            const latest = await listFresh();
            const current = latest.find((candidate) => String(candidate.key || "") === String(item.key));
            if (!current || current.disabled === true) {
              skipped2++;
              continue;
            }
            const name = String(current.value || "").trim();
            if (!name) {
              skipped2++;
              continue;
            }
            const snapshot = snapshotExtraLinks();
            const changed = removeExtraLinks(name);
            if (changed) {
              try {
                await persistExtraLinks();
              } catch (error) {
                const restoreWarning2 = await restoreAndPersist(snapshot);
                failures2.set(String(current.key), { label: name, message: (error?.message || String(error)) + restoreWarning2 });
                continue;
              }
            }
            const key = String(current.key);
            let operationError = null;
            try {
              const result = await native.deleteWorldInfo(name);
              assertSignal3(signal);
              if (result === false) operationError = "\u9152\u9986\u539F\u751F\u4E16\u754C\u4E66\u63A5\u53E3\u672A\u786E\u8BA4\u5220\u9664\u3002";
            } catch (error) {
              if (error?.name === "AbortError" || signal?.aborted) throw abortedError();
              operationError = error?.message || String(error);
            }
            let after2 = null;
            try {
              after2 = await listFresh();
            } catch (error) {
              operationError ||= "\u5220\u9664\u540E\u65E0\u6CD5\u91CD\u65B0\u8BFB\u53D6\u4E16\u754C\u4E66\u76EE\u5F55\uFF1A" + (error?.message || error);
            }
            const remains = Array.isArray(after2) && after2.some((candidate) => String(candidate.key || "") === key);
            if (Array.isArray(after2) && !remains) {
              successfulKeys2.push(key);
              continue;
            }
            const restoreWarning = changed ? await restoreAndPersist(snapshot) : "";
            failures2.set(key, {
              label: name,
              message: (operationError || "\u5220\u9664\u540E\u4E16\u754C\u4E66\u4ECD\u5B58\u5728\uFF0C\u672A\u786E\u8BA4\u5220\u9664\u3002") + restoreWarning
            });
          }
          const refreshed = await listFresh();
          return Object.freeze({
            successfulKeys: Object.freeze(successfulKeys2),
            failed: failures2.size,
            failures: Object.freeze([...failures2.values()].map((value) => Object.freeze(value))),
            skipped: skipped2,
            refreshed: Object.freeze(refreshed)
          });
        }
        const currentContext = context();
        let executor = currentContext.executeSlashCommandsWithOptions;
        if (typeof executor !== "function") {
          const slashModule = await importHostModule("/scripts/slash-commands.js", signal);
          executor = slashModule?.executeSlashCommandsWithOptions || slashModule?.executeSlashCommands;
        }
        if (typeof executor !== "function") {
          throw fail6("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u53EF\u7528\u7684\u539F\u751F\u659C\u6760\u547D\u4EE4\u6267\u884C\u63A5\u53E3\uFF0C\u672A\u6267\u884C\u8EAB\u4EFD\u5220\u9664\u3002");
        }
        for (const item of chosen) {
          assertSignal3(signal);
          const latest = await listFresh();
          const current = latest.find((candidate) => String(candidate.key || "") === String(item.key));
          if (!current || current.disabled === true) {
            skipped++;
            continue;
          }
          const avatar = String(current.value || "");
          if (!avatar) {
            skipped++;
            continue;
          }
          const key = String(current.key);
          attempted.set(key, current);
          try {
            const command = "/persona-delete persona=" + JSON.stringify(avatar) + " silent=true";
            const result = await executor.call(currentContext, command);
            assertSignal3(signal);
            if (result?.isError) throw new Error(result.errorMessage || "\u9152\u9986\u539F\u751F\u8EAB\u4EFD\u5220\u9664\u547D\u4EE4\u6267\u884C\u5931\u8D25\u3002");
            if (result?.isAborted || result?.isQuietlyAborted) {
              throw new Error(result.abortReason || "\u8EAB\u4EFD\u5220\u9664\u547D\u4EE4\u5DF2\u4E2D\u6B62\u3002");
            }
          } catch (error) {
            if (error?.name === "AbortError" || signal?.aborted) throw abortedError();
            failures.set(key, { label: String(current.label || avatar), message: error?.message || String(error) });
          }
        }
        const after = await listFresh();
        const afterKeys = new Set(after.map((item) => String(item.key || "")));
        for (const [key, item] of attempted) {
          if (!afterKeys.has(key)) {
            successfulKeys.push(key);
            failures.delete(key);
          } else if (!failures.has(key)) {
            failures.set(key, {
              label: String(item.label || item.value || "User \u8EAB\u4EFD"),
              message: "\u5220\u9664\u540E\u8EAB\u4EFD\u4ECD\u5B58\u5728\uFF0C\u672A\u786E\u8BA4\u5220\u9664\u3002"
            });
          }
        }
        return Object.freeze({
          successfulKeys: Object.freeze(successfulKeys),
          failed: failures.size,
          failures: Object.freeze([...failures.values()].map((item) => Object.freeze(item))),
          skipped,
          refreshed: Object.freeze(after)
        });
      } finally {
        catalog.destroy();
      }
    }
    async function listCharacterChatsImpl(avatar, signal) {
      assertAlive();
      assertSignal3(signal);
      const owner = String(avatar || "").trim();
      if (!owner) throw fail6("\u89D2\u8272\u5934\u50CF\u6807\u8BC6\u4E0D\u80FD\u4E3A\u7A7A\u3002");
      const response = await post("/api/chats/search", { query: "", avatar_url: owner, group_id: null }, signal);
      if (!response?.ok) throw fail6("\u8BFB\u53D6\u89D2\u8272\u804A\u5929\u6587\u4EF6\u5931\u8D25\uFF08HTTP " + String(response?.status ?? "\u672A\u77E5") + "\uFF09\u3002");
      const data = await response.json();
      assertSignal3(signal);
      if (!Array.isArray(data)) throw fail6("\u804A\u5929\u6587\u4EF6\u63A5\u53E3\u8FD4\u56DE\u7684\u6570\u636E\u683C\u5F0F\u4E0D\u6B63\u786E\u3002");
      const entries = data.map((item) => {
        const fileName = String(item?.file_name || item?.chatfile || "").trim();
        const chatName = fileName.replace(/\.jsonl$/i, "");
        if (!chatName) return null;
        return Object.freeze({
          key: JSON.stringify([owner, chatName]),
          avatar: owner,
          chatName,
          fileName: fileName.toLowerCase().endsWith(".jsonl") ? fileName : fileName + ".jsonl",
          fileSize: String(item?.file_size || item?.size || ""),
          messageCount: Number(item?.message_count || item?.mes_count || 0) || 0,
          timestamp: parseTimestamp(item?.last_mes ?? item?.mtime ?? item?.last_modified ?? 0),
          preview: String(item?.preview_message || item?.preview || "")
        });
      }).filter(Boolean).sort((a, b) => b.timestamp - a.timestamp);
      return Object.freeze(entries);
    }
    async function listCharacterChatFilesImpl(signal) {
      assertAlive();
      assertSignal3(signal);
      const current = context();
      const characters = Array.isArray(current.characters) ? current.characters : null;
      if (!characters) throw fail6("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u89D2\u8272\u5217\u8868\uFF0C\u65E0\u6CD5\u6279\u91CF\u8BFB\u53D6\u89D2\u8272\u804A\u5929\u6587\u4EF6\u3002");
      const eligible = characters.map((character, index) => ({ character, index })).filter((item) => item.character?.avatar);
      const entries = [];
      const failures = [];
      let cursor = 0;
      const worker = async () => {
        while (cursor < eligible.length) {
          assertSignal3(signal);
          const item = eligible[cursor++];
          const avatar = String(item.character.avatar);
          try {
            const chats = await listCharacterChatsImpl(avatar, signal);
            for (const chat of chats) entries.push({
              ...chat,
              characterId: item.index,
              characterName: String(item.character.name || avatar)
            });
          } catch (error) {
            if (error?.name === "AbortError" || signal?.aborted) throw abortedError();
            failures.push({
              avatar,
              characterName: String(item.character.name || avatar),
              message: error?.message || String(error)
            });
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, eligible.length) }, worker));
      assertSignal3(signal);
      const active = currentChatIdentity();
      const normalized = entries.map((entry) => Object.freeze({
        ...entry,
        isCurrent: active.avatar === entry.avatar && active.chatName === entry.chatName
      })).sort((a, b) => b.timestamp - a.timestamp || a.characterName.localeCompare(b.characterName));
      return Object.freeze({
        entries: Object.freeze(normalized),
        failures: Object.freeze(failures.map((item) => Object.freeze(item))),
        totalCharacters: eligible.length
      });
    }
    function currentChatIdentity(scriptModule = null) {
      let role = null;
      let snapshot = null;
      try {
        role = hostAdapter.getCurrentRole?.() || null;
      } catch {
      }
      try {
        snapshot = hostAdapter.getChatSnapshot?.() || null;
      } catch {
      }
      let currentChatId = String(snapshot?.currentChatId || "");
      if (!currentChatId && typeof scriptModule?.getCurrentChatId === "function") {
        try {
          currentChatId = String(scriptModule.getCurrentChatId() || "");
        } catch {
        }
      }
      return { avatar: String(role?.key || ""), chatName: currentChatId.replace(/\.jsonl$/i, "") };
    }
    async function emitChatDeleted(current, scriptModule, chatName) {
      const eventSource = scriptModule?.eventSource || current?.eventSource;
      const eventTypes = scriptModule?.event_types || current?.eventTypes || current?.event_types;
      const type = eventTypes?.CHAT_DELETED;
      if (eventSource && typeof eventSource.emit === "function" && type) {
        try {
          await eventSource.emit(type, String(chatName || ""));
        } catch {
        }
      }
    }
    function removeGalleryChatPin(current, avatar, chatName) {
      const storage = current?.accountStorage;
      if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") return;
      try {
        const raw = storage.getItem("freesiaGalleryDetailPinnedChats");
        const pinned = typeof raw === "string" ? JSON.parse(raw || "{}") : raw || {};
        const key = JSON.stringify([String(avatar || ""), String(chatName || "")]);
        if (pinned && typeof pinned === "object" && Object.hasOwn(pinned, key)) {
          delete pinned[key];
          storage.setItem("freesiaGalleryDetailPinnedChats", JSON.stringify(pinned));
        }
      } catch {
      }
    }
    async function deleteCharacterChatsImpl(entries, signal) {
      assertAlive();
      assertSignal3(signal);
      const selected = Array.isArray(entries) ? entries : [];
      if (!selected.length) return Object.freeze({
        successfulKeys: Object.freeze([]),
        failed: Object.freeze([]),
        skipped: 0,
        pointerWarnings: Object.freeze([])
      });
      const chosen = [];
      const unique = /* @__PURE__ */ new Set();
      let skipped = 0;
      for (const entry of selected) {
        const avatar = String(entry?.avatar || "").trim();
        const chatName = String(entry?.chatName || "").replace(/\.jsonl$/i, "");
        const identity = JSON.stringify([avatar, chatName]);
        if (!avatar || !chatName || unique.has(identity)) {
          skipped++;
          continue;
        }
        unique.add(identity);
        chosen.push(entry);
      }
      if (!chosen.length) return Object.freeze({
        successfulKeys: Object.freeze([]),
        failed: Object.freeze([]),
        skipped,
        pointerWarnings: Object.freeze([])
      });
      const scriptModule = await importHostModule("/script.js", signal);
      const current = context();
      const byAvatar = /* @__PURE__ */ new Map();
      const failures = [];
      const pointerWarnings = [];
      const successfulKeys = [];
      for (const avatar of new Set(chosen.map((entry) => String(entry?.avatar || "").trim()).filter(Boolean))) {
        assertSignal3(signal);
        try {
          byAvatar.set(avatar, await listCharacterChatsImpl(avatar, signal));
        } catch (error) {
          failures.push({ label: avatar, message: error?.message || String(error) });
        }
      }
      const freshChosen = chosen.filter((entry) => {
        const avatar = String(entry?.avatar || "").trim();
        const chatName = String(entry?.chatName || "").replace(/\.jsonl$/i, "");
        if (!avatar || !chatName || !byAvatar.get(avatar)?.some((item) => item.chatName === chatName)) return false;
        const active = currentChatIdentity(scriptModule);
        return !(active.avatar === avatar && active.chatName === chatName);
      });
      skipped += chosen.length - freshChosen.length;
      for (const entry of freshChosen) {
        assertSignal3(signal);
        const avatar = String(entry.avatar || "").trim();
        const chatName = String(entry.chatName || "").replace(/\.jsonl$/i, "");
        const active = currentChatIdentity(scriptModule);
        if (active.avatar === avatar && active.chatName === chatName) {
          skipped++;
          continue;
        }
        try {
          const liveContext = context();
          const characters = Array.isArray(liveContext.characters) ? liveContext.characters : [];
          let characterId = Number.isInteger(entry.characterId) ? entry.characterId : -1;
          if (characterId < 0 || String(characters[characterId]?.avatar || "") !== avatar) {
            characterId = characters.findIndex((item) => String(item?.avatar || "") === avatar);
          }
          if (characterId < 0) throw fail6("\u627E\u4E0D\u5230\u5BF9\u5E94\u89D2\u8272\u5361\uFF0C\u672A\u6267\u884C\u5220\u9664\u3002");
          const character = characters[characterId];
          let remaining;
          if (typeof scriptModule?.unshallowCharacter === "function") {
            await scriptModule.unshallowCharacter(characterId);
            assertSignal3(signal);
            if (character?.shallow === true) throw fail6("\u89D2\u8272\u804A\u5929\u4FE1\u606F\u5C1A\u672A\u52A0\u8F7D\u5B8C\u6210\uFF0C\u672A\u6267\u884C\u5220\u9664\u3002");
            const activeAfterLoad = currentChatIdentity(scriptModule);
            if (activeAfterLoad.avatar === avatar && activeAfterLoad.chatName === chatName) {
              skipped++;
              continue;
            }
            const response = await post("/api/chats/delete", {
              chatfile: chatName + ".jsonl",
              avatar_url: avatar
            }, signal);
            if (!response?.ok) throw fail6("\u5220\u9664\u89D2\u8272\u804A\u5929\u6587\u4EF6\u5931\u8D25\uFF08HTTP " + String(response?.status ?? "\u672A\u77E5") + "\uFF09\u3002");
            remaining = await listCharacterChatsImpl(avatar, signal);
            if (remaining.some((item) => item.chatName === chatName)) throw fail6("\u9152\u9986\u672A\u786E\u8BA4\u5220\u9664\uFF0C\u6587\u4EF6\u4ECD\u5B58\u5728\u3002");
            const defaultChat = String(character?.chat || "").replace(/\.jsonl$/i, "");
            if (defaultChat === chatName) {
              const nextName = remaining[0]?.chatName || String(character?.name || "\u65B0\u804A\u5929") + " - " + (/* @__PURE__ */ new Date()).toLocaleString();
              try {
                const pointerResponse = await post("/api/characters/merge-attributes", { avatar, chat: nextName }, signal);
                if (!pointerResponse?.ok) throw fail6("HTTP " + String(pointerResponse?.status ?? "\u672A\u77E5"));
                character.chat = nextName;
              } catch (error) {
                if (error?.name === "AbortError" || signal?.aborted) throw abortedError();
                pointerWarnings.push(String(character?.name || avatar) + "\uFF1A" + (error?.message || error));
              }
            }
          } else if (typeof scriptModule?.deleteCharacterChatByName === "function") {
            const activeBeforeFallback = currentChatIdentity(scriptModule);
            if (activeBeforeFallback.avatar === avatar && activeBeforeFallback.chatName === chatName) {
              skipped++;
              continue;
            }
            await scriptModule.deleteCharacterChatByName(characterId, chatName);
            assertSignal3(signal);
            remaining = await listCharacterChatsImpl(avatar, signal);
            if (remaining.some((item) => item.chatName === chatName)) throw fail6("\u9152\u9986\u672A\u786E\u8BA4\u5220\u9664\uFF0C\u6587\u4EF6\u4ECD\u5B58\u5728\u3002");
          } else {
            throw fail6("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u5B89\u5168\u5220\u9664\u804A\u5929\u6587\u4EF6\u6240\u9700\u7684\u539F\u751F\u63A5\u53E3\u3002");
          }
          await emitChatDeleted(liveContext, scriptModule, chatName);
          removeGalleryChatPin(liveContext, avatar, chatName);
          successfulKeys.push(String(entry.key || JSON.stringify([avatar, chatName])));
        } catch (error) {
          if (error?.name === "AbortError" || signal?.aborted) throw abortedError();
          failures.push({
            label: String(entry.characterName || avatar) + " \xB7 " + chatName,
            message: error?.message || String(error)
          });
        }
      }
      return Object.freeze({
        successfulKeys: Object.freeze(successfulKeys),
        failed: Object.freeze(failures),
        skipped,
        pointerWarnings: Object.freeze(pointerWarnings)
      });
    }
    function createModuleView({ id, signal } = {}) {
      assertAlive();
      const ownerId = String(id || "").trim();
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail6("\u65E0\u6548\u6A21\u5757 ID\u3002");
      if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function" || typeof signal.removeEventListener !== "function" || signal.aborted) {
        throw fail6("\u5FC5\u987B\u7ED1\u5B9A\u6709\u6548\u4E14\u5C1A\u672A\u7EC8\u6B62\u7684\u6A21\u5757 AbortSignal\u3002");
      }
      let viewDestroyed = false;
      const onAbort = () => {
        viewDestroyed = true;
      };
      signal.addEventListener("abort", onAbort, { once: true });
      function assertActive() {
        assertAlive();
        if (viewDestroyed || signal.aborted) throw fail6("\u6A21\u5757\u670D\u52A1\u5F15\u7528\u5DF2\u5931\u6548\uFF1A" + ownerId);
      }
      function run(operation, suppliedSignal) {
        assertActive();
        const lease = combineSignals(AbortControllerCtor, signal, suppliedSignal);
        return Promise.resolve().then(() => operation(lease.signal)).finally(lease.dispose);
      }
      return Object.freeze({
        listBackgrounds(options2 = {}) {
          return run(listBackgroundsImpl, options2?.signal);
        },
        deleteBackgrounds(entries, options2 = {}) {
          return run((innerSignal) => deleteBackgroundsImpl(entries, innerSignal), options2?.signal);
        },
        listCharacterChats(avatar, options2 = {}) {
          return run((innerSignal) => listCharacterChatsImpl(avatar, innerSignal), options2?.signal);
        },
        listCharacterChatFiles(options2 = {}) {
          return run(listCharacterChatFilesImpl, options2?.signal);
        },
        deleteCharacterChats(entries, options2 = {}) {
          return run((innerSignal) => deleteCharacterChatsImpl(entries, innerSignal), options2?.signal);
        },
        deleteQuickResources(category, entries, options2 = {}) {
          return run((innerSignal) => deleteQuickResourcesImpl(category, entries, innerSignal), options2?.signal);
        },
        destroy() {
          if (viewDestroyed) return false;
          viewDestroyed = true;
          signal.removeEventListener("abort", onAbort);
          return true;
        }
      });
    }
    return Object.freeze({
      createModuleView,
      destroy() {
        if (destroyed) return false;
        destroyed = true;
        return true;
      }
    });
  }

  // runtime/core/chat-visibility-store.js
  var DB_NAME = "TLEHiddenFloorGuard";
  var DB_VERSION = 1;
  var STORE_NAME = "chats";
  function fail7(message, cause) {
    const error = new Error("[TLE Chat Visibility Store] " + message);
    if (cause !== void 0) error.cause = cause;
    return error;
  }
  function abortError() {
    const error = fail7("\u6A21\u5757\u5DF2\u505C\u7528\uFF0C\u6570\u636E\u5E93\u64CD\u4F5C\u5DF2\u53D6\u6D88\u3002");
    error.name = "AbortError";
    return error;
  }
  function createChatVisibilityStore(options = {}) {
    const factory = options.indexedDB || null;
    let db = null;
    let opening = null;
    let destroyed = false;
    function assertAlive() {
      if (destroyed) throw fail7("Service \u5DF2\u9500\u6BC1\u3002");
    }
    function assertSignal4(signal) {
      assertAlive();
      if (signal?.aborted) throw abortError();
    }
    function open() {
      assertAlive();
      if (db) return Promise.resolve(db);
      if (opening) return opening;
      if (typeof factory?.open !== "function") {
        const error = fail7("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301 IndexedDB\uFF0C\u9690\u85CF\u697C\u5C42\u4FDD\u62A4\u65E0\u6CD5\u542F\u7528\u3002");
        error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
        error.capability = "storage:indexeddb";
        throw error;
      }
      opening = new Promise((resolve, reject) => {
        let request;
        try {
          request = factory.open(DB_NAME, DB_VERSION);
        } catch (error) {
          reject(error);
          return;
        }
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(STORE_NAME)) {
            database.createObjectStore(STORE_NAME, { keyPath: "chatKey" });
          }
        };
        request.onsuccess = () => {
          const database = request.result;
          if (destroyed) {
            try {
              database.close();
            } catch {
            }
            reject(fail7("Service \u5DF2\u9500\u6BC1\uFF0C\u62D2\u7EDD\u4FDD\u7559\u6570\u636E\u5E93\u8FDE\u63A5\u3002"));
            return;
          }
          database.onversionchange = () => {
            try {
              database.close();
            } catch {
            }
            if (db === database) db = null;
          };
          db = database;
          resolve(database);
        };
        request.onerror = () => reject(request.error || fail7("\u9690\u85CF\u697C\u5C42\u4FDD\u62A4\u6570\u636E\u5E93\u6253\u5F00\u5931\u8D25\u3002"));
        request.onblocked = () => reject(fail7("\u9690\u85CF\u697C\u5C42\u4FDD\u62A4\u6570\u636E\u5E93\u88AB\u5176\u4ED6\u9875\u9762\u5360\u7528\uFF0C\u8BF7\u5173\u95ED\u91CD\u590D\u7684\u9152\u9986\u9875\u9762\u540E\u91CD\u8BD5\u3002"));
      }).finally(() => {
        opening = null;
      });
      return opening;
    }
    function transact(mode, operation, signal) {
      assertSignal4(signal);
      return open().then((database) => new Promise((resolve, reject) => {
        assertSignal4(signal);
        let transaction;
        let settled = false;
        const cleanup = () => signal?.removeEventListener?.("abort", onAbort);
        const finish = (error, value) => {
          if (settled) return;
          settled = true;
          cleanup();
          if (error) reject(error);
          else resolve(value);
        };
        const onAbort = () => {
          try {
            transaction?.abort();
          } catch {
          }
          finish(abortError());
        };
        try {
          transaction = database.transaction(STORE_NAME, mode);
          signal?.addEventListener?.("abort", onAbort, { once: true });
          const store = transaction.objectStore(STORE_NAME);
          const request = operation(store);
          let value = null;
          if (request) {
            request.onsuccess = () => {
              value = request.result ?? null;
            };
            request.onerror = () => finish(request.error || fail7("IndexedDB \u8BF7\u6C42\u5931\u8D25\u3002"));
          }
          transaction.oncomplete = () => finish(null, value);
          transaction.onerror = () => finish(transaction.error || fail7("IndexedDB \u4E8B\u52A1\u5931\u8D25\u3002"));
          transaction.onabort = () => finish(signal?.aborted ? abortError() : transaction.error || fail7("IndexedDB \u4E8B\u52A1\u5DF2\u4E2D\u6B62\u3002"));
          if (signal?.aborted) onAbort();
        } catch (error) {
          finish(error);
        }
      }));
    }
    async function read(chatKey, signal) {
      assertSignal4(signal);
      const key = String(chatKey || "");
      if (!key || key.length > 1024) throw fail7("\u804A\u5929\u6807\u8BC6\u65E0\u6548\u3002");
      return transact("readonly", (store) => store.get(key), signal);
    }
    async function write(record, signal) {
      assertSignal4(signal);
      if (!record || typeof record !== "object" || Array.isArray(record) || record.schemaVersion !== 1 || typeof record.chatKey !== "string" || !record.chatKey || record.chatKey.length > 1024 || !Array.isArray(record.records)) {
        throw fail7("\u9690\u85CF\u697C\u5C42\u4FDD\u62A4\u8BB0\u5F55\u683C\u5F0F\u65E0\u6548\u3002");
      }
      const value = {
        schemaVersion: 1,
        chatKey: record.chatKey,
        records: record.records,
        updatedAt: Number.isFinite(Number(record.updatedAt)) ? Number(record.updatedAt) : Date.now()
      };
      await transact("readwrite", (store) => store.put(value), signal);
      assertSignal4(signal);
      return true;
    }
    function createModuleView({ id, signal } = {}) {
      const ownerId = String(id || "").trim();
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail7("\u6A21\u5757 ID \u65E0\u6548\u3002");
      if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function" || signal.aborted) {
        throw fail7("\u5FC5\u987B\u7ED1\u5B9A\u6709\u6548\u4E14\u5C1A\u672A\u7EC8\u6B62\u7684\u6A21\u5757 AbortSignal\u3002");
      }
      let viewDestroyed = false;
      const assertActive = () => {
        assertAlive();
        if (viewDestroyed || signal.aborted) throw abortError();
      };
      return Object.freeze({
        async read(chatKey) {
          assertActive();
          return read(chatKey, signal);
        },
        async write(record) {
          assertActive();
          return write(record, signal);
        },
        destroy() {
          viewDestroyed = true;
          return true;
        }
      });
    }
    return Object.freeze({
      createModuleView,
      destroy() {
        if (destroyed) return false;
        destroyed = true;
        try {
          db?.close();
        } catch {
        }
        db = null;
        return true;
      }
    });
  }

  // runtime/core/chat-tools.js
  var STYLE_ID2 = "tle-v3-chat-tools-style";
  var BUTTON_ID = "tle-chat-tools-toggle";
  var PANEL_ID2 = "tle-chat-tools-panel";
  var SHORTCUTS_EVENT = "tle-session-shortcuts-config-change";
  var BEFORE_TOGGLE_EVENT = "tle-chat-tools-before-toggle";
  var STYLE_TEXT = String.raw`
#${BUTTON_ID} {
  position: fixed;
  inset: calc(env(safe-area-inset-top, 0px) + 4px) 8px auto auto;
  z-index: 10042;
  display: none;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background: var(--SmartThemeBlurTintColor, #282027);
  box-shadow: 0 0 2px rgb(0 0 0 / 22%);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  touch-action: manipulation;
  transition: color .16s ease, background-color .16s ease, transform .16s ease;
}
#${BUTTON_ID}:not([hidden]) { display: grid; }
#${BUTTON_ID}:hover,
#${BUTTON_ID}:focus-visible,
#${BUTTON_ID}[aria-expanded="true"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  outline: none;
}
#${BUTTON_ID}:active { transform: translateY(1px); }

#${PANEL_ID2} {
  position: fixed;
  inset: calc(env(safe-area-inset-top, 0px) + 46px) 8px auto auto;
  z-index: 10043;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 0;
  width: min(460px, calc(100vw - 16px));
  height: auto;
  min-height: 0;
  max-height: min(80dvh, 700px);
  min-width: 0;
  box-sizing: border-box;
  overflow: visible;
  padding-block: 12px;
  text-align: start;
}
#${PANEL_ID2}[hidden] { display: none !important; }
#${PANEL_ID2}[data-page="session.mask"] { height: min(80dvh, 700px); }
#${PANEL_ID2} [hidden] { display: none !important; }
#${PANEL_ID2} .tle-chat-tools-header {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
#${PANEL_ID2} .tle-chat-tools-header > strong {
  flex: 0 0 auto;
  white-space: nowrap;
}
#${PANEL_ID2} .tle-chat-tools-header > [data-chat-tools-close] { flex: 0 0 auto; }
#${PANEL_ID2} .tle-chat-tools-tabs {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
}
#${PANEL_ID2} .tle-chat-tools-page {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  gap: 5px;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}

#${PANEL_ID2} .tle-chat-tools-recent-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
#${PANEL_ID2} .tle-chat-tools-recent-toolbar input { min-width: 0; width: 100%; }
#${PANEL_ID2} .tle-chat-tools-recent-count { white-space: nowrap; opacity: .65; }
#${PANEL_ID2} .tle-chat-tools-recent-root { min-height: 0; overflow: auto; }
#${PANEL_ID2} .tle-recent-chat-list { display: grid; gap: 5px; }
#${PANEL_ID2} .tle-recent-chat-row {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  align-items: center;
  gap: 9px;
  width: 100%;
  min-width: 0;
  padding: 7px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 18%));
  border-radius: 9px;
  color: inherit;
  background: transparent;
  text-align: start;
  cursor: pointer;
}
#${PANEL_ID2} .tle-recent-chat-row:hover,
#${PANEL_ID2} .tle-recent-chat-row:focus-visible,
#${PANEL_ID2} .tle-recent-chat-row[data-current="true"] {
  border-color: var(--SmartThemeQuoteColor, currentColor);
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 8%, transparent);
  outline: none;
}
#${PANEL_ID2} .tle-recent-chat-avatar {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  overflow: hidden;
  border-radius: 8px;
  background: var(--SmartThemeBlurTintColor, rgb(127 127 127 / 12%));
}
#${PANEL_ID2} .tle-recent-chat-avatar img { width: 100%; height: 100%; object-fit: cover; }
#${PANEL_ID2} .tle-recent-chat-copy { display: grid; gap: 3px; min-width: 0; }
#${PANEL_ID2} .tle-recent-chat-title,
#${PANEL_ID2} .tle-recent-chat-preview {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#${PANEL_ID2} .tle-recent-chat-title { display: flex; justify-content: space-between; gap: 8px; font-size: .92em; }
#${PANEL_ID2} .tle-recent-chat-title small { flex: 0 0 auto; opacity: .62; }
#${PANEL_ID2} .tle-recent-chat-preview { font-size: .82em; opacity: .72; }
#${PANEL_ID2} .tle-recent-chat-meta { display: flex; gap: 8px; font-size: .72em; opacity: .58; }
#${PANEL_ID2} .tle-recent-chat-empty { padding: 14px 8px; text-align: center; opacity: .65; }
@media (max-width: 600px) {
  #${PANEL_ID2} .tle-chat-tools-recent-toolbar { grid-template-columns: minmax(0, 1fr) auto auto; }
  #${PANEL_ID2} .tle-chat-tools-recent-count { grid-column: 1 / -1; }
}
@media (max-width: 600px) {
  #${PANEL_ID2} {
    inset-inline: 8px;
    width: auto;
    max-height: min(80dvh, 700px);
  }
}
`;
  function report(onError, error, details = {}) {
    try {
      onError?.(error, details);
    } catch {
    }
  }
  function createChatToolsUI(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    const sessionPages = options.sessionPages || null;
    const chatContextService = options.chatContextService || null;
    const hostAdapter = options.hostAdapter || null;
    const mountTarget = options.mountTarget || hostDocument2?.body || null;
    const onError = typeof options.onError === "function" ? options.onError : null;
    if (!hostWindow2 || !hostDocument2?.createElement || !mountTarget || !sessionPages?.mountUI || !sessionPages?.list || !chatContextService?.createModuleView) {
      throw new Error("[TLE Chat Tools] \u7F3A\u5C11\u5BBF\u4E3B UI\u3001Session Pages \u6216 Chat Context \u670D\u52A1\u3002");
    }
    const AbortControllerCtor = hostWindow2.AbortController;
    if (typeof AbortControllerCtor !== "function") {
      throw new Error("[TLE Chat Tools] \u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301 AbortController\u3002");
    }
    const controller = new AbortControllerCtor();
    const { signal } = controller;
    const chatContext = chatContextService.createModuleView({ id: "core.chat-tools", signal });
    const style = hostDocument2.createElement("style");
    style.id = STYLE_ID2;
    style.textContent = STYLE_TEXT;
    const button = hostDocument2.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.hidden = true;
    button.title = "\u6253\u5F00\u4F1A\u8BDD\u4FA0";
    button.setAttribute("aria-label", "\u6253\u5F00\u4F1A\u8BDD\u4FA0");
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", PANEL_ID2);
    button.setAttribute("aria-expanded", "false");
    button.innerHTML = '<i class="fa-solid fa-ellipsis" aria-hidden="true"></i>';
    const panel = hostDocument2.createElement("section");
    panel.id = PANEL_ID2;
    panel.className = "popup";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "\u4F1A\u8BDD\u4FA0");
    panel.setAttribute("aria-modal", "false");
    panel.dataset.tleChatToolsPanel = "";
    panel.innerHTML = `
    <header class="tle-chat-tools-header">
      <strong>\u4F1A\u8BDD\u4FA0</strong>
      <button type="button" class="menu_button menu_button_icon" data-chat-tools-close aria-label="\u5173\u95ED\u4F1A\u8BDD\u4FA0">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <nav class="tle-chat-tools-tabs" aria-label="\u4F1A\u8BDD\u4FA0\u9875\u9762"></nav>
    <section class="tle-chat-tools-page" data-chat-tools-page="recent" hidden>
      <div class="tle-chat-tools-recent-toolbar">
        <input type="search" class="text_pole" data-tle-recent-search placeholder="\u641C\u7D22\u89D2\u8272\u540D\u3001\u804A\u5929\u540D\u79F0\u6216\u6D88\u606F" autocomplete="off" spellcheck="false" aria-label="\u641C\u7D22\u6700\u8FD1\u804A\u5929">
        <button type="button" class="menu_button" data-tle-recent-current aria-pressed="false">\u5F53\u524D\u89D2\u8272</button>
        <button type="button" class="menu_button menu_button_icon" data-tle-recent-refresh title="\u5237\u65B0\u6700\u8FD1\u804A\u5929" aria-label="\u5237\u65B0\u6700\u8FD1\u804A\u5929">
          <i class="fa-solid fa-rotate" aria-hidden="true"></i>
        </button>
        <small class="tle-chat-tools-recent-count" data-tle-recent-count>\u2014</small>
      </div>
      <div class="tle-chat-tools-recent-root">
        <div class="tle-recent-chat-list" data-tle-recent-list>
          <div class="tle-recent-chat-empty">\u5207\u6362\u5230\u6B64\u9875\u9762\u540E\u8BFB\u53D6\u6700\u8FD1\u804A\u5929</div>
        </div>
      </div>
    </section>
  `;
    const recent = {
      list: panel.querySelector("[data-tle-recent-list]"),
      search: panel.querySelector("[data-tle-recent-search]"),
      refreshButton: panel.querySelector("[data-tle-recent-refresh]"),
      filterButton: panel.querySelector("[data-tle-recent-current]"),
      count: panel.querySelector("[data-tle-recent-count]"),
      items: [],
      onlyCurrent: false,
      requestId: 0,
      loading: false
    };
    let destroyed = false;
    let activePage = "";
    let activeChatKey = "";
    let refreshFrame = 0;
    let refreshTimer = 0;
    let unsubscribePages = null;
    let unsubscribeChat = null;
    let pageUI = null;
    function getSnapshot() {
      try {
        return chatContext.getActive() || null;
      } catch {
        return null;
      }
    }
    function getVisiblePages() {
      try {
        return sessionPages.list().filter((page) => page.visible);
      } catch {
        return [];
      }
    }
    function getRecentIdentity(context) {
      const currentId = typeof context?.getCurrentChatId === "function" ? context.getCurrentChatId() : context?.chatId;
      const characterId = Number(context?.characterId);
      const character = Number.isInteger(characterId) && characterId >= 0 ? context?.characters?.[characterId] : null;
      return {
        chatId: String(currentId || ""),
        groupId: String(context?.groupId || ""),
        avatar: String(character?.avatar || "")
      };
    }
    function readRecentChatSettings(accountStorage) {
      try {
        const raw = accountStorage?.getItem?.("recentChatsSettings");
        const parsed = raw ? JSON.parse(raw) : {};
        const max = Number.parseInt(parsed?.maxDisplayed, 10);
        return { maxDisplayed: Number.isFinite(max) ? Math.min(1e3, Math.max(1, max)) : 15 };
      } catch {
        return { maxDisplayed: 15 };
      }
    }
    function readPinnedRecentChats(accountStorage) {
      try {
        const raw = accountStorage?.getItem?.("pinnedChats");
        const parsed = raw ? JSON.parse(raw) : {};
        const values = Array.isArray(parsed) ? parsed : Object.values(parsed || {});
        return values.filter((item) => item && typeof item.file_name === "string");
      } catch {
        return [];
      }
    }
    function formatRecentDate(timestamp, context) {
      try {
        const value = context?.timestampToMoment?.(timestamp);
        if (value?.format && (typeof value.isValid !== "function" || value.isValid())) {
          return { short: value.format("l"), long: value.format("LL LT") };
        }
      } catch {
      }
      const date = new Date(timestamp);
      if (Number.isNaN(date.getTime())) return { short: "", long: "" };
      return { short: date.toLocaleDateString(), long: date.toLocaleString() };
    }
    async function fetchRecentChatItems() {
      if (!hostAdapter?.getContext || !hostAdapter?.getRequestHeaders || !hostAdapter?.fetch) {
        throw new Error("\u6700\u8FD1\u804A\u5929\u9700\u8981\u53EF\u7528\u7684 ST/TT Host Adapter\u3002");
      }
      const context = hostAdapter.getContext();
      if (!context?.accountStorage) throw new Error("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B\u8D26\u6237\u5B58\u50A8\uFF0C\u65E0\u6CD5\u8BFB\u53D6\u6700\u8FD1\u804A\u5929\u3002");
      const settings = readRecentChatSettings(context.accountStorage);
      const pinned = readPinnedRecentChats(context.accountStorage);
      const response = await hostAdapter.fetch("/api/chats/recent", {
        method: "POST",
        headers: hostAdapter.getRequestHeaders(),
        body: JSON.stringify({ max: settings.maxDisplayed, pinned }),
        cache: "no-cache",
        signal
      });
      if (!response?.ok) throw new Error("\u6700\u8FD1\u804A\u5929\u8BFB\u53D6\u5931\u8D25\uFF08HTTP " + String(response?.status || 0) + "\uFF09\u3002");
      const records = await response.json();
      if (!Array.isArray(records)) throw new Error("\u9152\u9986\u8FD4\u56DE\u7684\u6700\u8FD1\u804A\u5929\u6570\u636E\u683C\u5F0F\u65E0\u6548\u3002");
      const characters = Array.isArray(context.characters) ? context.characters : [];
      const groups = Array.isArray(context.groups) ? context.groups : [];
      return records.map((record) => {
        const character = record?.avatar ? characters.find((item) => item.avatar === record.avatar) : null;
        const group = record?.group ? groups.find((item) => String(item.id) === String(record.group)) : null;
        if (!character && !group) return null;
        const fileName = String(record.file_name || "");
        const chatName = String(record.file_id || fileName.replace(/\.jsonl$/i, ""));
        const isPinned = pinned.some((item) => item.file_name === fileName && String(item.avatar || "") === String(record.avatar || "") && String(item.group || "") === String(record.group || ""));
        const date = formatRecentDate(record.last_mes, context);
        return {
          file_name: fileName,
          chat_name: chatName,
          avatar: String(record.avatar || ""),
          group: String(record.group || ""),
          is_group: Boolean(record.group),
          char_name: character?.name || group?.name || "\u672A\u77E5\u89D2\u8272",
          character_data: character,
          group_data: group,
          date_short: date.short,
          date_long: date.long,
          pinned: isPinned,
          mes: String(record.mes || ""),
          chat_items: Number(record.chat_items) || 0,
          file_size: String(record.file_size || "")
        };
      }).filter(Boolean);
    }
    function createRecentChatRow(item, context, currentIdentity) {
      const row = hostDocument2.createElement("button");
      row.type = "button";
      row.className = "tle-recent-chat-row";
      row.dataset.tleRecentChatItem = "";
      row.dataset.file = item.chat_name;
      row.dataset.avatar = item.avatar;
      row.dataset.group = item.group;
      row.dataset.searchText = [item.char_name, item.chat_name, item.mes, item.file_name].join(" ").toLocaleLowerCase();
      const isCurrent = item.chat_name === currentIdentity.chatId && (item.is_group ? item.group === currentIdentity.groupId : !currentIdentity.groupId && item.avatar === currentIdentity.avatar);
      row.dataset.current = String(isCurrent);
      row.title = isCurrent ? "\u5F53\u524D\u804A\u5929" : "\u70B9\u51FB\u5207\u6362\u5230\u6B64\u804A\u5929";
      row.setAttribute("aria-label", (isCurrent ? "\u5F53\u524D\u804A\u5929\uFF1A" : "\u6253\u5F00\u804A\u5929\uFF1A") + item.char_name + " - " + item.chat_name);
      const avatar = hostDocument2.createElement("span");
      avatar.className = "tle-recent-chat-avatar";
      const thumbnail = item.is_group ? item.group_data?.avatar_url || "" : hostAdapter?.getThumbnailUrl?.("avatar", item.avatar, context) || "";
      if (thumbnail && /^(?:https?:|data:|blob:|\/)/i.test(thumbnail)) {
        const image = hostDocument2.createElement("img");
        image.src = thumbnail;
        image.alt = "";
        image.loading = "lazy";
        avatar.appendChild(image);
      } else {
        const icon = hostDocument2.createElement("i");
        icon.className = item.is_group ? "fa-solid fa-users" : "fa-solid fa-user";
        icon.setAttribute("aria-hidden", "true");
        avatar.appendChild(icon);
      }
      const copy = hostDocument2.createElement("span");
      copy.className = "tle-recent-chat-copy";
      const title = hostDocument2.createElement("span");
      title.className = "tle-recent-chat-title";
      const name = hostDocument2.createElement("strong");
      name.textContent = (item.pinned ? "\u{1F4CC} " : "") + item.char_name + " \u2014 " + item.chat_name;
      const date = hostDocument2.createElement("small");
      date.textContent = isCurrent ? "\u5F53\u524D" : item.date_short;
      date.title = isCurrent ? "\u5F53\u524D\u804A\u5929" : item.date_long;
      title.append(name, date);
      const preview = hostDocument2.createElement("span");
      preview.className = "tle-recent-chat-preview";
      preview.textContent = item.mes || "\uFF08\u6682\u65E0\u6D88\u606F\u9884\u89C8\uFF09";
      const meta = hostDocument2.createElement("span");
      meta.className = "tle-recent-chat-meta";
      meta.textContent = item.chat_items + " \u6761\u6D88\u606F" + (item.file_size ? " \xB7 " + item.file_size : "");
      copy.append(title, preview, meta);
      row.append(avatar, copy);
      return row;
    }
    function filterRecentChatRows() {
      if (!recent.list) return;
      const term = String(recent.search?.value || "").trim().toLocaleLowerCase();
      const context = hostAdapter?.getContext?.() || null;
      const identity = getRecentIdentity(context);
      const rows = [...recent.list.querySelectorAll("[data-tle-recent-chat-item]")];
      let visible = 0;
      for (const row of rows) {
        const matchesSearch = !term || String(row.dataset.searchText || "").includes(term);
        const matchesCurrent = !recent.onlyCurrent || (identity.groupId ? row.dataset.group === identity.groupId : Boolean(identity.avatar) && !row.dataset.group && row.dataset.avatar === identity.avatar);
        const matches = matchesSearch && matchesCurrent;
        row.hidden = !matches;
        if (matches) visible++;
      }
      const empty = recent.list.querySelector("[data-tle-recent-no-results]");
      if (empty) empty.hidden = !term && !recent.onlyCurrent || visible > 0;
      if (recent.count) recent.count.textContent = visible === rows.length ? rows.length + " \u6761" : visible + "/" + rows.length + " \u6761";
    }
    function renderRecentChatRows(items, context) {
      if (!recent.list) return;
      recent.items = items;
      recent.list.replaceChildren();
      if (!items.length) {
        const empty2 = hostDocument2.createElement("div");
        empty2.className = "tle-recent-chat-empty";
        empty2.textContent = "\u6682\u65E0\u6700\u8FD1\u804A\u5929";
        recent.list.appendChild(empty2);
        if (recent.count) recent.count.textContent = "0 \u6761";
        return;
      }
      const identity = getRecentIdentity(context);
      if (recent.filterButton) {
        recent.filterButton.textContent = identity.groupId ? "\u5F53\u524D\u7FA4\u7EC4" : "\u5F53\u524D\u89D2\u8272";
        recent.filterButton.disabled = !identity.groupId && !identity.avatar;
      }
      for (const item of items) recent.list.appendChild(createRecentChatRow(item, context, identity));
      const empty = hostDocument2.createElement("div");
      empty.className = "tle-recent-chat-empty";
      empty.dataset.tleRecentNoResults = "";
      empty.textContent = "\u6CA1\u6709\u5339\u914D\u7684\u804A\u5929";
      empty.hidden = true;
      recent.list.appendChild(empty);
      filterRecentChatRows();
    }
    async function openRecentChatItem(row) {
      if (!row || row.dataset.opening === "true" || !hostAdapter?.importHostModule) return;
      const avatarId = row.dataset.avatar || "";
      const groupId = row.dataset.group || "";
      const fileName = row.dataset.file || "";
      if (!fileName || !avatarId && !groupId) return;
      const initialSnapshot = getSnapshot();
      row.dataset.opening = "true";
      try {
        const scriptModule = await hostAdapter.importHostModule("/script.js");
        if (signal.aborted || scriptModule.isGenerating?.()) {
          throw new Error("\u8BF7\u7B49\u5F85\u5F53\u524D\u751F\u6210\u7ED3\u675F\u540E\u518D\u5207\u6362\u804A\u5929\u3002");
        }
        if (initialSnapshot?.chatKey && getSnapshot()?.chatKey !== initialSnapshot.chatKey) {
          throw new Error("\u5F53\u524D\u804A\u5929\u5DF2\u53D8\u5316\uFF0C\u5DF2\u53D6\u6D88\u5207\u6362\u3002");
        }
        const context = hostAdapter.getContext();
        if (groupId) {
          const group = context.groups?.find((item) => String(item.id) === groupId);
          if (!group) throw new Error("\u627E\u4E0D\u5230\u5BF9\u5E94\u7684\u7FA4\u7EC4\uFF0C\u53EF\u80FD\u5DF2\u88AB\u5220\u9664\u3002");
          const groupModule = await hostAdapter.importHostModule("/scripts/group-chats.js");
          await groupModule.openGroupById(groupId);
          if (String(hostAdapter.getContext()?.groupId || "") !== groupId) {
            throw new Error("\u9152\u9986\u6682\u65F6\u65E0\u6CD5\u5207\u6362\u7FA4\u7EC4\uFF0C\u8BF7\u786E\u8BA4\u5F53\u524D\u804A\u5929\u5DF2\u4FDD\u5B58\u540E\u91CD\u8BD5\u3002");
          }
          scriptModule.setActiveGroup(groupId);
          scriptModule.saveSettingsDebounced();
          if (scriptModule.getCurrentChatId() !== fileName) await groupModule.openGroupChat(groupId, fileName);
        } else {
          const characterId = context.characters?.findIndex((item) => item.avatar === avatarId) ?? -1;
          if (characterId < 0) throw new Error("\u627E\u4E0D\u5230\u5BF9\u5E94\u7684\u89D2\u8272\uFF0C\u53EF\u80FD\u5DF2\u88AB\u5220\u9664\u3002");
          await scriptModule.selectCharacterById(characterId);
          const selectedContext = hostAdapter.getContext();
          const selectedCharacter = selectedContext?.characters?.[Number(selectedContext.characterId)];
          if (selectedCharacter?.avatar !== avatarId || selectedContext?.groupId) {
            throw new Error("\u9152\u9986\u6682\u65F6\u65E0\u6CD5\u5207\u6362\u89D2\u8272\uFF0C\u8BF7\u786E\u8BA4\u5F53\u524D\u804A\u5929\u5DF2\u4FDD\u5B58\u540E\u91CD\u8BD5\u3002");
          }
          scriptModule.setActiveCharacter(avatarId);
          scriptModule.saveSettingsDebounced();
          if (scriptModule.getCurrentChatId() !== fileName) await scriptModule.openCharacterChat(fileName);
        }
        close(false);
      } catch (error) {
        delete row.dataset.opening;
        notify("error", error?.message || "\u5207\u6362\u804A\u5929\u5931\u8D25\u3002");
      }
    }
    async function refreshRecentChats() {
      if (destroyed || signal.aborted || panel.hidden || activePage !== "recent" || recent.loading) return false;
      const requestId = ++recent.requestId;
      recent.loading = true;
      if (recent.refreshButton) recent.refreshButton.disabled = true;
      if (recent.list) {
        const loading = hostDocument2.createElement("div");
        loading.className = "tle-recent-chat-empty";
        loading.textContent = "\u6B63\u5728\u8BFB\u53D6\u6700\u8FD1\u804A\u5929\u2026";
        recent.list.replaceChildren(loading);
      }
      try {
        const context = hostAdapter?.getContext?.();
        if (!context) throw new Error("\u65E0\u6CD5\u8BFB\u53D6\u9152\u9986\u4E0A\u4E0B\u6587\u3002");
        const items = await fetchRecentChatItems();
        if (requestId !== recent.requestId || destroyed || signal.aborted || activePage !== "recent") return false;
        renderRecentChatRows(items, context);
        return true;
      } catch (error) {
        if (requestId !== recent.requestId || destroyed || signal.aborted || activePage !== "recent") return false;
        if (recent.list) {
          const message = hostDocument2.createElement("div");
          message.className = "tle-recent-chat-empty";
          message.textContent = error?.message || "\u6700\u8FD1\u804A\u5929\u8BFB\u53D6\u5931\u8D25\u3002";
          recent.list.replaceChildren(message);
        }
        if (recent.count) recent.count.textContent = "\u8BFB\u53D6\u5931\u8D25";
        return false;
      } finally {
        if (requestId === recent.requestId) {
          recent.loading = false;
          if (recent.refreshButton) recent.refreshButton.disabled = false;
        }
      }
    }
    function getDefaultPage() {
      const pages = getVisiblePages();
      return pages.find((page) => page.id === "recent")?.id || pages.find((page) => page.id === "session.floor")?.id || pages[0]?.id || "";
    }
    function isBlockingSurface() {
      const body = hostDocument2.body;
      return body?.dataset?.tleOverlay === "open" || body?.hasAttribute("data-tle-external-surface") === true;
    }
    function notify(type, message) {
      const text = String(message || "");
      const toastr = hostWindow2.toastr;
      const toast = toastr?.[String(type || "info")];
      if (typeof toast === "function") {
        try {
          toast.call(toastr, text, "TLE \u4F1A\u8BDD\u4FA0");
          return true;
        } catch {
        }
      }
      try {
        hostWindow2.console?.[type === "error" ? "error" : "info"]?.("[TLE \u4F1A\u8BDD\u4FA0] " + text);
      } catch {
      }
      return false;
    }
    function close(restoreFocus = false) {
      if (destroyed) return false;
      const wasOpen = !panel.hidden;
      panel.hidden = true;
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-label", "\u6253\u5F00\u4F1A\u8BDD\u4FA0");
      button.title = "\u6253\u5F00\u4F1A\u8BDD\u4FA0";
      if (restoreFocus && button.isConnected && !button.hidden) {
        try {
          button.focus({ preventScroll: true });
        } catch {
          try {
            button.focus();
          } catch {
          }
        }
      }
      return wasOpen;
    }
    function open() {
      if (destroyed || signal.aborted) return false;
      const snapshot = getSnapshot();
      if (!snapshot || isBlockingSurface()) return false;
      const page = getDefaultPage();
      if (!page) return false;
      activeChatKey = String(snapshot.chatKey || "");
      activePage = page;
      if (!pageUI?.setActive(page)) return false;
      panel.hidden = false;
      if (activePage === "recent") void refreshRecentChats();
      button.setAttribute("aria-expanded", "true");
      button.setAttribute("aria-label", "\u5173\u95ED\u4F1A\u8BDD\u4FA0");
      button.title = "\u5173\u95ED\u4F1A\u8BDD\u4FA0";
      return true;
    }
    function toggle() {
      if (destroyed || signal.aborted) return false;
      return panel.hidden ? open() : close(false);
    }
    function scheduleRefresh() {
      if (destroyed || signal.aborted || refreshFrame || refreshTimer) return;
      if (typeof hostWindow2.requestAnimationFrame === "function") {
        refreshFrame = hostWindow2.requestAnimationFrame(() => {
          refreshFrame = 0;
          refreshNow();
        });
      } else {
        refreshTimer = hostWindow2.setTimeout(() => {
          refreshTimer = 0;
          refreshNow();
        }, 16);
      }
    }
    function refreshNow() {
      if (destroyed || signal.aborted) return false;
      const snapshot = getSnapshot();
      const available = Boolean(snapshot && getVisiblePages().length);
      const hidden = !available || isBlockingSurface();
      button.dataset.tleChatContextAvailable = String(Boolean(snapshot));
      button.dataset.tleChatToolsEnabled = "true";
      if (button.hidden !== hidden) button.hidden = hidden;
      if (!panel.hidden && (!snapshot || isBlockingSurface() || activeChatKey && String(snapshot.chatKey || "") !== activeChatKey)) {
        close(false);
      }
      return !hidden;
    }
    function onButtonClick(event) {
      if (destroyed || signal.aborted) return;
      const beforeToggle = new hostWindow2.CustomEvent(BEFORE_TOGGLE_EVENT, {
        bubbles: false,
        cancelable: true,
        detail: Object.freeze({
          event,
          toggle,
          close: () => close(false),
          notify
        })
      });
      button.dispatchEvent(beforeToggle);
      if (beforeToggle.defaultPrevented) {
        event.preventDefault();
        return;
      }
      toggle();
    }
    function onPanelClick(event) {
      if (event.target?.closest?.("[data-chat-tools-close]")) {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      }
    }
    function onOutsidePointerDown(event) {
      if (panel.hidden) return;
      const target = event.target;
      if (target?.closest?.("#" + PANEL_ID2 + ", #" + BUTTON_ID)) return;
      close(false);
    }
    function onEscape(event) {
      if (event.key === "Escape" && !panel.hidden) close(true);
    }
    function onProtectedDrawerPress(event) {
      const target = event.target;
      if (!target?.closest) return;
      if (target.closest("#" + BUTTON_ID + ", #" + PANEL_ID2 + ", .tle-session-shortcuts-rail, [data-tle-session-shortcut]")) {
        event.stopPropagation();
      }
    }
    function onChatLifecycle(event) {
      if (["chat-changed", "chat-loaded", "chat-root-changed"].includes(event?.type)) {
        const snapshot = getSnapshot();
        if (!snapshot || activeChatKey && String(snapshot.chatKey || "") !== activeChatKey) close(false);
      }
      scheduleRefresh();
    }
    button.addEventListener("click", onButtonClick, { signal });
    panel.addEventListener("click", onPanelClick, { signal });
    recent.search?.addEventListener("input", filterRecentChatRows, { signal });
    recent.refreshButton?.addEventListener("click", () => void refreshRecentChats(), { signal });
    recent.filterButton?.addEventListener("click", () => {
      recent.onlyCurrent = !recent.onlyCurrent;
      recent.filterButton?.setAttribute("aria-pressed", String(recent.onlyCurrent));
      filterRecentChatRows();
    }, { signal });
    recent.list?.addEventListener("click", (event) => {
      const row = event.target?.closest?.("[data-tle-recent-chat-item]");
      if (row && recent.list.contains(row)) void openRecentChatItem(row);
    }, { signal });
    hostDocument2.addEventListener("pointerdown", onOutsidePointerDown, true);
    hostDocument2.addEventListener("keydown", onEscape);
    hostDocument2.addEventListener("touchstart", onProtectedDrawerPress, true);
    hostDocument2.addEventListener("mousedown", onProtectedDrawerPress, true);
    hostDocument2.addEventListener(SHORTCUTS_EVENT, scheduleRefresh);
    hostWindow2.addEventListener("resize", scheduleRefresh);
    mountTarget.append(style, button, panel);
    const unregisterRecentPage = sessionPages.register({
      id: "recent",
      label: "\u6700\u8FD1\u804A\u5929",
      order: 0,
      onActivate() {
        void refreshRecentChats();
      }
    });
    pageUI = sessionPages.mountUI(panel, {
      getActivePage: () => activePage,
      onFallback: (id) => {
        activePage = id;
      },
      onSelect: (id) => {
        activePage = id;
      }
    });
    unsubscribePages = sessionPages.subscribe(scheduleRefresh);
    unsubscribeChat = chatContext.subscribeLifecycle(onChatLifecycle);
    scheduleRefresh();
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      close(false);
      if (refreshFrame && typeof hostWindow2.cancelAnimationFrame === "function") {
        hostWindow2.cancelAnimationFrame(refreshFrame);
      }
      if (refreshTimer) hostWindow2.clearTimeout(refreshTimer);
      refreshFrame = 0;
      refreshTimer = 0;
      try {
        controller.abort();
      } catch {
      }
      try {
        unsubscribePages?.();
      } catch {
      }
      try {
        unsubscribeChat?.();
      } catch {
      }
      try {
        chatContext.destroy?.();
      } catch {
      }
      unsubscribePages = null;
      unsubscribeChat = null;
      try {
        pageUI?.destroy();
      } catch (error) {
        report(onError, error, { type: "chat-tools-ui-destroy" });
      }
      pageUI = null;
      recent.requestId++;
      try {
        unregisterRecentPage?.();
      } catch {
      }
      hostDocument2.removeEventListener("pointerdown", onOutsidePointerDown, true);
      hostDocument2.removeEventListener("keydown", onEscape);
      hostDocument2.removeEventListener("touchstart", onProtectedDrawerPress, true);
      hostDocument2.removeEventListener("mousedown", onProtectedDrawerPress, true);
      hostDocument2.removeEventListener(SHORTCUTS_EVENT, scheduleRefresh);
      hostWindow2.removeEventListener("resize", scheduleRefresh);
      button.remove();
      panel.remove();
      style.remove();
      return true;
    }
    return Object.freeze({
      button,
      panel,
      open,
      close,
      toggle,
      refresh: refreshNow,
      destroy,
      getStatus() {
        return Object.freeze({
          destroyed,
          open: !panel.hidden,
          visible: !button.hidden,
          activePage: activePage || null,
          chatKey: activeChatKey || null
        });
      }
    });
  }

  // runtime/core/engine-panel.js
  var STYLE_ID3 = "tle-v3-engine-panel-style";
  var STYLE2 = `
.tle-v3-engine-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: min(760px, calc(100vw - 28px));
  max-height: min(86dvh, 820px);
  margin: 5vh auto;
  padding: 18px;
  overflow: auto;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeChatTintColor, #25212a));
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 24%));
  border-radius: 14px;
  box-shadow: 0 14px 48px rgb(0 0 0 / 28%);
  z-index: 10050;
}
.tle-v3-engine-panel[hidden] { display: none !important; }
.tle-v3-engine-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.tle-v3-engine-panel-header h2 { margin: 0; font-size: 1.12rem; }
.tle-v3-engine-panel-header p { margin: 3px 0 0; font-size: .82rem; opacity: .68; }
.tle-v3-engine-panel-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.tle-v3-engine-panel-stat {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 20%));
  border-radius: 10px;
}
.tle-v3-engine-panel-stat small { opacity: .65; }
.tle-v3-engine-panel-stat strong { overflow-wrap: anywhere; }
.tle-v3-engine-panel-section { display: grid; gap: 8px; min-width: 0; }
.tle-v3-engine-panel-section h3 { margin: 0; font-size: .94rem; }
.tle-v3-engine-panel-field { display: grid; gap: 5px; min-width: 0; }
.tle-v3-engine-panel-field label { font-size: .82em; opacity: .72; }
.tle-v3-engine-panel-field select { width: 100%; min-width: 0; }
.tle-v3-engine-panel-modules { display: grid; gap: 5px; }
.tle-v3-engine-panel-module {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 16%));
  border-radius: 8px;
}
.tle-v3-engine-panel-module strong { min-width: 0; overflow-wrap: anywhere; }
.tle-v3-engine-panel-module small { display: block; margin-top: 2px; opacity: .65; }
.tle-v3-engine-panel-status { min-height: 1.3em; font-size: .82rem; opacity: .75; }
.tle-v3-engine-panel-actions { display: flex; flex-wrap: wrap; gap: 8px; }
@media (max-width: 560px) {
  .tle-v3-engine-panel { width: calc(100vw - 16px); margin: 8px auto; padding: 12px; }
  .tle-v3-engine-panel-summary { grid-template-columns: 1fr; }
}
`;
  function makeNode(document, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== void 0) node.textContent = String(text);
    return node;
  }
  function createEnginePanelUI(options = {}) {
    const hostWindow2 = options.hostWindow;
    const hostDocument2 = options.hostDocument || hostWindow2?.document;
    const uiRoot = options.uiRoot;
    const surfaces = options.surfaces;
    const router = options.router;
    const navigation = options.navigation;
    if (!hostWindow2 || !hostDocument2?.createElement || !uiRoot?.mount || !surfaces?.register || !surfaces?.acquireExclusive || !router?.register || !navigation?.register) {
      throw new Error("[TLE Engine Panel] \u7F3A\u5C11 Core UI\u3001Surface \u6216 Navigation \u670D\u52A1\u3002");
    }
    const style = hostDocument2.createElement("style");
    style.id = STYLE_ID3;
    style.textContent = STYLE2;
    hostDocument2.head?.appendChild(style);
    const panel = makeNode(hostDocument2, "section", "tle-v3-engine-panel");
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-label", "TLE \u63A7\u5236\u4E2D\u5FC3");
    panel.dataset.tleEnginePanel = "";
    const header = makeNode(hostDocument2, "header", "tle-v3-engine-panel-header");
    const heading = hostDocument2.createElement("div");
    heading.append(
      makeNode(hostDocument2, "h2", "", "Tavern Layout Engine"),
      makeNode(hostDocument2, "p", "", "Core API v3 \xB7 Runtime \u63A7\u5236\u4E2D\u5FC3")
    );
    const closeButton = makeNode(hostDocument2, "button", "menu_button menu_button_icon");
    closeButton.type = "button";
    closeButton.dataset.tleEngineClose = "";
    closeButton.setAttribute("aria-label", "\u5173\u95ED TLE \u63A7\u5236\u4E2D\u5FC3");
    closeButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
    header.append(heading, closeButton);
    const summary = makeNode(hostDocument2, "div", "tle-v3-engine-panel-summary");
    const coreStat = makeNode(hostDocument2, "div", "tle-v3-engine-panel-stat");
    coreStat.append(makeNode(hostDocument2, "small", "", "Core \u7248\u672C"));
    const coreVersion = makeNode(hostDocument2, "strong", "", "\u8BFB\u53D6\u4E2D\u2026");
    coreStat.appendChild(coreVersion);
    const apiStat = makeNode(hostDocument2, "div", "tle-v3-engine-panel-stat");
    apiStat.append(makeNode(hostDocument2, "small", "", "Runtime API"));
    const apiVersion = makeNode(hostDocument2, "strong", "", "v3");
    apiStat.appendChild(apiVersion);
    const loaderStat = makeNode(hostDocument2, "div", "tle-v3-engine-panel-stat");
    loaderStat.append(makeNode(hostDocument2, "small", "", "Loader"));
    const loaderVersion = makeNode(hostDocument2, "strong", "", "Remote Loader \u7BA1\u7406");
    loaderStat.appendChild(loaderVersion);
    summary.append(coreStat, apiStat, loaderStat);
    const navigationSection = makeNode(hostDocument2, "section", "tle-v3-engine-panel-section");
    navigationSection.appendChild(makeNode(hostDocument2, "h3", "", "\u4FA7\u8FB9\u5BFC\u822A"));
    const navigationField = makeNode(hostDocument2, "div", "tle-v3-engine-panel-field");
    const navigationLabel = makeNode(hostDocument2, "label", "", "\u5BFC\u822A\u663E\u793A\u6A21\u5F0F");
    const navigationMode = hostDocument2.createElement("select");
    navigationMode.dataset.tleEngineNavigationMode = "";
    for (const [value, label] of [
      ["icons", "\u4EC5\u56FE\u6807"],
      ["labels", "\u56FE\u6807 + \u6587\u5B57"],
      ["info", "\u4FE1\u606F\u7AD9"]
    ]) {
      const option = hostDocument2.createElement("option");
      option.value = value;
      option.textContent = label;
      navigationMode.appendChild(option);
    }
    navigationLabel.htmlFor = "tle-v3-engine-navigation-mode";
    navigationMode.id = "tle-v3-engine-navigation-mode";
    navigationField.append(navigationLabel, navigationMode);
    navigationSection.appendChild(navigationField);
    const section = makeNode(hostDocument2, "section", "tle-v3-engine-panel-section");
    section.appendChild(makeNode(hostDocument2, "h3", "", "Runtime \u529F\u80FD\u5305"));
    const modules = makeNode(hostDocument2, "div", "tle-v3-engine-panel-modules");
    section.appendChild(modules);
    const actions = makeNode(hostDocument2, "div", "tle-v3-engine-panel-actions");
    const refreshButton = makeNode(hostDocument2, "button", "menu_button", "\u5237\u65B0\u72B6\u6001");
    refreshButton.type = "button";
    refreshButton.dataset.tleEngineRefresh = "";
    const updateButton = makeNode(hostDocument2, "button", "menu_button", "\u68C0\u67E5\u5E76\u4FEE\u590D\u529F\u80FD\u5305");
    updateButton.type = "button";
    updateButton.dataset.tleEngineUpdate = "";
    actions.append(refreshButton, updateButton);
    const status = makeNode(hostDocument2, "div", "tle-v3-engine-panel-status");
    status.setAttribute("role", "status");
    panel.append(header, summary, navigationSection, section, actions, status);
    let destroyed = false;
    let busy = false;
    let lease = null;
    const unmount = uiRoot.mount("engine-hub", panel);
    const unregisterSurface = surfaces.register("engine-hub", panel);
    const unregisterRoute = router.register("engine-hub", open);
    const unregisterNavigation = navigation.register({
      id: "engine-hub",
      label: "TLE \u63A7\u5236\u4E2D\u5FC3",
      icon: "fa-solid fa-gears",
      routeId: "engine-hub",
      order: 5
    });
    function getLoaderLabel() {
      try {
        const testLoader = hostWindow2.__TLE_REMOTE_LOADER_TEST_V1__;
        const stableLoader = hostWindow2.__TLE_REMOTE_LOADER_STABLE_V1__;
        const info = testLoader?.getInfo?.() || stableLoader?.getInfo?.() || null;
        const version2 = info?.version || info?.loaderVersion || info?.diagnostics?.loaderVersion;
        const channel = info?.channel || info?.diagnostics?.channel;
        if (version2) return "v" + version2 + (channel ? " \xB7 " + channel : "");
      } catch {
      }
      return "Remote Loader \u7BA1\u7406";
    }
    function renderModules() {
      const result = typeof options.getModuleStatus === "function" ? options.getModuleStatus() : [];
      const list = Array.isArray(result) ? result : [];
      modules.replaceChildren();
      if (!list.length) {
        modules.appendChild(makeNode(hostDocument2, "div", "tle-v3-engine-panel-status", "\u5F53\u524D\u5C1A\u672A\u8BFB\u53D6\u5230\u529F\u80FD\u5305\u72B6\u6001\u3002"));
        return;
      }
      for (const item of list) {
        const row = makeNode(hostDocument2, "div", "tle-v3-engine-panel-module");
        const copy = hostDocument2.createElement("div");
        const label = makeNode(hostDocument2, "strong", "", item.id || "unknown");
        const meta = makeNode(hostDocument2, "small", "", [
          item.version ? "v" + item.version : "",
          item.enabled === false ? "\u5DF2\u505C\u7528" : ""
        ].filter(Boolean).join(" \xB7 ") || "\u7248\u672C\u4FE1\u606F\u672A\u63D0\u4F9B");
        copy.append(label, meta);
        const state = makeNode(hostDocument2, "span", "", item.status || (item.enabled === false ? "inactive" : "unknown"));
        row.append(copy, state);
        modules.appendChild(row);
      }
    }
    function refresh() {
      if (destroyed) return false;
      coreVersion.textContent = "v" + String(options.getCoreVersion?.() || "\u2014");
      apiVersion.textContent = "v" + String(options.getApiVersion?.() || 3);
      loaderVersion.textContent = getLoaderLabel();
      navigationMode.value = navigation.getMode();
      renderModules();
      return true;
    }
    function open() {
      if (destroyed) return false;
      if (lease && !lease.released) return true;
      panel.hidden = false;
      try {
        lease = surfaces.acquireExclusive("engine-hub");
        refresh();
        status.textContent = "Runtime \u72B6\u6001\u5DF2\u5237\u65B0\u3002";
        return true;
      } catch (error) {
        panel.hidden = true;
        lease = null;
        status.textContent = error?.message || "\u65E0\u6CD5\u6253\u5F00 TLE \u63A7\u5236\u4E2D\u5FC3\u3002";
        return false;
      }
    }
    function close() {
      if (destroyed) return false;
      const wasOpen = Boolean(lease && !lease.released);
      panel.hidden = true;
      try {
        lease?.release?.();
      } catch {
      }
      lease = null;
      return wasOpen;
    }
    async function update() {
      if (destroyed || busy) return false;
      if (typeof options.updatePackages !== "function") {
        status.textContent = "Package Updater \u5C1A\u672A\u5C31\u7EEA\u3002";
        return false;
      }
      busy = true;
      updateButton.disabled = true;
      refreshButton.disabled = true;
      status.textContent = "\u6B63\u5728\u68C0\u67E5\u5E76\u4FEE\u590D\u8FDC\u7A0B Runtime \u529F\u80FD\u5305\u2026";
      try {
        const result = await options.updatePackages();
        const failed = Array.isArray(result?.failed) ? result.failed : [];
        status.textContent = failed.length ? "\u66F4\u65B0\u5B8C\u6210\uFF0C\u4F46\u6709 " + failed.length + " \u4E2A\u529F\u80FD\u5305\u5931\u8D25\uFF1B\u8BF7\u67E5\u770B\u8BCA\u65AD\u4FE1\u606F\u3002" : "\u8FDC\u7A0B Runtime \u68C0\u67E5\u5B8C\u6210\u3002";
        refresh();
        return failed.length === 0;
      } catch (error) {
        status.textContent = "\u66F4\u65B0\u5931\u8D25\uFF1A" + (error?.message || error);
        return false;
      } finally {
        busy = false;
        updateButton.disabled = false;
        refreshButton.disabled = false;
      }
    }
    navigationMode.addEventListener("change", () => {
      try {
        navigation.setMode(navigationMode.value);
        status.textContent = "\u5BFC\u822A\u663E\u793A\u6A21\u5F0F\u5DF2\u66F4\u65B0\u3002";
      } catch (error) {
        navigationMode.value = navigation.getMode();
        status.textContent = error?.message || "\u5BFC\u822A\u663E\u793A\u6A21\u5F0F\u66F4\u65B0\u5931\u8D25\u3002";
      }
    });
    const onClick = (event) => {
      if (event.target?.closest?.("[data-tle-engine-close]")) {
        event.preventDefault();
        close();
      } else if (event.target?.closest?.("[data-tle-engine-refresh]")) {
        event.preventDefault();
        refresh();
        status.textContent = "Runtime \u72B6\u6001\u5DF2\u5237\u65B0\u3002";
      } else if (event.target?.closest?.("[data-tle-engine-update]")) {
        event.preventDefault();
        void update();
      }
    };
    panel.addEventListener("click", onClick);
    function destroy() {
      if (destroyed) return false;
      close();
      destroyed = true;
      panel.removeEventListener("click", onClick);
      try {
        unregisterNavigation?.();
      } catch {
      }
      try {
        unregisterRoute?.();
      } catch {
      }
      try {
        unregisterSurface?.();
      } catch {
      }
      try {
        unmount?.();
      } catch {
      }
      style.remove();
      return true;
    }
    return Object.freeze({ open, close, refresh, update, destroy, get element() {
      return panel;
    }, get isOpen() {
      return !panel.hidden;
    } });
  }

  // runtime/core/index.js
  var ID_PATTERN3 = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
  var VERSION_PATTERN2 = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
  var SERVICE_PATTERN = /^[a-z][a-z0-9.-]{0,95}$/;
  var EVENT_PATTERN = /^(?:core|host):[a-z][a-z0-9:._-]{0,120}$/;
  var PERMISSION_PATTERN = /^(?:settings:(?:read|write)|events:subscribe|service:[a-z][a-z0-9.-]{0,95})$/;
  function createCoreRuntime(options = {}) {
    const coreVersion = String(options.coreVersion || "0.1.0");
    const apiVersion = 3;
    const AbortControllerCtor = options.AbortController || globalThis.AbortController;
    const storage = options.storage || null;
    const onError = typeof options.onError === "function" ? options.onError : () => {
    };
    const now = typeof options.now === "function" ? options.now : () => (/* @__PURE__ */ new Date()).toISOString();
    const modules = /* @__PURE__ */ new Map();
    const listeners = /* @__PURE__ */ new Map();
    const activeOrder = [];
    const serviceViews = /* @__PURE__ */ new WeakMap();
    let destroyed = false;
    let listenerSequence = 0;
    if (typeof AbortControllerCtor !== "function") throw new Error("[TLE Core v3] AbortController \u4E0D\u53EF\u7528\u3002");
    const services = /* @__PURE__ */ Object.create(null);
    for (const [id, service] of Object.entries(options.services || {})) {
      if (!SERVICE_PATTERN.test(id)) throw new Error("[TLE Core v3] \u65E0\u6548 service ID\uFF1A" + id);
      if (!service || typeof service !== "object" || Array.isArray(service)) {
        throw new Error("[TLE Core v3] service \u5FC5\u987B\u662F\u5BF9\u8C61\uFF1A" + id);
      }
      services[id] = Object.isFrozen(service) ? service : Object.freeze(service);
    }
    Object.freeze(services);
    function makeError(message, cause) {
      const error = new Error("[TLE Core v3] " + message);
      if (cause !== void 0) error.cause = cause;
      return error;
    }
    function report2(error, details = {}) {
      try {
        onError(error instanceof Error ? error : new Error(String(error)), Object.freeze({ ...details }));
      } catch {
      }
    }
    function assertAlive() {
      if (destroyed) throw makeError("Runtime \u5DF2\u9500\u6BC1\u3002");
    }
    function requireRecord(id) {
      const record = modules.get(String(id));
      if (!record) throw makeError("\u672A\u6CE8\u518C\u529F\u80FD\u5305\uFF1A" + id);
      return record;
    }
    function snapshot(record) {
      return Object.freeze({
        id: record.definition.id,
        name: record.definition.name,
        version: record.definition.version,
        apiVersion,
        settingsSchemaVersion: record.definition.settingsSchemaVersion,
        enabledByDefault: record.definition.enabledByDefault,
        enabled: record.enabled,
        status: record.status === "registered" && record.enabled === false ? "inactive" : record.status,
        error: record.error,
        startedAt: record.startedAt,
        stoppedAt: record.stoppedAt
      });
    }
    function validateDefinition(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw makeError("\u529F\u80FD\u5305\u5B9A\u4E49\u5FC5\u987B\u662F\u5BF9\u8C61\u3002");
      if (Object.prototype.hasOwnProperty.call(input, "dependencies") || Object.prototype.hasOwnProperty.call(input, "parentId") || Object.prototype.hasOwnProperty.call(input, "parent_id")) {
        throw makeError("Core API v3 \u7981\u6B62\u529F\u80FD\u5305\u4F9D\u8D56\u3001\u7236\u5B50\u6A21\u5757\u548C\u9690\u5F0F\u542F\u52A8\u94FE\u3002");
      }
      const id = String(input.id || "").trim();
      const name = String(input.name || id).trim();
      const version2 = String(input.version || "").trim();
      const permissions = input.permissions === void 0 ? [] : input.permissions;
      const settingsSchemaVersion = input.settingsSchemaVersion === void 0 ? 1 : Number(input.settingsSchemaVersion);
      if (!ID_PATTERN3.test(id)) throw makeError("\u65E0\u6548\u529F\u80FD\u5305 ID\uFF1A" + id);
      if (!name || name.length > 100) throw makeError("\u529F\u80FD\u5305\u540D\u79F0\u5FC5\u987B\u4E3A 1\u2013100 \u4E2A\u5B57\u7B26\uFF1A" + id);
      if (!VERSION_PATTERN2.test(version2)) throw makeError("\u529F\u80FD\u5305\u7248\u672C\u53F7\u65E0\u6548\uFF1A" + id + "@" + version2);
      if (input.apiVersion !== apiVersion) throw makeError("\u529F\u80FD\u5305 " + id + " \u5FC5\u987B\u4F7F\u7528 Core API v" + apiVersion + "\u3002");
      if (!Array.isArray(permissions) || permissions.some((value) => !PERMISSION_PATTERN.test(String(value)))) {
        throw makeError("\u529F\u80FD\u5305 " + id + " \u58F0\u660E\u4E86\u65E0\u6548\u6743\u9650\u3002");
      }
      if (new Set(permissions).size !== permissions.length) throw makeError("\u529F\u80FD\u5305 " + id + " \u7684\u6743\u9650\u4E0D\u5F97\u91CD\u590D\u3002");
      if (!Number.isInteger(settingsSchemaVersion) || settingsSchemaVersion < 1) {
        throw makeError("\u529F\u80FD\u5305 " + id + " \u7684 settingsSchemaVersion \u5FC5\u987B\u662F\u6B63\u6574\u6570\u3002");
      }
      if (typeof input.init !== "function") throw makeError("\u529F\u80FD\u5305 " + id + " \u7F3A\u5C11 init(context)\u3002");
      return Object.freeze({
        id,
        name,
        version: version2,
        settingsSchemaVersion,
        enabledByDefault: input.enabledByDefault === true,
        permissions: Object.freeze([...permissions]),
        init: input.init
      });
    }
    function requirePermission(record, permission) {
      if (!record.definition.permissions.includes(permission)) {
        throw makeError("\u529F\u80FD\u5305 " + record.definition.id + " \u672A\u58F0\u660E\u6743\u9650\uFF1A" + permission);
      }
    }
    function assertLease(record, generation) {
      if (destroyed || record.generation !== generation || !record.controller || record.controller.signal.aborted || record.status !== "starting" && record.status !== "active") {
        throw makeError("\u529F\u80FD\u5305 " + record.definition.id + " \u7684\u8FD0\u884C\u65F6\u5F15\u7528\u5DF2\u5931\u6548\u3002");
      }
    }
    function createServiceView(record, serviceId, service) {
      const generation = record.generation;
      let cache = serviceViews.get(record);
      if (!cache) {
        cache = /* @__PURE__ */ new Map();
        serviceViews.set(record, cache);
      }
      const cacheKey = generation + ":" + serviceId;
      if (cache.has(cacheKey)) return cache.get(cacheKey);
      const binderDescriptor = Object.getOwnPropertyDescriptor(service, "createModuleView");
      const binder = binderDescriptor && Object.prototype.hasOwnProperty.call(binderDescriptor, "value") ? binderDescriptor.value : null;
      const source = typeof binder === "function" ? binder.call(service, Object.freeze({
        id: record.definition.id,
        signal: record.controller.signal,
        apiVersion
      })) : service;
      if (!source || typeof source !== "object" || Array.isArray(source)) {
        throw makeError("Core service " + serviceId + " \u672A\u8FD4\u56DE\u6709\u6548\u7684\u6A21\u5757\u670D\u52A1\u89C6\u56FE\u3002");
      }
      const view = /* @__PURE__ */ Object.create(null);
      for (const key of Object.keys(source)) {
        const descriptor = Object.getOwnPropertyDescriptor(source, key);
        if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
          throw makeError("Core service \u4E0D\u5141\u8BB8\u8BBF\u95EE\u5668\u5C5E\u6027\uFF1A" + serviceId + "." + key);
        }
        const value = descriptor.value;
        Object.defineProperty(view, key, {
          enumerable: true,
          configurable: false,
          writable: false,
          value: typeof value === "function" ? (...args) => {
            assertLease(record, generation);
            return value.apply(source, args);
          } : value
        });
      }
      Object.freeze(view);
      cache.set(cacheKey, view);
      return view;
    }
    function createSettings(record) {
      const prefix = "tle.v3.module." + record.definition.id + ".settings.v" + record.definition.settingsSchemaVersion + ".";
      function fullKey(value) {
        const key = String(value || "");
        if (!/^[A-Za-z0-9._-]{1,128}$/.test(key)) throw makeError("\u65E0\u6548\u8BBE\u7F6E\u952E\uFF1A" + key);
        return prefix + key;
      }
      return Object.freeze({
        get(key, fallback = null) {
          requirePermission(record, "settings:read");
          if (!storage || typeof storage.getItem !== "function") return fallback;
          let raw;
          try {
            raw = storage.getItem(fullKey(key));
          } catch (error) {
            report2(error, { type: "settings-read", module: record.definition.id });
            return fallback;
          }
          if (raw === null || raw === void 0) return fallback;
          try {
            return JSON.parse(raw);
          } catch (error) {
            report2(error, { type: "settings-parse", module: record.definition.id, key: String(key) });
            return fallback;
          }
        },
        set(key, value) {
          requirePermission(record, "settings:write");
          if (!storage || typeof storage.setItem !== "function") throw makeError("\u6301\u4E45\u5316\u5B58\u50A8\u4E0D\u53EF\u7528\u3002");
          let serialized;
          try {
            serialized = JSON.stringify(value);
          } catch (error) {
            throw makeError("\u8BBE\u7F6E\u65E0\u6CD5\u5E8F\u5217\u5316\uFF1A" + key, error);
          }
          if (serialized === void 0) throw makeError("\u8BBE\u7F6E\u4E0D\u80FD\u4FDD\u5B58 undefined\uFF1A" + key);
          storage.setItem(fullKey(key), serialized);
          return true;
        },
        remove(key) {
          requirePermission(record, "settings:write");
          if (!storage || typeof storage.removeItem !== "function") throw makeError("\u6301\u4E45\u5316\u5B58\u50A8\u4E0D\u53EF\u7528\u3002");
          storage.removeItem(fullKey(key));
          return true;
        }
      });
    }
    function subscribe(record, name, handler) {
      assertAlive();
      requirePermission(record, "events:subscribe");
      if (!EVENT_PATTERN.test(name)) throw makeError("\u529F\u80FD\u5305\u53EA\u80FD\u8BA2\u9605 core:/host: \u7CFB\u7EDF\u4E8B\u4EF6\uFF1A" + name);
      if (typeof handler !== "function") throw makeError("\u4E8B\u4EF6\u5904\u7406\u5668\u5FC5\u987B\u662F\u51FD\u6570\u3002");
      const listener = { owner: record.definition.id, handler, active: true };
      if (!listeners.has(name)) listeners.set(name, /* @__PURE__ */ new Set());
      listeners.get(name).add(listener);
      const unsubscribe = () => {
        if (!listener.active) return false;
        listener.active = false;
        listeners.get(name)?.delete(listener);
        if (!listeners.get(name)?.size) listeners.delete(name);
        return true;
      };
      record.disposers.push(unsubscribe);
      return unsubscribe;
    }
    function createContext(record) {
      const generation = record.generation;
      return Object.freeze({
        id: record.definition.id,
        name: record.definition.name,
        version: record.definition.version,
        coreVersion,
        apiVersion,
        signal: record.controller.signal,
        services: Object.freeze({
          get(serviceId) {
            const id = String(serviceId || "");
            if (!SERVICE_PATTERN.test(id)) throw makeError("\u65E0\u6548 Core service ID\uFF1A" + id);
            requirePermission(record, "service:" + id);
            assertLease(record, generation);
            const service = services[id];
            if (!service) throw makeError("Core service \u4E0D\u5B58\u5728\uFF1A" + id);
            return createServiceView(record, id, service);
          }
        }),
        settings: createSettings(record),
        events: Object.freeze({ on(name, handler) {
          return subscribe(record, String(name), handler);
        } }),
        onDispose(disposer) {
          if (typeof disposer !== "function") throw makeError("onDispose \u9700\u8981\u51FD\u6570\u3002");
          if (record.controller.signal.aborted || record.status === "stopping") {
            try {
              const result = disposer();
              if (result && typeof result.then === "function") result.catch((error) => report2(error, { type: "late-dispose", module: record.definition.id }));
            } catch (error) {
              report2(error, { type: "late-dispose", module: record.definition.id });
            }
            return () => false;
          }
          record.disposers.push(disposer);
          return () => {
            const index = record.disposers.lastIndexOf(disposer);
            if (index < 0) return false;
            record.disposers.splice(index, 1);
            return true;
          };
        },
        reportError(error, details = {}) {
          report2(error, { ...details, module: record.definition.id });
        }
      });
    }
    async function runDisposers(record) {
      const disposers = record.disposers.splice(0).reverse();
      for (const disposer of disposers) {
        try {
          await disposer();
        } catch (error) {
          report2(error, { type: "module-dispose", module: record.definition.id });
        }
      }
    }
    async function start(id) {
      assertAlive();
      const record = requireRecord(id);
      if (record.status === "active") return true;
      if (record.status === "starting" && record.startPromise) return record.startPromise;
      if (record.status === "stopping" && record.stopPromise) await record.stopPromise;
      record.enabled = true;
      record.generation += 1;
      record.controller = new AbortControllerCtor();
      record.disposers = [];
      record.error = null;
      record.status = "starting";
      const generation = record.generation;
      const context = createContext(record);
      record.startPromise = (async () => {
        let result;
        try {
          result = await record.definition.init(context);
          if (record.controller.signal.aborted || destroyed || record.generation !== generation) {
            if (typeof result === "function") record.disposers.push(result);
            else if (typeof result?.dispose === "function") record.disposers.push(() => result.dispose());
            await runDisposers(record);
            record.status = "registered";
            return false;
          }
          if (typeof result === "function") record.disposers.push(result);
          else if (typeof result?.dispose === "function") record.disposers.push(() => result.dispose());
          record.status = "active";
          record.startedAt = now();
          record.stoppedAt = null;
          if (!activeOrder.includes(record.definition.id)) activeOrder.push(record.definition.id);
          return true;
        } catch (error) {
          try {
            record.controller.abort();
          } catch {
          }
          await runDisposers(record);
          record.status = "failed";
          record.error = String(error?.message || error).slice(0, 1200);
          report2(error, { type: "module-start", module: record.definition.id });
          throw error;
        } finally {
          record.startPromise = null;
        }
      })();
      return record.startPromise;
    }
    async function stop(id) {
      const record = requireRecord(id);
      if (record.stopPromise) return record.stopPromise;
      if (record.status === "starting" && record.controller && !record.controller.signal.aborted) record.controller.abort();
      record.stopPromise = (async () => {
        if (record.startPromise) {
          try {
            await record.startPromise;
          } catch {
          }
        }
        if (record.status === "active" || record.status === "failed" || record.disposers.length) {
          record.status = "stopping";
          if (record.controller && !record.controller.signal.aborted) record.controller.abort();
          await runDisposers(record);
        }
        record.status = "registered";
        record.error = null;
        record.stoppedAt = now();
        const index = activeOrder.lastIndexOf(record.definition.id);
        if (index >= 0) activeOrder.splice(index, 1);
        record.controller = null;
        return true;
      })();
      try {
        return await record.stopPromise;
      } finally {
        record.stopPromise = null;
      }
    }
    async function startAll() {
      assertAlive();
      const targets = [...modules.values()].filter((record) => record.enabled);
      const results = await Promise.allSettled(targets.map((record) => start(record.definition.id)));
      return Object.freeze(results.map((result, index) => Object.freeze({
        id: targets[index].definition.id,
        status: result.status,
        error: result.status === "rejected" ? String(result.reason?.message || result.reason) : null
      })));
    }
    async function stopAll() {
      const ids = [...activeOrder].reverse();
      for (const record of modules.values()) {
        if (!ids.includes(record.definition.id) && (record.status === "starting" || record.status === "failed" || record.disposers.length)) ids.push(record.definition.id);
      }
      for (const id of ids) await stop(id);
      return true;
    }
    function emit(name, payload) {
      assertAlive();
      const eventName = String(name || "");
      if (!EVENT_PATTERN.test(eventName)) throw makeError("Core \u53EA\u80FD\u53D1\u5E03 core:/host: \u7CFB\u7EDF\u4E8B\u4EF6\u3002");
      const set = listeners.get(eventName);
      if (!set) return 0;
      let delivered = 0;
      for (const listener of [...set]) {
        if (!listener.active) continue;
        try {
          listener.handler(payload, Object.freeze({ event: eventName }));
          delivered += 1;
        } catch (error) {
          report2(error, { type: "event-listener", event: eventName, module: listener.owner });
        }
      }
      return delivered;
    }
    function register(input) {
      assertAlive();
      const definition = validateDefinition(input);
      if (modules.has(definition.id)) throw makeError("\u529F\u80FD\u5305 ID \u91CD\u590D\uFF1A" + definition.id);
      const record = {
        definition,
        status: "registered",
        enabled: definition.enabledByDefault,
        error: null,
        startedAt: null,
        stoppedAt: null,
        controller: null,
        generation: 0,
        disposers: [],
        startPromise: null,
        stopPromise: null
      };
      modules.set(definition.id, record);
      return snapshot(record);
    }
    async function replace(id, input) {
      assertAlive();
      const key = String(id || "");
      const record = requireRecord(key);
      const definition = validateDefinition(input);
      if (definition.id !== key) throw makeError("\u66FF\u6362\u529F\u80FD\u5305 ID \u4E0D\u4E00\u81F4\uFF1A" + key + " / " + definition.id);
      const previousDefinition = record.definition;
      const wasActive = record.status === "active";
      await stop(key);
      record.definition = definition;
      record.error = null;
      if (!wasActive) return snapshot(record);
      try {
        await start(key);
        if (record.status !== "active") throw makeError("\u65B0\u529F\u80FD\u5305\u672A\u8FDB\u5165 active \u72B6\u6001\uFF1A" + key);
        return snapshot(record);
      } catch (updateError) {
        try {
          await stop(key);
        } catch {
        }
        record.definition = previousDefinition;
        record.error = null;
        try {
          await start(key);
          if (record.status !== "active") throw makeError("\u65E7\u529F\u80FD\u5305\u6062\u590D\u540E\u672A\u8FDB\u5165 active \u72B6\u6001\uFF1A" + key);
        } catch (rollbackError) {
          throw makeError("\u529F\u80FD\u5305 " + key + " \u66F4\u65B0\u5931\u8D25\uFF0C\u4E14\u65E7\u7248\u672C\u6062\u590D\u5931\u8D25\u3002", rollbackError);
        }
        throw updateError;
      }
    }
    function setEnabledState(id, enabled) {
      assertAlive();
      if (typeof enabled !== "boolean") throw makeError("Package enabled \u72B6\u6001\u5FC5\u987B\u662F boolean\u3002");
      const record = requireRecord(id);
      if (!enabled && (record.status === "active" || record.status === "starting")) {
        throw makeError("\u5FC5\u987B\u5148\u505C\u6B62\u529F\u80FD\u5305\uFF0C\u624D\u80FD\u5C06\u5176\u6807\u8BB0\u4E3A\u505C\u7528\uFF1A" + id);
      }
      record.enabled = enabled;
      return snapshot(record);
    }
    function getStatus(id) {
      if (id !== void 0) {
        const record = modules.get(String(id));
        return record ? snapshot(record) : null;
      }
      return Object.freeze([...modules.values()].map(snapshot));
    }
    async function destroy() {
      if (destroyed) return true;
      await stopAll();
      destroyed = true;
      listeners.clear();
      return true;
    }
    return Object.freeze({
      version: coreVersion,
      apiVersion,
      register,
      replace,
      start,
      stop,
      startAll,
      stopAll,
      emit,
      setEnabledState,
      getStatus,
      destroy
    });
  }
  var SURFACE_ID = /^[a-z][a-z0-9.-]{0,95}$/;
  var STYLE_PROPERTIES = ["display", "pointer-events", "visibility"];
  var GUARDED_EVENTS = [
    "click",
    "dblclick",
    "pointerdown",
    "pointerup",
    "mousedown",
    "mouseup",
    "touchstart",
    "touchend",
    "keydown",
    "keyup",
    "focusin"
  ];
  function snapshotSurface(element) {
    const styles = /* @__PURE__ */ Object.create(null);
    for (const property of STYLE_PROPERTIES) {
      styles[property] = {
        value: element.style.getPropertyValue(property),
        priority: element.style.getPropertyPriority(property)
      };
    }
    return {
      hidden: element.hasAttribute("hidden"),
      ariaHidden: element.getAttribute("aria-hidden"),
      inert: element.hasAttribute("inert"),
      styles
    };
  }
  function restoreSurface(element, snapshot) {
    if (snapshot.hidden) element.setAttribute("hidden", "");
    else element.removeAttribute("hidden");
    if (snapshot.ariaHidden === null) element.removeAttribute("aria-hidden");
    else element.setAttribute("aria-hidden", snapshot.ariaHidden);
    if (snapshot.inert) element.setAttribute("inert", "");
    else element.removeAttribute("inert");
    for (const property of STYLE_PROPERTIES) {
      const item = snapshot.styles[property];
      if (item.value) element.style.setProperty(property, item.value, item.priority);
      else element.style.removeProperty(property);
    }
  }
  function suspendSurface(element) {
    const snapshot = snapshotSurface(element);
    element.setAttribute("hidden", "");
    element.setAttribute("aria-hidden", "true");
    element.setAttribute("inert", "");
    element.style.setProperty("display", "none", "important");
    element.style.setProperty("pointer-events", "none", "important");
    element.style.setProperty("visibility", "hidden", "important");
    return snapshot;
  }
  function createSurfaceCoordinator(options = {}) {
    const document = options.document;
    if (!document || typeof document.addEventListener !== "function") throw new Error("[TLE Surface] \u9700\u8981\u5BBF\u4E3B document\u3002");
    const surfaces = /* @__PURE__ */ new Map();
    let activeLease = null;
    let destroyed = false;
    function assertAlive() {
      if (destroyed) throw new Error("[TLE Surface] Coordinator \u5DF2\u9500\u6BC1\u3002");
    }
    function isInside(element, target) {
      return Boolean(target && (element === target || typeof element.contains === "function" && element.contains(target)));
    }
    function blockSuspendedEvent(event, suspended) {
      for (const item of suspended.values()) {
        if (!isInside(item.element, event.target)) continue;
        if (event.cancelable) event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }
    function register(id, element) {
      assertAlive();
      const key = String(id || "");
      if (!SURFACE_ID.test(key)) throw new Error("[TLE Surface] \u65E0\u6548 surface ID\uFF1A" + key);
      if (!element || element.nodeType !== 1) throw new Error("[TLE Surface] surface \u5FC5\u987B\u662F DOM Element\u3002");
      if (surfaces.has(key)) throw new Error("[TLE Surface] surface ID \u5DF2\u6CE8\u518C\uFF1A" + key);
      for (const [otherId, record] of surfaces) {
        if (record.element === element) throw new Error("[TLE Surface] \u540C\u4E00\u4E2A DOM Element \u4E0D\u80FD\u91CD\u590D\u6CE8\u518C\uFF1A" + otherId);
      }
      surfaces.set(key, { id: key, element });
      if (activeLease && activeLease.ownerId !== key) {
        activeLease.suspended.set(key, { element, snapshot: suspendSurface(element) });
      }
      let registered = true;
      return () => {
        if (!registered) return false;
        registered = false;
        if (activeLease?.ownerId === key) activeLease.release();
        const suspended = activeLease?.suspended.get(key);
        if (suspended) {
          restoreSurface(element, suspended.snapshot);
          activeLease.suspended.delete(key);
        }
        surfaces.delete(key);
        return true;
      };
    }
    function acquireExclusive(ownerId) {
      assertAlive();
      const key = String(ownerId || "");
      if (!surfaces.has(key)) throw new Error("[TLE Surface] \u672A\u6CE8\u518C\u72EC\u5360\u5DE5\u4F5C\u533A\uFF1A" + key);
      if (activeLease) {
        if (activeLease.ownerId === key) return activeLease.publicLease;
        throw new Error("[TLE Surface] \u5DF2\u6709\u72EC\u5360\u5DE5\u4F5C\u533A\u5360\u7528\u754C\u9762\uFF1A" + activeLease.ownerId);
      }
      const suspended = /* @__PURE__ */ new Map();
      const previousFocus = document.activeElement;
      const leaseState = { ownerId: key, suspended, released: false, publicLease: null, guards: [] };
      const restore = () => {
        if (leaseState.released) return false;
        leaseState.released = true;
        for (const [type, handler] of leaseState.guards) document.removeEventListener(type, handler, true);
        leaseState.guards.length = 0;
        for (const [id, item] of [...suspended.entries()].reverse()) {
          if (surfaces.get(id)?.element === item.element) restoreSurface(item.element, item.snapshot);
        }
        suspended.clear();
        if (activeLease === leaseState) activeLease = null;
        if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === "function") {
          try {
            previousFocus.focus({ preventScroll: true });
          } catch {
            try {
              previousFocus.focus();
            } catch {
            }
          }
        }
        return true;
      };
      leaseState.publicLease = Object.freeze({
        ownerId: key,
        release: restore,
        get released() {
          return leaseState.released;
        }
      });
      try {
        for (const [id, record] of surfaces) {
          if (id === key) continue;
          suspended.set(id, { element: record.element, snapshot: suspendSurface(record.element) });
        }
        const guard = (event) => blockSuspendedEvent(event, suspended);
        for (const type of GUARDED_EVENTS) {
          document.addEventListener(type, guard, true);
          leaseState.guards.push([type, guard]);
        }
        if (previousFocus && [...suspended.values()].some((item) => isInside(item.element, previousFocus))) {
          try {
            previousFocus.blur();
          } catch {
          }
        }
        activeLease = leaseState;
        return leaseState.publicLease;
      } catch (error) {
        for (const item of [...suspended.values()].reverse()) restoreSurface(item.element, item.snapshot);
        suspended.clear();
        for (const [type, handler] of leaseState.guards) document.removeEventListener(type, handler, true);
        throw error;
      }
    }
    function getState() {
      return Object.freeze({
        destroyed,
        ownerId: activeLease?.ownerId || null,
        registered: Object.freeze([...surfaces.keys()]),
        suspended: Object.freeze(activeLease ? [...activeLease.suspended.keys()] : [])
      });
    }
    function destroy() {
      if (destroyed) return true;
      activeLease?.publicLease.release();
      surfaces.clear();
      destroyed = true;
      return true;
    }
    return Object.freeze({ register, acquireExclusive, getState, destroy });
  }
  function createUIRoot(options = {}) {
    const document = options.document;
    const rootId = String(options.rootId || "tle-v3-root");
    if (!/^[a-z][a-z0-9-]{0,95}$/.test(rootId)) throw new Error("[TLE UI Root] \u65E0\u6548\u6839\u8282\u70B9 ID\u3002");
    if (!document?.createElement || !document.body) throw new Error("[TLE UI Root] \u9700\u8981\u5B8C\u6574\u7684\u5BBF\u4E3B document\u3002");
    if (document.getElementById(rootId)) throw new Error("[TLE UI Root] \u68C0\u6D4B\u5230\u91CD\u590D\u7684 TLE v3 \u6839\u8282\u70B9\uFF1A" + rootId);
    const root = document.createElement("div");
    root.id = rootId;
    root.hidden = options.hidden === true;
    root.dataset.tleRuntimeRoot = "3";
    const slots = /* @__PURE__ */ new Map();
    for (const name of ["navigation", "information-station", "workspace", "engine-hub", "overlay"]) {
      const slot = document.createElement("div");
      slot.dataset.tleSlot = name;
      slot.dataset.tleOwner = "core";
      root.appendChild(slot);
      slots.set(name, slot);
    }
    document.body.appendChild(root);
    let destroyed = false;
    function assertAlive() {
      if (destroyed) throw new Error("[TLE UI Root] \u6839\u8282\u70B9\u5DF2\u9500\u6BC1\u3002");
    }
    function getSlot(name) {
      assertAlive();
      const slot = slots.get(String(name || ""));
      if (!slot) throw new Error("[TLE UI Root] \u672A\u77E5\u6302\u8F7D\u533A\u57DF\uFF1A" + name);
      return slot;
    }
    function mount(name, element) {
      const slot = getSlot(name);
      if (!element || element.nodeType !== 1) throw new Error("[TLE UI Root] \u53EA\u80FD\u6302\u8F7D DOM Element\u3002");
      if (slot.firstElementChild) throw new Error("[TLE UI Root] \u6302\u8F7D\u533A\u57DF\u5DF2\u88AB\u5360\u7528\uFF1A" + name);
      slot.appendChild(element);
      let mounted = true;
      return () => {
        if (!mounted) return false;
        mounted = false;
        if (element.parentNode === slot) slot.removeChild(element);
        return true;
      };
    }
    function createElement(tagName) {
      assertAlive();
      const tag = String(tagName || "").toLowerCase();
      if (!/^[a-z][a-z0-9-]{0,30}$/.test(tag)) throw new Error("[TLE UI Root] \u65E0\u6548\u5143\u7D20\u6807\u7B7E\uFF1A" + tag);
      return document.createElement(tag);
    }
    function destroy() {
      if (destroyed) return true;
      destroyed = true;
      slots.clear();
      root.remove();
      return true;
    }
    return Object.freeze({ root, getSlot, mount, createElement, destroy });
  }
  function createUIRouter() {
    const routes = /* @__PURE__ */ new Map();
    let destroyed = false;
    function assertAlive() {
      if (destroyed) throw new Error("[TLE UI Router] Router \u5DF2\u9500\u6BC1\u3002");
    }
    function register(id, handler) {
      assertAlive();
      const key = String(id || "");
      if (!/^[a-z][a-z0-9.-]{0,95}$/.test(key)) throw new Error("[TLE UI Router] \u65E0\u6548\u8DEF\u7531 ID\uFF1A" + key);
      if (typeof handler !== "function") throw new Error("[TLE UI Router] \u8DEF\u7531\u5904\u7406\u5668\u5FC5\u987B\u662F\u51FD\u6570\u3002");
      if (routes.has(key)) throw new Error("[TLE UI Router] \u8DEF\u7531 ID \u5DF2\u6CE8\u518C\uFF1A" + key);
      routes.set(key, handler);
      let registered = true;
      return () => {
        if (!registered) return false;
        registered = false;
        if (routes.get(key) === handler) routes.delete(key);
        return true;
      };
    }
    function dispatch(id, payload) {
      assertAlive();
      const key = String(id || "");
      const handler = routes.get(key);
      if (!handler) throw new Error("[TLE UI Router] \u8DEF\u7531\u5C1A\u672A\u6CE8\u518C\uFF1A" + key);
      return handler(payload);
    }
    function list() {
      assertAlive();
      return Object.freeze([...routes.keys()]);
    }
    function destroy() {
      if (destroyed) return true;
      destroyed = true;
      routes.clear();
      return true;
    }
    return Object.freeze({ register, dispatch, list, destroy });
  }
  function createTLECoreRuntime(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    let storage = options.storage || null;
    if (!storage && hostWindow2) {
      try {
        storage = hostWindow2.localStorage;
      } catch {
      }
    }
    const surfaces = createSurfaceCoordinator({ document: hostDocument2 });
    const uiRoot = createUIRoot({
      document: hostDocument2,
      rootId: options.rootId || "tle-v3-root",
      hidden: options.staged === true
    });
    const uiRouter = createUIRouter();
    const uiNavigation = createUINavigationRegistry(uiRouter);
    const uiInfo = createUIInfoRegistry(uiRouter);
    const sessionPages = createSessionPageRegistry({ onError: options.onError });
    const chatContext = createChatContextService({ hostAdapter: options.hostAdapter, onError: options.onError });
    const chatToolsUI = options.hostAdapter ? createChatToolsUI({
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      mountTarget: uiRoot.getSlot("overlay"),
      sessionPages: sessionPages.core,
      chatContextService: chatContext,
      hostAdapter: options.hostAdapter,
      onError: options.onError
    }) : null;
    const nativeNavigation = createNativeNavigationService({ hostAdapter: options.hostAdapter, hostWindow: hostWindow2, hostDocument: hostDocument2 });
    const resourceCatalog = createResourceCatalogService({
      hostAdapter: options.hostAdapter,
      nativeNavigation,
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      onError: options.onError
    });
    const quickUI = createQuickUIService({
      hostAdapter: options.hostAdapter || null,
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      closeChatTools: options.closeChatTools || chatToolsUI?.close
    });
    const resourceManagement = options.hostAdapter ? createResourceManagementService({
      hostAdapter: options.hostAdapter,
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      resourceCatalogService: resourceCatalog,
      AbortController: options.AbortController || hostWindow2?.AbortController
    }) : null;
    let chatVisibilityIndexedDB = null;
    try {
      chatVisibilityIndexedDB = hostWindow2?.indexedDB || null;
    } catch {
    }
    const chatVisibilityStore = createChatVisibilityStore({ indexedDB: chatVisibilityIndexedDB });
    const storageInventory = createStorageInventoryService({
      hostWindow: hostWindow2,
      hostAdapter: options.hostAdapter || null
    });
    const storageMigrations = createStorageMigrationRegistry({
      storage,
      AbortController: options.AbortController || hostWindow2?.AbortController,
      now: options.now
    });
    registerLegacySettingsMigrations(storageMigrations, storage);
    const services = {
      ...options.services || {},
      "ui-root": uiRoot,
      "ui-router": uiRouter,
      "ui-surface": surfaces,
      "ui-navigation": uiNavigation,
      "ui-info": uiInfo,
      "session-pages": sessionPages.service,
      "chat-context": chatContext,
      "native-navigation": nativeNavigation,
      "resource-catalog": resourceCatalog,
      "quick-ui": quickUI,
      ...resourceManagement ? { "resource-management": resourceManagement } : {},
      "storage-inventory": storageInventory,
      "chat-visibility-store": chatVisibilityStore,
      "storage-migrations": storageMigrations
    };
    if (options.hostAdapter) services.host = createHostService(options.hostAdapter);
    const runtime = createCoreRuntime({
      coreVersion: options.version || "0.1.0",
      storage,
      services,
      onError: options.onError,
      AbortController: options.AbortController || hostWindow2?.AbortController
    });
    const state = options.state && typeof options.state === "object" ? options.state : { destroyed: false };
    let closed = false;
    let packageUpdater = null;
    const packageCoreApi = Object.freeze({
      register: runtime.register,
      replace: runtime.replace,
      start: runtime.start,
      stop: runtime.stop,
      setEnabledState: runtime.setEnabledState,
      startAll: runtime.startAll,
      getStatus: runtime.getStatus
    });
    function setPackageUpdater(updater) {
      if (closed || state.destroyed) throw new Error("[TLE Core] Core \u5DF2\u9500\u6BC1\u3002");
      if (!updater || typeof updater.update !== "function" || typeof updater.restore !== "function" || typeof updater.setEnabled !== "function") {
        throw new Error("[TLE Core] Package updater \u5951\u7EA6\u65E0\u6548\u3002");
      }
      if (packageUpdater && packageUpdater !== updater) throw new Error("[TLE Core] Package updater \u5DF2\u5B89\u88C5\u3002");
      packageUpdater = updater;
      return true;
    }
    async function restorePackages() {
      if (closed || state.destroyed) throw new Error("[TLE Core] Core \u5DF2\u9500\u6BC1\u3002");
      if (!packageUpdater) throw new Error("[TLE Core] \u5C1A\u672A\u5B89\u88C5 Package updater\u3002");
      return packageUpdater.restore(packageCoreApi);
    }
    async function updatePackages(manifestRecord) {
      if (closed || state.destroyed) throw new Error("[TLE Core] Core \u5DF2\u9500\u6BC1\u3002");
      if (!packageUpdater) throw new Error("[TLE Core] \u5C1A\u672A\u5B89\u88C5 Package updater\u3002");
      if (manifestRecord === void 0 && typeof packageUpdater.updateFromRemote === "function") {
        return packageUpdater.updateFromRemote(packageCoreApi);
      }
      return packageUpdater.update(packageCoreApi, manifestRecord);
    }
    async function setPackageEnabled(id, enabled) {
      if (closed || state.destroyed) throw new Error("[TLE Core] Core \u5DF2\u9500\u6BC1\u3002");
      if (!packageUpdater) throw new Error("[TLE Core] \u5C1A\u672A\u5B89\u88C5 Package updater\u3002");
      return packageUpdater.setEnabled(packageCoreApi, id, enabled);
    }
    const enginePanelUI = createEnginePanelUI({
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      uiRoot,
      surfaces,
      router: uiRouter,
      navigation: uiNavigation,
      getCoreVersion: () => runtime.version,
      getApiVersion: () => runtime.apiVersion,
      getModuleStatus: () => runtime.getStatus(),
      updatePackages: () => updatePackages()
    });
    function activate() {
      if (closed || state.destroyed) throw new Error("[TLE Core] \u5DF2\u9500\u6BC1\u7684 Core \u4E0D\u80FD\u6FC0\u6D3B\u3002");
      uiRoot.root.hidden = false;
      uiRoot.root.dataset.tleActive = "true";
      chatToolsUI?.refresh();
      enginePanelUI.refresh();
      return true;
    }
    async function destroy() {
      if (closed) return true;
      closed = true;
      const updater = packageUpdater;
      packageUpdater = null;
      try {
        enginePanelUI.destroy();
      } catch {
      }
      try {
        await runtime.destroy();
      } finally {
        try {
          await updater?.destroy?.();
        } catch {
        }
        chatToolsUI?.destroy();
        storageInventory.destroy();
        chatVisibilityStore.destroy();
        storageMigrations.destroy();
        chatContext.destroy();
        nativeNavigation.destroy();
        resourceCatalog.destroy();
        quickUI.destroy();
        resourceManagement?.destroy();
        sessionPages.core.destroy();
        surfaces.destroy();
        uiInfo.destroy();
        uiNavigation.destroy();
        uiRouter.destroy();
        uiRoot.destroy();
        state.destroyed = true;
      }
      return true;
    }
    return Object.freeze({
      version: runtime.version,
      apiVersion: runtime.apiVersion,
      remoteLoaderManaged: true,
      ready: options.ready && typeof options.ready.then === "function" ? options.ready : Promise.resolve(true),
      state,
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      sessionPages: sessionPages.core,
      chatTools: chatToolsUI,
      enginePanel: enginePanelUI,
      activate,
      register: runtime.register,
      replace: runtime.replace,
      start: runtime.start,
      stop: runtime.stop,
      startAll: runtime.startAll,
      stopAll: runtime.stopAll,
      emit: runtime.emit,
      getStatus: runtime.getStatus,
      setEnabledState: runtime.setEnabledState,
      setPackageUpdater,
      restorePackages,
      updatePackages,
      setPackageEnabled,
      destroy
    });
  }

  // runtime/core/host-adapter.js
  var TT_ABI_VERSION = 2;
  function assertWindow(hostWindow2, hostDocument2) {
    if (!hostWindow2 || !hostDocument2?.documentElement) {
      throw new Error("[TLE Host Adapter] \u5BBF\u4E3B window/document \u4E0D\u53EF\u7528\u3002");
    }
    if (typeof hostWindow2.fetch !== "function") {
      throw new Error("[TLE Host Adapter] \u5BBF\u4E3B fetch \u4E0D\u53EF\u7528\u3002");
    }
    if (typeof hostWindow2.SillyTavern?.getContext !== "function") {
      throw new Error("[TLE Host Adapter] SillyTavern.getContext \u4E0D\u53EF\u7528\uFF1B\u62D2\u7EDD\u731C\u6D4B\u5176\u4ED6\u63A5\u53E3\u3002");
    }
    const context = hostWindow2.SillyTavern.getContext();
    if (!context || typeof context.getRequestHeaders !== "function") {
      throw new Error("[TLE Host Adapter] \u5F53\u524D\u5BBF\u4E3B\u672A\u63D0\u4F9B getRequestHeaders\u3002");
    }
    return context;
  }
  function importHostScript(hostWindow2, path) {
    const source = String(path || "");
    if (!(source === "/script.js" || /^\/scripts\/[a-z0-9._/-]+\.js$/i.test(source)) || source.includes("..")) {
      throw new Error("[TLE Host Adapter] \u4EC5\u5141\u8BB8\u5BFC\u5165\u9152\u9986 /scripts/ \u4E0B\u7684\u6A21\u5757\u3002");
    }
    const url = new URL(source, hostWindow2.location.href);
    if (url.origin !== hostWindow2.location.origin) {
      throw new Error("[TLE Host Adapter] \u811A\u672C\u5BFC\u5165\u5FC5\u987B\u4FDD\u6301\u540C\u6E90\u3002");
    }
    if (typeof hostWindow2.Function !== "function") {
      const error = new Error("[TLE Host Adapter] \u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u5DF2\u9A8C\u8BC1\u7684\u811A\u672C\u6A21\u5757\u5BFC\u5165\u6865\u3002");
      error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
      error.capability = "script:import";
      throw error;
    }
    return hostWindow2.Function("url", "return import(url)")(url.href);
  }
  function createAdapter(id, hostWindow2, hostDocument2, extra = {}) {
    const adapter = {
      id,
      version: "1.0.0",
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      getContext() {
        const context = hostWindow2.SillyTavern.getContext();
        if (!context || typeof context.getRequestHeaders !== "function") {
          throw new Error("[TLE Host Adapter " + id + "] \u5F53\u524D\u9152\u9986\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA\u3002");
        }
        return context;
      },
      getRequestHeaders() {
        const headers = adapter.getContext().getRequestHeaders();
        if (!headers || typeof headers !== "object") {
          throw new Error("[TLE Host Adapter " + id + "] \u539F\u751F\u8BF7\u6C42\u51ED\u8BC1\u683C\u5F0F\u65E0\u6548\u3002");
        }
        return headers;
      },
      getChatSnapshot() {
        const context = adapter.getContext();
        const groupActive = context.groupId !== void 0 && context.groupId !== null && context.groupId !== "";
        const characterId = Number(context.characterId);
        const characterActive = context.characterId !== void 0 && context.characterId !== null && context.characterId !== "" && Number.isInteger(characterId) && characterId >= 0 && (Boolean(context.characters?.[characterId]) || Boolean(context.name2));
        const chat = Array.isArray(context.chat) ? context.chat : null;
        if (!groupActive && !characterActive || !chat) return null;
        let currentChatId = context.chatId;
        try {
          if (typeof context.getCurrentChatId === "function") currentChatId = context.getCurrentChatId();
        } catch {
        }
        const ownerType = groupActive ? "group" : "character";
        const ownerId = String(groupActive ? context.groupId : context.characterId);
        const ownerKey = ownerType + ":" + ownerId;
        const messages = chat.map((message) => {
          const extra2 = message?.extra && typeof message.extra === "object" ? message.extra : {};
          const genId = extra2.gen_id ?? message?.gen_id ?? "";
          const sendDate = message?.send_date ?? message?.sendDate ?? extra2.send_date ?? "";
          return Object.freeze({
            is_system: message?.is_system,
            is_user: message?.is_user,
            mes: message?.mes ?? message?.message ?? "",
            message: message?.message ?? "",
            name: message?.name ?? message?.name2 ?? "",
            name2: message?.name2 ?? "",
            send_date: sendDate,
            sendDate: message?.sendDate ?? "",
            gen_id: genId,
            extra: Object.freeze({ gen_id: genId, send_date: sendDate })
          });
        });
        return Object.freeze({
          chatKey: ownerKey + ":" + (currentChatId ?? ""),
          ownerType,
          ownerId,
          currentChatId: currentChatId == null ? "" : String(currentChatId),
          lastMessageId: chat.length - 1,
          chat: Object.freeze(messages)
        });
      },
      getCurrentRole() {
        const context = adapter.getContext();
        if (!context || context.groupId != null) return null;
        const character = context.characters?.[context.characterId];
        return character?.avatar ? Object.freeze({
          key: String(character.avatar),
          name: String(character.name || "\u672A\u547D\u540D\u89D2\u8272")
        }) : null;
      },
      isGenerating() {
        const stop = hostDocument2.querySelector("#mes_stop");
        if (!stop || stop.hidden) return false;
        let style;
        try {
          style = hostWindow2.getComputedStyle(stop);
        } catch {
          return false;
        }
        return style.display !== "none" && style.visibility !== "hidden" && stop.getClientRects().length > 0;
      },
      async executeSlashCommand(command, expectedChatKey, options = {}) {
        const signal = options?.signal || null;
        const assertActive = () => {
          if (signal?.aborted) throw new Error("[TLE Host Adapter " + id + "] Slash command \u5DF2\u968F\u6A21\u5757\u751F\u547D\u5468\u671F\u53D6\u6D88\u3002");
        };
        assertActive();
        const initial = adapter.getChatSnapshot();
        if (!initial) throw new Error("\u8BF7\u5148\u8FDB\u5165\u4E00\u4E2A\u89D2\u8272\u6216\u7FA4\u804A\u3002");
        if (expectedChatKey && initial.chatKey !== expectedChatKey) throw new Error("\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u5DF2\u53D6\u6D88\u64CD\u4F5C\u3002");
        let context = adapter.getContext();
        let executor = context.executeSlashCommandsWithOptions;
        if (typeof executor !== "function") {
          const module = await importHostScript("/scripts/slash-commands.js");
          assertActive();
          const current2 = adapter.getChatSnapshot();
          if (!current2 || current2.chatKey !== initial.chatKey || expectedChatKey && current2.chatKey !== expectedChatKey) {
            throw new Error("\u52A0\u8F7D\u659C\u6760\u547D\u4EE4\u671F\u95F4\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u5DF2\u53D6\u6D88\u64CD\u4F5C\u3002");
          }
          context = adapter.getContext();
          executor = module.executeSlashCommandsWithOptions || module.executeSlashCommands;
        }
        if (typeof executor !== "function") {
          throw new Error("\u5F53\u524D\u9152\u9986\u6CA1\u6709\u63D0\u4F9B\u53EF\u7528\u7684\u659C\u6760\u547D\u4EE4\u6267\u884C\u63A5\u53E3\u3002");
        }
        assertActive();
        const current = adapter.getChatSnapshot();
        if (!current || current.chatKey !== initial.chatKey || expectedChatKey && current.chatKey !== expectedChatKey) {
          throw new Error("\u804A\u5929\u5DF2\u5207\u6362\uFF0C\u5DF2\u53D6\u6D88\u64CD\u4F5C\u3002");
        }
        context = adapter.getContext();
        const result = await executor.call(context, String(command || ""));
        assertActive();
        return result;
      },
      supportsEvent(eventKey) {
        const context = adapter.getContext();
        const types = context.eventTypes || context.event_types;
        const type = types?.[String(eventKey || "")];
        const source = context.eventSource;
        const remove = source?.removeListener || source?.off;
        return Boolean(source && typeof source.on === "function" && typeof remove === "function" && typeof type === "string" && type);
      },
      observeChatRoot(handler) {
        if (typeof handler !== "function") throw new Error("\u804A\u5929\u6839\u8282\u70B9\u89C2\u5BDF\u5668\u5FC5\u987B\u63D0\u4F9B\u56DE\u8C03\u3002");
        const MutationObserverCtor = hostWindow2.MutationObserver;
        if (typeof MutationObserverCtor !== "function") {
          const error = new Error("[TLE Host Adapter " + id + "] MutationObserver \u4E0D\u53EF\u7528\u3002");
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "chat:root-observer";
          throw error;
        }
        let previous = hostDocument2.getElementById("chat");
        const observer = new MutationObserverCtor(() => {
          const current = hostDocument2.getElementById("chat");
          if (current === previous) return;
          const hadRoot = Boolean(previous);
          const hasRoot = Boolean(current);
          previous = current;
          try {
            handler(Object.freeze({ hadRoot, hasRoot }));
          } catch {
          }
        });
        observer.observe(hostDocument2.body || hostDocument2.documentElement, { childList: true, subtree: true });
        let active = true;
        return () => {
          if (!active) return false;
          active = false;
          observer.disconnect();
          return true;
        };
      },
      fetch(path, init = {}) {
        const target = String(path || "");
        if (!target.startsWith("/api/") || target.startsWith("//") || target.includes("\\")) {
          throw new Error("[TLE Host Adapter " + id + "] \u4EC5\u5141\u8BB8\u540C\u6E90 /api/ \u8BF7\u6C42\u3002");
        }
        return hostWindow2.fetch(target, { ...init, credentials: "same-origin" });
      },
      fetchResourceAsset(path, init = {}) {
        const method = String(init.method || "GET").toUpperCase();
        const target = new URL(String(path || ""), hostWindow2.location?.origin);
        const allowedPath = /^\/(?:User%20Avatars|characters)\/[^/]+$/i.test(target.pathname);
        if (method !== "GET" || target.origin !== hostWindow2.location?.origin || !allowedPath || target.search || target.hash) {
          throw new Error("[TLE Host Adapter " + id + "] \u8D44\u6E90\u56FE\u7247\u8BFB\u53D6\u76EE\u6807\u4E0D\u5728\u5141\u8BB8\u8303\u56F4\u5185\u3002");
        }
        return hostWindow2.fetch(target.href, { ...init, method: "GET", credentials: "same-origin" });
      },
      importHostModule(path) {
        const source = String(path || "");
        const allowed = /* @__PURE__ */ new Set([
          "/script.js",
          "/scripts/backgrounds.js",
          "/scripts/utils.js",
          "/scripts/world-info.js",
          "/scripts/personas.js",
          "/scripts/power-user.js",
          "/scripts/preset-manager.js",
          "/scripts/slash-commands.js",
          "/scripts/group-chats.js"
        ]);
        if (!allowed.has(source)) {
          const error = new Error("[TLE Host Adapter " + id + "] \u4EC5\u5141\u8BB8\u5BFC\u5165\u9152\u9986\u5DF2\u767B\u8BB0\u7684\u5BBF\u4E3B\u6A21\u5757\uFF1A" + source);
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "script:import";
          throw error;
        }
        return importHostScript(hostWindow2, source);
      },
      withThemeControl(action) {
        if (typeof action !== "function") throw new Error("\u4E3B\u9898\u63A7\u4EF6\u56DE\u8C03\u5FC5\u987B\u662F\u51FD\u6570\u3002");
        const select = hostDocument2.getElementById("themes");
        return action(select?.tagName === "SELECT" && select.isConnected ? select : null);
      },
      getThemeSelect() {
        return adapter.withThemeControl((select) => select);
      },
      listThemes() {
        return adapter.withThemeControl((select) => {
          if (!select) throw new Error("[TLE Host Adapter " + id + "] \u539F\u751F\u4E3B\u9898\u63A7\u4EF6\u5F53\u524D\u4E0D\u53EF\u7528\u3002");
          return [...select.options].filter((option) => Boolean(option.value)).map((option) => ({
            key: JSON.stringify(["themes", option.value]),
            value: option.value,
            label: option.textContent?.trim() || option.value,
            selected: option.selected,
            disabled: Boolean(select.disabled || option.disabled || option.parentElement?.disabled)
          }));
        });
      },
      getActiveTheme() {
        const context = adapter.getContext();
        const candidates = [
          hostWindow2.power_user?.theme,
          hostWindow2.powerUserSettings?.theme,
          context.powerUserSettings?.theme
        ];
        const active = candidates.find((value) => typeof value === "string" && value.trim());
        if (active) return active.trim();
        return adapter.withThemeControl((select) => String(select?.value || "").trim());
      },
      getPowerUserSettings() {
        const context = adapter.getContext();
        return context.powerUserSettings || hostWindow2.power_user || hostWindow2.powerUserSettings || null;
      },
      getThumbnailUrl(type, file, context = null) {
        try {
          const hostContext = context || adapter.getContext();
          const helper = hostContext?.getThumbnailUrl || hostWindow2.getThumbnailUrl;
          return typeof helper === "function" && file ? String(helper(type, file) || "") : "";
        } catch {
          return "";
        }
      },
      getExtensionStore() {
        if (id !== "tt") {
          const error = new Error("[TLE Host Adapter " + id + "] TT \u6269\u5C55\u5B58\u50A8\u4EC5\u9002\u7528\u4E8E TT \u5BBF\u4E3B\u3002");
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "extension:store";
          throw error;
        }
        const store = hostWindow2.__TAURITAVERN__?.api?.extension?.store;
        const required = ["tryGetJson", "getJson", "setJson", "listKeys", "getBlob", "setBlob"];
        const missing = required.filter((method) => typeof store?.[method] !== "function");
        if (missing.length) {
          const error = new Error("[TLE Host Adapter tt] TT \u6269\u5C55\u5B58\u50A8\u7F3A\u5C11\u5DF2\u9A8C\u8BC1\u65B9\u6CD5\uFF1A" + missing.join(", "));
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "extension:store";
          throw error;
        }
        return store;
      },
      getHostKind() {
        return extra.hostKind || "web";
      },
      async saveSettingsDebounced() {
        const context = adapter.getContext();
        if (typeof context.saveSettingsDebounced !== "function") {
          throw new Error("[TLE Host Adapter " + id + "] \u5BBF\u4E3B\u672A\u63D0\u4F9B saveSettingsDebounced\uFF0C\u65E0\u6CD5\u5B89\u5168\u4FDD\u5B58\u4E3B\u9898\u56DE\u9000\u3002");
        }
        return context.saveSettingsDebounced();
      },
      async resetActiveTheme() {
        const settings = adapter.getPowerUserSettings();
        if (!settings || typeof settings !== "object") {
          throw new Error("[TLE Host Adapter " + id + "] \u65E0\u6CD5\u8BFB\u53D6\u539F\u751F\u4E3B\u9898\u8BBE\u7F6E\uFF0C\u672A\u91CD\u7F6E\u6D3B\u52A8\u4E3B\u9898\u3002");
        }
        settings.theme = void 0;
        return adapter.saveSettingsDebounced();
      },
      subscribe(eventKey, handler) {
        if (typeof handler !== "function") throw new Error("\u4E8B\u4EF6\u5904\u7406\u5668\u5FC5\u987B\u662F\u51FD\u6570\u3002");
        const context = adapter.getContext();
        const source = context.eventSource;
        const types = context.eventTypes || context.event_types;
        const type = types?.[String(eventKey || "")];
        const remove = source?.removeListener || source?.off;
        if (!source || typeof source.on !== "function" || typeof remove !== "function" || typeof type !== "string" || !type) {
          const error = new Error("[TLE Host Adapter " + id + "] \u4E0D\u652F\u6301\u4E8B\u4EF6\uFF1A" + eventKey);
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "event:" + String(eventKey || "");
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
        const key = String(eventKey || "");
        if (!["CHAT_RENAMED", "CHAT_DELETED"].includes(key)) {
          const error = new Error("[TLE Host Adapter " + id + "] \u4E0D\u5141\u8BB8\u53D1\u5E03\u5BBF\u4E3B\u4E8B\u4EF6\uFF1A" + key);
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "event:emit:" + key;
          throw error;
        }
        const context = adapter.getContext();
        const source = context.eventSource;
        const types = context.eventTypes || context.event_types;
        const type = types?.[key];
        if (!source || typeof source.emit !== "function" || typeof type !== "string" || !type) {
          const error = new Error("[TLE Host Adapter " + id + "] \u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u53D1\u5E03\u4E8B\u4EF6\uFF1A" + key);
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "event:emit:" + key;
          throw error;
        }
        return source.emit(type, ...args);
      },
      getInfo() {
        return Object.freeze({
          id,
          version: "1.0.0",
          contextAvailable: true,
          requestHeadersAvailable: true,
          eventSourceAvailable: (() => {
            const context = adapter.getContext();
            const source = context.eventSource;
            const types = context.eventTypes || context.event_types;
            const remove = source?.removeListener || source?.off;
            return Boolean(source && typeof source.on === "function" && typeof remove === "function" && types && Object.values(types).some((type) => typeof type === "string" && type));
          })(),
          themeControlAvailable: hostDocument2.getElementById("themes")?.tagName === "SELECT",
          extensionStoreAvailable: id === "tt" && (() => {
            const store = hostWindow2.__TAURITAVERN__?.api?.extension?.store;
            return ["tryGetJson", "getJson", "setJson", "listKeys", "getBlob", "setBlob"].every((method) => typeof store?.[method] === "function");
          })(),
          ...extra
        });
      }
    };
    return Object.freeze(adapter);
  }
  function createSillyTavernAdapter(hostWindow2, hostDocument2 = hostWindow2?.document) {
    if (hostWindow2?.__TAURITAVERN__ || hostWindow2?.__TAURI_RUNNING__ === true || hostWindow2?.__TAURI__ || hostWindow2?.__TAURI_INTERNALS__) {
      throw new Error("[TLE Host Adapter] \u5F53\u524D\u4E0D\u662F\u53EF\u786E\u8BA4\u7684 PC SillyTavern \u5BBF\u4E3B\u3002");
    }
    assertWindow(hostWindow2, hostDocument2);
    return createAdapter("st", hostWindow2, hostDocument2, { runtimeAbi: null, hostKind: "web" });
  }
  async function createTauriTavernAdapter(hostWindow2, hostDocument2 = hostWindow2?.document) {
    const tt = hostWindow2?.__TAURITAVERN__;
    if (!tt || typeof tt !== "object") {
      throw new Error("[TLE Host Adapter] TT \u539F\u751F\u8FD0\u884C\u65F6\u672A\u5C31\u7EEA\u3002");
    }
    await tt.ready;
    if (tt.abiVersion !== TT_ABI_VERSION) {
      throw new Error("[TLE Host Adapter] \u672A\u9A8C\u8BC1\u7684 TT ABI\uFF1A" + String(tt.abiVersion));
    }
    const hostKind = hostWindow2.__TAURITAVERN_HOST__?.kind;
    if (!["desktop", "mobile"].includes(hostKind)) {
      throw new Error("[TLE Host Adapter] \u65E0\u6CD5\u786E\u8BA4 TT \u5BBF\u4E3B\u7C7B\u578B\u3002");
    }
    assertWindow(hostWindow2, hostDocument2);
    return createAdapter("tt", hostWindow2, hostDocument2, {
      runtimeAbi: tt.abiVersion,
      hostKind
    });
  }
  async function resolveHostAdapter(hostWindow2, hostDocument2 = hostWindow2?.document) {
    if (!hostWindow2) throw new Error("[TLE Host Adapter] \u7F3A\u5C11\u5BBF\u4E3B window\u3002");
    if (hostWindow2.__TAURITAVERN__ || hostWindow2.__TAURI_RUNNING__ === true) {
      return createTauriTavernAdapter(hostWindow2, hostDocument2);
    }
    if (hostWindow2.__TAURI__ || hostWindow2.__TAURI_INTERNALS__) {
      throw new Error("[TLE Host Adapter] \u68C0\u6D4B\u5230\u672A\u77E5 Tauri \u5BBF\u4E3B\uFF1B\u505C\u6B62\u542F\u52A8\uFF0C\u7981\u6B62\u56DE\u9000\u5230 PC API\u3002");
    }
    return createSillyTavernAdapter(hostWindow2, hostDocument2);
  }

  // runtime/core/package-channel.js
  var REPOSITORY = "jerinmiss620-web/Tavern-Layout-Engine";
  var RAW = "https://raw.githubusercontent.com/" + REPOSITORY + "/main/";
  var TEST_RAW = "https://raw.githubusercontent.com/" + REPOSITORY + "/integration/phase-3.6.3-scroll-bottom-20261130/";
  var PACKAGE_MANIFEST_URLS = Object.freeze({
    stable: RAW + "runtime/packages/latest.json",
    test: TEST_RAW + "channels/test-runtime-packages.json"
  });
  function resolvePackageFeed(hostWindow2) {
    const testLoader = hostWindow2?.__TLE_REMOTE_LOADER_TEST_V1__;
    const isActiveTestLoader = testLoader?.channel === "test" && typeof testLoader?.destroy === "function" && Boolean(testLoader?.diagnostics) && testLoader.diagnostics.destroyed !== true;
    const channel = isActiveTestLoader ? "test" : "stable";
    return Object.freeze({ channel, manifestUrl: PACKAGE_MANIFEST_URLS[channel] });
  }

  // runtime/core/package-updater.js
  var DB_NAME2 = "TLE_Core_Module_Cache";
  var DB_VERSION2 = 1;
  var STORE_MODULES = "modules";
  var STORE_MANIFESTS = "manifests";
  var STORE_STATES = "states";
  var MAX_PACKAGE_BYTES = 10 * 1024 * 1024;
  var ID_PATTERN4 = /^[a-z][a-z0-9.-]{0,95}$/;
  var VERSION_PATTERN3 = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
  var PERMISSION_PATTERN2 = /^(?:settings:(?:read|write)|events:subscribe|service:[a-z][a-z0-9.-]{0,95})$/;
  function safeString(value, limit = 160) {
    return String(value ?? "").slice(0, limit);
  }
  function makeKey(channel, id, suffix) {
    return "v3:" + channel + ":" + id + ":" + suffix;
  }
  function manifestKey(channel) {
    return "v3:" + channel + ":latest";
  }
  function hexToBase64(hex, win) {
    const bytes = new Uint8Array(hex.match(/.{2}/g).map((value) => parseInt(value, 16)));
    let binary = "";
    for (const value of bytes) binary += String.fromCharCode(value);
    return win.btoa(binary);
  }
  function sourceRoutes(sourceUrl) {
    const match = String(sourceUrl).match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([a-f0-9]{40})\/(.+)$/);
    if (!match) throw new Error("Package source_url \u5FC5\u987B\u662F\u56FA\u5B9A commit \u7684 raw GitHub \u5730\u5740\u3002");
    const [, owner, repo, commit, path] = match;
    const immutable = owner + "/" + repo + "@" + commit + "/" + path;
    return [
      "https://cdn.jsdelivr.net/gh/" + immutable,
      "https://fastly.jsdelivr.net/gh/" + immutable,
      sourceUrl
    ];
  }
  function validateManifest(input) {
    if (!input || typeof input !== "object" || Array.isArray(input) || input.schema_version !== 1 || input.project !== "Tavern Layout Engine" || input.api_version !== 3 || !VERSION_PATTERN3.test(String(input.version || "")) || !["stable", "test"].includes(input.channel) || !Array.isArray(input.packages) || input.packages.length > 64) {
      throw new Error("[TLE Package Updater] Package manifest schema/channel/API version is invalid.");
    }
    const ids = /* @__PURE__ */ new Set();
    const packages = input.packages.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Package record must be an object.");
      const id = String(item.id || "");
      const version2 = String(item.version || "");
      const name = String(item.name || "").trim();
      const commit = String(item.source_commit || "");
      const path = String(item.source_path || "");
      const sourceUrl = String(item.source_url || "");
      const globalName = String(item.global_name || "");
      const permissions = item.permissions;
      const settingsVersion = Number(item.settings_schema_version);
      const size = Number(item.size_bytes);
      const sha = String(item.sha256 || "").toLowerCase();
      if (!ID_PATTERN4.test(id) || ids.has(id)) throw new Error("Package ID is invalid or duplicated: " + id);
      ids.add(id);
      if (!VERSION_PATTERN3.test(version2)) throw new Error("Package version is invalid: " + id);
      if (!name || name.length > 64) throw new Error("Package name is invalid: " + id);
      if (item.api_version !== 3) throw new Error("Package API version must be 3: " + id);
      if (!Number.isInteger(settingsVersion) || settingsVersion < 1) throw new Error("Package settings schema version is invalid: " + id);
      if (typeof item.enabled_by_default !== "boolean") throw new Error("Package enabled_by_default must be boolean: " + id);
      if (!Array.isArray(permissions) || permissions.some((value) => typeof value !== "string" || !PERMISSION_PATTERN2.test(value)) || new Set(permissions).size !== permissions.length) throw new Error("Package permissions are invalid: " + id);
      if (item.dependencies !== void 0 && (!Array.isArray(item.dependencies) || item.dependencies.length !== 0)) {
        throw new Error("Core API v3 packages cannot declare dependencies: " + id);
      }
      if (!globalName.startsWith("TLEPackages.") || !/^TLEPackages(?:\.[A-Za-z][A-Za-z0-9]*)+$/.test(globalName)) {
        throw new Error("Package global_name is invalid: " + id);
      }
      if (!commit || !/^[a-f0-9]{40}$/.test(commit)) throw new Error("Package source commit is invalid: " + id);
      const expectedPrefix = "runtime/packages/" + id + "/v" + version2 + "/";
      if (!path.startsWith(expectedPrefix) || path.includes("..") || !/\.js$/.test(path)) {
        throw new Error("Package source_path is invalid: " + id);
      }
      const expectedUrl = "https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/" + commit + "/" + path;
      if (sourceUrl !== expectedUrl) throw new Error("Package source_url does not match its immutable commit/path: " + id);
      if (!/^[a-f0-9]{64}$/.test(sha)) throw new Error("Package SHA-256 is invalid: " + id);
      if (!Number.isInteger(size) || size < 1 || size > MAX_PACKAGE_BYTES) throw new Error("Package size is outside the allowed range: " + id);
      const order = item.order === void 0 ? 0 : Number(item.order);
      if (!Number.isFinite(order)) throw new Error("Package order is invalid: " + id);
      return Object.freeze({
        id,
        name,
        version: version2,
        api_version: 3,
        settings_schema_version: settingsVersion,
        enabled_by_default: item.enabled_by_default,
        permissions: Object.freeze([...permissions]),
        global_name: globalName,
        source_path: path,
        source_commit: commit,
        source_url: sourceUrl,
        sha256: sha,
        size_bytes: size,
        order
      });
    });
    packages.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    return Object.freeze({
      schema_version: 1,
      project: input.project,
      api_version: 3,
      version: String(input.version),
      channel: input.channel,
      packages: Object.freeze(packages)
    });
  }
  function createPackageCache(factory) {
    let dbPromise = null;
    let closed = false;
    function open() {
      if (closed) return Promise.reject(new Error("Package cache \u5DF2\u5173\u95ED\u3002"));
      if (dbPromise) return dbPromise;
      if (!factory || typeof factory.open !== "function") return Promise.reject(new Error("IndexedDB \u4E0D\u53EF\u7528\uFF0CPackage LKG \u65E0\u6CD5\u5B89\u5168\u4FDD\u5B58\u3002"));
      const pending = new Promise((resolve, reject) => {
        let request2;
        try {
          request2 = factory.open(DB_NAME2, DB_VERSION2);
        } catch (error) {
          reject(error);
          return;
        }
        request2.onupgradeneeded = () => {
          const db = request2.result;
          if (!db.objectStoreNames.contains(STORE_MODULES)) db.createObjectStore(STORE_MODULES, { keyPath: "key" });
          if (!db.objectStoreNames.contains(STORE_MANIFESTS)) db.createObjectStore(STORE_MANIFESTS, { keyPath: "key" });
          if (!db.objectStoreNames.contains(STORE_STATES)) db.createObjectStore(STORE_STATES, { keyPath: "key" });
        };
        request2.onsuccess = () => {
          const db = request2.result;
          db.onversionchange = () => {
            try {
              db.close();
            } catch {
            }
            if (dbPromise === pending) dbPromise = null;
          };
          resolve(db);
        };
        request2.onerror = () => reject(request2.error || new Error("Package cache open failed."));
        request2.onblocked = () => reject(new Error("Package cache open blocked."));
      });
      dbPromise = pending;
      pending.catch(() => {
        if (dbPromise === pending) dbPromise = null;
      });
      return pending;
    }
    async function request(storeName, mode, method, value) {
      const db = await open();
      return new Promise((resolve, reject) => {
        let transaction;
        let result;
        try {
          transaction = db.transaction(storeName, mode);
          const objectStore = transaction.objectStore(storeName);
          const req = method === "getAll" ? objectStore.getAll() : method === "get" ? objectStore.get(value) : method === "put" ? objectStore.put(value) : null;
          if (!req) throw new Error("Unsupported cache operation: " + method);
          req.onsuccess = () => {
            result = req.result;
          };
          req.onerror = () => reject(req.error || new Error("Package cache request failed."));
          transaction.oncomplete = () => resolve(result);
          transaction.onerror = () => reject(transaction.error || new Error("Package cache transaction failed."));
          transaction.onabort = () => reject(transaction.error || new Error("Package cache transaction aborted."));
        } catch (error) {
          reject(error);
        }
      });
    }
    async function put(storeName, record) {
      await request(storeName, "readwrite", "put", record);
      const saved = await request(storeName, "readonly", "get", record.key);
      if (!saved || saved.key !== record.key) throw new Error("Package cache read-back failed: " + record.key);
      return saved;
    }
    async function getModule(channel, id, version2) {
      return request(STORE_MODULES, "readonly", "get", makeKey(channel, id, version2));
    }
    async function putModule(record) {
      const saved = await put(STORE_MODULES, record);
      if (saved.sha256 !== record.sha256 || saved.source !== record.source || saved.size_bytes !== record.size_bytes) throw new Error("Package source cache verification failed: " + record.id);
      return saved;
    }
    async function getState(channel, id) {
      return request(STORE_STATES, "readonly", "get", makeKey(channel, id, "state"));
    }
    async function putState(state) {
      const saved = await put(STORE_STATES, state);
      if (saved.activeVersion !== state.activeVersion || saved.previousVersion !== state.previousVersion || saved.enabled !== state.enabled) throw new Error("Package state cache verification failed: " + state.id);
      return saved;
    }
    async function listStates(channel) {
      const all = await request(STORE_STATES, "readonly", "getAll");
      return all.filter((item) => item?.channel === channel && typeof item.id === "string" && item.key === makeKey(channel, item.id, "state"));
    }
    async function putManifest(manifest) {
      return put(STORE_MANIFESTS, manifest);
    }
    function close() {
      if (closed) return false;
      closed = true;
      if (dbPromise) void dbPromise.then((db) => {
        try {
          db.close();
        } catch {
        }
      }).catch(() => {
      });
      dbPromise = null;
      return true;
    }
    return Object.freeze({ open, getModule, putModule, getState, putState, listStates, putManifest, close });
  }
  function createPackageUpdater(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    const channel = String(options.channel || "stable");
    if (!Object.hasOwn(PACKAGE_MANIFEST_URLS, channel)) throw new Error("Unsupported package update channel: " + channel);
    const manifestUrl = String(options.manifestUrl || PACKAGE_MANIFEST_URLS[channel]);
    const fetcher = options.fetcher || hostWindow2?.fetch?.bind(hostWindow2);
    const TextEncoderCtor = options.TextEncoder || hostWindow2?.TextEncoder || globalThis.TextEncoder;
    const cache = options.cache || createPackageCache(hostWindow2?.indexedDB);
    const executeOverride = typeof options.executeSource === "function" ? options.executeSource : null;
    const now = typeof options.now === "function" ? options.now : () => (/* @__PURE__ */ new Date()).toISOString();
    let destroyed = false;
    let updatePromise = null;
    let remotePromise = null;
    let remoteController = null;
    function assertAlive() {
      if (destroyed) throw new Error("[TLE Package Updater] Updater \u5DF2\u9500\u6BC1\u3002");
    }
    function assertSignal4(signal) {
      if (signal?.aborted) {
        const error = new Error("Package update \u5DF2\u53D6\u6D88\u3002");
        error.name = "AbortError";
        throw error;
      }
    }
    async function hashSource(source) {
      if (typeof TextEncoderCtor !== "function" || !hostWindow2?.crypto?.subtle) {
        throw new Error("\u5F53\u524D\u5BBF\u4E3B\u7F3A\u5C11 Package SHA-256 \u9A8C\u8BC1\u80FD\u529B\u3002");
      }
      const bytes = new TextEncoderCtor().encode(source);
      const digest = await hostWindow2.crypto.subtle.digest("SHA-256", bytes);
      const sha256 = [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
      return { bytes, sha256 };
    }
    async function fetchSource(record, signal) {
      if (typeof fetcher !== "function") throw new Error("Package \u6E90\u7801\u4E0B\u8F7D\u63A5\u53E3\u4E0D\u53EF\u7528\u3002");
      let lastError = null;
      for (const url of sourceRoutes(record.source_url)) {
        assertSignal4(signal);
        try {
          const response = await fetcher(url, { cache: "no-cache", signal });
          if (!response?.ok) throw new Error("HTTP " + (response?.status ?? "unknown"));
          const source = await response.text();
          const verified = await hashSource(source);
          if (verified.bytes.byteLength !== record.size_bytes || verified.sha256 !== record.sha256) {
            throw new Error("Package \u6E90\u7801\u5927\u5C0F\u6216 SHA-256 \u6821\u9A8C\u5931\u8D25\u3002");
          }
          return source;
        } catch (error) {
          if (error?.name === "AbortError") throw error;
          lastError = error;
        }
      }
      throw new Error("Package \u6E90\u7801\u4E0B\u8F7D/\u6821\u9A8C\u5931\u8D25\uFF1A" + record.id + " \xB7 " + safeString(lastError?.message || lastError));
    }
    function resolveGlobal(globalName) {
      let current = hostWindow2;
      for (const part of globalName.split(".")) current = current?.[part];
      return current || null;
    }
    function assignGlobal(globalName, value) {
      const parts = globalName.split(".");
      let current = hostWindow2;
      for (const part of parts.slice(0, -1)) {
        if (!current[part] || typeof current[part] !== "object") current[part] = {};
        current = current[part];
      }
      const last = parts.at(-1);
      if (value == null) {
        try {
          delete current[last];
        } catch {
          current[last] = void 0;
        }
      } else current[last] = value;
    }
    function definitionFromGlobal(record) {
      const module = resolveGlobal(record.global_name);
      return module && typeof module === "object" ? module.definition || null : null;
    }
    function validateDefinition(record, definition) {
      if (!definition || typeof definition !== "object" || Array.isArray(definition)) {
        throw new Error("Package \u672A\u5BFC\u51FA definition\uFF1A" + record.id);
      }
      if (definition.id !== record.id || definition.name !== record.name || definition.version !== record.version || definition.apiVersion !== 3 || definition.settingsSchemaVersion !== record.settings_schema_version || definition.enabledByDefault !== record.enabled_by_default) {
        throw new Error("Package definition \u4E0E manifest \u5143\u6570\u636E\u4E0D\u4E00\u81F4\uFF1A" + record.id);
      }
      if (!Array.isArray(definition.permissions)) throw new Error("Package permissions \u7F3A\u5931\uFF1A" + record.id);
      const expected = [...record.permissions].sort();
      const actual = [...definition.permissions].sort();
      if (JSON.stringify(expected) !== JSON.stringify(actual)) throw new Error("Package permissions \u4E0E manifest \u4E0D\u4E00\u81F4\uFF1A" + record.id);
      if (Object.prototype.hasOwnProperty.call(definition, "dependencies") || Object.prototype.hasOwnProperty.call(definition, "parentId")) {
        throw new Error("Core API v3 \u7981\u6B62 package dependencies/parentId\uFF1A" + record.id);
      }
      return definition;
    }
    function integrityFor(sha256) {
      return "sha256-" + hexToBase64(sha256, hostWindow2);
    }
    function appendScript(url, integrity, signal) {
      if (!hostDocument2?.createElement || !hostDocument2.head) return Promise.reject(new Error("\u5BBF\u4E3B document.head \u4E0D\u53EF\u7528\u3002"));
      return new Promise((resolve, reject) => {
        const script = hostDocument2.createElement("script");
        let settled = false;
        const cleanup = () => {
          signal?.removeEventListener?.("abort", onAbort);
          script.onload = null;
          script.onerror = null;
          try {
            script.remove();
          } catch {
          }
        };
        const finish = (error) => {
          if (settled) return;
          settled = true;
          cleanup();
          if (error) reject(error);
          else resolve(true);
        };
        const onAbort = () => finish(Object.assign(new Error("Package script load aborted."), { name: "AbortError" }));
        script.async = true;
        script.src = url;
        script.crossOrigin = "anonymous";
        if (integrity) script.integrity = integrity;
        script.onload = () => finish(null);
        script.onerror = () => finish(new Error("Package script load failed: " + url));
        signal?.addEventListener?.("abort", onAbort, { once: true });
        if (signal?.aborted) {
          onAbort();
          return;
        }
        hostDocument2.head.appendChild(script);
      });
    }
    async function executeSource(record, source, signal) {
      if (executeOverride) return executeOverride(record, source);
      const integrity = integrityFor(record.sha256);
      let lastError = null;
      for (const url of sourceRoutes(record.source_url)) {
        assertSignal4(signal);
        try {
          await appendScript(url, integrity, signal);
          const module = resolveGlobal(record.global_name);
          const definition = module?.definition;
          if (definition?.id === record.id && definition?.version === record.version) return module;
          throw new Error("Package script loaded but its definition is missing or mismatched.");
        } catch (error) {
          if (error?.name === "AbortError") throw error;
          lastError = error;
        }
      }
      try {
        if (typeof hostWindow2?.Blob !== "function" || typeof hostWindow2?.URL?.createObjectURL !== "function") {
          throw new Error("Blob script fallback is unavailable.");
        }
        const url = hostWindow2.URL.createObjectURL(new hostWindow2.Blob([source], { type: "text/javascript" }));
        try {
          await appendScript(url, null, signal);
        } finally {
          try {
            hostWindow2.URL.revokeObjectURL(url);
          } catch {
          }
        }
        const module = resolveGlobal(record.global_name);
        if (module?.definition?.id === record.id && module.definition.version === record.version) return module;
        throw new Error("Verified cached Package did not expose its definition.");
      } catch (error) {
        if (error?.name === "AbortError") throw error;
        throw new Error("Package script execution failed: " + record.id + " \xB7 " + safeString(error?.message || lastError?.message || error));
      }
    }
    async function cachedRecord(record) {
      return {
        key: makeKey(record.channel, record.id, record.version),
        channel: record.channel,
        id: record.id,
        name: record.name,
        version: record.version,
        api_version: record.api_version,
        settings_schema_version: record.settings_schema_version,
        enabled_by_default: record.enabled_by_default,
        permissions: [...record.permissions],
        global_name: record.global_name,
        source_path: record.source_path,
        source_commit: record.source_commit,
        source_url: record.source_url,
        sha256: record.sha256,
        size_bytes: record.size_bytes,
        source: record.source
      };
    }
    async function verifyCached(record) {
      if (!record || typeof record.source !== "string") throw new Error("Package LKG source is missing.");
      const verified = await hashSource(record.source);
      if (verified.sha256 !== record.sha256 || verified.bytes.byteLength !== record.size_bytes) {
        throw new Error("Package LKG hash/size verification failed: " + record.id);
      }
      return verified;
    }
    async function applyRecord(core, record, source, enabled, signal) {
      const current = core.getStatus(record.id);
      const previousGlobal = resolveGlobal(record.global_name);
      const previousDefinition = previousGlobal?.definition || null;
      await executeSource(record, source, signal);
      const definition = validateDefinition(record, definitionFromGlobal(record));
      try {
        if (current && !enabled && current.status === "active") {
          await core.stop(record.id);
        }
        if (current) {
          await core.replace(record.id, definition);
        } else {
          core.register(definition);
        }
        let status = core.getStatus(record.id);
        if (enabled && status?.status !== "active") await core.start(record.id);
        else if (!enabled && status?.status === "active") await core.stop(record.id);
        core.setEnabledState(record.id, enabled);
        status = core.getStatus(record.id);
        if (enabled && status?.status !== "active") throw new Error("Package \u672A\u8FDB\u5165 active \u72B6\u6001\uFF1A" + record.id);
        if (!enabled && status?.status === "active") throw new Error("Package \u5E94\u4FDD\u6301\u505C\u7528\u72B6\u6001\uFF1A" + record.id);
        return { status, previousVersion: current?.version || null };
      } catch (error) {
        if (current && previousDefinition) {
          try {
            await core.replace(record.id, previousDefinition);
          } catch {
          }
          assignGlobal(record.global_name, previousGlobal);
        } else {
          try {
            if (core.getStatus(record.id)) await core.stop(record.id);
            if (core.getStatus(record.id)) core.setEnabledState(record.id, false);
          } catch {
          }
          assignGlobal(record.global_name, previousGlobal);
        }
        throw error;
      }
    }
    async function restore(core) {
      assertAlive();
      if (updatePromise || remotePromise) throw new Error("Package update \u6B63\u5728\u6267\u884C\uFF0C\u4E0D\u80FD\u5E76\u884C\u6062\u590D\u3002");
      await cache.open();
      const states = await cache.listStates(channel);
      const restored = [], rolledBack = [], failed = [];
      for (const state of states) {
        const versions = [state.activeVersion, state.previousVersion].filter((value, index, all) => typeof value === "string" && all.indexOf(value) === index);
        if (!versions.length) continue;
        let loaded = false;
        let lastError = null;
        for (const version2 of versions) {
          const cached = await cache.getModule(channel, state.id, version2);
          if (!cached) {
            lastError = new Error("Cached Package record missing.");
            continue;
          }
          try {
            await verifyCached(cached);
            const record = { ...cached, channel };
            const enabled = state.enabled !== false;
            await applyRecord(core, record, cached.source, enabled, null);
            if (version2 !== state.activeVersion) {
              await cache.putState({
                ...state,
                activeVersion: version2,
                previousVersion: state.activeVersion,
                failedVersion: state.activeVersion,
                updatedAt: now()
              });
              rolledBack.push({ id: state.id, from: state.activeVersion, to: version2 });
            } else restored.push({ id: state.id, version: version2 });
            loaded = true;
            break;
          } catch (error) {
            lastError = error;
          }
        }
        if (!loaded) failed.push({ id: state.id, error: safeString(lastError?.message || lastError) });
      }
      return Object.freeze({
        restored: Object.freeze(restored),
        rolledBack: Object.freeze(rolledBack),
        failed: Object.freeze(failed)
      });
    }
    async function update(core, input, internalOptions = {}) {
      assertAlive();
      if (updatePromise || remotePromise && internalOptions.fromRemote !== true) throw new Error("Package update \u5DF2\u5728\u6267\u884C\u3002");
      const signal = internalOptions.signal || null;
      const manifest = validateManifest(input);
      if (manifest.channel !== channel) throw new Error("Package manifest channel does not match this Loader channel.");
      const task = (async () => {
        await cache.open();
        const updated = [], unchanged = [], disabled = [], failed = [];
        for (const record of manifest.packages) {
          assertSignal4(signal);
          const state = await cache.getState(channel, record.id);
          const current = core.getStatus(record.id);
          const enabled = state?.enabled ?? record.enabled_by_default;
          if (current?.version === record.version) {
            try {
              if (enabled && current.status !== "active") await core.start(record.id);
              else if (!enabled && current.status === "active") await core.stop(record.id);
              core.setEnabledState(record.id, enabled);
              let saved = await cache.getModule(channel, record.id, record.version);
              if (saved) {
                try {
                  await verifyCached(saved);
                } catch {
                  saved = null;
                }
              }
              if (!saved) {
                const source = await fetchSource(record, signal);
                await cache.putModule(await cachedRecord({ ...record, channel, source }));
              }
              await cache.putState({
                key: makeKey(channel, record.id, "state"),
                channel,
                id: record.id,
                activeVersion: record.version,
                previousVersion: state?.previousVersion || null,
                enabled,
                updatedAt: state?.updatedAt || now()
              });
              unchanged.push({ id: record.id, version: record.version, enabled });
            } catch (error) {
              if (error?.name === "AbortError") throw error;
              failed.push({ id: record.id, version: record.version, error: safeString(error?.message || error) });
            }
            continue;
          }
          let previousGlobal = resolveGlobal(record.global_name);
          let previousDefinition = previousGlobal?.definition || null;
          try {
            const source = await fetchSource(record, null);
            await cache.putModule(await cachedRecord({ ...record, channel, source }));
            const result = await applyRecord(core, record, source, enabled, signal);
            const previousVersion = result.previousVersion || state?.activeVersion || null;
            const nextState = {
              key: makeKey(channel, record.id, "state"),
              channel,
              id: record.id,
              activeVersion: record.version,
              previousVersion: previousVersion && previousVersion !== record.version ? previousVersion : null,
              enabled,
              updatedAt: now()
            };
            try {
              await cache.putState(nextState);
            } catch (error) {
              if (previousDefinition && core.getStatus(record.id)) {
                try {
                  await core.replace(record.id, previousDefinition);
                } catch {
                }
                assignGlobal(record.global_name, previousGlobal);
              } else {
                try {
                  await core.stop(record.id);
                } catch {
                }
              }
              throw error;
            }
            if (enabled) updated.push({ id: record.id, version: record.version });
            else disabled.push({ id: record.id, version: record.version });
          } catch (error) {
            if (error?.name === "AbortError") throw error;
            failed.push({ id: record.id, version: record.version, error: safeString(error?.message || error) });
          }
        }
        await cache.putManifest({
          key: manifestKey(channel),
          channel,
          version: manifest.version,
          packageIds: manifest.packages.map((item) => item.id),
          updatedAt: now()
        });
        const manifestIds = new Set(manifest.packages.map((item) => item.id));
        const unlistedInstalled = core.getStatus().filter((item) => !manifestIds.has(item.id)).map((item) => item.id);
        return Object.freeze({
          channel,
          manifestVersion: manifest.version,
          updated: Object.freeze(updated),
          unchanged: Object.freeze(unchanged),
          disabled: Object.freeze(disabled),
          failed: Object.freeze(failed),
          unlistedInstalled: Object.freeze(unlistedInstalled)
        });
      })();
      updatePromise = task;
      try {
        return await task;
      } finally {
        if (updatePromise === task) updatePromise = null;
      }
    }
    async function updateFromRemote(core) {
      assertAlive();
      if (updatePromise || remotePromise) throw new Error("Package update \u5DF2\u5728\u6267\u884C\u3002");
      if (typeof fetcher !== "function") throw new Error("Package manifest fetch is unavailable.");
      const AbortControllerCtor = hostWindow2?.AbortController || globalThis.AbortController;
      const controller = typeof AbortControllerCtor === "function" ? new AbortControllerCtor() : null;
      const signal = controller?.signal || null;
      remoteController = controller;
      const task = (async () => {
        const response = await fetcher(manifestUrl, { cache: "no-cache", signal });
        assertAlive();
        assertSignal4(signal);
        if (!response?.ok) throw new Error("Package manifest HTTP " + (response?.status ?? "unknown"));
        const raw = await response.text();
        assertSignal4(signal);
        const byteLength = typeof TextEncoderCtor === "function" ? new TextEncoderCtor().encode(raw).byteLength : raw.length;
        if (byteLength > 1024 * 1024) throw new Error("Package manifest exceeds the 1 MiB safety limit.");
        let manifest;
        try {
          manifest = JSON.parse(raw);
        } catch {
          throw new Error("Package manifest JSON is invalid.");
        }
        return update(core, manifest, { fromRemote: true, signal });
      })();
      remotePromise = task;
      try {
        return await task;
      } finally {
        if (remotePromise === task) remotePromise = null;
        if (remoteController === controller) remoteController = null;
      }
    }
    async function rollbackFailedEnable(core, key, state, current) {
      const failedVersion = core.getStatus(key)?.version || state?.activeVersion || current.version;
      const previousVersion = state?.previousVersion || null;
      if (previousVersion && previousVersion !== failedVersion) {
        try {
          const cached = await cache.getModule(channel, key, previousVersion);
          if (cached) {
            await verifyCached(cached);
            await applyRecord(core, { ...cached, channel }, cached.source, false, null);
            await cache.putState({
              key: makeKey(channel, key, "state"),
              channel,
              id: key,
              activeVersion: previousVersion,
              previousVersion: failedVersion,
              failedVersion,
              enabled: false,
              updatedAt: now()
            });
            return true;
          }
        } catch {
        }
      }
      try {
        await core.stop(key);
      } catch {
      }
      const status = core.getStatus(key);
      if (status && status.status !== "active" && status.status !== "starting") {
        try {
          core.setEnabledState(key, false);
        } catch {
        }
      }
      try {
        await cache.putState({
          key: makeKey(channel, key, "state"),
          channel,
          id: key,
          activeVersion: failedVersion,
          previousVersion,
          failedVersion,
          enabled: false,
          updatedAt: now()
        });
      } catch {
      }
      return false;
    }
    async function setEnabled(core, id, enabled) {
      assertAlive();
      if (updatePromise || remotePromise) throw new Error("Package update \u6B63\u5728\u6267\u884C\uFF0C\u4E0D\u80FD\u5E76\u884C\u5207\u6362\u6A21\u5757\u72B6\u6001\u3002");
      const task = (async () => {
        const key = String(id || "");
        if (!ID_PATTERN4.test(key) || typeof enabled !== "boolean") throw new Error("Package enable state is invalid.");
        const state = await cache.getState(channel, key);
        const current = core.getStatus(key);
        if (!current) throw new Error("Package is not installed: " + key);
        const previousEnabled = state?.enabled ?? current.enabled ?? current.enabledByDefault;
        if (previousEnabled === enabled && (enabled ? current.status === "active" : current.status !== "active")) {
          return Object.freeze({ id: key, enabled, status: "unchanged" });
        }
        if (enabled) {
          if (current.status !== "active") {
            try {
              await core.start(key);
            } catch (error) {
              if (!previousEnabled) await rollbackFailedEnable(core, key, state, current);
              throw error;
            }
          }
        } else if (current.status === "active") {
          await core.stop(key);
        }
        core.setEnabledState(key, enabled);
        try {
          await cache.putState({
            key: makeKey(channel, key, "state"),
            channel,
            id: key,
            activeVersion: state?.activeVersion || current.version,
            previousVersion: state?.previousVersion || null,
            enabled,
            updatedAt: now()
          });
        } catch (error) {
          try {
            if (previousEnabled && core.getStatus(key)?.status !== "active") await core.start(key);
            else if (!previousEnabled && core.getStatus(key)?.status === "active") await core.stop(key);
            core.setEnabledState(key, previousEnabled);
          } catch {
          }
          throw error;
        }
        return Object.freeze({ id: key, enabled, status: "updated" });
      })();
      updatePromise = task;
      try {
        return await task;
      } finally {
        if (updatePromise === task) updatePromise = null;
      }
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      try {
        remoteController?.abort();
      } catch {
      }
      cache.close();
      return true;
    }
    return Object.freeze({ restore, update, updateFromRemote, setEnabled, destroy });
  }

  // runtime/core/startup.js
  function startTLECore(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    const globalKey = String(options.globalKey || "__TAVERN_LAYOUT_ENGINE_V02__");
    const version2 = String(options.version || "");
    const requiredPackageIds2 = Array.isArray(options.requiredPackageIds) ? [...new Set(options.requiredPackageIds.map((value) => String(value || "").trim()).filter(Boolean))] : [];
    const AbortControllerCtor = options.AbortController || hostWindow2?.AbortController || globalThis.AbortController;
    if (!hostWindow2 || !hostDocument2 || !version2 || !requiredPackageIds2.length || typeof AbortControllerCtor !== "function" || typeof options.resolveHostAdapter !== "function" || typeof options.createCore !== "function" || typeof options.createPackageUpdater !== "function" || typeof options.resolvePackageFeed !== "function") throw new Error("[TLE Core v3] \u542F\u52A8\u53C2\u6570\u6216\u5BBF\u4E3B\u80FD\u529B\u4E0D\u5B8C\u6574\u3002");
    const controller = new AbortControllerCtor();
    const previous = hostWindow2[globalKey] || null;
    const pendingState = { destroyed: true, ready: false };
    let core = null;
    let exposedCore = null;
    let settled = false;
    let resolveReady;
    let rejectReady;
    const ready = new Promise((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });
    ready.catch(() => {
    });
    function assertActive() {
      if (controller.signal.aborted) {
        const error = new Error("[TLE Core v3] \u542F\u52A8\u5DF2\u53D6\u6D88\u3002");
        error.name = "AbortError";
        throw error;
      }
    }
    async function destroyPending() {
      if (!controller.signal.aborted) controller.abort();
      pendingState.destroyed = true;
      pendingState.ready = false;
      if (core) {
        if (core.state) core.state.ready = false;
        return core.destroy();
      }
      return true;
    }
    const pendingApi = Object.freeze({
      version: version2,
      apiVersion: 3,
      remoteLoaderManaged: true,
      ready,
      state: pendingState,
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      destroy: destroyPending
    });
    hostWindow2[globalKey] = pendingApi;
    const startup = (async () => {
      try {
        assertActive();
        const hostAdapter = await options.resolveHostAdapter(hostWindow2, hostDocument2);
        assertActive();
        const packageFeed = options.resolvePackageFeed(hostWindow2);
        const packageUpdater = options.createPackageUpdater({ hostWindow: hostWindow2, hostDocument: hostDocument2, ...packageFeed });
        if (previous && previous.state?.destroyed !== true) {
          if (typeof previous.destroy !== "function") throw new Error("[TLE Core v3] \u65E7 Core \u7F3A\u5C11 destroy()\uFF1B\u62D2\u7EDD\u5E76\u884C\u542F\u52A8\u4E24\u4E2A\u8FD0\u884C\u65F6\u3002");
          await previous.destroy();
          assertActive();
          if (previous.state && previous.state.destroyed !== true) {
            throw new Error("[TLE Core v3] \u65E7 Core \u672A\u786E\u8BA4\u9500\u6BC1\uFF1B\u62D2\u7EDD\u542F\u52A8\u7B2C\u4E8C\u4E2A\u8FD0\u884C\u65F6\u3002");
          }
        }
        const coreState = { destroyed: false, ready: false };
        core = options.createCore({
          hostWindow: hostWindow2,
          hostDocument: hostDocument2,
          hostAdapter,
          version: version2,
          rootId: "tle-v3-root-" + version2.replaceAll(".", "-"),
          staged: true,
          ready,
          state: coreState
        });
        if (!core || typeof core.setPackageUpdater !== "function" || typeof core.restorePackages !== "function" || typeof core.updatePackages !== "function" || typeof core.getStatus !== "function" || typeof core.activate !== "function" || typeof core.destroy !== "function") throw new Error("[TLE Core v3] Core runtime \u672A\u63D0\u4F9B\u5B8C\u6574\u7684\u542F\u52A8\u5951\u7EA6\u3002");
        exposedCore = Object.freeze({
          ...core,
          destroy: async () => {
            if (!controller.signal.aborted) controller.abort();
            return core.destroy();
          }
        });
        hostWindow2[globalKey] = exposedCore;
        core.setPackageUpdater(packageUpdater);
        let restoreError = null;
        try {
          await core.restorePackages();
        } catch (error) {
          restoreError = error;
        }
        assertActive();
        let updateError = null;
        let updateResult = null;
        try {
          updateResult = await core.updatePackages();
        } catch (error) {
          updateError = error;
        }
        assertActive();
        const unavailable = requiredPackageIds2.filter((id) => {
          const status = core.getStatus(id);
          return !status || status.enabled !== false && status.status !== "active";
        });
        const navigation = core.getStatus("navigation");
        if (unavailable.length || navigation?.status !== "active") {
          const details = unavailable.length ? "\u672A\u5C31\u7EEA\u529F\u80FD\u5305\uFF1A" + unavailable.join(", ") : "\u4FA7\u8FB9\u5BFC\u822A\u672A\u8FDB\u5165 active \u72B6\u6001";
          throw new Error("[TLE Core v3] \u5FC5\u9700\u529F\u80FD\u5305\u672A\u901A\u8FC7\u542F\u52A8\u68C0\u67E5\uFF1A" + details + (updateError ? "\uFF1B\u66F4\u65B0\u9519\u8BEF\uFF1A" + String(updateError?.message || updateError) : ""));
        }
        if (restoreError || updateError || updateResult?.failed?.length) {
          const detail = updateError?.message || restoreError?.message || updateResult?.failed?.map((item) => item.id + ": " + item.message).join("\uFF1B") || "\u4F7F\u7528\u5DF2\u9A8C\u8BC1\u7684 LKG \u529F\u80FD\u5305\u7EE7\u7EED\u8FD0\u884C";
          try {
            options.onWarning?.("[TLE Core v3] \u8FDC\u7A0B\u66F4\u65B0\u672A\u5B8C\u5168\u6210\u529F\uFF0C\u5DF2\u9A8C\u8BC1\u7684\u529F\u80FD\u5305\u4ECD\u7136\u5065\u5EB7\uFF1A" + detail);
          } catch {
          }
        }
        core.activate();
        core.state.ready = true;
        settled = true;
        resolveReady(true);
        return exposedCore;
      } catch (error) {
        try {
          if (core) {
            if (core.state) core.state.ready = false;
            await core.destroy();
          } else {
            pendingState.destroyed = true;
            pendingState.ready = false;
          }
        } catch {
        }
        if (hostWindow2[globalKey] === pendingApi || hostWindow2[globalKey] === exposedCore) {
          if (previous) hostWindow2[globalKey] = previous;
          else {
            try {
              delete hostWindow2[globalKey];
            } catch {
              hostWindow2[globalKey] = null;
            }
          }
        }
        if (!settled) {
          settled = true;
          rejectReady(error);
        }
        try {
          options.onError?.(error);
        } catch {
        }
        return null;
      }
    })();
    return Object.freeze({ ready, startup, cancel: destroyPending, pendingApi });
  }

  // runtime/core/entry.js
  var scriptWindow = window;
  var hostWindow = scriptWindow.parent || scriptWindow;
  var hostDocument = hostWindow.document;
  var version = "0.3.384";
  var requiredPackageIds = define_TLE_REQUIRED_PACKAGE_IDS_default;
  startTLECore({
    hostWindow,
    hostDocument,
    version,
    requiredPackageIds,
    resolveHostAdapter,
    createCore: createTLECoreRuntime,
    createPackageUpdater,
    resolvePackageFeed,
    onWarning: (message) => {
      try {
        hostWindow.console?.warn?.(message);
      } catch {
      }
    },
    onError: (error) => {
      try {
        hostWindow.console?.error?.("[TLE Core v3] \u542F\u52A8\u5931\u8D25\uFF1BLoader \u5C06\u4F7F\u7528\u5DF2\u9A8C\u8BC1\u7684 LKG \u8FDB\u884C\u6062\u590D\u3002", error);
      } catch {
      }
    }
  });
})();
