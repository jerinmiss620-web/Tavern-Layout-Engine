import { normalizeEngineToggle } from './engine-package-settings.js';
import { createStorageMigrationRegistry } from './storage-migrations.js';
import { createStorageInventoryService } from './storage-inventory.js';
import { registerLegacySettingsMigrations } from './legacy-settings-migrations.js';
import { createUINavigationRegistry, createUIInfoRegistry } from './ui-registries.js';
import { createSessionPageRegistry } from './session-pages.js';
import { createChatContextService } from './chat-context.js';
import { createHostService } from './host-service.js';
import { createNativeNavigationService } from './native-navigation.js';
import { createResourceCatalogService } from './resource-catalog.js';
import { createQuickUIService } from './quick-ui.js';
import { createResourceManagementService } from './resource-management.js';
import { createChatVisibilityStore } from './chat-visibility-store.js';
import { createChatToolsUI } from './chat-tools.js';
import { createEnginePanelUI } from './engine-panel.js';
import { createNativeFoldService } from './native-folds.js';
import { createOptionalScriptManager } from './optional-script-manager.js';
import { createHostCompatibilityService } from './host-compatibility.js';
import { createTLEPerformanceSampler } from './performance-sampler.js';
import { createTLEHDAvatarEngine } from '../../development/avatar-engine/avatar-engine.js';
import { createEngineDiagnosticsService } from './engine-diagnostics.js';
import { createUpdateManagementService } from './update-management.js';
const ID_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const SERVICE_PATTERN = /^[a-z][a-z0-9.-]{0,95}$/;
const EVENT_PATTERN = /^(?:core|host):[a-z][a-z0-9:._-]{0,120}$/;
const PERMISSION_PATTERN = /^(?:settings:(?:read|write)|events:subscribe|service:[a-z][a-z0-9.-]{0,95})$/;

export function createCoreRuntime(options = {}) {
  const coreVersion = String(options.coreVersion || '0.1.0');
  const apiVersion = 3;
  const AbortControllerCtor = options.AbortController || globalThis.AbortController;
  const storage = options.storage || null;
  const onError = typeof options.onError === 'function' ? options.onError : () => {};
  const performanceSampler = options.performanceSampler || null;
  const startupTrace = options.startupTrace || null;
  const measurePerformance = (label, callback) => performanceSampler?.measure
    ? performanceSampler.measure(label, callback) : callback();
  const now = typeof options.now === 'function' ? options.now : () => new Date().toISOString();
  const modules = new Map();
  const listeners = new Map();
  const activeOrder = [];
  const serviceViews = new WeakMap();
  let destroyed = false;
  let listenerSequence = 0;

  if (typeof AbortControllerCtor !== 'function') throw new Error('[TLE Core v3] AbortController 不可用。');

  const services = Object.create(null);
  for (const [id, service] of Object.entries(options.services || {})) {
    if (!SERVICE_PATTERN.test(id)) throw new Error('[TLE Core v3] 无效 service ID：' + id);
    if (!service || typeof service !== 'object' || Array.isArray(service)) {
      throw new Error('[TLE Core v3] service 必须是对象：' + id);
    }
    services[id] = Object.isFrozen(service) ? service : Object.freeze(service);
  }
  Object.freeze(services);

  function makeError(message, cause) {
    const error = new Error('[TLE Core v3] ' + message);
    if (cause !== undefined) error.cause = cause;
    return error;
  }
  function report(error, details = {}) {
    try { onError(error instanceof Error ? error : new Error(String(error)), Object.freeze({ ...details })); } catch {}
  }
  function assertAlive() {
    if (destroyed) throw makeError('Runtime 已销毁。');
  }
  function requireRecord(id) {
    const record = modules.get(String(id));
    if (!record) throw makeError('未注册功能包：' + id);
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
      status: record.status === 'registered' && record.enabled === false ? 'inactive' : record.status,
      error: record.error,
      startedAt: record.startedAt,
      stoppedAt: record.stoppedAt,
    });
  }
  function validateDefinition(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw makeError('功能包定义必须是对象。');
    if (Object.prototype.hasOwnProperty.call(input, 'dependencies') ||
        Object.prototype.hasOwnProperty.call(input, 'parentId') ||
        Object.prototype.hasOwnProperty.call(input, 'parent_id')) {
      throw makeError('Core API v3 禁止功能包依赖、父子模块和隐式启动链。');
    }
    const id = String(input.id || '').trim();
    const name = String(input.name || id).trim();
    const version = String(input.version || '').trim();
    const permissions = input.permissions === undefined ? [] : input.permissions;
    const settingsSchemaVersion = input.settingsSchemaVersion === undefined ? 1 : Number(input.settingsSchemaVersion);
    if (!ID_PATTERN.test(id)) throw makeError('无效功能包 ID：' + id);
    if (!name || name.length > 100) throw makeError('功能包名称必须为 1–100 个字符：' + id);
    if (!VERSION_PATTERN.test(version)) throw makeError('功能包版本号无效：' + id + '@' + version);
    if (input.apiVersion !== apiVersion) throw makeError('功能包 ' + id + ' 必须使用 Core API v' + apiVersion + '。');
    if (!Array.isArray(permissions) || permissions.some(value => !PERMISSION_PATTERN.test(String(value)))) {
      throw makeError('功能包 ' + id + ' 声明了无效权限。');
    }
    if (new Set(permissions).size !== permissions.length) throw makeError('功能包 ' + id + ' 的权限不得重复。');
    if (!Number.isInteger(settingsSchemaVersion) || settingsSchemaVersion < 1) {
      throw makeError('功能包 ' + id + ' 的 settingsSchemaVersion 必须是正整数。');
    }
    if (typeof input.init !== 'function') throw makeError('功能包 ' + id + ' 缺少 init(context)。');
    return Object.freeze({
      id, name, version, settingsSchemaVersion,
      engineToggle: normalizeEngineToggle(input.engineToggle),
      enabledByDefault: input.enabledByDefault === true,
      permissions: Object.freeze([...permissions]),
      init: input.init,
    });
  }
  function requirePermission(record, permission) {
    if (!record.definition.permissions.includes(permission)) {
      throw makeError('功能包 ' + record.definition.id + ' 未声明权限：' + permission);
    }
  }
  function assertLease(record, generation) {
    if (destroyed || record.generation !== generation || !record.controller ||
        record.controller.signal.aborted ||
        (record.status !== 'starting' && record.status !== 'active')) {
      throw makeError('功能包 ' + record.definition.id + ' 的运行时引用已失效。');
    }
  }
  function createServiceView(record, serviceId, service) {
    const generation = record.generation;
    let cache = serviceViews.get(record);
    if (!cache) { cache = new Map(); serviceViews.set(record, cache); }
    const cacheKey = generation + ':' + serviceId;
    if (cache.has(cacheKey)) return cache.get(cacheKey);

    const binderDescriptor = Object.getOwnPropertyDescriptor(service, 'createModuleView');
    const binder = binderDescriptor && Object.prototype.hasOwnProperty.call(binderDescriptor, 'value')
      ? binderDescriptor.value
      : null;
    const source = typeof binder === 'function'
      ? binder.call(service, Object.freeze({
        id: record.definition.id,
        signal: record.controller.signal,
        apiVersion,
      }))
      : service;
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      throw makeError('Core service ' + serviceId + ' 未返回有效的模块服务视图。');
    }

    const view = Object.create(null);
    for (const key of Object.keys(source)) {
      const descriptor = Object.getOwnPropertyDescriptor(source, key);
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
        throw makeError('Core service 不允许访问器属性：' + serviceId + '.' + key);
      }
      const value = descriptor.value;
      Object.defineProperty(view, key, {
        enumerable: true,
        configurable: false,
        writable: false,
        value: typeof value === 'function'
          ? (...args) => {
            assertLease(record, generation);
            return value.apply(source, args);
          }
          : value,
      });
    }
    Object.freeze(view);
    cache.set(cacheKey, view);
    return view;
  }
  function createSettings(record) {
    const prefix = 'tle.v3.module.' + record.definition.id + '.settings.v' +
      record.definition.settingsSchemaVersion + '.';
    function fullKey(value) {
      const key = String(value || '');
      if (!/^[A-Za-z0-9._-]{1,128}$/.test(key)) throw makeError('无效设置键：' + key);
      return prefix + key;
    }
    return Object.freeze({
      get(key, fallback = null) {
        requirePermission(record, 'settings:read');
        if (!storage || typeof storage.getItem !== 'function') return fallback;
        let raw;
        try { raw = storage.getItem(fullKey(key)); }
        catch (error) { report(error, { type: 'settings-read', module: record.definition.id }); return fallback; }
        if (raw === null || raw === undefined) return fallback;
        try { return JSON.parse(raw); }
        catch (error) { report(error, { type: 'settings-parse', module: record.definition.id, key: String(key) }); return fallback; }
      },
      set(key, value) {
        requirePermission(record, 'settings:write');
        if (!storage || typeof storage.setItem !== 'function') throw makeError('持久化存储不可用。');
        let serialized;
        try { serialized = JSON.stringify(value); }
        catch (error) { throw makeError('设置无法序列化：' + key, error); }
        if (serialized === undefined) throw makeError('设置不能保存 undefined：' + key);
        storage.setItem(fullKey(key), serialized);
        return true;
      },
      remove(key) {
        requirePermission(record, 'settings:write');
        if (!storage || typeof storage.removeItem !== 'function') throw makeError('持久化存储不可用。');
        storage.removeItem(fullKey(key));
        return true;
      },
    });
  }
  function subscribe(record, name, handler) {
    assertAlive();
    requirePermission(record, 'events:subscribe');
    if (!EVENT_PATTERN.test(name)) throw makeError('功能包只能订阅 core:/host: 系统事件：' + name);
    if (typeof handler !== 'function') throw makeError('事件处理器必须是函数。');
    const listener = { owner: record.definition.id, handler, active: true };
    if (!listeners.has(name)) listeners.set(name, new Set());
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
        if (typeof callback !== 'function') throw makeError('performance.measure 需要函数。');
        const safeLabel = /^[a-z0-9_.:-]{1,80}$/i.test(String(label || '')) ? String(label) : 'operation';
        return measurePerformance('module.' + moduleId + '.' + safeLabel, callback);
      },
      wrapObserver(label, callback) {
        if (typeof callback !== 'function') throw makeError('performance.wrapObserver 需要函数。');
        const safeLabel = /^[a-z0-9_.:-]{1,80}$/i.test(String(label || '')) ? String(label) : 'observer';
        const wrapped = performanceSampler?.wrapObserver?.('module.' + moduleId + '.' + safeLabel, callback);
        return typeof wrapped === 'function' ? wrapped : callback;
      },
      wrapCallback(label, callback) {
        if (typeof callback !== 'function') throw makeError('performance.wrapCallback 需要函数。');
        const safeLabel = /^[a-z0-9_.:-]{1,80}$/i.test(String(label || '')) ? String(label) : 'callback';
        const wrapped = performanceSampler?.wrapCallback?.('module.' + moduleId + '.' + safeLabel, callback);
        return typeof wrapped === 'function' ? wrapped : callback;
      },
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
          const id = String(serviceId || '');
          if (!SERVICE_PATTERN.test(id)) throw makeError('无效 Core service ID：' + id);
          requirePermission(record, 'service:' + id);
          assertLease(record, generation);
          const service = services[id];
          if (!service) throw makeError('Core service 不存在：' + id);
          return createServiceView(record, id, service);
        },
      }),
      settings: createSettings(record),
      events: Object.freeze({ on(name, handler) { return subscribe(record, String(name), handler); } }),
      performance,
      onDispose(disposer) {
        if (typeof disposer !== 'function') throw makeError('onDispose 需要函数。');
        if (record.controller.signal.aborted || record.status === 'stopping') {
          try {
            const result = disposer();
            if (result && typeof result.then === 'function') result.catch(error => report(error, { type: 'late-dispose', module: record.definition.id }));
          } catch (error) { report(error, { type: 'late-dispose', module: record.definition.id }); }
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
      reportError(error, details = {}) { report(error, { ...details, module: record.definition.id }); },
    });
  }
  async function runDisposers(record) {
    const disposers = record.disposers.splice(0).reverse();
    for (const disposer of disposers) {
      try { await measurePerformance('core.module.' + record.definition.id + '.dispose', () => disposer()); }
      catch (error) { report(error, { type: 'module-dispose', module: record.definition.id }); }
    }
  }
  async function start(id) {
    assertAlive();
    const record = requireRecord(id);
    if (record.status === 'active') return true;
    if (record.status === 'starting' && record.startPromise) return record.startPromise;
    if (record.status === 'stopping' && record.stopPromise) await record.stopPromise;
    record.enabled = true;
    record.generation += 1;
    record.controller = new AbortControllerCtor();
    record.disposers = [];
    record.error = null;
    record.status = 'starting';
    const generation = record.generation;
    const context = createContext(record);
    record.startPromise = (async () => {
      let result;
      try {
        result = await (startupTrace?.measure
          ? startupTrace.measure('runtime.package.init', () => measurePerformance(
            'core.module.' + record.definition.id + '.init', () => record.definition.init(context),
          ), { packageId: record.definition.id, version: record.definition.version })
          : measurePerformance('core.module.' + record.definition.id + '.init', () => record.definition.init(context)));
        if (record.controller.signal.aborted || destroyed || record.generation !== generation) {
          if (typeof result === 'function') record.disposers.push(result);
          else if (typeof result?.dispose === 'function') record.disposers.push(() => result.dispose());
          record.api = null;
          notifyModuleAPI(record);
          await runDisposers(record);
          record.status = 'registered';
          return false;
        }
        if (typeof result === 'function') record.disposers.push(result);
        else if (typeof result?.dispose === 'function') record.disposers.push(() => result.dispose());
        record.api = result?.api && (typeof result.api === 'object' || typeof result.api === 'function')
          ? result.api : null;
        record.status = 'active';
        notifyModuleAPI(record);
        record.startedAt = now();
        record.stoppedAt = null;
        if (!activeOrder.includes(record.definition.id)) activeOrder.push(record.definition.id);
        return true;
      } catch (error) {
        try { record.controller.abort(); } catch {}
        record.api = null;
        notifyModuleAPI(record);
        await runDisposers(record);
        record.status = 'failed';
        record.error = String(error?.message || error).slice(0, 1200);
        report(error, { type: 'module-start', module: record.definition.id });
        throw error;
      } finally { record.startPromise = null; }
    })();
    return record.startPromise;
  }
  async function stop(id) {
    const record = requireRecord(id);
    if (record.stopPromise) return record.stopPromise;
    if (record.status === 'starting' && record.controller && !record.controller.signal.aborted) record.controller.abort();
    record.stopPromise = (async () => {
      if (record.startPromise) { try { await record.startPromise; } catch {} }
      if (record.status === 'active' || record.status === 'failed' || record.disposers.length) {
        record.status = 'stopping';
        if (record.controller && !record.controller.signal.aborted) record.controller.abort();
        await runDisposers(record);
      }
      record.api = null;
      notifyModuleAPI(record);
      record.status = 'registered';
      record.error = null;
      record.stoppedAt = now();
      const index = activeOrder.lastIndexOf(record.definition.id);
      if (index >= 0) activeOrder.splice(index, 1);
      record.controller = null;
      return true;
    })();
    try { return await record.stopPromise; }
    finally { record.stopPromise = null; }
  }
  async function startAll() {
    assertAlive();
    const targets = [...modules.values()].filter(record => record.enabled);
    const results = await Promise.allSettled(targets.map(record => start(record.definition.id)));
    return Object.freeze(results.map((result, index) => Object.freeze({
      id: targets[index].definition.id,
      status: result.status,
      error: result.status === 'rejected' ? String(result.reason?.message || result.reason) : null,
    })));
  }
  async function stopAll() {
    const ids = [...activeOrder].reverse();
    for (const record of modules.values()) {
      if (!ids.includes(record.definition.id) &&
          (record.status === 'starting' || record.status === 'failed' || record.disposers.length)) ids.push(record.definition.id);
    }
    for (const id of ids) await stop(id);
    return true;
  }
  function emit(name, payload) {
    assertAlive();
    const eventName = String(name || '');
    if (!EVENT_PATTERN.test(eventName)) throw makeError('Core 只能发布 core:/host: 系统事件。');
    const set = listeners.get(eventName);
    if (!set) return 0;
    let delivered = 0;
    for (const listener of [...set]) {
      if (!listener.active) continue;
      try { measurePerformance('core.event.' + eventName + '.' + listener.owner, () => listener.handler(payload, Object.freeze({ event: eventName }))); delivered += 1; }
      catch (error) { report(error, { type: 'event-listener', event: eventName, module: listener.owner }); }
    }
    return delivered;
  }
  function register(input) {
    assertAlive();
    const definition = validateDefinition(input);
    if (modules.has(definition.id)) throw makeError('功能包 ID 重复：' + definition.id);
    const record = {
      definition, status: 'registered', enabled: definition.enabledByDefault,
      error: null, startedAt: null, stoppedAt: null,
      controller: null, generation: 0, disposers: [], api: null, startPromise: null, stopPromise: null,
    };
    modules.set(definition.id, record);
    return snapshot(record);
  }
  async function replace(id, input) {
    assertAlive();
    const key = String(id || '');
    const record = requireRecord(key);
    const definition = validateDefinition(input);
    if (definition.id !== key) throw makeError('替换功能包 ID 不一致：' + key + ' / ' + definition.id);
    const previousDefinition = record.definition;
    const wasActive = record.status === 'active';
    await stop(key);
    record.definition = definition;
    record.error = null;
    if (!wasActive) return snapshot(record);
    try {
      await start(key);
      if (record.status !== 'active') throw makeError('新功能包未进入 active 状态：' + key);
      return snapshot(record);
    } catch (updateError) {
      try { await stop(key); } catch {}
      record.definition = previousDefinition;
      record.error = null;
      try {
        await start(key);
        if (record.status !== 'active') throw makeError('旧功能包恢复后未进入 active 状态：' + key);
      } catch (rollbackError) {
        throw makeError('功能包 ' + key + ' 更新失败，且旧版本恢复失败。', rollbackError);
      }
      throw updateError;
    }
  }
  function setEnabledState(id, enabled) {
    assertAlive();
    if (typeof enabled !== 'boolean') throw makeError('Package enabled 状态必须是 boolean。');
    const record = requireRecord(id);
    if (!enabled && (record.status === 'active' || record.status === 'starting')) {
      throw makeError('必须先停止功能包，才能将其标记为停用：' + id);
    }
    record.enabled = enabled;
    return snapshot(record);
  }
  function getStatus(id) {
    if (id !== undefined) {
      const record = modules.get(String(id));
      return record ? snapshot(record) : null;
    }
    return Object.freeze([...modules.values()].map(snapshot));
  }
  function notifyModuleAPI(record) {
    try { options.onModuleAPIChange?.(record.definition.id, record.api); }
    catch (error) { report(error, { type: 'module-api-change', module: record.definition.id }); }
  }
  async function destroy() {
    if (destroyed) return true;
    await stopAll();
    destroyed = true;
    listeners.clear();
    return true;
  }

  return Object.freeze({
    getEngineToggle: id => destroyed ? null : modules.get(id)?.definition.engineToggle || null,
    version: coreVersion, apiVersion, register, replace, start, stop, startAll, stopAll, emit, setEnabledState, getStatus, destroy,
  });
}

const SURFACE_ID = /^[a-z][a-z0-9.-]{0,95}$/;
const STYLE_PROPERTIES = ['display', 'pointer-events', 'visibility'];
const GUARDED_EVENTS = [
  'click', 'dblclick', 'pointerdown', 'pointerup', 'mousedown', 'mouseup',
  'touchstart', 'touchend', 'keydown', 'keyup', 'focusin',
];

function snapshotSurface(element) {
  const styles = Object.create(null);
  for (const property of STYLE_PROPERTIES) {
    styles[property] = {
      value: element.style.getPropertyValue(property),
      priority: element.style.getPropertyPriority(property),
    };
  }
  return {
    hidden: element.hasAttribute('hidden'),
    ariaHidden: element.getAttribute('aria-hidden'),
    inert: element.hasAttribute('inert'),
    styles,
  };
}
function restoreSurface(element, snapshot) {
  if (snapshot.hidden) element.setAttribute('hidden', '');
  else element.removeAttribute('hidden');
  if (snapshot.ariaHidden === null) element.removeAttribute('aria-hidden');
  else element.setAttribute('aria-hidden', snapshot.ariaHidden);
  if (snapshot.inert) element.setAttribute('inert', '');
  else element.removeAttribute('inert');
  for (const property of STYLE_PROPERTIES) {
    const item = snapshot.styles[property];
    if (item.value) element.style.setProperty(property, item.value, item.priority);
    else element.style.removeProperty(property);
  }
}
function suspendSurface(element) {
  const snapshot = snapshotSurface(element);
  element.setAttribute('hidden', '');
  element.setAttribute('aria-hidden', 'true');
  element.setAttribute('inert', '');
  element.style.setProperty('display', 'none', 'important');
  element.style.setProperty('pointer-events', 'none', 'important');
  element.style.setProperty('visibility', 'hidden', 'important');
  return snapshot;
}

export function createSurfaceCoordinator(options = {}) {
  const document = options.document;
  if (!document || typeof document.addEventListener !== 'function') throw new Error('[TLE Surface] 需要宿主 document。');
  const surfaces = new Map();
  const surfaceListeners = new Set();
  function subscribe(listener) {
    if (typeof listener !== 'function') throw new TypeError('Surface listener must be a function');
    assertAlive();
    surfaceListeners.add(listener);
    return () => surfaceListeners.delete(listener);
  }
  function notifySurfaceChange() {
    for (const listener of [...surfaceListeners]) {
      try { listener(getState()); } catch {}
    }
  }
  let activeLease = null;
  let destroyed = false;
  function assertAlive() {
    if (destroyed) throw new Error('[TLE Surface] Coordinator 已销毁。');
  }
  function isInside(element, target) {
    return Boolean(target && (element === target || (typeof element.contains === 'function' && element.contains(target))));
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
    const key = String(id || '');
    if (!SURFACE_ID.test(key)) throw new Error('[TLE Surface] 无效 surface ID：' + key);
    if (!element || element.nodeType !== 1) throw new Error('[TLE Surface] surface 必须是 DOM Element。');
    if (surfaces.has(key)) throw new Error('[TLE Surface] surface ID 已注册：' + key);
    for (const [otherId, record] of surfaces) {
      if (record.element === element) throw new Error('[TLE Surface] 同一个 DOM Element 不能重复注册：' + otherId);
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
  function acquireExclusive(ownerId, options = {}) {
    assertAlive();
    const key = String(ownerId || '');
    if (options === null) options = {};
    if (typeof options !== 'object' || Array.isArray(options)) {
      throw new Error('[TLE Surface] acquireExclusive options 必须是对象。');
    }
    const preserveInput = options.preserve === undefined ? [] : options.preserve;
    if (!Array.isArray(preserveInput)) {
      throw new Error('[TLE Surface] preserve 必须是 surface ID 数组。');
    }
    const preserve = new Set();
    for (const value of preserveInput) {
      const id = String(value || '');
      if (!SURFACE_ID.test(id)) throw new Error('[TLE Surface] 无效 preserve surface ID：' + id);
      if (id !== key) preserve.add(id);
    }
    if (!surfaces.has(key)) throw new Error('[TLE Surface] 未注册独占工作区：' + key);
    if (activeLease) {
      if (activeLease.ownerId === key) return activeLease.publicLease;
      throw new Error('[TLE Surface] 已有独占工作区占用界面：' + activeLease.ownerId);
    }
    const suspended = new Map();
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
      if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === 'function') {
        try { previousFocus.focus({ preventScroll: true }); }
        catch { try { previousFocus.focus(); } catch {} }
      }
      return true;
    };
    leaseState.publicLease = Object.freeze({
      ownerId: key,
      release: restore,
      get released() { return leaseState.released; },
    });
    try {
      for (const [id, record] of surfaces) {
        if (id === key || preserve.has(id)) continue;
        suspended.set(id, { element: record.element, snapshot: suspendSurface(record.element) });
      }
      const guard = event => blockSuspendedEvent(event, suspended);
      for (const type of GUARDED_EVENTS) {
        document.addEventListener(type, guard, true);
        leaseState.guards.push([type, guard]);
      }
      if (previousFocus && [...suspended.values()].some(item => isInside(item.element, previousFocus))) {
        try { previousFocus.blur(); } catch {}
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
      destroyed, ownerId: activeLease?.ownerId || null,
      registered: Object.freeze([...surfaces.keys()]),
      suspended: Object.freeze(activeLease ? [...activeLease.suspended.keys()] : []),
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
  const rootId = String(options.rootId || 'tle-v3-root');
  if (!/^[a-z][a-z0-9-]{0,95}$/.test(rootId)) throw new Error('[TLE UI Root] 无效根节点 ID。');
  if (!document?.createElement || !document.body) throw new Error('[TLE UI Root] 需要完整的宿主 document。');
  if (document.getElementById(rootId)) throw new Error('[TLE UI Root] 检测到重复的 TLE v3 根节点：' + rootId);
  const root = document.createElement('div');
  root.id = rootId;
  root.hidden = options.hidden === true;
  root.dataset.tleRuntimeRoot = '3';
  const slots = new Map();
  for (const name of ['navigation', 'information-station', 'workspace', 'engine-hub', 'overlay']) {
    const slot = document.createElement('div');
    slot.dataset.tleSlot = name;
    slot.dataset.tleOwner = 'core';
    root.appendChild(slot);
    slots.set(name, slot);
  }
  document.body.appendChild(root);
  let destroyed = false;
  function assertAlive() {
    if (destroyed) throw new Error('[TLE UI Root] 根节点已销毁。');
  }
  function getSlot(name) {
    assertAlive();
    const slot = slots.get(String(name || ''));
    if (!slot) throw new Error('[TLE UI Root] 未知挂载区域：' + name);
    return slot;
  }
  function mount(name, element) {
    const slot = getSlot(name);
    if (!element || element.nodeType !== 1) throw new Error('[TLE UI Root] 只能挂载 DOM Element。');
    if (slot.firstElementChild) throw new Error('[TLE UI Root] 挂载区域已被占用：' + name);
    slot.appendChild(element);
    let mounted = true;
    return () => {
      if (!mounted) return false;
      mounted = false;
      if (element.parentNode === slot) slot.removeChild(element);
      return true;
    };
  }
  // Native Tavern drawers rely on body-level placement for their built-in styles and dismissal behavior.
  function mountToBody(element) {
    assertAlive();
    if (!element || element.nodeType !== 1) throw new Error('[TLE UI Root] 只能挂载 DOM Element。');
    if (element.parentNode) throw new Error('[TLE UI Root] Body 挂载元素必须尚未挂载。');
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
    const tag = String(tagName || '').toLowerCase();
    if (!/^[a-z][a-z0-9-]{0,30}$/.test(tag)) throw new Error('[TLE UI Root] 无效元素标签：' + tag);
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
  const routes = new Map();
  let destroyed = false;
  function assertAlive() {
    if (destroyed) throw new Error('[TLE UI Router] Router 已销毁。');
  }
  function register(id, handler) {
    assertAlive();
    const key = String(id || '');
    if (!/^[a-z][a-z0-9.-]{0,95}$/.test(key)) throw new Error('[TLE UI Router] 无效路由 ID：' + key);
    if (typeof handler !== 'function') throw new Error('[TLE UI Router] 路由处理器必须是函数。');
    if (routes.has(key)) throw new Error('[TLE UI Router] 路由 ID 已注册：' + key);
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
    const key = String(id || '');
    const handler = routes.get(key);
    if (!handler) throw new Error('[TLE UI Router] 路由尚未注册：' + key);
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

export function createTLECoreRuntime(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  let storage = options.storage || null;
  if (!storage && hostWindow) {
    try { storage = hostWindow.localStorage; } catch {}
  }
  const surfaces = createSurfaceCoordinator({ document: hostDocument });
  const uiRoot = createUIRoot({
    document: hostDocument,
    rootId: options.rootId || 'tle-v3-root',
    hidden: options.staged === true,
  });
  const uiRouter = createUIRouter();
  const uiNavigation = createUINavigationRegistry(uiRouter);
  const uiInfo = createUIInfoRegistry(uiRouter);
  const sessionPages = createSessionPageRegistry({ onError: options.onError });
  const chatContext = createChatContextService({ hostAdapter: options.hostAdapter, onError: options.onError });
  const moduleApis = new Map();
  const avatarEngine = createTLEHDAvatarEngine(options.scriptWindow || hostWindow, hostWindow, hostDocument);
  moduleApis.set('avatar.hd', avatarEngine);
  let enginePanelUI = null;
  let runtime = null;
  const getModuleStatus = () => {
    const moduleStatus = runtime?.getStatus?.() || [];
    const avatarStatus = avatarEngine.getStatus?.() || {};
    return Object.freeze([
      ...moduleStatus,
      Object.freeze({
        id: 'avatar.hd',
        name: '桃mini 高清头像引擎',
        version: avatarStatus.version || avatarEngine.version || '4.5.14',
        status: avatarStatus.active ? 'active' : avatarStatus.owner === 'TT-native' ? 'native' : 'inactive',
        enabled: true,
      }),
    ]);
  };
  const performanceSampler = options.performanceSampler
    || createTLEPerformanceSampler(hostWindow, () => runtime?.version || options.version || null);
  const diagnostics = createEngineDiagnosticsService({
    hostWindow,
    hostDocument,
    scriptWindow: options.scriptWindow || null,
    storage,
    performanceSampler,
    startupTrace: options.startupTrace || null,
    getCoreVersion: () => runtime?.version || options.version || null,
    getCoreStatus: getModuleStatus,
    getPackageEvidence: modules => packageUpdater?.getPackageEvidence?.(modules),
    onFloatingAction: () => enginePanelUI?.copyDiagnosticsReport?.(),
  });
  const updateManagement = createUpdateManagementService({
    hostWindow,
    getCoreVersion: () => runtime?.version || options.version || null,
    onChange: () => enginePanelUI?.refreshUpdateManagement?.(),
  });
  const chatToolsUI = options.hostAdapter ? createChatToolsUI({
    hostWindow,
    hostDocument,
    mountTarget: uiRoot.getSlot('overlay'),
    sessionPages: sessionPages.core,
    chatContextService: chatContext,
    getQuickUI: () => quickUI,
    hostAdapter: options.hostAdapter,
    surfaceRoot: uiRoot.root,
    getActiveSurfaceOwner: () => surfaces.getState().ownerId,
    closeOwnedSurfaces: () => {
      try { enginePanelUI?.close?.(); } catch {}
      try { moduleApis.get('organizer')?.close?.(); } catch {}
    },
    closeNavigationOverlay: () => {
      try { moduleApis.get('navigation')?.setOverlayOpen?.(false); } catch {}
    },
    onError: options.onError,
  }) : null;
  const nativeNavigation = createNativeNavigationService({ hostAdapter: options.hostAdapter, hostWindow, hostDocument });
  const resourceCatalog = createResourceCatalogService({
    hostAdapter: options.hostAdapter, nativeNavigation, hostWindow, hostDocument, onError: options.onError,
  });
  const quickUI = createQuickUIService({
    hostAdapter: options.hostAdapter || null,
    hostWindow,
    hostDocument,
    closeChatTools: options.closeChatTools || chatToolsUI?.close,
  });
  const resourceManagement = options.hostAdapter
    ? createResourceManagementService({
      hostAdapter: options.hostAdapter,
      hostWindow,
      hostDocument,
      resourceCatalogService: resourceCatalog,
      AbortController: options.AbortController || hostWindow?.AbortController,
    })
    : null;
  let chatVisibilityIndexedDB = null;
  try { chatVisibilityIndexedDB = hostWindow?.indexedDB || null; } catch {}
  const chatVisibilityStore = createChatVisibilityStore({ indexedDB: chatVisibilityIndexedDB });
  const nativeFolds = createNativeFoldService({ hostWindow, hostDocument });
  const optionalScripts = createOptionalScriptManager({ hostWindow });
  const hostCompatibility = createHostCompatibilityService({ hostWindow, hostDocument });
  const storageInventory = createStorageInventoryService({
    hostWindow,
    hostAdapter: options.hostAdapter || null,
  });
  const storageMigrations = createStorageMigrationRegistry({
    storage,
    AbortController: options.AbortController || hostWindow?.AbortController,
    now: options.now,
  });
  registerLegacySettingsMigrations(storageMigrations, storage);
  const services = {
    ...(options.services || {}),
    'ui-root': uiRoot,
    'ui-router': uiRouter,
    'ui-surface': surfaces,
    'ui-navigation': uiNavigation,
    'ui-info': uiInfo,
    'session-pages': sessionPages.service,
    'chat-context': chatContext,
    'native-navigation': nativeNavigation,
    'resource-catalog': resourceCatalog,
    'quick-ui': quickUI,
    ...(resourceManagement ? { 'resource-management': resourceManagement } : {}),
    'storage-inventory': storageInventory,
    'chat-visibility-store': chatVisibilityStore,
    'storage-migrations': storageMigrations,
  };
  if (options.hostAdapter) services.host = createHostService(options.hostAdapter);
  runtime = createCoreRuntime({
    coreVersion: options.version || '0.1.0',
    storage,
    services,
    performanceSampler,
    startupTrace: options.startupTrace || null,
    onError(error, details) {
      diagnostics.recordCoreError(error, details);
      try { options.onError?.(error, details); } catch {}
    },
    onModuleAPIChange(id, api) {
      if (api) moduleApis.set(id, api);
      else moduleApis.delete(id);
    },
    AbortController: options.AbortController || hostWindow?.AbortController,
  });
  const state = options.state && typeof options.state === 'object'
    ? options.state
    : { destroyed: false };
  let closed = false;
  let corePauseState = 'running';
  let packageUpdater = null;
  const packageCoreApi = Object.freeze({
    register: runtime.register,
    replace: runtime.replace,
    start: runtime.start,
    stop: runtime.stop,
    setEnabledState: runtime.setEnabledState,
    startAll: runtime.startAll,
    getStatus: runtime.getStatus,
  });
  function setPackageUpdater(updater) {
    if (closed || state.destroyed) throw new Error('[TLE Core] Core 已销毁。');
    if (!updater || typeof updater.update !== 'function' ||
        typeof updater.restore !== 'function' || typeof updater.setEnabled !== 'function') {
      throw new Error('[TLE Core] Package updater 契约无效。');
    }
    if (packageUpdater && packageUpdater !== updater) throw new Error('[TLE Core] Package updater 已安装。');
    packageUpdater = updater;
    return true;
  }
  async function restorePackages() {
    if (closed || state.destroyed) throw new Error('[TLE Core] Core 已销毁。');
    if (!packageUpdater) throw new Error('[TLE Core] 尚未安装 Package updater。');
    return packageUpdater.restore(packageCoreApi);
  }
  async function updatePackages(manifestRecord) {
    if (closed || state.destroyed) throw new Error('[TLE Core] Core 已销毁。');
    if (!packageUpdater) throw new Error('[TLE Core] 尚未安装 Package updater。');
    if (manifestRecord === undefined && typeof packageUpdater.updateFromRemote === 'function') {
      return packageUpdater.updateFromRemote(packageCoreApi);
    }
    return packageUpdater.update(packageCoreApi, manifestRecord);
  }
  async function setPackageEnabled(id, enabled) {
    if (closed || state.destroyed) throw new Error('[TLE Core] Core 已销毁。');
    if (!packageUpdater) throw new Error('[TLE Core] 尚未安装 Package updater。');
    return packageUpdater.setEnabled(packageCoreApi, id, enabled);
  }
  async function pauseCore() {
    if (closed || state.destroyed) return false;
    if (corePauseState === 'paused') return true;
    corePauseState = 'pausing';
    try {
      await runtime.stopAll();
      corePauseState = 'paused';
      return true;
    } catch (error) {
      corePauseState = 'partial';
      reportError(error, { type: 'core-pause' });
      return false;
    }
  }
  async function resumeCore() {
    if (closed || state.destroyed) return false;
    if (corePauseState === 'running') return true;
    corePauseState = 'resuming';
    try {
      const results = await runtime.startAll();
      const failures = results.filter(item => item.status === 'rejected');
      for (const failure of failures) {
        reportError(new Error('Core 功能包恢复失败：' + failure.id + (failure.error ? ' · ' + failure.error : '')), {
          type: 'core-resume',
          module: failure.id,
        });
      }
      corePauseState = failures.length ? 'partial' : 'running';
      return failures.length === 0;
    } catch (error) {
      corePauseState = 'partial';
      reportError(error, { type: 'core-resume' });
      return false;
    }
  }
  function getCoreState() {
    return Object.freeze({
      state: corePauseState,
      paused: corePauseState === 'paused',
      destroyed: closed || state.destroyed === true,
    });
  }
  enginePanelUI = createEnginePanelUI({
    hostWindow,
    hostDocument,
    uiRoot,
    surfaces,
    router: uiRouter,
    navigation: uiNavigation,
    getCoreVersion: () => runtime.version,
    getApiVersion: () => runtime.apiVersion,
    getModuleStatus,
    getEngineToggle: runtime.getEngineToggle,
    getModuleAPI: id => moduleApis.get(String(id || '')) || null,
    chatTools: chatToolsUI,
    quickUI,
    nativeFolds,
    optionalScripts,
    openPresetSchemeManager: resourceCatalog.openPresetSchemeManager,
    hostCompatibility,
    diagnostics,
    performanceSampler,
    updateManagement,
    pauseCore,
    resumeCore,
    getCoreState,
    emergencyRestore: () => destroy(),
    updatePackages: () => updatePackages(),
    setPackageEnabled,
  });
  function activate() {
    if (closed || state.destroyed) throw new Error('[TLE Core] 已销毁的 Core 不能激活。');
    nativeFolds.start();
    hostCompatibility.start();
    diagnostics.start();
    uiRoot.root.hidden = false;
    uiRoot.root.dataset.tleActive = 'true';
    chatToolsUI?.refresh();
    enginePanelUI.refresh();
    return true;
  }
  async function destroy() {
    if (closed) return true;
    closed = true;
    const updater = packageUpdater;
    packageUpdater = null;
    try { updateManagement.destroy(); } catch {}
    try { avatarEngine.stop?.(); } catch {}
    moduleApis.delete('avatar.hd');
    try { enginePanelUI.destroy(); } catch {}
    try { nativeFolds.destroy(); } catch {}
    try { optionalScripts.destroy(); } catch {}
    try { hostCompatibility.destroy(); } catch {}
    try { diagnostics.destroy(); } catch {}
    try { await runtime.destroy(); }
    finally {
      try { await updater?.destroy?.(); } catch {}
      try { performanceSampler.destroy(); } catch {}
      chatToolsUI?.destroy();
      storageInventory.destroy(); chatVisibilityStore.destroy(); storageMigrations.destroy(); chatContext.destroy(); nativeNavigation.destroy(); resourceCatalog.destroy(); quickUI.destroy(); resourceManagement?.destroy();
      sessionPages.core.destroy(); surfaces.destroy();
      uiInfo.destroy(); uiNavigation.destroy(); uiRouter.destroy(); uiRoot.destroy();
      state.destroyed = true;
    }
    return true;
  }
  return Object.freeze({
    version: runtime.version, apiVersion: runtime.apiVersion, remoteLoaderManaged: true,
    ready: options.ready && typeof options.ready.then === 'function' ? options.ready : Promise.resolve(true),
    state, hostWindow, hostDocument,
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
    register: runtime.register, replace: runtime.replace, start: runtime.start, stop: runtime.stop,
    startAll: runtime.startAll, stopAll: runtime.stopAll, emit: runtime.emit,
    getStatus: runtime.getStatus,
    getModuleAPI: id => moduleApis.get(String(id || '')) || null,
    setEnabledState: runtime.setEnabledState,
    setPackageUpdater, restorePackages, updatePackages, setPackageEnabled, destroy,
  });
}
