import { normalizeEngineToggle } from './engine-package-settings.js';
import { bundleEvidence } from './package-evidence.js';
// Built only for the complete Stable distribution. The enclosing host script
// supplies an isolated TLEPackages namespace and the original helper iframe.
import { createTLECoreRuntime } from './index.js';
import { resolveHostAdapter } from './host-adapter.js';
import { createPackageCache, createPackageUpdater, validateManifest } from './package-updater.js';
import { openBundledStartupPreferenceCache, readBundledStartupPreferences } from './bundled-preferences.js';
import { scheduleOptionalPackageStarts } from './optional-package-start.js';
import { startTLECore, recordCoreStartupRegistration, recordCoreStartupError, isOptionalGroupingPackage } from './startup.js';

const hostWindow = tleHostWindow || document.defaultView || window;
const version = __TLE_CORE_VERSION__;
const ids = __TLE_REQUIRED_PACKAGE_IDS__;
const manifest = validateManifest(tleReleaseFeed);
if (manifest.version !== version || manifest.channel !== 'stable' ||
    JSON.stringify(manifest.packages.map(item => item.id)) !== JSON.stringify(ids)) {
  throw new Error('正式整包与 Core 必需功能包列表不一致');
}

// Preflight every export BEFORE startTLECore retires the previous runtime.
const definitions = manifest.packages.map(item => {
  const mod = item.global_name.split('.').slice(1).reduce((obj, key) => obj?.[key], TLEPackages);
  const def = mod?.definition;
  if (!def || typeof def.init !== 'function' || def.id !== item.id || def.version !== item.version ||
      def.name !== item.name || def.apiVersion !== 3 || def.settingsSchemaVersion !== item.settings_schema_version ||
      def.enabledByDefault !== item.enabled_by_default || !Array.isArray(def.permissions) ||
      JSON.stringify([...def.permissions].sort()) !== JSON.stringify([...item.permissions].sort()) ||
      'dependencies' in def || 'parentId' in def) throw new Error('功能包注册校验失败 · ' + item.id);
  normalizeEngineToggle(def.engineToggle);
  return def;
});

function createBundledUpdater(options) {
  // The LKG slot owns the complete set. Never expose candidate package pointers
  // to the previous Core. Only explicit user preferences cross bundle versions.
  const cache = createPackageCache(hostWindow.indexedDB);
  const cacheOpen = openBundledStartupPreferenceCache(cache, options.startupTrace);
  cacheOpen.catch(() => {});
  const preferenceChannel = 'stable-bundle';
  const preferences = {
    async getState(_, id) {
      const saved = await cache.getState(preferenceChannel, id) || await cache.getState('stable', id);
      return typeof saved?.enabled === 'boolean' ? { enabled: saved.enabled } : null;
    },
    putState(state) {
      return cache.putState({ ...state, channel: preferenceChannel, key: 'v3:' + preferenceChannel + ':' + state.id + ':state' });
    },
    close: cache.close,
  };
  const controls = createPackageUpdater({ ...options, cache: preferences });
  let installed = false;
  let deferredOptionalStarts = [];
  let optionalStartsScheduled = false;
  let cancelOptionalStarts = () => {};
  async function updateFromRemote(core) {
    if (installed) {
      // A package-only change uses a new signed revision of the same Core.
      const loader = hostWindow.__TLE_REMOTE_LOADER_STABLE_V1__;
      const next = await loader.checkRemote();
      if (!next) throw new Error(loader.getInfo().lastStatus?.message || '无法检查完整发行包');
      if (loader.getInfo().updateAvailable && !await loader.loadRemote()) throw new Error('未切换发行包');
      return { failed: [] };
    }
    const failed = [];
    const deferred = [];
    const measure = (name, callback) => options.startupTrace?.measure
      ? options.startupTrace.measure(name, callback, { source: 'indexeddb' }) : callback();
    // Open the preference database while the Core runtime is being constructed.
    // The separate cache-open stage records the full open latency; the batch-read
    // stage below now measures only the actual readonly preference transaction.
    try { await cacheOpen; } catch { /* The exact-key fallback below may retry the open. */ }
    const preferenceSnapshot = await readBundledStartupPreferences(cache, definitions, measure);
    for (const def of definitions) {
      const enabled = (preferenceSnapshot
        ? preferenceSnapshot.get(def.id)
        : (await measure('bundle.preferences.fallback-read', () => preferences.getState('stable', def.id)))?.enabled)
        ?? def.enabledByDefault;
      try {
        core.register(def);
        if (enabled && def.id === 'regex.grouping') {
          // Regex grouping imports several native Tavern modules and scans its
          // native panel. It is optional, so keep its ~500ms desktop init off
          // the Core Ready critical path and start it during browser idle time.
          core.setEnabledState(def.id, true);
          deferred.push(def);
          continue;
        }
        if (enabled) await core.start(def.id);
        core.setEnabledState(def.id, enabled);
        if (enabled && core.getStatus(def.id)?.status !== 'active') throw new Error('未进入 active 状态');
      } catch (error) {
        if (!isOptionalGroupingPackage(def.id)) throw new Error(def.id + ' v' + def.version + ' · ' + error.message);
        // A rejected optional feature does not retire the rest of the verified bundle.
        failed.push({ id: def.id, error: String(error?.message || error) });
      }
    }
    installed = true;
    deferredOptionalStarts = deferred;
    return { failed };
  }
  return {
    // Skip the mutable module cache. Startup's required-package path calls
    // updateFromRemote once and awaits the entire verified set before activation.
    restore: async () => {},
    updateFromRemote,
    startDeferredOptionalPackages: (core) => {
      if (!core?.state?.ready || core.state.destroyed) return false;
      if (optionalStartsScheduled || !deferredOptionalStarts.length) return false;
      cancelOptionalStarts = scheduleOptionalPackageStarts(hostWindow, core, deferredOptionalStarts, {
        signal: options.startupSignal,
        onWarning: options.onWarning,
      });
      deferredOptionalStarts = [];
      optionalStartsScheduled = true;
      return true;
    },
    update: async () => { throw new Error('请通过正式整包更新功能包'); },
    getPackageEvidence: modules => bundleEvidence(manifest, modules),
    setEnabled: controls.setEnabled,
    destroy: () => {
      cancelOptionalStarts();
      return controls.destroy();
    },
  };
}

const startupHandle = startTLECore({
  hostWindow, hostDocument: hostWindow.document, scriptWindow: tleScriptWindow, version,
  requiredPackageIds: ids, resolveHostAdapter, createCore: createTLECoreRuntime,
  createPackageUpdater: createBundledUpdater, resolvePackageFeed: () => ({ channel: 'stable' }),
  onError: error => {
    recordCoreStartupError(hostWindow, error);
    hostWindow.console?.error?.('[TLE Stable]', error);
  },
});
recordCoreStartupRegistration(hostWindow, startupHandle);
