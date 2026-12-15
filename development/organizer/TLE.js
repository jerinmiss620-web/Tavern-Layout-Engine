(() => {
  // <define:__TLE_REQUIRED_PACKAGE_IDS__>
  var define_TLE_REQUIRED_PACKAGE_IDS_default = ["host.workspaces", "navigation", "information-station", "organizer", "preset.companion", "session.companion", "session.floor", "session.shortcuts", "session.mask", "gallery.home", "chat.fade", "chat.scroll-bottom", "regex.grouping", "preset.grouping"];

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
      const placement = String(input.placement || "before-info");
      if (!ID_PATTERN2.test(id) || !ID_PATTERN2.test(routeId)) throw new Error("\u5BFC\u822A\u9879 ID \u6216 routeId \u65E0\u6548\u3002");
      if (!label || label.length > 64) throw new Error("\u5BFC\u822A\u9879 label \u5FC5\u987B\u4E3A 1\u201364 \u4E2A\u5B57\u7B26\u3002");
      if (!icon || icon.length > 96 || /[<>]/.test(icon)) throw new Error("\u5BFC\u822A\u9879 icon \u5FC5\u987B\u662F\u5B89\u5168\u7684\u56FE\u6807 class\u3002");
      if (!Number.isFinite(order)) throw new Error("\u5BFC\u822A\u9879 order \u5FC5\u987B\u662F\u6709\u9650\u6570\u5B57\u3002");
      if (!["before-info", "after-info"].includes(placement)) throw new Error("\u5BFC\u822A\u9879 placement \u65E0\u6548\uFF1A" + placement);
      if (items.has(id)) throw new Error("\u5BFC\u822A\u9879\u5DF2\u6CE8\u518C\uFF1A" + id);
      const item = Object.freeze({ id, label, routeId, icon, order, placement });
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
    function snapshot({ ids = null } = {}) {
      assertAlive();
      const included = Array.isArray(ids) ? new Set(ids.map((id) => String(id || ""))) : null;
      return Object.freeze([...items.values()].filter((item) => !included || included.has(item.id)).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)).map((item) => {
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
    "PRESET_RENAMED",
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
    const eventSubscriptions = /* @__PURE__ */ new Map();
    const lifecycleSubscribers = /* @__PURE__ */ new Set();
    let lifecycleSourceCleanup = null;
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
    function readIdentity2() {
      try {
        if (typeof hostAdapter?.getChatIdentity === "function") return hostAdapter.getChatIdentity();
        const snapshot = hostAdapter?.getChatSnapshot?.();
        if (!snapshot) return null;
        const { chat, ...identity } = snapshot;
        return Object.freeze(identity);
      } catch {
        return null;
      }
    }
    function addHostEventSubscriber(eventKey, callback, ownerId) {
      const adapter = requireAdapter("subscribe");
      let entry = eventSubscriptions.get(eventKey);
      if (!entry) {
        const subscribers = /* @__PURE__ */ new Set();
        const dispatch = (...args) => {
          for (const subscriber of [...subscribers]) {
            try {
              subscriber(...args);
            } catch (error) {
              report2(error, { type: "host-event-dispatch", ownerId, event: eventKey });
            }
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
          try {
            current.unsubscribe?.();
          } catch (error) {
            report2(error, { type: "event-unsubscribe", ownerId, event: eventKey });
          }
        }
        return true;
      };
    }
    function dispatchLifecycle(type) {
      const identity = readIdentity2();
      const currentChatId = String(identity?.currentChatId ?? "").trim();
      const lastMessageId = Number.isSafeInteger(identity?.lastMessageId) ? identity.lastMessageId : -1;
      const hasActiveChat = Boolean(currentChatId) || lastMessageId >= 0;
      const event = Object.freeze({
        type,
        chatKey: hasActiveChat ? identity?.chatKey || null : null,
        ownerType: identity?.ownerType || null,
        ownerId: identity?.ownerId || null,
        currentChatId: identity?.currentChatId ?? "",
        lastMessageId
      });
      for (const subscriber of [...lifecycleSubscribers]) {
        try {
          subscriber.deliver(event);
        } catch (error) {
          report2(error, { type: "lifecycle-dispatch", ownerId: subscriber.ownerId, event: type });
        }
      }
    }
    function ensureLifecycleSource() {
      if (lifecycleSourceCleanup) return true;
      const adapter = requireAdapter("subscribe");
      const subscriptions = [];
      const cleanupAll = () => {
        for (const cleanup of subscriptions.splice(0).reverse()) {
          try {
            cleanup?.();
          } catch (error) {
            report2(error, { type: "lifecycle-source-cleanup" });
          }
        }
      };
      for (const [eventKey, type] of [["CHAT_CHANGED", "chat-changed"], ["CHAT_LOADED", "chat-loaded"]]) {
        try {
          subscriptions.push(addHostEventSubscriber(eventKey, () => dispatchLifecycle(type), "core.chat-context"));
        } catch (error) {
          if (error?.code !== "TLE_HOST_CAPABILITY_UNSUPPORTED") {
            cleanupAll();
            throw error;
          }
        }
      }
      try {
        if (typeof adapter.observeChatRoot === "function") {
          const unsubscribe = adapter.observeChatRoot(() => dispatchLifecycle("chat-root-changed"));
          if (typeof unsubscribe === "function") subscriptions.push(unsubscribe);
        }
      } catch (error) {
        if (error?.code !== "TLE_HOST_CAPABILITY_UNSUPPORTED") {
          cleanupAll();
          throw error;
        }
      }
      if (!subscriptions.length) throw fail("\u5F53\u524D\u5BBF\u4E3B\u6CA1\u6709\u53EF\u7528\u7684\u804A\u5929\u751F\u547D\u5468\u671F\u901A\u77E5\u80FD\u529B\u3002");
      lifecycleSourceCleanup = cleanupAll;
      return true;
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
        getIdentity() {
          assertActive();
          return readIdentity2();
        },
        getSummary() {
          assertActive();
          if (typeof hostAdapter?.getChatSummary === "function") {
            return hostAdapter.getChatSummary();
          }
          const snapshot = requireAdapter("getChatSnapshot").getChatSnapshot();
          if (!snapshot) return null;
          const hiddenMessageIds = [];
          const chat = Array.isArray(snapshot.chat) ? snapshot.chat : [];
          for (let index = 0; index < chat.length; index++) {
            const message = chat[index];
            if (message?.is_system === true || message?.is_system === "true" || message?.is_system === 1) {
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
            hiddenMessageIds: Object.freeze(hiddenMessageIds)
          });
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
          const subscriber = { ownerId, deliver: (event) => deliver(handler, event) };
          lifecycleSubscribers.add(subscriber);
          try {
            ensureLifecycleSource();
          } catch (error) {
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
          if (!Array.isArray(eventKeys) || !eventKeys.length || typeof handler !== "function") {
            throw fail("subscribeEvents \u9700\u8981\u975E\u7A7A\u4E8B\u4EF6\u5217\u8868\u548C\u5904\u7406\u51FD\u6570\u3002");
          }
          const keys = [...new Set(eventKeys.map((value) => String(value || "").trim()))];
          const invalid = keys.find((key) => !ALLOWED_HOST_EVENTS.has(key));
          if (invalid) throw fail("\u4E0D\u5141\u8BB8\u8BA2\u9605\u672A\u767B\u8BB0\u7684\u5BBF\u4E3B\u4E8B\u4EF6\uFF1A" + invalid);
          requireAdapter("subscribe");
          const subscriptions = [];
          try {
            for (const key of keys) {
              const callback = (...args) => {
                if (destroyed || viewDestroyed || signal.aborted) return;
                try {
                  handler(...args);
                } catch (error) {
                  report2(error, { type: "host-event-handler", ownerId, event: key });
                }
              };
              subscriptions.push(addHostEventSubscriber(key, callback, ownerId));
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
        for (const entry of eventSubscriptions.values()) {
          try {
            entry.unsubscribe?.();
          } catch {
          }
        }
        eventSubscriptions.clear();
        lifecycleSubscribers.clear();
        lifecycleSourceCleanup = null;
        return true;
      }
    });
  }

  // runtime/core/theme-script-host.js
  var KEY = "tle.organizer.themeScripts.v1";
  var BOOTSTRAP = "c7bfb244-aa82-4460-ab3b-8edda92b4c3d";
  function createThemeScriptHostBridge({ win, adapter, signal, assertActive }) {
    function api() {
      assertActive();
      try {
        if (typeof getScriptTrees === "function" && typeof updateScriptTreesWith === "function") {
          return { read: getScriptTrees.bind(win), write: updateScriptTreesWith.bind(win) };
        }
      } catch {
      }
      let runtimeWindow2 = win;
      try {
        if (win.parent && win.parent !== win) runtimeWindow2 = win.parent;
      } catch {
      }
      const candidates = [win];
      try {
        if (win.TavernHelper) candidates.push(win.TavernHelper);
        if (runtimeWindow2 !== win) candidates.push(runtimeWindow2);
        if (runtimeWindow2?.TavernHelper) candidates.push(runtimeWindow2.TavernHelper);
      } catch {
      }
      for (const candidate of candidates) {
        const read = candidate?.getScriptTrees;
        const write = candidate?.updateScriptTreesWith;
        if (typeof read === "function" && typeof write === "function") {
          return { read: read.bind(candidate), write: write.bind(candidate) };
        }
      }
      throw new Error("\u5F53\u524D\u5BBF\u4E3B\u672A\u63D0\u4F9B\u9152\u9986\u52A9\u624B\u5168\u5C40\u811A\u672C\u6811\u8BFB\u5199\u63A5\u53E3\u3002");
    }
    const excluded = /* @__PURE__ */ new Set([BOOTSTRAP]);
    try {
      if (typeof getScriptId === "function") excluded.add(getScriptId());
    } catch {
    }
    try {
      if (typeof win.getScriptId === "function") excluded.add(win.getScriptId());
    } catch {
    }
    function protectedScript(node) {
      return excluded.has(node.id) || /^(?:TLE(?:\s|[-·])|Tavern Layout Engine(?:\s|[-·]|$))/i.test(String(node.name || ""));
    }
    function project(trees) {
      if (!Array.isArray(trees)) throw new Error("\u5168\u5C40\u811A\u672C\u76EE\u5F55\u65E0\u6548\u3002");
      return trees.map((node) => {
        const common = { type: node.type, id: node.id, name: node.name, enabled: node.enabled };
        if (node.type === "folder") return { ...common, scripts: project(Array.isArray(node.scripts) ? node.scripts : []) };
        if (node.type === "script") return { ...common, excluded: protectedScript(node) };
        return { type: "unsupported" };
      });
    }
    function collect(trees, map = /* @__PURE__ */ new Map(), blocked = false) {
      for (const node of trees) {
        if (node?.type === "folder" && Array.isArray(node.scripts)) collect(node.scripts, map, blocked || node.enabled !== true);
        else if (node?.type === "script") {
          if (map.has(node.id)) map.set(node.id, null);
          else map.set(node.id, { node, blocked });
        }
      }
      return map;
    }
    return Object.freeze({
      load() {
        assertActive();
        if (!win.localStorage) throw new Error("\u4E3B\u9898\u811A\u672C\u7ED1\u5B9A\u5B58\u50A8\u4E0D\u53EF\u7528\u3002");
        return JSON.parse(win.localStorage.getItem(KEY) || "null");
      },
      save(value) {
        assertActive();
        if (!win.localStorage) throw new Error("\u4E3B\u9898\u811A\u672C\u7ED1\u5B9A\u5B58\u50A8\u4E0D\u53EF\u7528\u3002");
        win.localStorage.setItem(KEY, JSON.stringify(value));
      },
      getTheme() {
        assertActive();
        return adapter.getActiveTheme();
      },
      async readTrees(options) {
        if (options?.type !== "global") throw new Error("\u4EC5\u5141\u8BB8\u5168\u5C40\u811A\u672C\u3002");
        const result = await api().read({ type: "global" });
        assertActive();
        return project(result);
      },
      async updateTrees(updater, options) {
        if (options?.type !== "global" || typeof updater !== "function") throw new Error("\u4EC5\u5141\u8BB8\u5168\u5C40\u811A\u672C\u72B6\u6001\u66F4\u65B0\u3002");
        await api().write((trees) => {
          assertActive();
          const before = project(trees);
          const after = updater(structuredClone(before));
          const original = collect(trees);
          const previous = collect(before);
          const requested = collect(after);
          if (requested.size !== previous.size) throw new Error("\u4E0D\u5141\u8BB8\u589E\u5220\u811A\u672C\u3002");
          const changes = [];
          for (const [id, entry] of previous) {
            const next = requested.get(id);
            if (!entry || !next) {
              if (entry !== next) throw new Error("\u811A\u672C\u8EAB\u4EFD\u51B2\u7A81\u3002");
              continue;
            }
            if (entry.node.enabled === next.node.enabled) continue;
            const target = original.get(id);
            if (!target || protectedScript(target.node) || typeof next.node.enabled !== "boolean" || typeof target.node.enabled !== "boolean" || next.node.enabled && target.blocked) {
              throw new Error("\u811A\u672C\u4E0D\u5141\u8BB8\u81EA\u52A8\u542F\u505C\u3002");
            }
            changes.push([target.node, next.node.enabled]);
          }
          for (const [node, enabled] of changes) node.enabled = enabled;
          return trees;
        }, { type: "global" });
        assertActive();
      },
      subscribe(listener) {
        assertActive();
        let active = true, timer = null;
        const dispatch = () => {
          if (!active || signal.aborted || timer !== null) return;
          timer = win.setTimeout(() => {
            timer = null;
            if (active && !signal.aborted) listener();
          }, 0);
        };
        const onChange = (event) => {
          if (event.target?.id !== "themes") return;
          adapter.getActiveTheme(event.target);
          dispatch();
        };
        win.document.addEventListener("change", onChange, true);
        win.addEventListener("focus", dispatch);
        let unsubscribe = null;
        try {
          if (adapter.supportsEvent("SETTINGS_UPDATED")) unsubscribe = adapter.subscribe("SETTINGS_UPDATED", dispatch);
        } catch {
        }
        const dispose = () => {
          if (!active) return;
          active = false;
          if (timer !== null) win.clearTimeout(timer);
          win.document.removeEventListener("change", onChange, true);
          win.removeEventListener("focus", dispatch);
          unsubscribe?.();
        };
        signal.addEventListener("abort", dispose, { once: true });
        return dispose;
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
          const hostKind = typeof hostAdapter.getHostKind === "function" ? hostAdapter.getHostKind() : "unknown";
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
          let presetRegex = Object.freeze([]);
          try {
            presetRegex = normalizeRegexRules(
              context.getPresetManager?.()?.readPresetExtensionField?.({ path: "regex_scripts" })
            );
          } catch {
          }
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
            getThumbnailUrl(type, file) {
              assertActive();
              return typeof hostAdapter.getThumbnailUrl === "function" ? hostAdapter.getThumbnailUrl(String(type || ""), String(file || "")) : "";
            },
            characterId: context.characterId,
            groupId: context.groupId ?? null,
            characters: Object.freeze(characters),
            groups: Object.freeze(groups),
            regex: Object.freeze({ global: globalRegex, preset: presetRegex }),
            powerUserSettings: Object.freeze({
              theme: String(power.theme || ""),
              reasoning: Object.freeze({ name: String(power.reasoning?.name || "") }),
              personas: Object.freeze(personas),
              persona_descriptions: Object.freeze(personaDescriptions)
            })
          });
        }
        function createInformationContext() {
          assertActive();
          if (ownerId !== "information-station") {
            throw fail2("\u6B64\u6A21\u5757\u672A\u83B7\u51C6\u8BFB\u53D6\u4FE1\u606F\u7AD9\u6240\u9700\u7684\u6700\u5C0F Tavern \u4E0A\u4E0B\u6587\u3002");
          }
          const context = typeof hostAdapter.getContext === "function" ? hostAdapter.getContext() : null;
          if (!context) return null;
          const groupId = context.groupId ?? null;
          const currentCharacter = groupId == null && Array.isArray(context.characters) ? context.characters[Number(context.characterId)] : null;
          const currentGroup = groupId != null && Array.isArray(context.groups) ? context.groups.find((group) => String(group?.id) === String(groupId)) : null;
          const power = context.powerUserSettings || {};
          return Object.freeze({
            name1: String(context.name1 || ""),
            characterId: context.characterId,
            groupId,
            character: currentCharacter ? Object.freeze({
              name: String(currentCharacter.name || ""),
              world: String(currentCharacter.data?.extensions?.world || "").trim()
            }) : null,
            group: currentGroup ? Object.freeze({ name: String(currentGroup.name || "") }) : null,
            powerUserSettings: Object.freeze({
              theme: String(power.theme || ""),
              reasoning: Object.freeze({ name: String(power.reasoning?.name || "") })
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
        function requireInformationStation() {
          assertActive();
          if (ownerId !== "information-station") {
            throw fail2("\u53EA\u6709\u4FE1\u606F\u7AD9\u53EF\u4EE5\u8BBF\u95EE\u539F\u751F\u6D41\u5F0F\u8F93\u51FA\u8BBE\u7F6E\u3002");
          }
        }
        function findNativeStreamingControl() {
          requireInformationStation();
          const controls = [...hostAdapter.hostDocument.querySelectorAll("#stream_toggle")].filter((control) => control?.tagName === "INPUT" && control.type === "checkbox" && control.isConnected);
          if (!controls.length) return null;
          if (controls.length === 1) return controls[0];
          const visible = controls.find((control) => {
            try {
              const rect = control.getBoundingClientRect();
              const style = rawWindow.getComputedStyle(control);
              return control.getClientRects().length > 0 && rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
            } catch {
              return false;
            }
          });
          return visible || controls[0];
        }
        function readNativeStreamingState() {
          requireInformationStation();
          const context = typeof hostAdapter.getContext === "function" ? hostAdapter.getContext() : null;
          const settings = context?.chatCompletionSettings;
          const nativeContext = settings && typeof settings === "object" ? context : null;
          const control = findNativeStreamingControl();
          const enabled = typeof nativeContext?.chatCompletionSettings?.stream_openai === "boolean" ? nativeContext.chatCompletionSettings.stream_openai : control ? Boolean(control.checked) : null;
          const canSave = typeof nativeContext?.saveSettingsDebounced === "function";
          return Object.freeze({
            enabled,
            writable: Boolean(control && !control.disabled || canSave)
          });
        }
        function writeNativeStreamingState(enabled) {
          requireInformationStation();
          const state = readNativeStreamingState();
          if (!state.writable) throw fail2("\u672A\u627E\u5230\u53EF\u7528\u7684\u9152\u9986\u539F\u751F\u6D41\u5F0F\u8F93\u51FA\u8BBE\u7F6E\u3002");
          const context = typeof hostAdapter.getContext === "function" ? hostAdapter.getContext() : null;
          const settings = context?.chatCompletionSettings;
          const control = findNativeStreamingControl();
          const next = Boolean(enabled);
          if (settings && typeof settings === "object") settings.stream_openai = next;
          if (control && !control.disabled) {
            if (Boolean(control.checked) !== next) {
              control.checked = next;
              control.dispatchEvent(new rawWindow.Event("change", { bubbles: true }));
            } else if (settings && typeof context?.saveSettingsDebounced === "function") {
              context.saveSettingsDebounced();
            }
          } else if (settings && typeof context?.saveSettingsDebounced === "function") {
            context.saveSettingsDebounced();
          }
          return next;
        }
        const view = {
          hostDocument: hostAdapter.hostDocument,
          hostWindow: hostWindow2,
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
        if (ownerId === "organizer") {
          view.getThemeScriptBridge = () => {
            assertActive();
            return createThemeScriptHostBridge({ win: rawWindow, adapter: hostAdapter, signal, assertActive });
          };
          Object.defineProperty(view, "showNativeInputPopup", {
            enumerable: true,
            configurable: false,
            writable: false,
            value(content, initialValue = "", popupOptions = {}) {
              assertActive();
              const context = typeof hostAdapter.getContext === "function" ? hostAdapter.getContext() : null;
              const inputType = context?.POPUP_TYPE?.INPUT;
              if (!context || inputType == null || typeof context.callGenericPopup !== "function") {
                const error = fail2("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u539F\u751F\u8F93\u5165\u5F39\u7A97\u3002");
                error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
                error.capability = "ui:input-popup";
                throw error;
              }
              const options = popupOptions && typeof popupOptions === "object" ? popupOptions : {};
              return context.callGenericPopup.call(context, content, inputType, String(initialValue ?? ""), options);
            }
          });
        }
        if (ownerId === "information-station") {
          view.getNativeStreamingState = () => readNativeStreamingState();
          view.setNativeStreamingEnabled = (value) => writeNativeStreamingState(value);
        }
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

  // runtime/core/preset-reasoning.js
  var PRESET = "settings_preset_openai";
  var REASONING = "reasoning_select";
  function resourceIdentity(item, selectId) {
    if (item?.selectId !== selectId) return null;
    const raw = selectId === PRESET ? item.identity ?? item.label ?? item.value : item.value;
    if (raw == null || !String(raw).trim()) return null;
    return JSON.stringify([selectId, String(raw).trim()]);
  }
  function readIdentity(key, expected) {
    try {
      const pair = JSON.parse(key);
      if (!Array.isArray(pair) || pair.length !== 2 || pair[0] !== expected || typeof pair[1] !== "string" || !pair[1].trim()) return null;
      return JSON.stringify([expected, pair[1].trim()]);
    } catch {
      return null;
    }
  }
  function normalizeBindings(raw) {
    const bindings = /* @__PURE__ */ Object.create(null);
    if (raw?.schemaVersion === 1 && raw.bindings && typeof raw.bindings === "object" && !Array.isArray(raw.bindings)) {
      for (const [key, value] of Object.entries(raw.bindings)) {
        const preset = readIdentity(key, PRESET);
        const reasoning = typeof value === "string" ? readIdentity(value, REASONING) : null;
        if (preset && reasoning) bindings[preset] = reasoning;
      }
    }
    return { schemaVersion: 1, bindings };
  }
  function available(items, key, selectId) {
    if (!key || !Array.isArray(items)) return null;
    const matches = items.filter((item) => resourceIdentity(item, selectId) === key);
    return matches.length === 1 && matches[0].disabled !== true ? matches[0] : null;
  }
  function setBinding(raw, preset, reasoning, presets, formats) {
    const next = normalizeBindings(raw);
    const key = resourceIdentity(preset, PRESET);
    if (!available(presets, key, PRESET)) throw new Error("\u5F53\u524D\u9884\u8BBE\u4E0D\u5B58\u5728\u3001\u91CD\u540D\u6216\u4E0D\u53EF\u7528\u3002");
    if (reasoning === null) {
      delete next.bindings[key];
      return next;
    }
    const formatKey = resourceIdentity(reasoning, REASONING);
    if (!available(formats, formatKey, REASONING)) throw new Error("\u63A8\u7406\u683C\u5F0F\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u7528\u3002");
    next.bindings[key] = formatKey;
    return next;
  }
  function renamePresetBinding(raw, before, after, presets) {
    const next = normalizeBindings(raw);
    const from = resourceIdentity(before, PRESET);
    const to = resourceIdentity(after, PRESET);
    if (!from || !to || from === to || !Object.hasOwn(next.bindings, from)) return next;
    if (presets.some((item) => resourceIdentity(item, PRESET) === from) || !available(presets, to, PRESET) || Object.hasOwn(next.bindings, to)) {
      throw new Error("\u9884\u8BBE\u8EAB\u4EFD\u53D8\u66F4\u5B58\u5728\u51B2\u7A81\uFF0C\u672A\u8FC1\u79FB\u7ED1\u5B9A\u3002");
    }
    next.bindings[to] = next.bindings[from];
    delete next.bindings[from];
    return next;
  }
  function roleReasoningMode(fields) {
    return fields?.reasoning == null ? { mode: "followPreset", fixed: null } : { mode: "fixed", fixed: fields.reasoning };
  }
  function resolveReasoning({ raw, preset, presets, formats, roleFields = null, comparePreset = true }) {
    const role = roleReasoningMode(roleFields);
    const key = resourceIdentity(preset, PRESET);
    const validPreset = Boolean(available(presets, key, PRESET));
    const bound = validPreset && comparePreset ? normalizeBindings(raw).bindings[key] : null;
    const presetTarget = available(formats, bound, REASONING);
    if (role.mode === "fixed") {
      const roleKey = resourceIdentity(role.fixed, REASONING);
      const target = available(formats, roleKey, REASONING);
      if (!target) return { status: "unavailable", source: "role" };
      if (bound && !presetTarget) return { status: "apply", source: "role", target, warning: "preset-unavailable" };
      if (presetTarget && roleKey !== bound) return { status: "conflict", roleTarget: target, presetTarget };
      return { status: "apply", source: "role", target };
    }
    if (!comparePreset) return { status: "unbound", source: "preset" };
    if (!validPreset) return { status: "unavailable", source: "preset" };
    if (!bound) return { status: "unbound", source: "preset" };
    return presetTarget ? { status: "apply", source: "preset", target: presetTarget } : { status: "unavailable", source: "preset" };
  }
  function decisionKey(decision) {
    return decision.status === "conflict" ? JSON.stringify(["conflict", resourceIdentity(decision.roleTarget, REASONING), resourceIdentity(decision.presetTarget, REASONING)]) : JSON.stringify([decision.status, decision.source, resourceIdentity(decision.target, REASONING)]);
  }
  function createTransitionCoordinator({ getState, apply, onError = () => {
  } }) {
    if (typeof getState !== "function" || typeof apply !== "function") throw new TypeError("Missing host operations");
    let epoch = 0, role = null, stopped = false, controller = null;
    let activeRoleToken = null;
    let tail = Promise.resolve();
    let suppressedPresetEvent = null;
    function invalidate() {
      epoch++;
      controller?.abort();
      controller = null;
      activeRoleToken = null;
      const previous = role;
      role = null;
      previous?.roleController?.abort();
      previous?.resolvePresetEvent?.({ status: "superseded" });
      suppressedPresetEvent = null;
      return epoch;
    }
    function enqueue(expected, fields, stamp, comparePreset = true, handlers = {}) {
      if (!expected || stopped) return Promise.resolve({ status: "ignored" });
      const task = tail.then(async () => {
        if (stopped || stamp !== epoch) return { status: "superseded" };
        const abort = new AbortController();
        controller = abort;
        try {
          const state = await getState(abort.signal, fields);
          if (stopped || stamp !== epoch || abort.signal.aborted || resourceIdentity(state.preset, PRESET) !== expected) return { status: "superseded" };
          const resolve = (value) => resolveReasoning({ ...value, roleFields: fields, comparePreset });
          const decision = resolve(state);
          if (!["apply", "conflict"].includes(decision.status)) return decision;
          const currentKey = resourceIdentity(state.currentReasoning, REASONING);
          let choice = null;
          if (decision.status === "conflict") {
            if (typeof handlers.chooseConflict !== "function" || typeof handlers.saveRoleReasoning !== "function") {
              return { status: "conflict" };
            }
            choice = await handlers.chooseConflict({
              ...decision,
              preset: state.preset,
              roleFields: fields,
              signal: abort.signal,
              token: stamp
            });
            if (stopped || stamp !== epoch || abort.signal.aborted) return { status: "superseded" };
            if (!["role", "preset"].includes(choice)) return { status: "cancelled" };
          }
          const fresh = await getState(abort.signal, fields);
          if (stopped || stamp !== epoch || abort.signal.aborted || resourceIdentity(fresh.preset, PRESET) !== expected) return { status: "superseded" };
          if (resourceIdentity(fresh.currentReasoning, REASONING) !== currentKey) {
            return { status: "superseded", reason: "reasoning-manually-changed" };
          }
          const currentDecision = resolve(fresh);
          if (decisionKey(currentDecision) !== decisionKey(decision)) return { status: "superseded" };
          const target = choice === "role" ? currentDecision.roleTarget : choice === "preset" ? currentDecision.presetTarget : currentDecision.target;
          const source = choice || currentDecision.source;
          const changed = currentKey !== resourceIdentity(target, REASONING);
          if (changed) await apply(target, { signal: abort.signal, expectedPreset: expected, source });
          if (stopped || stamp !== epoch || abort.signal.aborted) return { status: "superseded" };
          if (choice === "preset") {
            const saved = await handlers.saveRoleReasoning(target, {
              signal: abort.signal,
              token: stamp,
              expectedPreset: expected,
              expectedRoleReasoning: currentDecision.roleTarget,
              roleFields: fields
            });
            if (saved === false) throw new Error("\u5DF2\u5207\u6362\u63A8\u7406\u683C\u5F0F\uFF0C\u4F46\u672A\u80FD\u4FDD\u5B58\u89D2\u8272\u65B9\u6848\uFF1B\u8BF7\u68C0\u67E5\u914D\u5957\u65B9\u6848\u5B58\u50A8\u3002");
            if (stopped || stamp !== epoch || abort.signal.aborted) return { status: "superseded" };
          }
          return {
            status: changed ? "applied" : "unchanged",
            source,
            presetKey: expected,
            reasoningKey: resourceIdentity(target, REASONING),
            roleSaved: choice === "preset"
          };
        } catch (error) {
          if (stopped || stamp !== epoch || abort.signal.aborted) return { status: "superseded" };
          onError(error);
          return { status: "failed", error };
        } finally {
          if (controller === abort) controller = null;
          if (activeRoleToken === stamp) activeRoleToken = null;
        }
      });
      tail = task.catch(() => {
      });
      return task;
    }
    async function waitForPresetChange(token, timeoutValue = 5e3) {
      if (stopped || !role || token !== role.token || token !== epoch) return { status: "superseded" };
      const current = role;
      if (!current.expectPresetEvent) return { status: "unchanged", preset: current.presetItem };
      if (current.presetLoaded) return { status: "loaded", preset: current.presetItem };
      let timer = null;
      const timeoutMs = Math.max(250, Math.min(15e3, Number(timeoutValue) || 5e3));
      const result = await Promise.race([
        current.presetEventPromise,
        new Promise((resolve) => {
          timer = setTimeout(() => resolve({ status: "timeout" }), timeoutMs);
        })
      ]);
      if (timer !== null) clearTimeout(timer);
      if (result?.status !== "loaded") {
        if (role === current) invalidate();
        return result?.status === "superseded" ? { status: "superseded" } : { status: "preset-timeout" };
      }
      return { status: "loaded", preset: result.preset };
    }
    return Object.freeze({
      beginRoleTransition(fields, handlers = {}) {
        if (stopped) return null;
        const token = invalidate();
        role = {
          token,
          fields,
          handlers,
          preset: null,
          presetItem: null,
          expectedPreset: null,
          expectPresetEvent: false,
          presetLoaded: false,
          presetEventPromise: null,
          resolvePresetEvent: null,
          roleController: new AbortController()
        };
        return token;
      },
      getRoleSignal(token) {
        return role?.token === token && token === epoch ? role.roleController.signal : null;
      },
      expectPresetChange(token, preset) {
        if (stopped || !role || role.token !== token || token !== epoch) return false;
        const key = resourceIdentity(preset, PRESET);
        if (!key) return false;
        role.expectedPreset = key;
        role.presetItem = preset;
        role.expectPresetEvent = true;
        role.presetLoaded = false;
        role.presetEventPromise = new Promise((resolve) => {
          role.resolvePresetEvent = resolve;
        });
        return true;
      },
      async presetLoaded(preset) {
        if (stopped) return { status: "ignored" };
        const key = resourceIdentity(preset, PRESET);
        if (!key) return { status: "ignored" };
        if (role) {
          if (role.expectPresetEvent && role.expectedPreset === key) {
            role.preset = key;
            role.presetItem = preset;
            role.presetLoaded = true;
            role.resolvePresetEvent?.({ status: "loaded", preset });
            return { status: "deferred" };
          }
          return enqueue(key, null, invalidate(), true);
        }
        if (suppressedPresetEvent?.presetKey === key) {
          if (suppressedPresetEvent.pending) return { status: "duplicate-suppressed" };
          try {
            const state = await getState(void 0, null);
            if (resourceIdentity(state.currentReasoning, REASONING) === suppressedPresetEvent.reasoningKey) {
              return { status: "duplicate-suppressed" };
            }
          } catch (error) {
            onError(error);
          }
        }
        return enqueue(key, null, invalidate(), true);
      },
      waitForPresetChange,
      async finishRoleTransition(token, preset, options = {}) {
        if (stopped || !role || token !== role.token || token !== epoch) return { status: "superseded" };
        const current = role;
        const wait = await waitForPresetChange(token, options.timeoutMs);
        if (wait.status === "superseded" || wait.status === "preset-timeout") return wait;
        if (stopped || !role || role !== current || token !== epoch) return { status: "superseded" };
        role = null;
        const activePreset = preset || wait.preset || current.presetItem;
        const key = resourceIdentity(activePreset, PRESET);
        if (!key) return { status: "ignored" };
        activeRoleToken = token;
        suppressedPresetEvent = { presetKey: key, reasoningKey: null, pending: true };
        const result = await enqueue(key, current.fields, token, options.comparePreset !== false, current.handlers);
        if (result.status === "applied" || result.status === "unchanged") {
          suppressedPresetEvent = { presetKey: key, reasoningKey: result.reasoningKey, pending: false };
        } else if (suppressedPresetEvent?.presetKey === key) {
          suppressedPresetEvent = null;
        }
        return result;
      },
      cancelRoleTransition(token) {
        if (stopped || token !== epoch || role?.token !== token && activeRoleToken !== token) return false;
        invalidate();
        return true;
      },
      manualOverride() {
        invalidate();
      },
      isRoleTransitionCurrent(token) {
        return !stopped && token === epoch;
      },
      hasRoleTransition() {
        return Boolean(role || activeRoleToken !== null);
      },
      isAwaitingPresetChange() {
        return Boolean(role?.expectPresetEvent && !role.presetLoaded);
      },
      destroy() {
        stopped = true;
        invalidate();
      }
    });
  }

  // runtime/core/resource-catalog.js
  var QUICK_GROUP_KEY = "tle.quickGroups.v2";
  var QUICK_GROUP_LEGACY_KEY = "tle.quickGroups.v1";
  var REASONING_CACHE_KEY = "tle.sidebarInfo.reasoningFormat.v1";
  var PRESET_BINDINGS_KEY = "tle.presetReasoningBindings.v1";
  var PROMPT_ENTRY_SCHEMES_KEY = "tle.presetPromptEntrySchemes.v1";
  var PRESET_SELECT_ID = "settings_preset_openai";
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
        const normalizedName = group.name.trim();
        const duplicateKey = item.id === "theme" ? normalizedName : normalizedName.toLocaleLowerCase();
        if (!group.id || !normalizedName || ids.has(group.id) || names.has(duplicateKey)) {
          throw fail4("\u300C" + item.title + "\u300D\u5B58\u5728\u91CD\u590D\u6216\u7A7A\u767D\u7684\u5206\u7EC4\u540D\u79F0 / ID\u3002");
        }
        group.name = normalizedName;
        ids.add(group.id);
        names.add(duplicateKey);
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
    let characterDirectoryMeta = Object.freeze({ tagsAvailable: false, tags: [], canEditMembership: false });
    let reasoningQueue = Promise.resolve();
    let lastKnownReasoningFormat = "";
    let presetBindingsEnabled = 0;
    let presetEventCleanup = null;
    let presetReasoningCoordinator = null;
    let presetBindingQueue = Promise.resolve();
    let promptEntrySchemeApplier = null;
    let reasoningChangeSelect = null;
    let reasoningChangeHandler = null;
    let programmaticReasoningChangeDepth = 0;
    function assertAlive() {
      if (destroyed) throw fail4("Service \u5DF2\u9500\u6BC1\u3002");
    }
    function assertSignal4(signal, transitionSignal = null) {
      assertAlive();
      if (signal?.aborted || transitionSignal?.aborted) throw fail4("\u6A21\u5757\u64CD\u4F5C\u5DF2\u53D6\u6D88\u3002");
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
    function currentPresetDescriptor(eventData = null) {
      const hostContext = context();
      const select = quickSelect(PRESET_SELECT_ID);
      const options2 = select ? [...select.options] : [];
      const eventName = eventData?.apiId === "openai" ? String(eventData?.name || "").trim() : "";
      const eventOption = eventData?.target?.selectedOptions?.[0] || null;
      let selectedName = eventName || String(eventOption?.textContent || select?.selectedOptions?.[0]?.textContent || "").trim();
      if (!selectedName) {
        try {
          selectedName = String(hostContext.getPresetManager?.("openai")?.getSelectedPresetName?.() || "").trim();
        } catch {
        }
      }
      if (!selectedName) selectedName = String(hostContext.chatCompletionSettings?.preset_settings_openai || "").trim();
      const option = eventOption || options2.find((item) => item.textContent.trim() === selectedName || item.value === selectedName) || select?.selectedOptions?.[0] || null;
      if (!selectedName && option && !String(option.value || "").trim()) return null;
      const label = eventName || String(option?.textContent || selectedName || "").trim();
      const identity = label && label !== "\uFF08\u672A\u9009\u62E9\uFF09" ? label : selectedName;
      if (!identity) return null;
      const value = String(option?.value ?? selectedName ?? identity);
      return { selectId: PRESET_SELECT_ID, value, selectValue: value, identity, label: identity, selected: true, disabled: false };
    }
    function readPresetBindings() {
      try {
        return normalizeBindings(JSON.parse(hostWindow2.localStorage.getItem(PRESET_BINDINGS_KEY) || "null"));
      } catch {
        return normalizeBindings(null);
      }
    }
    function normalizePromptEntrySchemeStore(raw) {
      const schemes = [];
      const ids = /* @__PURE__ */ new Set();
      for (const item of Array.isArray(raw?.schemes) ? raw.schemes : []) {
        const id = String(item?.id || "").trim();
        const name = String(item?.name || "").trim();
        const presetIdentity = normalizePresetIdentityKey(item?.presetIdentity);
        const presetName = String(item?.presetName || "").trim();
        if (!id || ids.has(id) || !name || !presetIdentity || !presetName || !item?.states || typeof item.states !== "object" || Array.isArray(item.states)) continue;
        const states = /* @__PURE__ */ Object.create(null);
        for (const [entryId, enabled] of Object.entries(item.states)) {
          if (entryId && typeof enabled === "boolean") states[entryId] = enabled;
        }
        if (!Object.keys(states).length) continue;
        ids.add(id);
        schemes.push({ id, name, presetIdentity, presetName, states });
      }
      const byId = new Map(schemes.map((item) => [item.id, item]));
      const bindings = /* @__PURE__ */ Object.create(null);
      if (raw?.bindings && typeof raw.bindings === "object" && !Array.isArray(raw.bindings)) {
        for (const [rawKey, rawId] of Object.entries(raw.bindings)) {
          const key = normalizePresetIdentityKey(rawKey);
          const scheme = byId.get(String(rawId || ""));
          if (key && scheme?.presetIdentity === key) bindings[key] = scheme.id;
        }
      }
      return { schemaVersion: 1, schemes, bindings };
    }
    function normalizePresetIdentityKey(value) {
      try {
        const pair = JSON.parse(String(value || ""));
        if (!Array.isArray(pair) || pair.length !== 2 || pair[0] !== PRESET_SELECT_ID || typeof pair[1] !== "string" || !pair[1].trim()) return null;
        return JSON.stringify([PRESET_SELECT_ID, pair[1].trim()]);
      } catch {
        return null;
      }
    }
    function readPromptEntrySchemeStore() {
      try {
        return normalizePromptEntrySchemeStore(
          JSON.parse(hostWindow2.localStorage.getItem(PROMPT_ENTRY_SCHEMES_KEY) || "null")
        );
      } catch {
        return normalizePromptEntrySchemeStore(null);
      }
    }
    function persistPromptEntrySchemeStore(next) {
      const normalized = normalizePromptEntrySchemeStore(next);
      const before = readPromptEntrySchemeStore();
      if (JSON.stringify(before) === JSON.stringify(normalized)) return false;
      try {
        hostWindow2.localStorage.setItem(PROMPT_ENTRY_SCHEMES_KEY, JSON.stringify(normalized));
        return true;
      } catch (error) {
        throw fail4("\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u4FDD\u5B58\u5931\u8D25\uFF1A" + (error?.message || error));
      }
    }
    function promptEntrySchemeCopy(item) {
      return item ? {
        id: item.id,
        name: item.name,
        presetIdentity: item.presetIdentity,
        presetName: item.presetName,
        states: { ...item.states }
      } : null;
    }
    function getPromptEntrySchemes(preset = null) {
      const key = preset == null ? null : resourceIdentity(typeof preset === "string" ? { selectId: PRESET_SELECT_ID, identity: preset, label: preset, value: preset } : preset, PRESET_SELECT_ID);
      return readPromptEntrySchemeStore().schemes.filter((item) => !key || item.presetIdentity === key).map(promptEntrySchemeCopy);
    }
    function getPromptEntryScheme(id) {
      const item = readPromptEntrySchemeStore().schemes.find((entry) => entry.id === String(id || ""));
      return promptEntrySchemeCopy(item);
    }
    function getPresetPromptEntryScheme(preset) {
      const key = resourceIdentity(typeof preset === "string" ? { selectId: PRESET_SELECT_ID, identity: preset, label: preset, value: preset } : preset, PRESET_SELECT_ID);
      if (!key) return null;
      const data = readPromptEntrySchemeStore();
      const id = data.bindings[key];
      return promptEntrySchemeCopy(data.schemes.find((item) => item.id === id && item.presetIdentity === key));
    }
    function findUniquePreset(preset, presets) {
      const key = resourceIdentity(preset, PRESET_SELECT_ID);
      if (!key) throw fail4("\u9884\u8BBE\u8EAB\u4EFD\u65E0\u6548\uFF0C\u65E0\u6CD5\u4FDD\u5B58\u6761\u76EE\u65B9\u6848\u3002");
      const matches = (Array.isArray(presets) ? presets : []).filter((item) => resourceIdentity(item, PRESET_SELECT_ID) === key && !item.disabled);
      if (matches.length !== 1) throw fail4("\u5F53\u524D\u9884\u8BBE\u4E0D\u5B58\u5728\u3001\u91CD\u540D\u6216\u4E0D\u53EF\u7528\u3002");
      return matches[0];
    }
    let promptEntrySchemeSequence = 0;
    function savePromptEntryScheme({ preset, name, states, id = null } = {}, signal = null) {
      return enqueuePresetBindingWrite(async () => {
        assertSignal4(signal);
        const presets = await quickCatalog("preset", { mount: true, signal });
        const selectedPreset = findUniquePreset(preset, presets);
        const presetIdentity = resourceIdentity(selectedPreset, PRESET_SELECT_ID);
        const presetName = String(selectedPreset.identity || selectedPreset.label || selectedPreset.value || "").trim();
        const normalizedName = String(name || "").trim();
        if (!normalizedName) throw fail4("\u6761\u76EE\u65B9\u6848\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        if (!states || typeof states !== "object" || Array.isArray(states)) throw fail4("\u6761\u76EE\u65B9\u6848\u72B6\u6001\u65E0\u6548\u3002");
        const cleanStates = /* @__PURE__ */ Object.create(null);
        for (const [entryId, enabled] of Object.entries(states)) {
          if (entryId && typeof enabled === "boolean") cleanStates[entryId] = enabled;
        }
        if (!Object.keys(cleanStates).length) throw fail4("\u5F53\u524D\u9884\u8BBE\u6CA1\u6709\u53EF\u4FDD\u5B58\u7684\u53EF\u5207\u6362\u6761\u76EE\u3002");
        const data = readPromptEntrySchemeStore();
        const existing = id ? data.schemes.find((item) => item.id === String(id)) : null;
        if (id && !existing) throw fail4("\u8981\u66F4\u65B0\u7684\u6761\u76EE\u65B9\u6848\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
        if (existing && existing.presetIdentity !== presetIdentity) {
          throw fail4("\u4E0D\u80FD\u5C06\u4E00\u4E2A\u9884\u8BBE\u7684\u6761\u76EE\u65B9\u6848\u6539\u7ED1\u5230\u53E6\u4E00\u4E2A\u9884\u8BBE\u3002");
        }
        const duplicate = data.schemes.find((item) => item.presetIdentity === presetIdentity && item.id !== existing?.id && item.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase());
        if (duplicate) throw fail4("\u8BE5\u9884\u8BBE\u5DF2\u7ECF\u5B58\u5728\u540C\u540D\u6761\u76EE\u65B9\u6848\u3002");
        const schemeId = existing?.id || hostWindow2.crypto?.randomUUID?.() || "prompt-" + Date.now().toString(36) + "-" + (++promptEntrySchemeSequence).toString(36);
        const scheme = { id: schemeId, name: normalizedName, presetIdentity, presetName, states: cleanStates };
        data.schemes = existing ? data.schemes.map((item) => item.id === schemeId ? scheme : item) : [...data.schemes, scheme];
        persistPromptEntrySchemeStore(data);
        return { changed: true, scheme: promptEntrySchemeCopy(scheme) };
      });
    }
    function renamePromptEntryScheme(id, name, signal = null) {
      return enqueuePresetBindingWrite(() => {
        assertSignal4(signal);
        const data = readPromptEntrySchemeStore();
        const scheme = data.schemes.find((item) => item.id === String(id || ""));
        if (!scheme) throw fail4("\u8981\u91CD\u547D\u540D\u7684\u6761\u76EE\u65B9\u6848\u5DF2\u4E0D\u5B58\u5728\u3002");
        const nextName = String(name || "").trim();
        if (!nextName) throw fail4("\u6761\u76EE\u65B9\u6848\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        if (data.schemes.some((item) => item.id !== scheme.id && item.presetIdentity === scheme.presetIdentity && item.name.toLocaleLowerCase() === nextName.toLocaleLowerCase())) {
          throw fail4("\u8BE5\u9884\u8BBE\u5DF2\u7ECF\u5B58\u5728\u540C\u540D\u6761\u76EE\u65B9\u6848\u3002");
        }
        if (scheme.name === nextName) return { changed: false, scheme: promptEntrySchemeCopy(scheme) };
        scheme.name = nextName;
        persistPromptEntrySchemeStore(data);
        return { changed: true, scheme: promptEntrySchemeCopy(scheme) };
      });
    }
    function deletePromptEntryScheme(id, signal = null) {
      return enqueuePresetBindingWrite(() => {
        assertSignal4(signal);
        const data = readPromptEntrySchemeStore();
        const schemeId = String(id || "");
        const before = data.schemes.length;
        data.schemes = data.schemes.filter((item) => item.id !== schemeId);
        for (const [key, value] of Object.entries(data.bindings)) {
          if (value === schemeId) delete data.bindings[key];
        }
        if (data.schemes.length === before) return { changed: false };
        persistPromptEntrySchemeStore(data);
        return { changed: true };
      });
    }
    function setPresetPromptEntryScheme(preset, schemeId, signal = null) {
      return enqueuePresetBindingWrite(async () => {
        assertSignal4(signal);
        const presets = await quickCatalog("preset", { mount: true, signal });
        const selectedPreset = findUniquePreset(preset, presets);
        const key = resourceIdentity(selectedPreset, PRESET_SELECT_ID);
        const data = readPromptEntrySchemeStore();
        if (schemeId == null || schemeId === "") {
          const changed2 = Object.hasOwn(data.bindings, key);
          if (changed2) {
            delete data.bindings[key];
            persistPromptEntrySchemeStore(data);
          }
          return { changed: changed2, scheme: null };
        }
        const scheme = data.schemes.find((item) => item.id === String(schemeId));
        if (!scheme) throw fail4("\u6240\u9009\u6761\u76EE\u65B9\u6848\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
        if (scheme.presetIdentity !== key) throw fail4("\u6761\u76EE\u65B9\u6848\u5C5E\u4E8E\u53E6\u4E00\u4E2A\u9884\u8BBE\uFF0C\u4E0D\u80FD\u8DE8\u9884\u8BBE\u7ED1\u5B9A\u3002");
        const changed = data.bindings[key] !== scheme.id;
        if (changed) {
          data.bindings[key] = scheme.id;
          persistPromptEntrySchemeStore(data);
        }
        return { changed, scheme: promptEntrySchemeCopy(scheme) };
      });
    }
    function renamePromptEntrySchemePreset(before, after) {
      const from = resourceIdentity(before, PRESET_SELECT_ID);
      const to = resourceIdentity(after, PRESET_SELECT_ID);
      if (!from || !to || from === to) return false;
      const data = readPromptEntrySchemeStore();
      let changed = false;
      for (const scheme of data.schemes) {
        if (scheme.presetIdentity !== from) continue;
        scheme.presetIdentity = to;
        scheme.presetName = String(after.identity || after.label || after.value || "").trim();
        changed = true;
      }
      if (Object.hasOwn(data.bindings, from)) {
        if (Object.hasOwn(data.bindings, to)) throw fail4("\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u7ED1\u5B9A\u8FC1\u79FB\u53D1\u751F\u51B2\u7A81\uFF0C\u4FDD\u7559\u539F\u7ED1\u5B9A\u3002");
        data.bindings[to] = data.bindings[from];
        delete data.bindings[from];
        changed = true;
      }
      return changed ? persistPromptEntrySchemeStore(data) : false;
    }
    function removePresetPromptEntryBinding(presetName) {
      const key = resourceIdentity({
        selectId: PRESET_SELECT_ID,
        identity: presetName,
        label: presetName,
        value: presetName
      }, PRESET_SELECT_ID);
      if (!key) return false;
      const data = readPromptEntrySchemeStore();
      if (!Object.hasOwn(data.bindings, key)) return false;
      delete data.bindings[key];
      return persistPromptEntrySchemeStore(data);
    }
    function ensurePresetReasoningCoordinator() {
      if (presetReasoningCoordinator) return presetReasoningCoordinator;
      presetReasoningCoordinator = createTransitionCoordinator({
        async getState(signal, roleFields) {
          assertSignal4(signal);
          const preset = currentPresetDescriptor();
          const comparePreset = roleFields == null || roleFields.__tlePresetIntent === true || roleFields.__tlePresetIntent !== false && Boolean(roleFields.preset || roleFields.promptEntries?.byRole);
          const raw = presetBindingsEnabled && comparePreset ? readPresetBindings() : normalizeBindings(null);
          const presetKey = resourceIdentity(preset, PRESET_SELECT_ID);
          const presets = comparePreset && preset ? await quickCatalog("preset", { mount: false, signal }) : [];
          assertSignal4(signal);
          const needsFormats = Boolean(comparePreset && presetKey && raw.bindings[presetKey] || roleFields?.reasoning != null);
          const formats = needsFormats ? await quickCatalog("reasoning", { mount: true, signal }) : [];
          assertSignal4(signal);
          return {
            raw,
            preset,
            presets,
            formats,
            currentReasoning: formats.find((item) => item.selected) || null
          };
        },
        async apply(target, { signal }) {
          const result = await applyQuickChoice("reasoning", target, { signal, coordinatorApply: true });
          return result?.applied !== false;
        },
        onError: options.onError
      });
      return presetReasoningCoordinator;
    }
    function releasePresetEventListener() {
      if (presetBindingsEnabled > 0 || presetReasoningCoordinator?.hasRoleTransition()) return false;
      if (!presetEventCleanup) return false;
      const cleanup = presetEventCleanup;
      presetEventCleanup = null;
      try {
        cleanup();
      } catch {
      }
      releaseReasoningChangeListener();
      return true;
    }
    function enqueuePresetBindingWrite(work) {
      const task = presetBindingQueue.then(() => {
        assertAlive();
        return work();
      });
      presetBindingQueue = task.catch(() => {
      });
      return task;
    }
    function persistPresetBindings(next) {
      const before = readPresetBindings();
      if (JSON.stringify(before) === JSON.stringify(next)) return false;
      hostWindow2.localStorage.setItem(PRESET_BINDINGS_KEY, JSON.stringify(next));
      return true;
    }
    function ensurePresetEventListener() {
      if (presetEventCleanup) return;
      requireHost();
      const coordinator = ensurePresetReasoningCoordinator();
      const cleanups = [];
      const hostContext = context();
      const eventTypes = hostContext.eventTypes || hostContext.event_types || {};
      const subscribeEvent = (key, handler) => {
        if (typeof eventTypes[key] !== "string" || !eventTypes[key]) return false;
        try {
          cleanups.push(hostAdapter.subscribe(key, handler));
          return true;
        } catch (error) {
          try {
            options.onError?.(error, { type: "preset-reasoning-optional-event", event: key });
          } catch {
          }
          return false;
        }
      };
      const handlePresetChanged = (eventData) => {
        if (eventData?.apiId && eventData.apiId !== "openai") return;
        if (presetBindingsEnabled <= 0 && !coordinator.hasRoleTransition()) {
          releasePresetEventListener();
          return;
        }
        const preset = currentPresetDescriptor(eventData);
        if (!preset) return;
        return Promise.resolve(coordinator.presetLoaded(preset)).then((result) => {
          if (result.status !== "deferred" && !coordinator.hasRoleTransition()) releaseReasoningChangeListener();
          return result;
        }).catch((error) => {
          try {
            options.onError?.(error, { type: "preset-reasoning-event" });
          } catch {
          }
        }).finally(releasePresetEventListener);
      };
      try {
        const hasPresetEvent = subscribeEvent("PRESET_CHANGED", handlePresetChanged);
        if (!hasPresetEvent) {
          const select = quickSelect(PRESET_SELECT_ID);
          if (select) {
            select.addEventListener("change", handlePresetChanged);
            cleanups.push(() => select.removeEventListener("change", handlePresetChanged));
          }
        }
        subscribeEvent("PRESET_RENAMED", (eventData) => {
          if (eventData?.apiId && eventData.apiId !== "openai") return;
          const oldName = String(eventData?.oldName || "").trim();
          const newName = String(eventData?.newName || "").trim();
          if (!oldName || !newName || oldName === newName) return;
          return enqueuePresetBindingWrite(async () => {
            const presets = await quickCatalog("preset", { mount: false });
            if (!presets.length) throw fail4("\u65E0\u6CD5\u786E\u8BA4\u91CD\u547D\u540D\u540E\u7684\u9884\u8BBE\u8EAB\u4EFD\u552F\u4E00\u6027\uFF0C\u4FDD\u7559\u539F\u7ED1\u5B9A\u3002");
            const before = { selectId: PRESET_SELECT_ID, identity: oldName, label: oldName, value: oldName };
            const after = { selectId: PRESET_SELECT_ID, identity: newName, label: newName, value: newName };
            const next = renamePresetBinding(readPresetBindings(), before, after, presets);
            persistPresetBindings(next);
            renamePromptEntrySchemePreset(before, after);
          }).catch((error) => {
            try {
              options.onError?.(error, { type: "preset-reasoning-rename" });
            } catch {
            }
          });
        });
        subscribeEvent("PRESET_DELETED", (eventData) => {
          if (eventData?.apiId && eventData.apiId !== "openai") return;
          const name = String(eventData?.name || "").trim();
          if (!name) return;
          return enqueuePresetBindingWrite(() => {
            const next = readPresetBindings();
            const key = JSON.stringify([PRESET_SELECT_ID, name]);
            if (Object.hasOwn(next.bindings, key)) {
              delete next.bindings[key];
              persistPresetBindings(next);
            }
            removePresetPromptEntryBinding(name);
            return true;
          }).catch((error) => {
            try {
              options.onError?.(error, { type: "preset-reasoning-delete" });
            } catch {
            }
          });
        });
      } catch (error) {
        for (const cleanup of cleanups.splice(0)) {
          try {
            cleanup();
          } catch {
          }
        }
        throw error;
      }
      presetEventCleanup = () => {
        for (const cleanup of cleanups.splice(0)) {
          try {
            cleanup();
          } catch {
          }
        }
      };
    }
    function savePresetBinding(preset, reasoning, signal) {
      return enqueuePresetBindingWrite(async () => {
        assertSignal4(signal);
        const presets = await quickCatalog("preset", { mount: true, signal });
        const formats = reasoning === null ? [] : await quickCatalog("reasoning", { mount: true, signal });
        assertSignal4(signal);
        const before = readPresetBindings();
        const after = setBinding(before, preset, reasoning, presets, formats);
        if (JSON.stringify(before) === JSON.stringify(after)) return { changed: false, bindings: after };
        try {
          hostWindow2.localStorage.setItem(PRESET_BINDINGS_KEY, JSON.stringify(after));
        } catch (error) {
          throw fail4("\u9884\u8BBE\u63A8\u7406\u683C\u5F0F\u7ED1\u5B9A\u4FDD\u5B58\u5931\u8D25\uFF1A" + (error?.message || error));
        }
        return { changed: true, bindings: after };
      });
    }
    function readPresetBinding(preset) {
      const key = resourceIdentity(preset, PRESET_SELECT_ID);
      const encoded = key ? readPresetBindings().bindings[key] : null;
      if (!encoded) return null;
      try {
        const pair = JSON.parse(encoded);
        return Array.isArray(pair) && pair[0] === "reasoning_select" && typeof pair[1] === "string" ? { selectId: pair[0], value: pair[1] } : null;
      } catch {
        return null;
      }
    }
    function quickSelect(id) {
      if (!NATIVE_SELECTS.has(id) && !/model/i.test(String(id || ""))) return null;
      const select = hostDocument2.getElementById(id);
      if (!select || select.tagName !== "SELECT") return null;
      if (/model/i.test(id) && !hostDocument2.querySelector("#rm_api_block")?.contains(select)) return null;
      return select;
    }
    function ensureReasoningChangeListener(select = quickSelect("reasoning_select")) {
      if (!select) return false;
      if (reasoningChangeSelect === select) return true;
      if (reasoningChangeSelect && reasoningChangeHandler) {
        reasoningChangeSelect.removeEventListener("change", reasoningChangeHandler);
      }
      reasoningChangeSelect = select;
      reasoningChangeHandler = (event) => {
        if (programmaticReasoningChangeDepth > 0 || event?.isTrusted === false && presetReasoningCoordinator?.isAwaitingPresetChange()) return;
        presetReasoningCoordinator?.manualOverride();
        releaseReasoningChangeListener();
      };
      select.addEventListener("change", reasoningChangeHandler);
      return true;
    }
    function dispatchProgrammaticReasoningChange(select) {
      if (presetReasoningCoordinator?.hasRoleTransition()) ensureReasoningChangeListener(select);
      programmaticReasoningChangeDepth++;
      try {
        select.dispatchEvent(new hostWindow2.Event("change", { bubbles: true }));
      } finally {
        programmaticReasoningChangeDepth = Math.max(0, programmaticReasoningChangeDepth - 1);
      }
    }
    function releaseReasoningChangeListener() {
      if (!reasoningChangeSelect || !reasoningChangeHandler) return false;
      reasoningChangeSelect.removeEventListener("change", reasoningChangeHandler);
      reasoningChangeSelect = null;
      reasoningChangeHandler = null;
      return true;
    }
    function quickSelectItems(id, section = "") {
      const select = quickSelect(id);
      if (!select) return [];
      return [...select.options].filter((option) => !option.hidden && (id !== PRESET_SELECT_ID || Boolean(option.value) && Boolean(option.textContent.trim()))).map((option) => {
        const label = option.textContent.trim() || "\uFF08\u672A\u9009\u62E9\uFF09";
        const identity = id === PRESET_SELECT_ID ? label : null;
        return {
          key: JSON.stringify([id, identity || option.value]),
          value: option.value,
          selectId: id,
          label,
          ...identity ? { identity, selectValue: option.value, legacyKey: JSON.stringify([id, option.value]) } : {},
          section: section || option.parentElement?.label || "",
          selected: option.selected,
          disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
          multiple: select.multiple
        };
      });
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
      if (!normalized || normalized === lastKnownReasoningFormat) return lastKnownReasoningFormat;
      lastKnownReasoningFormat = normalized;
      try {
        hostWindow2.localStorage.setItem(REASONING_CACHE_KEY, normalized);
      } catch {
      }
      return lastKnownReasoningFormat;
    }
    function readReasoningFormat() {
      const select = quickSelect("reasoning_select");
      const current = select?.selectedOptions?.[0]?.textContent?.trim() || select?.value?.trim() || "";
      if (current) {
        lastKnownReasoningFormat = current;
        return current;
      }
      const active = currentReasoningName();
      if (active) {
        lastKnownReasoningFormat = active;
        return active;
      }
      try {
        const cached = String(hostWindow2.localStorage.getItem(REASONING_CACHE_KEY) || "").trim();
        if (cached) lastKnownReasoningFormat = cached;
        return cached;
      } catch {
        return lastKnownReasoningFormat;
      }
    }
    function quickThemeItems() {
      let nativeItems = null;
      if (typeof hostAdapter.listThemes === "function") {
        try {
          nativeItems = hostAdapter.listThemes();
        } catch {
          return [];
        }
      } else {
        const select = quickSelect("themes");
        if (!select) return [];
        nativeItems = [...select.options].filter((option) => Boolean(option.value)).map((option) => ({
          key: JSON.stringify(["themes", option.value]),
          value: option.value,
          label: option.textContent.trim() || option.value,
          selected: option.selected,
          disabled: select.disabled || option.disabled || option.parentElement?.disabled === true
        }));
      }
      if (!Array.isArray(nativeItems)) return [];
      const active = String(hostAdapter.getActiveTheme?.() || "").trim();
      const hasActive = nativeItems.some((option) => option.value === active);
      return nativeItems.filter((option) => Boolean(option?.value)).map((option) => ({
        key: option.key || JSON.stringify(["themes", option.value]),
        value: option.value,
        selectId: "themes",
        label: String(option.label || option.value),
        section: "",
        selected: hasActive ? option.value === active : option.selected === true,
        disabled: option.disabled === true,
        multiple: false
      }));
    }
    function quickReasoningItems() {
      const select = quickSelect("reasoning_select");
      if (!select) return [];
      if (presetBindingsEnabled > 0 || presetReasoningCoordinator?.hasRoleTransition()) ensureReasoningChangeListener(select);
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
              return /reasoning\s*format|推理.{0,8}格式/i.test(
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
          if (presetReasoningCoordinator?.hasRoleTransition()) ensureReasoningChangeListener(select);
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
    function isCharacterCardLoaded(character) {
      return Boolean(character && character.shallow !== true && (character.data && typeof character.data === "object" || character.json_data && typeof character.json_data === "object"));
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
        if (!isCharacterCardLoaded(character)) {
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
    function normalizeThemeWallpaperFilename(value) {
      let source = String(value || "").trim();
      if (!source) return "";
      try {
        if (/^https?:\/\//i.test(source) || source.includes("?")) {
          const url = new URL(source, hostWindow2.location.href);
          source = url.searchParams.get("file") || decodeURIComponent(url.pathname);
        } else source = decodeURIComponent(source);
      } catch {
      }
      source = source.replace(/\\/g, "/").replace(/^\/?(?:backgrounds\/)?/i, "").trim();
      if (!source || source.split("/").some((part) => !part || part === "." || part === "..") || /[\u0000-\u001f\u007f]/u.test(source)) return "";
      return source;
    }
    function readThemeWallpaperBindings() {
      requireHost();
      if (typeof hostAdapter.getGlobalVariables !== "function") {
        return Object.freeze({ available: false, reason: "\u5F53\u524D\u5BBF\u4E3B\u672A\u63D0\u4F9B\u5168\u5C40\u53D8\u91CF\u8BFB\u53D6\u63A5\u53E3\u3002", themes: Object.freeze([]) });
      }
      let variables;
      try {
        variables = hostAdapter.getGlobalVariables();
      } catch (error) {
        return Object.freeze({
          available: false,
          reason: String(error?.message || error || "\u65E0\u6CD5\u8BFB\u53D6\u5168\u5C40\u53D8\u91CF\u3002"),
          themes: Object.freeze([])
        });
      }
      const raw = variables?.squirrel_theme_bg_bindings;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return Object.freeze({ available: true, reason: "", themes: Object.freeze([]) });
      }
      const themes = [];
      for (const [rawName, rawFiles] of Object.entries(raw)) {
        const name = String(rawName || "").trim();
        if (!name || typeof rawFiles !== "string") continue;
        const filenames = [...new Set(rawFiles.split("|").map(normalizeThemeWallpaperFilename).filter(Boolean))];
        if (!filenames.length) continue;
        themes.push(Object.freeze({ name, filenames: Object.freeze(filenames) }));
      }
      return Object.freeze({ available: true, reason: "", themes: Object.freeze(themes) });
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
        if (!quickSelect("themes") && mount && hostAdapter.id !== "tt") {
          await waitForSelect("themes", signal, 2500);
        }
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
            tags: visibleTags,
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
    async function nativeCharacterTags(signal) {
      const ctx = context();
      let native = null;
      try {
        native = await hostAdapter.importHostModule("/scripts/tags.js");
      } catch {
      }
      assertSignal4(signal);
      const tags = Array.isArray(ctx.tags) ? ctx.tags : native?.tags;
      const map = ctx.tagMap ?? native?.tag_map;
      if (!Array.isArray(tags) || !map || typeof map !== "object" || Array.isArray(map)) return null;
      let script = null;
      try {
        script = await hostAdapter.importHostModule("/script.js");
      } catch {
      }
      assertSignal4(signal);
      const canEditDefinitions = native?.tags === tags && native?.tag_map === map && typeof script?.saveSettingsDebounced === "function" && typeof script?.printCharactersDebounced === "function";
      return { tags, map, native, script, canEditDefinitions };
    }
    async function characterManagementCatalog(signal) {
      const ctx = context();
      const rows = await quickCatalog("character", { mount: false, signal });
      const tagSource = await nativeCharacterTags(signal);
      const definitions = tagSource ? tagSource.tags.filter((tag) => typeof tag?.id === "string" && tag.id && typeof tag.name === "string" && tag.name.trim()) : [];
      const known = new Map(definitions.map((tag) => [tag.id, tag.name]));
      characterDirectoryMeta = Object.freeze({
        tagsAvailable: Boolean(tagSource),
        canEditDefinitions: Boolean(tagSource?.canEditDefinitions),
        tags: Object.freeze([...known].map(([id, name]) => Object.freeze({ id, name }))),
        canEditMembership: Boolean(tagSource && typeof tagSource.native?.addTagsToEntity === "function" && typeof tagSource.native?.removeTagFromEntity === "function")
      });
      let world = null;
      try {
        world = await hostAdapter.importHostModule("/scripts/world-info.js");
      } catch {
      }
      assertSignal4(signal);
      const names = Array.isArray(world?.world_names) ? new Set(world.world_names) : null;
      const extras = Array.isArray(world?.world_info?.charLore) ? world.world_info.charLore : null;
      const cards = new Map((ctx.characters || []).map((card) => [card.avatar, card]));
      return rows.map((row) => {
        const card = cards.get(row.key);
        const raw = tagSource && Object.hasOwn(tagSource.map, row.key) ? tagSource.map[row.key] : [];
        const nativeTagIds = tagSource && Array.isArray(raw) ? [...new Set(raw.filter((id) => known.has(id)))] : [];
        const tagNames = nativeTagIds.map((id) => known.get(id));
        const primary = String(card?.data?.extensions?.world || card?.json_data?.extensions?.world || "").trim();
        const owner = row.key.replace(/\.[^/.]+$/, "");
        const extra = (extras || []).filter((record) => record?.name === owner).flatMap((record) => Array.isArray(record.extraBooks) ? record.extraBooks : []);
        const bound = Boolean(names && [primary, ...extra].some((book) => book && names.has(book)));
        const missing = Boolean(primary || extra.length) && !bound;
        const worldBinding = bound ? "bound" : names && extras && isCharacterCardLoaded(card) && !missing ? "unbound" : "unknown";
        return {
          ...row,
          nativeTagIds,
          nativeTagsKnown: Boolean(tagSource && Array.isArray(raw)),
          worldBinding,
          ...tagSource ? { tags: tagNames.slice(0, 3), detail: tagNames.slice(0, 3).join(" \xB7 ") + (tagNames.length > 3 ? " +" + (tagNames.length - 3) : ""), search: tagNames.join(" ") } : {}
        };
      });
    }
    async function changeCharacterTagMembership(action, tagId, keys, signal) {
      const source = await nativeCharacterTags(signal);
      if (!source || !["add", "remove"].includes(action)) throw fail4("\u539F\u751F\u6807\u7B7E\u64CD\u4F5C\u4E0D\u53EF\u7528\u3002");
      const tag = source.tags.find((item) => item?.id === tagId);
      const avatars = new Set((context().characters || []).map((card) => card.avatar));
      const ids = [...new Set(Array.isArray(keys) ? keys : [])];
      if (!tag || !ids.length || ids.some((id) => !avatars.has(id))) throw fail4("\u6807\u7B7E\u6216\u89D2\u8272\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u3002");
      const fn = action === "add" ? source.native?.addTagsToEntity : source.native?.removeTagFromEntity;
      if (typeof fn !== "function") throw fail4("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301\u539F\u751F\u6807\u7B7E\u5199\u5165\u3002");
      assertSignal4(signal);
      await fn(tag, ids);
      assertSignal4(signal);
      const fresh = await nativeCharacterTags(signal);
      if (!fresh || ids.some((id) => Boolean(fresh.map[id]?.includes(tagId)) !== (action === "add"))) throw fail4("\u5BBF\u4E3B\u672A\u786E\u8BA4\u6807\u7B7E\u53D8\u66F4\uFF0C\u8BF7\u5237\u65B0\u6838\u5BF9\u3002");
      return characterManagementCatalog(signal);
    }
    async function editCharacterTagDefinition(action, id, requestedName, signal) {
      const source = await nativeCharacterTags(signal);
      if (!source?.canEditDefinitions) throw fail4("\u5F53\u524D\u5BBF\u4E3B\u6CA1\u6709\u53EF\u9760\u7684\u539F\u751F\u6807\u7B7E\u7BA1\u7406\u63A5\u53E3\u3002");
      if (!["create", "rename", "delete"].includes(action)) throw fail4("\u672A\u77E5\u6807\u7B7E\u64CD\u4F5C\u3002");
      const tag = source.tags.find((item) => item.id === id);
      const name = String(requestedName || "").trim();
      if (action !== "create" && !tag) throw fail4("\u6807\u7B7E\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u3002");
      if (action !== "delete" && (!name || name.length > 80)) throw fail4("\u8BF7\u8F93\u5165 1\u201380 \u5B57\u7B26\u7684\u6807\u7B7E\u540D\u79F0\u3002");
      if (action !== "delete" && source.tags.some((item) => item !== tag && String(item.name).trim().toLocaleLowerCase() === name.toLocaleLowerCase())) throw fail4("\u540C\u540D\u6807\u7B7E\u5DF2\u5B58\u5728\u3002");
      assertSignal4(signal);
      if (action === "create") {
        const crypto = hostWindow2?.crypto;
        if (!crypto?.randomUUID) throw fail4("\u5BBF\u4E3B\u65E0\u6CD5\u751F\u6210\u5B89\u5168\u6807\u7B7E ID\u3002");
        source.tags.push({
          id: crypto.randomUUID(),
          name,
          folder_type: "NONE",
          filter_state: "UNDEFINED",
          sort_order: Math.max(0, ...source.tags.map((item) => Number(item.sort_order) || 0)) + 1,
          is_hidden_on_character_card: false,
          color: "",
          color2: "",
          create_date: Date.now()
        });
      } else if (action === "rename") {
        tag.name = name;
      } else {
        for (const key of Object.keys(source.map)) {
          if (Array.isArray(source.map[key]) && source.map[key].includes(id)) source.map[key] = source.map[key].filter((value) => value !== id);
        }
        source.tags.splice(source.tags.indexOf(tag), 1);
      }
      await source.script.saveSettingsDebounced();
      source.script.printCharactersDebounced();
      source.native.applyCharacterTagsToMessageDivs?.();
      return characterManagementCatalog(signal);
    }
    async function quickManagerCatalog(id, { signal } = {}) {
      assertSignal4(signal);
      if (id === "character") return characterManagementCatalog(signal);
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
      })).filter((item) => !isCharacterCardLoaded(characters[item.index]));
      if (pending.length && typeof initial.unshallowCharacter !== "function" && typeof initial.getOneCharacter !== "function") {
        throw fail4("\u5F53\u524D\u9152\u9986\u672A\u63D0\u4F9B unshallowCharacter / getOneCharacter \u89D2\u8272\u5361\u8BFB\u53D6\u63A5\u53E3\uFF0C\u65E0\u6CD5\u5B8C\u6574\u626B\u63CF\u4E16\u754C\u4E66\u7ED1\u5B9A\u3002");
      }
      let loaded = 0;
      let failed = 0;
      for (let cursor = 0; cursor < pending.length; cursor++) {
        assertSignal4(signal);
        const target = pending[cursor];
        const live = context();
        const liveCharacters = Array.isArray(live.characters) ? live.characters : [];
        const index = target.avatar ? liveCharacters.findIndex((character) => character?.avatar === target.avatar && !isCharacterCardLoaded(character)) : !isCharacterCardLoaded(liveCharacters[target.index]) ? target.index : -1;
        if (index >= 0) {
          let loadError = null;
          try {
            if (typeof live.unshallowCharacter === "function") {
              try {
                await live.unshallowCharacter(String(index));
              } catch (error) {
                if (signal?.aborted || error?.name === "AbortError") throw error;
                loadError = error;
              }
            }
            let refreshed = context();
            let refreshedCharacters = Array.isArray(refreshed.characters) ? refreshed.characters : [];
            let refreshedIndex = target.avatar ? refreshedCharacters.findIndex((character) => character?.avatar === target.avatar) : index;
            let refreshedCharacter = refreshedCharacters[refreshedIndex];
            if (!isCharacterCardLoaded(refreshedCharacter) && typeof refreshed.getOneCharacter === "function" && target.avatar) {
              await refreshed.getOneCharacter(target.avatar);
              refreshed = context();
              refreshedCharacters = Array.isArray(refreshed.characters) ? refreshed.characters : [];
              refreshedIndex = target.avatar ? refreshedCharacters.findIndex((character) => character?.avatar === target.avatar) : index;
              refreshedCharacter = refreshedCharacters[refreshedIndex];
            }
            if (isCharacterCardLoaded(refreshedCharacter)) loaded++;
            else if (loadError) throw loadError;
            else failed++;
          } catch (error) {
            if (signal?.aborted || error?.name === "AbortError") throw error;
            failed++;
          }
        } else {
          failed++;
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
    async function applyQuickChoice(id, item, { signal, transitionToken = null, transitionSignal = null, coordinatorApply = false } = {}) {
      assertSignal4(signal, transitionSignal);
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
          if (presetReasoningCoordinator?.hasRoleTransition()) ensureReasoningChangeListener(select2);
          const value2 = String(item.selectValue ?? item.value);
          const option2 = [...select2.options].find((option3) => option3.value === value2);
          if (!option2 || select2.disabled || option2.disabled || option2.parentElement?.disabled) {
            throw fail4("\u63A8\u7406\u683C\u5F0F\u5DF2\u53D8\u5316\u6216\u4E0D\u53EF\u7528\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002");
          }
          if (select2.value !== value2) {
            select2.value = value2;
            if (coordinatorApply) dispatchProgrammaticReasoningChange(select2);
            else select2.dispatchEvent(new hostWindow2.Event("change", { bubbles: true }));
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
      if (!select.multiple && select.value === value) return Object.freeze({ applied: false, id, value });
      assertSignal4(signal, transitionSignal);
      if (id === "preset" && transitionToken !== null) {
        ensurePresetEventListener();
        if (!ensurePresetReasoningCoordinator().expectPresetChange(transitionToken, item)) {
          throw fail4("\u89D2\u8272\u65B9\u6848\u7684\u9884\u8BBE\u5207\u6362\u4E8B\u52A1\u5DF2\u5931\u6548\uFF0C\u5DF2\u963B\u6B62\u8FC7\u671F\u5207\u6362\u3002");
        }
      }
      if (select.multiple) option.selected = !option.selected;
      else select.value = value;
      select.dispatchEvent(new hostWindow2.Event("change", { bubbles: true }));
      assertSignal4(signal, transitionSignal);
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
        let roleTransitionToken = null;
        const onAbort = () => {
          viewDestroyed = true;
          if (ownerId === "session.companion" && roleTransitionToken !== null) {
            try {
              presetReasoningCoordinator?.cancelRoleTransition(roleTransitionToken);
            } catch {
            }
            roleTransitionToken = null;
            releaseReasoningChangeListener();
            releasePresetEventListener();
          }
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
          readThemeWallpaperBindings() {
            assertActive();
            if (ownerId !== "organizer") throw fail4("\u53EA\u6709 Organizer \u6A21\u5757\u53EF\u4EE5\u8BFB\u53D6\u4E3B\u9898\u58C1\u7EB8\u7ED1\u5B9A\u6570\u636E\u3002");
            return readThemeWallpaperBindings();
          },
          scanWorldInfo(options2 = {}) {
            assertActive();
            return scanWorldInfoBindings({ ...options2, signal });
          },
          apply(id2, item, extra = {}) {
            assertActive();
            const options2 = extra && typeof extra.aborted === "boolean" ? { signal: extra } : extra && typeof extra === "object" ? extra : {};
            return applyQuickChoice(String(id2 || ""), item, { signal, ...options2 });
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
          getCharacterDirectoryMeta() {
            assertActive();
            return characterDirectoryMeta;
          },
          editCharacterTagDefinition(action, id2, name) {
            assertActive();
            if (ownerId !== "organizer") throw fail4("\u53EA\u6709 Organizer \u53EF\u4EE5\u7BA1\u7406\u539F\u751F\u89D2\u8272\u6807\u7B7E\u3002");
            return editCharacterTagDefinition(action, id2, name, signal);
          },
          changeCharacterTagMembership(action, tagId, keys) {
            assertActive();
            if (ownerId !== "organizer") throw fail4("\u53EA\u6709 Organizer \u53EF\u4EE5\u6279\u91CF\u7BA1\u7406\u89D2\u8272\u6807\u7B7E\u3002");
            return changeCharacterTagMembership(action, tagId, keys, signal);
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
          getPresetBindings() {
            assertActive();
            if (ownerId !== "preset.companion") throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u53EF\u4EE5\u8BFB\u53D6\u9884\u8BBE\u7ED1\u5B9A\u3002");
            return readPresetBindings();
          },
          getPresetBinding(preset) {
            assertActive();
            if (ownerId !== "preset.companion") throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u53EF\u4EE5\u8BFB\u53D6\u9884\u8BBE\u7ED1\u5B9A\u3002");
            return readPresetBinding(preset);
          },
          getPromptEntrySchemes(preset = null) {
            assertActive();
            if (!["preset.companion", "session.companion"].includes(ownerId)) {
              throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u548C\u914D\u5957\u4FA0\u53EF\u4EE5\u8BFB\u53D6\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u3002");
            }
            return getPromptEntrySchemes(preset);
          },
          getPromptEntryScheme(id2) {
            assertActive();
            if (!["preset.companion", "session.companion"].includes(ownerId)) {
              throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u548C\u914D\u5957\u4FA0\u53EF\u4EE5\u8BFB\u53D6\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u3002");
            }
            return getPromptEntryScheme(id2);
          },
          getPresetPromptEntryScheme(preset) {
            assertActive();
            if (!["preset.companion", "session.companion"].includes(ownerId)) {
              throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u548C\u914D\u5957\u4FA0\u53EF\u4EE5\u8BFB\u53D6\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u3002");
            }
            return getPresetPromptEntryScheme(preset);
          },
          savePromptEntryScheme(input) {
            assertActive();
            if (ownerId !== "preset.companion") throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u53EF\u4EE5\u4FDD\u5B58\u516C\u5171\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u3002");
            return savePromptEntryScheme(input, signal);
          },
          renamePromptEntryScheme(id2, name) {
            assertActive();
            if (ownerId !== "preset.companion") throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u53EF\u4EE5\u91CD\u547D\u540D\u516C\u5171\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u3002");
            return renamePromptEntryScheme(id2, name, signal);
          },
          deletePromptEntryScheme(id2) {
            assertActive();
            if (ownerId !== "preset.companion") throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u53EF\u4EE5\u5220\u9664\u516C\u5171\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u3002");
            return deletePromptEntryScheme(id2, signal);
          },
          setPresetPromptEntryScheme(preset, schemeId) {
            assertActive();
            if (ownerId !== "preset.companion") throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u53EF\u4EE5\u4FEE\u6539\u9884\u8BBE\u9ED8\u8BA4\u6761\u76EE\u65B9\u6848\u3002");
            return setPresetPromptEntryScheme(preset, schemeId, signal);
          },
          registerPromptEntrySchemeApplier(handler) {
            assertActive();
            if (ownerId !== "session.companion") throw fail4("\u53EA\u6709\u914D\u5957\u4FA0\u53EF\u4EE5\u6CE8\u518C\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u5E94\u7528\u5668\u3002");
            if (typeof handler !== "function") throw fail4("\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u5E94\u7528\u5668\u5FC5\u987B\u662F\u51FD\u6570\u3002");
            promptEntrySchemeApplier = handler;
            let active = true;
            const cleanup = () => {
              if (!active) return false;
              active = false;
              if (promptEntrySchemeApplier === handler) promptEntrySchemeApplier = null;
              return true;
            };
            signal.addEventListener("abort", cleanup, { once: true });
            return () => {
              signal.removeEventListener("abort", cleanup);
              return cleanup();
            };
          },
          applyPromptEntryScheme(id2) {
            assertActive();
            if (ownerId !== "preset.companion") throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u53EF\u4EE5\u8BF7\u6C42\u7ACB\u5373\u5E94\u7528\u9884\u8BBE\u6761\u76EE\u65B9\u6848\u3002");
            if (typeof promptEntrySchemeApplier !== "function") {
              throw fail4("\u914D\u5957\u4FA0\u5C1A\u672A\u5C31\u7EEA\uFF0C\u6682\u65F6\u65E0\u6CD5\u5B89\u5168\u5E94\u7528\u6761\u76EE\u65B9\u6848\u3002");
            }
            return promptEntrySchemeApplier(String(id2 || ""));
          },
          setPresetBinding(preset, reasoning) {
            assertActive();
            if (ownerId !== "preset.companion") throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u53EF\u4EE5\u4FEE\u6539\u9884\u8BBE\u7ED1\u5B9A\u3002");
            return savePresetBinding(preset, reasoning, signal);
          },
          activatePresetBindings() {
            assertActive();
            if (ownerId !== "preset.companion") throw fail4("\u53EA\u6709\u9884\u8BBE\u914D\u5957\u6A21\u5757\u53EF\u4EE5\u542F\u7528\u9884\u8BBE\u7ED1\u5B9A\u76D1\u542C\u3002");
            ensurePresetEventListener();
            presetBindingsEnabled++;
            let active = true;
            const cleanup = () => {
              if (!active) return false;
              active = false;
              presetBindingsEnabled = Math.max(0, presetBindingsEnabled - 1);
              if (presetBindingsEnabled === 0 && !presetReasoningCoordinator?.hasRoleTransition()) {
                presetReasoningCoordinator?.manualOverride();
                releaseReasoningChangeListener();
              }
              releasePresetEventListener();
              return true;
            };
            signal.addEventListener("abort", cleanup, { once: true });
            return () => {
              signal.removeEventListener("abort", cleanup);
              return cleanup();
            };
          },
          beginRoleTransition(fields, handlers = {}) {
            assertActive();
            if (ownerId !== "session.companion") throw fail4("\u53EA\u6709\u914D\u5957\u4FA0\u53EF\u4EE5\u5F00\u59CB\u89D2\u8272\u63A8\u7406\u4E8B\u52A1\u3002");
            const needsReasoningTracking = fields?.reasoning != null || fields?.__tlePresetIntent === true || fields?.__tlePresetIntent !== false && Boolean(fields?.preset || fields?.promptEntries?.byRole);
            if (needsReasoningTracking) ensureReasoningChangeListener();
            roleTransitionToken = ensurePresetReasoningCoordinator().beginRoleTransition(fields, handlers);
            return roleTransitionToken;
          },
          getRoleTransitionSignal(token) {
            assertActive();
            if (ownerId !== "session.companion") throw fail4("\u53EA\u6709\u914D\u5957\u4FA0\u53EF\u4EE5\u8BFB\u53D6\u89D2\u8272\u63A8\u7406\u4E8B\u52A1\u4FE1\u53F7\u3002");
            return ensurePresetReasoningCoordinator().getRoleSignal(token);
          },
          waitForRolePreset(token, timeoutMs = 5e3) {
            assertActive();
            if (ownerId !== "session.companion") throw fail4("\u53EA\u6709\u914D\u5957\u4FA0\u53EF\u4EE5\u7B49\u5F85\u89D2\u8272\u65B9\u6848\u9884\u8BBE\u52A0\u8F7D\u3002");
            return ensurePresetReasoningCoordinator().waitForPresetChange(token, timeoutMs);
          },
          finishRoleTransition(token, options2 = {}) {
            assertActive();
            if (ownerId !== "session.companion") throw fail4("\u53EA\u6709\u914D\u5957\u4FA0\u53EF\u4EE5\u5B8C\u6210\u89D2\u8272\u63A8\u7406\u4E8B\u52A1\u3002");
            const coordinator = ensurePresetReasoningCoordinator();
            return coordinator.finishRoleTransition(token, currentPresetDescriptor(), options2).finally(() => {
              const ownsToken = roleTransitionToken === token;
              if (ownsToken) roleTransitionToken = null;
              if (ownsToken || !coordinator.hasRoleTransition()) releaseReasoningChangeListener();
              releasePresetEventListener();
            });
          },
          cancelRoleTransition(token) {
            assertActive();
            if (ownerId !== "session.companion") throw fail4("\u53EA\u6709\u914D\u5957\u4FA0\u53EF\u4EE5\u53D6\u6D88\u89D2\u8272\u63A8\u7406\u4E8B\u52A1\u3002");
            const coordinator = ensurePresetReasoningCoordinator();
            const result = coordinator.cancelRoleTransition(token);
            const ownsToken = roleTransitionToken === token;
            if (ownsToken) roleTransitionToken = null;
            if (result) releaseReasoningChangeListener();
            releasePresetEventListener();
            return result;
          },
          isRoleTransitionCurrent(token) {
            assertActive();
            if (ownerId !== "session.companion") throw fail4("\u53EA\u6709\u914D\u5957\u4FA0\u53EF\u4EE5\u68C0\u67E5\u89D2\u8272\u63A8\u7406\u4E8B\u52A1\u3002");
            return ensurePresetReasoningCoordinator().isRoleTransitionCurrent(token);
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
        try {
          presetReasoningCoordinator?.destroy();
        } catch {
        }
        try {
          presetEventCleanup?.();
        } catch {
        }
        presetEventCleanup = null;
        presetBindingsEnabled = 0;
        releaseReasoningChangeListener();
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
  var STYLE = "\n.tle-quick-surface .tle-quick-heading-actions[hidden] { display: none !important; }\n.tle-quick-surface .tle-quick-heading-actions:not([hidden]) {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  gap: 7px;\n  min-width: 0;\n}\n.tle-quick-picker-surface .tle-quick-heading {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  min-width: 0;\n  padding-bottom: 10px;\n  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n}\n.tle-quick-picker-surface .tle-quick-title {\n  min-width: 0;\n  font-size: 1.08em;\n  font-weight: 700;\n}\n.tle-quick-picker-surface .tle-quick-close {\n  display: grid;\n  flex: 0 0 34px;\n  place-items: center;\n  width: 34px;\n  height: 34px;\n  padding: 0;\n  border: 0;\n  border-radius: 9px;\n  color: inherit;\n  background: rgb(127 127 127 / 12%);\n  font-size: 21px;\n  line-height: 1;\n  cursor: pointer;\n}\n.tle-quick-picker-surface .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }\n.tle-quick-picker-surface .tle-search-field { flex: 0 0 auto; }\n.tle-quick-picker-surface .scrollableInner {\n  flex: 1 1 auto;\n  min-height: 0 !important;\n  overflow: auto;\n  overscroll-behavior: contain;\n}\n";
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
      styleNode.textContent = STYLE + `/* Centered modal surfaces for the group manager and information-station quick pickers. */
      body.tle-quick-modal-open { overflow: hidden !important; }
      .tle-quick-overlay {
        position: fixed;
        inset: 0;
        z-index: 10080;
        display: grid;
        place-items: center;
        padding: 16px;
        box-sizing: border-box;
        /* The scrim dims the page without blurring the popup or its contents. */
        background: rgb(0 0 0 / 48%);
      }
      .tle-quick-surface {
        display: flex;
        flex-direction: column;
        gap: 7px;
        width: min(960px, calc(100vw - 32px));
        height: min(780px, calc(100dvh - 40px));
        max-height: calc(100dvh - 32px);
        min-height: 280px;
        min-width: 0;
        padding: 14px;
        box-sizing: border-box;
        overflow: hidden;
        text-align: left;
        color: var(--SmartThemeBodyColor, inherit);
      }

      /* All TLE popup bodies use an opaque theme-aware surface. This explicitly
         overrides host .popup glass skins without changing native or third-party popups. */
      #tle-chat-tools-panel,
      #tle-global-search-panel > .tle-search-surface,
      #tle-quick-picker > .tle-quick-surface {
        color: var(--SmartThemeBodyColor, inherit) !important;
        background: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1) !important;
        background-image: none !important;
        background-blend-mode: normal !important;
        -webkit-backdrop-filter: none !important;
        backdrop-filter: none !important;
        opacity: 1 !important;
      }

      #tle-quick-picker > .tle-quick-picker-surface {
        width: min(560px, calc(100vw - 32px));
        height: min(680px, 70dvh);
        max-height: calc(100dvh - 32px);
        min-height: 280px;
        min-width: 0;
        padding: 14px;
        gap: 10px;
        box-sizing: border-box;
        overflow: visible;
      }
      /* Companion plan management uses the Session Tools plan-page height.
         Desktop stays 560px wide (wider than Session Tools' 460px). */
      #tle-quick-picker[data-tle-quick-panel="companion-manager"] > .tle-quick-picker-surface {
        height: min(80dvh, 700px);
        max-height: min(80dvh, 700px);
      }
      /* Quick picker entries are plain list rows, not Tavern menu buttons.
         Keep the native popup surface and group headings; remove only the
         inherited button skin from each selectable option. */
      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel="groups"]) .tle-quick-option {
        appearance: none !important;
        -webkit-appearance: none !important;
        display: flex !important;
        align-items: flex-start !important;
        justify-content: flex-start !important;
        width: 100% !important;
        min-width: 0 !important;
        min-height: 0 !important;
        margin: 0 !important;
        padding: 7px 8px !important;
        border: 0 !important;
        border-radius: 0 !important;
        outline: 0;
        box-shadow: none !important;
        background: transparent !important;
        color: var(--SmartThemeBodyColor, inherit) !important;
        font: inherit !important;
        font-weight: 400;
        line-height: 1.4;
        text-align: left !important;
        text-decoration: none !important;
        cursor: pointer;
      }
      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel="groups"]) .tle-quick-option:hover,
      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel="groups"]) .tle-quick-option:focus-visible {
        border: 0 !important;
        outline: 0 !important;
        box-shadow: none !important;
        background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 8%, transparent) !important;
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit)) !important;
      }
      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel="groups"]) .tle-quick-option[aria-pressed="true"] {
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit)) !important;
        font-weight: 600;
      }
      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel="groups"]) .tle-quick-option:disabled {
        opacity: .45;
        cursor: not-allowed;
        background: transparent !important;
      }
      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel="groups"]) .tle-quick-option-row {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        min-width: 0;
      }
      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel="groups"]) .tle-quick-option-copy {
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        align-items: flex-start;
        min-width: 0;
        gap: 2px;
      }
      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel="groups"]) .tle-quick-option-name {
        display: block;
        width: 100%;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel="groups"]) .tle-quick-option small {
        font-size: .8em;
        opacity: .62;
      }

      @media (max-width: 700px) {
        .tle-quick-overlay { padding: 8px; }
        .tle-quick-surface {
          width: 100%;
          height: calc(100dvh - 16px);
          max-height: calc(100dvh - 16px);
          min-height: 220px;
          padding: 12px;
          gap: 10px;
        }

        .tle-quick-manager .tle-quick-edit {
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 6px;
        }
        .tle-quick-manager .tle-quick-edit > input { grid-column: 1 / -1; }
        .tle-quick-manager .tle-quick-create-row {
          grid-template-columns: minmax(0, 1fr) auto;
        }
        .tle-quick-manager .tle-quick-target-row {
          grid-template-columns: minmax(0, 1fr) repeat(2, auto);
          gap: 5px;
        }
        .tle-quick-manager .tle-quick-target-row > button,
        .tle-quick-manager .tle-quick-create-row > button {
          padding-inline: 8px;
        }
        .tle-quick-manager .tle-quick-operations > button {
          flex: 1 1 calc(50% - 6px);
        }
        .tle-quick-manager .tle-quick-group-tag {
          max-width: 38%;
          padding-inline: 6px;
        }
        .tle-quick-manager .tle-quick-item {
          gap: 7px;
          padding-block: 8px;
        }
        .tle-quick-avatar {
          flex-basis: 29px;
          width: 29px;
          height: 29px;
          border-radius: 6px;
        }
        .tle-quick-manager .tle-quick-edit > button {
          min-width: 0;
          padding-inline: 6px;
        }
        .tle-quick-picker-surface {
          translate: 0 clamp(16px, 2.5dvh, 24px);
          width: 85dvw;
          height: 80dvh;
          max-width: 85dvw;
          max-height: 80dvh;
          min-height: 240px;
          padding: 12px;
          gap: 9px;
          overflow: visible;
        }
        /* Companion management/editing uses the same usable mobile width as
           the Session Tools panel. Keep their 560px desktop width unchanged. */
        #tle-quick-picker:is([data-tle-quick-panel="companion-manager"], [data-tle-quick-panel="companion-editor"]) > .tle-quick-picker-surface {
          width: calc(100vw - 16px);
          max-width: calc(100vw - 16px);
        }
      }
      `;
      styleNode.textContent += String.raw`
      /* TLE popup menu-button labels stay on one line; popup layout is unchanged. */
      #tle-chat-tools-panel .menu_button,
      #tle-global-search-panel .menu_button,
      #tle-quick-picker .menu_button {
        white-space: nowrap;
      }
    `;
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
      const node = createNode("div", "tle-quick-overlay");
      node.id = PANEL_ID;
      node.dataset.tleQuickPanel = module;
      node.dataset.tleOwner = ownerId;
      node.setAttribute("role", "presentation");
      const isManager = module === "groups";
      const body = createNode("div", isManager ? "popup tle-quick-surface tle-quick-manager" : "popup tle-quick-surface tle-quick-picker-surface");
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
    "/api/backgrounds/rename",
    "/api/chats/search",
    "/api/chats/get",
    "/api/chats/rename",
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
          const ttThumbnailPath = hostAdapter.id === "tt" && typeof hostAdapter.getThumbnailUrl === "function" ? String(hostAdapter.getThumbnailUrl("bg", filename, current) || "").trim() : "";
          const previewPath = ttThumbnailPath || String(native.getBackgroundPath(filename) || "").trim();
          if (previewPath) {
            const resolved = new URL(previewPath, hostWindow2.location.href);
            const tauriHost = hostAdapter.id === "tt" && hostWindow2.location?.protocol === "tauri:";
            const sameOrigin = tauriHost ? resolved.protocol === "tauri:" && resolved.host === hostWindow2.location.host && !resolved.username && !resolved.password : resolved.origin === hostWindow2.location.origin && ["http:", "https:"].includes(resolved.protocol);
            if (sameOrigin) {
              if (ttThumbnailPath && isAnimated) resolved.searchParams.set("static", "true");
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
    function backgroundFileExtension(filename) {
      const dot = filename.lastIndexOf(".");
      return dot > 0 ? filename.slice(dot) : "";
    }
    function validateBackgroundFilename(filename) {
      const value = String(filename ?? "");
      const invalidCharacters = /[\u0000-\u001f\u007f<>:"\/\\|?*]/u;
      const reservedWindowsName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;
      const byteLength = typeof TextEncoder === "function" ? new TextEncoder().encode(value).length : value.length;
      if (!value || value !== value.trim() || value === "." || value === ".." || invalidCharacters.test(value) || /[. ]$/u.test(value) || reservedWindowsName.test(value) || byteLength > 240) {
        throw fail6("\u6587\u4EF6\u540D\u4E3A\u7A7A\u6216\u5305\u542B\u4E0D\u652F\u6301\u7684\u5B57\u7B26\uFF1B\u4E0D\u80FD\u5305\u542B\u8DEF\u5F84\u3001\u63A7\u5236\u5B57\u7B26\u6216 Windows \u4FDD\u7559\u540D\u79F0\u3002");
      }
      return value;
    }
    async function renameBackgroundImpl(entry, newFilename, signal) {
      assertAlive();
      assertSignal3(signal);
      const oldName = String(entry?.value || "");
      if (!oldName) throw fail6("\u6CA1\u6709\u63D0\u4F9B\u9700\u8981\u91CD\u547D\u540D\u7684\u80CC\u666F\u6587\u4EF6\u3002");
      const nextName = validateBackgroundFilename(newFilename);
      const oldExtension = backgroundFileExtension(oldName);
      if (backgroundFileExtension(nextName) !== oldExtension) {
        throw fail6("\u4E0D\u80FD\u4FEE\u6539\u80CC\u666F\u6587\u4EF6\u7684\u6269\u5C55\u540D\uFF1B\u8BF7\u53EA\u4FEE\u6539\u6587\u4EF6\u540D\u4E3B\u4F53\u3002");
      }
      if (nextName === oldName) {
        const unchanged = await listBackgroundsImpl(signal);
        const current2 = unchanged.find((item) => item.value === oldName);
        if (!current2) throw fail6("\u539F\u80CC\u666F\u6587\u4EF6\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002");
        if (current2.active || current2.disabled) throw fail6("\u5F53\u524D\u6B63\u5728\u4F7F\u7528\u7684\u80CC\u666F\u4E0D\u53EF\u91CD\u547D\u540D\u3002");
        return Object.freeze({
          unchanged: true,
          oldName,
          newName: oldName,
          oldKey: current2.key,
          newKey: current2.key,
          refreshed: unchanged,
          selectorRefreshFailed: false
        });
      }
      if (nextName.toLocaleLowerCase() === oldName.toLocaleLowerCase()) {
        throw fail6("\u4E0D\u652F\u6301\u53EA\u4FEE\u6539\u6587\u4EF6\u540D\u5927\u5C0F\u5199\uFF1B\u8BF7\u4F7F\u7528\u4E0D\u540C\u7684\u6587\u4EF6\u540D\u3002");
      }
      const before = await listBackgroundsImpl(signal);
      const current = before.find((item) => item.value === oldName);
      if (!current) throw fail6("\u539F\u80CC\u666F\u6587\u4EF6\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002");
      if (current.active || current.disabled) throw fail6("\u5F53\u524D\u6B63\u5728\u4F7F\u7528\u7684\u80CC\u666F\u4E0D\u53EF\u91CD\u547D\u540D\u3002");
      if (before.some((item) => item.value.toLocaleLowerCase() === nextName.toLocaleLowerCase())) {
        throw fail6("\u76EE\u6807\u6587\u4EF6\u540D\u5DF2\u5B58\u5728\uFF1B\u672A\u4FEE\u6539\u4EFB\u4F55\u6587\u4EF6\u3002");
      }
      const response = await post("/api/backgrounds/rename", { old_bg: oldName, new_bg: nextName }, signal);
      if (!response?.ok) {
        const status = Number(response?.status || 0);
        if ([404, 405, 501].includes(status)) {
          const error = fail6("\u5F53\u524D ST/TT \u672A\u63D0\u4F9B\u9152\u9986\u539F\u751F\u80CC\u666F\u91CD\u547D\u540D\u63A5\u53E3\uFF1B\u672A\u4FEE\u6539\u539F\u6587\u4EF6\u3002");
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "background:rename";
          throw error;
        }
        if (status === 409) throw fail6("\u76EE\u6807\u6587\u4EF6\u540D\u5DF2\u5B58\u5728\uFF1B\u672A\u4FEE\u6539\u539F\u6587\u4EF6\u3002");
        throw fail6("\u80CC\u666F\u91CD\u547D\u540D\u8BF7\u6C42\u5931\u8D25\uFF08HTTP " + String(response?.status ?? "\u672A\u77E5") + "\uFF09\uFF1B\u672A\u786E\u8BA4\u6587\u4EF6\u5DF2\u4FEE\u6539\u3002");
      }
      let refreshed;
      try {
        refreshed = await listBackgroundsImpl(signal);
      } catch (error) {
        throw fail6("\u9152\u9986\u5DF2\u63A5\u53D7\u91CD\u547D\u540D\u8BF7\u6C42\uFF0C\u4F46\u65E0\u6CD5\u91CD\u65B0\u8BFB\u53D6\u80CC\u666F\u76EE\u5F55\u6838\u5BF9\u7ED3\u679C\uFF1B\u672A\u81EA\u52A8\u5220\u9664\u4EFB\u4F55\u6587\u4EF6\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u786E\u8BA4\u3002", error);
      }
      const oldStillExists = refreshed.some((item) => item.value === oldName);
      const newExists = refreshed.some((item) => item.value === nextName);
      if (oldStillExists || !newExists) {
        const state = oldStillExists && newExists ? "\u65E7\u6587\u4EF6\u548C\u65B0\u6587\u4EF6\u540C\u65F6\u5B58\u5728" : oldStillExists ? "\u65E7\u6587\u4EF6\u4ECD\u5B58\u5728" : "\u65E7\u6587\u4EF6\u4E0E\u65B0\u6587\u4EF6\u5747\u672A\u627E\u5230";
        throw fail6("\u91CD\u547D\u540D\u540E\u7684\u76EE\u5F55\u6838\u5BF9\u5F02\u5E38\uFF1A" + state + "\u3002\u672A\u81EA\u52A8\u5220\u9664\u4EFB\u4F55\u6587\u4EF6\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u6838\u5BF9\u73B0\u573A\u3002");
      }
      let selectorRefreshFailed = false;
      try {
        const native = await importHostModule("/scripts/backgrounds.js", signal);
        if (hostDocument2.getElementById("bg_menu_content") && typeof native?.getBackgrounds === "function") {
          await native.getBackgrounds();
        }
      } catch {
        selectorRefreshFailed = true;
      }
      const renamed = refreshed.find((item) => item.value === nextName);
      if (!renamed) throw fail6("\u65B0\u80CC\u666F\u6587\u4EF6\u5DF2\u51FA\u73B0\uFF0C\u4F46\u672A\u80FD\u751F\u6210\u65B0\u7684\u8D44\u6E90\u8BB0\u5F55\uFF1B\u8BF7\u5237\u65B0\u5217\u8868\u6838\u5BF9\u3002");
      return Object.freeze({
        unchanged: false,
        oldName,
        newName: nextName,
        oldKey: current.key,
        newKey: renamed.key,
        refreshed: Object.freeze([...refreshed]),
        selectorRefreshFailed
      });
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
    function chatFileIdentity(entry) {
      const avatar = String(entry?.avatar || "").trim();
      const chatName = String(entry?.chatName || "").replace(/\.jsonl$/i, "");
      if (!avatar || !chatName || /[/\\\x00-\x1f]/.test(avatar + chatName) || chatName === "." || chatName === "..") {
        throw fail6("\u804A\u5929\u6587\u4EF6\u6807\u8BC6\u4E0D\u5408\u6CD5\u3002");
      }
      const current = context();
      const characterId = Array.isArray(current.characters) ? current.characters.findIndex((character) => character?.avatar === avatar) : -1;
      if (characterId < 0) throw fail6("\u627E\u4E0D\u5230\u5BF9\u5E94\u89D2\u8272\u3002");
      return { avatar, chatName, characterId, current };
    }
    async function readCharacterChatImpl(entry, signal) {
      const { avatar, chatName } = chatFileIdentity(entry);
      const fresh = await listCharacterChatsImpl(avatar, signal);
      if (!fresh.some((item) => item.chatName === chatName)) throw fail6("\u804A\u5929\u6587\u4EF6\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u76EE\u5F55\u3002");
      const response = await post("/api/chats/get", { avatar_url: avatar, file_name: chatName }, signal);
      if (!response?.ok) throw fail6("\u5BBF\u4E3B\u65E0\u6CD5\u8BFB\u53D6\u804A\u5929\u6B63\u6587\uFF08HTTP " + String(response?.status ?? "\u672A\u77E5") + "\uFF09\u3002");
      const data = await response.json();
      assertSignal3(signal);
      if (!Array.isArray(data) || !data.length) throw fail6("\u5BBF\u4E3B\u672A\u8FD4\u56DE\u6709\u6548\u804A\u5929\u6B63\u6587\uFF0C\u8BF7\u6838\u5BF9\u6587\u4EF6\u6216\u5BBF\u4E3B\u517C\u5BB9\u6027\u3002");
      return Object.freeze(data.filter((item) => item && typeof item.mes === "string").map((item, index) => Object.freeze({
        index,
        name: String(item.name || (item.is_user ? "User" : "\u89D2\u8272")),
        isUser: item.is_user === true,
        text: item.mes,
        timestamp: String(item.send_date || "")
      })));
    }
    async function renameCharacterChatImpl(entry, requestedName, signal) {
      const { avatar, chatName, characterId, current } = chatFileIdentity(entry);
      const newName = String(requestedName || "").trim().replace(/\.jsonl$/i, "");
      if (!newName || newName.length > 200 || /[<>:"/\\|?*\x00-\x1f]/.test(newName) || /[. ]$/.test(newName) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(newName)) {
        throw fail6("\u65B0\u6587\u4EF6\u540D\u4E3A\u7A7A\u6216\u5305\u542B\u4E0D\u652F\u6301\u7684\u5B57\u7B26\u3002");
      }
      if (newName === chatName) throw fail6("\u6587\u4EF6\u540D\u6CA1\u6709\u53D8\u5316\u3002");
      const script = await importHostModule("/script.js", signal);
      const assertInactive = () => {
        const active = currentChatIdentity(script);
        if (active.avatar === avatar && active.chatName === chatName) throw fail6("\u5F53\u524D\u804A\u5929\u4E0D\u80FD\u91CD\u547D\u540D\uFF0C\u8BF7\u5148\u5207\u6362\u3002");
      };
      assertInactive();
      const character = current.characters[characterId];
      if (character.shallow === true) {
        if (typeof script?.unshallowCharacter !== "function") throw fail6("\u5BBF\u4E3B\u65E0\u6CD5\u5B89\u5168\u52A0\u8F7D\u89D2\u8272\u804A\u5929\u6307\u9488\u3002");
        await script.unshallowCharacter(characterId);
        assertSignal3(signal);
        if (character.shallow === true) throw fail6("\u89D2\u8272\u804A\u5929\u6307\u9488\u5C1A\u672A\u52A0\u8F7D\u3002");
      }
      const fresh = await listCharacterChatsImpl(avatar, signal);
      if (!fresh.some((item) => item.chatName === chatName)) throw fail6("\u539F\u804A\u5929\u6587\u4EF6\u4E0D\u5B58\u5728\u3002");
      if (fresh.some((item) => item.chatName.toLocaleLowerCase() === newName.toLocaleLowerCase())) throw fail6("\u76EE\u6807\u6587\u4EF6\u540D\u5DF2\u5B58\u5728\u3002");
      if (context().characters[characterId]?.avatar !== avatar) throw fail6("\u89D2\u8272\u76EE\u5F55\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
      assertInactive();
      const response = await post("/api/chats/rename", {
        is_group: false,
        avatar_url: avatar,
        original_file: chatName + ".jsonl",
        renamed_file: newName + ".jsonl"
      }, signal);
      if (!response?.ok) throw fail6("\u804A\u5929\u91CD\u547D\u540D\u8BF7\u6C42\u5931\u8D25\uFF08HTTP " + String(response?.status ?? "\u672A\u77E5") + "\uFF09\u3002");
      const result = await response.json();
      if (result?.error) throw fail6("\u5BBF\u4E3B\u62D2\u7EDD\u4E86\u804A\u5929\u91CD\u547D\u540D\u3002");
      const actualName = String(result?.sanitizedFileName || newName).replace(/\.jsonl$/i, "");
      const after = await listCharacterChatsImpl(avatar, signal);
      if (after.some((item) => item.chatName === chatName) || !after.some((item) => item.chatName === actualName)) {
        throw fail6("\u5BBF\u4E3B\u672A\u786E\u8BA4\u91CD\u547D\u540D\u7ED3\u679C\uFF0C\u8BF7\u5237\u65B0\u76EE\u5F55\u6838\u5BF9\u3002");
      }
      const warnings = [];
      if (String(character.chat || "").replace(/\.jsonl$/i, "") === chatName) {
        try {
          const pointer = await post("/api/characters/merge-attributes", { avatar, chat: actualName }, signal);
          if (!pointer?.ok) throw fail6("\u9ED8\u8BA4\u804A\u5929\u6307\u9488\u5199\u5165\u5931\u8D25");
          character.chat = actualName;
        } catch (error) {
          warnings.push("\u9ED8\u8BA4\u804A\u5929\u6307\u9488\u672A\u80FD\u66F4\u65B0\uFF0C\u8BF7\u5728\u539F\u751F\u804A\u5929\u7BA1\u7406\u4E2D\u6838\u5BF9\u3002");
        }
      }
      try {
        const storage = current.accountStorage;
        const raw = storage?.getItem?.("freesiaGalleryDetailPinnedChats");
        const pinned = typeof raw === "string" ? JSON.parse(raw || "{}") : raw || {};
        const oldKey = JSON.stringify([avatar, chatName]);
        if (Object.hasOwn(pinned, oldKey)) {
          delete pinned[oldKey];
          pinned[JSON.stringify([avatar, actualName])] = { avatar, chatName: actualName };
          storage.setItem("freesiaGalleryDetailPinnedChats", JSON.stringify(pinned));
        }
      } catch {
        warnings.push("Gallery Home \u6536\u85CF\u8FC1\u79FB\u5931\u8D25\u3002");
      }
      const event = { avatarId: avatar, oldFileName: chatName + ".jsonl", newFileName: actualName + ".jsonl" };
      try {
        if (typeof hostAdapter.emitEvent === "function") await hostAdapter.emitEvent("CHAT_RENAMED", event);
        else {
          const type = (current.eventTypes || current.event_types)?.CHAT_RENAMED;
          if (type && current.eventSource?.emit) await current.eventSource.emit(type, event);
        }
      } catch {
        warnings.push("\u804A\u5929\u91CD\u547D\u540D\u4E8B\u4EF6\u672A\u80FD\u901A\u77E5\u5BBF\u4E3B\u3002");
      }
      return Object.freeze({ oldName: chatName, newName: actualName, newKey: JSON.stringify([avatar, actualName]), warnings: Object.freeze(warnings) });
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
        renameBackground(entry, newFilename, options2 = {}) {
          return run((innerSignal) => renameBackgroundImpl(entry, newFilename, innerSignal), options2?.signal);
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
        readCharacterChat(entry, options2 = {}) {
          return run((innerSignal) => readCharacterChatImpl(entry, innerSignal), options2?.signal);
        },
        renameCharacterChat(entry, newName, options2 = {}) {
          return run((innerSignal) => renameCharacterChatImpl(entry, newName, innerSignal), options2?.signal);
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
    function transact(mode, operation, signal, resolveOnRequest = false) {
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
              if (resolveOnRequest) finish(null, value);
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
      return transact("readonly", (store) => store.get(key), signal, true);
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

  // runtime/core/chat-search.js
  function createSearchProcessor() {
    const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ensp: " ", emsp: " ", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", laquo: "\xAB", raquo: "\xBB", copy: "\xA9" };
    const cache = /* @__PURE__ */ new Map();
    let bytes = 0;
    function plain(raw, stripDetails = false) {
      let source = String(raw ?? "").replace(
        /(^|\n)[ \t]*(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)(?:\n[ \t]*\2[ \t]*(?=\n|$)|$)/g,
        (_, before, fence, language, body) => /^(?:js|javascript|ts|typescript|css|scss|sass|less)\b/i.test(language.trim()) ? before : before + body
      );
      const parts = [], excluded = /* @__PURE__ */ new Set(["script", "style", "head", "iframe", "object", "svg", "canvas"]);
      const blocks = /* @__PURE__ */ new Set(["br", "hr", "p", "div", "section", "article", "header", "footer", "main", "aside", "nav", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "table", "pre", "blockquote", "details", "summary"]);
      const tags = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\/?([a-z][\w:-]*)\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
      let at = 0, match;
      while (match = tags.exec(source)) {
        parts.push(source.slice(at, match.index));
        const tag = match[1]?.toLowerCase();
        if (stripDetails && tag === "details" && !match[0].startsWith("</") && !/\/\s*>$/.test(match[0])) {
          const detailTags = /<\/?details\b[^>]*>/gi;
          detailTags.lastIndex = tags.lastIndex;
          let depth = 1, nested;
          while (nested = detailTags.exec(source)) {
            if (nested[0].startsWith("</")) depth--;
            else if (!/\/\s*>$/.test(nested[0])) depth++;
            if (depth === 0) break;
          }
          if (depth === 0) {
            parts.push("\n");
            tags.lastIndex = detailTags.lastIndex;
            at = tags.lastIndex;
            continue;
          }
        }
        if (tag && excluded.has(tag) && !match[0].startsWith("</") && !match[0].endsWith("/>")) {
          const close = new RegExp("</" + tag + "\\s*>", "gi");
          close.lastIndex = tags.lastIndex;
          tags.lastIndex = close.exec(source) ? close.lastIndex : source.length;
        }
        if (blocks.has(tag)) parts.push("\n");
        else if (tag === "td" || tag === "th") parts.push("	");
        at = tags.lastIndex;
      }
      parts.push(source.slice(at));
      return parts.join("").replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, value) => {
        if (value[0] !== "#") return entities[value.toLowerCase()] ?? whole;
        const n = value[1].toLowerCase() === "x" ? parseInt(value.slice(2), 16) : Number(value.slice(1));
        return n > 0 && n <= 1114111 && !(n >= 55296 && n <= 57343) ? String.fromCodePoint(n) : "\uFFFD";
      }).replace(/!\[([^\]]*)\]\([^\n)]*\)/g, "$1").replace(/\[([^\]]+)\]\([^\n)]*\)/g, "$1").replace(/^[ \t]*#{1,6}[ \t]+/gm, "").replace(/\*\*([^*\n]+)\*\*|__([^_\n]+)__/g, "$1$2").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    }
    function pattern2(query) {
      return new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
    }
    return ({ kind, entries = [], query = "" }) => {
      if (kind === "clear-page-cache") {
        for (const [key, record] of cache) {
          if (!String(key).startsWith("page:")) continue;
          bytes -= record.bytes;
          cache.delete(key);
        }
        return [];
      }
      return entries.flatMap(({ id, raw, name }) => {
        const pageMode = kind === "page" || kind === "page-full";
        const cacheKey = (pageMode ? "page:" : "search:") + String(id);
        let record = cache.get(cacheKey);
        if (record && record.raw === raw) {
          cache.delete(cacheKey);
          cache.set(cacheKey, record);
        } else {
          if (record) {
            bytes -= record.bytes;
            cache.delete(cacheKey);
          }
          const text = plain(raw, pageMode);
          record = { raw, text, bytes: (raw.length + text.length) * 2 };
          if (record.bytes <= 8e6) {
            while (bytes + record.bytes > 8e6 && cache.size) {
              const first = cache.keys().next().value;
              bytes -= cache.get(first).bytes;
              cache.delete(first);
            }
            cache.set(cacheKey, record);
            bytes += record.bytes;
          }
        }
        if (kind === "full" || kind === "page-full") return [{ id, text: record.text }];
        if (kind === "page") {
          let end2 = Math.min(record.text.length, 240);
          if (end2 < record.text.length && /[\uD800-\uDBFF]/.test(record.text[end2 - 1])) end2++;
          return [{ id, name, excerpt: record.text.slice(0, end2) + (end2 < record.text.length ? "\u2026" : ""), truncated: end2 < record.text.length }];
        }
        const match = query && pattern2(query).exec(record.text);
        if (!match) return [];
        let start = Math.max(0, match.index - 60);
        if (start && /[\uDC00-\uDFFF]/.test(record.text[start])) start--;
        const budget = Math.max(200, match.index - start + query.length);
        let end = Math.min(record.text.length, start + budget);
        if (end < record.text.length && /[\uDC00-\uDFFF]/.test(record.text[end])) end++;
        return [{ id, name, excerpt: (start ? "\u2026" : "") + record.text.slice(start, end) + (end < record.text.length ? "\u2026" : ""), truncated: start > 0 || end < record.text.length }];
      });
    };
  }
  function pattern(query) {
    return new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
  }
  function appendHighlighted(doc, target, value, query) {
    const text = String(value ?? "");
    const fragment = doc.createDocumentFragment();
    let at = 0;
    if (query) for (const match of text.matchAll(pattern(query))) {
      fragment.append(doc.createTextNode(text.slice(at, match.index)));
      const mark = doc.createElement("mark");
      mark.textContent = match[0];
      fragment.append(mark);
      at = match.index + match[0].length;
    }
    fragment.append(doc.createTextNode(text.slice(at)));
    target.append(fragment);
  }
  function createClient(win, signal) {
    let worker = null, processor = null, pending = null, serial = 0, objectUrl = null;
    const stopWorker = () => {
      try {
        worker?.terminate();
      } catch {
      }
      worker = null;
      if (objectUrl) {
        try {
          win.URL.revokeObjectURL(objectUrl);
        } catch {
        }
        objectUrl = null;
      }
    };
    try {
      const js = "const process = (" + createSearchProcessor.toString() + ")(); self.onmessage = e => { try { self.postMessage({ id:e.data.id, rows:process(e.data.payload) }); } catch (error) { self.postMessage({ id:e.data.id, error:String(error.message || error) }); } };";
      objectUrl = win.URL.createObjectURL(new win.Blob([js], { type: "text/javascript" }));
      worker = new win.Worker(objectUrl);
    } catch {
      stopWorker();
    }
    const runFallback = (payload) => new Promise((resolve, reject) => {
      win.setTimeout(() => {
        if (signal.aborted) {
          reject(new Error("\u641C\u7D22\u5DF2\u5173\u95ED"));
          return;
        }
        try {
          processor ??= createSearchProcessor();
          resolve(processor(payload));
        } catch (error) {
          reject(error);
        }
      }, 0);
    });
    function failWorker() {
      const job = pending;
      pending = null;
      stopWorker();
      if (!job) return;
      win.clearTimeout(job.timer);
      runFallback(job.payload).then(job.resolve, job.reject);
    }
    if (worker) {
      worker.onmessage = ({ data }) => {
        if (!pending || data.id !== pending.id) return;
        if (data.error) {
          failWorker();
          return;
        }
        const job = pending;
        pending = null;
        win.clearTimeout(job.timer);
        job.resolve(data.rows);
      };
      worker.onerror = (event) => {
        event.preventDefault?.();
        failWorker();
      };
    }
    signal.addEventListener("abort", () => {
      const job = pending;
      pending = null;
      stopWorker();
      processor = null;
      if (job) {
        win.clearTimeout(job.timer);
        job.reject(new Error("\u641C\u7D22\u5DF2\u5173\u95ED"));
      }
    }, { once: true });
    let tail = Promise.resolve();
    return (payload) => {
      const task = tail.then(() => {
        if (signal.aborted) throw new Error("\u641C\u7D22\u5DF2\u5173\u95ED");
        if (!worker) return runFallback(payload);
        return new Promise((resolve, reject) => {
          const id = ++serial;
          pending = { id, payload, resolve, reject, timer: win.setTimeout(failWorker, 5e3) };
          try {
            worker.postMessage({ id, payload });
          } catch {
            failWorker();
          }
        });
      });
      tail = task.catch(() => {
      });
      return task;
    };
  }
  var PAGE_SIZE = 30;
  var messageText = (m) => String(m?.mes ?? m?.message ?? "");
  function sameSearchMessage(a, b) {
    return !!a && !!b && messageText(a) === messageText(b) && String(a.name ?? "") === String(b.name ?? "") && String(a.name2 ?? "") === String(b.name2 ?? "") && String(a.gen_id ?? "") === String(b.gen_id ?? "") && String(a.send_date ?? "") === String(b.send_date ?? "") && String(a.sendDate ?? "") === String(b.sendDate ?? "") && a.is_user === b.is_user && a.is_system === b.is_system;
  }
  function sameSearchMessageAt(currentChat, expectedChat, id) {
    if (!Array.isArray(currentChat) || !Array.isArray(expectedChat) || currentChat.length !== expectedChat.length || !Number.isSafeInteger(id) || id < 0 || id >= expectedChat.length) return false;
    for (let index = Math.max(0, id - 1); index <= Math.min(expectedChat.length - 1, id + 1); index++) {
      if (!sameSearchMessage(currentChat[index], expectedChat[index])) return false;
    }
    return true;
  }
  function openCurrentChatSearch({ hostWindow: win, hostDocument: doc, hostAdapter, chatContextService, quickUIService, expectedChatKey, onClose }) {
    const initial = hostAdapter.getChatIdentity?.() || hostAdapter.getChatSnapshot();
    if (!initial || initial.chatKey !== expectedChatKey) throw new Error("\u5F53\u524D\u804A\u5929\u5DF2\u5207\u6362\u6216\u6CA1\u6709\u5B8C\u6574\u6D88\u606F\u6570\u636E\u3002");
    const lifetime = new win.AbortController();
    const quick = quickUIService.createModuleView({ id: "core.chat-search", signal: lifetime.signal });
    const context = chatContextService.createModuleView({ id: "core.chat-search", signal: lifetime.signal });
    let popup;
    try {
      popup = quick.makePanel("\u804A\u5929\u641C\u7D22", null, "chat-search");
    } catch (error) {
      lifetime.abort();
      throw error;
    }
    const signal = popup.abort.signal, opts = { signal };
    let snapshot = null, revision = 0, timer = 0, hits = [], page = 0, needle = "", composing = false, jumping = false;
    let activeTab = "search", previewSnapshot = null, previewRevision = 0, previewPage = 0;
    let searchRunning = false, searchInterrupted = false;
    let run = null, jobController = null;
    function getRunner() {
      if (!run) {
        jobController = new win.AbortController();
        run = createClient(win, jobController.signal);
      }
      return run;
    }
    function cancelJob() {
      jobController?.abort();
      jobController = null;
      run = null;
    }
    function clearPageCache() {
      if (!run || signal.aborted) return;
      try {
        void run({ kind: "clear-page-cache", entries: [] }).catch(() => {
        });
      } catch {
      }
    }
    signal.addEventListener("abort", () => {
      revision++;
      previewRevision++;
      win.clearTimeout(timer);
      cancelJob();
      hits = [];
      snapshot = null;
      previewSnapshot = null;
      lifetime.abort();
      onClose?.();
    }, { once: true });
    const close = () => {
      if (!signal.aborted) quick.closePanel(false);
    };
    const el = (tag, cls = "", value = "") => {
      const n = doc.createElement(tag);
      n.className = cls;
      n.textContent = value;
      return n;
    };
    const btn = (label, click, parent) => {
      const n = el("button", "menu_button", label);
      n.type = "button";
      n.addEventListener("click", click, opts);
      parent.append(n);
      return n;
    };
    const style = el("style");
    style.textContent = '#tle-quick-picker[data-tle-quick-panel="chat-search"] > .tle-quick-picker-surface{width:min(680px,calc(100vw - 32px));height:min(700px,80dvh);min-height:0;overflow:hidden}#tle-quick-picker[data-tle-quick-panel="chat-search"] form,#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-actions{display:flex;gap:5px;align-items:center;min-width:0;flex:0 0 auto}#tle-quick-picker[data-tle-quick-panel="chat-search"] input{flex:1 1 auto;min-width:0;width:100%}#tle-quick-picker[data-tle-quick-panel="chat-search"] article{padding:8px 0;border-bottom:1px solid var(--SmartThemeBorderColor);min-width:0}#tle-quick-picker[data-tle-quick-panel="chat-search"] article header{display:flex;align-items:center;justify-content:space-between;gap:5px}#tle-quick-picker[data-tle-quick-panel="chat-search"] article strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#tle-quick-picker[data-tle-quick-panel="chat-search"] article p{white-space:pre-wrap;overflow-wrap:anywhere;margin:5px 0;user-select:text}#tle-quick-picker[data-tle-quick-panel="chat-search"] mark{color:var(--SmartThemeBodyColor);background:color-mix(in srgb,var(--SmartThemeQuoteColor) 30%,transparent);font-weight:700}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-page{justify-content:center} @media(max-width:700px){#tle-quick-picker[data-tle-quick-panel="chat-search"] > .tle-quick-picker-surface{width:calc(100vw - 16px);max-width:100%;height:calc(100dvh - 16px);max-height:calc(100dvh - 16px);translate:none}}';
    style.textContent += '#tle-quick-picker[data-tle-quick-panel="chat-search"] input{margin-inline:2px}';
    style.textContent += '#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-tabs{display:flex;flex:0 0 auto;gap:6px;min-width:0}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-tab[aria-selected="true"]{color:var(--SmartThemeQuoteColor,var(--SmartThemeBodyColor,inherit))}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-panel{display:flex;flex:1 1 auto;flex-direction:column;gap:5px;min-height:0;overflow:hidden}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-panel[hidden]{display:none!important}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-search-results,#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-preview-results{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-preview-toolbar{display:flex;flex:0 0 auto;align-items:center;gap:5px;min-width:0}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-chat-preview-toolbar select{flex:1 1 auto;min-width:0}';
    style.textContent += '#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-quick-heading{justify-content:flex-start;gap:8px}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-quick-title{white-space:nowrap;flex:0 0 auto}#tle-quick-picker[data-tle-quick-panel="chat-search"] .tle-quick-close{margin-inline-start:auto}';
    popup.body.append(style);
    const form = el("form"), input = el("input", "text_pole tle-search-field");
    input.type = "search";
    input.inputMode = "search";
    input.enterKeyHint = "search";
    input.maxLength = 500;
    input.placeholder = "\u641C\u7D22\u5F53\u524D\u804A\u5929\u5185\u5BB9";
    input.setAttribute("aria-label", input.placeholder);
    input.autocomplete = "off";
    form.append(input);
    const status = el("small", "", "\u8F93\u5165\u5173\u952E\u8BCD\u641C\u7D22\u5F53\u524D\u804A\u5929");
    status.setAttribute("role", "status");
    const results = el("div", "scrollableInner tle-chat-search-results");
    results.dataset.tleChatSearchResults = "";
    const pager = el("div", "tle-chat-search-actions tle-chat-search-page");
    const tabs = el("div", "tle-chat-search-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "\u804A\u5929\u5DE5\u5177");
    const searchTab = btn("\u641C\u7D22", () => switchTab("search"), tabs);
    searchTab.classList.add("tle-chat-search-tab");
    searchTab.setAttribute("role", "tab");
    searchTab.setAttribute("aria-selected", "true");
    searchTab.setAttribute("aria-controls", "tle-chat-search-panel-search");
    const previewTab = btn("\u697C\u5C42\u9884\u89C8", () => switchTab("preview"), tabs);
    previewTab.classList.add("tle-chat-search-tab");
    previewTab.setAttribute("role", "tab");
    previewTab.setAttribute("aria-selected", "false");
    previewTab.setAttribute("aria-controls", "tle-chat-search-panel-preview");
    const searchPanel = el("section", "tle-chat-search-panel");
    searchPanel.id = "tle-chat-search-panel-search";
    searchPanel.append(form, status, results, pager);
    const previewPanel = el("section", "tle-chat-search-panel");
    previewPanel.id = "tle-chat-search-panel-preview";
    previewPanel.hidden = true;
    const previewTitle = el("strong", "", "\u5168\u697C\u5C42\u6D88\u606F\u9884\u89C8\uFF08\u8131\u6C34\u7248\uFF09");
    const previewDescription = el("small", "", "\u6309\u697C\u5C42\u5206\u6BB5\u8BFB\u53D6\u7EAF\u6587\u5B57\uFF1B\u5B8C\u6574 details \u5C0F\u5267\u573A\u3001\u811A\u672C\u53CA\u5A92\u4F53\u4E0D\u52A0\u8F7D\u3002");
    const previewToolbar = el("div", "tle-chat-preview-toolbar");
    const previewRange = el("select", "text_pole");
    previewRange.setAttribute("aria-label", "\u9009\u62E9\u697C\u5C42\u533A\u95F4");
    previewRange.disabled = true;
    const previewPrevious = btn("\u4E0A\u4E00\u6279", () => {
      if (previewPage > 0) {
        previewPage--;
        void loadPreviewPage();
      }
    }, previewToolbar);
    previewPrevious.disabled = true;
    const previewNext = btn("\u4E0B\u4E00\u6279", () => {
      previewPage++;
      void loadPreviewPage();
    }, previewToolbar);
    previewNext.disabled = true;
    const previewReload = btn("\u91CD\u65B0\u8BFB\u53D6", () => {
      previewSnapshot = null;
      void loadPreviewPage({ refresh: true });
    }, previewToolbar);
    previewRange.addEventListener("change", () => {
      const value = Number(previewRange.value);
      if (Number.isInteger(value) && value >= 0) {
        previewPage = value;
        void loadPreviewPage();
      }
    }, opts);
    previewToolbar.insertBefore(previewRange, previewPrevious);
    const previewStatus = el("small", "", "\u70B9\u51FB\u300C\u697C\u5C42\u9884\u89C8\u300D\u540E\u624D\u4F1A\u8BFB\u53D6\u804A\u5929\u5185\u5BB9\u3002");
    previewStatus.setAttribute("role", "status");
    const previewResults = el("div", "scrollableInner tle-chat-preview-results");
    previewResults.dataset.tleChatPreviewResults = "";
    previewPanel.append(previewTitle, previewDescription, previewToolbar, previewStatus, previewResults);
    popup.headingActions.append(tabs);
    popup.headingActions.hidden = false;
    popup.body.append(searchPanel, previewPanel);
    const entryFrom = (source, id) => ({ id, raw: messageText(source.chat[id]), name: String(source.chat[id]?.name || (source.chat[id]?.is_user ? "\u7528\u6237" : "\u89D2\u8272")) });
    const entry = (id) => entryFrom(snapshot, id);
    const valid = (token) => !signal.aborted && activeTab === "search" && token === revision;
    const validPreview = (token) => !signal.aborted && activeTab === "preview" && token === previewRevision;
    const pause = () => new Promise((resolve) => win.setTimeout(resolve, 0));
    function clearResults(message) {
      revision++;
      win.clearTimeout(timer);
      timer = 0;
      hits = [];
      searchRunning = false;
      snapshot = null;
      results.replaceChildren();
      pager.replaceChildren();
      status.textContent = message;
    }
    function checkCurrent(id, source = snapshot) {
      const now = hostAdapter.getChatSnapshot();
      if (!source || !now || now.chatKey !== expectedChatKey || !sameSearchMessageAt(now.chat, source.chat, id)) throw new Error("\u804A\u5929\u5185\u5BB9\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u641C\u7D22\u3002");
      return now;
    }
    function updateTabs() {
      const searching = activeTab === "search";
      searchTab.setAttribute("aria-selected", String(searching));
      previewTab.setAttribute("aria-selected", String(!searching));
      searchTab.tabIndex = searching ? 0 : -1;
      previewTab.tabIndex = searching ? -1 : 0;
      searchPanel.hidden = !searching;
      previewPanel.hidden = searching;
    }
    function previewRanges(total) {
      if (total <= 0) return [];
      const ranges = [{ start: 0, end: Math.min(30, total - 1) }];
      for (let start = 31; start < total; start += 30) ranges.push({ start, end: Math.min(start + 29, total - 1) });
      return ranges;
    }
    function updatePreviewRanges(ranges) {
      previewRange.replaceChildren();
      ranges.forEach((range, index) => {
        const option = el("option", "", range.start + "\u2013" + range.end + " \u697C");
        option.value = String(index);
        previewRange.append(option);
      });
      previewRange.disabled = ranges.length <= 1;
      if (ranges.length) previewRange.value = String(previewPage);
    }
    function render() {
      if (signal.aborted || activeTab !== "search") return;
      const token = revision;
      results.replaceChildren();
      pager.replaceChildren();
      results.scrollTop = 0;
      const count = Math.ceil(hits.length / PAGE_SIZE);
      page = Math.max(0, Math.min(page, count - 1));
      status.textContent = hits.length ? "\u5339\u914D " + hits.length + " \u697C \xB7 \u5171 " + snapshot.chat.length + " \u697C" : "\u672A\u627E\u5230\u5339\u914D\u5185\u5BB9";
      for (const hit of hits.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)) {
        const row = el("article");
        row.dataset.messageId = String(hit.id);
        const head = el("header"), title = el("strong", "", "#" + hit.id + " \xB7 " + hit.name), actions = el("div", "tle-chat-search-actions");
        const content = el("p");
        const preview = () => {
          content.replaceChildren();
          appendHighlighted(doc, content, hit.excerpt, needle);
        };
        preview();
        let expanded = false, expandRevision = 0;
        const expand = btn("\u5C55\u5F00", async () => {
          expanded = !expanded;
          const serial = ++expandRevision;
          expand.textContent = expanded ? "\u6536\u8D77" : "\u5C55\u5F00";
          expand.setAttribute("aria-expanded", String(expanded));
          if (!expanded) {
            preview();
            return;
          }
          content.textContent = "\u6B63\u5728\u5C55\u5F00\u2026";
          try {
            checkCurrent(hit.id);
            const [full] = await getRunner()({ kind: "full", entries: [entry(hit.id)] });
            if (!valid(token) || !row.isConnected || serial !== expandRevision) return;
            content.replaceChildren();
            for (let at = 0; at < full.text.length && valid(token) && row.isConnected && serial === expandRevision; ) {
              let end = Math.min(full.text.length, at + 8192);
              if (end < full.text.length && /[\uDC00-\uDFFF]/.test(full.text[end])) end++;
              if (needle && end < full.text.length) {
                const from = Math.max(at, end - needle.length * 2);
                for (const m of full.text.slice(from, end + needle.length * 2).matchAll(pattern(needle))) {
                  const start = from + m.index;
                  if (start < end && start + m[0].length > end) {
                    end = start + m[0].length;
                    break;
                  }
                }
              }
              appendHighlighted(doc, content, full.text.slice(at, end), needle);
              at = end;
              if (at < full.text.length) await pause();
            }
          } catch (error) {
            if (valid(token) && row.isConnected && serial === expandRevision) content.textContent = error.message;
          }
        }, actions);
        expand.hidden = !hit.truncated;
        expand.setAttribute("aria-expanded", "false");
        const go = btn("\u8DF3\u8F6C", async () => {
          if (jumping || !valid(token)) return;
          jumping = true;
          go.disabled = true;
          input.disabled = true;
          const jumpController = new win.AbortController();
          const abortJump = () => jumpController.abort();
          signal.addEventListener("abort", abortJump, { once: true });
          try {
            checkCurrent(hit.id);
            status.textContent = "\u6B63\u5728\u5B9A\u4F4D\u7B2C " + hit.id + " \u697C\u2026";
            const reply = await hostAdapter.executeSlashCommand("/chat-jump " + hit.id, expectedChatKey, { signal: jumpController.signal });
            if (signal.aborted || !valid(token)) return;
            if (reply?.isError || reply?.isAborted || reply?.isQuietlyAborted) throw new Error(reply.errorMessage || reply.abortReason || "\u697C\u5C42\u8DF3\u8F6C\u5931\u8D25\u3002");
            checkCurrent(hit.id);
            close();
          } catch (error) {
            if (!signal.aborted) status.textContent = error.message || "\u697C\u5C42\u8DF3\u8F6C\u5931\u8D25\u3002";
          } finally {
            signal.removeEventListener("abort", abortJump);
            jumping = false;
            go.disabled = false;
            input.disabled = false;
          }
        }, actions);
        head.append(title, actions);
        row.append(head, content);
        results.append(row);
      }
      if (count > 1) {
        const prev = btn("\u4E0A\u4E00\u9875", () => {
          page--;
          render();
        }, pager);
        prev.disabled = page === 0;
        pager.append(el("small", "", page + 1 + " / " + count));
        const next = btn("\u4E0B\u4E00\u9875", () => {
          page++;
          render();
        }, pager);
        next.disabled = page === count - 1;
      }
    }
    async function search() {
      if (signal.aborted || activeTab !== "search" || composing || jumping) return;
      clearResults("\u8F93\u5165\u5173\u952E\u8BCD\u641C\u7D22\u5F53\u524D\u804A\u5929");
      needle = input.value.trim();
      if (!needle) return;
      const token = revision;
      const query = needle;
      searchRunning = true;
      try {
        const current = hostAdapter.getChatSnapshot();
        if (!current || current.chatKey !== expectedChatKey || !Array.isArray(current.chat)) {
          close();
          return;
        }
        snapshot = current;
        const processBatch = getRunner();
        status.textContent = "\u641C\u7D22\u4E2D\u2026 0 / " + snapshot.chat.length;
        const found = [];
        for (let id = 0; id < snapshot.chat.length && valid(token); ) {
          const batch = [];
          let bytes = 0;
          while (id < snapshot.chat.length && batch.length < 20 && bytes < 5e5) {
            const messageId = id++;
            const message = snapshot.chat[messageId];
            if (message?.is_system === true || message?.is_system === "true" || message?.is_system === 1) continue;
            const item = entry(messageId);
            batch.push(item);
            bytes += item.raw.length;
          }
          if (batch.length) {
            const matches = await processBatch({ kind: "search", entries: batch, query });
            if (!valid(token)) return;
            found.push(...matches);
          }
          status.textContent = "\u641C\u7D22\u4E2D\u2026 " + id + " / " + snapshot.chat.length;
          await pause();
        }
        if (!valid(token)) return;
        hits = found;
        page = 0;
        render();
      } catch (error) {
        if (valid(token)) status.textContent = error.message || "\u641C\u7D22\u5931\u8D25\u3002";
      } finally {
        if (token === revision) searchRunning = false;
      }
    }
    function queueSearch() {
      if (activeTab !== "search" || jumping || signal.aborted) return;
      clearResults("\u8F93\u5165\u5173\u952E\u8BCD\u641C\u7D22\u5F53\u524D\u804A\u5929");
      if (!composing && input.value.trim()) timer = win.setTimeout(() => void search(), 200);
    }
    function renderPreview(rows, token, current, range) {
      if (!validPreview(token)) return;
      previewResults.replaceChildren();
      previewResults.scrollTop = 0;
      for (const hit of rows) {
        const row = el("article");
        row.dataset.messageId = String(hit.id);
        const head = el("header");
        const title = el("strong", "", "#" + hit.id + " \xB7 " + (hit.name || "\u672A\u547D\u540D"));
        const actions = el("div", "tle-chat-search-actions");
        const content = el("p");
        const excerpt = hit.excerpt || "\uFF08\u6B64\u697C\u6CA1\u6709\u53EF\u663E\u793A\u7684\u6B63\u6587\uFF1B\u6298\u53E0\u5C0F\u5267\u573A\u53CA\u4E0D\u53EF\u663E\u793A\u5185\u5BB9\u5DF2\u7701\u7565\uFF09";
        const showExcerpt = () => {
          content.replaceChildren();
          content.textContent = excerpt;
        };
        showExcerpt();
        let expanded = false, expandRevision = 0;
        const expand = btn("\u5C55\u5F00", async () => {
          expanded = !expanded;
          const serial = ++expandRevision;
          expand.textContent = expanded ? "\u6536\u8D77" : "\u5C55\u5F00";
          expand.setAttribute("aria-expanded", String(expanded));
          if (!expanded) {
            showExcerpt();
            return;
          }
          content.textContent = "\u6B63\u5728\u5C55\u5F00\u2026";
          try {
            checkCurrent(hit.id, current);
            const [full] = await getRunner()({ kind: "page-full", entries: [entryFrom(current, hit.id)] });
            if (!validPreview(token) || !row.isConnected || serial !== expandRevision) return;
            content.replaceChildren();
            for (let at = 0; at < full.text.length && validPreview(token) && row.isConnected && serial === expandRevision; ) {
              let end = Math.min(full.text.length, at + 8192);
              if (end < full.text.length && /[\uDC00-\uDFFF]/.test(full.text[end])) end++;
              appendHighlighted(doc, content, full.text.slice(at, end), "");
              at = end;
              if (at < full.text.length) await pause();
            }
          } catch (error) {
            if (validPreview(token) && row.isConnected && serial === expandRevision) content.textContent = error.message;
          }
        }, actions);
        expand.hidden = !hit.truncated;
        expand.setAttribute("aria-expanded", "false");
        const go = btn("\u8DF3\u8F6C", async () => {
          if (jumping || !validPreview(token)) return;
          jumping = true;
          go.disabled = true;
          previewReload.disabled = true;
          try {
            checkCurrent(hit.id, current);
            previewStatus.textContent = "\u6B63\u5728\u5B9A\u4F4D\u7B2C " + hit.id + " \u697C\u2026";
            const reply = await hostAdapter.executeSlashCommand("/chat-jump " + hit.id, expectedChatKey, { signal });
            if (!validPreview(token)) return;
            if (reply?.isError || reply?.isAborted || reply?.isQuietlyAborted) throw new Error(reply.errorMessage || reply.abortReason || "\u697C\u5C42\u8DF3\u8F6C\u5931\u8D25\u3002");
            checkCurrent(hit.id, current);
            close();
          } catch (error) {
            if (!signal.aborted) previewStatus.textContent = error.message || "\u697C\u5C42\u8DF3\u8F6C\u5931\u8D25\u3002";
          } finally {
            jumping = false;
            go.disabled = false;
            previewReload.disabled = false;
          }
        }, actions);
        head.append(title, actions);
        row.append(head, content);
        previewResults.append(row);
      }
      previewStatus.textContent = "\u5171 " + current.chat.length + " \u697C \xB7 \u5F53\u524D " + range.start + "\u2013" + range.end + " \u697C";
    }
    async function loadPreviewPage({ refresh = false } = {}) {
      if (activeTab !== "preview" || signal.aborted) return;
      const token = ++previewRevision;
      previewResults.replaceChildren();
      previewStatus.textContent = "\u6B63\u5728\u8BFB\u53D6\u5F53\u524D\u804A\u5929\u2026\u2026";
      try {
        let current = refresh ? null : previewSnapshot;
        if (!current) {
          current = hostAdapter.getChatSnapshot();
          if (!current || current.chatKey !== expectedChatKey || !Array.isArray(current.chat)) throw new Error("\u5F53\u524D\u804A\u5929\u5DF2\u53D8\u5316\uFF0C\u65E0\u6CD5\u8BFB\u53D6\u697C\u5C42\u3002");
          previewSnapshot = current;
        }
        const ranges = previewRanges(current.chat.length);
        if (!ranges.length) {
          updatePreviewRanges([]);
          previewPrevious.disabled = true;
          previewNext.disabled = true;
          previewReload.disabled = true;
          previewStatus.textContent = "\u5F53\u524D\u804A\u5929\u8FD8\u6CA1\u6709\u6D88\u606F\u3002";
          return;
        }
        previewPage = Math.max(0, Math.min(previewPage, ranges.length - 1));
        updatePreviewRanges(ranges);
        const range = ranges[previewPage];
        previewRange.value = String(previewPage);
        previewPrevious.disabled = previewPage === 0;
        previewNext.disabled = previewPage >= ranges.length - 1;
        previewReload.disabled = false;
        const entries = [];
        for (let id = range.start; id <= range.end; id++) {
          const message = current.chat[id];
          if (message?.is_system === true || message?.is_system === "true" || message?.is_system === 1) continue;
          entries.push(entryFrom(current, id));
        }
        if (!entries.length) {
          previewStatus.textContent = "\u5171 " + current.chat.length + " \u697C \xB7 \u5F53\u524D\u533A\u95F4\u6CA1\u6709\u53EF\u9884\u89C8\u7684\u6D88\u606F\u3002";
          return;
        }
        const processBatch = getRunner();
        const rows = [];
        previewStatus.textContent = "\u6B63\u5728\u8131\u6C34 " + range.start + "\u2013" + range.end + " \u697C\u2026";
        for (let offset = 0; offset < entries.length && validPreview(token); ) {
          const batch = [];
          let bytes = 0;
          while (offset < entries.length && batch.length < 10 && bytes < 25e4) {
            const item = entries[offset++];
            batch.push(item);
            bytes += item.raw.length;
          }
          rows.push(...await processBatch({ kind: "page", entries: batch }));
          if (!validPreview(token)) return;
          previewStatus.textContent = "\u6B63\u5728\u8131\u6C34 " + range.start + "\u2013" + range.end + " \u697C \xB7 " + rows.length + " / " + entries.length;
          await pause();
        }
        if (!validPreview(token)) return;
        renderPreview(rows, token, current, range);
      } catch (error) {
        if (validPreview(token)) previewStatus.textContent = error.message || "\u697C\u5C42\u9884\u89C8\u5931\u8D25\u3002";
      }
    }
    function switchTab(next) {
      if (signal.aborted || next === activeTab || jumping) return;
      if (next === "preview") {
        searchInterrupted = searchRunning || timer !== 0;
        revision++;
        win.clearTimeout(timer);
        timer = 0;
        searchRunning = false;
        activeTab = "preview";
        updateTabs();
        void loadPreviewPage();
        return;
      }
      previewRevision++;
      previewResults.replaceChildren();
      previewSnapshot = null;
      previewRange.replaceChildren();
      previewRange.disabled = true;
      previewPrevious.disabled = true;
      previewNext.disabled = true;
      previewReload.disabled = true;
      previewStatus.textContent = "\u5207\u56DE\u641C\u7D22\u540E\uFF0C\u697C\u5C42\u9884\u89C8 DOM \u4E0E\u7F13\u5B58\u4F1A\u91CA\u653E\u3002";
      clearPageCache();
      activeTab = "search";
      updateTabs();
      if (searchInterrupted && input.value.trim()) {
        searchInterrupted = false;
        void search();
      } else if (snapshot) render();
    }
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!composing) void search();
    }, opts);
    input.addEventListener("compositionstart", () => {
      composing = true;
      clearResults("\u6B63\u5728\u8F93\u5165\u2026");
    }, opts);
    input.addEventListener("compositionend", () => {
      composing = false;
      queueSearch();
    }, opts);
    input.addEventListener("input", queueSearch, opts);
    tabs.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      switchTab(event.key === "Home" || event.key === "ArrowLeft" ? "search" : "preview");
      (activeTab === "search" ? searchTab : previewTab).focus();
    }, opts);
    try {
      context.subscribeLifecycle((event) => {
        if (event.chatKey !== expectedChatKey || event.type === "chat-changed" || event.type === "chat-root-changed" || event.type === "chat-loaded" && !jumping) close();
      });
      const invalidate = () => {
        clearResults("\u804A\u5929\u5185\u5BB9\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u641C\u7D22\u3002");
        previewRevision++;
        previewSnapshot = null;
        previewResults.replaceChildren();
        previewRange.replaceChildren();
        previewRange.disabled = true;
        previewPrevious.disabled = true;
        previewNext.disabled = true;
        previewReload.disabled = false;
        previewStatus.textContent = "\u804A\u5929\u5185\u5BB9\u5DF2\u53D8\u5316\uFF0C\u8BF7\u70B9\u51FB\u300C\u91CD\u65B0\u8BFB\u53D6\u300D\u5237\u65B0\u697C\u5C42\u9884\u89C8\u3002";
        clearPageCache();
      };
      for (const key of ["MESSAGE_SENT", "MESSAGE_RECEIVED", "MESSAGE_UPDATED", "MESSAGE_SWIPED", "MESSAGE_DELETED", "MORE_MESSAGES_LOADED", "GENERATION_ENDED", "GENERATION_STOPPED"]) {
        if (hostAdapter.supportsEvent?.(key)) context.subscribeEvents([key], invalidate);
      }
      if (hostAdapter.supportsEvent?.("CHAT_DELETED")) context.subscribeEvents(["CHAT_DELETED"], close);
    } catch (error) {
      close();
      throw error;
    }
    updateTabs();
    return { close };
  }

  // runtime/core/chat-tools.js
  var STYLE_ID2 = "tle-v3-chat-tools-style";
  var BUTTON_ID = "tle-chat-tools-toggle";
  var PANEL_ID2 = "tle-chat-tools-panel";
  var RETURN_BUTTON_ID = "tle-chat-shortcut";
  var CHAT_SHORTCUT_DESTINATION_KEY = "tle.chatShortcutDestination";
  var SHORTCUTS_EVENT = "tle-session-shortcuts-config-change";
  var BEFORE_TOGGLE_EVENT = "tle-chat-tools-before-toggle";
  var NATIVE_DRAWER_SELECTOR = "#top-settings-holder > .drawer > .drawer-content.openDrawer:not([data-tle-quick-panel]), #left-nav-panel.openDrawer, #right-nav-panel.openDrawer, #tle-control-panel.openDrawer, #tle-organizer-panel.openDrawer, #completion_prompt_manager_popup.openDrawer";
  var MODAL_SELECTOR = 'dialog[open], .popup, .modal, .modal-overlay, .ui-dialog, .swal2-container, [role="dialog"], [aria-modal="true"]';
  var DEFAULT_PAGE_KEY = "tle.chatTools.defaultPage";
  var STYLE_TEXT = String.raw`
#${RETURN_BUTTON_ID} {
  position: fixed;
  inset: calc(env(safe-area-inset-top, 0px) + 4px) 8px auto auto;
  z-index: 10040;
  display: none;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background-color: var(--SmartThemeBlurTintColor, #282027);
  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1);
  box-shadow: 0 0 2px rgba(0 0 0 / 22%);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
body[data-tle-nav] #${RETURN_BUTTON_ID}:not([hidden]) { display: grid; }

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
  background-color: var(--SmartThemeBlurTintColor, #282027);
  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1);
  box-shadow: 0 0 2px rgba(0 0 0 / 22%);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  transition: color .16s ease, background-color .16s ease, transform .16s ease;
}
#${BUTTON_ID}:not([hidden]) { display: grid; }
/* Keep both floating boxes laid out during external fullscreen only. The
   regular hidden rules still own disabled, drawer and no-chat states. */
body[data-tle-external-surface] #tle-mobile-hamburger.tle-v3-floating-hamburger:not([hidden]),
body[data-tle-external-surface] #${BUTTON_ID}[data-tle-chat-tools-visibility-reason="external-surface"] {
  display: grid !important;
  visibility: hidden !important;
  pointer-events: none !important;
  opacity: 0 !important;
  transition: none !important;
}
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
  z-index: 10043 !important;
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
#${PANEL_ID2}[data-page="recent"],
#${PANEL_ID2}[data-page="plans"],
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
#${PANEL_ID2} .tle-chat-tools-header-actions {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  min-width: 0;
}
#${PANEL_ID2} .tle-chat-tools-header-actions[hidden] { display: none !important; }
#${PANEL_ID2} .tle-chat-quick-action {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  padding: 5px 7px;
  font-size: 12px;
  line-height: 1.2;
  white-space: nowrap;
}
#${PANEL_ID2} .tle-chat-tools-header > [data-chat-tools-close] { flex: 0 0 auto; }
#${PANEL_ID2} .tle-chat-tools-tabs {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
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
#${PANEL_ID2} [data-chat-tools-page="recent"] {
  flex: 1 1 auto;
  overflow: hidden;
}




#${PANEL_ID2} .tle-chat-tools-recent-toolbar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
#${PANEL_ID2} [data-chat-tools-recent-search] {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
#${PANEL_ID2} .tle-chat-tools-recent-count {
  flex: 0 0 auto;
  white-space: nowrap;
}
#${PANEL_ID2} .welcomePanel { padding: 0; }
#${PANEL_ID2} .tle-chat-tools-recent-root {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
#${PANEL_ID2} .tle-chat-tools-recent-root .welcomeRecent {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
}
#${PANEL_ID2} .tle-chat-tools-recent-root .recentChatList {
  min-width: 0;
}
@media (max-width: 480px) {
  #${PANEL_ID2} {
    width: calc(100vw - 16px);
    max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 58px);
  }
  #${PANEL_ID2}[data-page="recent"],
  #${PANEL_ID2}[data-page="session.mask"] {
    height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 58px);
  }
  #${PANEL_ID2} .tle-chat-tools-header { gap: 5px; }
  #${PANEL_ID2} .tle-chat-tools-header-actions { gap: 3px; }
  #${PANEL_ID2} .tle-chat-quick-action { gap: 3px; padding: 5px; font-size: 11px; }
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
    const surfaceRoot = options.surfaceRoot || null;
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
    const returnButton = hostDocument2.createElement("button");
    returnButton.id = RETURN_BUTTON_ID;
    returnButton.type = "button";
    returnButton.hidden = true;
    returnButton.title = "\u8FD4\u56DE\u804A\u5929\u754C\u9762";
    returnButton.setAttribute("aria-label", "\u8FD4\u56DE\u804A\u5929\u754C\u9762");
    returnButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18px" height="18px" aria-hidden="true" focusable="false"><path d="M7 3.5H17A4.8 4.8 0 0 1 21.8 8.3V13A4.8 4.8 0 0 1 17 17.8H11.8L6.8 21V17.8A4.8 4.8 0 0 1 2.2 13V8.3A4.8 4.8 0 0 1 7 3.5Z" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/></svg>';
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
      <div class="tle-chat-tools-header-actions" data-chat-quick-actions hidden>
        <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="search" title="\u641C\u7D22\u5F53\u524D\u804A\u5929" aria-label="\u641C\u7D22\u5F53\u524D\u804A\u5929"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span>\u641C\u7D22</span></button>
        <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="new" title="\u65B0\u5EFA\u804A\u5929" aria-label="\u65B0\u5EFA\u804A\u5929"><i class="fa-solid fa-comments" aria-hidden="true"></i><span>\u65B0\u5EFA</span></button>
        <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="close" title="\u5173\u95ED\u5F53\u524D\u804A\u5929" aria-label="\u5173\u95ED\u5F53\u524D\u804A\u5929"><i class="fa-solid fa-times" aria-hidden="true"></i><span>\u5173\u95ED</span></button>
        <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="files" title="\u7BA1\u7406\u804A\u5929\u6587\u4EF6" aria-label="\u7BA1\u7406\u804A\u5929\u6587\u4EF6"><i class="fa-solid fa-address-book" aria-hidden="true"></i><span>\u6587\u4EF6</span></button>
      </div>
      <button type="button" class="menu_button menu_button_icon" data-chat-tools-close aria-label="\u5173\u95ED\u4F1A\u8BDD\u4FA0">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <nav class="tle-chat-tools-tabs" aria-label="\u4F1A\u8BDD\u4FA0\u9875\u9762"></nav>
    <section class="tle-chat-tools-page" data-chat-tools-page="recent" hidden>
      <div class="tle-chat-tools-recent-toolbar">
        <input type="search" class="tle-search-field text_pole" data-chat-tools-recent-search placeholder="\u641C\u7D22\u89D2\u8272\u540D\u3001\u804A\u5929\u540D\u79F0\u6216\u6D88\u606F" autocomplete="off" spellcheck="false" aria-label="\u641C\u7D22\u6700\u8FD1\u804A\u5929">
        <button type="button" class="menu_button" data-chat-tools-current-filter aria-pressed="false">\u5F53\u524D\u89D2\u8272</button>
        <button type="button" class="menu_button menu_button_icon" data-chat-tools-recent-refresh title="\u5237\u65B0\u6700\u8FD1\u804A\u5929" aria-label="\u5237\u65B0\u6700\u8FD1\u804A\u5929">
          <i class="fa-solid fa-rotate" aria-hidden="true"></i>
        </button>
        <small class="tle-chat-tools-recent-count" data-tle-recent-count>\u2014</small>
      </div>
      <div class="welcomePanel tle-chat-tools-recent-root">
        <div class="welcomeRecent">
          <div class="recentChatList" data-tle-recent-chat-list>
            <div class="noRecentChat">\u5207\u6362\u5230\u6B64\u9875\u9762\u540E\u8BFB\u53D6\u6700\u8FD1\u804A\u5929</div>
          </div>
        </div>
      </div>
    </section>
  `;
    function readStoredBoolean(key, fallback) {
      try {
        const value = hostWindow2.localStorage.getItem(key);
        return value === null ? fallback : value === "true";
      } catch {
        return fallback;
      }
    }
    function writeStoredBoolean(key, value) {
      try {
        hostWindow2.localStorage.setItem(key, String(Boolean(value)));
      } catch {
      }
    }
    let enabled = readStoredBoolean("tle.chatTools.enabled", true);
    let quickActionsEnabled = readStoredBoolean("tle.chatQuickActions.enabled", true);
    const quickActions = panel.querySelector("[data-chat-quick-actions]");
    if (quickActions) quickActions.hidden = !quickActionsEnabled;
    const recent = {
      list: panel.querySelector("[data-tle-recent-chat-list]"),
      search: panel.querySelector("[data-chat-tools-recent-search]"),
      refreshButton: panel.querySelector("[data-chat-tools-recent-refresh]"),
      filterButton: panel.querySelector("[data-chat-tools-current-filter]"),
      count: panel.querySelector("[data-tle-recent-count]"),
      items: [],
      onlyCurrent: false,
      requestId: 0,
      loading: false
    };
    let destroyed = false;
    let searchSession = null;
    function closeSearch() {
      searchSession?.close();
      searchSession = null;
    }
    let activePage = "";
    let activeChatKey = "";
    let refreshFrame = 0;
    let refreshTimer = 0;
    let unsubscribePages = null;
    let unsubscribeChat = null;
    let pageUI = null;
    let overlayObserver = null;
    let surfaceObserver = null;
    let activeExternalSurfaceMutationTargets = /* @__PURE__ */ new WeakSet();
    let ownsExternalSurfaceAttribute = false;
    let ownsBlockingSurfaceAttribute = false;
    let lastVisibilityState = Object.freeze({
      visibilityReason: "not-refreshed",
      contextAvailable: false,
      visiblePageCount: 0,
      blockingSurface: false,
      blockingReasons: Object.freeze([]),
      activeSurfaceOwner: null,
      externalSurface: false,
      nativeDrawer: false,
      modal: false,
      tleOverlay: false,
      tleV3Overlay: false
    });
    function getSnapshot() {
      try {
        if (typeof chatContext.getIdentity === "function") return chatContext.getIdentity() || null;
        return chatContext.getActive() || null;
      } catch {
        return null;
      }
    }
    function getRegisteredPages() {
      try {
        return sessionPages.list().map((page) => Object.freeze({
          id: String(page.id || ""),
          label: String(page.label || page.id || ""),
          visible: page.visible !== false
        })).filter((page) => page.id);
      } catch {
        return [];
      }
    }
    function getVisiblePages() {
      return getRegisteredPages().filter((page) => page.visible);
    }
    function getStoredDefaultPage() {
      try {
        return String(hostWindow2.localStorage.getItem(DEFAULT_PAGE_KEY) || "recent");
      } catch {
        return "recent";
      }
    }
    function setDefaultPage(value) {
      if (destroyed || signal.aborted) return false;
      const id = String(value || "").trim();
      if (!id || !getVisiblePages().some((page) => page.id === id)) return false;
      try {
        hostWindow2.localStorage.setItem(DEFAULT_PAGE_KEY, id);
        return id;
      } catch {
        return false;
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
    function createRecentNode(tag, className = "", text = "") {
      const node = hostDocument2.createElement(tag);
      if (className) node.className = className;
      if (text !== void 0 && text !== null) node.textContent = String(text);
      return node;
    }
    function createRecentChatAvatar(item, context) {
      const group = item.group_data;
      if (group) {
        const groupRow = [...hostDocument2.querySelectorAll(".group_select[data-grid]")].find((node) => node.getAttribute("data-grid") === String(group.id));
        const nativeAvatar = groupRow?.querySelector(".avatar, .missing-avatar");
        if (nativeAvatar) return nativeAvatar.cloneNode(true);
        const customAvatar = typeof group.avatar_url === "string" && (group.avatar_url.startsWith("data:") || group.avatar_url.startsWith("user") || group.avatar_url.startsWith("/user")) ? group.avatar_url : "";
        if (customAvatar) {
          const avatar2 = createRecentNode("div", "avatar");
          avatar2.title = "[Group] " + group.name;
          const image3 = createRecentNode("img");
          image3.src = customAvatar;
          image3.alt = group.name || "";
          avatar2.appendChild(image3);
          return avatar2;
        }
        const memberUrls = (Array.isArray(group.members) ? group.members : []).map((member) => context.characters?.find((character) => character.avatar === member)).filter((character) => character && character.avatar && character.avatar !== "none").slice(0, 4).map((character) => hostAdapter?.getThumbnailUrl?.("avatar", character.avatar, context) || context.getThumbnailUrl?.("avatar", character.avatar) || "");
        const collageTemplate = memberUrls.length ? hostDocument2.querySelector("#group_avatars_template .collage_" + memberUrls.length) : null;
        if (collageTemplate) {
          const avatar2 = collageTemplate.cloneNode(true);
          avatar2.title = "[Group] " + group.name;
          memberUrls.forEach((url, index) => {
            const image3 = avatar2.querySelector(".img_" + (index + 1));
            if (image3) image3.src = url;
          });
          return avatar2;
        }
        if (!memberUrls.length) {
          const missing = createRecentNode("div", "missing-avatar fa-solid fa-user-slash");
          missing.title = "[Group] " + group.name;
          return missing;
        }
        const fallback = createRecentNode("div", "avatar");
        fallback.title = "[Group] " + group.name;
        const image2 = createRecentNode("img");
        image2.src = memberUrls[0];
        image2.alt = group.name || "";
        fallback.appendChild(image2);
        return fallback;
      }
      const avatar = createRecentNode("div", "avatar");
      avatar.title = "[Character] " + item.char_name + "\nFile: " + item.avatar;
      const image = createRecentNode("img");
      image.alt = item.char_name || "";
      const source = item.character_data?.avatar;
      if (source && source !== "none") {
        image.src = hostAdapter?.getThumbnailUrl?.("avatar", source, context) || context.getThumbnailUrl?.("avatar", source) || "";
      }
      avatar.appendChild(image);
      return avatar;
    }
    function createRecentChatRow(item, context, currentIdentity) {
      const row = createRecentNode("div", "recentChat" + (item.is_group ? " group" : ""));
      row.dataset.recentChatItem = "";
      row.dataset.tleRecentChatItem = "";
      row.dataset.file = item.chat_name;
      row.dataset.avatar = item.avatar;
      row.dataset.group = item.group;
      row.setAttribute("role", "button");
      row.tabIndex = 0;
      const isCurrent = item.chat_name === currentIdentity.chatId && (item.is_group ? item.group === currentIdentity.groupId : !currentIdentity.groupId && item.avatar === currentIdentity.avatar);
      row.dataset.current = String(isCurrent);
      row.title = isCurrent ? "\u5F53\u524D\u804A\u5929" : "\u70B9\u51FB\u5207\u6362\u5230\u6B64\u804A\u5929";
      row.setAttribute("aria-label", (isCurrent ? "\u5F53\u524D\u804A\u5929\uFF1A" : "\u6253\u5F00\u804A\u5929\uFF1A") + item.char_name + " - " + item.chat_name);
      row.dataset.searchText = [item.char_name, item.chat_name, item.mes, item.file_name].join(" ").toLocaleLowerCase();
      if (item.pinned) {
        const pinned = createRecentNode("div", "recentChatPinned");
        const icon = createRecentNode("i", "fa-solid fa-thumbtack fa-fw fa-xs");
        icon.title = "\u5DF2\u7F6E\u9876";
        pinned.appendChild(icon);
        row.appendChild(pinned);
      }
      row.appendChild(createRecentChatAvatar(item, context));
      const info = createRecentNode("div", "recentChatInfo");
      const nameLine = createRecentNode("div", "chatNameContainer");
      const name = createRecentNode("div", "chatName");
      name.title = item.file_name;
      const characterName = createRecentNode("strong", "characterName", item.char_name);
      const separator = createRecentNode("span", "", "\u2013");
      const chatName = createRecentNode("span", "", item.chat_name);
      name.append(characterName, separator, chatName);
      const date = createRecentNode("small", "chatDate", isCurrent ? "\u5F53\u524D" : item.date_short);
      date.title = isCurrent ? "\u5F53\u524D\u804A\u5929" : item.date_long;
      nameLine.append(name, date);
      const messageLine = createRecentNode("div", "chatMessageContainer");
      const preview = createRecentNode("div", "chatMessage", item.mes || "\uFF08\u6682\u65E0\u6D88\u606F\u9884\u89C8\uFF09");
      preview.title = item.mes || "";
      const stats = createRecentNode("div", "chatStats");
      const counter = createRecentNode("div", "counterBlock");
      counter.appendChild(createRecentNode("i", "fa-solid fa-comment fa-xs"));
      counter.appendChild(createRecentNode("small", "", String(item.chat_items)));
      stats.append(counter, createRecentNode("small", "fileSize", item.file_size));
      messageLine.append(preview, stats);
      info.append(nameLine, messageLine);
      row.appendChild(info);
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
        row.classList.toggle("hidden", !matches);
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
        empty2.className = "noRecentChat";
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
      empty.className = "noRecentChat";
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
      const initialContext = hostAdapter.getContext?.();
      if (!initialContext) {
        notify("error", "\u65E0\u6CD5\u8BFB\u53D6\u9152\u9986\u4E0A\u4E0B\u6587\u3002");
        return;
      }
      const currentId = typeof initialContext.getCurrentChatId === "function" ? initialContext.getCurrentChatId() : initialContext.chatId;
      const currentCharacter = initialContext.characters?.[Number(initialContext.characterId)];
      const alreadyCurrent = String(currentId || "") === fileName && (groupId ? String(initialContext.groupId || "") === groupId : !initialContext.groupId && currentCharacter?.avatar === avatarId);
      if (alreadyCurrent) {
        notify("info", "\u5F53\u524D\u5DF2\u7ECF\u662F\u8FD9\u4E2A\u804A\u5929\u3002");
        return;
      }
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
        scheduleRefresh();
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
        loading.className = "noRecentChat";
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
          message.className = "noRecentChat";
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
      const preferred = getStoredDefaultPage();
      return pages.find((page) => page.id === preferred)?.id || pages.find((page) => page.id === "recent")?.id || pages.find((page) => page.id === "session.floor")?.id || pages[0]?.id || "";
    }
    function getActiveSurfaceOwner() {
      try {
        return String(options.getActiveSurfaceOwner?.() || "");
      } catch {
        return "";
      }
    }
    const TLE_OWNED_OVERLAY_SELECTOR = [
      '[data-tle-runtime-root="3"]',
      "#tle-chat-tools-toggle",
      "#tle-chat-tools-return",
      "#tle-chat-tools-panel",
      "#tle-chat-shortcut",
      "#tle-nav-entry",
      "#tle-organizer-entry",
      "#tle-organizer-panel",
      "#tle-workspace-header",
      "#tle-mobile-hamburger",
      "#tle-navigation-dock-toggle",
      "#tle-diagnostic-float",
      "#tle-debugger-restore",
      "#tle-scroll-bottom",
      "#tle-global-search-panel",
      "#tle-mobile-debugger",
      "#tle-quick-picker",
      "#tle-sidebar-info"
    ].join(",");
    function isTleOwnedOverlayElement(element) {
      return Boolean(
        element?.matches?.(TLE_OWNED_OVERLAY_SELECTOR) || element?.closest?.(TLE_OWNED_OVERLAY_SELECTOR)
      );
    }
    function isActuallyVisible(element, elementStyle = null, elementRect = null) {
      if (!element || element.hidden) return false;
      const initialStyle = elementStyle || hostWindow2.getComputedStyle(element);
      if (initialStyle.visibility !== "visible") return false;
      let node = element;
      while (node && node !== hostDocument2) {
        const style2 = node === element ? initialStyle : hostWindow2.getComputedStyle(node);
        if (style2.display === "none" || style2.opacity !== "" && Number(style2.opacity) === 0) return false;
        node = node.parentElement;
      }
      const rect = elementRect || element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }
    function isHostChatSurfaceElement(element) {
      return Boolean(element?.matches?.("#sheld, #chat, #form_sheld, #top-bar"));
    }
    function isViewportCoveringFixedSurface(element, viewportWidth, viewportHeight) {
      if (!element || element.id === "bg1" || element.closest?.("#bg1") || element.matches?.(NATIVE_DRAWER_SELECTOR) || isHostChatSurfaceElement(element) || isTleOwnedOverlayElement(element)) return false;
      const style2 = hostWindow2.getComputedStyle(element);
      if (style2.position !== "fixed" || style2.display === "none" || style2.visibility === "hidden" || Number(style2.opacity || 1) <= 0.01) return false;
      const rect = element.getBoundingClientRect();
      const horizontalTolerance = Math.max(8, viewportWidth * 0.08);
      const verticalTolerance = Math.max(8, viewportHeight * 0.08);
      return rect.width >= viewportWidth * 0.84 && rect.height >= viewportHeight * 0.84 && rect.left <= horizontalTolerance && rect.top <= verticalTolerance && rect.right >= viewportWidth - horizontalTolerance && rect.bottom >= viewportHeight - verticalTolerance && isActuallyVisible(element, style2, rect);
    }
    function findExternalFullscreenSurface(element, viewportWidth, viewportHeight) {
      let node = element;
      while (node && node !== hostDocument2.body && node !== hostDocument2.documentElement) {
        if (isViewportCoveringFixedSurface(node, viewportWidth, viewportHeight)) return node;
        node = node.parentElement;
      }
      return null;
    }
    function isExternalFullscreenSurface(element, viewportWidth, viewportHeight) {
      return Boolean(findExternalFullscreenSurface(element, viewportWidth, viewportHeight));
    }
    function findExternalFullscreenSurfaceInShadowTree(shadowRoot, viewportWidth, viewportHeight) {
      if (!shadowRoot?.querySelectorAll) return null;
      const pendingRoots = [shadowRoot];
      while (pendingRoots.length) {
        const root = pendingRoots.pop();
        for (const candidate of root.querySelectorAll("*")) {
          if (candidate.shadowRoot) pendingRoots.push(candidate.shadowRoot);
          if (isViewportCoveringFixedSurface(candidate, viewportWidth, viewportHeight)) return candidate;
        }
      }
      return null;
    }
    function rememberExternalSurfaceMutationPath(element) {
      let node = element;
      const visited = /* @__PURE__ */ new Set();
      while (node && node !== hostDocument2.body && node !== hostDocument2.documentElement) {
        if (visited.has(node)) break;
        visited.add(node);
        activeExternalSurfaceMutationTargets.add(node);
        if (node.parentElement) {
          node = node.parentElement;
          continue;
        }
        const root = node.getRootNode?.();
        if (root?.host) {
          activeExternalSurfaceMutationTargets.add(root);
          if (!shellRoots.has(root) || node.parentNode !== root) observeHitShadowRoot(root);
          node = root.host;
          continue;
        }
        break;
      }
    }
    let detectedExternalSurface = null;
    function hasExternalFullscreenSurfaceAtChatToolsButton() {
      detectedExternalSurface = null;
      activeExternalSurfaceMutationTargets = /* @__PURE__ */ new WeakSet();
      if (!button?.isConnected) return false;
      const viewportWidth = hostDocument2.documentElement.clientWidth || hostWindow2.innerWidth;
      const viewportHeight = hostDocument2.documentElement.clientHeight || hostWindow2.innerHeight;
      if (!viewportWidth || !viewportHeight) return false;
      const buttonStyle = hostWindow2.getComputedStyle(button);
      const readPx = (value, fallback) => {
        const parsed = Number.parseFloat(value);
        return Number.isFinite(parsed) ? parsed : fallback;
      };
      const width = readPx(buttonStyle.width, 36);
      const height = readPx(buttonStyle.height, 36);
      const right = readPx(buttonStyle.right, 8);
      const top = readPx(buttonStyle.top, 4);
      const x = Math.min(viewportWidth - 1, Math.max(0, viewportWidth - right - width / 2));
      const y = Math.min(viewportHeight - 1, Math.max(0, top + height / 2));
      const temporarilyDisabled = [
        button,
        returnButton,
        panel,
        hostDocument2.getElementById("tle-chat-shortcut")
      ].filter((element) => element?.isConnected);
      const inspectHit = (hit) => {
        if (!hit) return false;
        const shadowHit = hit.shadowRoot?.elementFromPoint?.(x, y);
        const surface = shadowHit && shadowHit !== hit && findExternalFullscreenSurface(shadowHit, viewportWidth, viewportHeight) || findExternalFullscreenSurface(hit, viewportWidth, viewportHeight) || findExternalFullscreenSurfaceInShadowTree(hit.shadowRoot, viewportWidth, viewportHeight);
        if (!surface) return false;
        detectedExternalSurface = surface;
        rememberExternalSurfaceMutationPath(surface);
        return true;
      };
      if (typeof hostDocument2.elementsFromPoint === "function") {
        try {
          const hits = hostDocument2.elementsFromPoint(x, y);
          for (const hit of hits) {
            if (temporarilyDisabled.some((control) => control === hit || control.contains(hit))) continue;
            return inspectHit(hit);
          }
          return false;
        } catch {
        }
      }
      const previousPointerEvents = temporarilyDisabled.map((element) => ({
        element,
        value: element.style.getPropertyValue("pointer-events"),
        priority: element.style.getPropertyPriority("pointer-events")
      }));
      try {
        for (const element of temporarilyDisabled) {
          element.style.setProperty("pointer-events", "none", "important");
        }
        return inspectHit(hostDocument2.elementFromPoint(x, y));
      } catch {
        return false;
      } finally {
        for (const previous of previousPointerEvents) {
          if (previous.value) {
            previous.element.style.setProperty("pointer-events", previous.value, previous.priority);
          } else {
            previous.element.style.removeProperty("pointer-events");
          }
        }
      }
    }
    function syncExternalSurfaceAttribute() {
      const body = hostDocument2.body;
      if (!body) return false;
      const detected = hasExternalFullscreenSurfaceAtChatToolsButton();
      if (body.hasAttribute("data-tle-external-surface") !== detected) {
        body.toggleAttribute("data-tle-external-surface", detected);
      }
      ownsExternalSurfaceAttribute = detected;
      return detected;
    }
    function getBlockingSurfaceState() {
      syncExternalSurfaceAttribute();
      const body = hostDocument2.body;
      const tleOverlay = body?.dataset?.tleOverlay === "open";
      const tleV3Overlay = body?.dataset?.tleV3Overlay === "open";
      const externalSurface = body?.hasAttribute("data-tle-external-surface") === true;
      const activeSurfaceOwner = getActiveSurfaceOwner();
      const nativeDrawer = hasOpenNativeDrawer();
      const modal = hasOpenModal();
      const reasons = [];
      if (externalSurface) reasons.push("external-surface");
      if (modal) reasons.push("modal");
      if (nativeDrawer) reasons.push("native-drawer");
      if (activeSurfaceOwner) reasons.push("surface-owner:" + activeSurfaceOwner);
      return Object.freeze({
        blocking: reasons.length > 0,
        reason: reasons[0] || "",
        reasons: Object.freeze(reasons),
        activeSurfaceOwner: activeSurfaceOwner || null,
        externalSurface,
        nativeDrawer,
        modal,
        tleOverlay,
        tleV3Overlay
      });
    }
    function isBlockingSurface() {
      return getBlockingSurfaceState().blocking;
    }
    function isVisibleOverlay(element) {
      if (!element?.isConnected || element.hidden) return false;
      let style2 = null;
      try {
        style2 = hostWindow2.getComputedStyle(element);
      } catch {
      }
      return !style2 || style2.display !== "none" && style2.visibility !== "hidden" && style2.contentVisibility !== "hidden";
    }
    function hasOpenNativeDrawer() {
      for (const element of hostDocument2.querySelectorAll(NATIVE_DRAWER_SELECTOR)) {
        if (!element.closest?.("#" + PANEL_ID2) && isVisibleOverlay(element)) return true;
      }
      return false;
    }
    function hasOpenModal() {
      for (const element of hostDocument2.querySelectorAll(MODAL_SELECTOR)) {
        if (element.closest?.("#" + PANEL_ID2) || element.closest?.("#tle-mobile-debugger") || element.matches?.(NATIVE_DRAWER_SELECTOR)) continue;
        try {
          if (isActuallyVisible(element)) return true;
        } catch {
        }
      }
      return false;
    }
    function readChatShortcutDestination() {
      try {
        return hostWindow2.localStorage.getItem(CHAT_SHORTCUT_DESTINATION_KEY) === "welcome" ? "welcome" : "chat";
      } catch {
        return "chat";
      }
    }
    let chatShortcutDestination = readChatShortcutDestination();
    function setChatShortcutDestination(value) {
      if (destroyed || signal.aborted) return false;
      chatShortcutDestination = value === "welcome" ? "welcome" : "chat";
      try {
        hostWindow2.localStorage.setItem(CHAT_SHORTCUT_DESTINATION_KEY, chatShortcutDestination);
      } catch {
      }
      return chatShortcutDestination;
    }
    function closePromptEditorSafely(element) {
      if (!element?.isConnected) return;
      const closeControl = element.querySelector(
        '.fa-xmark.interactable, .fa-times.interactable, [aria-label="\u5173\u95ED"], [title="\u5173\u95ED"], [aria-label="Close"], [title="Close"]'
      );
      closeControl?.click();
    }
    function closeNativeDrawers() {
      const openContents = [...hostDocument2.querySelectorAll(
        "#top-settings-holder > .drawer > .drawer-content.openDrawer, #left-nav-panel.openDrawer, #right-nav-panel.openDrawer"
      )];
      for (const content of openContents) {
        const drawer = content.closest(".drawer");
        const toggle2 = drawer?.querySelector(":scope > .drawer-toggle .drawer-icon") || drawer?.querySelector(":scope > .drawer-toggle");
        if (toggle2) toggle2.click();
      }
    }
    function returnToChat() {
      if (destroyed || signal.aborted) return false;
      close(false);
      try {
        options.closeOwnedSurfaces?.();
      } catch (error) {
        report(onError, error, { type: "chat-shortcut-close-surfaces" });
      }
      closeNativeDrawers();
      closePromptEditorSafely(hostDocument2.getElementById("completion_prompt_manager_popup"));
      try {
        hostDocument2.dispatchEvent(new hostWindow2.KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          bubbles: true,
          cancelable: true
        }));
      } catch {
      }
      const finish = () => {
        if (destroyed || signal.aborted) return;
        try {
          options.closeNavigationOverlay?.();
        } catch (error) {
          report(onError, error, { type: "chat-shortcut-close-navigation" });
        }
        if (chatShortcutDestination === "welcome") {
          const snapshot = getSnapshot();
          if (!snapshot?.chatKey) {
            notify("warning", "\u5F53\u524D\u6CA1\u6709\u53EF\u5173\u95ED\u7684\u89D2\u8272\u6216\u7FA4\u804A\u3002");
          } else if (typeof hostAdapter?.executeSlashCommand === "function") {
            Promise.resolve(hostAdapter.executeSlashCommand("/closechat", snapshot.chatKey, { signal })).then(scheduleRefresh).catch((error) => notify("error", error?.message || "\u65E0\u6CD5\u8FD4\u56DE\u6B22\u8FCE\u754C\u9762\u3002"));
          } else {
            const candidates = [...hostDocument2.querySelectorAll('#options [id="option_close_chat"]')];
            const target = candidates.find((element) => !element.classList.contains("displayNone")) || candidates[candidates.length - 1];
            if (target) target.click();
            else notify("error", "\u5F53\u524D\u9152\u9986\u6CA1\u6709\u53EF\u7528\u7684\u539F\u751F\u5173\u95ED\u804A\u5929\u5165\u53E3\u3002");
          }
        }
        hostDocument2.getElementById("send_textarea")?.blur();
        scheduleRefresh();
      };
      if (typeof hostWindow2.requestAnimationFrame === "function") hostWindow2.requestAnimationFrame(finish);
      else hostWindow2.setTimeout(finish, 16);
      return true;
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
    function setEnabled(next) {
      if (destroyed) return false;
      enabled = Boolean(next);
      writeStoredBoolean("tle.chatTools.enabled", enabled);
      if (!enabled) {
        closeSearch();
        close(false);
      }
      refreshNow();
      return enabled;
    }
    function setQuickActionsEnabled(next) {
      if (destroyed) return false;
      quickActionsEnabled = Boolean(next);
      if (!quickActionsEnabled) closeSearch();
      writeStoredBoolean("tle.chatQuickActions.enabled", quickActionsEnabled);
      if (quickActions) quickActions.hidden = !quickActionsEnabled;
      return quickActionsEnabled;
    }
    function getNativeChatMenuActionElement(id) {
      const candidates = [...hostDocument2.querySelectorAll('#options [id="' + id + '"]')];
      if (!candidates.length) return null;
      return candidates.find((element) => !element.classList.contains("displayNone")) || (id === "option_close_chat" ? candidates[candidates.length - 1] : candidates[0]);
    }
    function runChatQuickAction(actionId) {
      if (!enabled || !quickActionsEnabled) return;
      const snapshot = getSnapshot();
      if (!snapshot?.chatKey) {
        notify("error", "\u8BF7\u5148\u8FDB\u5165\u4E00\u4E2A\u89D2\u8272\u6216\u7FA4\u804A\u3002");
        return;
      }
      if (actionId === "search") {
        if (typeof options.getQuickUI !== "function") {
          notify("error", "\u804A\u5929\u641C\u7D22\u5F39\u7A97\u670D\u52A1\u4E0D\u53EF\u7528\u3002");
          return;
        }
        closeSearch();
        close(false);
        try {
          searchSession = openCurrentChatSearch({
            hostWindow: hostWindow2,
            hostDocument: hostDocument2,
            hostAdapter,
            chatContextService,
            quickUIService: options.getQuickUI(),
            expectedChatKey: snapshot.chatKey,
            onClose: () => {
              searchSession = null;
              scheduleRefresh();
            }
          });
        } catch (error) {
          notify("error", error?.message || "\u65E0\u6CD5\u6253\u5F00\u804A\u5929\u641C\u7D22\u3002");
        }
        return;
      }
      const nativeIds = { new: "option_start_new_chat", close: "option_close_chat", files: "option_select_chat" };
      const nativeId = nativeIds[actionId];
      if (!nativeId) return;
      const target = getNativeChatMenuActionElement(nativeId);
      if (!target) {
        notify("error", "\u5F53\u524D\u9152\u9986\u672A\u627E\u5230\u5BF9\u5E94\u7684\u539F\u751F\u804A\u5929\u64CD\u4F5C\u5165\u53E3\u3002");
        return;
      }
      close(false);
      try {
        target.click();
        scheduleRefresh();
      } catch (error) {
        notify("error", error?.message || "\u65E0\u6CD5\u8C03\u7528\u9152\u9986\u539F\u751F\u804A\u5929\u64CD\u4F5C\u3002");
      }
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
      if (destroyed || signal.aborted || !enabled) return false;
      const snapshot = getSnapshot();
      if (!snapshot || isBlockingSurface()) return false;
      const page = getDefaultPage();
      if (!page) return false;
      activeChatKey = String(snapshot.chatKey || "");
      activePage = page;
      recent.onlyCurrent = false;
      if (recent.filterButton) {
        recent.filterButton.classList.remove("active");
        recent.filterButton.setAttribute("aria-pressed", "false");
      }
      if (!pageUI?.setActive(page)) return false;
      panel.hidden = false;
      if (activePage === "recent") void refreshRecentChats();
      button.setAttribute("aria-expanded", "true");
      button.setAttribute("aria-label", "\u5173\u95ED\u4F1A\u8BDD\u4FA0");
      button.title = "\u5173\u95ED\u4F1A\u8BDD\u4FA0";
      return true;
    }
    function toggle() {
      if (destroyed || signal.aborted || !enabled) return false;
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
      const visiblePages = getVisiblePages();
      const blockingState = getBlockingSurfaceState();
      trackExternalSurface(detectedExternalSurface);
      const available2 = Boolean(snapshot && visiblePages.length);
      const hidden = !enabled || !available2 || blockingState.blocking;
      const visibilityReason = !enabled ? "disabled" : !snapshot ? "no-chat-context" : !visiblePages.length ? "no-visible-pages" : blockingState.reason || "";
      lastVisibilityState = Object.freeze({
        visibilityReason: visibilityReason || "visible",
        contextAvailable: Boolean(snapshot),
        visiblePageCount: visiblePages.length,
        blockingSurface: blockingState.blocking,
        blockingReasons: blockingState.reasons,
        activeSurfaceOwner: blockingState.activeSurfaceOwner,
        externalSurface: blockingState.externalSurface,
        nativeDrawer: blockingState.nativeDrawer,
        modal: blockingState.modal,
        tleOverlay: blockingState.tleOverlay,
        tleV3Overlay: blockingState.tleV3Overlay
      });
      const body = hostDocument2.body;
      if (body && body.hasAttribute("data-tle-chat-tools-blocked") !== blockingState.blocking) {
        body.toggleAttribute("data-tle-chat-tools-blocked", blockingState.blocking);
        ownsBlockingSurfaceAttribute = true;
      }
      button.dataset.tleChatToolsBlocked = String(blockingState.blocking);
      const ownedDrawer = ["engine-hub", "organizer"].includes(blockingState.activeSurfaceOwner);
      const showReturn = !blockingState.externalSurface && !blockingState.modal && (blockingState.nativeDrawer || ownedDrawer);
      if (returnButton.hidden === showReturn) returnButton.hidden = !showReturn;
      button.dataset.tleChatContextAvailable = String(Boolean(snapshot));
      button.dataset.tleChatToolsEnabled = String(enabled);
      button.dataset.tleChatToolsVisibilityReason = lastVisibilityState.visibilityReason;
      if (button.hidden !== hidden) button.hidden = hidden;
      if (!panel.hidden && (!snapshot || blockingState.blocking || activeChatKey && String(snapshot.chatKey || "") !== activeChatKey)) {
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
      const quickAction = event.target?.closest?.("[data-chat-quick-action]");
      if (quickAction) {
        event.preventDefault();
        event.stopPropagation();
        runChatQuickAction(quickAction.dataset.chatQuickAction);
        return;
      }
      if (event.target?.closest?.("[data-chat-tools-close]")) {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      }
    }
    function onReturnButtonClick(event) {
      event.preventDefault();
      event.stopPropagation();
      returnToChat();
    }
    function onOutsidePointerDown(event) {
      if (panel.hidden) return;
      const target = event.target;
      if (target?.closest?.("#" + PANEL_ID2 + ", #" + BUTTON_ID + ", #" + RETURN_BUTTON_ID)) return;
      close(false);
    }
    function onEscape(event) {
      if (event.key === "Escape" && !panel.hidden) close(true);
    }
    function onProtectedDrawerPress(event) {
      const target = event.target;
      if (!target?.closest) return;
      if (target.closest("#" + RETURN_BUTTON_ID + ", #" + BUTTON_ID + ", #" + PANEL_ID2 + ", .tle-session-shortcuts-rail, [data-tle-session-shortcut]")) {
        event.stopPropagation();
      }
    }
    function onChatLifecycle(event) {
      if (["chat-changed", "chat-loaded", "chat-root-changed"].includes(event?.type)) {
        const chatKey = event?.chatKey || "";
        if (!chatKey || activeChatKey && chatKey !== activeChatKey) close(false);
      }
      scheduleRefresh();
    }
    button.addEventListener("click", onButtonClick, { signal });
    returnButton.addEventListener("click", onReturnButtonClick, { signal });
    panel.addEventListener("click", onPanelClick, { signal });
    recent.search?.addEventListener("input", filterRecentChatRows, { signal });
    recent.refreshButton?.addEventListener("click", () => void refreshRecentChats(), { signal });
    recent.filterButton?.addEventListener("click", () => {
      recent.onlyCurrent = !recent.onlyCurrent;
      recent.filterButton?.classList.toggle("active", recent.onlyCurrent);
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
    const observeOverlayChanges = (records) => {
      if (records.some((record) => record.target === hostDocument2.body && record.type === "childList")) observeExternalRoots();
      const relevant = records.some((record) => {
        const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
        if (!target) return false;
        if (target === hostDocument2.body || externalRoots.has(target)) return true;
        if (target.matches?.(MODAL_SELECTOR) || target.closest?.(MODAL_SELECTOR)) return true;
        return Boolean(target.closest?.(
          "#top-settings-holder, #left-nav-panel, #right-nav-panel, #completion_prompt_manager_popup"
        ));
      });
      if (relevant) scheduleRefresh();
    };
    let externalObserver = null;
    let externalRoots = /* @__PURE__ */ new Set();
    let hitShadowRoots = /* @__PURE__ */ new WeakSet();
    let shellRoots = /* @__PURE__ */ new WeakSet();
    const externalMutationOptions = {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "inert", "open", "aria-hidden"]
    };
    function observeHitShadowRoot(root) {
      if (!externalObserver || hitShadowRoots.has(root)) return;
      externalObserver.observe(root, externalMutationOptions);
      hitShadowRoots.add(root);
    }
    function observeShadowShell(root) {
      if (!root || hitShadowRoots.has(root)) return;
      shellRoots.add(root);
      externalObserver.observe(root, { childList: true });
      for (const child of root.children) {
        if (child.matches("style, script, link")) continue;
        externalObserver.observe(child, {
          attributes: true,
          attributeFilter: externalMutationOptions.attributeFilter
        });
      }
    }
    function observeExternalRoots() {
      if (!externalObserver) return;
      const nextRoots = /* @__PURE__ */ new Set();
      for (const root of hostDocument2.body.children) {
        if (root.matches("#sheld, #chat, #form_sheld, #bg1, #top-bar, #top-settings-holder, style, script, link, [data-tle-runtime-root]") || isTleOwnedOverlayElement(root)) continue;
        nextRoots.add(root);
      }
      if (nextRoots.size === externalRoots.size && [...nextRoots].every((root) => externalRoots.has(root))) return;
      externalObserver.disconnect();
      const previousShadowRoots = hitShadowRoots;
      hitShadowRoots = /* @__PURE__ */ new WeakSet();
      shellRoots = /* @__PURE__ */ new WeakSet();
      externalRoots = nextRoots;
      for (const root of externalRoots) {
        externalObserver.observe(root, externalMutationOptions);
        if (previousShadowRoots.has(root.shadowRoot)) observeHitShadowRoot(root.shadowRoot);
        else if (root.shadowRoot && hostWindow2.getComputedStyle(root).position === "fixed") {
          observeShadowShell(root.shadowRoot);
        }
      }
    }
    function isWithinExternalRoot(target) {
      if (!target) return false;
      if (hitShadowRoots.has(target.getRootNode?.())) return true;
      for (const root of externalRoots) {
        if (root === target || root.contains?.(target)) return true;
      }
      return false;
    }
    function observeExternalMutations(records) {
      let shellChanged = false;
      for (const { target } of records) {
        if (target?.host) {
          observeShadowShell(target);
          shellChanged = true;
        } else if (target?.parentNode?.host) {
          shellChanged = true;
        }
      }
      if (shellChanged && trackedSurface && !destroyed && !signal.aborted) {
        hasExternalFullscreenSurfaceAtChatToolsButton();
        if (trackedSurface !== detectedExternalSurface) {
          refreshNow();
          return;
        }
      }
      let relevant = shellChanged;
      let needsSurfaceHitTest = false;
      for (const record of records) {
        const target = record.target?.nodeType === 1 ? record.target : record.target?.host || record.target?.parentElement;
        if (!target) continue;
        if (record.type === "attributes") {
          if (externalRoots.has(target) || activeExternalSurfaceMutationTargets.has(target) || target.matches?.(MODAL_SELECTOR) || target.closest?.(MODAL_SELECTOR)) {
            relevant = true;
            break;
          }
          if (isWithinExternalRoot(target)) needsSurfaceHitTest = true;
          continue;
        }
        if (activeExternalSurfaceMutationTargets.has(target)) {
          relevant = true;
          break;
        }
        for (const node of [...record.addedNodes || [], ...record.removedNodes || []]) {
          if (node?.nodeType !== 1) continue;
          if (node.matches?.(MODAL_SELECTOR) || node.querySelector?.(MODAL_SELECTOR)) {
            relevant = true;
            break;
          }
        }
        if (relevant) break;
        if (isWithinExternalRoot(target)) needsSurfaceHitTest = true;
      }
      if (!relevant && needsSurfaceHitTest) {
        relevant = hostDocument2.body?.hasAttribute("data-tle-external-surface") === true || hasExternalFullscreenSurfaceAtChatToolsButton();
      }
      if (relevant) scheduleRefresh();
    }
    let trackedSurface = null;
    let intersectionObserver = null;
    let sizeObserver = null;
    let exitTimer = 0;
    function trackExternalSurface(surface) {
      if (trackedSurface === surface) return;
      intersectionObserver?.disconnect();
      sizeObserver?.disconnect();
      if (exitTimer) hostWindow2.clearTimeout(exitTimer);
      exitTimer = 0;
      trackedSurface = surface;
      if (!surface) return;
      if (typeof hostWindow2.IntersectionObserver === "function") {
        intersectionObserver ??= new hostWindow2.IntersectionObserver(recheckExternalSurface, {
          threshold: [0, 0.9, 1]
        });
        intersectionObserver.observe(surface);
      }
      if (typeof hostWindow2.ResizeObserver === "function") {
        sizeObserver ??= new hostWindow2.ResizeObserver(recheckExternalSurface);
        sizeObserver.observe(surface);
      }
    }
    function recheckExternalSurface() {
      if (!trackedSurface || destroyed || signal.aborted) return;
      hasExternalFullscreenSurfaceAtChatToolsButton();
      if (detectedExternalSurface !== trackedSurface) scheduleRefresh();
    }
    function onExternalInteraction() {
      if (!trackedSurface) return;
      hostWindow2.queueMicrotask?.(recheckExternalSurface);
      if (exitTimer) hostWindow2.clearTimeout(exitTimer);
      exitTimer = hostWindow2.setTimeout(() => {
        exitTimer = 0;
        recheckExternalSurface();
      }, 450);
    }
    for (const type of ["pointerup", "click", "keyup", "pointercancel"]) {
      hostWindow2.addEventListener(type, onExternalInteraction, { capture: true, passive: true, signal });
    }
    for (const type of ["fullscreenchange", "webkitfullscreenchange", "visibilitychange"]) {
      hostDocument2.addEventListener(type, scheduleRefresh, { signal });
    }
    hostWindow2.addEventListener("pageshow", scheduleRefresh, { signal });
    function onExternalSurfaceMotionEnd(event) {
      if (!hostDocument2.body?.hasAttribute("data-tle-external-surface")) return;
      const target = event.target;
      if (activeExternalSurfaceMutationTargets.has(target) || isWithinExternalRoot(target)) {
        scheduleRefresh();
      }
    }
    const externalMotionEvents = ["transitionend", "transitioncancel", "animationend", "animationcancel"];
    for (const type of externalMotionEvents) {
      hostDocument2.addEventListener(type, onExternalSurfaceMotionEnd, true);
    }
    if (typeof hostWindow2.MutationObserver === "function" && hostDocument2.body) {
      overlayObserver = new hostWindow2.MutationObserver(observeOverlayChanges);
      overlayObserver.observe(hostDocument2.body, {
        childList: true,
        attributes: true,
        // External companions may signal minimize/close by toggling body-level
        // state while keeping their fullscreen root mounted.
        attributeFilter: [
          "class",
          "style",
          "hidden",
          "inert",
          "aria-hidden",
          "data-tle-v3-overlay",
          "data-tle-overlay",
          "data-tle-external-surface"
        ]
      });
      externalObserver = new hostWindow2.MutationObserver(observeExternalMutations);
      observeExternalRoots();
      const nativeHolder = hostDocument2.getElementById("top-settings-holder");
      if (nativeHolder) overlayObserver.observe(nativeHolder, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style", "hidden", "aria-hidden"]
      });
      for (const id of ["left-nav-panel", "right-nav-panel", "completion_prompt_manager_popup"]) {
        const element = hostDocument2.getElementById(id);
        if (element) overlayObserver.observe(element, {
          attributes: true,
          attributeFilter: ["class", "style", "hidden", "aria-hidden", "open"]
        });
      }
    }
    if (surfaceRoot && typeof hostWindow2.MutationObserver === "function") {
      surfaceObserver = new hostWindow2.MutationObserver(scheduleRefresh);
      surfaceObserver.observe(surfaceRoot, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
    }
    mountTarget.append(style, returnButton, button, panel);
    const unregisterRecentPage = sessionPages.register({
      id: "recent",
      label: "\u6700\u8FD1\u804A\u5929",
      order: 20,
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
      closeSearch();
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
      overlayObserver?.disconnect();
      overlayObserver = null;
      trackExternalSurface(null);
      detectedExternalSurface = null;
      externalObserver?.disconnect();
      externalObserver = null;
      externalRoots.clear();
      if (ownsExternalSurfaceAttribute) {
        hostDocument2.body?.removeAttribute("data-tle-external-surface");
      }
      ownsExternalSurfaceAttribute = false;
      if (ownsBlockingSurfaceAttribute) {
        hostDocument2.body?.removeAttribute("data-tle-chat-tools-blocked");
      }
      ownsBlockingSurfaceAttribute = false;
      surfaceObserver?.disconnect();
      surfaceObserver = null;
      hostDocument2.removeEventListener("touchstart", onProtectedDrawerPress, true);
      hostDocument2.removeEventListener("mousedown", onProtectedDrawerPress, true);
      hostDocument2.removeEventListener(SHORTCUTS_EVENT, scheduleRefresh);
      hostWindow2.removeEventListener("resize", scheduleRefresh);
      for (const type of externalMotionEvents) {
        hostDocument2.removeEventListener(type, onExternalSurfaceMotionEnd, true);
      }
      returnButton.remove();
      button.remove();
      panel.remove();
      style.remove();
      return true;
    }
    return Object.freeze({
      button,
      returnButton,
      panel,
      open,
      close,
      toggle,
      setEnabled,
      setQuickActionsEnabled,
      setChatShortcutDestination,
      setDefaultPage,
      refresh: refreshNow,
      destroy,
      getStatus() {
        return Object.freeze({
          destroyed,
          enabled,
          quickActionsEnabled,
          open: !panel.hidden,
          visible: !button.hidden,
          chatShortcutVisible: !returnButton.hidden,
          chatShortcutDestination,
          defaultPage: getStoredDefaultPage(),
          resolvedDefaultPage: getDefaultPage(),
          pages: Object.freeze(getRegisteredPages()),
          activePage: activePage || null,
          chatKey: activeChatKey || null,
          ...lastVisibilityState
        });
      }
    });
  }

  // runtime/core/mobile-debugger.js
  var DEBUGGER_ID = "tle-mobile-debugger";
  var RESTORE_BUTTON_ID = "tle-debugger-restore";
  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function") {
      try {
        if (dialog.open) dialog.close();
        else dialog.removeAttribute("open");
        return;
      } catch {
      }
    }
    dialog.removeAttribute("open");
  }
  function formatConsoleValue(value) {
    if (typeof value === "string") return value;
    try {
      const json = JSON.stringify(value);
      return json === void 0 ? String(value) : json;
    } catch {
      return String(value);
    }
  }
  function createMobileDebugger(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    const onReport = typeof options.onReport === "function" ? options.onReport : null;
    const onCapture = typeof options.onCapture === "function" ? options.onCapture : null;
    if (!hostWindow2 || !hostDocument2?.createElement) {
      throw new Error("[TLE Mobile Debugger] \u7F3A\u5C11\u5BBF\u4E3B window/document\u3002");
    }
    let panel = null;
    let restoreButton = null;
    let destroyed = false;
    let minimized = false;
    let executionActive = false;
    let fullscreenListenersAttached = false;
    function getFullscreenElement() {
      return hostDocument2.fullscreenElement || hostDocument2.webkitFullscreenElement || null;
    }
    function getPanelMount() {
      const fullscreenElement = getFullscreenElement();
      if (fullscreenElement && fullscreenElement !== hostDocument2.body && fullscreenElement !== hostDocument2.documentElement && typeof fullscreenElement.appendChild === "function") {
        return { root: fullscreenElement, mode: "fullscreen-element" };
      }
      if (fullscreenElement) {
        return { root: hostDocument2.body || hostDocument2.documentElement, mode: "fullscreen-document-root" };
      }
      const nativeDrawerHost = hostDocument2.querySelector(
        "#AdvancedFormatting.openDrawer, #advanced_formatting.openDrawer"
      );
      if (nativeDrawerHost) return { root: nativeDrawerHost, mode: "advanced-formatting" };
      return { root: hostDocument2.body || hostDocument2.documentElement, mode: "body-fallback" };
    }
    function getRestoreMount() {
      const fullscreenElement = getFullscreenElement();
      if (fullscreenElement && fullscreenElement !== hostDocument2.body && fullscreenElement !== hostDocument2.documentElement && typeof fullscreenElement.appendChild === "function") {
        return { root: fullscreenElement, mode: "fullscreen-element" };
      }
      return {
        root: hostDocument2.body || hostDocument2.documentElement,
        mode: fullscreenElement ? "fullscreen-document-root" : "body-fallback"
      };
    }
    function presentPanel() {
      if (!panel || destroyed) return null;
      const mount = getPanelMount();
      if (mount.root && panel.parentElement !== mount.root) mount.root.appendChild(panel);
      panel.dataset.tleMount = mount.mode;
      panel.dataset.tleMinimized = "false";
      if (typeof panel.showModal === "function" && !panel.open) {
        try {
          panel.showModal();
          panel.dataset.tleTopLayer = "native-dialog";
        } catch {
          panel.setAttribute("open", "");
          panel.dataset.tleTopLayer = "open-attribute-fallback";
        }
      } else if (!panel.open) {
        panel.setAttribute("open", "");
        panel.dataset.tleTopLayer = "open-attribute-fallback";
      }
      return panel;
    }
    function detachFullscreenListeners() {
      if (!fullscreenListenersAttached) return;
      hostDocument2.removeEventListener("fullscreenchange", syncRestoreButtonMount);
      hostDocument2.removeEventListener("webkitfullscreenchange", syncRestoreButtonMount);
      fullscreenListenersAttached = false;
    }
    function removeRestoreButton() {
      detachFullscreenListeners();
      const current = restoreButton || hostDocument2.getElementById(RESTORE_BUTTON_ID);
      try {
        current?.hidePopover?.();
      } catch {
      }
      try {
        current?.remove();
      } catch {
      }
      restoreButton = null;
      return Boolean(current);
    }
    function syncRestoreButtonMount() {
      if (!minimized || !restoreButton) return false;
      const mount = getRestoreMount();
      if (restoreButton.parentElement === mount.root) {
        restoreButton.dataset.tleMount = mount.mode;
        return true;
      }
      const usesPopover = restoreButton.dataset.tlePositioning === "top-layer-popover";
      if (usesPopover) {
        try {
          restoreButton.hidePopover();
        } catch {
        }
      }
      mount.root.appendChild(restoreButton);
      restoreButton.dataset.tleMount = mount.mode;
      if (usesPopover) {
        try {
          restoreButton.showPopover();
          if (!restoreButton.matches(":popover-open")) {
            throw new Error("showPopover() returned without entering the Top Layer");
          }
        } catch (error) {
          try {
            restoreButton.hidePopover?.();
          } catch {
          }
          restoreButton.removeAttribute("popover");
          restoreButton.dataset.tlePositioning = "fixed-document-root-fallback";
          restoreButton.dataset.tlePositioningError = String(error?.message || error);
        }
      }
      return true;
    }
    function attachFullscreenListeners() {
      if (fullscreenListenersAttached) return;
      hostDocument2.addEventListener("fullscreenchange", syncRestoreButtonMount);
      hostDocument2.addEventListener("webkitfullscreenchange", syncRestoreButtonMount);
      fullscreenListenersAttached = true;
    }
    function captureIncidentSnapshot(trigger) {
      if (!onCapture) return null;
      const capturedAt = (/* @__PURE__ */ new Date()).toISOString();
      const debuggerPanelOpenAtCapture = Boolean(panel?.open);
      try {
        const report2 = onCapture({
          trigger,
          capturedAt,
          debuggerPanelOpenAtCapture,
          minimizedAtCapture: minimized
        });
        if (!report2 || typeof report2 !== "object") {
          throw new Error("\u5F15\u64CE\u8BCA\u65AD\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\u3002");
        }
        return {
          ...report2,
          incidentCapture: {
            capturedAt,
            trigger,
            debuggerPanelOpenAtCapture,
            minimizedAtCapture: minimized,
            captureOrder: "read-only snapshot before debugger restore or clipboard access",
            clipboardUsed: false
          }
        };
      } catch (error) {
        return {
          incidentCapture: {
            capturedAt,
            trigger,
            debuggerPanelOpenAtCapture,
            minimizedAtCapture: minimized,
            captureOrder: "read-only snapshot before debugger restore or clipboard access",
            clipboardUsed: false
          },
          captureError: String(error?.message || error)
        };
      }
    }
    function renderIncidentSnapshot(snapshot) {
      if (!snapshot || !panel) return false;
      const output = panel.querySelector("[data-debug-output]");
      if (!output) return false;
      try {
        output.textContent = JSON.stringify(snapshot, null, 2);
      } catch {
        output.textContent = String(snapshot);
      }
      output.dataset.debugOutputKind = "incident-snapshot";
      output.scrollTop = 0;
      return true;
    }
    function restore() {
      if (destroyed || !panel) return null;
      minimized = false;
      removeRestoreButton();
      return presentPanel();
    }
    function close() {
      if (destroyed) return false;
      minimized = false;
      if (panel) panel.dataset.tleMinimized = "false";
      removeRestoreButton();
      closeDialog(panel);
      return true;
    }
    function createRestoreButton() {
      if (restoreButton?.isConnected) {
        syncRestoreButtonMount();
        return restoreButton;
      }
      const stale = hostDocument2.getElementById(RESTORE_BUTTON_ID);
      if (stale && stale !== restoreButton) {
        try {
          stale.hidePopover?.();
        } catch {
        }
        stale.remove();
      }
      const button = hostDocument2.createElement("button");
      button.id = RESTORE_BUTTON_ID;
      button.className = "menu_button interactable tle-debug-restore";
      button.type = "button";
      button.setAttribute("aria-label", "\u4FDD\u5B58\u6545\u969C\u73B0\u573A\u5E76\u5C55\u5F00 TLE \u8C03\u8BD5\u53F0");
      button.title = "\u4FDD\u5B58\u6545\u969C\u73B0\u573A\u5E76\u5C55\u5F00 TLE \u8C03\u8BD5\u53F0";
      button.dataset.tleIncidentCapture = "before-restore";
      button.innerHTML = '<i class="fa-solid fa-code" aria-hidden="true"></i>';
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const snapshot = captureIncidentSnapshot("minimized-restore-handle");
        restore();
        if (snapshot) renderIncidentSnapshot(snapshot);
      });
      const mount = getRestoreMount();
      mount.root.appendChild(button);
      button.dataset.tleMount = mount.mode;
      let popoverError = null;
      if (typeof button.showPopover === "function") {
        button.setAttribute("popover", "manual");
        try {
          button.showPopover();
          if (!button.matches(":popover-open")) {
            throw new Error("showPopover() returned without entering the Top Layer");
          }
          button.dataset.tlePositioning = "top-layer-popover";
        } catch (error) {
          popoverError = error;
          try {
            button.hidePopover?.();
          } catch {
          }
          button.removeAttribute("popover");
        }
      } else {
        popoverError = new Error("Popover API unavailable");
      }
      if (!button.dataset.tlePositioning) {
        button.removeAttribute("popover");
        button.dataset.tlePositioning = "fixed-document-root-fallback";
        button.dataset.tlePositioningError = String(popoverError?.message || popoverError);
      }
      restoreButton = button;
      attachFullscreenListeners();
      return button;
    }
    function minimize() {
      if (destroyed || !panel) return false;
      if (!minimized) {
        minimized = true;
        panel.dataset.tleMinimized = "true";
        closeDialog(panel);
      }
      createRestoreButton();
      return true;
    }
    function open() {
      if (destroyed) return null;
      if (minimized && panel) return restore();
      const existing = hostDocument2.getElementById(DEBUGGER_ID);
      if (existing) {
        panel = existing;
        if (minimized || restoreButton) return restore();
        return presentPanel();
      }
      panel = hostDocument2.createElement("dialog");
      panel.id = DEBUGGER_ID;
      panel.className = "popup left_aligned_dialogue_popup";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-label", "TLE \u79FB\u52A8\u7AEF\u8C03\u8BD5\u53F0");
      panel.innerHTML = [
        '<header class="tle-debug-head">',
        "<strong>TLE Debugger</strong>",
        "<span>\u79FB\u52A8\u7AEF\u8C03\u8BD5\u53F0</span>",
        '<div class="tle-debug-window-actions">',
        '<button class="menu_button interactable" type="button" data-debug-action="minimize" aria-label="\u6700\u5C0F\u5316" title="\u6700\u5C0F\u5316"><i class="fa-solid fa-minus" aria-hidden="true"></i></button>',
        '<button class="menu_button interactable" type="button" data-debug-action="close" aria-label="\u5173\u95ED" title="\u5173\u95ED"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>',
        "</div>",
        "</header>",
        '<div class="tle-debug-body">',
        '<p class="tle-debug-hint">\u5728\u5BBF\u4E3B\u9152\u9986\u9875\u9762\u6267\u884C JavaScript\u3002\u6700\u5C0F\u5316\u540E\u70B9\u51FB\u60AC\u6D6E\u5165\u53E3\uFF0C\u4F1A\u5148\u4FDD\u5B58\u6545\u969C\u73B0\u573A\uFF0C\u518D\u6253\u5F00\u8C03\u8BD5\u53F0\uFF1B\u91C7\u96C6\u4E0D\u5237\u65B0\u9875\u9762\u3001\u4E0D\u6539\u53D8\u88AB\u8C03\u67E5\u6309\u94AE\u72B6\u6001\uFF0C\u4E5F\u4E0D\u9700\u8981\u526A\u8D34\u677F\u3002</p>',
        '<textarea class="text_pole interactable" data-debug-code spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="// \u793A\u4F8B\uFF1A&#10;return [...document.querySelectorAll(&quot;#reasoning_select&quot;)].map(el => ({tag:el.tagName,value:el.value,html:el.outerHTML}));"></textarea>',
        '<div class="tle-debug-actions">',
        '<button class="menu_button interactable" type="button" data-debug-action="run">\u8FD0\u884C JS</button>',
        '<button class="menu_button interactable" type="button" data-debug-action="capture">\u91C7\u96C6\u73B0\u573A</button>',
        '<button class="menu_button interactable" type="button" data-debug-action="copy">\u590D\u5236\u7ED3\u679C</button>',
        '<button class="menu_button interactable" type="button" data-debug-action="clear">\u6E05\u7A7A</button>',
        '<button class="menu_button interactable" type="button" data-debug-action="report">\u590D\u5236\u5B8C\u6574\u8BCA\u65AD</button>',
        "</div>",
        '<div class="tle-debug-label">\u6267\u884C\u7ED3\u679C / console \u8F93\u51FA</div>',
        '<pre class="text_pole" data-debug-output>\u7B49\u5F85\u6267\u884C\u3002\u53EF\u4F7F\u7528 TLE.inspect(selector)\u3001TLE.ancestors(selector)\u3001TLE.styles(selector)\u3002</pre>',
        '<div class="tle-debug-label">\u5FEB\u6377\u67E5\u8BE2</div>',
        '<div class="tle-debug-actions">',
        '<button class="menu_button interactable" type="button" data-debug-action="reasoning">\u68C0\u67E5\u63A8\u7406\u63A7\u4EF6</button>',
        '<button class="menu_button interactable" type="button" data-debug-action="station">\u68C0\u67E5\u4FE1\u606F\u7AD9</button>',
        "</div>",
        "</div>"
      ].join("");
      presentPanel();
      panel.addEventListener("cancel", (event) => {
        event.preventDefault();
        close();
      });
      panel.addEventListener("click", async (event) => {
        const button = event.target?.closest?.("[data-debug-action]");
        if (!button || !panel.contains(button)) return;
        const action = button.dataset.debugAction;
        const output = panel.querySelector("[data-debug-output]");
        const code = panel.querySelector("[data-debug-code]");
        if (action === "minimize") {
          minimize();
          return;
        }
        if (action === "close") {
          close();
          return;
        }
        if (action === "clear") {
          output.textContent = "";
          delete output.dataset.debugOutputKind;
          return;
        }
        if (action === "capture") {
          const snapshot = captureIncidentSnapshot("debugger-panel");
          if (snapshot) renderIncidentSnapshot(snapshot);
          else output.textContent = "\u73B0\u573A\u91C7\u96C6\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\u3002";
          return;
        }
        if (action === "copy") {
          try {
            if (!hostWindow2.navigator?.clipboard?.writeText) {
              throw new Error("\u5F53\u524D\u73AF\u5883\u672A\u5F00\u653E\u526A\u8D34\u677F API\uFF1B\u53EF\u957F\u6309\u7ED3\u679C\u6587\u672C\u624B\u52A8\u590D\u5236\u3002");
            }
            await hostWindow2.navigator.clipboard.writeText(output.textContent);
            output.textContent += "\n\n[\u5DF2\u590D\u5236]";
          } catch (error) {
            output.textContent += "\n\u590D\u5236\u5931\u8D25\uFF1A" + (error?.message || error);
          }
          return;
        }
        if (action === "report") {
          try {
            await onReport?.();
          } catch (error) {
            output.textContent = "\u8BCA\u65AD\u62A5\u544A\u751F\u6210\u5931\u8D25\uFF1A" + (error?.message || error);
          }
          return;
        }
        if (action === "reasoning") {
          code.value = "return [...document.querySelectorAll('#reasoning_select, #AdvancedFormatting select, #openai_reasoning_effort')].map(el => ({tag:el.tagName,id:el.id,value:el.value,selectedText:el.selectedOptions?.[0]?.textContent?.trim(),options:[...(el.options||[])].map(o=>({value:o.value,text:o.textContent.trim(),selected:o.selected})),html:el.outerHTML.slice(0,3000)}));";
        } else if (action === "station") {
          code.value = "return [...document.querySelectorAll('.tle-sidebar-info, .tle-sidebar-info *')].slice(0,100).map(el => {const s=getComputedStyle(el),r=el.getBoundingClientRect();return {tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',text:el.children.length?'':el.textContent?.trim().slice(0,120),display:s.display,visibility:s.visibility,opacity:s.opacity,color:s.color,rect:{x:r.x,y:r.y,width:r.width,height:r.height}}});";
        }
        if (action === "run" || action === "reasoning" || action === "station") {
          if (executionActive) {
            output.textContent = "\u4E0A\u4E00\u6BB5 JavaScript \u5C1A\u672A\u6267\u884C\u5B8C\u6210\uFF0C\u8BF7\u7A0D\u540E\u518D\u8FD0\u884C\u3002";
            return;
          }
          executionActive = true;
          const executionControls = panel.querySelectorAll(
            '[data-debug-action="run"], [data-debug-action="reasoning"], [data-debug-action="station"]'
          );
          executionControls.forEach((control) => {
            control.disabled = true;
          });
          const logs = [];
          const methods = ["log", "info", "warn", "error", "debug"];
          const consoleObject = hostWindow2.console;
          const original = /* @__PURE__ */ Object.create(null);
          for (const method of methods) {
            original[method] = consoleObject?.[method];
            try {
              if (consoleObject) {
                consoleObject[method] = (...args) => {
                  logs.push("[console." + method + "] " + args.map(formatConsoleValue).join(" "));
                  if (logs.length > 100) logs.shift();
                };
              }
            } catch {
            }
          }
          try {
            if (typeof hostWindow2.Function !== "function") {
              throw new Error("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301 JavaScript \u52A8\u6001\u6267\u884C\u3002");
            }
            const runner = hostWindow2.Function(
              "TLE",
              "window",
              "document",
              "return (async()=>{" + code.value + "\n})()"
            );
            const TLE = {
              inspect(selector, root = hostDocument2) {
                return [...root.querySelectorAll(selector)].slice(0, 100).map((el) => ({
                  tag: el.tagName,
                  id: el.id,
                  className: typeof el.className === "string" ? el.className : "",
                  text: el.children.length ? "" : (el.textContent || "").trim().slice(0, 200),
                  html: el.outerHTML?.slice(0, 4e3),
                  value: "value" in el ? el.value : void 0,
                  rect: ((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height }))(el.getBoundingClientRect())
                }));
              },
              styles(selector, root = hostDocument2) {
                return [...root.querySelectorAll(selector)].slice(0, 100).map((el) => {
                  const style = hostWindow2.getComputedStyle(el);
                  const rect = el.getBoundingClientRect();
                  return {
                    selector,
                    tag: el.tagName,
                    id: el.id,
                    className: typeof el.className === "string" ? el.className : "",
                    display: style.display,
                    visibility: style.visibility,
                    opacity: style.opacity,
                    color: style.color,
                    background: style.backgroundColor,
                    position: style.position,
                    zIndex: style.zIndex,
                    overflow: style.overflow,
                    pointerEvents: style.pointerEvents,
                    rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
                  };
                });
              },
              ancestors(selector) {
                const element = hostDocument2.querySelector(selector);
                if (!element) return [];
                const rows = [];
                let current = element;
                while (current && rows.length < 20) {
                  const style = hostWindow2.getComputedStyle(current);
                  const rect = current.getBoundingClientRect();
                  rows.push({
                    tag: current.tagName,
                    id: current.id,
                    className: typeof current.className === "string" ? current.className : "",
                    display: style.display,
                    visibility: style.visibility,
                    opacity: style.opacity,
                    position: style.position,
                    zIndex: style.zIndex,
                    overflow: style.overflow,
                    rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
                  });
                  current = current.parentElement;
                }
                return rows;
              }
            };
            const result = await runner(TLE, hostWindow2, hostDocument2);
            let rendered;
            try {
              rendered = JSON.stringify(result, null, 2);
            } catch {
              rendered = String(result);
            }
            output.textContent = [rendered ?? String(result), ...logs].filter(Boolean).join("\n\n") || "\u6267\u884C\u5B8C\u6210\uFF08\u65E0\u8FD4\u56DE\u503C\uFF09\u3002";
          } catch (error) {
            output.textContent = (error?.name || "Error") + ": " + (error?.message || error) + "\n" + (error?.stack || "");
          } finally {
            for (const method of methods) {
              try {
                consoleObject[method] = original[method];
              } catch {
              }
            }
            executionActive = false;
            executionControls.forEach((control) => {
              control.disabled = false;
            });
          }
        }
      });
      presentPanel();
      return panel;
    }
    function destroy() {
      if (destroyed) return false;
      close();
      destroyed = true;
      const current = panel || hostDocument2.getElementById(DEBUGGER_ID);
      closeDialog(current);
      try {
        current?.remove();
      } catch {
      }
      panel = null;
      minimized = false;
      return true;
    }
    return Object.freeze({
      open,
      minimize,
      restore,
      close,
      destroy,
      get panel() {
        return panel;
      },
      get isMinimized() {
        return minimized;
      }
    });
  }

  // runtime/core/engine-panel.js
  var STYLE_ID3 = "tle-engine-panel-style";
  var STYLE2 = "";
  function makeNode(document, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== void 0) node.textContent = String(text);
    return node;
  }
  function makeInlineDrawer(document, id, headingContent, expanded = false) {
    const drawer = makeNode(document, "div", id ? "inline-drawer " + id : "inline-drawer");
    if (id) drawer.id = id;
    const heading = makeNode(document, "div", "inline-drawer-toggle inline-drawer-header interactable");
    heading.tabIndex = 0;
    heading.setAttribute("role", "button");
    heading.setAttribute("aria-expanded", String(Boolean(expanded)));
    const headingNodes = Array.isArray(headingContent) ? headingContent : [headingContent];
    for (const node of headingNodes) {
      if (node) heading.appendChild(node);
    }
    const icon = makeNode(document, "div", expanded ? "fa-solid fa-circle-chevron-up inline-drawer-icon up interactable" : "fa-solid fa-circle-chevron-down inline-drawer-icon down interactable");
    icon.setAttribute("aria-hidden", "true");
    heading.appendChild(icon);
    const content = makeNode(document, "div", "inline-drawer-content");
    content.style.display = expanded ? "block" : "none";
    drawer.append(heading, content);
    function setOpen(value) {
      const next = Boolean(value);
      heading.setAttribute("aria-expanded", String(next));
      content.style.display = next ? "block" : "none";
      icon.classList.toggle("fa-circle-chevron-up", next);
      icon.classList.toggle("fa-circle-chevron-down", !next);
      icon.classList.toggle("up", next);
      icon.classList.toggle("down", !next);
      return next;
    }
    heading.addEventListener("keydown", (event) => {
      if (event.repeat || event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(content.style.display !== "block");
    });
    return { drawer, heading, content, setOpen };
  }
  function createEnginePanelUI(options = {}) {
    const hostWindow2 = options.hostWindow;
    const hostDocument2 = options.hostDocument || hostWindow2?.document;
    const uiRoot = options.uiRoot;
    const surfaces = options.surfaces;
    const router = options.router;
    const navigation = options.navigation;
    if (!hostWindow2 || !hostDocument2?.createElement || !uiRoot?.mountToBody || !surfaces?.register || !surfaces?.acquireExclusive || !router?.register || !navigation?.register) {
      throw new Error("[TLE Engine Panel] \u7F3A\u5C11 Core UI\u3001Surface \u6216 Navigation \u670D\u52A1\u3002");
    }
    const quickUIController = new hostWindow2.AbortController();
    const quickUIView = options.quickUI?.createModuleView?.({
      id: "engine-hub",
      signal: quickUIController.signal
    }) || null;
    const style = hostDocument2.createElement("style");
    style.id = STYLE_ID3;
    style.textContent = STYLE2 + `/* Stable 0.3.369 Engine Hub drawer root. */
body[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {
  position: absolute !important;
  inset: var(--tle-panel-top) auto auto var(--tle-panel-left) !important;
  display: none !important;
  width: min(480px, calc(100vw - var(--tle-panel-left) - 12px)) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: calc(100dvh - var(--tle-panel-top) - var(--tle-panel-bottom)) !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  overflow: auto !important;
  padding: 14px !important;
  box-sizing: border-box !important;
  z-index: 3006 !important;
}
body[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer {
  display: block !important;
  z-index: 3006 !important;
}
body[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer input[type='checkbox'] {
  transform: none !important;
}
body[data-tle-nav] :is(.TH-popup[role="dialog"], .vfm[role="dialog"], .modal-overlay) { z-index: 10020 !important; }

      #tle-control-panel .tle-header {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        justify-content: center;
        margin-bottom: 14px;
      }
      #tle-control-panel .tle-title {
        margin: 0;
        font-size: 1.15rem;
        font-weight: 700;
      }
      #tle-control-panel .tle-header .tle-muted {
        font-size: .76em;
        opacity: .5;
        letter-spacing: .015em;
      }
      #tle-control-panel .tle-update-heading {
        display: flex; flex: 1 1 auto; align-items: center; flex-wrap: wrap;
        gap: 4px 9px; min-width: 0;
      }
      #tle-control-panel .tle-update-summary { font-size: .85em; opacity: .76; overflow-wrap: anywhere; }
      #tle-control-panel .tle-update-alert { font-size: .79em; font-weight: 650; color: #63ae84; border-radius: 999px; padding: 2px 7px; background: color-mix(in srgb, #63ae84 12%, transparent); }
      #tle-control-panel .tle-update-alert[hidden] { display: none !important; }
      #tle-control-panel .tle-update-content {
        display: grid; gap: 9px; padding: 10px 0 2px; min-width: 0;
      }
      #tle-control-panel .tle-update-content .tle-row { min-width: 0; width: 100%; box-sizing: border-box; flex-wrap: wrap; justify-content: space-between; }
      #tle-control-panel .tle-update-content .tle-row > :last-child { min-width: 0; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
      #tle-control-panel .tle-module-health { margin-top: 8px; min-width: 0; font-size: 12px; }
      #tle-control-panel .tle-module-health > .inline-drawer { padding-top: 8px; }
      #tle-control-panel .tle-module-health .inline-drawer-toggle { display: flex; align-items: center; gap: 8px; min-width: 0; }
      #tle-control-panel .tle-module-health-summary { margin-left: auto; min-width: 0; font-size: 12px; text-align: right; opacity: .72; }
      #tle-control-panel .tle-module-health .inline-drawer-content { padding-top: 6px; }
      #tle-control-panel .tle-module-health [data-tle-module-health-items] { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: 12px; }
      #tle-control-panel .tle-module-health .tle-module-health-header,
      #tle-control-panel .tle-module-health .tle-module-health-row { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, .85fr) minmax(0, .7fr); gap: 8px; align-items: center; min-width: 0; }
      #tle-control-panel .tle-module-health .tle-module-health-header { padding: 0 0 5px; font-size: 11px; font-weight: 650; opacity: .72; }
      #tle-control-panel .tle-module-health [data-tle-module-health-header][hidden] { display: none !important; }
      #tle-control-panel .tle-module-health .tle-module-health-row { padding: 4px 0; border-bottom: 1px solid var(--SmartThemeBorderColor, rgba(128,128,128,.16)); font-size: 12px; line-height: 1.4; }
      #tle-control-panel .tle-module-health .tle-module-health-header > span,
      #tle-control-panel .tle-module-health .tle-module-health-row > span { min-width: 0; overflow-wrap: anywhere; }
      #tle-control-panel .tle-module-health [data-tle-module-health-updated] { margin: 6px 0 0; font-size: 12px; line-height: 1.4; }
      #tle-control-panel .tle-update-toggle { padding: 5px 0; cursor: pointer; }
      #tle-control-panel .tle-update-toggle input { flex: 0 0 auto; margin: 0; }
      #tle-control-panel .tle-update-policy { margin: -5px 0 2px; }
      #tle-control-panel .tle-version-meta { display: flex; flex-wrap: wrap; gap: 6px 9px; align-items: center; min-width: 0; margin-top: 3px; }
      #tle-control-panel .tle-version-meta [hidden] { display: none !important; }
      #tle-nav-entry .tle-engine-update-dot { position: absolute; top: 2px; right: 2px; width: 7px; height: 7px; border-radius: 50%; background: #63ae84; pointer-events: none; box-shadow: 0 0 0 1px var(--SmartThemeBlurTintColor, #282027); }
      #tle-nav-entry .tle-engine-update-dot[hidden] { display: none !important; }
      #tle-control-panel .tle-section {
        padding: 12px 0;
        border-top: 1px solid var(--SmartThemeBorderColor, rgba(127,127,127,.3));
      }
      #tle-control-panel .tle-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      #tle-control-panel label.tle-row { justify-content: flex-start; }
      #tle-control-panel small:not(#version_display) { min-width: 0; max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
      #tle-control-panel .tle-muted { opacity: .72; font-size: .88em; }
      #tle-control-panel .tle-author-credit { font-size: .76em; opacity: .5; letter-spacing: .015em; }
      #tle-control-panel footer.tle-author-credit { margin-top: 8px; padding-top: 7px; text-align: right; border-top: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, rgba(127,127,127,.3)) 45%, transparent); }
      #tle-control-panel .tle-select-heading {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 2px 10px;
      }
      #tle-control-panel .tle-select-heading label { margin: 0; }
      #tle-control-panel .tle-section-select {
        display: block;
        width: 100%;
        min-width: 0;
        max-width: 100%;
        margin: 6px 0;
        box-sizing: border-box;
      }
      #tle-control-panel .tle-action-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
        margin-block: 7px 12px;
      }
      #tle-control-panel .tle-action-group + .tle-muted,
      #tle-control-panel .tle-muted:has(+ .tle-action-group) { margin: 0; }
      #tle-control-panel .tle-action-group .tle-action { margin: 0; max-width: 100%; }
      #tle-control-panel .tle-info-settings {
        display: grid;
        gap: 8px;
        margin-top: 10px;
      }
      #tle-control-panel .tle-info-setting {
        display: grid;
        grid-template-columns: minmax(0,1fr) repeat(3,48px);
        align-items: center;
        gap: 8px 6px;
        min-width: 0;
        font-size: .9em;
      }
      #tle-control-panel .tle-info-setting > span:first-child {
        min-width: 0;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }
      #tle-control-panel .tle-info-setting > label,
      #tle-control-panel .tle-info-setting > .tle-info-option-disabled {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        width: 48px;
        min-height: 34px;
        margin: 0;
        padding: 0;
      }
      #tle-control-panel .tle-info-setting small { opacity: .65; line-height: 1.2; }
      #tle-control-panel .tle-info-setting input { margin: 0; flex: 0 0 auto; }
      #tle-control-panel .tle-info-option-disabled {
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor));
        opacity: .42;
        pointer-events: none;
        user-select: none;
      }
      #tle-control-panel .tle-info-option-disabled > i { font-size: .86em; line-height: 1; }
      #tle-control-panel .tle-info-subheading {
        display: block;
        margin-top: 14px;
      }
      #tle-control-panel .tle-info-width-setting {
        display: grid;
        grid-template-columns: minmax(0,1fr) auto;
        gap: 6px 12px;
        margin-top: 12px;
        align-items: center;
      }
      #tle-control-panel .tle-info-width-setting input { grid-column: 1 / -1; width: 100%; }
      #tle-control-panel .tle-info-width-setting small { grid-column: 1 / -1; opacity: .65; }
      #tle-control-panel [data-tle-compat-nav-opacity][hidden] { display: none !important; }

      /* Optional packages are separate, theme-aware cards; actions stay in each card footer. */
      #tle-control-panel .tle-optional-package-list {
        display: grid;
        gap: 12px;
        min-width: 0;
        margin-top: 12px;
      }
      #tle-control-panel .tle-optional-card {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 9px;
        min-width: 0;
        padding: 12px;
        border: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 70%, transparent);
        border-radius: 12px;
        background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 16%, transparent);
      }
      #tle-control-panel .tle-optional-card-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;
      }
      #tle-control-panel .tle-optional-heading-copy {
        display: grid;
        flex: 1 1 auto;
        gap: 5px;
        min-width: 0;
      }
      #tle-control-panel .tle-optional-title-line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px 8px;
        min-width: 0;
      }
      #tle-control-panel .tle-optional-title-line > strong {
        min-width: 0;
        font-size: .98em;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }
      #tle-control-panel .tle-optional-version {
        display: block;
        min-width: 0;
        font-size: .78em;
        line-height: 1.45;
        opacity: .72;
        overflow-wrap: anywhere;
      }
      #tle-control-panel .tle-optional-summary {
        display: block;
        margin: 0;
        font-size: .84em;
        line-height: 1.45;
        opacity: .78;
        overflow-wrap: anywhere;
      }
      #tle-control-panel .tle-optional-meta {
        display: grid;
        gap: 4px;
        min-width: 0;
        font-size: .78em;
        line-height: 1.45;
        opacity: .72;
      }
      #tle-control-panel .tle-optional-entry { display: block; overflow-wrap: anywhere; }
      #tle-control-panel .tle-optional-more { flex: 0 0 auto; }
      #tle-control-panel .tle-optional-status {
        margin: 0;
        padding: 7px 9px;
        border-radius: 8px;
        background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 18%, transparent);
        font-size: .78em;
        line-height: 1.4;
        overflow-wrap: anywhere;
      }
      #tle-control-panel .tle-optional-card .tle-optional-actions {
        display: flex !important;
        flex-flow: row wrap !important;
        align-items: center;
        justify-content: flex-start;
        gap: 7px;
        min-width: 0;
        padding-top: 8px;
        border-top: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 55%, transparent);
      }
      #tle-control-panel .tle-optional-card .tle-optional-actions > .menu_button {
        display: inline-flex !important;
        flex: 0 0 auto;
        align-items: center;
        justify-content: center;
        width: auto !important;
        min-width: 0;
        max-width: 100%;
        margin: 0 !important;
      }
      #tle-control-panel .tle-optional-card .tle-optional-actions > .menu_button[hidden] {
        display: none !important;
      }
      @media (max-width: 480px) {
        #tle-control-panel .tle-optional-card { gap: 8px; padding: 10px; }
        #tle-control-panel .tle-optional-card .tle-optional-actions { gap: 6px; }
      }

      
      [data-tle-fold-wrapper] { width: 100%; }
      [data-tle-fold-wrapper] > .inline-drawer-toggle { cursor: pointer; }
      [data-tle-fold-wrapper] > .inline-drawer-content { min-width: 0; }
      #tle-control-panel .tle-fold-options {
        display: grid;
        gap: 8px;
        margin-top: 12px;
      }
      #tle-control-panel .tle-fold-options > strong { margin-top: 5px; }
      #tle-control-panel .tle-fold-options .tle-row { justify-content: flex-start; gap: 10px; }

      /* Mobile debugger geometry only; dialog and native controls inherit the UI theme. */
      #tle-mobile-debugger {
        position: fixed !important;
        inset: calc(env(safe-area-inset-top, 0px) + 8px) 8px calc(env(safe-area-inset-bottom, 0px) + 8px) 8px !important;
        width: min(920px, calc(100vw - 16px)) !important;
        height: min(84dvh, 820px) !important;
        max-width: calc(100vw - 16px) !important;
        max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px) !important;
        min-width: 0 !important;
        min-height: 0 !important;
        margin: auto !important;
        padding: 0 !important;
        display: none !important;
        flex-direction: column !important;
        overflow: hidden !important;
      }
      #tle-mobile-debugger[open] { display: flex !important; }
      #tle-mobile-debugger .tle-debug-head {
        display: flex; flex: 0 0 auto; align-items: center; gap: 9px; padding: 12px;
      }
      #tle-mobile-debugger .tle-debug-head span { opacity: .7; }
      #tle-mobile-debugger .tle-debug-window-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 6px; margin-left: auto; }
#tle-mobile-debugger .tle-debug-window-actions > .menu_button { display: inline-grid !important; flex: 0 0 30px !important; width: 30px !important; min-width: 30px !important; height: 30px !important; min-height: 30px !important; aspect-ratio: 1 / 1 !important; box-sizing: border-box !important; margin: 0 !important; padding: 0 !important; place-items: center !important; text-align: center !important; font-size: 17px !important; line-height: 1 !important; }
#tle-debugger-restore { position: fixed !important; top: calc(env(safe-area-inset-top, 0px) + 104px) !important; right: calc(env(safe-area-inset-right, 0px) + 12px) !important; bottom: auto !important; left: auto !important; z-index: 2147483647 !important; display: none !important; place-items: center; width: 42px !important; min-width: 42px !important; height: 42px !important; min-height: 42px !important; margin: 0 !important; padding: 0 !important; box-sizing: border-box !important; touch-action: manipulation !important; pointer-events: auto !important; }
#tle-debugger-restore:popover-open { display: grid !important; }
#tle-debugger-restore[data-tle-positioning='fixed-document-root-fallback'] { display: grid !important; }
      #tle-mobile-debugger .tle-debug-body {
        display: flex; flex: 1 1 auto; min-height: 0; flex-direction: column;
        gap: 9px; padding: 10px; overflow: auto; overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
      }
      #tle-mobile-debugger .tle-debug-head,
      #tle-mobile-debugger .tle-debug-body,
      #tle-mobile-debugger .tle-debug-body > :not(.tle-debug-actions),
      #tle-mobile-debugger .tle-debug-hint,
      #tle-mobile-debugger .tle-debug-label,
      #tle-mobile-debugger textarea.text_pole,
      #tle-mobile-debugger pre { text-align: left !important; }
      #tle-mobile-debugger .tle-debug-actions { justify-content: flex-start !important; }
      #tle-mobile-debugger .tle-debug-hint { margin: 0; font-size: 12px; opacity: .75; }
      #tle-mobile-debugger textarea.text_pole { width: 100%; min-height: 150px; max-height: 34vh; margin: 0; resize: vertical; box-sizing: border-box; }
      #tle-mobile-debugger .tle-debug-actions { display: flex; flex-wrap: wrap; gap: 7px; flex: 0 0 auto; }
      #tle-mobile-debugger .tle-debug-actions > .menu_button { flex: 0 0 auto; width: auto; margin: 0; white-space: nowrap; }
      #tle-mobile-debugger .tle-debug-label { font-weight: 650; font-size: 12px; opacity: .85; }
      #tle-mobile-debugger pre {
        margin: 0; min-height: 100px; max-height: 34vh; overflow: auto;
        white-space: pre-wrap; overflow-wrap: anywhere; padding: 10px;
        font: 11px/1.5 ui-monospace, monospace; user-select: text;
      }
      @media (max-width: 480px) {
        #tle-mobile-debugger {
          width: calc(100vw - 16px) !important;
          height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px) !important;
          max-width: calc(100vw - 16px) !important;
          max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px) !important;
        }
      }

      
      /* Diagnostic escape hatch: position and hit-area only; button visuals inherit menu_button. */
#tle-diagnostic-float {
  position: fixed !important;
  top: calc(env(safe-area-inset-top, 0px) + 52px) !important;
  right: calc(env(safe-area-inset-right, 0px) + 12px) !important;
  bottom: auto !important;
  left: auto !important;
  z-index: 2147483647 !important;
  display: none;
  place-items: center;
  width: 42px !important;
  min-width: 42px !important;
  height: 42px !important;
  min-height: 42px !important;
  margin: 0 !important;
  padding: 0 !important;
  box-sizing: border-box !important;
  touch-action: manipulation !important;
  pointer-events: auto !important;
}
#tle-diagnostic-float:popover-open { display: grid !important; }
#tle-diagnostic-float[data-tle-positioning=fixed-document-root-fallback] { display: grid !important; }

      /* Hide in place: TT owns parameter parents, order and source visibility. */
      [data-tle-preset-folded] { display: none !important; }

      /* Search is a centered modal; the rail always keeps its navigation and information visible. */




/* Native inline-drawer markup intentionally inherits the host's Stable drawer styling. */
`;
    (hostDocument2.head || hostDocument2.documentElement).appendChild(style);
    const tleSurfaceSelector = ':is([id^="tle-"], [data-tle-quick-panel], .tle-sidebar-info, [data-tle-gallery-greetings], .tle-companion-worldbook-menu, .welcomePanel.freesia-gallery-active, .freesia-gallery-greetings-popup, .freesia-gallery-description-editor-popup)';
    style.textContent += `
    [data-tle-quick-panel] .menu_button,
    ${tleSurfaceSelector} .menu_button,
    ${tleSurfaceSelector}.menu_button { white-space: nowrap; }
  `;
    style.textContent += "\n#tle-control-panel[hidden] { display: none !important; }\n#tle-control-panel.openDrawer:not([hidden]) { display: block !important; }\n";
    const panel = makeNode(hostDocument2, "section", "drawer-content");
    panel.hidden = true;
    panel.id = "tle-control-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-label", "Engine Hub");
    panel.dataset.tleEnginePanel = "";
    const header = makeNode(hostDocument2, "header", "tle-header");
    header.append(
      makeNode(hostDocument2, "h2", "tle-title", "Tavern Layout Engine"),
      makeNode(hostDocument2, "small", "tle-muted", "\u4F5C\u8005\uFF1A\u5C0F\u677E\u9F20 & ChatGPT\uFF08\u5C0F\u677E7\uFF09")
    );
    const updateSection = makeNode(hostDocument2, "section", "tle-section");
    const updateHeading = makeNode(hostDocument2, "span", "tle-update-heading");
    const updateTitle = makeNode(hostDocument2, "b", "", "\u7248\u672C\u4E0E\u66F4\u65B0");
    const updateSummary = makeNode(hostDocument2, "span", "tle-update-summary", "\u7B49\u5F85 Loader \u8FDE\u63A5");
    const updateAlert = makeNode(hostDocument2, "span", "tle-update-alert", "\u53EF\u66F4\u65B0");
    updateAlert.hidden = true;
    updateHeading.append(updateTitle, updateSummary, updateAlert);
    const updateDrawer = makeInlineDrawer(hostDocument2, "tle-update-details", updateHeading, false);
    updateDrawer.drawer.dataset.tleUpdateSection = "";
    updateDrawer.drawer.dataset.tleEngineSection = "updates";
    const updateGrid = makeNode(hostDocument2, "div", "tle-update-content");
    function makeUpdateRow(labelText, key) {
      const row = makeNode(hostDocument2, "div", "tle-row");
      row.appendChild(makeNode(hostDocument2, "span", "", labelText));
      const value = makeNode(hostDocument2, "span", "", "\u8BFB\u53D6\u4E2D\u2026");
      value.dataset.tleUpdateValue = key;
      row.appendChild(value);
      updateGrid.appendChild(row);
      return value;
    }
    const updateCoreVersion = makeUpdateRow("\u5F53\u524D Core", "core-version");
    const updateRemoteCoreVersion = makeUpdateRow("\u8FDC\u7A0B Core", "remote-core-version");
    const updateLoaderVersion = makeUpdateRow("Loader", "loader-version");
    const updateBootstrapVersion = makeUpdateRow("Bootstrap", "bootstrap-version");
    const updateAutoLabel = makeNode(hostDocument2, "label", "tle-row tle-update-toggle");
    const updateAutoInput = hostDocument2.createElement("input");
    updateAutoInput.type = "checkbox";
    updateAutoInput.dataset.tleUpdateAuto = "";
    updateAutoLabel.append(makeNode(hostDocument2, "span", "", "\u81EA\u52A8\u5B89\u88C5\u5DF2\u9A8C\u8BC1\u7684\u66F4\u65B0\uFF08\u4EC5 Stable Loader\uFF09"), updateAutoInput);
    updateGrid.appendChild(updateAutoLabel);
    const updatePolicy = makeNode(
      hostDocument2,
      "small",
      "tle-muted tle-update-policy",
      "Stable Loader \u652F\u6301\u81EA\u52A8\u66F4\u65B0\uFF1BTest Loader \u4F7F\u7528\u624B\u52A8\u786E\u8BA4\u3002Bootstrap 1.0.6 \u4E3A\u56FA\u5B9A\u5951\u7EA6\u3002"
    );
    updatePolicy.dataset.tleUpdatePolicy = "";
    const updateStatus = makeNode(hostDocument2, "small", "tle-muted", "\u6B63\u5728\u8BFB\u53D6 Loader \u72B6\u6001\u2026");
    updateStatus.dataset.tleUpdateStatus = "";
    const updateActions = makeNode(hostDocument2, "div", "tle-v3-engine-panel-update-actions tle-version-meta");
    const updateActionButtons = /* @__PURE__ */ new Map();
    for (const [action, labelText] of [
      ["check-core", "\u68C0\u67E5 Core \u66F4\u65B0"],
      ["install-core", "\u5B89\u88C5 Core \u66F4\u65B0"],
      ["adopt-current", "\u542F\u7528 Loader \u63A5\u7BA1"],
      ["rollback", "\u6062\u590D\u4E0A\u4E00\u7248\u672C"],
      ["check-loader", "\u68C0\u67E5 Loader \u66F4\u65B0"],
      ["install-loader", "\u66F4\u65B0 Loader"]
    ]) {
      const button = makeNode(hostDocument2, "button", "menu_button tle-action", labelText);
      button.type = "button";
      button.dataset.tleUpdateAction = action;
      updateActions.appendChild(button);
      updateActionButtons.set(action, button);
    }
    const stopTestButton = makeNode(hostDocument2, "button", "menu_button", "\u505C\u6B62 Test \u5E76\u6062\u590D\u9152\u9986\u539F\u59CB\u5E03\u5C40");
    stopTestButton.type = "button";
    stopTestButton.dataset.tleTestStop = "";
    updateActions.appendChild(stopTestButton);
    const historyButton = makeNode(hostDocument2, "button", "menu_button", "\u67E5\u770B\u66F4\u65B0\u5185\u5BB9");
    historyButton.type = "button";
    historyButton.dataset.tleUpdateHistory = "";
    historyButton.setAttribute("aria-expanded", "false");
    historyButton.setAttribute("aria-controls", "tle-update-history-content");
    updateActions.appendChild(historyButton);
    const historyContent = makeNode(hostDocument2, "div", "tle-update-history-content");
    historyContent.id = "tle-update-history-content";
    historyContent.hidden = true;
    historyContent.setAttribute("aria-live", "polite");
    let historyChannel = null;
    let historyGeneration = 0;
    updateGrid.append(updatePolicy, updateStatus, updateActions, historyContent);
    updateDrawer.content.appendChild(updateGrid);
    updateSection.appendChild(updateDrawer.drawer);
    const homeSection = makeNode(hostDocument2, "section", "tle-section");
    homeSection.appendChild(makeNode(hostDocument2, "strong", "", "\u9996\u9875\u529F\u80FD"));
    const recordPreviewSetting = makeNode(hostDocument2, "label", "tle-row");
    const recordPreviewInput = hostDocument2.createElement("input");
    recordPreviewInput.type = "checkbox";
    recordPreviewInput.dataset.tleSetting = "record-preview-enabled";
    recordPreviewSetting.style.justifyContent = "flex-start";
    recordPreviewSetting.style.gap = "10px";
    recordPreviewSetting.style.marginTop = "10px";
    recordPreviewSetting.append(recordPreviewInput, makeNode(hostDocument2, "span", "", "\u9996\u9875 \xB7 \u8BB0\u5F55\u9884\u89C8"));
    const recordPreviewHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9ED8\u8BA4\u5F00\u542F\u3002\u5F00\u542F\u540E\u9996\u9875\u663E\u793A\u300C\u8BB0\u5F55\u9884\u89C8\u300D\uFF1B\u70B9\u51FB\u9996\u9875\u53F3\u4E0A\u89D2\u7684\u5207\u6362\u56FE\u6807\uFF0C\u53EF\u5FEB\u901F\u8FD4\u56DE\u9152\u9986\u9ED8\u8BA4\u9996\u9875\uFF0C\u518D\u6B21\u70B9\u51FB\u5373\u53EF\u5207\u56DE\u300C\u8BB0\u5F55\u9884\u89C8\u300D\u3002\u5173\u95ED\u540E\u6062\u590D\u9152\u9986\u539F\u751F\u9996\u9875\u3002\u8BB0\u5F55\u9884\u89C8\u5934\u50CF\u7531 TLE \u72EC\u7ACB\u63A7\u5236\uFF1A\u7EDF\u4E00 2:3 \u6BD4\u4F8B\u300112px \u5706\u89D2\u3001\u65E0\u8FB9\u6846\u548C\u65E0\u9634\u5F71\uFF0C\u4E0D\u5F71\u54CD\u9152\u9986\u539F\u751F\u5934\u50CF\u3002"
    );
    homeSection.append(recordPreviewSetting, recordPreviewHint);
    const navigationInteractionSection = makeNode(hostDocument2, "section", "tle-section");
    navigationInteractionSection.appendChild(makeNode(hostDocument2, "strong", "", "\u5BFC\u822A\u4EA4\u4E92"));
    function makeNavigationSetting(key, labelText) {
      const label = makeNode(hostDocument2, "label", "tle-row");
      const input = hostDocument2.createElement("input");
      input.type = "checkbox";
      input.dataset.tleSetting = key;
      label.style.justifyContent = "flex-start";
      label.style.gap = "10px";
      label.style.marginTop = "10px";
      label.append(input, makeNode(hostDocument2, "span", "", labelText));
      return { label, input };
    }
    const pcHamburgerSetting = makeNavigationSetting("pc-hamburger", "PC \u7AEF\u542F\u7528\u6C49\u5821\u5F0F\u9690\u85CF\u5BFC\u822A\u680F");
    const pcHamburgerHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u5173\u95ED\u65F6 PC \u4FDD\u6301\u5E38\u9A7B\u4FA7\u8FB9\u680F\uFF1B\u5F00\u542F\u540E\u9ED8\u8BA4\u6536\u8D77\u4E3A\u5DE6\u4E0A\u89D2\u6C49\u5821\uFF0C\u70B9\u51FB\u5C55\u5F00\u6240\u9009\u5BFC\u822A\u65B9\u6848\u3002\u70B9\u51FB\u7A7A\u767D\u5904\u6216\u518D\u6B21\u70B9\u51FB\u6C49\u5821\u5373\u53EF\u6536\u8D77\u3002\u624B\u673A\u7AEF\u59CB\u7EC8\u4F7F\u7528\u6C49\u5821\u4EA4\u4E92\u3002"
    );
    const edgeSwipeSetting = makeNavigationSetting("nav-edge-swipe", "\u6ED1\u52A8\u5F00\u5173\u4FA7\u680F\uFF08\u81EA\u52A8\u5173\u95ED\u539F\u751F\u7FFB\u9875\uFF09");
    const edgeSwipeHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9ED8\u8BA4\u5173\u95ED\u3002\u5F00\u542F\u65F6\u81EA\u52A8\u5173\u95ED\u9152\u9986\u300C\u7528\u6237\u8BBE\u7F6E\u300D\u91CC\u7684\u539F\u751F\u5DE6\u53F3\u7FFB\u9875\u624B\u52BF\uFF1B\u5173\u95ED\u65F6\u4EC5\u6062\u590D TLE \u66FE\u81EA\u52A8\u5173\u95ED\u7684\u8BBE\u7F6E\uFF0C\u56DE\u590D\u5207\u6362\u7BAD\u5934\u4E0D\u53D7\u5F71\u54CD\u3002\u652F\u6301\u5728 PC \u6D4F\u89C8\u5668\u7684\u79FB\u52A8\u8BBE\u5907\u6A21\u62DF\u6A21\u5F0F\u4E2D\u4F7F\u7528\u6A21\u62DF\u89E6\u6478\u6D4B\u8BD5\u5C55\u5F00/\u5173\u95ED\u4FA7\u680F\uFF08\u666E\u901A\u9F20\u6807\u62D6\u52A8\u4E0D\u7B97\u89E6\u6478\uFF09\uFF1B\u5B89\u5353\u771F\u673A\u53EF\u80FD\u4E0E\u7CFB\u7EDF\u8FD4\u56DE\u624B\u52BF\u51B2\u7A81\uFF0C\u6D4B\u8BD5\u5931\u8D25\u8BF7\u5173\u95ED\u3002PC \u5BBD\u5C4F\u6D4B\u8BD5\u65F6\u9700\u542F\u7528\u4E0A\u65B9\u6C49\u5821\u6A21\u5F0F\u3002"
    );
    navigationInteractionSection.append(
      pcHamburgerSetting.label,
      pcHamburgerHint,
      edgeSwipeSetting.label,
      edgeSwipeHint
    );
    const navigationSection = makeNode(hostDocument2, "section", "tle-section");
    navigationSection.appendChild(makeNode(hostDocument2, "strong", "", "\u5BFC\u822A\u680F\u6837\u5F0F"));
    const navigationField = makeNode(hostDocument2, "div", "tle-select-heading");
    const navigationLabel = makeNode(hostDocument2, "label", "tle-muted", "\u663E\u793A\u6A21\u5F0F");
    const navigationMode = hostDocument2.createElement("select");
    navigationMode.classList.add("tle-section-select");
    navigationMode.dataset.tleEngineNavigationMode = "";
    for (const [value, label] of [
      ["icons", "\u6781\u7B80\uFF1A\u4EC5\u56FE\u6807"],
      ["labels", "\u6807\u51C6\uFF1A\u56FE\u6807 + \u6587\u5B57"],
      ["info", "\u5B8C\u6574\uFF1A\u56FE\u6807 + \u6587\u5B57 + \u4FE1\u606F\u7AD9"]
    ]) {
      const option = hostDocument2.createElement("option");
      option.value = value;
      option.textContent = label;
      navigationMode.appendChild(option);
    }
    navigationLabel.htmlFor = "tle-engine-navigation-mode";
    navigationMode.id = "tle-engine-navigation-mode";
    navigationField.append(navigationLabel, navigationMode);
    navigationSection.appendChild(navigationField);
    const navigationHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u6781\u7B80\u6A21\u5F0F\u56FA\u5B9A\u4E3A\u7A84\u4FA7\u680F\u3002\u5B8C\u6574\u6A21\u5F0F\u4E0B\uFF0C\u4FE1\u606F\u7AD9\u7531\u4E0B\u65B9\u603B\u5F00\u5173\u548C\u5404\u9879\u590D\u9009\u6846\u63A7\u5236\u3002\u5BFC\u822A\u56FE\u6807\u900F\u660E\u5EA6\u6309\u4E3B\u9898\u539F\u6837\u663E\u793A\uFF1B\u4EC5\u5728\u201C\u517C\u5BB9\u6027\u4FEE\u590D\u201D\u5F00\u542F\u65F6\u624D\u4F1A\u8986\u76D6\u3002"
    );
    navigationSection.appendChild(navigationHint);
    const globalSearchSetting = makeNavigationSetting("global-search", "\u542F\u7528\u6574\u7406\u4FA0\u5BFC\u822A\u5165\u53E3\uFF08\u6240\u6709\u5BFC\u822A\u6A21\u5F0F\u663E\u793A\uFF09");
    globalSearchSetting.label.style.margin = "12px 0 4px";
    const globalSearchHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u6574\u7406\u4FA0\u73B0\u5728\u662F\u72EC\u7ACB\u5BFC\u822A\u9879\uFF1A\u9ED8\u8BA4\u6253\u5F00\u539F\u5168\u5C40\u641C\u7D22\uFF0C\u4E5F\u53EF\u5207\u6362\u5230\u8D44\u6E90\u7BA1\u7406\u3002\u641C\u7D22\u4E0E\u8D44\u6E90\u6574\u7406\u5171\u7528\u540C\u4E00\u4E2A\u641C\u7D22\u6846\uFF1B\u5173\u95ED\u6B64\u9009\u9879\u4F1A\u9690\u85CF\u5BFC\u822A\u5165\u53E3\u3002"
    );
    navigationSection.append(globalSearchSetting.label, globalSearchHint);
    const navWidthField = makeNode(hostDocument2, "div", "tle-info-width-setting");
    const navWidthLabel = makeNode(hostDocument2, "label", "", "\u5BFC\u822A\u680F\u5BBD\u5EA6\uFF08PC / \u5E73\u677F\uFF09");
    const navWidthInput = hostDocument2.createElement("input");
    navWidthInput.id = "tle-info-nav-width";
    navWidthLabel.htmlFor = navWidthInput.id;
    navWidthInput.type = "range";
    navWidthInput.min = "160";
    navWidthInput.max = "420";
    navWidthInput.step = "2";
    navWidthInput.dataset.tleSetting = "nav-width";
    const navWidthOutput = makeNode(hostDocument2, "output", "tle-nav-width-output", "260px");
    const navWidthHint = makeNode(
      hostDocument2,
      "small",
      "tle-muted",
      "\u6807\u51C6\u548C\u5B8C\u6574\u6A21\u5F0F\u53EF\u8C03\uFF1B\u2264480px \u624B\u673A\u7A84\u5C4F\u56FA\u5B9A\u4E3A 85dvw\uFF0C\u53F3\u4FA7\u4FDD\u7559\u7A7A\u767D\u7528\u4E8E\u6536\u8D77\u5BFC\u822A\u3002"
    );
    navWidthField.append(navWidthLabel, navWidthOutput, navWidthInput, navWidthHint);
    navigationSection.appendChild(navWidthField);
    const informationSection = makeNode(hostDocument2, "section", "tle-section");
    informationSection.appendChild(makeNode(hostDocument2, "strong", "", "\u4FE1\u606F\u7AD9\u9879\u76EE\u8BBE\u7F6E"));
    const informationSettings = makeNode(hostDocument2, "div", "tle-info-settings");
    const informationSettingRows = /* @__PURE__ */ new Map();
    const informationProviders = [
      ["preset", "\u5F53\u524D\u9884\u8BBE", true],
      ["api", "\u5F53\u524D\u6A21\u578B", true],
      ["reasoning", "\u5F53\u524D\u63A8\u7406\u683C\u5F0F", true],
      ["world-info", "\u5168\u5C40\u4E16\u754C\u4E66", true],
      ["theme", "\u5F53\u524D UI \u4E3B\u9898", true],
      ["character", "\u5F53\u524D\u89D2\u8272", true],
      ["character-world-book", "\u5F53\u524D\u89D2\u8272\u4E16\u754C\u4E66", false]
    ];
    for (const [id, labelText, supportsQuick] of informationProviders) {
      const row = makeNode(hostDocument2, "div", "tle-info-setting");
      row.dataset.tleInfoSetting = id;
      row.appendChild(makeNode(hostDocument2, "span", "", labelText));
      const rowControls = {};
      for (const [key, caption] of [["visible", "\u663E\u793A"], ["quick", "\u5FEB\u5207"], ["jump", "\u8DF3\u8F6C"]]) {
        const label = makeNode(hostDocument2, "label", "");
        const input = hostDocument2.createElement("input");
        input.type = "checkbox";
        input.dataset.tleInfoId = id;
        input.dataset.tleInfoOption = key;
        if (key === "quick" && !supportsQuick) {
          input.disabled = true;
          input.title = "\u5F53\u524D\u89D2\u8272\u4E16\u754C\u4E66\u4EC5\u652F\u6301\u8DF3\u8F6C";
        }
        label.append(input, makeNode(hostDocument2, "small", "", caption));
        row.appendChild(label);
        rowControls[key] = input;
      }
      informationSettings.appendChild(row);
      informationSettingRows.set(id, rowControls);
    }
    const streamingShortcutRow = makeNode(hostDocument2, "div", "tle-info-setting");
    streamingShortcutRow.dataset.tleInfoStreamingSetting = "";
    streamingShortcutRow.appendChild(makeNode(hostDocument2, "span", "", "\u6D41\u5F0F\u4F20\u8F93"));
    const streamingShortcutLabel = makeNode(hostDocument2, "label", "");
    const streamingShortcutInput = hostDocument2.createElement("input");
    streamingShortcutInput.type = "checkbox";
    streamingShortcutInput.dataset.tleInfoStreamOption = "enabled";
    streamingShortcutLabel.append(streamingShortcutInput, makeNode(hostDocument2, "small", "", "\u542F\u7528"));
    streamingShortcutRow.appendChild(streamingShortcutLabel);
    informationSettings.appendChild(streamingShortcutRow);
    const informationHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u4FE1\u606F\u7AD9\u7531\u4E0A\u65B9\u5BFC\u822A\u680F\u5C55\u793A\u6A21\u5F0F\u63A7\u5236\uFF1A\u9009\u62E9\u300C\u5B8C\u6574\uFF1A\u56FE\u6807 + \u6587\u5B57 + \u4FE1\u606F\u7AD9\u300D\u5373\u53EF\u5F00\u542F\uFF1B\u5207\u6362\u5230\u6781\u7B80\u6216\u6807\u51C6\u6A21\u5F0F\u4F1A\u81EA\u52A8\u5173\u95ED\u3002\u9996\u6B21\u4F7F\u7528\u65F6\uFF0C\u6240\u6709\u53EF\u7528\u9879\u76EE\u9ED8\u8BA4\u52FE\u9009\u300C\u663E\u793A\u300D\u53CA\u652F\u6301\u7684\u300C\u5FEB\u5207 / \u8DF3\u8F6C\u300D\uFF1B\u4E0D\u9700\u8981\u7684\u9879\u76EE\u53EF\u5728\u4E0B\u65B9\u53D6\u6D88\u3002\u5F53\u524D\u89D2\u8272\u4E16\u754C\u4E66\u4EC5\u652F\u6301\u8DF3\u8F6C\u3002\u300C\u6D41\u5F0F\u4F20\u8F93\u300D\u53EA\u63A7\u5236\u4FE1\u606F\u7AD9\u5FEB\u6377\u590D\u9009\u6846\u7684\u663E\u793A\uFF0C\u4E0D\u6539\u53D8\u9152\u9986\u539F\u751F\u6D41\u5F0F\u72B6\u6001\u3002"
    );
    informationHint.dataset.tleInfoHint = "";
    const informationQuickHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u5FEB\u5207\uFF1A\u70B9\u51FB\u4FE1\u606F\u6253\u5F00\u5C45\u4E2D\u9009\u62E9\u5F39\u7A97\uFF1B\u53F3\u4FA7\u7BAD\u5934\u4ECD\u53EF\u8DF3\u8F6C\u3002\u5206\u7EC4\u6574\u7406\u4E0E\u6279\u91CF\u5220\u9664\u7EDF\u4E00\u8FDB\u5165\u4FA7\u8FB9\u5BFC\u822A\u680F\u300C\u6574\u7406\u4FA0\u300D\u3002User \u8EAB\u4EFD\u5207\u6362\u5DF2\u79FB\u81F3\u5BFC\u822A\u9876\u90E8\u7684 Hello \u95EE\u5019\u6309\u94AE\u3002"
    );
    informationSection.append(informationHint, informationSettings, informationQuickHint);
    const companionActions = makeNode(hostDocument2, "div", "tle-action-group");
    for (const [action, labelText] of [["new", "\u914D\u5957\u4FA0 \xB7 \u4FDD\u5B58\u5F53\u524D"], ["manage", "\u914D\u5957\u4FA0 \xB7 \u7BA1\u7406\u65B9\u6848"]]) {
      const button = makeNode(hostDocument2, "button", "menu_button tle-action", labelText);
      button.type = "button";
      button.dataset.tleCompanionOpen = action;
      companionActions.appendChild(button);
    }
    informationSection.appendChild(companionActions);
    const chatShortcutSection = makeNode(hostDocument2, "section", "tle-section");
    chatShortcutSection.appendChild(makeNode(hostDocument2, "strong", "", "\u5FEB\u6377\u804A\u5929\u6309\u94AE"));
    const chatShortcutField = makeNode(hostDocument2, "div", "tle-select-heading");
    const chatShortcutLabel = makeNode(hostDocument2, "label", "", "\u70B9\u51FB\u540E\u7684\u76EE\u6807");
    const chatShortcutDestination = hostDocument2.createElement("select");
    chatShortcutDestination.classList.add("tle-section-select");
    chatShortcutDestination.id = "tle-engine-chat-shortcut-destination";
    chatShortcutDestination.dataset.tleSetting = "chat-shortcut-destination";
    for (const [value, label] of [
      ["chat", "\u5F53\u524D\u804A\u5929\u754C\u9762\uFF08\u4FDD\u7559\u5F53\u524D\u5BF9\u8BDD\uFF09"],
      ["welcome", "\u6B22\u8FCE\u754C\u9762\uFF08\u5173\u95ED\u5F53\u524D\u804A\u5929\uFF09"]
    ]) {
      const option = hostDocument2.createElement("option");
      option.value = value;
      option.textContent = label;
      chatShortcutDestination.appendChild(option);
    }
    chatShortcutLabel.htmlFor = chatShortcutDestination.id;
    chatShortcutField.append(chatShortcutLabel, chatShortcutDestination);
    const chatShortcutHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u5F53\u524D\u804A\u5929\u6A21\u5F0F\u53EA\u5173\u95ED\u62BD\u5C49\u548C\u5F39\u7A97\uFF1B\u6B22\u8FCE\u754C\u9762\u6A21\u5F0F\u4F1A\u5728\u5173\u95ED\u9762\u677F\u540E\u8C03\u7528\u9152\u9986\u539F\u751F\u300C\u5173\u95ED\u804A\u5929\u300D\u64CD\u4F5C\u3002\u4E0D\u4F1A\u5220\u9664\u804A\u5929\u8BB0\u5F55\u3002"
    );
    chatShortcutSection.append(chatShortcutField, chatShortcutHint);
    const chatSection = makeNode(hostDocument2, "section", "tle-section");
    chatSection.appendChild(makeNode(hostDocument2, "strong", "", "\u804A\u5929\u529F\u80FD"));
    function makeSetting(key, labelText, margin = "12px 0 0") {
      const label = makeNode(hostDocument2, "label", "tle-row");
      const input = hostDocument2.createElement("input");
      input.type = "checkbox";
      input.dataset.tleSetting = key;
      label.style.justifyContent = "flex-start";
      label.style.gap = "10px";
      label.style.margin = margin;
      label.append(input, makeNode(hostDocument2, "span", "", labelText));
      return { label, input };
    }
    const chatToolsSetting = makeSetting("chat-tools-enabled", "\u542F\u7528\u4F1A\u8BDD\u4FA0", "10px 0 0");
    const chatToolsHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9ED8\u8BA4\u5F00\u542F\u3002\u5173\u95ED\u540E\u505C\u7528\u4F1A\u8BDD\u4FA0\u9762\u677F\uFF1B\u82E5\u81EA\u5B9A\u4E49\u5FEB\u6377\u5165\u53E3\u542F\u7528\u4E86\u53CC\u51FB\u6216\u6ED1\u52A8\u6A21\u5F0F\uFF0C\u53F3\u4E0A\u89D2\u4ECD\u4FDD\u7559\u5BF9\u5E94\u89E6\u53D1\u5165\u53E3\u3002"
    );
    const chatToolsDefaultPageField = makeNode(hostDocument2, "div", "tle-select-heading");
    const chatToolsDefaultPageLabel = makeNode(hostDocument2, "label", "", "\u9ED8\u8BA4\u5C55\u5F00\u6807\u7B7E\u9875");
    const chatToolsDefaultPage = hostDocument2.createElement("select");
    chatToolsDefaultPage.id = "tle-engine-chat-tools-default-page";
    chatToolsDefaultPage.classList.add("tle-section-select");
    chatToolsDefaultPage.dataset.tleSetting = "chat-tools-default-page";
    chatToolsDefaultPageLabel.htmlFor = chatToolsDefaultPage.id;
    chatToolsDefaultPageField.append(chatToolsDefaultPageLabel, chatToolsDefaultPage);
    const chatToolsDefaultPageHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u4EC5\u5F71\u54CD\u4E0B\u6B21\u6253\u5F00\u4F1A\u8BDD\u4FA0\uFF1B\u6240\u9009\u9875\u9762\u6682\u4E0D\u53EF\u7528\u65F6\uFF0C\u4F1A\u81EA\u52A8\u56DE\u9000\u5230\u6700\u8FD1\u804A\u5929\u3002"
    );
    const chatToolsStatus = makeNode(hostDocument2, "small", "tle-muted", "");
    chatToolsStatus.dataset.tleChatToolsStatus = "";
    chatToolsStatus.hidden = true;
    chatSection.append(
      chatToolsSetting.label,
      chatToolsHint,
      chatToolsDefaultPageField,
      chatToolsDefaultPageHint,
      chatToolsStatus
    );
    const maskSetting = makeSetting("mask-hero-enabled", "\u542F\u7528\u4F2A\u88C5\u4FA0");
    const maskHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9ED8\u8BA4\u5173\u95ED\u3002\u542F\u7528\u540E\u5728\u4F1A\u8BDD\u4FA0\u4E2D\u663E\u793A\u72EC\u7ACB\u7684\u300C\u4F2A\u88C5\u4FA0\u300D\u9875\u9762\uFF1B\u53EA\u66FF\u6362\u5F53\u524D\u804A\u5929\u7684\u663E\u793A\u5C42\uFF0C\u4E0D\u4FEE\u6539\u804A\u5929\u6587\u4EF6\u3001\u89D2\u8272\u5361\u6216\u539F\u59CB\u6D88\u606F\u6570\u636E\u3002\u5173\u95ED\u65F6\u5378\u9664\u6548\u679C\uFF0C\u4FDD\u7559\u5DF2\u4FDD\u5B58\u65B9\u6848\u3002"
    );
    chatSection.append(maskSetting.label, maskHint);
    const quickActionsSetting = makeSetting("chat-quick-actions-enabled", "\u5728\u4F1A\u8BDD\u4FA0\u6807\u9898\u680F\u663E\u793A\u804A\u5929\u5FEB\u6377\u64CD\u4F5C");
    const quickActionsHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9ED8\u8BA4\u5F00\u542F\u3002\u4F1A\u8BDD\u4FA0\u6807\u9898\u680F\u63D0\u4F9B\u300C\u65B0\u5EFA\u804A\u5929\u300D\u300C\u5173\u95ED\u804A\u5929\u300D\u300C\u7BA1\u7406\u804A\u5929\u6587\u4EF6\u300D\u4E09\u4E2A\u539F\u751F\u64CD\u4F5C\uFF1B\u53EF\u624B\u52A8\u5173\u95ED\uFF0C\u4EC5\u5728\u804A\u5929\u754C\u9762\u6709\u6548\u3002"
    );
    chatSection.append(quickActionsSetting.label, quickActionsHint);
    const scrollSetting = makeSetting("scroll-bottom-enabled", "\u542F\u7528\u56DE\u5E95\u4FA0");
    const scrollHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9ED8\u8BA4\u5F00\u542F\u3002\u79BB\u5F00\u6700\u65B0\u6D88\u606F\u4F4D\u7F6E\u65F6\u663E\u793A\u5FEB\u901F\u56DE\u5230\u5E95\u90E8\u6309\u94AE\uFF1BAI \u56DE\u590D\u671F\u95F4\u4E5F\u4F1A\u663E\u793A\u72B6\u6001\u63D0\u793A\u3002\u5173\u95ED\u540E\u79FB\u9664\u6309\u94AE\u5E76\u505C\u6B62\u76F8\u5173\u6EDA\u52A8\u4E0E\u751F\u6210\u4E8B\u4EF6\u76D1\u542C\u3002"
    );
    chatSection.append(scrollSetting.label, scrollHint);
    const fadeSetting = makeSetting("chat-fade-enabled", "\u542F\u7528\u6E10\u9690\u4FA0 \xB7 \u4E0A\u4E0B\u900F\u660E\u6E10\u9690");
    const fadeHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9ED8\u8BA4\u5173\u95ED\u3002\u81EA\u52A8\u8BC6\u522B #bg1 \u58C1\u7EB8\u4E0E html/body \u4E3B\u9898 CSS \u80CC\u666F\uFF1A\u4E3B\u9898\u660E\u786E\u8BBE\u7F6E CSS \u80CC\u666F\u56FE\uFF08\u5305\u62EC\u6E10\u53D8\uFF09\u65F6\u4F18\u5148\u900F\u51FA\u4E3B\u9898\u80CC\u666F\uFF1B\u666E\u901A\u5E95\u8272\u4E0B\u4ECD\u4F18\u5148\u955C\u50CF\u53EF\u89C1\u58C1\u7EB8\u3002\u4E3B\u9898\u5207\u6362\u540E\u81EA\u52A8\u91CD\u65B0\u8BC6\u522B\uFF0C\u4FDD\u7559\u6D88\u606F\u6BDB\u73BB\u7483\u4E0E\u4E0A\u4E0B\u900F\u660E\u6E10\u9690\uFF0C\u4E0D\u8986\u76D6\u4E3B\u9898\u88C5\u9970\u3002"
    );
    chatSection.append(fadeSetting.label, fadeHint);
    const fadePaddingSetting = makeSetting("chat-fade-bottom-padding", "\u589E\u52A0\u6700\u65B0\u6D88\u606F\u514D\u906E\u6321\u7559\u767D\uFF0870px\uFF09", "10px 0 0 24px");
    const fadePaddingHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9ED8\u8BA4\u52FE\u9009\u3002\u4EC5\u5728\u6E10\u9690\u4FA0\u5F00\u542F\u65F6\uFF0C\u4E3A #chat \u589E\u52A0 padding-block-end: 70px\uFF1B\u53D6\u6D88\u52FE\u9009\u5373\u53EF\u5173\u95ED\u8FD9\u6BB5\u989D\u5916\u7559\u767D\u3002"
    );
    fadePaddingHint.style.marginLeft = "24px";
    chatSection.append(fadePaddingSetting.label, fadePaddingHint);
    const fadeStatus = makeNode(hostDocument2, "small", "tle-muted", "\u6E10\u9690\u4FA0\u9ED8\u8BA4\u5173\u95ED\u3002");
    fadeStatus.dataset.tleFadeStatus = "";
    chatSection.appendChild(fadeStatus);
    const foldSection = makeNode(hostDocument2, "section", "tle-section");
    foldSection.appendChild(makeNode(hostDocument2, "strong", "", "\u6298\u53E0\u4FA0\u8BBE\u7F6E"));
    const foldMasterLabel = makeNode(hostDocument2, "label", "tle-row");
    const foldMasterInput = hostDocument2.createElement("input");
    foldMasterInput.type = "checkbox";
    foldMasterInput.dataset.tleFoldMaster = "";
    foldMasterLabel.append(foldMasterInput, makeNode(hostDocument2, "span", "", "\u542F\u7528\u6298\u53E0\u4FA0"));
    foldSection.appendChild(foldMasterLabel);
    const foldHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u4EC5\u4E3A\u52FE\u9009\u7684\u533A\u57DF\u589E\u52A0\u9152\u9986\u539F\u751F\u6298\u53E0\u6807\u9898\u3002\u9ED8\u8BA4\u5168\u90E8\u5173\u95ED\uFF1B\u4E0D\u4FEE\u6539\u5185\u90E8\u63A7\u4EF6\u503C\u3001\u4E8B\u4EF6\u6216\u8BBE\u7F6E\u903B\u8F91\u3002"
    );
    foldHint.dataset.tleFoldHint = "";
    foldSection.appendChild(foldHint);
    const foldGroups = makeNode(hostDocument2, "div", "tle-fold-options");
    const foldOptionInputs = /* @__PURE__ */ new Map();
    const foldOptionGroups = [
      ["\u7528\u6237\u8BBE\u7F6E", [
        ["user-theme-toggles", "\u754C\u9762\u884C\u4E3A\u8BBE\u7F6E\uFF0819 \u9879\u590D\u9009\u6846\uFF09"],
        ["user-character", "\u89D2\u8272\u5904\u7406"],
        ["user-misc", "\u6742\u9879"],
        ["user-chat", "\u804A\u5929/\u6D88\u606F\u5904\u7406"]
      ]],
      ["\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE", [
        ["preset-model-settings", "\u6A21\u578B\u4E0E\u8BF7\u6C42\u9009\u9879\uFF08\u7EED\u5199\u9884\u586B\u5145\u3001\u601D\u7EF4\u94FE\u3001\u63A8\u7406\u5F3A\u5EA6\u7B49\uFF09"]
      ]]
    ];
    for (const [groupTitle, entries] of foldOptionGroups) {
      const group = makeNode(hostDocument2, "div", "");
      group.appendChild(makeNode(hostDocument2, "strong", "", groupTitle));
      const settings = makeNode(hostDocument2, "div", "tle-rows");
      for (const [key, labelText] of entries) {
        const label = makeNode(hostDocument2, "label", "tle-row");
        const input = hostDocument2.createElement("input");
        input.type = "checkbox";
        input.dataset.tleFoldOption = key;
        label.append(input, makeNode(hostDocument2, "span", "", labelText));
        settings.appendChild(label);
        foldOptionInputs.set(key, input);
      }
      group.appendChild(settings);
      foldGroups.appendChild(group);
    }
    foldSection.appendChild(foldGroups);
    const layoutSection = makeNode(hostDocument2, "section", "tle-section");
    layoutSection.appendChild(makeNode(hostDocument2, "strong", "", "\u5E03\u5C40\u6A21\u5757"));
    const presetLayoutRow = makeNode(hostDocument2, "div", "tle-row");
    presetLayoutRow.append(makeNode(hostDocument2, "span", "", "\u9884\u8BBE\u53CC\u680F\u5DE5\u4F5C\u533A"));
    const presetLayoutStatus = makeNode(hostDocument2, "span", "tle-muted", "\u7B49\u5F85\u9884\u8BBE\u9762\u677F");
    presetLayoutStatus.dataset.tleLayoutPresetStatus = "";
    presetLayoutRow.appendChild(presetLayoutStatus);
    const characterLayoutRow = makeNode(hostDocument2, "div", "tle-row");
    characterLayoutRow.append(makeNode(hostDocument2, "span", "", "\u89D2\u8272\u6D4F\u89C8 / \u7F16\u8F91\u53CC\u680F"));
    const characterLayoutStatus = makeNode(hostDocument2, "span", "tle-muted", "\u7B49\u5F85\u89D2\u8272\u9762\u677F");
    characterLayoutStatus.dataset.tleLayoutCharacterStatus = "";
    characterLayoutRow.appendChild(characterLayoutStatus);
    layoutSection.append(presetLayoutRow, characterLayoutRow);
    const OPTIONAL_DISPLAY = Object.freeze({
      wallpaper: {
        name: "\u{1F3A8} \u4E3B\u9898\u7ED1\u5B9A\u58C1\u7EB8",
        summary: "\u4E3B\u9898\u7ED1\u5B9A\u58C1\u7EB8\uFF0F\u591A\u56FE\u968F\u673A\u5207\u6362\uFF0F\u8DE8\u6587\u4EF6\u5939\u9009\u56FE\uFF0F\u914D\u5957\u4FA0\u8054\u52A8",
        version: "v4.1",
        author: "\u5C0F\u677E\u9F20 & Gemini",
        entry: "\u9152\u9986\u539F\u751F\u300C\u80CC\u666F\u300D\u9762\u677F \u2192 \u9876\u90E8\u5DE5\u5177\u680F \u2192 \u4E3B\u9898\u58C1\u7EB8\u7ED1\u5B9A\u7BA1\u7406\u5668",
        intro: "\u7ED9\u4E0D\u540C UI \u4E3B\u9898\u4FDD\u5B58\u5404\u81EA\u7684\u58C1\u7EB8\u3002\u5207\u6362\u4E3B\u9898\u65F6\uFF0C\u4ECE\u5DF2\u7ED1\u5B9A\u7684\u539F\u751F\u56FE\u5E93\u56FE\u7247\u4E2D\u81EA\u52A8\u9009\u62E9\u80CC\u666F\u3002",
        features: [
          { title: "\u4E3B\u9898\u58C1\u7EB8\u7ED1\u5B9A", items: [
            "\u6BCF\u4E2A UI \u4E3B\u9898\u53EF\u4EE5\u7ED1\u5B9A\u4E00\u5F20\u6216\u591A\u5F20\u80CC\u666F\u56FE\u7247\uFF1B\u5207\u6362\u5230\u5BF9\u5E94\u4E3B\u9898\u65F6\uFF0C\u4ECE\u5DF2\u7ED1\u5B9A\u56FE\u7247\u4E2D\u968F\u673A\u9009\u62E9\u3002",
            "\u4E0D\u9700\u8981\u4E3A\u6BCF\u4F4D\u89D2\u8272\u91CD\u590D\u8BBE\u7F6E\u58C1\u7EB8\uFF0C\u56FE\u7247\u6765\u81EA\u9152\u9986\u539F\u751F\u80CC\u666F\u56FE\u5E93\u3002"
          ] },
          { title: "\u539F\u751F\u56FE\u5E93\u9009\u56FE", items: [
            "\u901A\u8FC7\u300C\u770B\u56FE\u591A\u9009\u300D\u5728\u539F\u751F\u56FE\u5E93\u52FE\u9009\u56FE\u7247\uFF0C\u652F\u6301\u8DE8\u6587\u4EF6\u5939\u7EE7\u7EED\u6311\u9009\u3001\u6279\u91CF\u8FFD\u52A0\u4E0E\u89E3\u7ED1\u3002",
            "\u7BA1\u7406\u9762\u677F\u63D0\u4F9B\u4E3B\u9898\u641C\u7D22\u3001\u91CD\u590D\u56FE\u7247\u8FC7\u6EE4\uFF1B\u9009\u56FE\u65F6\u4E0D\u4F1A\u7ACB\u5373\u5E94\u7528\u58C1\u7EB8\u3002"
          ] },
          { title: "\u914D\u7F6E\u4FDD\u5B58\u4E0E\u8054\u52A8", items: [
            "\u7ED1\u5B9A\u4FE1\u606F\u4FDD\u5B58\u5230\u5168\u5C40\u53D8\u91CF\uFF1B\u811A\u672C\u6682\u505C\u6216\u7248\u672C\u66F4\u65B0\u4E0D\u4F1A\u4E3B\u52A8\u6E05\u7A7A\u8BB0\u5F55\u3002",
            "\u914D\u5957\u4FA0\u5207\u6362 UI \u4E3B\u9898\u540E\uFF0C\u672C\u811A\u672C\u53EF\u8BA9\u80CC\u666F\u8DDF\u968F\u5BF9\u5E94\u4E3B\u9898\u53D8\u5316\u3002"
          ] }
        ],
        steps: [
          "\u5728 TLE \u2192\u300C\u53EF\u9009\u529F\u80FD\u5305\u300D\u627E\u5230\u6B64\u811A\u672C\uFF0C\u70B9\u51FB\u300C\u5B89\u88C5\u5E76\u542F\u7528\u300D\uFF1B\u5DF2\u5B89\u88C5\u65F6\u53EA\u9700\u542F\u7528\u3002\u9996\u6B21\u5B89\u88C5\u540E\u5237\u65B0\u9152\u9986\u3002",
          "\u8FDB\u5165\u9152\u9986\u539F\u751F\u300C\u80CC\u666F\u300D\u9762\u677F\uFF0C\u70B9\u51FB\u9876\u90E8\u5DE5\u5177\u680F\u300C\u{1F3A8} \u4E3B\u9898\u58C1\u7EB8\u7ED1\u5B9A\u7BA1\u7406\u5668\u300D\u3002",
          "\u9009\u62E9\u9700\u8981\u7ED1\u5B9A\u58C1\u7EB8\u7684 UI \u4E3B\u9898\uFF0C\u4E5F\u53EF\u4F7F\u7528\u641C\u7D22\u67E5\u627E\u4E3B\u9898\uFF0C\u7136\u540E\u70B9\u51FB\u300C\u770B\u56FE\u591A\u9009\u300D\u3002",
          "\u5728\u539F\u751F\u56FE\u5E93\u4E2D\u52FE\u9009\u56FE\u7247\uFF1B\u53EF\u4EE5\u66F4\u6362\u6587\u4EF6\u5939\u7EE7\u7EED\u9009\uFF0C\u52FE\u9009\u4E0D\u4EE3\u8868\u7ACB\u5373\u66F4\u6362\u5F53\u524D\u80CC\u666F\u3002",
          "\u70B9\u51FB\u5E95\u90E8\u300C\u8FD4\u56DE\u5E76\u8FFD\u52A0\u300D\uFF0C\u56DE\u5230\u7BA1\u7406\u9762\u677F\u540E\u518D\u70B9\u51FB\u300C\u{1F4BE} \u4FDD\u5B58\u8BBE\u7F6E\u300D\u3002",
          "\u4EE5\u540E\u624B\u52A8\u5207\u6362\u8BE5 UI \u4E3B\u9898\uFF0C\u6216\u8BA9\u914D\u5957\u4FA0\u5207\u6362\u4E3B\u9898\uFF0C\u5DF2\u7ED1\u5B9A\u7684\u58C1\u7EB8\u5C31\u4F1A\u8DDF\u968F\u3002"
        ],
        notes: [
          "\u9700\u5148\u5728\u9152\u9986\u539F\u751F\u80CC\u666F\u56FE\u5E93\u91CC\u51C6\u5907\u53EF\u7528\u56FE\u7247\uFF1B\u804A\u5929\u72EC\u7ACB\u80CC\u666F\u9501\u5B9A\u53EF\u80FD\u8986\u76D6\u5168\u5C40\u80CC\u666F\u3002",
          "\u505C\u7528\u6216\u5378\u8F7D\u811A\u672C\u4E0D\u4F1A\u4E3B\u52A8\u5220\u9664\u539F\u751F\u56FE\u7247\u548C\u7ED1\u5B9A\u4FE1\u606F\uFF1B\u9700\u8981\u6E05\u9664\u7ED1\u5B9A\u8BF7\u5728\u539F\u811A\u672C\u4E2D\u64CD\u4F5C\u3002",
          "TLE \u53EA\u7BA1\u7406\u6B64\u72EC\u7ACB\u811A\u672C\u7684\u5B89\u88C5\u4E0E\u542F\u505C\uFF1B\u7F51\u7EDC\u4E0B\u8F7D\u5148\u7ECF\u8FC7\u6765\u6E90\u3001\u6587\u4EF6\u5927\u5C0F\u4E0E SHA-256 \u6821\u9A8C\u3002"
        ]
      },
      override: {
        name: "\u{1F524} Freesia \u8986\u76D6\u4FA0",
        summary: "\u6C14\u6CE1\u5C45\u4E2D\uFF0F\u81EA\u5B9A\u4E49\u5B57\u4F53\uFF0F\u884C\u9AD8\u4E0E\u5B57\u95F4\u8DDD\uFF0F\u6EDA\u52A8\u6761\u5BBD\u5EA6\u4E0E Gutter\uFF0F\u5934\u50CF\u5B9A\u4F4D",
        version: "v1.88.7",
        author: "\u5C0F\u677E\u9F20 & ChatGPT\uFF08\u5C0F\u677E7\uFF09",
        entry: "\u9152\u9986\u5E95\u680F \u2192 \u6269\u5C55\u83DC\u5355\uFF08\u9B54\u6CD5\u68D2\uFF09\u2192 Freesia \u8986\u76D6\u4FA0",
        intro: "\u72EC\u7ACB\u7684\u4E3B\u9898\u8C03\u6821\u5DE5\u5177\uFF1A\u53EF\u4EE5\u8FB9\u770B\u804A\u5929\u8FB9\u8C03\u6574\u5E03\u5C40\u548C\u5B57\u4F53\u3002\u4E0D\u60F3\u4FEE\u6539\u4E3B\u9898 CSS\uFF0C\u4E5F\u80FD\u4EC5\u5F00\u542F\u5B9E\u65F6\u4F7F\u7528\u3002",
        features: [
          { title: "\u6C14\u6CE1\u5C45\u4E2D\u4E0E\u7559\u767D\u6D4B\u7B97", items: [
            "\u901A\u8FC7\u6ED1\u5757\u8C03\u6574\u804A\u5929\u6D88\u606F\u6B63\u6587\u7684\u5DE6\u53F3\u7559\u767D\uFF0C\u89C2\u5BDF\u6C14\u6CE1/\u6B63\u6587\u7684\u5C45\u4E2D\u6548\u679C\uFF0C\u5E76\u6309\u9700\u9009\u62E9\u6D4B\u7B97\u8303\u56F4\u3002",
            "\u5F00\u542F\u6D4B\u7B97\u65F6\uFF0C\u6700\u591A\u4E3A\u5F53\u524D\u53EF\u89C1\u7684 3 \u6761\u6D88\u606F\u663E\u793A\u8FB9\u754C\u8F85\u52A9\u7EBF\uFF1B\u9000\u51FA\u6D4B\u7B97\u540E\u4E0D\u6301\u7EED\u7ED8\u5236\u8F85\u52A9\u7EBF\u3002"
          ] },
          { title: "\u81EA\u5B9A\u4E49\u5B57\u4F53\u4E0E\u5B57\u4F53\u5E93", items: [
            "\u53EF\u5207\u6362\u73B0\u6709\u5B57\u4F53\u9884\u8BBE\u3001\u6DFB\u52A0\u5728\u7EBF\u5B57\u4F53\u65B9\u6848\uFF0C\u4E5F\u53EF\u4E0A\u4F20 WOFF2\u3001WOFF\u3001TTF\u3001OTF \u5B57\u4F53\u672C\u4F53\u3002",
            "\u652F\u6301\u5B57\u4F53\u9884\u89C8\u3001\u5B9E\u65F6\u4F7F\u7528\u3001\u65B9\u6848\u7BA1\u7406\u4E0E\u5220\u9664\u3002\u672C\u5730\u4E0A\u4F20\u5B57\u4F53\u4FDD\u5B58\u5230\u5F53\u524D\u8BBE\u5907\u7684 IndexedDB\u3002"
          ] },
          { title: "\u6B63\u6587\u6392\u7248\u4E0E\u5B57\u4F53\u6BD4\u4F8B", items: [
            "\u5206\u522B\u8C03\u8282\u6B63\u6587\u884C\u9AD8\u3001\u6587\u5B57\u5B57\u95F4\u8DDD\u3001\u6BB5\u843D\u9996\u884C\u7F29\u8FDB\uFF08\u8DDF\u968F\u4E3B\u9898\u6216 2em\uFF09\uFF0C\u652F\u6301\u5B9E\u65F6\u9884\u89C8\u4E0E\u5E38\u9A7B\u4F7F\u7528\u3002",
            "\u5B57\u4F53\u6BD4\u4F8B\u76F4\u63A5\u8054\u52A8\u9152\u9986\u300C\u7528\u6237\u8BBE\u7F6E\u300D\u91CC\u7684\u539F\u751F\u6570\u503C\uFF0C\u5728 iPhone TT \u5DF2\u53EF\u8C03\u8282\uFF1B\u5B57\u4F53\u6BD4\u4F8B\u4E0D\u5199\u5165\u4E3B\u9898 CSS\u3002"
          ] },
          { title: "\u6EDA\u52A8\u6761\u4E0E\u5934\u50CF\u5B9A\u4F4D", items: [
            "\u8C03\u6574\u804A\u5929\u4E0E\u5168\u5C40\u6EDA\u52A8\u6761\u5BBD\u5EA6\u53CA scrollbar-gutter \u7559\u4F4D\u65B9\u5F0F\uFF1B\u804A\u5929\u5BBD\u5EA6\u3001\u804A\u5929 Gutter \u548C\u5168\u5C40 Gutter \u9002\u914D PC \u4E0E Android\uFF0C\u5168\u5C40\u5BBD\u5EA6\u4EC5\u9002\u914D PC\uFF0C\u907F\u514D\u79FB\u52A8\u7AEF\u5176\u4ED6\u9762\u677F\u88AB\u6324\u538B\u3002",
            "\u5206\u522B\u8C03\u8282 Char \u4E0E User \u5934\u50CF\u7684\u4F4D\u7F6E\uFF0C\u4FBF\u4E8E\u9002\u914D\u4E0D\u540C\u4E3B\u9898\u6392\u7248\u3002"
          ] },
          { title: "\u5B9E\u65F6\u6548\u679C\u4E0E CSS \u5199\u5165", items: [
            "\u70B9\u51FB\u300C\u5B9E\u65F6\u9884\u89C8\u300D\u53EF\u6682\u65F6\u67E5\u770B\u6548\u679C\uFF0C\u6309\u94AE\u4F1A\u53D8\u4E3A\u300C\u53D6\u6D88\u9884\u89C8\u300D\uFF1B\u70B9\u51FB\u300C\u5B9E\u65F6\u4F7F\u7528\u300D\u540E\u53EF\u5E38\u9A7B\uFF0C\u6309\u94AE\u4F1A\u53D8\u4E3A\u300C\u53D6\u6D88\u4F7F\u7528\u300D\u3002",
            "\u5B57\u4F53\u3001\u6392\u7248\u3001\u7559\u767D\u3001\u6EDA\u52A8\u6761\u3001\u5934\u50CF\u53EF\u5206\u522B\u7BA1\u7406\u5B9E\u65F6\u6548\u679C\uFF1B\u4E0D\u5199\u5165 CSS \u4E5F\u80FD\u4F7F\u7528\u3002",
            "\u9700\u8981\u56FA\u5316\u5230\u4E3B\u9898\u65F6\uFF0C\u518D\u5355\u72EC\u4F7F\u7528 CSS \u5199\u5165\u53CA\u64A4\u9500\u529F\u80FD\uFF1B\u6700\u5C0F\u5316\u9762\u677F\u540E\u4ECD\u53EF\u89C2\u5BDF\u804A\u5929\u5E03\u5C40\u3002"
          ] }
        ],
        steps: [
          "\u5728 TLE \u2192\u300C\u53EF\u9009\u529F\u80FD\u5305\u300D\u4E2D\u5B89\u88C5\u5E76\u542F\u7528\u8986\u76D6\u4FA0\uFF1B\u9996\u6B21\u5B89\u88C5\u540E\u5237\u65B0\u9152\u9986\u3002",
          "\u6253\u5F00\u9152\u9986\u5E95\u680F\u6269\u5C55\u83DC\u5355\uFF08\u9B54\u6CD5\u68D2\uFF09\uFF0C\u70B9\u51FB\u300CFreesia \u8986\u76D6\u4FA0\u300D\u3002",
          "\u5728\u5BF9\u5E94\u533A\u57DF\u8C03\u6574\u6C14\u6CE1\u7559\u767D\u3001\u5B57\u4F53\u3001\u884C\u9AD8\u3001\u5B57\u95F4\u8DDD\u3001\u6EDA\u52A8\u6761\u5BBD\u5EA6\u6216\u5934\u50CF\u4F4D\u7F6E\u3002",
          "\u5148\u70B9\u300C\u5B9E\u65F6\u9884\u89C8\u300D\u89C2\u5BDF\u6548\u679C\uFF1B\u8981\u9000\u51FA\u9884\u89C8\uFF0C\u70B9\u540C\u4E00\u4E2A\u6309\u94AE\u4E0A\u7684\u300C\u53D6\u6D88\u9884\u89C8\u300D\u3002",
          "\u8981\u8BA9\u6548\u679C\u6301\u7EED\u751F\u6548\uFF0C\u70B9\u300C\u5B9E\u65F6\u4F7F\u7528\u300D\uFF1B\u4E0D\u518D\u9700\u8981\u65F6\u70B9\u300C\u53D6\u6D88\u4F7F\u7528\u300D\u3002",
          "\u5982\u679C\u662F\u4E3B\u9898\u4F5C\u8005\uFF0C\u518D\u6309\u9700\u8981\u4F7F\u7528\u72EC\u7ACB\u7684\u300C\u5199\u5165\u4E3B\u9898 CSS\u300D\u53CA\u64A4\u9500\u64CD\u4F5C\uFF1B\u5B57\u4F53\u6BD4\u4F8B\u59CB\u7EC8\u901A\u8FC7\u9152\u9986\u539F\u751F\u8BBE\u7F6E\u540C\u6B65\u3002"
        ],
        notes: [
          "\u8986\u76D6\u4FA0\u662F\u72EC\u7ACB\u811A\u672C\uFF0CTLE \u4E0D\u63D0\u4F9B\u5B83\u7684\u8C03\u6821\u754C\u9762\uFF1B\u5165\u53E3\u59CB\u7EC8\u4F4D\u4E8E\u5E95\u680F\u6269\u5C55\u83DC\u5355\u3002",
          "\u672C\u5730\u5B57\u4F53\u53EA\u5728\u5F53\u524D\u6D4F\u89C8\u5668\u6216 TT \u7684\u672C\u5730\u5E93\u4E2D\u4FDD\u5B58\uFF0CPC\u3001Android \u548C iPhone \u4E0D\u4F1A\u81EA\u52A8\u4E92\u76F8\u540C\u6B65\u3002",
          "\u505C\u7528/\u5378\u8F7D\u4E0D\u4F1A\u4E3B\u52A8\u6E05\u7A7A\u5DF2\u5199\u5165\u7684\u4E3B\u9898 CSS \u6216\u5DF2\u5BFC\u5165\u7684\u5B57\u4F53\u6587\u4EF6\u3002",
          "\u90E8\u5206\u5B57\u5F62\u6570\u636E\u5F02\u5E38\u7684\u5B57\u4F53\u53EF\u80FD\u88AB\u6D4F\u89C8\u5668\u62D2\u7EDD\u89E3\u6790\uFF1B\u5168\u5C40\u6EDA\u52A8\u6761\u5BBD\u5EA6\u4EC5\u4F5C\u7528\u4E8E PC\uFF0C\u907F\u514D\u79FB\u52A8\u7AEF\u5185\u90E8\u9762\u677F\u88AB\u6324\u538B\uFF1BAndroid \u7684\u8986\u76D6\u5F0F\u6EDA\u52A8\u6761\u4E0D\u4E00\u5B9A\u4EA7\u751F\u53EF\u89C1\u7684 Gutter \u7559\u767D\u3002"
        ]
      }
    });
    const optionalSection = makeNode(hostDocument2, "section", "tle-section");
    const presetReasoningSetting = makeSetting("preset-reasoning-enabled", "\u9884\u8BBE\u63A8\u7406\u914D\u5957", "10px 0 0");
    const presetReasoningHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9ED8\u8BA4\u5F00\u542F\u3002\u4E3A\u5BF9\u8BDD\u8865\u5168\u9884\u8BBE\u7ED1\u5B9A\u63A8\u7406\u683C\u5F0F\uFF0C\u5207\u6362\u9884\u8BBE\u65F6\u81EA\u52A8\u5E94\u7528\uFF0C\u652F\u6301\u76F4\u63A5\u65B0\u5EFA\u539F\u751F\u63A8\u7406\u683C\u5F0F\u3002\u5173\u95ED\u540E\u505C\u6B62\u81EA\u52A8\u5E94\u7528\u5E76\u79FB\u9664\u5165\u53E3\uFF0C\u4FDD\u7559\u5DF2\u6709\u683C\u5F0F\u53CA\u7ED1\u5B9A\u3002"
    );
    optionalSection.append(presetReasoningSetting.label, presetReasoningHint);
    const groupingSettings = /* @__PURE__ */ new Map([
      ["regex-grouping-enabled", { id: "regex.grouping", name: "\u6B63\u5219\u5206\u7EC4", help: "\u539F\u751F\u6B63\u5219\u5217\u8868\u5206\u7EC4\u3001\u641C\u7D22\u548C\u6279\u91CF\u7BA1\u7406\uFF1B\u9ED8\u8BA4\u5173\u95ED\u3002\u542F\u7528\u524D\u8BF7\u5148\u505C\u7528\u539F\u6B63\u5219\u7BA1\u7406\u811A\u672C\u3002" }],
      ["preset-grouping-enabled", { id: "preset.grouping", name: "\u9884\u8BBE\u5206\u7EC4", help: "\u81EA\u52A8\u8BC6\u522B\u63D0\u793A\u8BCD\u5206\u7EC4\u5E76\u6298\u53E0\uFF0C\u4E0D\u4FEE\u6539\u63D0\u793A\u8BCD\u6570\u636E\uFF1B\u9ED8\u8BA4\u5173\u95ED\u3002\u542F\u7528\u524D\u8BF7\u5148\u505C\u7528\u5176\u4ED6\u4F1A\u64CD\u4F5C\u539F\u751F\u9884\u8BBE\u5217\u8868\u7684\u5206\u7EC4\u3001\u6298\u53E0\u6216\u9690\u85CF\u811A\u672C\uFF0C\u5305\u62EC\u9884\u8BBE\u7ED1\u5B9A\u811A\u672C\u5185\u7F6E\u7684\u540C\u7C7B\u529F\u80FD\uFF1B\u540C\u65F6\u8FD0\u884C\u53EF\u80FD\u5BFC\u81F4\u5206\u7EC4\u6761\u76EE\u65E0\u6CD5\u5C55\u5F00\u6216\u9690\u85CF\u3002" }]
    ]);
    for (const [key, item] of groupingSettings) {
      item.setting = makeSetting(key, item.name, "10px 0 0");
      optionalSection.append(item.setting.label, makeNode(hostDocument2, "p", "tle-muted", item.help));
    }
    const optionalHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u6309\u9700\u4E0B\u8F7D\u72EC\u7ACB\u811A\u672C\uFF0C\u5B89\u88C5\u5230\u9152\u9986\u52A9\u624B\u7684\u5168\u5C40\u811A\u672C\u5E93\u3002\u672A\u5B89\u88C5\u7684\u529F\u80FD\u4E0D\u4F1A\u6267\u884C\uFF1B\u5B89\u88C5\u540E\u4ECD\u53EF\u5728\u9152\u9986\u52A9\u624B\u4E2D\u72EC\u7ACB\u7BA1\u7406\u3002\u4E24\u4E2A\u811A\u672C\u76F8\u4E92\u72EC\u7ACB\uFF1B\u5378\u8F7D\u4E0D\u4F1A\u4E3B\u52A8\u6E05\u9664\u811A\u672C\u4FDD\u5B58\u7684\u58C1\u7EB8\u7ED1\u5B9A\u3001\u5B57\u4F53\u6216\u4E3B\u9898\u6570\u636E\u3002"
    );
    optionalSection.appendChild(optionalHint);
    const optionalList = makeNode(hostDocument2, "div", "tle-optional-package-list");
    const optionalCards = /* @__PURE__ */ new Map();
    const optionalDefinitions = [
      { key: "theme-wallpaper", kind: "wallpaper", details: OPTIONAL_DISPLAY.wallpaper },
      { key: "freesia-override", kind: "override", details: OPTIONAL_DISPLAY.override }
    ];
    for (const definition of optionalDefinitions) {
      const details = definition.details;
      const card = makeNode(hostDocument2, "article", "tle-optional-card");
      card.dataset.tleOptionalCard = definition.key;
      card.dataset.tleOptionalKind = definition.kind;
      if (definition.kind === "override") card.dataset.tleOptionalOverride = "";
      const cardHeader = makeNode(hostDocument2, "header", "tle-optional-card-header");
      const copy = makeNode(hostDocument2, "div", "tle-optional-heading-copy");
      const titleLine = makeNode(hostDocument2, "div", "tle-optional-title-line");
      titleLine.appendChild(makeNode(hostDocument2, "strong", "", details.name));
      copy.append(titleLine, makeNode(hostDocument2, "small", "tle-optional-summary", details.summary));
      const detailsButton = makeNode(hostDocument2, "button", "menu_button tle-optional-more");
      detailsButton.type = "button";
      detailsButton.dataset.tleOptionalKey = definition.key;
      detailsButton.dataset.tleOptionalKind = definition.kind;
      detailsButton.dataset.tleOptionalAction = "details";
      detailsButton.setAttribute("aria-label", "\u66F4\u591A\uFF1A\u67E5\u770B" + details.name + "\u5B8C\u6574\u4ECB\u7ECD\u548C\u4F7F\u7528\u65B9\u5F0F");
      detailsButton.title = "\u66F4\u591A \xB7 \u529F\u80FD\u4E0E\u4F7F\u7528\u8BF4\u660E";
      detailsButton.appendChild(makeNode(hostDocument2, "i", "fa-solid fa-ellipsis"));
      detailsButton.querySelector("i")?.setAttribute("aria-hidden", "true");
      cardHeader.append(copy, detailsButton);
      const meta = makeNode(hostDocument2, "div", "tle-optional-meta");
      meta.append(
        makeNode(hostDocument2, "small", "tle-optional-version", "\u7248\u672C\uFF1A" + details.version + " \xB7 \u4F5C\u8005\uFF1A" + details.author),
        makeNode(hostDocument2, "small", "tle-optional-entry", "\u5165\u53E3\uFF1A" + details.entry)
      );
      const statusNode = makeNode(hostDocument2, "p", "tle-optional-status", "\u6B63\u5728\u68C0\u67E5\u9152\u9986\u52A9\u624B\u811A\u672C\u5E93\u2026");
      statusNode.dataset.tleOptionalStatus = "";
      statusNode.setAttribute("aria-live", "polite");
      const actionGroup = makeNode(hostDocument2, "div", "tle-optional-actions");
      const actionButtons = /* @__PURE__ */ new Map();
      for (const [action, labelText] of [
        ["install", "\u5B89\u88C5\u5E76\u542F\u7528"],
        ["enable", "\u542F\u7528"],
        ["disable", "\u505C\u7528"],
        ["remove", "\u5378\u8F7D\u811A\u672C"],
        ["refresh", "\u5237\u65B0\u72B6\u6001"]
      ]) {
        const button = makeNode(hostDocument2, "button", "menu_button", labelText);
        button.type = "button";
        button.dataset.tleOptionalKey = definition.key;
        button.dataset.tleOptionalKind = definition.kind;
        button.dataset.tleOptionalAction = action;
        button.hidden = action !== "install" && action !== "refresh";
        actionGroup.appendChild(button);
        actionButtons.set(action, button);
      }
      card.append(cardHeader, meta, statusNode, actionGroup);
      optionalList.appendChild(card);
      optionalCards.set(definition.key, { card, statusNode, actionButtons, detailsButton });
    }
    optionalSection.appendChild(optionalList);
    function openOptionalDetails(key, trigger) {
      const details = OPTIONAL_DISPLAY[key === "theme-wallpaper" ? "wallpaper" : "override"];
      if (!quickUIView) {
        status.textContent = "\u529F\u80FD\u8BF4\u660E\u5F39\u7A97\u6682\u4E0D\u53EF\u7528\uFF1AQuick UI \u670D\u52A1\u5C1A\u672A\u8FDE\u63A5\u3002";
        return false;
      }
      const popup = quickUIView.makePanel(details.name + " \xB7 \u529F\u80FD\u4E0E\u4F7F\u7528\u8BF4\u660E", trigger, "optional-details");
      const body = quickUIView.node("div", "tle-optional-detail-content");
      body.append(
        quickUIView.node("p", "", details.intro),
        quickUIView.node("p", "tle-muted", "\u7248\u672C\uFF1A" + details.version + " \xB7 \u4F5C\u8005\uFF1A" + details.author),
        quickUIView.node("p", "tle-muted", "\u5165\u53E3\uFF1A" + details.entry),
        quickUIView.node("strong", "tle-optional-detail-title", "\u4E3B\u8981\u529F\u80FD")
      );
      const addSection = (heading, values, numbered = false) => {
        const group = quickUIView.node("section", "tle-optional-detail-section");
        group.appendChild(quickUIView.node("strong", "", heading));
        const list = quickUIView.node(numbered ? "ol" : "ul");
        for (const value of values) list.appendChild(quickUIView.node("li", "", value));
        group.appendChild(list);
        body.appendChild(group);
      };
      for (const feature of details.features) addSection(feature.title, feature.items);
      addSection("\u4F7F\u7528\u65B9\u6CD5", details.steps, true);
      addSection("\u6CE8\u610F\u4E8B\u9879", details.notes);
      popup.body.appendChild(body);
      return true;
    }
    const compatibilitySection = makeNode(hostDocument2, "section", "tle-section");
    const compatibilityHeading = makeNode(hostDocument2, "b", "", "\u517C\u5BB9\u6027\u4FEE\u590D");
    const compatibilityDrawer = makeInlineDrawer(hostDocument2, "", compatibilityHeading, false);
    compatibilityDrawer.drawer.dataset.tleEngineSection = "compatibility";
    const compatibilityHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u4EC5\u5728\u9047\u5230\u4E3B\u9898\u4FEE\u6539 TLE / \u9152\u9986\u539F\u751F\u5C42\u7EA7\u3001\u9762\u677F\u900F\u660E\u6216\u4FA7\u8FB9\u680F\u6587\u5B57\u770B\u4E0D\u6E05\u65F6\u542F\u7528\u3002\u9ED8\u8BA4\u5168\u90E8\u5173\u95ED\uFF0C\u6B63\u5E38\u4E3B\u9898\u4E0D\u4F1A\u53D7\u5230\u8FD9\u4E9B\u4FEE\u590D\u89C4\u5219\u5F71\u54CD\u3002"
    );
    compatibilityHint.dataset.tleCompatHint = "";
    const compatibilityInputs = /* @__PURE__ */ new Map();
    const compatibilityTextInputs = /* @__PURE__ */ new Map();
    compatibilityDrawer.content.appendChild(compatibilityHint);
    function makeCompatibilityCheckbox(key, labelText, helpText, marginTop = "12px") {
      const label = makeNode(hostDocument2, "label", "tle-row");
      label.style.justifyContent = "flex-start";
      label.style.gap = "10px";
      label.style.marginTop = marginTop;
      const input = hostDocument2.createElement("input");
      input.type = "checkbox";
      input.dataset.tleCompatSetting = key;
      label.append(input, makeNode(hostDocument2, "span", "", labelText));
      compatibilityDrawer.content.append(label, makeNode(hostDocument2, "p", "tle-muted", helpText));
      compatibilityInputs.set(key, input);
      return input;
    }
    makeCompatibilityCheckbox(
      "layerRepair",
      "\u6062\u590D\u9152\u9986 / TLE \u6807\u51C6\u5C42\u7EA7",
      "\u5F3A\u5236\u6062\u590D\uFF1A#left-nav-panel / .fillRight = 3000\uFF1B#top-bar / #top-settings-holder = 3005\uFF1BTLE \u5F15\u64CE\u9762\u677F = 3006\uFF1B\u666E\u901A .drawer-content.openDrawer / .popup = auto\uFF1B\u8865\u5168\u7BA1\u7406\u5668 = 3010\u3002",
      "10px"
    );
    makeCompatibilityCheckbox(
      "navigationRepair",
      "\u4FEE\u590D\u4FA7\u8FB9\u5BFC\u822A\u6309\u94AE\u5BBD\u5EA6\u4E0E\u56FE\u6807\u53EF\u89C1\u6027",
      "\u9ED8\u8BA4\u5173\u95ED\uFF0C\u4EC5\u7528\u4E8E\u56FE\u6807\u88AB\u4E3B\u9898\u9690\u85CF\u3001\u62C9\u5BBD\u6216\u70B9\u51FB\u533A\u57DF\u9519\u4F4D\u7684\u60C5\u51B5\u3002\u6B63\u5E38\u4E3B\u9898\u4E0D\u8981\u5F00\u542F\uFF1A\u6B64\u4FEE\u590D\u4F1A\u5F3A\u5236\u8C03\u6574\u6309\u94AE\u4E0E\u56FE\u6807\u5C3A\u5BF8\uFF0C\u53EF\u80FD\u9020\u6210\u56FE\u6587\u9519\u4F4D\u3002\u5173\u95ED\u540E\u4E0D\u5E72\u9884\u4E3B\u9898\u539F\u6709\u900F\u660E\u5EA6\u3002"
    );
    const opacityField = makeNode(hostDocument2, "div", "tle-info-width-setting");
    opacityField.dataset.tleCompatNavOpacity = "";
    opacityField.hidden = true;
    const opacityLabel = makeNode(hostDocument2, "label", "", "\u6062\u590D\u5BFC\u822A\u56FE\u6807\u900F\u660E\u5EA6");
    opacityLabel.htmlFor = "tle-nav-icon-opacity";
    const opacityOutput = makeNode(hostDocument2, "output", "", "70%");
    opacityOutput.dataset.tleNavIconOpacityValue = "";
    const opacityInput = hostDocument2.createElement("input");
    opacityInput.id = "tle-nav-icon-opacity";
    opacityInput.type = "range";
    opacityInput.min = "0.4";
    opacityInput.max = "1";
    opacityInput.step = "0.05";
    opacityInput.value = "0.7";
    opacityInput.dataset.tleCompatSetting = "navIconOpacity";
    opacityInput.setAttribute("aria-label", "\u5BFC\u822A\u56FE\u6807\u517C\u5BB9\u4FEE\u590D\u900F\u660E\u5EA6");
    opacityField.append(
      opacityLabel,
      opacityOutput,
      opacityInput,
      makeNode(
        hostDocument2,
        "small",
        "tle-muted",
        "\u4EC5\u5728\u672C\u9879\u517C\u5BB9\u4FEE\u590D\u5F00\u542F\u540E\u751F\u6548\u3002\u9ED8\u8BA4 70%\uFF0C\u53EF\u8C03 40%\u2013100%\uFF0C\u5B9E\u65F6\u9884\u89C8\uFF1B\u4E0D\u4F1A\u6539\u53D8\u4E3B\u9898\u8D34\u56FE\u3002"
      )
    );
    compatibilityDrawer.content.appendChild(opacityField);
    compatibilityInputs.set("navIconOpacity", opacityInput);
    makeCompatibilityCheckbox(
      "structureRepair",
      "\u4FEE\u590D\u804A\u5929\u533A / \u5E95\u680F\u7EDD\u5BF9\u5B9A\u4F4D\u51B2\u7A81",
      "\u4EC5\u5728\u4E3B\u9898\u5C06 #chat \u6216 #form_sheld \u8BBE\u4E3A absolute / fixed\uFF0C\u5BFC\u81F4\u804A\u5929\u533A\u8131\u79BB Flex \u5E03\u5C40\u6216\u5E95\u680F\u8DD1\u4F4D\u65F6\u542F\u7528\u3002\u6062\u590D\u4E24\u4E2A\u6838\u5FC3\u5BB9\u5668\u7684\u6B63\u5E38\u5E03\u5C40\u6D41\uFF1B\u4E0D\u626B\u63CF\u4E3B\u9898 CSS\uFF0C\u4E0D\u4FEE\u6539\u6D88\u606F\u5185\u90E8\u5B9A\u4F4D\u3001\u80CC\u666F\u3001\u6BDB\u73BB\u7483\u3001Mask \u6216\u6E10\u9690\u6548\u679C\u3002\u9ED8\u8BA4\u5173\u95ED\uFF0C\u4E0D\u5199\u5165\u957F\u671F\u8BBE\u7F6E\uFF1B\u5207\u6362 UI \u4E3B\u9898\u65F6\u81EA\u52A8\u5173\u95ED\u3002"
    );
    makeCompatibilityCheckbox(
      "panelBackground",
      "\u4FEE\u590D TLE \u9762\u677F\u900F\u660E\u80CC\u666F",
      "\u53EA\u5904\u7406 TLE \u81EA\u5DF1\u7684\u4FA7\u8FB9\u5BFC\u822A\u548C\u5F15\u64CE\u9762\u677F\u3002\u5F00\u542F\u540E\u624D\u4F1A\u8986\u76D6\u80CC\u666F\u8272\uFF0C\u4E0D\u5F71\u54CD\u6B63\u5E38\u4E3B\u9898\u7684\u539F\u6709\u914D\u8272\u3002"
    );
    const backgroundModeField = makeNode(hostDocument2, "div", "tle-info-width-setting");
    backgroundModeField.style.marginTop = "10px";
    const backgroundModeLabel = makeNode(hostDocument2, "label", "", "\u80CC\u666F\u989C\u8272\u6765\u6E90");
    backgroundModeLabel.htmlFor = "tle-compat-panel-bg-mode";
    const backgroundMode = hostDocument2.createElement("select");
    backgroundMode.id = "tle-compat-panel-bg-mode";
    backgroundMode.classList.add("tle-section-select");
    backgroundMode.dataset.tleCompatSetting = "panelBackgroundMode";
    for (const [value, labelText] of [
      ["smart", "SmartThemeBlurTintColor\uFF08\u5B9E\u8272\uFF09"],
      ["custom", "\u81EA\u5B9A\u4E49\u989C\u8272"]
    ]) {
      const option = hostDocument2.createElement("option");
      option.value = value;
      option.textContent = labelText;
      backgroundMode.appendChild(option);
    }
    backgroundModeField.append(backgroundModeLabel, backgroundMode);
    compatibilityDrawer.content.appendChild(backgroundModeField);
    compatibilityInputs.set("panelBackgroundMode", backgroundMode);
    const customColorRow = makeNode(hostDocument2, "div", "");
    customColorRow.dataset.tleCompatCustomColor = "";
    customColorRow.hidden = true;
    customColorRow.style.marginTop = "10px";
    const backgroundColorLabel = makeNode(hostDocument2, "label", "", "\u81EA\u5B9A\u4E49\u9762\u677F\u989C\u8272");
    backgroundColorLabel.htmlFor = "tle-compat-panel-bg-color";
    const backgroundColorControls = makeNode(hostDocument2, "div", "");
    backgroundColorControls.style.display = "flex";
    backgroundColorControls.style.alignItems = "center";
    backgroundColorControls.style.gap = "8px";
    backgroundColorControls.style.marginTop = "6px";
    const backgroundColorInput = hostDocument2.createElement("input");
    backgroundColorInput.id = "tle-compat-panel-bg-color";
    backgroundColorInput.type = "color";
    backgroundColorInput.dataset.tleCompatSetting = "panelBackgroundColor";
    backgroundColorInput.value = "#282027";
    backgroundColorInput.setAttribute("aria-label", "\u81EA\u5B9A\u4E49\u9762\u677F\u989C\u8272");
    const backgroundColorHex = hostDocument2.createElement("input");
    backgroundColorHex.type = "text";
    backgroundColorHex.className = "text_pole";
    backgroundColorHex.dataset.tleCompatSetting = "panelBackgroundColor";
    backgroundColorHex.value = "#282027";
    backgroundColorHex.maxLength = 7;
    backgroundColorHex.inputMode = "text";
    backgroundColorHex.spellcheck = false;
    backgroundColorHex.setAttribute("aria-label", "\u81EA\u5B9A\u4E49\u9762\u677F\u989C\u8272 HEX");
    backgroundColorControls.append(backgroundColorInput, backgroundColorHex);
    customColorRow.append(
      backgroundColorLabel,
      backgroundColorControls,
      makeNode(
        hostDocument2,
        "small",
        "tle-muted",
        "\u652F\u6301 #RRGGBB\u3002\u989C\u8272\u53EA\u5728\u201C\u4FEE\u590D TLE \u9762\u677F\u900F\u660E\u80CC\u666F\u201D\u5F00\u542F\u4E14\u6765\u6E90\u9009\u62E9\u201C\u81EA\u5B9A\u4E49\u989C\u8272\u201D\u65F6\u751F\u6548\u3002"
      )
    );
    compatibilityDrawer.content.appendChild(customColorRow);
    const backgroundColor = { input: backgroundColorInput, textInput: backgroundColorHex };
    compatibilityInputs.set("panelBackgroundColor", backgroundColorInput);
    compatibilityTextInputs.set("panelBackgroundColor", backgroundColorHex);
    makeCompatibilityCheckbox(
      "navTextEnabled",
      "\u81EA\u5B9A\u4E49\u4FA7\u8FB9\u680F\u6587\u5B57\u989C\u8272",
      "\u4EC5\u8986\u76D6\u4FA7\u8FB9\u680F\u95EE\u5019\u8BED\u3001\u5BFC\u822A\u540D\u79F0\u3001\u4FE1\u606F\u7AD9\u548C\u5F15\u64CE\u5165\u53E3\u6587\u5B57\uFF0C\u4EE5\u53CA TLE \u81EA\u5DF1\u7684\u680F\u5185\u6309\u94AE\u3002\u4E0D\u4F1A\u4FEE\u6539\u539F\u751F\u5BFC\u822A\u56FE\u6807\u3001\u804A\u5929\u6B63\u6587\u6216\u5176\u4ED6\u9762\u677F\u3002\u5173\u95ED\u5373\u6062\u590D\u4E3B\u9898\u989C\u8272\u3002"
    );
    const navTextFields = makeNode(hostDocument2, "div", "");
    navTextFields.dataset.tleCompatNavTextFields = "";
    navTextFields.hidden = true;
    const navTextColorLabel = makeNode(hostDocument2, "label", "", "\u6587\u5B57\u989C\u8272");
    navTextColorLabel.htmlFor = "tle-compat-nav-text-color";
    const navTextColorControls = makeNode(hostDocument2, "div", "");
    navTextColorControls.style.display = "flex";
    navTextColorControls.style.alignItems = "center";
    navTextColorControls.style.gap = "8px";
    navTextColorControls.style.marginTop = "6px";
    const navTextColorInput = hostDocument2.createElement("input");
    navTextColorInput.id = "tle-compat-nav-text-color";
    navTextColorInput.type = "color";
    navTextColorInput.dataset.tleCompatSetting = "navTextColor";
    navTextColorInput.value = "#ffffff";
    navTextColorInput.setAttribute("aria-label", "\u4FA7\u8FB9\u680F\u6587\u5B57\u989C\u8272");
    const navTextColorHex = hostDocument2.createElement("input");
    navTextColorHex.type = "text";
    navTextColorHex.className = "text_pole";
    navTextColorHex.dataset.tleCompatSetting = "navTextColor";
    navTextColorHex.maxLength = 7;
    navTextColorHex.value = "#ffffff";
    navTextColorHex.spellcheck = false;
    navTextColorHex.setAttribute("aria-label", "\u4FA7\u8FB9\u680F\u6587\u5B57\u989C\u8272 HEX");
    navTextColorControls.append(navTextColorInput, navTextColorHex);
    navTextFields.append(
      navTextColorLabel,
      navTextColorControls,
      makeNode(
        hostDocument2,
        "small",
        "tle-muted",
        "\u652F\u6301 #RRGGBB\uFF0C\u5B9E\u65F6\u751F\u6548\u3002\u6DF1\u8272\u80CC\u666F\u53EF\u5148\u5C1D\u8BD5 #FFFFFF\uFF1B\u8BBE\u7F6E\u8DE8\u5237\u65B0\u4FDD\u7559\u3002"
      )
    );
    compatibilityDrawer.content.appendChild(navTextFields);
    const navTextColor = { input: navTextColorInput, textInput: navTextColorHex };
    compatibilityInputs.set("navTextColor", navTextColorInput);
    compatibilityTextInputs.set("navTextColor", navTextColorHex);
    compatibilitySection.appendChild(compatibilityDrawer.drawer);
    const engineStateSection = makeNode(hostDocument2, "section", "tle-section");
    const engineStateRow = makeNode(hostDocument2, "div", "tle-row");
    const coreSafetyStatus = makeNode(hostDocument2, "span", "tle-muted", "Core \u529F\u80FD\u5305\u6B63\u5E38\u8FD0\u884C\u3002");
    coreSafetyStatus.dataset.tleStatus = "";
    engineStateRow.append(makeNode(hostDocument2, "strong", "", "\u5F15\u64CE\u72B6\u6001"), coreSafetyStatus);
    const coreSafetyHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "Core \u529F\u80FD\u5305\u53EF\u72EC\u7ACB\u6682\u505C\u6216\u6062\u590D\uFF1B\u7D27\u6025\u6062\u590D\u53EA\u5378\u8F7D\u5F53\u524D\u9875\u9762 Core\uFF0C\u4E0D\u4FEE\u6539 Loader \u6216 Bootstrap\u3002"
    );
    const coreSafetyActions = makeNode(hostDocument2, "div", "tle-action-group");
    const coreSafetyButtons = /* @__PURE__ */ new Map();
    for (const [action, label] of [
      ["pause-core", "\u6682\u505C\u5168\u90E8\u529F\u80FD\u5305"],
      ["resume-core", "\u6062\u590D\u5168\u90E8\u529F\u80FD\u5305"],
      ["emergency-restore", "\u7D27\u6025\u6062\u590D\u539F\u751F\u754C\u9762"]
    ]) {
      const button = makeNode(hostDocument2, "button", "menu_button tle-action", label);
      button.type = "button";
      button.dataset.tleDiagnosticsAction = action;
      coreSafetyActions.appendChild(button);
      coreSafetyButtons.set(action, button);
    }
    engineStateSection.append(engineStateRow, coreSafetyHint, coreSafetyActions);
    const diagnosticsSection = makeNode(hostDocument2, "section", "tle-section");
    const diagnosticsHeading = makeNode(hostDocument2, "b", "", "\u5F15\u64CE\u4F53\u68C0\u4EEA");
    const diagnosticsDrawer = makeInlineDrawer(hostDocument2, "", diagnosticsHeading, false);
    diagnosticsDrawer.drawer.dataset.tleEngineSection = "diagnostics";
    const diagnosticsHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u6B63\u5E38\u6A21\u5F0F\u4E0D\u663E\u793A\u60AC\u6D6E\u6309\u94AE\uFF0C\u4E5F\u4E0D\u76D1\u542C\u9875\u9762\u8FD0\u884C\u9519\u8BEF\u3002\u4EC5\u5728\u8BCA\u65AD\u6A21\u5F0F\u5F00\u542F\u671F\u95F4\u8BB0\u5F55\u6700\u8FD1 30 \u6761\u9519\u8BEF\uFF1B\u5173\u95ED\u540E\u7ACB\u5373\u505C\u6B62\u76D1\u542C\u5E76\u79FB\u9664\u60AC\u6D6E\u6309\u94AE\u3002"
    );
    const diagnosticsGroups = makeNode(hostDocument2, "div", "");
    const diagnosticModeLabel = makeNode(hostDocument2, "label", "tle-row");
    const diagnosticModeInput = hostDocument2.createElement("input");
    diagnosticModeInput.type = "checkbox";
    diagnosticModeInput.dataset.tleDiagnosticEnabled = "";
    diagnosticModeLabel.append(diagnosticModeInput, makeNode(hostDocument2, "span", "", "\u8BCA\u65AD\u6A21\u5F0F\uFF08\u5F00\u542F\u540E\u663E\u793A\u60AC\u6D6E\u8BCA\u65AD\u6309\u94AE\uFF09"));
    const diagnosticsStatus = makeNode(hostDocument2, "small", "tle-muted");
    diagnosticsStatus.dataset.tleDiagnosticsStatus = "";
    const diagnosticReportHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u60AC\u6D6E\u6309\u94AE\u5355\u51FB\u5373\u53EF\u91C7\u96C6\u5E76\u590D\u5236\u5B8C\u6574\u62A5\u544A\u3002\u62A5\u544A\u5305\u542B\u8BBE\u5907/\u5BBF\u4E3B/\u89C6\u53E3\u3001TLE \u6A21\u5757\u3001\u659C\u6760\u547D\u4EE4\u63A5\u53E3\u3001\u5E03\u5C40\u5C42\u7EA7\u4E0E\u8FD1\u671F\u9519\u8BEF\uFF1B\u4E0D\u4F1A\u6536\u96C6\u804A\u5929\u6B63\u6587\u3001\u63D0\u793A\u8BCD\u3001\u89D2\u8272\u8BBE\u5B9A\u3001\u8868\u5355\u5185\u5BB9\u6216\u5BC6\u94A5\u3002"
    );
    const performanceActions = makeNode(hostDocument2, "div", "tle-action-group");
    const diagnosticActionButtons = /* @__PURE__ */ new Map();
    for (const [action, label] of [
      ["start-performance-sample", "\u5F00\u59CB\u6027\u80FD\u91C7\u6837"],
      ["stop-performance-sample", "\u505C\u6B62\u5E76\u5BFC\u51FA\u6027\u80FD\u62A5\u544A"]
    ]) {
      const button = makeNode(hostDocument2, "button", "menu_button tle-action", label);
      button.type = "button";
      button.dataset.tleDiagnosticsAction = action;
      performanceActions.appendChild(button);
      diagnosticActionButtons.set(action, button);
    }
    const diagnosticsPerformanceHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u6027\u80FD\u91C7\u6837\u9ED8\u8BA4\u5173\u95ED\uFF1B\u5F00\u542F\u540E\u7EDF\u8BA1\u5168\u90E8\u5DF2\u4EA4\u4ED8\u957F\u5E27\u7684\u811A\u672C\u6765\u6E90\u3001\u51FD\u6570\u3001\u6267\u884C\u5165\u53E3\u548C\u5E03\u5C40\u8017\u65F6\uFF0C\u4EE5\u53CA TLE \u5DF2\u57CB\u70B9\u540C\u6B65\u5DE5\u4F5C\u3002\u6D4F\u89C8\u5668\u672A\u63D0\u4F9B\u5F52\u56E0\u65F6\u4FDD\u7559\u672A\u77E5\uFF1B\u4E0D\u8BFB\u53D6\u804A\u5929\u5185\u5BB9\u3002"
    );
    const diagnosticsActions = makeNode(hostDocument2, "div", "tle-action-group");
    for (const [action, label] of [
      ["copy-diagnostic", "\u590D\u5236\u8BCA\u65AD\u62A5\u544A"],
      ["open-debugger", "\u6253\u5F00\u8C03\u8BD5\u53F0"],
      ["clear-diagnostic-errors", "\u6E05\u7A7A\u9519\u8BEF\u8BB0\u5F55"]
    ]) {
      const button = makeNode(hostDocument2, "button", "menu_button tle-action", label);
      button.type = "button";
      button.dataset.tleDiagnosticsAction = action;
      diagnosticsActions.appendChild(button);
      diagnosticActionButtons.set(action, button);
    }
    const diagnosticsRetentionHint = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u9519\u8BEF\u8BB0\u5F55\u4EC5\u4FDD\u5B58\u5728\u5F53\u524D\u9875\u9762\u5185\u5B58\u4E2D\uFF0C\u6700\u591A\u4FDD\u7559\u6700\u8FD1 30 \u6761\u3002"
    );
    const diagnosticErrorSummary = makeNode(hostDocument2, "b", "", "\u9519\u8BEF\u8BB0\u5F55\uFF080\uFF09");
    const diagnosticErrorDrawer = makeInlineDrawer(hostDocument2, "tle-diagnostics-error-details", diagnosticErrorSummary, false);
    const diagnosticErrorList = makeNode(hostDocument2, "ol", "tle-diagnostics-errors");
    diagnosticErrorList.dataset.tleDiagnosticsErrors = "";
    diagnosticErrorDrawer.content.appendChild(diagnosticErrorList);
    const diagnosticReportOutputSummary = makeNode(hostDocument2, "b", "", "\u62A5\u544A\u8F93\u51FA");
    const diagnosticReportOutputDrawer = makeInlineDrawer(hostDocument2, "tle-diagnostics-report-output", diagnosticReportOutputSummary, false);
    const diagnosticOutput = hostDocument2.createElement("textarea");
    diagnosticOutput.readOnly = true;
    diagnosticOutput.rows = 8;
    diagnosticOutput.spellcheck = false;
    diagnosticOutput.className = "text_pole textarea_compact tle-diagnostics-output";
    diagnosticOutput.dataset.tleDiagnosticsOutput = "";
    diagnosticOutput.placeholder = "\u8BCA\u65AD\u62A5\u544A\u6216\u6027\u80FD\u62A5\u544A\u4F1A\u5728\u6B64\u5904\u63D0\u4F9B\uFF1B\u5982\u679C\u6D4F\u89C8\u5668\u4E0D\u5141\u8BB8\u81EA\u52A8\u590D\u5236\uFF0C\u53EF\u5728\u8FD9\u91CC\u624B\u52A8\u9009\u62E9\u590D\u5236\u3002";
    diagnosticReportOutputDrawer.content.appendChild(diagnosticOutput);
    const hostEnvironmentHeading = makeNode(hostDocument2, "strong", "", "\u5BBF\u4E3B\u73AF\u5883");
    const iframeHostRow = makeNode(hostDocument2, "div", "tle-row");
    iframeHostRow.append(makeNode(hostDocument2, "span", "", "iframe \u5BBF\u4E3B\u8BBF\u95EE"));
    const iframeHostStatus = makeNode(hostDocument2, "span", "", hostWindow2 ? "\u5DF2\u8FDE\u63A5" : "\u672A\u8FDE\u63A5");
    iframeHostStatus.dataset.tleHostWindowStatus = "";
    iframeHostRow.appendChild(iframeHostStatus);
    const mainDocumentRow = makeNode(hostDocument2, "div", "tle-row");
    mainDocumentRow.append(makeNode(hostDocument2, "span", "", "\u4E3B\u9875\u9762 document"));
    const mainDocumentStatus = makeNode(hostDocument2, "span", "", hostDocument2?.documentElement ? "\u5DF2\u8FDE\u63A5" : "\u672A\u8FDE\u63A5");
    mainDocumentStatus.dataset.tleHostDocumentStatus = "";
    mainDocumentRow.appendChild(mainDocumentStatus);
    diagnosticsGroups.append(
      diagnosticModeLabel,
      diagnosticsStatus,
      diagnosticReportHint,
      performanceActions,
      diagnosticsPerformanceHint,
      diagnosticsActions,
      diagnosticsRetentionHint,
      diagnosticErrorDrawer.drawer,
      diagnosticReportOutputDrawer.drawer,
      hostEnvironmentHeading,
      iframeHostRow,
      mainDocumentRow
    );
    diagnosticsDrawer.content.append(diagnosticsHint, diagnosticsGroups);
    diagnosticsSection.appendChild(diagnosticsDrawer.drawer);
    const moduleHealthSummary = makeNode(hostDocument2, "small", "tle-module-health-summary", "\u7B49\u5F85\u8BFB\u53D6");
    moduleHealthSummary.dataset.tleModuleHealthSummary = "";
    const moduleTitle = makeNode(hostDocument2, "b", "", "\u6A21\u5757\u5185\u90E8\u7248\u672C");
    const moduleHealthDrawer = makeInlineDrawer(hostDocument2, "tle-module-details", [moduleTitle, moduleHealthSummary], false);
    moduleHealthDrawer.drawer.dataset.tleEngineSection = "module-versions";
    const moduleHealth = makeNode(hostDocument2, "div", "tle-module-health");
    moduleHealth.dataset.tleModuleHealth = "";
    const moduleHeader = makeNode(hostDocument2, "div", "tle-module-health-header");
    moduleHeader.dataset.tleModuleHealthHeader = "";
    moduleHeader.append(
      makeNode(hostDocument2, "span", "", "\u540D\u79F0"),
      makeNode(hostDocument2, "span", "", "\u7248\u672C\u53F7"),
      makeNode(hostDocument2, "span", "", "\u72B6\u6001")
    );
    const modules = makeNode(hostDocument2, "div", "tle-module-health-list");
    modules.dataset.tleModuleHealthItems = "";
    const moduleActions = makeNode(hostDocument2, "div", "tle-action-group");
    const refreshButton = makeNode(hostDocument2, "button", "menu_button", "\u5237\u65B0\u6A21\u5757\u72B6\u6001");
    refreshButton.type = "button";
    refreshButton.dataset.tleEngineRefresh = "";
    const updateButton = makeNode(hostDocument2, "button", "menu_button", "\u68C0\u67E5\u5E76\u4FEE\u590D\u529F\u80FD\u5305");
    updateButton.type = "button";
    updateButton.dataset.tleEngineUpdate = "";
    moduleActions.append(refreshButton, updateButton);
    const moduleUpdated = makeNode(
      hostDocument2,
      "p",
      "tle-muted",
      "\u663E\u793A\u5F53\u524D\u66F4\u65B0\u901A\u9053\u7684\u72EC\u7ACB\u529F\u80FD\u5305\u53CA\u5B50\u6A21\u5757\u5185\u90E8\u7248\u672C\uFF1B\u53EA\u8BFB\u68C0\u67E5\uFF0C\u4E0D\u6267\u884C\u542F\u505C\u6216\u8BBE\u7F6E\u64CD\u4F5C\u3002"
    );
    moduleUpdated.dataset.tleModuleHealthUpdated = "";
    moduleHealthDrawer.content.append(moduleHeader, modules, moduleActions, moduleUpdated);
    moduleHealth.appendChild(moduleHealthDrawer.drawer);
    updateGrid.appendChild(moduleHealth);
    const status = makeNode(hostDocument2, "div", "tle-muted tle-engine-status");
    status.dataset.tleEngineStatus = "";
    status.setAttribute("role", "status");
    const footer = makeNode(hostDocument2, "footer", "tle-muted tle-author-credit");
    footer.setAttribute("aria-label", "TLE \u4F5C\u8005\u7F72\u540D");
    footer.appendChild(makeNode(hostDocument2, "small", "", "\u5C0F\u677E\u9F20 & ChatGPT\uFF08\u5C0F\u677E7\uFF09 \xB7 Tavern Layout Engine"));
    function wrapSectionInDrawer(section, key, title, expanded = false) {
      const disclosure = makeInlineDrawer(
        hostDocument2,
        "tle-engine-" + key + "-details",
        makeNode(hostDocument2, "b", "", title),
        expanded
      );
      disclosure.drawer.dataset.tleEngineSection = key;
      for (const child of [...section.childNodes]) {
        if (child.nodeType === 1 && child.tagName === "STRONG") continue;
        disclosure.content.appendChild(child);
      }
      section.replaceChildren(disclosure.drawer);
      return disclosure;
    }
    wrapSectionInDrawer(chatSection, "chat", "\u804A\u5929\u754C\u9762\u529F\u80FD", true);
    wrapSectionInDrawer(informationSection, "information", "\u4FA7\u680F\u4FE1\u606F\u7AD9\u8BBE\u7F6E", false);
    wrapSectionInDrawer(foldSection, "fold", "\u6298\u53E0\u4FA0\u8BBE\u7F6E", false);
    wrapSectionInDrawer(optionalSection, "optional", "\u53EF\u9009\u529F\u80FD\u5305", false);
    panel.append(
      header,
      updateSection,
      engineStateSection,
      homeSection,
      navigationInteractionSection,
      chatShortcutSection,
      chatSection,
      navigationSection,
      informationSection,
      optionalSection,
      foldSection,
      layoutSection,
      compatibilitySection,
      diagnosticsSection,
      status,
      footer
    );
    let destroyed = false;
    let busy = false;
    let presetReasoningBusy = false;
    let groupingBusy = false;
    let lease = null;
    const unmount = uiRoot.mountToBody(panel);
    const unregisterSurface = surfaces.register("engine-hub", panel);
    const unregisterRoute = router.register("engine-hub", () => isDrawerOpen() ? close() : open());
    const unregisterNavigation = navigation.register({
      id: "engine-hub",
      label: "Engine Hub",
      icon: "tle-engine-mark",
      routeId: "engine-hub",
      order: 5,
      placement: "after-info"
    });
    function refreshUpdateManagement() {
      if (destroyed) return false;
      const updateState = options.updateManagement?.getStatus?.() || null;
      updateCoreVersion.textContent = updateState?.coreVersion ? "v" + updateState.coreVersion : "\u672A\u8BC6\u522B";
      updateSummary.textContent = updateState?.coreVersion ? "v" + updateState.coreVersion + " \xB7 " + (updateState.channel === "test" ? "Test \u901A\u9053" : "Stable \u901A\u9053") : "\u7B49\u5F85 Loader \u8FDE\u63A5";
      updateAlert.hidden = updateState?.updateAvailable !== true;
      const channel = updateState?.channel;
      historyButton.hidden = !["test", "stable"].includes(channel) || typeof options.updateManagement?.getUpdateHistory !== "function";
      if (channel !== historyChannel) {
        historyChannel = channel;
        historyGeneration++;
        historyContent.hidden = true;
        historyContent.replaceChildren();
        historyButton.setAttribute("aria-expanded", "false");
      }
      updateRemoteCoreVersion.textContent = updateState?.remoteCoreVersion ? "v" + updateState.remoteCoreVersion : updateState?.checkedAt ? "\u6682\u65E0\u66F4\u65B0" : "\u5C1A\u672A\u68C0\u67E5";
      updateLoaderVersion.textContent = updateState?.loaderLabel || "\u672A\u8FDE\u63A5";
      updateBootstrapVersion.textContent = updateState?.bootstrapLabel || "\u672A\u8FDE\u63A5";
      updateAutoInput.checked = updateState?.autoUpdateEnabled === true;
      updateAutoInput.disabled = !updateState?.autoUpdateSupported || updateState?.busy === true;
      updatePolicy.textContent = updateState?.policyText || "\u66F4\u65B0\u7BA1\u7406\u670D\u52A1\u5C1A\u672A\u8FDE\u63A5\u3002";
      updateStatus.textContent = updateState?.statusText || "\u6CA1\u6709\u53EF\u7528\u7684 Loader \u72B6\u6001\u3002";
      const testLoader = hostWindow2.__TLE_REMOTE_LOADER_TEST_V1__;
      stopTestButton.hidden = typeof testLoader?.stopRuntime !== "function";
      stopTestButton.disabled = stopTestButton.hidden || updateState?.busy === true;
      const visibility = {
        "check-core": updateState?.canCheckCore === true,
        "install-core": updateState?.canInstallCore === true,
        "adopt-current": updateState?.canAdoptCurrent === true,
        rollback: updateState?.canRollback === true,
        "check-loader": updateState?.canCheckLoader === true,
        "install-loader": updateState?.canInstallLoader === true
      };
      for (const [action, button] of updateActionButtons) {
        button.hidden = visibility[action] !== true;
        button.disabled = !updateState || updateState.busy === true;
      }
      updateActionButtons.get("check-core").textContent = updateState?.coreCheckLabel || "\u68C0\u67E5 Core \u66F4\u65B0";
      updateActionButtons.get("install-core").textContent = updateState?.coreInstallLabel || "\u5B89\u88C5 Core \u66F4\u65B0";
      updateActionButtons.get("check-loader").textContent = updateState?.loaderCheckLabel || "\u68C0\u67E5 Loader \u66F4\u65B0";
      updateActionButtons.get("install-loader").textContent = updateState?.loaderInstallLabel || "\u66F4\u65B0 Loader";
      return true;
    }
    async function toggleUpdateHistory() {
      if (destroyed || historyButton.hidden) return;
      const generation = ++historyGeneration;
      if (!historyContent.hidden) {
        historyContent.hidden = true;
        historyButton.setAttribute("aria-expanded", "false");
        return;
      }
      historyContent.hidden = false;
      historyButton.setAttribute("aria-expanded", "true");
      historyContent.textContent = "\u6B63\u5728\u8BFB\u53D6\u66F4\u65B0\u8BF4\u660E\u2026";
      const channel = historyChannel;
      try {
        const entries = await options.updateManagement.getUpdateHistory();
        if (destroyed || historyGeneration !== generation || historyChannel !== channel) return;
        historyContent.replaceChildren();
        if (!entries?.length) {
          historyContent.textContent = "\u6682\u65E0\u5F53\u524D\u901A\u9053\u7684\u66F4\u65B0\u8BF4\u660E\u3002";
          return;
        }
        for (const [index, entry] of entries.entries()) {
          const date = entry.publishedAt ? String(entry.publishedAt).slice(0, 10) : "";
          const heading = makeNode(hostDocument2, "b", "", entry.title + " v" + entry.version + (date ? " \xB7 " + date : ""));
          const disclosure = makeInlineDrawer(hostDocument2, "", heading, index === 0);
          const list = makeNode(hostDocument2, "ul", "");
          for (const item of entry.items || []) list.appendChild(makeNode(hostDocument2, "li", "", item));
          if (list.childElementCount) disclosure.content.appendChild(list);
          else disclosure.content.appendChild(makeNode(hostDocument2, "p", "", "\u6682\u65E0\u672C\u8F6E\u66F4\u65B0\u8BF4\u660E\u3002"));
          historyContent.appendChild(disclosure.drawer);
        }
      } catch {
        if (!destroyed && historyGeneration === generation && historyChannel === channel) {
          historyContent.textContent = "\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\u66F4\u65B0\u8BF4\u660E\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002";
        }
      }
    }
    async function performUpdateAction(action) {
      if (destroyed) return false;
      const methods = {
        "check-core": "checkCoreUpdate",
        "install-core": "installCoreUpdate",
        "adopt-current": "adoptCurrent",
        rollback: "rollback",
        "check-loader": "checkLoaderUpdate",
        "install-loader": "installLoaderUpdate"
      };
      const method = methods[action];
      if (!method || typeof options.updateManagement?.[method] !== "function") {
        updateStatus.textContent = "\u5F53\u524D Loader \u4E0D\u652F\u6301\u6B64\u64CD\u4F5C\u3002";
        return false;
      }
      for (const button of updateActionButtons.values()) button.disabled = true;
      updateStatus.textContent = "\u6B63\u5728\u6267\u884C\u66F4\u65B0\u7BA1\u7406\u64CD\u4F5C\u2026";
      try {
        const result = await options.updateManagement[method]();
        if (destroyed) return false;
        refreshUpdateManagement();
        updateStatus.textContent = result?.message || (result?.ok ? "\u64CD\u4F5C\u5B8C\u6210\u3002" : "\u64CD\u4F5C\u672A\u5B8C\u6210\u3002");
        status.textContent = updateStatus.textContent;
        return result?.ok === true;
      } catch (error) {
        if (!destroyed) {
          refreshUpdateManagement();
          updateStatus.textContent = "\u66F4\u65B0\u7BA1\u7406\u64CD\u4F5C\u5931\u8D25\uFF1A" + (error?.message || error);
          status.textContent = updateStatus.textContent;
        }
        return false;
      } finally {
        if (!destroyed) refreshUpdateManagement();
      }
    }
    async function stopTestRuntime() {
      const testLoader = hostWindow2.__TLE_REMOTE_LOADER_TEST_V1__;
      if (typeof testLoader?.stopRuntime !== "function") {
        updateStatus.textContent = "\u5F53\u524D Test Loader \u4E0D\u652F\u6301\u505C\u6B62\u5E76\u6062\u590D\u5E03\u5C40\uFF1B\u8BF7\u5148\u66F4\u65B0 Test Loader\u3002";
        return false;
      }
      stopTestButton.disabled = true;
      updateStatus.textContent = "\u6B63\u5728\u505C\u6B62 Test Core \u5E76\u6062\u590D\u9152\u9986\u539F\u59CB\u5E03\u5C40\u2026";
      try {
        const result = await testLoader.stopRuntime();
        const message = result?.message || (result?.ok ? "Test Core \u5DF2\u505C\u6B62\uFF0C\u9152\u9986\u539F\u59CB\u5E03\u5C40\u5DF2\u6062\u590D\u3002" : "Test Core \u505C\u6B62\u5931\u8D25\u3002");
        updateStatus.textContent = message;
        status.textContent = message;
        return result?.ok === true;
      } catch (error) {
        const message = "\u505C\u6B62 Test Core \u5931\u8D25\uFF1A" + (error?.message || error);
        updateStatus.textContent = message;
        status.textContent = message;
        return false;
      } finally {
        if (!destroyed) refreshUpdateManagement();
      }
    }
    function renderModules() {
      const result = typeof options.getModuleStatus === "function" ? options.getModuleStatus() : [];
      const list = Array.isArray(result) ? result : [];
      moduleHealthSummary.textContent = list.length ? list.length + " \u4E2A\u529F\u80FD\u5305" : "\u672A\u8BFB\u53D6";
      modules.replaceChildren();
      moduleHeader.hidden = !list.length;
      if (!list.length) {
        modules.appendChild(makeNode(hostDocument2, "div", "tle-muted", "\u5F53\u524D\u5C1A\u672A\u8BFB\u53D6\u5230\u529F\u80FD\u5305\u72B6\u6001\u3002"));
        return;
      }
      for (const item of list) {
        const row = makeNode(hostDocument2, "div", "tle-module-health-row");
        row.dataset.tleModuleId = item.id || "unknown";
        const name = makeNode(hostDocument2, "span", "", item.name || item.id || "unknown");
        const version2 = makeNode(hostDocument2, "span", "", item.version || "\u2014");
        const state = makeNode(hostDocument2, "span", "", item.status || (item.enabled === false ? "inactive" : "unknown"));
        row.append(name, version2, state);
        modules.appendChild(row);
      }
    }
    function readLegacyBoolean(key, fallback) {
      try {
        const value = hostWindow2.localStorage.getItem(key);
        return value === null ? fallback : value === "true";
      } catch {
        return fallback;
      }
    }
    function writeLegacyBoolean(key, value) {
      try {
        hostWindow2.localStorage.setItem(key, String(Boolean(value)));
      } catch {
      }
    }
    function refreshOptionalScriptUI() {
      const managerState = options.optionalScripts?.getStatus?.() || null;
      for (const [key, record] of optionalCards) {
        const packageState = managerState?.packages?.[key] || null;
        const mode = packageState?.mode || "unavailable";
        record.card.dataset.optionalMode = mode;
        record.statusNode.textContent = packageState?.message || (managerState ? "\u811A\u672C\u72B6\u6001\u5C1A\u672A\u8BFB\u53D6\u3002" : "\u53EF\u9009\u529F\u80FD\u5305\u7BA1\u7406\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\u3002");
        for (const [action, button] of record.actionButtons) {
          const visible = action === "refresh" || action === "install" && mode === "uninstalled" || action === "enable" && mode === "disabled" || action === "disable" && mode === "enabled" || action === "remove" && (mode === "enabled" || mode === "disabled");
          button.hidden = !visible;
          button.disabled = !managerState || managerState.busy || mode === "unavailable" || mode === "error" || mode === "collision";
        }
      }
    }
    async function refreshOptionalScripts() {
      if (destroyed) return false;
      refreshOptionalScriptUI();
      if (typeof options.optionalScripts?.refresh !== "function") return false;
      try {
        await options.optionalScripts.refresh();
        refreshOptionalScriptUI();
        return true;
      } catch (error) {
        refreshOptionalScriptUI();
        status.textContent = "\u53EF\u9009\u529F\u80FD\u5305\u72B6\u6001\u5237\u65B0\u5931\u8D25\uFF1A" + (error?.message || error);
        return false;
      }
    }
    async function performOptionalScriptAction(key, action) {
      if (destroyed || typeof options.optionalScripts?.perform !== "function") {
        status.textContent = "\u53EF\u9009\u529F\u80FD\u5305\u7BA1\u7406\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\u3002";
        return false;
      }
      refreshOptionalScriptUI();
      try {
        const result = await options.optionalScripts.perform(key, action);
        refreshOptionalScriptUI();
        status.textContent = result?.message || (result?.ok ? "\u53EF\u9009\u529F\u80FD\u5305\u64CD\u4F5C\u5B8C\u6210\u3002" : "\u53EF\u9009\u529F\u80FD\u5305\u64CD\u4F5C\u672A\u5B8C\u6210\u3002");
        return result?.ok === true;
      } catch (error) {
        refreshOptionalScriptUI();
        status.textContent = "\u53EF\u9009\u529F\u80FD\u5305\u64CD\u4F5C\u5931\u8D25\uFF1A" + (error?.message || error);
        return false;
      }
    }
    function refreshPresetReasoningSetting() {
      const module = (options.getModuleStatus?.() || []).find((item) => item.id === "preset.companion");
      presetReasoningSetting.input.checked = module?.enabled ?? module?.enabledByDefault ?? true;
      presetReasoningSetting.input.disabled = presetReasoningBusy || !module || typeof options.setPackageEnabled !== "function" || ["starting", "stopping"].includes(module.status) || options.getCoreState?.()?.paused === true;
    }
    async function setPresetReasoningEnabled(enabled) {
      if (presetReasoningBusy || destroyed) return;
      presetReasoningBusy = true;
      presetReasoningSetting.input.disabled = true;
      try {
        const result = await options.setPackageEnabled("preset.companion", enabled);
        if (result?.enabled !== enabled) throw new Error("\u529F\u80FD\u5305\u72B6\u6001\u672A\u80FD\u4FDD\u5B58");
        if (!destroyed) status.textContent = enabled ? "\u9884\u8BBE\u63A8\u7406\u914D\u5957\u5DF2\u542F\u7528\u3002" : "\u9884\u8BBE\u63A8\u7406\u914D\u5957\u5DF2\u505C\u7528\uFF1B\u539F\u6709\u683C\u5F0F\u548C\u7ED1\u5B9A\u4FDD\u7559\u3002";
      } catch (error) {
        if (!destroyed) status.textContent = "\u9884\u8BBE\u63A8\u7406\u914D\u5957\u542F\u505C\u5931\u8D25\uFF1A" + (error?.message || error);
      } finally {
        presetReasoningBusy = false;
        if (!destroyed) {
          refreshPresetReasoningSetting();
          renderModules();
        }
      }
    }
    function refreshGroupingSettings() {
      const modules2 = options.getModuleStatus?.() || [];
      for (const item of groupingSettings.values()) {
        const module = modules2.find((value) => value.id === item.id);
        item.setting.input.checked = module?.enabled ?? module?.enabledByDefault ?? false;
        item.setting.input.disabled = groupingBusy || !module || typeof options.setPackageEnabled !== "function" || ["starting", "stopping"].includes(module.status) || options.getCoreState?.()?.paused === true;
      }
    }
    async function setGroupingEnabled(item, enabled) {
      if (groupingBusy || destroyed) return;
      groupingBusy = true;
      refreshGroupingSettings();
      try {
        const result = await options.setPackageEnabled(item.id, enabled);
        if (result?.enabled !== enabled) throw new Error("\u529F\u80FD\u5305\u72B6\u6001\u672A\u80FD\u4FDD\u5B58");
        if (!destroyed) status.textContent = item.name + (enabled ? "\u5DF2\u542F\u7528\u3002" : "\u5DF2\u505C\u7528\uFF1B\u539F\u5206\u7EC4\u6570\u636E\u4FDD\u7559\u3002");
      } catch (error) {
        if (!destroyed) status.textContent = item.name + "\u542F\u505C\u5931\u8D25\uFF1A" + (error?.message || error);
      } finally {
        groupingBusy = false;
        if (!destroyed) {
          refreshGroupingSettings();
          renderModules();
        }
      }
    }
    function refreshSettings() {
      refreshPresetReasoningSetting();
      refreshGroupingSettings();
      const navigationState = options.getModuleAPI?.("navigation")?.getStatus?.();
      pcHamburgerSetting.input.checked = typeof navigationState?.pcHamburgerEnabled === "boolean" ? navigationState.pcHamburgerEnabled : readLegacyBoolean("tle.pcHamburgerEnabled", false);
      globalSearchSetting.input.checked = typeof navigationState?.globalSearchEnabled === "boolean" ? navigationState.globalSearchEnabled : readLegacyBoolean("tle.globalSearch.enabled", true);
      edgeSwipeSetting.input.checked = typeof navigationState?.edgeSwipeEnabled === "boolean" ? navigationState.edgeSwipeEnabled : readLegacyBoolean("tle.navigation.edgeSwipe", false);
      const width = Number(navigationState?.railWidth) || Number(hostWindow2.localStorage.getItem("tle.sidebarInfo.navWidth")) || 260;
      navWidthInput.value = String(Math.min(420, Math.max(160, width)));
      navWidthOutput.textContent = navWidthInput.value + "px";
      navWidthInput.disabled = navigationMode.value === "icons";
      const chatToolsState = options.chatTools?.getStatus?.();
      chatShortcutDestination.value = chatToolsState?.chatShortcutDestination === "welcome" ? "welcome" : "chat";
      const chatToolsPages = Array.isArray(chatToolsState?.pages) && chatToolsState.pages.length ? chatToolsState.pages : [{ id: "recent", label: "\u6700\u8FD1\u804A\u5929", visible: true }];
      const savedDefaultPage = String(chatToolsState?.defaultPage || "recent");
      chatToolsDefaultPage.replaceChildren();
      for (const page of chatToolsPages) {
        if (!page?.id) continue;
        const option = hostDocument2.createElement("option");
        option.value = String(page.id);
        option.textContent = String(page.label || page.id) + (page.visible === false ? "\uFF08\u6682\u4E0D\u53EF\u7528\uFF09" : "");
        option.disabled = page.visible === false;
        chatToolsDefaultPage.appendChild(option);
      }
      if (!chatToolsPages.some((page) => String(page?.id || "") === savedDefaultPage)) {
        const unavailable = hostDocument2.createElement("option");
        unavailable.value = savedDefaultPage;
        unavailable.textContent = "\u5DF2\u4FDD\u5B58\u7684\u9ED8\u8BA4\u9875\u9762\uFF08\u5F53\u524D\u4E0D\u53EF\u7528\uFF09";
        unavailable.disabled = true;
        chatToolsDefaultPage.appendChild(unavailable);
      }
      chatToolsDefaultPage.value = savedDefaultPage;
      if (chatToolsDefaultPage.value !== savedDefaultPage) {
        chatToolsDefaultPage.value = String(chatToolsState?.resolvedDefaultPage || "recent");
      }
      const chatToolsVisibilityMessages = {
        "no-chat-context": "\u5165\u53E3\u672A\u663E\u793A\uFF1ACore \u5C1A\u672A\u8BC6\u522B\u5F53\u524D\u89D2\u8272\u6216\u7FA4\u804A\u4E0A\u4E0B\u6587\u3002",
        "no-visible-pages": "\u5165\u53E3\u672A\u663E\u793A\uFF1A\u4F1A\u8BDD\u4FA0\u5F53\u524D\u6CA1\u6709\u53EF\u663E\u793A\u9875\u9762\u3002",
        "external-surface": "\u5165\u53E3\u6682\u65F6\u9690\u85CF\uFF1A\u68C0\u6D4B\u5230\u5916\u90E8\u5168\u5C4F\u754C\u9762\u8986\u76D6\u53F3\u4E0A\u89D2\u3002",
        modal: "\u5165\u53E3\u6682\u65F6\u9690\u85CF\uFF1A\u6709\u5F39\u7A97\u6B63\u5728\u663E\u793A\u3002",
        "native-drawer": "\u5165\u53E3\u6682\u65F6\u9690\u85CF\uFF1A\u539F\u751F\u9762\u677F\u6B63\u5728\u663E\u793A\u3002",
        "tle-overlay": "\u5165\u53E3\u6682\u65F6\u9690\u85CF\uFF1ATLE \u8986\u76D6\u5C42\u6B63\u5728\u663E\u793A\u3002",
        "tle-v3-overlay": "\u5165\u53E3\u6682\u65F6\u9690\u85CF\uFF1ATLE \u8986\u76D6\u5C42\u6B63\u5728\u663E\u793A\u3002"
      };
      const chatToolsReason = String(chatToolsState?.visibilityReason || "");
      const chatToolsStatusText = chatToolsState?.enabled && chatToolsState.visible === false ? chatToolsVisibilityMessages[chatToolsReason] || (chatToolsReason.startsWith("surface-owner:") ? "\u5165\u53E3\u6682\u65F6\u9690\u85CF\uFF1A\u53E6\u4E00\u4E2A TLE \u5DE5\u4F5C\u533A\u6B63\u5728\u5360\u7528\u754C\u9762\u3002" : "\u5165\u53E3\u6682\u4E0D\u53EF\u89C1\uFF1B\u539F\u56E0\uFF1A" + (chatToolsReason || "\u5C1A\u672A\u53D6\u5F97\u8BCA\u65AD\u4FE1\u606F") + "\u3002") : "";
      chatToolsStatus.textContent = chatToolsStatusText;
      chatToolsStatus.hidden = !chatToolsStatusText;
      chatToolsSetting.input.checked = readLegacyBoolean("tle.chatTools.enabled", true);
      maskSetting.input.checked = readLegacyBoolean("tle.maskHero.enabled", false);
      quickActionsSetting.input.checked = readLegacyBoolean("tle.chatQuickActions.enabled", true);
      scrollSetting.input.checked = readLegacyBoolean("tle.scrollBottom.enabled", true);
      fadeSetting.input.checked = readLegacyBoolean("tle.chatFade.enabled", false);
      fadePaddingSetting.input.checked = readLegacyBoolean("tle.chatFade.bottomPadding", true);
      const maskStatus = options.getModuleAPI?.("session.mask")?.getStatus?.();
      if (typeof maskStatus?.enabled === "boolean") maskSetting.input.checked = maskStatus.enabled;
      const fadeState = options.getModuleAPI?.("chat.fade")?.getStatus?.();
      if (typeof fadeState?.enabled === "boolean") fadeSetting.input.checked = fadeState.enabled;
      if (typeof fadeState?.bottomPaddingEnabled === "boolean") fadePaddingSetting.input.checked = fadeState.bottomPaddingEnabled;
      const scrollState = options.getModuleAPI?.("chat.scroll-bottom")?.getStatus?.();
      if (typeof scrollState?.enabled === "boolean") scrollSetting.input.checked = scrollState.enabled;
      const informationApi = options.getModuleAPI?.("information-station");
      const informationState = informationApi?.getSettings?.() || null;
      for (const [id, controls] of informationSettingRows) {
        const setting = informationState?.[id];
        const available2 = Boolean(informationApi && setting);
        controls.visible.checked = setting?.visible !== false;
        controls.quick.checked = setting?.quick === true;
        controls.jump.checked = setting?.jump === true;
        controls.visible.disabled = !available2;
        controls.quick.disabled = !available2 || id === "character-world-book";
        controls.jump.disabled = !available2;
      }
      streamingShortcutInput.checked = informationState?.streamingShortcut?.enabled !== false;
      streamingShortcutInput.disabled = typeof informationApi?.setStreamingShortcutEnabled !== "function";
      informationHint.textContent = informationApi ? "\u4FE1\u606F\u7AD9\u7531\u4E0A\u65B9\u5BFC\u822A\u680F\u5C55\u793A\u6A21\u5F0F\u63A7\u5236\uFF1A\u9009\u62E9\u300C\u5B8C\u6574\uFF1A\u56FE\u6807 + \u6587\u5B57 + \u4FE1\u606F\u7AD9\u300D\u5373\u53EF\u5F00\u542F\uFF1B\u5207\u6362\u5230\u6781\u7B80\u6216\u6807\u51C6\u6A21\u5F0F\u4F1A\u81EA\u52A8\u5173\u95ED\u3002\u9996\u6B21\u4F7F\u7528\u65F6\uFF0C\u6240\u6709\u53EF\u7528\u9879\u76EE\u9ED8\u8BA4\u52FE\u9009\u300C\u663E\u793A\u300D\u53CA\u652F\u6301\u7684\u300C\u5FEB\u5207 / \u8DF3\u8F6C\u300D\uFF1B\u4E0D\u9700\u8981\u7684\u9879\u76EE\u53EF\u5728\u4E0B\u65B9\u53D6\u6D88\u3002\u5F53\u524D\u89D2\u8272\u4E16\u754C\u4E66\u4EC5\u652F\u6301\u8DF3\u8F6C\u3002\u300C\u6D41\u5F0F\u4F20\u8F93\u300D\u53EA\u63A7\u5236\u4FE1\u606F\u7AD9\u5FEB\u6377\u590D\u9009\u6846\u7684\u663E\u793A\uFF0C\u4E0D\u6539\u53D8\u9152\u9986\u539F\u751F\u6D41\u5F0F\u72B6\u6001\u3002" : "\u4FE1\u606F\u7AD9\u529F\u80FD\u5305\u5C1A\u672A\u5C31\u7EEA\uFF1B\u542F\u52A8\u540E\u53EF\u8BFB\u53D6\u5E76\u4FEE\u6539\u5404\u9879\u76EE\u8BBE\u7F6E\u3002";
      const galleryHomeApi = options.getModuleAPI?.("gallery.home");
      recordPreviewInput.checked = readLegacyBoolean("tle.home.recordPreview.enabled", true);
      recordPreviewInput.disabled = typeof galleryHomeApi?.setEnabled !== "function";
      recordPreviewHint.textContent = galleryHomeApi ? "\u9ED8\u8BA4\u5F00\u542F\u3002\u5F00\u542F\u540E\u9996\u9875\u663E\u793A\u300C\u8BB0\u5F55\u9884\u89C8\u300D\uFF1B\u70B9\u51FB\u9996\u9875\u53F3\u4E0A\u89D2\u7684\u5207\u6362\u56FE\u6807\uFF0C\u53EF\u5FEB\u901F\u8FD4\u56DE\u9152\u9986\u9ED8\u8BA4\u9996\u9875\uFF0C\u518D\u6B21\u70B9\u51FB\u5373\u53EF\u5207\u56DE\u300C\u8BB0\u5F55\u9884\u89C8\u300D\u3002\u5173\u95ED\u540E\u6062\u590D\u9152\u9986\u539F\u751F\u9996\u9875\u3002\u8BB0\u5F55\u9884\u89C8\u5934\u50CF\u7531 TLE \u72EC\u7ACB\u63A7\u5236\uFF1A\u7EDF\u4E00 2:3 \u6BD4\u4F8B\u300112px \u5706\u89D2\u3001\u65E0\u8FB9\u6846\u548C\u65E0\u9634\u5F71\uFF0C\u4E0D\u5F71\u54CD\u9152\u9986\u539F\u751F\u5934\u50CF\u3002" : "\u8BB0\u5F55\u9884\u89C8\u529F\u80FD\u5305\u5C1A\u672A\u5C31\u7EEA\uFF1B\u5F53\u524D\u4E0D\u80FD\u4FEE\u6539\u542F\u505C\u72B6\u6001\u3002";
      const workspaceStatus = options.getModuleAPI?.("host.workspaces")?.getStatus?.() || null;
      presetLayoutStatus.textContent = !workspaceStatus ? "\u5DE5\u4F5C\u533A\u6A21\u5757\u672A\u5C31\u7EEA" : workspaceStatus.desktop === false ? "\u4EC5\u684C\u9762\u7AEF\u53EF\u7528" : workspaceStatus.presetApplied ? "\u5DF2\u5E94\u7528" : "\u7B49\u5F85\u9884\u8BBE\u9762\u677F";
      characterLayoutStatus.textContent = !workspaceStatus ? "\u5DE5\u4F5C\u533A\u6A21\u5757\u672A\u5C31\u7EEA" : workspaceStatus.desktop === false ? "\u4EC5\u684C\u9762\u7AEF\u53EF\u7528" : workspaceStatus.characterApplied ? "\u5DF2\u5E94\u7528" : "\u7B49\u5F85\u89D2\u8272\u9762\u677F";
      const foldState = options.nativeFolds?.getStatus?.() || null;
      foldMasterInput.checked = foldState?.enabled === true;
      foldMasterInput.disabled = !foldState;
      for (const [key, input] of foldOptionInputs) {
        input.checked = foldState?.options?.[key] === true;
        input.disabled = !foldState || foldState.enabled !== true;
      }
      foldHint.textContent = foldState ? "\u4EC5\u4E3A\u52FE\u9009\u7684\u533A\u57DF\u589E\u52A0\u9152\u9986\u539F\u751F\u6298\u53E0\u6807\u9898\u3002\u9ED8\u8BA4\u5168\u90E8\u5173\u95ED\uFF1B\u4E0D\u4FEE\u6539\u5185\u90E8\u63A7\u4EF6\u503C\u3001\u4E8B\u4EF6\u6216\u8BBE\u7F6E\u903B\u8F91\u3002" : "\u6298\u53E0\u4FA0\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\uFF1B\u5F53\u524D\u4E0D\u80FD\u4FEE\u6539\u6298\u53E0\u8BBE\u7F6E\u3002";
      const compatibilityState = options.hostCompatibility?.getStatus?.() || null;
      const compatibilitySettings = compatibilityState?.settings || {};
      for (const key of ["layerRepair", "navigationRepair", "structureRepair", "panelBackground", "navTextEnabled"]) {
        const input = compatibilityInputs.get(key);
        if (input) input.checked = compatibilitySettings[key] === true;
      }
      for (const key of ["panelBackgroundMode", "panelBackgroundColor", "navTextColor"]) {
        const input = compatibilityInputs.get(key);
        if (input) input.value = compatibilitySettings[key] || (key === "panelBackgroundMode" ? "smart" : key === "panelBackgroundColor" ? "#282027" : "#ffffff");
      }
      for (const [key, input] of compatibilityTextInputs) {
        input.value = compatibilitySettings[key] || (key === "panelBackgroundColor" ? "#282027" : "#ffffff");
      }
      opacityInput.value = String(compatibilitySettings.navIconOpacity ?? 0.7);
      opacityOutput.textContent = Math.round(Number(opacityInput.value) * 100) + "%";
      opacityField.hidden = !compatibilitySettings.navigationRepair;
      opacityInput.disabled = !compatibilitySettings.navigationRepair;
      backgroundMode.disabled = !compatibilitySettings.panelBackground;
      backgroundColor.input.disabled = !compatibilitySettings.panelBackground || compatibilitySettings.panelBackgroundMode !== "custom";
      backgroundColor.textInput.disabled = !compatibilitySettings.panelBackground || compatibilitySettings.panelBackgroundMode !== "custom";
      customColorRow.hidden = !compatibilitySettings.panelBackground || compatibilitySettings.panelBackgroundMode !== "custom";
      navTextColor.input.disabled = !compatibilitySettings.navTextEnabled;
      navTextColor.textInput.disabled = !compatibilitySettings.navTextEnabled;
      navTextFields.hidden = !compatibilitySettings.navTextEnabled;
      compatibilityHint.textContent = compatibilityState ? "\u4EC5\u5728\u9047\u5230\u4E3B\u9898\u4FEE\u6539 TLE / \u9152\u9986\u539F\u751F\u5C42\u7EA7\u3001\u9762\u677F\u900F\u660E\u6216\u4FA7\u8FB9\u680F\u6587\u5B57\u770B\u4E0D\u6E05\u65F6\u542F\u7528\u3002\u9ED8\u8BA4\u5168\u90E8\u5173\u95ED\uFF0C\u6B63\u5E38\u4E3B\u9898\u4E0D\u4F1A\u53D7\u5230\u8FD9\u4E9B\u4FEE\u590D\u89C4\u5219\u5F71\u54CD\u3002" : "\u5BBF\u4E3B\u517C\u5BB9\u6027\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\uFF1B\u5F53\u524D\u4E0D\u80FD\u4FEE\u6539\u517C\u5BB9\u6027\u8BBE\u7F6E\u3002";
      refreshDiagnosticsUI();
    }
    function refreshDiagnosticsUI() {
      const diagnosticsState = options.diagnostics?.getStatus?.() || null;
      diagnosticModeInput.checked = diagnosticsState?.enabled === true;
      diagnosticModeInput.disabled = !diagnosticsState;
      diagnosticsHint.textContent = diagnosticsState ? "\u6B63\u5E38\u6A21\u5F0F\u4E0D\u663E\u793A\u60AC\u6D6E\u6309\u94AE\uFF0C\u4E5F\u4E0D\u76D1\u542C\u9875\u9762\u8FD0\u884C\u9519\u8BEF\u3002\u4EC5\u5728\u8BCA\u65AD\u6A21\u5F0F\u5F00\u542F\u671F\u95F4\u8BB0\u5F55\u6700\u8FD1 30 \u6761\u9519\u8BEF\uFF1B\u5173\u95ED\u540E\u7ACB\u5373\u505C\u6B62\u76D1\u542C\u5E76\u79FB\u9664\u60AC\u6D6E\u6309\u94AE\u3002" : "\u5F15\u64CE\u8BCA\u65AD\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\u3002";
      const errors = options.diagnostics?.getErrors?.() || [];
      diagnosticErrorSummary.textContent = "\u9519\u8BEF\u8BB0\u5F55\uFF08" + errors.length + "\uFF09";
      diagnosticErrorList.replaceChildren();
      if (!errors.length) {
        diagnosticErrorList.appendChild(makeNode(hostDocument2, "li", "", "\u6682\u65E0\u9519\u8BEF\u8BB0\u5F55"));
      } else {
        for (const item of errors) {
          const location = item.source ? " \xB7 " + item.source : "";
          const position = item.line ? ":" + item.line + (item.column ? ":" + item.column : "") : "";
          diagnosticErrorList.appendChild(makeNode(
            hostDocument2,
            "li",
            "",
            "[" + item.time + "] " + item.type + "\uFF1A" + item.message + location + position
          ));
        }
      }
      const sampleState = options.performanceSampler?.snapshot?.() || { active: false };
      diagnosticActionButtons.get("start-performance-sample").disabled = !options.performanceSampler || sampleState.active === true;
      diagnosticActionButtons.get("stop-performance-sample").disabled = !options.performanceSampler || sampleState.active !== true;
      diagnosticActionButtons.get("copy-diagnostic").disabled = !diagnosticsState;
      diagnosticActionButtons.get("clear-diagnostic-errors").disabled = !diagnosticsState;
      diagnosticActionButtons.get("open-debugger").disabled = !diagnosticsState;
      diagnosticsStatus.textContent = diagnosticsState ? (diagnosticsState.enabled ? "\u8BCA\u65AD\u6A21\u5F0F\u5DF2\u5F00\u542F" : "\u8BCA\u65AD\u6A21\u5F0F\u5DF2\u5173\u95ED") + " \xB7 \u9519\u8BEF " + errors.length + "/" + (diagnosticsState.errorLimit || 30) + " \xB7 \u6027\u80FD\u91C7\u6837 " + (sampleState.active ? "\u8FDB\u884C\u4E2D" : "\u672A\u5F00\u59CB") : "\u8BCA\u65AD\u670D\u52A1\u672A\u8FDE\u63A5\u3002";
      const coreState = options.getCoreState?.() || { state: "running", paused: false, destroyed: false };
      const corePauseState = coreState.state || (coreState.paused ? "paused" : "running");
      coreSafetyStatus.textContent = corePauseState === "paused" ? "\u5168\u90E8\u529F\u80FD\u5305\u5DF2\u6682\u505C\uFF1B\u63A7\u5236\u4E2D\u5FC3\u4ECD\u4FDD\u6301\u53EF\u7528\uFF0C\u53EF\u5728\u6B64\u6062\u590D\u3002" : corePauseState === "partial" ? "\u90E8\u5206\u529F\u80FD\u5305\u6682\u505C\u6216\u6062\u590D\u5931\u8D25\uFF1B\u5EFA\u8BAE\u590D\u5236\u8BCA\u65AD\u62A5\u544A\u68C0\u67E5\u3002" : corePauseState === "pausing" ? "\u6B63\u5728\u6682\u505C\u529F\u80FD\u5305\u2026" : corePauseState === "resuming" ? "\u6B63\u5728\u6062\u590D\u529F\u80FD\u5305\u2026" : coreState.destroyed ? "Core \u5DF2\u5378\u8F7D\uFF1BLoader \u4E0E Bootstrap \u4FDD\u6301\u539F\u6837\u3002" : "Core \u529F\u80FD\u5305\u6B63\u5E38\u8FD0\u884C\u3002";
      coreSafetyButtons.get("pause-core").disabled = !options.pauseCore || coreState.destroyed === true || ["paused", "pausing", "resuming"].includes(corePauseState);
      coreSafetyButtons.get("resume-core").disabled = !options.resumeCore || coreState.destroyed === true || !["paused", "partial"].includes(corePauseState);
      coreSafetyButtons.get("emergency-restore").disabled = !options.emergencyRestore || coreState.destroyed === true;
    }
    async function copyDiagnosticsText(value, label) {
      const output = String(value || "");
      diagnosticOutput.value = output;
      let copied = false;
      try {
        if (hostWindow2.navigator?.clipboard?.writeText) {
          await hostWindow2.navigator.clipboard.writeText(output);
          copied = true;
        }
      } catch {
      }
      if (copied) {
        diagnosticsStatus.textContent = label + "\u5DF2\u590D\u5236\u3002";
        return true;
      }
      diagnosticReportOutputDrawer.setOpen(true);
      diagnosticsStatus.textContent = "\u6D4F\u89C8\u5668\u672A\u5141\u8BB8\u81EA\u52A8\u590D\u5236\uFF1B" + label + "\u5DF2\u653E\u5165\u62A5\u544A\u8F93\u51FA\u6587\u672C\u6846\uFF0C\u53EF\u624B\u52A8\u9009\u62E9\u590D\u5236\u3002";
      return false;
    }
    function collectDiagnosticsSnapshot() {
      const report2 = options.diagnostics?.collectReport?.();
      if (!report2) throw new Error("\u5F15\u64CE\u8BCA\u65AD\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\u3002");
      return report2;
    }
    async function copyDiagnosticsReport() {
      try {
        const report2 = collectDiagnosticsSnapshot();
        const reportText = JSON.stringify(report2, null, 2);
        const copied = await copyDiagnosticsText(reportText, "\u8BCA\u65AD\u62A5\u544A");
        if (copied) {
          const kb = Math.max(1, Math.round(reportText.length / 1024));
          try {
            hostWindow2.toastr?.success?.("\u5B8C\u6574\u8BCA\u65AD\u62A5\u544A\u5DF2\u590D\u5236\uFF08" + kb + " KB\uFF09", "TLE");
          } catch {
          }
        }
        return copied;
      } catch (error) {
        diagnosticsStatus.textContent = "\u8BCA\u65AD\u62A5\u544A\u751F\u6210\u5931\u8D25\uFF1A" + (error?.message || error);
        return false;
      }
    }
    const mobileDebugger = createMobileDebugger({
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      onCapture: collectDiagnosticsSnapshot,
      onReport: copyDiagnosticsReport
    });
    async function performCoreSafetyAction(action) {
      if (destroyed) return false;
      if (action === "emergency-restore") {
        const confirmed = hostWindow2?.confirm?.(
          "\u7D27\u6025\u6062\u590D\u4F1A\u5378\u8F7D\u5F53\u524D\u9875\u9762\u7684 TLE Core\uFF0C\u505C\u6B62\u529F\u80FD\u5305\u5E76\u6062\u590D Core \u7BA1\u7406\u7684\u539F\u751F DOM/CSS\u3002Loader \u4E0E Bootstrap 1.0.6 \u4E0D\u4F1A\u88AB\u4FEE\u6539\uFF1B\u5237\u65B0\u9875\u9762\u540E\uFF0CLoader \u4ECD\u53EF\u80FD\u6309\u73B0\u6709\u6388\u6743\u6062\u590D Core\u3002\u786E\u5B9A\u7EE7\u7EED\uFF1F"
        ) === true;
        if (!confirmed) return false;
        await options.emergencyRestore?.();
        return true;
      }
      try {
        const result = action === "pause-core" ? await options.pauseCore?.() : action === "resume-core" ? await options.resumeCore?.() : false;
        if (destroyed) return false;
        refreshDiagnosticsUI();
        diagnosticsStatus.textContent = result === true ? action === "pause-core" ? "\u5168\u90E8\u529F\u80FD\u5305\u5DF2\u6682\u505C\uFF1B\u63A7\u5236\u4E2D\u5FC3\u4ECD\u53EF\u7528\u4E8E\u6062\u590D\u3002" : "Core \u529F\u80FD\u5305\u5DF2\u6062\u590D\u3002" : "Core \u5B89\u5168\u64CD\u4F5C\u672A\u80FD\u5B8C\u6574\u5B8C\u6210\uFF1B\u8BF7\u68C0\u67E5\u8BCA\u65AD\u62A5\u544A\u3002";
        return result === true;
      } catch (error) {
        if (!destroyed) diagnosticsStatus.textContent = "Core \u5B89\u5168\u64CD\u4F5C\u5931\u8D25\uFF1A" + (error?.message || error);
        return false;
      }
    }
    function onPanelChange(event) {
      const autoUpdateToggle = event.target?.closest?.("[data-tle-update-auto]");
      if (autoUpdateToggle) {
        const result = options.updateManagement?.setAutoUpdateEnabled?.(Boolean(autoUpdateToggle.checked));
        if (result?.ok !== true) {
          refreshUpdateManagement();
          status.textContent = result?.message || "\u5F53\u524D Loader \u4E0D\u652F\u6301\u81EA\u52A8\u66F4\u65B0\u8BBE\u7F6E\u3002";
          return;
        }
        refreshUpdateManagement();
        status.textContent = result.message || "\u81EA\u52A8\u66F4\u65B0\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\u3002";
        return;
      }
      const diagnosticToggle = event.target?.closest?.("[data-tle-diagnostic-enabled]");
      if (diagnosticToggle) {
        const saved = options.diagnostics?.setEnabled?.(Boolean(diagnosticToggle.checked));
        if (saved !== true) {
          refreshSettings();
          status.textContent = "\u8BCA\u65AD\u6A21\u5F0F\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\u3002";
          return;
        }
        refreshSettings();
        status.textContent = diagnosticToggle.checked ? "\u8BCA\u65AD\u6A21\u5F0F\u5DF2\u5F00\u542F\uFF1B\u73B0\u5728\u5F00\u59CB\u8BB0\u5F55\u8131\u654F\u9519\u8BEF\u3002" : "\u8BCA\u65AD\u6A21\u5F0F\u5DF2\u5173\u95ED\uFF1B\u9519\u8BEF\u76D1\u542C\u4E0E\u60AC\u6D6E\u6309\u94AE\u5DF2\u79FB\u9664\u3002";
        return;
      }
      const compatibilityInput = event.target?.closest?.("[data-tle-compat-setting]");
      if (compatibilityInput && compatibilityInput.type !== "range") {
        const key2 = compatibilityInput.dataset.tleCompatSetting;
        let value = compatibilityInput.type === "checkbox" ? Boolean(compatibilityInput.checked) : compatibilityInput.value;
        if (key2 === "panelBackgroundColor" || key2 === "navTextColor") {
          value = String(value || "").trim();
          if (!/^#[0-9a-f]{6}$/i.test(value)) {
            refreshSettings();
            status.textContent = "\u989C\u8272\u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u4F7F\u7528 #RRGGBB\u3002";
            return;
          }
          value = value.toLowerCase();
        }
        const saved = options.hostCompatibility?.setSetting?.(key2, value);
        if (saved !== true) {
          refreshSettings();
          status.textContent = "\u5BBF\u4E3B\u517C\u5BB9\u6027\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\uFF1B\u8BF7\u786E\u8BA4 Core \u5B58\u50A8\u53EF\u7528\u3002";
          return;
        }
        refreshSettings();
        status.textContent = "\u5BBF\u4E3B\u517C\u5BB9\u6027\u8BBE\u7F6E\u5DF2\u66F4\u65B0\u3002";
        return;
      }
      const foldMaster = event.target?.closest?.("[data-tle-fold-master]");
      if (foldMaster) {
        const saved = options.nativeFolds?.setEnabled?.(Boolean(foldMaster.checked));
        if (saved !== true) {
          refreshSettings();
          status.textContent = "\u6298\u53E0\u4FA0\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\uFF1B\u8BF7\u786E\u8BA4 Core \u5B58\u50A8\u53EF\u7528\u3002";
          return;
        }
        refreshSettings();
        status.textContent = foldMaster.checked ? "\u6298\u53E0\u4FA0\u5DF2\u542F\u7528\u3002" : "\u6298\u53E0\u4FA0\u5DF2\u5173\u95ED\uFF0C\u539F\u751F\u533A\u57DF\u5DF2\u6062\u590D\u3002";
        return;
      }
      const foldOption = event.target?.closest?.("[data-tle-fold-option]");
      if (foldOption) {
        const key2 = foldOption.dataset.tleFoldOption;
        const saved = options.nativeFolds?.setOption?.(key2, Boolean(foldOption.checked));
        if (saved !== true) {
          refreshSettings();
          status.textContent = "\u6298\u53E0\u4FA0\u533A\u57DF\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\uFF1B\u8BF7\u786E\u8BA4 Core \u5B58\u50A8\u53EF\u7528\u3002";
          return;
        }
        refreshSettings();
        status.textContent = "\u6298\u53E0\u4FA0\u300C" + (foldOption.checked ? "\u5DF2\u542F\u7528" : "\u5DF2\u5173\u95ED") + "\u300D\u533A\u57DF\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\u3002";
        return;
      }
      const streamingShortcutOption = event.target?.closest?.("[data-tle-info-stream-option]");
      if (streamingShortcutOption) {
        const api = options.getModuleAPI?.("information-station");
        const result = api?.setStreamingShortcutEnabled?.(Boolean(streamingShortcutOption.checked));
        if (result !== true) {
          refreshSettings();
          status.textContent = "\u4FE1\u606F\u7AD9\u6D41\u5F0F\u4F20\u8F93\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\uFF1B\u8BF7\u786E\u8BA4\u4FE1\u606F\u7AD9\u529F\u80FD\u5305\u6B63\u5728\u8FD0\u884C\u3002";
          return;
        }
        status.textContent = streamingShortcutOption.checked ? "\u4FE1\u606F\u7AD9\u6D41\u5F0F\u5FEB\u6377\u590D\u9009\u6846\u5DF2\u542F\u7528\u3002" : "\u4FE1\u606F\u7AD9\u6D41\u5F0F\u5FEB\u6377\u590D\u9009\u6846\u5DF2\u9690\u85CF\uFF1B\u9152\u9986\u539F\u751F\u6D41\u5F0F\u72B6\u6001\u4E0D\u53D8\u3002";
        return;
      }
      const infoOption = event.target?.closest?.("[data-tle-info-option]");
      if (infoOption) {
        const id = infoOption.dataset.tleInfoId;
        const key2 = infoOption.dataset.tleInfoOption;
        const api = options.getModuleAPI?.("information-station");
        const result = api?.setProviderSetting?.(id, key2, Boolean(infoOption.checked));
        if (result !== true) {
          refreshSettings();
          status.textContent = "\u4FE1\u606F\u7AD9\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\uFF1B\u8BF7\u786E\u8BA4\u4FE1\u606F\u7AD9\u529F\u80FD\u5305\u6B63\u5728\u8FD0\u884C\u3002";
          return;
        }
        status.textContent = "\u4FE1\u606F\u7AD9\u300C" + id + "\u300D\u7684" + ({ visible: "\u663E\u793A", quick: "\u5FEB\u5207", jump: "\u8DF3\u8F6C" }[key2] || key2) + "\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\u3002";
        return;
      }
      const defaultPage = event.target?.closest?.('[data-tle-setting="chat-tools-default-page"]');
      if (defaultPage) {
        const result = options.chatTools?.setDefaultPage?.(defaultPage.value);
        if (result === false || result == null) {
          refreshSettings();
          status.textContent = "\u4F1A\u8BDD\u4FA0\u9ED8\u8BA4\u6807\u7B7E\u9875\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\uFF1B\u8BF7\u786E\u8BA4\u8BE5\u9875\u9762\u5F53\u524D\u53EF\u7528\u3002";
          return;
        }
        const label = defaultPage.selectedOptions?.[0]?.textContent || defaultPage.value;
        status.textContent = "\u4F1A\u8BDD\u4FA0\u4E0B\u6B21\u6253\u5F00\u65F6\u5C06\u9ED8\u8BA4\u663E\u793A\u300C" + label + "\u300D\u3002";
        return;
      }
      const destination = event.target?.closest?.('[data-tle-setting="chat-shortcut-destination"]');
      if (destination) {
        const result = options.chatTools?.setChatShortcutDestination?.(destination.value);
        if (result === false || result == null) {
          destination.value = options.chatTools?.getStatus?.()?.chatShortcutDestination === "welcome" ? "welcome" : "chat";
          status.textContent = "\u5FEB\u6377\u804A\u5929\u6309\u94AE\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\u3002";
          return;
        }
        status.textContent = result === "welcome" ? "\u5FEB\u6377\u804A\u5929\u6309\u94AE\u5C06\u8FD4\u56DE\u6B22\u8FCE\u754C\u9762\u3002" : "\u5FEB\u6377\u804A\u5929\u6309\u94AE\u5C06\u4FDD\u7559\u5F53\u524D\u5BF9\u8BDD\u3002";
        return;
      }
      const input = event.target?.closest?.("[data-tle-setting]");
      if (!input || input.type !== "checkbox") return;
      const enabled = Boolean(input.checked);
      const key = input.dataset.tleSetting;
      if (groupingSettings.has(key)) {
        if (groupingBusy || typeof options.setPackageEnabled !== "function") {
          refreshGroupingSettings();
          return;
        }
        void setGroupingEnabled(groupingSettings.get(key), enabled);
        return;
      }
      if (key === "preset-reasoning-enabled") {
        if (presetReasoningBusy || typeof options.setPackageEnabled !== "function") {
          refreshPresetReasoningSetting();
          return;
        }
        void setPresetReasoningEnabled(enabled);
        return;
      }
      if (key === "record-preview-enabled") {
        const api = options.getModuleAPI?.("gallery.home");
        if (typeof api?.setEnabled !== "function") {
          input.checked = readLegacyBoolean("tle.home.recordPreview.enabled", true);
          status.textContent = "\u8BB0\u5F55\u9884\u89C8\u529F\u80FD\u5305\u5C1A\u672A\u5C31\u7EEA\uFF0C\u8BBE\u7F6E\u672A\u66F4\u6539\u3002";
          return;
        }
        writeLegacyBoolean("tle.home.recordPreview.enabled", enabled);
        api.setEnabled(enabled);
        status.textContent = enabled ? "\u8BB0\u5F55\u9884\u89C8\u5DF2\u542F\u7528\u3002" : "\u8BB0\u5F55\u9884\u89C8\u5DF2\u5173\u95ED\uFF1B\u539F\u6709\u8BB0\u5F55\u4E0E\u804A\u5929\u6587\u4EF6\u5747\u4FDD\u7559\u3002";
        return;
      }
      if (key === "pc-hamburger") {
        const api = options.getModuleAPI?.("navigation");
        if (typeof api?.setPcHamburgerEnabled !== "function") {
          input.checked = readLegacyBoolean("tle.pcHamburgerEnabled", false);
          status.textContent = "\u5BFC\u822A\u529F\u80FD\u5305\u5C1A\u672A\u5C31\u7EEA\uFF0C\u8BBE\u7F6E\u672A\u66F4\u6539\u3002";
          return;
        }
        api.setPcHamburgerEnabled(enabled);
      } else if (key === "global-search") {
        const api = options.getModuleAPI?.("navigation");
        if (typeof api?.setGlobalSearchEnabled !== "function") {
          input.checked = readLegacyBoolean("tle.globalSearch.enabled", true);
          status.textContent = "\u5BFC\u822A\u529F\u80FD\u5305\u5C1A\u672A\u5C31\u7EEA\uFF0C\u8BBE\u7F6E\u672A\u66F4\u6539\u3002";
          return;
        }
        api.setGlobalSearchEnabled(enabled);
      } else if (key === "nav-edge-swipe") {
        const api = options.getModuleAPI?.("navigation");
        if (typeof api?.setEdgeSwipeEnabled !== "function") {
          input.checked = readLegacyBoolean("tle.navigation.edgeSwipe", false);
          status.textContent = "\u5BFC\u822A\u529F\u80FD\u5305\u5C1A\u672A\u5C31\u7EEA\uFF0C\u8BBE\u7F6E\u672A\u66F4\u6539\u3002";
          return;
        }
        api.setEdgeSwipeEnabled(enabled);
      } else if (key === "chat-tools-enabled") {
        writeLegacyBoolean("tle.chatTools.enabled", enabled);
        options.chatTools?.setEnabled?.(enabled);
        if (!enabled) {
          writeLegacyBoolean("tle.maskHero.enabled", false);
          maskSetting.input.checked = false;
          options.getModuleAPI?.("session.mask")?.setEnabled?.(false);
        }
      } else if (key === "mask-hero-enabled") {
        if (enabled && !readLegacyBoolean("tle.chatTools.enabled", true)) {
          input.checked = false;
          status.textContent = "\u8BF7\u5148\u542F\u7528\u4F1A\u8BDD\u4FA0\uFF0C\u518D\u542F\u7528\u4F2A\u88C5\u4FA0\u3002";
          return;
        }
        const api = options.getModuleAPI?.("session.mask");
        if (typeof api?.setEnabled !== "function") {
          input.checked = readLegacyBoolean("tle.maskHero.enabled", false);
          status.textContent = "\u4F2A\u88C5\u4FA0\u529F\u80FD\u5305\u5C1A\u672A\u5C31\u7EEA\uFF0C\u8BBE\u7F6E\u672A\u66F4\u6539\u3002";
          return;
        }
        writeLegacyBoolean("tle.maskHero.enabled", enabled);
        api.setEnabled(enabled);
      } else if (key === "chat-quick-actions-enabled") {
        writeLegacyBoolean("tle.chatQuickActions.enabled", enabled);
        options.chatTools?.setQuickActionsEnabled?.(enabled);
      } else if (key === "scroll-bottom-enabled") {
        writeLegacyBoolean("tle.scrollBottom.enabled", enabled);
      } else if (key === "chat-fade-enabled") {
        writeLegacyBoolean("tle.chatFade.enabled", enabled);
      } else if (key === "chat-fade-bottom-padding") {
        writeLegacyBoolean("tle.chatFade.bottomPadding", enabled);
      }
      status.textContent = "\u804A\u5929\u529F\u80FD\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\u3002";
    }
    function onPanelInput(event) {
      const compatibilityColor = event.target?.closest?.('[data-tle-compat-setting="panelBackgroundColor"], [data-tle-compat-setting="navTextColor"]');
      if (compatibilityColor?.type === "text") {
        const key = compatibilityColor.dataset.tleCompatSetting;
        const value2 = String(compatibilityColor.value || "").trim();
        if (!/^#[0-9a-f]{6}$/i.test(value2)) return;
        const saved = options.hostCompatibility?.setSetting?.(key, value2.toLowerCase());
        if (saved !== true) {
          refreshSettings();
          status.textContent = "\u517C\u5BB9\u6027\u989C\u8272\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\u3002";
          return;
        }
        const colorInput = compatibilityInputs.get(key);
        if (colorInput) colorInput.value = value2;
        return;
      }
      const compatibilityOpacity = event.target?.closest?.('[data-tle-compat-setting="navIconOpacity"]');
      if (compatibilityOpacity) {
        const saved = options.hostCompatibility?.setSetting?.("navIconOpacity", Number(compatibilityOpacity.value));
        if (saved !== true) {
          refreshSettings();
          status.textContent = "\u5BFC\u822A\u56FE\u6807\u900F\u660E\u5EA6\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\u3002";
          return;
        }
        opacityOutput.textContent = Math.round(Number(compatibilityOpacity.value) * 100) + "%";
        return;
      }
      const input = event.target?.closest?.('[data-tle-setting="nav-width"]');
      if (!input) return;
      const api = options.getModuleAPI?.("navigation");
      if (typeof api?.setRailWidth !== "function") {
        status.textContent = "\u5BFC\u822A\u529F\u80FD\u5305\u5C1A\u672A\u5C31\u7EEA\uFF0C\u5BBD\u5EA6\u8BBE\u7F6E\u672A\u66F4\u6539\u3002";
        return;
      }
      const value = Number(input.value);
      if (api.setRailWidth(value) === false) {
        status.textContent = "\u5BFC\u822A\u5BBD\u5EA6\u5FC5\u987B\u5728 160\u2013420px \u4E4B\u95F4\u3002";
        return;
      }
      navWidthOutput.textContent = value + "px";
      status.textContent = "\u5BFC\u822A\u5BBD\u5EA6\u5DF2\u66F4\u65B0\u3002";
    }
    function refresh() {
      if (destroyed) return false;
      refreshUpdateManagement();
      navigationMode.value = navigation.getMode();
      refreshSettings();
      renderModules();
      void refreshOptionalScripts();
      return true;
    }
    function setNavigationExpanded(value) {
      const toggle = hostDocument2.querySelector("#tle-nav-entry > button");
      toggle?.setAttribute("aria-expanded", String(Boolean(value)));
      toggle?.classList.toggle("active", Boolean(value));
    }
    function isDrawerOpen() {
      return !panel.hidden && panel.classList.contains("openDrawer") && !panel.classList.contains("closedDrawer") && panel.style.display !== "none";
    }
    const drawerObserver = typeof hostWindow2.MutationObserver === "function" ? new hostWindow2.MutationObserver(() => {
      if (!destroyed && lease && !lease.released && !isDrawerOpen()) close();
    }) : null;
    drawerObserver?.observe(panel, { attributes: true, attributeFilter: ["class", "hidden", "style"] });
    function open() {
      if (destroyed) return false;
      if (lease?.released) lease = null;
      try {
        if (!lease || lease.released) lease = surfaces.acquireExclusive("engine-hub", {
          preserve: ["top-bar", "navigation", "information-station"]
        });
        panel.hidden = false;
        if (panel.style.display === "none") panel.style.removeProperty("display");
        panel.classList.add("openDrawer");
        panel.classList.remove("closedDrawer");
        setNavigationExpanded(true);
        refresh();
        status.textContent = "Runtime \u72B6\u6001\u5DF2\u5237\u65B0\u3002";
        return true;
      } catch (error) {
        close();
        status.textContent = error?.message || "\u65E0\u6CD5\u6253\u5F00 Engine Hub\u3002";
        return false;
      }
    }
    function close() {
      if (destroyed) return false;
      const wasOpen = !panel.hidden || Boolean(lease && !lease.released);
      try {
        quickUIView?.closeOwnedPanel("optional-details");
      } catch {
      }
      panel.hidden = true;
      panel.classList.remove("openDrawer");
      panel.classList.add("closedDrawer");
      setNavigationExpanded(false);
      try {
        if (lease && !lease.released) lease.release();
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
    panel.addEventListener("change", onPanelChange);
    panel.addEventListener("input", onPanelInput);
    navigationMode.addEventListener("change", () => {
      try {
        navigation.setMode(navigationMode.value);
        refreshSettings();
        status.textContent = "\u5BFC\u822A\u663E\u793A\u6A21\u5F0F\u5DF2\u66F4\u65B0\u3002";
      } catch (error) {
        navigationMode.value = navigation.getMode();
        status.textContent = error?.message || "\u5BFC\u822A\u663E\u793A\u6A21\u5F0F\u66F4\u65B0\u5931\u8D25\u3002";
      }
    });
    const onClick = (event) => {
      if (event.target?.closest?.("[data-tle-update-history]")) {
        event.preventDefault();
        void toggleUpdateHistory();
        return;
      }
      const updateAction = event.target?.closest?.("[data-tle-update-action]")?.dataset.tleUpdateAction;
      if (updateAction) {
        event.preventDefault();
        void performUpdateAction(updateAction);
        return;
      }
      const diagnosticsAction = event.target?.closest?.("[data-tle-diagnostics-action]")?.dataset.tleDiagnosticsAction;
      if (diagnosticsAction) {
        event.preventDefault();
        if (diagnosticsAction === "copy-diagnostic") {
          void copyDiagnosticsReport();
        } else if (diagnosticsAction === "open-debugger") {
          mobileDebugger.open();
        } else if (diagnosticsAction === "clear-diagnostic-errors") {
          const cleared = options.diagnostics?.clearErrors?.();
          refreshDiagnosticsUI();
          diagnosticsStatus.textContent = cleared === true ? "\u5F53\u524D\u9875\u9762\u5185\u5B58\u4E2D\u7684\u9519\u8BEF\u8BB0\u5F55\u5DF2\u6E05\u7A7A\u3002" : "\u9519\u8BEF\u8BB0\u5F55\u6E05\u7406\u5931\u8D25\u3002";
        } else if (diagnosticsAction === "start-performance-sample") {
          try {
            const sample = options.performanceSampler?.start?.();
            refreshDiagnosticsUI();
            diagnosticsStatus.textContent = sample?.active ? "\u6027\u80FD\u91C7\u6837\u5DF2\u5F00\u59CB\uFF08" + sample.startedAt + "\uFF09\u3002\u5EFA\u8BAE\u6B63\u5E38\u4F7F\u7528\u9152\u9986 2\u20135 \u5206\u949F\u540E\u505C\u6B62\u3002" : "\u6027\u80FD\u91C7\u6837\u672A\u80FD\u542F\u52A8\u3002";
          } catch (error) {
            diagnosticsStatus.textContent = "\u6027\u80FD\u91C7\u6837\u542F\u52A8\u5931\u8D25\uFF1A" + (error?.message || error);
          }
        } else if (diagnosticsAction === "stop-performance-sample") {
          try {
            const report2 = options.performanceSampler?.stop?.();
            refreshDiagnosticsUI();
            if (!report2) diagnosticsStatus.textContent = "\u5F53\u524D\u6CA1\u6709\u6B63\u5728\u8FDB\u884C\u7684\u6027\u80FD\u91C7\u6837\u3002";
            else void copyDiagnosticsText(JSON.stringify(report2, null, 2), "\u6027\u80FD\u62A5\u544A");
          } catch (error) {
            diagnosticsStatus.textContent = "\u6027\u80FD\u62A5\u544A\u751F\u6210\u5931\u8D25\uFF1A" + (error?.message || error);
          }
        } else if (["pause-core", "resume-core", "emergency-restore"].includes(diagnosticsAction)) {
          void performCoreSafetyAction(diagnosticsAction);
        }
        return;
      }
      const optionalButton = event.target?.closest?.("[data-tle-optional-action]");
      if (optionalButton) {
        event.preventDefault();
        const key = optionalButton.dataset.tleOptionalKey;
        const action = optionalButton.dataset.tleOptionalAction;
        if (action === "details") {
          try {
            openOptionalDetails(key, optionalButton);
          } catch (error) {
            status.textContent = "\u529F\u80FD\u8BF4\u660E\u6253\u5F00\u5931\u8D25\uFF1A" + (error?.message || error);
          }
        } else if (action === "refresh") void refreshOptionalScripts();
        else void performOptionalScriptAction(key, action);
        return;
      }
      if (event.target?.closest?.("[data-tle-engine-close]")) {
        event.preventDefault();
        close();
      } else if (event.target?.closest?.("[data-tle-engine-refresh]")) {
        event.preventDefault();
        refresh();
        status.textContent = "Runtime \u72B6\u6001\u5DF2\u5237\u65B0\u3002";
      } else if (event.target?.closest?.("[data-tle-test-stop]")) {
        event.preventDefault();
        void stopTestRuntime();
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
      try {
        mobileDebugger.destroy();
      } catch {
      }
      drawerObserver?.disconnect();
      panel.removeEventListener("click", onClick);
      panel.removeEventListener("change", onPanelChange);
      panel.removeEventListener("input", onPanelInput);
      try {
        quickUIView?.destroy();
      } catch {
      }
      try {
        quickUIController.abort();
      } catch {
      }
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
    return Object.freeze({ open, close, refresh, refreshUpdateManagement, refreshOptionalScripts, update, copyDiagnosticsReport, destroy, get element() {
      return panel;
    }, get isOpen() {
      return isDrawerOpen();
    } });
  }

  // runtime/core/native-folds.js
  var STORAGE_KEY = "tle.optionalFolds.v2";
  var STYLE_ID4 = "tle-v3-native-folds-style";
  var OPTION_KEYS = Object.freeze([
    "user-theme-toggles",
    "user-character",
    "user-misc",
    "user-chat",
    "preset-model-settings"
  ]);
  var FOLD_LABELS = Object.freeze({
    "user-theme-toggles": "\u754C\u9762\u884C\u4E3A\u8BBE\u7F6E",
    "user-character": "\u89D2\u8272\u5904\u7406",
    "user-misc": "\u6742\u9879",
    "user-chat": "\u804A\u5929/\u6D88\u606F\u5904\u7406",
    "preset-model-settings": "\u6A21\u578B\u4E0E\u8BF7\u6C42\u9009\u9879"
  });
  var TARGET_SELECTORS = Object.freeze({
    "user-theme-toggles": '#UI-Theme-Block [name="themeToggles"]',
    "user-character": '[name="CharacterHandlingToggles"]',
    "user-misc": '[name="MiscellaneousToggles"]',
    "user-chat": '[name="ChatMessageHandlingToggles"]'
  });
  var PRESET_OPTION_IDS = Object.freeze([
    "continue_prefill",
    "squash_system_messages",
    "use_sysprompt",
    "claude_fast_mode",
    "openai_enable_web_search",
    "openai_function_calling",
    "tool_reasoning_mode",
    "openai_media_inlining",
    "openai_request_images",
    "openai_show_thoughts",
    "openai_reasoning_effort",
    "openai_verbosity"
  ]);
  var PRESET_OPTION_SELECTOR = PRESET_OPTION_IDS.map((id) => "#" + id).join(",");
  var STYLE3 = [
    "[data-tle-fold-wrapper] { width: 100%; }",
    "[data-tle-fold-wrapper] > .inline-drawer-content { min-width: 0; }",
    "[data-tle-preset-folded] { display: none !important; }"
  ].join("\n");
  function defaultConfig() {
    return {
      enabled: false,
      options: Object.fromEntries(OPTION_KEYS.map((key) => [key, false]))
    };
  }
  function normalizeConfig(value) {
    const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return {
      enabled: source.enabled === true,
      options: Object.fromEntries(OPTION_KEYS.map((key) => [key, source.options?.[key] === true]))
    };
  }
  function createNativeFoldService(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    let config = defaultConfig();
    let started = false;
    let destroyed = false;
    let style = null;
    let observer = null;
    let frame = 0;
    let timer = 0;
    const foldRecords = /* @__PURE__ */ new Map();
    function getStorage() {
      try {
        return hostWindow2?.localStorage || null;
      } catch {
        return null;
      }
    }
    function readConfig() {
      try {
        const raw = getStorage()?.getItem(STORAGE_KEY);
        return raw === null || raw === void 0 ? defaultConfig() : normalizeConfig(JSON.parse(raw));
      } catch {
        return defaultConfig();
      }
    }
    function persist(next) {
      const storage = getStorage();
      if (!storage || typeof storage.setItem !== "function") return false;
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(next));
        return true;
      } catch {
        return false;
      }
    }
    config = readConfig();
    function getStatus() {
      return Object.freeze({
        enabled: config.enabled,
        options: Object.freeze({ ...config.options }),
        activeFoldCount: foldRecords.size,
        started,
        observerActive: Boolean(observer),
        storageAvailable: Boolean(getStorage())
      });
    }
    function cancelScheduledApply() {
      if (frame) {
        try {
          hostWindow2?.cancelAnimationFrame?.(frame);
        } catch {
        }
        frame = 0;
      }
      if (timer) {
        try {
          hostWindow2?.clearTimeout?.(timer);
        } catch {
        }
        timer = 0;
      }
    }
    function scheduleApply() {
      if (!started || destroyed || frame || timer) return;
      if (typeof hostWindow2?.requestAnimationFrame === "function") {
        frame = hostWindow2.requestAnimationFrame(() => {
          frame = 0;
          applyAll();
        });
        return;
      }
      if (typeof hostWindow2?.setTimeout === "function") {
        timer = hostWindow2.setTimeout(() => {
          timer = 0;
          applyAll();
        }, 0);
      }
    }
    function isPresetMutationRelevant(record) {
      const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
      if (target?.closest?.("#openai_settings")) return true;
      return [...record.addedNodes, ...record.removedNodes].some((node) => {
        if (node.nodeType !== 1) return false;
        return node.matches?.("#openai_settings") || Boolean(node.querySelector?.("#openai_settings"));
      });
    }
    function syncObserver() {
      const shouldObserve = started && !destroyed && config.enabled && config.options["preset-model-settings"] && typeof hostWindow2?.MutationObserver === "function" && Boolean(hostDocument2?.body);
      if (!shouldObserve) {
        observer?.disconnect();
        observer = null;
        return;
      }
      if (observer) return;
      observer = new hostWindow2.MutationObserver((records) => {
        if (!started || destroyed || !config.enabled || !config.options["preset-model-settings"]) return;
        if (records.some(isPresetMutationRelevant)) scheduleApply();
      });
      observer.observe(hostDocument2.body, { childList: true, subtree: true });
    }
    function makeNativeFold(key, target) {
      if (!target?.parentElement || target.closest?.("[data-tle-fold-wrapper]")) return false;
      if (target.classList?.contains("inline-drawer")) return false;
      const previousHeading = target.previousElementSibling?.matches?.("h4") ? target.previousElementSibling : null;
      const headingText = previousHeading?.textContent?.trim() || FOLD_LABELS[key];
      const wrapper = hostDocument2.createElement("div");
      wrapper.className = "inline-drawer wide100p flexFlowColumn";
      wrapper.dataset.tleFoldWrapper = key;
      const header = hostDocument2.createElement("div");
      header.className = "inline-drawer-toggle inline-drawer-header interactable";
      header.tabIndex = 0;
      header.setAttribute("role", "button");
      header.setAttribute("aria-expanded", "false");
      const title = hostDocument2.createElement("b");
      title.textContent = headingText;
      const icon = hostDocument2.createElement("div");
      icon.className = "fa-solid fa-circle-chevron-down inline-drawer-icon down interactable";
      icon.setAttribute("aria-hidden", "true");
      header.append(title, icon);
      const content = hostDocument2.createElement("div");
      content.className = "inline-drawer-content";
      const parent = target.parentElement;
      parent.insertBefore(wrapper, previousHeading || target);
      wrapper.append(header, content);
      if (previousHeading) previousHeading.remove();
      content.appendChild(target);
      foldRecords.set(key, { wrapper, target, previousHeading });
      return true;
    }
    function presetOptionBlocks() {
      const root = hostDocument2?.querySelector?.("#left-nav-panel #openai_settings");
      if (!root) return [];
      const blocks = /* @__PURE__ */ new Set();
      for (const control of root.querySelectorAll(PRESET_OPTION_SELECTOR)) {
        const block = control.closest(".tt-gp-block") || control.closest(".range-block") || control.closest(".flexFlowColumn");
        if (!block || block === root || !root.contains(block)) continue;
        if (block.querySelector("#continue_postfix, #names_behavior, #completion_prompt_manager")) continue;
        blocks.add(block);
      }
      return [...blocks];
    }
    function syncPresetOptionsFold() {
      const key = "preset-model-settings";
      const blocks = presetOptionBlocks();
      let record = foldRecords.get(key);
      if (!blocks.length) {
        removeNativeFold(key);
        return;
      }
      if (!record) {
        const header = hostDocument2.createElement("div");
        header.className = "inline-drawer-toggle inline-drawer-header interactable";
        header.setAttribute("role", "button");
        header.tabIndex = 0;
        header.dataset.tlePresetFoldHeader = key;
        const title = hostDocument2.createElement("b");
        title.textContent = FOLD_LABELS[key];
        const icon = hostDocument2.createElement("div");
        icon.setAttribute("aria-hidden", "true");
        header.append(title, icon);
        record = {
          presetOptions: true,
          header,
          icon,
          blocks: /* @__PURE__ */ new Set(),
          expanded: false,
          onClick: null,
          onKeydown: null
        };
        record.onClick = (event) => {
          event.stopImmediatePropagation();
          record.expanded = !record.expanded;
          syncPresetOptionsFold();
        };
        record.onKeydown = (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) header.click();
        };
        header.addEventListener("click", record.onClick, true);
        header.addEventListener("keydown", record.onKeydown);
        foldRecords.set(key, record);
      }
      const nextBlocks = new Set(blocks);
      for (const block of record.blocks) {
        if (!nextBlocks.has(block)) block.removeAttribute("data-tle-preset-folded");
      }
      record.blocks = nextBlocks;
      const first = blocks[0];
      if (record.header.nextElementSibling !== first) first.before(record.header);
      record.header.setAttribute("aria-expanded", String(record.expanded));
      record.header.title = record.expanded ? "\u6536\u8D77\u6A21\u578B\u4E0E\u8BF7\u6C42\u9009\u9879\uFF0C\u9632\u6B62\u8BEF\u89E6" : "\u5C55\u5F00\u6A21\u578B\u4E0E\u8BF7\u6C42\u9009\u9879";
      record.icon.className = "fa-solid inline-drawer-icon interactable " + (record.expanded ? "fa-circle-chevron-up up" : "fa-circle-chevron-down down");
      for (const block of blocks) block.toggleAttribute("data-tle-preset-folded", !record.expanded);
    }
    function removeNativeFold(key) {
      const record = foldRecords.get(key);
      if (!record) return;
      if (record.presetOptions) {
        for (const block of record.blocks) block.removeAttribute("data-tle-preset-folded");
        record.header.removeEventListener("click", record.onClick, true);
        record.header.removeEventListener("keydown", record.onKeydown);
        record.header.remove();
        foldRecords.delete(key);
        return;
      }
      const { wrapper, target, previousHeading } = record;
      if (wrapper.parentNode) {
        const content = wrapper.querySelector(":scope > .inline-drawer-content");
        const children = content ? [...content.childNodes] : [];
        for (const child of children) wrapper.before(child);
        if (previousHeading && target?.parentNode) target.before(previousHeading);
        wrapper.remove();
      }
      foldRecords.delete(key);
    }
    function applyAll() {
      if (!started || destroyed || !hostDocument2) return;
      for (const key of OPTION_KEYS) {
        const shouldFold = config.enabled && config.options[key];
        if (!shouldFold) {
          removeNativeFold(key);
          continue;
        }
        if (key === "preset-model-settings") {
          syncPresetOptionsFold();
          continue;
        }
        const existing = foldRecords.get(key);
        if (existing && existing.target?.isConnected && existing.wrapper?.isConnected) continue;
        if (existing) removeNativeFold(key);
        const target = hostDocument2.querySelector(TARGET_SELECTORS[key]);
        if (target) makeNativeFold(key, target);
      }
    }
    function onNativeOpen(event) {
      const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
      if (!target?.closest?.("#top-settings-holder .drawer-toggle, #openai_settings, #user-settings-block")) return;
      scheduleApply();
    }
    function start() {
      if (destroyed || !hostWindow2 || !hostDocument2?.createElement) return false;
      if (started) return true;
      started = true;
      style = hostDocument2.getElementById(STYLE_ID4);
      if (!style) {
        style = hostDocument2.createElement("style");
        style.id = STYLE_ID4;
        (hostDocument2.head || hostDocument2.documentElement).appendChild(style);
      }
      style.textContent = STYLE3;
      hostDocument2.addEventListener("click", onNativeOpen, true);
      syncObserver();
      applyAll();
      return true;
    }
    function refresh() {
      if (!started || destroyed) return false;
      syncObserver();
      applyAll();
      return true;
    }
    function setEnabled(enabled) {
      if (destroyed) return false;
      const next = { enabled: Boolean(enabled), options: { ...config.options } };
      if (!persist(next)) return false;
      config = next;
      if (started) {
        syncObserver();
        applyAll();
      }
      return true;
    }
    function setOption(key, enabled) {
      if (destroyed || !OPTION_KEYS.includes(String(key))) return false;
      const next = {
        enabled: config.enabled,
        options: { ...config.options, [key]: Boolean(enabled) }
      };
      if (!persist(next)) return false;
      config = next;
      if (started) {
        syncObserver();
        applyAll();
      }
      return true;
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      if (started) hostDocument2?.removeEventListener("click", onNativeOpen, true);
      observer?.disconnect();
      observer = null;
      cancelScheduledApply();
      for (const key of [...foldRecords.keys()]) removeNativeFold(key);
      style?.remove();
      style = null;
      started = false;
      return true;
    }
    return Object.freeze({ start, refresh, setEnabled, setOption, getStatus, destroy });
  }

  // runtime/core/optional-script-manager.js
  var OWNER = "jerinmiss620-web";
  var REPOSITORY = "Tavern-Layout-Engine";
  var MANIFEST_COMMIT = "bcbb981fd097b67117b4206ae9dc9ad4a436b729";
  var MANIFEST_SOURCES = Object.freeze([
    { label: "GitHub Raw \xB7 \u6B63\u5F0F\u6E05\u5355", url: "https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/refs/heads/main/optional-modules/manifest.json" },
    { label: "GitHub Raw \xB7 \u56FA\u5B9A\u5FEB\u7167", url: "https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/bcbb981fd097b67117b4206ae9dc9ad4a436b729/optional-modules/manifest.json" },
    { label: "jsDelivr \xB7 \u56FA\u5B9A\u5FEB\u7167", url: "https://cdn.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@bcbb981fd097b67117b4206ae9dc9ad4a436b729/optional-modules/manifest.json" },
    { label: "Fastly \xB7 \u56FA\u5B9A\u5FEB\u7167", url: "https://fastly.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@bcbb981fd097b67117b4206ae9dc9ad4a436b729/optional-modules/manifest.json" },
    { label: "TestingCF \xB7 \u56FA\u5B9A\u5FEB\u7167", url: "https://testingcf.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@bcbb981fd097b67117b4206ae9dc9ad4a436b729/optional-modules/manifest.json" }
  ]);
  var PACKAGE_DEFINITIONS = Object.freeze({
    "theme-wallpaper": Object.freeze({
      key: "theme-wallpaper",
      id: "d354e7f5-1719-4942-a63d-71f6db16c059",
      displayName: "\u4E3B\u9898\u7ED1\u5B9A\u58C1\u7EB8",
      scriptName: "\u{1F3A8} \u4E3B\u9898\u58C1\u7EB8\u7ED1\u5B9A (\u7EC8\u6781\u5B58\u50A8\u7248) \xB7 \u539F\u751F\u56FE\u5E93\u591A\u9009 v4.1",
      version: "4.1",
      folder: "theme-wallpaper",
      filename: "theme-wallpaper-v4.1.json",
      sourceCommit: "0dce101ee37f53dbc1e324bb4f027ffba7908105",
      sizeBytes: 42582,
      sha256: "e51d1a5be296a67d2c3d120e294111cc43b5830fd940f651d7f2c8ee64a608d8",
      minBytes: 1e3,
      maxBytes: 2e5,
      summary: "\u4E3B\u9898\u7ED1\u5B9A\u58C1\u7EB8\uFF0F\u591A\u56FE\u968F\u673A\u5207\u6362\uFF0F\u8DE8\u6587\u4EF6\u5939\u9009\u56FE\uFF0F\u914D\u5957\u4FA0\u8054\u52A8",
      entry: "\u9152\u9986\u539F\u751F\u300C\u80CC\u666F\u300D\u9762\u677F \u2192 \u9876\u90E8\u5DE5\u5177\u680F \u2192 \u4E3B\u9898\u58C1\u7EB8\u7ED1\u5B9A\u7BA1\u7406\u5668",
      description: "\u4E3A\u4E0D\u540C UI \u4E3B\u9898\u7ED1\u5B9A\u9152\u9986\u539F\u751F\u56FE\u5E93\u4E2D\u7684\u4E00\u5F20\u6216\u591A\u5F20\u80CC\u666F\u56FE\u7247\uFF1B\u5207\u6362\u4E3B\u9898\u65F6\u53EF\u81EA\u52A8\u5E94\u7528\u5BF9\u5E94\u58C1\u7EB8\u3002",
      removeConfirm: "\u786E\u8BA4\u4ECE\u9152\u9986\u52A9\u624B\u5378\u8F7D\u300C\u4E3B\u9898\u7ED1\u5B9A\u58C1\u7EB8\u300D\uFF1F\u4E0D\u4F1A\u5220\u9664\u539F\u751F\u56FE\u5E93\u56FE\u7247\uFF0C\u4E5F\u4E0D\u4F1A\u4E3B\u52A8\u6E05\u7A7A\u5DF2\u4FDD\u5B58\u7684\u4E3B\u9898\u58C1\u7EB8\u7ED1\u5B9A\u6570\u636E\u3002",
      cleanup(runtimeWindow2) {
        try {
          runtimeWindow2["theme-bg-binder"]?.cleanup?.();
        } catch {
        }
      }
    }),
    "freesia-override": Object.freeze({
      key: "freesia-override",
      id: "66c0243c-e963-48a3-a960-ed641bbb332e",
      displayName: "Freesia \u8986\u76D6\u4FA0",
      scriptName: "Freesia \u8986\u76D6\u4FA0 v1.88.7",
      version: "1.88.7",
      folder: "freesia-override",
      filename: "freesia-override-v1.88.7.json",
      sourceCommit: "9d48d95b115a45489093c564b77ae6b8b2bd0121",
      sizeBytes: 234373,
      sha256: "42602b507ce4b7d789820576d310f1f817cec6605a48ae1a93fe69312c116554",
      minBytes: 1e4,
      maxBytes: 4e5,
      summary: "\u6C14\u6CE1\u5C45\u4E2D\uFF0F\u81EA\u5B9A\u4E49\u5B57\u4F53\uFF0F\u884C\u9AD8\u4E0E\u5B57\u95F4\u8DDD\uFF0F\u6EDA\u52A8\u6761\u4E0E\u5934\u50CF\u5B9A\u4F4D",
      entry: "\u9152\u9986\u5E95\u680F \u2192 \u6269\u5C55\u83DC\u5355\uFF08\u9B54\u6CD5\u68D2\uFF09\u2192 Freesia \u8986\u76D6\u4FA0",
      description: "\u72EC\u7ACB\u7684\u4E3B\u9898\u8C03\u6821\u5DE5\u5177\uFF0C\u53EF\u8C03\u6574\u804A\u5929\u6392\u7248\u3001\u5B57\u4F53\u3001\u6EDA\u52A8\u6761\u3001Gutter \u548C\u5934\u50CF\u5B9A\u4F4D\u3002",
      removeConfirm: "\u786E\u8BA4\u5378\u8F7D Freesia \u8986\u76D6\u4FA0\uFF1F\u5DF2\u4FDD\u5B58\u7684\u5B57\u4F53\u3001\u4E3B\u9898 CSS \u548C\u5E03\u5C40\u6570\u636E\u4E0D\u4F1A\u4E3B\u52A8\u6E05\u9664\u3002",
      cleanup(runtimeWindow2) {
        try {
          runtimeWindow2.__FreesiaOverrideRuntime?.cleanup?.();
        } catch {
        }
      }
    })
  });
  var ALLOWED_PACKAGE_HOSTS = /* @__PURE__ */ new Set([
    "raw.githubusercontent.com",
    "cdn.jsdelivr.net",
    "fastly.jsdelivr.net",
    "testingcf.jsdelivr.net"
  ]);
  function runtimeWindowOf(hostWindow2) {
    try {
      return hostWindow2?.parent && hostWindow2.parent !== hostWindow2 ? hostWindow2.parent : hostWindow2;
    } catch {
      return hostWindow2;
    }
  }
  function utf8Bytes(text, hostWindow2) {
    const runtimeWindow2 = runtimeWindowOf(hostWindow2);
    const Encoder = hostWindow2?.TextEncoder || runtimeWindow2?.TextEncoder || (typeof TextEncoder === "function" ? TextEncoder : null);
    if (typeof Encoder === "function") return new Encoder().encode(text);
    const output = [];
    for (const character of text) {
      let codePoint = character.codePointAt(0);
      if (codePoint >= 55296 && codePoint <= 57343) codePoint = 65533;
      if (codePoint < 128) output.push(codePoint);
      else if (codePoint < 2048) output.push(192 | codePoint >> 6, 128 | codePoint & 63);
      else if (codePoint < 65536) output.push(224 | codePoint >> 12, 128 | codePoint >> 6 & 63, 128 | codePoint & 63);
      else output.push(240 | codePoint >> 18, 128 | codePoint >> 12 & 63, 128 | codePoint >> 6 & 63, 128 | codePoint & 63);
    }
    return new Uint8Array(output);
  }
  function sha256Fallback(bytes) {
    const constants = [
      1116352408,
      1899447441,
      3049323471,
      3921009573,
      961987163,
      1508970993,
      2453635748,
      2870763221,
      3624381080,
      310598401,
      607225278,
      1426881987,
      1925078388,
      2162078206,
      2614888103,
      3248222580,
      3835390401,
      4022224774,
      264347078,
      604807628,
      770255983,
      1249150122,
      1555081692,
      1996064986,
      2554220882,
      2821834349,
      2952996808,
      3210313671,
      3336571891,
      3584528711,
      113926993,
      338241895,
      666307205,
      773529912,
      1294757372,
      1396182291,
      1695183700,
      1986661051,
      2177026350,
      2456956037,
      2730485921,
      2820302411,
      3259730800,
      3345764771,
      3516065817,
      3600352804,
      4094571909,
      275423344,
      430227734,
      506948616,
      659060556,
      883997877,
      958139571,
      1322822218,
      1537002063,
      1747873779,
      1955562222,
      2024104815,
      2227730452,
      2361852424,
      2428436474,
      2756734187,
      3204031479,
      3329325298
    ];
    const hash = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225];
    const length = bytes.length;
    const totalLength = Math.ceil((length + 9) / 64) * 64;
    const data = new Uint8Array(totalLength);
    data.set(bytes);
    data[length] = 128;
    const view = new DataView(data.buffer);
    view.setUint32(totalLength - 8, Math.floor(length / 536870912) >>> 0);
    view.setUint32(totalLength - 4, length * 8 >>> 0);
    const rotateRight = (value, bits) => value >>> bits | value << 32 - bits;
    for (let offset = 0; offset < totalLength; offset += 64) {
      const words = new Uint32Array(64);
      for (let index = 0; index < 16; index++) words[index] = view.getUint32(offset + 4 * index);
      for (let index = 16; index < 64; index++) {
        const x = words[index - 15], y = words[index - 2];
        const s0 = rotateRight(x, 7) ^ rotateRight(x, 18) ^ x >>> 3;
        const s1 = rotateRight(y, 17) ^ rotateRight(y, 19) ^ y >>> 10;
        words[index] = words[index - 16] + s0 + words[index - 7] + s1 >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = hash;
      for (let index = 0; index < 64; index++) {
        const s1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
        const choice = e & f ^ ~e & g;
        const t1 = h + s1 + choice + constants[index] + words[index] >>> 0;
        const s0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
        const majority = a & b ^ a & c ^ b & c;
        const t2 = s0 + majority >>> 0;
        h = g;
        g = f;
        f = e;
        e = d + t1 >>> 0;
        d = c;
        c = b;
        b = a;
        a = t1 + t2 >>> 0;
      }
      const next = [a, b, c, d, e, f, g, h];
      for (let index = 0; index < 8; index++) hash[index] = hash[index] + next[index] >>> 0;
    }
    return hash.map((value) => value.toString(16).padStart(8, "0")).join("");
  }
  async function sha256(bytes, hostWindow2) {
    const runtimeWindow2 = runtimeWindowOf(hostWindow2);
    const subtle = hostWindow2?.crypto?.subtle || runtimeWindow2?.crypto?.subtle;
    if (subtle) {
      try {
        const digest = await subtle.digest("SHA-256", bytes);
        return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
      } catch {
      }
    }
    return sha256Fallback(bytes);
  }
  function isManifestUrlAllowed(url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash) return false;
      const rawMain = "/" + OWNER + "/" + REPOSITORY + "/refs/heads/main/optional-modules/manifest.json";
      const rawPinned = "/" + OWNER + "/" + REPOSITORY + "/" + MANIFEST_COMMIT + "/optional-modules/manifest.json";
      const cdnPinned = "/gh/" + OWNER + "/" + REPOSITORY + "@" + MANIFEST_COMMIT + "/optional-modules/manifest.json";
      if (parsed.hostname === "raw.githubusercontent.com") {
        return parsed.pathname === rawMain || parsed.pathname === rawPinned;
      }
      return ["cdn.jsdelivr.net", "fastly.jsdelivr.net", "testingcf.jsdelivr.net"].includes(parsed.hostname) && parsed.pathname === cdnPinned;
    } catch {
      return false;
    }
  }
  function isPackageUrlAllowed(url, definition) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash || !ALLOWED_PACKAGE_HOSTS.has(parsed.hostname)) return false;
      const parts = parsed.pathname.split("/");
      if (parsed.hostname === "raw.githubusercontent.com") {
        return parts.length === 7 && parts[1] === OWNER && parts[2] === REPOSITORY && parts[3] === definition.sourceCommit && parts[4] === "optional-modules" && parts[5] === definition.folder && parts[6] === definition.filename;
      }
      return parts.length === 7 && parts[1] === "gh" && parts[2] === OWNER && parts[3].startsWith(REPOSITORY + "@") && parts[3].slice(REPOSITORY.length + 1) === definition.sourceCommit && parts[4] === "optional-modules" && parts[5] === definition.folder && parts[6] === definition.filename;
    } catch {
      return false;
    }
  }
  function walkScripts(trees, visit) {
    for (const item of trees || []) {
      if (item?.type === "script") visit(item);
      else if (item?.type === "folder" && Array.isArray(item.scripts)) walkScripts(item.scripts, visit);
    }
  }
  function findScripts(trees, definition) {
    const ids = [];
    const names = [];
    walkScripts(trees, (item) => {
      if (item.id === definition.id) ids.push(item);
      else if (item.name === definition.scriptName) names.push(item);
    });
    return { ids, names };
  }
  function rewriteTrees(trees, definition, action) {
    let changed = 0;
    const rewrite = (items) => items.flatMap((item) => {
      if (item?.type === "script" && item.id === definition.id) {
        changed++;
        if (action === "remove") return [];
        return [{ ...item, enabled: action === "enable" }];
      }
      if (item?.type === "folder" && Array.isArray(item.scripts)) {
        return [{ ...item, scripts: rewrite(item.scripts) }];
      }
      return [item];
    });
    const result = rewrite(trees);
    if (changed !== 1) throw new Error("\u76EE\u6807\u811A\u672C ID \u4E0D\u552F\u4E00\u6216\u5DF2\u88AB\u79FB\u9664\uFF0C\u64CD\u4F5C\u53D6\u6D88\u3002");
    return result;
  }
  function describeState(mode, definition, script) {
    if (mode === "enabled") {
      return script?.name === definition.scriptName ? "\u5DF2\u5B89\u88C5\u5E76\u542F\u7528 \xB7 \u811A\u672C\u7531\u9152\u9986\u52A9\u624B\u72EC\u7ACB\u7BA1\u7406" : "\u5DF2\u5B89\u88C5\u5E76\u542F\u7528 \xB7 \u811A\u672C\u5DF2\u6539\u540D";
    }
    if (mode === "disabled") {
      return script?.name === definition.scriptName ? "\u5DF2\u5B89\u88C5\u4F46\u672A\u542F\u7528 \xB7 \u53EF\u901A\u8FC7 TLE \u542F\u7528" : "\u5DF2\u5B89\u88C5\u4F46\u672A\u542F\u7528 \xB7 \u811A\u672C\u5DF2\u6539\u540D";
    }
    if (mode === "uninstalled") return "\u672A\u5B89\u88C5 \xB7 \u53EA\u6709\u70B9\u51FB\u300C\u5B89\u88C5\u5E76\u542F\u7528\u300D\u624D\u4F1A\u4E0B\u8F7D\u811A\u672C\u6E90\u7801";
    if (mode === "collision") return "\u68C0\u6D4B\u5230\u540C\u540D\u6216\u91CD\u590D ID \u51B2\u7A81\uFF1B\u4E3A\u907F\u514D\u8986\u76D6\uFF0CTLE \u5DF2\u505C\u7528\u7BA1\u7406\u64CD\u4F5C";
    if (mode === "unavailable") return "\u672A\u68C0\u6D4B\u5230\u9152\u9986\u52A9\u624B\u5168\u5C40\u811A\u672C\u7BA1\u7406\u63A5\u53E3\uFF0C\u8BF7\u786E\u8BA4\u9152\u9986\u52A9\u624B\u5DF2\u542F\u7528";
    return "\u8BFB\u53D6\u9152\u9986\u52A9\u624B\u811A\u672C\u5E93\u5931\u8D25";
  }
  function createOptionalScriptManager(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    let busy = false;
    let destroyed = false;
    let source = "";
    let lastError = "";
    let controller = null;
    const states = new Map(Object.entries(PACKAGE_DEFINITIONS).map(([key, definition]) => [
      key,
      { mode: "unknown", message: "\u7B49\u5F85\u8BFB\u53D6\u9152\u9986\u52A9\u624B\u811A\u672C\u5E93" }
    ]));
    function getRuntimeWindow() {
      return runtimeWindowOf(hostWindow2);
    }
    function getBridge() {
      if (!hostWindow2) return null;
      let lexicalRead = null;
      let lexicalWrite = null;
      try {
        if (typeof getScriptTrees === "function") lexicalRead = getScriptTrees;
      } catch {
      }
      try {
        if (typeof updateScriptTreesWith === "function") lexicalWrite = updateScriptTreesWith;
      } catch {
      }
      const runtimeWindow2 = getRuntimeWindow();
      let candidates = [hostWindow2];
      try {
        candidates.push(hostWindow2.TavernHelper, runtimeWindow2, runtimeWindow2?.TavernHelper);
      } catch {
      }
      for (const candidate of candidates) {
        const read = lexicalRead || candidate?.getScriptTrees;
        const write = lexicalWrite || candidate?.updateScriptTreesWith;
        if (typeof read === "function" && typeof write === "function") {
          const owner = lexicalRead || lexicalWrite ? hostWindow2 : candidate;
          return { read: read.bind(owner), write: write.bind(owner) };
        }
      }
      return null;
    }
    function getStatus() {
      const packages = {};
      for (const [key, definition] of Object.entries(PACKAGE_DEFINITIONS)) {
        const state = states.get(key) || {};
        packages[key] = Object.freeze({
          key,
          name: definition.displayName,
          version: definition.version,
          mode: state.mode || "unknown",
          message: state.message || ""
        });
      }
      return Object.freeze({
        busy,
        destroyed,
        source,
        lastError,
        packages: Object.freeze(packages)
      });
    }
    async function readTrees(bridge) {
      const trees = await Promise.resolve(bridge.read({ type: "global" }));
      if (!Array.isArray(trees)) throw new Error("\u9152\u9986\u52A9\u624B\u5168\u5C40\u811A\u672C\u5217\u8868\u4E0D\u53EF\u7528\u3002");
      return trees;
    }
    function setAllUnavailable(message) {
      for (const [key, definition] of Object.entries(PACKAGE_DEFINITIONS)) {
        states.set(key, { mode: "unavailable", message: message || describeState("unavailable", definition) });
      }
    }
    async function refresh() {
      if (destroyed) return getStatus();
      const bridge = getBridge();
      if (!bridge) {
        setAllUnavailable();
        return getStatus();
      }
      try {
        const trees = await readTrees(bridge);
        for (const [key, definition] of Object.entries(PACKAGE_DEFINITIONS)) {
          const matches = findScripts(trees, definition);
          let mode = "uninstalled";
          let script = null;
          if (matches.ids.length > 1 || matches.names.length > 0) mode = "collision";
          else if (matches.ids.length === 1) {
            script = matches.ids[0];
            mode = script.enabled === true ? "enabled" : "disabled";
          }
          states.set(key, { mode, message: describeState(mode, definition, script) });
        }
      } catch (error) {
        const message = "\u8BFB\u53D6\u9152\u9986\u52A9\u624B\u811A\u672C\u5E93\u5931\u8D25\uFF1A" + String(error?.message || error).slice(0, 220);
        for (const [key, definition] of Object.entries(PACKAGE_DEFINITIONS)) {
          states.set(key, { mode: "error", message });
        }
        lastError = message;
      }
      return getStatus();
    }
    function getFetchContext() {
      const runtimeWindow2 = getRuntimeWindow();
      if (typeof hostWindow2?.fetch === "function") return { fetcher: hostWindow2.fetch.bind(hostWindow2), window: hostWindow2 };
      if (typeof runtimeWindow2?.fetch === "function") return { fetcher: runtimeWindow2.fetch.bind(runtimeWindow2), window: runtimeWindow2 };
      return null;
    }
    async function trySources(sources, validate) {
      const errors = [];
      for (let index = 0; index < sources.length; index++) {
        if (destroyed) throw new Error("TLE \u5DF2\u9500\u6BC1\uFF0C\u53D6\u6D88\u4E0B\u8F7D\u3002");
        const sourceRecord = sources[index];
        const context = getFetchContext();
        if (!context) throw new Error("\u5F53\u524D\u5BBF\u4E3B\u4E0D\u652F\u6301 fetch\uFF0C\u65E0\u6CD5\u4E0B\u8F7D\u53EF\u9009\u529F\u80FD\u5305\u3002");
        const Controller = hostWindow2?.AbortController || getRuntimeWindow()?.AbortController || (typeof AbortController === "function" ? AbortController : null);
        const requestController = typeof Controller === "function" ? new Controller() : null;
        controller = requestController;
        const setTimer = hostWindow2?.setTimeout?.bind(hostWindow2) || getRuntimeWindow()?.setTimeout?.bind(getRuntimeWindow());
        const clearTimer = hostWindow2?.clearTimeout?.bind(hostWindow2) || getRuntimeWindow()?.clearTimeout?.bind(getRuntimeWindow());
        const timeout = setTimer ? setTimer(() => requestController?.abort?.(), 8e3) : null;
        try {
          const response = await context.fetcher(sourceRecord.url, {
            method: "GET",
            redirect: "follow",
            cache: "no-store",
            credentials: "omit",
            ...requestController ? { signal: requestController.signal } : {}
          });
          if (!response?.ok) throw new Error("HTTP " + String(response?.status || "\u672A\u77E5"));
          const text = await response.text();
          if (text.length > 5e5) throw new Error("\u54CD\u5E94\u5185\u5BB9\u8D85\u8FC7 500 KB \u9650\u5236\u3002");
          const value = await validate(text, sourceRecord);
          source = sourceRecord.label;
          return value;
        } catch (error) {
          errors.push(sourceRecord.label + "\uFF1A" + String(error?.message || error));
        } finally {
          if (timeout !== null && clearTimer) clearTimer(timeout);
          if (controller === requestController) controller = null;
        }
      }
      throw new Error("\u6240\u6709\u53EF\u4FE1\u955C\u50CF\u5747\u5931\u8D25\u3002" + errors.join("\uFF1B"));
    }
    async function getManifestEntry(definition) {
      const trustedSources = MANIFEST_SOURCES.filter((item) => isManifestUrlAllowed(item.url));
      if (!trustedSources.length) throw new Error("\u6CA1\u6709\u53EF\u7528\u7684\u53EF\u4FE1\u6E05\u5355\u5730\u5740\u3002");
      return trySources(trustedSources, async (text) => {
        const manifest = JSON.parse(text);
        const entry = manifest?.packages?.find((item) => item?.key === definition.key);
        if (manifest?.schema !== 1 || !entry || entry.script_id !== definition.id || entry.filename !== definition.filename || String(entry.version) !== definition.version || entry.name !== definition.displayName || entry.independent !== true || entry.sha256 !== definition.sha256 || entry.size_bytes !== definition.sizeBytes || !Number.isInteger(entry.size_bytes) || entry.size_bytes < definition.minBytes || entry.size_bytes > definition.maxBytes || !Array.isArray(entry.sources) || entry.sources.length < 2 || entry.sources.some((item) => !item?.label || !isPackageUrlAllowed(item.url, definition))) {
          throw new Error("\u529F\u80FD\u5305\u6E05\u5355\u4E0D\u5408\u6CD5\u6216\u5305\u542B\u975E\u53D7\u4FE1\u4EFB\u4E0B\u8F7D\u5730\u5740\u3002");
        }
        return entry;
      });
    }
    async function getVerifiedPackage(definition) {
      const entry = await getManifestEntry(definition);
      return trySources(entry.sources, async (text) => {
        const bytes = utf8Bytes(text, hostWindow2);
        if (bytes.length !== entry.size_bytes) throw new Error("\u6587\u4EF6\u5B57\u8282\u957F\u5EA6\u4E0E\u6E05\u5355\u4E0D\u7B26\u3002");
        if (await sha256(bytes, hostWindow2) !== entry.sha256) throw new Error("SHA-256 \u6821\u9A8C\u5931\u8D25\u3002");
        const file = JSON.parse(text);
        if (file.type !== "script" || file.id !== definition.id || file.name !== definition.scriptName || typeof file.content !== "string" || file.content.length < 100 || !file.button || !file.data || !file.export_with) {
          throw new Error("\u4E0B\u8F7D\u5185\u5BB9\u4E0D\u662F\u6E05\u5355\u6307\u5B9A\u7684\u539F\u7248\u9152\u9986\u52A9\u624B\u811A\u672C\u3002");
        }
        return file;
      });
    }
    async function perform(key, action) {
      if (destroyed) return { ok: false, message: "\u53EF\u9009\u529F\u80FD\u5305\u7BA1\u7406\u5668\u5DF2\u9500\u6BC1\u3002" };
      const definition = PACKAGE_DEFINITIONS[String(key || "")];
      if (!definition || !["install", "enable", "disable", "remove"].includes(action)) {
        return { ok: false, message: "\u672A\u77E5\u7684\u53EF\u9009\u529F\u80FD\u5305\u6216\u64CD\u4F5C\u3002" };
      }
      if (busy) return { ok: false, message: "\u53E6\u4E00\u4E2A\u53EF\u9009\u529F\u80FD\u5305\u64CD\u4F5C\u6B63\u5728\u6267\u884C\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002" };
      const bridge = getBridge();
      if (!bridge) return { ok: false, message: describeState("unavailable", definition) };
      if (action === "remove") {
        const confirm = getRuntimeWindow()?.confirm;
        if (typeof confirm !== "function" || !confirm.call(getRuntimeWindow(), definition.removeConfirm)) {
          return { ok: false, cancelled: true, message: "\u5DF2\u53D6\u6D88\u5378\u8F7D\u3002" };
        }
      }
      busy = true;
      lastError = "";
      source = "";
      try {
        const trees = await readTrees(bridge);
        const matches = findScripts(trees, definition);
        if (matches.ids.length > 1 || matches.names.length > 0) {
          throw new Error("\u811A\u672C ID \u6216\u540D\u79F0\u51B2\u7A81\uFF1B\u4E3A\u907F\u514D\u8986\u76D6\u5176\u4ED6\u811A\u672C\uFF0C\u64CD\u4F5C\u5DF2\u53D6\u6D88\u3002");
        }
        if (action === "install") {
          if (matches.ids.length) throw new Error("\u8BE5\u811A\u672C\u5DF2\u7ECF\u5B89\u88C5\uFF0C\u4E0D\u4F1A\u91CD\u590D\u5BFC\u5165\u3002");
          const file = await getVerifiedPackage(definition);
          if (destroyed) throw new Error("TLE \u5DF2\u9500\u6BC1\uFF0C\u53D6\u6D88\u5BFC\u5165\u3002");
          await Promise.resolve(bridge.write((existing) => {
            const current = findScripts(existing, definition);
            if (current.ids.length || current.names.length) {
              throw new Error("\u5B89\u88C5\u671F\u95F4\u68C0\u6D4B\u5230\u91CD\u590D\u811A\u672C\uFF0C\u4E0D\u4F1A\u8986\u76D6\u73B0\u6709\u5185\u5BB9\u3002");
            }
            return [...existing, { ...file, enabled: true }];
          }, { type: "global" }));
        } else {
          if (matches.ids.length !== 1) throw new Error("\u6CA1\u6709\u68C0\u6D4B\u5230\u76EE\u6807\u811A\u672C\u3002");
          await Promise.resolve(bridge.write((existing) => {
            const current = findScripts(existing, definition);
            if (current.ids.length !== 1 || current.names.length) {
              throw new Error("\u811A\u672C\u5E93\u5728\u64CD\u4F5C\u671F\u95F4\u53D1\u751F\u53D8\u5316\uFF1B\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
            }
            return rewriteTrees(existing, definition, action);
          }, { type: "global" }));
        }
        const after = await readTrees(bridge);
        const finalMatches = findScripts(after, definition);
        const success = action === "remove" ? finalMatches.ids.length === 0 : finalMatches.ids.length === 1 && finalMatches.ids[0].enabled === (action !== "disable");
        if (!success) throw new Error("\u9152\u9986\u52A9\u624B\u5C1A\u672A\u786E\u8BA4\u6700\u7EC8\u811A\u672C\u72B6\u6001\uFF0C\u8BF7\u5237\u65B0\u811A\u672C\u5E93\u68C0\u67E5\u3002");
        if (action === "disable" || action === "remove") definition.cleanup(getRuntimeWindow());
        const label = action === "install" ? "\u5B89\u88C5\u5E76\u542F\u7528" : action === "enable" ? "\u542F\u7528" : action === "disable" ? "\u505C\u7528" : "\u5378\u8F7D";
        const message = definition.displayName + "\u5DF2" + label + (action === "remove" ? "\uFF1B\u4FDD\u5B58\u7684\u6570\u636E\u4E0D\u4F1A\u4E3B\u52A8\u6E05\u9664\u3002" : "\uFF1B\u5EFA\u8BAE\u5237\u65B0\u9152\u9986\u786E\u8BA4\u811A\u672C\u8FD0\u884C\u72B6\u6001\u3002");
        try {
          getRuntimeWindow()?.toastr?.success?.(message, "TLE \u53EF\u9009\u529F\u80FD");
        } catch {
        }
        return { ok: true, message, mode: action === "remove" ? "uninstalled" : action === "disable" ? "disabled" : "enabled" };
      } catch (error) {
        lastError = String(error?.message || error).slice(0, 340);
        const message = "\u64CD\u4F5C\u672A\u5B8C\u6210\uFF1A" + lastError;
        try {
          getRuntimeWindow()?.toastr?.error?.(message, "TLE \u53EF\u9009\u529F\u80FD");
        } catch {
        }
        return { ok: false, message, error: lastError };
      } finally {
        busy = false;
        await refresh();
      }
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      try {
        controller?.abort?.();
      } catch {
      }
      controller = null;
      return true;
    }
    return Object.freeze({ getStatus, refresh, perform, destroy });
  }

  // runtime/core/host-compatibility.js
  var STORAGE_KEYS = Object.freeze({
    layerRepair: "tle.compatibility.layerRepair",
    navigationRepair: "tle.compatibility.navigationRepair",
    navIconOpacity: "tle.navigation.iconOpacity",
    panelBackground: "tle.compatibility.panelBackground",
    panelBackgroundMode: "tle.compatibility.panelBackgroundMode",
    panelBackgroundColor: "tle.compatibility.panelBackgroundColor",
    navTextEnabled: "tle.compatibility.navTextEnabled",
    navTextColor: "tle.compatibility.navTextColor"
  });
  var BODY_ATTRIBUTES = Object.freeze([
    "data-tle-compat-layer-repair",
    "data-tle-compat-nav-repair",
    "data-tle-compat-structure-repair",
    "data-tle-compat-panel-bg",
    "data-tle-compat-panel-bg-mode",
    "data-tle-compat-nav-text"
  ]);
  var STYLE_PROPERTIES = Object.freeze([
    "--tle-nav-icon-opacity",
    "--tle-compat-panel-bg-custom",
    "--tle-nav-text-color"
  ]);
  var STYLE_ID5 = "tle-v3-host-compatibility-style";
  var STYLE4 = [
    "/* Layer repair: restore host stacking without overriding the TLE Engine Hub. */",
    'body[data-tle-compat-layer-repair="true"] #top-settings-holder#top-settings-holder#top-settings-holder { z-index: 3005 !important; }',
    'body[data-tle-compat-layer-repair="true"] #top-bar#top-bar#top-bar { z-index: 3005 !important; }',
    'body[data-tle-compat-layer-repair="true"] #left-nav-panel#left-nav-panel#left-nav-panel, body[data-tle-compat-layer-repair="true"] .fillRight.fillRight.fillRight { z-index: 3000 !important; }',
    'body[data-tle-compat-layer-repair="true"] .popup { z-index: auto !important; }',
    'body[data-tle-compat-layer-repair="true"] .drawer-content.openDrawer:not(#tle-control-panel):not(#completion_prompt_manager_popup) { z-index: auto !important; }',
    'body[data-tle-compat-layer-repair="true"] #completion_prompt_manager_popup#completion_prompt_manager_popup#completion_prompt_manager_popup { z-index: 3010 !important; }',
    "/* Native and TLE v3 navigation hitbox repair. */",
    'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle { display:flex !important; position:relative !important; flex:0 0 min(44px,var(--tle-v3-item-size,44px)) !important; width:min(44px,var(--tle-v3-item-size,44px)) !important; min-width:min(44px,var(--tle-v3-item-size,44px)) !important; max-width:min(44px,var(--tle-v3-item-size,44px)) !important; height:min(44px,var(--tle-v3-item-size,44px)) !important; min-height:min(44px,var(--tle-v3-item-size,44px)) !important; max-height:min(44px,var(--tle-v3-item-size,44px)) !important; align-self:center !important; align-items:center !important; justify-content:center !important; padding:0 !important; margin:0 !important; box-sizing:border-box !important; pointer-events:auto !important; touch-action:manipulation !important; }',
    'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon { display:flex !important; position:relative !important; flex:0 0 100% !important; width:100% !important; min-width:100% !important; max-width:100% !important; height:100% !important; min-height:100% !important; max-height:100% !important; align-items:center !important; justify-content:center !important; padding:0 !important; margin:0 !important; box-sizing:border-box !important; pointer-events:auto !important; visibility:visible !important; opacity:var(--tle-nav-icon-opacity,.7) !important; }',
    'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon > *, body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon::before { display:inline-block !important; visibility:visible !important; opacity:1 !important; }',
    'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] .tle-v3-nav-owned-drawer, #tle-nav-entry { position:relative !important; min-width:44px !important; min-height:44px !important; pointer-events:auto !important; touch-action:manipulation !important; }',
    'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] .tle-v3-nav-owned-drawer > .drawer-toggle > .drawer-icon, #tle-nav-entry .tle-engine-mark { opacity:var(--tle-nav-icon-opacity,.7) !important; }',
    "/* Nav text color is limited to text nodes; icon trees are not recolored. */",
    'body[data-tle-v3-nav][data-tle-compat-nav-text="true"] #top-settings-holder .tle-drawer-label, body[data-tle-v3-nav][data-tle-compat-nav-text="true"] #top-settings-holder .tle-v3-nav-owned-drawer, #tle-nav-entry > :is(span,strong,small), body[data-tle-v3-nav][data-tle-compat-nav-text="true"] #top-settings-holder :is(.tle-workspace-greeting,.tle-workspace-subtitle,.tle-v3-info-title,.tle-v3-info-value,.tle-v3-info-copy,.tle-v3-info-arrow,.tle-v3-info-empty) { color:var(--tle-nav-text-color,#fff) !important; }',
    "/* Structural repair is opt-in and only restores #chat and #form_sheld under #sheld. */",
    'body[data-tle-compat-structure-repair="true"] #sheld#sheld#sheld #chat#chat { position:relative !important; inset:auto !important; flex:1 1 auto !important; height:auto !important; min-height:0 !important; max-height:none !important; overflow-y:auto !important; }',
    'body[data-tle-compat-structure-repair="true"] #sheld#sheld#sheld #form_sheld#form_sheld { position:relative !important; inset:auto !important; flex:0 0 auto !important; }',
    "/* Solid surface repair is scoped to TLE rail and Engine Hub only. */",
    'body[data-tle-compat-panel-bg="true"] #top-settings-holder#top-settings-holder#top-settings-holder, body[data-tle-compat-panel-bg="true"] #tle-control-panel#tle-control-panel#tle-control-panel { background-color:var(--SmartThemeBlurTintColor,#282027) !important; background-color:rgb(from var(--SmartThemeBlurTintColor,#282027) r g b / 1) !important; }',
    'body[data-tle-compat-panel-bg="true"][data-tle-compat-panel-bg-mode="custom"] #top-settings-holder#top-settings-holder#top-settings-holder, body[data-tle-compat-panel-bg="true"][data-tle-compat-panel-bg-mode="custom"] #tle-control-panel#tle-control-panel#tle-control-panel { background-color:var(--tle-compat-panel-bg-custom,#282027) !important; }'
  ].join("\n");
  function createDefaultSettings() {
    return {
      layerRepair: false,
      navigationRepair: false,
      navIconOpacity: 0.7,
      structureRepair: false,
      panelBackground: false,
      panelBackgroundMode: "smart",
      panelBackgroundColor: "#282027",
      navTextEnabled: false,
      navTextColor: "#ffffff"
    };
  }
  function normalizeColor(value, fallback) {
    const text = String(value || "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(text) ? text.toLowerCase() : fallback;
  }
  function normalizeOpacity(value, fallback = 0.7) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.round(Math.min(1, Math.max(0.4, number)) * 100) / 100;
  }
  function createHostCompatibilityService(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    const storage = (() => {
      try {
        return hostWindow2?.localStorage || null;
      } catch {
        return null;
      }
    })();
    let settings = createDefaultSettings();
    let started = false;
    let destroyed = false;
    let style = null;
    const previousAttributes = /* @__PURE__ */ new Map();
    const previousProperties = /* @__PURE__ */ new Map();
    function readBoolean(key, fallback) {
      try {
        const value = storage?.getItem(STORAGE_KEYS[key]);
        return value === null || value === void 0 ? fallback : value === "true";
      } catch {
        return fallback;
      }
    }
    function readString(key, fallback) {
      try {
        const value = storage?.getItem(STORAGE_KEYS[key]);
        return value === null || value === void 0 ? fallback : value;
      } catch {
        return fallback;
      }
    }
    function readSettings() {
      const defaults = createDefaultSettings();
      const mode = readString("panelBackgroundMode", defaults.panelBackgroundMode);
      const opacity = normalizeOpacity(readString("navIconOpacity", String(defaults.navIconOpacity)), defaults.navIconOpacity);
      return {
        layerRepair: readBoolean("layerRepair", defaults.layerRepair),
        navigationRepair: readBoolean("navigationRepair", defaults.navigationRepair),
        navIconOpacity: opacity,
        structureRepair: false,
        panelBackground: readBoolean("panelBackground", defaults.panelBackground),
        panelBackgroundMode: mode === "custom" ? "custom" : "smart",
        panelBackgroundColor: normalizeColor(readString("panelBackgroundColor", defaults.panelBackgroundColor), defaults.panelBackgroundColor),
        navTextEnabled: readBoolean("navTextEnabled", defaults.navTextEnabled),
        navTextColor: normalizeColor(readString("navTextColor", defaults.navTextColor), defaults.navTextColor)
      };
    }
    settings = readSettings();
    function persist(key, value) {
      const storageKey = STORAGE_KEYS[key];
      if (!storageKey || !storage || typeof storage.setItem !== "function") return false;
      try {
        storage.setItem(storageKey, String(value));
        return true;
      } catch {
        return false;
      }
    }
    function snapshotHostState() {
      const body = hostDocument2?.body;
      if (!body) return false;
      for (const name of BODY_ATTRIBUTES) previousAttributes.set(name, body.hasAttribute(name) ? body.getAttribute(name) : null);
      for (const name of STYLE_PROPERTIES) {
        previousProperties.set(name, {
          value: body.style.getPropertyValue(name),
          priority: body.style.getPropertyPriority(name)
        });
      }
      return true;
    }
    function restoreAttribute(name) {
      const body = hostDocument2?.body;
      if (!body || !previousAttributes.has(name)) return;
      const value = previousAttributes.get(name);
      if (value === null) body.removeAttribute(name);
      else body.setAttribute(name, value);
    }
    function restoreProperty(name) {
      const body = hostDocument2?.body;
      const previous = previousProperties.get(name);
      if (!body || !previous) return;
      if (previous.value) body.style.setProperty(name, previous.value, previous.priority);
      else body.style.removeProperty(name);
    }
    function setAttribute(name, enabled) {
      const body = hostDocument2?.body;
      if (!body) return;
      if (enabled) body.setAttribute(name, "true");
      else body.removeAttribute(name);
    }
    function setProperty(name, value, enabled) {
      const body = hostDocument2?.body;
      if (!body) return;
      if (enabled) body.style.setProperty(name, String(value));
      else restoreProperty(name);
    }
    function apply() {
      if (!started || destroyed || !hostDocument2?.body) return false;
      setAttribute("data-tle-compat-layer-repair", settings.layerRepair);
      setAttribute("data-tle-compat-nav-repair", settings.navigationRepair);
      setAttribute("data-tle-compat-structure-repair", settings.structureRepair);
      setAttribute("data-tle-compat-panel-bg", settings.panelBackground);
      setAttribute("data-tle-compat-nav-text", settings.navTextEnabled);
      const body = hostDocument2.body;
      if (settings.panelBackground) body.setAttribute("data-tle-compat-panel-bg-mode", settings.panelBackgroundMode);
      else body.removeAttribute("data-tle-compat-panel-bg-mode");
      setProperty("--tle-nav-icon-opacity", settings.navIconOpacity, settings.navigationRepair);
      setProperty(
        "--tle-compat-panel-bg-custom",
        settings.panelBackgroundColor,
        settings.panelBackground && settings.panelBackgroundMode === "custom"
      );
      setProperty("--tle-nav-text-color", settings.navTextColor, settings.navTextEnabled);
      return true;
    }
    function getStatus() {
      return Object.freeze({
        started,
        destroyed,
        storageAvailable: Boolean(storage),
        settings: Object.freeze({ ...settings })
      });
    }
    function setSetting(key, value) {
      if (destroyed) return false;
      const next = { ...settings };
      let persistValue = value;
      switch (key) {
        case "layerRepair":
        case "navigationRepair":
        case "structureRepair":
        case "panelBackground":
        case "navTextEnabled":
          next[key] = Boolean(value);
          persistValue = next[key];
          break;
        case "navIconOpacity":
          next.navIconOpacity = normalizeOpacity(value, NaN);
          if (!Number.isFinite(next.navIconOpacity)) return false;
          persistValue = String(next.navIconOpacity);
          break;
        case "panelBackgroundMode":
          if (value !== "smart" && value !== "custom") return false;
          next.panelBackgroundMode = value;
          persistValue = value;
          break;
        case "panelBackgroundColor":
          next.panelBackgroundColor = normalizeColor(value, "");
          if (!next.panelBackgroundColor) return false;
          persistValue = next.panelBackgroundColor;
          break;
        case "navTextColor":
          next.navTextColor = normalizeColor(value, "");
          if (!next.navTextColor) return false;
          persistValue = next.navTextColor;
          break;
        default:
          return false;
      }
      if (key !== "structureRepair" && !persist(key, persistValue)) return false;
      settings = next;
      if (started) apply();
      return true;
    }
    function onThemeChange(event) {
      const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
      if (!target?.matches?.("#themes")) return;
      if (settings.structureRepair) setSetting("structureRepair", false);
    }
    function start() {
      if (destroyed || !hostWindow2 || !hostDocument2?.body) return false;
      if (started) return true;
      if (!snapshotHostState()) return false;
      style = hostDocument2.getElementById(STYLE_ID5);
      if (!style) {
        style = hostDocument2.createElement("style");
        style.id = STYLE_ID5;
        (hostDocument2.head || hostDocument2.documentElement).appendChild(style);
      }
      style.textContent = STYLE4;
      hostDocument2.addEventListener("change", onThemeChange, true);
      started = true;
      apply();
      return true;
    }
    function refresh() {
      if (!started || destroyed) return false;
      return apply();
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      if (started) hostDocument2?.removeEventListener("change", onThemeChange, true);
      for (const name of BODY_ATTRIBUTES) restoreAttribute(name);
      for (const name of STYLE_PROPERTIES) restoreProperty(name);
      style?.remove();
      style = null;
      started = false;
      return true;
    }
    return Object.freeze({ start, refresh, getStatus, setSetting, destroy });
  }

  // runtime/core/performance-sampler.js
  function createTLEPerformanceSampler(hostWindow2, getCoreVersion = () => null) {
    const win = hostWindow2 || {};
    const perf = win.performance || null;
    let active = null;
    let longTaskObserver = null;
    let longAnimationFrameObserver = null;
    let generationCleanups = [];
    let consumeLongTasks = null;
    let consumeLongFrames = null;
    const verifiedModuleSources = /* @__PURE__ */ new Map();
    const MAX_LONG_TASK_DETAILS = 200;
    const MAX_LONG_ANIMATION_FRAMES = 200;
    const MAX_TLE_ACTIVITY = 3e3;
    const MAX_GENERATION_INTERVALS = 200;
    const MAX_GENERATION_SESSIONS = 100;
    const MAX_SOURCE_IDENTITIES = 256;
    const MAX_RANK_ROWS = 512;
    const MAX_WORST_DETAILS = 20;
    function now() {
      try {
        const value = Number(perf?.now?.());
        return Number.isFinite(value) ? value : Date.now();
      } catch {
        return Date.now();
      }
    }
    function round2(value) {
      return Math.round((Number(value) || 0) * 100) / 100;
    }
    function readMemory() {
      try {
        const memory = perf?.memory;
        if (!memory) return null;
        return {
          usedJSHeapSize: Number(memory.usedJSHeapSize) || 0,
          totalJSHeapSize: Number(memory.totalJSHeapSize) || 0,
          jsHeapSizeLimit: Number(memory.jsHeapSizeLimit) || 0
        };
      } catch {
        return null;
      }
    }
    function safeText2(value, limit = 120) {
      return String(value || "").replace(/[\r\n\t]+/g, " ").slice(0, limit);
    }
    function safeScriptSource(value) {
      if (!value) return "";
      try {
        const url = new URL(String(value), win.location?.href);
        if (/^(?:chrome|moz|safari-web|ms-browser)-extension:$/.test(url.protocol)) return "[browser-extension]";
        if (url.protocol === "blob:") return "[blob-script]";
        if (url.protocol === "data:") return "[inline-script]";
        if (url.protocol === "file:") return "[local-file-script]";
        if (url.protocol === "http:" || url.protocol === "https:") {
          const segments = url.pathname.split("/").filter(Boolean);
          const filename = segments.pop() || "";
          if (!/^[A-Za-z0-9_.-]{1,100}\.(?:js|mjs|cjs)$/i.test(filename)) return "[web-script]";
          const path = segments.slice(-3).filter((part) => /^[A-Za-z0-9_.-]{1,64}$/.test(part) && !/[a-f0-9]{16,}/i.test(part));
          return "/" + [...path, filename].join("/");
        }
        return "[" + url.protocol.replace(":", "") + "-script]";
      } catch {
        return "[unavailable-script]";
      }
    }
    function safeInvoker(value) {
      const text = String(value || "");
      if (/^(?:https?:|blob:|data:|file:|chrome-extension:|moz-extension:|safari-web-extension:|ms-browser-extension:)/i.test(text)) return safeScriptSource(text);
      return /^[A-Za-z_$][A-Za-z0-9_$.:-]{0,80}$/.test(text) ? text : "[redacted-invoker]";
    }
    function safeFunctionName(value) {
      const name = String(value || "");
      return /^[A-Za-z_$][A-Za-z0-9_$.]{0,100}$/.test(name) ? name : "[anonymous-or-redacted]";
    }
    function registerVerifiedModuleSource(url, id, version2) {
      if (typeof url !== "string" || !url.startsWith("blob:") || url.length > 2048 || !/^[a-z0-9][a-z0-9._-]{0,99}$/i.test(id) || !/^\d+\.\d+\.\d+$/.test(version2)) return;
      if (verifiedModuleSources.size >= 256 && !verifiedModuleSources.has(url)) verifiedModuleSources.delete(verifiedModuleSources.keys().next().value);
      verifiedModuleSources.set(url, { moduleId: id, moduleVersion: version2 });
    }
    function identifySource(value) {
      const raw = String(value || "");
      if (!raw) return { id: "unavailable", source: "", owner: "unknown", evidence: "source-not-exposed" };
      const key = (/^https?:/i.test(raw) ? raw.split(/[?#]/, 1)[0] : raw).slice(0, 2048);
      const known = active.sourceIdentities.get(key);
      if (known) return known;
      if (active.sourceIdentities.size >= MAX_SOURCE_IDENTITIES) {
        active.sourceIdentityOverflow += 1;
        return { id: "overflow", source: "[source-limit]", owner: "unknown", evidence: "identity-limit" };
      }
      const verified = verifiedModuleSources.get(raw);
      let source = safeScriptSource(raw);
      let owner = "unknown", evidence = "unresolved";
      try {
        const url = new URL(raw, win.location?.href);
        const path = url.pathname || "";
        if (url.protocol === "http:" || url.protocol === "https:") {
          const sameOrigin = Boolean(url.origin && url.origin === new URL(win.location?.href).origin);
          if (/(?:^|\/)jerinmiss620-web\/Tavern-Layout-Engine(?:@[^/]+)?\//i.test(path) && /^(?:raw\.githubusercontent\.com|cdn\.jsdelivr\.net|github\.com)$/i.test(url.hostname || "")) {
            owner = "tle-repository";
            evidence = "repository-path";
          } else if (sameOrigin && /\/third-party\/JS-Slash-Runner\//i.test(path)) {
            owner = "tavern-helper";
            evidence = "same-origin-helper-path";
          } else if (sameOrigin && /\/(?:extensions\/third-party|third-party|lighttavern\/modules)\//i.test(path)) {
            owner = "extension";
            evidence = "same-origin-extension-path";
          } else if (sameOrigin && /^(?:\/scripts\/|\/lib\/|\/script\.js$|\/lib\.js$)/i.test(path)) {
            owner = "host-or-library";
            evidence = "same-origin-host-path";
          } else {
            owner = "web-script";
            evidence = "url-path-only";
          }
        } else if (url.protocol === "blob:") {
          evidence = "opaque-blob-identity";
        } else if (/extension:$/.test(url.protocol)) {
          owner = "browser-extension";
          evidence = "extension-protocol";
        }
      } catch {
      }
      if (verified) {
        source = "[TLE module] " + verified.moduleId;
        owner = "tle-module";
        evidence = "verified-loader-registration";
      }
      const identity = { id: "s" + (active.sourceIdentities.size + 1), source, owner, evidence, ...verified || {} };
      active.sourceIdentities.set(key, identity);
      return identity;
    }
    function sourcePosition(script, key) {
      const value = script?.[key];
      return Number.isInteger(value) && value >= 0 ? value : null;
    }
    function addRank(map, key, meta, duration, forced = 0, pause = 0, during = null) {
      let row = map.get(key);
      if (!row) {
        if (map.size >= MAX_RANK_ROWS) {
          key = "[overflow]";
          row = map.get(key);
          meta = { label: "[overflow]", evidence: "rank-limit" };
        }
        if (!row) {
          row = {
            ...meta,
            calls: 0,
            totalDurationMs: 0,
            maxDurationMs: 0,
            forcedStyleAndLayoutMs: 0,
            pauseMs: 0,
            duringGenerationMs: 0,
            outsideGenerationMs: 0,
            unknownGenerationMs: 0
          };
          map.set(key, row);
        }
      }
      row.calls += 1;
      row.totalDurationMs += duration;
      row.maxDurationMs = Math.max(row.maxDurationMs, duration);
      row.forcedStyleAndLayoutMs += forced;
      row.pauseMs += pause;
      row[during === true ? "duringGenerationMs" : during === false ? "outsideGenerationMs" : "unknownGenerationMs"] += duration;
    }
    function rankRows(map, resolved) {
      return Array.from(map.values(), (row) => ({
        ...row,
        totalDurationMs: round2(row.totalDurationMs),
        maxDurationMs: round2(row.maxDurationMs),
        forcedStyleAndLayoutMs: round2(row.forcedStyleAndLayoutMs),
        pauseMs: round2(row.pauseMs),
        duringGenerationMs: round2(row.duringGenerationMs),
        outsideGenerationMs: round2(row.outsideGenerationMs + (resolved ? row.unknownGenerationMs : 0)),
        unknownGenerationMs: round2(resolved ? 0 : row.unknownGenerationMs)
      })).sort((a, b) => b.totalDurationMs - a.totalDurationMs);
    }
    function worstCandidate(rows, duration) {
      return rows.length < MAX_WORST_DETAILS || duration > rows[rows.length - 1].durationMs;
    }
    function retainWorst(rows, item) {
      rows.push(item);
      rows.sort((a, b) => b.durationMs - a.durationMs);
      if (rows.length > MAX_WORST_DETAILS) rows.pop();
    }
    function aggregateFrame(entry, during, keepScripts) {
      const started = now();
      const scripts = [];
      let attributed = 0, count = 0;
      for (const script of entry.scripts || []) {
        const identity = identifySource(script?.sourceURL);
        const fn = safeFunctionName(script?.sourceFunctionName);
        const position = sourcePosition(script, "sourceCharPosition");
        const line = sourcePosition(script, "sourceLineNumber");
        const column = sourcePosition(script, "sourceColumnNumber");
        const invokerType = safeText2(script?.invokerType || "unknown", 40);
        const invoker = safeInvoker(script?.invoker);
        const duration = Math.max(0, Number(script?.duration) || 0);
        const forced = Math.max(0, Number(script?.forcedStyleAndLayoutDuration) || 0);
        const pause = Math.max(0, Number(script?.pauseDuration) || 0);
        const meta = { sourceId: identity.id, source: identity.source, owner: identity.owner, evidence: identity.evidence, ...identity.moduleId ? { moduleId: identity.moduleId, moduleVersion: identity.moduleVersion } : {} };
        const functionMeta = { ...meta, function: fn, sourceCharPosition: position, sourceLineNumber: line, sourceColumnNumber: column };
        const functionKey = JSON.stringify([identity.id, fn, position, line, column]);
        addRank(active.sourceRanks, identity.id, meta, duration, forced, pause, during);
        addRank(active.ownerRanks, identity.owner, { owner: identity.owner }, duration, forced, pause, during);
        addRank(active.functionRanks, functionKey, functionMeta, duration, forced, pause, during);
        addRank(active.invokerRanks, JSON.stringify([identity.id, invokerType, invoker]), { ...meta, invokerType, invoker }, duration, forced, pause, during);
        attributed += duration;
        count += 1;
        active.attributionScriptCount += 1;
        active.attributionForcedLayoutMs += forced;
        active.attributionPauseMs += pause;
        if (keepScripts && (scripts.length < 8 || duration > scripts[scripts.length - 1].durationMs)) {
          scripts.push({
            ...functionMeta,
            invokerType,
            invoker,
            durationMs: round2(duration),
            executionOffsetMs: round2((Number(script?.executionStart) || 0) - active.startedAtPerformance),
            forcedStyleAndLayoutDurationMs: round2(forced),
            pauseDurationMs: round2(pause)
          });
          scripts.sort((a, b) => b.durationMs - a.durationMs);
          if (scripts.length > 8) scripts.pop();
        }
      }
      active.attributionFramesProcessed += 1;
      if (count) active.attributionFramesWithScripts += 1;
      else active.attributionFramesWithoutScripts += 1;
      active.attributionScriptDurationMs += attributed;
      const renderStart = Number(entry.renderStart) || 0;
      const layoutStart = Number(entry.styleAndLayoutStart) || 0;
      const end = (Number(entry.startTime) || 0) + Math.max(0, Number(entry.duration) || 0);
      const render = renderStart > 0 ? Math.max(0, end - renderStart) : 0;
      const layout = layoutStart > 0 ? Math.max(0, end - layoutStart) : 0;
      active.attributionRenderMs += render;
      active.attributionLayoutMs += layout;
      active.attributionBlockingMs += Math.max(0, Number(entry.blockingDuration) || 0);
      active.attributionProcessingMs += Math.max(0, now() - started);
      return { scripts, count, attributed, render, layout };
    }
    function getRow(collection, label) {
      const key = String(label || "unnamed").slice(0, 100);
      if (!collection[key]) {
        collection[key] = { calls: 0, totalDurationMs: 0, maxDurationMs: 0, records: 0, addedNodes: 0, removedNodes: 0 };
      }
      return collection[key];
    }
    function record(collectionName, label, duration, details = {}) {
      if (!active) return;
      const row = getRow(active[collectionName], label);
      const elapsed = Math.max(0, Number(duration) || 0);
      row.calls += 1;
      row.totalDurationMs += elapsed;
      row.maxDurationMs = Math.max(row.maxDurationMs, elapsed);
      row.records += Math.max(0, Number(details.records) || 0);
      row.addedNodes += Math.max(0, Number(details.addedNodes) || 0);
      row.removedNodes += Math.max(0, Number(details.removedNodes) || 0);
    }
    function recordActivity(kind, label, startTime, duration) {
      if (!active) return;
      const elapsed = Math.max(0, Number(duration) || 0);
      addRank(
        active.tleSyncRanks,
        kind + ":" + String(label || "unnamed"),
        { kind, label: String(label || "unnamed").slice(0, 100) },
        elapsed,
        0,
        0,
        isDuringGeneration(Number(startTime) || 0, (Number(startTime) || 0) + elapsed)
      );
      if (!elapsed) return;
      const item = {
        kind,
        label: String(label || "unnamed").slice(0, 100),
        startTime: Number(startTime) || 0,
        duration: elapsed
      };
      if (active.tleActivity.length < MAX_TLE_ACTIVITY) active.tleActivity.push(item);
      else {
        active.tleActivity[active.tleActivityCursor] = item;
        active.tleActivityCursor = (active.tleActivityCursor + 1) % MAX_TLE_ACTIVITY;
        active.tleActivityDroppedCount += 1;
      }
    }
    function summarizeOverlappingTLEActivity(startTime, endTime) {
      if (!active || endTime <= startTime) return [];
      active.overlapAnalysisCalls += 1;
      const groups = /* @__PURE__ */ Object.create(null);
      for (const item of active.tleActivity) {
        active.overlapActivityEntriesInspected += 1;
        const overlap = Math.max(0, Math.min(endTime, item.startTime + item.duration) - Math.max(startTime, item.startTime));
        if (!overlap) continue;
        const key = item.kind + ":" + item.label;
        const row = groups[key] || (groups[key] = {
          kind: item.kind,
          label: item.label,
          calls: 0,
          overlapDurationMs: 0,
          maxOverlapDurationMs: 0
        });
        row.calls += 1;
        row.overlapDurationMs += overlap;
        row.maxOverlapDurationMs = Math.max(row.maxOverlapDurationMs, overlap);
      }
      return Object.values(groups).map((row) => ({
        ...row,
        overlapDurationMs: round2(row.overlapDurationMs),
        maxOverlapDurationMs: round2(row.maxOverlapDurationMs)
      })).sort((a, b) => b.overlapDurationMs - a.overlapDurationMs).slice(0, 12);
    }
    function isDuringGeneration(startTime, endTime) {
      if (!active?.generationEventSubscriptionAvailable || active.generationStartedCount === 0) return null;
      for (const interval of active.generationIntervals) {
        if (interval.startTime < endTime && interval.endTime > startTime) return true;
      }
      if (active.generationStartTime !== null) {
        return active.generationStartTime < endTime && now() > startTime;
      }
      return false;
    }
    function closeGenerationInterval(endTime, completion = "ended") {
      if (!active || active.generationStartTime === null) return;
      const startTime = active.generationStartTime;
      const end = Math.max(startTime, Number(endTime) || startTime);
      active.generationDurationMs += end - startTime;
      active.generationIntervals.push({ startTime, endTime: end });
      if (active.generationIntervals.length > MAX_GENERATION_INTERVALS) active.generationIntervals.shift();
      const current = active.currentGenerationSession;
      if (current) {
        current.endOffsetMs = round2(end - active.startedAtPerformance);
        current.durationMs = round2(end - startTime);
        current.completion = completion;
        active.generationSessions.push(current);
        if (active.generationSessions.length > MAX_GENERATION_SESSIONS) {
          active.generationSessions.shift();
          active.generationSessionsDropped += 1;
        }
      }
      active.generationStartTime = null;
      active.currentGenerationSession = null;
      if (completion === "ended") active.generationEndedCount += 1;
      else if (completion === "stopped") active.generationStoppedCount += 1;
      else active.generationInterruptedCount += 1;
    }
    function startGenerationInterval(type, dryRun) {
      if (!active) return;
      const generationType = String(type || "unknown").toLowerCase();
      if (dryRun || generationType === "quiet" || generationType === "impersonate") return;
      const startTime = now();
      if (active.generationStartTime !== null) closeGenerationInterval(startTime, "superseded");
      active.generationStartTime = startTime;
      active.generationStartedCount += 1;
      active.currentGenerationSession = {
        index: active.generationStartedCount,
        generationType: safeText2(generationType, 32),
        startOffsetMs: round2(startTime - active.startedAtPerformance),
        endOffsetMs: null,
        durationMs: null,
        streamEventCount: 0,
        firstStreamEventOffsetMs: null,
        lastStreamEventOffsetMs: null,
        completion: "in-progress"
      };
    }
    function bindGenerationEvents() {
      generationCleanups = [];
      let context = null;
      try {
        context = win.SillyTavern?.getContext?.() || null;
      } catch {
      }
      const source = context?.eventSource;
      const types = context?.eventTypes || context?.event_types;
      const remove = source?.removeListener || source?.off;
      if (!source || typeof source.on !== "function" || typeof remove !== "function" || !types) return false;
      const add = (key, handler) => {
        const type = types[key];
        if (typeof type !== "string" || !type) return false;
        try {
          source.on(type, handler);
          generationCleanups.push(() => {
            try {
              remove.call(source, type, handler);
            } catch {
            }
          });
          return true;
        } catch {
          return false;
        }
      };
      const started = add("GENERATION_STARTED", (type, _details, dryRun) => {
        startGenerationInterval(type, dryRun);
      });
      const ended = add("GENERATION_ENDED", () => {
        if (active) closeGenerationInterval(now(), "ended");
      });
      const stopped = add("GENERATION_STOPPED", () => {
        if (active) closeGenerationInterval(now(), "stopped");
      });
      active.streamEventTrackingAvailable = add("STREAM_TOKEN_RECEIVED", () => {
        if (!active) return;
        const time = now();
        active.streamEventCount += 1;
        if (active.firstStreamEventTime === null) active.firstStreamEventTime = time;
        active.lastStreamEventTime = time;
        const current = active.currentGenerationSession;
        if (current) {
          current.streamEventCount += 1;
          if (current.firstStreamEventOffsetMs === null) current.firstStreamEventOffsetMs = round2(time - active.startedAtPerformance);
          current.lastStreamEventOffsetMs = round2(time - active.startedAtPerformance);
        } else {
          active.streamEventsOutsideGenerationCount += 1;
        }
      });
      active.generationEventSubscriptionAvailable = started && (ended || stopped);
      active.generationTrackingAvailable = active.generationEventSubscriptionAvailable;
      if (!active.generationEventSubscriptionAvailable && !active.streamEventTrackingAvailable) clearGenerationEvents();
      return active.generationEventSubscriptionAvailable;
    }
    function clearGenerationEvents() {
      for (const cleanup of generationCleanups.splice(0)) {
        try {
          cleanup();
        } catch {
        }
      }
    }
    function wrapObserver(label, callback) {
      if (typeof callback !== "function") return callback;
      return function tleMeasuredObserverCallback(records, ...args) {
        if (!active) return callback.call(this, records, ...args);
        const started = now();
        let addedNodes = 0;
        let removedNodes = 0;
        if (Array.isArray(records)) {
          for (const item of records) {
            addedNodes += item?.addedNodes?.length || 0;
            removedNodes += item?.removedNodes?.length || 0;
          }
        }
        try {
          return callback.call(this, records, ...args);
        } finally {
          const elapsed = now() - started;
          record("observers", label, elapsed, {
            records: Array.isArray(records) ? records.length : 0,
            addedNodes,
            removedNodes
          });
          recordActivity("observer", label, started, elapsed);
        }
      };
    }
    function wrapCallback(label, callback) {
      return function tleMeasuredCallback(...args) {
        if (!active) return callback.apply(this, args);
        return measure(label, () => callback.apply(this, args));
      };
    }
    function measure(label, callback) {
      if (typeof callback !== "function") throw new TypeError("Performance measure requires a callback.");
      if (!active) return callback();
      const session = active;
      const started = now();
      let result;
      try {
        result = callback();
      } catch (error) {
        const elapsed = now() - started;
        record("operations", label, elapsed);
        recordActivity("operation", label, started, elapsed);
        throw error;
      }
      const synchronousDuration = Math.max(0, now() - started);
      recordActivity("operation", label, started, synchronousDuration);
      const finish = () => {
        if (active === session) record("operations", label, now() - started);
      };
      if (result && typeof result.then === "function") return result.then(
        (value) => {
          finish();
          return value;
        },
        (error) => {
          finish();
          throw error;
        }
      );
      finish();
      return result;
    }
    function getResources(startTime) {
      const entries = [];
      try {
        for (const item of perf?.getEntriesByType?.("resource") || []) {
          if (Number(item.startTime) < startTime) continue;
          let resourceUrl;
          try {
            resourceUrl = new URL(item.name, win.location?.href);
          } catch {
            continue;
          }
          const pathname = resourceUrl.pathname;
          const isTleRepositoryAsset = /(?:^|\/)jerinmiss620-web\/Tavern-Layout-Engine(?:@[^/]+)?\//i.test(pathname);
          const isTleNamedAsset = /(?:^|\/)TLE(?:[._/-]|$)/i.test(pathname);
          if (!isTleRepositoryAsset && !isTleNamedAsset) continue;
          entries.push({
            path: pathname.slice(-180),
            durationMs: round2(item.duration),
            transferSize: Number(item.transferSize) || 0,
            decodedBodySize: Number(item.decodedBodySize) || 0
          });
        }
      } catch {
      }
      return entries.slice(-80);
    }
    function navigationTiming() {
      try {
        const item = perf?.getEntriesByType?.("navigation")?.[0];
        if (!item) return null;
        return {
          responseEndMs: Math.round(Number(item.responseEnd) || 0),
          domContentLoadedMs: Math.round(Number(item.domContentLoadedEventEnd) || 0),
          loadEventMs: Math.round(Number(item.loadEventEnd) || 0),
          transferSize: Number(item.transferSize) || 0
        };
      } catch {
        return null;
      }
    }
    function pushBounded(collection, item, limit, overflowKey) {
      collection.push(item);
      if (collection.length > limit) {
        collection.shift();
        active[overflowKey] += 1;
      }
    }
    function observeLongTasks() {
      try {
        const Observer = win.PerformanceObserver;
        if (typeof Observer !== "function") return;
        if (Array.isArray(Observer.supportedEntryTypes) && !Observer.supportedEntryTypes.includes("longtask")) return;
        consumeLongTasks = (list) => {
          if (!active) return;
          const processingSession = active, processingStart = now();
          try {
            for (const entry of list.getEntries()) {
              const duration = Math.max(0, Number(entry.duration) || 0);
              const startTime = Number(entry.startTime) || 0;
              const endTime = startTime + duration;
              if (entry.attribution?.length) active.longTaskAttributionAvailable = true;
              active.longTaskCount += 1;
              active.longTaskDurationMs += duration;
              active.longTaskMaxDurationMs = Math.max(active.longTaskMaxDurationMs, duration);
              const duringGeneration = isDuringGeneration(startTime, endTime);
              if (duringGeneration === true) {
                active.longTasksDuringGenerationCount += 1;
                active.longTaskDurationDuringGenerationMs += duration;
              } else if (duringGeneration === false) {
                active.longTasksOutsideGenerationCount += 1;
                active.longTaskDurationOutsideGenerationMs += duration;
              }
              const taskContext = safeText2(entry.name || "unknown", 40);
              addRank(active.taskContextRanks, taskContext, { context: taskContext }, duration, 0, 0, duringGeneration);
              if (worstCandidate(active.worstTasks, duration)) retainWorst(active.worstTasks, { offsetMs: round2(startTime - active.startedAtPerformance), durationMs: round2(duration), context: taskContext, duringGeneration });
              if (active.longTasks.length >= MAX_LONG_TASK_DETAILS) {
                active.longTaskDetailsDropped += 1;
                continue;
              }
              const attribution = Array.from(entry.attribution || []);
              pushBounded(active.longTasks, {
                offsetMs: round2(startTime - active.startedAtPerformance),
                durationMs: round2(duration),
                context: safeText2(entry.name || "unknown", 40),
                containerTypes: [...new Set(attribution.map((item) => safeText2(item?.containerType, 32)).filter(Boolean))],
                duringGeneration,
                tleActivity: summarizeOverlappingTLEActivity(startTime, endTime)
              }, MAX_LONG_TASK_DETAILS, "longTaskDetailsDropped");
            }
          } finally {
            processingSession.longTaskObserverProcessingMs += Math.max(0, now() - processingStart);
          }
        };
        longTaskObserver = new Observer(consumeLongTasks);
        longTaskObserver.observe({ type: "longtask", buffered: false });
        active.longTaskApiAvailable = true;
      } catch {
        try {
          longTaskObserver?.disconnect();
        } catch {
        }
        longTaskObserver = null;
      }
    }
    function observeLongAnimationFrames() {
      try {
        const Observer = win.PerformanceObserver;
        if (typeof Observer !== "function") return;
        const supported = Observer.supportedEntryTypes;
        if (Array.isArray(supported) && !supported.includes("long-animation-frame")) return;
        consumeLongFrames = (list) => {
          if (!active) return;
          const processingSession = active, processingStart = now();
          try {
            for (const entry of list.getEntries()) {
              const duration = Math.max(0, Number(entry.duration) || 0);
              const startTime = Number(entry.startTime) || 0;
              const endTime = startTime + duration;
              active.longAnimationFrameCount += 1;
              active.longAnimationFrameDurationMs += duration;
              active.longAnimationFrameMaxDurationMs = Math.max(active.longAnimationFrameMaxDurationMs, duration);
              const duringGeneration = isDuringGeneration(startTime, endTime);
              if (duringGeneration === true) {
                active.longAnimationFramesDuringGenerationCount += 1;
                active.longAnimationFrameDurationDuringGenerationMs += duration;
              } else if (duringGeneration === false) {
                active.longAnimationFramesOutsideGenerationCount += 1;
                active.longAnimationFrameDurationOutsideGenerationMs += duration;
              }
              const retainDetail = active.longAnimationFrames.length < MAX_LONG_ANIMATION_FRAMES;
              const retainWorstDetail = worstCandidate(active.worstFrames, duration);
              const data = aggregateFrame(entry, duringGeneration, retainDetail || retainWorstDetail);
              if (!retainDetail) active.longAnimationFrameDetailsDropped += 1;
              if (!retainDetail && !retainWorstDetail) continue;
              const detail = {
                offsetMs: round2(startTime - active.startedAtPerformance),
                durationMs: round2(duration),
                blockingDurationMs: round2(entry.blockingDuration),
                renderDurationMs: round2(data.render),
                styleAndLayoutDurationMs: round2(data.layout),
                attributedScriptDurationMs: round2(data.attributed),
                scriptDetailsDropped: Math.max(0, data.count - data.scripts.length),
                workHint: data.count ? "javascript-attribution-present" : data.render > 0 ? "render-phase-without-script-attribution" : "no-script-attribution",
                duringGeneration,
                scripts: data.scripts
              };
              if (retainWorstDetail) retainWorst(active.worstFrames, detail);
              if (retainDetail) active.longAnimationFrames.push({
                ...detail,
                tleActivity: summarizeOverlappingTLEActivity(startTime, endTime)
              });
            }
          } finally {
            processingSession.longFrameObserverProcessingMs += Math.max(0, now() - processingStart);
          }
        };
        longAnimationFrameObserver = new Observer(consumeLongFrames);
        longAnimationFrameObserver.observe({ type: "long-animation-frame", buffered: false });
        active.longAnimationFrameApiAvailable = true;
      } catch {
        try {
          longAnimationFrameObserver?.disconnect();
        } catch {
        }
        longAnimationFrameObserver = null;
      }
    }
    function start() {
      if (active) return snapshot();
      const startedAt = (/* @__PURE__ */ new Date()).toISOString();
      const startedAtPerformance = now();
      active = {
        startedAt,
        startedAtPerformance,
        memoryBefore: readMemory(),
        observers: /* @__PURE__ */ Object.create(null),
        operations: /* @__PURE__ */ Object.create(null),
        sourceIdentities: /* @__PURE__ */ new Map(),
        sourceIdentityOverflow: 0,
        sourceRanks: /* @__PURE__ */ new Map(),
        ownerRanks: /* @__PURE__ */ new Map(),
        functionRanks: /* @__PURE__ */ new Map(),
        invokerRanks: /* @__PURE__ */ new Map(),
        taskContextRanks: /* @__PURE__ */ new Map(),
        tleSyncRanks: /* @__PURE__ */ new Map(),
        worstTasks: [],
        worstFrames: [],
        attributionFramesProcessed: 0,
        attributionFramesWithScripts: 0,
        attributionFramesWithoutScripts: 0,
        attributionScriptCount: 0,
        attributionScriptDurationMs: 0,
        attributionForcedLayoutMs: 0,
        attributionPauseMs: 0,
        attributionRenderMs: 0,
        attributionLayoutMs: 0,
        attributionBlockingMs: 0,
        attributionProcessingMs: 0,
        longTaskObserverProcessingMs: 0,
        longFrameObserverProcessingMs: 0,
        tleActivity: [],
        tleActivityCursor: 0,
        tleActivityDroppedCount: 0,
        overlapAnalysisCalls: 0,
        overlapActivityEntriesInspected: 0,
        longTaskCount: 0,
        longTaskDurationMs: 0,
        longTaskMaxDurationMs: 0,
        longTaskDurationDuringGenerationMs: 0,
        longTaskDurationOutsideGenerationMs: 0,
        longTaskApiAvailable: false,
        longTaskAttributionAvailable: false,
        longTasks: [],
        longTaskDetailsDropped: 0,
        longTasksDuringGenerationCount: 0,
        longTasksOutsideGenerationCount: 0,
        longAnimationFrameApiAvailable: false,
        longAnimationFrameCount: 0,
        longAnimationFrameDurationMs: 0,
        longAnimationFrameMaxDurationMs: 0,
        longAnimationFrameDurationDuringGenerationMs: 0,
        longAnimationFrameDurationOutsideGenerationMs: 0,
        longAnimationFrames: [],
        longAnimationFrameDetailsDropped: 0,
        longAnimationFramesDuringGenerationCount: 0,
        longAnimationFramesOutsideGenerationCount: 0,
        generationTrackingAvailable: false,
        generationEventSubscriptionAvailable: false,
        generationStartTime: null,
        currentGenerationSession: null,
        generationIntervals: [],
        generationSessions: [],
        generationSessionsDropped: 0,
        generationDurationMs: 0,
        generationStoppedCount: 0,
        generationInterruptedCount: 0,
        streamEventsOutsideGenerationCount: 0,
        streamEventTrackingAvailable: false,
        streamEventCount: 0,
        firstStreamEventTime: null,
        lastStreamEventTime: null,
        generationStartedCount: 0,
        generationEndedCount: 0
      };
      bindGenerationEvents();
      observeLongTasks();
      observeLongAnimationFrames();
      return snapshot();
    }
    function summarize(collection) {
      return Object.entries(collection || {}).map(([label, row]) => ({
        label,
        calls: row.calls,
        totalDurationMs: round2(row.totalDurationMs),
        averageDurationMs: row.calls ? round2(row.totalDurationMs / row.calls) : 0,
        maxDurationMs: round2(row.maxDurationMs),
        records: row.records,
        addedNodes: row.addedNodes,
        removedNodes: row.removedNodes
      })).sort((a, b) => b.totalDurationMs - a.totalDurationMs);
    }
    function summarizeGeneration(session) {
      const totalDurationMs = session.generationDurationMs;
      const duringLongTasks = session.longTasksDuringGenerationCount;
      const rawOutsideLongTasks = session.longTasksOutsideGenerationCount;
      const rawUnknownLongTasks = Math.max(0, session.longTaskCount - duringLongTasks - rawOutsideLongTasks);
      const duringFrames = session.longAnimationFramesDuringGenerationCount;
      const rawOutsideFrames = session.longAnimationFramesOutsideGenerationCount;
      const rawUnknownFrames = Math.max(0, session.longAnimationFrameCount - duringFrames - rawOutsideFrames);
      const preGenerationResolved = session.generationStartedCount > 0;
      const outsideLongTasks = rawOutsideLongTasks + (preGenerationResolved ? rawUnknownLongTasks : 0);
      const unknownLongTasks = preGenerationResolved ? 0 : rawUnknownLongTasks;
      const unknownLongTaskDurationMs = Math.max(
        0,
        session.longTaskDurationMs - session.longTaskDurationDuringGenerationMs - session.longTaskDurationOutsideGenerationMs
      );
      const outsideLongTaskDurationMs = session.longTaskDurationOutsideGenerationMs + (preGenerationResolved ? unknownLongTaskDurationMs : 0);
      const outsideFrames = rawOutsideFrames + (preGenerationResolved ? rawUnknownFrames : 0);
      const unknownFrames = preGenerationResolved ? 0 : rawUnknownFrames;
      const unknownFrameDurationMs = Math.max(
        0,
        session.longAnimationFrameDurationMs - session.longAnimationFrameDurationDuringGenerationMs - session.longAnimationFrameDurationOutsideGenerationMs
      );
      const outsideFrameDurationMs = session.longAnimationFrameDurationOutsideGenerationMs + (preGenerationResolved ? unknownFrameDurationMs : 0);
      const sessions = session.generationSessions.map((item) => ({
        ...item,
        streamEvidence: item.streamEventCount > 0 ? "stream-events-observed" : session.streamEventTrackingAvailable ? "no-stream-events-observed" : "tracking-unavailable"
      }));
      const streamingObserved = sessions.filter((item) => item.streamEventCount > 0).length;
      const noStreamObserved = sessions.filter((item) => item.streamEventCount === 0 && session.streamEventTrackingAvailable).length;
      const streamUnknown = sessions.filter((item) => !session.streamEventTrackingAvailable).length;
      const streamingStatus = !session.streamEventTrackingAvailable ? "tracking-unavailable" : !sessions.length ? "no-generation-observed" : streamingObserved > 0 ? "stream-events-observed" : "no-stream-events-observed";
      return {
        eventSubscriptionAvailable: session.generationEventSubscriptionAvailable,
        eventsObserved: preGenerationResolved,
        preGenerationEventsReclassifiedAsOutside: preGenerationResolved,
        startedCount: session.generationStartedCount,
        endedCount: session.generationEndedCount,
        stoppedCount: session.generationStoppedCount,
        interruptedCount: session.generationInterruptedCount,
        activeDurationMs: round2(totalDurationMs),
        sessions,
        sessionsDropped: session.generationSessionsDropped,
        streamEventTrackingAvailable: session.streamEventTrackingAvailable,
        streamEventCount: session.streamEventCount,
        streamEventsOutsideGenerationCount: session.streamEventsOutsideGenerationCount,
        firstStreamEventOffsetMs: session.firstStreamEventTime === null ? null : round2(session.firstStreamEventTime - session.startedAtPerformance),
        lastStreamEventOffsetMs: session.lastStreamEventTime === null ? null : round2(session.lastStreamEventTime - session.startedAtPerformance),
        streamingEvidence: {
          status: streamingStatus,
          streamingObservedGenerationCount: streamingObserved,
          noStreamEventsObservedGenerationCount: noStreamObserved,
          trackingUnknownGenerationCount: streamUnknown,
          note: "\u89C2\u5BDF\u5230 STREAM_TOKEN_RECEIVED \u662F\u6D41\u5F0F\u4E8B\u4EF6\u7684\u6B63\u5411\u8BC1\u636E\uFF1B\u672A\u89C2\u5BDF\u5230\u4E8B\u4EF6\u4E0D\u7B49\u4E8E\u5DF2\u8BC1\u660E\u5173\u95ED\u6D41\u5F0F\u8F93\u51FA\u3002"
        },
        longTasksDuringGeneration: duringLongTasks,
        longTaskDurationDuringGenerationMs: round2(session.longTaskDurationDuringGenerationMs),
        longTasksOutsideGeneration: outsideLongTasks,
        longTaskDurationOutsideGenerationMs: round2(outsideLongTaskDurationMs),
        longTasksGenerationUnknown: unknownLongTasks,
        longAnimationFramesDuringGeneration: duringFrames,
        longAnimationFrameDurationDuringGenerationMs: round2(session.longAnimationFrameDurationDuringGenerationMs),
        longAnimationFramesOutsideGeneration: outsideFrames,
        longAnimationFrameDurationOutsideGenerationMs: round2(outsideFrameDurationMs),
        longAnimationFramesGenerationUnknown: unknownFrames,
        classificationNote: "\u89C2\u5BDF\u5230\u9996\u8F6E\u771F\u5B9E\u751F\u6210\u4E8B\u4EF6\u540E\uFF0C\u9996\u8F6E\u751F\u6210\u5F00\u59CB\u524D\u7684\u957F\u4EFB\u52A1/\u957F\u5E27\u56DE\u6EAF\u5F52\u7C7B\u4E3A\u751F\u6210\u4E4B\u5916\uFF1B\u82E5\u6574\u6B21\u91C7\u6837\u672A\u89C2\u5BDF\u5230\u751F\u6210\u4E8B\u4EF6\u5219\u4FDD\u7559\u672A\u77E5\u3002\u751F\u6210\u671F\u95F4\u4EC5\u8868\u793A\u65F6\u95F4\u91CD\u53E0\uFF0C\u4E0D\u8BC1\u660E\u751F\u6210\u6216\u6D41\u5F0F\u8F93\u51FA\u662F\u957F\u4EFB\u52A1\u7684\u539F\u56E0\u3002"
      };
    }
    function perMinute(value, durationMs) {
      return durationMs > 0 ? round2((Number(value) || 0) * 6e4 / durationMs) : null;
    }
    function snapshot() {
      if (!active) return { active: false };
      return {
        active: true,
        startedAt: active.startedAt,
        elapsedMs: Math.round(Math.max(0, now() - active.startedAtPerformance)),
        longTaskApiAvailable: active.longTaskApiAvailable,
        longAnimationFrameApiAvailable: active.longAnimationFrameApiAvailable,
        generationEventSubscriptionAvailable: active.generationEventSubscriptionAvailable,
        generationEventsObserved: active.generationStartedCount > 0,
        longTaskCount: active.longTaskCount,
        longTaskDurationMs: round2(active.longTaskDurationMs),
        longAnimationFrameCount: active.longAnimationFrameCount,
        observerCount: Object.values(active.observers).reduce((sum, row) => sum + row.calls, 0),
        operationCount: Object.values(active.operations).reduce((sum, row) => sum + row.calls, 0)
      };
    }
    function stop() {
      if (!active) return null;
      const session = active;
      const stoppedAt = (/* @__PURE__ */ new Date()).toISOString();
      const stoppedAtPerformance = now();
      for (const [observer, consume] of [[longTaskObserver, consumeLongTasks], [longAnimationFrameObserver, consumeLongFrames]]) {
        try {
          const entries = observer?.takeRecords?.() || [];
          if (entries.length && consume) consume({ getEntries: () => entries });
        } catch {
        }
      }
      consumeLongTasks = null;
      consumeLongFrames = null;
      if (session.generationStartTime !== null) closeGenerationInterval(stoppedAtPerformance, "sample-stopped");
      const generation = summarizeGeneration(session);
      clearGenerationEvents();
      try {
        longTaskObserver?.disconnect();
      } catch {
      }
      try {
        longAnimationFrameObserver?.disconnect();
      } catch {
      }
      longTaskObserver = null;
      longAnimationFrameObserver = null;
      const memoryAfter = readMemory();
      const resources = getResources(session.startedAtPerformance);
      const sampleDurationMs = round2(Math.max(0, stoppedAtPerformance - session.startedAtPerformance));
      const observerRows = summarize(session.observers);
      const operationRows = summarize(session.operations);
      const observerTotalDurationMs = observerRows.reduce((sum, item) => sum + item.totalDurationMs, 0);
      const operationTotalDurationMs = operationRows.reduce((sum, item) => sum + item.totalDurationMs, 0);
      const comparison = {
        sampleDurationMs,
        generationDurationMs: generation.activeDurationMs,
        sampleWindow: {
          longTasksPerMinute: perMinute(session.longTaskCount, sampleDurationMs),
          longTaskDurationMsPerMinute: perMinute(session.longTaskDurationMs, sampleDurationMs),
          longAnimationFramesPerMinute: perMinute(session.longAnimationFrameCount, sampleDurationMs),
          longAnimationFrameDurationMsPerMinute: perMinute(session.longAnimationFrameDurationMs, sampleDurationMs),
          observerCallbacksPerMinute: perMinute(observerRows.reduce((sum, item) => sum + item.calls, 0), sampleDurationMs),
          observerCallbackDurationMsPerMinute: perMinute(observerTotalDurationMs, sampleDurationMs),
          operationWaitDurationMsPerMinute: perMinute(operationTotalDurationMs, sampleDurationMs)
        },
        generationWindow: {
          longTasksPerMinute: perMinute(generation.longTasksDuringGeneration, generation.activeDurationMs),
          longTaskDurationMsPerMinute: perMinute(generation.longTaskDurationDuringGenerationMs, generation.activeDurationMs),
          longAnimationFramesPerMinute: perMinute(generation.longAnimationFramesDuringGeneration, generation.activeDurationMs),
          longAnimationFrameDurationMsPerMinute: perMinute(generation.longAnimationFrameDurationDuringGenerationMs, generation.activeDurationMs)
        },
        note: "\u4F18\u5148\u6BD4\u8F83 generationWindow\uFF1BsampleWindow \u8FD8\u5305\u542B\u91C7\u6837\u671F\u95F4\u7684\u95F2\u7F6E\u53CA\u5176\u4ED6\u64CD\u4F5C\u3002"
      };
      const resolveGenerationDetails = (rows) => generation.preGenerationEventsReclassifiedAsOutside ? rows.map((item) => item.duringGeneration === null ? { ...item, duringGeneration: false } : item) : rows;
      const report2 = {
        reportType: "Tavern Layout Engine Performance Sample",
        reportVersion: 6,
        coreVersion: getCoreVersion() || null,
        startedAt: session.startedAt,
        stoppedAt,
        sampleDurationMs,
        privacy: {
          collected: [
            "\u91C7\u6837\u671F\u95F4 TLE \u6807\u8BB0\u7684\u89C2\u5BDF\u5668\u56DE\u8C03\u6B21\u6570\u4E0E\u8017\u65F6",
            "\u663E\u5F0F\u6D4B\u91CF\u7684 TLE \u64CD\u4F5C\u8017\u65F6\uFF08\u5F02\u6B65\u64CD\u4F5C\u540C\u65F6\u4FDD\u7559\u603B\u7B49\u5F85\u8017\u65F6\uFF09",
            "\u6D4F\u89C8\u5668 Long Task \u5355\u6B21\u8BB0\u5F55\u3001\u65F6\u95F4\u4F4D\u7F6E\u4E0E\u53EF\u7528\u7684\u5BB9\u5668\u5F52\u56E0",
            "\u6D4F\u89C8\u5668\u652F\u6301\u65F6\u7684 Long Animation Frame \u811A\u672C\u6765\u6E90\u3001\u51FD\u6570\u540D\u79F0\u3001\u6E90\u7801\u4F4D\u7F6E\u3001\u6267\u884C\u8017\u65F6\u53CA\u5E03\u5C40\u8017\u65F6\uFF1B\u5168\u5468\u671F\u805A\u5408\u4E0E\u672C\u6B21\u91C7\u6837\u533F\u540D\u6765\u6E90 ID",
            "TLE \u540C\u6B65\u56DE\u8C03/\u64CD\u4F5C\u4E0E\u957F\u4EFB\u52A1\u65F6\u95F4\u7A97\u7684\u91CD\u53E0\u7EDF\u8BA1",
            "\u6BCF\u6B21\u751F\u6210\u72EC\u7ACB\u7684\u5F00\u59CB/\u7ED3\u675F\u65F6\u95F4\u7A97\u53CA\u6D41\u5F0F\u4E8B\u4EF6\u8BC1\u636E\uFF08\u4E0D\u8BFB\u53D6\u4E8B\u4EF6\u5185\u5BB9\uFF09",
            "\u6309\u91C7\u6837\u7A97\u53E3\u548C\u751F\u6210\u7A97\u53E3\u5F52\u4E00\u5316\u7684\u957F\u4EFB\u52A1\u3001\u957F\u5E27\u4E0E TLE \u89C2\u5BDF\u5668\u6307\u6807",
            "\u6D4F\u89C8\u5668\u53EF\u7528\u65F6\u7684 JS Heap \u524D\u540E\u5FEB\u7167",
            "TLE \u76F8\u5173\u8D44\u6E90\u7684\u8DEF\u5F84\u3001\u52A0\u8F7D\u8017\u65F6\u4E0E\u5B57\u8282\u6570"
          ],
          excluded: [
            "\u804A\u5929\u6B63\u6587\u3001\u6D88\u606F\u5185\u5BB9\u3001\u89D2\u8272\u5361\u3001\u4E16\u754C\u4E66\u6B63\u6587\u3001\u63D0\u793A\u8BCD",
            "\u8F93\u5165\u6846\u5185\u5BB9\u3001\u8868\u5355\u503C\u3001API Key\u3001\u4EE4\u724C\u3001Cookie\u3001\u5BC6\u7801",
            "\u8D44\u6E90 URL \u67E5\u8BE2\u53C2\u6570\u4E0E\u7247\u6BB5\u3001\u6D4F\u89C8\u5668\u6269\u5C55 ID\u3001\u672C\u5730\u6587\u4EF6\u5B8C\u6574\u8DEF\u5F84",
            "\u4EFB\u610F DOM \u6587\u672C\u6216 HTML"
          ]
        },
        runtime: {
          longTaskApiAvailable: session.longTaskApiAvailable,
          longTaskAttributionAvailable: session.longTaskAttributionAvailable,
          longTaskCount: session.longTaskCount,
          longTaskDurationMs: round2(session.longTaskDurationMs),
          longTaskMaxDurationMs: round2(session.longTaskMaxDurationMs),
          longTaskDetailsCount: session.longTasks.length,
          longTaskDetailsDropped: session.longTaskDetailsDropped,
          longAnimationFrameApiAvailable: session.longAnimationFrameApiAvailable,
          longAnimationFrameCount: session.longAnimationFrameCount,
          longAnimationFrameDurationMs: round2(session.longAnimationFrameDurationMs),
          longAnimationFrameMaxDurationMs: round2(session.longAnimationFrameMaxDurationMs),
          longAnimationFrameDetailsCount: session.longAnimationFrames.length,
          longAnimationFrameDetailsDropped: session.longAnimationFrameDetailsDropped,
          generationEventSubscriptionAvailable: session.generationEventSubscriptionAvailable,
          generationEventsObserved: session.generationStartedCount > 0,
          tleActivityDetailsDropped: session.tleActivityDroppedCount,
          samplerDiagnostics: {
            longTaskDetailLimit: MAX_LONG_TASK_DETAILS,
            longAnimationFrameDetailLimit: MAX_LONG_ANIMATION_FRAMES,
            generationSessionDetailLimit: MAX_GENERATION_SESSIONS,
            overlapAnalysisCalls: session.overlapAnalysisCalls,
            overlapActivityEntriesInspected: session.overlapActivityEntriesInspected,
            overlapScansOnlyForRetainedDetails: true
          },
          memoryBefore: session.memoryBefore,
          memoryAfter,
          memoryDeltaBytes: session.memoryBefore && memoryAfter ? memoryAfter.usedJSHeapSize - session.memoryBefore.usedJSHeapSize : null
        },
        generation,
        comparison,
        attribution: {
          status: !session.longAnimationFrameApiAvailable ? "loaf-unavailable" : !session.attributionFramesProcessed ? "no-frames-observed" : !session.attributionFramesWithScripts ? "no-script-evidence" : "partial-browser-script-evidence",
          framesProcessed: session.attributionFramesProcessed,
          framesWithScriptEvidence: session.attributionFramesWithScripts,
          framesWithoutScriptEvidence: session.attributionFramesWithoutScripts,
          scriptEvidenceFramePercent: session.attributionFramesProcessed ? round2(100 * session.attributionFramesWithScripts / session.attributionFramesProcessed) : null,
          scriptEntries: session.attributionScriptCount,
          scriptDurationMs: round2(session.attributionScriptDurationMs),
          forcedStyleAndLayoutMs: round2(session.attributionForcedLayoutMs),
          scriptPauseMs: round2(session.attributionPauseMs),
          renderPhaseMs: round2(session.attributionRenderMs),
          styleAndLayoutPhaseMs: round2(session.attributionLayoutMs),
          blockingDurationMs: round2(session.attributionBlockingMs),
          sourceIdentityLimit: MAX_SOURCE_IDENTITIES,
          sourceIdentityOverflowEntries: session.sourceIdentityOverflow,
          rankRowLimit: MAX_RANK_ROWS,
          owners: rankRows(session.ownerRanks, generation.eventsObserved),
          sources: rankRows(session.sourceRanks, generation.eventsObserved),
          functions: rankRows(session.functionRanks, generation.eventsObserved),
          invokers: rankRows(session.invokerRanks, generation.eventsObserved),
          longTaskContexts: rankRows(session.taskContextRanks, generation.eventsObserved),
          tleSynchronousWork: rankRows(session.tleSyncRanks, generation.eventsObserved),
          worstLongTasks: resolveGenerationDetails(session.worstTasks),
          worstLongFrames: resolveGenerationDetails(session.worstFrames),
          aggregationProcessingMs: round2(session.attributionProcessingMs),
          longTaskObserverProcessingMs: round2(session.longTaskObserverProcessingMs),
          longFrameObserverProcessingMs: round2(session.longFrameObserverProcessingMs),
          overheadNote: "\u89C2\u5BDF\u5668\u5904\u7406\u8017\u65F6\u5305\u542B\u5404\u81EA\u660E\u7EC6\u53CA\u805A\u5408\u5904\u7406\uFF1BaggregationProcessingMs \u662F\u957F\u5E27\u5904\u7406\u7684\u5B50\u9879\uFF0C\u4E0D\u5F97\u76F8\u52A0\u3002\u4E0D\u542B\u5168\u90E8\u57CB\u70B9\u5F00\u9500\u6216\u5BFC\u51FA\u5E8F\u5217\u5316\u65F6\u95F4\u3002",
          note: "\u6765\u6E90\u6392\u540D\u4EC5\u7EDF\u8BA1\u6D4F\u89C8\u5668\u63D0\u4F9B\u7684\u811A\u672C\u8BC1\u636E\uFF1B\u4E0D\u540C\u53E3\u5F84\u53EF\u80FD\u91CD\u53E0\uFF0C\u4E0D\u4EE3\u8868 CPU \u5360\u6BD4\u3002Blob ID \u4EC5\u5728\u672C\u6B21\u91C7\u6837\u6709\u6548\uFF0C\u4E0D\u80FD\u8BC1\u660E\u811A\u672C\u5F52\u5C5E\u3002\u8DEF\u5F84\u5F52\u7C7B\u662F\u8BC1\u636E\u63D0\u793A\u800C\u975E\u8C03\u7528\u8005\u8BC1\u660E\uFF1B\u672A\u66B4\u9732\u811A\u672C\u4FDD\u6301\u672A\u77E5\u3002TLE \u540C\u6B65\u57CB\u70B9\u53EF\u80FD\u5D4C\u5957\uFF0C\u4E0D\u80FD\u4E0E LoAF \u6216\u5F02\u6B65\u7B49\u5F85\u76F8\u52A0\u3002"
        },
        longTasks: resolveGenerationDetails(session.longTasks),
        longAnimationFrames: resolveGenerationDetails(session.longAnimationFrames),
        observers: observerRows,
        operations: operationRows,
        resources,
        navigation: navigationTiming(),
        notes: [
          "\u91C7\u6837\u4E3A\u7528\u6237\u4E3B\u52A8\u5F00\u59CB/\u505C\u6B62\uFF1B\u672A\u4F7F\u7528 setInterval\u3001\u6301\u7EED requestAnimationFrame \u6216\u989D\u5916 DOM \u8F6E\u8BE2\u3002",
          "Long Tasks API \u901A\u5E38\u53EA\u80FD\u63D0\u4F9B\u4EFB\u52A1\u8017\u65F6\u548C\u6D4F\u89C8\u4E0A\u4E0B\u6587\u5F52\u56E0\uFF0C\u4E0D\u80FD\u5355\u72EC\u8BC6\u522B\u5177\u4F53 JS \u51FD\u6570\u3002",
          "Long Animation Frames API \u4EC5\u5728\u6D4F\u89C8\u5668\u652F\u6301\u65F6\u63D0\u4F9B\u811A\u672C\u7EA7\u5F52\u56E0\uFF1B\u7F3A\u5C11\u811A\u672C\u6761\u76EE\u4E0D\u7B49\u4E8E\u6CA1\u6709 JavaScript \u5DE5\u4F5C\u3002",
          "\u751F\u6210\u4E8B\u4EF6\u76D1\u542C\u6CE8\u518C\u6210\u529F\u4E0D\u7B49\u4E8E\u5B9E\u9645\u6536\u5230\u4E8B\u4EF6\uFF1B\u6574\u6B21\u91C7\u6837\u672A\u89C2\u5BDF\u5230\u751F\u6210\u4E8B\u4EF6\u65F6\uFF0C\u76F8\u5173\u957F\u4EFB\u52A1\u5F52\u4E3A\u672A\u77E5\u3002",
          "\u4E00\u65E6\u89C2\u5BDF\u5230\u9996\u8F6E\u771F\u5B9E\u751F\u6210\u4E8B\u4EF6\uFF0C\u9996\u8F6E\u751F\u6210\u5F00\u59CB\u524D\u7684\u957F\u4EFB\u52A1/\u957F\u5E27\u4F1A\u56DE\u6EAF\u5F52\u7C7B\u4E3A\u751F\u6210\u4E4B\u5916\u3002",
          "\u6BCF\u6B21\u751F\u6210\u72EC\u7ACB\u8BB0\u5F55\uFF1B\u89C2\u5BDF\u5230\u6D41\u5F0F\u4E8B\u4EF6\u662F\u6B63\u5411\u8BC1\u636E\uFF0C\u672A\u89C2\u5BDF\u5230\u4E8B\u4EF6\u4E0D\u80FD\u8BC1\u660E\u5173\u95ED\u4E86\u6D41\u5F0F\u8F93\u51FA\u3002",
          "\u6D41\u5F0F\u4E8B\u4EF6\u6B21\u6570\u4E0D\u662F token \u6570\u3001\u5B57\u6570\u6216\u539F\u56E0\u8BC1\u660E\uFF1B\u751F\u6210\u65F6\u95F4\u91CD\u53E0\u4E0D\u8BC1\u660E\u751F\u6210\u6216\u6D41\u5F0F\u8F93\u51FA\u662F\u957F\u4EFB\u52A1\u7684\u539F\u56E0\u3002",
          "LoAF \u811A\u672C\u5F52\u56E0\u8986\u76D6\u6240\u6709\u5DF2\u4EA4\u4ED8\u957F\u5E27\uFF0C\u660E\u7EC6\u4E0E\u91CD\u53E0\u626B\u63CF\u4ECD\u6709\u4E0A\u9650\uFF1B\u53E6\u4FDD\u7559\u6700\u4E25\u91CD\u957F\u4EFB\u52A1\u548C\u957F\u5E27\u3002\u6392\u540D\u6709\u754C\uFF0C\u8D85\u9650\u5F52\u5165\u663E\u5F0F overflow\u3002",
          "comparison.generationWindow \u6309\u5B9E\u9645\u751F\u6210\u65F6\u95F4\u5F52\u4E00\u5316\uFF1BsampleWindow \u5305\u542B\u91C7\u6837\u671F\u95F4\u7684\u95F2\u7F6E\u548C\u5176\u4ED6\u64CD\u4F5C\u3002",
          "TLE \u6D3B\u52A8\u91CD\u53E0\u53EA\u7EDF\u8BA1\u5DF2\u63A5\u5165\u5305\u88C5\u5668\u7684\u540C\u6B65\u56DE\u8C03/\u64CD\u4F5C\uFF0C\u4E0D\u4EE3\u8868\u9875\u9762\u5168\u90E8 JavaScript\u3002",
          "\u5F02\u6B65 TLE \u64CD\u4F5C\u7684\u7B49\u5F85\u8017\u65F6\u4E0D\u8BA1\u5165\u540C\u6B65\u6D3B\u52A8\u91CD\u53E0\uFF0C\u907F\u514D\u628A IndexedDB \u7B49\u5F85\u8BEF\u5224\u4E3A\u4E3B\u7EBF\u7A0B\u6267\u884C\u3002",
          "\u957F\u4EFB\u52A1\u4E0E\u957F\u52A8\u753B\u5E27\u662F\u4E0D\u540C\u89C2\u6D4B\u53E3\u5F84\uFF0C\u53EF\u80FD\u91CD\u53E0\uFF0C\u4E0D\u5E94\u5C06\u4E24\u8005\u8017\u65F6\u76F8\u52A0\u3002",
          "\u811A\u672C\u6765\u6E90\u4EC5\u4FDD\u7559\u6709\u9650\u7684 JS \u6587\u4EF6\u8DEF\u5F84\uFF0C\u4E0D\u542B\u57DF\u540D\u3001\u67E5\u8BE2\u53C2\u6570\u3001\u7247\u6BB5\u3001\u6269\u5C55 ID\u3001\u672C\u5730\u6587\u4EF6\u5B8C\u6574\u8DEF\u5F84\u6216\u539F\u59CB DOM \u8C03\u7528\u5165\u53E3\u3002",
          "Long Task\u3001Long Animation Frame\u3001\u751F\u6210\u4E8B\u4EF6\u548C JS Heap \u7684\u53EF\u7528\u6027\u53D6\u51B3\u4E8E\u6D4F\u89C8\u5668\u53CA\u5BBF\u4E3B\u3002",
          "\u8D44\u6E90\u5217\u8868\u4EC5\u4FDD\u7559 TLE \u76F8\u5173\u8DEF\u5F84\uFF0C\u4E0D\u5305\u542B URL \u67E5\u8BE2\u53C2\u6570\u3002"
        ]
      };
      active = null;
      return report2;
    }
    function destroy() {
      const report2 = stop();
      try {
        longTaskObserver?.disconnect();
      } catch {
      }
      try {
        longAnimationFrameObserver?.disconnect();
      } catch {
      }
      longTaskObserver = null;
      longAnimationFrameObserver = null;
      clearGenerationEvents();
      active = null;
      verifiedModuleSources.clear();
      return report2;
    }
    return Object.freeze({ start, stop, snapshot, wrapObserver, wrapCallback, measure, registerVerifiedModuleSource, destroy, isActive: () => Boolean(active) });
  }

  // development/avatar-engine/avatar-engine.js
  function createTLEHDAvatarEngine(SCRIPT_WIN, WIN, DOC) {
    "use strict";
    const VERSION2 = "4.5.14";
    const noop = () => false;
    if (WIN?.__TAURITAVERN__ || WIN?.__TAURI_RUNNING__ === true) {
      return {
        version: VERSION2,
        owner: "TT-native",
        host: "tt",
        active: false,
        stop: noop,
        getStatus: () => ({ version: VERSION2, owner: "TT-native", host: "tt", active: false })
      };
    }
    if (!DOC?.body || typeof WIN?.MutationObserver !== "function" || typeof WIN?.AbortController !== "function" || typeof WIN?.requestAnimationFrame !== "function") {
      return {
        version: VERSION2,
        owner: "TLE",
        host: "st",
        active: false,
        reason: "unsupported-host-api",
        stop: noop,
        getStatus: () => ({ version: VERSION2, owner: "TLE", host: "st", active: false, reason: "unsupported-host-api" })
      };
    }
    const CHAT_SELECTOR = ".mesAvatarWrapper img";
    const SELECTOR = ".mesAvatarWrapper img, #right-nav-panel #avatar-and-name-block .expander #avatar_div img, #right-nav-panel #rm_print_characters_block .character_select > .avatar img, #user_avatar_block > .avatar-container > .avatar img, .freesia-gallery-avatar img, .freesia-gallery-avatar-frame img, .freesia-gallery-detail-avatar img";
    const INSTANCE = "__hdAvatar459Cleanup";
    const previous = WIN[INSTANCE];
    if (typeof previous === "function") {
      try {
        previous();
      } catch (error) {
        console.warn("[TLE HD Avatar] Previous engine cleanup failed.", error);
      }
    }
    const state = {
      cleaned: false,
      queued: false,
      frame: null,
      observer: null,
      pendingImages: /* @__PURE__ */ new Set(),
      pendingFullScan: false,
      records: /* @__PURE__ */ new WeakMap(),
      versions: /* @__PURE__ */ new Map(),
      off: [],
      generation: { avatar: 0, persona: 0 },
      session: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      abort: new WIN.AbortController()
    };
    const temporary = (img) => img.dataset.tempIdentityAvatarBound === "1";
    function isLegacyChatOverlay(img) {
      if (!img?.matches?.(CHAT_SELECTOR)) return false;
      const wrapper = img.closest(".mesAvatarWrapper");
      return Boolean(img.dataset.hdFixed === "true" || wrapper?.querySelector(".hd-avatar-layer-div, .hd-avatar-layer-canvas"));
    }
    const isAvatar = (img) => img?.matches?.(SELECTOR) && !isLegacyChatOverlay(img);
    const setAttr = (img, name, value) => {
      if (value === null) img.removeAttribute(name);
      else if (img.getAttribute(name) !== value) img.setAttribute(name, value);
    };
    function parseSource(source) {
      if (!source) return null;
      try {
        const url = new WIN.URL(source, DOC.baseURI);
        if (url.origin !== new WIN.URL(DOC.baseURI).origin) return null;
        let file, type, hd;
        if (/\/thumbnail\/?$/i.test(url.pathname)) {
          type = url.searchParams.get("type");
          file = url.searchParams.get("file");
          if (!file || !["avatar", "persona"].includes(type)) return null;
          const encoded = file.split("/").map(encodeURIComponent).join("/");
          hd = new WIN.URL((type === "persona" ? "/User%20Avatars/" : "/characters/") + encoded, DOC.baseURI);
        } else if (/^\/(characters|User%20Avatars)\//i.test(url.pathname)) {
          type = /^\/characters\//i.test(url.pathname) ? "avatar" : "persona";
          file = decodeURIComponent(url.pathname.replace(/^\/[^/]+\//, ""));
          hd = new WIN.URL(url.href);
          if (hd.searchParams.has("hd_avatar")) hd.searchParams.delete("file");
          hd.searchParams.delete("hd_avatar");
        } else return null;
        return { file, type, hd: hd.href, key: `${type}:${file}` };
      } catch {
        return null;
      }
    }
    function token(info) {
      return `${state.session}-${state.generation[info.type]}-${state.versions.get(info.key) || 0}`;
    }
    function invalidate(key) {
      state.versions.set(key, (state.versions.get(key) || 0) + 1);
    }
    function clearMarkers(img) {
      for (const key of Object.keys(img.dataset)) {
        if (key.startsWith("hd55")) delete img.dataset[key];
      }
    }
    function mirror(img, rec) {
      img.dataset.hd55ThumbSrc = rec.source;
      img.dataset.hd55File = rec.info.file;
      img.dataset.hd55HdUrl = rec.info.hd;
      img.dataset.hd55Bound = "1";
      for (const [attr, key] of [["srcset", "Srcset"], ["sizes", "Sizes"]]) {
        img.dataset[`hd55Original${key}`] = rec[attr] ?? "";
        if (rec[attr] !== null) img.dataset[`hd55Original${key}Stored`] = "1";
        else delete img.dataset[`hd55Original${key}Stored`];
      }
    }
    function suppress(img, rec) {
      for (const attr of ["srcset", "sizes"]) {
        if (img.hasAttribute(attr)) {
          rec[attr] = img.getAttribute(attr);
          img.removeAttribute(attr);
        }
      }
      mirror(img, rec);
    }
    function restoreResponsive(img, rec) {
      for (const attr of ["srcset", "sizes"]) {
        if (!img.hasAttribute(attr)) setAttr(img, attr, rec[attr]);
      }
    }
    function apply(img) {
      if (state.cleaned || temporary(img) || !isAvatar(img)) return;
      let rec = state.records.get(img);
      const current = img.getAttribute("src");
      if (!rec || current !== rec.applied && current !== rec.source) {
        const info = parseSource(current);
        if (!info) {
          if (rec) {
            clearMarkers(img);
            state.records.delete(img);
          }
          return;
        }
        rec = {
          source: current,
          info,
          applied: null,
          failed: null,
          srcset: img.getAttribute("srcset"),
          sizes: img.getAttribute("sizes")
        };
        state.records.set(img, rec);
      }
      const version2 = token(rec.info);
      if (rec.failed === version2) return;
      suppress(img, rec);
      const url = new WIN.URL(rec.info.hd);
      url.searchParams.set("hd_avatar", version2);
      url.searchParams.delete("file");
      rec.applied = `${url.href}&file=${encodeURIComponent(rec.info.file)}`;
      setAttr(img, "src", rec.applied);
    }
    function scan(images = null) {
      if (state.cleaned) return;
      if (images === null) DOC.querySelectorAll(SELECTOR).forEach(apply);
      else images.forEach(apply);
    }
    function collectAvatarImages(node, target) {
      if (!node || node.nodeType !== 1) return;
      if (isAvatar(node)) target.add(node);
      node.querySelectorAll?.(SELECTOR).forEach((img) => {
        if (isAvatar(img)) target.add(img);
      });
    }
    function queueScan(images = null) {
      if (state.cleaned) return;
      if (images === null) state.pendingFullScan = true;
      else images.forEach((img) => state.pendingImages.add(img));
      if (state.queued) return;
      state.queued = true;
      state.frame = WIN.requestAnimationFrame(() => {
        state.queued = false;
        state.frame = null;
        const fullScan = state.pendingFullScan;
        const pending = state.pendingImages;
        state.pendingFullScan = false;
        state.pendingImages = /* @__PURE__ */ new Set();
        scan(fullScan ? null : pending);
      });
    }
    function onMutations(mutations) {
      if (state.cleaned) return;
      const relevantImages = /* @__PURE__ */ new Set();
      const changed = /* @__PURE__ */ new Set();
      for (const mutation of mutations) {
        const img = mutation.target;
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => collectAvatarImages(node, relevantImages));
          continue;
        }
        if (!isAvatar(img) || temporary(img)) continue;
        const rec = state.records.get(img);
        if (mutation.attributeName === "src" && rec) {
          const current = img.getAttribute("src");
          if (current === rec.applied && mutation.oldValue !== current) continue;
          if (current === rec.source && rec.failed === token(rec.info) && mutation.oldValue === rec.applied) continue;
          const info = current === rec.applied ? rec.info : parseSource(current);
          if (info) changed.add(info.key);
        }
        relevantImages.add(img);
      }
      changed.forEach(invalidate);
      if (relevantImages.size) queueScan(relevantImages);
    }
    function onError(event) {
      const img = event.target;
      if (!isAvatar(img) || temporary(img) || state.cleaned) return;
      const rec = state.records.get(img);
      if (!rec || img.getAttribute("src") !== rec.applied || !img.complete || img.naturalWidth > 0) return;
      rec.failed = token(rec.info);
      setAttr(img, "src", rec.source);
      restoreResponsive(img, rec);
      clearMarkers(img);
    }
    function bindTavernEvents() {
      let context;
      try {
        context = WIN.SillyTavern?.getContext?.();
      } catch {
      }
      const helper = WIN.TavernHelper;
      const eventTypes = SCRIPT_WIN.tavern_events || WIN.tavern_events || context?.eventTypes || {};
      const names = {
        CHARACTER_EDITED: "character_edited",
        CHARACTER_PAGE_LOADED: "character_page_loaded",
        PERSONA_CHANGED: "persona_changed",
        PERSONA_UPDATED: "persona_updated",
        CHAT_CHANGED: "chat_id_changed",
        MORE_MESSAGES_LOADED: "more_messages_loaded",
        USER_MESSAGE_RENDERED: "user_message_rendered",
        CHARACTER_MESSAGE_RENDERED: "character_message_rendered",
        MESSAGE_UPDATED: "message_updated"
      };
      for (const [name, fallback] of Object.entries(names)) {
        const callback = () => {
          if (state.cleaned) return;
          if (name === "CHARACTER_EDITED") state.generation.avatar++;
          if (name === "PERSONA_UPDATED" || name === "PERSONA_CHANGED") state.generation.persona++;
          queueScan();
        };
        const event = eventTypes[name] || fallback;
        try {
          if (context?.eventSource?.on && context.eventSource.removeListener) {
            context.eventSource.on(event, callback);
            state.off.push(() => context.eventSource.removeListener(event, callback));
          } else {
            const owner = typeof SCRIPT_WIN.eventOn === "function" ? SCRIPT_WIN : helper;
            if (typeof owner?.eventOn !== "function") continue;
            const handle = owner.eventOn(event, callback);
            state.off.push(() => {
              if (typeof handle?.stop === "function") handle.stop();
              else owner.eventRemoveListener?.(event, callback);
            });
          }
        } catch (error) {
          console.warn("[\u9AD8\u6E05\u5934\u50CF 4.5.14] \u4E8B\u4EF6\u7ED1\u5B9A\u5931\u8D25", name, error);
        }
      }
    }
    let api = null;
    function cleanup() {
      if (state.cleaned) return;
      state.cleaned = true;
      state.observer?.disconnect();
      state.abort.abort();
      if (state.frame !== null) WIN.cancelAnimationFrame(state.frame);
      state.off.forEach((off) => {
        try {
          off();
        } catch {
        }
      });
      DOC.querySelectorAll(SELECTOR).forEach((img) => {
        if (temporary(img)) return;
        const rec = state.records.get(img);
        if (!rec) return;
        if (img.getAttribute("src") === rec.applied) {
          setAttr(img, "src", rec.source);
          restoreResponsive(img, rec);
        }
        clearMarkers(img);
      });
      state.versions.clear();
      if (WIN.__TLE_HD_AVATAR_ENGINE__ === api) delete WIN.__TLE_HD_AVATAR_ENGINE__;
      if (WIN[INSTANCE] === cleanup) delete WIN[INSTANCE];
    }
    cleanup.__tleHdAvatarEngine = true;
    cleanup.version = VERSION2;
    WIN[INSTANCE] = cleanup;
    state.observer = new WIN.MutationObserver(onMutations);
    state.observer.observe(DOC.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ["src", "srcset", "sizes", "class", "is_user", "data-temp-identity-avatar-bound"]
    });
    DOC.addEventListener("error", onError, { capture: true, signal: state.abort.signal });
    SCRIPT_WIN.addEventListener("pagehide", cleanup, { once: true, signal: state.abort.signal });
    SCRIPT_WIN.addEventListener("beforeunload", cleanup, { once: true, signal: state.abort.signal });
    bindTavernEvents();
    scan();
    api = {
      version: VERSION2,
      owner: "TLE",
      host: "st",
      active: true,
      stop: cleanup,
      getStatus: function() {
        return {
          version: VERSION2,
          owner: "TLE",
          host: "st",
          active: !state.cleaned,
          observerActive: Boolean(state.observer && !state.cleaned),
          legacyChatOverlayDetected: Boolean(DOC.querySelector('.mesAvatarWrapper img[data-hd-fixed="true"], .mesAvatarWrapper .hd-avatar-layer-div, .mesAvatarWrapper .hd-avatar-layer-canvas'))
        };
      }
    };
    WIN.__TLE_HD_AVATAR_ENGINE__ = api;
    console.log("[TLE HD Avatar] \u6843mini 4.5.14 \u5F15\u64CE\u5DF2\u63A5\u7BA1 ST \u5934\u50CF\u533A\u57DF\u3002");
    return api;
  }

  // runtime/core/host-diagnostics.js
  var KEY_SELECTORS = [
    "body",
    "#chat",
    "#sheld",
    "#form_sheld",
    "#send_form",
    "#send_textarea",
    "#send_but",
    "#top-bar",
    "#top-settings-holder",
    "#left-nav-panel",
    ".fillRight",
    "#right-nav-panel",
    ".drawer-content",
    "#tle-control-panel",
    "#tle-nav-entry",
    "#tle-mobile-hamburger",
    "#tle-chat-shortcut",
    "#tle-chat-tools-toggle",
    "#tle-chat-tools-panel",
    "#tle-scroll-bottom",
    "#tle-diagnostic-float",
    "#tle-debugger-restore",
    "#tle-global-search-panel",
    "#tle-organizer-panel",
    "#tle-quick-picker",
    "#WorldInfo",
    "#completion_prompt_manager_popup",
    "#character_popup",
    "#user-settings-block",
    "#rm_api_block",
    "#advanced_formatting",
    "#AdvancedFormatting",
    "#reasoning_select",
    "#themes"
  ];
  var STYLE_FIELDS = [
    "display",
    "visibility",
    "opacity",
    "position",
    "zIndex",
    "isolation",
    "overflow",
    "overflowX",
    "overflowY",
    "pointerEvents",
    "boxSizing",
    "width",
    "height",
    "minWidth",
    "minHeight",
    "maxWidth",
    "maxHeight",
    "margin",
    "padding",
    "flex",
    "flexDirection",
    "flexWrap",
    "alignItems",
    "alignContent",
    "justifyContent",
    "gap",
    "rowGap",
    "columnGap",
    "gridTemplateColumns",
    "gridTemplateRows",
    "transform",
    "translate",
    "filter",
    "backdropFilter",
    "perspective",
    "contain",
    "willChange"
  ];
  function safeLabel(value, limit = 160) {
    return String(value ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, limit);
  }
  function diagnosticSafe(fn, fallback = null) {
    try {
      return fn();
    } catch {
      return fallback;
    }
  }
  function rectOf(element) {
    if (!element) return null;
    try {
      const rect = element.getBoundingClientRect();
      return {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        top: Math.round(rect.top),
        right: Math.round(rect.right),
        bottom: Math.round(rect.bottom),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      };
    } catch {
      return null;
    }
  }
  function collectChatCornerIncidentSnapshot(hostWindow2, hostDocument2) {
    const body = hostDocument2.body;
    const html = hostDocument2.documentElement;
    const viewportWidth = Number(html?.clientWidth || hostWindow2.innerWidth || 0);
    const viewportHeight = Number(html?.clientHeight || hostWindow2.innerHeight || 0);
    const targets = {
      hamburger: { selector: "#tle-mobile-hamburger", fallback: { x: 20, y: 22 } },
      workspaceHeader: { selector: "#tle-workspace-header" },
      sessionButton: { selector: "#tle-chat-tools-toggle", fallback: { x: viewportWidth - 26, y: 22 } },
      sessionReturnButton: { selector: "#tle-chat-shortcut", fallback: { x: viewportWidth - 26, y: 64 } },
      sessionPanel: { selector: "#tle-chat-tools-panel" },
      debuggerRestoreHandle: { selector: "#tle-debugger-restore" },
      debuggerPanel: { selector: "#tle-mobile-debugger" }
    };
    function describeNode(node, selector, includeAncestors = true) {
      if (!node) return { selector, present: false };
      const rect = rectOf(node);
      const style = diagnosticSafe(() => hostWindow2.getComputedStyle(node), null);
      const ancestors = [];
      if (includeAncestors) {
        for (let current = node, depth = 0; current && current !== hostDocument2 && depth < 10; current = current.parentElement, depth++) {
          const currentStyle = diagnosticSafe(() => hostWindow2.getComputedStyle(current), null);
          const currentRect = rectOf(current);
          ancestors.push({
            tag: current.tagName || "",
            id: current.id || "",
            className: typeof current.className === "string" ? safeLabel(current.className, 180) : "",
            display: currentStyle?.display || null,
            visibility: currentStyle?.visibility || null,
            opacity: currentStyle?.opacity || null,
            contentVisibility: currentStyle?.contentVisibility || null,
            pointerEvents: currentStyle?.pointerEvents || null,
            position: currentStyle?.position || null,
            zIndex: currentStyle?.zIndex || null,
            rect: currentRect
          });
        }
      }
      const hiddenByAncestor = ancestors.find(
        (item) => item.display === "none" || item.visibility === "hidden" || item.contentVisibility === "hidden" || Number(item.opacity) === 0
      ) || null;
      return {
        selector,
        present: true,
        connected: Boolean(node.isConnected),
        tag: node.tagName || "",
        id: node.id || "",
        className: typeof node.className === "string" ? safeLabel(node.className, 220) : "",
        hiddenAttribute: diagnosticSafe(() => node.hasAttribute("hidden"), false),
        hiddenProperty: Boolean(node.hidden),
        disabled: Boolean(node.disabled),
        ariaHidden: diagnosticSafe(() => node.getAttribute("aria-hidden"), null),
        ariaModal: diagnosticSafe(() => node.getAttribute("aria-modal"), null),
        openAttribute: diagnosticSafe(() => node.hasAttribute("open"), false),
        data: {
          chatToolsBlocked: diagnosticSafe(() => node.getAttribute("data-tle-chat-tools-blocked"), null),
          chatToolsVisibilityReason: diagnosticSafe(() => node.getAttribute("data-tle-chat-tools-visibility-reason"), null),
          chatToolsEnabled: diagnosticSafe(() => node.getAttribute("data-tle-chat-tools-enabled"), null),
          chatContextAvailable: diagnosticSafe(() => node.getAttribute("data-tle-chat-context-available"), null),
          minimized: diagnosticSafe(() => node.getAttribute("data-tle-minimized"), null),
          mount: diagnosticSafe(() => node.getAttribute("data-tle-mount"), null),
          positioning: diagnosticSafe(() => node.getAttribute("data-tle-positioning"), null)
        },
        computed: style ? {
          display: style.display,
          visibility: style.visibility,
          opacity: style.opacity,
          contentVisibility: style.contentVisibility,
          pointerEvents: style.pointerEvents,
          position: style.position,
          zIndex: style.zIndex,
          transform: style.transform,
          overflow: style.overflow
        } : null,
        rect,
        visibleByOwnStyleAndRect: Boolean(
          style && style.display !== "none" && style.visibility !== "hidden" && style.contentVisibility !== "hidden" && Number(style.opacity || 1) > 0.01 && rect?.width > 0 && rect?.height > 0
        ),
        hiddenByAncestor,
        ancestorChain: ancestors
      };
    }
    function describeStackNode(node) {
      const style = diagnosticSafe(() => hostWindow2.getComputedStyle(node), null);
      return {
        tag: node?.tagName || "",
        id: node?.id || "",
        className: typeof node?.className === "string" ? safeLabel(node.className, 160) : "",
        position: style?.position || null,
        zIndex: style?.zIndex || null,
        display: style?.display || null,
        visibility: style?.visibility || null,
        opacity: style?.opacity || null,
        pointerEvents: style?.pointerEvents || null,
        rect: rectOf(node),
        tleOwned: Boolean(/^tle-/i.test(node?.id || "") || node?.closest?.('[data-tle-runtime-root="3"]')),
        debuggerSelf: Boolean(node?.id === "tle-mobile-debugger" || node?.closest?.("#tle-mobile-debugger"))
      };
    }
    function hitTest(key, target) {
      const node = hostDocument2.querySelector(target.selector);
      const rect = rectOf(node);
      const hasRect = Boolean(rect?.width > 0 && rect?.height > 0);
      const fallback = target.fallback || { x: 20, y: 20 };
      const x = Math.max(0, Math.min(
        Math.max(0, viewportWidth - 1),
        Math.round(hasRect ? rect.left + rect.width / 2 : fallback.x)
      ));
      const y = Math.max(0, Math.min(
        Math.max(0, viewportHeight - 1),
        Math.round(hasRect ? rect.top + rect.height / 2 : fallback.y)
      ));
      let stack = [];
      let method = "unavailable";
      try {
        if (typeof hostDocument2.elementsFromPoint === "function") {
          stack = hostDocument2.elementsFromPoint(x, y).slice(0, 10).map(describeStackNode);
          method = "elementsFromPoint";
        } else if (typeof hostDocument2.elementFromPoint === "function") {
          const hit = hostDocument2.elementFromPoint(x, y);
          stack = hit ? [describeStackNode(hit)] : [];
          method = "elementFromPoint";
        }
      } catch (error) {
        method = "error: " + safeLabel(error?.message || error, 120);
      }
      return {
        target: target.selector,
        targetPresent: Boolean(node),
        sampleSource: hasRect ? "visible-target-center" : "expected-corner-fallback",
        sample: { x, y },
        method,
        stack,
        topHit: stack[0] || null,
        targetInStack: Boolean(node && stack.some((item) => item.id && item.id === node.id))
      };
    }
    const buttons = Object.fromEntries(Object.entries(targets).map(([key, target]) => [
      key,
      describeNode(hostDocument2.querySelector(target.selector), target.selector)
    ]));
    const overlaySelector = 'dialog[open], .popup, .modal, .modal-overlay, .ui-dialog, .swal2-container, [role="dialog"], [aria-modal="true"]';
    const overlayCandidates = [];
    try {
      for (const node of [...hostDocument2.querySelectorAll(overlaySelector)].slice(0, 80)) {
        const description = describeNode(node, overlaySelector, false);
        const isDebuggerSelf = node.id === "tle-mobile-debugger" || Boolean(node.closest?.("#tle-mobile-debugger"));
        const tleOwned = Boolean(/^tle-/i.test(node.id || "") || node.closest?.('[data-tle-runtime-root="3"]'));
        const rect = rectOf(node);
        const style = diagnosticSafe(() => hostWindow2.getComputedStyle(node), null);
        const visible = Boolean(
          style && style.display !== "none" && style.visibility !== "hidden" && style.contentVisibility !== "hidden" && Number(style.opacity || 1) > 0.01 && rect?.width > 0 && rect?.height > 0
        );
        const coversViewport = Boolean(
          visible && style.position === "fixed" && rect.width >= viewportWidth * 0.84 && rect.height >= viewportHeight * 0.84 && rect.left <= Math.max(8, viewportWidth * 0.08) && rect.top <= Math.max(8, viewportHeight * 0.08) && rect.right >= viewportWidth - Math.max(8, viewportWidth * 0.08) && rect.bottom >= viewportHeight - Math.max(8, viewportHeight * 0.08)
        );
        overlayCandidates.push({
          ...description,
          visible,
          tleOwned,
          debuggerSelf: isDebuggerSelf,
          coversViewport,
          classification: isDebuggerSelf ? "tle-debugger-self" : tleOwned ? "tle-owned-overlay" : visible ? "host-or-third-party-overlay-candidate" : "not-visible"
        });
      }
    } catch {
    }
    const debuggerPanel = hostDocument2.getElementById("tle-mobile-debugger");
    const sessionButton = hostDocument2.getElementById("tle-chat-tools-toggle");
    return {
      captureMode: "read-only; no visibility refresh, DOM/CSS mutation, page navigation, or clipboard access",
      viewport: { width: viewportWidth, height: viewportHeight },
      bodyFlags: {
        externalSurface: Boolean(body?.hasAttribute("data-tle-external-surface")),
        chatToolsBlocked: Boolean(body?.hasAttribute("data-tle-chat-tools-blocked")),
        chatToolsBlockedAttribute: body?.getAttribute("data-tle-chat-tools-blocked") || null,
        overlay: body?.getAttribute("data-tle-overlay") || null,
        v3Overlay: body?.getAttribute("data-tle-v3-overlay") || null,
        navigationMode: body?.getAttribute("data-tle-nav") || null
      },
      buttons,
      sessionButtonState: sessionButton ? {
        hidden: Boolean(sessionButton.hidden),
        hiddenAttribute: sessionButton.hasAttribute("hidden"),
        visibilityReason: sessionButton.dataset?.tleChatToolsVisibilityReason || null,
        blocked: sessionButton.dataset?.tleChatToolsBlocked || null,
        enabled: sessionButton.dataset?.tleChatToolsEnabled || null,
        chatContextAvailable: sessionButton.dataset?.tleChatContextAvailable || null
      } : { present: false },
      debuggerSelf: {
        present: Boolean(debuggerPanel?.isConnected),
        open: Boolean(debuggerPanel?.open),
        minimized: debuggerPanel?.dataset?.tleMinimized === "true",
        excludedFromExternalBlockerClassification: true
      },
      hitTests: {
        hamburger: hitTest("hamburger", targets.hamburger),
        sessionButton: hitTest("sessionButton", targets.sessionButton)
      },
      overlayCandidates
    };
  }
  function versionFrom(objects) {
    for (const [label, object] of objects) {
      if (!object) continue;
      for (const key of ["version", "appVersion", "buildVersion", "versionString", "VERSION"]) {
        const value = diagnosticSafe(() => object[key], null);
        if ((typeof value === "string" || typeof value === "number") && String(value).trim() && /^[0-9a-z][0-9a-z.+_-]{0,60}$/i.test(String(value).trim())) {
          return { value: String(value).trim(), source: label + "." + key, status: "detected" };
        }
      }
    }
    return { value: null, source: null, status: "not-exposed-by-host" };
  }
  function parseBrowser(userAgent, clientHints) {
    const tests = [
      ["Microsoft Edge", /EdgA?\/([\d.]+)/],
      ["Opera", /OPR\/([\d.]+)/],
      ["Samsung Internet", /SamsungBrowser\/([\d.]+)/],
      ["Firefox", /(?:Firefox|FxiOS)\/([\d.]+)/],
      ["Chrome", /(?:Chrome|CriOS)\/([\d.]+)/],
      ["Safari", /Version\/([\d.]+).*Safari/]
    ];
    let parsed = { name: "Unknown", version: null, source: "unparsed userAgent" };
    for (const [name, regex] of tests) {
      const match = userAgent.match(regex);
      if (match) {
        parsed = { name, version: match[1], source: "userAgent" };
        break;
      }
    }
    const preferred = clientHints.fullVersionList?.find((item) => item.brand && item.version) || clientHints.brands?.find((item) => item.brand && item.version && !/chromium/i.test(item.brand));
    if (preferred) parsed = { name: preferred.brand, version: preferred.version, source: "User-Agent Client Hints" };
    let engine = { name: "Unknown", version: null };
    if (/Firefox|FxiOS/i.test(userAgent)) {
      engine = { name: "Gecko", version: (userAgent.match(/rv:([\d.]+)/i) || [])[1] || null };
    } else if (/AppleWebKit\/([\d.]+)/i.test(userAgent)) {
      engine = {
        name: /Chrome|CriOS|Edg|OPR/i.test(userAgent) ? "Blink" : "WebKit",
        version: (userAgent.match(/AppleWebKit\/([\d.]+)/i) || [])[1] || null
      };
    }
    return { ...parsed, engine };
  }
  function parseOperatingSystem(userAgent, nav) {
    let match;
    if (match = userAgent.match(/Android\s+([\d.]+)/i)) {
      return { name: "Android", version: match[1], source: "userAgent", confidence: "medium" };
    }
    if ((match = userAgent.match(/(?:iPhone|iPad|iPod).*?OS\s([\d_]+)/i)) || (match = userAgent.match(/CPU(?: iPhone)? OS\s([\d_]+)/i))) {
      return { name: "iOS/iPadOS", version: match[1].replace(/_/g, "."), source: "userAgent", confidence: "medium" };
    }
    if (match = userAgent.match(/Windows NT\s([\d.]+)/i)) {
      const versions = { "10.0": "10/11 family", "6.3": "8.1", "6.2": "8", "6.1": "7" };
      return { name: "Windows", version: versions[match[1]] || match[1], source: "userAgent", confidence: "medium" };
    }
    if (/Macintosh/i.test(userAgent) && Number(nav.maxTouchPoints || 0) > 1) {
      return { name: "iPadOS/macOS touch-capable UA (ambiguous)", version: null, source: "userAgent + maxTouchPoints", confidence: "low" };
    }
    if (match = userAgent.match(/Mac OS X\s([\d_]+)/i)) {
      return { name: "macOS", version: match[1].replace(/_/g, "."), source: "userAgent", confidence: "medium" };
    }
    if (/CrOS/i.test(userAgent)) return { name: "ChromeOS", version: null, source: "userAgent", confidence: "low" };
    if (/Linux/i.test(userAgent)) return { name: "Linux", version: null, source: "userAgent", confidence: "low" };
    return { name: "Unknown", version: null, source: "unavailable", confidence: "none" };
  }
  function collectSafeArea(hostWindow2, hostDocument2) {
    const body = hostDocument2?.body;
    if (!body) return { status: "unavailable" };
    let probe = null;
    try {
      probe = hostDocument2.createElement("div");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = [
        "position:fixed",
        "left:-10000px",
        "top:0",
        "width:0",
        "height:0",
        "visibility:hidden",
        "pointer-events:none",
        "contain:strict",
        "padding-top:env(safe-area-inset-top, 0px)",
        "padding-right:env(safe-area-inset-right, 0px)",
        "padding-bottom:env(safe-area-inset-bottom, 0px)",
        "padding-left:env(safe-area-inset-left, 0px)"
      ].join(";");
      body.appendChild(probe);
      const style = hostWindow2.getComputedStyle(probe);
      return { top: style.paddingTop, right: style.paddingRight, bottom: style.paddingBottom, left: style.paddingLeft };
    } catch {
      return { status: "unavailable" };
    } finally {
      try {
        probe?.remove();
      } catch {
      }
    }
  }
  function collectHostDiagnosticsSnapshot(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    if (!hostWindow2 || !hostDocument2?.documentElement) {
      return {
        environment: { host: { name: "unknown" }, status: "host window/document unavailable" },
        slashCommands: { status: "unavailable" },
        moduleRuntime: { status: "unavailable", modules: [] },
        engine: { lifecycle: { active: false, destroyed: true } },
        drawers: [],
        keyElements: [],
        ancestorChains: [],
        occlusion: [],
        visualCandidates: { scannedNodes: 0, capturedCandidates: 0, candidates: [] },
        performance: { longTaskApiAvailable: false, longTaskCount: null, longTaskDurationMs: null, memory: null },
        notes: ["\u5BBF\u4E3B window/document \u4E0D\u53EF\u7528\uFF0C\u65E0\u6CD5\u91C7\u96C6\u9875\u9762\u8BCA\u65AD\u3002"]
      };
    }
    const body = hostDocument2.body;
    const html = hostDocument2.documentElement;
    const nav = hostWindow2.navigator || {};
    const userAgent = String(nav.userAgent || "");
    const context = diagnosticSafe(() => hostWindow2.SillyTavern?.getContext?.(), null);
    const ttRuntime = diagnosticSafe(() => hostWindow2.__TAURITAVERN_PANEL_RUNTIME__ || hostWindow2.__TAURITAVERN__ || null, null);
    const stApi = diagnosticSafe(() => hostWindow2.SillyTavern || null, null);
    const userAgentData = diagnosticSafe(() => nav.userAgentData || null, null);
    const clientHints = {
      available: Boolean(userAgentData),
      mobile: typeof userAgentData?.mobile === "boolean" ? userAgentData.mobile : null,
      platform: safeLabel(userAgentData?.platform || "", 80) || null,
      brands: Array.isArray(userAgentData?.brands) ? userAgentData.brands.slice(0, 8).map((item) => ({
        brand: safeLabel(item?.brand || "", 80),
        version: safeLabel(item?.version || "", 40)
      })) : [],
      highEntropyValuesRequested: false
    };
    const hostName = ttRuntime ? "TauriTavern" : stApi ? "SillyTavern" : "unknown";
    const hostVersion = versionFrom([
      ["TauriTavern runtime", ttRuntime],
      ["SillyTavern API", stApi],
      ["SillyTavern context", context]
    ]);
    const helperGlobals = diagnosticSafe(
      () => Object.getOwnPropertyNames(hostWindow2).filter((name) => /tavern.*helper|helper.*tavern/i.test(name)).slice(0, 20),
      []
    );
    const helperObject = diagnosticSafe(
      () => hostWindow2.TavernHelper || hostWindow2.tavernHelper || hostWindow2.TAVERN_HELPER || null,
      null
    );
    const helperVersion = versionFrom([["TavernHelper", helperObject]]);
    const browser = parseBrowser(userAgent, clientHints);
    const osFromUA = parseOperatingSystem(userAgent, nav);
    const operatingSystem = clientHints.platform ? {
      name: clientHints.platform,
      version: osFromUA.version,
      source: "User-Agent Client Hints platform",
      confidence: "high"
    } : osFromUA;
    const touchPoints = Number(nav.maxTouchPoints || 0);
    const deviceClass = clientHints.mobile === true || /Android|iPhone|iPod|Mobile/i.test(userAgent) ? /iPad|Tablet/i.test(userAgent) || /Android/i.test(userAgent) && !/Mobile/i.test(userAgent) ? "tablet" : "mobile" : clientHints.mobile === false ? "desktop" : touchPoints > 0 && /MacIntel/i.test(String(nav.platform || "")) ? "touch-capable desktop/tablet-class" : "desktop/unknown";
    const visualViewport = hostWindow2.visualViewport || null;
    const active = hostDocument2.activeElement;
    const activeTag = active?.tagName || "";
    const activeType = active?.getAttribute?.("type") || "";
    const activeIsTextEntry = Boolean(active && (activeTag === "TEXTAREA" || activeTag === "INPUT" && !/^(button|submit|reset|checkbox|radio|range|color|file|hidden)$/i.test(activeType) || active.isContentEditable));
    const keyboardDelta = visualViewport ? Math.max(0, Math.round(hostWindow2.innerHeight - visualViewport.height - Math.max(0, visualViewport.offsetTop))) : null;
    const keyboardLikelyOpen = Boolean(activeIsTextEntry && keyboardDelta !== null && keyboardDelta > 100);
    const orientation = diagnosticSafe(() => ({
      type: hostWindow2.screen?.orientation?.type || null,
      angle: hostWindow2.screen?.orientation?.angle ?? null
    }), { type: null, angle: null });
    const safeAreaInsets = collectSafeArea(hostWindow2, hostDocument2);
    const screen = hostWindow2.screen || {};
    const pointer = {
      coarse: diagnosticSafe(() => hostWindow2.matchMedia("(pointer: coarse)").matches, null),
      fine: diagnosticSafe(() => hostWindow2.matchMedia("(pointer: fine)").matches, null),
      hover: diagnosticSafe(() => hostWindow2.matchMedia("(hover: hover)").matches, null),
      reducedMotion: diagnosticSafe(() => hostWindow2.matchMedia("(prefers-reduced-motion: reduce)").matches, null),
      portrait: diagnosticSafe(() => hostWindow2.matchMedia("(orientation: portrait)").matches, null)
    };
    const themeControl = hostDocument2.querySelector("#themes");
    const currentTheme = themeControl?.selectedOptions?.[0]?.textContent?.trim().slice(0, 120) || null;
    const storageReadable = diagnosticSafe(() => {
      hostWindow2.localStorage.getItem("tle.diagnosticMode");
      return true;
    }, false);
    const viewport = {
      window: {
        innerWidth: hostWindow2.innerWidth,
        innerHeight: hostWindow2.innerHeight,
        outerWidth: hostWindow2.outerWidth,
        outerHeight: hostWindow2.outerHeight,
        devicePixelRatio: hostWindow2.devicePixelRatio || 1
      },
      document: {
        clientWidth: html.clientWidth,
        clientHeight: html.clientHeight,
        scrollWidth: html.scrollWidth,
        scrollHeight: html.scrollHeight,
        scrollX: hostWindow2.scrollX || 0,
        scrollY: hostWindow2.scrollY || 0
      },
      screen: {
        width: screen.width ?? null,
        height: screen.height ?? null,
        availWidth: screen.availWidth ?? null,
        availHeight: screen.availHeight ?? null,
        colorDepth: screen.colorDepth ?? null,
        pixelDepth: screen.pixelDepth ?? null
      },
      visualViewport: visualViewport ? {
        width: visualViewport.width,
        height: visualViewport.height,
        offsetTop: visualViewport.offsetTop,
        offsetLeft: visualViewport.offsetLeft,
        pageTop: visualViewport.pageTop,
        pageLeft: visualViewport.pageLeft,
        scale: visualViewport.scale
      } : null,
      orientation,
      pointer,
      focusedElement: active ? {
        tag: active.tagName,
        id: active.id || "",
        className: typeof active.className === "string" ? active.className.slice(0, 120) : "",
        type: activeType || "",
        contentEditable: Boolean(active.isContentEditable),
        rect: rectOf(active)
      } : null,
      fullscreen: Boolean(hostDocument2.fullscreenElement),
      safeAreaInsets,
      keyboard: {
        focusedElementIsTextEntry: activeIsTextEntry,
        likelyOpen: keyboardLikelyOpen,
        estimatedViewportDeltaPx: keyboardDelta,
        estimateMethod: "innerHeight - visualViewport.height - visualViewport.offsetTop; heuristic only"
      }
    };
    const styleFields = STYLE_FIELDS;
    const describeElement = (element, selector) => {
      try {
        const style = hostWindow2.getComputedStyle(element);
        const rect = rectOf(element);
        const computed = {};
        for (const field of styleFields) computed[field] = style[field] || "";
        return {
          selector,
          tag: element.tagName,
          id: element.id || "",
          className: typeof element.className === "string" ? element.className.slice(0, 220) : "",
          connected: element.isConnected,
          visible: Boolean(element.getClientRects().length && rect?.width > 0 && rect?.height > 0),
          rect,
          computed,
          scroll: {
            scrollTop: element.scrollTop,
            scrollLeft: element.scrollLeft,
            scrollWidth: element.scrollWidth,
            scrollHeight: element.scrollHeight,
            clientWidth: element.clientWidth,
            clientHeight: element.clientHeight
          }
        };
      } catch (error) {
        return { selector, error: safeLabel(error?.message || error, 160) };
      }
    };
    const chatCornerIncident = collectChatCornerIncidentSnapshot(hostWindow2, hostDocument2);
    const keyElements = [];
    for (const selector of KEY_SELECTORS) {
      try {
        const nodes = [...hostDocument2.querySelectorAll(selector)].slice(0, selector === ".drawer-content" ? 30 : 12);
        for (const node of nodes) keyElements.push(describeElement(node, selector));
      } catch {
      }
    }
    const ancestorChains = [];
    for (const selector of [
      "#sheld",
      "#chat",
      "#form_sheld",
      "#send_form",
      "#send_textarea",
      "#top-settings-holder",
      "#left-nav-panel",
      ".fillRight"
    ]) {
      try {
        const target = hostDocument2.querySelector(selector);
        if (!target) {
          ancestorChains.push({ selector, found: false });
          continue;
        }
        const chain = [];
        for (let node = target; node && node !== hostDocument2 && chain.length < 12; node = node.parentElement) {
          const style = hostWindow2.getComputedStyle(node);
          const rect = rectOf(node);
          const createsStackingContext = style.position !== "static" && style.zIndex !== "auto" || Number(style.opacity) < 1 || style.transform !== "none" || style.filter !== "none" || style.backdropFilter && style.backdropFilter !== "none" || style.isolation === "isolate" || style.perspective !== "none" || /paint|layout|strict|content/.test(style.contain);
          chain.push({
            tag: node.tagName,
            id: node.id || "",
            className: typeof node.className === "string" ? node.className.slice(0, 180) : "",
            position: style.position,
            zIndex: style.zIndex,
            display: style.display,
            overflow: [style.overflow, style.overflowX, style.overflowY].join("/"),
            transform: style.transform,
            filter: style.filter,
            backdropFilter: style.backdropFilter || style.webkitBackdropFilter || "none",
            opacity: style.opacity,
            isolation: style.isolation,
            contain: style.contain,
            createsStackingContext: Boolean(createsStackingContext),
            rect
          });
        }
        ancestorChains.push({ selector, found: true, chain });
      } catch (error) {
        ancestorChains.push({ selector, error: safeLabel(error?.message || error, 160) });
      }
    }
    const occlusion = [];
    if (typeof hostDocument2.elementsFromPoint === "function") {
      for (const selector of ["#send_form", "#form_sheld", "#chat", "#top-settings-holder", "#tle-control-panel"]) {
        const element = hostDocument2.querySelector(selector);
        const rect = rectOf(element);
        if (!element || !rect || rect.width <= 0 || rect.height <= 0) {
          occlusion.push({ selector, found: Boolean(element), status: "not-visible" });
          continue;
        }
        const x = Math.max(0, Math.min((hostWindow2.innerWidth || 1) - 1, Math.round(rect.left + rect.width / 2)));
        const y = Math.max(0, Math.min((hostWindow2.innerHeight || 1) - 1, Math.round(rect.top + rect.height / 2)));
        const stack = hostDocument2.elementsFromPoint(x, y).slice(0, 6).map((node) => {
          const style = hostWindow2.getComputedStyle(node);
          return {
            tag: node.tagName,
            id: node.id || "",
            className: typeof node.className === "string" ? node.className.slice(0, 140) : "",
            position: style.position,
            zIndex: style.zIndex,
            pointerEvents: style.pointerEvents
          };
        });
        occlusion.push({
          selector,
          sample: { x, y },
          stack,
          targetInStack: stack.some((item) => item.id === element.id || element.id === "" && item.tag === element.tagName)
        });
      }
    } else {
      occlusion.push({ status: "elementsFromPoint-unavailable" });
    }
    const visualCandidates = [];
    let visualNodesScanned = 0;
    try {
      for (const element of hostDocument2.querySelectorAll("body *")) {
        visualNodesScanned++;
        if (visualNodesScanned > 3500 || visualCandidates.length >= 180) break;
        let style;
        try {
          style = hostWindow2.getComputedStyle(element);
        } catch {
          continue;
        }
        const opacity = Number.parseFloat(style.opacity);
        const backdrop = style.backdropFilter || style.webkitBackdropFilter || "none";
        const hasEffect = style.filter !== "none" || backdrop && backdrop !== "none" || Number.isFinite(opacity) && opacity < 0.99 || style.transform !== "none" || style.perspective !== "none" || /paint|layout|strict|content/.test(style.contain) || style.isolation === "isolate" || style.position !== "static" && style.zIndex !== "auto";
        if (!hasEffect) continue;
        const rect = rectOf(element);
        if (!rect || !rect.width && !rect.height && style.display === "none") continue;
        visualCandidates.push({
          tag: element.tagName,
          id: element.id || "",
          className: typeof element.className === "string" ? element.className.slice(0, 180) : "",
          display: style.display,
          visibility: style.visibility,
          opacity: style.opacity,
          filter: style.filter,
          backdropFilter: backdrop,
          transform: style.transform,
          perspective: style.perspective,
          contain: style.contain,
          isolation: style.isolation,
          position: style.position,
          zIndex: style.zIndex,
          overflow: [style.overflow, style.overflowX, style.overflowY].join("/"),
          willChange: style.willChange,
          rect
        });
      }
    } catch {
    }
    const drawers = [...hostDocument2.querySelectorAll(".drawer-content")].slice(0, 80).map((element) => ({
      id: element.id || "",
      className: typeof element.className === "string" ? element.className.slice(0, 160) : "",
      open: element.classList.contains("openDrawer"),
      display: diagnosticSafe(() => hostWindow2.getComputedStyle(element).display, null),
      visibility: diagnosticSafe(() => hostWindow2.getComputedStyle(element).visibility, null),
      zIndex: diagnosticSafe(() => hostWindow2.getComputedStyle(element).zIndex, null),
      rect: rectOf(element)
    }));
    const modules = Array.isArray(options.modules) ? options.modules : [];
    const moduleById = (id) => modules.find((item) => item.id === id) || null;
    const diagnosticsButton = hostDocument2.getElementById("tle-diagnostic-float");
    const debuggerPanel = hostDocument2.getElementById("tle-mobile-debugger");
    const debuggerRestoreButton = hostDocument2.getElementById("tle-debugger-restore");
    const navRoot = hostDocument2.getElementById("top-settings-holder");
    const informationStation = hostDocument2.querySelector(".tle-sidebar-info");
    const chatRoot = hostDocument2.getElementById("chat");
    const requiredSelectors = [
      "#chat",
      "#send_form",
      "#send_textarea",
      "#top-settings-holder",
      "#left-nav-panel",
      "#right-nav-panel",
      "#tle-control-panel"
    ];
    const requiredNodes = Object.fromEntries(requiredSelectors.map((selector) => [
      selector,
      Boolean(hostDocument2.querySelector(selector))
    ]));
    const missingRequiredNodes = Object.entries(requiredNodes).filter(([, exists]) => !exists).map(([selector]) => selector);
    const slashCommands = {
      contextAvailable: Boolean(context),
      getRequestHeadersAvailable: typeof context?.getRequestHeaders === "function",
      executeSlashCommandsWithOptions: typeof context?.executeSlashCommandsWithOptions === "function",
      executeSlashCommands: typeof context?.executeSlashCommands === "function",
      executeSlashCommand: typeof context?.executeSlashCommand === "function",
      commandsExecuted: false
    };
    const performance = {
      longTaskApiAvailable: false,
      longTaskCount: null,
      longTaskDurationMs: null,
      memory: null,
      supportedEntryTypes: []
    };
    try {
      if (typeof hostWindow2.performance?.getEntriesByType === "function") {
        const entries = hostWindow2.performance.getEntriesByType("longtask");
        performance.longTaskApiAvailable = true;
        performance.longTaskCount = entries.length;
        performance.longTaskDurationMs = Math.round(entries.reduce((sum, entry) => sum + (Number(entry.duration) || 0), 0));
      }
    } catch {
    }
    try {
      const memory = hostWindow2.performance?.memory;
      if (memory) {
        performance.memory = {
          usedJSHeapSize: memory.usedJSHeapSize,
          totalJSHeapSize: memory.totalJSHeapSize,
          jsHeapSizeLimit: memory.jsHeapSizeLimit
        };
      }
    } catch {
    }
    try {
      performance.supportedEntryTypes = Array.isArray(hostWindow2.PerformanceObserver?.supportedEntryTypes) ? hostWindow2.PerformanceObserver.supportedEntryTypes.filter((value) => ["longtask", "long-animation-frame"].includes(value)) : [];
    } catch {
    }
    const engine = {
      version: safeLabel(options.coreVersion || "unknown", 40),
      apiVersion: 3,
      lifecycle: {
        active: options.started === true && options.destroyed !== true,
        destroyed: options.destroyed === true,
        diagnosticsStarted: options.started === true,
        hostWindowReferenceValid: Boolean(hostWindow2),
        hostDocumentReferenceValid: Boolean(hostDocument2?.documentElement)
      },
      modules,
      navigation: {
        mode: body?.getAttribute("data-tle-nav") || "native",
        docked: Boolean(hostDocument2.querySelector("#tle-navigation-dock, [data-tle-navigation-docked]")),
        navRootPresent: Boolean(navRoot),
        navEntryPresent: Boolean(hostDocument2.getElementById("tle-nav-entry")),
        mobileHamburgerPresent: Boolean(hostDocument2.getElementById("tle-mobile-hamburger")),
        globalSearchPresent: Boolean(hostDocument2.getElementById("tle-global-search-panel")),
        moduleStatus: moduleById("navigation")
      },
      workspace: {
        moduleStatus: moduleById("host.workspaces"),
        organizerPanelPresent: Boolean(hostDocument2.getElementById("tle-organizer-panel"))
      },
      informationStation: {
        present: Boolean(informationStation),
        itemCount: informationStation?.querySelectorAll("*").length || 0
      },
      quickSwitch: {
        pickerOpen: Boolean(hostDocument2.getElementById("tle-quick-picker")),
        quickPanelPresent: Boolean(hostDocument2.querySelector("[data-tle-quick-panel]")),
        groupManagerPresent: Boolean(hostDocument2.querySelector("[data-tle-group-manager]"))
      },
      optionalFolds: {
        activeFoldCount: hostDocument2.querySelectorAll("[data-tle-fold-wrapper]").length,
        moduleStatus: moduleById("native-folds")
      },
      chatTools: {
        enabledButtonPresent: Boolean(hostDocument2.getElementById("tle-chat-tools-toggle")),
        panelPresent: Boolean(hostDocument2.getElementById("tle-chat-tools-panel")),
        moduleStatus: moduleById("session.floor")
      },
      maskHero: moduleById("session.mask") || { status: "not-exposed" },
      chatShortcut: {
        present: Boolean(hostDocument2.getElementById("tle-chat-shortcut")),
        destination: hostDocument2.getElementById("tle-chat-shortcut")?.dataset?.destination || null
      },
      chatFade: moduleById("chat.fade") || { status: "not-exposed" },
      chatSurface: {
        apiPresent: Boolean(hostWindow2.__TAURITAVERN__?.api?.chatSurface),
        directChildCount: chatRoot?.children.length ?? 0,
        directChildren: chatRoot ? [...chatRoot.children].slice(0, 30).map((child) => ({
          tag: child.tagName.toLowerCase(),
          id: child.id || "",
          className: typeof child.className === "string" ? child.className.slice(0, 120) : "",
          isMessageRoot: child.matches(".mes")
        })) : []
      },
      scrollBottom: {
        buttonPresent: Boolean(hostDocument2.getElementById("tle-scroll-bottom")),
        moduleStatus: moduleById("chat.scroll-bottom")
      },
      compatibility: {
        layerRepair: body?.getAttribute("data-tle-compat-layer-repair") || null,
        navigationRepair: body?.getAttribute("data-tle-compat-navigation-repair") || null,
        structureRepair: body?.getAttribute("data-tle-compat-structure-repair") || null,
        moduleStatus: moduleById("host.compatibility")
      },
      diagnostics: {
        enabled: options.enabled === true,
        floatingButtonPresent: Boolean(diagnosticsButton?.isConnected),
        recentErrorCount: Number(options.errorCount) || 0,
        debuggerPanel: {
          present: Boolean(debuggerPanel?.isConnected),
          tag: debuggerPanel?.tagName || null,
          nativeDialog: Boolean(debuggerPanel && typeof debuggerPanel.showModal === "function"),
          open: Boolean(debuggerPanel?.open),
          topLayerMode: debuggerPanel?.dataset?.tleTopLayer || null,
          mount: debuggerPanel?.dataset?.tleMount || null,
          minimized: debuggerPanel?.dataset?.tleMinimized === "true",
          restoreHandle: {
            present: Boolean(debuggerRestoreButton?.isConnected),
            mount: debuggerRestoreButton?.dataset?.tleMount || null,
            positioning: debuggerRestoreButton?.dataset?.tlePositioning || null
          }
        }
      },
      observers: { status: "not-exposed-through-public-Core-v3-diagnostics-api" },
      requiredNodes,
      missingRequiredNodes
    };
    return {
      environment: {
        host: {
          name: hostName,
          signals: {
            tauriTavernRuntimePresent: Boolean(ttRuntime),
            sillyTavernApiPresent: Boolean(stApi),
            sillyTavernGetContextPresent: typeof stApi?.getContext === "function"
          },
          version: hostVersion,
          tavernHelper: {
            scriptType: "Tavern Helper script (package type=script)",
            version: helperVersion,
            matchingGlobalNames: helperGlobals
          }
        },
        device: {
          class: deviceClass,
          model: null,
          modelSource: "not-exposed; not inferred",
          touchSupported: "ontouchstart" in hostWindow2 || touchPoints > 0,
          maxTouchPoints: touchPoints,
          platform: safeLabel(nav.platform || "", 80) || null
        },
        operatingSystem,
        browser: { ...browser, userAgent: userAgent.slice(0, 260), clientHints },
        locale: {
          language: safeLabel(nav.language || "", 40) || null,
          languages: Array.isArray(nav.languages) ? nav.languages.slice(0, 10).map((value) => safeLabel(value, 40)) : [],
          online: typeof nav.onLine === "boolean" ? nav.onLine : null,
          cookieEnabled: typeof nav.cookieEnabled === "boolean" ? nav.cookieEnabled : null,
          isSecureContext: typeof hostWindow2.isSecureContext === "boolean" ? hostWindow2.isSecureContext : null
        },
        hardware: {
          hardwareConcurrency: nav.hardwareConcurrency ?? null,
          deviceMemoryGB: nav.deviceMemory ?? null,
          connection: diagnosticSafe(() => ({
            effectiveType: nav.connection?.effectiveType || null,
            rtt: nav.connection?.rtt ?? null,
            downlinkMbps: nav.connection?.downlink ?? null,
            saveData: nav.connection?.saveData ?? null
          }), null)
        },
        capabilities: {
          visualViewport: Boolean(visualViewport),
          userAgentClientHints: Boolean(userAgentData),
          clipboardWrite: typeof nav.clipboard?.writeText === "function",
          mutationObserver: typeof hostWindow2.MutationObserver === "function",
          resizeObserver: typeof hostWindow2.ResizeObserver === "function",
          intersectionObserver: typeof hostWindow2.IntersectionObserver === "function",
          elementsFromPoint: typeof hostDocument2.elementsFromPoint === "function",
          css: diagnosticSafe(() => ({
            maskImage: hostWindow2.CSS?.supports?.("mask-image", "linear-gradient(to bottom, black, transparent)") || false,
            webkitMaskImage: hostWindow2.CSS?.supports?.("-webkit-mask-image", "linear-gradient(to bottom, black, transparent)") || false,
            backdropFilter: hostWindow2.CSS?.supports?.("backdrop-filter", "blur(2px)") || false,
            dynamicViewportUnit: hostWindow2.CSS?.supports?.("height", "100dvh") || false,
            hasSelector: hostWindow2.CSS?.supports?.("selector(:has(*))") || false
          }), null)
        },
        document: {
          readyState: hostDocument2.readyState,
          compatMode: hostDocument2.compatMode,
          visibilityState: hostDocument2.visibilityState,
          hasFocus: diagnosticSafe(() => hostDocument2.hasFocus(), null),
          htmlClass: safeLabel(html.className || "", 180),
          bodyClass: safeLabel(body?.className || "", 180),
          htmlOverflow: diagnosticSafe(() => hostWindow2.getComputedStyle(html).overflow, null),
          bodyOverflow: diagnosticSafe(() => body ? hostWindow2.getComputedStyle(body).overflow : null, null)
        },
        viewport,
        theme: { activeTheme: null, themeSelectCatalogLabel: currentTheme, themeSelectPresent: Boolean(themeControl) },
        storage: { localStorageReadable: storageReadable, rawStorageCollected: false }
      },
      slashCommands,
      moduleRuntime: {
        source: "Core API v3 public module status registry",
        count: modules.length,
        modules
      },
      engine,
      chatCornerIncident,
      drawers,
      keyElements,
      ancestorChains,
      occlusion,
      visualCandidates: {
        scannedNodes: visualNodesScanned,
        capturedCandidates: visualCandidates.length,
        candidates: visualCandidates
      },
      performance,
      notes: [
        "\u952E\u76D8\u9AD8\u5EA6\u4E3A visualViewport \u5DEE\u503C\u4F30\u7B97\uFF0C\u4E0D\u662F\u76F4\u63A5\u8BFB\u53D6\u64CD\u4F5C\u7CFB\u7EDF\u8F93\u5165\u6CD5\u9AD8\u5EA6\u3002",
        "Slash command \u68C0\u6D4B\u53EA\u68C0\u67E5\u6267\u884C\u63A5\u53E3\uFF0C\u4E0D\u6267\u884C\u4EFB\u4F55\u659C\u6760\u547D\u4EE4\u3002",
        "\u5BBF\u4E3B\u3001\u6D4F\u89C8\u5668\u4E0E Helper \u7248\u672C\u53EA\u5728\u8FD0\u884C\u65F6\u660E\u786E\u516C\u5F00\u65F6\u586B\u5199\uFF0C\u4E0D\u4ECE\u6587\u4EF6\u540D\u6216 UA \u731C\u6D4B\u3002",
        "\u89C6\u89C9\u5019\u9009\u6700\u591A 180 \u4E2A\uFF0C\u6700\u591A\u626B\u63CF 3500 \u4E2A DOM \u8282\u70B9\uFF1B\u590D\u6742\u9875\u9762\u53EF\u80FD\u622A\u65AD\u3002",
        "FPS \u672A\u8FDB\u884C\u4E3B\u52A8\u91C7\u6837\uFF0C\u907F\u514D\u8BCA\u65AD\u52A8\u4F5C\u81EA\u8EAB\u589E\u52A0\u8D1F\u8F7D\u3002",
        "DOM \u8BCA\u65AD\u53EA\u91C7\u96C6\u5143\u7D20\u6807\u8BC6\u3001\u51E0\u4F55\u548C\u8BA1\u7B97\u6837\u5F0F\uFF0C\u4E0D\u8BFB\u53D6\u804A\u5929\u6B63\u6587\u3001\u8F93\u5165\u503C\u6216\u4EFB\u610F HTML\u3002"
      ]
    };
  }

  // runtime/core/engine-diagnostics.js
  var STORAGE_KEY2 = "tle.diagnosticMode";
  var ERROR_LIMIT = 30;
  var FLOAT_BUTTON_ID = "tle-diagnostic-float";
  var FLOAT_STYLE_ID = "tle-diagnostic-float-style";
  var SAFE_ID = /^[a-z0-9][a-z0-9._-]{0,99}$/i;
  function safeText(value, limit = 300) {
    return String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/https?:\/\/[^\s"'<>]+/gi, (raw) => {
      try {
        const url = new URL(raw);
        return url.origin + url.pathname;
      } catch {
        return "[URL redacted]";
      }
    }).replace(/(["']?(?:api[\s_-]?key|access[\s_-]?token|refresh[\s_-]?token|authorization|password|passwd|secret|cookie|token)["']?\s*[:=]\s*["']?)[^\s,;"}']+/gi, "$1[REDACTED]").replace(/Bearer\s+[A-Za-z0-9._~+\/-]+=*/gi, "Bearer [REDACTED]").replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, "[REDACTED_KEY]").replace(/(["'])[^"'\r\n]{60,}\1/g, "$1[LONG_TEXT_REDACTED]$1").slice(0, limit);
  }
  function safeErrorMessage(value) {
    const raw = String(value ?? "Unknown error");
    if (raw.length > 240 || /\b(?:chat|prompt|message|content|character|world.?book|user.?input|form.?value)\b/i.test(raw)) {
      return "[error message omitted for privacy]";
    }
    return safeText(raw, 240);
  }
  function safeSource(value, hostWindow2) {
    if (!value) return "";
    try {
      const url = new URL(String(value), hostWindow2?.location?.href);
      if (url.protocol === "blob:") return "[blob-script]";
      if (url.protocol === "data:") return "[inline-script]";
      if (url.protocol === "file:") return "[local-file]";
      if (/^(?:chrome|moz|safari-web|ms-browser)-extension:$/.test(url.protocol)) return "[browser-extension]";
      if (url.protocol === "http:" || url.protocol === "https:") return url.origin + url.pathname;
    } catch {
    }
    return "[source-redacted]";
  }
  function readEnabled(storage) {
    try {
      return storage?.getItem(STORAGE_KEY2) === "true";
    } catch {
      return false;
    }
  }
  function safeModuleSnapshot(value) {
    if (!Array.isArray(value)) return [];
    return value.slice(0, 64).map((item) => {
      const id = String(item?.id || "");
      if (!SAFE_ID.test(id)) return null;
      const version2 = String(item?.version || "");
      return {
        id,
        name: safeText(item?.name || id, 80),
        version: /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version2) ? version2 : null,
        status: ["registered", "starting", "active", "stopping", "failed", "inactive"].includes(item?.status) ? item.status : "unknown",
        enabled: typeof item?.enabled === "boolean" ? item.enabled : null
      };
    }).filter(Boolean);
  }
  function createEngineDiagnosticsService(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    let storage = options.storage || null;
    if (!storage && hostWindow2) {
      try {
        storage = hostWindow2.localStorage;
      } catch {
      }
    }
    const performanceSampler = options.performanceSampler || null;
    const startupTrace = options.startupTrace || null;
    const errors = [];
    let enabled = readEnabled(storage);
    let started = false;
    let destroyed = false;
    let listenersAttached = false;
    let floatingButton = null;
    let floatingStyle = null;
    let viewportListenersAttached = false;
    function persistEnabled() {
      try {
        storage?.setItem(STORAGE_KEY2, String(enabled));
      } catch {
      }
    }
    function recordError(type, message, source = "", line = 0, column = 0, module = "") {
      if (!enabled || destroyed) return false;
      const entry = {
        time: (/* @__PURE__ */ new Date()).toISOString(),
        type: safeText(type || "error", 64),
        message: safeErrorMessage(message || "Unknown error"),
        source: safeSource(source, hostWindow2),
        line: Number.isSafeInteger(Number(line)) && Number(line) > 0 ? Number(line) : 0,
        column: Number.isSafeInteger(Number(column)) && Number(column) > 0 ? Number(column) : 0
      };
      if (SAFE_ID.test(String(module || ""))) entry.module = String(module);
      errors.push(entry);
      if (errors.length > ERROR_LIMIT) errors.splice(0, errors.length - ERROR_LIMIT);
      return true;
    }
    function handleWindowError(event) {
      const target = event?.target;
      const resourceError = target && target !== hostWindow2 && target.nodeType === 1 && /^(SCRIPT|IMG|LINK)$/.test(String(target.tagName || "").toUpperCase());
      const message = event?.message || event?.error?.message || (resourceError ? "Resource load failed" : "Uncaught error");
      const source = event?.filename || (resourceError ? target.currentSrc || target.src || target.href || "" : "");
      recordError(resourceError ? "resource-error" : "error", message, source, event?.lineno, event?.colno);
    }
    function handleUnhandledRejection(event) {
      const reason = event?.reason;
      const message = reason instanceof Error && typeof reason.message === "string" ? reason.message : typeof reason === "string" ? "[string rejection omitted for privacy]" : "Unhandled Promise rejection";
      recordError("unhandledrejection", message);
    }
    function onFloatingButtonClick(event) {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      try {
        options.onFloatingAction?.();
      } catch {
      }
    }
    function syncFloatingButtonPosition() {
      const button = floatingButton;
      if (!button?.isConnected) return;
      const viewport = hostWindow2?.visualViewport;
      const layoutWidth = hostDocument2?.documentElement?.clientWidth || hostWindow2?.innerWidth || 0;
      const visualLeft = Math.max(0, Number(viewport?.offsetLeft) || 0);
      const visualTop = Math.max(0, Number(viewport?.offsetTop) || 0);
      const visualWidth = Number(viewport?.width) || layoutWidth;
      const rightGap = Math.max(0, layoutWidth - visualLeft - visualWidth);
      button.style.setProperty(
        "top",
        `calc(env(safe-area-inset-top, 0px) + ${visualTop}px + 52px)`,
        "important"
      );
      button.style.setProperty(
        "right",
        `calc(env(safe-area-inset-right, 0px) + ${rightGap}px + 12px)`,
        "important"
      );
      button.style.setProperty("bottom", "auto", "important");
      button.style.setProperty("left", "auto", "important");
    }
    function createFloatingButton() {
      if (!enabled || destroyed || !hostDocument2?.documentElement) return;
      if (floatingButton?.isConnected) {
        syncFloatingButtonPosition();
        return;
      }
      const stale = hostDocument2.getElementById(FLOAT_BUTTON_ID);
      if (stale && stale !== floatingButton) {
        try {
          stale.hidePopover?.();
        } catch {
        }
        stale.remove();
      }
      if (!floatingStyle || !floatingStyle.isConnected) {
        floatingStyle = hostDocument2.getElementById(FLOAT_STYLE_ID);
        if (!floatingStyle) {
          floatingStyle = hostDocument2.createElement("style");
          floatingStyle.id = FLOAT_STYLE_ID;
          floatingStyle.textContent = [
            "#" + FLOAT_BUTTON_ID + "{position:fixed;top:calc(env(safe-area-inset-top,0px) + 52px);right:calc(env(safe-area-inset-right,0px) + 12px);bottom:auto;left:auto;z-index:2147483647;",
            "display:none;place-items:center;width:42px;height:42px;min-width:42px;min-height:42px;padding:0;",
            "border:1px solid var(--SmartThemeBorderColor,rgba(127,127,127,.4));border-radius:50%;",
            "color:var(--SmartThemeBodyColor,#fff);background:var(--SmartThemeBlurTintColor,#282027);",
            "box-shadow:0 3px 14px rgba(0,0,0,.22);font:700 13px/1 sans-serif;cursor:pointer;touch-action:manipulation}",
            "#" + FLOAT_BUTTON_ID + ":popover-open{display:grid}",
            "#" + FLOAT_BUTTON_ID + '[data-tle-positioning="fixed-document-root-fallback"]{display:grid}',
            "#" + FLOAT_BUTTON_ID + ":focus-visible{outline:2px solid var(--SmartThemeQuoteColor,currentColor);outline-offset:3px}",
            "#" + FLOAT_BUTTON_ID + ":active{transform:scale(.94)}"
          ].join("");
          (hostDocument2.head || hostDocument2.documentElement).appendChild(floatingStyle);
        }
      }
      const button = hostDocument2.createElement("button");
      button.id = FLOAT_BUTTON_ID;
      button.type = "button";
      button.title = "\u4E00\u952E\u91C7\u96C6\u5E76\u590D\u5236\u5B8C\u6574\u8BCA\u65AD\u62A5\u544A";
      button.setAttribute("aria-label", "\u4E00\u952E\u91C7\u96C6\u5E76\u590D\u5236\u5B8C\u6574\u8BCA\u65AD\u62A5\u544A");
      button.innerHTML = '<i class="fa-solid fa-stethoscope" aria-hidden="true"></i>';
      button.addEventListener("click", onFloatingButtonClick);
      (hostDocument2.body || hostDocument2.documentElement).appendChild(button);
      floatingButton = button;
      let popoverError = null;
      if (typeof button.showPopover === "function") {
        button.setAttribute("popover", "manual");
        try {
          button.showPopover();
          if (!button.matches(":popover-open")) {
            throw new Error("showPopover() returned without entering the Top Layer");
          }
          button.dataset.tlePositioning = "top-layer-popover";
        } catch (error) {
          popoverError = error;
          try {
            button.hidePopover?.();
          } catch {
          }
          button.removeAttribute("popover");
        }
      } else {
        popoverError = new Error("Popover API unavailable");
      }
      if (!button.dataset.tlePositioning) {
        button.removeAttribute("popover");
        button.dataset.tlePositioning = "fixed-document-root-fallback";
        button.dataset.tlePositioningError = String(popoverError?.message || popoverError);
      }
      const viewport = hostWindow2?.visualViewport;
      if (viewport?.addEventListener) {
        viewport.addEventListener("resize", syncFloatingButtonPosition, { passive: true });
        viewport.addEventListener("scroll", syncFloatingButtonPosition, { passive: true });
        viewportListenersAttached = true;
      }
      syncFloatingButtonPosition();
    }
    function removeFloatingButton() {
      const viewport = hostWindow2?.visualViewport;
      if (viewportListenersAttached && viewport?.removeEventListener) {
        viewport.removeEventListener("resize", syncFloatingButtonPosition);
        viewport.removeEventListener("scroll", syncFloatingButtonPosition);
      }
      viewportListenersAttached = false;
      try {
        floatingButton?.hidePopover?.();
      } catch {
      }
      try {
        floatingButton?.removeEventListener("click", onFloatingButtonClick);
      } catch {
      }
      try {
        floatingButton?.remove();
      } catch {
      }
      floatingButton = null;
      try {
        floatingStyle?.remove();
      } catch {
      }
      floatingStyle = null;
    }
    function attachListeners() {
      if (listenersAttached || !hostWindow2?.addEventListener) return;
      hostWindow2.addEventListener("error", handleWindowError, true);
      hostWindow2.addEventListener("unhandledrejection", handleUnhandledRejection);
      listenersAttached = true;
      createFloatingButton();
    }
    function detachListeners() {
      if (listenersAttached && hostWindow2?.removeEventListener) {
        hostWindow2.removeEventListener("error", handleWindowError, true);
        hostWindow2.removeEventListener("unhandledrejection", handleUnhandledRejection);
      }
      listenersAttached = false;
      removeFloatingButton();
    }
    function start() {
      if (destroyed) return false;
      if (started) return true;
      started = true;
      if (enabled) attachListeners();
      return true;
    }
    function setEnabled(value) {
      if (destroyed) return false;
      enabled = Boolean(value);
      persistEnabled();
      if (started) {
        if (enabled) attachListeners();
        else detachListeners();
      }
      return true;
    }
    function getErrors() {
      return Object.freeze(errors.map((item) => Object.freeze({ ...item })));
    }
    function clearErrors() {
      if (destroyed) return false;
      errors.length = 0;
      return true;
    }
    function getStatus() {
      let performanceStatus = { active: false };
      try {
        performanceStatus = performanceSampler?.snapshot?.() || performanceStatus;
      } catch {
      }
      return Object.freeze({
        enabled,
        started,
        destroyed,
        listenersAttached,
        errorCount: errors.length,
        errorLimit: ERROR_LIMIT,
        storageAvailable: Boolean(storage),
        floatingButtonPresent: Boolean(floatingButton?.isConnected),
        performanceSamplingActive: performanceStatus.active === true
      });
    }
    function collectReport() {
      let modules = [];
      try {
        modules = safeModuleSnapshot(options.getCoreStatus?.());
      } catch {
      }
      let sampleStatus = { active: false };
      try {
        sampleStatus = performanceSampler?.snapshot?.() || sampleStatus;
      } catch {
      }
      const hostSnapshot = collectHostDiagnosticsSnapshot({
        hostWindow: hostWindow2,
        hostDocument: hostDocument2,
        coreVersion: options.getCoreVersion?.() || "unknown",
        modules,
        enabled,
        started,
        destroyed,
        errorCount: errors.length
      });
      return {
        reportType: "Tavern Layout Engine Diagnostics",
        reportVersion: 2,
        generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        captureMode: "manual host snapshot; captured on explicit report request",
        core: {
          version: safeText(options.getCoreVersion?.() || "unknown", 40),
          apiVersion: 3,
          modules
        },
        ...hostSnapshot,
        diagnostics: {
          modeEnabled: enabled,
          errorCount: errors.length,
          errors: getErrors()
        },
        performanceSampling: sampleStatus,
        startupPerformance: (() => {
          try {
            return startupTrace?.snapshot?.() || null;
          } catch {
            return null;
          }
        })(),
        recentErrors: getErrors(),
        privacy: {
          collected: [
            "\u8BBE\u5907\u4E0E\u6D4F\u89C8\u5668\u8BC6\u522B\u4FE1\u606F\uFF08UA/\u53EF\u7528 Client Hints\uFF09\u3001\u5BBF\u4E3B\u7C7B\u578B\u4E0E\u5B9E\u9645\u516C\u5F00\u7684\u7248\u672C\u5B57\u6BB5",
            "\u5C4F\u5E55\u3001\u89C6\u53E3\u3001\u5B89\u5168\u533A\u3001\u7126\u70B9\u4E0E\u952E\u76D8\u9AD8\u5EA6\u4F30\u7B97",
            "TLE Core \u7248\u672C\u3001\u529F\u80FD\u5305\u72B6\u6001\u3001\u5BFC\u822A/\u4FE1\u606F\u7AD9/\u5FEB\u5207/\u804A\u5929\u5DE5\u5177\u7684\u53EF\u89C1\u8FD0\u884C\u72B6\u6001",
            "\u5173\u952E DOM \u51E0\u4F55\u3001\u8BA1\u7B97\u6837\u5F0F\u3001\u7956\u5148\u5C42\u53E0\u4E0A\u4E0B\u6587\u4E0E\u906E\u6321\u547D\u4E2D",
            "\u6D4F\u89C8\u5668\u80FD\u529B\u3001\u53EF\u7528\u7684\u6027\u80FD\u6458\u8981\u53CA Long Task \u7EDF\u8BA1",
            "\u8BCA\u65AD\u6A21\u5F0F\u5F00\u542F\u540E\uFF0C\u672C\u9875\u9762\u751F\u547D\u5468\u671F\u5185\u6700\u8FD1 30 \u6761\u8131\u654F JS \u9519\u8BEF",
            "\u7528\u6237\u4E3B\u52A8\u5F00\u59CB\u6027\u80FD\u91C7\u6837\u65F6\u4EA7\u751F\u7684\u6027\u80FD\u62A5\u544A\u6458\u8981",
            "TLE \u542F\u52A8\u9636\u6BB5\u8017\u65F6\u4E0E\u6BCF\u4E2A Runtime \u5305\u7684 init \u8017\u65F6"
          ],
          excluded: [
            "\u804A\u5929\u6B63\u6587\u3001\u6D88\u606F\u5185\u5BB9\u3001\u89D2\u8272\u5361\u3001\u4E16\u754C\u4E66\u6B63\u6587\u3001\u63D0\u793A\u8BCD",
            ,
            "input/textarea \u5185\u5BB9\u3001\u8868\u5355\u503C\u3001API Key\u3001\u8BBF\u95EE\u4EE4\u724C\u3001Cookie\u3001\u5BC6\u7801",
            "localStorage/sessionStorage \u539F\u59CB\u6570\u636E\u53CA\u4EFB\u610F DOM \u6587\u672C/HTML",
            "\u5B8C\u6574\u9875\u9762 URL\u3001\u8D44\u6E90\u67E5\u8BE2\u53C2\u6570\u3001\u7247\u6BB5\u3001\u6D4F\u89C8\u5668\u6269\u5C55 ID\u3001\u672C\u5730\u6587\u4EF6\u5B8C\u6574\u8DEF\u5F84"
          ],
          note: "\u8BBE\u5907\u578B\u53F7\u3001\u7CFB\u7EDF\u7248\u672C\u4E0E\u5BBF\u4E3B\u7248\u672C\u53EA\u5728\u6D4F\u89C8\u5668\u6216\u5BBF\u4E3B\u660E\u786E\u66B4\u9732\u65F6\u586B\u5199\uFF1BUA \u89E3\u6790\u503C\u4F1A\u6807\u6CE8\u6765\u6E90\uFF0C\u4E0D\u4F1A\u4ECE\u7F3A\u5931\u4FE1\u606F\u63A8\u65AD\u3002"
        }
      };
    }
    function recordCoreError(error, details = {}) {
      if (!enabled || destroyed) return false;
      const module = String(details?.module || "");
      return recordError(
        details?.type || "core-error",
        error instanceof Error ? error.message : String(error || "Core error"),
        details?.source || "",
        details?.line,
        details?.column,
        module
      );
    }
    function destroy() {
      if (destroyed) return false;
      detachListeners();
      errors.length = 0;
      started = false;
      destroyed = true;
      return true;
    }
    return Object.freeze({ start, setEnabled, getStatus, getErrors, clearErrors, collectReport, recordCoreError, destroy });
  }

  // runtime/core/update-history.js
  var BASE = "https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/";
  var CHANNEL_BRANCHES = Object.freeze({
    test: "integration/phase-3.6.3-scroll-bottom-20261130",
    stable: "main"
  });
  var VERSION = /^\d+\.\d+\.\d+$/;
  function normalizeUpdateHistory(raw, channel) {
    if (!Object.hasOwn(CHANNEL_BRANCHES, channel) || raw?.schema_version !== 1 || raw.channel !== channel || !Array.isArray(raw.releases)) {
      throw new Error("\u66F4\u65B0\u8BF4\u660E\u901A\u9053\u6216\u683C\u5F0F\u4E0D\u5339\u914D\u3002");
    }
    const seen = /* @__PURE__ */ new Set();
    const releases = [];
    for (const entry of raw.releases.slice(0, 50)) {
      const id = String(entry?.id || "");
      const version2 = String(entry?.version || "");
      const title = String(entry?.title || "").trim();
      const date = String(entry?.published_at || "");
      if (!/^[a-z][a-z0-9.-]*@\d+\.\d+\.\d+$/.test(id) || !VERSION.test(version2) || !id.endsWith("@" + version2) || !title || seen.has(id) || !Number.isFinite(Date.parse(date)) || !Array.isArray(entry.items)) continue;
      seen.add(id);
      releases.push(Object.freeze({
        id,
        version: version2,
        title: title.slice(0, 80),
        publishedAt: date,
        items: Object.freeze(entry.items.filter((item) => typeof item === "string" && item.trim()).slice(0, 12).map((item) => item.trim().slice(0, 400)))
      }));
    }
    releases.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    return Object.freeze(releases.slice(0, 5));
  }
  async function readUpdateHistory(channel, fetcher, signal) {
    if (!Object.hasOwn(CHANNEL_BRANCHES, channel) || typeof fetcher !== "function") return [];
    const url = BASE + CHANNEL_BRANCHES[channel] + "/channels/" + channel + "-update-history.json";
    const response = await fetcher(url, { cache: "no-store", signal });
    if (response?.status === 404) return [];
    if (!response?.ok) throw new Error("\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\u66F4\u65B0\u8BF4\u660E\u3002");
    return normalizeUpdateHistory(await response.json(), channel);
  }

  // runtime/core/update-management.js
  var VERSION_PATTERN2 = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
  var LOADER_STATE_EVENT = "tle-loader-state-change";
  var BOOTSTRAP_STATE_EVENT = "tle-loader-bootstrap-state-change";
  function normalizeVersion(value) {
    const version2 = String(value || "").trim();
    return VERSION_PATTERN2.test(version2) ? version2 : null;
  }
  function compareVersions2(left, right) {
    const a = String(left || "").split(/[+-]/, 1)[0].split(".").map((value) => Number(value) || 0);
    const b = String(right || "").split(/[+-]/, 1)[0].split(".").map((value) => Number(value) || 0);
    for (let index = 0; index < 3; index += 1) {
      if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) > (b[index] || 0) ? 1 : -1;
    }
    return 0;
  }
  function safeCall(callback, fallback = null) {
    try {
      return typeof callback === "function" ? callback() : fallback;
    } catch {
      return fallback;
    }
  }
  function safeStatusText(value, limit = 240) {
    return String(value ?? "").replace(/[\r\n\t]+/g, " ").slice(0, limit);
  }
  function createUpdateManagementService(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const getCoreVersion = typeof options.getCoreVersion === "function" ? options.getCoreVersion : () => hostWindow2?.__TAVERN_LAYOUT_ENGINE_V02__?.version || null;
    const onChange = typeof options.onChange === "function" ? options.onChange : () => {
    };
    let destroyed = false;
    let testCandidate = null;
    let lastCoreCheckAt = null;
    const now = typeof options.now === "function" ? options.now : () => (/* @__PURE__ */ new Date()).toISOString();
    function getActiveLoader() {
      let testLoader = null;
      let stableLoader = null;
      try {
        testLoader = hostWindow2?.__TLE_REMOTE_LOADER_TEST_V1__ || null;
      } catch {
      }
      try {
        stableLoader = hostWindow2?.__TLE_REMOTE_LOADER_STABLE_V1__ || null;
      } catch {
      }
      if (testLoader?.channel === "test" && typeof testLoader.checkRemote === "function" && typeof testLoader.destroy === "function" && testLoader.diagnostics && testLoader.diagnostics.destroyed !== true) {
        return { channel: "test", api: testLoader, diagnostics: testLoader.diagnostics };
      }
      if (stableLoader?.channel === "stable" && typeof stableLoader.getInfo === "function" && typeof stableLoader.checkRemote === "function") {
        return { channel: "stable", api: stableLoader, diagnostics: stableLoader.diagnostics || null };
      }
      return null;
    }
    function getBootstrap() {
      try {
        const bootstrap = hostWindow2?.__TLE_REMOTE_BOOTSTRAP_V1__ || null;
        return bootstrap && typeof bootstrap.getInfo === "function" ? bootstrap : null;
      } catch {
        return null;
      }
    }
    function getStatus() {
      const loader = getActiveLoader();
      const bootstrap = getBootstrap();
      const loaderInfo = loader?.channel === "stable" ? safeCall(loader.api.getInfo?.bind(loader.api), {}) : loader?.diagnostics || {};
      const bootstrapInfo = bootstrap ? safeCall(bootstrap.getInfo.bind(bootstrap), {}) || {} : {};
      const coreVersion = normalizeVersion(
        safeCall(getCoreVersion, null) || hostWindow2?.__TAVERN_LAYOUT_ENGINE_V02__?.version || loaderInfo.currentVersion || loaderInfo.activeVersion
      );
      const loaderVersion = normalizeVersion(
        loader?.api?.version || loaderInfo.loaderVersion || loaderInfo.version
      );
      const remoteCoreVersion = loader?.channel === "test" ? normalizeVersion(testCandidate?.version) : normalizeVersion(loaderInfo.availableVersion);
      const updateAvailable = loader?.channel === "test" ? Boolean(remoteCoreVersion && coreVersion && compareVersions2(remoteCoreVersion, coreVersion) > 0) : loader?.channel === "stable" && loaderInfo.updateAvailable === true;
      const autoUpdateSupported = Boolean(loader?.channel === "stable" && typeof loader.api.setAutoUpdateEnabled === "function");
      const autoUpdateEnabled = autoUpdateSupported ? loaderInfo.autoUpdateEnabled !== false : null;
      const autoRestoreAuthorized = loader?.channel === "stable" ? loaderInfo.autoRestoreAuthorized === true : loader?.channel === "test" && loaderInfo.autoRestoreAuthorized === true;
      const hasLastKnownGood = loader?.channel === "stable" ? loaderInfo.hasLastKnownGood === true || loader.diagnostics?.cache?.lkg === true : loader?.channel === "test" && loaderInfo.cache?.lkg === true;
      const hasPrevious = Boolean(loader?.diagnostics?.cache?.previous || loaderInfo.cache?.previous);
      const busy = Boolean(loaderInfo.busy || loader?.channel === "stable" && bootstrapInfo.busy);
      const bootstrapVersion = normalizeVersion(bootstrapInfo.bootstrapVersion || bootstrap?.version);
      const bootstrapCurrentLoaderVersion = normalizeVersion(bootstrapInfo.currentLoaderVersion);
      const bootstrapAvailableLoaderVersion = normalizeVersion(bootstrapInfo.availableLoaderVersion);
      const bootstrapUpdateAvailable = bootstrapInfo.updateAvailable === true;
      const canCheckCore = Boolean(loader && typeof loader.api.checkRemote === "function");
      const canInstallCore = Boolean(updateAvailable && loader && typeof loader.api.loadRemote === "function");
      const canAdoptCurrent = Boolean(loader?.channel === "stable" && typeof loader.api.adoptCurrent === "function" && !autoRestoreAuthorized && remoteCoreVersion && coreVersion && remoteCoreVersion === coreVersion);
      const canRollback = Boolean(loader && typeof loader.api.rollback === "function" && hasPrevious);
      const canCheckLoader = Boolean(loader?.channel === "stable" && bootstrap && typeof bootstrap.checkRemote === "function");
      const canInstallLoader = Boolean(loader?.channel === "stable" && bootstrapUpdateAvailable && typeof bootstrap?.loadRemote === "function");
      const loaderLabel = loader ? (loader.channel === "test" ? "Test Loader v" : "Stable Loader v") + (loaderVersion || "\u672A\u77E5") : "\u672A\u8FDE\u63A5";
      let bootstrapLabel = bootstrap ? "Bootstrap v" + (bootstrapVersion || "\u672A\u77E5") + "\uFF08\u56FA\u5B9A\uFF09" : "\u672A\u8FDE\u63A5";
      if (bootstrap && loader?.channel === "test") {
        bootstrapLabel += " \xB7 Test Loader \u72EC\u7ACB\u8FD0\u884C";
      } else if (bootstrap && loader?.channel === "stable") {
        bootstrapLabel += " \xB7 Stable Loader " + (bootstrapCurrentLoaderVersion ? "v" + bootstrapCurrentLoaderVersion : "\u672A\u8FD0\u884C");
        if (bootstrapAvailableLoaderVersion) bootstrapLabel += " \xB7 GitHub v" + bootstrapAvailableLoaderVersion;
      }
      const lastStatus = loaderInfo.lastStatus || null;
      const lastStatusMessage = safeStatusText(lastStatus?.message || "", 220);
      const bootstrapStatusMessage = safeStatusText(bootstrapInfo.lastStatus?.message || "", 180);
      const statusParts = [
        loaderLabel,
        coreVersion ? "Core v" + coreVersion : "Core \u7248\u672C\u672A\u8BC6\u522B",
        loader?.channel === "test" ? "Test \u901A\u9053" : loader?.channel === "stable" ? "Stable \u901A\u9053" : "Loader \u672A\u8FDE\u63A5",
        autoRestoreAuthorized ? "\u81EA\u52A8\u6062\u590D\u5DF2\u6388\u6743" : "\u81EA\u52A8\u6062\u590D\u672A\u6388\u6743",
        hasLastKnownGood ? "LKG \u5DF2\u7F13\u5B58" : "LKG \u672A\u7F13\u5B58",
        hasPrevious ? "\u6709\u4E0A\u4E00\u7248\u672C\u56DE\u6EDA\u7F13\u5B58" : "\u65E0\u4E0A\u4E00\u7248\u672C\u56DE\u6EDA\u7F13\u5B58",
        lastStatusMessage,
        loader?.channel === "stable" && bootstrapStatusMessage ? "Bootstrap\uFF1A" + bootstrapStatusMessage : ""
      ].filter(Boolean);
      let policyText = "\u672A\u68C0\u6D4B\u5230\u6D3B\u52A8 Loader\u3002\u4E0D\u4F1A\u81EA\u52A8\u5B89\u88C5\u3001\u5207\u6362\u901A\u9053\u6216\u4FEE\u6539 Bootstrap\u3002";
      if (loader?.channel === "test") {
        policyText = "Test Loader 0.3.9 \u4E0D\u652F\u6301\u9759\u9ED8\u81EA\u52A8\u5B89\u88C5\u6216\u81EA\u66F4\u65B0\uFF1B\u68C0\u67E5 Test Core \u65F6\u53EF\u80FD\u5F39\u51FA\u539F\u751F\u786E\u8BA4\u6846\u3002\u5F53\u524D\u4E0D\u63D0\u4F9B Stable Loader \u66F4\u65B0\u64CD\u4F5C\u3002Bootstrap 1.0.6 \u4FDD\u6301\u56FA\u5B9A\u3002";
      } else if (loader?.channel === "stable") {
        policyText = "Stable Loader \u53EF\u81EA\u52A8\u5B89\u88C5\u5DF2\u6821\u9A8C\u7684 Stable Core \u66F4\u65B0\uFF08\u9ED8\u8BA4\u5F00\u542F\uFF09\uFF1B\u5173\u95ED\u540E\u4ECD\u53EF\u624B\u52A8\u68C0\u67E5\u4E0E\u5B89\u88C5\u3002Loader \u81EA\u66F4\u65B0\u7531\u56FA\u5B9A Bootstrap 1.0.6 \u6267\u884C\uFF1BBootstrap \u672C\u8EAB\u4E0D\u4F1A\u66F4\u65B0\u3002";
      }
      return Object.freeze({
        channel: loader?.channel || "unavailable",
        coreVersion,
        remoteCoreVersion,
        updateAvailable,
        loaderVersion,
        loaderLabel,
        bootstrapVersion,
        bootstrapLabel,
        bootstrapCurrentLoaderVersion,
        bootstrapAvailableLoaderVersion,
        bootstrapUpdateAvailable,
        autoUpdateSupported,
        autoUpdateEnabled,
        autoRestoreAuthorized,
        hasLastKnownGood,
        hasPrevious,
        busy,
        lastStatusMessage,
        lastStatusKind: lastStatus?.kind || null,
        checkedAt: loaderInfo.checkedAt || lastCoreCheckAt || null,
        canCheckCore,
        canInstallCore,
        canAdoptCurrent,
        canRollback,
        canCheckLoader,
        canInstallLoader,
        coreCheckLabel: loader?.channel === "test" ? "\u68C0\u67E5\uFF0F\u5B89\u88C5 Test Core" : "\u68C0\u67E5 Core \u66F4\u65B0",
        coreInstallLabel: remoteCoreVersion ? "\u5B89\u88C5 Core v" + remoteCoreVersion : "\u5B89\u88C5 Core \u66F4\u65B0",
        loaderCheckLabel: "\u68C0\u67E5 Stable Loader \u66F4\u65B0",
        loaderInstallLabel: bootstrapAvailableLoaderVersion ? "\u66F4\u65B0 Stable Loader v" + bootstrapAvailableLoaderVersion : "\u66F4\u65B0 Stable Loader",
        policyText,
        statusText: statusParts.join(" \xB7 ").slice(0, 700)
      });
    }
    function notify() {
      if (destroyed) return;
      try {
        onChange(getStatus());
      } catch {
      }
    }
    async function checkCoreUpdate() {
      if (destroyed) return { ok: false, message: "\u66F4\u65B0\u7BA1\u7406\u670D\u52A1\u5DF2\u9500\u6BC1\u3002" };
      const loader = getActiveLoader();
      if (!loader) return { ok: false, message: "\u6CA1\u6709\u53EF\u7528\u7684 Stable/Test Loader\u3002" };
      try {
        const candidate = await loader.api.checkRemote();
        if (!destroyed) lastCoreCheckAt = now();
        if (loader.channel === "test") {
          testCandidate = candidate && normalizeVersion(candidate.version) ? candidate : null;
        }
        notify();
        const status = getStatus();
        return {
          ok: true,
          updateAvailable: status.updateAvailable,
          remoteVersion: status.remoteCoreVersion,
          message: status.updateAvailable ? "\u53D1\u73B0 Core v" + status.remoteCoreVersion + " \u66F4\u65B0\u3002" : "Core \u66F4\u65B0\u68C0\u67E5\u5B8C\u6210\uFF1B\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684\u65B0\u7248\u672C\u3002"
        };
      } catch (error) {
        notify();
        return { ok: false, message: "Core \u66F4\u65B0\u68C0\u67E5\u5931\u8D25\uFF1A" + safeStatusText(error?.message || error, 220) };
      }
    }
    async function installCoreUpdate() {
      if (destroyed) return { ok: false, message: "\u66F4\u65B0\u7BA1\u7406\u670D\u52A1\u5DF2\u9500\u6BC1\u3002" };
      const loader = getActiveLoader();
      if (!loader || !getStatus().canInstallCore) {
        return { ok: false, message: "\u5F53\u524D\u6CA1\u6709\u53EF\u5B89\u88C5\u7684 Core \u66F4\u65B0\u3002" };
      }
      try {
        const result = await loader.api.loadRemote();
        if (loader.channel === "test" && result !== false) testCandidate = null;
        notify();
        return {
          ok: result !== false,
          message: result === false ? "Loader \u672A\u5B8C\u6210 Core \u66F4\u65B0\u3002" : "Core \u66F4\u65B0\u5DF2\u4EA4\u7531 Loader \u6267\u884C\u3002"
        };
      } catch (error) {
        notify();
        return { ok: false, message: "Core \u66F4\u65B0\u5931\u8D25\uFF1A" + safeStatusText(error?.message || error, 220) };
      }
    }
    async function adoptCurrent() {
      if (destroyed) return { ok: false, message: "\u66F4\u65B0\u7BA1\u7406\u670D\u52A1\u5DF2\u9500\u6BC1\u3002" };
      const loader = getActiveLoader();
      if (loader?.channel !== "stable" || !getStatus().canAdoptCurrent) {
        return { ok: false, message: "\u5F53\u524D Stable Core \u4E0D\u6EE1\u8DB3\u63A5\u7BA1\u6761\u4EF6\uFF1B\u4E0D\u4F1A\u4FEE\u6539\u6B63\u5728\u8FD0\u884C\u7684 Core\u3002" };
      }
      try {
        const result = await loader.api.adoptCurrent();
        notify();
        return { ok: result === true, message: result === true ? "\u5F53\u524D Core \u5DF2\u4EA4\u7ED9 Stable Loader \u7BA1\u7406\u3002" : "Loader \u672A\u5B8C\u6210\u63A5\u7BA1\u3002" };
      } catch (error) {
        notify();
        return { ok: false, message: "Loader \u63A5\u7BA1\u5931\u8D25\uFF1A" + safeStatusText(error?.message || error, 220) };
      }
    }
    async function checkLoaderUpdate() {
      if (destroyed) return { ok: false, message: "\u66F4\u65B0\u7BA1\u7406\u670D\u52A1\u5DF2\u9500\u6BC1\u3002" };
      const loader = getActiveLoader();
      const bootstrap = getBootstrap();
      if (loader?.channel !== "stable" || !bootstrap || typeof bootstrap.checkRemote !== "function") {
        return { ok: false, message: "\u5F53\u524D Test \u901A\u9053\u4E0D\u6267\u884C Stable Loader \u66F4\u65B0\u68C0\u67E5\u3002" };
      }
      try {
        await bootstrap.checkRemote();
        notify();
        const status = getStatus();
        return {
          ok: true,
          updateAvailable: status.bootstrapUpdateAvailable,
          message: status.bootstrapUpdateAvailable ? "\u53D1\u73B0 Stable Loader v" + status.bootstrapAvailableLoaderVersion + " \u66F4\u65B0\u3002" : "Stable Loader \u66F4\u65B0\u68C0\u67E5\u5B8C\u6210\uFF1B\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684\u65B0\u7248\u672C\u3002"
        };
      } catch (error) {
        notify();
        return { ok: false, message: "Loader \u66F4\u65B0\u68C0\u67E5\u5931\u8D25\uFF1A" + safeStatusText(error?.message || error, 220) };
      }
    }
    async function installLoaderUpdate() {
      if (destroyed) return { ok: false, message: "\u66F4\u65B0\u7BA1\u7406\u670D\u52A1\u5DF2\u9500\u6BC1\u3002" };
      const loader = getActiveLoader();
      const bootstrap = getBootstrap();
      if (loader?.channel !== "stable" || !bootstrap || !getStatus().canInstallLoader) {
        return { ok: false, message: "\u5F53\u524D\u6CA1\u6709\u53EF\u5B89\u88C5\u7684 Stable Loader \u66F4\u65B0\u3002" };
      }
      try {
        const result = await bootstrap.loadRemote();
        notify();
        return { ok: result !== false, message: result === false ? "Bootstrap \u672A\u5B8C\u6210 Loader \u66F4\u65B0\u3002" : "Loader \u66F4\u65B0\u5DF2\u4EA4\u7531\u56FA\u5B9A Bootstrap \u6267\u884C\u3002" };
      } catch (error) {
        notify();
        return { ok: false, message: "Loader \u66F4\u65B0\u5931\u8D25\uFF1A" + safeStatusText(error?.message || error, 220) };
      }
    }
    async function rollback() {
      if (destroyed) return { ok: false, message: "\u66F4\u65B0\u7BA1\u7406\u670D\u52A1\u5DF2\u9500\u6BC1\u3002" };
      const loader = getActiveLoader();
      if (!loader || !getStatus().canRollback) return { ok: false, message: "\u6CA1\u6709\u53EF\u9A8C\u8BC1\u7684\u4E0A\u4E00\u7248\u672C\u7F13\u5B58\u3002" };
      try {
        const result = await loader.api.rollback();
        notify();
        return { ok: result !== false, message: result === false ? "Loader \u672A\u5B8C\u6210\u56DE\u6EDA\u3002" : "\u5DF2\u8BF7\u6C42 Loader \u6062\u590D\u4E0A\u4E00\u4EFD\u5DF2\u9A8C\u8BC1\u7248\u672C\u3002" };
      } catch (error) {
        notify();
        return { ok: false, message: "Core \u56DE\u6EDA\u5931\u8D25\uFF1A" + safeStatusText(error?.message || error, 220) };
      }
    }
    function setAutoUpdateEnabled(enabled) {
      if (destroyed) return { ok: false, message: "\u66F4\u65B0\u7BA1\u7406\u670D\u52A1\u5DF2\u9500\u6BC1\u3002" };
      const loader = getActiveLoader();
      if (loader?.channel !== "stable" || typeof loader.api.setAutoUpdateEnabled !== "function") {
        return { ok: false, message: "\u5F53\u524D Test Loader \u4E0D\u652F\u6301\u9759\u9ED8\u81EA\u52A8\u5B89\u88C5\u3002" };
      }
      try {
        const requested = Boolean(enabled);
        const result = loader.api.setAutoUpdateEnabled(requested);
        const succeeded = result === void 0 || result === requested;
        notify();
        return {
          ok: succeeded,
          enabled: requested,
          message: requested ? "\u5DF2\u5F00\u542F Stable \u81EA\u52A8\u5B89\u88C5\u66F4\u65B0\u3002" : "\u5DF2\u5173\u95ED\u81EA\u52A8\u5B89\u88C5\uFF1B\u4ECD\u53EF\u624B\u52A8\u68C0\u67E5\u548C\u5B89\u88C5\u3002"
        };
      } catch (error) {
        notify();
        return { ok: false, message: "\u81EA\u52A8\u66F4\u65B0\u8BBE\u7F6E\u5931\u8D25\uFF1A" + safeStatusText(error?.message || error, 220) };
      }
    }
    async function getUpdateHistory() {
      if (destroyed) return [];
      const channel = getActiveLoader()?.channel;
      if (!channel) return [];
      const fetcher = options.fetcher || hostWindow2?.fetch?.bind(hostWindow2);
      const signal = typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(12e3) : void 0;
      const entries = await readUpdateHistory(channel, fetcher, signal);
      if (destroyed || getActiveLoader()?.channel !== channel) return [];
      return entries;
    }
    function onLoaderStateChange() {
      notify();
    }
    try {
      hostWindow2?.addEventListener?.(LOADER_STATE_EVENT, onLoaderStateChange);
    } catch {
    }
    try {
      hostWindow2?.addEventListener?.(BOOTSTRAP_STATE_EVENT, onLoaderStateChange);
    } catch {
    }
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      testCandidate = null;
      lastCoreCheckAt = null;
      try {
        hostWindow2?.removeEventListener?.(LOADER_STATE_EVENT, onLoaderStateChange);
      } catch {
      }
      try {
        hostWindow2?.removeEventListener?.(BOOTSTRAP_STATE_EVENT, onLoaderStateChange);
      } catch {
      }
      return true;
    }
    return Object.freeze({
      getStatus,
      getUpdateHistory,
      checkCoreUpdate,
      installCoreUpdate,
      adoptCurrent,
      checkLoaderUpdate,
      installLoaderUpdate,
      rollback,
      setAutoUpdateEnabled,
      destroy
    });
  }

  // runtime/core/index.js
  var ID_PATTERN3 = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
  var VERSION_PATTERN3 = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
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
    const performanceSampler = options.performanceSampler || null;
    const startupTrace = options.startupTrace || null;
    const measurePerformance = (label, callback) => performanceSampler?.measure ? performanceSampler.measure(label, callback) : callback();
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
      if (!VERSION_PATTERN3.test(version2)) throw makeError("\u529F\u80FD\u5305\u7248\u672C\u53F7\u65E0\u6548\uFF1A" + id + "@" + version2);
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
      const moduleId = record.definition.id;
      const performance = Object.freeze({
        measure(label, callback) {
          if (typeof callback !== "function") throw makeError("performance.measure \u9700\u8981\u51FD\u6570\u3002");
          const safeLabel2 = /^[a-z0-9_.:-]{1,80}$/i.test(String(label || "")) ? String(label) : "operation";
          return measurePerformance("module." + moduleId + "." + safeLabel2, callback);
        },
        wrapObserver(label, callback) {
          if (typeof callback !== "function") throw makeError("performance.wrapObserver \u9700\u8981\u51FD\u6570\u3002");
          const safeLabel2 = /^[a-z0-9_.:-]{1,80}$/i.test(String(label || "")) ? String(label) : "observer";
          const wrapped = performanceSampler?.wrapObserver?.("module." + moduleId + "." + safeLabel2, callback);
          return typeof wrapped === "function" ? wrapped : callback;
        },
        wrapCallback(label, callback) {
          if (typeof callback !== "function") throw makeError("performance.wrapCallback \u9700\u8981\u51FD\u6570\u3002");
          const safeLabel2 = /^[a-z0-9_.:-]{1,80}$/i.test(String(label || "")) ? String(label) : "callback";
          const wrapped = performanceSampler?.wrapCallback?.("module." + moduleId + "." + safeLabel2, callback);
          return typeof wrapped === "function" ? wrapped : callback;
        }
      });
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
        performance,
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
          await measurePerformance("core.module." + record.definition.id + ".dispose", () => disposer());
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
          result = await (startupTrace?.measure ? startupTrace.measure("runtime.package.init", () => measurePerformance(
            "core.module." + record.definition.id + ".init",
            () => record.definition.init(context)
          ), { packageId: record.definition.id, version: record.definition.version }) : measurePerformance("core.module." + record.definition.id + ".init", () => record.definition.init(context)));
          if (record.controller.signal.aborted || destroyed || record.generation !== generation) {
            if (typeof result === "function") record.disposers.push(result);
            else if (typeof result?.dispose === "function") record.disposers.push(() => result.dispose());
            record.api = null;
            notifyModuleAPI(record);
            await runDisposers(record);
            record.status = "registered";
            return false;
          }
          if (typeof result === "function") record.disposers.push(result);
          else if (typeof result?.dispose === "function") record.disposers.push(() => result.dispose());
          record.api = result?.api && (typeof result.api === "object" || typeof result.api === "function") ? result.api : null;
          record.status = "active";
          notifyModuleAPI(record);
          record.startedAt = now();
          record.stoppedAt = null;
          if (!activeOrder.includes(record.definition.id)) activeOrder.push(record.definition.id);
          return true;
        } catch (error) {
          try {
            record.controller.abort();
          } catch {
          }
          record.api = null;
          notifyModuleAPI(record);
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
        record.api = null;
        notifyModuleAPI(record);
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
          measurePerformance("core.event." + eventName + "." + listener.owner, () => listener.handler(payload, Object.freeze({ event: eventName })));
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
        api: null,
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
    function notifyModuleAPI(record) {
      try {
        options.onModuleAPIChange?.(record.definition.id, record.api);
      } catch (error) {
        report2(error, { type: "module-api-change", module: record.definition.id });
      }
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
  var STYLE_PROPERTIES2 = ["display", "pointer-events", "visibility"];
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
    for (const property of STYLE_PROPERTIES2) {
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
    for (const property of STYLE_PROPERTIES2) {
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
    const surfaceListeners = /* @__PURE__ */ new Set();
    function subscribe(listener) {
      if (typeof listener !== "function") throw new TypeError("Surface listener must be a function");
      assertAlive();
      surfaceListeners.add(listener);
      return () => surfaceListeners.delete(listener);
    }
    function notifySurfaceChange() {
      for (const listener of [...surfaceListeners]) {
        try {
          listener(getState());
        } catch {
        }
      }
    }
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
      if (activeLease && activeLease.ownerId !== key && !activeLease.preserve.has(key)) {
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
    function acquireExclusive(ownerId, options2 = {}) {
      assertAlive();
      const key = String(ownerId || "");
      if (options2 === null) options2 = {};
      if (typeof options2 !== "object" || Array.isArray(options2)) {
        throw new Error("[TLE Surface] acquireExclusive options \u5FC5\u987B\u662F\u5BF9\u8C61\u3002");
      }
      const preserveInput = options2.preserve === void 0 ? [] : options2.preserve;
      if (!Array.isArray(preserveInput)) {
        throw new Error("[TLE Surface] preserve \u5FC5\u987B\u662F surface ID \u6570\u7EC4\u3002");
      }
      const preserve = /* @__PURE__ */ new Set();
      for (const value of preserveInput) {
        const id = String(value || "");
        if (!SURFACE_ID.test(id)) throw new Error("[TLE Surface] \u65E0\u6548 preserve surface ID\uFF1A" + id);
        if (id !== key) preserve.add(id);
      }
      if (!surfaces.has(key)) throw new Error("[TLE Surface] \u672A\u6CE8\u518C\u72EC\u5360\u5DE5\u4F5C\u533A\uFF1A" + key);
      if (activeLease) {
        if (activeLease.ownerId === key) return activeLease.publicLease;
        throw new Error("[TLE Surface] \u5DF2\u6709\u72EC\u5360\u5DE5\u4F5C\u533A\u5360\u7528\u754C\u9762\uFF1A" + activeLease.ownerId);
      }
      const suspended = /* @__PURE__ */ new Map();
      const previousFocus = document.activeElement;
      const leaseState = { ownerId: key, suspended, preserve, released: false, publicLease: null, guards: [] };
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
        notifySurfaceChange();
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
          if (id === key || preserve.has(id)) continue;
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
        notifySurfaceChange();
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
      surfaceListeners.clear();
      destroyed = true;
      return true;
    }
    return Object.freeze({ register, acquireExclusive, getState, subscribe, destroy });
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
    function mountToBody(element) {
      assertAlive();
      if (!element || element.nodeType !== 1) throw new Error("[TLE UI Root] \u53EA\u80FD\u6302\u8F7D DOM Element\u3002");
      if (element.parentNode) throw new Error("[TLE UI Root] Body \u6302\u8F7D\u5143\u7D20\u5FC5\u987B\u5C1A\u672A\u6302\u8F7D\u3002");
      document.body.appendChild(element);
      let mounted = true;
      return () => {
        if (!mounted) return false;
        mounted = false;
        if (element.parentNode === document.body) document.body.removeChild(element);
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
    return Object.freeze({ root, getSlot, mount, mountToBody, createElement, destroy });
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
    const moduleApis = /* @__PURE__ */ new Map();
    const avatarEngine = createTLEHDAvatarEngine(options.scriptWindow || hostWindow2, hostWindow2, hostDocument2);
    moduleApis.set("avatar.hd", avatarEngine);
    let enginePanelUI = null;
    let runtime = null;
    const getModuleStatus = () => {
      const moduleStatus = runtime?.getStatus?.() || [];
      const avatarStatus = avatarEngine.getStatus?.() || {};
      return Object.freeze([
        ...moduleStatus,
        Object.freeze({
          id: "avatar.hd",
          name: "\u6843mini \u9AD8\u6E05\u5934\u50CF\u5F15\u64CE",
          version: avatarStatus.version || avatarEngine.version || "4.5.14",
          status: avatarStatus.active ? "active" : avatarStatus.owner === "TT-native" ? "native" : "inactive",
          enabled: true
        })
      ]);
    };
    const performanceSampler = options.performanceSampler || createTLEPerformanceSampler(hostWindow2, () => runtime?.version || options.version || null);
    const diagnostics = createEngineDiagnosticsService({
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      storage,
      performanceSampler,
      startupTrace: options.startupTrace || null,
      getCoreVersion: () => runtime?.version || options.version || null,
      getCoreStatus: getModuleStatus,
      onFloatingAction: () => enginePanelUI?.copyDiagnosticsReport?.()
    });
    const updateManagement = createUpdateManagementService({
      hostWindow: hostWindow2,
      getCoreVersion: () => runtime?.version || options.version || null,
      onChange: () => enginePanelUI?.refreshUpdateManagement?.()
    });
    const chatToolsUI = options.hostAdapter ? createChatToolsUI({
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      mountTarget: uiRoot.getSlot("overlay"),
      sessionPages: sessionPages.core,
      chatContextService: chatContext,
      getQuickUI: () => quickUI,
      hostAdapter: options.hostAdapter,
      surfaceRoot: uiRoot.root,
      getActiveSurfaceOwner: () => surfaces.getState().ownerId,
      closeOwnedSurfaces: () => {
        try {
          enginePanelUI?.close?.();
        } catch {
        }
        try {
          moduleApis.get("organizer")?.close?.();
        } catch {
        }
      },
      closeNavigationOverlay: () => {
        try {
          moduleApis.get("navigation")?.setOverlayOpen?.(false);
        } catch {
        }
      },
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
    const nativeFolds = createNativeFoldService({ hostWindow: hostWindow2, hostDocument: hostDocument2 });
    const optionalScripts = createOptionalScriptManager({ hostWindow: hostWindow2 });
    const hostCompatibility = createHostCompatibilityService({ hostWindow: hostWindow2, hostDocument: hostDocument2 });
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
    runtime = createCoreRuntime({
      coreVersion: options.version || "0.1.0",
      storage,
      services,
      performanceSampler,
      startupTrace: options.startupTrace || null,
      onError(error, details) {
        diagnostics.recordCoreError(error, details);
        try {
          options.onError?.(error, details);
        } catch {
        }
      },
      onModuleAPIChange(id, api) {
        if (api) moduleApis.set(id, api);
        else moduleApis.delete(id);
      },
      AbortController: options.AbortController || hostWindow2?.AbortController
    });
    const state = options.state && typeof options.state === "object" ? options.state : { destroyed: false };
    let closed = false;
    let corePauseState = "running";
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
    async function pauseCore() {
      if (closed || state.destroyed) return false;
      if (corePauseState === "paused") return true;
      corePauseState = "pausing";
      try {
        await runtime.stopAll();
        corePauseState = "paused";
        return true;
      } catch (error) {
        corePauseState = "partial";
        reportError(error, { type: "core-pause" });
        return false;
      }
    }
    async function resumeCore() {
      if (closed || state.destroyed) return false;
      if (corePauseState === "running") return true;
      corePauseState = "resuming";
      try {
        const results = await runtime.startAll();
        const failures = results.filter((item) => item.status === "rejected");
        for (const failure of failures) {
          reportError(new Error("Core \u529F\u80FD\u5305\u6062\u590D\u5931\u8D25\uFF1A" + failure.id + (failure.error ? " \xB7 " + failure.error : "")), {
            type: "core-resume",
            module: failure.id
          });
        }
        corePauseState = failures.length ? "partial" : "running";
        return failures.length === 0;
      } catch (error) {
        corePauseState = "partial";
        reportError(error, { type: "core-resume" });
        return false;
      }
    }
    function getCoreState() {
      return Object.freeze({
        state: corePauseState,
        paused: corePauseState === "paused",
        destroyed: closed || state.destroyed === true
      });
    }
    enginePanelUI = createEnginePanelUI({
      hostWindow: hostWindow2,
      hostDocument: hostDocument2,
      uiRoot,
      surfaces,
      router: uiRouter,
      navigation: uiNavigation,
      getCoreVersion: () => runtime.version,
      getApiVersion: () => runtime.apiVersion,
      getModuleStatus,
      getModuleAPI: (id) => moduleApis.get(String(id || "")) || null,
      chatTools: chatToolsUI,
      quickUI,
      nativeFolds,
      optionalScripts,
      hostCompatibility,
      diagnostics,
      performanceSampler,
      updateManagement,
      pauseCore,
      resumeCore,
      getCoreState,
      emergencyRestore: () => destroy(),
      updatePackages: () => updatePackages(),
      setPackageEnabled
    });
    function activate() {
      if (closed || state.destroyed) throw new Error("[TLE Core] \u5DF2\u9500\u6BC1\u7684 Core \u4E0D\u80FD\u6FC0\u6D3B\u3002");
      nativeFolds.start();
      hostCompatibility.start();
      diagnostics.start();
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
        updateManagement.destroy();
      } catch {
      }
      try {
        avatarEngine.stop?.();
      } catch {
      }
      moduleApis.delete("avatar.hd");
      try {
        enginePanelUI.destroy();
      } catch {
      }
      try {
        nativeFolds.destroy();
      } catch {
      }
      try {
        optionalScripts.destroy();
      } catch {
      }
      try {
        hostCompatibility.destroy();
      } catch {
      }
      try {
        diagnostics.destroy();
      } catch {
      }
      try {
        await runtime.destroy();
      } finally {
        try {
          await updater?.destroy?.();
        } catch {
        }
        try {
          performanceSampler.destroy();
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
      diagnostics,
      performanceSampler,
      updateManagement,
      pauseCore,
      resumeCore,
      getCoreState,
      activate,
      register: runtime.register,
      replace: runtime.replace,
      start: runtime.start,
      stop: runtime.stop,
      startAll: runtime.startAll,
      stopAll: runtime.stopAll,
      emit: runtime.emit,
      getStatus: runtime.getStatus,
      getModuleAPI: (id) => moduleApis.get(String(id || "")) || null,
      setEnabledState: runtime.setEnabledState,
      setPackageUpdater,
      restorePackages,
      updatePackages,
      setPackageEnabled,
      destroy
    });
  }

  // runtime/core/host-adapter.js
  function resolveCoreHostContext(runtimeWindow2, injectedScriptWindow2 = null, injectedHostWindow2 = null) {
    const scriptWindow2 = injectedScriptWindow2 || runtimeWindow2;
    let parentWindow = null;
    let parentDocument = null;
    try {
      parentWindow = runtimeWindow2?.parent || null;
      parentDocument = parentWindow?.document || null;
    } catch {
    }
    const fallbackDocument = injectedHostWindow2?.document || parentDocument || runtimeWindow2?.document || scriptWindow2?.document || null;
    const defaultView = fallbackDocument?.defaultView || null;
    let canonicalWindow = null;
    try {
      const defaultDocument = defaultView?.document;
      const sameDocument = defaultDocument === fallbackDocument || Boolean(defaultDocument?.documentElement && fallbackDocument?.documentElement && (defaultDocument.documentElement === fallbackDocument.documentElement || defaultDocument.documentElement.isSameNode?.(fallbackDocument.documentElement) === true));
      if (sameDocument) canonicalWindow = defaultView;
    } catch {
    }
    const hostWindow2 = canonicalWindow || injectedHostWindow2 || parentWindow || runtimeWindow2 || scriptWindow2;
    const hostDocument2 = hostWindow2?.document || fallbackDocument;
    if (!hostWindow2 || !hostDocument2?.documentElement) {
      throw new Error("[TLE Core] \u65E0\u6CD5\u4ECE Loader \u63E1\u624B\u786E\u8BA4\u5BBF\u4E3B Window/Document\u3002");
    }
    return Object.freeze({ scriptWindow: scriptWindow2, hostWindow: hostWindow2, hostDocument: hostDocument2 });
  }
  var SUPPORTED_TT_ABI_VERSIONS = Object.freeze([1, 2]);
  function readTTHostKind(hostWindow2) {
    const candidates = [hostWindow2];
    try {
      candidates.push(hostWindow2?.parent);
    } catch {
    }
    try {
      candidates.push(hostWindow2?.top);
    } catch {
    }
    for (const candidate of new Set(candidates)) {
      try {
        const kind = candidate?.__TAURITAVERN_HOST__?.kind;
        if (kind === "desktop" || kind === "mobile") return kind;
      } catch {
      }
    }
    return "unknown";
  }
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
  function readChatIdentity(context) {
    const groupActive = context.groupId !== void 0 && context.groupId !== null && context.groupId !== "";
    const characterId = Number(context.characterId);
    const characterActive = context.characterId !== void 0 && context.characterId !== null && context.characterId !== "" && Number.isInteger(characterId) && characterId >= 0 && (Boolean(context.characters?.[characterId]) || Boolean(context.name2));
    const chat = Array.isArray(context.chat) ? context.chat : null;
    let currentChatId = context.chatId;
    try {
      if (typeof context.getCurrentChatId === "function") currentChatId = context.getCurrentChatId();
    } catch {
    }
    const hasActiveChat = Boolean(String(currentChatId ?? "").trim()) || (chat?.length ?? 0) > 0;
    if (!groupActive && !characterActive || !hasActiveChat) return null;
    const ownerType = groupActive ? "group" : "character";
    const ownerId = String(groupActive ? context.groupId : context.characterId);
    return Object.freeze({
      chatKey: ownerType + ":" + ownerId + ":" + (currentChatId ?? ""),
      ownerType,
      ownerId,
      currentChatId: currentChatId == null ? "" : String(currentChatId),
      lastMessageId: chat ? chat.length - 1 : -1
    });
  }
  function createAdapter(id, hostWindow2, hostDocument2, extra = {}) {
    const readyThemeControls = /* @__PURE__ */ new WeakSet();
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
      getGlobalVariables() {
        const runtimeWindow2 = typeof window === "object" ? window : null;
        const owner = [hostWindow2, hostWindow2.TavernHelper, runtimeWindow2, runtimeWindow2?.TavernHelper].find((candidate) => typeof candidate?.getVariables === "function");
        const reader = owner?.getVariables;
        if (typeof reader !== "function") {
          const error = new Error("[TLE Host Adapter " + id + "] Tavern Helper getVariables \u5168\u5C40\u53D8\u91CF\u8BFB\u53D6\u63A5\u53E3\u4E0D\u53EF\u7528\u3002");
          error.code = "TLE_HOST_CAPABILITY_UNSUPPORTED";
          error.capability = "variables:global-read";
          throw error;
        }
        const result = reader.call(owner, { type: "global" });
        if (!result || typeof result !== "object" || Array.isArray(result) || typeof result.then === "function") {
          throw new Error("[TLE Host Adapter " + id + "] getVariables \u672A\u8FD4\u56DE\u540C\u6B65\u5168\u5C40\u53D8\u91CF\u5BF9\u8C61\u3002");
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
          if (message?.is_system === true || message?.is_system === "true" || message?.is_system === 1) {
            hiddenMessageIds.push(index);
          }
        }
        return Object.freeze({
          ...identity,
          messageCount: chat.length,
          hiddenMessageIds: Object.freeze(hiddenMessageIds)
        });
      },
      getChatSnapshot() {
        const context = adapter.getContext();
        const identity = readChatIdentity(context);
        if (!identity || !Array.isArray(context.chat)) return null;
        const messages = context.chat.map((message) => {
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
        return Object.freeze({ ...identity, chat: Object.freeze(messages) });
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
          "/scripts/openai.js",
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
        const getSelect = () => {
          const select = hostDocument2.getElementById("themes");
          return select?.tagName === "SELECT" && select.isConnected ? select : null;
        };
        const connected = getSelect();
        if (connected) return action(connected);
        if (id !== "tt") return action(null);
        const panel = hostDocument2.getElementById("user-settings-block");
        const runtime = hostWindow2.__TAURITAVERN_PANEL_RUNTIME__;
        const slot = panel?.dataset?.ttRuntimeSlotId;
        if (!slot || typeof runtime?.setVisible !== "function" || typeof runtime?.reconcile !== "function") {
          return action(null);
        }
        const restoreVisible = panel.classList.contains("openDrawer");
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
      getActiveTheme(changedControl = null) {
        const context = adapter.getContext();
        const candidates = [
          hostWindow2.power_user?.theme,
          hostWindow2.powerUserSettings?.theme,
          context.powerUserSettings?.theme
        ];
        const active = candidates.find((value) => typeof value === "string" && value.trim());
        const saved = active?.trim() || "";
        const control = hostDocument2.getElementById("themes");
        if (control?.tagName === "SELECT") {
          const selected = control.value.trim();
          if (selected && (control === changedControl || selected === saved || control.selectedIndex > 0 || control.selectedOptions[0]?.defaultSelected)) {
            readyThemeControls.add(control);
          }
          if (selected && (!saved || readyThemeControls.has(control))) return selected;
        }
        if (saved || control) return saved;
        return adapter.withThemeControl((select) => String(select?.value || "").trim());
      },
      getPowerUserSettings() {
        const context = adapter.getContext();
        return context.powerUserSettings || hostWindow2.power_user || hostWindow2.powerUserSettings || null;
      },
      getThumbnailUrl(type, file, context = null) {
        try {
          if (!file) return "";
          if (id === "tt") {
            const assets = hostWindow2.__TAURITAVERN__?.assets;
            const helper2 = typeof assets?.thumbnailUrl === "function" ? assets.thumbnailUrl : hostWindow2.__TAURITAVERN_THUMBNAIL__;
            if (typeof helper2 !== "function") return "";
            const source = String(helper2.call(assets, type, file) || "").trim();
            if (!source) return "";
            const resolved = new URL(source, hostWindow2.location.href);
            const tauriHost = id === "tt" && hostWindow2.location?.protocol === "tauri:";
            const sameOrigin = tauriHost ? resolved.protocol === "tauri:" && resolved.host === hostWindow2.location.host && !resolved.username && !resolved.password : resolved.origin === hostWindow2.location.origin && ["http:", "https:"].includes(resolved.protocol);
            if (!sameOrigin) return "";
            return resolved.href;
          }
          const hostContext = context || adapter.getContext();
          const helper = hostContext?.getThumbnailUrl || hostWindow2.getThumbnailUrl;
          return typeof helper === "function" ? String(helper(type, file) || "") : "";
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
          themeControlAvailable: Boolean(
            hostDocument2.getElementById("themes")?.tagName === "SELECT" || id === "tt" && (() => {
              const panel = hostDocument2.getElementById("user-settings-block");
              const runtime = hostWindow2.__TAURITAVERN_PANEL_RUNTIME__;
              return Boolean(panel?.dataset?.ttRuntimeSlotId && typeof runtime?.setVisible === "function" && typeof runtime?.reconcile === "function");
            })()
          ),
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
    const initialRuntime = hostWindow2?.__TAURITAVERN__;
    if (!initialRuntime || typeof initialRuntime !== "object") {
      throw new Error("[TLE Host Adapter] TT \u539F\u751F\u8FD0\u884C\u65F6\u672A\u5C31\u7EEA\u3002");
    }
    const ready = initialRuntime.ready ?? hostWindow2.__TAURITAVERN_MAIN_READY__;
    if (!ready || typeof ready.then !== "function") {
      throw new Error("[TLE Host Adapter] TT \u4E3B\u5E94\u7528\u5C31\u7EEA\u4FE1\u53F7\u4E0D\u53EF\u7528\uFF1B\u505C\u6B62\u542F\u52A8\u3002");
    }
    await ready;
    const tt = hostWindow2.__TAURITAVERN__;
    if (!tt || typeof tt !== "object") {
      throw new Error("[TLE Host Adapter] TT \u539F\u751F\u8FD0\u884C\u65F6\u5728\u542F\u52A8\u671F\u95F4\u6D88\u5931\u3002");
    }
    if (!SUPPORTED_TT_ABI_VERSIONS.includes(tt.abiVersion)) {
      throw new Error("[TLE Host Adapter] \u672A\u9A8C\u8BC1\u7684 TT ABI\uFF1A" + String(tt.abiVersion) + "\uFF08\u5F53\u524D\u517C\u5BB9 ABI 1/2\uFF09\u3002");
    }
    const hostKind = readTTHostKind(hostWindow2);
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
  var REPOSITORY2 = "jerinmiss620-web/Tavern-Layout-Engine";
  var RAW = "https://raw.githubusercontent.com/" + REPOSITORY2 + "/main/";
  var TEST_RAW = "https://raw.githubusercontent.com/" + REPOSITORY2 + "/integration/phase-3.6.3-scroll-bottom-20261130/";
  var PACKAGE_MANIFEST_URLS = Object.freeze({
    stable: RAW + "runtime/packages/latest.json",
    test: TEST_RAW + "channels/test-runtime-packages.json"
  });
  function getPackageManifestRoutes(channel, manifestUrl = PACKAGE_MANIFEST_URLS[channel], cacheBuster = Date.now()) {
    if (!Object.hasOwn(PACKAGE_MANIFEST_URLS, channel) || typeof manifestUrl !== "string" || !manifestUrl) {
      throw new Error("Unsupported package manifest route: " + channel);
    }
    const token = "_tle=" + encodeURIComponent(String(cacheBuster));
    const appendToken = (url) => url + (url.includes("?") ? "&" : "?") + token;
    if (channel === "stable" && manifestUrl === PACKAGE_MANIFEST_URLS.stable) {
      const path = REPOSITORY2 + "@main/runtime/packages/latest.json";
      return Object.freeze([
        appendToken("https://cdn.jsdelivr.net/gh/" + path),
        appendToken("https://fastly.jsdelivr.net/gh/" + path),
        appendToken(manifestUrl)
      ]);
    }
    return Object.freeze([appendToken(manifestUrl)]);
  }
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
  var CACHE_READ_BATCH_SIZE = 16;
  var RESTORE_PRELOAD_CONCURRENCY = 3;
  var TEST_RESTORE_ACTIVATION_BUDGET_MS = 32;
  async function runBounded(items, concurrency, callback) {
    let cursor = 0;
    const workerCount = Math.min(items.length, Math.max(1, Math.floor(concurrency) || 1));
    const workers = Array.from({ length: workerCount }, async () => {
      while (true) {
        const index = cursor++;
        if (index >= items.length) return;
        await callback(items[index], index);
      }
    });
    const settled = await Promise.allSettled(workers);
    const failed = settled.find((result) => result.status === "rejected");
    if (failed) throw failed.reason;
  }
  var ID_PATTERN4 = /^[a-z][a-z0-9.-]{0,95}$/;
  var VERSION_PATTERN4 = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
  var PERMISSION_PATTERN2 = /^(?:settings:(?:read|write)|events:subscribe|service:[a-z][a-z0-9.-]{0,95})$/;
  function versionParts(value) {
    return String(value).split(/[+-]/, 1)[0].split(".").map(Number);
  }
  function compareVersions3(left, right) {
    const a = versionParts(left), b = versionParts(right);
    for (let index = 0; index < 3; index++) {
      const av = Number.isFinite(a[index]) ? a[index] : 0;
      const bv = Number.isFinite(b[index]) ? b[index] : 0;
      if (av !== bv) return av > bv ? 1 : -1;
    }
    return 0;
  }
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
    if (!input || typeof input !== "object" || Array.isArray(input) || input.schema_version !== 1 || input.project !== "Tavern Layout Engine" || input.api_version !== 3 || !VERSION_PATTERN4.test(String(input.version || "")) || !["stable", "test"].includes(input.channel) || !Array.isArray(input.packages) || input.packages.length > 64) {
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
      if (!VERSION_PATTERN4.test(version2)) throw new Error("Package version is invalid: " + id);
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
      revision: Number.isSafeInteger(input.revision) && input.revision >= 0 ? input.revision : 0,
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
    async function getModules(channel, items, measureRead) {
      const requests = Array.isArray(items) ? items : [];
      if (!requests.length) return [];
      const db = await open();
      return new Promise((resolve, reject) => {
        let transaction = null;
        let objectStore = null;
        try {
          transaction = db.transaction(STORE_MODULES, "readonly");
          objectStore = transaction.objectStore(STORE_MODULES);
        } catch (error) {
          try {
            transaction?.abort();
          } catch {
          }
          reject(error);
          return;
        }
        const transactionDone = new Promise((resolveTransaction, rejectTransaction) => {
          transaction.oncomplete = () => resolveTransaction(true);
          transaction.onerror = () => rejectTransaction(transaction.error || new Error("Package cache transaction failed."));
          transaction.onabort = () => rejectTransaction(transaction.error || new Error("Package cache transaction aborted."));
        });
        let reads;
        try {
          reads = requests.map((item) => {
            const read = () => new Promise((resolveRead, rejectRead) => {
              let request2;
              try {
                request2 = objectStore.get(makeKey(channel, item.id, item.version));
              } catch (error) {
                rejectRead(error);
                return;
              }
              request2.onsuccess = () => resolveRead(request2.result || null);
              request2.onerror = () => rejectRead(request2.error || new Error("Package cache request failed."));
            });
            return typeof measureRead === "function" ? measureRead(item, read) : read();
          });
        } catch (error) {
          try {
            transaction.abort();
          } catch {
          }
          reject(error);
          return;
        }
        const readsDone = Promise.all(reads);
        readsDone.catch(() => {
        });
        Promise.all([readsDone, transactionDone]).then(([records]) => resolve(records), reject);
      });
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
    return Object.freeze({ open, getModule, getModules, putModule, getState, putState, listStates, putManifest, close });
  }
  function createPackageUpdater(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    const channel = String(options.channel || "stable");
    if (!Object.hasOwn(PACKAGE_MANIFEST_URLS, channel)) throw new Error("Unsupported package update channel: " + channel);
    const manifestUrl = String(options.manifestUrl || PACKAGE_MANIFEST_URLS[channel]);
    const expectedManifestVersion = String(options.coreVersion || "").trim();
    const fetcher = options.fetcher || hostWindow2?.fetch?.bind(hostWindow2);
    const TextEncoderCtor = options.TextEncoder || hostWindow2?.TextEncoder || globalThis.TextEncoder;
    const setTimer = hostWindow2?.setTimeout?.bind(hostWindow2) || globalThis.setTimeout.bind(globalThis);
    const clearTimer = hostWindow2?.clearTimeout?.bind(hostWindow2) || globalThis.clearTimeout.bind(globalThis);
    const configuredManifestTimeout = Number(options.manifestTimeoutMs);
    const manifestTimeoutMs = Number.isFinite(configuredManifestTimeout) && configuredManifestTimeout > 0 ? Math.min(6e4, Math.max(1, Math.round(configuredManifestTimeout))) : 12e3;
    const cache = options.cache || createPackageCache(hostWindow2?.indexedDB);
    const executeOverride = typeof options.executeSource === "function" ? options.executeSource : null;
    const onVerifiedModuleSource = typeof options.onVerifiedModuleSource === "function" ? options.onVerifiedModuleSource : null;
    const startupTrace = options.startupTrace || null;
    function measureStartup(name, callback, metadata = {}) {
      return typeof startupTrace?.measure === "function" ? startupTrace.measure(name, callback, metadata) : callback();
    }
    function yieldToMainThread() {
      const scheduler = hostWindow2?.scheduler;
      if (typeof scheduler?.yield === "function") {
        try {
          const scheduled = scheduler.yield.call(scheduler);
          if (scheduled && typeof scheduled.then === "function") return scheduled;
        } catch {
        }
      }
      const MessageChannelCtor = hostWindow2?.MessageChannel || globalThis.MessageChannel;
      if (typeof MessageChannelCtor === "function") {
        let channel2 = null;
        try {
          channel2 = new MessageChannelCtor();
        } catch {
        }
        if (channel2?.port1 && channel2?.port2) {
          return new Promise((resolve) => {
            let settled = false;
            const cleanup = () => {
              try {
                channel2.port1.onmessage = null;
              } catch {
              }
              try {
                channel2.port1.close?.();
              } catch {
              }
              try {
                channel2.port2.close?.();
              } catch {
              }
            };
            const finish = () => {
              if (settled) return;
              settled = true;
              cleanup();
              resolve();
            };
            try {
              channel2.port1.onmessage = finish;
              channel2.port2.postMessage(0);
            } catch {
              if (!settled) {
                settled = true;
                cleanup();
                setTimer(resolve, 0);
              }
            }
          });
        }
        try {
          channel2?.port1?.close?.();
        } catch {
        }
        try {
          channel2?.port2?.close?.();
        } catch {
        }
      }
      return new Promise((resolve) => setTimer(resolve, 0));
    }
    const now = typeof options.now === "function" ? options.now : () => (/* @__PURE__ */ new Date()).toISOString();
    let destroyed = false;
    let updatePromise = null;
    let remotePromise = null;
    let remoteController = null;
    function assertAlive() {
      if (destroyed) throw new Error("[TLE Package Updater] Updater \u5DF2\u9500\u6BC1\u3002");
    }
    function assertSignal4(signal) {
      if (signal?.aborted || destroyed) {
        const error = new Error("Package update \u5DF2\u53D6\u6D88\u3002");
        error.name = "AbortError";
        throw error;
      }
    }
    function sha256Fallback2(bytes) {
      const K = [
        1116352408,
        1899447441,
        3049323471,
        3921009573,
        961987163,
        1508970993,
        2453635748,
        2870763221,
        3624381080,
        310598401,
        607225278,
        1426881987,
        1925078388,
        2162078206,
        2614888103,
        3248222580,
        3835390401,
        4022224774,
        264347078,
        604807628,
        770255983,
        1249150122,
        1555081692,
        1996064986,
        2554220882,
        2821834349,
        2952996808,
        3210313671,
        3336571891,
        3584528711,
        113926993,
        338241895,
        666307205,
        773529912,
        1294757372,
        1396182291,
        1695183700,
        1986661051,
        2177026350,
        2456956037,
        2730485921,
        2820302411,
        3259730800,
        3345764771,
        3516065817,
        3600352804,
        4094571909,
        275423344,
        430227734,
        506948616,
        659060556,
        883997877,
        958139571,
        1322822218,
        1537002063,
        1747873779,
        1955562222,
        2024104815,
        2227730452,
        2361852424,
        2428436474,
        2756734187,
        3204031479,
        3329325298
      ];
      const H = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225];
      const bitLength = bytes.length * 8;
      const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
      const data = new Uint8Array(paddedLength);
      data.set(bytes);
      data[bytes.length] = 128;
      for (let i = 0; i < 8; i++) data[paddedLength - 1 - i] = Math.floor(bitLength / 2 ** (8 * i)) & 255;
      const w = new Uint32Array(64);
      const rotr = (x, n) => x >>> n | x << 32 - n;
      for (let offset = 0; offset < paddedLength; offset += 64) {
        for (let i = 0; i < 16; i++) {
          const j = offset + i * 4;
          w[i] = (data[j] << 24 | data[j + 1] << 16 | data[j + 2] << 8 | data[j + 3]) >>> 0;
        }
        for (let i = 16; i < 64; i++) {
          const x = w[i - 15];
          const y = w[i - 2];
          const s0 = rotr(x, 7) ^ rotr(x, 18) ^ x >>> 3;
          const s1 = rotr(y, 17) ^ rotr(y, 19) ^ y >>> 10;
          w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
        }
        let [a, b, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
          const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
          const ch = e & f ^ ~e & g;
          const t1 = h + S1 + ch + K[i] + w[i] >>> 0;
          const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
          const maj = a & b ^ a & c ^ b & c;
          const t2 = S0 + maj >>> 0;
          h = g;
          g = f;
          f = e;
          e = d + t1 >>> 0;
          d = c;
          c = b;
          b = a;
          a = t1 + t2 >>> 0;
        }
        H[0] = H[0] + a >>> 0;
        H[1] = H[1] + b >>> 0;
        H[2] = H[2] + c >>> 0;
        H[3] = H[3] + d >>> 0;
        H[4] = H[4] + e >>> 0;
        H[5] = H[5] + f >>> 0;
        H[6] = H[6] + g >>> 0;
        H[7] = H[7] + h >>> 0;
      }
      return H.map((value) => value.toString(16).padStart(8, "0")).join("");
    }
    async function hashSource(source) {
      if (typeof TextEncoderCtor !== "function") {
        throw new Error("\u5F53\u524D\u5BBF\u4E3B\u7F3A\u5C11 UTF-8 \u7F16\u7801\u80FD\u529B\uFF0C\u65E0\u6CD5\u9A8C\u8BC1 Package SHA-256\u3002");
      }
      const bytes = new TextEncoderCtor().encode(source);
      const subtle = hostWindow2?.crypto?.subtle;
      if (typeof subtle?.digest === "function") {
        try {
          const digest = await subtle.digest("SHA-256", bytes);
          const sha2562 = [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
          return { bytes, sha256: sha2562 };
        } catch {
        }
      }
      return { bytes, sha256: sha256Fallback2(bytes) };
    }
    async function fetchSource(record, signal) {
      if (typeof fetcher !== "function") throw new Error("Package \u6E90\u7801\u4E0B\u8F7D\u63A5\u53E3\u4E0D\u53EF\u7528\u3002");
      let lastError = null;
      const routes = sourceRoutes(record.source_url);
      const routeNames = ["jsdelivr", "fastly", "raw"];
      for (let index = 0; index < routes.length; index++) {
        const url = routes[index];
        const route = routeNames[index] || "raw";
        assertSignal4(signal);
        const metadata = { packageId: record.id, version: record.version, source: "network", route };
        try {
          const response = await measureStartup("runtime.package.source-fetch", () => fetcher(url, { cache: "no-cache", signal }), metadata);
          if (!response?.ok) throw new Error("HTTP " + (response?.status ?? "unknown"));
          const source = await measureStartup("runtime.package.source-read", () => response.text(), metadata);
          const verified = await measureStartup("runtime.package.source-verify", () => hashSource(source), metadata);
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
    function integrityFor(sha2562) {
      return "sha256-" + hexToBase64(sha2562, hostWindow2);
    }
    async function appendScript(url, integrity, signal, phase, metadata = {}) {
      if (!hostDocument2?.createElement || !hostDocument2.head) throw new Error("\u5BBF\u4E3B document.head \u4E0D\u53EF\u7528\u3002");
      const script = measureStartup("runtime.package." + phase + ".script-element-create", () => {
        const element = hostDocument2.createElement("script");
        element.async = true;
        element.src = url;
        element.crossOrigin = "anonymous";
        if (integrity) element.integrity = integrity;
        return element;
      }, metadata);
      await measureStartup("runtime.package." + phase + ".script-append-wait", async () => {
        let finish = null;
        const loadPromise = new Promise((resolve, reject) => {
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
          finish = (error) => {
            if (settled) return;
            settled = true;
            cleanup();
            if (error) reject(error);
            else resolve(true);
          };
          const onAbort = () => finish(Object.assign(new Error("Package script load aborted."), { name: "AbortError" }));
          script.onload = () => finish(null);
          script.onerror = () => finish(new Error("Package script load failed: " + url));
          signal?.addEventListener?.("abort", onAbort, { once: true });
        });
        if (signal?.aborted) {
          finish?.(Object.assign(new Error("Package script load aborted."), { name: "AbortError" }));
        } else {
          try {
            measureStartup("runtime.package." + phase + ".script-append", () => hostDocument2.head.appendChild(script), metadata);
          } catch (error) {
            finish?.(error);
          }
        }
        await measureStartup("runtime.package." + phase + ".script-load-wait", () => loadPromise, metadata);
      }, metadata);
    }
    async function executeBlobSource(record, source, signal, phase, metadata) {
      if (typeof hostWindow2?.Blob !== "function" || typeof hostWindow2?.URL?.createObjectURL !== "function") {
        throw new Error("Blob script fallback is unavailable.");
      }
      const url = measureStartup(
        "runtime.package." + phase + ".blob-create",
        () => hostWindow2.URL.createObjectURL(new hostWindow2.Blob([source], { type: "text/javascript" })),
        metadata
      );
      try {
        await appendScript(url, null, signal, phase, metadata);
        const module = measureStartup("runtime.package." + phase + ".module-resolve", () => {
          const resolved = resolveGlobal(record.global_name);
          if (resolved?.definition?.id === record.id && resolved.definition.version === record.version) return resolved;
          throw new Error("Verified cached Package did not expose its definition.");
        }, metadata);
        try {
          onVerifiedModuleSource?.(url, record.id, record.version);
        } catch {
        }
        return module;
      } finally {
        try {
          measureStartup("runtime.package." + phase + ".blob-revoke", () => hostWindow2.URL.revokeObjectURL(url), metadata);
        } catch {
        }
      }
    }
    async function executeNetworkSource(record, signal, phase = "update", initialError = null) {
      const integrity = integrityFor(record.sha256);
      const routeNames = ["jsdelivr", "fastly", "raw"];
      let lastError = initialError;
      const routes = sourceRoutes(record.source_url);
      for (let index = 0; index < routes.length; index++) {
        const url = routes[index];
        const route = routeNames[index] || "raw";
        assertSignal4(signal);
        try {
          return await measureStartup("runtime.package." + phase + ".script-load", async () => {
            await appendScript(url, integrity, signal, phase, { packageId: record.id, version: record.version, source: "network", route });
            return measureStartup("runtime.package." + phase + ".module-resolve", () => {
              const module = resolveGlobal(record.global_name);
              if (module?.definition?.id === record.id && module.definition.version === record.version) return module;
              throw new Error("Package script loaded but its definition is missing or mismatched.");
            }, { packageId: record.id, version: record.version, source: "network", route });
          }, { packageId: record.id, version: record.version, source: "network", route });
        } catch (error) {
          if (error?.name === "AbortError") throw error;
          lastError = error;
        }
      }
      throw new Error("Package script execution failed: " + record.id + " \xB7 " + safeString(lastError?.message || lastError));
    }
    async function executeSource(record, source, signal, phase = "update") {
      if (executeOverride) return executeOverride(record, source);
      const metadata = { packageId: record.id, version: record.version, source: "memory", route: "blob" };
      try {
        return await measureStartup("runtime.package." + phase + ".script-load", () => executeBlobSource(record, source, signal, phase, metadata), metadata);
      } catch (error) {
        if (error?.name === "AbortError") throw error;
        return executeNetworkSource(record, signal, phase, error);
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
    async function applyRecord(core, record, source, enabled, signal, phase = "update", prepared = null) {
      const metadata = { packageId: record.id, version: record.version };
      const current = core.getStatus(record.id);
      const previousGlobal = prepared ? prepared.previousGlobal : resolveGlobal(record.global_name);
      const previousDefinition = prepared ? prepared.previousDefinition : previousGlobal?.definition || null;
      let coreMutationStarted = false;
      try {
        const module = prepared?.module || await executeSource(record, source, signal, phase);
        const definition = validateDefinition(record, module?.definition || definitionFromGlobal(record));
        if (current && !enabled && current.status === "active") {
          coreMutationStarted = true;
          await measureStartup("runtime.package." + phase + ".core-stop", () => core.stop(record.id), metadata);
        }
        if (current) {
          coreMutationStarted = true;
          await core.replace(record.id, definition);
        } else {
          coreMutationStarted = true;
          core.register(definition);
        }
        let status = core.getStatus(record.id);
        if (enabled && status?.status !== "active") {
          coreMutationStarted = true;
          await measureStartup("runtime.package." + phase + ".core-start", () => core.start(record.id), metadata);
        } else if (!enabled && status?.status === "active") {
          coreMutationStarted = true;
          await measureStartup("runtime.package." + phase + ".core-stop", () => core.stop(record.id), metadata);
        }
        coreMutationStarted = true;
        core.setEnabledState(record.id, enabled);
        status = core.getStatus(record.id);
        if (enabled && status?.status !== "active") throw new Error("Package \u672A\u8FDB\u5165 active \u72B6\u6001\uFF1A" + record.id);
        if (!enabled && status?.status === "active") throw new Error("Package \u5E94\u4FDD\u6301\u505C\u7528\u72B6\u6001\uFF1A" + record.id);
        return { status, previousVersion: current?.version || null };
      } catch (error) {
        if (coreMutationStarted) {
          if (current && previousDefinition) {
            try {
              await core.replace(record.id, previousDefinition);
            } catch {
            }
          } else {
            try {
              if (core.getStatus(record.id)) await core.stop(record.id);
              if (core.getStatus(record.id)) core.setEnabledState(record.id, false);
            } catch {
            }
          }
        }
        assignGlobal(record.global_name, previousGlobal);
        throw error;
      }
    }
    async function restore(core) {
      assertAlive();
      if (updatePromise || remotePromise) throw new Error("Package update \u6B63\u5728\u6267\u884C\uFF0C\u4E0D\u80FD\u5E76\u884C\u6062\u590D\u3002");
      await measureStartup("package.restore.cache-open", () => cache.open(), { source: "indexeddb" });
      const states = await measureStartup("package.restore.state-list", () => cache.listStates(channel), { source: "indexeddb" });
      const restored = [], rolledBack = [], failed = [];
      const activeCache = /* @__PURE__ */ new Map();
      if (typeof cache.getModules === "function") {
        const activeRequests = states.filter((state) => typeof state.activeVersion === "string").map((state) => ({ id: state.id, version: state.activeVersion }));
        for (let offset = 0; offset < activeRequests.length; offset += CACHE_READ_BATCH_SIZE) {
          const batch = activeRequests.slice(offset, offset + CACHE_READ_BATCH_SIZE);
          try {
            const records = await measureStartup(
              "package.restore.cache-batch-read",
              () => cache.getModules(channel, batch, (item, read) => measureStartup(
                "runtime.package.restore.cache-read",
                read,
                { packageId: item.id, version: item.version, source: "indexeddb" }
              )),
              { source: "indexeddb" }
            );
            batch.forEach((item, index) => {
              activeCache.set(makeKey(channel, item.id, item.version), records[index] || null);
            });
          } catch {
            break;
          }
        }
      }
      const activePreparation = /* @__PURE__ */ new Map();
      const activePreloadCandidates = [];
      if (!executeOverride) {
        for (const state of states) {
          if (typeof state.activeVersion !== "string") continue;
          const cacheKey = makeKey(channel, state.id, state.activeVersion);
          if (!activeCache.has(cacheKey)) continue;
          const cached = activeCache.get(cacheKey);
          if (!cached) continue;
          const previousGlobal = resolveGlobal(cached.global_name);
          activePreloadCandidates.push({
            cacheKey,
            cached,
            previousGlobal,
            previousDefinition: previousGlobal?.definition || null
          });
        }
        await runBounded(activePreloadCandidates, RESTORE_PRELOAD_CONCURRENCY, async (item) => {
          const { cached, cacheKey, previousGlobal, previousDefinition } = item;
          const record = { ...cached, channel };
          const prepared = { previousGlobal, previousDefinition, module: null, verifyError: null, blobError: null };
          activePreparation.set(cacheKey, prepared);
          try {
            await measureStartup("runtime.package.restore.cache-verify", () => verifyCached(cached), {
              packageId: record.id,
              version: record.version,
              source: "lkg"
            });
          } catch (error) {
            prepared.verifyError = error;
            return;
          }
          try {
            prepared.module = await measureStartup(
              "runtime.package.restore.script-load",
              () => executeBlobSource(record, cached.source, null, "restore", {
                packageId: record.id,
                version: record.version,
                source: "memory",
                route: "blob"
              }),
              { packageId: record.id, version: record.version, source: "memory", route: "blob" }
            );
          } catch (error) {
            if (error?.name === "AbortError") throw error;
            prepared.blobError = error;
            assignGlobal(record.global_name, previousGlobal);
          }
        });
      }
      const activationClock = hostWindow2?.performance?.now?.bind(hostWindow2.performance) || Date.now;
      let activationSliceStart = activationClock();
      let completedActivation = false;
      for (const state of states) {
        const versions = [state.activeVersion, state.previousVersion].filter((value, index, all) => typeof value === "string" && all.indexOf(value) === index);
        if (!versions.length) continue;
        assertAlive();
        if (channel === "test" && completedActivation && activationClock() - activationSliceStart >= TEST_RESTORE_ACTIVATION_BUDGET_MS) {
          await measureStartup("package.restore.activation-yield", yieldToMainThread);
          assertAlive();
          activationSliceStart = activationClock();
        }
        let loaded = false;
        let lastError = null;
        for (const version2 of versions) {
          const metadata = { packageId: state.id, version: version2, source: "indexeddb" };
          const cacheKey = makeKey(channel, state.id, version2);
          const cached = version2 === state.activeVersion && activeCache.has(cacheKey) ? activeCache.get(cacheKey) : await measureStartup("runtime.package.restore.cache-read", () => cache.getModule(channel, state.id, version2), metadata);
          if (!cached) {
            lastError = new Error("Cached Package record missing.");
            continue;
          }
          try {
            const record = { ...cached, channel };
            const enabled = state.enabled !== false;
            let prepared = null;
            const active = version2 === state.activeVersion ? activePreparation.get(cacheKey) : null;
            if (active) {
              if (active.verifyError) throw active.verifyError;
              let module = active.module;
              if (!module) {
                try {
                  module = await executeNetworkSource(record, null, "restore", active.blobError);
                } catch (error) {
                  assignGlobal(record.global_name, active.previousGlobal);
                  throw error;
                }
              }
              prepared = {
                module,
                previousGlobal: active.previousGlobal,
                previousDefinition: active.previousDefinition
              };
            } else {
              await measureStartup("runtime.package.restore.cache-verify", () => verifyCached(cached), {
                packageId: state.id,
                version: version2,
                source: "lkg"
              });
            }
            await applyRecord(core, record, cached.source, enabled, null, "restore", prepared);
            if (version2 !== state.activeVersion) {
              await measureStartup("runtime.package.restore.state-write", () => cache.putState({
                ...state,
                activeVersion: version2,
                previousVersion: state.activeVersion,
                failedVersion: state.activeVersion,
                updatedAt: now()
              }), { packageId: state.id, version: version2, source: "indexeddb" });
              rolledBack.push({ id: state.id, from: state.activeVersion, to: version2 });
            } else restored.push({ id: state.id, version: version2 });
            loaded = true;
            break;
          } catch (error) {
            lastError = error;
          }
        }
        if (!loaded) failed.push({ id: state.id, error: safeString(lastError?.message || lastError) });
        completedActivation = true;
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
        await measureStartup("package.update.cache-open", () => cache.open(), { source: "indexeddb" });
        const updated = [], unchanged = [], disabled = [], failed = [];
        for (const record of manifest.packages) {
          assertSignal4(signal);
          const metadata = { packageId: record.id, version: record.version, source: "indexeddb" };
          const state = await measureStartup("runtime.package.update.state-read", () => cache.getState(channel, record.id), metadata);
          const current = core.getStatus(record.id);
          const enabled = state?.enabled ?? record.enabled_by_default;
          const installedVersion = current?.version || state?.activeVersion;
          if (internalOptions.fromRemote === true && installedVersion && compareVersions3(record.version, installedVersion) < 0) {
            unchanged.push({ id: record.id, version: installedVersion, enabled });
            continue;
          }
          if (current?.version === record.version) {
            try {
              if (enabled && current.status !== "active") await core.start(record.id);
              else if (!enabled && current.status === "active") await core.stop(record.id);
              core.setEnabledState(record.id, enabled);
              let saved = await measureStartup("runtime.package.update.cache-read", () => cache.getModule(channel, record.id, record.version), metadata);
              if (saved) {
                try {
                  await measureStartup("runtime.package.update.cache-verify", () => verifyCached(saved), { ...metadata, source: "lkg" });
                } catch {
                  saved = null;
                }
              }
              if (!saved) {
                const source = await fetchSource(record, signal);
                await measureStartup("runtime.package.update.module-cache-write", async () => cache.putModule(await cachedRecord({ ...record, channel, source })), metadata);
              }
              await measureStartup("runtime.package.update.state-write", () => cache.putState({
                key: makeKey(channel, record.id, "state"),
                channel,
                id: record.id,
                activeVersion: record.version,
                previousVersion: state?.previousVersion || null,
                enabled,
                updatedAt: state?.updatedAt || now()
              }), metadata);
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
            const source = await fetchSource(record, signal);
            await measureStartup("runtime.package.update.module-cache-write", async () => cache.putModule(await cachedRecord({ ...record, channel, source })), metadata);
            const result = await applyRecord(core, record, source, enabled, signal, "update");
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
              await measureStartup("runtime.package.update.state-write", () => cache.putState(nextState), metadata);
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
        await measureStartup("package.update.manifest-write", () => cache.putManifest({
          key: manifestKey(channel),
          channel,
          version: manifest.version,
          revision: manifest.revision,
          packageIds: manifest.packages.map((item) => item.id),
          updatedAt: now()
        }), { source: "indexeddb" });
        const manifestIds = new Set(manifest.packages.map((item) => item.id));
        const unlistedInstalled = core.getStatus().filter((item) => !manifestIds.has(item.id)).map((item) => item.id);
        return Object.freeze({
          channel,
          manifestVersion: manifest.version,
          manifestRevision: manifest.revision,
          manifestRoute: internalOptions.route || null,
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
      const routes = getPackageManifestRoutes(channel, manifestUrl);
      const controller = typeof AbortControllerCtor === "function" ? new AbortControllerCtor() : null;
      remoteController = controller;
      const signal = controller?.signal || null;
      const task = (async () => {
        const candidates = await Promise.allSettled(routes.map(async (url) => {
          const route = url.includes("fastly.jsdelivr.net") ? "fastly" : url.includes("cdn.jsdelivr.net") ? "jsdelivr" : "raw";
          const local = typeof AbortControllerCtor === "function" ? new AbortControllerCtor() : null;
          const localSignal = local?.signal || signal;
          let timer;
          let rejectAbort;
          const abort = () => {
            local?.abort();
            rejectAbort?.(Object.assign(new Error("Package update \u5DF2\u53D6\u6D88\u3002"), { name: "AbortError" }));
          };
          const cancelled = new Promise((_, reject) => {
            rejectAbort = reject;
          });
          signal?.addEventListener("abort", abort, { once: true });
          const metadata = { source: "network", route };
          const request = (async () => {
            const response = await measureStartup(
              "package.update.manifest-fetch",
              () => fetcher(url, { method: "GET", cache: "no-store", credentials: "omit", redirect: "follow", signal: localSignal }),
              metadata
            );
            if (!response?.ok) throw new Error("Package manifest HTTP " + (response?.status ?? "unknown"));
            const raw = await measureStartup("package.update.manifest-read", () => response.text(), metadata);
            const byteLength = typeof TextEncoderCtor === "function" ? new TextEncoderCtor().encode(raw).byteLength : raw.length;
            if (byteLength > 1024 * 1024) throw new Error("Package manifest exceeds the 1 MiB safety limit.");
            const manifest = await measureStartup("package.update.manifest-parse", () => validateManifest(JSON.parse(raw)), metadata);
            if (manifest.channel !== channel) throw new Error("Package manifest channel mismatch.");
            if (expectedManifestVersion && manifest.version !== expectedManifestVersion)
              throw new Error("Package manifest version mismatch: expected Core " + expectedManifestVersion + ", received " + manifest.version + ".");
            return { manifest, route };
          })();
          const timeout = new Promise((_, reject) => {
            timer = setTimer(() => {
              const error = new Error("Package manifest request timed out after " + manifestTimeoutMs + " ms (" + route + ").");
              error.name = "TimeoutError";
              reject(error);
              local?.abort();
            }, manifestTimeoutMs);
          });
          try {
            if (signal?.aborted) abort();
            return await Promise.race([request, timeout, cancelled]);
          } finally {
            clearTimer(timer);
            signal?.removeEventListener("abort", abort);
          }
        }));
        assertSignal4(signal);
        assertAlive();
        const valid = candidates.filter((result) => result.status === "fulfilled").map((result) => result.value);
        valid.sort((a, b) => b.manifest.revision - a.manifest.revision || Number(b.route === "raw") - Number(a.route === "raw"));
        if (!valid.length) {
          const errors = candidates.map((result) => result.reason);
          if (errors.length === 1) throw errors[0];
          throw new Error("Package manifest unavailable from all routes: " + errors.map((error) => safeString(error?.message || error, 360)).join("\uFF1B"));
        }
        const selected = valid[0];
        return update(core, selected.manifest, { fromRemote: true, signal, route: selected.route });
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
            await applyRecord(core, { ...cached, channel }, cached.source, false, null, "rollback");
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

  // runtime/core/startup-performance.js
  var ID_PATTERN5 = /^[a-z][a-z0-9.-]{0,63}$/;
  var VERSION_PATTERN5 = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
  function round(value) {
    return Math.round(Math.max(0, Number(value) || 0) * 10) / 10;
  }
  function readLoader(hostWindow2) {
    for (const key of ["__TLE_REMOTE_LOADER_TEST_V1__", "__TLE_REMOTE_LOADER_STABLE_V1__"]) {
      let api = null;
      try {
        api = hostWindow2?.[key] || null;
      } catch {
      }
      const diagnostics = api?.diagnostics || null;
      const startedAt = Date.parse(diagnostics?.startedAt || "");
      if (Number.isFinite(startedAt) && startedAt > 0) {
        return {
          version: VERSION_PATTERN5.test(String(api?.version || "")) ? String(api.version) : null,
          channel: key.includes("_TEST_") ? "test" : "stable",
          startedAt,
          ready: api?.ready || null
        };
      }
    }
    return null;
  }
  function cleanMetadata(input = {}) {
    const output = {};
    const packageId = String(input.packageId || "");
    const version2 = String(input.version || "");
    if (ID_PATTERN5.test(packageId)) output.packageId = packageId;
    if (VERSION_PATTERN5.test(version2)) output.version = version2;
    if (["indexeddb", "network", "lkg", "memory", "unknown"].includes(input.source)) output.source = input.source;
    if (["blob", "jsdelivr", "fastly", "raw"].includes(input.route)) output.route = input.route;
    if (Number.isSafeInteger(input.bytes) && input.bytes >= 0) output.bytes = input.bytes;
    if (["success", "failed", "skipped", "rollback"].includes(input.status)) output.status = input.status;
    return output;
  }
  function createStartupPerformanceTrace(hostWindow2, coreVersion = null) {
    const performance = hostWindow2?.performance || globalThis.performance || null;
    const now = () => {
      try {
        if (typeof performance?.now === "function") return Number(performance.now()) || 0;
      } catch {
      }
      return Date.now();
    };
    const wallStart = Date.now();
    const loader = readLoader(hostWindow2);
    const loaderElapsed = loader ? Math.max(0, wallStart - loader.startedAt) : 0;
    const startedAtPerformance = now() - loaderElapsed;
    const coreEntryAt = now();
    const stages = [];
    let coreReadyAt = null;
    let loaderCompleteAt = null;
    let loaderCompletionStatus = null;
    function record(name, durationMs, metadata = {}, explicitStartOffset = null) {
      if (stages.length >= 256) return false;
      const safeName = String(name || "").replace(/[^a-z0-9._-]/gi, "").slice(0, 96);
      if (!safeName) return false;
      const duration = round(durationMs);
      const startOffsetMs = explicitStartOffset == null ? round(Math.max(0, now() - startedAtPerformance - duration)) : round(explicitStartOffset);
      stages.push({ name: safeName, startOffsetMs, durationMs: duration, ...cleanMetadata(metadata) });
      return true;
    }
    function measure(name, callback, metadata = {}) {
      if (typeof callback !== "function") throw new TypeError("Startup measurement callback must be a function.");
      const started = now();
      const startOffset = Math.max(0, started - startedAtPerformance);
      const finish = (status) => record(name, now() - started, { ...metadata, status }, startOffset);
      let result;
      try {
        result = callback();
      } catch (error) {
        finish("failed");
        throw error;
      }
      if (result && typeof result.then === "function") {
        return result.then((value) => {
          finish("success");
          return value;
        }, (error) => {
          finish("failed");
          throw error;
        });
      }
      finish("success");
      return result;
    }
    function finishCoreReady() {
      if (coreReadyAt !== null) return false;
      coreReadyAt = now();
      record("core.ready", 0, { status: "success" }, coreReadyAt - startedAtPerformance);
      return true;
    }
    function finishLoaderReady(status = "success") {
      if (loaderCompleteAt !== null) return false;
      loaderCompleteAt = now();
      loaderCompletionStatus = status === "failed" ? "failed" : "success";
      record("loader.startup-complete", 0, { status: loaderCompletionStatus }, loaderCompleteAt - startedAtPerformance);
      return true;
    }
    if (loader?.ready && typeof loader.ready.then === "function") {
      Promise.resolve(loader.ready).then(
        () => finishLoaderReady("success"),
        () => finishLoaderReady("failed")
      );
    }
    record("loader.pre-core", loaderElapsed, { status: loader ? "success" : "skipped" }, 0);
    function snapshot() {
      const elapsedAtReportMs = round(now() - startedAtPerformance);
      const coreReadyMs = coreReadyAt === null ? null : round(coreReadyAt - startedAtPerformance);
      const loaderCompleteMs = loaderCompleteAt === null ? null : round(loaderCompleteAt - startedAtPerformance);
      const byPackage = /* @__PURE__ */ new Map();
      for (const stage of stages) {
        if (stage.name !== "runtime.package.init" || !stage.packageId) continue;
        const current = byPackage.get(stage.packageId) || {
          packageId: stage.packageId,
          version: stage.version || null,
          initMs: 0,
          initCount: 0,
          failedInits: 0
        };
        current.initMs += stage.durationMs;
        current.initCount += 1;
        if (stage.status === "failed") current.failedInits += 1;
        byPackage.set(stage.packageId, current);
      }
      const chronological = stages.map((item) => ({ ...item })).sort((a, b) => a.startOffsetMs - b.startOffsetMs);
      const slowestStages = stages.map((item) => ({ ...item })).sort((a, b) => b.durationMs - a.durationMs).slice(0, 24);
      const slowestPackages = [...byPackage.values()].map((item) => ({ ...item, initMs: round(item.initMs) })).sort((a, b) => b.initMs - a.initMs);
      return {
        schemaVersion: 1,
        coreVersion: VERSION_PATTERN5.test(String(coreVersion || "")) ? String(coreVersion) : null,
        loader: loader ? { channel: loader.channel, version: loader.version } : null,
        startSource: loader ? "loader.diagnostics.startedAt" : "core.entry.fallback",
        loaderToCoreEntryMs: round(coreEntryAt - startedAtPerformance),
        coreToReadyMs: coreReadyAt === null ? null : round(coreReadyAt - coreEntryAt),
        totalToCoreReadyMs: coreReadyMs,
        loaderStartupTotalMs: loaderCompleteMs,
        postCoreReadyLoaderMs: coreReadyAt !== null && loaderCompleteAt !== null ? round(loaderCompleteAt - coreReadyAt) : null,
        loaderCompletionStatus,
        elapsedAtReportMs,
        stages: chronological,
        slowestStages,
        packages: slowestPackages,
        notes: [
          "\u8D77\u70B9\u6765\u81EA Loader diagnostics.startedAt\uFF1B\u4E0D\u5305\u542B\u9152\u9986\u52A9\u624B\u5728\u6267\u884C Loader \u524D\u7684\u811A\u672C\u8C03\u5EA6\u65F6\u95F4\u3002",
          "Core ready \u8868\u793A\u5FC5\u9700\u529F\u80FD\u5305\u5DF2 active \u4E14 Engine Hub UI Root \u5DF2\u6FC0\u6D3B\uFF1B\u7F13\u5B58\u6EE1\u8DB3\u542F\u52A8\u6761\u4EF6\u65F6\u4E0D\u7B49\u5F85\u8FDC\u7A0B\u66F4\u65B0\u3002",
          "\u7F13\u5B58\u53EF\u7528\u65F6\uFF0C\u8FDC\u7A0B\u529F\u80FD\u5305\u66F4\u65B0\u5728 Core Ready \u540E\u540E\u53F0\u6267\u884C\uFF0C\u5355\u72EC\u8BB0\u5F55\u4E3A core.packages.update.background\u3002",
          "Loader startup completion \u5355\u72EC\u8BB0\u5F55 Loader \u81EA\u8EAB\u7684\u6536\u5C3E\u9636\u6BB5\uFF0C\u4E0D\u4EE3\u8868\u540E\u53F0\u529F\u80FD\u5305\u66F4\u65B0\u5DF2\u7ECF\u7ED3\u675F\u3002",
          "\u7F51\u7EDC\u3001\u7F13\u5B58\u4E0E\u6A21\u5757 init \u5206\u9636\u6BB5\u7EDF\u8BA1\uFF1B\u672C\u62A5\u544A\u4E0D\u63A8\u65AD CPU \u65F6\u95F4\u3002",
          "\u70ED\u542F\u52A8\u65F6\u5F53\u524D\u7248\u672C\u7F13\u5B58\u8BFB\u53D6\u91C7\u7528\u6709\u754C IndexedDB \u53EA\u8BFB\u6279\u6B21\uFF1B\u5355\u5305 cache-read \u8BB0\u5F55\u8BF7\u6C42\u54CD\u5E94\uFF0Ccache-batch-read \u8BB0\u5F55\u6574\u6279\u4E8B\u52A1\u5B8C\u6210\u3002"
        ]
      };
    }
    return Object.freeze({ measure, record, finishCoreReady, finishLoaderReady, snapshot });
  }

  // runtime/core/startup.js
  var isOptionalGroupingPackage = (id) => id === "regex.grouping" || id === "preset.grouping";
  var TEST_STARTUP_SAMPLE_KEY = "tle.test.startupPerformanceSampleOnce";
  function consumeTestStartupSampleRequest(hostWindow2) {
    try {
      if (!hostWindow2?.__TLE_REMOTE_LOADER_TEST_V1__) return false;
      const storage = hostWindow2.localStorage;
      if (storage?.getItem(TEST_STARTUP_SAMPLE_KEY) !== "true") return false;
      try {
        storage.removeItem(TEST_STARTUP_SAMPLE_KEY);
      } catch {
        try {
          storage.setItem(TEST_STARTUP_SAMPLE_KEY, "false");
        } catch {
        }
      }
      return true;
    } catch {
      return false;
    }
  }
  function startTLECore(options = {}) {
    const hostWindow2 = options.hostWindow || null;
    const hostDocument2 = options.hostDocument || hostWindow2?.document || null;
    const globalKey = String(options.globalKey || "__TAVERN_LAYOUT_ENGINE_V02__");
    const version2 = String(options.version || "");
    const requiredPackageIds2 = Array.isArray(options.requiredPackageIds) ? [...new Set(options.requiredPackageIds.map((value) => String(value || "").trim()).filter(Boolean))] : [];
    const AbortControllerCtor = options.AbortController || hostWindow2?.AbortController || globalThis.AbortController;
    if (!hostWindow2 || !hostDocument2 || !version2 || !requiredPackageIds2.length || typeof AbortControllerCtor !== "function" || typeof options.resolveHostAdapter !== "function" || typeof options.createCore !== "function" || typeof options.createPackageUpdater !== "function" || typeof options.resolvePackageFeed !== "function") throw new Error("[TLE Core v3] \u542F\u52A8\u53C2\u6570\u6216\u5BBF\u4E3B\u80FD\u529B\u4E0D\u5B8C\u6574\u3002");
    const startupTrace = options.startupTrace || createStartupPerformanceTrace(hostWindow2, version2);
    const controller = new AbortControllerCtor();
    const performanceSampler = options.performanceSampler || createTLEPerformanceSampler(hostWindow2, () => version2);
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
        try {
          await core.destroy();
        } finally {
          try {
            performanceSampler.destroy();
          } catch {
          }
        }
        return true;
      }
      try {
        performanceSampler.destroy();
      } catch {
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
    if (consumeTestStartupSampleRequest(hostWindow2)) {
      try {
        startupTrace.measure("core.startup-performance-sampler.start", () => performanceSampler.start());
      } catch {
      }
    }
    const startup = (async () => {
      try {
        assertActive();
        const hostAdapter = await startupTrace.measure("core.host-adapter.resolve", () => options.resolveHostAdapter(hostWindow2, hostDocument2));
        assertActive();
        const packageFeed = startupTrace.measure("core.package-feed.resolve", () => options.resolvePackageFeed(hostWindow2));
        const packageUpdater = startupTrace.measure("core.package-updater.create", () => options.createPackageUpdater({
          hostWindow: hostWindow2,
          hostDocument: hostDocument2,
          ...packageFeed,
          coreVersion: version2,
          startupTrace,
          onVerifiedModuleSource: (url, id, moduleVersion) => {
            performanceSampler.registerVerifiedModuleSource(url, id, moduleVersion);
          }
        }));
        if (previous && previous.state?.destroyed !== true) {
          if (typeof previous.destroy !== "function") throw new Error("[TLE Core v3] \u65E7 Core \u7F3A\u5C11 destroy()\uFF1B\u62D2\u7EDD\u5E76\u884C\u542F\u52A8\u4E24\u4E2A\u8FD0\u884C\u65F6\u3002");
          await startupTrace.measure("core.previous-runtime.destroy", () => previous.destroy());
          assertActive();
          if (previous.state && previous.state.destroyed !== true) {
            throw new Error("[TLE Core v3] \u65E7 Core \u672A\u786E\u8BA4\u9500\u6BC1\uFF1B\u62D2\u7EDD\u542F\u52A8\u7B2C\u4E8C\u4E2A\u8FD0\u884C\u65F6\u3002");
          }
        }
        const coreState = { destroyed: false, ready: false };
        core = startupTrace.measure("core.runtime.create", () => options.createCore({
          hostWindow: hostWindow2,
          hostDocument: hostDocument2,
          hostAdapter,
          scriptWindow: options.scriptWindow || hostWindow2,
          version: version2,
          rootId: "tle-v3-root-" + version2.replaceAll(".", "-"),
          staged: true,
          ready,
          state: coreState,
          performanceSampler,
          startupTrace
        }));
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
        let restoreResult = null;
        try {
          restoreResult = await startupTrace.measure("core.packages.restore", () => core.restorePackages());
        } catch (error) {
          restoreError = error;
        }
        assertActive();
        const checkUnavailable = () => startupTrace.measure("core.required-package-check", () => requiredPackageIds2.filter((id) => {
          if (isOptionalGroupingPackage(id)) return false;
          const status = core.getStatus(id);
          return !status || status.enabled !== false && status.status !== "active";
        }));
        let unavailable = checkUnavailable();
        let updateError = null;
        let updateResult = null;
        let updateWasRequiredForStartup = false;
        if (unavailable.length) {
          updateWasRequiredForStartup = true;
          try {
            updateResult = await startupTrace.measure("core.packages.update", () => core.updatePackages());
          } catch (error) {
            updateError = error;
          }
          assertActive();
          unavailable = checkUnavailable();
        }
        const navigation = core.getStatus("navigation");
        if (unavailable.length || navigation?.status !== "active") {
          const details = unavailable.length ? "\u672A\u5C31\u7EEA\u529F\u80FD\u5305\uFF1A" + unavailable.join(", ") : "\u4FA7\u8FB9\u5BFC\u822A\u672A\u8FDB\u5165 active \u72B6\u6001";
          const failures = [...restoreResult?.failed || [], ...updateResult?.failed || []];
          const failureGroups = /* @__PURE__ */ new Map();
          for (const item of failures) {
            const id = String(item?.id || "unknown-package");
            const reason = String(item?.error || item?.message || "\u672A\u77E5\u9519\u8BEF").slice(0, 180);
            if (!failureGroups.has(reason)) failureGroups.set(reason, /* @__PURE__ */ new Set());
            failureGroups.get(reason).add(id);
          }
          const packageFailureDetails = [...failureGroups].map(([reason, ids]) => [...ids].join(", ") + "\uFF1A" + reason).join("\uFF1B");
          const diagnostics = [
            restoreError ? "\u7F13\u5B58\u6062\u590D\u9519\u8BEF\uFF1A" + String(restoreError?.message || restoreError) : "",
            updateError ? "\u8FDC\u7A0B\u66F4\u65B0\u9519\u8BEF\uFF1A" + String(updateError?.message || updateError) : "",
            packageFailureDetails ? "\u529F\u80FD\u5305\u9519\u8BEF\uFF1A" + packageFailureDetails : ""
          ].filter(Boolean).join("\uFF1B");
          throw new Error("[TLE Core v3] \u5FC5\u9700\u529F\u80FD\u5305\u672A\u901A\u8FC7\u542F\u52A8\u68C0\u67E5\uFF1A" + details + (diagnostics ? "\uFF1B\u8BCA\u65AD\uFF1A" + diagnostics : ""));
        }
        const updateFailureDetail = (error, result) => error?.message || result?.failed?.map((item) => item.id + ": " + (item.error || item.message || "\u66F4\u65B0\u5931\u8D25")).join("\uFF1B") || "\u4F7F\u7528\u5DF2\u9A8C\u8BC1\u7684 LKG \u529F\u80FD\u5305\u7EE7\u7EED\u8FD0\u884C";
        const warnUpdateFailure = (error, result) => {
          if (core?.state?.destroyed || controller.signal.aborted) return;
          if (!error && !result?.failed?.length) return;
          try {
            options.onWarning?.("[TLE Core v3] \u8FDC\u7A0B\u66F4\u65B0\u672A\u5B8C\u5168\u6210\u529F\uFF0C\u5DF2\u9A8C\u8BC1\u7684\u529F\u80FD\u5305\u4ECD\u7136\u5065\u5EB7\uFF1A" + updateFailureDetail(error, result));
          } catch {
          }
        };
        const startupFailures = [...restoreResult?.failed || [], ...updateResult?.failed || []];
        if (restoreError || updateError || startupFailures.length) {
          warnUpdateFailure(updateError || restoreError, { failed: startupFailures });
        }
        startupTrace.measure("core.activate", () => core.activate());
        core.state.ready = true;
        startupTrace.finishCoreReady();
        settled = true;
        resolveReady(true);
        if (!updateWasRequiredForStartup) {
          try {
            const backgroundUpdate = startupTrace.measure(
              "core.packages.update.background",
              () => core.updatePackages()
            );
            Promise.resolve(backgroundUpdate).then(
              (result) => warnUpdateFailure(null, result),
              (error) => warnUpdateFailure(error, null)
            );
          } catch (error) {
            warnUpdateFailure(error, null);
          }
        }
        return exposedCore;
      } catch (error) {
        try {
          startupTrace.record("core.startup-failed", 0, { status: "failed" });
        } catch {
        }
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
        try {
          performanceSampler.destroy();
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
    return Object.freeze({ ready, startup, cancel: destroyPending, pendingApi, performance: startupTrace });
  }

  // runtime/core/entry.js
  var runtimeWindow = window;
  var injectedScriptWindow = typeof tleScriptWindow === "object" && tleScriptWindow ? tleScriptWindow : null;
  var injectedHostWindow = typeof tleHostWindow === "object" && tleHostWindow ? tleHostWindow : null;
  var { scriptWindow, hostWindow, hostDocument } = resolveCoreHostContext(runtimeWindow, injectedScriptWindow, injectedHostWindow);
  var version = "0.3.490";
  var requiredPackageIds = define_TLE_REQUIRED_PACKAGE_IDS_default;
  startTLECore({
    hostWindow,
    hostDocument,
    scriptWindow,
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
