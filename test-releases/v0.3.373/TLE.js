(() => {
  'use strict';
  // 简介：TLE 永久远程更新链。使用方式：仅导入并启用 Bootstrap，由它管理 Loader 与 Core。
  // 注意事项：首次迁移禁用旧独立脚本；首次安装需要联网，自动更新可在原有折叠区域关闭。作者：小松鼠 & ChatGPT（小松7）。

  // Tavern Layout Engine · Host Diagnostics 2.0 · v0.3.373
  // Created collaboratively by 小松鼠 & ChatGPT（小松7）.
  const SCRIPT_WIN = window;
  let HOST_WIN;
  let HOST_DOC;

  try {
    HOST_WIN = SCRIPT_WIN.parent;
    HOST_DOC = HOST_WIN.document;
    if (!HOST_DOC?.documentElement) throw new Error('宿主页面 document 不可访问');
  } catch (error) {
    console.error('[Tavern Layout Engine] 无法访问 SillyTavern 宿主页面。', error);
    return;
  }

  /* TLE_CONTENT_BUNDLE_START */
// Organizer Content is delivered by the independently managed organizer.content module.
  /* TLE_CONTENT_BUNDLE_END */
  /* TLE_MODULE_KERNEL_START */
  const TLEModuleKernelBundle = (() => {
  function createModuleKernel(options = {}) {
    const KERNEL_VERSION = '1.1.1';
    const API_VERSION = 2;
    const coreVersion = String(options.coreVersion || '0.0.0');
    const AbortControllerCtor = options.AbortController || (typeof AbortController === 'function' ? AbortController : null);
    const storage = options.storage || null;
    const host = options.host && typeof options.host === 'object' ? options.host : Object.create(null);
    const onError = typeof options.onError === 'function' ? options.onError : () => {};
    const modules = new Map();
    const listeners = new Map();
    const memoryStorage = new Map();
    let destroyed = false;
    let listenerSequence = 0;
    let operationQueue = Promise.resolve();
  
    const idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
    const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
    const permissionPattern = /^[a-z][a-z0-9-]*(?::[a-z][a-z0-9-]*){0,2}$/;
    const settingKeyPattern = /^[A-Za-z0-9._-]{1,128}$/;
    const eventPattern = /^[a-z][a-z0-9:._-]{0,127}$/;
    const servicePattern = /^[a-z][a-z0-9-]{0,63}$/;
    const configuredServices = options.services;
    if (configuredServices !== undefined && (!configuredServices || typeof configuredServices !== 'object' || Array.isArray(configuredServices))) {
      throw makeError('Core services 必须是对象。');
    }
    const services = Object.create(null);
    for (const [id, service] of Object.entries(configuredServices || {})) {
      if (!servicePattern.test(id)) throw makeError('无效 Core service ID：' + id);
      if (!service || typeof service !== 'object' || Array.isArray(service)) {
        throw makeError('Core service 必须是对象：' + id);
      }
      services[id] = Object.isFrozen(service) ? service : Object.freeze(service);
    }
    Object.freeze(services);
  
    function makeError(message, cause) {
      const error = new Error('[TLE Module Kernel] ' + message);
      if (cause !== undefined) error.cause = cause;
      return error;
    }
  
    function report(error, details = {}) {
      try { onError(error instanceof Error ? error : new Error(String(error)), details); } catch {}
    }
  
    function errorText(error) {
      return String(error && (error.message || error) || 'Unknown error').slice(0, 1200);
    }
  
    function assertAlive() {
      if (destroyed) throw makeError('Kernel 已销毁，不能再执行此操作。');
    }
  
    function normalizeDefinition(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw makeError('模块定义必须是对象。');
      const id = String(input.id || '').trim();
      const name = String(input.name || id).trim();
      const version = String(input.version || '').trim();
      const apiVersion = input.apiVersion === undefined ? API_VERSION : Number(input.apiVersion);
      const parentId = input.parentId == null || input.parentId === '' ? null : String(input.parentId).trim();
      if (input.dependencies !== undefined && !Array.isArray(input.dependencies)) throw makeError('模块 ' + id + ' 的 dependencies 必须是数组。');
      if (input.permissions !== undefined && !Array.isArray(input.permissions)) throw makeError('模块 ' + id + ' 的 permissions 必须是数组。');
      const dependencies = Array.isArray(input.dependencies) ? input.dependencies.map(value => String(value).trim()) : [];
      const permissions = Array.isArray(input.permissions) ? input.permissions.map(value => String(value).trim()) : [];
      const settingsSchemaVersion = input.settingsSchemaVersion === undefined ? 1 : Number(input.settingsSchemaVersion);
  
      if (!idPattern.test(id)) throw makeError('无效模块 ID：' + id);
      if (!name || name.length > 100) throw makeError('模块名称必须为 1–100 个字符：' + id);
      if (!versionPattern.test(version)) throw makeError('模块 ' + id + ' 的版本号不是有效 SemVer：' + version);
      if (!Number.isInteger(apiVersion) || apiVersion < 1 || apiVersion > API_VERSION) {
        throw makeError('模块 ' + id + ' 使用不受支持的 Core API 版本：' + apiVersion);
      }
      if (parentId && (!idPattern.test(parentId) || parentId === id)) throw makeError('模块 ' + id + ' 的 parentId 无效。');
      if (dependencies.some(value => !idPattern.test(value) || value === id)) throw makeError('模块 ' + id + ' 的 dependencies 包含无效 ID。');
      if (new Set(dependencies).size !== dependencies.length) throw makeError('模块 ' + id + ' 的 dependencies 不得重复。');
      if (permissions.some(value => !permissionPattern.test(value))) throw makeError('模块 ' + id + ' 声明了无效权限。');
      if (new Set(permissions).size !== permissions.length) throw makeError('模块 ' + id + ' 的 permissions 不得重复。');
      if (!Number.isInteger(settingsSchemaVersion) || settingsSchemaVersion < 1) {
        throw makeError('模块 ' + id + ' 的 settingsSchemaVersion 必须是正整数。');
      }
      if (typeof input.init !== 'function') throw makeError('模块 ' + id + ' 缺少 init(context) 函数。');
      if (input.destroy !== undefined && typeof input.destroy !== 'function') throw makeError('模块 ' + id + ' 的 destroy 必须是函数。');
  
      return {
        id,
        name,
        version,
        apiVersion,
        parentId,
        dependencies,
        permissions,
        settingsSchemaVersion,
        enabledByDefault: input.enabledByDefault === true,
        init: input.init,
        destroy: typeof input.destroy === 'function' ? input.destroy : null,
      };
    }
  
    function assertReferences(definition, replacingId = null) {
      if (definition.parentId && definition.parentId !== replacingId && !modules.has(definition.parentId)) {
        throw makeError('模块 ' + definition.id + ' 的父模块尚未注册：' + definition.parentId);
      }
      for (const dependency of definition.dependencies) {
        if (dependency === replacingId) throw makeError('模块 ' + definition.id + ' 不得依赖自身。');
        if (!modules.has(dependency)) throw makeError('模块 ' + definition.id + ' 的依赖尚未注册：' + dependency);
      }
    }
  
    function createRecord(definition) {
      return {
        definition,
        status: 'registered',
        error: null,
        startedAt: null,
        controller: null,
        instance: null,
        publicApi: null,
        cleanup: null,
        subscriptions: new Set(),
        stopRequested: false,
        initCleanupDone: false,
        context: null,
        generation: 0,
        serviceViews: new Map(),
      };
    }
  
    function requireRecord(id) {
      const record = modules.get(String(id));
      if (!record) throw makeError('未注册模块：' + id);
      return record;
    }
  
    function snapshot(record) {
      const definition = record.definition;
      return Object.freeze({
        id: definition.id,
        name: definition.name,
        version: definition.version,
        apiVersion: definition.apiVersion,
        parentId: definition.parentId,
        dependencies: Object.freeze([...definition.dependencies]),
        permissions: Object.freeze([...definition.permissions]),
        settingsSchemaVersion: definition.settingsSchemaVersion,
        enabledByDefault: definition.enabledByDefault,
        status: record.status,
        error: record.error,
        startedAt: record.startedAt,
      });
    }
  
    function emitEvent(name, payload, sourceModuleId = null) {
      const set = listeners.get(name);
      if (!set || !set.size) return 0;
      let delivered = 0;
      for (const listener of [...set]) {
        if (!listener.active) continue;
        try {
          listener.handler(payload, Object.freeze({ event: name, sourceModuleId }));
          delivered++;
        } catch (error) {
          report(error, { type: 'event-listener', event: name, id: listener.ownerId || 'core' });
        }
      }
      return delivered;
    }
  
    function subscribe(ownerRecord, name, handler) {
      assertAlive();
      if (!eventPattern.test(name)) throw makeError('无效事件名称：' + name);
      if (typeof handler !== 'function') throw makeError('事件处理器必须是函数。');
      if (ownerRecord) {
        requirePermission(ownerRecord, 'events:subscribe');
        if (ownerRecord.status !== 'starting' && ownerRecord.status !== 'active') {
          throw makeError('模块 ' + ownerRecord.definition.id + ' 当前不能订阅事件。');
        }
      }
      const listener = {
        id: ++listenerSequence,
        ownerId: ownerRecord ? ownerRecord.definition.id : null,
        handler,
        active: true,
      };
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(listener);
      const unsubscribe = () => {
        if (!listener.active) return false;
        listener.active = false;
        listeners.get(name)?.delete(listener);
        if (!listeners.get(name)?.size) listeners.delete(name);
        ownerRecord?.subscriptions.delete(unsubscribe);
        return true;
      };
      ownerRecord?.subscriptions.add(unsubscribe);
      return unsubscribe;
    }
  
    function requirePermission(record, permission) {
      if (!record.definition.permissions.includes(permission)) {
        throw makeError('模块 ' + record.definition.id + ' 未声明所需权限：' + permission);
      }
    }
  
    function assertServiceLease(record, generation) {
      const signal = record.controller?.signal;
      if (destroyed || record.generation !== generation || !signal || signal.aborted ||
          (record.status !== 'starting' && record.status !== 'active')) {
        throw makeError('模块 ' + record.definition.id + ' 的 Core service 引用已失效。');
      }
    }
  
    function createServiceView(record, id, service) {
      const generation = record.generation;
      const binderDescriptor = Object.getOwnPropertyDescriptor(service, 'createModuleView');
      const binder = binderDescriptor && Object.prototype.hasOwnProperty.call(binderDescriptor, 'value')
        ? binderDescriptor.value
        : null;
      const source = typeof binder === 'function'
        ? binder.call(service, Object.freeze({
          id: record.definition.id,
          signal: record.controller.signal,
          apiVersion: API_VERSION,
        }))
        : service;
      if (!source || typeof source !== 'object' || Array.isArray(source)) {
        throw makeError('Core service ' + id + ' 未返回有效的模块服务视图。');
      }
  
      const view = Object.create(null);
      for (const key of Object.keys(source)) {
        const descriptor = Object.getOwnPropertyDescriptor(source, key);
        if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
          throw makeError('Core service ' + id + ' 不允许使用访问器属性：' + key);
        }
        const value = descriptor.value;
        const wrapped = typeof value === 'function'
          ? (...args) => {
            assertServiceLease(record, generation);
            return value.apply(source, args);
          }
          : value;
        Object.defineProperty(view, key, {
          configurable: false,
          enumerable: true,
          writable: false,
          value: wrapped,
        });
      }
      return Object.freeze(view);
    }
  
    function createSettings(record) {
      const prefix = 'tle.module.' + record.definition.id + '.settings.v' + record.definition.settingsSchemaVersion + '.';
      function fullKey(key) {
        const normalized = String(key || '');
        if (!settingKeyPattern.test(normalized)) throw makeError('无效模块设置键：' + normalized);
        return prefix + normalized;
      }
      function read(key) {
        const storageKey = fullKey(key);
        try {
          if (storage && typeof storage.getItem === 'function') {
            const stored = storage.getItem(storageKey);
            if (stored !== null && stored !== undefined) return stored;
          }
        } catch (error) {
          report(error, { type: 'settings-read', id: record.definition.id });
        }
        return memoryStorage.has(storageKey) ? memoryStorage.get(storageKey) : null;
      }
      function write(key, value) {
        const storageKey = fullKey(key);
        try {
          if (storage && typeof storage.setItem === 'function') {
            storage.setItem(storageKey, value);
            return true;
          }
        } catch (error) {
          report(error, { type: 'settings-write', id: record.definition.id });
        }
        memoryStorage.set(storageKey, value);
        return true;
      }
      return Object.freeze({
        get(key, fallback = null) {
          requirePermission(record, 'settings:read');
          const raw = read(key);
          if (raw === null) return fallback;
          try { return JSON.parse(raw); }
          catch (error) {
            report(error, { type: 'settings-parse', id: record.definition.id, key: String(key) });
            return fallback;
          }
        },
        set(key, value) {
          requirePermission(record, 'settings:write');
          let serialized;
          try { serialized = JSON.stringify(value); }
          catch (error) { throw makeError('模块设置无法序列化：' + key, error); }
          if (serialized === undefined) throw makeError('模块设置不能保存 undefined：' + key);
          return write(key, serialized);
        },
        remove(key) {
          requirePermission(record, 'settings:write');
          const storageKey = fullKey(key);
          try {
            if (storage && typeof storage.removeItem === 'function') storage.removeItem(storageKey);
          } catch (error) {
            report(error, { type: 'settings-remove', id: record.definition.id });
          }
          memoryStorage.delete(storageKey);
          return true;
        },
        clear() {
          requirePermission(record, 'settings:write');
          const keys = [];
          try {
            if (storage && typeof storage.length === 'number' && typeof storage.key === 'function') {
              for (let index = 0; index < storage.length; index++) {
                const key = storage.key(index);
                if (key && key.startsWith(prefix)) keys.push(key);
              }
            }
          } catch (error) {
            report(error, { type: 'settings-clear', id: record.definition.id });
          }
          for (const key of keys) {
            try { storage.removeItem(key); } catch {}
          }
          for (const key of [...memoryStorage.keys()]) if (key.startsWith(prefix)) memoryStorage.delete(key);
          return true;
        },
      });
    }
  
    function createContext(record) {
      const allowedTargets = new Set(record.definition.dependencies);
      if (record.definition.parentId) allowedTargets.add(record.definition.parentId);
      return Object.freeze({
        id: record.definition.id,
        name: record.definition.name,
        version: record.definition.version,
        coreVersion,
        apiVersion: API_VERSION,
        signal: record.controller.signal,
        host: Object.freeze({
          get scriptWindow() {
            requirePermission(record, 'host:script-window');
            return host.scriptWindow || null;
          },
          get window() {
            requirePermission(record, 'host:window');
            return host.window || null;
          },
          get document() {
            requirePermission(record, 'host:document');
            return host.document || null;
          },
        }),
        services: Object.freeze({
          get(name) {
            const id = String(name || '');
            if (!servicePattern.test(id)) throw makeError('无效 Core service ID：' + id);
            requirePermission(record, 'services:' + id);
            assertServiceLease(record, record.generation);
            const service = services[id];
            if (!service) throw makeError('Core service 不存在：' + id);
            if (!record.serviceViews.has(id)) {
              record.serviceViews.set(id, createServiceView(record, id, service));
            }
            return record.serviceViews.get(id);
          },
        }),
        permissions: Object.freeze([...record.definition.permissions]),
        hasPermission(permission) {
          return record.definition.permissions.includes(permission);
        },
        requirePermission(permission) {
          return requirePermission(record, permission);
        },
        settings: createSettings(record),
        events: Object.freeze({
          on(name, handler) {
            return subscribe(record, String(name), handler);
          },
          emit(name, payload) {
            requirePermission(record, 'events:emit');
            if (record.status !== 'starting' && record.status !== 'active') {
              throw makeError('模块 ' + record.definition.id + ' 当前不能发布事件。');
            }
            return emitEvent(String(name), payload, record.definition.id);
          },
        }),
        modules: Object.freeze({
          getAPI(targetId) {
            const id = String(targetId || '');
            if (!allowedTargets.has(id)) {
              throw makeError('模块 ' + record.definition.id + ' 未声明对模块 ' + id + ' 的依赖。');
            }
            const target = requireRecord(id);
            if (target.status !== 'active') throw makeError('依赖模块尚未运行：' + id);
            return target.publicApi;
          },
          getStatus(targetId) {
            if (!allowedTargets.has(String(targetId || ''))) throw makeError('未声明模块依赖。');
            return snapshot(requireRecord(targetId));
          },
        }),
      });
    }
  
    function resolveOrder(id) {
      const order = [];
      const visited = new Set();
      const visiting = new Set();
      function visit(currentId) {
        if (visited.has(currentId)) return;
        if (visiting.has(currentId)) throw makeError('检测到模块依赖环：' + currentId);
        const record = requireRecord(currentId);
        visiting.add(currentId);
        if (record.definition.parentId) visit(record.definition.parentId);
        for (const dependency of record.definition.dependencies) visit(dependency);
        visiting.delete(currentId);
        visited.add(currentId);
        order.push(currentId);
      }
      visit(String(id));
      return order;
    }
  
    function orderedSubset(ids) {
      const subset = ids instanceof Set ? ids : new Set(ids);
      const result = [];
      const visited = new Set();
      const visiting = new Set();
      function visit(id) {
        if (!subset.has(id) || visited.has(id)) return;
        if (visiting.has(id)) throw makeError('检测到模块依赖环：' + id);
        const record = modules.get(id);
        if (!record) return;
        visiting.add(id);
        if (record.definition.parentId) visit(record.definition.parentId);
        for (const dependency of record.definition.dependencies) visit(dependency);
        visiting.delete(id);
        visited.add(id);
        result.push(id);
      }
      for (const id of subset) visit(id);
      return result;
    }
  
    function collectCascade(id) {
      requireRecord(id);
      const affected = new Set([String(id)]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const record of modules.values()) {
          const definition = record.definition;
          if (affected.has(definition.id)) continue;
          if ((definition.parentId && affected.has(definition.parentId)) ||
              definition.dependencies.some(dependency => affected.has(dependency))) {
            affected.add(definition.id);
            changed = true;
          }
        }
      }
      return affected;
    }
  
    function invokeSync(callback, receiver, args, details) {
      if (typeof callback !== 'function') return;
      try {
        const result = callback.apply(receiver, args);
        if (result && typeof result.then === 'function') {
          result.catch(error => report(error, details));
          report(makeError('模块 destroy/cleanup 必须同步完成，不能返回 Promise。'), details);
        }
      } catch (error) {
        report(error, details);
      }
    }
  
    function clearSubscriptions(record) {
      for (const unsubscribe of [...record.subscriptions]) {
        try { unsubscribe(); } catch {}
      }
      record.subscriptions.clear();
    }
  
    function cleanupReturnedValue(record, result, details) {
      const cleanup = typeof result === 'function'
        ? result
        : (result && typeof result.destroy === 'function' ? result.destroy : null);
      if (cleanup && !(record.initCleanupDone && cleanup === record.definition.destroy)) invokeSync(cleanup, result, [], details);
      if (record.definition.destroy && record.definition.destroy !== cleanup && !record.initCleanupDone) {
        invokeSync(record.definition.destroy, result, [record.context], details);
      }
    }
  
    function stopRecordSync(record, reason = 'stop') {
      const previousStatus = record.status;
      if (previousStatus === 'starting') {
        record.stopRequested = true;
        try { record.controller?.abort(); } catch {}
        clearSubscriptions(record);
        record.serviceViews.clear();
        if (record.definition.destroy && !record.initCleanupDone) {
          invokeSync(record.definition.destroy, null, [record.context, makeError('模块初始化期间收到停止请求。')], {
            type: 'module-init-stop', id: record.definition.id,
          });
          record.initCleanupDone = true;
        }
        record.status = 'stopping';
        return;
      }
      if (previousStatus !== 'active' && previousStatus !== 'failed') {
        record.serviceViews.clear();
        record.status = destroyed ? 'destroyed' : 'registered';
        return;
      }
      record.status = 'stopping';
      emitEvent('module:stopping', snapshot(record), record.definition.id);
      try { record.controller?.abort(); } catch {}
      clearSubscriptions(record);
      const details = { type: 'module-cleanup', id: record.definition.id, reason };
      invokeSync(record.cleanup, record.instance, [record.context], details);
      if (record.definition.destroy && record.definition.destroy !== record.cleanup && !record.initCleanupDone) {
        invokeSync(record.definition.destroy, record.instance, [record.context], details);
      }
      record.serviceViews.clear();
      record.instance = null;
      record.publicApi = null;
      record.cleanup = null;
      record.context = null;
      record.controller = null;
      record.startedAt = null;
      record.stopRequested = false;
      record.initCleanupDone = false;
      record.status = destroyed ? 'destroyed' : 'registered';
      emitEvent('module:stopped', snapshot(record), record.definition.id);
    }
  
    async function startInternal(id) {
      assertAlive();
      const order = resolveOrder(id);
      const startedHere = [];
      try {
        for (const currentId of order) {
          assertAlive();
          const record = requireRecord(currentId);
          if (record.status === 'active') continue;
          if (record.status === 'starting' || record.status === 'stopping') {
            throw makeError('模块正处于生命周期转换中：' + currentId);
          }
          if (!AbortControllerCtor) throw makeError('当前宿主不支持 AbortController，无法安全启动模块。');
          record.generation += 1;
          record.serviceViews.clear();
          record.status = 'starting';
          record.error = null;
          record.stopRequested = false;
          record.initCleanupDone = false;
          record.controller = new AbortControllerCtor();
          record.context = createContext(record);
          emitEvent('module:starting', snapshot(record), currentId);
          let result;
          try {
            result = await record.definition.init(record.context);
          } catch (error) {
            const cancelled = destroyed || record.controller.signal.aborted || record.stopRequested;
            clearSubscriptions(record);
            try { record.controller?.abort(); } catch {}
            record.serviceViews.clear();
            if (record.definition.destroy && !record.initCleanupDone) {
              invokeSync(record.definition.destroy, null, [record.context, error], {
                type: 'module-init-rollback', id: currentId,
              });
            }
            record.initCleanupDone = true;
            record.status = destroyed ? 'destroyed' : 'failed';
            record.error = errorText(error);
            record.controller = null;
            record.context = null;
            if (!cancelled) {
              report(error, { type: 'module-init', id: currentId });
              emitEvent('module:failed', snapshot(record), currentId);
            }
            throw error;
          }
          if (destroyed || record.controller.signal.aborted || record.stopRequested) {
            cleanupReturnedValue(record, result, { type: 'module-init-cancel', id: currentId });
            clearSubscriptions(record);
            record.serviceViews.clear();
            record.initCleanupDone = true;
            record.instance = null;
            record.publicApi = null;
            record.cleanup = null;
            record.context = null;
            record.controller = null;
            record.status = destroyed ? 'destroyed' : 'registered';
            throw makeError('模块初始化已取消：' + currentId);
          }
          record.instance = result && typeof result === 'object' ? result : null;
          record.cleanup = typeof result === 'function'
            ? result
            : (result && typeof result.destroy === 'function' ? result.destroy : null);
          record.publicApi = result && typeof result === 'object' && Object.prototype.hasOwnProperty.call(result, 'api')
            ? result.api
            : (result && typeof result === 'object' ? result : result);
          record.status = 'active';
          record.startedAt = new Date().toISOString();
          startedHere.push(record);
          emitEvent('module:started', snapshot(record), currentId);
        }
        return requireRecord(id).publicApi;
      } catch (error) {
        for (const record of startedHere.reverse()) stopRecordSync(record, 'start-rollback');
        throw error;
      }
    }
  
    function stopInternal(id) {
      const affected = collectCascade(id);
      const order = orderedSubset(affected).reverse();
      for (const currentId of order) stopRecordSync(requireRecord(currentId), 'cascade-stop');
      return order.map(currentId => snapshot(requireRecord(currentId)));
    }
  
    function enqueue(task) {
      const pending = operationQueue.then(task, task);
      operationQueue = pending.catch(() => undefined);
      return pending;
    }
  
    function register(input) {
      assertAlive();
      const definition = normalizeDefinition(input);
      if (modules.has(definition.id)) throw makeError('模块 ID 已注册：' + definition.id);
      assertReferences(definition);
      const record = createRecord(definition);
      modules.set(definition.id, record);
      emitEvent('module:registered', snapshot(record), definition.id);
      return snapshot(record);
    }
  
    function get(id) {
      const record = modules.get(String(id));
      return record ? snapshot(record) : null;
    }
  
    function getAPI(id) {
      const record = modules.get(String(id));
      if (!record || record.status !== 'active') return null;
      return record.publicApi;
    }
  
    function list() {
      return [...modules.values()].map(snapshot);
    }
  
    function has(id) {
      return modules.has(String(id));
    }
  
    function start(id) {
      return enqueue(() => startInternal(String(id)));
    }
  
    function stop(id) {
      return enqueue(() => {
        if (destroyed) return [];
        return stopInternal(String(id));
      });
    }
  
    function unregister(id, options = {}) {
      return enqueue(() => {
        assertAlive();
        const affected = collectCascade(String(id));
        if (affected.size > 1 && options.cascade !== true) {
          throw makeError('模块仍被子模块或依赖模块引用；如需级联卸载，请显式设置 cascade: true。');
        }
        const order = orderedSubset(affected).reverse();
        for (const currentId of order) {
          const record = requireRecord(currentId);
          stopRecordSync(record, 'unregister');
          modules.delete(currentId);
          emitEvent('module:unregistered', { id: currentId }, currentId);
        }
        return true;
      });
    }
  
    function replace(input) {
      return enqueue(async () => {
        assertAlive();
        const definition = normalizeDefinition(input);
        const oldRecord = requireRecord(definition.id);
        assertReferences(definition, definition.id);
        const affected = collectCascade(definition.id);
        const activeIds = orderedSubset(affected).filter(id => requireRecord(id).status === 'active');
        stopInternal(definition.id);
        modules.set(definition.id, createRecord(definition));
        try {
          for (const id of activeIds) await startInternal(id);
          emitEvent('module:replaced', snapshot(requireRecord(definition.id)), definition.id);
          return snapshot(requireRecord(definition.id));
        } catch (updateError) {
          try { stopInternal(definition.id); } catch (cleanupError) {
            report(cleanupError, { type: 'module-replace-cleanup', id: definition.id });
          }
          modules.set(definition.id, oldRecord);
          let rollbackError = null;
          try {
            for (const id of activeIds) await startInternal(id);
          } catch (error) {
            rollbackError = error;
            report(error, { type: 'module-replace-rollback', id: definition.id });
          }
          if (rollbackError) {
            throw makeError('模块更新失败，旧模块已恢复注册，但重新启动失败。更新错误：' +
              errorText(updateError) + '；回滚错误：' + errorText(rollbackError), updateError);
          }
          throw makeError('模块更新失败，已恢复旧版本 ' + oldRecord.definition.version + '。' +
            errorText(updateError), updateError);
        }
      });
    }
  
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      const ids = new Set(modules.keys());
      const order = orderedSubset(ids).reverse();
      for (const id of order) stopRecordSync(requireRecord(id), 'kernel-destroy');
      for (const record of modules.values()) {
        if (record.status === 'starting' || record.status === 'stopping') {
          try { record.controller?.abort(); } catch {}
          record.status = 'destroyed';
        }
      }
      listeners.clear();
      return true;
    }
  
    const api = Object.freeze({
      version: KERNEL_VERSION,
      apiVersion: API_VERSION,
      coreVersion,
      register,
      start,
      stop,
      unregister,
      replace,
      get,
      getAPI,
      list,
      has,
      destroy,
      get destroyed() { return destroyed; },
      events: Object.freeze({
        on(name, handler) { return subscribe(null, String(name), handler); },
        emit(name, payload) {
          const eventName = String(name);
          if (!eventPattern.test(eventName)) throw makeError('无效事件名称：' + eventName);
          assertAlive();
          return emitEvent(eventName, payload, 'core');
        },
      }),
    });
  
    return api;
  }
  
    return { createModuleKernel };
  })();
  /* TLE_MODULE_KERNEL_END */

  /* TLE_MODULE_LOADER_START */
  const TLEModuleLoaderBundle = (() => {
  function createModuleLoader(options = {}) {
    const PROJECT = 'Tavern Layout Engine';
    const ROOT = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
    const ID_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
    const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
    const PERMISSION_PATTERN = /^[a-z][a-z0-9-]*(?::[a-z][a-z0-9-]*){0,2}$/;
    const MAX_MANIFEST_BYTES = 256 * 1024;
    const MAX_MODULE_BYTES = 1024 * 1024;
    const channel = options.channel === 'test' ? 'test' : 'stable';
    const kernel = options.kernel;
    if (!kernel || typeof kernel.register !== 'function' || typeof kernel.start !== 'function') {
      throw new Error('[TLE Module Loader] 缺少有效的 Module Kernel。');
    }
    const URLCtor = options.URL || (typeof URL === 'function' ? URL : null);
    const BlobCtor = options.Blob || (typeof Blob === 'function' ? Blob : null);
    const AbortControllerCtor = options.AbortController || (typeof AbortController === 'function' ? AbortController : null);
    const TextEncoderCtor = options.TextEncoder || (typeof TextEncoder === 'function' ? TextEncoder : null);
    const cryptoProvider = options.crypto || (typeof crypto !== 'undefined' ? crypto : null);
    const indexedDBProvider = options.indexedDB || (typeof indexedDB !== 'undefined' ? indexedDB : null);
    const fetcher = options.fetch || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    const setTimer = options.setTimeout || (typeof setTimeout === 'function' ? setTimeout : null);
    const clearTimer = options.clearTimeout || (typeof clearTimeout === 'function' ? clearTimeout : null);
    const timeoutMs = Number.isFinite(options.timeoutMs) ? Math.max(1000, options.timeoutMs) : 15000;
    const dbName = String(options.dbName || 'TLE_Core_Module_Cache');
    const dbVersion = 1;
    const fallbackDefinitions = new Map();
    const loadedDefinitions = new Map();
    const memory = {
      modules: new Map(),
      manifests: new Map(),
      states: new Map(),
    };
    const controller = AbortControllerCtor ? new AbortControllerCtor() : null;
    let dbPromise = null;
    let dbInstance = null;
    let persistentCache = false;
    let destroyed = false;
    let started = false;
    let startPromise = null;
    let operationQueue = Promise.resolve();
    let currentManifest = null;
    let lastError = null;
  
    const manifestUrl = String(options.manifestUrl || (
      channel === 'test'
        ? ROOT + 'main/modules/test.json'
        : ROOT + 'main/modules/stable-v2.json'
    ));
  
    function report(error, details = {}) {
      const normalized = error instanceof Error ? error : new Error(String(error));
      lastError = {
        message: String(normalized.message || normalized).slice(0, 1200),
        details,
        at: new Date().toISOString(),
      };
      try { options.onError?.(normalized, details); } catch {}
    }
  
    function assertAlive() {
      if (destroyed) throw new Error('[TLE Module Loader] Loader 已销毁。');
    }
  
    function enqueue(task) {
      const pending = operationQueue.then(task, task);
      operationQueue = pending.catch(() => undefined);
      return pending;
    }
  
    function encodeUtf8(value) {
      if (TextEncoderCtor) return new TextEncoderCtor().encode(value);
      const binary = unescape(encodeURIComponent(value));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes;
    }
  
    function sha256Fallback(bytes) {
      const K = [
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
      ];
      const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
      const bitLength = bytes.length * 8;
      const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
      const data = new Uint8Array(paddedLength);
      data.set(bytes);
      data[bytes.length] = 0x80;
      for (let i = 0; i < 8; i++) data[paddedLength - 1 - i] = Math.floor(bitLength / (2 ** (8 * i))) & 0xff;
      const w = new Uint32Array(64);
      const rotr = (x, n) => (x >>> n) | (x << (32 - n));
      for (let offset = 0; offset < paddedLength; offset += 64) {
        for (let i = 0; i < 16; i++) {
          const j = offset + i * 4;
          w[i] = ((data[j] << 24) | (data[j + 1] << 16) | (data[j + 2] << 8) | data[j + 3]) >>> 0;
        }
        for (let i = 16; i < 64; i++) {
          const x = w[i - 15], y = w[i - 2];
          const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
          const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
        for (let i = 0; i < 64; i++) {
          const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
          const ch = (e & f) ^ (~e & g);
          const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
          const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
          const maj = (a & b) ^ (a & c) ^ (b & c);
          const t2 = (S0 + maj) >>> 0;
          h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
        }
        H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
        H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
      }
      return H.map(value => value.toString(16).padStart(8, '0')).join('');
    }
  
    async function sha256(source) {
      const bytes = encodeUtf8(source);
      if (cryptoProvider?.subtle?.digest) {
        try {
          const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
          const digest = await cryptoProvider.subtle.digest('SHA-256', buffer);
          return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
        } catch (error) {
          report(error, { type: 'sha256-webcrypto-fallback' });
        }
      }
      return sha256Fallback(bytes);
    }
  
    function validateManifestUrl() {
      if (!URLCtor) throw new Error('当前宿主缺少 URL API。');
      const url = new URLCtor(manifestUrl);
      if (url.protocol !== 'https:' || url.origin !== 'https://raw.githubusercontent.com' ||
          url.username || url.password || url.search || url.hash) {
        throw new Error('Manifest URL 必须来自受信任的 GitHub Raw HTTPS 地址。');
      }
      const match = /^\/jerinmiss620-web\/Tavern-Layout-Engine\/(main|[a-f0-9]{40}|feature\/[A-Za-z0-9._-]+|integration\/[A-Za-z0-9._-]+)\/modules\/(stable|stable-v2|test)\.json$/.exec(url.pathname);
      const manifestChannel = match?.[2] === 'test' ? 'test' : 'stable';
      if (!match || manifestChannel !== channel || (match[1].startsWith('integration/') && channel !== 'test')) throw new Error('Manifest URL 路径与仓库或更新通道不匹配。');
      return url.href;
    }
  
    function validateEntry(input, ids) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('模块清单条目必须是对象。');
      const id = String(input.id || '');
      const name = String(input.name || '');
      const version = String(input.version || '');
      const apiVersion = Number(input.api_version);
      const settingsSchemaVersion = Number(input.settings_schema_version);
      const sourceCommit = String(input.source_commit || '');
      const sourcePath = String(input.source_path || '');
      const sourceUrl = String(input.source_url || '');
      const hash = String(input.sha256 || '');
      const sizeBytes = Number(input.size_bytes);
      const parentId = input.parent_id === null ? null : String(input.parent_id || '');
      const dependencies = input.dependencies;
      const permissions = input.permissions;
      if (!ID_PATTERN.test(id) || ids.has(id)) throw new Error('模块 ID 无效或重复：' + id);
      if (!name || name.length > 100) throw new Error('模块名称无效：' + id);
      if (!VERSION_PATTERN.test(version)) throw new Error('模块 SemVer 无效：' + id);
      if (!Number.isInteger(apiVersion) || apiVersion < 1 || apiVersion > kernel.apiVersion) {
        throw new Error('模块 Core API 版本不兼容：' + id);
      }
      if (!Number.isInteger(settingsSchemaVersion) || settingsSchemaVersion < 1) {
        throw new Error('模块设置 Schema 版本无效：' + id);
      }
      if (!/^[a-f0-9]{40}$/.test(sourceCommit)) throw new Error('模块 Commit 必须是完整的 40 位 SHA：' + id);
      if (!sourcePath || sourcePath.startsWith('/') || sourcePath.includes('\\') ||
          !/^[A-Za-z0-9._/-]+$/.test(sourcePath) ||
          sourcePath.split('/').some(part => !part || part === '.' || part === '..')) {
        throw new Error('模块源码路径无效：' + id);
      }
      if (hash !== hash.toLowerCase() || !/^[a-f0-9]{64}$/.test(hash)) throw new Error('模块 SHA-256 格式无效：' + id);
      if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_MODULE_BYTES) {
        throw new Error('模块源码字节数超出限制：' + id);
      }
      if (parentId !== null && !ID_PATTERN.test(parentId)) throw new Error('模块父级 ID 无效：' + id);
      if (!Array.isArray(dependencies) || !Array.isArray(permissions)) throw new Error('模块依赖与权限必须是数组：' + id);
      if (dependencies.some(value => typeof value !== 'string' || !ID_PATTERN.test(value) || value === id) ||
          new Set(dependencies).size !== dependencies.length) throw new Error('模块依赖列表无效：' + id);
      if (permissions.some(value => typeof value !== 'string' || !PERMISSION_PATTERN.test(value)) ||
          new Set(permissions).size !== permissions.length) throw new Error('模块权限列表无效：' + id);
      if (typeof input.enabled_by_default !== 'boolean') throw new Error('模块 enabled_by_default 必须是布尔值：' + id);
      const expectedUrl = ROOT + sourceCommit + '/' + sourcePath;
      if (sourceUrl !== expectedUrl) throw new Error('模块源码 URL 必须精确绑定 Commit 与路径：' + id);
      const parsedUrl = new URLCtor(sourceUrl);
      if (parsedUrl.protocol !== 'https:' || parsedUrl.origin !== 'https://raw.githubusercontent.com' ||
          parsedUrl.username || parsedUrl.password || parsedUrl.search || parsedUrl.hash) {
        throw new Error('模块源码 URL 来源无效：' + id);
      }
      return {
        id, name, version, apiVersion, settingsSchemaVersion,
        sourceCommit, sourcePath, sourceUrl, sha256: hash, sizeBytes,
        parentId, dependencies: [...dependencies], permissions: [...permissions],
        enabledByDefault: input.enabled_by_default,
      };
    }
  
    function validateManifest(raw) {
      if (typeof raw !== 'string' || encodeUtf8(raw).byteLength > MAX_MANIFEST_BYTES) {
        throw new Error('Manifest 缺失或超过大小限制。');
      }
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data) ||
          data.schema_version !== 1 || data.project !== PROJECT ||
          data.channel !== channel || !Number.isInteger(data.core_api_version) ||
          data.core_api_version < 1 || data.core_api_version > kernel.apiVersion ||
          !Array.isArray(data.modules) || data.modules.length > 100) {
        throw new Error('Manifest 结构、通道或 Core API 版本不兼容。');
      }
      const ids = new Set();
      const entries = data.modules.map(item => {
        const entry = validateEntry(item, ids);
        if (entry.apiVersion > data.core_api_version) {
          throw new Error('模块 API 版本不能高于 Manifest 声明的 Core API 版本：' + entry.id);
        }
        ids.add(entry.id);
        return entry;
      });
      const byId = new Map(entries.map(entry => [entry.id, entry]));
      const order = [];
      const visited = new Set();
      const visiting = new Set();
      function visit(id) {
        if (visited.has(id)) return;
        if (visiting.has(id)) throw new Error('Manifest 存在模块依赖环：' + id);
        const entry = byId.get(id);
        if (!entry) throw new Error('Manifest 引用了不存在的模块：' + id);
        visiting.add(id);
        const references = [entry.parentId, ...entry.dependencies].filter(Boolean);
        for (const reference of references) {
          if (!byId.has(reference)) throw new Error('模块 ' + id + ' 引用了未列入 Manifest 的依赖：' + reference);
          visit(reference);
        }
        visiting.delete(id);
        visited.add(id);
        order.push(entry);
      }
      for (const entry of entries) visit(entry.id);
      return {
        schemaVersion: 1,
        channel,
        coreApiVersion: data.core_api_version,
        entries,
        byId,
        order,
        raw,
      };
    }
  
    async function openDatabase() {
      if (!indexedDBProvider?.open || destroyed) return null;
      if (dbPromise) return dbPromise;
      dbPromise = new Promise((resolve, reject) => {
        const request = indexedDBProvider.open(dbName, dbVersion);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('modules')) db.createObjectStore('modules', { keyPath: 'key' });
          if (!db.objectStoreNames.contains('manifests')) db.createObjectStore('manifests', { keyPath: 'key' });
          if (!db.objectStoreNames.contains('states')) db.createObjectStore('states', { keyPath: 'key' });
        };
        request.onsuccess = () => {
          dbInstance = request.result;
          dbInstance.onversionchange = () => dbInstance?.close();
          persistentCache = true;
          resolve(dbInstance);
        };
        request.onerror = () => reject(request.error || new Error('IndexedDB 打开失败。'));
        request.onblocked = () => reject(new Error('IndexedDB 被其他页面阻塞。'));
      }).catch(error => {
        report(error, { type: 'indexeddb-open' });
        dbPromise = null;
        return null;
      });
      return dbPromise;
    }
  
    async function idbRequest(storeName, mode, operation, key, value) {
      const db = await openDatabase();
      if (!db) return undefined;
      return new Promise((resolve, reject) => {
        let result;
        let request;
        const transaction = db.transaction(storeName, mode);
        const store = transaction.objectStore(storeName);
        try {
          if (operation === 'get') request = store.get(key);
          else if (operation === 'put') request = store.put(value);
          else if (operation === 'delete') request = store.delete(key);
          else if (operation === 'getAll') request = store.getAll();
          else throw new Error('未知 IndexedDB 操作：' + operation);
        } catch (error) {
          reject(error);
          return;
        }
        request.onsuccess = () => { result = request.result; };
        request.onerror = () => reject(request.error || new Error('IndexedDB 请求失败。'));
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = () => reject(transaction.error || new Error('IndexedDB 事务失败。'));
        transaction.onabort = () => reject(transaction.error || new Error('IndexedDB 事务中止。'));
      });
    }
  
    async function storeGet(storeName, key) {
      try {
        const value = await idbRequest(storeName, 'readonly', 'get', key);
        if (value !== undefined) return value || null;
      } catch (error) {
        report(error, { type: 'indexeddb-read', store: storeName });
      }
      return memory[storeName].get(key) || null;
    }
  
    async function storePut(storeName, record) {
      memory[storeName].set(record.key, record);
      try { await idbRequest(storeName, 'readwrite', 'put', null, record); }
      catch (error) { report(error, { type: 'indexeddb-write', store: storeName }); }
      return true;
    }
  
    async function storeDelete(storeName, key) {
      memory[storeName].delete(key);
      try { await idbRequest(storeName, 'readwrite', 'delete', key); }
      catch (error) { report(error, { type: 'indexeddb-delete', store: storeName }); }
    }
  
    async function storeGetAll(storeName) {
      try {
        const values = await idbRequest(storeName, 'readonly', 'getAll');
        if (Array.isArray(values)) {
          for (const value of values) memory[storeName].set(value.key, value);
          return values;
        }
      } catch (error) {
        report(error, { type: 'indexeddb-list', store: storeName });
      }
      return [...memory[storeName].values()];
    }
  
    function stateKey(id) {
      return channel + ':' + id;
    }
  
    function moduleKey(id, version) {
      return channel + ':' + id + ':' + version;
    }
  
    async function readState(id) {
      return (await storeGet('states', stateKey(id))) || {
        key: stateKey(id), channel, id, installed: null, disabled: false,
        activeVersion: null, lastKnownGoodVersion: null, lastKnownGoodSha256: null,
        lastKnownGoodCommit: null, previousVersion: null, pendingVersion: null, updatedAt: null,
      };
    }
  
    async function writeState(id, patch) {
      const previous = await readState(id);
      const next = { ...previous, ...patch, key: stateKey(id), channel, id, updatedAt: new Date().toISOString() };
      await storePut('states', next);
      return next;
    }
  
    function downloadRoutes(url) {
      const originalUrl = String(url || '');
      if (!originalUrl.startsWith(ROOT)) throw new Error('下载来源仓库不受信任。');
      const remainder = originalUrl.slice(ROOT.length);
      const queryIndex = remainder.indexOf('?');
      const pathname = queryIndex < 0 ? remainder : remainder.slice(0, queryIndex);
      const query = queryIndex < 0 ? '' : remainder.slice(queryIndex);
      const match = /^(main|[a-f0-9]{40})\/(.+)$/.exec(pathname);
      const official = { url: originalUrl, label: 'GitHub Raw', timeout: timeoutMs };
      // Branch names containing slashes (the historical Test channel) remain on
      // their canonical Raw URL. Stable manifests and immutable module commits
      // use CDN mirrors first, with the original pinned Raw URL as the final route.
      if (!match) return [official];
      const [, ref, path] = match;
      if (!/^(?:modules\/(?:stable|test)\.json|modules\/src\/[A-Za-z0-9._-]+\.js)$/.test(path)) {
        return [official];
      }
      const cdnPath = 'jerinmiss620-web/Tavern-Layout-Engine@' + ref + '/' + path + query;
      const cdnRoutes = [
        { url: 'https://cdn.jsdelivr.net/gh/' + cdnPath, label: 'jsDelivr', timeout: Math.min(timeoutMs, 8000) },
        { url: 'https://fastly.jsdelivr.net/gh/' + cdnPath, label: 'Fastly', timeout: Math.min(timeoutMs, 8000) },
      ];
      // A mutable main-branch manifest must not be accepted from a stale CDN edge.
      // Use cache-busted GitHub Raw first; immutable module sources still prefer CDN mirrors.
      if (ref === 'main' && /^modules\/(?:stable|stable-v2|test)\.json$/.test(path)) {
        return [official, ...cdnRoutes];
      }
      return [...cdnRoutes, official];
    }
  
    async function fetchText(url, maxBytes) {
      assertAlive();
      if (!fetcher) throw new Error('当前宿主没有 fetch API。');
      if (!AbortControllerCtor || !controller) throw new Error('当前宿主缺少 AbortController。');
      let lastError = null;
      for (const route of downloadRoutes(url)) {
        assertAlive();
        const requestController = new AbortControllerCtor();
        const abort = () => requestController.abort();
        controller.signal.addEventListener('abort', abort, { once: true });
        let timedOut = false;
        const timer = setTimer
          ? setTimer(() => { timedOut = true; requestController.abort(); }, route.timeout)
          : null;
        try {
          const response = await fetcher(route.url, {
            method: 'GET', cache: 'no-store', credentials: 'omit',
            redirect: 'follow', signal: requestController.signal,
          });
          if (!response?.ok) throw new Error('HTTP ' + (response?.status || 'network error'));
          const body = await response.text();
          assertAlive();
          if (timedOut) throw new Error('模块下载超时。');
          const size = encodeUtf8(body).byteLength;
          if (size > maxBytes) throw new Error('下载内容超过大小限制：' + size);
          return body;
        } catch (error) {
          if (destroyed || controller.signal.aborted) throw error;
          lastError = new Error(route.label + ' 下载失败：' + (error?.message || error));
          report(lastError, { type: 'module-download-route', url: route.url });
        } finally {
          if (timer !== null && clearTimer) clearTimer(timer);
          controller.signal.removeEventListener('abort', abort);
        }
      }
      throw lastError || new Error('所有模块下载线路均不可用。');
    }
  
    async function verifySource(entry, source) {
      if (typeof source !== 'string') throw new Error('模块源码不是文本：' + entry.id);
      const bytes = encodeUtf8(source);
      if (bytes.byteLength !== entry.sizeBytes) {
        throw new Error('模块字节数不匹配：' + entry.id + '，期望 ' + entry.sizeBytes + '，实际 ' + bytes.byteLength);
      }
      const actual = await sha256(source);
      if (actual !== entry.sha256) throw new Error('模块 SHA-256 校验失败：' + entry.id);
      if (/^\s*import\s/m.test(source)) throw new Error('独立模块必须是自包含源码，不能包含静态 import：' + entry.id);
      return true;
    }
  
    async function getCachedModule(entry) {
      const key = moduleKey(entry.id, entry.version);
      const cached = await storeGet('modules', key);
      if (!cached) return null;
      if (cached.sha256 !== entry.sha256 || cached.sourceCommit !== entry.sourceCommit ||
          cached.sizeBytes !== entry.sizeBytes) {
        throw new Error('模块版本已绑定不同源码摘要，拒绝覆盖不可变版本：' + entry.id + '@' + entry.version);
      }
      try {
        await verifySource(entry, cached.source);
        return cached;
      } catch (error) {
        report(error, { type: 'module-cache-corrupt', id: entry.id, version: entry.version });
        await storeDelete('modules', key);
        return null;
      }
    }
  
    async function downloadModule(entry) {
      const state = await readState(entry.id);
      if (state.lastKnownGoodVersion === entry.version &&
          ((state.lastKnownGoodSha256 && state.lastKnownGoodSha256 !== entry.sha256) ||
           (state.lastKnownGoodCommit && state.lastKnownGoodCommit !== entry.sourceCommit))) {
        throw new Error('已发布模块版本不可变；相同 SemVer 不允许更换 Commit 或摘要：' + entry.id + '@' + entry.version);
      }
      const cached = await getCachedModule(entry);
      if (cached) return cached;
      const source = await fetchText(entry.sourceUrl, MAX_MODULE_BYTES);
      await verifySource(entry, source);
      const record = {
        key: moduleKey(entry.id, entry.version),
        channel,
        id: entry.id,
        version: entry.version,
        sourceCommit: entry.sourceCommit,
        sha256: entry.sha256,
        sizeBytes: entry.sizeBytes,
        entry,
        source,
        verifiedAt: new Date().toISOString(),
      };
      await storePut('modules', record);
      return record;
    }
  
    async function getLastKnownGood(id) {
      const state = await readState(id);
      if (!state.lastKnownGoodVersion) return null;
      const cached = await storeGet('modules', moduleKey(id, state.lastKnownGoodVersion));
      if (!cached?.entry || typeof cached.source !== 'string') return null;
      if ((state.lastKnownGoodSha256 && cached.sha256 !== state.lastKnownGoodSha256) ||
          (state.lastKnownGoodCommit && cached.sourceCommit !== state.lastKnownGoodCommit)) return null;
      try {
        await verifySource(cached.entry, cached.source);
        return cached;
      } catch (error) {
        report(error, { type: 'module-lkg-corrupt', id, version: state.lastKnownGoodVersion });
        await storeDelete('modules', cached.key);
        return null;
      }
    }
  
    async function importSource(source, entry) {
      assertAlive();
      if (typeof options.importModule === 'function') return options.importModule(source);
      if (!BlobCtor || !URLCtor?.createObjectURL || !URLCtor?.revokeObjectURL) {
        throw new Error('当前宿主不支持经过校验的 Blob 模块加载。');
      }
      const blob = new BlobCtor([source], { type: 'text/javascript' });
      const objectUrl = URLCtor.createObjectURL(blob);
      try {
        // Only locally verified, manifest-pinned modules get an attribution identity.
        try { options.onVerifiedModuleSource?.(objectUrl, entry.id, entry.version); } catch {}
        return await import(objectUrl);
      } finally {
        URLCtor.revokeObjectURL(objectUrl);
      }
    }
  
    function makeDefinition(entry, factory) {
      if (typeof factory !== 'function') throw new Error('模块必须导出 default factory：' + entry.id);
      return {
        id: entry.id,
        name: entry.name,
        version: entry.version,
        apiVersion: entry.apiVersion,
        parentId: entry.parentId,
        dependencies: [...entry.dependencies],
        permissions: [...entry.permissions],
        settingsSchemaVersion: entry.settingsSchemaVersion,
        enabledByDefault: entry.enabledByDefault,
        init(context) {
          return factory(context);
        },
      };
    }
  
    async function activate(entry, source) {
      assertAlive();
      const namespace = await importSource(source, entry);
      const factory = namespace?.default || namespace?.createTLEModule;
      const definition = makeDefinition(entry, factory);
      const current = kernel.get(entry.id);
      const previousDefinition = loadedDefinitions.get(entry.id) || fallbackDefinitions.get(entry.id);
      const previousVersion = current?.version || null;
      if (current?.status === 'active') {
        await kernel.replace(definition);
      } else if (current) {
        await kernel.replace(definition);
        try {
          await kernel.start(entry.id);
        } catch (error) {
          if (previousDefinition) {
            try {
              await kernel.replace(previousDefinition);
              await kernel.start(entry.id);
            } catch (rollbackError) {
              report(rollbackError, { type: 'module-inactive-replace-rollback', id: entry.id });
            }
          }
          throw error;
        }
      } else {
        kernel.register(definition);
        try {
          await kernel.start(entry.id);
        } catch (error) {
          try { await kernel.unregister(entry.id); } catch {}
          throw error;
        }
      }
      loadedDefinitions.set(entry.id, definition);
      const state = await readState(entry.id);
      await writeState(entry.id, {
        installed: true,
        disabled: false,
        activeVersion: entry.version,
        previousVersion: state.lastKnownGoodVersion || previousVersion,
        lastKnownGoodVersion: entry.version,
        lastKnownGoodSha256: entry.sha256,
        lastKnownGoodCommit: entry.sourceCommit,
        pendingVersion: null,
      });
      return kernel.get(entry.id);
    }
  
    async function activateFallback(definition) {
      if (typeof definition.init !== 'function') throw new Error('内置回退模块缺少 init：' + definition.id);
      const state = await readState(definition.id);
      if (state.disabled || state.installed === false) return;
      if (!kernel.has(definition.id)) kernel.register(definition);
      loadedDefinitions.set(definition.id, definition);
      const current = kernel.get(definition.id);
      if (current?.status !== 'active') await kernel.start(definition.id);
      await writeState(definition.id, {
        installed: true,
        activeVersion: definition.version,
      });
    }
  
    async function loadManifest() {
      let networkError = null;
      try {
        const raw = await fetchText(manifestUrl + '?_tle=' + Date.now(), MAX_MANIFEST_BYTES);
        const parsed = validateManifest(raw);
        currentManifest = parsed;
        await storePut('manifests', {
          key: channel, channel, raw, verifiedAt: new Date().toISOString(),
        });
        return parsed;
      } catch (error) {
        networkError = error;
        report(error, { type: 'manifest-download-or-validation' });
      }
      const cached = await storeGet('manifests', channel);
      if (cached?.raw) {
        try {
          const parsed = validateManifest(cached.raw);
          currentManifest = parsed;
          return parsed;
        } catch (error) {
          report(error, { type: 'manifest-cache-invalid' });
        }
      }
      throw networkError || new Error('没有可用的 Manifest。');
    }
  
    async function computeDesired(parsed) {
      const desired = new Set();
      const visiting = new Set();
      const blocked = new Set();
      async function include(id) {
        if (desired.has(id)) return true;
        if (visiting.has(id)) throw new Error('模块依赖环：' + id);
        const entry = parsed.byId.get(id);
        if (!entry) return false;
        const state = await readState(id);
        if (state.disabled || state.installed === false) {
          blocked.add(id);
          return false;
        }
        visiting.add(id);
        const references = [entry.parentId, ...entry.dependencies].filter(Boolean);
        for (const reference of references) {
          if (!await include(reference)) {
            visiting.delete(id);
            blocked.add(id);
            return false;
          }
        }
        visiting.delete(id);
        desired.add(id);
        return true;
      }
      for (const entry of parsed.entries) {
        const state = await readState(entry.id);
        if (entry.enabledByDefault || state.installed === true) await include(entry.id);
      }
      return { desired, blocked };
    }
  
    async function activateLastKnownGood(id) {
      const cached = await getLastKnownGood(id);
      if (!cached) return false;
      const current = kernel.get(id);
      if (current?.status === 'active' && current.version === cached.version) return true;
      await activate(cached.entry, cached.source);
      return true;
    }
  
    async function startInternal() {
      assertAlive();
      for (const definition of fallbackDefinitions.values()) {
        try { await activateFallback(definition); }
        catch (error) { report(error, { type: 'fallback-start', id: definition.id }); }
      }
      let parsed;
      try {
        parsed = await loadManifest();
      } catch (error) {
        report(error, { type: 'manifest-unavailable' });
        return list();
      }
      const { desired } = await computeDesired(parsed);
      for (const entry of parsed.order) {
        if (!desired.has(entry.id)) continue;
        const before = kernel.get(entry.id);
        const state = await readState(entry.id);
        if (before?.status === 'active' && before.version === entry.version &&
            state.lastKnownGoodVersion === entry.version) continue;
        try {
          const record = await downloadModule(entry);
          await activate(entry, record.source);
        } catch (error) {
          report(error, { type: 'module-update', id: entry.id, version: entry.version });
          const after = kernel.get(entry.id);
          if (after?.status !== 'active') {
            try {
              if (!await activateLastKnownGood(entry.id)) {
                const fallback = fallbackDefinitions.get(entry.id);
                if (fallback) await activateFallback(fallback);
              }
            } catch (rollbackError) {
              report(rollbackError, { type: 'module-lkg-restore', id: entry.id });
            }
          } else {
            try { await activateLastKnownGood(entry.id); }
            catch (rollbackError) { report(rollbackError, { type: 'module-lkg-restore', id: entry.id }); }
          }
        }
      }
      for (const definition of fallbackDefinitions.values()) {
        if (parsed.byId.has(definition.id) && !desired.has(definition.id)) {
          const current = kernel.get(definition.id);
          if (current?.status === 'active') {
            try { await kernel.stop(definition.id); } catch (error) {
              report(error, { type: 'fallback-disabled-by-manifest', id: definition.id });
            }
          }
        }
      }
      return list();
    }
  
    async function updateInternal(id, refreshManifest = true) {
      assertAlive();
      if (refreshManifest || !currentManifest) await loadManifest();
      const entry = currentManifest?.byId.get(String(id));
      if (!entry) throw new Error('当前 Manifest 中不存在模块：' + id);
      const state = await readState(entry.id);
      const current = kernel.get(entry.id);
      if (state.installed === false || (!entry.enabledByDefault && state.installed !== true && current?.status !== 'active')) {
        throw new Error('模块尚未安装，请先启用：' + id);
      }
      if (current?.status === 'active' && current.version === entry.version &&
          state.lastKnownGoodVersion === entry.version) return current;
      const record = await downloadModule(entry);
      if (state.disabled || current?.status !== 'active') {
        await writeState(entry.id, { installed: true, pendingVersion: entry.version });
        return { pending: true, id: entry.id, version: entry.version };
      }
      return activate(entry, record.source);
    }
  
    async function enableInternal(id, stack = new Set(), isDependency = false, refreshManifest = true) {
      assertAlive();
      if (refreshManifest || !currentManifest) {
        try { await loadManifest(); } catch {}
      }
      const normalizedId = String(id);
      if (stack.has(normalizedId)) throw new Error('启用模块时检测到依赖环：' + normalizedId);
      stack.add(normalizedId);
      try {
        const state = await readState(normalizedId);
        if (isDependency && (state.disabled || state.installed === false)) {
          throw new Error('模块依赖当前被停用或已卸载：' + normalizedId);
        }
        const entry = currentManifest?.byId.get(normalizedId);
        if (entry) {
          const references = [entry.parentId, ...entry.dependencies].filter(Boolean);
          for (const dependencyId of references) {
            await enableInternal(dependencyId, stack, true, false);
          }
        }
        await writeState(normalizedId, { installed: true, disabled: false });
        const current = kernel.get(normalizedId);
        if (current?.status === 'active') return current;
        if (entry) {
          try {
            const record = await downloadModule(entry);
            return await activate(entry, record.source);
          } catch (error) {
            report(error, { type: 'module-enable', id: normalizedId });
            if (await activateLastKnownGood(normalizedId)) return kernel.get(normalizedId);
            const fallback = fallbackDefinitions.get(normalizedId);
            if (fallback) {
              await activateFallback(fallback);
              return kernel.get(normalizedId);
            }
            throw error;
          }
        }
        const fallback = fallbackDefinitions.get(normalizedId);
        if (!fallback) throw new Error('找不到可启用的模块：' + normalizedId);
        await activateFallback(fallback);
        return kernel.get(normalizedId);
      } finally {
        stack.delete(normalizedId);
      }
    }
  
    function isDependentOn(id, targetId, visited = new Set()) {
      if (id === targetId || visited.has(id)) return false;
      visited.add(id);
      const entry = currentManifest?.byId.get(id);
      if (!entry) return false;
      const references = [entry.parentId, ...entry.dependencies].filter(Boolean);
      if (references.includes(targetId)) return true;
      return references.some(reference => isDependentOn(reference, targetId, visited));
    }
  
    async function restartPreviouslyActiveDependents(targetId) {
      if (!currentManifest) return;
      for (const entry of currentManifest.order) {
        if (entry.id === targetId || !isDependentOn(entry.id, targetId)) continue;
        const state = await readState(entry.id);
        const runtime = kernel.get(entry.id);
        if (state.installed !== true || state.disabled || !state.activeVersion ||
            runtime?.status === 'active') continue;
        try {
          await enableInternal(entry.id, new Set(), false, false);
        } catch (error) {
          report(error, { type: 'module-dependent-restart', id: entry.id, dependency: targetId });
        }
      }
    }
  
    async function disableInternal(id) {
      assertAlive();
      const normalizedId = String(id);
      if (kernel.has(normalizedId)) await kernel.stop(normalizedId);
      await writeState(normalizedId, { installed: true, disabled: true, activeVersion: null });
      return true;
    }
  
    async function uninstallInternal(id) {
      assertAlive();
      const normalizedId = String(id);
      if (kernel.has(normalizedId)) await kernel.unregister(normalizedId);
      const records = await storeGetAll('modules');
      for (const record of records) {
        if (record.channel === channel && record.id === normalizedId) {
          await storeDelete('modules', record.key);
        }
      }
      await writeState(normalizedId, {
        installed: false,
        disabled: true,
        activeVersion: null,
        lastKnownGoodVersion: null,
        lastKnownGoodSha256: null,
        lastKnownGoodCommit: null,
        previousVersion: null,
        pendingVersion: null,
      });
      loadedDefinitions.delete(normalizedId);
      return true;
    }
  
    async function updateAllInternal() {
      assertAlive();
      await loadManifest();
      const { desired } = await computeDesired(currentManifest);
      const results = [];
      for (const entry of currentManifest.order) {
        if (!desired.has(entry.id)) continue;
        try { results.push({ id: entry.id, result: await updateInternal(entry.id, false) }); }
        catch (error) {
          report(error, { type: 'module-update-all', id: entry.id });
          results.push({ id: entry.id, error: String(error.message || error) });
        }
      }
      return results;
    }
  
    function list() {
      const ids = new Set([
        ...fallbackDefinitions.keys(),
        ...(currentManifest?.entries || []).map(entry => entry.id),
        ...kernel.list().map(item => item.id),
      ]);
      return Promise.all([...ids].map(async id => {
        const state = await readState(id);
        const runtime = kernel.get(id);
        const entry = currentManifest?.byId.get(id);
        return {
          id,
          name: entry?.name || runtime?.name || fallbackDefinitions.get(id)?.name || id,
          version: runtime?.version || entry?.version || fallbackDefinitions.get(id)?.version || null,
          availableVersion: entry?.version || null,
          status: state.installed === false ? 'uninstalled' : (state.disabled ? 'disabled' : (runtime?.status || 'not-loaded')),
          installed: state.installed === true || Boolean(runtime) ||
            (fallbackDefinitions.has(id) && state.installed !== false),
          enabled: !state.disabled && runtime?.status === 'active',
          lastKnownGoodVersion: state.lastKnownGoodVersion,
          previousVersion: state.previousVersion,
          pendingVersion: state.pendingVersion,
          error: runtime?.error || null,
        };
      }));
    }
  
    function getStatus() {
      return {
        channel,
        started,
        destroyed,
        persistentCache,
        manifestLoaded: Boolean(currentManifest),
        moduleCount: currentManifest?.entries.length || 0,
        lastError,
      };
    }
  
    function start() {
      assertAlive();
      if (startPromise) return startPromise;
      started = true;
      startPromise = enqueue(startInternal).catch(error => {
        startPromise = null;
        throw error;
      });
      return startPromise;
    }
  
    function refresh() {
      return enqueue(async () => {
        await loadManifest();
        return list();
      });
    }
  
    function update(id) {
      return enqueue(() => updateInternal(id, true));
    }
  
    function updateAll() {
      return enqueue(updateAllInternal);
    }
  
    function enable(id) {
      return enqueue(async () => {
        const result = await enableInternal(id);
        await restartPreviouslyActiveDependents(String(id));
        return result;
      });
    }
  
    function disable(id) {
      return enqueue(() => disableInternal(id));
    }
  
    function uninstall(id) {
      return enqueue(() => uninstallInternal(id));
    }
  
    function destroy() {
      if (destroyed) return false;
      destroyed = true;
      try { controller?.abort(); } catch {}
      try { dbInstance?.close(); } catch {}
      dbInstance = null;
      return true;
    }
  
    const fallbacks = Array.isArray(options.fallbackModules) ? options.fallbackModules : [];
    for (const definition of fallbacks) {
      if (!definition?.id || fallbackDefinitions.has(String(definition.id))) {
        throw new Error('[TLE Module Loader] 内置回退模块 ID 缺失或重复。');
      }
      fallbackDefinitions.set(String(definition.id), definition);
    }
    validateManifestUrl();
  
    return Object.freeze({
      channel,
      start,
      refresh,
      update,
      updateAll,
      enable,
      disable,
      uninstall,
      list,
      getStatus,
      destroy,
    });
  }
  
    return { createModuleLoader };
  })();
  /* TLE_MODULE_LOADER_END */
  /* TLE_PERFORMANCE_SAMPLER_START */
function createTLEPerformanceSampler(hostWindow, getCoreVersion = () => null) {
  const win = hostWindow || {};
  const perf = win.performance || null;
  let active = null;
  let longTaskObserver = null;
  let longAnimationFrameObserver = null;
  let generationCleanups = [];
  let consumeLongTasks = null;
  let consumeLongFrames = null;
  const verifiedModuleSources = new Map();

  const MAX_LONG_TASK_DETAILS = 200;
  const MAX_LONG_ANIMATION_FRAMES = 200;
  const MAX_TLE_ACTIVITY = 3000;
  const MAX_GENERATION_INTERVALS = 200;
  const MAX_GENERATION_SESSIONS = 100;
  const MAX_SOURCE_IDENTITIES = 256;
  const MAX_RANK_ROWS = 512;
  const MAX_WORST_DETAILS = 20;

  function now() {
    try {
      const value = Number(perf?.now?.());
      return Number.isFinite(value) ? value : Date.now();
    } catch { return Date.now(); }
  }

  function round(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
  }

  function readMemory() {
    try {
      const memory = perf?.memory;
      if (!memory) return null;
      return {
        usedJSHeapSize: Number(memory.usedJSHeapSize) || 0,
        totalJSHeapSize: Number(memory.totalJSHeapSize) || 0,
        jsHeapSizeLimit: Number(memory.jsHeapSizeLimit) || 0,
      };
    } catch { return null; }
  }

  function safeText(value, limit = 120) {
    return String(value || '').replace(/[\r\n\t]+/g, ' ').slice(0, limit);
  }

  function safeScriptSource(value) {
    if (!value) return '';
    try {
      const url = new URL(String(value), win.location?.href);
      if (/^(?:chrome|moz|safari-web|ms-browser)-extension:$/.test(url.protocol)) return '[browser-extension]';
      if (url.protocol === 'blob:') return '[blob-script]';
      if (url.protocol === 'data:') return '[inline-script]';
      if (url.protocol === 'file:') return '[local-file-script]';
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        const segments = url.pathname.split('/').filter(Boolean);
        const filename = segments.pop() || '';
        if (!/^[A-Za-z0-9_.-]{1,100}\.(?:js|mjs|cjs)$/i.test(filename)) return '[web-script]';
        const path = segments.slice(-3).filter(part => /^[A-Za-z0-9_.-]{1,64}$/.test(part) && !/[a-f0-9]{16,}/i.test(part));
        return '/' + [...path, filename].join('/');
      }
      return '[' + url.protocol.replace(':', '') + '-script]';
    } catch {
      return '[unavailable-script]';
    }
  }

  function safeInvoker(value) {
    const text = String(value || '');
    if (/^(?:https?:|blob:|data:|file:|chrome-extension:|moz-extension:|safari-web-extension:|ms-browser-extension:)/i.test(text)) return safeScriptSource(text);
    // Event target descriptors may include arbitrary element attributes. Never export them.
    return /^[A-Za-z_$][A-Za-z0-9_$.:-]{0,80}$/.test(text) ? text : '[redacted-invoker]';
  }

  function safeFunctionName(value) {
    const name = String(value || '');
    return /^[A-Za-z_$][A-Za-z0-9_$.]{0,100}$/.test(name) ? name : '[anonymous-or-redacted]';
  }

  // Only the verified TLE module loader registers its own Blob sources.
  function registerVerifiedModuleSource(url, id, version) {
    if (typeof url !== 'string' || !url.startsWith('blob:') || url.length > 2048 || !/^[a-z0-9][a-z0-9._-]{0,99}$/i.test(id) || !/^\d+\.\d+\.\d+$/.test(version)) return;
    if (verifiedModuleSources.size >= 256 && !verifiedModuleSources.has(url)) verifiedModuleSources.delete(verifiedModuleSources.keys().next().value);
    verifiedModuleSources.set(url, { moduleId: id, moduleVersion: version });
  }

  // Raw identifiers are private, bounded, sample-local and never serialized.
  function identifySource(value) {
    const raw = String(value || '');
    if (!raw) return { id: 'unavailable', source: '', owner: 'unknown', evidence: 'source-not-exposed' };
    const key = (/^https?:/i.test(raw) ? raw.split(/[?#]/, 1)[0] : raw).slice(0, 2048);
    const known = active.sourceIdentities.get(key);
    if (known) return known;
    if (active.sourceIdentities.size >= MAX_SOURCE_IDENTITIES) {
      active.sourceIdentityOverflow += 1;
      return { id: 'overflow', source: '[source-limit]', owner: 'unknown', evidence: 'identity-limit' };
    }
    const verified = verifiedModuleSources.get(raw);
    let source = safeScriptSource(raw);
    let owner = 'unknown', evidence = 'unresolved';
    try {
      const url = new URL(raw, win.location?.href);
      const path = url.pathname || '';
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        const sameOrigin = Boolean(url.origin && url.origin === new URL(win.location?.href).origin);
        if (/(?:^|\/)jerinmiss620-web\/Tavern-Layout-Engine(?:@[^/]+)?\//i.test(path) &&
            /^(?:raw\.githubusercontent\.com|cdn\.jsdelivr\.net|github\.com)$/i.test(url.hostname || '')) {
          owner = 'tle-repository'; evidence = 'repository-path';
        } else if (sameOrigin && /\/third-party\/JS-Slash-Runner\//i.test(path)) {
          owner = 'tavern-helper'; evidence = 'same-origin-helper-path';
        } else if (sameOrigin && /\/(?:extensions\/third-party|third-party|lighttavern\/modules)\//i.test(path)) {
          owner = 'extension'; evidence = 'same-origin-extension-path';
        } else if (sameOrigin && /^(?:\/scripts\/|\/lib\/|\/script\.js$|\/lib\.js$)/i.test(path)) {
          owner = 'host-or-library'; evidence = 'same-origin-host-path';
        } else { owner = 'web-script'; evidence = 'url-path-only'; }
      } else if (url.protocol === 'blob:') { evidence = 'opaque-blob-identity'; }
      else if (/extension:$/.test(url.protocol)) { owner = 'browser-extension'; evidence = 'extension-protocol'; }
    } catch {}
    if (verified) { source = '[TLE module] ' + verified.moduleId; owner = 'tle-module'; evidence = 'verified-loader-registration'; }
    const identity = { id: 's' + (active.sourceIdentities.size + 1), source, owner, evidence, ...(verified || {}) };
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
        key = '[overflow]';
        row = map.get(key);
        meta = { label: '[overflow]', evidence: 'rank-limit' };
      }
      if (!row) {
        row = { ...meta, calls: 0, totalDurationMs: 0, maxDurationMs: 0, forcedStyleAndLayoutMs: 0, pauseMs: 0,
          duringGenerationMs: 0, outsideGenerationMs: 0, unknownGenerationMs: 0 };
        map.set(key, row);
      }
    }
    row.calls += 1;
    row.totalDurationMs += duration;
    row.maxDurationMs = Math.max(row.maxDurationMs, duration);
    row.forcedStyleAndLayoutMs += forced;
    row.pauseMs += pause;
    row[during === true ? 'duringGenerationMs' : during === false ? 'outsideGenerationMs' : 'unknownGenerationMs'] += duration;
  }

  function rankRows(map, resolved) {
    return Array.from(map.values(), row => ({
      ...row,
      totalDurationMs: round(row.totalDurationMs), maxDurationMs: round(row.maxDurationMs),
      forcedStyleAndLayoutMs: round(row.forcedStyleAndLayoutMs), pauseMs: round(row.pauseMs),
      duringGenerationMs: round(row.duringGenerationMs),
      outsideGenerationMs: round(row.outsideGenerationMs + (resolved ? row.unknownGenerationMs : 0)),
      unknownGenerationMs: round(resolved ? 0 : row.unknownGenerationMs),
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
      const position = sourcePosition(script, 'sourceCharPosition');
      const line = sourcePosition(script, 'sourceLineNumber');
      const column = sourcePosition(script, 'sourceColumnNumber');
      const invokerType = safeText(script?.invokerType || 'unknown', 40);
      const invoker = safeInvoker(script?.invoker);
      const duration = Math.max(0, Number(script?.duration) || 0);
      const forced = Math.max(0, Number(script?.forcedStyleAndLayoutDuration) || 0);
      const pause = Math.max(0, Number(script?.pauseDuration) || 0);
      const meta = { sourceId: identity.id, source: identity.source, owner: identity.owner, evidence: identity.evidence, ...(identity.moduleId ? { moduleId: identity.moduleId, moduleVersion: identity.moduleVersion } : {}) };
      const functionMeta = { ...meta, function: fn, sourceCharPosition: position, sourceLineNumber: line, sourceColumnNumber: column };
      const functionKey = JSON.stringify([identity.id, fn, position, line, column]);
      addRank(active.sourceRanks, identity.id, meta, duration, forced, pause, during);
      addRank(active.ownerRanks, identity.owner, { owner: identity.owner }, duration, forced, pause, during);
      addRank(active.functionRanks, functionKey, functionMeta, duration, forced, pause, during);
      addRank(active.invokerRanks, JSON.stringify([identity.id, invokerType, invoker]), { ...meta, invokerType, invoker }, duration, forced, pause, during);
      attributed += duration; count += 1;
      active.attributionScriptCount += 1;
      active.attributionForcedLayoutMs += forced;
      active.attributionPauseMs += pause;
      if (keepScripts && (scripts.length < 8 || duration > scripts[scripts.length - 1].durationMs)) {
        scripts.push({ ...functionMeta, invokerType, invoker, durationMs: round(duration),
          executionOffsetMs: round((Number(script?.executionStart) || 0) - active.startedAtPerformance),
          forcedStyleAndLayoutDurationMs: round(forced), pauseDurationMs: round(pause) });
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
    const key = String(label || 'unnamed').slice(0, 100);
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
    addRank(active.tleSyncRanks, kind + ':' + String(label || 'unnamed'), { kind, label: String(label || 'unnamed').slice(0, 100) }, elapsed, 0, 0,
      isDuringGeneration(Number(startTime) || 0, (Number(startTime) || 0) + elapsed));
    if (!elapsed) return;
    const item = {
      kind,
      label: String(label || 'unnamed').slice(0, 100),
      startTime: Number(startTime) || 0,
      duration: elapsed,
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
    const groups = Object.create(null);
    for (const item of active.tleActivity) {
      active.overlapActivityEntriesInspected += 1;
      const overlap = Math.max(0, Math.min(endTime, item.startTime + item.duration) - Math.max(startTime, item.startTime));
      if (!overlap) continue;
      const key = item.kind + ':' + item.label;
      const row = groups[key] || (groups[key] = {
        kind: item.kind,
        label: item.label,
        calls: 0,
        overlapDurationMs: 0,
        maxOverlapDurationMs: 0,
      });
      row.calls += 1;
      row.overlapDurationMs += overlap;
      row.maxOverlapDurationMs = Math.max(row.maxOverlapDurationMs, overlap);
    }
    return Object.values(groups).map(row => ({
      ...row,
      overlapDurationMs: round(row.overlapDurationMs),
      maxOverlapDurationMs: round(row.maxOverlapDurationMs),
    })).sort((a, b) => b.overlapDurationMs - a.overlapDurationMs).slice(0, 12);
  }

  function isDuringGeneration(startTime, endTime) {
    // A successful listener subscription is not proof that a generation event
    // was actually received. Until the first real start event, classify as unknown.
    if (!active?.generationEventSubscriptionAvailable || active.generationStartedCount === 0) return null;
    for (const interval of active.generationIntervals) {
      if (interval.startTime < endTime && interval.endTime > startTime) return true;
    }
    if (active.generationStartTime !== null) {
      return active.generationStartTime < endTime && now() > startTime;
    }
    return false;
  }

  function closeGenerationInterval(endTime, completion = 'ended') {
    if (!active || active.generationStartTime === null) return;
    const startTime = active.generationStartTime;
    const end = Math.max(startTime, Number(endTime) || startTime);
    active.generationDurationMs += end - startTime;
    active.generationIntervals.push({ startTime, endTime: end });
    if (active.generationIntervals.length > MAX_GENERATION_INTERVALS) active.generationIntervals.shift();

    const current = active.currentGenerationSession;
    if (current) {
      current.endOffsetMs = round(end - active.startedAtPerformance);
      current.durationMs = round(end - startTime);
      current.completion = completion;
      active.generationSessions.push(current);
      if (active.generationSessions.length > MAX_GENERATION_SESSIONS) {
        active.generationSessions.shift();
        active.generationSessionsDropped += 1;
      }
    }

    active.generationStartTime = null;
    active.currentGenerationSession = null;
    if (completion === 'ended') active.generationEndedCount += 1;
    else if (completion === 'stopped') active.generationStoppedCount += 1;
    else active.generationInterruptedCount += 1;
  }

  function startGenerationInterval(type, dryRun) {
    if (!active) return;
    const generationType = String(type || 'unknown').toLowerCase();
    if (dryRun || generationType === 'quiet' || generationType === 'impersonate') return;
    const startTime = now();
    if (active.generationStartTime !== null) closeGenerationInterval(startTime, 'superseded');
    active.generationStartTime = startTime;
    active.generationStartedCount += 1;
    active.currentGenerationSession = {
      index: active.generationStartedCount,
      generationType: safeText(generationType, 32),
      startOffsetMs: round(startTime - active.startedAtPerformance),
      endOffsetMs: null,
      durationMs: null,
      streamEventCount: 0,
      firstStreamEventOffsetMs: null,
      lastStreamEventOffsetMs: null,
      completion: 'in-progress',
    };
  }

  function bindGenerationEvents() {
    generationCleanups = [];
    let context = null;
    try { context = win.SillyTavern?.getContext?.() || null; } catch {}
    const source = context?.eventSource;
    const types = context?.eventTypes || context?.event_types;
    const remove = source?.removeListener || source?.off;
    if (!source || typeof source.on !== 'function' || typeof remove !== 'function' || !types) return false;

    const add = (key, handler) => {
      const type = types[key];
      if (typeof type !== 'string' || !type) return false;
      try {
        source.on(type, handler);
        generationCleanups.push(() => {
          try { remove.call(source, type, handler); } catch {}
        });
        return true;
      } catch { return false; }
    };

    const started = add('GENERATION_STARTED', (type, _details, dryRun) => {
      startGenerationInterval(type, dryRun);
    });
    const ended = add('GENERATION_ENDED', () => {
      if (active) closeGenerationInterval(now(), 'ended');
    });
    const stopped = add('GENERATION_STOPPED', () => {
      if (active) closeGenerationInterval(now(), 'stopped');
    });
    active.streamEventTrackingAvailable = add('STREAM_TOKEN_RECEIVED', () => {
      if (!active) return;
      // Deliberately ignore the event payload (it can contain generated text).
      const time = now();
      active.streamEventCount += 1;
      if (active.firstStreamEventTime === null) active.firstStreamEventTime = time;
      active.lastStreamEventTime = time;
      const current = active.currentGenerationSession;
      if (current) {
        current.streamEventCount += 1;
        if (current.firstStreamEventOffsetMs === null) current.firstStreamEventOffsetMs = round(time - active.startedAtPerformance);
        current.lastStreamEventOffsetMs = round(time - active.startedAtPerformance);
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
      try { cleanup(); } catch {}
    }
  }

  function wrapObserver(label, callback) {
    if (typeof callback !== 'function') return callback;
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
        record('observers', label, elapsed, {
          records: Array.isArray(records) ? records.length : 0,
          addedNodes,
          removedNodes,
        });
        recordActivity('observer', label, started, elapsed);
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
    if (typeof callback !== 'function') throw new TypeError('Performance measure requires a callback.');
    if (!active) return callback();
    const session = active;
    const started = now();
    let result;
    try {
      result = callback();
    } catch (error) {
      const elapsed = now() - started;
      record('operations', label, elapsed);
      recordActivity('operation', label, started, elapsed);
      throw error;
    }
    const synchronousDuration = Math.max(0, now() - started);
    recordActivity('operation', label, started, synchronousDuration);
    const finish = () => { if (active === session) record('operations', label, now() - started); };
    if (result && typeof result.then === 'function') return result.then(
      value => { finish(); return value; },
      error => { finish(); throw error; },
    );
    finish();
    return result;
  }

  function getResources(startTime) {
    const entries = [];
    try {
      for (const item of perf?.getEntriesByType?.('resource') || []) {
        if (Number(item.startTime) < startTime) continue;
        let resourceUrl;
        try { resourceUrl = new URL(item.name, win.location?.href); } catch { continue; }
        const pathname = resourceUrl.pathname;
        const isTleRepositoryAsset = /(?:^|\/)jerinmiss620-web\/Tavern-Layout-Engine(?:@[^/]+)?\//i.test(pathname);
        const isTleNamedAsset = /(?:^|\/)TLE(?:[._/-]|$)/i.test(pathname);
        if (!isTleRepositoryAsset && !isTleNamedAsset) continue;
        entries.push({
          path: pathname.slice(-180),
          durationMs: round(item.duration),
          transferSize: Number(item.transferSize) || 0,
          decodedBodySize: Number(item.decodedBodySize) || 0,
        });
      }
    } catch {}
    return entries.slice(-80);
  }

  function navigationTiming() {
    try {
      const item = perf?.getEntriesByType?.('navigation')?.[0];
      if (!item) return null;
      return {
        responseEndMs: Math.round(Number(item.responseEnd) || 0),
        domContentLoadedMs: Math.round(Number(item.domContentLoadedEventEnd) || 0),
        loadEventMs: Math.round(Number(item.loadEventEnd) || 0),
        transferSize: Number(item.transferSize) || 0,
      };
    } catch { return null; }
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
      if (typeof Observer !== 'function') return;
      if (Array.isArray(Observer.supportedEntryTypes) && !Observer.supportedEntryTypes.includes('longtask')) return;
      consumeLongTasks = list => {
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

          const taskContext = safeText(entry.name || 'unknown', 40);
          addRank(active.taskContextRanks, taskContext, { context: taskContext }, duration, 0, 0, duringGeneration);
          if (worstCandidate(active.worstTasks, duration)) retainWorst(active.worstTasks, { offsetMs: round(startTime - active.startedAtPerformance), durationMs: round(duration), context: taskContext, duringGeneration });

          // Detail generation and its O(activity-count) overlap scan stop at the
          // report cap. Aggregate counts/durations continue for every entry.
          if (active.longTasks.length >= MAX_LONG_TASK_DETAILS) {
            active.longTaskDetailsDropped += 1;
            continue;
          }
          const attribution = Array.from(entry.attribution || []);
          pushBounded(active.longTasks, {
            offsetMs: round(startTime - active.startedAtPerformance),
            durationMs: round(duration),
            context: safeText(entry.name || 'unknown', 40),
            containerTypes: [...new Set(attribution.map(item => safeText(item?.containerType, 32)).filter(Boolean))],
            duringGeneration,
            tleActivity: summarizeOverlappingTLEActivity(startTime, endTime),
          }, MAX_LONG_TASK_DETAILS, 'longTaskDetailsDropped');
        }
        } finally { processingSession.longTaskObserverProcessingMs += Math.max(0, now() - processingStart); }
      };
      longTaskObserver = new Observer(consumeLongTasks);
      longTaskObserver.observe({ type: 'longtask', buffered: false });
      active.longTaskApiAvailable = true;
    } catch {
      try { longTaskObserver?.disconnect(); } catch {}
      longTaskObserver = null;
    }
  }

  function observeLongAnimationFrames() {
    try {
      const Observer = win.PerformanceObserver;
      if (typeof Observer !== 'function') return;
      const supported = Observer.supportedEntryTypes;
      if (Array.isArray(supported) && !supported.includes('long-animation-frame')) return;
      consumeLongFrames = list => {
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

          // All delivered frames contribute to bounded aggregate rankings, even
          // after the detailed trace reaches its cap. Expensive overlap scans
          // remain limited to the original detail budget.
          const retainDetail = active.longAnimationFrames.length < MAX_LONG_ANIMATION_FRAMES;
          const retainWorstDetail = worstCandidate(active.worstFrames, duration);
          const data = aggregateFrame(entry, duringGeneration, retainDetail || retainWorstDetail);
          if (!retainDetail) active.longAnimationFrameDetailsDropped += 1;
          if (!retainDetail && !retainWorstDetail) continue;
          const detail = {
            offsetMs: round(startTime - active.startedAtPerformance),
            durationMs: round(duration),
            blockingDurationMs: round(entry.blockingDuration),
            renderDurationMs: round(data.render),
            styleAndLayoutDurationMs: round(data.layout),
            attributedScriptDurationMs: round(data.attributed),
            scriptDetailsDropped: Math.max(0, data.count - data.scripts.length),
            workHint: data.count ? 'javascript-attribution-present'
              : (data.render > 0 ? 'render-phase-without-script-attribution' : 'no-script-attribution'),
            duringGeneration,
            scripts: data.scripts,
          };
          if (retainWorstDetail) retainWorst(active.worstFrames, detail);
          if (retainDetail) active.longAnimationFrames.push({
            ...detail,
            tleActivity: summarizeOverlappingTLEActivity(startTime, endTime),
          });
        }
        } finally { processingSession.longFrameObserverProcessingMs += Math.max(0, now() - processingStart); }
      };
      longAnimationFrameObserver = new Observer(consumeLongFrames);
      longAnimationFrameObserver.observe({ type: 'long-animation-frame', buffered: false });
      active.longAnimationFrameApiAvailable = true;
    } catch {
      try { longAnimationFrameObserver?.disconnect(); } catch {}
      longAnimationFrameObserver = null;
    }
  }

  function start() {
    if (active) return snapshot();
    const startedAt = new Date().toISOString();
    const startedAtPerformance = now();
    active = {
      startedAt,
      startedAtPerformance,
      memoryBefore: readMemory(),
      observers: Object.create(null),
      operations: Object.create(null),
      sourceIdentities: new Map(), sourceIdentityOverflow: 0,
      sourceRanks: new Map(), ownerRanks: new Map(), functionRanks: new Map(), invokerRanks: new Map(),
      taskContextRanks: new Map(), tleSyncRanks: new Map(), worstTasks: [], worstFrames: [],
      attributionFramesProcessed: 0, attributionFramesWithScripts: 0, attributionFramesWithoutScripts: 0,
      attributionScriptCount: 0, attributionScriptDurationMs: 0, attributionForcedLayoutMs: 0,
      attributionPauseMs: 0, attributionRenderMs: 0, attributionLayoutMs: 0, attributionBlockingMs: 0, attributionProcessingMs: 0,
      longTaskObserverProcessingMs: 0, longFrameObserverProcessingMs: 0,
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
      generationEndedCount: 0,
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
      totalDurationMs: round(row.totalDurationMs),
      averageDurationMs: row.calls ? round(row.totalDurationMs / row.calls) : 0,
      maxDurationMs: round(row.maxDurationMs),
      records: row.records,
      addedNodes: row.addedNodes,
      removedNodes: row.removedNodes,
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

    // Before the first real GENERATION_STARTED event, entries are temporarily
    // unknown. Once a generation is observed, those earlier completed entries
    // are known to be outside generation and can be resolved retroactively.
    // If no generation event is ever observed, keep them unknown.
    const preGenerationResolved = session.generationStartedCount > 0;
    const outsideLongTasks = rawOutsideLongTasks + (preGenerationResolved ? rawUnknownLongTasks : 0);
    const unknownLongTasks = preGenerationResolved ? 0 : rawUnknownLongTasks;
    const unknownLongTaskDurationMs = Math.max(0,
      session.longTaskDurationMs - session.longTaskDurationDuringGenerationMs - session.longTaskDurationOutsideGenerationMs);
    const outsideLongTaskDurationMs = session.longTaskDurationOutsideGenerationMs
      + (preGenerationResolved ? unknownLongTaskDurationMs : 0);
    const outsideFrames = rawOutsideFrames + (preGenerationResolved ? rawUnknownFrames : 0);
    const unknownFrames = preGenerationResolved ? 0 : rawUnknownFrames;
    const unknownFrameDurationMs = Math.max(0,
      session.longAnimationFrameDurationMs - session.longAnimationFrameDurationDuringGenerationMs - session.longAnimationFrameDurationOutsideGenerationMs);
    const outsideFrameDurationMs = session.longAnimationFrameDurationOutsideGenerationMs
      + (preGenerationResolved ? unknownFrameDurationMs : 0);

    const sessions = session.generationSessions.map(item => ({
      ...item,
      streamEvidence: item.streamEventCount > 0 ? 'stream-events-observed'
        : (session.streamEventTrackingAvailable ? 'no-stream-events-observed' : 'tracking-unavailable'),
    }));
    const streamingObserved = sessions.filter(item => item.streamEventCount > 0).length;
    const noStreamObserved = sessions.filter(item => item.streamEventCount === 0 && session.streamEventTrackingAvailable).length;
    const streamUnknown = sessions.filter(item => !session.streamEventTrackingAvailable).length;
    const streamingStatus = !session.streamEventTrackingAvailable ? 'tracking-unavailable'
      : !sessions.length ? 'no-generation-observed'
      : streamingObserved > 0 ? 'stream-events-observed'
      : 'no-stream-events-observed';
    return {
      eventSubscriptionAvailable: session.generationEventSubscriptionAvailable,
      eventsObserved: preGenerationResolved,
      preGenerationEventsReclassifiedAsOutside: preGenerationResolved,
      startedCount: session.generationStartedCount,
      endedCount: session.generationEndedCount,
      stoppedCount: session.generationStoppedCount,
      interruptedCount: session.generationInterruptedCount,
      activeDurationMs: round(totalDurationMs),
      sessions,
      sessionsDropped: session.generationSessionsDropped,
      streamEventTrackingAvailable: session.streamEventTrackingAvailable,
      streamEventCount: session.streamEventCount,
      streamEventsOutsideGenerationCount: session.streamEventsOutsideGenerationCount,
      firstStreamEventOffsetMs: session.firstStreamEventTime === null ? null : round(session.firstStreamEventTime - session.startedAtPerformance),
      lastStreamEventOffsetMs: session.lastStreamEventTime === null ? null : round(session.lastStreamEventTime - session.startedAtPerformance),
      streamingEvidence: {
        status: streamingStatus,
        streamingObservedGenerationCount: streamingObserved,
        noStreamEventsObservedGenerationCount: noStreamObserved,
        trackingUnknownGenerationCount: streamUnknown,
        note: '观察到 STREAM_TOKEN_RECEIVED 是流式事件的正向证据；未观察到事件不等于已证明关闭流式输出。',
      },
      longTasksDuringGeneration: duringLongTasks,
      longTaskDurationDuringGenerationMs: round(session.longTaskDurationDuringGenerationMs),
      longTasksOutsideGeneration: outsideLongTasks,
      longTaskDurationOutsideGenerationMs: round(outsideLongTaskDurationMs),
      longTasksGenerationUnknown: unknownLongTasks,
      longAnimationFramesDuringGeneration: duringFrames,
      longAnimationFrameDurationDuringGenerationMs: round(session.longAnimationFrameDurationDuringGenerationMs),
      longAnimationFramesOutsideGeneration: outsideFrames,
      longAnimationFrameDurationOutsideGenerationMs: round(outsideFrameDurationMs),
      longAnimationFramesGenerationUnknown: unknownFrames,
      classificationNote: '观察到首轮真实生成事件后，首轮生成开始前的长任务/长帧回溯归类为生成之外；若整次采样未观察到生成事件则保留未知。生成期间仅表示时间重叠，不证明生成或流式输出是长任务的原因。',
    };
  }

  function perMinute(value, durationMs) {
    return durationMs > 0 ? round((Number(value) || 0) * 60000 / durationMs) : null;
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
      longTaskDurationMs: round(active.longTaskDurationMs),
      longAnimationFrameCount: active.longAnimationFrameCount,
      observerCount: Object.values(active.observers).reduce((sum, row) => sum + row.calls, 0),
      operationCount: Object.values(active.operations).reduce((sum, row) => sum + row.calls, 0),
    };
  }

  function stop() {
    if (!active) return null;
    const session = active;
    const stoppedAt = new Date().toISOString();
    const stoppedAtPerformance = now();
    // Drain completed entries queued before stop; do not lose the last long task.
    for (const [observer, consume] of [[longTaskObserver, consumeLongTasks], [longAnimationFrameObserver, consumeLongFrames]]) {
      try {
        const entries = observer?.takeRecords?.() || [];
        if (entries.length && consume) consume({ getEntries: () => entries });
      } catch {}
    }
    consumeLongTasks = null;
    consumeLongFrames = null;
    // An in-progress interval contributes elapsed time, but is not a completed generation.
    if (session.generationStartTime !== null) closeGenerationInterval(stoppedAtPerformance, 'sample-stopped');
    const generation = summarizeGeneration(session);
    clearGenerationEvents();
    try { longTaskObserver?.disconnect(); } catch {}
    try { longAnimationFrameObserver?.disconnect(); } catch {}
    longTaskObserver = null;
    longAnimationFrameObserver = null;
    const memoryAfter = readMemory();
    const resources = getResources(session.startedAtPerformance);
    const sampleDurationMs = round(Math.max(0, stoppedAtPerformance - session.startedAtPerformance));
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
        operationWaitDurationMsPerMinute: perMinute(operationTotalDurationMs, sampleDurationMs),
      },
      generationWindow: {
        longTasksPerMinute: perMinute(generation.longTasksDuringGeneration, generation.activeDurationMs),
        longTaskDurationMsPerMinute: perMinute(generation.longTaskDurationDuringGenerationMs, generation.activeDurationMs),
        longAnimationFramesPerMinute: perMinute(generation.longAnimationFramesDuringGeneration, generation.activeDurationMs),
        longAnimationFrameDurationMsPerMinute: perMinute(generation.longAnimationFrameDurationDuringGenerationMs, generation.activeDurationMs),
      },
      note: '优先比较 generationWindow；sampleWindow 还包含采样期间的闲置及其他操作。',
    };
    const resolveGenerationDetails = rows => generation.preGenerationEventsReclassifiedAsOutside
      ? rows.map(item => item.duringGeneration === null ? { ...item, duringGeneration: false } : item)
      : rows;
    const report = {
      reportType: 'Tavern Layout Engine Performance Sample',
      reportVersion: 6,
      coreVersion: getCoreVersion() || null,
      startedAt: session.startedAt,
      stoppedAt,
      sampleDurationMs,
      privacy: {
        collected: [
          '采样期间 TLE 标记的观察器回调次数与耗时',
          '显式测量的 TLE 操作耗时（异步操作同时保留总等待耗时）',
          '浏览器 Long Task 单次记录、时间位置与可用的容器归因',
          '浏览器支持时的 Long Animation Frame 脚本来源、函数名称、源码位置、执行耗时及布局耗时；全周期聚合与本次采样匿名来源 ID',
          'TLE 同步回调/操作与长任务时间窗的重叠统计',
          '每次生成独立的开始/结束时间窗及流式事件证据（不读取事件内容）',
          '按采样窗口和生成窗口归一化的长任务、长帧与 TLE 观察器指标',
          '浏览器可用时的 JS Heap 前后快照',
          'TLE 相关资源的路径、加载耗时与字节数',
        ],
        excluded: [
          '聊天正文、消息内容、角色卡、世界书正文、提示词',
          '输入框内容、表单值、API Key、令牌、Cookie、密码',
          '资源 URL 查询参数与片段、浏览器扩展 ID、本地文件完整路径',
          '任意 DOM 文本或 HTML',
        ],
      },
      runtime: {
        longTaskApiAvailable: session.longTaskApiAvailable,
        longTaskAttributionAvailable: session.longTaskAttributionAvailable,
        longTaskCount: session.longTaskCount,
        longTaskDurationMs: round(session.longTaskDurationMs),
        longTaskMaxDurationMs: round(session.longTaskMaxDurationMs),
        longTaskDetailsCount: session.longTasks.length,
        longTaskDetailsDropped: session.longTaskDetailsDropped,
        longAnimationFrameApiAvailable: session.longAnimationFrameApiAvailable,
        longAnimationFrameCount: session.longAnimationFrameCount,
        longAnimationFrameDurationMs: round(session.longAnimationFrameDurationMs),
        longAnimationFrameMaxDurationMs: round(session.longAnimationFrameMaxDurationMs),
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
          overlapScansOnlyForRetainedDetails: true,
        },
        memoryBefore: session.memoryBefore,
        memoryAfter,
        memoryDeltaBytes: session.memoryBefore && memoryAfter
          ? memoryAfter.usedJSHeapSize - session.memoryBefore.usedJSHeapSize : null,
      },
      generation,
      comparison,
      attribution: {
        status: !session.longAnimationFrameApiAvailable ? 'loaf-unavailable' : !session.attributionFramesProcessed ? 'no-frames-observed' : !session.attributionFramesWithScripts ? 'no-script-evidence' : 'partial-browser-script-evidence',
        framesProcessed: session.attributionFramesProcessed, framesWithScriptEvidence: session.attributionFramesWithScripts, framesWithoutScriptEvidence: session.attributionFramesWithoutScripts,
        scriptEvidenceFramePercent: session.attributionFramesProcessed ? round(100 * session.attributionFramesWithScripts / session.attributionFramesProcessed) : null,
        scriptEntries: session.attributionScriptCount, scriptDurationMs: round(session.attributionScriptDurationMs),
        forcedStyleAndLayoutMs: round(session.attributionForcedLayoutMs), scriptPauseMs: round(session.attributionPauseMs),
        renderPhaseMs: round(session.attributionRenderMs), styleAndLayoutPhaseMs: round(session.attributionLayoutMs), blockingDurationMs: round(session.attributionBlockingMs),
        sourceIdentityLimit: MAX_SOURCE_IDENTITIES, sourceIdentityOverflowEntries: session.sourceIdentityOverflow, rankRowLimit: MAX_RANK_ROWS,
        owners: rankRows(session.ownerRanks, generation.eventsObserved),
        sources: rankRows(session.sourceRanks, generation.eventsObserved),
        functions: rankRows(session.functionRanks, generation.eventsObserved),
        invokers: rankRows(session.invokerRanks, generation.eventsObserved),
        longTaskContexts: rankRows(session.taskContextRanks, generation.eventsObserved),
        tleSynchronousWork: rankRows(session.tleSyncRanks, generation.eventsObserved),
        worstLongTasks: resolveGenerationDetails(session.worstTasks), worstLongFrames: resolveGenerationDetails(session.worstFrames),
        aggregationProcessingMs: round(session.attributionProcessingMs),
        longTaskObserverProcessingMs: round(session.longTaskObserverProcessingMs),
        longFrameObserverProcessingMs: round(session.longFrameObserverProcessingMs),
        overheadNote: '观察器处理耗时包含各自明细及聚合处理；aggregationProcessingMs 是长帧处理的子项，不得相加。不含全部埋点开销或导出序列化时间。',
        note: '来源排名仅统计浏览器提供的脚本证据；不同口径可能重叠，不代表 CPU 占比。Blob ID 仅在本次采样有效，不能证明脚本归属。路径归类是证据提示而非调用者证明；未暴露脚本保持未知。TLE 同步埋点可能嵌套，不能与 LoAF 或异步等待相加。',
      },
      longTasks: resolveGenerationDetails(session.longTasks),
      longAnimationFrames: resolveGenerationDetails(session.longAnimationFrames),
      observers: observerRows,
      operations: operationRows,
      resources,
      navigation: navigationTiming(),
      notes: [
        '采样为用户主动开始/停止；未使用 setInterval、持续 requestAnimationFrame 或额外 DOM 轮询。',
        'Long Tasks API 通常只能提供任务耗时和浏览上下文归因，不能单独识别具体 JS 函数。',
        'Long Animation Frames API 仅在浏览器支持时提供脚本级归因；缺少脚本条目不等于没有 JavaScript 工作。',
        '生成事件监听注册成功不等于实际收到事件；整次采样未观察到生成事件时，相关长任务归为未知。',
        '一旦观察到首轮真实生成事件，首轮生成开始前的长任务/长帧会回溯归类为生成之外。',
        '每次生成独立记录；观察到流式事件是正向证据，未观察到事件不能证明关闭了流式输出。',
        '流式事件次数不是 token 数、字数或原因证明；生成时间重叠不证明生成或流式输出是长任务的原因。',
        'LoAF 脚本归因覆盖所有已交付长帧，明细与重叠扫描仍有上限；另保留最严重长任务和长帧。排名有界，超限归入显式 overflow。',
        'comparison.generationWindow 按实际生成时间归一化；sampleWindow 包含采样期间的闲置和其他操作。',
        'TLE 活动重叠只统计已接入包装器的同步回调/操作，不代表页面全部 JavaScript。',
        '异步 TLE 操作的等待耗时不计入同步活动重叠，避免把 IndexedDB 等待误判为主线程执行。',
        '长任务与长动画帧是不同观测口径，可能重叠，不应将两者耗时相加。',
        '脚本来源仅保留有限的 JS 文件路径，不含域名、查询参数、片段、扩展 ID、本地文件完整路径或原始 DOM 调用入口。',
        'Long Task、Long Animation Frame、生成事件和 JS Heap 的可用性取决于浏览器及宿主。',
        '资源列表仅保留 TLE 相关路径，不包含 URL 查询参数。',
      ],
    };
    active = null;
    return report;
  }

  function destroy() {
    const report = stop();
    try { longTaskObserver?.disconnect(); } catch {}
    try { longAnimationFrameObserver?.disconnect(); } catch {}
    longTaskObserver = null;
    longAnimationFrameObserver = null;
    clearGenerationEvents();
    active = null;
    verifiedModuleSources.clear();
    return report;
  }

  return Object.freeze({ start, stop, snapshot, wrapObserver, wrapCallback, measure, registerVerifiedModuleSource, destroy, isActive: () => Boolean(active) });
}
  /* TLE_PERFORMANCE_SAMPLER_END */

  const INSTANCE_KEY = '__TAVERN_LAYOUT_ENGINE_V02__';
  const STABLE_LOADER_KEY = '__TLE_REMOTE_LOADER_STABLE_V1__';
  const LEGACY_TEST_LOADER_KEY = '__TLE_REMOTE_LOADER_TEST_V1__';
  const previousInstance = HOST_WIN[INSTANCE_KEY];
  previousInstance?.destroy?.();
  // The standalone Fade Engine Lab is superseded by the integrated optional module.
  // Stop its observers, mask and mirror before TLE installs its own implementation.
  try { HOST_WIN.__TLE_FADE_ENGINE_LAB_V020__?.destroy?.(); } catch {}
  // v0.3.136 did not release optional folds on destroy. Restore its misplaced
  // preset wrapper when upgrading in the same page before selecting our region.
  for (const wrapper of HOST_DOC.querySelectorAll('[data-tle-fold-wrapper="preset-model-settings"]')) {
    const content = wrapper.querySelector(':scope > .inline-drawer-content');
    if (content?.querySelector('#SystemPromptColumn, #completion_prompt_manager')) {
      wrapper.replaceWith(...content.childNodes);
    }
  }
  // Unwrap the obsolete rail only when it is still present after an upgrade.
  for (const wrapper of HOST_DOC.querySelectorAll('#top-settings-holder .tle-nav-scroll')) {
    wrapper.replaceWith(...wrapper.childNodes);
  }
  HOST_DOC.querySelectorAll('#top-settings-holder .tle-drawer-label, #top-settings-holder > .tle-sidebar-info, #tle-workspace-header, #tle-organizer-entry, #tle-global-search-panel, #tle-chat-tools-toggle, #tle-chat-tools-panel').forEach(node => node.remove());
  HOST_DOC.querySelectorAll('#top-settings-holder .tle-chat-actions, #top-settings-holder [data-tle-chat-actions]').forEach(node => node.remove());
  HOST_DOC.getElementById('tle-chat-fade-wallpaper-anchor')?.remove();
  HOST_DOC.getElementById('tle-floor-zero-spacer')?.remove();
  try { HOST_WIN.localStorage.removeItem('tle.chatActions.v1'); } catch {}
  HOST_DOC.body.classList.remove('tle-global-search-open', 'tle-quick-modal-open');
  HOST_DOC.body.removeAttribute('data-tle-search-available');
  HOST_DOC.body.removeAttribute('data-tle-compat-layer-repair');
  HOST_DOC.body.removeAttribute('data-tle-compat-nav-repair');
  HOST_DOC.body.removeAttribute('data-tle-compat-structure-repair');
  HOST_DOC.body.removeAttribute('data-tle-compat-panel-bg');
  HOST_DOC.body.removeAttribute('data-tle-compat-panel-bg-mode');
  HOST_DOC.body.style.removeProperty('--tle-compat-panel-bg-custom');
    HOST_DOC.body.removeAttribute('data-tle-compat-nav-text');
    HOST_DOC.body.style.removeProperty('--tle-nav-text-color');
  HOST_DOC.body.style.removeProperty('--tle-nav-icon-opacity');

  const ID = {
    style: 'tle-core-style',
    nav: 'tle-nav-entry',
    organizerEntry: 'tle-organizer-entry',
    organizerToggle: 'tle-organizer-toggle',
    organizerPanel: 'tle-organizer-panel',
    panel: 'tle-control-panel',
    presetGrid: 'tle-preset-workspace',
    presetSettings: 'tle-preset-settings',
    presetPrompts: 'tle-preset-prompts',
    characterGrid: 'tle-character-workspace',
    characterIdentity: 'tle-character-identity',
    characterContent: 'tle-character-content',
    mobileToggle: 'tle-mobile-hamburger',
    dockToggle: 'tle-navigation-dock-toggle',
    workspaceHeader: 'tle-workspace-header',
    greetingToggle: 'tle-workspace-greeting-toggle',
    searchToggle: 'tle-workspace-search',
    chatShortcut: 'tle-chat-shortcut',
    chatToolsButton: 'tle-chat-tools-toggle',
    chatToolsPanel: 'tle-chat-tools-panel',
    scrollBottom: 'tle-scroll-bottom',
    diagnosticButton: 'tle-diagnostic-float',
    compatibilitySection: 'tle-compatibility-section',
  };

  const diagnosticErrors = [];
  const DIAGNOSTIC_ERROR_LIMIT = 30;
  const DIAGNOSTIC_MODE_KEY = 'tle.diagnosticMode';
  const PERFORMANCE_SAMPLER_KEY = '__TLE_PERFORMANCE_SAMPLER_V1__';
  const performanceSampler = createTLEPerformanceSampler(HOST_WIN, () => api.version);
  HOST_WIN[PERFORMANCE_SAMPLER_KEY] = performanceSampler;
  const COMPAT_LAYER_REPAIR_KEY = 'tle.compatibility.layerRepair';
  const COMPAT_NAV_REPAIR_KEY = 'tle.compatibility.navigationRepair';
  const COMPAT_PANEL_BG_KEY = 'tle.compatibility.panelBackground';
  const COMPAT_PANEL_BG_MODE_KEY = 'tle.compatibility.panelBackgroundMode';
  const COMPAT_PANEL_BG_COLOR_KEY = 'tle.compatibility.panelBackgroundColor';
  const COMPAT_NAV_TEXT_KEY = 'tle.compatibility.navTextEnabled';
  const COMPAT_NAV_TEXT_COLOR_KEY = 'tle.compatibility.navTextColor';
  const NAV_EDGE_SWIPE_KEY = 'tle.navigation.edgeSwipe';
  // Only retain a restoration marker if TLE changed ST's native gesture from on to off.
  const NAV_NATIVE_GESTURE_RESTORE_KEY = 'tle.navigation.restoreNativeGestures';
  const NAV_DOCKED_KEY = 'tle.navigationDocked';
  const NAV_ICON_OPACITY_KEY = 'tle.navigation.iconOpacity';

  function getStoredBool(key, fallback = false) {
    try {
      const value = HOST_WIN.localStorage.getItem(key);
      return value == null ? fallback : value === 'true';
    } catch {
      return fallback;
    }
  }

  function getStoredString(key, fallback = '') {
    try {
      return HOST_WIN.localStorage.getItem(key) ?? fallback;
    } catch {
      return fallback;
    }
  }

  let compatibilityLayerRepair = getStoredBool(COMPAT_LAYER_REPAIR_KEY, false);
  let compatibilityNavigationRepair = getStoredBool(COMPAT_NAV_REPAIR_KEY, false);
  // Structural repair is session-only: it defaults off and is never persisted.
  let compatibilityStructureRepair = false;
  let compatibilityPanelBackground = getStoredBool(COMPAT_PANEL_BG_KEY, false);
  let compatibilityPanelBackgroundMode = getStoredString(COMPAT_PANEL_BG_MODE_KEY, 'smart');
  let compatibilityPanelBackgroundColor = getStoredString(COMPAT_PANEL_BG_COLOR_KEY, '#282027');
  if (!/^#[0-9a-f]{6}$/i.test(compatibilityPanelBackgroundColor)) {
    compatibilityPanelBackgroundColor = '#282027';
  }

  let compatibilityNavText = getStoredBool(COMPAT_NAV_TEXT_KEY, false);
  let compatibilityNavTextColor = getStoredString(COMPAT_NAV_TEXT_COLOR_KEY, '#ffffff');
  if (!/^#[0-9a-f]{6}$/i.test(compatibilityNavTextColor)) compatibilityNavTextColor = '#ffffff';
  // The setting can be tested from a PC; touch listeners remain mobile-only.
  let navEdgeSwipeEnabled = getStoredBool(NAV_EDGE_SWIPE_KEY, false);

  // Snapshot only the pre-gesture state for diagnostic reporting.
  // The debugger never rewrites native drawer classes or navigation state.
  let diagnosticPreInteractionSnapshot = null;
  let diagnosticCaptureSnapshot = null;
  let diagnosticClientHints = { status: 'not-requested' };
  let diagnosticClientHintsRequested = false;
  const navigationInteractionProbe = {
    lastPointerDown: null,
    lastClickCapture: null,
    activeClickEvent: null,
  };
  function getDiagnosticMode() {
    try { return HOST_WIN.localStorage.getItem(DIAGNOSTIC_MODE_KEY) === 'true'; }
    catch { return false; }
  }
  let diagnosticMode = getDiagnosticMode();

  function sanitizeDiagnosticText(value, limit = 500) {
    return String(value || '')
      .replace(/https?:\/\/[^\s\"'<>]+/gi, raw => {
        try { const url = new URL(raw); return `${url.origin}${url.pathname}`; }
        catch { return '[URL redacted]'; }
      })
      .replace(/([\"']?(?:api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|passwd|secret|cookie)[\"']?\s*[:=]\s*[\"']?)[^\s,;\"'}]+/gi, '$1[REDACTED]')
      .replace(/Bearer\s+[A-Za-z0-9._~+\/-]+=*/gi, 'Bearer [REDACTED]')
      .replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, '[REDACTED_KEY]')
      .replace(/([\"'`])[^\"'`\r\n]{60,}\1/g, '$1[LONG_TEXT_REDACTED]$1')
      .slice(0, limit);
  }

  function requestDiagnosticClientHints() {
    if (diagnosticClientHintsRequested) return;
    diagnosticClientHintsRequested = true;
    let data = null;
    try { data = HOST_WIN.navigator?.userAgentData || null; } catch {}
    if (!data) { diagnosticClientHints = { status: 'unsupported' }; return; }
    diagnosticClientHints = {
      status: 'low-entropy-only',
      brands: Array.isArray(data.brands) ? data.brands.filter(item => !/not.?a.?brand/i.test(item.brand || '')).map(item => ({ brand: item.brand, version: item.version })) : [],
      mobile: typeof data.mobile === 'boolean' ? data.mobile : null,
      platform: data.platform || null,
    };
    if (typeof data.getHighEntropyValues !== 'function') return;
    diagnosticClientHints.status = 'pending';
    let hintsPromise;
    try { hintsPromise = data.getHighEntropyValues(['architecture', 'bitness', 'model', 'platformVersion', 'fullVersionList']); }
    catch (error) { diagnosticClientHints = { ...diagnosticClientHints, status: 'high-entropy-unavailable', error: sanitizeDiagnosticText(error?.message || error, 180) }; return; }
    Promise.resolve(hintsPromise)
      .then(hints => {
        diagnosticClientHints = {
          status: 'available',
          brands: Array.isArray(data.brands) ? data.brands.filter(item => !/not.?a.?brand/i.test(item.brand || '')).map(item => ({ brand: item.brand, version: item.version })) : [],
          mobile: typeof data.mobile === 'boolean' ? data.mobile : null,
          platform: data.platform || null,
          platformVersion: hints.platformVersion || null,
          model: hints.model || null,
          architecture: hints.architecture || null,
          bitness: hints.bitness || null,
          fullVersionList: Array.isArray(hints.fullVersionList) ? hints.fullVersionList.filter(item => !/not.?a.?brand/i.test(item.brand || '')).map(item => ({ brand: item.brand, version: item.version })) : [],
        };
      })
      .catch(error => {
        diagnosticClientHints = { ...diagnosticClientHints, status: 'high-entropy-unavailable', error: sanitizeDiagnosticText(error?.message || error, 180) };
      });
  }

  function rememberDiagnosticError(type, message, source = '', line = 0, column = 0) {
    diagnosticErrors.push({
      time: new Date().toISOString(),
      type: sanitizeDiagnosticText(type, 80),
      message: sanitizeDiagnosticText(message, 500),
      source: sanitizeDiagnosticText(String(source || '').split('?')[0].split('#')[0], 180),
      line: Number(line) || 0,
      column: Number(column) || 0,
    });
    if (diagnosticErrors.length > DIAGNOSTIC_ERROR_LIMIT) {
      diagnosticErrors.splice(0, diagnosticErrors.length - DIAGNOSTIC_ERROR_LIMIT);
    }
  }

  const state = {
    destroyed: false,
    active: true,
    observer: null,
    themeObserver: null,
    abort: new HOST_WIN.AbortController(),
    diagnosticAbort: null,
    navEntry: null,
    organizerEntry: null,
    workspaceHeader: null,
    panel: null,
    style: null,
    preset: {
      applied: false,
      applying: false,
      root: null,
      grid: null,
      left: null,
      right: null,
      records: [],
      promptRecord: null,
    },
    character: newCharacterState(),
    mobileNav: { open: false, toggle: null, docked: getStoredBool(NAV_DOCKED_KEY, false), dockToggle: null },
    chatShortcut: null,
    chatTools: {
      button: null,
      panel: null,
      pageRegistryUI: null,
      open: false,
      page: 'recent',
      chatKey: '',
      recent: {
        list: null,
        search: null,
        refreshButton: null,
        items: [],
        requestId: 0,
        loading: false,
        onlyCurrent: false,
        filterButton: null,
      },
    },
    floorZeroClearanceChat: null,
    floorZeroClearanceFrame: 0,
    // Fade runtime state is private to the active chat.fade engine.
    diagnosticButton: null,
    diagnosticButtonObserver: null,
    diagnosticButtonRepairFrame: 0,
    globalSearchPanel: null,
    organizerPanel: null,
    organizerObserver: null,
    globalSearchOpen: false,
    globalSearchView: 'search',
    globalSearchIndex: [],
    chatShortcutObserver: null,
    chatShortcutFrame: 0,
    // Scroll Bottom runtime state is private to the active chat.scroll-bottom engine.
    layoutFrame: 0,
  };

  function saveCompatibilitySettings() {
    try {
      HOST_WIN.localStorage.setItem(COMPAT_LAYER_REPAIR_KEY, String(compatibilityLayerRepair));
      HOST_WIN.localStorage.setItem(COMPAT_NAV_REPAIR_KEY, String(compatibilityNavigationRepair));
      HOST_WIN.localStorage.setItem(COMPAT_PANEL_BG_KEY, String(compatibilityPanelBackground));
      HOST_WIN.localStorage.setItem(COMPAT_PANEL_BG_MODE_KEY, compatibilityPanelBackgroundMode);
      HOST_WIN.localStorage.setItem(COMPAT_PANEL_BG_COLOR_KEY, compatibilityPanelBackgroundColor);
      HOST_WIN.localStorage.setItem(COMPAT_NAV_TEXT_KEY, String(compatibilityNavText));
      HOST_WIN.localStorage.setItem(COMPAT_NAV_TEXT_COLOR_KEY, compatibilityNavTextColor);
    } catch {}
  }

  function applyCompatibilitySettings() {
    const body = HOST_DOC.body;
    if (!body) return;

    body.toggleAttribute('data-tle-compat-layer-repair', compatibilityLayerRepair);
    body.toggleAttribute('data-tle-compat-nav-repair', compatibilityNavigationRepair);
    body.toggleAttribute('data-tle-compat-structure-repair', compatibilityStructureRepair);
    body.toggleAttribute('data-tle-compat-panel-bg', compatibilityPanelBackground);
    body.setAttribute('data-tle-compat-panel-bg-mode',
      compatibilityPanelBackgroundMode === 'custom' ? 'custom' : 'smart');

    body.style.setProperty('--tle-compat-panel-bg-custom', compatibilityPanelBackgroundColor);

    const layerInput = state.panel?.querySelector('[data-tle-setting="compat-layer-repair"]');
    if (layerInput) layerInput.checked = compatibilityLayerRepair;

    const navInput = state.panel?.querySelector('[data-tle-setting="compat-nav-repair"]');
    if (navInput) navInput.checked = compatibilityNavigationRepair;
    applyNavIconOpacity();

    const structureInput = state.panel?.querySelector('[data-tle-setting="compat-structure-repair"]');
    if (structureInput) structureInput.checked = compatibilityStructureRepair;

    const bgInput = state.panel?.querySelector('[data-tle-setting="compat-panel-bg"]');
    if (bgInput) bgInput.checked = compatibilityPanelBackground;

    const bgMode = state.panel?.querySelector('[data-tle-setting="compat-panel-bg-mode"]');
    if (bgMode) bgMode.value = compatibilityPanelBackgroundMode;

    const colorInput = state.panel?.querySelector('[data-tle-setting="compat-panel-bg-color"]');
    if (colorInput) colorInput.value = compatibilityPanelBackgroundColor;

    const colorText = state.panel?.querySelector('[data-tle-setting="compat-panel-bg-hex"]');
    if (colorText) colorText.value = compatibilityPanelBackgroundColor;

    const customRow = state.panel?.querySelector('[data-tle-compat-custom-color]');
    if (customRow) customRow.hidden = !compatibilityPanelBackground || compatibilityPanelBackgroundMode !== 'custom';

    body.toggleAttribute('data-tle-compat-nav-text', compatibilityNavText);
    if (compatibilityNavText) body.style.setProperty('--tle-nav-text-color', compatibilityNavTextColor);
    else body.style.removeProperty('--tle-nav-text-color');
    const textToggle = state.panel?.querySelector('[data-tle-setting="compat-nav-text"]');
    if (textToggle) textToggle.checked = compatibilityNavText;
    const textRow = state.panel?.querySelector('[data-tle-compat-nav-text-fields]');
    if (textRow) textRow.hidden = !compatibilityNavText;
    for (const setting of ['compat-nav-text-color','compat-nav-text-hex']) {
      const input = state.panel?.querySelector('[data-tle-setting="' + setting + '"]');
      if (input && input.value.toLowerCase() !== compatibilityNavTextColor.toLowerCase()) input.value = compatibilityNavTextColor;
    }
    saveCompatibilitySettings();
  }

  function setCompatibilityNavText(enabled) {
    compatibilityNavText = Boolean(enabled);
    applyCompatibilitySettings();
  }
  function setCompatibilityNavTextColor(value) {
    const color = String(value || '').trim().toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(color)) return;
    compatibilityNavTextColor = color;
    applyCompatibilitySettings();
  }

  function setCompatibilityLayerRepair(enabled) {
    compatibilityLayerRepair = Boolean(enabled);
    applyCompatibilitySettings();
  }

  function setCompatibilityNavigationRepair(enabled) {
    compatibilityNavigationRepair = Boolean(enabled);
    applyCompatibilitySettings();
  }

  function setCompatibilityStructureRepair(enabled) {
    compatibilityStructureRepair = Boolean(enabled);
    applyCompatibilitySettings();
  }

  function setCompatibilityPanelBackground(enabled) {
    compatibilityPanelBackground = Boolean(enabled);
    applyCompatibilitySettings();
  }

  function setCompatibilityPanelBackgroundMode(mode) {
    compatibilityPanelBackgroundMode = mode === 'custom' ? 'custom' : 'smart';
    applyCompatibilitySettings();
  }

  function setCompatibilityPanelBackgroundColor(value) {
    const normalized = String(value || '').trim();
    if (!/^#[0-9a-f]{6}$/i.test(normalized)) return;
    compatibilityPanelBackgroundColor = normalized;
    applyCompatibilitySettings();
  }

  function createStyle() {
    let style = HOST_DOC.getElementById(ID.style);
    if (!style) {
      style = HOST_DOC.createElement('style');
      style.id = ID.style;
      HOST_DOC.head.appendChild(style);
    }

    style.textContent = `
/* Navigation geometry. Native drawers are never wrapped or reparented. */
body[data-tle-nav] {
  --tle-rail-width: min(var(--tle-requested-width, 68px), calc(100vw - 16px));
  --tle-rail-top: env(safe-area-inset-top, 0px);
  --tle-rail-bottom: max(6px, env(safe-area-inset-bottom, 0px));
  --tle-rail-header: 72px;
  --tle-row-gap: 2px;
  --tle-row-preferred: 44px;
  --tle-engine-size: 36px;
  --tle-row-height: min(var(--tle-row-preferred), calc((100dvh - var(--tle-rail-top) - var(--tle-rail-bottom) - var(--tle-rail-header) - var(--tle-engine-size) - 22px) / var(--tle-rows, 10) - var(--tle-row-gap)));
  --tle-row-align: center;
  --tle-first-row-end: 0px;
  --tle-hamburger-left: 8px;
  --tle-native-left: var(--tle-rail-width);
  --tle-native-top: 0px;
  --tle-native-width: min(calc(var(--sheldWidth, 70vw) + 25vw), 75vw, calc(100vw - var(--tle-rail-width) - 12px));
  --tle-preset-panel-width: min(calc(var(--sheldWidth, 737px) + 20vw), 82vw, calc(100vw - var(--tle-rail-width) - 12px));
  --tle-panel-left: calc(var(--tle-rail-width) + 12px);
  --tle-panel-top: max(12px, var(--tle-rail-top));
  --tle-panel-bottom: max(12px, var(--tle-rail-bottom));
}
body[data-tle-nav]:not([data-tle-nav="icons"]) { --tle-row-align: flex-start; }

body[data-tle-nav] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder) {
  position: absolute !important;
  inset: 0 auto auto 0 !important;
  width: var(--tle-rail-width) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: 100dvh !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  border-radius: 0 !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  transform: none !important;
  translate: none !important;
}
body[data-tle-nav] #top-bar#top-bar {
  display: block !important;
  z-index: 3005 !important;
  pointer-events: none !important;
}
body[data-tle-nav] #top-settings-holder#top-settings-holder {
    z-index: 3005 !important;
    display: flex !important;
    flex-flow: column nowrap !important;
    align-items: stretch !important;
    justify-content: flex-start !important;
    gap: var(--tle-row-gap) !important;
    padding: calc(var(--tle-rail-top) + 2px) 6px var(--tle-rail-bottom) !important;
}

/* Workspace header: identity on the left, search and drawer control on the right. */
#${ID.workspaceHeader} {
  display: flex;
  flex: 0 0 var(--tle-rail-header);
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  min-width: 0;
  height: var(--tle-rail-header);
  margin: 0 0 2px;
  padding: 2px 8px 5px;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
}
#${ID.workspaceHeader} .tle-workspace-brand {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  gap: 4px;
}
#${ID.workspaceHeader} .tle-workspace-greeting {
  display: flex;
  align-items: center;
  gap: 7px;
  width: fit-content;
  max-width: 100%;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
  appearance: none;
  -webkit-appearance: none;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  box-shadow: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
#${ID.workspaceHeader} .tle-workspace-greeting [data-tle-greeting-text] {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: inherit;
  font-size: clamp(17px, 1.2em, 21px);
  font-weight: 650;
  line-height: 1.12;
  letter-spacing: -.025em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#${ID.workspaceHeader} .tle-workspace-greeting > i {
  flex: 0 0 auto;
  font-size: 10px;
  line-height: 1;
  opacity: .48;
  transition: transform .16s ease, opacity .16s ease;
}
#${ID.workspaceHeader} .tle-workspace-greeting:hover,
#${ID.workspaceHeader} .tle-workspace-greeting:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  outline: none;
}
#${ID.workspaceHeader} .tle-workspace-greeting:hover > i,
#${ID.workspaceHeader} .tle-workspace-greeting:focus-visible > i {
  opacity: .9;
}
#${ID.workspaceHeader} .tle-workspace-subtitle {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: var(--SmartThemeBodyColor, inherit);
  font-size: 9px;
  font-weight: 650;
  line-height: 1.2;
  letter-spacing: .105em;
  opacity: .55;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#${ID.workspaceHeader} .tle-workspace-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}
#${ID.workspaceHeader} [hidden] { display: none !important; }
#${ID.workspaceHeader} .tle-workspace-icon-button {
  display: grid;
  flex: 0 0 30px;
  place-items: center;
  width: 30px;
  min-width: 30px;
  height: 30px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  box-shadow: none;
  font-size: 15px;
  line-height: 1;
  opacity: .78;
  cursor: pointer;
  transition: color .16s ease, background .16s ease, opacity .16s ease;
}
#${ID.workspaceHeader} .tle-workspace-icon-button:hover,
#${ID.workspaceHeader} .tle-workspace-icon-button:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent);
  opacity: 1;
}
#${ID.workspaceHeader} #${ID.mobileToggle} {
  position: static;
  inset: auto;
  z-index: auto;
  flex: 0 0 30px;
  width: 30px;
  min-width: 30px;
  height: 30px;
  border-radius: 8px;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  font-size: 17px;
}
#${ID.workspaceHeader} #${ID.mobileToggle}:hover,
#${ID.workspaceHeader} #${ID.mobileToggle}:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent);
}
#${ID.workspaceHeader} #${ID.dockToggle}[aria-pressed="true"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 13%, transparent);
  opacity: 1;
}
#${ID.workspaceHeader} #${ID.dockToggle} > i { transition: transform .16s ease; }
#${ID.workspaceHeader} #${ID.dockToggle}[aria-pressed="true"] > i { transform: rotate(-35deg); }
body[data-tle-nav="icons"] #${ID.workspaceHeader} {
  --tle-rail-header: 50px;
  justify-content: flex-end;
  padding-inline: 0;
}
body[data-tle-nav="icons"] #${ID.workspaceHeader} .tle-workspace-brand { display: none !important; }
body[data-tle-nav="icons"]:not([data-tle-overlay]) {
  --tle-rail-header: 0px;
}
body[data-tle-nav="icons"]:not([data-tle-overlay]) #${ID.workspaceHeader} { display: none !important; }
body[data-tle-nav="icons"][data-tle-docked]:not([data-tle-overlay]) { --tle-rail-header: 50px; }
body[data-tle-nav="icons"][data-tle-docked]:not([data-tle-overlay]) #${ID.workspaceHeader} { display: flex !important; }
body[data-tle-nav] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder)::before,
body[data-tle-nav] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder)::after { content: none !important; }
body[data-tle-overlay="closed"] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder) {
  visibility: hidden !important;
  pointer-events: none !important;
}
body[data-tle-overlay="closed"] #top-settings-holder#top-settings-holder > .drawer:not(:has(> .openDrawer)),
body[data-tle-overlay="closed"] #top-settings-holder > :is(.tle-sidebar-info, #${ID.nav}) {
  display: none !important;
}
body[data-tle-overlay="closed"] #top-settings-holder > .drawer:has(> .openDrawer) {
  visibility: hidden !important;
  pointer-events: none !important;
}
body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer {
  position: static !important;
  display: flex !important;
  flex: 0 0 max(1px, var(--tle-row-height)) !important;
  flex-flow: row nowrap !important;
  align-items: center !important;
  justify-content: var(--tle-row-align) !important;
  gap: 8px !important;
  width: 100% !important;
  min-width: 0 !important;
  height: auto !important;
  min-height: 0 !important;
  margin: 0 !important;
  overflow: visible !important;
  box-sizing: border-box !important;
}
body[data-tle-nav] #top-settings-holder > .drawer:first-child { padding-right: var(--tle-first-row-end); }
#top-settings-holder > .drawer > .tle-drawer-label {
  display: none;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: inherit;
  font: inherit;
  font-size: clamp(13px, 1em, 16px);
  line-height: 1.35;
  text-align: start;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
body[data-tle-nav]:not([data-tle-nav="icons"]) #top-settings-holder > .drawer > .tle-drawer-label {
  display: block;
}
/* Highlight the native Tavern navigation label while its own drawer is selected. */
body[data-tle-nav] #top-settings-holder > .drawer:has(> .drawer-content.openDrawer) > .tle-drawer-label {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  font-weight: 650;
}
body[data-tle-nav] #top-settings-holder > .drawer:has(> .drawer-content.openDrawer) > .drawer-toggle {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
}
body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer > .drawer-content.openDrawer {
  position: absolute !important;
  inset: var(--tle-native-top) auto auto var(--tle-native-left) !important;
  width: var(--tle-drawer-width, var(--tle-native-width)) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: calc(100dvh - var(--tle-native-top)) !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  overflow: auto !important;
  visibility: visible !important;
  pointer-events: auto !important;
}
#${ID.nav} {
  display: flex;
  flex: 0 0 var(--tle-engine-size);
  align-self: stretch;
  width: 100%;
  min-width: 0;
  height: var(--tle-engine-size);
  margin: auto 0 0;
  padding: 0 8px 6px;
  box-sizing: border-box;
}
#${ID.nav} > button {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  width: 100%;
  min-width: 0;
  height: 100%;
  padding: 3px;
  border: 1px solid var(--SmartThemeBorderColor, currentColor);
  border-color: color-mix(in srgb, var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor)) 24%, transparent);
  border-radius: 12px;
  color: var(--SmartThemeBodyColor, inherit);
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 18%, transparent);
  cursor: pointer;
  transition: background .18s ease, border-color .18s ease, box-shadow .18s ease, transform .18s ease, color .18s ease;
}
#${ID.nav} > button:hover, #${ID.nav} > button:focus-visible {
  border-color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, #888)) 12%, var(--SmartThemeBlurTintColor, transparent));
  box-shadow: 0 0 12px color-mix(in srgb, var(--SmartThemeQuoteColor, #888) 18%, transparent);
}
#${ID.nav} > button[aria-expanded="true"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  border-color: var(--SmartThemeQuoteColor, currentColor);
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, #888) 13%, var(--SmartThemeBlurTintColor, transparent));
  box-shadow: 0 0 12px color-mix(in srgb, var(--SmartThemeQuoteColor, #888) 16%, transparent);
}
#${ID.nav} > button[aria-expanded="true"] .tle-engine-copy strong,
#${ID.nav} > button[aria-expanded="true"] .tle-engine-copy small {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  opacity: 1;
}
#${ID.nav} > button:active { transform: translateY(1px); }
#${ID.nav} .tle-engine-mark { display: grid; place-items: center; flex: 0 0 30px; width: 30px; height: 30px; }
#${ID.nav} .tle-engine-mark svg { display: block; width: 100%; height: 100%; overflow: visible; }
#${ID.nav} .tle-engine-copy { display: flex; flex: 1 1 auto; min-width: 0; flex-direction: column; align-items: flex-start; gap: 1px; text-align: left; line-height: 1.1; }
#${ID.nav} .tle-engine-copy strong { font-size: 11px; font-weight: 750; letter-spacing: .12em; }
#${ID.nav} .tle-engine-copy small { font-size: 9px; opacity: .62; letter-spacing: .035em; }
body[data-tle-nav="icons"] #${ID.nav} {
  align-self: center;
  justify-self: center;
  width: var(--tle-engine-size);
  margin-inline: auto;
  padding: 0;
}
body[data-tle-nav="icons"] #${ID.nav} > button {
  justify-content: center;
  margin-inline: auto;
  padding: 2px;
  border-radius: 11px;
}
body[data-tle-nav="icons"] #${ID.nav} .tle-engine-mark { width: 30px; height: 30px; flex-basis: 30px; }
body[data-tle-nav="icons"] #${ID.nav} .tle-engine-copy { display: none !important; }
body[data-tle-nav="labels"] #${ID.nav}, body[data-tle-nav="info"] #${ID.nav} { --tle-engine-size: 48px; }
#${ID.mobileToggle} {
  position: absolute;
  inset: calc(var(--tle-rail-top) + 4px) auto auto var(--tle-hamburger-left);
  z-index: 3006;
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
body[data-tle-nav] #${ID.mobileToggle}:not([hidden]) { display: grid; }
/* A generic external fullscreen surface may suppress navigation toggles,
   but must never suppress the diagnostic escape hatch. */
body[data-tle-external-surface] #${ID.mobileToggle} {
  display: none !important;
  pointer-events: none !important;
}

/* Compact icon-only mode: reserve a dedicated hamburger row and center both controls. */
body[data-tle-nav="icons"] {
  --tle-rail-header: 50px;
  --tle-hamburger-left: calc((var(--tle-rail-width) - 36px) / 2);
}
body[data-tle-nav="icons"] #${ID.mobileToggle} {
  inset-inline-start: calc((var(--tle-rail-width) - 36px) / 2);
}
#${ID.chatShortcut} {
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
body[data-tle-nav] #${ID.chatShortcut}:not([hidden]) { display: grid; }

#${ID.chatToolsButton} {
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
#${ID.chatToolsButton}:not([hidden]) { display: grid; }
#${ID.chatToolsButton}:hover,
#${ID.chatToolsButton}:focus-visible,
#${ID.chatToolsButton}[aria-expanded="true"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  outline: none;
}
#${ID.chatToolsButton}:active { transform: translateY(1px); }

#${ID.chatToolsPanel} {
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
#${ID.chatToolsPanel}[hidden] { display: none !important; }
#${ID.chatToolsPanel}[data-page="recent"],
#${ID.chatToolsPanel}[data-page="plans"],
#${ID.chatToolsPanel}[data-page="session.mask"] { height: min(80dvh, 700px); }
#${ID.chatToolsPanel} [hidden] { display: none !important; }
#${ID.chatToolsPanel} .tle-chat-tools-header {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
#${ID.chatToolsPanel} .tle-chat-tools-header > strong {
  flex: 0 0 auto;
  white-space: nowrap;
}
#${ID.chatToolsPanel} .tle-chat-tools-header-actions {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  min-width: 0;
}
#${ID.chatToolsPanel} .tle-chat-tools-header-actions[hidden] { display: none !important; }
#${ID.chatToolsPanel} .tle-chat-quick-action {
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
#${ID.chatToolsPanel} .tle-chat-tools-header > [data-chat-tools-close] { flex: 0 0 auto; }
#${ID.chatToolsPanel} .tle-chat-tools-tabs {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#${ID.chatToolsPanel} .tle-chat-tools-page {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  gap: 5px;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}
#${ID.chatToolsPanel} [data-chat-tools-page="recent"] {
  flex: 1 1 auto;
  overflow: hidden;
}




#${ID.chatToolsPanel} .tle-chat-tools-recent-toolbar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
#${ID.chatToolsPanel} [data-chat-tools-recent-search] {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
#${ID.chatToolsPanel} .tle-chat-tools-recent-count {
  flex: 0 0 auto;
  white-space: nowrap;
}
#${ID.chatToolsPanel} .welcomePanel { padding: 0; }
#${ID.chatToolsPanel} .tle-chat-tools-recent-root {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
#${ID.chatToolsPanel} .tle-chat-tools-recent-root .welcomeRecent {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
}
#${ID.chatToolsPanel} .tle-chat-tools-recent-root .recentChatList {
  min-width: 0;
}
@media (max-width: 480px) {
  #${ID.chatToolsPanel} {
    width: calc(100vw - 16px);
    max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 58px);
  }
  #${ID.chatToolsPanel}[data-page="recent"],
  #${ID.chatToolsPanel}[data-page="session.mask"] {
    height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 58px);
  }
  #${ID.chatToolsPanel} .tle-chat-tools-header { gap: 5px; }
  #${ID.chatToolsPanel} .tle-chat-tools-header-actions { gap: 3px; }
  #${ID.chatToolsPanel} .tle-chat-quick-action { gap: 3px; padding: 5px; font-size: 11px; }
}
/* Diagnostic escape hatch:
   - fixed top-right only; never anchor critical controls in bottom corners.
   - Popover Top Layer is preferred. Unsupported/failed Popover uses a document-root
     fixed fallback, explicitly displayed by its data attribute.
   - syncDiagnosticButtonPosition() writes measured VisualViewport offsets inline. */
#${ID.diagnosticButton} {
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
  border: 1px solid rgb(255 255 255 / 18%) !important;
  border-radius: 50% !important;
  box-sizing: border-box !important;
  color: var(--SmartThemeBodyColor, #f4e9e2) !important;
  background: rgb(42 31 35 / 96%) !important;
  box-shadow: 0 3px 14px rgb(0 0 0 / 35%) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  font-size: 16px !important;
  line-height: 1 !important;
  cursor: pointer !important;
  touch-action: manipulation !important;
  pointer-events: auto !important;
  opacity: 1 !important;
  visibility: visible !important;
  transform: none !important;
}
#${ID.diagnosticButton}:popover-open { display: grid !important; }
#${ID.diagnosticButton}[data-tle-positioning="fixed-document-root-fallback"] { display: grid !important; }
#${ID.diagnosticButton}:active { transform: scale(.94) !important; }
/* Core panel layer: TLE itself must always stay above the 3005 navigation rail.
   This is part of the normal engine baseline, not an optional compatibility repair. */
body[data-tle-nav] #${ID.panel}#${ID.panel}#${ID.panel}.drawer-content {
  position: absolute !important;
  inset: var(--tle-panel-top) auto auto var(--tle-panel-left) !important;
  display: none !important;
  width: min(420px, calc(100vw - var(--tle-panel-left) - 12px)) !important;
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
body[data-tle-nav] #${ID.panel}#${ID.panel}#${ID.panel}.drawer-content.openDrawer {
  display: block !important;
  z-index: 3006 !important;
}
body[data-tle-nav] :is(.TH-popup[role="dialog"], .vfm[role="dialog"], .modal-overlay) { z-index: 10020 !important; }

/* Optional compatibility repair. Disabled by default.
   Layer repair restores the documented Tavern baseline without touching
   TLE's own 3006 core panel. Background repair is independently opt-in. */
body[data-tle-compat-layer-repair] #top-settings-holder#top-settings-holder#top-settings-holder {
  z-index: 3005 !important;
}
body[data-tle-compat-layer-repair] #top-bar#top-bar#top-bar {
  z-index: 3005 !important;
}
body[data-tle-compat-layer-repair] #left-nav-panel#left-nav-panel#left-nav-panel {
  z-index: 3000 !important;
}
body[data-tle-compat-layer-repair] .fillRight.fillRight.fillRight {
  z-index: 3000 !important;
}
body[data-tle-compat-layer-repair] .popup {
  z-index: auto !important;
}
body[data-tle-compat-layer-repair] .drawer-content.openDrawer:not(#${ID.panel}):not(#completion_prompt_manager_popup) {
  z-index: auto !important;
}
body[data-tle-compat-layer-repair] #completion_prompt_manager_popup#completion_prompt_manager_popup#completion_prompt_manager_popup {
  z-index: 3010 !important;
}
body[data-tle-compat-layer-repair] #${ID.panel}#${ID.panel}#${ID.panel}.drawer-content,
body[data-tle-compat-layer-repair] #${ID.panel}#${ID.panel}#${ID.panel}.drawer-content.openDrawer {
  z-index: 3006 !important;
}

/* Opt-in navigation hitbox compatibility for image-backed themes:
   native icons may use an empty absolute ::before sprite and 100% widths.
   Preserve theme artwork while restoring real, nonzero native click boxes. */
body[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle {
  display: flex !important;
  position: relative !important;
  flex: 0 0 min(44px, var(--tle-row-height)) !important;
  width: min(44px, var(--tle-row-height)) !important;
  min-width: min(44px, var(--tle-row-height)) !important;
  max-width: min(44px, var(--tle-row-height)) !important;
  height: min(44px, var(--tle-row-height)) !important;
  min-height: min(44px, var(--tle-row-height)) !important;
  max-height: min(44px, var(--tle-row-height)) !important;
  align-self: center !important;
  align-items: center !important;
  justify-content: center !important;
  padding: 0 !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  pointer-events: auto !important;
}
/* Repair every native icon state. closedIcon is the normal collapsed state,
   not a hidden-state marker; opacity must apply while drawers are closed too. */
body[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon {
  display: flex !important;
  position: relative !important;
  flex: 0 0 100% !important;
  width: 100% !important;
  min-width: 100% !important;
  max-width: 100% !important;
  height: 100% !important;
  min-height: 100% !important;
  max-height: 100% !important;
  align-items: center !important;
  justify-content: center !important;
  padding: 0 !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  pointer-events: auto !important;
  visibility: visible !important;
  opacity: var(--tle-nav-icon-opacity, 0.7) !important;
}
body[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon > *,
body[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon::before {
  display: inline-block !important;
  visibility: visible !important;
  opacity: 1 !important;
}
body[data-tle-nav][data-tle-compat-nav-repair]:not([data-tle-nav="icons"]) #top-settings-holder#top-settings-holder > .drawer > .tle-drawer-label {
  display: block !important;
  flex: 1 1 auto !important;
  min-width: 0 !important;
  margin: 0 !important;
  align-self: center !important;
  text-align: left !important;
}

/* Opt-in sidebar text only. Never set color on the native drawer or icon tree. */
body[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > .drawer > .tle-drawer-label,
body[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > #${ID.workspaceHeader} :is(.tle-workspace-greeting, [data-tle-greeting-text], .tle-workspace-subtitle, .tle-workspace-icon-button, #${ID.mobileToggle}),
body[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > .tle-sidebar-info :is(.tle-info-title, .tle-info-value, .tle-info-copy, .tle-info-arrow, .tle-info-empty),
body[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > #${ID.nav} .tle-engine-copy :is(strong, small) {
  color: var(--tle-nav-text-color) !important;
}
/* Optional structural layout repair. Manual opt-in only; never scans theme CSS.
   Restore #chat and #form_sheld as normal flex items under TLE's #sheld.
   Deliberately leave background, backdrop-filter, mask and message internals untouched. */
body[data-tle-compat-structure-repair] #sheld#sheld#sheld #chat#chat {
  position: relative !important;
  inset: auto !important;
  flex: 1 1 auto !important;
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
  overflow-y: auto !important;
}
body[data-tle-compat-structure-repair] #sheld#sheld#sheld #form_sheld#form_sheld {
  position: relative !important;
  inset: auto !important;
  flex: 0 0 auto !important;
}

/* Optional solid surface repair: only TLE-owned rail and engine panel. */
body[data-tle-compat-panel-bg] #top-settings-holder#top-settings-holder#top-settings-holder,
body[data-tle-compat-panel-bg] #${ID.panel}#${ID.panel}#${ID.panel}.drawer-content {
  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1) !important;
}
body[data-tle-compat-panel-bg][data-tle-compat-panel-bg-mode="custom"] #top-settings-holder#top-settings-holder#top-settings-holder,
body[data-tle-compat-panel-bg][data-tle-compat-panel-bg-mode="custom"] #${ID.panel}#${ID.panel}#${ID.panel}.drawer-content {
  background-color: var(--tle-compat-panel-bg-custom, #282027) !important;
}


/* Mobile prompt editor: keep the panel flush to the viewport and place safe-area
   spacing inside the editor rather than adding an external bottom gap. */
@media (max-width: 1000px) {
  body[data-tle-nav] #completion_prompt_manager_popup.drawer-content.openDrawer {
    top: 0 !important;
    bottom: 0 !important;
    height: auto !important;
    box-sizing: border-box !important;
    padding-block-start: var(--topBarBlockSize) !important;
    padding-block-end: 0 !important;
  }
}

#sheld#sheld#sheld {
  position: absolute !important;
  inset: 0 !important;
  display: flex !important;
  flex-direction: column !important;
  height: 100dvh !important;
  min-height: 0 !important;
  max-height: none !important;
  overflow: hidden !important;
}
#sheld#sheld#sheld #chat {
  flex: 1 1 auto !important;
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
  overflow-y: auto;
}

/*
 * ChatSurface-safe floor-0 clearance.
 * The extra space is real #chat padding, not an unmanaged child node.
 * TT's virtualizer already reads paddingBlockStart as part of its geometry.
 */
body[data-tle-nav]:not([data-tle-floor-zero-measuring]) #chat {
  padding-block-start: calc(
    var(--tle-floor-zero-padding-base, 0px) +
    max(0px, env(safe-area-inset-top, 0px) + 48px
      - var(--tle-floor-zero-message-margin, 0px)
      - var(--tle-floor-zero-row-gap, 0px))
  ) !important;
}

/* TLE_CHAT_FADE_STYLES_START */
/* Fade Engine CSS is owned by the active chat.fade instance. */
/* TLE_CHAT_FADE_STYLES_END */

#sheld#sheld#sheld #form_sheld {
  flex: 0 0 auto !important;
  position: relative !important;
  z-index: 31 !important;
}

/* Scroll Bottom CSS is owned by the active chat.scroll-bottom instance. */
@media (width > 1000px) {
  #sheld#sheld#sheld {
    width: min(var(--sheldWidth, 100%), 100%) !important;
    max-width: 100% !important;
    margin: 0 auto !important;
    box-sizing: border-box;
  }
  #sheld#sheld#sheld :is(#chat, #form_sheld) {
    align-self: center !important;
    width: 100% !important;
    max-width: 100% !important;
    margin-inline: auto !important;
  }
}
@media (max-width: 1000px) {
  body[data-tle-nav] {
    --tle-rail-width: min(var(--tle-requested-width, 68px), calc(100vw - 44px));
    --tle-row-gap: 1px;
    --tle-row-preferred: 36px;
    --tle-panel-left: 12px;
    --tle-panel-bottom: calc(var(--tle-rail-bottom) + var(--tle-engine-size) + 6px);
    --tle-native-left: 0px;
    --tle-native-top: 0px;
    --tle-native-width: 100vw;
  }
  /* Keep the drawer full-height; reserve only an internal strip for the hamburger. */
  body[data-tle-nav] #top-settings-holder > .drawer > .drawer-content.openDrawer {
    padding-block-start: calc(var(--tle-rail-top) + 44px) !important;
  }
  /* Native drawers are closed through their own toggle before the rail opens.
     Do not leave visibility-hidden openDrawer layers underneath the navigation. */
  #sheld#sheld#sheld { padding-bottom: env(safe-area-inset-bottom, 0px); box-sizing: border-box; }
}

@media (max-width: 480px) {
  body[data-tle-nav]:not([data-tle-nav="icons"]) {
    --tle-rail-width: min(85dvw, calc(100vw - 44px));
  }
}

@media (max-height: 530px) {
  body[data-tle-nav][data-tle-compact] {
    --tle-row-height: min(var(--tle-row-preferred), calc((100dvh - var(--tle-rail-top) - var(--tle-rail-bottom) - var(--tle-rail-header) - var(--tle-engine-size) - 28px) / var(--tle-half-rows, 5) - var(--tle-row-gap)));
  }
  body[data-tle-nav="icons"][data-tle-compact] { --tle-rail-width: 96px; }
  body[data-tle-nav][data-tle-compact] #${ID.workspaceHeader} {
    position: absolute;
    inset: var(--tle-rail-top) 6px auto;
    width: auto;
    margin: 0;
  }
  body[data-tle-nav][data-tle-compact] #top-settings-holder#top-settings-holder {
    padding-top: calc(var(--tle-rail-top) + var(--tle-rail-header) + 2px) !important;
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(var(--tle-half-rows, 5), max(1px, var(--tle-row-height))) minmax(0, 1fr) auto;
    align-content: start;
    column-gap: 4px !important;
  }
  body[data-tle-compact] #top-settings-holder > .drawer:first-child { padding-right: 0; }
  body[data-tle-compact] #top-settings-holder > .tle-sidebar-info { grid-area: -3 / 1 / -2 / -1; align-self: start; max-height: 100%; }
  body[data-tle-compact] #${ID.nav} { grid-area: -2 / 1 / -1 / -1; }
}


/* Global search: its original header button opens an independent centered modal. */
body.tle-global-search-open { overflow: hidden !important; }
#tle-global-search-panel {
  position: fixed;
  inset: 0;
  z-index: 10090;
  display: grid;
  place-items: center;
  padding: 16px;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background: rgb(0 0 0 / 48%);
}
#tle-global-search-panel[hidden] { display: none !important; }
#tle-global-search-panel .tle-search-surface {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(560px, calc(100vw - 32px));
  height: min(700px, 70dvh);
  max-height: calc(100dvh - 32px);
  min-height: 280px;
  min-width: 0;
  margin: 0;
  padding: 16px;
  box-sizing: border-box;
  overflow: hidden;
  text-align: left;
  color: var(--SmartThemeBodyColor, inherit);
}
#tle-organizer-panel.drawer-content.openDrawer {
  display: flex !important;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  min-height: 0;
  padding: 16px;
  box-sizing: border-box;
}
#tle-global-search-panel .tle-search-heading,
#tle-organizer-panel.drawer-content > .tle-search-heading {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
}
#tle-global-search-panel .tle-search-heading-copy {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  gap: 3px;
}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-heading-copy {
  display: flex;
  flex: 0 1 auto;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: baseline;
  min-width: 0;
  gap: 8px;
}
#tle-global-search-panel .tle-search-title,
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-title { font-size: 1.08em; font-weight: 700; }
#tle-global-search-panel .tle-search-subtitle { font-size: .78em; opacity: .62; }
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-subtitle {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: .78em;
  opacity: .62;
}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-heading-tools {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  min-width: 0;
  margin-inline-start: auto;
}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tabs {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tab {
  flex: 0 0 auto;
  margin: 0;
  white-space: nowrap;
}
#tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tab[aria-pressed="true"] {
  border-color: var(--SmartThemeQuoteColor, currentColor);
  color: var(--SmartThemeQuoteColor, inherit);
}
#tle-global-search-panel .tle-search-close {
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
#tle-global-search-panel .tle-search-close:hover { background: rgb(127 127 127 / 22%); }
.tle-search-field-wrap {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.tle-search-field-wrap > .fa-magnifying-glass {
  flex: 0 0 auto;
  opacity: .68;
  font-size: 14px;
}
.tle-search-field-wrap input.tle-search-field { flex: 1 1 auto; }
#tle-global-search-panel button { color: inherit; border: 0; cursor: pointer; font: inherit; }
#tle-organizer-panel.drawer-content button:not(.menu_button) { color: inherit; border: 0; cursor: pointer; font: inherit; }
#tle-global-search-panel .tle-search-clear {
  display: grid;
  place-items: center;
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 50%;
  background: rgb(127 127 127 / 16%);
  font-size: 21px;
  line-height: 1;
}
#tle-global-search-panel [hidden],
#tle-organizer-panel.drawer-content [hidden] { display: none !important; }
#tle-global-search-panel .tle-search-results {
  display: block;
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 4px 2px 10px;
}
#tle-global-search-panel .tle-search-status {
  padding: 10px 4px;
  font-size: 12px;
  opacity: .7;
}
#tle-global-search-panel .tle-search-result {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  min-height: 52px;
  padding: 10px;
  margin: 0 0 5px;
  border-radius: 10px;
  background: rgb(127 127 127 / 10%);
  text-align: start;
  overflow-wrap: anywhere;
}
#tle-global-search-panel .tle-search-result small { font-size: 11px; opacity: .65; }
#tle-global-search-panel .tle-search-result:hover,
#tle-global-search-panel .tle-search-result:focus-visible {
  background: rgb(127 127 127 / 25%);
  outline: 2px solid var(--SmartThemeQuoteColor, #8bbcff);
  outline-offset: -2px;
}
#tle-global-search-panel .tle-search-more {
  width: 100%;
  padding: 12px 4px;
  background: transparent;
}
#tle-global-search-panel .tle-search-organizer-jump {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 6px 10px !important;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%)) !important;
  border-radius: 9px;
  background: rgb(127 127 127 / 9%);
  font-size: .84em !important;
  white-space: nowrap;
}
#tle-global-search-panel .tle-search-organizer-jump:hover {
  border-color: var(--SmartThemeQuoteColor, currentColor) !important;
  background: rgb(127 127 127 / 15%);
}
#tle-global-search-panel .tle-organizer-search-view,
#tle-organizer-panel.drawer-content > .tle-organizer-resources {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
#tle-organizer-panel.drawer-content > .tle-organizer-resources { gap: 5px; }
#tle-organizer-panel .tle-organizer-resource-page,
#tle-organizer-panel .tle-organizer-chat-files-page {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
#tle-organizer-panel .tle-organizer-findreplace-page {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
#tle-organizer-panel .tle-organizer-resource-search-row {
  display: flex;
  flex: 0 0 auto;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page,
#tle-organizer-panel .tle-organizer-chat-files-page { gap: 7px; }
#tle-organizer-panel .tle-organizer-chat-files-search-row { display: flex; flex: 0 0 auto; min-width: 0; }
#tle-organizer-panel .tle-organizer-chat-files-search-row > input { flex: 1 1 auto; width: 100%; min-width: 0; }
#tle-organizer-panel .tle-organizer-chat-files-toolbar { flex: 0 0 auto; }
#tle-organizer-panel .tle-organizer-chat-files-list { flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain; }
#tle-organizer-panel .tle-organizer-chat-files-list .tle-quick-item { align-items: flex-start; }
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-search-row {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-search-row > .tle-content-find-row,
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-search-row > .tle-content-replace-row {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-find-row > .tle-search-input-wrap {
  flex: 1 1 auto;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-find-row > .tle-search-input-wrap input,
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-replace-label > input {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-find-row > button,
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-replace-row > button {
  flex: 0 0 auto;
  white-space: nowrap;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-replace-label {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-replace-label > span {
  flex: 0 0 auto;
  white-space: nowrap;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-controls {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  overflow: visible;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-action-row {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-scope-select {
  flex: 1 1 220px;
  width: auto;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-backup-button {
  flex: 0 0 auto;
  white-space: nowrap;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-rule-details {
  flex: 0 0 auto;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-selection-tools {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-result-list {
  flex: 1 1 auto;
  min-height: 0 !important;
  overflow: auto;
  overscroll-behavior: contain;
}
#tle-organizer-panel .tle-organizer-findreplace-page .tle-content-status { flex: 0 0 auto; }
#tle-organizer-panel .tle-quick-manager .tle-quick-list { flex: 1 1 auto; min-height: 0; }
.tle-worldbook-filter-bar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 0 1px 3px;
  overscroll-behavior-x: contain;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
}
.tle-worldbook-filter-bar[hidden] { display: none !important; }
.tle-worldbook-filter {
  flex: 0 0 auto;
  padding: 5px 9px !important;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%)) !important;
  border-radius: 999px;
  background: rgb(127 127 127 / 8%);
  font-size: .82em !important;
  white-space: nowrap;
}
.tle-worldbook-filter[aria-pressed="true"] {
  border-color: var(--SmartThemeQuoteColor, currentColor) !important;
  background: rgb(127 127 127 / 15%);
}
.tle-quick-item-status.is-global {
  color: var(--SmartThemeQuoteColor, inherit);
  border-color: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 35%, transparent);
}
@media (max-width: 700px) {
  #tle-global-search-panel .tle-search-surface { padding: 12px; gap: 10px; }
  #tle-organizer-panel.drawer-content.openDrawer { padding: 12px; gap: 10px; }
  #tle-global-search-panel .tle-search-heading { flex-wrap: wrap; row-gap: 8px; }
  #tle-organizer-panel.drawer-content > .tle-search-heading {
    flex-wrap: nowrap;
    align-items: center;
    gap: 7px;
    row-gap: 0;
  }
  #tle-global-search-panel .tle-search-heading-copy {
    order: 1;
    flex: 1 1 calc(100% - 48px);
  }
  #tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-heading-copy {
    order: 0;
    flex: 0 0 auto;
    min-width: 0;
  }
  #tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-subtitle { display: none; }
  #tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tabs {
    order: 1;
    flex: 1 1 auto;
    justify-content: flex-start;
    gap: 2px;
  }
  #tle-organizer-panel.drawer-content > .tle-search-heading .tle-organizer-tab { padding-inline: 6px; }
  #tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-heading-tools {
    order: 2;
    flex: 0 0 auto;
    margin-inline-start: auto;
  }
  #tle-global-search-panel .tle-search-close {
    order: 3;
    margin-inline-start: auto;
  }
  #tle-global-search-panel .tle-search-organizer-jump {
    order: 2;
    margin-inline-start: auto;
  }
}
.tle-search-highlight {
  outline: 3px solid var(--SmartThemeQuoteColor, #78b7ff) !important;
  outline-offset: -2px !important;
  box-shadow: 0 0 0 5px rgb(120 183 255 / 22%) !important;
  scroll-margin-block: 64px;
}
.tle-search-location {
  padding: 8px 10px;
  margin: 6px 0;
  border-radius: 8px;
  background: rgb(120 183 255 / 18%);
  overflow-wrap: anywhere;
}

      #${ID.panel} .tle-header {
        display: flex; align-items: center; justify-content: space-between;
        gap: 12px; margin-bottom: 14px;
      }
      #${ID.panel} .tle-title { margin: 0; font-size: 1.15rem; font-weight: 700; }
      #${ID.panel} .tle-update-heading {
        display: flex; flex: 1 1 auto; align-items: center; flex-wrap: wrap;
        gap: 4px 9px; min-width: 0;
      }
      #${ID.panel} .tle-update-summary { font-size: .85em; opacity: .76; overflow-wrap: anywhere; }
      #${ID.panel} .tle-update-alert { font-size: .79em; font-weight: 650; color: #63ae84; border-radius: 999px; padding: 2px 7px; background: color-mix(in srgb, #63ae84 12%, transparent); }
      #${ID.panel} .tle-update-alert[hidden] { display: none !important; }
      #${ID.panel} .tle-update-content {
        display: grid; gap: 9px; padding: 10px 0 2px; min-width: 0;
      }
      #${ID.panel} .tle-update-content .tle-row { min-width: 0; flex-wrap: wrap; }
      #${ID.panel} .tle-update-content .tle-row > :last-child { overflow-wrap: anywhere; }
      #${ID.panel} .tle-module-health { margin-top: 8px; min-width: 0; font-size: 12px; }
      #${ID.panel} .tle-module-health > .inline-drawer { border-top: 1px solid var(--SmartThemeBorderColor, rgba(128,128,128,.2)); padding-top: 8px; }
      #${ID.panel} .tle-module-health .inline-drawer-toggle { display: flex; align-items: center; gap: 8px; min-width: 0; cursor: pointer; }
      #${ID.panel} .tle-module-health .inline-drawer-toggle > b { font-size: 12px; font-weight: 600; }
      #${ID.panel} .tle-module-health-summary { margin-left: auto; min-width: 0; font-size: 12px; text-align: right; opacity: .72; }
      #${ID.panel} .tle-module-health .inline-drawer-content { padding-top: 6px; }
      #${ID.panel} .tle-module-health [data-tle-module-health-items] { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: 12px; }
      #${ID.panel} .tle-module-health .tle-module-health-row { display: grid; grid-template-columns: minmax(108px, .8fr) minmax(0, 1.2fr); gap: 8px; align-items: start; min-width: 0; padding: 4px 0; border-bottom: 1px solid var(--SmartThemeBorderColor, rgba(128,128,128,.16)); font-size: 12px; line-height: 1.4; }
      #${ID.panel} .tle-module-health .tle-module-health-row > span { min-width: 0; overflow-wrap: anywhere; }
      #${ID.panel} .tle-module-health [data-tle-module-health-updated] { margin: 6px 0 0; font-size: 12px; line-height: 1.4; }
      #${ID.panel} .tle-update-toggle { padding: 5px 0; cursor: pointer; }
      #${ID.panel} .tle-update-toggle input { flex: 0 0 auto; margin: 0; }
      #${ID.panel} .tle-update-policy { margin: -5px 0 2px; }
      #${ID.panel} .tle-version-meta { display: flex; flex-wrap: wrap; gap: 6px 9px; align-items: center; min-width: 0; margin-top: 3px; }
      #${ID.panel} .tle-version-meta [hidden] { display: none !important; }
      #${ID.panel} .tle-version-meta > button { white-space: nowrap; }
      #${ID.nav} .tle-engine-update-dot { position: absolute; top: 2px; right: 2px; width: 7px; height: 7px; border-radius: 50%; background: #63ae84; pointer-events: none; box-shadow: 0 0 0 1px var(--SmartThemeBlurTintColor, #282027); }
      #${ID.nav} .tle-engine-update-dot[hidden] { display: none !important; }
      #${ID.panel} .tle-section {
        padding: 12px 0;
        border-top: 1px solid var(--SmartThemeBorderColor, rgba(127,127,127,.3));
      }
      #${ID.panel} .tle-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      #${ID.panel} .tle-muted { opacity: .72; font-size: .88em; }
      #${ID.panel} .tle-author-credit { font-size: .76em; opacity: .5; letter-spacing: .015em; }
      #${ID.panel} footer.tle-author-credit { margin-top: 8px; padding-top: 7px; text-align: right; border-top: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, rgba(127,127,127,.3)) 45%, transparent); }
      #${ID.panel} .tle-select-heading {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 2px 10px;
      }
      #${ID.panel} .tle-select-heading label { margin: 0; }
      #${ID.panel} .tle-section-select {
        display: block;
        width: 100%;
        min-width: 0;
        max-width: 100%;
        margin: 6px 0;
        box-sizing: border-box;
      }
      #${ID.panel} .tle-action-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
        margin-block: 7px 12px;
      }
      #${ID.panel} .tle-action-group + .tle-muted,
      #${ID.panel} .tle-muted:has(+ .tle-action-group) { margin: 0; }
      #${ID.panel} .tle-action-group .tle-action { margin: 0; max-width: 100%; }
      #${ID.panel} .tle-action[data-tle-action="emergency-restore"] {
        border-color: var(--toast-error, #a44);
      }
      #${ID.panel} button { cursor: pointer; }
      #${ID.panel} .tle-action {
        padding: 7px 12px; border: 1px solid var(--SmartThemeBorderColor, rgba(127,127,127,.4));
        border-radius: 7px; color: inherit; background: var(--SmartThemeBlurTintColor, transparent);
      }
      #top-settings-holder > .tle-sidebar-info[hidden] { display: none !important; }
      #top-settings-holder > .tle-sidebar-info {
        pointer-events: auto;
        display: grid;
        flex: 0 1 auto;
        align-content: start;
        gap: 2px;
        width: 100%;
        min-width: 0;
        min-height: 0;
        max-height: none;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        margin: 2px 0 0;
        padding: 2px 0 0;
        box-sizing: border-box;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-item {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 22px;
        align-items: center;
        gap: 6px;
        width: 100%;
        min-width: 0;
        padding: 5px 2px;
        margin: 0;
        border: 0;
        border-radius: 0;
        color: inherit;
        background: transparent;
        text-align: left;
        font: inherit;
        box-shadow: none;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy {
        display: flex;
        flex-direction: row;
        align-items: baseline;
        justify-content: flex-start;
        gap: 6px;
        width: 100%;
        min-width: 0;
        margin: 0;
        padding: 1px 0;
        border: 0 !important;
        border-radius: 0 !important;
        color: inherit;
        background: transparent !important;
        box-shadow: none !important;
        font: inherit;
        text-align: left;
        cursor: default;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:enabled { cursor: pointer; }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:hover,
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:focus-visible {
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
        background: transparent !important;
        box-shadow: none !important;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-copy:disabled {
        opacity: 1;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-copy { min-width: 0; }
      #top-settings-holder > .tle-sidebar-info .tle-info-title {
        display: block;
        flex: 0 1 auto;
        min-width: 0;
        max-width: 44%;
        margin: 0;
        overflow: hidden;
        font-size: .80em;
        line-height: 1.25;
        letter-spacing: .015em;
        opacity: .58;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-value {
        display: block;
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        font-size: .95em;
        line-height: 1.3;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-item[data-info-item="preset"] {
        grid-template-columns: minmax(0, 1fr) auto 22px;
        gap: 4px;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-stream-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 3px;
        min-width: 0;
        margin: 0;
        padding: 0;
        color: inherit;
        font-size: .72em;
        line-height: 1;
        white-space: nowrap;
        cursor: pointer;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-stream-toggle input {
        flex: 0 0 auto;
        margin: 0;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-stream-toggle small {
        font-size: 1em;
        opacity: .75;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-stream-toggle[aria-disabled="true"] {
        opacity: .48;
        cursor: not-allowed;
      }

      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow {
        display: grid;
        place-items: center;
        width: 22px;
        min-width: 22px;
        height: 26px;
        margin: 0;
        padding: 0;
        border: 0 !important;
        border-radius: 5px !important;
        color: inherit;
        background: transparent !important;
        box-shadow: none !important;
        font-size: .8em;
        line-height: 1;
        opacity: .52;
        cursor: pointer;
        transition: color .16s ease, opacity .16s ease, transform .16s ease;
      }
      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow:hover,
      #top-settings-holder > .tle-sidebar-info button.tle-info-arrow:focus-visible {
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
        background: transparent !important;
        opacity: 1;
      }
      #top-settings-holder > .tle-sidebar-info .tle-info-item[data-jump="false"] .tle-info-arrow { display: none; }
      #top-settings-holder > .tle-sidebar-info .tle-info-empty {
        margin: 2px 6px;
        font-size: .8em;
        opacity: .65;
      }
      #${ID.panel} .tle-info-settings {
        display: grid;
        gap: 8px;
        margin-top: 10px;
      }
      #${ID.panel} .tle-info-setting {
        display: grid;
        grid-template-columns: minmax(0,1fr) repeat(3,48px);
        align-items: center;
        gap: 8px 6px;
        min-width: 0;
        font-size: .9em;
      }
      #${ID.panel} .tle-info-setting > span:first-child {
        min-width: 0;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }
      #${ID.panel} .tle-info-setting > label,
      #${ID.panel} .tle-info-setting > .tle-info-option-disabled {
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
      #${ID.panel} .tle-info-setting small { opacity: .65; line-height: 1.2; }
      #${ID.panel} .tle-info-setting input { margin: 0; flex: 0 0 auto; }
      #${ID.panel} .tle-info-option-disabled {
        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor));
        opacity: .42;
        pointer-events: none;
        user-select: none;
      }
      #${ID.panel} .tle-info-option-disabled > i { font-size: .86em; line-height: 1; }
      #${ID.panel} .tle-info-subheading {
        display: block;
        margin-top: 14px;
      }
      #${ID.panel} .tle-info-width-setting {
        display: grid;
        grid-template-columns: minmax(0,1fr) auto;
        gap: 6px 12px;
        margin-top: 12px;
        align-items: center;
      }
      #${ID.panel} .tle-info-width-setting input { grid-column: 1 / -1; width: 100%; }
      #${ID.panel} .tle-info-width-setting small { grid-column: 1 / -1; opacity: .65; }
      #${ID.panel} [data-tle-compat-nav-opacity][hidden] { display: none !important; }

      /* ==========================================
         USER LAYOUT CSS — canonical base layer
         Integrated from the supplied current stylesheet.
         Keep base shell, gallery, character detail, hotswap and persona rules here.
         ========================================== */
/* ==========================================
   TAVERN LAYOUT ENGINE
   DESKTOP WORKSPACE
   ========================================== */

/* ==========================================
   § 00. GLOBAL VARIABLES
   ========================================== */

:root {
  --gallery-card-min-width: 190px;
  --gallery-card-gap: 16px;
  --gallery-image-ratio: 2 / 3;

  --tle-persona-card-min: 160px;
  --tle-persona-card-gap: 14px;
  --tle-persona-avatar-ratio: 2 / 3;
}

@media screen and (width > 1000px) {

  /* ==========================================
     § 01. CHARACTER GALLERY
     ========================================== */

  /* ---------- 01.1 Grid mode ---------- */

  body.charListGrid #right-nav-panel #rm_print_characters_block {
    display: grid;
    grid-template-columns: repeat( auto-fill, minmax(min(100%, var(--gallery-card-min-width)), 1fr) );
    grid-auto-flow: row;
    grid-auto-rows: max-content;
    align-content: start;
    align-items: center !important;
    gap: var(--gallery-card-gap);
    width: 100%;
    padding: 8px;
    box-sizing: border-box;
  }

  body.charListGrid #right-nav-panel #rm_print_characters_block > .character_select,
  body.charListGrid #right-nav-panel #rm_print_characters_block > .group_select,
  body.charListGrid #right-nav-panel #rm_print_characters_block > .bogus_folder_select {
    width: 100%;
    min-width: 0;
    max-width: none;
    margin: 0;
    box-sizing: border-box;
  }

  body.charListGrid #right-nav-panel #rm_print_characters_block > .bogus_folder_select { grid-column: 1 / -1; }

  body.charListGrid #right-nav-panel #rm_print_characters_block > .character_select {
    display: flex;
    flex-direction: column;
    align-items: center !important;
    align-self: start;
    height: auto;
    min-height: 0;
    padding: 0;
  }

  body.charListGrid #right-nav-panel .character_select > .avatar {
    display: block;
    position: relative;
    flex: 0 0 auto;
    width: 100%;
    max-width: none;
    height: auto;
    aspect-ratio: var(--gallery-image-ratio);
    overflow: hidden;
  }

  body.charListGrid #right-nav-panel .character_select > .avatar img {
    display: block;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    object-fit: cover;
    object-position: center;
  }

  body.charListGrid #right-nav-panel .character_select > .character_select_container {
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
    align-items: center;
    align-self: stretch;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
    margin: 0;
    padding: 12px;
    box-sizing: border-box;
  }

  body.charListGrid #right-nav-panel .character_select .character_name_block {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    width: 100%;
    min-width: 0;
    max-width: none;
  }

  body.charListGrid #right-nav-panel .character_select .ch_name {
    display: block;
    width: 100%;
    min-width: 0;
    font-size: 1.05em;
    font-weight: 650;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  body.charListGrid #right-nav-panel .character_select .ch_avatar_url { display: none !important; }

  body.charListGrid #right-nav-panel .character_select .ch_description:not(:empty) {
    display: -webkit-box !important;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-height: 1.55;
  }

  /* ---------- 01.2 Compact list mode ---------- */

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-flow: row;
    grid-auto-rows: max-content;
    align-content: start;
    align-items: start;
    gap: 8px 12px;
    width: 100%;
    padding: 8px;
    box-sizing: border-box;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select,
  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .group_select,
  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .bogus_folder_select {
    width: 100%;
    min-width: 0;
    max-width: none;
    margin: 0;
    box-sizing: border-box;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .bogus_folder_select { grid-column: 1 / -1; }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select {
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    align-items: center;
    align-self: start;
    height: auto;
    min-height: 90px;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select > .avatar {
    display: block;
    position: relative;
    flex: 0 0 60px;
    width: 60px;
    min-width: 60px;
    max-width: 60px;
    height: 90px;
    margin: 0;
    overflow: hidden;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select > .avatar img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select > .character_select_container {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    align-items: flex-start;
    width: auto;
    min-width: 0;
    max-width: none;
    height: auto;
    padding: 8px 10px;
    box-sizing: border-box;
  }

  body:not(.charListGrid) #right-nav-panel .character_select .character_name_block {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px;
    width: 100%;
    min-width: 0;
  }

  body:not(.charListGrid) #right-nav-panel .character_select .ch_name {
    min-width: 0;
    max-width: 100%;
    overflow-wrap: anywhere;
  }
}

/* ==========================================
   § 02. CHARACTER DETAIL
   ========================================== */

/* ---------- 02.1 Form columns ---------- */

#right-nav-panel #rm_ch_create_block #form_create {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 16px;

  #avatar-and-name-block,
  #spoiler_free_desc,
  #creators_note_desc_hidden,
  #hidden-divs { grid-column: 1 / -1; }

  #descriptionWrapper {
    grid-column: 1;
    min-width: 0;
  }

  #firstMessageWrapper {
    grid-column: 2;
    min-width: 0;
  }
}

/* ---------- 02.2 Avatar and identity ---------- */

#right-nav-panel #avatar-and-name-block .expander {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  align-items: start;
  gap: 12px 18px !important;
}

#right-nav-panel #avatar-and-name-block .expander #avatar_div { display: contents !important; }

#right-nav-panel #avatar-and-name-block #avatar_div_div {
  grid-column: 1;
  grid-row: 1 / span 2;
  width: 150px;
  height: auto;
  aspect-ratio: 2 / 3;
  margin: 0;
  overflow: hidden;

  img {
    display: block;
    width: 100%;
    height: 100%;
    aspect-ratio: 2 / 3;
    object-fit: cover;
  }
}

/* ---------- 02.3 Avatar controls ---------- */

#right-nav-panel #avatar-and-name-block #avatar_controls {
  grid-column: 2;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  min-width: 0;

  .form_create_bottom_buttons_block {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  label {
    width: 100%;
    min-width: 0;
  }
}

/* ---------- 02.4 Tags ---------- */

#right-nav-panel #avatar-and-name-block #tags_div {
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
}

/* ---------- 02.5 Narrow detail layout ---------- */

@media screen and (max-width: 650px) {
  #right-nav-panel #rm_ch_create_block #form_create {
    grid-template-columns: minmax(0, 1fr);

    #descriptionWrapper,
    #firstMessageWrapper { grid-column: 1; }
  }

  #right-nav-panel #avatar-and-name-block .expander {
    grid-template-columns: 105px minmax(0, 1fr);
    gap: 10px 12px;
  }

  #right-nav-panel #avatar-and-name-block #avatar_div_div { width: 105px; }
}

/* ==========================================
   § 03. CHARACTER HOTSWAP
   ========================================== */

/* ---------- 03.1 Wrapper ---------- */

#HotSwapWrapper {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  margin: 0;
}

/* ---------- 03.2 Horizontal avatar strip ---------- */

#HotSwapWrapper .avatars_inline:has(.avatar) {
  display: flex;
  flex-wrap: nowrap;
  justify-content: flex-start;
  gap: 12px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  padding-bottom: 5px;
  overflow-x: auto;
  overflow-y: hidden;
}

body.big-avatars #HotSwapWrapper .avatars_inline:has(.avatar) { min-height: calc(6px + var(--avatar-base-height) * var(--big-avatar-height-factor) + 2 * var(--avatar-base-border-radius)); }

/* ==========================================
   § 04. USER PERSONA GALLERY
   ========================================== */

@media screen and (width > 1000px) {

  /* ---------- 04.1 Grid mode ---------- */

  #user_avatar_block.gridView {
    display: grid;
    grid-template-columns: repeat( auto-fill, minmax(min(100%, var(--tle-persona-card-min)), 1fr) );
    grid-auto-rows: max-content;
    align-content: start;
    align-items: start;
    gap: var(--tle-persona-card-gap);
    width: 100%;
    min-width: 0;
  }

  #user_avatar_block.gridView > .avatar-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
    margin: 0;
    box-sizing: border-box;
  }

  #user_avatar_block.gridView > .avatar-container > .avatar {
    flex: 0 0 auto;
    align-self: stretch;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
    aspect-ratio: var(--tle-persona-avatar-ratio);
    overflow: hidden;
  }

  #user_avatar_block.gridView > .avatar-container > .avatar img {
    display: block;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    object-fit: cover;
  }

  #user_avatar_block.gridView .character_select_container {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
  }

  #user_avatar_block.gridView .character_name_block {
    width: 100%;
    min-width: 0;
  }

  #user_avatar_block.gridView .ch_name { overflow-wrap: anywhere; }

  /* ---------- 04.2 Compact list mode ---------- */

  #user_avatar_block:not(.gridView) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: max-content;
    align-content: start;
    gap: 8px 12px;
    width: 100%;
    min-width: 0;
  }

  #user_avatar_block:not(.gridView) > .avatar-container {
    display: flex;
    flex-direction: row;
    align-items: center;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
    margin: 0;
    box-sizing: border-box;
  }

  #user_avatar_block:not(.gridView) > .avatar-container > .avatar {
    flex: 0 0 60px;
    width: 60px;
    min-width: 60px;
    height: 90px;
    overflow: hidden;
  }

  #user_avatar_block:not(.gridView) > .avatar-container > .avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  #user_avatar_block:not(.gridView) .character_select_container {
    flex: 1 1 auto;
    width: auto;
    min-width: 0;
    max-width: none;
  }
}

@media screen and (max-width: 1000px) {
  .welcomePanel:has(.showMoreChats) { margin-block-start: var(--topBarBlockSize); }
}

      /* ==========================================
         ENGINE WORKSPACE LAYER
         Runtime-only rules for the preset/character split workspaces.
         ========================================== */

      /* Preset workspace: retain native controls and prompt-manager nodes; only reorganize their containers. */
      @media screen and (width > 1000px) {
        #left-nav-panel.tle-preset-wide {
          --tle-drawer-width: var(--tle-preset-panel-width);
          min-width: 0 !important;
          max-width: none !important;
          overflow-x: hidden;
        }
        /*
         * Scroll ownership:
         * #left-nav-panel is the fixed viewport.
         * .scrollableInner and #ai_response_configuration become layout shells,
         * not scroll containers. Each workspace column owns its own scrollbar.
         */
        /* 保留酒馆原生抽屉开关：闭合时必须隐藏，展开时才启用双栏布局。 */
        #left-nav-panel.tle-preset-wide.closedDrawer {
          display: none !important;
        }
        #left-nav-panel.tle-preset-wide.openDrawer {
          display: flex;
          flex-direction: column;
          min-height: 0;
          overflow: hidden;
        }
        #left-nav-panel.tle-preset-wide > .scrollableInner {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          min-height: 0;
          height: auto;
          overflow: hidden;
        }
        #left-nav-panel.tle-preset-wide #ai_response_configuration {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          min-height: 0;
          height: 100%;
          overflow: hidden;
        }
        #${ID.presetGrid} {
          display: grid;
          grid-template-columns: minmax(340px, .88fr) minmax(480px, 1.12fr);
          align-items: stretch;
          gap: clamp(12px, 1.4vw, 22px);
          flex: 1 1 auto;
          min-height: 0;
          height: 100%;
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
          overflow: hidden;
        }
        #${ID.presetSettings}, #${ID.presetPrompts} {
          display: block;
          min-width: 0;
          min-height: 0;
          width: 100%;
          height: 100%;
          box-sizing: border-box;
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-gutter: stable;
        }
        #${ID.presetPrompts} > .range-block { width: 100%; min-width: 0; }
        #${ID.presetPrompts} #completion_prompt_manager { width: 100%; min-width: 0; }

        /* Character workspace: use a dedicated wide shell for its two-column content. */
        #right-nav-panel.tle-character-wide {
          width: min(calc(var(--sheldWidth, 737px) + 20vw), 82vw, calc(100dvw - 104px)) !important;
          min-width: 0 !important;
          max-width: none !important;
        }
        #right-nav-panel.tle-character-wide.openDrawer {
          display: flex;
          flex-direction: column;
          min-height: 0;
          overflow: hidden;
        }
        #right-nav-panel.tle-character-wide.closedDrawer { display: none !important; }
        #right-nav-panel.tle-character-wide > .scrollableInner {
          flex: 1 1 0;
          align-self: stretch;
          width: 100% !important;
          max-width: none !important;
          min-width: 0 !important;
          min-height: 0;
          height: auto;
          box-sizing: border-box;
          overflow: auto;
        }
        #right-nav-panel.tle-character-wide #rm_ch_create_block,
        #right-nav-panel.tle-character-wide #form_create,
        #right-nav-panel.tle-character-wide #rm_characters_block,
        #right-nav-panel.tle-character-wide #rm_character_import {
          width: 100% !important;
          max-width: none !important;
          min-width: 0 !important;
          box-sizing: border-box;
          align-self: stretch;
        }
        /* Never set display on native editor/form/field wrappers: native toggles own it. */
        #right-nav-panel.tle-character-wide[data-tle-character-selected="true"] > .scrollableInner,
        #right-nav-panel.tle-character-wide #rm_ch_create_block,
        #right-nav-panel.tle-character-wide #form_create {
          min-height: 0;
          overflow: hidden;
        }
        #right-nav-panel.tle-character-wide #rm_ch_create_block,
        #right-nav-panel.tle-character-wide #form_create {
          height: 100%;
          flex: 1 1 auto;
        }
        #right-nav-panel.tle-character-wide #rm_ch_create_block #form_create {
          /* A theme may make the native form a grid. Keep its visibility,
             but make that ancestor a single track rather than a second split. */
          grid-template-columns: minmax(0, 1fr) !important;
          align-items: stretch;
        }
        #${ID.characterGrid} {
          display: grid;
          grid-column: 1 / -1;
          grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
          gap: clamp(14px, 1.5vw, 24px);
          align-items: stretch;
          flex: 1 1 0;
          width: 100%;
          max-width: none;
          height: 100%;
          min-width: 0;
          min-height: 0;
          box-sizing: border-box;
          overflow: hidden;
        }
        #${ID.characterIdentity}, #${ID.characterContent} {
          display: flex;
          flex-direction: column;
          gap: 12px;
          width: 100%;
          min-width: 0;
          min-height: 0;
          box-sizing: border-box;
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-gutter: stable;
        }
        #${ID.characterIdentity} > *, #${ID.characterContent} > * { flex-shrink: 0; }
        #${ID.characterIdentity} #CharListButtonAndHotSwaps,
        #${ID.characterIdentity} #HotSwapWrapper,
        #${ID.characterIdentity} #avatar-and-name-block,
        #${ID.characterIdentity} #avatar-and-name-block > div,
        #${ID.characterIdentity} #avatar_div,
        #${ID.characterIdentity} #avatar_controls,
        #${ID.characterIdentity} #tags_div,
        #${ID.characterIdentity} #spoiler_free_desc,
        #${ID.characterContent} #descriptionWrapper,
        #${ID.characterContent} #firstMessageWrapper {
          min-width: 0 !important;
          width: 100% !important;
          max-width: none !important;
          box-sizing: border-box;
        }
        #${ID.characterIdentity} #avatar-and-name-block {
          flex-direction: column !important;
          flex-wrap: nowrap !important;
          gap: 10px;
        }
        #${ID.characterIdentity} #avatar-and-name-block > .expander {
          /* Supports both native flex and the theme's grid + display:contents.
             Do not force native display values or interfere with hide/show. */
          grid-template-columns: minmax(0, 1fr) !important;
          grid-template-rows: none !important;
          grid-auto-flow: row;
          row-gap: 10px !important;
        }
        #${ID.characterIdentity} #avatar_div_div,
        #${ID.characterIdentity} #avatar_controls,
        #${ID.characterIdentity} #tags_div {
          grid-column: 1 !important;
          grid-row: auto !important;
        }
        #${ID.characterIdentity} #avatar_div {
          flex: 0 0 auto !important;
          flex-direction: column !important;
          flex-wrap: nowrap !important;
          align-items: stretch !important;
          justify-content: flex-start !important;
          height: auto !important;
          gap: 10px;
        }
        #${ID.characterIdentity} #avatar_div_div {
          flex: 0 0 auto !important;
          width: min(100%, 320px) !important;
          max-width: 100% !important;
          min-width: 0 !important;
          height: auto !important;
          min-height: 0 !important;
          max-height: none !important;
          aspect-ratio: 2 / 3 !important;
          align-self: center !important;
          justify-self: center;
          margin: 0 !important;
          padding: 0;
          box-sizing: border-box;
          overflow: hidden;
          position: relative;
        }
        #${ID.characterIdentity} #avatar_load_preview {
          width: 100% !important;
          height: 100% !important;
          min-width: 0 !important;
          max-width: none !important;
          max-height: none !important;
          position: absolute;
          inset: 0;
          object-fit: cover;
          box-sizing: border-box;
        }
        #${ID.characterIdentity} #avatar_controls {
          flex: 0 0 auto !important;
          flex-direction: column !important;
          height: auto !important;
          padding: 0;
          gap: 8px;
          align-items: stretch !important;
        }
        #${ID.characterIdentity} #avatar_controls > .buttons_block {
          flex: 0 0 auto !important;
          flex-direction: row !important;
          flex-wrap: wrap !important;
          justify-content: center !important;
          width: 100%;
          min-width: 0;
          height: auto !important;
          gap: 6px;
        }
        #${ID.characterIdentity} #avatar_controls > label {
          flex: 0 0 auto !important;
          width: 100%;
          min-width: 0;
          height: auto !important;
        }
        #${ID.characterIdentity} #char-management-dropdown,
        #${ID.characterIdentity} #tagInput,
        #${ID.characterContent} textarea {
          width: 100%;
          min-width: 0;
          max-width: 100%;
          box-sizing: border-box;
        }
        #${ID.characterContent} #descriptionWrapper,
        #${ID.characterContent} #firstMessageWrapper { flex: 0 0 auto; }
        #${ID.characterContent} #description_textarea { min-height: 280px; }
        #${ID.characterContent} #firstmessage_textarea { min-height: 180px; }
        #${ID.characterContent} .title_restorable { flex-wrap: wrap; gap: 6px; }
      }

    `;
    style.textContent += `
      [data-tle-fold-wrapper] { width: 100%; }
      [data-tle-fold-wrapper] > .inline-drawer-toggle { cursor: pointer; }
      [data-tle-fold-wrapper] > .inline-drawer-content { min-width: 0; }
      #${ID.panel} .tle-fold-options {
        display: grid;
        gap: 8px;
        margin-top: 12px;
      }
      #${ID.panel} .tle-fold-options > strong {
        margin-top: 5px;
        font-size: .88em;
        opacity: .72;
      }

      /* Mobile debugger uses native dialog Top Layer; its body scrolls independently. */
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
        background: #171518 !important;
        color: #f2e9e8 !important;
        border: 1px solid #75636b !important;
        border-radius: 14px !important;
        box-shadow: 0 8px 32px #0009 !important;
        overflow: hidden !important;
        font: 14px/1.45 system-ui, sans-serif !important;
      }
      #tle-mobile-debugger[open] { display: flex !important; }
      #tle-mobile-debugger::backdrop { background: rgb(8 7 9 / 58%); }
      #tle-mobile-debugger .tle-debug-head {
        display: flex; flex: 0 0 auto; align-items: center; gap: 9px; padding: 12px;
        border-bottom: 1px solid #51454a;
      }
      #tle-mobile-debugger .tle-debug-head span { opacity: .7; font-size: 12px; }
      #tle-mobile-debugger .tle-debug-head button {
        margin-left: auto; font-size: 24px; background: transparent;
        color: inherit; border: 0; padding: 0 8px;
      }
      #tle-mobile-debugger .tle-debug-body {
        display: flex; flex: 1 1 auto; min-height: 0; flex-direction: column;
        gap: 9px; padding: 10px; overflow: auto; overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
      }
      #tle-mobile-debugger .tle-debug-hint { margin: 0; font-size: 12px; opacity: .75; }
      #tle-mobile-debugger textarea {
        width: 100%; min-height: 150px; max-height: 34vh; resize: vertical;
        box-sizing: border-box; background: #242126; color: #f5eeee;
        border: 1px solid #62545c; border-radius: 8px; padding: 10px;
        font: 12px/1.5 ui-monospace, monospace;
      }
      #tle-mobile-debugger .tle-debug-actions { display: flex; flex-wrap: wrap; gap: 7px; flex: 0 0 auto; }
      #tle-mobile-debugger button {
        background: #393038; color: #f7eeee; border: 1px solid #796670;
        border-radius: 7px; padding: 8px 10px; font-size: 12px;
      }
      #tle-mobile-debugger .tle-debug-label { font-weight: 650; font-size: 12px; opacity: .85; }
      #tle-mobile-debugger pre {
        margin: 0; min-height: 100px; max-height: 34vh; overflow: auto;
        white-space: pre-wrap; overflow-wrap: anywhere; background: #100f12;
        border: 1px solid #40383e; border-radius: 8px; padding: 10px;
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

      /* Centered modal surfaces for the group manager and information-station quick pickers. */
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
      #${ID.chatToolsPanel},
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
.tle-quick-picker-surface .tle-quick-heading {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
}
.tle-quick-picker-surface .tle-quick-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1.08em;
  font-weight: 700;
}
.tle-quick-picker-surface .tle-quick-stream-toggle {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 5px;
  min-width: 0;
  color: inherit;
  font-size: .82em;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
}
.tle-quick-picker-surface .tle-quick-stream-toggle input {
  flex: 0 0 auto;
  margin: 0;
}
.tle-quick-picker-surface .tle-quick-stream-toggle small {
  font-size: 1em;
  opacity: .82;
}
.tle-quick-picker-surface .tle-quick-stream-toggle[aria-disabled="true"] {
  opacity: .48;
  cursor: not-allowed;
}
.tle-quick-picker-surface .tle-quick-close {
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
.tle-quick-picker-surface .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }
.tle-quick-picker-surface .tle-search-field { flex: 0 0 auto; }
.tle-quick-picker-surface .scrollableInner {
  flex: 1 1 auto;
  min-height: 0 !important;
  overflow: auto;
  overscroll-behavior: contain;
}

      .tle-quick-manager .tle-quick-heading {
        display: flex;
        flex: 0 0 auto;
        flex-wrap: nowrap;
        align-items: center;
        gap: 6px;
        min-width: 0;
        padding-bottom: 8px;
        border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
      }
      .tle-quick-manager .tle-quick-title {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 1.12em;
        font-weight: 700;
      }
      .tle-quick-manager .tle-quick-heading-actions {
        display: flex;
        flex: 0 0 auto;
        flex-wrap: nowrap;
        align-items: center;
        justify-content: flex-end;
        gap: 4px;
        min-width: 0;
        margin-left: auto;
      }
      .tle-quick-manager .tle-quick-heading-actions[hidden] { display: none !important; }
      .tle-quick-manager .tle-quick-heading-actions > button {
        flex: 0 0 auto;
        white-space: nowrap;
      }
      .tle-quick-manager .tle-quick-close {
        display: grid;
        place-items: center;
        flex: 0 0 36px;
        width: 36px;
        height: 36px;
        padding: 0;
        border: 0;
        border-radius: 8px;
        color: inherit;
        background: rgb(127 127 127 / 12%);
        font-size: 20px;
        line-height: 1;
        cursor: pointer;
      }
      .tle-quick-manager .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }
      .tle-quick-manager .tle-quick-hint,
      .tle-quick-manager .tle-quick-status {
        flex: 0 0 auto;
        opacity: .68;
        font-size: .82em;
      }
      .tle-quick-manager .tle-quick-tabs,
      .tle-quick-manager .tle-quick-operations {
        flex: 0 0 auto;
        gap: 5px;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-tabs {
        flex-wrap: nowrap;
        overflow-x: auto;
        padding-bottom: 3px;
      }
      .tle-quick-manager .tle-quick-tabs > button { flex: 0 0 auto; }
      .tle-quick-manager .tle-quick-tabs > button[aria-pressed="true"],
      .tle-quick-manager .tle-quick-group-bar > button[aria-pressed="true"] {
        border-color: var(--SmartThemeQuoteColor, currentColor);
        color: var(--SmartThemeQuoteColor, inherit);
      }
      .tle-quick-manager .tle-quick-group-bar {
        flex: 0 0 auto;
        flex-wrap: nowrap;
        gap: 6px;
        min-width: 0;
        overflow-x: auto;
        padding: 3px 0 8px;
        border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 18%));
      }
      .tle-quick-manager .tle-quick-group-bar > button { flex: 0 0 auto; }
      .tle-quick-manager .tle-quick-edit {
        display: grid;
        grid-template-columns: minmax(0, 1fr) repeat(3, auto);
        align-items: center;
        gap: 8px;
        flex: 0 0 auto;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-edit > input { width: 100%; min-width: 0; }
      .tle-quick-manager .tle-quick-list .checkbox_label {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        width: 100%;
        min-width: 0;
        margin: 0;
        padding: 8px 4px;
        border-bottom: 1px solid rgb(127 127 127 / 12%);
        box-sizing: border-box;
      }
      .tle-quick-manager .tle-quick-list .checkbox_label:last-child { border-bottom: 0; }
      .tle-quick-manager .tle-quick-list .checkbox_label > span {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      /* Organizer workspace: desktop gets three independently scrollable columns.
         Narrow screens flatten the same controls back into the existing single-column flow. */
      .tle-quick-manager .tle-organizer-workspace,
      .tle-quick-manager .tle-organizer-pane {
        display: contents;
      }
      .tle-quick-manager .tle-organizer-pane-title { display: none; }
      /* Only result wrapping belongs to TLE; input/button visuals and sizing
         come from the host's search controls, menu_button and flex utilities. */
      .tle-quick-manager .tle-content-text { white-space: pre-wrap; overflow-wrap: anywhere; }
      .tle-quick-manager .tle-quick-group-heading {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-category-row {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-category-row .tle-quick-tabs {
        flex: 1 1 auto;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-group-actions {
        display: flex;
        flex: 0 0 auto;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-start;
        gap: 4px;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-group-actions > button { flex: 0 0 auto; }
      .tle-quick-manager .tle-quick-group-editor { gap: 6px; min-width: 0; }
      .tle-quick-manager .tle-quick-group-create-row,
      .tle-quick-manager .tle-quick-group-rename-row {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-group-create-row { flex-wrap: wrap; }
      .tle-quick-manager .tle-quick-group-rename-row { flex-wrap: nowrap; }
      .tle-quick-manager .tle-quick-group-create-row > .text_pole,
      .tle-quick-manager .tle-quick-group-rename-row > .text_pole {
        flex: 1 1 9rem;
        width: auto;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-group-create-row > button,
      .tle-quick-manager .tle-quick-group-rename-row > button,
      .tle-quick-manager .tle-quick-group-delete-actions > button {
        flex: 0 0 auto;
        width: auto;
        max-width: 100%;
        white-space: nowrap;
      }
      .tle-quick-manager .tle-quick-group-selection { gap: 6px; min-width: 0; }
      .tle-quick-manager .tle-quick-group-selection-summary { gap: 4px 8px; min-width: 0; }
      .tle-quick-manager .tle-quick-group-selection-name { overflow-wrap: anywhere; }
      .tle-quick-manager .tle-quick-group-selection-count { min-width: 0; opacity: .72; }
      .tle-quick-manager .tle-quick-group-management-hint {
        display: block;
        min-width: 0;
        opacity: .72;
        font-size: .82em;
        line-height: 1.4;
      }
      .tle-quick-manager .tle-quick-group-delete-actions { gap: 6px; min-width: 0; flex-wrap: nowrap; }
      .tle-quick-manager .tle-quick-group-delete-confirm { gap: 6px; min-width: 0; }
      .tle-quick-manager .tle-quick-group-delete-message { display: block; min-width: 0; white-space: normal; }
      .tle-quick-manager .tle-quick-filter-bar {
        display: flex;
        flex: 1 1 auto;
        flex-wrap: nowrap;
        gap: 6px;
        min-width: 0;
        max-height: none;
        overflow-x: auto;
        overflow-y: hidden;
        padding: 0 0 2px;
      }
      .tle-quick-manager .tle-quick-toolbar {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-items: center;
        gap: 7px;
        flex: 0 0 auto;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-toolbar > select {
        width: 100%;
        min-width: 0;
        margin: 0;
      }
      #tle-organizer-panel .tle-search-heading-tools .tle-quick-backup-row {
        display: flex;
        flex: 0 0 auto;
        flex-wrap: nowrap;
        align-items: center;
        justify-content: flex-end;
        gap: 3px;
        min-width: 0;
      }
      #tle-organizer-panel .tle-search-heading-tools .tle-quick-backup-row > .tle-quick-icon-action {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;
        min-width: 28px;
        min-height: 28px;
      }
      #tle-organizer-panel .tle-search-heading-tools .tle-quick-theme-import {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        min-width: 0;
      }
      #tle-organizer-panel .tle-search-heading-tools .tle-quick-theme-import > button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        white-space: nowrap;
      }
      .tle-quick-manager .tle-content-rule-details {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
      }
      .tle-quick-manager .tle-content-rule-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .tle-quick-manager .tle-content-rule-toolbar > .text_pole {
        flex: 1 1 12rem;
        min-width: 0;
        width: auto;
      }
      .tle-quick-manager .tle-content-rule-toolbar > button {
        flex: 0 0 auto;
        width: auto;
        max-width: 100%;
        white-space: nowrap;
      }
      .tle-quick-manager .tle-content-rule-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
      }
      .tle-quick-manager .tle-content-rule {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .tle-quick-manager .tle-content-rule > .text_pole {
        flex: 1 1 12rem;
        min-width: 0;
        width: auto;
      }
      .tle-quick-manager .tle-content-rule > button {
        flex: 0 0 auto;
        width: auto;
        white-space: nowrap;
      }
      .tle-quick-manager .tle-content-rule-help { display: block; min-width: 0; }
      .tle-quick-manager .tle-content-rule-paths { width: 100%; min-width: 0; box-sizing: border-box; }

      @media screen and (min-width: 1001px) {
        .tle-quick-manager .tle-organizer-workspace {
          display: grid;
          grid-template-columns: minmax(138px, .78fr) minmax(168px, .92fr) minmax(360px, 2.3fr);
          column-gap: 0;
          row-gap: 0;
          flex: 1 1 auto;
          min-width: 0;
          min-height: 0;
        }
        /* Real HR elements use vertical writing mode so their logical block-start
           border becomes a full-height vertical rule without transform geometry. */
        .tle-quick-manager .tle-organizer-pane {
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-width: 0;
          min-height: 0;
          overflow: hidden;
          padding: 10px;
          border: 0;
          border-radius: 0;
          background: transparent;
        }
        /* Both pane headings fill their own column; the group heading is nested in a flex row. */
        .tle-quick-manager .tle-organizer-pane-title {
          display: block;
          flex: 0 0 auto;
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
        }
        .tle-quick-manager .tle-quick-category-row {
          flex: 1 1 auto;
          flex-direction: column;
          align-items: stretch;
          gap: 8px;
          min-height: 0;
          overflow: hidden;
        }
        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          flex-wrap: nowrap;
          align-items: flex-start;
          gap: 5px;
          min-width: 0;
          min-height: 0;
          overflow-x: hidden;
          overflow-y: auto;
          padding: 0 2px 2px 0;
        }
        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs > button {
          flex: 0 0 auto;
          align-self: flex-start;
          width: auto;
          max-width: 100%;
          min-width: 0;
          justify-content: flex-start;
          text-align: left;
          white-space: nowrap;
        }
        .tle-quick-manager .tle-quick-filter-bar {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          flex-wrap: nowrap;
          align-items: stretch;
          gap: 5px;
          min-width: 0;
          min-height: 0;
          max-height: none;
          overflow-x: hidden;
          overflow-y: auto;
          padding: 0 2px 2px 0;
        }
        .tle-quick-manager .tle-quick-filter-bar > .tle-quick-filter-item {
          flex: 0 0 auto;
          width: 100%;
          max-width: none;
        }
        .tle-quick-manager .tle-quick-filter-item > .tle-quick-filter {
          flex: 1 1 auto;
          width: auto;
          max-width: 100%;
          justify-content: space-between;
          text-align: left;
          white-space: normal;
        }
        .tle-quick-manager .tle-quick-group-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: flex-start;
          gap: 4px;
        }
        .tle-quick-manager .tle-quick-group-actions > button {
          flex: 0 0 auto;
          min-width: 0;
          white-space: nowrap;
        }
        .tle-quick-manager .tle-quick-toolbar {
          display: flex;
          flex: 0 0 auto;
          min-width: 0;
        }
        .tle-quick-manager .tle-quick-operations { flex: 0 0 auto; }
        .tle-quick-manager .tle-quick-list { flex: 1 1 auto; min-height: 0 !important; }
      }
      @media (max-width: 1000px) {
        /* Keep the mobile controls compact; the list owns the remaining height. */
        #tle-organizer-panel.drawer-content > .tle-organizer-resources.tle-quick-manager > .tle-organizer-resource-page {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          grid-template-rows: auto auto 38px 36px 34px auto auto auto auto auto minmax(0, 1fr) auto;
          grid-template-areas:
            "heading heading"
            "search search"
            "categories categories"
            "groups groups"
            "target actions"
            "manage manage"
            "world world"
            "operations operations"
            "import import"
            "delete delete"
            "list list"
            "status status";
          align-content: stretch;
          align-items: stretch;
          gap: 5px 7px;
          min-width: 0;
          min-height: 0;
        }
        .tle-quick-manager .tle-content-heading { grid-area: heading; }
        .tle-quick-manager .tle-organizer-resource-search-row { grid-area: search; }
        .tle-quick-manager .tle-quick-category-row {
          grid-area: categories;
          display: flex;
          align-items: stretch;
          height: 38px;
          min-height: 38px;
          max-height: 38px;
          min-width: 0;
          overflow: hidden;
        }
        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs {
          position: relative;
          display: flex;
          align-items: flex-start;
          height: 38px;
          min-height: 38px;
          max-height: 38px;
          min-width: 0;
          overflow-x: auto;
          overflow-y: hidden;
          padding: 0 0 5px;
          scrollbar-width: none;
          -ms-overflow-style: none;
          -webkit-overflow-scrolling: touch;
        }
        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs::-webkit-scrollbar,
        .tle-quick-manager .tle-quick-filter-bar::-webkit-scrollbar,
        .tle-quick-manager .tle-worldbook-filter-bar::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }
        .tle-quick-manager .tle-quick-category-row .tle-quick-tabs > button {
          flex: 0 0 auto;
          height: 30px;
          min-height: 30px;
          margin: 0;
          padding-block: 4px;
        }
        .tle-quick-manager .tle-quick-filter-bar {
          grid-area: groups;
          position: relative;
          display: flex;
          flex: 1 1 auto;
          flex-wrap: nowrap;
          align-items: flex-start;
          height: 36px;
          min-height: 36px;
          max-height: 36px;
          min-width: 0;
          overflow-x: auto;
          overflow-y: hidden;
          padding: 0 0 5px;
          gap: 4px;
          scrollbar-width: none;
          -ms-overflow-style: none;
          -webkit-overflow-scrolling: touch;
        }
        .tle-quick-manager .tle-quick-filter-bar > .tle-quick-filter-item {
          width: auto;
          max-width: min(72vw, 260px);
          flex: 0 0 auto;
        }
        .tle-quick-manager .tle-quick-filter-item > .tle-quick-filter {
          width: auto;
          max-width: 100%;
          flex: 1 1 auto;
        }
        .tle-quick-manager .tle-quick-filter-label {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .tle-quick-manager .tle-quick-group-heading { display: none; }
        .tle-quick-manager .tle-quick-toolbar {
          grid-area: target;
          display: flex;
          flex: 1 1 auto;
          min-width: 0;
        }
        .tle-quick-manager .tle-quick-toolbar > select {
          width: 100%;
          min-width: 0;
          height: 34px;
          min-height: 34px;
          margin: 0;
        }
        .tle-quick-manager .tle-quick-group-actions {
          grid-area: actions;
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: flex-end;
          gap: 4px;
          min-width: 0;
        }
        .tle-quick-manager .tle-quick-group-actions > button {
          flex: 0 0 auto;
          min-height: 34px;
          margin: 0;
          white-space: nowrap;
        }
        .tle-quick-manager .tle-quick-group-editor { grid-area: manage; }
        .tle-quick-manager .tle-worldbook-filter-bar {
          grid-area: world;
          position: relative;
          height: 36px;
          min-height: 36px;
          max-height: 36px;
          padding: 0 0 5px;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .tle-quick-manager .tle-quick-tabs.tle-has-horizontal-overflow,
        .tle-quick-manager .tle-quick-filter-bar.tle-has-horizontal-overflow,
        .tle-quick-manager .tle-worldbook-filter-bar.tle-has-horizontal-overflow {
          background-image:
            linear-gradient(rgb(127 127 127 / 16%), rgb(127 127 127 / 16%)),
            linear-gradient(rgb(from var(--SmartThemeQuoteColor, #8bbfd0) r g b / .62), rgb(from var(--SmartThemeQuoteColor, #8bbfd0) r g b / .62));
          background-position: left bottom, var(--tle-scrollbar-thumb-left, 0px) bottom;
          background-size: 100% 3px, var(--tle-scrollbar-thumb-width, 0px) 3px;
          background-repeat: no-repeat;
        }
        .tle-quick-manager .tle-quick-operations {
          grid-area: operations;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          grid-auto-rows: 30px;
          align-content: start;
          align-items: stretch;
          gap: 3px 4px;
          width: 100%;
          min-width: 0;
          margin: 0;
          padding: 0;
        }
        .tle-quick-manager .tle-quick-operations > button {
          width: 100%;
          min-width: 0;
          height: 30px;
          min-height: 30px;
          margin: 0;
          padding: 3px 2px;
          box-sizing: border-box;
          font-size: .76em;
          line-height: 1.1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .tle-quick-manager .tle-quick-import-confirm { grid-area: import; }
        .tle-quick-manager .tle-quick-delete-confirm { grid-area: delete; }
        .tle-quick-manager .tle-quick-list {
          grid-area: list;
          min-height: 0 !important;
          align-self: stretch;
        }
        .tle-quick-manager .tle-quick-status { grid-area: status; }
      }

      .tle-quick-manager .tle-quick-filter-item {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 5px;
        width: 100%;
        min-width: 0;
        max-width: 100%;
      }
      .tle-quick-manager .tle-quick-filter-item > .tle-quick-filter {
        display: flex;
        flex: 1 1 auto;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: auto;
        min-width: 0;
        max-width: 100%;
        text-align: left;
        cursor: pointer;
      }
      .tle-quick-manager .tle-quick-filter-select {
        display: flex;
        flex: 0 0 28px;
        align-items: center;
        justify-content: center;
        min-width: 28px;
        min-height: 28px;
        cursor: pointer;
      }
      .tle-quick-manager .tle-quick-filter-select[hidden] { display: none !important; }
      .tle-quick-manager .tle-quick-filter-select > input { margin: 0; }
      .tle-quick-manager .tle-quick-filter[aria-pressed="true"] {
        color: var(--SmartThemeQuoteColor, inherit);
        font-weight: 600;
      }
      .tle-quick-manager .tle-quick-filter-label { min-width: 0; overflow-wrap: anywhere; }
      .tle-quick-manager .tle-quick-filter-count { flex: 0 0 auto; opacity: .72; }
      .tle-quick-manager .tle-quick-group-tag {
        appearance: none;
        -webkit-appearance: none;
        flex: 0 0 auto;
        max-width: 100%;
        padding: 4px 9px;
        border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 24%));
        border-radius: 999px;
        color: var(--SmartThemeBodyColor, inherit);
        background: rgb(127 127 127 / 7%);
        font: inherit;
        font-size: .8em;
        line-height: 1.3;
        cursor: pointer;
      }
      .tle-quick-manager .tle-quick-list {
        flex: 1 1 auto;
        min-height: 100px !important;
        padding: 5px 8px;
        border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
        border-radius: 10px;
        box-sizing: border-box;
        overflow: auto;
        overscroll-behavior: contain;
        background: rgb(127 127 127 / 5%);
      }
      .tle-quick-manager .tle-quick-item {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        min-width: 0;
        margin: 0;
        padding: 7px 3px;
        border-bottom: 1px solid rgb(127 127 127 / 11%);
        box-sizing: border-box;
      }
      .tle-quick-manager .tle-quick-item:last-child { border-bottom: 0; }
      .tle-quick-manager .tle-quick-item-check { flex: 0 0 auto; margin: 0; }
      .tle-quick-manager .tle-quick-item-copy {
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .tle-quick-manager .tle-quick-item-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .tle-quick-manager 
.tle-quick-item-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.tle-quick-item-title-row .tle-quick-item-title { min-width: 0; }
.tle-quick-item-status {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  padding: 1px 6px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 25%));
  border-radius: 999px;
  font-size: 10px;
  line-height: 1.35;
  white-space: nowrap;
  opacity: .82;
}
.tle-quick-item-status.is-orphan {
  color: var(--SmartThemeEmColor, #c66);
  border-color: color-mix(in srgb, var(--SmartThemeEmColor, #c66) 38%, transparent);
}
.tle-quick-item-status.is-warning { color: var(--SmartThemeQuoteColor, currentColor); }
.tle-quick-item-status.is-pending { opacity: .64; }
.tle-quick-manager .tle-quick-item-worldbook .tle-quick-item-detail {
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.35;
}
.tle-quick-item-detail {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: .8em;
        opacity: .62;
      }
      .tle-quick-manager .tle-quick-group-tag {
        flex: 0 0 auto;
        max-width: min(34%, 180px);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        margin-left: auto;
        font-size: .76em;
      }
      .tle-quick-manager .tle-quick-group-tag:hover {
        border-color: var(--SmartThemeQuoteColor, currentColor);
        color: var(--SmartThemeQuoteColor, inherit);
      }
      .tle-quick-manager .tle-quick-empty {
        margin: 12px 4px;
        opacity: .62;
        text-align: center;
        font-size: .88em;
      }
      .tle-quick-avatar {
        display: inline-flex;
        flex: 0 0 32px;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        overflow: hidden;
        border-radius: 7px;
        background: rgb(127 127 127 / 13%);
      }
      .tle-quick-avatar img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center;
      }
      .tle-quick-avatar.is-fallback::before {
        content: '♙';
        font-size: 17px;
        opacity: .5;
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
          border-radius: 12px;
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
          border-radius: 12px;
          overflow: visible;
        }
        /* Companion management/editing needs the same usable mobile width as
           the Session Tools panel. Keep their 560px desktop width unchanged. */
        #tle-quick-picker:is([data-tle-quick-panel="companion-manager"], [data-tle-quick-panel="companion-editor"]) > .tle-quick-picker-surface {
          width: calc(100vw - 16px);
          max-width: calc(100vw - 16px);
        }
      }

      /* Optional packages are separate, theme-aware cards; actions stay in each card footer. */
      #${ID.panel} .tle-optional-package-list {
        display: grid;
        gap: 12px;
        min-width: 0;
        margin-top: 12px;
      }
      #${ID.panel} .tle-optional-card {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 9px;
        min-width: 0;
        padding: 12px;
        border: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 70%, transparent);
        border-radius: 12px;
        background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 16%, transparent);
      }
      #${ID.panel} .tle-optional-card-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;
      }
      #${ID.panel} .tle-optional-heading-copy {
        display: grid;
        flex: 1 1 auto;
        gap: 5px;
        min-width: 0;
      }
      #${ID.panel} .tle-optional-title-line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px 8px;
        min-width: 0;
      }
      #${ID.panel} .tle-optional-title-line > strong {
        min-width: 0;
        font-size: .98em;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }
      #${ID.panel} .tle-optional-version {
        display: block;
        min-width: 0;
        font-size: .78em;
        line-height: 1.45;
        opacity: .72;
        overflow-wrap: anywhere;
      }
      #${ID.panel} .tle-optional-summary {
        display: block;
        margin: 0;
        font-size: .84em;
        line-height: 1.45;
        opacity: .78;
        overflow-wrap: anywhere;
      }
      #${ID.panel} .tle-optional-meta {
        display: grid;
        gap: 4px;
        min-width: 0;
        font-size: .78em;
        line-height: 1.45;
        opacity: .72;
      }
      #${ID.panel} .tle-optional-entry { display: block; overflow-wrap: anywhere; }
      #${ID.panel} .tle-optional-more {
        display: grid !important;
        flex: 0 0 32px;
        place-items: center;
        width: 32px !important;
        min-width: 32px !important;
        height: 30px;
        margin: 0 !important;
        padding: 0 !important;
        border-radius: 8px;
      }
      #${ID.panel} .tle-optional-status {
        margin: 0;
        padding: 7px 9px;
        border-radius: 8px;
        background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 18%, transparent);
        font-size: .78em;
        line-height: 1.4;
        overflow-wrap: anywhere;
      }
      #${ID.panel} .tle-optional-card .tle-optional-actions {
        display: flex !important;
        flex-flow: row wrap !important;
        align-items: center;
        justify-content: flex-start;
        gap: 7px;
        min-width: 0;
        padding-top: 8px;
        border-top: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 55%, transparent);
      }
      #${ID.panel} .tle-optional-card .tle-optional-actions > .menu_button {
        display: inline-flex !important;
        flex: 0 0 auto;
        align-items: center;
        justify-content: center;
        width: auto !important;
        min-width: 0;
        max-width: 100%;
        margin: 0 !important;
      }
      #${ID.panel} .tle-optional-card .tle-optional-actions > .menu_button[hidden] {
        display: none !important;
      }
      @media (max-width: 480px) {
        #${ID.panel} .tle-optional-card { gap: 8px; padding: 10px; }
        #${ID.panel} .tle-optional-card .tle-optional-actions { gap: 6px; }
      }

      /* TLE-owned button labels never wrap. Native Tavern controls outside these roots are untouched. */
      #${ID.panel} button,
      #${ID.nav} button,
      #${ID.workspaceHeader} button,
      #${ID.mobileToggle},
      #${ID.dockToggle},
      #${ID.chatShortcut},
      #${ID.chatToolsButton},
      #${ID.chatToolsPanel} button,
      #${ID.scrollBottom},
      #${ID.diagnosticButton},
      #tle-quick-picker button,
      #tle-mobile-debugger button,
      #tle-global-search-panel button,
      .tle-sidebar-info button {
        white-space: nowrap;
      }

      /* Hide in place: TT owns parameter parents, order and source visibility. */
      [data-tle-preset-folded] { display: none !important; }

      /* Search is a centered modal; the rail always keeps its navigation and information visible. */


    `;
    state.style = style;
  }

  const NAV_LABELS_STORAGE_KEY = 'tle.desktopNavLabels';
  const NAV_MODE_STORAGE_KEY = 'tle.navigationMode';
  const GLOBAL_SEARCH_ENABLED_KEY = 'tle.globalSearch.enabled';
  function getGlobalSearchEnabled() {
    try { return HOST_WIN.localStorage.getItem(GLOBAL_SEARCH_ENABLED_KEY) !== 'false'; }
    catch { return true; }
  }
  let globalSearchEnabled = getGlobalSearchEnabled();
  function applyGlobalSearchAvailability() {
    const available = globalSearchEnabled;
    HOST_DOC.body.toggleAttribute('data-tle-search-available', available);
    const searchButton = state.workspaceHeader?.querySelector('#' + ID.searchToggle);
    if (searchButton) searchButton.hidden = !available;
    if (!available && state.globalSearchOpen) closeGlobalSearch();
    const setting = state.panel?.querySelector('[data-tle-setting="global-search"]');
    if (setting) setting.checked = globalSearchEnabled;
    if (state.organizerEntry?.isConnected) syncRail();
  }
  function setGlobalSearchEnabled(enabled) {
    globalSearchEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(GLOBAL_SEARCH_ENABLED_KEY, String(globalSearchEnabled)); } catch {}
    applyGlobalSearchAvailability();
  }
  const PC_HAMBURGER_KEY = 'tle.pcHamburgerEnabled';
  function getPcHamburgerEnabled() {
    try { return HOST_WIN.localStorage.getItem(PC_HAMBURGER_KEY) === 'true'; }
    catch { return false; }
  }
  let pcHamburgerEnabled = getPcHamburgerEnabled();

  const CHAT_SHORTCUT_DESTINATION_KEY = 'tle.chatShortcutDestination';
  function getChatShortcutDestination() {
    try {
      return HOST_WIN.localStorage.getItem(CHAT_SHORTCUT_DESTINATION_KEY) === 'welcome'
        ? 'welcome' : 'chat';
    } catch {
      return 'chat';
    }
  }
  let chatShortcutDestination = getChatShortcutDestination();
  function setChatShortcutDestination(destination) {
    chatShortcutDestination = destination === 'welcome' ? 'welcome' : 'chat';
    try {
      HOST_WIN.localStorage.setItem(CHAT_SHORTCUT_DESTINATION_KEY, chatShortcutDestination);
    } catch {}
  }

  const RECORD_PREVIEW_ENABLED_KEY = 'tle.home.recordPreview.enabled';
  let recordPreviewEnabled = getStoredBool(RECORD_PREVIEW_ENABLED_KEY, true);
  const CHAT_TOOLS_ENABLED_KEY = 'tle.chatTools.enabled';
  const CHAT_QUICK_ACTIONS_ENABLED_KEY = 'tle.chatQuickActions.enabled';
  const CHAT_FADE_ENABLED_KEY = 'tle.chatFade.enabled';
  const SCROLL_BOTTOM_ENABLED_KEY = 'tle.scrollBottom.enabled';
  const CHAT_FADE_BOTTOM_PADDING_KEY = 'tle.chatFade.bottomPadding';
  const MASK_HERO_ENABLED_KEY = 'tle.maskHero.enabled';
  let maskHeroEnabled = getStoredBool(MASK_HERO_ENABLED_KEY, false);
  let chatToolsEnabled = getStoredBool(CHAT_TOOLS_ENABLED_KEY, true);
  let chatQuickActionsEnabled = getStoredBool(CHAT_QUICK_ACTIONS_ENABLED_KEY, true);
  let chatFadeEnabled = getStoredBool(CHAT_FADE_ENABLED_KEY, false);
  let scrollBottomEnabled = getStoredBool(SCROLL_BOTTOM_ENABLED_KEY, true);
  let chatFadeBottomPaddingEnabled = getStoredBool(CHAT_FADE_BOTTOM_PADDING_KEY, true);

  function setRecordPreviewEnabled(enabled) {
    recordPreviewEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(RECORD_PREVIEW_ENABLED_KEY, String(recordPreviewEnabled)); } catch {}
    const input = state.panel?.querySelector('[data-tle-setting="record-preview-enabled"]');
    if (input) input.checked = recordPreviewEnabled;
    galleryHome?.setEnabled?.(recordPreviewEnabled);
  }

  function setChatToolsEnabled(enabled) {
    chatToolsEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(CHAT_TOOLS_ENABLED_KEY, String(chatToolsEnabled)); } catch {}
    const input = state.panel?.querySelector('[data-tle-setting="chat-tools-enabled"]');
    if (input) input.checked = chatToolsEnabled;
    if (!chatToolsEnabled) {
      setMaskHeroEnabled(false);
      closeChatTools(false);
    }
    queueChatShortcutRefresh();
  }

  function setChatQuickActionsEnabled(enabled) {
    chatQuickActionsEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(CHAT_QUICK_ACTIONS_ENABLED_KEY, String(chatQuickActionsEnabled)); } catch {}
    const input = state.panel?.querySelector('[data-tle-setting="chat-quick-actions-enabled"]');
    if (input) input.checked = chatQuickActionsEnabled;
    const actions = state.chatTools.panel?.querySelector('[data-chat-quick-actions]');
    if (actions) actions.hidden = !chatQuickActionsEnabled;
  }

  function setMaskHeroEnabled(enabled) {
    maskHeroEnabled = Boolean(enabled) && chatToolsEnabled;
    try { HOST_WIN.localStorage.setItem(MASK_HERO_ENABLED_KEY, String(maskHeroEnabled)); } catch {}
    const input = state.panel?.querySelector('[data-tle-setting="mask-hero-enabled"]');
    if (input) input.checked = maskHeroEnabled;
    try { moduleKernel.getAPI('session.mask')?.setEnabled?.(maskHeroEnabled); } catch {}
  }

  function setScrollBottomEnabled(enabled) {
    scrollBottomEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(SCROLL_BOTTOM_ENABLED_KEY, String(scrollBottomEnabled)); } catch {}
    const input = state.panel?.querySelector('[data-tle-setting="scroll-bottom-enabled"]');
    if (input) input.checked = scrollBottomEnabled;
    if (!chatScrollBottomEngine) startChatScrollBottomFallback();
    chatScrollBottomEngine?.setEnabled?.(scrollBottomEnabled);
  }

  function setPcHamburgerEnabled(enabled) {
    pcHamburgerEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(PC_HAMBURGER_KEY, String(pcHamburgerEnabled)); } catch {}
    if (!isMobileViewport()) setMobileNavOpen(false);
    updateDockToggle();
  }

  function getNavigationMode() {
    try {
      const saved = HOST_WIN.localStorage.getItem(NAV_MODE_STORAGE_KEY);
      if (saved === 'icons' || saved === 'labels' || saved === 'info') return saved;
    } catch {}
    // Migrate the former PC label checkbox without turning the information station on.
    return getDesktopNavLabelsEnabled() ? 'labels' : 'icons';
  }
  let navigationMode = getNavigationMode();
  /* Image-backed icon opacity applies only when the user enables native
     navigation compatibility repair. Normal themes keep their own CSS opacity. */
  const NAV_ICON_OPACITY_MIN = 0.4;
  const NAV_ICON_OPACITY_MAX = 1;
  function normalizeNavIconOpacity(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0.7;
    return Math.round(Math.min(NAV_ICON_OPACITY_MAX, Math.max(NAV_ICON_OPACITY_MIN, number)) * 20) / 20;
  }
  function readNavIconOpacity() {
    try { return normalizeNavIconOpacity(HOST_WIN.localStorage.getItem(NAV_ICON_OPACITY_KEY) ?? 0.7); }
    catch { return 0.7; }
  }
  let navIconOpacity = readNavIconOpacity();
  function applyNavIconOpacity(save = false) {
    const body = HOST_DOC.body;
    if (compatibilityNavigationRepair) {
      body.style.setProperty('--tle-nav-icon-opacity', String(navIconOpacity));
    } else {
      body.style.removeProperty('--tle-nav-icon-opacity');
    }
    const wrap = state.panel?.querySelector('[data-tle-compat-nav-opacity]');
    if (wrap) wrap.hidden = !compatibilityNavigationRepair;
    const input = state.panel?.querySelector('#tle-nav-icon-opacity');
    if (input) {
      if (Number(input.value) !== navIconOpacity) input.value = String(navIconOpacity);
      input.disabled = !compatibilityNavigationRepair;
    }
    const output = state.panel?.querySelector('[data-tle-nav-icon-opacity-value]');
    if (output) output.textContent = `${Math.round(navIconOpacity * 100)}%`;
    if (save) {
      try { HOST_WIN.localStorage.setItem(NAV_ICON_OPACITY_KEY, String(navIconOpacity)); } catch {}
    }
  }
  function setNavIconOpacity(value, save = false) {
    navIconOpacity = normalizeNavIconOpacity(value);
    applyNavIconOpacity(save);
  }
  applyNavIconOpacity();

  HOST_DOC.body.toggleAttribute('data-tle-search-available', globalSearchEnabled);

  function setNavigationMode(mode) {
    navigationMode = ['icons', 'labels', 'info'].includes(mode) ? mode : 'icons';
    if (HOST_DOC.body.dataset.tleNav) HOST_DOC.body.dataset.tleNav = navigationMode;
    try { HOST_WIN.localStorage.setItem(NAV_MODE_STORAGE_KEY, navigationMode); } catch {}
    applyInfoNavWidth();
    updateInfoStation();
    applyGlobalSearchAvailability();
    applyEngineHubMode();
  }

  function getDesktopNavLabelsEnabled() {
    try {
      return HOST_WIN.localStorage.getItem(NAV_LABELS_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  const INFO_STORAGE_KEY = 'tle.sidebarInfo.v1';
  // Information-station visibility is derived exclusively from navigationMode === 'info'.
  // The legacy standalone enable key is intentionally no longer read.
  const INFO_MODULES = [
    { id: 'preset', title: '当前预设', jump: true },
    { id: 'api', title: 'API 连接与模型', jump: true },
    { id: 'reasoning', title: '当前推理格式', jump: true },
    { id: 'worldInfo', title: '全局世界书', jump: true },
    { id: 'theme', title: '当前 UI 主题', jump: true },
    { id: 'character', title: '当前角色', jump: true },
    { id: 'characterWorldBook', title: '当前角色世界书', jump: true },
    { id: 'persona', title: '当前User身份', jump: true },
  ];
  const INFO_STATION_MODULES = INFO_MODULES.filter(item => item.id !== 'persona');

  // Chat tools are independent of the information station. All mutations still
  // go through SillyTavern's native STscript executor.
  function readInfoSettings() {
    const defaults = Object.fromEntries(INFO_MODULES.map(item => [
      item.id, { visible: true, jump: item.jump, quick: item.id !== 'characterWorldBook' }
    ]));
    try {
      const saved = JSON.parse(HOST_WIN.localStorage.getItem(INFO_STORAGE_KEY) || '{}');
      for (const item of INFO_MODULES) {
        if (saved[item.id]) {
          defaults[item.id] = {
            visible: saved[item.id].visible !== false,
            jump: item.jump ? saved[item.id].jump !== false : false,
            quick: item.id !== 'characterWorldBook' && saved[item.id].quick === true,
          };
        }
      }
    } catch (error) {
      console.warn('[Tavern Layout Engine] 信息站配置读取失败，使用默认设置。', error);
    }
    return defaults;
  }

  let infoSettings = readInfoSettings();
  const NAV_WIDTH_KEY = 'tle.sidebarInfo.navWidth';
  function readInfoNavWidth() {
    try {
      const value = Number(HOST_WIN.localStorage.getItem(NAV_WIDTH_KEY));
      return Number.isFinite(value) && value >= 160 && value <= 420 ? value : 220;
    } catch { return 220; }
  }
  let infoNavWidth = readInfoNavWidth();
  function applyInfoNavWidth() {
    HOST_DOC.body.style.setProperty('--tle-requested-width', navigationMode === 'icons' ? '68px' : `${infoNavWidth}px`);
    const input = state.panel?.querySelector('#tle-info-nav-width');
    if (input) input.disabled = navigationMode === 'icons';
  }
  function saveInfoNavWidth() {
    try { HOST_WIN.localStorage.setItem(NAV_WIDTH_KEY, String(infoNavWidth)); } catch {}
  }

  function saveInfoSettings() {
    try {
      HOST_WIN.localStorage.setItem(INFO_STORAGE_KEY, JSON.stringify(infoSettings));
    } catch (error) {
      console.warn('[Tavern Layout Engine] 信息站配置保存失败。', error);
    }
  }

  function selectedText(selector) {
    const elements = [...HOST_DOC.querySelectorAll(selector)];
    if (!elements.length) return '';

    // Some mobile clients keep hidden/legacy copies of controls in the DOM.
    // Prefer the visible, currently selected control instead of the first ID match.
    const ranked = elements.map((el, index) => {
      const selected = el.tagName === 'SELECT'
        ? (el.selectedOptions?.[0]?.textContent?.trim() || el.value?.trim() || '')
        : (el.value || el.textContent || '').trim();
      const rect = el.getBoundingClientRect();
      const visible = Boolean(el.getClientRects().length && rect.width > 0 && rect.height > 0
        && HOST_WIN.getComputedStyle(el).display !== 'none'
        && HOST_WIN.getComputedStyle(el).visibility !== 'hidden');
      return { selected, visible, index };
    });

    return ranked
      .filter(item => item.selected)
      .sort((a, b) => Number(b.visible) - Number(a.visible) || a.index - b.index)[0]
      ?.selected || '';
  }

  let powerUserRequested = false;
  let powerUserModule = null;
  function getCurrentThemeInfo() {
    // The working cross-client Theme Manager reads the active theme from
    // power_user.js -> power_user.theme. #themes is the theme catalog, not
    // the authoritative active-theme state on every TT build.
    try {
      const active = HOST_WIN.power_user?.theme
        || HOST_WIN.powerUserSettings?.theme
        || HOST_WIN.SillyTavern?.getContext?.()?.powerUserSettings?.theme
        || powerUserModule?.power_user?.theme;
      if (typeof active === 'string' && active.trim()) return active.trim();
    } catch {}

    // Read a live module reference after a single import, including in TT.
    if (!powerUserRequested) {
      powerUserRequested = true;
      try {
        const importHost = HOST_WIN.Function('url', 'return import(url)');
        const url = new URL('/scripts/power-user.js', HOST_WIN.location.href).href;
        importHost(url).then(module => {
          powerUserModule = module;
          queueInfoRefresh();
          quickPanel?.refreshThemeCatalog?.();
        }).catch(() => {});
      } catch {}
    }

    const select = HOST_DOC.getElementById('themes');
    if (!select || select.tagName !== 'SELECT') return '';
    const selected = select.selectedOptions?.[0]
      || (select.selectedIndex >= 0 ? select.options?.[select.selectedIndex] : null);
    return select.value?.trim()
      || selected?.value?.trim()
      || selected?.textContent?.trim()
      || '';
  }

  function getCurrentCharacterInfo() {
    try {
      const context = HOST_WIN.SillyTavern?.getContext?.();
      if (!context || context.groupId != null) return '';
      const id = context.characterId;
      if (id === undefined || id === null || id === '') return '';
      return context.characters?.[id]?.name || context.name2 || '';
    } catch {
      return '';
    }
  }

  function getCurrentCharacterWorldBookInfo() {
    try {
      const context = HOST_WIN.SillyTavern?.getContext?.();
      if (!context || context.groupId != null) return '';
      const id = context.characterId;
      if (id === undefined || id === null || id === '') return '';
      const character = context.characters?.[id];
      if (!character) return '';
      const worldName = character.data?.extensions?.world;
      return typeof worldName === 'string' && worldName.trim()
        ? worldName.trim()
        : '未绑定角色世界书';
    } catch {
      return '';
    }
  }

  function getCurrentPersonaInfo() {
    const name = HOST_DOC.querySelector('#PersonaManagement #your_name')?.textContent?.trim();
    // The visible Persona management panel can retain an edited name that is not active.
    // Prefer the host's current context field when it exists; otherwise display the known current-name node.
    try {
      const context = HOST_WIN.SillyTavern?.getContext?.();
      const contextName = context?.name1;
      if (typeof contextName === 'string' && contextName.trim()) return contextName.trim();
    } catch {}
    return name || '';
  }

  function getApiInfo() {
    const profile = selectedText('#rm_api_block #connection_profiles, #connection_profiles');
    const source = selectedText('#rm_api_block #chat_completion_source, #chat_completion_source');
    const apiPanel = HOST_DOC.querySelector('#rm_api_block');
    let model = '';
    if (apiPanel) {
      const candidates = [...apiPanel.querySelectorAll('select')].filter(el => {
        if (el.id === 'connection_profiles' || el.id === 'chat_completion_source') return false;
        if (el.disabled || el.closest('[style*="display: none"]')) return false;
        const id = (el.id || '').toLowerCase();
        const label = el.labels?.[0]?.textContent || el.getAttribute('aria-label') || '';
        return /model/i.test(id) || /model|模型/i.test(label);
      });
      const active = candidates.find(el => el.getClientRects().length > 0) || candidates[0];
      model = active?.selectedOptions?.[0]?.textContent?.trim() || '';
    }
    return {
      profile: profile || '未读取到连接配置',
      model: model || source || '未读取到模型',
    };
  }

  function getWorldInfo() {
    const select = HOST_DOC.querySelector('#WorldInfo #world_info, #world_info');
    if (!select) return '';
    const names = [...(select.selectedOptions || [])]
      .map(option => option.textContent.trim())
      .filter(Boolean);
    if (names.length) return names.join('、');
    return '未选择全局世界书';
  }

  // TT 2.4 parks AdvancedFormatting's controls outside the live DOM while
  // its drawer is closed. Persist the last actual selection so it survives both
  // DOM unmounts and TLE reloads. Never invent a default format.
  const REASONING_CACHE_KEY = 'tle.sidebarInfo.reasoningFormat.v1';
  function readReasoningFormatCache() {
    try {
      const value = HOST_WIN.localStorage.getItem(REASONING_CACHE_KEY);
      return typeof value === 'string' ? value.trim() : '';
    } catch { return ''; }
  }
  let lastKnownReasoningFormat = readReasoningFormatCache();
  function rememberReasoningFormat(value) {
    const normalized = String(value || '').trim();
    if (!normalized || normalized === lastKnownReasoningFormat) return lastKnownReasoningFormat;
    lastKnownReasoningFormat = normalized;
    try { HOST_WIN.localStorage.setItem(REASONING_CACHE_KEY, normalized); } catch {}
    return lastKnownReasoningFormat;
  }
  function getActiveReasoningName() {
    try {
      const power = HOST_WIN.SillyTavern?.getContext?.()?.powerUserSettings
        || powerUserModule?.power_user || HOST_WIN.power_user || HOST_WIN.powerUserSettings;
      return typeof power?.reasoning?.name === 'string' ? power.reasoning.name : '';
    } catch { return ''; }
  }
  function getReasoningFormat() {
    const current = selectedText('#reasoning_select');
    if (current) return rememberReasoningFormat(current);
    // TT keeps the active preset name in settings even while its DOM is parked.
    // Preserve the existing persisted label as the fallback for older clients.
    const active = getActiveReasoningName();
    if (active) return rememberReasoningFormat(active);
    return lastKnownReasoningFormat;
  }

  // TT may lazy-mount #reasoning_select only after its nested disclosure is
  // expanded. When Advanced Formatting first opens, expand that disclosure
  // programmatically, capture the real value, then restore its prior state.
  // This avoids requiring the user to manually open the Reasoning Formatting
  // section while keeping the original UI disclosure state unchanged.
  let reasoningDisclosureInitPending = false;
  let reasoningDisclosureInitDone = false;
  function markReasoningDisclosureInitialized() {
    reasoningDisclosureInitDone = true;
    state.advancedFormattingInitObserver?.disconnect();
    state.advancedFormattingInitObserver = null;
  }
  function initializeReasoningDisclosure() {
    if (state.destroyed || reasoningDisclosureInitPending || reasoningDisclosureInitDone) return;
    const panel = HOST_DOC.querySelector('#AdvancedFormatting.openDrawer, #advanced_formatting.openDrawer');
    if (!panel) return;

    const mountedSelect = panel.querySelector('#reasoning_select') || HOST_DOC.querySelector('#reasoning_select');
    if (mountedSelect?.value) {
      rememberReasoningFormat(mountedSelect.selectedOptions?.[0]?.textContent?.trim() || mountedSelect.value);
      markReasoningDisclosureInitialized();
      queueInfoRefresh();
      return;
    }

    const details = [...panel.querySelectorAll('details')];
    const target = details.find(item => {
      const summary = item.querySelector(':scope > summary');
      const label = (summary?.textContent || '').trim();
      return /reasoning\s*format|推理.{0,8}格式/i.test(label);
    });
    if (!target) return; // Content may be parked/lazy-mounted; retry on the next panel mutation.

    reasoningDisclosureInitPending = true;
    const wasOpen = target.open;
    if (!wasOpen) target.open = true;

    let frame = 0;
    const cleanup = () => {
      if (frame) HOST_WIN.cancelAnimationFrame(frame);
      frame = 0;
      state.abort.signal.removeEventListener('abort', cleanup);
      // Also restore a parked TT node; it may be mounted again after unload.
      if (!wasOpen) target.open = false;
      reasoningDisclosureInitPending = false;
    };
    const finish = () => {
      frame = 0;
      try {
        if (state.destroyed || state.abort.signal.aborted) return;
        const select = panel.querySelector('#reasoning_select') || HOST_DOC.querySelector('#reasoning_select');
        if (select?.value) {
          rememberReasoningFormat(select.selectedOptions?.[0]?.textContent?.trim() || select.value);
          markReasoningDisclosureInitialized();
        }
      } finally {
        cleanup();
      }
      queueInfoRefresh();
    };
    state.abort.signal.addEventListener('abort', cleanup, { once: true });
    frame = HOST_WIN.requestAnimationFrame(() => {
      frame = 0;
      if (state.destroyed || state.abort.signal.aborted) { cleanup(); return; }
      frame = HOST_WIN.requestAnimationFrame(finish);
    });
  }
  // Capture change before TT parks/unmounts the settings panel. The delegated
  // listener also works when the select is recreated on every drawer opening.
  HOST_DOC.addEventListener('change', event => {
    if (event.target?.id === 'themes') queueFloorZeroClearanceSync();
    if (event.target?.id === 'reasoning_select') {
      rememberReasoningFormat(event.target.selectedOptions?.[0]?.textContent?.trim() || event.target.value);
      updateInfoStation();
    }
  }, { capture: true, signal: state.abort.signal });

  function getInfoValues() {
    const theme = infoSettings.theme.visible ? getCurrentThemeInfo() || '主题列表加载中…' : '';
    const preset = infoSettings.preset.visible ? selectedText('#settings_preset_openai') || '未读取到预设' : '';
    return {
      preset,
      api: infoSettings.api.visible ? getApiInfo() : '',
      reasoning: infoSettings.reasoning.visible ? getReasoningFormat() : '',
      worldInfo: infoSettings.worldInfo.visible ? getWorldInfo() : '',
      theme,
      character: infoSettings.character.visible ? getCurrentCharacterInfo() : '',
      characterWorldBook: infoSettings.characterWorldBook.visible ? getCurrentCharacterWorldBookInfo() : '',
    };
  }

  function getNativeStreamingControl() {
    const controls = [...HOST_DOC.querySelectorAll('#stream_toggle')]
      .filter(control => control?.tagName === 'INPUT' && control.type === 'checkbox' && control.isConnected);
    if (!controls.length) return null;
    const visible = controls.find(control => {
      const rect = control.getBoundingClientRect();
      const style = HOST_WIN.getComputedStyle(control);
      return control.getClientRects().length && rect.width > 0 && rect.height > 0
        && style.display !== 'none' && style.visibility !== 'hidden';
    });
    return visible || controls[0];
  }

  function getNativeStreamingContext() {
    try {
      const context = HOST_WIN.SillyTavern?.getContext?.();
      const settings = context?.chatCompletionSettings;
      return settings && typeof settings === 'object' ? { context, settings } : null;
    } catch {
      return null;
    }
  }

  function getNativeStreamingState() {
    const control = getNativeStreamingControl();
    const nativeContext = getNativeStreamingContext();
    const enabled = typeof nativeContext?.settings?.stream_openai === 'boolean'
      ? nativeContext.settings.stream_openai
      : control ? Boolean(control.checked) : null;
    const canSaveFromContext = typeof nativeContext?.context?.saveSettingsDebounced === 'function';
    return {
      control,
      nativeContext,
      enabled,
      writable: Boolean((control && !control.disabled) || canSaveFromContext),
    };
  }

  function syncNativeStreamingToggleViews() {
    const state = getNativeStreamingState();
    if (state.control && state.enabled !== null && state.control.checked !== state.enabled) {
      state.control.checked = state.enabled;
    }
    for (const input of HOST_DOC.querySelectorAll('[data-tle-stream-toggle]')) {
      if (state.enabled !== null && input.checked !== state.enabled) input.checked = state.enabled;
      if (input.disabled !== !state.writable) input.disabled = !state.writable;
      const label = input.closest('label');
      if (label) {
        label.title = state.writable ? '与酒馆原生预设流式输出设置同步' : '未找到可用的酒馆原生流式输出设置';
        label.setAttribute('aria-disabled', String(!state.writable));
      }
    }
    return state.enabled;
  }

  function setNativeStreamingEnabled(enabled) {
    const state = getNativeStreamingState();
    if (!state.writable) throw new Error('未找到可用的酒馆原生流式输出设置。');
    const next = Boolean(enabled);
    if (state.nativeContext) state.nativeContext.settings.stream_openai = next;
    if (state.control && !state.control.disabled) {
      if (Boolean(state.control.checked) !== next) {
        state.control.checked = next;
        state.control.dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }));
      } else if (state.nativeContext) {
        state.nativeContext.context.saveSettingsDebounced();
      }
    } else if (state.nativeContext) {
      state.nativeContext.context.saveSettingsDebounced();
    }
    syncNativeStreamingToggleViews();
    return next;
  }

  function createNativeStreamingToggle(className, labelText) {
    const label = HOST_DOC.createElement('label');
    label.className = className;
    const input = HOST_DOC.createElement('input');
    input.type = 'checkbox';
    input.dataset.tleStreamToggle = 'true';
    input.setAttribute('aria-label', '流式输出');
    const state = getNativeStreamingState();
    input.checked = Boolean(state.enabled);
    input.disabled = !state.writable;
    label.title = state.writable ? '与酒馆原生预设流式输出设置同步' : '未找到可用的酒馆原生流式输出设置';
    label.setAttribute('aria-disabled', String(input.disabled));
    const text = HOST_DOC.createElement('small');
    text.textContent = labelText;
    input.addEventListener('change', () => {
      try {
        setNativeStreamingEnabled(input.checked);
      } catch (error) {
        syncNativeStreamingToggleViews();
        HOST_WIN.toastr?.error?.(error.message, 'TLE');
      }
    });
    label.append(input, text);
    syncNativeStreamingToggleViews();
    return label;
  }

  function getActiveChatActionContext() {
    try {
      const context = HOST_WIN.SillyTavern?.getContext?.();
      if (!context) return null;
      const groupActive = context.groupId !== undefined && context.groupId !== null && context.groupId !== '';
      const characterId = Number(context.characterId);
      const characterActive = context.characterId !== undefined && context.characterId !== null
        && context.characterId !== '' && Number.isInteger(characterId) && characterId >= 0
        && (Boolean(context.characters?.[characterId]) || Boolean(context.name2));
      const chat = Array.isArray(context.chat) ? context.chat : null;
      if ((!groupActive && !characterActive) || !chat) return null;
      const currentChatId = typeof context.getCurrentChatId === 'function'
        ? context.getCurrentChatId()
        : context.chatId;
      const ownerKey = groupActive ? `group:${context.groupId}` : `character:${context.characterId}`;
      return {
        context, chat, lastMessageId: chat.length - 1,
        chatKey: `${ownerKey}:${currentChatId ?? ''}`,
      };
    } catch {
      return null;
    }
  }

  async function executeTLESlashCommand(command, context) {
    let executor = context?.executeSlashCommandsWithOptions;
    if (typeof executor !== 'function') {
      const slashModule = await quickImport('/scripts/slash-commands.js');
      executor = slashModule.executeSlashCommandsWithOptions || slashModule.executeSlashCommands;
    }
    if (typeof executor !== 'function') {
      throw new Error('当前酒馆没有提供可用的斜杠命令执行接口。');
    }
    return await executor.call(context, command);
  }

  function updateInfoStation() {
    updateWorkspaceHeader();
    const station = HOST_DOC.querySelector('#top-settings-holder > .tle-sidebar-info');
    const list = station?.querySelector('[data-tle-info-list]');
    if (!list) return;
    syncNativeStreamingToggleViews();

    // Remove legacy controls, including when the station is disabled.
    station.querySelectorAll('.tle-chat-actions, [data-tle-chat-actions], [data-chat-action-row]').forEach(node => node.remove());
    const enabled = navigationMode === 'info'
      && INFO_STATION_MODULES.some(item => infoSettings[item.id].visible);
    if (!enabled) { if (!station.hidden) station.hidden = true; return; }
    // Read the selected host values before changing station DOM.
    const values = getInfoValues();
    const currentRows = [...list.querySelectorAll(':scope > [data-info-item]')];
    const existing = new Map();
    for (const row of currentRows) {
      if (existing.has(row.dataset.infoItem)) row.remove();
      else existing.set(row.dataset.infoItem, row);
    }
    existing.get('persona')?.remove();
    const orderedRows = [];
    for (const item of INFO_STATION_MODULES) {
      const setting = infoSettings[item.id];
      const value = values[item.id];
      let row = existing.get(item.id);
      if (!setting.visible || !value) { row?.remove(); continue; }
      if (!row) {
        row = HOST_DOC.createElement('div');
        row.className = 'tle-info-item';
        row.dataset.infoItem = item.id;
        row.innerHTML = '<button type="button" class="tle-info-copy"><span class="tle-info-title"></span><span class="tle-info-value"></span></button><button type="button" class="tle-info-arrow fa-solid fa-chevron-right" data-info-jump aria-label="跳转"></button>';
      }
      orderedRows.push(row);
      const jump = String(setting.jump), quick = String(setting.quick);
      if (row.dataset.jump !== jump) row.dataset.jump = jump;
      if (row.dataset.quick !== quick) row.dataset.quick = quick;
      const main = row.querySelector('.tle-info-copy');
      const disabled = !setting.quick && !setting.jump;
      if (main.disabled !== disabled) main.disabled = disabled;
      const hasPopup = setting.quick ? 'dialog' : 'false';
      const expanded = String(quickPanel?.module === item.id);
      if (main.getAttribute('aria-haspopup') !== hasPopup) main.setAttribute('aria-haspopup', hasPopup);
      if (main.getAttribute('aria-expanded') !== expanded) main.setAttribute('aria-expanded', expanded);
      const jumpButton = row.querySelector('[data-info-jump]');
      if (item.id === 'preset') {
        let streamToggle = row.querySelector(':scope > .tle-info-stream-toggle');
        if (!streamToggle) {
          streamToggle = createNativeStreamingToggle('tle-info-stream-toggle', '流式');
          row.insertBefore(streamToggle, jumpButton);
        }
      }
      if (jumpButton.hidden !== !setting.jump) jumpButton.hidden = !setting.jump;
      const jumpTitle = '跳转到' + item.title.replace('当前', '');
      if (jumpButton.title !== jumpTitle) jumpButton.title = jumpTitle;
      const titleNode = row.querySelector('.tle-info-title');
      const displayTitle = item.id === 'api' ? '当前模型' : item.title;
      if (titleNode.textContent !== displayTitle) titleNode.textContent = displayTitle;
      const valueNode = row.querySelector('.tle-info-value');
      const valueText = item.id === 'api' && typeof value === 'object' ? String(value.model || '') : String(value);
      if (valueNode.textContent !== valueText) valueNode.textContent = valueText;
      if (row.title !== valueText) row.title = valueText;
    }
    syncNativeStreamingToggleViews();
    // Preserve the identity/focus of unchanged rows. Move only rows that are
    // actually out of order; new rows remain detached until their first mount.
    for (let i = 0; i < orderedRows.length; i++) {
      const row = orderedRows[i];
      const previous = i ? orderedRows[i - 1] : null;
      const next = previous ? previous.nextElementSibling : list.firstElementChild;
      if (next !== row) list.insertBefore(row, next);
    }
    const hidden = orderedRows.length === 0;
    if (station.hidden !== hidden) station.hidden = hidden;
  }

  function openCharacterWorldBook() {
    const context = HOST_WIN.SillyTavern?.getContext?.();
    if (!context || context.groupId != null) return;

    const id = context.characterId;
    const character = id !== undefined && id !== null
      ? context.characters?.[id] : null;
    const worldName = character?.data?.extensions?.world?.trim?.();

    // If the current character has no bound world, open character management
    // and let SillyTavern handle binding through its native #world_button.
    if (!worldName) {
      openNativePanelForInfo('character');
      return;
    }

    const openBoundWorldEditor = () => {
      const select = HOST_DOC.querySelector('#WorldInfo #world_editor_select, #world_editor_select');
      if (!select) {
        console.warn('[Tavern Layout Engine] 找不到原生世界书编辑器选择器 #world_editor_select。');
        return;
      }

      const option = [...select.options].find(
        item => item.textContent.trim() === worldName
      );
      if (!option) {
        console.warn(`[Tavern Layout Engine] 当前角色绑定的世界书未出现在编辑器列表中：${worldName}`);
        return;
      }

      const jquery = HOST_WIN.jQuery || HOST_WIN.$;
      if (typeof jquery !== 'function') {
        console.warn('[Tavern Layout Engine] 无法触发酒馆原生世界书编辑事件：jQuery 不可用。');
        return;
      }

      // #world_editor_select's native change handler calls showWorldEditor()
      // for the selected world. #world_info is only the global enable-list
      // and must not be used to open the editor.
      jquery(select).val(option.value).trigger('change');
    };

    openNativePanelForInfo('worldInfo');

    // Wait until the native drawer has opened and its editor controls are ready.
    HOST_WIN.requestAnimationFrame(() => {
      HOST_WIN.requestAnimationFrame(openBoundWorldEditor);
    });
  }

  function openNativePanelForInfo(id) {
    if (id === 'characterWorldBook') {
      openCharacterWorldBook();
      return;
    }

    const targets = {
      preset: '#left-nav-panel.drawer-content',
      api: '#rm_api_block',
      reasoning: '#AdvancedFormatting, #advanced_formatting',
      worldInfo: '#WorldInfo',
      theme: '#user-settings-block',
      character: '#right-nav-panel',
      persona: '#PersonaManagement',
      extensions: '#extensions_settings',
    };
    const selector = targets[id];
    const target = selector && HOST_DOC.querySelector(selector);
    const drawer = target?.closest('.drawer');
    const toggle = drawer?.querySelector(':scope > .drawer-toggle');
    const panel = drawer?.querySelector(':scope > .drawer-content');
    if (!toggle) return;
    if (!panel?.classList.contains('openDrawer')) toggle.click();
    else if (isMobileViewport()) setMobileNavOpen(false);
    if (id === 'reasoning') {
      HOST_WIN.requestAnimationFrame(() => revealReasoningSelect(panel));
    }
  }

  function revealReasoningSelect(panel) {
    const select = panel?.querySelector('#reasoning_select');
    if (!select || state.destroyed || !panel.classList.contains('openDrawer')) return;

    // Use native disclosure controls, without changing the selected preset.
    const disclosures = [];
    for (let el = select.parentElement; el && el !== panel; el = el.parentElement) {
      if (el.tagName === 'DETAILS') disclosures.unshift(el);
      if (el.classList.contains('inline-drawer-content')) disclosures.unshift(el);
    }
    for (const el of disclosures) {
      if (el.tagName === 'DETAILS') el.open = true;
      else if (HOST_WIN.getComputedStyle(el).display === 'none') {
        el.parentElement?.querySelector(':scope > .inline-drawer-toggle')?.click();
      }
    }

    HOST_WIN.requestAnimationFrame(() => {
      if (!state.destroyed && panel.classList.contains('openDrawer')) {
        select.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });
  }

  function renderInfoSettings() {
    const host = state.panel?.querySelector('[data-tle-info-settings]');
    if (!host) return;
    host.innerHTML = INFO_STATION_MODULES.map(item => {
      const setting = infoSettings[item.id];
      return `
        <div class="tle-info-setting" data-info-setting="${item.id}">
          <span>${item.title}</span>
          <label><small>显示</small> <input type="checkbox" data-info-option="visible" ${setting.visible ? 'checked' : ''}></label>
          ${item.id !== 'characterWorldBook' ? `<label><small>快切</small><input type="checkbox" data-info-option="quick" ${setting.quick ? 'checked' : ''} ${setting.visible ? '' : 'disabled'}></label>` : '<span class="tle-info-option-disabled" role="img" aria-label="快切不可用" title="当前角色世界书仅支持跳转"><small>快切</small><i class="fa-solid fa-ban" aria-hidden="true"></i></span>'}
          ${item.jump
            ? `<label><small>跳转</small> <input type="checkbox" data-info-option="jump" ${setting.jump ? 'checked' : ''} ${setting.visible ? '' : 'disabled'}></label>`
            : '<span></span>'}
        </div>
      `;
    }).join('');
  }


  // Shared TLE picker. Information-station selectors use the same centered
  // modal shell and search-field treatment as the global search dialog.
  const QUICK_MODULES = INFO_MODULES.filter(item => item.id !== 'characterWorldBook').map(item => ({
    ...item,
    title: item.id === 'worldInfo' ? '世界书' : item.title.replace(/^当前\s*/, ''),
  }));
  // Background images are an Organizer-only resource category. They deliberately
  // stay out of QUICK_MODULES, so they never appear in the information-station picker.
  const ORGANIZER_GROUP_MODULES = [...QUICK_MODULES, { id: 'backgrounds', title: '背景图片' }];
  const QUICK_GROUP_KEY = 'tle.quickGroups.v2';
  const QUICK_GROUP_LEGACY_KEY = 'tle.quickGroups.v1';
  let quickPanel = null;
  let quickSequence = 0;
  const quickImports = new Map();
  function quickImport(path) {
    if (!quickImports.has(path)) {
      const task = HOST_WIN.Function('url', 'return import(url)')(new URL(path, HOST_WIN.location.href).href)
        .catch(error => { quickImports.delete(path); throw error; });
      quickImports.set(path, task);
    }
    return quickImports.get(path);
  }
  function quickNode(tag, className = '', text = '') {
    const node = HOST_DOC.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }
  // Shared resource item frame for name resources and content result summaries.
  function quickResourceItemFrame(entry, tag = 'div') {
    return {
      row: quickNode(tag, 'tle-quick-item'),
      checkbox: quickNode('input', 'tle-quick-item-check'),
      copy: quickNode('div', 'tle-quick-item-copy'),
      title: quickNode('span', 'tle-quick-item-title', (entry.section ? entry.section + ' · ' : '') + entry.label),
    };
  }
  function quickButton(text, action, className = 'menu_button') {
    const button = quickNode('button', className, text);
    if (button.classList.contains('menu_button')) button.classList.add('menu_button_icon');
    button.type = 'button';
    button.addEventListener('click', action);
    return button;
  }
  function cleanQuickGroupList(value) {
    return Array.isArray(value)
      ? value.filter(group => group && typeof group.id === 'string' && typeof group.name === 'string')
        .map(group => ({
          id: group.id,
          name: group.name,
          keyword: typeof group.keyword === 'string' ? group.keyword : '',
          icon: typeof group.icon === 'string' ? group.icon.trim() : '',
          collapsed: group.collapsed === true
        }))
      : [];
  }
  function quickGroupLabel(group) {
    const icon = typeof group?.icon === 'string' ? group.icon.trim() : '';
    return `${icon ? `${icon} ` : ''}${group?.name || ''}`;
  }
  function readQuickGroups() {
    try {
      const current = JSON.parse(HOST_WIN.localStorage.getItem(QUICK_GROUP_KEY) || 'null');
      if (current?.schema === 2 && current.groupsByModule && typeof current.groupsByModule === 'object') {
        const groupsByModule = Object.create(null);
        for (const item of ORGANIZER_GROUP_MODULES) groupsByModule[item.id] = cleanQuickGroupList(current.groupsByModule[item.id]);
        const assignments = Object.create(null);
        for (const item of ORGANIZER_GROUP_MODULES) {
          const map = current.assignments?.[item.id];
          assignments[item.id] = map && typeof map === 'object' ? { ...map } : Object.create(null);
        }
        return { schema: 2, groupsByModule, assignments };
      }

      // One-time migration: v1 stored one shared group list and per-category
      // assignments. Rebuild independent group lists for each category while
      // preserving every existing assignment. Empty legacy groups are kept
      // under Presets, the manager's original default category.
      const legacy = JSON.parse(HOST_WIN.localStorage.getItem(QUICK_GROUP_LEGACY_KEY) || '{}');
      const legacyGroups = cleanQuickGroupList(legacy.groups);
      const legacyAssignments = legacy.assignments && typeof legacy.assignments === 'object' ? legacy.assignments : {};
      const groupsByModule = Object.create(null);
      const assignments = Object.create(null);
      const usedGroupIds = new Set();

      for (const item of ORGANIZER_GROUP_MODULES) {
        const map = legacyAssignments[item.id] && typeof legacyAssignments[item.id] === 'object'
          ? { ...legacyAssignments[item.id] } : Object.create(null);
        const assignedIds = new Set(Object.values(map).filter(value => typeof value === 'string' && value));
        groupsByModule[item.id] = legacyGroups.filter(group => assignedIds.has(group.id)).map(group => ({ ...group }));
        for (const group of groupsByModule[item.id]) usedGroupIds.add(group.id);
        assignments[item.id] = map;
      }

      const orphaned = legacyGroups.filter(group => !usedGroupIds.has(group.id));
      if (orphaned.length) {
        groupsByModule.preset ||= [];
        const existing = new Set(groupsByModule.preset.map(group => group.id));
        for (const group of orphaned) if (!existing.has(group.id)) groupsByModule.preset.push({ ...group });
      }

      const migrated = { schema: 2, groupsByModule, assignments };
      try {
        HOST_WIN.localStorage.setItem(QUICK_GROUP_KEY, JSON.stringify(migrated));
      } catch (saveError) {
        // Keep the migrated data usable for this session even if storage is unavailable.
        console.warn('[Tavern Layout Engine] 分组数据迁移暂时无法写入本地存储。', saveError);
      }
      return migrated;
    } catch (error) {
      console.warn('[Tavern Layout Engine] 快速切换分组数据读取失败，使用空分组配置。', error);
      return { schema: 2, groupsByModule: Object.create(null), assignments: Object.create(null) };
    }
  }
  function saveQuickGroups(data) {
    // Group definitions and assignments are isolated by resource category.
    const payload = { schema: 2, groupsByModule: data.groupsByModule || {}, assignments: data.assignments || {} };
    HOST_WIN.localStorage.setItem(QUICK_GROUP_KEY, JSON.stringify(payload));
  }

  // Theme Manager Lite stores its actual group configuration in localStorage,
  // not inside the script JSON. TLE reads this key directly when both scripts
  // run in the same SillyTavern origin.
  const THEME_MANAGER_GROUP_KEY = '__ThemeManagerLite_groups_v2';
  const THEME_MANAGER_LEGACY_FAV_KEY = '__ThemeManagerLite_favs';
  const THEME_MANAGER_LEGACY_ICON_KEY = '__ThemeManagerLite_icon';

  function convertThemeManagerGroups(raw) {
    if (!raw || raw.version !== 2 || !Array.isArray(raw.groups) ||
        !raw.map || typeof raw.map !== 'object' || Array.isArray(raw.map) ||
        typeof raw.enabled !== 'boolean') {
      throw new Error('不是有效的美化主题管理 v2 分组备份。');
    }

    const ids = new Set();
    const names = new Set();
    const groups = raw.groups.map(group => {
      if (!group || typeof group.id !== 'string' || !group.id || ids.has(group.id) ||
          typeof group.name !== 'string' || !group.name.trim() ||
          names.has(group.name.trim())) {
        throw new Error('主题管理分组名称或 ID 无效、重复。');
      }
      if (group.icon !== undefined && typeof group.icon !== 'string') {
        throw new Error('主题管理分组图标格式错误。');
      }
      if (group.keyword !== undefined && typeof group.keyword !== 'string') {
        throw new Error('主题管理分组关键词格式错误。');
      }
      ids.add(group.id);
      names.add(group.name.trim());
      return {
        id: group.id,
        name: group.name.trim(),
        keyword: typeof group.keyword === 'string' ? group.keyword : '',
        icon: typeof group.icon === 'string' ? group.icon.trim() : '',
        collapsed: group.collapsed === true
      };
    });

    const assignments = Object.create(null);
    for (const [themeName, groupId] of Object.entries(raw.map)) {
      if (!themeName || typeof groupId !== 'string' || !ids.has(groupId)) {
        throw new Error('主题管理中存在无效的主题分组归属。');
      }
      // TLE's preset catalog key is JSON.stringify(['themes', themeName]).
      assignments[JSON.stringify(['themes', themeName])] = groupId;
    }
    return { groups, assignments };
  }

  function readThemeManagerLocalGroups() {
    const stored = HOST_WIN.localStorage.getItem(THEME_MANAGER_GROUP_KEY);
    if (stored !== null) return JSON.parse(stored);

    // Compatibility with Theme Manager Lite's older single "已标记" group.
    const legacyText = HOST_WIN.localStorage.getItem(THEME_MANAGER_LEGACY_FAV_KEY);
    if (legacyText !== null) {
      const names = JSON.parse(legacyText);
      if (!Array.isArray(names) || names.some(name => typeof name !== 'string')) {
        throw new Error('旧版主题标记数据格式错误。');
      }
      const icon = HOST_WIN.localStorage.getItem(THEME_MANAGER_LEGACY_ICON_KEY) || '★';
      const map = Object.create(null);
      names.filter(Boolean).forEach(name => { map[name] = 'legacy'; });
      return {
        version: 2,
        enabled: true,
        groups: names.length ? [{ id: 'legacy', name: '已标记', icon, keyword: '', collapsed: false }] : [],
        map
      };
    }

    throw new Error('没有找到美化主题管理的本机分组数据。请先运行该脚本，或先在它的分组管理中导出备份。');
  }

  function normalizeTLEGroupBackup(raw) {
    if (!raw || raw.schema !== 2 ||
        !raw.groupsByModule || typeof raw.groupsByModule !== 'object' || Array.isArray(raw.groupsByModule) ||
        !raw.assignments || typeof raw.assignments !== 'object' || Array.isArray(raw.assignments)) {
      throw new Error('不是有效的 TLE 整理侠分组备份。');
    }

    const groupsByModule = Object.create(null);
    const assignments = Object.create(null);
    for (const item of ORGANIZER_GROUP_MODULES) {
      const rawGroups = raw.groupsByModule[item.id] ?? [];
      if (!Array.isArray(rawGroups)) throw new Error(`「${item.title}」分组列表格式错误。`);
      const groups = cleanQuickGroupList(rawGroups);
      if (groups.length !== rawGroups.length) throw new Error(`「${item.title}」包含无效分组。`);

      const ids = new Set();
      const names = new Set();
      for (const group of groups) {
        const name = group.name.trim().toLocaleLowerCase();
        if (!group.id || !group.name.trim() || ids.has(group.id) || names.has(name)) {
          throw new Error(`「${item.title}」存在重复或空白的分组名称 / ID。`);
        }
        ids.add(group.id);
        names.add(name);
        group.name = group.name.trim();
      }
      groupsByModule[item.id] = groups;

      const rawMap = raw.assignments[item.id] ?? {};
      if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
        throw new Error(`「${item.title}」主题归属数据格式错误。`);
      }
      const map = Object.create(null);
      for (const [key, groupId] of Object.entries(rawMap)) {
        if (typeof key === 'string' && typeof groupId === 'string' && ids.has(groupId)) {
          map[key] = groupId;
        }
      }
      assignments[item.id] = map;
    }
    return { schema: 2, groupsByModule, assignments };
  }

  function normalizeQuickGroupModuleState(moduleId, rawGroups, rawAssignments) {
    const definition = ORGANIZER_GROUP_MODULES.find(item => item.id === moduleId);
    if (!definition) throw new Error('未知的整理侠分组分类：' + String(moduleId || ''));
    if (!Array.isArray(rawGroups)) throw new Error('「' + definition.title + '」分组列表格式错误。');
    const groups = cleanQuickGroupList(rawGroups);
    if (groups.length !== rawGroups.length) throw new Error('「' + definition.title + '」包含无效分组。');

    const ids = new Set();
    const names = new Set();
    for (const group of groups) {
      const id = group.id.trim();
      const name = group.name.trim();
      const normalizedName = name.toLocaleLowerCase();
      if (!id || id !== group.id || !name || ids.has(id) || names.has(normalizedName)) {
        throw new Error('「' + definition.title + '」存在重复或空白的分组名称 / ID。');
      }
      ids.add(id);
      names.add(normalizedName);
      group.name = name;
    }

    if (!rawAssignments || typeof rawAssignments !== 'object' || Array.isArray(rawAssignments)) {
      throw new Error('「' + definition.title + '」分组归属数据格式错误。');
    }
    const assignments = Object.create(null);
    for (const [key, groupId] of Object.entries(rawAssignments)) {
      if (!key || typeof groupId !== 'string' || !ids.has(groupId)) {
        throw new Error('「' + definition.title + '」存在无效的分组归属，未写入任何数据。');
      }
      assignments[key] = groupId;
    }
    return { groups, assignments };
  }

  function readQuickGroupsForWrite() {
    const stored = HOST_WIN.localStorage.getItem(QUICK_GROUP_KEY);
    if (stored !== null) {
      let parsed;
      try { parsed = JSON.parse(stored); }
      catch { throw new Error('整理侠现有分组数据无法解析；为避免覆盖，已停止写入。'); }
      return normalizeTLEGroupBackup(parsed);
    }

    const legacyText = HOST_WIN.localStorage.getItem(QUICK_GROUP_LEGACY_KEY);
    if (legacyText !== null) {
      let legacy;
      try { legacy = JSON.parse(legacyText); }
      catch { throw new Error('整理侠旧版分组数据无法解析；为避免覆盖，已停止迁移。'); }
      if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)
          || (legacy.groups !== undefined && !Array.isArray(legacy.groups))
          || (legacy.assignments !== undefined && (!legacy.assignments || typeof legacy.assignments !== 'object' || Array.isArray(legacy.assignments)))) {
        throw new Error('整理侠旧版分组数据格式异常；为避免覆盖，已停止迁移。');
      }
    }
    return normalizeTLEGroupBackup(readQuickGroups());
  }

  function writeQuickGroupsVerified(data, previousRaw) {
    const normalized = normalizeTLEGroupBackup(data);
    const serialized = JSON.stringify(normalized);
    try {
      HOST_WIN.localStorage.setItem(QUICK_GROUP_KEY, serialized);
      const stored = HOST_WIN.localStorage.getItem(QUICK_GROUP_KEY);
      if (stored === null) throw new Error('本地存储没有返回已写入的分组数据。');
      const readback = normalizeTLEGroupBackup(JSON.parse(stored));
      if (JSON.stringify(readback) !== serialized) {
        throw new Error('分组数据写入后的回读校验不一致。');
      }
      return readback;
    } catch (error) {
      try {
        if (previousRaw === null) HOST_WIN.localStorage.removeItem(QUICK_GROUP_KEY);
        else HOST_WIN.localStorage.setItem(QUICK_GROUP_KEY, previousRaw);
      } catch (rollbackError) {
        const failure = new Error('分组数据写入失败，且自动恢复原始数据也失败：'
          + (rollbackError?.message || rollbackError));
        failure.cause = error;
        failure.rollbackError = rollbackError;
        throw failure;
      }
      throw error;
    }
  }

  function quickGroupModuleSnapshot(moduleId, data) {
    const normalized = normalizeQuickGroupModuleState(
      moduleId,
      data.groupsByModule?.[moduleId] || [],
      data.assignments?.[moduleId] || {},
    );
    return {
      schema: 2,
      moduleId,
      groups: JSON.parse(JSON.stringify(normalized.groups)),
      assignments: JSON.parse(JSON.stringify(normalized.assignments)),
    };
  }

  function readQuickGroupModule(moduleId) {
    const definition = ORGANIZER_GROUP_MODULES.find(item => item.id === moduleId);
    if (!definition) throw new Error('未知的整理侠分组分类：' + String(moduleId || ''));
    return quickGroupModuleSnapshot(moduleId, readQuickGroupsForWrite());
  }

  function writeQuickGroupModule(moduleId, rawGroups, rawAssignments) {
    const definition = ORGANIZER_GROUP_MODULES.find(item => item.id === moduleId);
    if (!definition) throw new Error('未知的整理侠分组分类：' + String(moduleId || ''));
    const incoming = normalizeQuickGroupModuleState(moduleId, rawGroups, rawAssignments);
    const previousRaw = HOST_WIN.localStorage.getItem(QUICK_GROUP_KEY);
    const current = readQuickGroupsForWrite();
    const next = {
      schema: 2,
      groupsByModule: { ...current.groupsByModule, [moduleId]: incoming.groups },
      assignments: { ...current.assignments, [moduleId]: incoming.assignments },
    };
    const written = writeQuickGroupsVerified(next, previousRaw);
    return quickGroupModuleSnapshot(moduleId, written);
  }

  function readQuickGroupBackup() {
    return JSON.parse(JSON.stringify(readQuickGroupsForWrite()));
  }

  function replaceQuickGroupBackup(raw) {
    const normalized = normalizeTLEGroupBackup(raw);
    const previousRaw = HOST_WIN.localStorage.getItem(QUICK_GROUP_KEY);
    const written = writeQuickGroupsVerified(normalized, previousRaw);
    return JSON.parse(JSON.stringify(written));
  }

  function quickGroupsFor(data, module) {
    return Array.isArray(data.groupsByModule?.[module]) ? data.groupsByModule[module] : [];
  }
  function quickAssignment(data, module, key) {
    const id = data.assignments?.[module]?.[key];
    return quickGroupsFor(data, module).some(group => group.id === id) ? id : '';
  }
  function quickThumbnailUrl(type, file, context = null) {
    try {
      const hostContext = context || HOST_WIN.SillyTavern?.getContext?.() || {};
      const helper = hostContext.getThumbnailUrl || HOST_WIN.getThumbnailUrl;
      return typeof helper === 'function' && file ? String(helper(type, file) || '') : '';
    } catch { return ''; }
  }
  function quickAvatarNode(entry) {
    const holder = quickNode('span', 'tle-quick-avatar');
    holder.dataset.kind = entry.avatarKind || '';
    if (entry.avatarUrl) {
      const image = quickNode('img');
      image.src = entry.avatarUrl;
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        holder.classList.add('is-fallback');
        image.remove();
      }, { once: true });
      holder.append(image);
    } else {
      holder.classList.add('is-fallback');
    }
    return holder;
  }
  function quickSelect(id) {
    return HOST_DOC.getElementById(id)?.tagName === 'SELECT' ? HOST_DOC.getElementById(id) : null;
  }
  function quickSelectItems(id, section = '') {
    const select = quickSelect(id);
    if (!select) return [];
    return [...select.options].filter(option => !option.hidden).map(option => ({
      key: JSON.stringify([id, option.value]), value: option.value, selectId: id,
      label: option.textContent.trim() || '（未选择）', section: section || option.parentElement?.label || '',
      selected: option.selected, disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
      multiple: select.multiple,
    }));
  }

  function migrateQuickWorldInfoGroupAssignments(items) {
    try {
      const data = readQuickGroups();
      const map = data.assignments?.worldInfo || Object.create(null);
      let changed = false;
      for (const item of items) {
        const legacyKey = item.legacyKey;
        if (!legacyKey || legacyKey === item.key || !Object.hasOwn(map, legacyKey)) continue;
        if (!Object.hasOwn(map, item.key)) map[item.key] = map[legacyKey];
        delete map[legacyKey];
        changed = true;
      }
      if (changed) {
        data.assignments.worldInfo = map;
        saveQuickGroups(data);
      }
    } catch (error) {
      console.warn('[TLE] Worldbook group-key migration failed:', error);
    }
  }

  function quickWorldInfoSelectItems() {
    const items = quickSelectItems('world_info').map(item => ({
      ...item,
      legacyKey: item.key,
      key: JSON.stringify(['world_info', item.label]),
      resourceName: item.label,
      selectValue: item.value,
    }));
    migrateQuickWorldInfoGroupAssignments(items);
    return items;
  }
  function withQuickWorldInfoControl(action) {
    const connected = quickSelect('world_info');
    if (connected) return action(connected);
    const target = HOST_DOC.querySelector('#WorldInfo');
    const panel = target?.classList.contains('drawer-content')
      ? target
      : target?.closest('.drawer')?.querySelector(':scope > .drawer-content');
    const runtime = HOST_WIN.__TAURITAVERN_PANEL_RUNTIME__;
    const slot = panel?.dataset.ttRuntimeSlotId;
    if (!slot || typeof runtime?.setVisible !== 'function' || typeof runtime?.reconcile !== 'function') {
      return action(null);
    }
    try {
      runtime.setVisible(slot, true);
      runtime.reconcile();
      return action(quickSelect('world_info'));
    } finally {
      runtime.setVisible(slot, panel.classList.contains('openDrawer'));
      runtime.reconcile();
    }
  }

  function matchesWorldInfoFilter(entry, filter, unloadedCount = 0) {
    const binding = entry?.binding || {};
    const hasOrphan = entry?.statusLabel === '疑似孤儿' || entry?.statusLabel === '含遗留关联';
    if (filter === 'bound') return Boolean(binding.bound);
    if (filter === 'unbound') return !binding.bound && !binding.orphan?.length && !unloadedCount;
    if (filter === 'orphan') return hasOrphan;
    if (filter === 'global') return Boolean(binding.global);
    return true;
  }

  function buildWorldInfoCatalog(worldNames, context, worldInfo, selectedWorldInfo, worldInfoSelect) {
    const names = [...new Set((Array.isArray(worldNames) ? worldNames : [])
      .map(value => String(value || '').trim()).filter(Boolean))];
    const options = worldInfoSelect ? [...worldInfoSelect.options] : [];
    const optionValues = new Map(options.map(option => [String(option.textContent || '').trim(), String(option.value)]));
    const globalNames = new Set([
      ...(Array.isArray(selectedWorldInfo) ? selectedWorldInfo : []),
      ...(Array.isArray(worldInfo?.globalSelect) ? worldInfo.globalSelect : []),
    ].map(value => String(value || '').trim()).filter(Boolean));
    const characters = Array.isArray(context?.characters) ? context.characters : [];
    const currentByFilename = new Map();
    const primaryByBook = new Map(names.map(name => [name, new Set()]));
    const extraByBook = new Map(names.map(name => [name, new Set()]));
    const orphanByBook = new Map(names.map(name => [name, new Set()]));
    const unloadedIndices = [];

    for (const [index, character] of characters.entries()) {
      const avatar = String(character?.avatar || '').trim();
      const filename = avatar.replace(/\.[^/.]+$/, '');
      if (filename) currentByFilename.set(filename, character);
      if (character?.shallow === true) {
        unloadedIndices.push(index);
        continue;
      }
      const primary = String(character?.data?.extensions?.world || character?.json_data?.extensions?.world || '').trim();
      if (primary && primaryByBook.has(primary)) {
        primaryByBook.get(primary).add(String(character?.name || avatar || filename).trim());
      }
    }

    for (const record of Array.isArray(worldInfo?.charLore) ? worldInfo.charLore : []) {
      const ownerName = String(record?.name || '').trim();
      if (!ownerName) continue;
      const currentOwner = currentByFilename.get(ownerName);
      for (const rawBook of Array.isArray(record?.extraBooks) ? record.extraBooks : []) {
        const bookName = String(rawBook || '').trim();
        if (!extraByBook.has(bookName)) continue;
        (currentOwner ? extraByBook : orphanByBook).get(bookName).add(
          currentOwner ? String(currentOwner.name || currentOwner.avatar || ownerName).trim() : ownerName
        );
      }
    }

    const entries = names.map((name, index) => {
      const primary = [...(primaryByBook.get(name) || [])];
      const extra = [...(extraByBook.get(name) || [])];
      const orphan = [...(orphanByBook.get(name) || [])];
      const global = globalNames.has(name);
      const bound = primary.length > 0 || extra.length > 0;
      let statusLabel = '未绑定';
      let statusTone = 'neutral';
      if (orphan.length && !bound && unloadedIndices.length === 0) {
        statusLabel = '疑似孤儿';
        statusTone = 'orphan';
      } else if (orphan.length && bound) {
        statusLabel = '含遗留关联';
        statusTone = 'warning';
      } else if (unloadedIndices.length) {
        statusLabel = bound ? '已绑定 · 部分扫描' : '待核对';
        statusTone = 'pending';
      } else if (bound) {
        statusLabel = '已绑定';
        statusTone = 'linked';
      }

      const details = [];
      if (global) details.push('全局启用');
      if (primary.length) details.push('主要绑定：' + primary.join('、'));
      if (extra.length) details.push('额外绑定：' + extra.join('、'));
      if (orphan.length) details.push('遗留角色绑定：' + orphan.join('、'));
      if (unloadedIndices.length) details.push('尚有 ' + unloadedIndices.length + ' 张角色卡未加载，绑定状态待核对');
      if (!details.length) details.push('未发现全局启用或角色卡绑定；可能是独立世界书，也可能是删除角色卡后遗留，请人工核对');

      const optionValue = optionValues.get(name) ?? String(index);
      const detail = details.join(' · ');
      return {
        key: JSON.stringify(['world_info', name]),
        legacyKey: JSON.stringify(['world_info', optionValue]),
        value: name,
        selectValue: optionValue,
        selectId: 'world_info',
        label: name,
        detail,
        search: [name, detail, statusLabel].join(' '),
        selected: global,
        disabled: false,
        multiple: true,
        statusLabel,
        statusTone,
        binding: { global, bound, primary, extra, orphan },
      };
    });

    return {
      entries,
      meta: {
        totalCharacters: characters.length,
        unloadedCount: unloadedIndices.length,
        unloadedIndices,
      },
    };
  }

  function removeWorldInfoExtraLinks(worldInfo, worldName) {
    const records = worldInfo?.charLore;
    if (!Array.isArray(records)) return false;
    let changed = false;
    for (let index = records.length - 1; index >= 0; index--) {
      const record = records[index];
      if (!Array.isArray(record?.extraBooks) || !record.extraBooks.includes(worldName)) continue;
      const remaining = record.extraBooks.filter(name => name !== worldName);
      if (remaining.length) record.extraBooks = remaining;
      else records.splice(index, 1);
      changed = true;
    }
    return changed;
  }
  // Match Theme Manager's catalog contract: every non-empty native value is a
  // theme name. A hidden option/select (including an iOS shield) is not a
  // missing theme. Keep the existing keys so saved quick groups still match.
  function quickThemeItems() {
    const select = quickSelect('themes');
    if (!select) return [];
    const active = getCurrentThemeInfo();
    const hasActive = [...select.options].some(option => option.value === active);
    return [...select.options].filter(option => Boolean(option.value)).map(option => ({
      key: JSON.stringify(['themes', option.value]), value: option.value, selectId: 'themes',
      label: option.textContent.trim() || option.value, section: '',
      selected: hasActive ? option.value === active : option.selected,
      disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
      multiple: false,
    }));
  }
  function isQuickThemeMutation(record) {
    const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
    return Boolean(target?.closest?.('select#themes')) ||
      [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 &&
        (node.matches?.('select#themes') || node.querySelector?.('select#themes')));
  }
  function withQuickThemeControl(action) {
    const connected = quickSelect('themes');
    if (connected) return action(connected);
    const panel = HOST_DOC.getElementById('user-settings-block');
    const runtime = HOST_WIN.__TAURITAVERN_PANEL_RUNTIME__;
    const slot = panel?.dataset.ttRuntimeSlotId;
    if (!slot || typeof runtime?.setVisible !== 'function' || typeof runtime?.reconcile !== 'function') {
      return action(null);
    }
    // TT's panel runtime can hydrate a closed drawer without opening it. Keep
    // this lease synchronous: read/dispatch against the real connected control,
    // then restore residency to the drawer's current native open state.
    // Clicking its toggle would close our .openDrawer picker via doNavbarIconClick.
    try {
      runtime.setVisible(slot, true);
      runtime.reconcile();
      return action(quickSelect('themes'));
    } finally {
      runtime.setVisible(slot, panel.classList.contains('openDrawer'));
      runtime.reconcile();
    }
  }
  async function quickThemeCatalog(signal) {
    if (state.destroyed || signal.aborted) return [];
    const initial = withQuickThemeControl(() => quickThemeItems());
    if (initial.length) return initial;
    // Never turn a quick-switch click into a navigation action. Wait only for
    // host initialization; the separate arrow remains the explicit jump action.
    await new Promise(resolve => {
      let timer;
      const finish = () => {
        observer.disconnect();
        HOST_WIN.clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      };
      const check = () => {
        if (state.destroyed || signal.aborted || quickThemeItems().length) finish();
      };
      const observer = new HOST_WIN.MutationObserver(records => {
        if (records.some(isQuickThemeMutation)) check();
      });
      observer.observe(HOST_DOC.body, { childList: true, subtree: true,
        attributes: true, attributeFilter: ['value'] });
      signal.addEventListener('abort', finish, { once: true });
      // Wait for options, not just an empty select. Late additions after this
      // bound are still picked up by the open picker's catalog observer.
      timer = HOST_WIN.setTimeout(finish, 2500);
      check();
    });
    if (state.destroyed || signal.aborted) return [];
    const entries = withQuickThemeControl(() => quickThemeItems());
    if (!entries.length && !quickSelect('themes')) {
      throw new Error('主题控件尚未挂载，且当前 TT 未提供可用的静默挂载接口。可用右侧箭头打开用户设置后重试。');
    }
    return entries;
  }
  function quickReasoningItems() {
    const select = quickSelect('reasoning_select');
    if (!select) return [];
    const active = getActiveReasoningName();
    const selected = select.selectedOptions?.[0];
    // Snapshot while connected: TT may remove the entire subtree before the
    // information station's scheduled observer runs.
    if (selected?.value) rememberReasoningFormat(selected.textContent.trim() || selected.value);
    return [...select.options].filter(option => Boolean(option.value)).map(option => ({
      key: JSON.stringify(['reasoning_select', option.value]), value: option.value, selectId: 'reasoning_select',
      label: option.textContent.trim() || option.value, section: '',
      selected: active ? option.value === active : option.selected,
      disabled: select.disabled || option.disabled || option.parentElement?.disabled === true,
      multiple: false,
    }));
  }
  function isQuickReasoningMutation(record) {
    const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
    return Boolean(target?.closest?.('select#reasoning_select')) ||
      [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 &&
        (node.matches?.('select#reasoning_select') || node.querySelector?.('select#reasoning_select')));
  }
  function waitQuickReasoningControl(signal) {
    return new Promise(resolve => {
      let timer;
      const finish = () => {
        observer.disconnect();
        HOST_WIN.clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      };
      const check = () => {
        const select = quickSelect('reasoning_select');
        if (state.destroyed || signal.aborted || [...(select?.options || [])].some(option => option.value)) finish();
      };
      const observer = new HOST_WIN.MutationObserver(records => {
        if (records.some(isQuickReasoningMutation)) check();
      });
      observer.observe(HOST_DOC.body, { childList: true, subtree: true,
        attributes: true, attributeFilter: ['value'] });
      signal.addEventListener('abort', finish, { once: true });
      timer = HOST_WIN.setTimeout(finish, 2500);
      check();
    });
  }
  // Serialize refresh/activation so one async disclosure load cannot release
  // another operation's temporary mount. No navigation or preset writes here.
  let quickReasoningQueue = Promise.resolve();
  function withQuickReasoningControl(action, signal = state.abort.signal) {
    const task = quickReasoningQueue.then(async () => {
      if (state.destroyed || signal.aborted) return null;
      const panel = HOST_DOC.querySelector('#AdvancedFormatting, #advanced_formatting');
      const runtime = HOST_WIN.__TAURITAVERN_PANEL_RUNTIME__;
      const slot = panel?.dataset.ttRuntimeSlotId;
      let leased = false, disclosure = null;
      try {
        if ((!quickSelect('reasoning_select') || !panel?.classList.contains('openDrawer'))
            && slot && typeof runtime?.setVisible === 'function'
            && typeof runtime?.reconcile === 'function') {
          runtime.setVisible(slot, true);
          leased = true;
          runtime.reconcile();
        }
        const ready = () => [...(quickSelect('reasoning_select')?.options || [])].some(option => option.value);
        if (!ready()) {
          // Some clients/extensions defer the nested controls until details opens.
          const target = [...(panel?.querySelectorAll('details') || [])].find(item => {
            const summary = item.querySelector(':scope > summary');
            return /reasoning\s*format|推理.{0,8}格式/i.test(
              (summary?.getAttribute('data-i18n') || '') + ' ' + (summary?.textContent || ''));
          });
          if (target && !target.open) { disclosure = target; target.open = true; }
          await waitQuickReasoningControl(signal);
        }
        if (state.destroyed || signal.aborted) return null;
        const select = quickSelect('reasoning_select');
        if (!select) throw new Error('推理格式控件尚未挂载。可用右侧箭头打开高级格式化后重试。');
        if (!ready()) throw new Error('推理格式列表尚未加载，请稍后刷新。');
        return action(select);
      } finally {
        if (disclosure) disclosure.open = false;
        if (leased) {
          runtime.setVisible(slot, panel.classList.contains('openDrawer'));
          runtime.reconcile();
        }
      }
    });
    quickReasoningQueue = task.catch(() => {});
    return task;
  }
  function quickModelSelects() {
    const root = HOST_DOC.querySelector('#rm_api_block');
    if (!root) return [];
    return [...root.querySelectorAll('select[id]')].filter(select => {
      if (!/model/i.test(select.id)) return false;
      // Ignore the outer drawer being closed, but respect hidden provider sections.
      for (let node = select; node && node !== root; node = node.parentElement) {
        if (node.hidden || HOST_WIN.getComputedStyle(node).display === 'none') return false;
      }
      return true;
    });
  }
  let worldInfoCatalogMeta = { totalCharacters: 0, unloadedCount: 0, unloadedIndices: [] };

  async function quickCatalog(id, mount = true, signal = state.abort.signal) {
    if (id === 'theme') return quickThemeCatalog(signal);
    if (id === 'reasoning') return (await withQuickReasoningControl(quickReasoningItems, signal)) || [];
    if (id === 'worldInfo') {
      let controlAvailable = false;
      const read = () => withQuickWorldInfoControl(select => {
        controlAvailable = Boolean(select);
        return select ? quickWorldInfoSelectItems() : [];
      });
      let latest = read();
      if (!controlAvailable && !mount) return latest;
      if (!controlAvailable) openNativePanelForInfo('worldInfo');
      for (let i = 0; i < 20 && !state.destroyed && !signal.aborted; i++) {
        if (latest.length) return latest;
        await new Promise(resolve => HOST_WIN.setTimeout(resolve, 50));
        latest = read();
      }
      if (state.destroyed || signal.aborted) return [];
      return latest;
    }
    const context = HOST_WIN.SillyTavern?.getContext?.() || {};
    if (id === 'character') {
      return (context.characters || []).filter(c => c?.avatar).map(c => {
        const rawTags = Array.isArray(c.tags) ? c.tags
          : Array.isArray(c.data?.tags) ? c.data.tags
          : Array.isArray(c.json_data?.tags) ? c.json_data.tags : [];
        const tags = [...new Set(rawTags.map(tag => typeof tag === 'string' ? tag : String(tag?.name || '')).map(tag => tag.trim()).filter(Boolean))];
        const visibleTags = tags.slice(0, 3);
        const tagLine = visibleTags.join(' · ') + (tags.length > 3 ? ` +${tags.length - 3}` : '');
        return {
          key: c.avatar, value: c.avatar, label: c.name || c.avatar,
          detail: tagLine, search: tags.join(' '),
          avatarKind: 'character', avatarUrl: quickThumbnailUrl('avatar', c.avatar, context),
          selected: context.groupId == null && context.characters[context.characterId]?.avatar === c.avatar,
        };
      });
    }
    if (id === 'persona') {
      const power = context.powerUserSettings || powerUserModule?.power_user || (await quickImport('/scripts/power-user.js')).power_user;
      const personas = await quickImport('/scripts/personas.js');
      return Object.entries(power.personas || {}).map(([avatar, name]) => {
        // Tavern's persona title is the user-visible remark; the filename is
        // retained only as an internal key, not shown as secondary text.
        const data = power.persona_descriptions?.[avatar] || {};
        const remark = String(data.title || '').trim();
        const description = String(data.description || '');
        return {
          key: avatar, value: avatar, label: String(name || '未命名身份'),
          detail: `备注：${remark || '未填写'}`, search: remark + '\n' + description,
          avatarKind: 'persona', avatarUrl: quickThumbnailUrl('persona', avatar, context),
          selected: personas.user_avatar === avatar,
        };
      });
    }
    const ids = { preset: 'settings_preset_openai', worldInfo: 'world_info', api: 'connection_profiles' };
    if (!(id in ids)) return [];
    if (!quickSelect(ids[id]) && mount) {
      openNativePanelForInfo(id);
      // Native TT drawers may mount asynchronously. Do not manufacture a second
      // catalog or write directly to host settings when a control is parked.
      for (let i = 0; i < 20 && !state.destroyed && !quickSelect(ids[id]); i++) {
        await new Promise(resolve => HOST_WIN.setTimeout(resolve, 50));
      }
    }
    if (id === 'api') {
      return [
        ...quickSelectItems('connection_profiles', '连接配置'),
        ...quickModelSelects().flatMap(select => quickSelectItems(select.id, '模型')),
      ];
    }
    if (id === 'worldInfo') return quickWorldInfoSelectItems();
    return quickSelectItems(ids[id]);
  }
  async function quickManagerCatalog(id, signal = state.abort.signal) {
    if (id === 'backgrounds') {
      const resources = moduleKernel.getAPI('organizer.resources');
      if (typeof resources?.listBackgrounds !== 'function') {
        throw new Error('背景图片管理模块尚未加载，其他资源管理功能仍可使用。');
      }
      return resources.listBackgrounds({ signal });
    }
    if (id !== 'worldInfo') return quickCatalog(id, false, signal);
    if (state.destroyed || signal?.aborted) return [];
    const native = await quickImport('/scripts/world-info.js');
    if (state.destroyed || signal?.aborted) return [];
    const context = HOST_WIN.SillyTavern?.getContext?.() || {};
    const select = quickSelect('world_info');
    const fallbackNames = select
      ? [...select.options].map(option => String(option.textContent || '').trim()).filter(Boolean)
      : [];
    const names = Array.isArray(native.world_names) && native.world_names.length
      ? native.world_names
      : fallbackNames;
    const catalog = buildWorldInfoCatalog(
      names,
      context,
      native.world_info || {},
      native.selected_world_info || [],
      select
    );
    worldInfoCatalogMeta = catalog.meta;
    migrateQuickWorldInfoGroupAssignments(catalog.entries);
    return catalog.entries;
  }

  async function applyQuickChoice(id, item, signal = state.abort.signal) {
    if (state.destroyed || signal.aborted) return;
    const context = HOST_WIN.SillyTavern?.getContext?.() || {};
    if (id === 'character') {
      const index = context.characters?.findIndex(c => c.avatar === item.value);
      if (index == null || index < 0 || typeof context.selectCharacterById !== 'function') throw new Error('角色列表已变化，请刷新列表。');
      await context.selectCharacterById(index);
    } else if (id === 'persona') {
      const module = await quickImport('/scripts/personas.js');
      if (state.destroyed) return;
      const power = context.powerUserSettings || powerUserModule?.power_user;
      if (power && !Object.hasOwn(power.personas || {}, item.value)) throw new Error('身份已不存在，请刷新列表。');
      await module.setUserAvatar(item.value);
    } else if (id === 'reasoning') {
      await withQuickReasoningControl(select => {
        const option = [...select.options].find(option => option.value === item.value);
        if (!option || select.disabled || option.disabled || option.parentElement?.disabled) {
          throw new Error('推理格式已变化或不可用，请刷新列表。');
        }
        const active = getActiveReasoningName();
        if (select.value !== item.value || (active && active !== item.value)) {
          select.value = item.value;
          // Use the host handler to update name/prefix/suffix/separator and save.
          select.dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }));
        }
        rememberReasoningFormat(option.textContent.trim() || option.value);
      }, signal);
    } else if (id === 'theme') {
      withQuickThemeControl(select => {
        const option = select && [...select.options].find(option => option.value === item.value);
        if (!option || select.disabled || option.disabled || option.parentElement?.disabled) {
          throw new Error('主题已变化或控件不可用，请刷新列表。');
        }
        if (select.value === item.value && getCurrentThemeInfo() === item.value) return;
        select.value = item.value;
        select.dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }));
      });
    } else {
      const select = quickSelect(item.selectId);
      const option = select && [...select.options].find(option => option.value === item.value);
      if (!option || select.disabled || option.disabled || option.parentElement?.disabled) throw new Error('选项已变化或不可用，请刷新列表。');
      if (select.multiple) option.selected = !option.selected;
      else {
        if (select.value === item.value) return;
        select.value = item.value;
      }
      // One native event reaches both DOM and jQuery listeners, as in the
      // supplied theme manager. Never dispatch input + change or trigger twice.
      select.dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }));
    }
    queueInfoRefresh();
    if (id === 'persona') updateWorkspaceHeader();
  }
  function closeQuickPanel(restoreFocus = true) {
    if (quickPanel?.content?.writing) return;
    quickSequence++;
    const current = quickPanel;
    quickPanel = null;
    if (!current) return;
    current.abort.abort();
    if (current.embedded) {
      // The organizer header is outside the replaceable resource body. Release
      // its per-session actions here so reopening cannot leave stale toolbars.
      current.viewTabs?.remove();
      const headingTools = current.node?.querySelector('.tle-search-heading-tools');
      if (headingTools) { headingTools.replaceChildren(); headingTools.hidden = false; }
      const searchWrap = current.searchWrap;
      current.body?.replaceChildren();
      current.body?.classList.remove('tle-quick-manager');
      if (searchWrap && current.node && current.body) {
        current.node.insertBefore(searchWrap, current.body);
      }
      const input = current.node?.querySelector('.tle-search-field');
      if (input) input.value = '';
      const clear = current.node?.querySelector('.tle-search-clear');
      if (clear) clear.hidden = true;
      current.trigger?.setAttribute('aria-pressed', 'false');
      if (current.node?.classList.contains('openDrawer')) {
        setOrganizerDrawerOpen(false);
      }
      queueChatShortcutRefresh();
      return;
    }
    current.node.remove();
    HOST_DOC.body.classList.remove('tle-quick-modal-open');
    current.trigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus && current.trigger?.isConnected) current.trigger.focus({ preventScroll: true });
    queueChatShortcutRefresh();
  }
  function makeQuickPanel(title, trigger, module) {
    closeQuickPanel(false);
    if (state.globalSearchOpen) closeGlobalSearch();
    const isManager = module === 'groups';
    const node = quickNode('div', 'tle-quick-overlay');
    node.id = 'tle-quick-picker';
    node.dataset.tleQuickPanel = module;
    node.setAttribute('role', 'presentation');

    const body = quickNode('div', isManager
      ? 'popup tle-quick-surface tle-quick-manager'
      : 'popup tle-quick-surface tle-quick-picker-surface');
    body.setAttribute('role', 'dialog');
    body.setAttribute('aria-modal', 'true');
    body.setAttribute('aria-label', title);
    node.appendChild(body);
    HOST_DOC.body.classList.add('tle-quick-modal-open');

    const abort = new HOST_WIN.AbortController();
    const current = { node, body, trigger, module, abort, sequence: quickSequence };
    quickPanel = current;
    trigger?.setAttribute('aria-expanded', 'true');

    const heading = quickNode('div', 'flex-container alignItemsCenter justifySpaceBetween tle-quick-heading');
    const headingTitle = quickNode('b', 'tle-quick-title', title);
    const streamToggle = module === 'preset'
      ? createNativeStreamingToggle('tle-quick-stream-toggle', '流式输出')
      : null;
    const headingActions = quickNode('div', 'tle-quick-heading-actions');
    headingActions.hidden = true;
    const closeButton = quickButton('×', () => closeQuickPanel(), 'tle-quick-close');
    closeButton.setAttribute('aria-label', '关闭');
    heading.append(headingTitle);
    if (streamToggle) heading.append(streamToggle);
    heading.append(headingActions, closeButton);
    current.headingActions = headingActions;
    body.append(heading);

    // All information-station pickers and the group manager use the same
    // centered modal interaction; only their internal content and sizing differ.
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick']) {
      node.addEventListener(type, event => event.stopPropagation());
    }
    node.addEventListener('click', event => {
      if (event.target === node) closeQuickPanel();
    });
    node.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (event.isComposing) { event.stopPropagation(); return; }
      event.preventDefault();
      event.stopPropagation();
      closeQuickPanel();
    });
    HOST_DOC.addEventListener('pointerdown', event => {
      if (!node.contains(event.target) && !trigger?.contains(event.target)) closeQuickPanel(false);
    }, { capture: true, signal: abort.signal });

    HOST_DOC.body.appendChild(node);
    queueChatShortcutRefresh();
    return current;
  }
  function quickSearchBox(placeholder) {
    const search = quickNode('input', 'tle-search-field text_pole');
    search.type = 'search'; search.placeholder = placeholder;
    search.setAttribute('aria-label', placeholder); search.autocomplete = 'off';
    return search;
  }
  function quickScrollList() {
    const list = quickNode('div', 'flex-container flexFlowColumn flexNoGap scrollableInner');
    Object.assign(list.style, { overflowY:'auto', minHeight:'0', flex:'1 1 auto' });
    return list;
  }
  async function openQuickPicker(id, trigger) {
    if (!QUICK_MODULES.some(item => item.id === id)) return;
    if (quickPanel?.module === id) { closeQuickPanel(); return; }
    const current = makeQuickPanel(QUICK_MODULES.find(item => item.id === id).title + ' · 快速切换', trigger, id);
    const { node, body } = current;
    const search = quickSearchBox(id === 'persona' ? '搜索身份、备注或分组…' : '搜索选项或分组…');
    const searchWrap = quickNode('div', 'tle-search-field-wrap');
    const searchIcon = quickNode('i', 'fa-solid fa-magnifying-glass');
    searchIcon.setAttribute('aria-hidden', 'true');
    searchWrap.append(searchIcon, search);
    const status = quickNode('small', '', '正在读取…'); status.setAttribute('role','status');
    const list = quickScrollList(); list.setAttribute('role','group');
    const footer = quickNode('div','flex-container');
    footer.append(quickButton('刷新', () => void load()));
    if (infoSettings[id].jump) footer.append(quickButton('跳转原面板', () => { closeQuickPanel(false); openNativePanelForInfo(id); }));
    body.append(searchWrap, list, status, footer);
    let entries = [], busy = false, request = 0;
    const collapsed = new Set(quickGroupsFor(readQuickGroups(), id).filter(group => group.collapsed).map(group => group.id));
    const render = performanceSampler.wrapCallback('core.quick-picker.' + id + '.render', () => {
      if (quickPanel !== current) return;
      const groups = readQuickGroups(), query = search.value.trim().toLocaleLowerCase();
      const sections = [...quickGroupsFor(groups, id), {id:'',name:'未分组'}];
      const sectionsById = new Map(sections.map(group => [group.id, group]));
      const entriesByGroup = new Map();
      for (const entry of entries) {
        const assignedId = groups.assignments?.[id]?.[entry.key];
        const group = sectionsById.get(assignedId) || sectionsById.get('');
        if (query && !`${entry.label} ${entry.detail || ''} ${entry.search || ''} ${entry.section || ''} ${group.name}`.toLocaleLowerCase().includes(query)) continue;
        if (!entriesByGroup.has(group.id)) entriesByGroup.set(group.id, []);
        entriesByGroup.get(group.id).push(entry);
      }
      const fragment = HOST_DOC.createDocumentFragment();
      let total = 0;
      for (const group of sections) {
        const matches = entriesByGroup.get(group.id) || [];
        if (!matches.length) continue;
        total += matches.length;
        const details = quickNode('details', 'wide100p');
        details.open = Boolean(query) || !collapsed.has(group.id);
        const summary = quickNode('summary', 'inline-drawer-header', `${quickGroupLabel(group)}（${matches.length}）`);
        details.append(summary);
        details.addEventListener('toggle', () => { if (!query) { if(details.open) collapsed.delete(group.id); else collapsed.add(group.id); } });
        for (const entry of matches) {
          const button = quickButton('', () => void choose(entry), 'tle-quick-option');
          button.dataset.quickKey = entry.key;
          button.setAttribute('aria-pressed', String(entry.selected));
          button.disabled = busy || entry.disabled;
          const row = quickNode('span', 'tle-quick-option-row');
          if (entry.avatarKind) row.append(quickAvatarNode(entry));
          const copy = quickNode('span', 'tle-quick-option-copy');
          copy.append(quickNode('span','tle-quick-option-name',`${entry.selected ? '✓ ' : ''}${entry.section ? entry.section + ' · ' : ''}${entry.label}`));
          if (entry.detail) copy.append(quickNode('small','',entry.detail));
          row.append(copy);
          button.append(row); details.append(button);
        }
        fragment.append(details);
      }
      if (!total && entries.length) fragment.append(quickNode('p','','没有匹配的选项'));
      list.replaceChildren(fragment);
      status.textContent = entries.length ? `${total} 项${id === 'worldInfo' ? ' · 点击勾选或取消，保留其他世界书' : ''}` : '未读取到可用选项，可刷新或跳转原面板。';
    });
    async function load() {
      const token = ++request;
      try {
        const next = await performanceSampler.measure('core.quick-picker.' + id + '.catalog', () => quickCatalog(id, true, current.abort.signal));
        if (quickPanel !== current || token !== request) return;
        entries = next; render();
      } catch(error) { if(quickPanel === current) status.textContent = '读取失败：' + error.message; }
    }
    async function choose(entry) {
      if (busy || entry.disabled) return;
      busy = true;
      for (const button of list.querySelectorAll('button[data-quick-key]')) button.disabled = true;
      try {
        // Re-resolve identity/source at activation; never apply a stale model row.
        // A TT theme control may have been parked since this picker opened.
        const fresh = await performanceSampler.measure('core.quick-picker.' + id + '.catalog-revalidate', () => quickCatalog(id, id === 'theme', current.abort.signal));
        if (quickPanel !== current || state.destroyed) return;
        const choice = fresh.find(item => item.key === entry.key);
        if (!choice || choice.disabled) throw new Error('选项已变化，请刷新后重试。');
        await performanceSampler.measure('core.quick-picker.' + id + '.apply', () => applyQuickChoice(id, choice, current.abort.signal));
        if (quickPanel !== current) return;
        if (choice.multiple || id === 'api') { busy = false; await load(); }
        else closeQuickPanel();
      } catch (error) {
        busy = false; render();
        if (quickPanel === current) status.textContent = '切换失败：' + error.message;
      }
    }
    if (id === 'theme' || id === 'reasoning') {
      const selectId = id === 'theme' ? 'themes' : 'reasoning_select';
      let frame = 0;
      current.refreshThemeCatalog = () => {
        if (frame || quickPanel !== current) return;
        frame = HOST_WIN.requestAnimationFrame(() => {
          frame = 0;
          if (quickPanel !== current || !quickSelect(selectId)) return;
          // A parked catalog remains visible until remount; activation always
          // revalidates against the live select before dispatching change.
          entries = performanceSampler.measure('core.quick-picker.' + id + '.catalog', () => id === 'theme' ? quickThemeItems() : quickReasoningItems());
          render();
        });
      };
      const observer = new HOST_WIN.MutationObserver(records => {
        if (records.some(id === 'theme' ? isQuickThemeMutation : isQuickReasoningMutation)) current.refreshThemeCatalog();
      });
      observer.observe(HOST_DOC.body, { childList: true, subtree: true, characterData: true,
        attributes: true, attributeFilter: ['value', 'label', 'selected', 'disabled'] });
      HOST_DOC.addEventListener('change', event => {
        if (event.target?.id === selectId) current.refreshThemeCatalog();
      }, { capture: true, signal: current.abort.signal });
      current.abort.signal.addEventListener('abort', () => {
        observer.disconnect();
        HOST_WIN.cancelAnimationFrame(frame);
      }, { once: true });
    }
    search.addEventListener('input', event => { if(!event.isComposing) render(); });
    search.addEventListener('compositionend', render);
    node.addEventListener('keydown', event => {
      if (event.isComposing || !['ArrowDown','ArrowUp','Enter'].includes(event.key)) return;
      const buttons = [...list.querySelectorAll('details[open] button:not(:disabled)')];
      if (!buttons.length) return;
      if (event.key === 'Enter') {
        if (event.target === search) { event.preventDefault(); buttons[0].click(); }
        return;
      }
      event.preventDefault();
      const index = buttons.indexOf(HOST_DOC.activeElement), step = event.key === 'ArrowDown' ? 1 : -1;
      buttons[(index + step + buttons.length) % buttons.length].focus();
    });
    await load();
    // Keep the picker list fully visible on mobile; focus the search field only
    // when the user explicitly taps it, otherwise iOS/Android may open the keyboard.
  }

  const QUICK_DELETE_MODULES = Object.freeze({
    character: true,
    worldInfo: true,
    preset: true,
    reasoning: true,
    persona: true,
    theme: true,
    backgrounds: true,
  });
  // Organizer resource categories include resource-only types that are not quick-switch targets.
  // The complete schema preserves both search-only categories and Organizer-only groups.
  const QUICK_RESOURCE_MODULES = ORGANIZER_GROUP_MODULES.filter(item => QUICK_DELETE_MODULES[item.id] === true);

  function quickDeleteDisabledReason(module, selectedEntries = []) {
    if (QUICK_DELETE_MODULES[module] !== true) {
      if (module === 'api') return 'API 连接、接口来源与模型仅允许搜索，不参与分组或删除。';
      return '此类内容仅允许搜索，不提供分组或删除。';
    }
    if (module === 'preset' || module === 'reasoning') {
      const deletable = selectedEntries.some(entry =>
        String(entry.value).toLocaleLowerCase() !== 'gui' &&
        String(entry.label).toLocaleLowerCase() !== 'gui'
      );
      if (selectedEntries.length && !deletable) return 'GUI 预设是酒馆原生保留项，不能删除。';
    }
    if (module === 'backgrounds' && selectedEntries.length && selectedEntries.every(entry => entry.active)) {
      return '当前正在使用的背景图片受保护；请先切换到其他背景再删除。';
    }
    return '';
  }

  let moduleLoaderReady = Promise.resolve(false);

  async function openQuickGroupManager(trigger) {
    if (!state.organizerPanel) return;
    await moduleLoaderReady;
    if (quickPanel?.embedded && quickPanel.module === 'groups') return;
    if (quickPanel) closeQuickPanel(false);
    const body = state.organizerPanel.querySelector('.tle-organizer-resources');
    if (!body) return;
    const current = {
      node: state.organizerPanel,
      body,
      trigger,
      module: 'groups',
      abort: new HOST_WIN.AbortController(),
      sequence: quickSequence,
      embedded: true,
    };
    quickPanel = current;
    body.replaceChildren();
    body.classList.add('tle-quick-manager');

    let module = 'preset';
    let targetGroup = '';
    let viewGroup = '*';
    let editingGroupId = '';
    let deletingGroupIds = [];
    let managingGroups = false;
    const selectedGroups = new Set();
    let entries = [];
    let loading = 0;
    let statusMessage = '';
    let scanBusy = false;
    let scanProgress = '';
    let worldInfoFilter = 'all';
    const selected = new Set();
    let content = null;
    let activeView = "resources";
    let contentReloading = false;
    const resumeKey = 'tle.organizer.content.resume.v1';
    let resume = null;
    try {
      resume = JSON.parse(HOST_WIN.sessionStorage.getItem(resumeKey) || 'null');
      HOST_WIN.sessionStorage.removeItem(resumeKey);
      if (resume && Date.now() - resume.at < 60000) {
        module = QUICK_RESOURCE_MODULES.some(item => item.id === resume.module) ? resume.module : module;
        viewGroup = resume.viewGroup; targetGroup = resume.targetGroup; worldInfoFilter = resume.worldInfoFilter;
        statusMessage = resume.message || '';
      } else resume = null;
    } catch { resume = null; }

    const hint = quickNode(
      'small',
      'tle-quick-hint',
      '仅管理酒馆原生支持删除的资源；背景图片可分组但不加入快切；聊天文件在独立页面批量管理。'
    );
    hint.title = '背景图片仅在整理侠中分组与管理，不会加入信息站或快速切换。聊天文件单独列出角色聊天，不包含群聊；当前打开的聊天受保护。右上角图标可导入/导出全部整理分组方案。';
    const tabs = quickNode('div', 'flex-container flexWrap tle-quick-tabs');
    tabs.setAttribute('aria-label', '资源类型');
    const worldFilterBar = quickNode('div', 'tle-worldbook-filter-bar');
    worldFilterBar.hidden = true;
    worldFilterBar.setAttribute('aria-label', '世界书绑定状态筛选');
    const groupFilters = quickNode('div', 'flex-container flexWrap tle-quick-filter-bar');
    groupFilters.setAttribute('aria-label', '当前资源类型的分组目录');

    const horizontalScrollTargets = [tabs, groupFilters, worldFilterBar];
    function updateQuickHorizontalIndicator(element) {
      if (!element) return;
      const clientWidth = element.clientWidth;
      const scrollWidth = element.scrollWidth;
      const maxScroll = scrollWidth - clientWidth;
      if (clientWidth <= 0 || maxScroll <= 1) {
        element.classList.remove('tle-has-horizontal-overflow');
        return;
      }
      const thumbWidth = Math.max(20, Math.round(clientWidth * clientWidth / scrollWidth));
      const thumbLeft = Math.round((element.scrollLeft / maxScroll) * Math.max(0, clientWidth - thumbWidth));
      element.style.setProperty('--tle-scrollbar-thumb-width', thumbWidth + 'px');
      element.style.setProperty('--tle-scrollbar-thumb-left', thumbLeft + 'px');
      element.classList.add('tle-has-horizontal-overflow');
    }
    function refreshQuickHorizontalIndicators() {
      horizontalScrollTargets.forEach(updateQuickHorizontalIndicator);
    }
    for (const element of horizontalScrollTargets) {
      element.addEventListener('scroll', () => updateQuickHorizontalIndicator(element), {
        passive: true,
        signal: current.abort.signal,
      });
    }
    const horizontalIndicatorResizeObserver = typeof HOST_WIN.ResizeObserver === 'function'
      ? new HOST_WIN.ResizeObserver(refreshQuickHorizontalIndicators)
      : null;
    horizontalScrollTargets.forEach(element => horizontalIndicatorResizeObserver?.observe(element));
    current.abort.signal.addEventListener('abort', () => horizontalIndicatorResizeObserver?.disconnect(), { once: true });

    const newGroupName = quickNode('input', 'text_pole');
    newGroupName.placeholder = '输入新分组名称';
    newGroupName.size = 1;
    newGroupName.setAttribute('aria-label', '新分组名称');
    const createButton = quickButton('创建', () => createGroup());
    const cancelCreateButton = quickButton('取消', () => {
      createRow.hidden = true;
      newGroupName.value = '';
      newGroupToggle.setAttribute('aria-expanded', 'false');
    });
    const createRow = quickNode('div', 'tle-quick-group-create-row flex-container flexWrap alignItemsCenter');
    createRow.hidden = true;
    createRow.append(newGroupName, createButton, cancelCreateButton);

    const groupManagementHint = quickNode(
      'small',
      'tle-quick-group-management-hint',
      '勾选 1 个自定义分组后点铅笔重命名；勾选多个后点垃圾桶批量删除。「全部项目」和「未分组」不可操作。'
    );
    const selectedGroupSummary = quickNode('div', 'flex-container flexWrap alignItemsCenter tle-quick-group-selection-summary');
    const selectedGroupLabel = quickNode('small', '', '当前视图：');
    const selectedGroupName = quickNode('strong', 'tle-quick-group-selection-name', '全部项目');
    const selectedGroupCount = quickNode('small', 'tle-quick-group-selection-count', '系统目录不可操作');
    selectedGroupSummary.append(selectedGroupLabel, selectedGroupName, selectedGroupCount);

    const renameGroupButton = quickButton('', () => beginRenameGroup(), 'menu_button tle-quick-icon-action');
    renameGroupButton.title = '重命名已勾选的分组';
    renameGroupButton.setAttribute('aria-label', '重命名已勾选的分组');
    renameGroupButton.setAttribute('aria-description', '仅当恰好勾选一个自定义分组时可用。');
    const renameGroupIcon = quickNode('i', 'fa-solid fa-pen-to-square');
    renameGroupIcon.setAttribute('aria-hidden', 'true');
    renameGroupButton.append(renameGroupIcon);
    renameGroupButton.hidden = true;

    const deleteGroupsButton = quickButton('', () => beginDeleteGroups(), 'menu_button tle-quick-icon-action');
    deleteGroupsButton.title = '批量删除已勾选的分组';
    deleteGroupsButton.setAttribute('aria-label', '批量删除已勾选的分组');
    deleteGroupsButton.setAttribute('aria-description', '可同时删除多个自定义分组；不会删除其中的资源。');
    const deleteGroupsIcon = quickNode('i', 'fa-solid fa-trash-can');
    deleteGroupsIcon.setAttribute('aria-hidden', 'true');
    deleteGroupsButton.append(deleteGroupsIcon);
    deleteGroupsButton.hidden = true;

    const renameInput = quickNode('input', 'text_pole');
    renameInput.placeholder = '输入新的分组名称';
    renameInput.size = 1;
    renameInput.setAttribute('aria-label', '修改后的分组名称');
    const renameConfirmButton = quickButton('', () => renameGroup(), 'menu_button tle-quick-icon-action');
    renameConfirmButton.title = '确认改名';
    renameConfirmButton.setAttribute('aria-label', '确认改名');
    const renameConfirmIcon = quickNode('i', 'fa-solid fa-check');
    renameConfirmIcon.setAttribute('aria-hidden', 'true');
    renameConfirmButton.append(renameConfirmIcon);
    const renameCancelButton = quickButton('', () => cancelRenameGroup(), 'menu_button tle-quick-icon-action');
    renameCancelButton.title = '取消重命名';
    renameCancelButton.setAttribute('aria-label', '取消重命名');
    const renameCancelIcon = quickNode('i', 'fa-solid fa-xmark');
    renameCancelIcon.setAttribute('aria-hidden', 'true');
    renameCancelButton.append(renameCancelIcon);
    const renameEditor = quickNode('div', 'tle-quick-group-rename-row flex-container alignItemsCenter');
    renameEditor.hidden = true;
    renameEditor.append(renameInput, renameConfirmButton, renameCancelButton);

    const groupDeleteMessage = quickNode('small', 'tle-quick-group-delete-message');
    const groupDeleteConfirmButton = quickButton('', () => deleteGroups(), 'menu_button tle-quick-icon-action');
    groupDeleteConfirmButton.title = '确认删除所选分组';
    groupDeleteConfirmButton.setAttribute('aria-label', '确认删除所选分组');
    groupDeleteConfirmButton.setAttribute('aria-description', '确认后删除已选自定义分组；其中的资源不会删除，会移回「未分组」。');
    const groupDeleteConfirmIcon = quickNode('i', 'fa-solid fa-check');
    groupDeleteConfirmIcon.setAttribute('aria-hidden', 'true');
    groupDeleteConfirmButton.append(groupDeleteConfirmIcon);

    const groupDeleteCancelButton = quickButton('', () => cancelDeleteGroups(), 'menu_button tle-quick-icon-action');
    groupDeleteCancelButton.title = '取消删除';
    groupDeleteCancelButton.setAttribute('aria-label', '取消删除');
    const groupDeleteCancelIcon = quickNode('i', 'fa-solid fa-xmark');
    groupDeleteCancelIcon.setAttribute('aria-hidden', 'true');
    groupDeleteCancelButton.append(groupDeleteCancelIcon);

    const groupDeleteActions = quickNode('div', 'flex-container alignItemsCenter tle-quick-group-delete-actions');
    groupDeleteActions.append(groupDeleteConfirmButton, groupDeleteCancelButton);
    const groupDeleteConfirm = quickNode('div', 'flex-container flexFlowColumn tle-quick-group-delete-confirm');
    groupDeleteConfirm.hidden = true;
    groupDeleteConfirm.append(groupDeleteMessage, groupDeleteActions);

    const groupSelection = quickNode('div', 'flex-container flexFlowColumn tle-quick-group-selection');
    groupSelection.hidden = true;
    groupSelection.append(groupManagementHint, selectedGroupSummary, renameEditor, groupDeleteConfirm);
    const groupEditor = quickNode('div', 'tle-quick-group-editor flex-container flexFlowColumn');
    groupEditor.append(createRow, groupSelection);

    const search = state.organizerPanel.querySelector('.tle-search-field');
    if (!search) return;
    current.searchWrap = search.parentElement;
    const resourceSearchRow = quickNode('div', 'tle-organizer-resource-search-row');
    resourceSearchRow.append(current.searchWrap);
    search.placeholder = '筛选当前分类资源名称、备注或标签…';
    search.setAttribute('aria-label', '筛选当前分类资源名称、备注或标签');

    const targetSelect = quickNode('select', 'text_pole');
    targetSelect.setAttribute('aria-label', '批量操作目标分组');

    const newGroupToggle = quickButton('', () => {
      if (managingGroups) setGroupManagementMode(false);
      const opening = createRow.hidden;
      createRow.hidden = !opening;
      newGroupToggle.setAttribute('aria-expanded', String(opening));
      if (opening) {
        editingGroupId = '';
        deletingGroupIds = [];
        renameEditor.hidden = true;
        groupDeleteConfirm.hidden = true;
        newGroupName.focus({ preventScroll: true });
      } else newGroupName.value = '';
    }, 'menu_button tle-quick-icon-action');
    newGroupToggle.title = '新建分组';
    newGroupToggle.setAttribute('aria-label', '新建分组');
    newGroupToggle.setAttribute('aria-expanded', 'false');
    const newGroupIcon = quickNode('i', 'fa-solid fa-folder-plus');
    newGroupIcon.setAttribute('aria-hidden', 'true');
    newGroupToggle.append(newGroupIcon);

    const manageGroupsToggle = quickButton('', () => setGroupManagementMode(!managingGroups), 'menu_button tle-quick-icon-action');
    manageGroupsToggle.title = '管理分组';
    manageGroupsToggle.setAttribute('aria-label', '管理分组');
    manageGroupsToggle.setAttribute('aria-pressed', 'false');
    const manageGroupsIcon = quickNode('i', 'fa-solid fa-folder-open');
    manageGroupsIcon.setAttribute('aria-hidden', 'true');
    manageGroupsToggle.append(manageGroupsIcon);

    const autoGroupButton = quickButton('', () => {
      if (managingGroups) setGroupManagementMode(false);
      autoGroupByPrefix();
    }, 'menu_button tle-quick-icon-action');
    autoGroupButton.title = '自动分组';
    autoGroupButton.setAttribute('aria-label', '自动分组');
    const autoGroupIcon = quickNode('i', 'fa-solid fa-wand-magic-sparkles');
    autoGroupIcon.setAttribute('aria-hidden', 'true');
    autoGroupButton.append(autoGroupIcon);

    const toolbar = quickNode('div', 'tle-quick-toolbar');
    toolbar.append(targetSelect);

    const groupActions = quickNode('div', 'tle-quick-group-actions');
    groupActions.append(newGroupToggle, autoGroupButton, manageGroupsToggle, renameGroupButton, deleteGroupsButton);

    const operations = quickNode('div', 'flex-container flexWrap tle-quick-operations');
    const selectVisibleButton = quickButton('全选当前结果', () => {
      const data = readQuickGroups();
      getVisibleEntries(data).filter(entry => entry.disabled !== true).forEach(entry => selected.add(entry.key));
      render();
    });
    const clearSelectionButton = quickButton('清空选择', () => {
      selected.clear();
      render();
    });
    const assignButton = quickButton('归入目标分组', () => assignSelected());
    const ungroupButton = quickButton('移回未分组', () => ungroupSelected());
    const deleteSelectedButton = quickButton('批量删除资源', () => requestDeleteSelected());
    const deleteScopeHint = '可批量删除：角色卡、世界书、预设、推理格式、User 身份、UI 主题、背景图片。背景图片不加入快切；API/模型及其他不可删除配置仅支持搜索；正则继续由正则侠管理。';
    deleteSelectedButton.title = deleteScopeHint;
    deleteSelectedButton.setAttribute('aria-description', deleteScopeHint);
    const refreshButton = quickButton('刷新列表', () => void load());
    const scanButton = quickButton('扫描绑定', () => void scanWorldInfoBindings());
    scanButton.hidden = true;
    scanButton.title = '逐张加载尚未读取的角色卡元数据，以核对主要世界书绑定。只读取、不修改角色卡；可能增加当前会话内存占用。';
    operations.append(selectVisibleButton, clearSelectionButton, assignButton, ungroupButton, deleteSelectedButton, refreshButton, scanButton);

    const backupRow = quickNode('div', 'tle-quick-backup-row');
    const importBackupButton = quickButton('', () => backupFile.click(), 'menu_button tle-quick-icon-action');
    importBackupButton.title = '导入方案文件（全部整理分类）';
    importBackupButton.setAttribute('aria-label', '导入全部整理分组方案文件');
    const importIcon = quickNode('i', 'fa-solid fa-file-import');
    importIcon.setAttribute('aria-hidden', 'true');
    importBackupButton.append(importIcon);
    const exportBackupButton = quickButton('', () => exportQuickGroupBackup(), 'menu_button tle-quick-icon-action');
    exportBackupButton.title = '导出全部分组';
    exportBackupButton.setAttribute('aria-label', '导出全部整理分类的分组方案');
    const exportIcon = quickNode('i', 'fa-solid fa-file-export');
    exportIcon.setAttribute('aria-hidden', 'true');
    exportBackupButton.append(exportIcon);
    const backupFile = quickNode('input');
    backupFile.type = 'file';
    backupFile.accept = '.json,application/json';
    backupFile.hidden = true;
    backupFile.setAttribute('aria-label', '导入分组方案文件');
    backupRow.append(importBackupButton, exportBackupButton, backupFile);

    const themeImportRow = quickNode('div', 'tle-quick-theme-import');
    const readThemeManagerButton = quickButton('', () => void importThemeManagerGroups());
    readThemeManagerButton.title = '同步 UI 主题分组：从主题管理读取现有分组与归属';
    readThemeManagerButton.setAttribute('aria-label', '同步 UI 主题分组，仅替换 TLE 当前 UI 主题分类');
    const themeImportIcon = quickNode('i', 'fa-solid fa-arrows-rotate');
    themeImportIcon.setAttribute('aria-hidden', 'true');
    readThemeManagerButton.append(themeImportIcon, HOST_DOC.createTextNode('同步'));
    themeImportRow.append(readThemeManagerButton);
    const headingTools = state.organizerPanel.querySelector('.tle-search-heading-tools');
    if (!headingTools) return;
    // This header survives manager open/close cycles; replace the session-owned
    // controls instead of appending a fresh copy every time the drawer is opened.
    headingTools.replaceChildren(themeImportRow, backupRow);
    headingTools.hidden = false;
    const organizerHeading = state.organizerPanel.querySelector('.tle-search-heading');
    organizerHeading?.querySelector('.tle-organizer-tabs')?.remove();
    const viewTabs = quickNode('div', 'tle-organizer-tabs');
    viewTabs.setAttribute('role', 'group');
    viewTabs.setAttribute('aria-label', '整理侠功能');
    const resourceTab = quickButton('资源整理', () => switchOrganizerView('resources'), 'menu_button tle-organizer-tab');
    resourceTab.setAttribute('aria-pressed', 'true');
    resourceTab.dataset.organizerView = 'resources';
    const chatFilesTab = quickButton('聊天文件', () => switchOrganizerView('chats'), 'menu_button tle-organizer-tab');
    chatFilesTab.setAttribute('aria-pressed', 'false');
    chatFilesTab.dataset.organizerView = 'chats';
    const findReplaceTab = quickButton('查找替换', () => switchOrganizerView('findreplace'), 'menu_button tle-organizer-tab');
    findReplaceTab.setAttribute('aria-pressed', 'false');
    findReplaceTab.dataset.organizerView = 'findreplace';
    viewTabs.append(resourceTab, chatFilesTab, findReplaceTab);
    organizerHeading?.insertBefore(viewTabs, headingTools);
    current.viewTabs = viewTabs;

    const categoryRow = quickNode('div', 'tle-quick-category-row');
    categoryRow.title = hint.title;
    categoryRow.setAttribute('aria-label', '资源分类');
    categoryRow.append(tabs);

    const deleteConfirm = quickNode('div', 'tle-quick-transfer-confirm tle-quick-delete-confirm');
    deleteConfirm.hidden = true;
    const deleteMessage = quickNode('p', 'tle-quick-transfer-message');
    const deleteActions = quickNode('div', 'tle-quick-transfer-actions flex-container');
    const deleteCancelButton = quickButton('取消', () => { deleteConfirm.hidden = true; });
    const deleteConfirmButton = quickButton('确认删除', () => void deleteSelectedResources());
    deleteActions.append(deleteCancelButton, deleteConfirmButton);
    deleteConfirm.append(deleteMessage, deleteActions);
    let deleteBusy = false;

    const transferConfirm = quickNode('div', 'tle-quick-transfer-confirm tle-quick-import-confirm');
    transferConfirm.hidden = true;
    const transferMessage = quickNode('p', 'tle-quick-transfer-message');
    const transferActions = quickNode('div', 'tle-quick-transfer-actions flex-container');
    const transferCancelButton = quickButton('取消', () => settleTransferConfirm(false));
    const transferConfirmButton = quickButton('确认导入', () => settleTransferConfirm(true));
    transferActions.append(transferCancelButton, transferConfirmButton);
    transferConfirm.append(transferMessage, transferActions);
    let resolveTransferConfirm = null;

    const list = quickScrollList();
    list.classList.add('tle-quick-list');
    const status = quickNode('small', 'tle-quick-status');
    status.setAttribute('role', 'status');
    const contentList = quickScrollList();
    contentList.classList.add('tle-quick-list', 'tle-content-result-list');
    const contentStatus = quickNode('small', 'tle-quick-status tle-content-status');
    contentStatus.setAttribute('role', 'status');

    const workspace = quickNode('div', 'tle-organizer-workspace');
    const categoryPane = quickNode('section', 'tle-organizer-pane tle-organizer-category-pane');
    categoryPane.setAttribute('aria-label', '资源类型');
    const categoryHeading = quickNode('strong', 'tle-organizer-pane-title standoutHeader', '资源类型');
    const groupPane = quickNode('section', 'tle-organizer-pane tle-organizer-group-pane');
    groupPane.setAttribute('aria-label', '分组目录');
    const groupHeading = quickNode('strong', 'tle-organizer-pane-title standoutHeader', '分组目录');
    const groupHeader = quickNode('div', 'tle-quick-group-heading');
    groupHeader.setAttribute('aria-label', '分组目录');
    groupHeader.append(groupHeading);
    const resourcePane = quickNode('section', 'tle-organizer-pane tle-organizer-resource-pane');
    resourcePane.setAttribute('aria-label', '资源列表');
    const resourceHeading = quickNode('strong', '', '资源列表');
    const resourceHeader = quickNode('div', 'tle-content-heading standoutHeader flex-container alignItemsCenter justifySpaceBetween');
    resourceHeader.append(resourceHeading);
    const resourcePage = quickNode('section', 'tle-organizer-resource-page');
    resourcePage.id = 'tle-organizer-resource-page';
    resourcePage.setAttribute('aria-label', '资源整理');
    const findReplacePage = quickNode('section', 'tle-organizer-findreplace-page');
    findReplacePage.id = 'tle-organizer-findreplace-page';
    findReplacePage.setAttribute('aria-label', '查找替换');
    const organizerResourcesAPI = moduleKernel.getAPI('organizer.resources');
    const chatFilesController = organizerResourcesAPI?.createChatFilesPage?.({
      signal: current.abort.signal,
      isActive: () => quickPanel === current && activeView === 'chats',
    }) || null;
    const chatFilesPage = chatFilesController?.page || quickNode('section', 'tle-organizer-chat-files-page');
    if (!chatFilesController) {
      chatFilesPage.id = 'tle-organizer-chat-files-page';
      chatFilesPage.setAttribute('aria-label', '角色聊天文件批量管理');
      chatFilesPage.append(quickNode('p', 'tle-quick-empty', '聊天文件管理模块未能加载；其他资源整理功能仍可使用。'));
    }
    chatFilesPage.hidden = true;
        const contentSearchWrap = quickNode('div', 'tle-search-input-wrap flex-container flexnowrap flex1');
    const contentSearchIcon = quickNode('i', 'fa-solid fa-magnifying-glass');
    contentSearchIcon.setAttribute('aria-hidden', 'true');
    const contentSearch = quickNode('input', 'text_pole flex1 tle-content-search-field');
    contentSearch.type = 'search';
    contentSearch.size = 1;
    contentSearch.autocomplete = 'off';
    contentSearch.spellcheck = false;
    contentSearch.setAttribute('enterkeyhint', 'search');
    contentSearch.setAttribute('aria-label', '查找内容');
    contentSearch.placeholder = '查找内容（普通文本）…';
    contentSearchWrap.append(contentSearchIcon, contentSearch);

    for (const item of QUICK_RESOURCE_MODULES) {
      const button = quickButton(item.title, () => {
        if (module === item.id) return;
        module = item.id;
        worldInfoFilter = 'all';
        targetGroup = '';
        viewGroup = '*';
        selected.clear();
        selectedGroups.clear();
        managingGroups = false;
        groupSelection.hidden = true;
        manageGroupsToggle.setAttribute('aria-pressed', 'false');
        manageGroupsToggle.title = '管理分组';
        manageGroupsToggle.setAttribute('aria-label', '管理分组');
        manageGroupsToggle.querySelector('i').className = 'fa-solid fa-folder-open';
        editingGroupId = '';
        deletingGroupIds = [];
        newGroupName.value = '';
        renameInput.value = '';
        createRow.hidden = true;
        renameEditor.hidden = true;
        groupDeleteConfirm.hidden = true;
        newGroupToggle.setAttribute('aria-expanded', 'false');
        search.value = '';
        content?.contextChanged();
        deleteConfirm.hidden = true;
        statusMessage = '';
        void load();
      });
      button.dataset.quickCategory = item.id;
      tabs.append(button);
    }

    function currentGroups(data = readQuickGroups()) {
      return quickGroupsFor(data, module);
    }

    function refreshTargetSelect(data = readQuickGroups()) {
      const groups = currentGroups(data);
      targetSelect.replaceChildren();
      const placeholder = quickNode('option', '', '选择目标分组…');
      placeholder.value = '';
      targetSelect.append(placeholder);
      for (const group of groups) {
        const option = quickNode('option', '', quickGroupLabel(group));
        option.value = group.id;
        targetSelect.append(option);
      }
      if (!groups.some(group => group.id === targetGroup)) targetGroup = '';
      targetSelect.value = targetGroup;
      targetSelect.disabled = groups.length === 0;
      assignButton.disabled = !targetGroup || selected.size === 0;
      ungroupButton.disabled = selected.size === 0;
      clearSelectionButton.disabled = selected.size === 0;
      const selectedEntries = entries.filter(entry => selected.has(entry.key));
      const blockedReason = quickDeleteDisabledReason(module, selectedEntries, entries.length);
      deleteSelectedButton.disabled = deleteBusy || selectedEntries.length === 0 || Boolean(blockedReason);
      deleteSelectedButton.title = blockedReason || (selectedEntries.length
        ? '删除所选资源。' + deleteScopeHint
        : '请先勾选需要删除的资源。' + deleteScopeHint);
    }

    function syncManageGroupsToggle() {
      manageGroupsToggle.setAttribute('aria-pressed', String(managingGroups));
      manageGroupsToggle.title = managingGroups ? '完成分组管理' : '管理分组';
      manageGroupsToggle.setAttribute('aria-label', manageGroupsToggle.title);
      const icon = manageGroupsToggle.querySelector('i');
      if (icon) icon.className = 'fa-solid fa-folder-open';
    }

    function setGroupManagementMode(enabled) {
      const next = Boolean(enabled);
      if (next === managingGroups) return;
      managingGroups = next;
      createRow.hidden = true;
      newGroupName.value = '';
      newGroupToggle.setAttribute('aria-expanded', 'false');
      selectedGroups.clear();
      editingGroupId = '';
      deletingGroupIds = [];
      renameEditor.hidden = true;
      groupDeleteConfirm.hidden = true;
      groupSelection.hidden = !managingGroups;
      syncManageGroupsToggle();
      render();
    }

    function refreshGroupManagement(data = readQuickGroups()) {
      const groups = currentGroups(data);
      for (const id of [...selectedGroups]) {
        if (!groups.some(group => group.id === id)) selectedGroups.delete(id);
      }
      const managedGroup = groups.find(group => group.id === viewGroup);
      const managedCount = managedGroup
        ? entries.filter(entry => quickAssignment(data, module, entry.key) === managedGroup.id).length
        : 0;
      const selectedManagedGroups = groups.filter(group => selectedGroups.has(group.id));
      const renameTarget = selectedManagedGroups.length === 1 ? selectedManagedGroups[0] : null;
      selectedGroupName.textContent = managedGroup?.name || (viewGroup === '*' ? '全部项目' : '未分组');
      selectedGroupCount.textContent = managedGroup
        ? `${managedCount} 项资源 · 已勾选 ${selectedManagedGroups.length} 个分组`
        : `系统目录视图 · 已勾选 ${selectedManagedGroups.length} 个自定义分组`;
      groupSelection.hidden = !managingGroups;
      if (editingGroupId && (
        !selectedGroups.has(editingGroupId) ||
        selectedManagedGroups.length !== 1 ||
        selectedManagedGroups[0].id !== editingGroupId
      )) editingGroupId = '';
      const editingGroup = groups.find(group => group.id === editingGroupId) || null;
      renameEditor.hidden = !managingGroups || !editingGroup;
      if (editingGroup && !renameEditor.hidden && HOST_DOC.activeElement !== renameInput) renameInput.value = editingGroup.name;

      const deletingGroups = groups.filter(group => deletingGroupIds.includes(group.id) && selectedGroups.has(group.id));
      if (!deletingGroups.length) deletingGroupIds = [];
      groupDeleteConfirm.hidden = !managingGroups || !deletingGroups.length;
      if (deletingGroups.length) {
        const ids = new Set(deletingGroups.map(group => group.id));
        const assignments = data.assignments[module] || Object.create(null);
        const movedCount = Object.values(assignments).filter(id => ids.has(id)).length;
        const names = deletingGroups.slice(0, 5).map(group => group.name).join('、');
        const extra = deletingGroups.length > 5 ? ` 等另外 ${deletingGroups.length - 5} 个分组` : '';
        groupDeleteMessage.textContent = `确认删除 ${deletingGroups.length} 个自定义分组（${names}${extra}）？不会删除其中的资源；${movedCount} 项资源将移回「未分组」。`;
      }

      const busy = Boolean(content?.busy || deleteBusy || scanBusy);
      renameInput.disabled = !editingGroup || busy;
      renameGroupButton.hidden = !managingGroups;
      deleteGroupsButton.hidden = !managingGroups;
      renameGroupButton.disabled = !managingGroups || !renameTarget || busy;
      deleteGroupsButton.disabled = !managingGroups || !selectedManagedGroups.length || busy;
      renameGroupButton.title = renameTarget
        ? `重命名已勾选分组「${renameTarget.name}」`
        : selectedManagedGroups.length > 1
          ? '重命名一次只能勾选一个分组；请取消多余勾选。'
          : '请先勾选一个自定义分组，再点击重命名。';
      deleteGroupsButton.title = selectedManagedGroups.length
        ? `批量删除已勾选的 ${selectedManagedGroups.length} 个自定义分组`
        : '请勾选需要删除的自定义分组。';
      groupFilters.querySelectorAll('.tle-quick-filter-select input').forEach(input => { input.disabled = busy; });
      renameConfirmButton.disabled = !editingGroup || busy;
      groupDeleteConfirmButton.disabled = !deletingGroups.length || busy;
    }

    function getVisibleEntries(data = readQuickGroups()) {
      const query = search.value.trim().toLocaleLowerCase();
      const groups = currentGroups(data);
      return entries.filter(entry => {
        if (module === 'worldInfo' && !matchesWorldInfoFilter(entry, worldInfoFilter, worldInfoCatalogMeta.unloadedCount)) return false;
        const assigned = quickAssignment(data, module, entry.key);
        if (viewGroup !== '*' && assigned !== viewGroup) return false;
        if (!query) return true;
        const group = groups.find(item => item.id === assigned);
        const haystack = `${entry.label} ${entry.detail || ''} ${entry.search || ''} ${entry.section || ''} ${group?.name || '未分组'}`.toLocaleLowerCase();
        return haystack.includes(query);
      });
    }

    function setViewGroup(id) {
      viewGroup = id;
      editingGroupId = '';
      deletingGroupIds = [];
      renameEditor.hidden = true;
      groupDeleteConfirm.hidden = true;
      createRow.hidden = true;
      newGroupToggle.setAttribute('aria-expanded', 'false');
      search.value = '';
      selected.clear();
      content?.contextChanged();
      statusMessage = '';
      render();
    }

    function renderGroupFilters(data) {
      const groups = currentGroups(data);
      const assignedCount = new Map(groups.map(group => [group.id, 0]));
      let ungroupedCount = 0;
      for (const entry of entries) {
        const id = quickAssignment(data, module, entry.key);
        if (id) assignedCount.set(id, (assignedCount.get(id) || 0) + 1);
        else ungroupedCount++;
      }
      groupFilters.replaceChildren();
      const filters = [
        { id: '*', label: '全部项目', count: entries.length },
        { id: '', label: '未分组', count: ungroupedCount },
        ...groups.map(group => ({ id: group.id, label: quickGroupLabel(group), count: assignedCount.get(group.id) || 0 })),
      ];
      for (const filter of filters) {
        const group = groups.find(item => item.id === filter.id);
        const item = quickNode('div', 'tle-quick-filter-item');
        item.dataset.groupId = filter.id;
        const button = quickButton('', () => setViewGroup(filter.id), 'menu_button tle-quick-filter');
        button.dataset.groupId = filter.id;
        button.append(
          quickNode('span', 'tle-quick-filter-label', filter.label),
          quickNode('small', 'tle-quick-filter-count', String(filter.count))
        );
        button.title = group
          ? (managingGroups ? `查看「${group.name}」；勾选右侧复选框可加入批量删除。` : `查看「${group.name}」；点击「管理分组」可重命名或批量删除。`)
          : filter.id === '' ? '查看尚未归组的项目；系统目录不可重命名或删除。' : '查看全部项目；系统目录不可重命名或删除。';
        button.setAttribute('aria-label', `${filter.label}，${filter.count} 项`);
        button.setAttribute('aria-pressed', String(viewGroup === filter.id));
        item.append(button);
        if (group) {
          const selectLabel = quickNode('label', 'tle-quick-filter-select');
          selectLabel.hidden = !managingGroups;
          const checkbox = quickNode('input');
          checkbox.type = 'checkbox';
          checkbox.checked = selectedGroups.has(group.id);
          checkbox.setAttribute('aria-label', `选择分组「${group.name}」用于批量删除`);
          checkbox.addEventListener('change', () => {
            if (checkbox.checked) selectedGroups.add(group.id);
            else selectedGroups.delete(group.id);
            refreshGroupManagement(data);
          });
          selectLabel.append(checkbox);
          item.append(selectLabel);
        }
        groupFilters.append(item);
      }
      updateQuickHorizontalIndicator(groupFilters);
    }

    function renderWorldInfoFilters() {
      worldFilterBar.hidden = module !== 'worldInfo';
      if (module !== 'worldInfo') {
        worldFilterBar.replaceChildren();
        updateQuickHorizontalIndicator(worldFilterBar);
        return;
      }
      const counts = {
        all: entries.filter(entry => matchesWorldInfoFilter(entry, 'all', worldInfoCatalogMeta.unloadedCount)).length,
        bound: entries.filter(entry => matchesWorldInfoFilter(entry, 'bound', worldInfoCatalogMeta.unloadedCount)).length,
        unbound: entries.filter(entry => matchesWorldInfoFilter(entry, 'unbound', worldInfoCatalogMeta.unloadedCount)).length,
        orphan: entries.filter(entry => matchesWorldInfoFilter(entry, 'orphan', worldInfoCatalogMeta.unloadedCount)).length,
        global: entries.filter(entry => matchesWorldInfoFilter(entry, 'global', worldInfoCatalogMeta.unloadedCount)).length,
      };
      const filters = [
        { id: 'all', label: '全部', title: '显示全部世界书。' },
        { id: 'bound', label: '已绑定', title: '至少绑定一张现存角色卡，包括主要绑定和额外绑定。' },
        { id: 'unbound', label: '未绑定', title: '没有角色卡绑定，也没有已知遗留关联；全局启用状态独立计算。扫描未完成时不会把未知项目误判为未绑定。' },
        { id: 'orphan', label: '疑似孤儿', title: '存在失效角色卡的遗留绑定记录；若扫描不完整则暂列待核对。' },
        { id: 'global', label: '全局启用', title: '当前已加入全局启用列表；可同时属于已绑定或未绑定。' },
      ];
      worldFilterBar.replaceChildren();
      for (const filter of filters) {
        const button = quickButton(`${filter.label} · ${counts[filter.id]}`, () => {
          worldInfoFilter = filter.id;
          content?.contextChanged();
          render();
        }, 'tle-worldbook-filter');
        button.title = filter.title;
        button.setAttribute('aria-pressed', String(worldInfoFilter === filter.id));
        worldFilterBar.append(button);
      }
      updateQuickHorizontalIndicator(worldFilterBar);
    }

    function renderList(data) {
      const previousScrollTop = list.scrollTop;
      list.replaceChildren();
      const visible = getVisibleEntries(data);
      for (const entry of visible) {
        const { row, checkbox, copy, title } = quickResourceItemFrame(entry);
        checkbox.type = 'checkbox';
        if (entry.disabled === true) selected.delete(entry.key);
        checkbox.checked = selected.has(entry.key);
        checkbox.disabled = entry.disabled === true;
        checkbox.title = checkbox.disabled ? (entry.statusLabel || '当前使用的背景图片受保护。') : '';
        checkbox.setAttribute('aria-label', `选择 ${entry.label}`);
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) selected.add(entry.key);
          else selected.delete(entry.key);
          statusMessage = '';
          assignButton.disabled = !targetGroup || selected.size === 0;
          ungroupButton.disabled = selected.size === 0;
          clearSelectionButton.disabled = selected.size === 0;
          refreshTargetSelect();
          content?.syncScope();
          status.textContent = `${getVisibleEntries().length} / ${entries.length} 项 · 已选 ${selected.size} 项${viewGroup === '*' ? '' : ' · 已按分组筛选'}`;
        });
        row.append(checkbox);

        if (entry.avatarKind) row.append(quickAvatarNode(entry));

        copy.title = entry.detail || entry.label;
        if (entry.statusLabel) {
          const titleRow = quickNode('div', 'tle-quick-item-title-row');
          titleRow.append(title);
          const statusBadge = quickNode('span', 'tle-quick-item-status is-' + (entry.statusTone || 'neutral'), entry.statusLabel);
          statusBadge.title = entry.detail || entry.statusLabel;
          titleRow.append(statusBadge);
          if (entry.binding?.global) {
            const globalBadge = quickNode('span', 'tle-quick-item-status is-global', '全局启用');
            globalBadge.title = '已加入全局启用列表；此状态与角色卡绑定相互独立。';
            titleRow.append(globalBadge);
          }
          copy.append(titleRow);
        } else {
          copy.append(title);
        }
        if (entry.detail) copy.append(quickNode('small', 'tle-quick-item-detail', entry.detail));
        row.classList.toggle('tle-quick-item-worldbook', module === 'worldInfo');
        row.append(copy);

        const assigned = quickAssignment(data, module, entry.key);
        const group = currentGroups(data).find(item => item.id === assigned);
        const tag = quickButton(group ? quickGroupLabel(group) : '未分组', () => setViewGroup(assigned), 'tle-quick-group-tag');
        tag.title = '点击查看该分组中的全部项目';
        tag.setAttribute('aria-label', `筛选分组：${group?.name || '未分组'}`);
        row.append(tag);
        list.append(row);
      }

      if (!visible.length) {
        list.append(quickNode('p', 'tle-quick-empty', entries.length
          ? '当前筛选条件下没有项目。'
          : '该分类暂时没有读取到项目。'));
      }
      list.scrollTop = previousScrollTop;
      status.textContent = `${visible.length} / ${entries.length} 项 · 已选 ${selected.size} 项${viewGroup === '*' ? '' : ' · 已按分组筛选'}`;
      if (module === 'worldInfo' && worldInfoCatalogMeta.unloadedCount) status.textContent += ` · ${worldInfoCatalogMeta.unloadedCount} 张角色卡尚未加载，主要绑定待核对`;
      if (statusMessage) status.textContent += ` · ${statusMessage}`;
    }

    function render() {
      if (quickPanel !== current) return;
      const clear = state.organizerPanel?.querySelector('.tle-search-clear');
      if (clear) clear.hidden = !search.value;
      const data = readQuickGroups();
      const groups = currentGroups(data);
      resourceHeading.textContent = QUICK_RESOURCE_MODULES.find(item => item.id === module)?.title || '资源列表';

      tabs.querySelectorAll('button').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.quickCategory === module));
      });
      scanButton.hidden = module !== 'worldInfo' || !worldInfoCatalogMeta.unloadedCount;
      scanButton.disabled = scanBusy;
      scanButton.textContent = scanBusy ? '扫描 ' + scanProgress : '扫描绑定';

      if (viewGroup !== '*' && viewGroup !== '' && !groups.some(group => group.id === viewGroup)) viewGroup = '*';
      renderWorldInfoFilters();
      renderGroupFilters(data);
      refreshTargetSelect(data);

      refreshGroupManagement(data);
      content?.syncScope();
      renderList(data);
      if (activeView === 'findreplace') content?.renderList();
    }

    function saveAndRender(data, message) {
      try {
        saveQuickGroups(data);
        statusMessage = message || '已保存。';
        render();
      } catch (error) {
        statusMessage = `保存失败：${error.message}`;
        render();
      }
    }

    function requestDeleteSelected() {
      if (activeView !== 'resources' || content?.busy) return;
      const chosen = entries.filter(entry => selected.has(entry.key));
      if (!chosen.length) {
        statusMessage = '请先勾选需要删除的资源。';
        render();
        return;
      }
      const blockedReason = quickDeleteDisabledReason(module, chosen);
      if (blockedReason) {
        statusMessage = blockedReason;
        render();
        return;
      }
      if (resolveTransferConfirm) settleTransferConfirm(false);
      const isGuiPreset = module === 'preset' || module === 'reasoning';
      const deletable = chosen.filter(entry => !(isGuiPreset &&
        (String(entry.value).toLocaleLowerCase() === 'gui' ||
         String(entry.label).toLocaleLowerCase() === 'gui')
      ) && !(module === 'backgrounds' && entry.active));
      const protectedCount = chosen.length - deletable.length;
      if (!deletable.length && module === 'backgrounds' && protectedCount) {
        statusMessage = '当前正在使用的背景图片受保护；请先切换到其他背景再删除。';
        render();
        return;
      }
      const names = deletable.slice(0, 5).map(entry => entry.label).join('、');
      const extra = deletable.length > 5 ? ` 等另外 ${deletable.length - 5} 项` : '';
      const warnings = {
        character: '通过酒馆原生角色删除接口处理；聊天记录会保留，当前会话由酒馆原生逻辑关闭或切换。',
        worldInfo: '将通过酒馆原生世界书删除接口处理，并同步清理额外世界书绑定记录。删除前请核对列表中的角色主绑定关系。',
        preset: '将通过酒馆原生预设管理器删除；若包含当前预设，酒馆会按原生逻辑切换，GUI 预设受原生保护。',
        reasoning: '将通过酒馆原生推理格式管理器删除；GUI 预设受原生保护。',
        persona: '将通过酒馆原生 User 身份删除命令处理；默认身份及聊天绑定信息由酒馆原生逻辑清理。',
        theme: '将通过酒馆原生 UI 主题删除接口处理；若删除当前主题，将按原生逻辑切换到剩余主题。',
        backgrounds: '只管理酒馆 backgrounds 目录中的背景图片；当前正在使用的背景会跳过。分组只保存在本机，不会加入快切。',
      };
      deleteMessage.textContent = `确认删除 ${deletable.length} 项资源？${names ? `（${names}${extra}）` : ''}${protectedCount ? `；另有 ${protectedCount} 项酒馆保留项将跳过` : ''}。 ${warnings[module] || '此操作不可撤销。'}`;
      deleteConfirmButton.textContent = `确认删除 ${deletable.length} 项`;
      deleteConfirm.hidden = false;
      deleteConfirmButton.disabled = false;
      deleteCancelButton.disabled = false;
    }

    async function deleteSelectedResources() {
      if (deleteBusy || scanBusy || activeView !== 'resources' || content?.busy) return;
      const selectedKeys = [...selected];
      const chosen = entries.filter(entry => selected.has(entry.key));
      const blockedReason = quickDeleteDisabledReason(module, chosen);
      if (!chosen.length || blockedReason) {
        statusMessage = blockedReason || '请先勾选需要删除的资源。';
        deleteConfirm.hidden = true;
        render();
        return;
      }

      deleteBusy = true;
      deleteConfirm.hidden = true;
      deleteConfirmButton.disabled = true;
      deleteCancelButton.disabled = true;
      const busyControls = [
        ...tabs.querySelectorAll('button'),
        ...operations.querySelectorAll('button'),
        ...groupEditor.querySelectorAll('button,input'),
        targetSelect, newGroupToggle, manageGroupsToggle, autoGroupButton,
        ...groupFilters.querySelectorAll('.tle-quick-filter-select input'),
      ];
      const busyDisabled = busyControls.map(control => control.disabled);
      busyControls.forEach(control => { control.disabled = true; });
      statusMessage = '正在通过酒馆原生接口删除资源…';
      render();

      const successfulKeys = new Set();
      let failed = 0;
      let skipped = 0;
      let reloadAfterThemeDelete = false;
      try {
        const freshEntries = await quickManagerCatalog(module, current.abort.signal);
        const freshChosen = freshEntries.filter(entry => selectedKeys.includes(entry.key));
        skipped += chosen.length - freshChosen.length;
        const freshDeletable = module === 'backgrounds' ? freshChosen.filter(entry => !entry.active) : freshChosen;
        skipped += freshChosen.length - freshDeletable.length;
        if (!freshDeletable.length) throw new Error(module === 'backgrounds'
          ? '所选背景图片均为当前使用中的背景，已安全跳过。'
          : '所选资源已变化或不存在，请刷新列表后重试。');
        const freshBlockedReason = quickDeleteDisabledReason(module, freshChosen);
        if (freshBlockedReason) throw new Error(freshBlockedReason);

        if (module === 'character') {
          const native = await quickImport('/script.js');
          if (typeof native.deleteCharacter !== 'function') {
            throw new Error('当前酒馆未提供可用的原生角色卡删除接口，未执行删除。');
          }
          const ok = await native.deleteCharacter(freshChosen.map(entry => entry.value), { deleteChats: false });
          if (!ok) {
            failed += freshChosen.length;
          } else {
            const remaining = await quickCatalog('character', false, state.abort.signal);
            const remainingKeys = new Set(remaining.map(entry => entry.key));
            for (const entry of freshChosen) if (!remainingKeys.has(entry.key)) successfulKeys.add(entry.key);
          }
        } else if (module === 'worldInfo') {
          const native = await quickImport('/scripts/world-info.js');
          if (typeof native.deleteWorldInfo !== 'function') {
            throw new Error('当前酒馆未提供可用的原生世界书删除接口，未执行删除。');
          }
          const context = HOST_WIN.SillyTavern?.getContext?.() || {};
          for (const entry of freshChosen) {
            try {
              const hasExtraLink = Array.isArray(native.world_info?.charLore) && native.world_info.charLore.some(record => Array.isArray(record?.extraBooks) && record.extraBooks.includes(entry.value));
              if (hasExtraLink && typeof context.saveSettingsDebounced !== 'function') {
                throw new Error('无法保存世界书额外绑定清理，已跳过该项删除。');
              }
              if (removeWorldInfoExtraLinks(native.world_info, entry.value)) context.saveSettingsDebounced();
              if (await native.deleteWorldInfo(entry.value)) successfulKeys.add(entry.key);
              else failed++;
            } catch { failed++; }
          }
        } else if (module === 'preset' || module === 'reasoning') {
          const context = HOST_WIN.SillyTavern?.getContext?.() || {};
          const apiId = module === 'preset' ? 'openai' : 'reasoning';
          const native = context.getPresetManager?.(apiId) ||
            (await quickImport('/scripts/preset-manager.js')).getPresetManager(apiId);
          if (typeof native?.deletePreset !== 'function') {
            throw new Error('当前酒馆未提供可用的原生预设删除接口，未执行删除。');
          }
          for (const entry of freshChosen) {
            if (String(entry.value).toLocaleLowerCase() === 'gui' ||
                String(entry.label).toLocaleLowerCase() === 'gui') {
              skipped++;
              continue;
            }
            try {
              if (await native.deletePreset(entry.label.trim())) successfulKeys.add(entry.key);
              else failed++;
            } catch { failed++; }
          }
        } else if (module === 'persona') {
          const context = HOST_WIN.SillyTavern?.getContext?.() || {};
          for (const entry of freshChosen) {
            try {
              const command = `/persona-delete persona=${JSON.stringify(String(entry.value))} silent=true`;
              const result = await executeTLESlashCommand(command, context);
              if (result?.isError) throw new Error(result.errorMessage || '酒馆原生身份删除命令执行失败。');
              if (result?.isAborted || result?.isQuietlyAborted) {
                throw new Error(result.abortReason || '身份删除命令已中止。');
              }
              successfulKeys.add(entry.key);
            } catch { failed++; }
          }
        } else if (module === 'backgrounds') {
          const resources = moduleKernel.getAPI('organizer.resources');
          if (typeof resources?.deleteBackgrounds !== 'function') {
            throw new Error('背景图片管理模块尚未加载，未执行删除。');
          }
          const result = await resources.deleteBackgrounds(freshDeletable, { signal: current.abort.signal });
          for (const key of result.successfulKeys || []) successfulKeys.add(key);
          failed += Number(result.failed || 0);
          skipped += Number(result.skipped || 0);
        } else if (module === 'theme') {
          const context = HOST_WIN.SillyTavern?.getContext?.() || {};
          if (typeof context.getRequestHeaders !== 'function') {
            throw new Error('当前酒馆未提供原生请求凭证，未执行主题删除。');
          }
          const hasThemeControl = withQuickThemeControl(select => Boolean(select));
          if (!hasThemeControl) throw new Error('当前酒馆主题控件不可用，未执行主题删除。');
          for (const entry of freshChosen) {
            const themeName = String(entry.value);
            try {
              const wasActive = getCurrentThemeInfo() === themeName;
              const response = await HOST_WIN.fetch('/api/themes/delete', {
                method: 'POST',
                headers: context.getRequestHeaders(),
                body: JSON.stringify({ name: themeName }),
                cache: 'no-cache',
              });
              if (!response.ok) {
                failed++;
                continue;
              }
              reloadAfterThemeDelete = true;
              withQuickThemeControl(select => {
                if (!select) return;
                const option = [...select.options].find(option => option.value === themeName);
                if (option) option.remove();
                if (wasActive) {
                  const fallback = [...select.options].find(option => Boolean(option.value));
                  if (fallback) {
                    select.value = fallback.value;
                    select.dispatchEvent(new HOST_WIN.Event('change', { bubbles: true }));
                  } else {
                    const powerUser = context.powerUserSettings || powerUserModule?.power_user;
                    if (powerUser) powerUser.theme = undefined;
                    if (typeof context.saveSettingsDebounced === 'function') context.saveSettingsDebounced();
                  }
                }
              });
              successfulKeys.add(entry.key);
            } catch { failed++; }
          }
        }
        const refreshed = await quickManagerCatalog(module, current.abort.signal);
        const refreshedKeys = new Set(refreshed.map(entry => entry.key));
        const removedKeys = [...successfulKeys].filter(key => !refreshedKeys.has(key));
        failed += successfulKeys.size - removedKeys.length;
        const data = readQuickGroups();
        const map = data.assignments[module] || Object.create(null);
        for (const key of removedKeys) delete map[key];
        data.assignments[module] = map;
        try { saveQuickGroups(data); }
        catch (error) { statusMessage = `资源已删除，但分组归属清理失败：${error.message}`; }
        entries = refreshed;
        selected.clear();
        for (const key of selectedKeys) if (refreshedKeys.has(key)) selected.add(key);
        if (!statusMessage.startsWith('资源已删除')) {
          statusMessage = `批量删除完成：成功 ${removedKeys.length} 项${failed ? `，失败或未确认 ${failed} 项` : ''}${skipped ? `，跳过 ${skipped} 项` : ''}。`;
        }
        if (reloadAfterThemeDelete) statusMessage += ' 酒馆将自动刷新以同步原生主题列表。';
      } catch (error) {
        statusMessage = `批量删除未完成：${error?.message || error}`;
        try { entries = await quickManagerCatalog(module, current.abort.signal); } catch {}
      } finally {
        deleteBusy = false;
        busyControls.forEach((control, index) => { control.disabled = busyDisabled[index]; });
        deleteConfirmButton.disabled = false;
        deleteCancelButton.disabled = false;
        if (quickPanel === current) render();
        if (reloadAfterThemeDelete) {
          HOST_WIN.setTimeout(() => HOST_WIN.location.reload(), 900);
        }
      }
    }

    function createGroup() {
      const name = newGroupName.value.trim();
      if (!name) { statusMessage = '请填写新分组名称。'; render(); return; }
      const data = readQuickGroups();
      const groups = currentGroups(data);
      if (groups.some(group => group.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        statusMessage = '当前分类中已有同名分组。';
        render();
        return;
      }
      const id = HOST_WIN.crypto?.randomUUID?.() || `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
      groups.push({ id, name, keyword: '' });
      viewGroup = id;
      targetGroup = id;
      editingGroupId = '';
      deletingGroupIds = [];
      createRow.hidden = true;
      newGroupName.value = '';
      newGroupToggle.setAttribute('aria-expanded', 'false');
      saveAndRender(data, `已创建「${name}」分组。`);
    }

    function beginRenameGroup() {
      if (!managingGroups) { statusMessage = '请先点击「管理分组」。'; render(); return; }
      const selectedForRename = currentGroups().filter(group => selectedGroups.has(group.id));
      if (selectedForRename.length !== 1) {
        statusMessage = selectedForRename.length
          ? '重命名一次只能选择一个自定义分组，请取消多余勾选。'
          : '请先勾选一个自定义分组，再点击铅笔图标。';
        render();
        return;
      }
      const group = selectedForRename[0];
      editingGroupId = group.id;
      deletingGroupIds = [];
      groupDeleteConfirm.hidden = true;
      renameInput.value = group.name;
      render();
      renameInput.focus({ preventScroll: true });
      renameInput.select();
    }

    function cancelRenameGroup() {
      editingGroupId = '';
      renameEditor.hidden = true;
      render();
    }

    function renameGroup() {
      const data = readQuickGroups();
      const groups = currentGroups(data);
      const group = groups.find(item => item.id === editingGroupId && selectedGroups.has(item.id));
      const name = renameInput.value.trim();
      if (!group) { statusMessage = '「全部项目」和「未分组」是系统目录，不可重命名。'; render(); return; }
      if (!name) { statusMessage = '分组名称不能为空。'; render(); return; }
      if (groups.some(item => item.id !== group.id && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        statusMessage = '当前分类中已有同名分组。';
        render();
        return;
      }
      group.name = name;
      editingGroupId = '';
      saveAndRender(data, '分组名称已更新。');
    }

    function beginDeleteGroups() {
      if (!managingGroups) { statusMessage = '请先点击「管理分组」。'; render(); return; }
      const groups = currentGroups().filter(group => selectedGroups.has(group.id));
      if (!groups.length) { statusMessage = '请先勾选需要删除的自定义分组。'; render(); return; }
      deletingGroupIds = groups.map(group => group.id);
      editingGroupId = '';
      renameEditor.hidden = true;
      render();
    }

    function cancelDeleteGroups() {
      deletingGroupIds = [];
      groupDeleteConfirm.hidden = true;
      render();
    }

    function deleteGroups() {
      if (!managingGroups) { statusMessage = '请先点击「管理分组」。'; render(); return; }
      const data = readQuickGroups();
      const groups = currentGroups(data);
      const removing = groups.filter(group => deletingGroupIds.includes(group.id) && selectedGroups.has(group.id));
      if (!removing.length) {
        statusMessage = '没有勾选可删除的自定义分组。';
        deletingGroupIds = [];
        render();
        return;
      }
      const removedIds = new Set(removing.map(group => group.id));
      const names = removing.slice(0, 5).map(group => group.name).join('、');
      const extra = removing.length > 5 ? ` 等另外 ${removing.length - 5} 个分组` : '';
      const map = data.assignments[module] || Object.create(null);
      let movedCount = 0;
      for (const key of Object.keys(map)) {
        if (removedIds.has(map[key])) {
          delete map[key];
          movedCount++;
        }
      }
      data.assignments[module] = map;
      for (const group of removing) groups.splice(groups.indexOf(group), 1);
      if (removedIds.has(targetGroup)) targetGroup = '';
      if (removedIds.has(viewGroup)) viewGroup = '*';
      selectedGroups.clear();
      editingGroupId = '';
      deletingGroupIds = [];
      renameEditor.hidden = true;
      groupDeleteConfirm.hidden = true;
      saveAndRender(data, `已删除 ${removing.length} 个自定义分组（${names}${extra}）；资源没有删除，${movedCount} 项已移回「未分组」。`);
    }

    function assignSelected() {
      if (!targetGroup) { statusMessage = '请先选择目标分组。'; render(); return; }
      if (!selected.size) { statusMessage = '请先勾选需要归组的项目。'; render(); return; }
      const data = readQuickGroups();
      const map = data.assignments[module] || Object.create(null);
      let moved = 0;
      for (const key of selected) {
        if (map[key] !== targetGroup) { map[key] = targetGroup; moved++; }
      }
      data.assignments[module] = map;
      selected.clear();
      viewGroup = targetGroup;
      search.value = '';
      saveAndRender(data, `已将 ${moved} 项归入「${currentGroups(data).find(group => group.id === targetGroup)?.name || '目标分组'}」。`);
    }

    function ungroupSelected() {
      if (!selected.size) { statusMessage = '请先勾选需要移出分组的项目。'; render(); return; }
      const data = readQuickGroups();
      const map = data.assignments[module] || Object.create(null);
      let moved = 0;
      for (const key of selected) {
        if (map[key]) { delete map[key]; moved++; }
      }
      data.assignments[module] = map;
      selected.clear();
      viewGroup = '';
      search.value = '';
      saveAndRender(data, `已将 ${moved} 项移回未分组。`);
    }

    function inferQuickGroupPrefix(label) {
      const text = String(label || '').trim();
      if (!text) return '';

      // Bracketed creator/provider tags are strong, unambiguous prefixes:
      // [ako] Preset v1, 【秦素】主题 A, etc.
      const bracketPatterns = [
        /^\[([^\]]{1,32})\]\s*/u,
        /^【([^】]{1,32})】\s*/u,
        /^（([^）]{1,32})）\s*/u,
        /^\(([^)]{1,32})\)\s*/u,
        /^《([^》]{1,32})》\s*/u,
        /^「([^」]{1,32})」\s*/u,
        /^『([^』]{1,32})』\s*/u,
      ];
      for (const pattern of bracketPatterns) {
        const match = text.match(pattern);
        const prefix = match?.[1]?.trim();
        if (prefix) return prefix;
      }

      // Otherwise use the leading name segment before a common separator.
      // Examples: 秦素-主题, Gemini-v3, Gemini 2.5, LiK_主题.
      const match = text.match(/^(.{2,28}?)(?=[\s\-‐‑‒–—_＿|｜:：/／·•])/u);
      const prefix = match?.[1]?.trim() || '';
      if (Array.from(prefix).length < 2 || /^\d+$/u.test(prefix)) return '';
      return prefix;
    }

    function autoGroupByPrefix() {
      const data = readQuickGroups();
      const groups = currentGroups(data);
      const map = data.assignments[module] || Object.create(null);
      let keywordMoved = 0;

      // Imported Theme Manager keyword rules are retained and applied first.
      // Existing assignments are never overwritten; unmatched new entries can
      // therefore be organized without disturbing the user's manual grouping.
      for (const group of groups) {
        const keyword = String(group.keyword || '').trim().toLocaleLowerCase();
        if (!keyword) continue;
        for (const entry of entries) {
          if (quickAssignment(data, module, entry.key)) continue;
          if (String(entry.label || '').toLocaleLowerCase().includes(keyword)) {
            map[entry.key] = group.id;
            keywordMoved++;
          }
        }
      }
      data.assignments[module] = map;

      const buckets = new Map();
      for (const entry of entries) {
        const prefix = inferQuickGroupPrefix(entry.label);
        if (!prefix) continue;
        const normalized = prefix.toLocaleLowerCase();
        if (!buckets.has(normalized)) buckets.set(normalized, { name: prefix, entries: [] });
        buckets.get(normalized).entries.push(entry);
      }

      const candidates = [...buckets.values()]
        .filter(bucket => bucket.entries.length >= 2)
        .sort((a, b) => b.entries.length - a.entries.length);

      if (!candidates.length && !keywordMoved) {
        statusMessage = '没有发现可应用的分组关键词，也没有至少两个项目共享的名称开头。';
        render();
        return;
      }

      let created = 0;
      let moved = 0;
      let preserved = 0;
      let skipped = 0;

      for (const bucket of candidates) {
        let group = groups.find(item =>
          item.name.toLocaleLowerCase() === bucket.name.toLocaleLowerCase()
        );
        const ungrouped = bucket.entries.filter(entry =>
          !quickAssignment(data, module, entry.key)
        );

        // Do not create one-item groups, and never overwrite a user's
        // existing manual assignment. Existing same-name groups are reused.
        if (!group && ungrouped.length < 2) {
          skipped += bucket.entries.length;
          continue;
        }

        if (!group) {
          const id = HOST_WIN.crypto?.randomUUID?.() ||
            `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
          group = { id, name: bucket.name, keyword: '', icon: '', collapsed: false };
          groups.push(group);
          created++;
        }

        for (const entry of bucket.entries) {
          const assigned = quickAssignment(data, module, entry.key);
          if (assigned === group.id) {
            preserved++;
            continue;
          }
          if (assigned) {
            preserved++;
            continue;
          }
          map[entry.key] = group.id;
          moved++;
        }
      }

      data.assignments[module] = map;
      selected.clear();
      viewGroup = '*';
      search.value = '';

      if (!created && !moved && !keywordMoved) {
        statusMessage = `识别到 ${candidates.length} 组共同开头，但没有可自动归组的未分组项目；已有分组归属保持不变。`;
      } else {
        statusMessage = `自动分组完成：关键词规则归入 ${keywordMoved} 项；识别 ${candidates.length} 组共同开头，创建 ${created} 个分组，按前缀归入 ${moved} 项；保留 ${preserved + skipped} 项已有归属或不足以成组的项目。`;
      }
      saveAndRender(data, statusMessage);
    }

    async function load() {
      const token = ++loading;
      statusMessage = '正在读取当前分类…';
      status.textContent = statusMessage;
      try {
        // Only read the active category's existing catalog; never open or mutate
        // native resource panels just to manage grouping metadata.
        const next = await quickManagerCatalog(module, current.abort.signal);
        if (quickPanel !== current || token !== loading) return;
        entries = next;
        content?.contextChanged();
        statusMessage = '';
        render();
        if (!entries.length) statusMessage = '列表尚未加载；可先打开该分类的原生面板，再回来刷新。';
        if (!entries.length) render();
      } catch (error) {
        if (quickPanel === current) {
          statusMessage = `读取失败：${error.message}`;
          render();
        }
      }
    }

    async function scanWorldInfoBindings() {
      if (scanBusy || deleteBusy || module !== 'worldInfo') return;
      const context = HOST_WIN.SillyTavern?.getContext?.() || {};
      const characters = Array.isArray(context.characters) ? context.characters : [];
      const pending = characters
        .map((character, index) => ({ character, index }))
        .filter(item => item.character?.shallow === true);
      if (!pending.length) {
        statusMessage = '没有尚未加载的角色卡需要扫描。';
        await load();
        render();
        return;
      }
      if (typeof context.unshallowCharacter !== 'function') {
        statusMessage = '当前酒馆未提供角色卡懒加载读取接口，无法完整扫描。';
        render();
        return;
      }

      scanBusy = true;
      const controls = [
        ...tabs.querySelectorAll('button'),
        ...operations.querySelectorAll('button'),
        ...groupEditor.querySelectorAll('button,input'),
        targetSelect, newGroupToggle, manageGroupsToggle, autoGroupButton,
        ...groupFilters.querySelectorAll('.tle-quick-filter-select input'),
      ].filter(Boolean);
      const disabledBefore = controls.map(control => control.disabled);
      controls.forEach(control => { control.disabled = true; });
      let loaded = 0;
      let failed = 0;
      try {
        for (let index = 0; index < pending.length; index++) {
          if (quickPanel !== current || current.abort.signal.aborted) break;
          scanProgress = (index + 1) + '/' + pending.length;
          scanButton.textContent = '扫描 ' + scanProgress;
          status.textContent = '正在读取角色卡元数据 ' + scanProgress + '…';
          try {
            await context.unshallowCharacter(pending[index].index);
            loaded++;
          } catch {
            failed++;
          }
        }
        if (quickPanel !== current || current.abort.signal.aborted) return;
        await load();
        const remaining = worldInfoCatalogMeta.unloadedCount || 0;
        statusMessage = remaining
          ? '扫描结束：已读取 ' + loaded + ' 张，仍有 ' + remaining + ' 张未加载。'
          : '已读取 ' + loaded + ' 张角色卡，主要世界书绑定已重新核对。';
        if (failed) statusMessage += ' 读取失败 ' + failed + ' 张。';
        render();
      } catch (error) {
        statusMessage = '扫描失败：' + (error?.message || error);
        render();
      } finally {
        scanBusy = false;
        scanProgress = '';
        controls.forEach((control, index) => { control.disabled = disabledBefore[index]; });
        if (quickPanel === current) render();
      }
    }

    function settleTransferConfirm(confirmed) {
      const resolve = resolveTransferConfirm;
      resolveTransferConfirm = null;
      transferConfirm.hidden = true;
      resolve?.(confirmed);
    }

    function confirmGroupTransfer(message, okButton) {
      if (resolveTransferConfirm) settleTransferConfirm(false);
      deleteConfirm.hidden = true;
      transferMessage.textContent = message;
      transferConfirmButton.textContent = okButton;
      transferConfirm.hidden = false;
      return new Promise(resolve => { resolveTransferConfirm = resolve; });
    }

    current.abort.signal.addEventListener(
      'abort',
      () => settleTransferConfirm(false),
      { once: true }
    );

    function countAssignments(map) {
      return Object.keys(map || {}).length;
    }

    async function applyThemeManagerGroupImport(converted, statusText) {
      const data = readQuickGroups();
      data.groupsByModule.theme = converted.groups;
      data.assignments.theme = converted.assignments;
      saveQuickGroups(data);
      module = 'theme';
      targetGroup = '';
      viewGroup = '*';
      selected.clear();
      search.value = '';
      await load();
      if (quickPanel === current) {
        statusMessage = statusText;
        render();
      }
    }

    async function importThemeManagerGroups() {
      try {
        const converted = convertThemeManagerGroups(readThemeManagerLocalGroups());
        const assignmentCount = countAssignments(converted.assignments);
        if (!converted.groups.length) {
          throw new Error('本机主题管理分组为空，没有可导入的分组。');
        }
        const present = new Set(quickThemeItems().map(entry => entry.key));
        const missing = Object.keys(converted.assignments).filter(key => !present.has(key)).length;
        const current = readQuickGroups();
        const message = [
          `检测到 ${converted.groups.length} 个分组、${assignmentCount} 条主题归属。`,
          `将替换 TLE「当前 UI 主题」分类现有的 ${current.groupsByModule.theme?.length || 0} 个分组及其归属；其他整理分类不会改变。`,
          missing
            ? `${missing} 个主题目前未安装或未出现在主题列表中；它们的归属仍会保留，日后出现同名主题即可生效。`
            : '所有主题归属均能在当前主题列表中找到。'
        ].join('\\n');
        if (!await confirmGroupTransfer(message, '导入 UI 主题分组')) return;
        await applyThemeManagerGroupImport(
          converted,
          `已导入 ${converted.groups.length} 个 UI 主题分组、${assignmentCount} 条主题归属。`
        );
      } catch (error) {
        statusMessage = `读取失败：${error.message}`;
        render();
      }
    }

    function exportQuickGroupBackup() {
      try {
        const data = readQuickGroups();
        const backup = {
          app: 'Tavern Layout Engine',
          type: 'quick-group-backup',
          schema: 2,
          exportedAt: new Date().toISOString(),
          groupsByModule: data.groupsByModule,
          assignments: data.assignments
        };
        const blob = new HOST_WIN.Blob([JSON.stringify(backup, null, 2)], {
          type: 'application/json'
        });
        const url = HOST_WIN.URL.createObjectURL(blob);
        const anchor = HOST_DOC.createElement('a');
        anchor.href = url;
        anchor.download = `TLE-整理侠分组备份-${new Date().toISOString().slice(0, 10)}.json`;
        HOST_DOC.body.append(anchor);
        anchor.click();
        anchor.remove();
        HOST_WIN.setTimeout(() => HOST_WIN.URL.revokeObjectURL(url), 1000);
        statusMessage = '已导出全部分类的分组方案。';
        render();
      } catch (error) {
        statusMessage = `导出失败：${error.message}`;
        render();
      }
    }

    async function importQuickGroupFile(file) {
      try {
        const raw = JSON.parse(await file.text());

        if (raw?.type === 'script' && /美化主题管理/.test(raw?.name || '')) {
          throw new Error('你选择的是脚本本体，不包含浏览器里的实际分组数据。若脚本已安装，请点「读取主题管理分组」；跨设备迁移则先在原脚本中导出分组备份。');
        }

        if (raw?.schema === 2 && raw.groupsByModule && raw.assignments) {
          const incoming = normalizeTLEGroupBackup(raw);
          const groupCount = Object.values(incoming.groupsByModule).reduce((sum, groups) => sum + groups.length, 0);
          const assignmentCount = Object.values(incoming.assignments).reduce((sum, map) => sum + countAssignments(map), 0);
          const current = readQuickGroups();
          const currentCount = Object.values(current.groupsByModule).reduce((sum, groups) => sum + groups.length, 0);
          const message = [
            `备份包含 ${groupCount} 个分组、${assignmentCount} 条项目归属，覆盖范围为全部整理分类。`,
            `导入将替换 TLE 当前全部整理分类的 ${currentCount} 个分组及归属；未包含在备份中的分类将清空。`,
            '建议先导出当前方案作为备份。'
          ].join('\\n');
          if (!await confirmGroupTransfer(message, '替换全部分组')) return;
          saveQuickGroups(incoming);
          statusMessage = `已恢复全部分类：${groupCount} 个分组、${assignmentCount} 条项目归属。`;
          render();
          return;
        }

        if (raw?.version === 2 && Array.isArray(raw.groups) && raw.map &&
            typeof raw.map === 'object' && !Array.isArray(raw.map)) {
          const converted = convertThemeManagerGroups(raw);
          if (!converted.groups.length) throw new Error('备份中没有可导入的主题分组。');
          const assignmentCount = countAssignments(converted.assignments);
          const present = new Set(quickThemeItems().map(entry => entry.key));
          const missing = Object.keys(converted.assignments).filter(key => !present.has(key)).length;
          const current = readQuickGroups();
          const message = [
            `备份包含 ${converted.groups.length} 个主题分组、${assignmentCount} 条主题归属。`,
            `导入只替换 TLE「当前 UI 主题」分类现有的 ${current.groupsByModule.theme?.length || 0} 个分组；其他整理分类不会改变。`,
            missing
              ? `${missing} 个主题当前未安装或不可见，归属会保留，之后可自动匹配同名主题。`
              : '所有主题归属均能在当前主题列表中找到。'
          ].join('\\n');
          if (!await confirmGroupTransfer(message, '导入 UI 主题分组')) return;
          await applyThemeManagerGroupImport(
            converted,
            `已导入 ${converted.groups.length} 个 UI 主题分组、${assignmentCount} 条主题归属。`
          );
          return;
        }

        throw new Error('无法识别文件格式。请选择美化主题管理 v2 分组备份，或 TLE 整理侠分组备份。');
      } catch (error) {
        statusMessage = `导入失败：${error.message}`;
        render();
      }
    }

    backupFile.addEventListener('change', async () => {
      const file = backupFile.files?.[0];
      backupFile.value = '';
      if (file) await importQuickGroupFile(file);
    });

    targetSelect.addEventListener('change', () => {
      targetGroup = targetSelect.value;
      render();
    });
    renameInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        renameGroup();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        cancelRenameGroup();
      }
    });
    newGroupName.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        createGroup();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        createRow.hidden = true;
        newGroupName.value = '';
        newGroupToggle.setAttribute('aria-expanded', 'false');
      }
    });
    current.onSearchInput = () => {
      if (quickPanel !== current) return;
      list.scrollTop = 0;
      if (content?.scope === 'filtered') content.contextChanged();
      else render();
    };

    const organizerContentAPI = moduleKernel.getAPI('organizer.content');
    if (organizerContentAPI?.create) {
      content = organizerContentAPI.create({
      window: HOST_WIN, signal: current.abort.signal, search: contentSearch, searchWrap: contentSearchWrap,
      node: quickNode, button: quickButton, list: contentList, status: contentStatus,
      context: () => HOST_WIN.SillyTavern?.getContext?.() || {},
      scopeState: () => ({ module, entries, filtered: getVisibleEntries(), selected }),
      render,
      lock(locked) {
        for (const el of body.querySelectorAll('button,input,select,textarea')) {
          if (content.controls.contains(el) || content.searchRow.contains(el)) continue;
          if (locked) {
            if (el.dataset.contentLockDisabled === undefined) el.dataset.contentLockDisabled = String(el.disabled);
            el.disabled = true;
          } else if (el.dataset.contentLockDisabled !== undefined) {
            el.disabled = el.dataset.contentLockDisabled === 'true';
            delete el.dataset.contentLockDisabled;
          }
        }
        list.inert = locked;
        contentList.inert = locked;
      },
      resourceRow(entry, selection) {
        const { row, checkbox, copy, title } = quickResourceItemFrame(entry, 'summary');
        checkbox.type = 'checkbox';
        checkbox.checked = selection.checked; checkbox.indeterminate = selection.indeterminate;
        checkbox.setAttribute('aria-label', '选择 ' + entry.label + ' 的全部匹配');
        checkbox.addEventListener('click', event => event.stopPropagation());
        checkbox.addEventListener('change', () => selection.onSelect(checkbox.checked));
        row.append(checkbox);
        if (entry.avatarKind) row.append(quickAvatarNode(entry));
        copy.append(title, quickNode('small', 'tle-quick-item-detail', selection.detail));
        row.append(copy); return row;
      },
      saveResume(message) {
        try { HOST_WIN.sessionStorage.setItem(resumeKey, JSON.stringify({ at: Date.now(), module, viewGroup, targetGroup, worldInfoFilter, nameQuery: search.value, message })); } catch {}
      },
      reloading: () => contentReloading,
      reload() { contentReloading = true; HOST_WIN.setTimeout(() => HOST_WIN.location.reload(), 1800); },
      async download(blob, name, host) {
        if (host === 'tt') {
          const native = await quickImport('/scripts/utils.js');
          const result = await native.download(blob, name, 'application/zip', { throwOnFailure: true });
          if (!result?.delivered) throw Error('备份保存未完成。');
        } else {
          const url = HOST_WIN.URL.createObjectURL(blob), a = HOST_DOC.createElement('a');
          a.href = url; a.download = name; HOST_DOC.body.append(a); a.click(); a.remove();
          HOST_WIN.setTimeout(() => HOST_WIN.URL.revokeObjectURL(url), 1000);
        }
      },
      });
    } else {
      findReplaceTab.disabled = true;
      contentStatus.textContent = '内容查找模块未能加载；资源整理功能仍可使用。';
      content = {
        scope: 'all',
        writing: false,
        searchRow: quickNode('div'),
        controls: quickNode('div'),
        contextChanged() {},
        renderList() {},
        async activate() { throw new Error('Organizer Content module is unavailable.'); },
        async run(action) { try { await action(); } catch (error) { contentStatus.textContent = error?.message || String(error); } },
      };
    }
    current.content = content;
    HOST_WIN.addEventListener('beforeunload', event => { if (content.writing) { event.preventDefault(); event.returnValue = ''; } }, { signal: current.abort.signal });
    if (resume) search.value = resume.nameQuery || '';

    function switchOrganizerView(view) {
      if (quickPanel !== current) return;
      activeView = view === 'findreplace' ? 'findreplace' : view === 'chats' ? 'chats' : 'resources';
      resourcePage.hidden = activeView !== 'resources';
      chatFilesPage.hidden = activeView !== 'chats';
      findReplacePage.hidden = activeView !== 'findreplace';
      resourceTab.setAttribute('aria-pressed', String(activeView === 'resources'));
      chatFilesTab.setAttribute('aria-pressed', String(activeView === 'chats'));
      findReplaceTab.setAttribute('aria-pressed', String(activeView === 'findreplace'));
      headingTools.hidden = activeView !== 'resources';
      if (activeView === 'findreplace') {
        content.renderList();
        void content.run(() => content.activate());
      } else if (activeView === 'chats') {
        void chatFilesController?.load?.();
      } else {
        render();
      }
    }

    categoryPane.append(categoryHeading, categoryRow);
    groupPane.append(groupHeader, groupActions, groupEditor, groupFilters);
    resourcePane.append(
      resourceHeader, resourceSearchRow, worldFilterBar, toolbar, transferConfirm, deleteConfirm,
      operations, list, status
    );
    workspace.append(categoryPane, groupPane, resourcePane);
    resourcePage.append(workspace);
    findReplacePage.append(content.searchRow, content.controls, contentList, contentStatus);
    body.append(resourcePage, chatFilesPage, findReplacePage);
    refreshQuickHorizontalIndicators();
    void load().then(() => { if (resume?.message) { statusMessage = resume.message; render(); } });
    // Resource-name filtering and content search use separate inputs on separate tabs.
  }
  const FOLD_STORAGE_KEY = 'tle.optionalFolds.v2';
  const FOLD_LABELS = {
    'user-theme-toggles': '界面行为设置',
    'user-character': '角色处理',
    'user-misc': '杂项',
    'user-chat': '聊天/消息处理',
    'preset-model-settings': '模型与请求选项',
  };
  function readFoldConfig() {
    try {
      const saved = JSON.parse(HOST_WIN.localStorage.getItem(FOLD_STORAGE_KEY) || '{}');
      return {
        enabled: saved.enabled === true,
        options: Object.fromEntries(Object.keys(FOLD_LABELS).map(key => [key, saved.options?.[key] === true])),
      };
    } catch {
      return { enabled: false, options: Object.fromEntries(Object.keys(FOLD_LABELS).map(key => [key, false])) };
    }
  }
  const foldConfig = readFoldConfig();
  const foldRecords = new Map();
  function saveFoldConfig() {
    try { HOST_WIN.localStorage.setItem(FOLD_STORAGE_KEY, JSON.stringify(foldConfig)); } catch {}
  }
  function syncFoldSettingsUI() {
    const panel = state.panel;
    if (!panel) return;
    const master = panel.querySelector('[data-tle-fold-master]');
    if (master) master.checked = foldConfig.enabled;
    panel.querySelectorAll('[data-tle-fold-option]').forEach(input => {
      const key = input.dataset.tleFoldOption;
      input.checked = foldConfig.options[key] === true;
      input.disabled = !foldConfig.enabled;
    });
  }
  function foldTarget(key) {
    const doc = HOST_DOC;
    const selectors = {
      'user-theme-toggles': '#UI-Theme-Block [name=\"themeToggles\"]',
      'user-character': '[name=\"CharacterHandlingToggles\"]',
      'user-misc': '[name=\"MiscellaneousToggles\"]',
      'user-chat': '[name=\"ChatMessageHandlingToggles\"]',
    };
    return doc.querySelector(selectors[key]) || null;
  }
  function makeNativeFold(key, target) {
    if (!target?.parentElement || target.closest('[data-tle-fold-wrapper]')) return;
    if (target.classList.contains('inline-drawer')) return;

    const previousHeading = target.previousElementSibling?.matches('h4')
      ? target.previousElementSibling : null;
    const headingText = previousHeading?.innerText?.trim() || FOLD_LABELS[key];
    const wrapper = HOST_DOC.createElement('div');
    wrapper.className = 'inline-drawer wide100p flexFlowColumn';
    wrapper.dataset.tleFoldWrapper = key;
    const header = HOST_DOC.createElement('div');
    header.className = 'inline-drawer-toggle inline-drawer-header interactable';
    header.tabIndex = 0;
    header.setAttribute('role', 'button');
    header.setAttribute('aria-expanded', 'false');
    const title = HOST_DOC.createElement('b');
    title.textContent = headingText;
    const icon = HOST_DOC.createElement('div');
    icon.className = 'fa-solid fa-circle-chevron-down inline-drawer-icon down interactable';
    icon.setAttribute('aria-hidden', 'true');
    header.append(title, icon);
    const content = HOST_DOC.createElement('div');
    content.className = 'inline-drawer-content';

    const parent = target.parentElement;
    parent.insertBefore(wrapper, previousHeading || target);
    wrapper.append(header, content);
    if (previousHeading) previousHeading.remove();
    content.appendChild(target);
    foldRecords.set(key, { wrapper, target, parent, previousHeading, headingText });
  }
  // Both hosts keep these controls beside the native name/postfix drawers.
  // #SystemPromptColumn belongs to Advanced Formatting; the prompt manager is
  // the prompt list. Neither is the parameter region below Continue Postfix.
  const PRESET_OPTION_IDS = [
    'continue_prefill', 'squash_system_messages', 'use_sysprompt', 'claude_fast_mode',
    'openai_enable_web_search', 'openai_function_calling', 'tool_reasoning_mode',
    'openai_media_inlining', 'openai_request_images', 'openai_show_thoughts',
    'openai_reasoning_effort', 'openai_verbosity',
  ];
  const PRESET_OPTION_SELECTOR = PRESET_OPTION_IDS.map(id => '#' + id).join(',');

  function presetOptionBlocks() {
    const root = HOST_DOC.querySelector('#left-nav-panel #openai_settings');
    if (!root) return [];
    const blocks = new Set();
    for (const control of root.querySelectorAll(PRESET_OPTION_SELECTOR)) {
      // TT identifies the whole parameter (including its description) explicitly.
      // ST uses range-block, except the effort/verbosity select rows.
      // Prefer the semantic outer block over nested flex rows (notably
      // Interleaved Thinking, whose help text is outside its select row).
      const block = control.closest('.tt-gp-block') || control.closest('.range-block') ||
        control.closest('.flexFlowColumn');
      if (!block || block === root || !root.contains(block)) continue;
      // Never accidentally hide a whole settings ancestor after a DOM change.
      if (block.querySelector('#continue_postfix, #names_behavior, #completion_prompt_manager')) continue;
      blocks.add(block);
    }
    return [...blocks];
  }

  function syncPresetOptionsFold(key) {
    const blocks = presetOptionBlocks();
    let record = foldRecords.get(key);
    if (!blocks.length) {
      removeNativeFold(key);
      return;
    }
    if (!record) {
      const header = HOST_DOC.createElement('div');
      header.className = 'inline-drawer-toggle inline-drawer-header interactable';
      header.setAttribute('role', 'button');
      header.tabIndex = 0;
      header.dataset.tlePresetFoldHeader = key;
      const title = HOST_DOC.createElement('b');
      title.textContent = FOLD_LABELS[key];
      const icon = HOST_DOC.createElement('div');
      icon.setAttribute('aria-hidden', 'true');
      header.append(title, icon);
      record = { presetOptions: true, header, icon, blocks: new Set(), expanded: false };
      foldRecords.set(key, record);
      // Preserve the native theme hooks; own only this in-place fold's events.
      header.addEventListener('click', event => {
        event.stopImmediatePropagation();
        record.expanded = !record.expanded;
        syncPresetOptionsFold(key);
      }, { capture: true, signal: state.abort.signal });
      header.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) header.click();
      }, { signal: state.abort.signal });
    }
    const nextBlocks = new Set(blocks);
    for (const block of record.blocks) {
      if (!nextBlocks.has(block)) block.removeAttribute('data-tle-preset-folded');
    }
    record.blocks = nextBlocks;
    // Reattach on lazy mount/replacement and follow TT's current parameter order.
    const first = blocks[0];
    if (record.header.nextElementSibling !== first) first.before(record.header);
    record.header.setAttribute('aria-expanded', String(record.expanded));
    record.header.title = record.expanded ? '收起模型与请求选项，防止误触' : '展开模型与请求选项';
    record.icon.className = 'fa-solid inline-drawer-icon interactable ' + (record.expanded ? 'fa-circle-chevron-up up' : 'fa-circle-chevron-down down');
    for (const block of blocks) {
      // Only our own attribute changes. Native hidden/style/class and all values
      // remain intact, including TT inactive parameters and data-source filters.
      block.toggleAttribute('data-tle-preset-folded', !record.expanded);
    }
  }

  function removeNativeFold(key) {
    const record = foldRecords.get(key);
    if (!record) return;
    if (record.presetOptions) {
      for (const block of record.blocks) block.removeAttribute('data-tle-preset-folded');
      record.header.remove();
      foldRecords.delete(key);
      return;
    }
    const { wrapper, target, previousHeading } = record;
    if (wrapper.parentNode && wrapper.contains(target)) {
      wrapper.before(target);
      if (previousHeading) target.before(previousHeading);
      wrapper.remove();
    }
    foldRecords.delete(key);
  }
  function applyOptionalFolds() {
    if (state.destroyed) return;
    for (const key of Object.keys(FOLD_LABELS)) {
      const shouldFold = foldConfig.enabled && foldConfig.options[key];
      if (!shouldFold) {
        removeNativeFold(key);
        continue;
      }
      if (key === 'preset-model-settings') {
        syncPresetOptionsFold(key);
        continue;
      }
      if (foldRecords.has(key)) continue;

      const target = foldTarget(key);
      if (target) makeNativeFold(key, target);
    }
  }
  function setFoldConfig(enabled, key, value) {
    if (typeof key === 'string' && key in foldConfig.options) foldConfig.options[key] = Boolean(value);
    if (typeof enabled === 'boolean') foldConfig.enabled = enabled;
    saveFoldConfig();
    syncFoldSettingsUI();
    applyOptionalFolds();
  }

  function compatibilitySectionMarkup() {
    return `
      <section class="tle-section" id="${ID.compatibilitySection}">
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header interactable" tabindex="0" role="button" aria-expanded="false">
            <b>兼容性修复</b>
            <div class="fa-solid fa-circle-chevron-down inline-drawer-icon down interactable" aria-hidden="true"></div>
          </div>
          <div class="inline-drawer-content">
            <p class="tle-muted">仅在遇到主题修改 TLE / 酒馆原生层级、面板透明或侧边栏文字看不清时启用。默认全部关闭，正常主题不会受到这些修复规则影响。</p>
            <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:10px;">
              <input type="checkbox" data-tle-setting="compat-layer-repair">
              <span>恢复酒馆 / TLE 标准层级</span>
            </label>
            <p class="tle-muted">强制恢复：#left-nav-panel / .fillRight = 3000；#top-bar / #top-settings-holder = 3005；TLE 引擎面板 = 3006；普通 .drawer-content.openDrawer / .popup = auto；补全管理器 = 3010。</p>
            <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:12px;">
              <input type="checkbox" data-tle-setting="compat-nav-repair">
              <span>修复侧边导航按钮宽度与图标可见性</span>
            </label>
            <p class="tle-muted">默认关闭，仅用于图标被主题隐藏、拉宽或点击区域错位的情况。正常主题不要开启：此修复会强制调整按钮与图标尺寸，可能造成图文错位。关闭后不干预主题原有透明度。</p>
            <div class="tle-info-width-setting" data-tle-compat-nav-opacity hidden>
              <label for="tle-nav-icon-opacity">恢复导航图标透明度</label>
              <output data-tle-nav-icon-opacity-value>${Math.round(navIconOpacity * 100)}%</output>
              <input id="tle-nav-icon-opacity" type="range" min="0.4" max="1" step="0.05" value="${navIconOpacity}" aria-label="导航图标兼容修复透明度">
              <small>仅在本项兼容修复开启后生效。默认 70%，可调 40%–100%，实时预览；不会改变主题贴图。</small>
            </div>
            <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:12px;">
              <input type="checkbox" data-tle-setting="compat-structure-repair">
              <span>修复聊天区 / 底栏绝对定位冲突</span>
            </label>
            <p class="tle-muted">仅在主题将 #chat 或 #form_sheld 设为 absolute / fixed，导致聊天区脱离 Flex 布局或底栏跑位时启用。恢复两个核心容器的正常布局流；不扫描主题 CSS，不修改消息内部定位、背景、毛玻璃、Mask 或渐隐效果。默认关闭，不写入长期设置；切换 UI 主题时自动关闭。</p>
            <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:12px;">
              <input type="checkbox" data-tle-setting="compat-panel-bg">
              <span>修复 TLE 面板透明背景</span>
            </label>
            <p class="tle-muted">只处理 TLE 自己的侧边导航和引擎面板。开启后才会覆盖背景色，不影响正常主题的原有配色。</p>
            <div class="tle-info-width-setting" style="margin-top:10px;">
              <label for="tle-compat-panel-bg-mode">背景颜色来源</label>
              <select class="tle-section-select" id="tle-compat-panel-bg-mode" data-tle-setting="compat-panel-bg-mode">
                <option value="smart">SmartThemeBlurTintColor（实色）</option>
                <option value="custom">自定义颜色</option>
              </select>
            </div>
            <div data-tle-compat-custom-color hidden style="margin-top:10px;">
              <label for="tle-compat-panel-bg-color">自定义面板颜色</label>
              <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
                <input id="tle-compat-panel-bg-color" type="color" data-tle-setting="compat-panel-bg-color" value="${compatibilityPanelBackgroundColor}" aria-label="自定义面板颜色">
                <input type="text" class="text_pole" data-tle-setting="compat-panel-bg-hex" value="${compatibilityPanelBackgroundColor}" maxlength="7" inputmode="text" spellcheck="false" aria-label="自定义面板颜色 HEX">
              </div>
              <small class="tle-muted">支持 #RRGGBB。颜色只在“修复 TLE 面板透明背景”开启且来源选择“自定义颜色”时生效。</small>
            </div>
            <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:12px;">
              <input type="checkbox" data-tle-setting="compat-nav-text">
              <span>自定义侧边栏文字颜色</span>
            </label>
            <p class="tle-muted">仅覆盖侧边栏问候语、导航名称、信息站和引擎入口文字，以及 TLE 自己的栏内按钮。不会修改原生导航图标、聊天正文或其他面板。关闭即恢复主题颜色。</p>
            <div data-tle-compat-nav-text-fields hidden>
              <label for="tle-compat-nav-text-color">文字颜色</label>
              <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
                <input id="tle-compat-nav-text-color" type="color" data-tle-setting="compat-nav-text-color" value="${compatibilityNavTextColor}" aria-label="侧边栏文字颜色">
                <input class="text_pole" type="text" data-tle-setting="compat-nav-text-hex" maxlength="7" value="${compatibilityNavTextColor}" spellcheck="false" aria-label="侧边栏文字颜色 HEX">
              </div>
              <small class="tle-muted">支持 #RRGGBB，实时生效。深色背景可先尝试 #FFFFFF；设置跨刷新保留。</small>
            </div>
          </div>
        </div>
      </section>`;
  }

  const HOME_FEATURE_SECTION_MARKUP = "      <section class=\"tle-section\" data-tle-home-settings>\n        <strong>首页功能</strong>\n        <label class=\"tle-row\" style=\"justify-content:flex-start;gap:10px;margin-top:10px;\">\n          <input type=\"checkbox\" data-tle-setting=\"record-preview-enabled\">\n          <span>首页 · 记录预览</span>\n        </label>\n        <p class=\"tle-muted\">默认开启。开启后首页显示「记录预览」；点击首页右上角的切换图标，可快速返回酒馆默认首页，再次点击即可切回「记录预览」。关闭后恢复酒馆原生首页。记录预览头像由 TLE 独立控制：统一 2:3 比例、12px 圆角、无边框和无阴影，不影响酒馆原生头像。</p>\n      </section>\n";


  function ensureHomeFeatureSection(panel) {
    if (!panel) return;
    // Older Core versions added a per-row Gallery badge. The internal module
    // version list now lives under Version & Update, so remove the legacy badge.
    panel.querySelectorAll('[data-tle-gallery-version]').forEach(node => node.remove());
    const recordPreviewInput = panel.querySelector('[data-tle-setting="record-preview-enabled"]');
    if (recordPreviewInput) {
      const label = recordPreviewInput.closest('label');
      let text = label?.querySelector('span');
      if (!text && label) {
        text = HOST_DOC.createElement('span');
        label.appendChild(text);
      }
      if (text) text.textContent = '首页 · 记录预览';
      return;
    }
    const navSection = [...panel.querySelectorAll('.tle-section')].find(section =>
      section.querySelector('[data-tle-setting="pc-hamburger"]'));
    if (navSection) navSection.insertAdjacentHTML('beforebegin', HOME_FEATURE_SECTION_MARKUP);
    else panel.insertAdjacentHTML('beforeend', HOME_FEATURE_SECTION_MARKUP);
  }

  function ensureCompatibilitySection(panel) {
    if (!panel) return;
    const existing = panel.querySelector('#' + ID.compatibilitySection);
    if (existing) {
      const content = existing.querySelector('.inline-drawer-content');
      if (content) {
        content.querySelectorAll('[data-tle-setting="home-avatar-pseudo-disabled"], [data-tle-setting="home-avatar-border-image-disabled"]').forEach(input => {
          const label = input.closest('label');
          if (label) label.remove();
          else input.remove();
        });
        const legacyHeading = [...content.querySelectorAll('strong')].find(node =>
          node.textContent.trim() === '首页「记录预览」头像兼容');
        if (legacyHeading) {
          const description = legacyHeading.nextElementSibling;
          if (description?.tagName === 'P') description.remove();
          legacyHeading.remove();
        }
      }
      return;
    }
    const diagnosticSection = [...panel.querySelectorAll('.tle-section')].find(section =>
      section.querySelector('[data-tle-setting="diagnostic-mode"]'));
    diagnosticSection?.insertAdjacentHTML('beforebegin', compatibilitySectionMarkup());
  }

// TLE 可选功能包 · 正式版。仅安装经 SHA-256 校验的独立脚本。
  // 不直接执行下载源码，不替换用户全局脚本树，不修改同名/同 ID 的已有源码。
  const OPTIONAL_PACKAGE_ID = 'd354e7f5-1719-4942-a63d-71f6db16c059';
  const OPTIONAL_PACKAGE_NAME = '🎨 主题壁纸绑定 (终极存储版) · 原生图库多选 v4.1';
  const OPTIONAL_REPO = 'jerinmiss620-web/Tavern-Layout-Engine';
  const OPTIONAL_MANIFEST_URLS = [
    { label: 'GitHub Raw · 正式清单', url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/refs/heads/main/optional-modules/manifest.json' },
    { label: 'GitHub Raw · 固定快照', url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/bcbb981fd097b67117b4206ae9dc9ad4a436b729/optional-modules/manifest.json' },
    { label: 'jsDelivr · 固定快照', url: 'https://cdn.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@bcbb981fd097b67117b4206ae9dc9ad4a436b729/optional-modules/manifest.json' },
    { label: 'Fastly · 固定快照', url: 'https://fastly.jsdelivr.net/gh/jerinmiss620-web/Tavern-Layout-Engine@bcbb981fd097b67117b4206ae9dc9ad4a436b729/optional-modules/manifest.json' },
  ];
  const OPTIONAL_RUNTIME = { busy: false, source: '', lastError: '', status: '', controller: null };
  function optionalUtf8(text) {
    const Encoder = SCRIPT_WIN.TextEncoder || HOST_WIN.TextEncoder;
    if (typeof Encoder === 'function') return new Encoder().encode(text);
    // TT 非标准 WebView 的后备 UTF-8 转换，不改变原字符串。
    const out = [];
    for (const ch of text) {
      let n = ch.codePointAt(0);
      if (n >= 0xd800 && n <= 0xdfff) n = 0xfffd;
      if (n < 0x80) out.push(n);
      else if (n < 0x800) out.push(0xc0 | (n >> 6), 0x80 | (n & 63));
      else if (n < 0x10000) out.push(0xe0 | (n >> 12), 0x80 | ((n >> 6) & 63), 0x80 | (n & 63));
      else out.push(0xf0 | (n >> 18), 0x80 | ((n >> 12) & 63), 0x80 | ((n >> 6) & 63), 0x80 | (n & 63));
    }
    return new Uint8Array(out);
  }
  function optionalSha256Fallback(bytes) {
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
    ];
    const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const len = bytes.length;
    const total = Math.ceil((len + 9) / 64) * 64;
    const data = new Uint8Array(total);
    data.set(bytes);
    data[len] = 0x80;
    const dv = new DataView(data.buffer);
    dv.setUint32(total - 8, Math.floor(len / 0x20000000) >>> 0);
    dv.setUint32(total - 4, (len * 8) >>> 0);
    const rr = (v, n) => (v >>> n) | (v << (32 - n));
    for (let offset = 0; offset < total; offset += 64) {
      const W = new Uint32Array(64);
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(offset + 4 * i);
      for (let i = 16; i < 64; i++) {
        const x = W[i - 15], y = W[i - 2];
        const s0 = rr(x, 7) ^ rr(x, 18) ^ (x >>> 3);
        const s1 = rr(y, 17) ^ rr(y, 19) ^ (y >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      const next = [a,b,c,d,e,f,g,h];
      for (let i = 0; i < 8; i++) H[i] = (H[i] + next[i]) >>> 0;
    }
    return H.map(v => v.toString(16).padStart(8, '0')).join('');
  }
  async function optionalSha256(bytes) {
    const subtle = SCRIPT_WIN.crypto?.subtle || HOST_WIN.crypto?.subtle;
    if (subtle) {
      try {
        const digest = await subtle.digest('SHA-256', bytes);
        return [...new Uint8Array(digest)].map(v => v.toString(16).padStart(2, '0')).join('');
      } catch {}
    }
    return optionalSha256Fallback(bytes);
  }
  function optionalBridge() {
    const binding = [SCRIPT_WIN, SCRIPT_WIN.TavernHelper, HOST_WIN.TavernHelper, HOST_WIN];
    const directRead = typeof getScriptTrees === 'function' ? getScriptTrees : null;
    const directWrite = typeof updateScriptTreesWith === 'function' ? updateScriptTreesWith : null;
    for (const item of binding) {
      const read = directRead || item?.getScriptTrees;
      const write = directWrite || item?.updateScriptTreesWith;
      if (typeof read === 'function' && typeof write === 'function') {
        return { read: read.bind(item || SCRIPT_WIN), write: write.bind(item || SCRIPT_WIN) };
      }
    }
    return null;
  }
  function optionalWalk(trees, visit) {
    for (const item of trees || []) {
      if (item?.type === 'script') visit(item);
      else if (item?.type === 'folder' && Array.isArray(item.scripts)) optionalWalk(item.scripts, visit);
    }
  }
  function optionalFind(trees) {
    const matchingIds = [], matchingNames = [];
    optionalWalk(trees, item => {
      if (item.id === OPTIONAL_PACKAGE_ID) matchingIds.push(item);
      if (item.name === OPTIONAL_PACKAGE_NAME && item.id !== OPTIONAL_PACKAGE_ID) matchingNames.push(item);
    });
    return { matchingIds, matchingNames };
  }
  function optionalSetStatus(message) {
    OPTIONAL_RUNTIME.status = String(message);
    const node = state.panel?.querySelector('[data-tle-optional-status]');
    if (node) node.textContent = OPTIONAL_RUNTIME.status;
  }


  // 可选功能包展示协议 v1：两个独立包共用卡片、元信息及说明弹窗的渲染器。
  // 新增功能包时必须完整提供：名称、具体能力短句、版本、原作者、入口、
  // 核心功能分组、使用步骤、注意事项。安装/下载逻辑仍按目标 UUID 独立处理。
  const OPTIONAL_DISPLAY = Object.freeze({
    wallpaper: {
      name: '🎨 主题绑定壁纸',
      summary: '主题绑定壁纸／多图随机切换／跨文件夹选图／配套侠联动',
      version: 'v4.1',
      author: '小松鼠 & Gemini',
      entry: '酒馆原生「背景」面板 → 顶部工具栏 → 主题壁纸绑定管理器',
      intro: '给不同 UI 主题保存各自的壁纸。切换主题时，从已绑定的原生图库图片中自动选择背景。',
      features: [
        { title: '主题壁纸绑定', items: [
          '每个 UI 主题可以绑定一张或多张背景图片；切换到对应主题时，从已绑定图片中随机选择。',
          '不需要为每位角色重复设置壁纸，图片来自酒馆原生背景图库。'
        ]},
        { title: '原生图库选图', items: [
          '通过「看图多选」在原生图库勾选图片，支持跨文件夹继续挑选、批量追加与解绑。',
          '管理面板提供主题搜索、重复图片过滤；选图时不会立即应用壁纸。'
        ]},
        { title: '配置保存与联动', items: [
          '绑定信息保存到全局变量；脚本暂停或版本更新不会主动清空记录。',
          '配套侠切换 UI 主题后，本脚本可让背景跟随对应主题变化。'
        ]}
      ],
      steps: [
        '在 TLE →「可选功能包」找到此脚本，点击「安装并启用」；已安装时只需启用。首次安装后刷新酒馆。',
        '进入酒馆原生「背景」面板，点击顶部工具栏「🎨 主题壁纸绑定管理器」。',
        '选择需要绑定壁纸的 UI 主题，也可使用搜索查找主题，然后点击「看图多选」。',
        '在原生图库中勾选图片；可以更换文件夹继续选，勾选不代表立即更换当前背景。',
        '点击底部「返回并追加」，回到管理面板后再点击「💾 保存设置」。',
        '以后手动切换该 UI 主题，或让配套侠切换主题，已绑定的壁纸就会跟随。'
      ],
      notes: [
        '需先在酒馆原生背景图库里准备可用图片；聊天独立背景锁定可能覆盖全局背景。',
        '停用或卸载脚本不会主动删除原生图片和绑定信息；需要清除绑定请在原脚本中操作。',
        'TLE 只管理此独立脚本的安装与启停；网络下载先经过来源、文件大小与 SHA-256 校验。'
      ]
    },
    override: {
      name: '🔤 Freesia 覆盖侠',
      summary: '气泡居中／自定义字体／行高与字间距／滚动条宽度与 Gutter／头像定位',
      version: 'v1.88.7',
      author: '小松鼠 & ChatGPT（小松7）',
      entry: '酒馆底栏 → 扩展菜单（魔法棒）→ Freesia 覆盖侠',
      intro: '独立的主题调校工具：可以边看聊天边调整布局和字体。不想修改主题 CSS，也能仅开启实时使用。',
      features: [
        { title: '气泡居中与留白测算', items: [
          '通过滑块调整聊天消息正文的左右留白，观察气泡/正文的居中效果，并按需选择测算范围。',
          '开启测算时，最多为当前可见的 3 条消息显示边界辅助线；退出测算后不持续绘制辅助线。'
        ]},
        { title: '自定义字体与字体库', items: [
          '可切换现有字体预设、添加在线字体方案，也可上传 WOFF2、WOFF、TTF、OTF 字体本体。',
          '支持字体预览、实时使用、方案管理与删除。本地上传字体保存到当前设备的 IndexedDB。'
        ]},
        { title: '正文排版与字体比例', items: [
          '分别调节正文行高、文字字间距、段落首行缩进（跟随主题或 2em），支持实时预览与常驻使用。',
          '字体比例直接联动酒馆「用户设置」里的原生数值，在 iPhone TT 已可调节；字体比例不写入主题 CSS。'
        ]},
        { title: '滚动条与头像定位', items: [
          '调整聊天与全局滚动条宽度及 scrollbar-gutter 留位方式；聊天宽度、聊天 Gutter 和全局 Gutter 适配 PC 与 Android，全局宽度仅适配 PC，避免移动端其他面板被挤压。',
          '分别调节 Char 与 User 头像的位置，便于适配不同主题排版。'
        ]},
        { title: '实时效果与 CSS 写入', items: [
          '点击「实时预览」可暂时查看效果，按钮会变为「取消预览」；点击「实时使用」后可常驻，按钮会变为「取消使用」。',
          '字体、排版、留白、滚动条、头像可分别管理实时效果；不写入 CSS 也能使用。',
          '需要固化到主题时，再单独使用 CSS 写入及撤销功能；最小化面板后仍可观察聊天布局。'
        ]}
      ],
      steps: [
        '在 TLE →「可选功能包」中安装并启用覆盖侠；首次安装后刷新酒馆。',
        '打开酒馆底栏扩展菜单（魔法棒），点击「Freesia 覆盖侠」。',
        '在对应区域调整气泡留白、字体、行高、字间距、滚动条宽度或头像位置。',
        '先点「实时预览」观察效果；要退出预览，点同一个按钮上的「取消预览」。',
        '要让效果持续生效，点「实时使用」；不再需要时点「取消使用」。',
        '如果是主题作者，再按需要使用独立的「写入主题 CSS」及撤销操作；字体比例始终通过酒馆原生设置同步。'
      ],
      notes: [
        '覆盖侠是独立脚本，TLE 不提供它的调校界面；入口始终位于底栏扩展菜单。',
        '本地字体只在当前浏览器或 TT 的本地库中保存，PC、Android 和 iPhone 不会自动互相同步。',
        '停用/卸载不会主动清空已写入的主题 CSS 或已导入的字体文件。',
        '部分字形数据异常的字体可能被浏览器拒绝解析；全局滚动条宽度仅作用于 PC，避免移动端内部面板被挤压；Android 的覆盖式滚动条不一定产生可见的 Gutter 留白。'
      ]
    }
  });
  function optionalEscapeText(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }
  function optionalCardMarkup(kind) {
    const data = OPTIONAL_DISPLAY[kind];
    if (!data) throw new Error('未知可选功能包的展示配置');
    const esc = optionalEscapeText;
    const extra = kind === 'override' ? ' data-tle-optional-override' : '';
    return [
      '<article class="tle-optional-card" data-tle-optional-kind="' + kind + '"' + extra + '>',
        '<header class="tle-optional-card-header">',
          '<div class="tle-optional-heading-copy">',
            '<div class="tle-optional-title-line">',
              '<strong>' + esc(data.name) + '</strong>',

            '</div>',
            '<small class="tle-optional-summary">' + esc(data.summary) + '</small>',
          '</div>',
          '<button type="button" class="menu_button tle-optional-more" data-tle-optional-action="details" aria-label="更多：查看' + esc(data.name) + '完整介绍和使用方式" title="更多 · 功能与使用说明"><i class="fa-solid fa-ellipsis" aria-hidden="true"></i></button>',
        '</header>',
        '<div class="tle-optional-meta">',
          '<small class="tle-optional-version">版本：' + esc(data.version) + ' · 作者：' + esc(data.author) + '</small>',
          '<small class="tle-optional-entry">入口：' + esc(data.entry) + '</small>',
        '</div>',
        '<p class="tle-optional-status" data-tle-optional-status aria-live="polite">正在检查酒馆助手脚本库…</p>',
        '<div class="tle-optional-actions">',
          '<button type="button" class="menu_button" data-tle-optional-action="install">安装并启用</button>',
          '<button type="button" class="menu_button" data-tle-optional-action="enable" hidden>启用</button>',
          '<button type="button" class="menu_button" data-tle-optional-action="disable" hidden>停用</button>',
          '<button type="button" class="menu_button" data-tle-optional-action="remove" hidden>卸载脚本</button>',
          '<button type="button" class="menu_button" data-tle-optional-action="refresh">刷新状态</button>',
        '</div>',
      '</article>'
    ].join('');
  }
  function optionalDetailsRender(kind, trigger) {
    const data = OPTIONAL_DISPLAY[kind];
    if (!data) throw new Error('未知可选功能包的说明配置');
    const popup = makeQuickPanel(data.name + ' · 功能与使用说明', trigger, 'optional-details');
    const body = quickNode('div', 'tle-optional-detail-content');
    body.append(
      quickNode('p', '', data.intro),
      quickNode('p', 'tle-muted', '版本：' + data.version + ' · 作者：' + data.author),
      quickNode('p', 'tle-muted', '入口：' + data.entry),
      quickNode('strong', 'tle-optional-detail-title', '主要功能')
    );
    const addSection = (heading, values, numbered = false) => {
      const group = quickNode('section', 'tle-optional-detail-section');
      group.append(quickNode('strong', '', heading));
      const list = quickNode(numbered ? 'ol' : 'ul');
      for (const value of values) list.append(quickNode('li', '', value));
      group.append(list);
      body.append(group);
    };
    for (const feature of data.features) addSection(feature.title, feature.items);
    addSection('使用方法', data.steps, true);
    addSection('注意事项', data.notes);
    popup.body.append(body);
  }

  function optionalOpenDetails(trigger) { optionalDetailsRender('wallpaper', trigger); }
  function optionalRefreshUI() {
    const panel = state.panel?.querySelector('[data-tle-optional-wallpaper]');
    if (!panel) return;
    const statusNode = panel.querySelector('[data-tle-optional-status]');
    const action = id => panel.querySelector('[data-tle-optional-action="' + id + '"]');
    let mode = 'unavailable', desc = '未检测到酒馆助手脚本管理接口，请确认酒馆助手已启用。';
    const bridge = optionalBridge();
    if (bridge) {
      try {
        const trees = bridge.read({ type: 'global' });
        if (!Array.isArray(trees)) throw new Error('全局脚本列表不可用');
        const matches = optionalFind(trees);
        if (matches.matchingIds.length > 1) {
          mode = 'collision'; desc = '检测到多个相同脚本 ID，请先到酒馆助手内整理。';
        } else if (matches.matchingIds.length === 1) {
          mode = matches.matchingIds[0].enabled ? 'enabled' : 'disabled';
          desc = matches.matchingIds[0].enabled
            ? '已安装并启用 · 可直接在酒馆助手管理'
            : '已安装但未启用 · 可通过 TLE 启用';
          if (matches.matchingIds[0].name !== OPTIONAL_PACKAGE_NAME) desc += '（脚本已改名）';
        } else if (matches.matchingNames.length) {
          mode = 'collision'; desc = '存在同名但 ID 不同的脚本，请在酒馆助手核对后手动处理。';
        } else {
          mode = 'uninstalled'; desc = '未安装 · 仅点击安装才会下载远程源码';
        }
      } catch (error) {
        desc = '读取酒馆助手脚本列表失败：' + (error?.message || error);
      }
    }
    for (const id of ['install','enable','disable','remove']) {
      const button = action(id);
      if (!button) continue;
      const visible = id === 'install' ? mode === 'uninstalled'
        : id === 'enable' ? mode === 'disabled'
        : id === 'disable' ? mode === 'enabled'
        : mode === 'disabled' || mode === 'enabled';
      button.hidden = !visible;
      button.disabled = OPTIONAL_RUNTIME.busy;
    }
    panel.dataset.optionalMode = mode;
    if (statusNode && !OPTIONAL_RUNTIME.busy) {
      statusNode.textContent = desc + (OPTIONAL_RUNTIME.lastError ? ' · 最近操作失败：' + OPTIONAL_RUNTIME.lastError
        : OPTIONAL_RUNTIME.source ? ' · 最近下载来源：' + OPTIONAL_RUNTIME.source : '');
    }
  }
  function optionalSourceAllowed(url) {
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
      if (u.hostname === 'raw.githubusercontent.com') {
        return /^\/jerinmiss620-web\/Tavern-Layout-Engine\/[a-f0-9]{40}\/optional-modules\/theme-wallpaper\/theme-wallpaper-v\d+(?:\.\d+)*\.json$/.test(u.pathname);
      }
      if (['cdn.jsdelivr.net','fastly.jsdelivr.net','testingcf.jsdelivr.net'].includes(u.hostname)) {
        return /^\/gh\/jerinmiss620-web\/Tavern-Layout-Engine@[a-f0-9]{40}\/optional-modules\/theme-wallpaper\/theme-wallpaper-v\d+(?:\.\d+)*\.json$/.test(u.pathname);
      }
      return false;
    } catch { return false; }
  }
  async function optionalTrySources(sources, validate, report = optionalSetStatus) {
    const errors = [];
    for (let i = 0; i < sources.length; i++) {
      const src = sources[i];
      if (state.destroyed) throw new Error('TLE 已退出');
      const control = new HOST_WIN.AbortController();
      OPTIONAL_RUNTIME.controller = control;
      const timeout = HOST_WIN.setTimeout(() => control.abort(), 8000);
      report('正在下载（' + (i + 1) + '/' + sources.length + '）：' + src.label);
      try {
        const fetcher = typeof SCRIPT_WIN.fetch === 'function'
          ? SCRIPT_WIN.fetch.bind(SCRIPT_WIN) : HOST_WIN.fetch?.bind(HOST_WIN);
        if (!fetcher) throw new Error('当前宿主不支持 fetch 网络接口');
        const response = await fetcher(src.url, {
          method: 'GET', redirect: 'follow', cache: 'no-store', credentials: 'omit', signal: control.signal,
        });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const txt = await response.text();
        if (txt.length > 500000) throw new Error('响应内容超过大小限制');
        const value = await validate(txt, src);
        HOST_WIN.clearTimeout(timeout);
        OPTIONAL_RUNTIME.source = src.label;
        return value;
      } catch (error) {
        errors.push(src.label + '：' + (error?.message || error));
        console.warn('[TLE 可选功能包] 镜像失败，尝试备用地址：', src.label, error);
      } finally {
        HOST_WIN.clearTimeout(timeout);
        if (OPTIONAL_RUNTIME.controller === control) OPTIONAL_RUNTIME.controller = null;
      }
    }
    throw new Error('所有镜像均失败。' + errors.map(x => '\n' + x).join(''));
  }
  async function optionalGetManifest() {
    return optionalTrySources(OPTIONAL_MANIFEST_URLS, async txt => {
      const manifest = JSON.parse(txt);
      const entry = manifest?.packages?.find(x => x.key === 'theme-wallpaper');
      if (manifest?.schema !== 1 || !entry || entry.script_id !== OPTIONAL_PACKAGE_ID
          || !/^[a-f0-9]{64}$/.test(entry.sha256 || '')
          || !Number.isInteger(entry.size_bytes) || entry.size_bytes < 1000 || entry.size_bytes > 200000
          || !Array.isArray(entry.sources) || entry.sources.length < 2
          || entry.sources.some(src => !src?.label || !optionalSourceAllowed(src.url))) {
        throw new Error('功能清单不合法或包含非受信任下载地址');
      }
      return entry;
    });
  }
  async function optionalGetPackage(entry) {
    return optionalTrySources(entry.sources, async txt => {
      const bytes = optionalUtf8(txt);
      if (bytes.length !== entry.size_bytes) throw new Error('文件长度与清单不符');
      if ((await optionalSha256(bytes)) !== entry.sha256) throw new Error('SHA-256 校验失败');
      const file = JSON.parse(txt);
      if (file.type !== 'script' || file.id !== OPTIONAL_PACKAGE_ID || file.name !== OPTIONAL_PACKAGE_NAME
          || typeof file.content !== 'string' || file.content.length < 100
          || !file.button || !file.data || !file.export_with) throw new Error('不是预期的原版酒馆助手脚本');
      return file;
    });
  }
  function optionalRewriteTrees(trees, transform) {
    let changed = 0;
    const remap = items => items.flatMap(item => {
      if (item?.type === 'script' && item.id === OPTIONAL_PACKAGE_ID) {
        changed++;
        const next = transform(item);
        return next ? [next] : [];
      }
      if (item?.type === 'folder' && Array.isArray(item.scripts)) {
        const children = remap(item.scripts);
        return children === item.scripts ? [item] : [{ ...item, scripts: children }];
      }
      return [item];
    });
    const result = remap(trees);
    if (changed !== 1) throw new Error('脚本已被移除或出现重名 ID，请刷新后重试');
    return result;
  }
  async function optionalChange(action) {
    if (OPTIONAL_RUNTIME.busy) return;
    const bridge = optionalBridge();
    if (!bridge) { optionalSetStatus('未找到酒馆助手脚本管理接口。'); return; }
    if (action === 'remove' && !HOST_WIN.confirm(
      '确认从酒馆助手卸载「主题绑定壁纸」？\n不会删除原生图库图片，也不会主动清空已保存的主题壁纸绑定数据。'
    )) return;
    OPTIONAL_RUNTIME.busy = true;
    OPTIONAL_RUNTIME.lastError = '';
    OPTIONAL_RUNTIME.source = '';
    optionalRefreshUI();
    try {
      const trees = await Promise.resolve(bridge.read({ type: 'global' }));
      if (!Array.isArray(trees)) throw new Error('酒馆助手脚本列表不可用');
      const matches = optionalFind(trees);
      if (matches.matchingIds.length > 1 || matches.matchingNames.length) throw new Error('脚本 ID / 名称发生冲突，请到酒馆助手处理');
      if (action === 'install') {
        if (matches.matchingIds.length) throw new Error('已安装该脚本，不会重复导入');
        const manifest = await optionalGetManifest();
        const file = await optionalGetPackage(manifest);
        if (state.destroyed) throw new Error('TLE 已关闭，取消导入');
        optionalSetStatus('下载与 SHA-256 校验通过，正在导入酒馆助手…');
        await Promise.resolve(bridge.write(existing => {
          const match = optionalFind(existing);
          if (match.matchingIds.length || match.matchingNames.length) throw new Error('安装期间已有其他同名脚本，请勿重复安装');
          return [...existing, { ...file, enabled: true }];
        }, { type: 'global' }));
      } else {
        if (matches.matchingIds.length !== 1) throw new Error('没有检测到目标脚本');
        const enabled = action === 'enable';
        await Promise.resolve(bridge.write(existing => optionalRewriteTrees(existing,
          script => action === 'remove' ? null : { ...script, enabled }
        ), { type: 'global' }));
      }
      const after = await Promise.resolve(bridge.read({ type: 'global' }));
      const item = optionalFind(after).matchingIds;
      const success = action === 'remove' ? item.length === 0
        : item.length === 1 && item[0].enabled === (action !== 'disable');
      if (!success) throw new Error('酒馆助手尚未确认操作结果；请在脚本列表中检查状态');
      const label = action === 'install' ? '安装并启用' : action === 'remove' ? '卸载'
        : action === 'enable' ? '启用' : '停用';
      if (action === 'disable' || action === 'remove') {
        // The script's existing singleton exposes cleanup; never erase its saved bindings.
        try { HOST_WIN['theme-bg-binder']?.cleanup?.(); } catch {}
      }
      optionalSetStatus('主题绑定壁纸已' + label + '。建议刷新酒馆确认脚本运行状态。'
        + (OPTIONAL_RUNTIME.source ? ' · 镜像：' + OPTIONAL_RUNTIME.source : ''));
      HOST_WIN.toastr?.success?.('主题绑定壁纸已' + label + '。', 'TLE 可选功能');
    } catch (error) {
      OPTIONAL_RUNTIME.lastError = String(error?.message || error).slice(0, 340);
      optionalSetStatus('操作未完成：' + OPTIONAL_RUNTIME.lastError);
      HOST_WIN.toastr?.error?.(error?.message || '请检查网络与酒馆助手脚本管理接口', 'TLE 可选功能');
      console.warn('[TLE 可选功能包] 操作失败', error);
    } finally {
      OPTIONAL_RUNTIME.busy = false;
      optionalRefreshUI();
    }
  }
  function optionalCleanup() {
    try { OPTIONAL_RUNTIME.controller?.abort?.(); } catch {}
    OPTIONAL_RUNTIME.controller = null;
  }


  // Optional package #2: Freesia Override; it remains an independently managed script.
  const OVERRIDE_PKG = {
    key:'freesia-override', id:'66c0243c-e963-48a3-a960-ed641bbb332e',
    name:'Freesia 覆盖侠 v1.88.7', filename:'freesia-override-v1.88.7.json',
  };
  function overrideCard() { return state.panel?.querySelector('[data-tle-optional-override]'); }
  function overrideStatus(message) {
    const el = overrideCard()?.querySelector('[data-tle-optional-status]');
    if (el) el.textContent = String(message);
  }
  function overrideFind(trees) {
    const ids=[],names=[];
    optionalWalk(trees,item=>{
      if(item.id===OVERRIDE_PKG.id)ids.push(item);
      else if(item.name===OVERRIDE_PKG.name)names.push(item);
    });
    return {ids,names};
  }
  function overrideRefresh() {
    const card=overrideCard(); if(!card)return;
    let mode='unavailable', desc='酒馆助手全局脚本管理接口不可用';
    const bridge=optionalBridge();
    if(bridge)try{
      const trees=bridge.read({type:'global'});
      if(!Array.isArray(trees))throw Error('无法读取全局脚本库');
      const x=overrideFind(trees);
      if(x.ids.length>1||x.names.length){mode='collision';desc='脚本 ID 或名称冲突，请手动处理';}
      else if(x.ids.length===1){mode=x.ids[0].enabled?'enabled':'disabled';desc=x.ids[0].enabled?'已安装并启用':'已安装但未启用';}
      else{mode='uninstalled';desc='尚未安装 · 安装后从底栏扩展菜单打开';}
    }catch(err){desc='读取脚本库失败：'+(err?.message||err);}
    for(const action of ['install','enable','disable','remove']){
      const el=card.querySelector('[data-tle-optional-action="'+action+'"]');
      if(!el)continue;
      el.hidden=action==='install'?mode!=='uninstalled':action==='enable'?mode!=='disabled':action==='disable'?mode!=='enabled':!['enabled','disabled'].includes(mode);
      el.disabled=OPTIONAL_RUNTIME.busy;
    }
    if(!OPTIONAL_RUNTIME.busy)overrideStatus(desc);
  }
  function overrideAllowed(url) {
    try{
      const u=new URL(url),p=u.pathname.split('/');
      if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||p.length!==7)return false;
      const raw=u.hostname==='raw.githubusercontent.com'&&p[1]==='jerinmiss620-web'&&p[2]==='Tavern-Layout-Engine'&&/^[a-f0-9]{40}$/.test(p[3]);
      const cdn=['cdn.jsdelivr.net','fastly.jsdelivr.net','testingcf.jsdelivr.net'].includes(u.hostname)&&p[1]==='gh'&&p[2]==='jerinmiss620-web'&&p[3].startsWith('Tavern-Layout-Engine@')&&/^[a-f0-9]{40}$/.test(p[3].slice(21));
      return (raw||cdn)&&p[4]==='optional-modules'&&p[5]==='freesia-override'&&p[6]===OVERRIDE_PKG.filename;
    }catch{return false;}
  }
  async function overrideGetPackage() {
    const pkg=await optionalTrySources(OPTIONAL_MANIFEST_URLS,async txt=>{
      const manifest=JSON.parse(txt),item=manifest?.packages?.find(p=>p.key===OVERRIDE_PKG.key);
      if(manifest?.schema!==1||!item||item.script_id!==OVERRIDE_PKG.id||item.filename!==OVERRIDE_PKG.filename||
        !/^[a-f0-9]{64}$/.test(item.sha256||'')||!Number.isInteger(item.size_bytes)||item.size_bytes<10000||item.size_bytes>400000||
        !Array.isArray(item.sources)||item.sources.length<2||item.sources.some(s=>!s?.label||!overrideAllowed(s.url)))
        throw Error('功能包清单不合法或下载地址不受信任');
      return item;
    },overrideStatus);
    return optionalTrySources(pkg.sources,async txt=>{
      const bytes=optionalUtf8(txt);
      if(bytes.length!==pkg.size_bytes)throw Error('文件字节大小不符');
      if(await optionalSha256(bytes)!==pkg.sha256)throw Error('SHA-256 校验失败');
      const file=JSON.parse(txt);
      if(file.type!=='script'||file.id!==OVERRIDE_PKG.id||file.name!==OVERRIDE_PKG.name||
        typeof file.content!=='string'||!file.button||!file.data||!file.export_with)
        throw Error('文件不是预期的覆盖侠脚本');
      return file;
    },overrideStatus);
  }
  async function overrideChange(action) {
    if(OPTIONAL_RUNTIME.busy)return;
    const bridge=optionalBridge();
    if(!bridge){overrideStatus('找不到酒馆助手脚本管理接口');return;}
    if(action==='remove'&&!HOST_WIN.confirm('确认卸载覆盖侠？保存的字体、主题 CSS 不会主动清除。'))return;
    OPTIONAL_RUNTIME.busy=true;overrideRefresh();
    try{
      const trees=await Promise.resolve(bridge.read({type:'global'}));
      if(!Array.isArray(trees))throw Error('无法读取全局脚本库');
      const m=overrideFind(trees);
      if(m.ids.length>1||m.names.length)throw Error('存在脚本 ID 或名称冲突');
      if(action==='install'){
        if(m.ids.length)throw Error('脚本已安装，不会重复导入');
        const file=await overrideGetPackage();
        if(state.destroyed)throw Error('TLE 已关闭，终止安装');
        await Promise.resolve(bridge.write(existing=>{
          const m=overrideFind(existing);
          if(m.ids.length||m.names.length)throw Error('发现重复脚本，不会覆盖');
          return [...existing,{...file,enabled:true}];
        },{type:'global'}));
      }else{
        if(m.ids.length!==1)throw Error('没有检测到覆盖侠');
        let count=0;
        const rewrite=items=>items.flatMap(item=>{
          if(item?.type==='script'&&item.id===OVERRIDE_PKG.id){count++;return action==='remove'?[]:[{...item,enabled:action==='enable'}];}
          if(item?.type==='folder'&&Array.isArray(item.scripts))return [{...item,scripts:rewrite(item.scripts)}];
          return [item];
        });
        await Promise.resolve(bridge.write(existing=>{
          const result=rewrite(existing);
          if(count!==1)throw Error('脚本 ID 不唯一，操作取消');
          return result;
        },{type:'global'}));
      }
      const after=overrideFind(await Promise.resolve(bridge.read({type:'global'}))).ids;
      if(action==='remove'?after.length!==0:after.length!==1||after[0].enabled!==(action!=='disable'))
        throw Error('未确认最终状态，请在脚本列表中核对');
      if(action==='remove'||action==='disable')try{HOST_WIN.__FreesiaOverrideRuntime?.cleanup?.();}catch{}
      overrideStatus('覆盖侠已'+({install:'安装并启用',enable:'启用',disable:'停用',remove:'卸载'}[action])+'，刷新酒馆后可确认运行状态。');
      HOST_WIN.toastr?.success?.('覆盖侠操作成功','TLE 可选功能');
    }catch(err){overrideStatus('操作未完成：'+(err?.message||err));HOST_WIN.toastr?.error?.(err?.message||String(err),'TLE 可选功能');console.warn('[TLE 功能包·覆盖侠]',err);}
    finally{OPTIONAL_RUNTIME.busy=false;overrideRefresh();optionalRefreshUI();}
  }
  function overrideDetails(trigger) { optionalDetailsRender('override', trigger); }

  function createLegacyPanelInlineDrawer(title, expanded = false) {
    const drawer = HOST_DOC.createElement('div');
    drawer.className = 'inline-drawer';
    const heading = HOST_DOC.createElement('div');
    heading.className = 'inline-drawer-toggle inline-drawer-header interactable';
    heading.tabIndex = 0;
    heading.setAttribute('role', 'button');
    heading.setAttribute('aria-expanded', String(expanded));
    const titleNode = HOST_DOC.createElement('b');
    titleNode.textContent = title;
    const icon = HOST_DOC.createElement('div');
    icon.className = expanded
      ? 'fa-solid fa-circle-chevron-up inline-drawer-icon up interactable'
      : 'fa-solid fa-circle-chevron-down inline-drawer-icon down interactable';
    icon.setAttribute('aria-hidden', 'true');
    heading.append(titleNode, icon);
    const content = HOST_DOC.createElement('div');
    content.className = 'inline-drawer-content';
    content.style.display = expanded ? 'block' : 'none';
    drawer.append(heading, content);
    return { drawer, heading, content };
  }

  function migrateLegacyPanelSectionToDrawer(section, title, expanded) {
    if (!section) return null;
    const existing = section.querySelector(':scope > .inline-drawer');
    if (existing) return existing.querySelector(':scope > .inline-drawer-content');
    const { drawer, content } = createLegacyPanelInlineDrawer(title, expanded);
    for (const node of [...section.childNodes]) {
      if (node.nodeType === 1 && node.tagName === 'STRONG' && node.textContent.trim() === title) continue;
      content.appendChild(node);
    }
    section.replaceChildren(drawer);
    return content;
  }

  // Upgrade a panel retained by an older Core. Newly created panels render native inline drawers directly.
  function migrateLegacyPanelFoldLayout(panel) {
    if (!panel) return;
    const sections = [...panel.querySelectorAll('.tle-section')];
    const chatSection = sections.find(section => section.querySelector('[data-tle-setting="chat-tools-enabled"]'));
    migrateLegacyPanelSectionToDrawer(chatSection, '聊天界面功能', true);

    const diagnosticSection = sections.find(section => section.querySelector('[data-tle-setting="diagnostic-mode"]'));
    const diagnosticContent = migrateLegacyPanelSectionToDrawer(diagnosticSection, '引擎体检仪', false);
    const hostSection = [...panel.querySelectorAll('.tle-section')].find(section =>
      [...section.children].some(child => child.tagName === 'STRONG' && child.textContent.trim() === '宿主环境'));
    if (hostSection && diagnosticContent) {
      for (const node of [...hostSection.childNodes]) diagnosticContent.appendChild(node);
      hostSection.remove();
    }

    const updateContent = panel.querySelector('[data-tle-update-details] .inline-drawer-content');
    const health = panel.querySelector('[data-tle-module-health]');
    if (health && updateContent) {
      if (!updateContent.contains(health)) updateContent.appendChild(health);
      if (!health.querySelector(':scope > .inline-drawer')) {
        const oldHeader = health.querySelector(':scope > .tle-row');
        const summary = oldHeader?.querySelector('[data-tle-module-health-summary]')
          || health.querySelector('[data-tle-module-health-summary]');
        const items = health.querySelector('[data-tle-module-health-items]');
        const actionGroup = health.querySelector(':scope > .tle-action-group') || health.querySelector('.tle-action-group');
        const updated = health.querySelector('[data-tle-module-health-updated]');
        const { drawer, heading, content } = createLegacyPanelInlineDrawer('模块内部版本', false);
        if (summary) {
          summary.classList.add('tle-module-health-summary');
          heading.appendChild(summary);
        }
        if (items) content.appendChild(items);
        if (actionGroup) content.appendChild(actionGroup);
        if (updated) content.appendChild(updated);
        health.replaceChildren(drawer);
      }
    }
  }

  function createPanel() {
    let panel = HOST_DOC.getElementById(ID.panel);
    if (panel) {
      state.panel = panel;
      panel.querySelectorAll('[data-tle-chat-action-settings], .tle-chat-action-settings, .tle-chat-action-setting').forEach(node => node.remove());
      // One-time compatibility migration for a panel that survived a Core update.
      ensureHomeFeatureSection(panel);
      migrateLegacyPanelFoldLayout(panel);
      void refreshModuleHealth();
      updateGalleryHomeVersionLabel();
      ensureCompatibilitySection(panel);
      const recordPreviewInput = panel.querySelector('[data-tle-setting="record-preview-enabled"]');
      if (recordPreviewInput) recordPreviewInput.checked = recordPreviewEnabled;
      return panel;
    }

    panel = HOST_DOC.createElement('section');
    panel.id = ID.panel;
    panel.className = 'drawer-content';
    panel.setAttribute('aria-label', 'Tavern Layout Engine 控制面板');
    panel.dataset.open = 'false';
    panel.innerHTML = `
      <header class="tle-header">
        <div>
          <h2 class="tle-title">Tavern Layout Engine</h2>
          <small class="tle-muted tle-author-credit">作者：小松鼠 &amp; ChatGPT（小松7）</small>
        </div>
      </header>
      <section class="tle-section" data-tle-update-details>
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header interactable" tabindex="0" role="button" aria-expanded="false">
            <span class="tle-update-heading">
              <b>版本与更新</b>
              <span class="tle-update-summary" data-tle-update-summary>v0.3.373 · 快捷入口、伪装侠与功能包界面整合</span>
              <span class="tle-update-alert" data-tle-update-alert hidden>可更新</span>
            </span>
            <div class="fa-solid fa-circle-chevron-down inline-drawer-icon down interactable" aria-hidden="true"></div>
          </div>
          <div class="inline-drawer-content" style="display:none;">
            <div class="tle-update-content">
          <div class="tle-row"><span>当前版本</span><strong data-tle-runtime-version>v0.3.373</strong></div>
          <div class="tle-row"><span>远程版本</span><span data-tle-available-version>等待检查</span></div>
          <div class="tle-row"><span>更新通道</span><span data-tle-update-channel>正在连接 Loader</span></div>
          <div class="tle-row"><span>Loader 最新版本</span><span data-tle-loader-available-version>等待检查</span></div>
          <label class="tle-row tle-update-toggle">
            <span>自动安装更新（默认开启）</span>
            <input type="checkbox" data-tle-setting="auto-update" checked>
          </label>
          <p class="tle-muted tle-update-policy" data-tle-update-policy>仅自动安装校验通过的正式版，失败时保留回滚；不支持时会明确提示。</p>
          <div class="tle-version-meta">
            <button type="button" class="menu_button" data-tle-action="install-update" hidden>可更新</button>
            <button type="button" class="menu_button" data-tle-action="check-update" hidden>检查更新</button>
            <button type="button" class="menu_button" data-tle-action="adopt-loader" hidden>启用 Loader 接管</button>
            <button type="button" class="menu_button" data-tle-action="check-loader-update" hidden>检查 Loader 更新</button>
            <button type="button" class="menu_button" data-tle-action="install-loader-update" hidden>更新 Loader</button>
          </div>
          <small class="tle-muted" data-tle-loader-status aria-live="polite">正在连接远程更新服务…</small>
          <div class="tle-module-health" data-tle-module-health>
            <div class="inline-drawer">
              <div class="inline-drawer-toggle inline-drawer-header interactable" tabindex="0" role="button" aria-expanded="false">
                <b>模块内部版本</b>
                <small class="tle-muted tle-module-health-summary" data-tle-module-health-summary>正在读取</small>
                <div class="fa-solid fa-circle-chevron-down inline-drawer-icon down interactable" aria-hidden="true"></div>
              </div>
              <div class="inline-drawer-content" style="display:none;">
                <div data-tle-module-health-items></div>
                <div class="tle-action-group">
                  <button class="tle-action" type="button" data-tle-action="refresh-module-health">刷新模块状态</button>
                </div>
                <p class="tle-muted" data-tle-module-health-updated>显示当前更新通道的独立模块及子模块内部版本；只读检查，不执行启停或设置操作。</p>
              </div>
            </div>
          </div>
            </div>
          </div>
        </div>
      </section>
      <section class="tle-section">
        <div class="tle-row"><strong>引擎状态</strong><span data-tle-status>核心已启动</span></div>
        <p class="tle-muted">预设双栏模块已接入：左侧保留原生参数设置，右侧承载原生提示词管理器。</p>
        <div class="tle-action-group">
          <button class="tle-action" type="button" data-tle-action="pause">暂停核心</button>
          <button class="tle-action" type="button" data-tle-action="emergency-restore">紧急恢复布局</button>
        </div>
        <p class="tle-muted">紧急恢复会撤销布局引擎搬运的 DOM、移除布局接管标记，并恢复酒馆原生抽屉的控制权。</p>
      </section>
      ${HOME_FEATURE_SECTION_MARKUP}      <section class="tle-section">
        <strong>导航交互</strong>
        <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:10px;">
          <input type="checkbox" data-tle-setting="pc-hamburger">
          <span>PC 端启用汉堡式隐藏导航栏</span>
        </label>
        <p class="tle-muted">关闭时 PC 保持常驻侧边栏；开启后默认收起为左上角汉堡，点击展开所选导航方案。点击空白处或再次点击汉堡即可收起。手机端始终使用汉堡交互。</p>
        <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:10px;">
          <input type="checkbox" data-tle-setting="nav-edge-swipe">
          <span data-tle-swipe-setting-label>滑动开关侧栏（自动关闭原生翻页）</span>
        </label>
        <p class="tle-muted">默认关闭。开启时自动关闭酒馆「用户设置」里的原生左右翻页手势；关闭时仅恢复 TLE 曾自动关闭的设置，回复切换箭头不受影响。支持在 PC 浏览器的移动设备模拟模式中使用模拟触摸测试展开/关闭侧栏（普通鼠标拖动不算触摸）；安卓真机可能与系统返回手势冲突，测试失败请关闭。PC 宽屏测试时需启用上方汉堡模式。</p>
        <small class="tle-muted" data-tle-native-gesture-status aria-live="polite" hidden></small>
      </section>
      <section class="tle-section">
        <div class="tle-select-heading">
          <strong>快捷聊天按钮</strong>
          <label class="tle-muted" for="tle-chat-shortcut-destination">点击后的目标</label>
        </div>
        <select class="tle-section-select" id="tle-chat-shortcut-destination" data-tle-setting="chat-shortcut-destination">
          <option value="chat">当前聊天界面（保留当前对话）</option>
          <option value="welcome">欢迎界面（关闭当前聊天）</option>
        </select>
        <p class="tle-muted">当前聊天模式只关闭抽屉和弹窗；欢迎界面模式会在关闭面板后调用酒馆原生「关闭聊天」操作。不会删除聊天记录。</p>
      </section>
      <section class="tle-section" data-tle-chat-feature-settings>
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header interactable" tabindex="0" role="button" aria-expanded="true">
            <b>聊天界面功能</b>
            <div class="fa-solid fa-circle-chevron-up inline-drawer-icon up interactable" aria-hidden="true"></div>
          </div>
          <div class="inline-drawer-content" style="display:block;">
        <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:10px;">
          <input type="checkbox" data-tle-setting="chat-tools-enabled">
          <span>启用会话侠</span>
        </label>
        <p class="tle-muted">默认开启。关闭后停用会话侠面板；若自定义快捷入口启用了双击或滑动模式，右上角仍保留对应触发入口。</p>
        <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:12px;">
          <input type="checkbox" data-tle-setting="mask-hero-enabled">
          <span>启用伪装侠</span>
        </label>
        <p class="tle-muted">默认关闭。启用后在会话侠中显示独立的「伪装侠」页面；只替换当前聊天的显示层，不修改聊天文件、角色卡或原始消息数据。关闭时卸除效果，保留已保存方案。</p>
        <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:12px;">
          <input type="checkbox" data-tle-setting="chat-quick-actions-enabled">
          <span>在会话侠标题栏显示聊天快捷操作</span>
        </label>
        <p class="tle-muted">默认开启。会话侠标题栏提供「新建聊天」「关闭聊天」「管理聊天文件」三个原生操作；可手动关闭，仅在聊天界面有效。</p>
        <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:12px;">
          <input type="checkbox" data-tle-setting="scroll-bottom-enabled">
          <span>启用回底侠</span>
        </label>
        <p class="tle-muted">默认开启。离开最新消息位置时显示快速回到底部按钮；AI 回复期间也会显示状态提示。关闭后移除按钮并停止相关滚动与生成事件监听。</p>
        <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:12px;">
          <input type="checkbox" data-tle-setting="chat-fade-enabled">
          <span>启用渐隐侠 · 上下透明渐隐</span>
        </label>
        <p class="tle-muted">默认关闭。自动识别 #bg1 壁纸与 html/body 主题 CSS 背景：主题明确设置 CSS 背景图（包括渐变）时优先透出主题背景；普通底色下仍优先镜像可见壁纸。主题切换后自动重新识别，保留消息毛玻璃与上下透明渐隐，不覆盖主题装饰。</p>
        <label class="tle-row" style="justify-content:flex-start;gap:10px;margin:10px 0 0 24px;">
          <input type="checkbox" data-tle-setting="chat-fade-bottom-padding">
          <span>增加最新消息免遮挡留白（70px）</span>
        </label>
        <p class="tle-muted" style="margin-left:24px;">默认勾选。仅在渐隐侠开启时，为 #chat 增加 padding-block-end: 70px；取消勾选即可关闭这段额外留白。</p>
        <small class="tle-muted" data-tle-fade-status aria-live="polite">渐隐侠默认关闭。</small>
          </div>
        </div>
      </section>
      <section class="tle-section">
        <div class="tle-select-heading">
          <strong>导航栏样式</strong>
          <label class="tle-muted" for="tle-navigation-mode">显示模式</label>
        </div>
        <select class="tle-section-select" id="tle-navigation-mode" data-tle-setting="navigation-mode">
          <option value="icons">极简：仅图标</option>
          <option value="labels">标准：图标 + 文字</option>
          <option value="info">完整：图标 + 文字 + 信息站</option>
        </select>
        <p class="tle-muted">极简模式固定为窄侧栏。完整模式下，信息站由下方总开关和各项复选框控制。导航图标透明度按主题原样显示；仅在“兼容性修复”开启时才会覆盖。</p>
        <label class="tle-row" style="justify-content:flex-start;gap:10px;margin:12px 0 4px;">
          <input type="checkbox" data-tle-setting="global-search">
          <span>启用整理侠导航入口（所有导航模式显示）</span>
        </label>
        <p class="tle-muted">整理侠现在是独立导航项：默认打开原全局搜索，也可切换到资源管理。搜索与资源整理共用同一个搜索框；关闭此选项会隐藏导航入口。</p>
        <div class="tle-info-width-setting">
          <label for="tle-info-nav-width">导航栏宽度（PC / 平板）</label>
          <output data-info-nav-width-value>${infoNavWidth}px</output>
          <input id="tle-info-nav-width" type="range" min="160" max="420" step="2" value="${infoNavWidth}">
          <small>标准和完整模式可调；≤480px 手机窄屏固定为 85dvw，右侧保留空白用于收起导航。</small>
        </div>
      </section>
      <section class="tle-section">
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header interactable" tabindex="0" role="button">
            <b>侧栏信息站设置</b>
            <div class="fa-solid fa-circle-chevron-down inline-drawer-icon down interactable" aria-hidden="true"></div>
          </div>
          <div class="inline-drawer-content">
            <p class="tle-muted">信息站由上方导航栏展示模式控制：选择「完整：图标 + 文字 + 信息站」即可开启；切换到极简或标准模式会自动关闭。首次使用时，所有可用项目默认勾选「显示」及支持的「快切 / 跳转」；不需要的项目可在下方取消。当前角色世界书仅支持跳转。</p>
            <div class="tle-info-settings" data-tle-info-settings></div>
            <p class="tle-muted">快切：点击信息打开居中选择弹窗；右侧箭头仍可跳转。分组整理与批量删除统一进入侧边导航栏「整理侠」。User 身份切换已移至导航顶部的 Hello 问候按钮。</p>
            <div class="tle-optional-actions">
              <button type="button" class="menu_button" data-tle-companion-open="new">配套侠 · 保存当前</button>
              <button type="button" class="menu_button" data-tle-companion-open="manage">配套侠 · 管理方案</button>
            </div>
          </div>
        </div>
      </section>
      <section class="tle-section" data-tle-optional-wallpaper>
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header interactable" tabindex="0" role="button">
            <b>可选功能包</b>
            <div class="fa-solid fa-circle-chevron-down inline-drawer-icon down interactable" aria-hidden="true"></div>
          </div>
          <div class="inline-drawer-content">
            <p class="tle-muted">按需下载独立脚本，安装到酒馆助手的全局脚本库。未安装的功能不会执行；安装后仍可在酒馆助手中独立管理。</p>
            <div class="tle-optional-package-list">
              ${optionalCardMarkup('wallpaper')}
              ${optionalCardMarkup('override')}
            </div>
          </div>
        </div>
      </section>
      <section class="tle-section" data-tle-fold-settings>
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header interactable" tabindex="0" role="button">
            <b>折叠侠设置</b>
            <div class="fa-solid fa-circle-chevron-down inline-drawer-icon down interactable" aria-hidden="true"></div>
          </div>
          <div class="inline-drawer-content">
            <strong>原生区域折叠</strong>
            <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:10px;">
              <input type="checkbox" data-tle-fold-master>
              <span>启用折叠侠</span>
            </label>
            <p class="tle-muted">仅为勾选的区域增加酒馆原生折叠标题。默认全部关闭；不修改内部控件值、事件或设置逻辑。</p>
            <div class="tle-fold-options">
              <strong>用户设置</strong>
              <label class="tle-row"><input type="checkbox" data-tle-fold-option="user-theme-toggles">界面行为设置（19 项复选框）</label>
              <label class="tle-row"><input type="checkbox" data-tle-fold-option="user-character">角色处理</label>
              <label class="tle-row"><input type="checkbox" data-tle-fold-option="user-misc">杂项</label>
              <label class="tle-row"><input type="checkbox" data-tle-fold-option="user-chat">聊天/消息处理</label>
              <strong>对话补全预设</strong>
              <label class="tle-row"><input type="checkbox" data-tle-fold-option="preset-model-settings">模型与请求选项（续写预填充、思维链、推理强度等）</label>
            </div>
          </div>
        </div>
      </section>
      <section class="tle-section">
        <strong>布局模块</strong>
        <div class="tle-row"><span>预设双栏工作区</span><span data-tle-preset-status>等待预设面板</span></div>
        <div class="tle-row"><span>角色浏览 / 编辑双栏</span><span data-tle-character-status>等待角色面板</span></div>
      </section>
      <section class="tle-section" data-tle-engine-diagnostics>
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header interactable" tabindex="0" role="button" aria-expanded="false">
            <b>引擎体检仪</b>
            <div class="fa-solid fa-circle-chevron-down inline-drawer-icon down interactable" aria-hidden="true"></div>
          </div>
          <div class="inline-drawer-content" style="display:none;">
            <label class="tle-row" style="justify-content:flex-start;gap:10px;margin-top:10px;">
              <input type="checkbox" data-tle-setting="diagnostic-mode">
              <span>诊断模式（开启后显示悬浮诊断按钮）</span>
            </label>
            <p class="tle-muted">正常模式不显示悬浮按钮，也不监听页面运行错误。仅在诊断模式开启期间记录最近 30 条错误；关闭后立即停止监听并移除悬浮按钮。</p>
            <p class="tle-muted">悬浮按钮单击即可采集并复制完整报告。报告包含设备/宿主/视口、TLE 模块、斜杠命令接口、布局层级与近期错误；不会收集聊天正文、提示词、角色设定、表单内容或密钥。</p>
            <div class="tle-action-group">
              <button class="tle-action" type="button" data-tle-action="start-performance-sample">开始性能采样</button>
              <button class="tle-action" type="button" data-tle-action="stop-performance-sample" disabled>停止并导出性能报告</button>
            </div>
            <p class="tle-muted" data-tle-performance-status aria-live="polite">性能采样默认关闭；开启后统计全部已交付长帧的脚本来源、函数、执行入口和布局耗时，以及 TLE 已埋点同步工作。浏览器未提供归因时保留未知；不读取聊天内容。</p>
            <div class="tle-action-group">
              <button class="tle-action" type="button" data-tle-action="copy-diagnostic">复制诊断报告</button>
              <button class="tle-action" type="button" data-tle-action="open-debugger">打开调试台</button>
              <button class="tle-action" type="button" data-tle-action="clear-diagnostic-errors">清空错误记录</button>
            </div>
            <p class="tle-muted" data-tle-diagnostic-status aria-live="polite">错误记录仅保存在当前页面内存中，最多保留最近 30 条。</p>
            <strong>宿主环境</strong>
            <div class="tle-row"><span>iframe 宿主访问</span><span>已连接</span></div>
            <div class="tle-row"><span>主页面 document</span><span>已连接</span></div>
          </div>
        </div>
      </section>
      <footer class="tle-muted tle-author-credit" aria-label="TLE 作者署名"><small>小松鼠 &amp; ChatGPT（小松7） · Tavern Layout Engine</small></footer>
    `;
    // The control panel owns its lifecycle; native TT drawers may be parked.
    HOST_DOC.body.appendChild(panel);
    state.panel = panel;
    // The newly created panel already contains the canonical native drawer markup.
    void refreshModuleHealth();
    updateGalleryHomeVersionLabel();
    ensureCompatibilitySection(panel);
    const recordPreviewInput = panel.querySelector('[data-tle-setting="record-preview-enabled"]');
    if (recordPreviewInput) recordPreviewInput.checked = recordPreviewEnabled;
    const pcHamburgerInput = panel.querySelector('[data-tle-setting="pc-hamburger"]');
    if (pcHamburgerInput) pcHamburgerInput.checked = pcHamburgerEnabled;
    const edgeSwipeInput = panel.querySelector('[data-tle-setting="nav-edge-swipe"]');
    if (edgeSwipeInput) {
      edgeSwipeInput.checked = navEdgeSwipeEnabled;
      edgeSwipeInput.disabled = false;
      edgeSwipeInput.title = isAndroidHost()
        ? '安卓实验功能：可能与系统返回、系统导航冲突'
        : (!supportsTouchNavSwipe()
            ? 'PC 可用移动设备模拟模式发送 touch 事件测试；普通鼠标拖动不触发'
            : '');
    }
    const chatShortcutDestinationInput = panel.querySelector('[data-tle-setting="chat-shortcut-destination"]');
    if (chatShortcutDestinationInput) chatShortcutDestinationInput.value = chatShortcutDestination;
    const chatToolsEnabledInput = panel.querySelector('[data-tle-setting="chat-tools-enabled"]');
    if (chatToolsEnabledInput) chatToolsEnabledInput.checked = chatToolsEnabled;
    const maskHeroEnabledInput = panel.querySelector('[data-tle-setting="mask-hero-enabled"]');
    if (maskHeroEnabledInput) maskHeroEnabledInput.checked = maskHeroEnabled;
    const chatQuickActionsEnabledInput = panel.querySelector('[data-tle-setting="chat-quick-actions-enabled"]');
    if (chatQuickActionsEnabledInput) chatQuickActionsEnabledInput.checked = chatQuickActionsEnabled;
    const chatFadeEnabledInput = panel.querySelector('[data-tle-setting="chat-fade-enabled"]');
    if (chatFadeEnabledInput) chatFadeEnabledInput.checked = chatFadeEnabled;
    const scrollBottomEnabledInput = panel.querySelector('[data-tle-setting="scroll-bottom-enabled"]');
    if (scrollBottomEnabledInput) scrollBottomEnabledInput.checked = scrollBottomEnabled;
    const chatFadeBottomPaddingInput = panel.querySelector('[data-tle-setting="chat-fade-bottom-padding"]');
    if (chatFadeBottomPaddingInput) chatFadeBottomPaddingInput.checked = chatFadeBottomPaddingEnabled;
    const modeInput = panel.querySelector('[data-tle-setting="navigation-mode"]');
    if (modeInput) modeInput.value = navigationMode;
    applyNavIconOpacity();
    const diagnosticModeInput = panel.querySelector('[data-tle-setting="diagnostic-mode"]');
    if (diagnosticModeInput) diagnosticModeInput.checked = diagnosticMode;
    const globalSearchInput = panel.querySelector('[data-tle-setting="global-search"]');
    if (globalSearchInput) globalSearchInput.checked = globalSearchEnabled;
    renderInfoSettings();
    optionalRefreshUI();
    overrideRefresh();
    syncFoldSettingsUI();
    applyOptionalFolds();
    applyInfoNavWidth();
    applyGlobalSearchAvailability();
    applyEngineHubMode();
    return panel;
  }

  function isMobileViewport() {
    return HOST_WIN.matchMedia('(max-width: 1000px)').matches;
  }

  function supportsHamburgerNavigation() {
    return isMobileViewport() || pcHamburgerEnabled;
  }

  function usesHamburger() {
    return supportsHamburgerNavigation() && !state.mobileNav.docked;
  }

  function updateDockToggle() {
    const button = state.mobileNav.dockToggle;
    if (!button) return;
    const docked = Boolean(state.mobileNav.docked);
    const hidden = !(supportsHamburgerNavigation() || docked);
    const pressed = String(docked), label = docked ? '取消停靠侧边导航栏' : '停靠侧边导航栏';
    const title = docked ? '停靠侠：已停靠，点击取消停靠' : '停靠侠：固定侧边导航栏';
    if (button.hidden !== hidden) button.hidden = hidden;
    if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
    if (button.title !== title) button.title = title;
    if (button.classList.contains('active') !== docked) button.classList.toggle('active', docked);
  }

  function setNavigationDocked(docked) {
    const next = Boolean(docked);
    if (state.mobileNav.docked === next) return;
    state.mobileNav.docked = next;
    try { HOST_WIN.localStorage.setItem(NAV_DOCKED_KEY, String(next)); } catch {}
    HOST_DOC.body.toggleAttribute('data-tle-docked', next);
    // A dock-state change always closes the floating engine/search surfaces.
    closeGlobalSearch();
    setPanelOpen(false);
    setMobileNavOpen(false);
    updateDockToggle();
  }

  function closeMobileNativeDrawers() {
    // When the hamburger reveals the navigation rail, close the currently
    // expanded native drawer instead of merely hiding it with visibility.
    // Keeping an openDrawer alive underneath the rail can leave native
    // backdrop/blur layers composited on iOS Safari after the transition.
    const openDrawers = HOST_DOC.querySelectorAll(
      '#top-settings-holder > .drawer > .drawer-content.openDrawer:not(.pinnedOpen)'
    );
    for (const content of openDrawers) {
      const drawer = content.closest('.drawer');
      const icon = drawer?.querySelector(':scope > .drawer-toggle .drawer-icon');
      if (icon) icon.click();
    }
  }

  function updateWorkspaceHeader() {
    const header = state.workspaceHeader;
    if (!header) return;
    const name = String(getCurrentPersonaInfo() || '').trim() || 'User';
    const greeting = header.querySelector('[data-tle-greeting-text]');
    const greetingText = `Hello, ${name}.`;
    if (greeting && greeting.textContent !== greetingText) greeting.textContent = greetingText;
    updateDockToggle();
  }

  function setMobileNavOpen(open, preserveDrawer = false) {
    const mode = usesHamburger();
    const nextOpen = mode && Boolean(open);

    // On mobile, returning to navigation must dismiss the native drawer
    // through SillyTavern's own handler before exposing the rail. Do not leave
    // hidden .openDrawer panels or their backdrop effects mounted underneath.
    if (nextOpen && isMobileViewport()) closeMobileNativeDrawers();

    if (!nextOpen && !preserveDrawer) closeGlobalSearch();
    state.mobileNav.open = nextOpen;
    const body = HOST_DOC.body;
    body.toggleAttribute('data-tle-docked', state.mobileNav.docked);
    if (mode) body.dataset.tleOverlay = state.mobileNav.open ? 'open' : 'closed';
    else delete body.dataset.tleOverlay;

    const button = state.mobileNav.toggle;
    if (button) {
      button.hidden = !mode;
      button.setAttribute('aria-expanded', String(state.mobileNav.open));
      button.setAttribute('aria-label', state.mobileNav.open ? '收起导航' : '展开导航');
      button.innerHTML = state.mobileNav.open
        ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i>'
        : '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
      const actions = state.workspaceHeader?.querySelector('.tle-workspace-actions');
      if (state.mobileNav.open && actions) actions.appendChild(button);
      else body.appendChild(button);
    }

    updateWorkspaceHeader();
    if (!state.mobileNav.open && mode) setPanelOpen(false);
  }

  // Opt-in touch navigation. Android is experimental and NEVER bypasses system Back.
  // iPadOS desktop UA is recognized only with multi-touch, excluding normal Macs.
  function isIOSHost() {
    const nav = HOST_WIN.navigator;
    const ua = String(nav?.userAgent || '');
    const platform = String(nav?.platform || '');
    if (/Android/i.test(ua) || /Android/i.test(platform)) return false;
    return /iPhone|iPad|iPod/i.test(ua) ||
      /iPhone|iPad|iPod/i.test(platform) ||
      (/Macintosh/i.test(ua) && /MacIntel/i.test(platform) &&
        Number(nav?.maxTouchPoints || 0) > 1);
  }

  function isAndroidHost() {
    const nav = HOST_WIN.navigator;
    const ua = String(nav?.userAgent || '');
    const platform = String(nav?.userAgentData?.platform || nav?.platform || '');
    return (/Android/i.test(ua) || /Android/i.test(platform)) &&
      ('ontouchstart' in HOST_WIN || Number(nav?.maxTouchPoints || 0) > 0);
  }
  function supportsTouchNavSwipe() {
    return isIOSHost() || isAndroidHost();
  }

  function nativeGestureCheckbox() {
    const checkbox = HOST_DOC.getElementById('gestures-checkbox') ||
      HOST_DOC.querySelector('input#gestures-checkbox');
    return checkbox?.tagName?.toLowerCase() === 'input' && checkbox.type === 'checkbox' ? checkbox : null;
  }
  // Native settings can be available before TT mounts the corresponding drawer.
  function getNativeGestureSetting() {
    try {
      const context = HOST_WIN.SillyTavern?.getContext?.();
      const power = context?.powerUserSettings;
      if (typeof power?.gestures === 'boolean' && typeof context.saveSettingsDebounced === 'function') {
        return { context, power };
      }
    } catch {}
    return null;
  }
  function readNativeGestureChecked() {
    return nativeGestureCheckbox()?.checked ?? getNativeGestureSetting()?.power.gestures ?? nativeGestureLastKnown;
  }
  function reportNativeGestureSync(message = '') {
    const label = state.panel?.querySelector('[data-tle-native-gesture-status]');
    if (!label) return;
    label.hidden = !message;
    label.textContent = message;
  }
  function setNativeGestureChecked(checked) {
    const checkbox = nativeGestureCheckbox();
    if (!checkbox) {
      const setting = getNativeGestureSetting();
      if (!setting) return false;
      const previous = setting.power.gestures;
      if (previous === checked) return true;
      try {
        setting.power.gestures = checked;
        if (setting.power.gestures !== checked) return false;
        setting.context.saveSettingsDebounced();
        nativeGestureLastKnown = checked;
        return true;
      } catch {
        try { setting.power.gestures = previous; } catch {}
        return false;
      }
    }
    if (checkbox.checked === checked) return true;
    // ST listens to this exact change event to update power_user.gestures AND
    // saveSettingsDebounced(); changing .checked alone would not persist.
    checkbox.checked = checked;
    checkbox.dispatchEvent(new HOST_WIN.Event('change', { bubbles:true }));
    nativeGestureLastKnown = checkbox.checked;
    return checkbox.checked === checked;
  }
  function syncNativeGesturesForSwipe() {
    // Changes ONLY ST's own Gestures checkbox; NEVER touches OS Back/navigation.
    // Also supported in desktop DevTools touch emulation; never requires OS checks.
    const checkbox = nativeGestureCheckbox();
    const setting = checkbox ? null : getNativeGestureSetting();
    const actual = checkbox?.checked ?? setting?.power.gestures;
    if (typeof actual !== 'boolean') {
      const pending = getStoredBool(NAV_NATIVE_GESTURE_RESTORE_KEY, false);
      reportNativeGestureSync(navEdgeSwipeEnabled
        ? (nativeGestureLastKnown === true ? '原生翻页此前处于开启状态；等待原生设置加载。' : '原生手势控件暂不可见；TLE 滑屏仍可用，控件加载后自动同步。若原生翻页仍开启，请先手动关闭。')
        : (pending ? '等待原生手势控件加载后恢复原设置。' : ''));
      return false;
    }
    nativeGestureLastKnown = actual;
    if (navEdgeSwipeEnabled) {
      if (actual) {
        // Store the marker BEFORE triggering ST's debounced setting save.
        // Preserve an earlier marker across reloads and TLE Core upgrades.
        try { HOST_WIN.localStorage.setItem(NAV_NATIVE_GESTURE_RESTORE_KEY, 'true'); } catch {}
        if (!setNativeGestureChecked(false)) {
          reportNativeGestureSync('未能关闭酒馆原生翻页手势，请检查设置。');
          return false;
        }
      }
      const off = readNativeGestureChecked() === false;
      reportNativeGestureSync(off
        ? (checkbox ? '已同步：酒馆原生左右翻页手势已关闭。' : '已同步：通过酒馆设置接口关闭原生左右翻页手势。')
        : '同步失败：酒馆原生左右翻页仍然开启。');
      return off;
    }
    // Restore only when TLE itself disabled a previously enabled setting.
    const restore = getStoredBool(NAV_NATIVE_GESTURE_RESTORE_KEY, false);
    if (restore && !setNativeGestureChecked(true)) {
      reportNativeGestureSync('原生翻页手势尚未恢复，请检查酒馆用户设置。');
      return false;
    }
    try { HOST_WIN.localStorage.removeItem(NAV_NATIVE_GESTURE_RESTORE_KEY); } catch {}
    reportNativeGestureSync(restore ? '已同步：酒馆原生左右翻页手势已恢复。'
      : 'TLE 已关闭，酒馆原生手势设置保持原样。');
    return true;
  }
  let navEdgeSwipeAbort = null;
  let nativeGestureLastKnown = null;
  let nativeGestureMountObserver = null;
  let nativeGestureObserved = null;
  let nativeGestureRetryTimer = 0;
  function stopNativeGestureRetry() {
    HOST_WIN.clearTimeout(nativeGestureRetryTimer);
    nativeGestureRetryTimer = 0;
  }
  function watchNativeGestureMount() {
    stopNativeGestureRetry();
    nativeGestureMountObserver?.disconnect();
    nativeGestureMountObserver = null;
    nativeGestureObserved = nativeGestureCheckbox();
    if (!navEdgeSwipeEnabled && !getStoredBool(NAV_NATIVE_GESTURE_RESTORE_KEY, false)) return;
    nativeGestureMountObserver = new HOST_WIN.MutationObserver(() => {
      if (state.destroyed) return;
      const current = nativeGestureCheckbox();
      if (current === nativeGestureObserved) return;
      nativeGestureObserved = current;
      if (current) syncNativeGesturesForSwipe();
      if (!navEdgeSwipeEnabled && !getStoredBool(NAV_NATIVE_GESTURE_RESTORE_KEY, false)) {
        nativeGestureMountObserver?.disconnect();
        nativeGestureMountObserver = null;
      }
    });
    nativeGestureMountObserver.observe(HOST_DOC.body, {childList:true, subtree:true});
    // Bounded retry covers delayed host context initialization without polling forever.
    if (!nativeGestureObserved && !getNativeGestureSetting()) {
      let attempts = 0;
      const retry = () => {
        nativeGestureRetryTimer = 0;
        if (state.destroyed || (!navEdgeSwipeEnabled && !getStoredBool(NAV_NATIVE_GESTURE_RESTORE_KEY, false))) return;
        if (nativeGestureCheckbox() || getNativeGestureSetting()) {
          nativeGestureObserved = nativeGestureCheckbox();
          syncNativeGesturesForSwipe();
          return;
        }
        if (++attempts < 20) nativeGestureRetryTimer = HOST_WIN.setTimeout(retry, 500);
      };
      nativeGestureRetryTimer = HOST_WIN.setTimeout(retry, 500);
    }
  }
  HOST_DOC.addEventListener('change', event => {
    const checkbox = nativeGestureCheckbox();
    if (!checkbox || event.target !== checkbox) return;
    nativeGestureLastKnown = checkbox.checked;
    if (navEdgeSwipeEnabled) reportNativeGestureSync(checkbox.checked
      ? '原生翻页手势已开启；TLE 滑屏暂停以避免冲突。'
      : '已同步：酒馆原生左右翻页手势已关闭。');
  }, {capture:true, signal:state.abort.signal});
  state.abort.signal.addEventListener('abort', () => {
    stopNativeGestureRetry();
    nativeGestureMountObserver?.disconnect();
    nativeGestureMountObserver = null;
    nativeGestureObserved = null;
  }, {once:true});
  function edgeSwipeDirection(start, end, elapsed) {
    if (!start || !end || elapsed > 800 || elapsed < 0) return false;
    const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
    return (start.open ? dx <= -64 : dx >= 64) && Math.abs(dy) <= 38 && Math.abs(dx) >= Math.abs(dy) * 1.8;
  }
  function navEdgeSwipeAllowed() {
    const body = HOST_DOC.body;
    // Do NOT gate by userAgent or touch capability: Chrome DevTools can emit
    // touch events while the host UA still identifies as Windows/macOS.
    if (!navEdgeSwipeEnabled || state.destroyed || !state.active ||
        !usesHamburger() || state.mobileNav.docked) return false;
    if (body.hasAttribute('data-tle-external-surface') || body.classList.contains('tle-global-search-open') || body.classList.contains('tle-quick-modal-open')) return false;
    if (state.panel?.dataset.open === 'true' || state.chatTools.open ||
        HOST_DOC.querySelector('dialog[open], .popup.openDrawer')) return false;
    // A hidden native drawer can retain openDrawer even after TLE closes the rail;
    // its stale class must not permanently block subsequent swipe openings.
    for (const drawer of HOST_DOC.querySelectorAll('.drawer-content.openDrawer:not(.pinnedOpen)')) {
      if (drawer === state.panel || drawer.closest('#top-settings-holder')) continue;
      const computed = HOST_WIN.getComputedStyle(drawer);
      if (drawer.getClientRects().length && computed.display !== 'none' && computed.visibility !== 'hidden') return false;
    }
    // Respect ST if its native gesture was manually switched back on.
    if (readNativeGestureChecked() === true) return false;
    const vv = HOST_WIN.visualViewport;
    if (vv && (vv.scale > 1.05 || vv.height < HOST_DOC.documentElement.clientHeight * .75)) return false;
    // Touching an actual form control is filtered in blockedTarget().
    // A textarea retaining focus after its keyboard closes is not a gesture blocker.
    return true;
  }
  function syncNavEdgeSwipe() {
    navEdgeSwipeAbort?.abort();
    navEdgeSwipeAbort = null;
    // Installing passive touch listeners on desktop is harmless. They only fire
    // for real touchscreens or DevTools mobile/touch emulation, not mouse drags.
    if (state.destroyed) return;
    syncNativeGesturesForSwipe();
    watchNativeGestureMount();
    if (!navEdgeSwipeEnabled) return;
    // The live/cached native state is checked when a gesture actually starts.
    const controller = new HOST_WIN.AbortController();
    navEdgeSwipeAbort = controller;
    const options = { capture: true, passive: true, signal: controller.signal };
    let start = null;
    const clear = () => { start = null; };
    const touchById = (list, id) => Array.from(list || []).find(touch => touch.identifier === id);
    const blockedTarget = target => {
      if (!target?.closest) return true;
      if (target.closest('input, textarea, select, button, a, [contenteditable], pre, code, table, .swipe_left, .swipe_right, [role="slider"], [data-tle-quick-panel], .popup, dialog, #form_sheld')) return true;
      // Check only touched ancestors, only for a candidate gesture; avoid hijacking horizontal content.
      for (let el = target; el && el !== HOST_DOC.body; el = el.parentElement) {
        if (el.scrollWidth <= el.clientWidth + 2) continue;
        const overflow = HOST_WIN.getComputedStyle(el).overflowX;
        if (overflow === 'auto' || overflow === 'scroll') return true;
      }
      return false;
    };
    HOST_DOC.addEventListener('touchstart', event => {
      clear();
      if (!navEdgeSwipeAllowed() || event.touches.length !== 1) return;
      const touch = event.touches[0], open = state.mobileNav.open;
      if (open) {
        if (!event.target?.closest?.('#top-settings-holder')) return;
      } else if (touch.clientX < 0 || touch.clientX > 28) return;
      if (blockedTarget(event.target)) return;
      start = { identifier:touch.identifier, clientX:touch.clientX, clientY:touch.clientY, open, time:HOST_WIN.performance.now() };
    }, options);
    HOST_DOC.addEventListener('touchmove', event => {
      if (!start) return;
      const touch = touchById(event.touches,start.identifier);
      if (event.touches.length !== 1 || !touch) return clear();
      const dx = touch.clientX - start.clientX, dy = touch.clientY - start.clientY;
      if (Math.abs(dy) > 38 || (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.2) || (start.open ? dx > 16 : dx < -16)) clear();
    }, options);
    HOST_DOC.addEventListener('touchend', event => {
      const origin = start;
      clear();
      if (!origin || event.touches.length || !navEdgeSwipeAllowed() || origin.open !== state.mobileNav.open) return;
      const touch = touchById(event.changedTouches, origin.identifier);
      if (edgeSwipeDirection(origin, touch, HOST_WIN.performance.now() - origin.time)) setMobileNavOpen(!origin.open);
    }, options);
    HOST_DOC.addEventListener('touchcancel', clear, options);
    HOST_WIN.addEventListener('blur', clear, options);
    state.abort.signal.addEventListener('abort', () => controller.abort(), { once:true, signal:controller.signal });
  }
  function setNavEdgeSwipeEnabled(enabled) {
    navEdgeSwipeEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(NAV_EDGE_SWIPE_KEY, String(navEdgeSwipeEnabled)); } catch {}
    // The native setting is synchronized once by syncNavEdgeSwipe.
    syncNavEdgeSwipe();
  }

  const drawerLabels = {
    'left-nav-panel': '预设管理',
    rm_api_block: 'API 连接配置',
    AdvancedFormatting: '高级格式化设置',
    WorldInfo: '世界/知识书',
    'user-settings-block': '用户设置',
    Backgrounds: '背景',
    'bg-menu': '背景',
    rm_extensions_block: '扩展程序',
    extensions_settings: '扩展程序',
    PersonaManagement: '用户设定管理',
    'right-nav-panel': '角色管理',
  };
  const drawerButtonLabels = {
    'leftNavDrawer': '预设管理',
    'WI-SP-button': '世界/知识书',
    'backgrounds-button': '背景',
    'extensions-settings-button': '扩展程序',
    'persona-management-button': '用户设定管理',
    'rightNavHolder': '角色管理',
    'tle-organizer-entry': '整理侠',
  };
  const drawerFallbackLabels = ['预设管理', 'API 连接配置', '高级格式化设置', '世界/知识书',
    '用户设置', '背景', '扩展程序', '用户设定管理', '角色管理', '整理侠'];

  function getDrawerLabel(drawer, toggle, index, count) {
    const panel = drawer.querySelector(':scope > .drawer-content');
    const known = drawerLabels[panel?.id] || drawerButtonLabels[drawer.id];
    if (known) return known;
    const title = [toggle, toggle.querySelector('.drawer-icon'), drawer, panel]
      .flatMap(el => [el?.getAttribute('aria-label'), el?.getAttribute('title')])
      .find(value => value?.trim())?.trim();
    if (/^(更改背景图片|change background image|backgrounds?)$/i.test(title || '')) return '背景';
    if (/^(user\s*身份|user persona|persona management)$/i.test(title || '')) return '用户设定管理';
    if (/^(世界书|world info|world lore)$/i.test(title || '')) return '世界/知识书';
    return title || (count >= 9 ? drawerFallbackLabels[index] : null) || `导航 ${index + 1}`;
  }

  function ensureNavInfoStation() {
    const holder = HOST_DOC.getElementById('top-settings-holder');
    if (!holder) return null;
    let station = holder.querySelector(':scope > .tle-sidebar-info');
    if (!station) {
      station = HOST_DOC.createElement('section');
      station.className = 'tle-sidebar-info';
      station.setAttribute('aria-label', '侧栏信息站');
      station.hidden = true;
      station.innerHTML = '<hr data-tle-info-divider><div class="tle-info-list" data-tle-info-list></div>';
      holder.appendChild(station);
    }
    station.querySelectorAll('.tle-chat-actions, [data-tle-chat-actions], [data-chat-action-row]').forEach(node => node.remove());
    return station;
  }

  /*
   * Floor-zero clearance is expressed as #chat padding.
   * This preserves the previous 48px + safe-area target without inserting a node
   * into TT's bounded ChatSurface root.
   */
  const FLOOR_ZERO_MEASURING_ATTRIBUTE = 'data-tle-floor-zero-measuring';
  const FLOOR_ZERO_PADDING_BASE_VAR = '--tle-floor-zero-padding-base';
  const FLOOR_ZERO_MESSAGE_MARGIN_VAR = '--tle-floor-zero-message-margin';
  const FLOOR_ZERO_ROW_GAP_VAR = '--tle-floor-zero-row-gap';

  function clearFloorZeroClearance() {
    const body = HOST_DOC.body;
    body?.removeAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE);
    body?.style.removeProperty(FLOOR_ZERO_PADDING_BASE_VAR);
    body?.style.removeProperty(FLOOR_ZERO_MESSAGE_MARGIN_VAR);
    body?.style.removeProperty(FLOOR_ZERO_ROW_GAP_VAR);
    state.floorZeroClearanceChat = null;
  }

  function syncFloorZeroClearance() {
    if (state.destroyed) return;

    const body = HOST_DOC.body;
    const chat = HOST_DOC.getElementById('chat');
    if (!body?.hasAttribute('data-tle-nav') || !chat) {
      clearFloorZeroClearance();
      return;
    }

    // Read all geometry before restoring the measuring attribute. Restoring it
    // between computed-style reads invalidated style/layout a second time.
    const residentMessage = chat.querySelector(':scope > .mes');
    const wasMeasuring = body.hasAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE);
    if (!wasMeasuring) body.setAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE, '');
    let basePadding = 0, messageMargin = 0, rowGap = 0;
    try {
      const chatStyle = HOST_WIN.getComputedStyle(chat);
      const parsedPadding = Number.parseFloat(chatStyle.paddingBlockStart || chatStyle.paddingTop || '0');
      basePadding = Number.isFinite(parsedPadding) ? parsedPadding : 0;
      const display = chatStyle.display || '';
      const isGrid = display === 'grid' || display === 'inline-grid';
      const isFlexColumn = display.includes('flex') && chatStyle.flexDirection.startsWith('column');
      const parsedRowGap = Number.parseFloat(chatStyle.rowGap || chatStyle.gap || '0');
      rowGap = (isGrid || isFlexColumn) && Number.isFinite(parsedRowGap) ? parsedRowGap : 0;
      // TT may virtualize floor 0 out of the DOM; use the first resident message.
      if (residentMessage) {
        const messageStyle = HOST_WIN.getComputedStyle(residentMessage);
        const parsedMargin = Number.parseFloat(messageStyle.marginBlockStart || messageStyle.marginTop || '0');
        messageMargin = Number.isFinite(parsedMargin) ? parsedMargin : 0;
      }
    } finally {
      if (!wasMeasuring) body.removeAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE);
    }

    for (const [property, value] of [
      [FLOOR_ZERO_PADDING_BASE_VAR, basePadding + 'px'],
      [FLOOR_ZERO_MESSAGE_MARGIN_VAR, messageMargin + 'px'],
      [FLOOR_ZERO_ROW_GAP_VAR, rowGap + 'px'],
    ]) {
      if (body.style.getPropertyValue(property) !== value) {
        body.style.setProperty(property, value);
      }
    }
    state.floorZeroClearanceChat = chat;
  }

  function queueFloorZeroClearanceSync() {
    if (state.destroyed || state.floorZeroClearanceFrame) return;
    state.floorZeroClearanceFrame = HOST_WIN.requestAnimationFrame(performanceSampler.wrapCallback('core.floor-zero.frame', () => {
      state.floorZeroClearanceFrame = 0;
      syncFloorZeroClearance();
    }));
  }

  function syncRail() {
    const holder = HOST_DOC.getElementById('top-settings-holder');
    if (!holder) return;

    const station = ensureNavInfoStation();
    const nativeDrawers = [...holder.querySelectorAll(':scope > .drawer')]
      .filter(drawer => drawer !== state.organizerEntry);
    const lastNativeDrawer = nativeDrawers.at(-1);
    const organizerPosition = lastNativeDrawer ? lastNativeDrawer.nextSibling : station;
    if (state.organizerEntry && state.organizerEntry !== organizerPosition) {
      holder.insertBefore(state.organizerEntry, organizerPosition);
    }
    if (station.previousElementSibling !== state.organizerEntry) {
      holder.insertBefore(station, state.organizerEntry?.nextSibling || null);
    }
    if (station.nextElementSibling !== state.navEntry) {
      holder.insertBefore(state.navEntry, station.nextSibling);
    }

    const allDrawers = [...holder.querySelectorAll(':scope > .drawer')];
    const drawers = allDrawers.filter(drawer => !drawer.hidden);
    // A replacement holder can arrive before its native children. Leave the
    // native UI alone until at least one original Tavern drawer is present.
    if (!allDrawers.some(drawer => drawer !== state.organizerEntry && drawer.querySelector(':scope > .drawer-toggle'))) return;

    HOST_DOC.body.dataset.tleNav = navigationMode;
    const count = String(drawers.length);
    if (HOST_DOC.body.style.getPropertyValue('--tle-rows') !== count) {
      HOST_DOC.body.style.setProperty('--tle-rows', count);
      HOST_DOC.body.style.setProperty('--tle-half-rows', String(Math.ceil(drawers.length / 2)));
    }
    HOST_DOC.body.toggleAttribute('data-tle-compact', drawers.length >= 10 || HOST_WIN.innerHeight < 415);

    for (const [index, drawer] of drawers.entries()) {
      const toggle = drawer.querySelector(':scope > .drawer-toggle');
      if (!toggle) continue;
      let label = drawer.querySelector(':scope > .tle-drawer-label');
      if (!label) {
        label = HOST_DOC.createElement('span');
        label.className = 'tle-drawer-label';
        label.setAttribute('role', 'button');
        label.tabIndex = 0;
        drawer.appendChild(label);
      }
      const name = getDrawerLabel(drawer, toggle, index, drawers.length);
      if (label.textContent !== name) label.textContent = name;
    }

    if (state.workspaceHeader && holder.firstElementChild !== state.workspaceHeader) {
      holder.prepend(state.workspaceHeader);
    }
    updateWorkspaceHeader();
    syncFloorZeroClearance();
  }


  const CHAT_SHORTCUT_OVERLAY_SELECTOR = [
    '.drawer-content.openDrawer:not([data-tle-quick-panel])',
    '#completion_prompt_manager_popup',
    '.popup:not([data-tle-chat-tools-panel])',
    '.modal',
    '.modal-overlay',
    '.ui-dialog',
    '.swal2-container',
    '[role="dialog"]:not([data-tle-quick-panel]):not([data-tle-chat-tools-panel])',
  ].join(',');

  function isActuallyVisible(element, elementStyle = null, elementRect = null) {
    if (!element || element.hidden) return false;
    const initialStyle = elementStyle || HOST_WIN.getComputedStyle(element);
    if (initialStyle.visibility !== 'visible') return false;
    let node = element;
    while (node && node !== HOST_DOC) {
      const style = node === element ? initialStyle : HOST_WIN.getComputedStyle(node);
      if (style.display === 'none' || (style.opacity !== '' && Number(style.opacity) === 0)) {
        return false;
      }
      node = node.parentElement;
    }
    const rect = elementRect || element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function hasOpenChatOverlay() {
    // Drawer state is represented by the host's own openDrawer class.
    if (HOST_DOC.querySelector('.drawer-content.openDrawer:not([data-tle-quick-panel])')) return true;

    // Other modal/popup systems do not necessarily use drawer classes.
    for (const candidate of HOST_DOC.querySelectorAll(
      '#completion_prompt_manager_popup, .popup:not([data-tle-chat-tools-panel]), .modal, .modal-overlay, .ui-dialog, .swal2-container, [role="dialog"]:not([data-tle-chat-tools-panel])'
    )) {
      if (isActuallyVisible(candidate)) return true;
    }
    return false;
  }

  const TLE_OWNED_OVERLAY_SELECTOR = [
    `#${ID.chatShortcut}`,
    `#${ID.chatToolsButton}`,
    `#${ID.chatToolsPanel}`,
    `#${ID.nav}`,
    `#${ID.organizerEntry}`,
    `#${ID.panel}`,
    `#${ID.workspaceHeader}`,
    `#${ID.mobileToggle}`,
    `#${ID.dockToggle}`,
    `#${ID.diagnosticButton}`,
    `#${ID.scrollBottom}`,
    '#tle-global-search-panel',
    '#tle-mobile-debugger',
    '#tle-quick-picker',
  ].join(',');

  function isTleOwnedOverlayElement(element) {
    return Boolean(
      element?.matches?.(TLE_OWNED_OVERLAY_SELECTOR) ||
      element?.closest?.(TLE_OWNED_OVERLAY_SELECTOR)
    );
  }

  function isViewportCoveringFixedSurface(element, viewportWidth, viewportHeight) {
    if (!element || element.id === 'bg1' || element.closest?.('#bg1') ||
        isTleOwnedOverlayElement(element)) return false;

    const style = HOST_WIN.getComputedStyle(element);
    if (
      style.position !== 'fixed' ||
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      Number(style.opacity || 1) <= 0.01
    ) return false;

    const rect = element.getBoundingClientRect();
    const horizontalTolerance = Math.max(8, viewportWidth * 0.08);
    const verticalTolerance = Math.max(8, viewportHeight * 0.08);

    // The fixed surface must cover almost the entire viewport, not merely
    // be a small floating widget or an ordinary dropdown.
    return (
      rect.width >= viewportWidth * 0.84 &&
      rect.height >= viewportHeight * 0.84 &&
      rect.left <= horizontalTolerance &&
      rect.top <= verticalTolerance &&
      rect.right >= viewportWidth - horizontalTolerance &&
      rect.bottom >= viewportHeight - verticalTolerance &&
      isActuallyVisible(element, style, rect)
    );
  }

  function isExternalFullscreenSurface(element, viewportWidth, viewportHeight) {
    let node = element;

    while (node && node !== HOST_DOC.body && node !== HOST_DOC.documentElement) {
      if (isViewportCoveringFixedSurface(node, viewportWidth, viewportHeight)) return true;
      node = node.parentElement;
    }

    return false;
  }

  function hasExternalFullscreenSurfaceInShadowTree(shadowRoot, viewportWidth, viewportHeight) {
    if (!shadowRoot?.querySelectorAll) return false;

    // document.elementFromPoint() returns the shadow host, not the element
    // inside its open Shadow DOM. Inspect that root only after the hit-test
    // lands on a shadow host, avoiding a page-wide shadow-tree scan.
    const pendingRoots = [shadowRoot];
    while (pendingRoots.length) {
      const root = pendingRoots.pop();
      for (const candidate of root.querySelectorAll('*')) {
        if (candidate.shadowRoot) pendingRoots.push(candidate.shadowRoot);
        if (isViewportCoveringFixedSurface(candidate, viewportWidth, viewportHeight)) {
          return true;
        }
      }
    }
    return false;
  }

  function hasExternalFullscreenSurfaceAtChatToolsButton() {
    const button = state.chatTools.button;
    if (!button?.isConnected) return false;

    const viewportWidth = HOST_DOC.documentElement.clientWidth || HOST_WIN.innerWidth;
    const viewportHeight = HOST_DOC.documentElement.clientHeight || HOST_WIN.innerHeight;
    if (!viewportWidth || !viewportHeight) return false;

    // Read the actual CSS position so safe-area insets and theme overrides are
    // respected, even while the button is currently hidden.
    const buttonStyle = HOST_WIN.getComputedStyle(button);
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
      state.chatTools.button,
      state.chatShortcut,
      state.chatTools.panel,
    ].filter(element => element?.isConnected);
    const inspectHit = hit => Boolean(hit && (
      isExternalFullscreenSurface(hit, viewportWidth, viewportHeight) ||
      hasExternalFullscreenSurfaceInShadowTree(hit.shadowRoot, viewportWidth, viewportHeight)
    ));

    // Inspect the actual hit stack in paint order, ignoring only the same
    // three TLE controls as the legacy fallback. Do not look behind an
    // unrelated host surface or toggle inline styles on every refresh.
    if (typeof HOST_DOC.elementsFromPoint === 'function') {
      try {
        const hits = HOST_DOC.elementsFromPoint(x, y);
        for (const hit of hits) {
          if (temporarilyDisabled.some(control => control === hit || control.contains(hit))) continue;
          return inspectHit(hit);
        }
        return false;
      } catch {
        // Older or incomplete host implementations retain the legacy path.
      }
    }

    // Compatibility fallback: restore the exact original inline declarations.
    const previousPointerEvents = temporarilyDisabled.map(element => ({
      element,
      value: element.style.getPropertyValue('pointer-events'),
      priority: element.style.getPropertyPriority('pointer-events'),
    }));

    try {
      for (const element of temporarilyDisabled) {
        element.style.setProperty('pointer-events', 'none', 'important');
      }

      return inspectHit(HOST_DOC.elementFromPoint(x, y));
    } catch (error) {
      // Hit-testing is an enhancement; failure must not break chat controls.
      return false;
    } finally {
      for (const previous of previousPointerEvents) {
        if (previous.value) {
          previous.element.style.setProperty('pointer-events', previous.value, previous.priority);
        } else {
          previous.element.style.removeProperty('pointer-events');
        }
      }
    }
  }

  function queueChatShortcutRefresh() {
    if (state.destroyed || state.chatShortcutFrame) return;
    state.chatShortcutFrame = HOST_WIN.requestAnimationFrame(performanceSampler.wrapCallback('core.chat-shortcut.frame', () => {
      state.chatShortcutFrame = 0;
      if (state.destroyed) return;
      const hasOverlay = hasOpenChatOverlay();
      const hasExternalSurface = !hasOverlay && hasExternalFullscreenSurfaceAtChatToolsButton();
      if (HOST_DOC.body.hasAttribute('data-tle-external-surface') !== hasExternalSurface) {
        HOST_DOC.body.toggleAttribute('data-tle-external-surface', hasExternalSurface);
      }
      if (state.chatShortcut && state.chatShortcut.hidden !== !hasOverlay) state.chatShortcut.hidden = !hasOverlay;
      const hasBlockingSurface = hasOverlay || hasExternalSurface;
      const snapshot = hasBlockingSurface ? null : getActiveChatActionContext();
      const hasChatContext = Boolean(snapshot);
      const button = state.chatTools.button;
      if (button) {
        let requiresEllipsis = false;
        if (hasChatContext && !chatToolsEnabled) {
          try { requiresEllipsis = moduleKernel.getAPI('session.shortcuts')?.requiresEllipsisTrigger?.() === true; } catch {}
        }
        const availableValue = String(hasChatContext);
        const enabledValue = String(chatToolsEnabled);
        if (button.dataset.tleChatContextAvailable !== availableValue) button.dataset.tleChatContextAvailable = availableValue;
        if (button.dataset.tleChatToolsEnabled !== enabledValue) button.dataset.tleChatToolsEnabled = enabledValue;
        const hidden = !hasChatContext || (!chatToolsEnabled && !requiresEllipsis);
        if (button.hidden !== hidden) button.hidden = hidden;
      }
      if (!chatToolsEnabled) {
        if (state.chatTools.open) closeChatTools(false);
        return;
      }
      const shouldShowTools = hasChatContext;
      if (!shouldShowTools) {
        if (state.chatTools.open) closeChatTools(false);
      } else if (state.chatTools.open) {
        if (state.chatTools.chatKey && state.chatTools.chatKey !== snapshot.chatKey) closeChatTools(false);
        else state.chatTools.chatKey = snapshot.chatKey;
      }
    }));
  }
  /* TLE_CHAT_FADE_CORE_START */
  /* TLE_CHAT_FADE_ENGINE_START */
// TLE Chat Fade Engine — authoritative source for Core fallback and remote module.
// Preserves wallpaper mirroring, CSS-only theme backgrounds, observer rebinding and local settings.
function createTLEChatFadeEngine(HOST_WIN, HOST_DOC, options = {}) {
  if (!HOST_WIN || !HOST_DOC) throw new Error('Chat Fade requires a host window and document.');
  const CHAT_FADE_ENABLED_KEY = 'tle.chatFade.enabled';
  const CHAT_FADE_BOTTOM_PADDING_KEY = 'tle.chatFade.bottomPadding';
  const STYLE_ID = 'tle-chat-fade-engine-style';
  const STYLE_TEXT = "/* Optional Fade Engine: active only when the user enables 渐隐侠. */\n#chat.tle-chat-fade-active {\n  --tle-chat-fade-edge: clamp(28px, 8vh, 76px);\n  -webkit-mask-image: linear-gradient(\n    to bottom,\n    transparent 0,\n    #000 var(--tle-chat-fade-edge),\n    #000 calc(100% - var(--tle-chat-fade-edge)),\n    transparent 100%\n  ) !important;\n  mask-image: linear-gradient(\n    to bottom,\n    transparent 0,\n    #000 var(--tle-chat-fade-edge),\n    #000 calc(100% - var(--tle-chat-fade-edge)),\n    transparent 100%\n  ) !important;\n  -webkit-mask-repeat: no-repeat !important;\n  mask-repeat: no-repeat !important;\n  -webkit-mask-size: 100% 100% !important;\n  mask-size: 100% 100% !important;\n  mask-mode: alpha;\n}\n\n/* Optional latest-message clearance. Applied only while 渐隐侠 is enabled and its sub-option is checked. */\n#chat.tle-chat-fade-bottom-padding {\n  padding-block-end: 70px !important;\n}\n\n/*\n * Wallpaper mirror is painted by a free #chat pseudo-element.\n * It never creates a DOM child, so TT's bounded ChatSurface projection stays owned by TT.\n */\n#chat.tle-chat-fade-active.tle-chat-fade-pseudo-before::before,\n#chat.tle-chat-fade-active.tle-chat-fade-pseudo-after::after {\n  content: \"\" !important;\n  position: sticky !important;\n  inset-block-start: 0 !important;\n  order: -2147483648 !important;\n  display: block !important;\n  flex: 0 0 auto !important;\n  align-self: flex-start !important;\n  box-sizing: border-box !important;\n  width: var(--tle-chat-fade-wallpaper-width, 0px) !important;\n  height: var(--tle-chat-fade-wallpaper-height, 0px) !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  margin-block: 0 calc(-1 * var(--tle-chat-fade-wallpaper-height, 0px)) !important;\n  margin-inline: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  overflow: hidden !important;\n  transform: translate(\n    var(--tle-chat-fade-wallpaper-left, 0px),\n    var(--tle-chat-fade-wallpaper-top, 0px)\n  ) !important;\n  z-index: -1 !important;\n  pointer-events: none !important;\n  contain: none !important;\n  background-color: var(--tle-chat-fade-wallpaper-color, transparent) !important;\n  background-image: var(--tle-chat-fade-wallpaper-image, none) !important;\n  background-size: var(--tle-chat-fade-wallpaper-size, auto) !important;\n  background-position: var(--tle-chat-fade-wallpaper-position, 0 0) !important;\n  background-repeat: var(--tle-chat-fade-wallpaper-repeat, repeat) !important;\n  background-attachment: var(--tle-chat-fade-wallpaper-attachment, scroll) !important;\n  background-origin: var(--tle-chat-fade-wallpaper-origin, padding-box) !important;\n  background-clip: var(--tle-chat-fade-wallpaper-clip, border-box) !important;\n  background-blend-mode: var(--tle-chat-fade-wallpaper-blend, normal) !important;\n  filter: var(--tle-chat-fade-wallpaper-filter, none) !important;\n  opacity: var(--tle-chat-fade-wallpaper-opacity, 1) !important;\n  mix-blend-mode: var(--tle-chat-fade-wallpaper-mix, normal) !important;\n}\n\n/* Grid/row layouts use a fixed pseudo-layer and are clipped to the chat viewport. */\n#chat.tle-chat-fade-active.tle-chat-fade-fixed.tle-chat-fade-pseudo-before::before,\n#chat.tle-chat-fade-active.tle-chat-fade-fixed.tle-chat-fade-pseudo-after::after {\n  position: fixed !important;\n  inset: auto !important;\n  left: var(--tle-chat-fade-wallpaper-left, 0px) !important;\n  top: var(--tle-chat-fade-wallpaper-top, 0px) !important;\n  width: var(--tle-chat-fade-wallpaper-width, 0px) !important;\n  height: var(--tle-chat-fade-wallpaper-height, 0px) !important;\n  margin: 0 !important;\n  transform: none !important;\n  clip-path: inset(\n    var(--tle-chat-fade-clip-top, 0px)\n    var(--tle-chat-fade-clip-right, 0px)\n    var(--tle-chat-fade-clip-bottom, 0px)\n    var(--tle-chat-fade-clip-left, 0px)\n  ) !important;\n}\n\n/* Only used when both theme pseudo-elements are occupied and #chat has no image of its own. */\n#chat.tle-chat-fade-active.tle-chat-fade-background-fallback {\n  background-image: var(--tle-chat-fade-wallpaper-image, none) !important;\n  background-size: var(--tle-chat-fade-wallpaper-size, auto) !important;\n  background-position: var(--tle-chat-fade-wallpaper-position, 0 0) !important;\n  background-repeat: var(--tle-chat-fade-wallpaper-repeat, no-repeat) !important;\n  background-attachment: fixed !important;\n  background-origin: var(--tle-chat-fade-wallpaper-origin, padding-box) !important;\n  background-clip: var(--tle-chat-fade-wallpaper-clip, border-box) !important;\n  background-blend-mode: var(--tle-chat-fade-wallpaper-blend, normal) !important;\n}";
  let chatFadeEnabled = Boolean(options.enabled);
  let chatFadeBottomPaddingEnabled = options.bottomPaddingEnabled !== false;
  const state = {
    destroyed: false,
    get panel() {
      try { return typeof options.getPanel === 'function' ? options.getPanel() : null; }
      catch { return null; }
    },
    chatFade: {
      active: false, chat: null, paddingChat: null, bg1: null, pseudo: null,
      renderMode: null, backgroundSource: null,
      wallpaperObserver: null, wallpaperParentObserver: null, wallpaperThemeObserver: null,
      wallpaperParent: null, themeSurface: null, resizeObserver: null, resizeChat: null,
      wallpaperRaf: 0,
    },
  };

  function ensureStyle() {
    let style = HOST_DOC.getElementById(STYLE_ID);
    if (!style) {
      style = HOST_DOC.createElement('style');
      style.id = STYLE_ID;
      style.textContent = STYLE_TEXT;
      (HOST_DOC.head || HOST_DOC.documentElement).appendChild(style);
    }
    return style;
  }

  function removeStyle() {
    HOST_DOC.getElementById(STYLE_ID)?.remove();
  }

  // Optional Fade Engine. No mask, mirror DOM, or wallpaper observer is created
  // unless the user explicitly enables this feature in the TLE settings panel.
  const CHAT_FADE_CLASS = 'tle-chat-fade-active';
  const CHAT_FADE_BOTTOM_PADDING_CLASS = 'tle-chat-fade-bottom-padding';

  function setChatFadeStatus(message) {
    const status = state.panel?.querySelector('[data-tle-fade-status]');
    if (status && status.textContent !== message) status.textContent = message;
  }

  function getChatFadeChat() {
    return HOST_DOC.getElementById('chat');
  }

  function getChatFadeBg1() {
    return HOST_DOC.getElementById('bg1');
  }

  function chatFadeAlphaOf(color) {
    const value = String(color || '').trim();
    const match = value.match(/\/\s*([0-9.]+)\s*\)$/) || value.match(/,\s*([0-9.]+)\s*\)$/);
    return match ? Number(match[1]) : 1;
  }

  function chatFadeIsTransparentColor(color) {
    const value = String(color || '').trim();
    return !value || value === 'transparent' || chatFadeAlphaOf(value) < 0.01;
  }

  function chatFadeHasPaintedBackground(style) {
    if (!style) return false;
    const image = String(style.backgroundImage || '').trim();
    const hasImage = Boolean(image && image !== 'none');
    const hasColor = !chatFadeIsTransparentColor(style.backgroundColor);
    return hasImage || hasColor;
  }

  // 主题明确设置 CSS 背景图（包括渐变）时优先透出主题背景，不复制壁纸镜像覆盖主题。
  function getChatFadePageBackground() {
    const elements = [HOST_DOC.body, HOST_DOC.documentElement];
    for (const element of elements) {
      if (!element) continue;
      let style;
      try {
        style = HOST_WIN.getComputedStyle(element);
      } catch {
        continue;
      }
      if (chatFadeHasPaintedBackground(style)) return { element, style };
    }
    return null;
  }

  function chatFadeSelectBackgroundMode(hasWallpaperImage, pageBackground, hasWallpaperSurface = hasWallpaperImage) {
    const pageHasImage = Boolean(
      pageBackground?.style?.backgroundImage &&
      pageBackground.style.backgroundImage !== 'none'
    );
    // Wallpaper images still win over default document tints; a color-only #bg1
    // must not conceal a deliberate solid-color CSS theme background.
    if (pageHasImage) return 'page';
    if (hasWallpaperImage) return 'wallpaper';
    if (pageBackground) return 'page';
    if (hasWallpaperSurface) return 'wallpaper';
    return 'none';
  }

  const CHAT_FADE_PSEUDO_BEFORE_CLASS = 'tle-chat-fade-pseudo-before';
  const CHAT_FADE_PSEUDO_AFTER_CLASS = 'tle-chat-fade-pseudo-after';
  const CHAT_FADE_FIXED_CLASS = 'tle-chat-fade-fixed';
  const CHAT_FADE_BACKGROUND_FALLBACK_CLASS = 'tle-chat-fade-background-fallback';
  const CHAT_FADE_WALLPAPER_VARIABLES = Object.freeze([
    '--tle-chat-fade-wallpaper-image',
    '--tle-chat-fade-wallpaper-size',
    '--tle-chat-fade-wallpaper-position',
    '--tle-chat-fade-wallpaper-repeat',
    '--tle-chat-fade-wallpaper-attachment',
    '--tle-chat-fade-wallpaper-origin',
    '--tle-chat-fade-wallpaper-clip',
    '--tle-chat-fade-wallpaper-color',
    '--tle-chat-fade-wallpaper-blend',
    '--tle-chat-fade-wallpaper-filter',
    '--tle-chat-fade-wallpaper-opacity',
    '--tle-chat-fade-wallpaper-mix',
    '--tle-chat-fade-wallpaper-left',
    '--tle-chat-fade-wallpaper-top',
    '--tle-chat-fade-wallpaper-width',
    '--tle-chat-fade-wallpaper-height',
    '--tle-chat-fade-clip-top',
    '--tle-chat-fade-clip-right',
    '--tle-chat-fade-clip-bottom',
    '--tle-chat-fade-clip-left',
  ]);

  function stopChatFadeWallpaperObservers() {
    state.chatFade.wallpaperObserver?.disconnect();
    state.chatFade.wallpaperObserver = null;
    state.chatFade.wallpaperParentObserver?.disconnect();
    state.chatFade.wallpaperParentObserver = null;
    state.chatFade.wallpaperThemeObserver?.disconnect();
    state.chatFade.wallpaperThemeObserver = null;
    state.chatFade.resizeObserver?.disconnect();
    state.chatFade.resizeObserver = null;
    state.chatFade.resizeChat = null;
    state.chatFade.wallpaperParent = null;
    state.chatFade.themeSurface = null;
    state.chatFade.bg1 = null;
    state.chatFade.backgroundSource = null;

    if (state.chatFade.wallpaperRaf) {
      HOST_WIN.cancelAnimationFrame(state.chatFade.wallpaperRaf);
      state.chatFade.wallpaperRaf = 0;
    }
  }

  function clearChatFadeWallpaperVariables(chat) {
    if (!chat) return;
    for (const property of CHAT_FADE_WALLPAPER_VARIABLES) {
      if (chat.style.getPropertyValue(property)) chat.style.removeProperty(property);
    }
  }

  function syncChatFadeBottomPadding() {
    const chat = getChatFadeChat();
    const previous = state.chatFade.paddingChat;
    if (previous && previous !== chat) previous.classList.remove(CHAT_FADE_BOTTOM_PADDING_CLASS);
    if (chat) {
      const enabled = chatFadeEnabled && chatFadeBottomPaddingEnabled;
      if (chat.classList.contains(CHAT_FADE_BOTTOM_PADDING_CLASS) !== enabled) {
        chat.classList.toggle(CHAT_FADE_BOTTOM_PADDING_CLASS, enabled);
      }
    }
    state.chatFade.paddingChat = chat || null;
  }

  function clearChatFadeBottomPadding() {
    state.chatFade.paddingChat?.classList.remove(CHAT_FADE_BOTTOM_PADDING_CLASS);
    getChatFadeChat()?.classList.remove(CHAT_FADE_BOTTOM_PADDING_CLASS);
    state.chatFade.paddingChat = null;
  }

  function setChatFadeBottomPaddingEnabled(enabled) {
    chatFadeBottomPaddingEnabled = Boolean(enabled);
    try {
      HOST_WIN.localStorage.setItem(CHAT_FADE_BOTTOM_PADDING_KEY, String(chatFadeBottomPaddingEnabled));
    } catch {}
    const input = state.panel?.querySelector('[data-tle-setting="chat-fade-bottom-padding"]');
    if (input) input.checked = chatFadeBottomPaddingEnabled;
    syncChatFadeBottomPadding();
  }

  function clearChatFadeVisual(preserveWallpaperVariablesFor = null) {
    const chats = new Set([state.chatFade.chat, getChatFadeChat()]);
    for (const chat of chats) {
      if (!chat) continue;
      chat.classList.remove(
        CHAT_FADE_CLASS,
        CHAT_FADE_PSEUDO_BEFORE_CLASS,
        CHAT_FADE_PSEUDO_AFTER_CLASS,
        CHAT_FADE_FIXED_CLASS,
        CHAT_FADE_BACKGROUND_FALLBACK_CLASS
      );
      if (chat !== preserveWallpaperVariablesFor) clearChatFadeWallpaperVariables(chat);
    }
    state.chatFade.active = false;
    state.chatFade.chat = null;
    state.chatFade.pseudo = null;
    state.chatFade.renderMode = null;
    state.chatFade.backgroundSource = null;
  }

  function chatFadePseudoIsFree(chat, pseudo) {
    try {
      const style = HOST_WIN.getComputedStyle(chat, '::' + pseudo);
      const content = String(style?.content || '').trim();
      return !content || content === 'none' || content === 'normal';
    } catch {
      return false;
    }
  }

  function chatFadeHasFixedContainingBlock(chat) {
    let current = chat;
    while (current && current !== HOST_DOC.documentElement) {
      const style = HOST_WIN.getComputedStyle(current);
      const backdrop = style.backdropFilter || style.webkitBackdropFilter || 'none';
      if (
        style.transform !== 'none'
        || style.perspective !== 'none'
        || style.filter !== 'none'
        || backdrop !== 'none'
        || /paint|layout|strict|content/.test(style.contain || '')
        || /\b(transform|perspective|filter)\b/.test(style.willChange || '')
      ) return true;
      current = current.parentElement;
    }
    return false;
  }

  function setChatFadeWallpaperVariables(chat, bgCss, sourceImg, geometry, mode) {
    let image = bgCss.backgroundImage;
    let size = bgCss.backgroundSize;
    let position = bgCss.backgroundPosition;
    let repeat = bgCss.backgroundRepeat;
    let attachment = bgCss.backgroundAttachment;
    let origin = bgCss.backgroundOrigin;
    let clip = bgCss.backgroundClip;
    let color = bgCss.backgroundColor;
    let blend = bgCss.backgroundBlendMode;

    if ((!image || image === 'none') && sourceImg) {
      const rawUrl = String(sourceImg.currentSrc || sourceImg.src || '');
      const safeUrl = rawUrl.replace(/["\\\n\r]/g, '\\$&');
      image = 'url("' + safeUrl + '")';
      const imageStyle = HOST_WIN.getComputedStyle(sourceImg);
      const objectFit = imageStyle.objectFit || 'cover';
      size = objectFit === 'fill'
        ? '100% 100%'
        : (objectFit === 'none' ? 'auto' : (objectFit === 'scale-down' ? 'contain' : objectFit));
      position = imageStyle.objectPosition || '50% 50%';
      repeat = 'no-repeat';
      attachment = 'scroll';
      origin = 'border-box';
      clip = 'border-box';
    }

    const chatRect = geometry.chatRect;
    const bgRect = geometry.bgRect;
    let left;
    let top;
    let clipTop = 0;
    let clipRight = 0;
    let clipBottom = 0;
    let clipLeft = 0;

    if (mode === 'sticky') {
      const borderLeft = Number.parseFloat(geometry.chatCss.borderLeftWidth) || 0;
      const borderTop = Number.parseFloat(geometry.chatCss.borderTopWidth) || 0;
      const paddingLeft = Number.parseFloat(geometry.chatCss.paddingLeft) || 0;
      const paddingTop = Number.parseFloat(geometry.chatCss.paddingTop) || 0;
      left = bgRect.left - (chatRect.left + borderLeft + paddingLeft);
      top = bgRect.top - (chatRect.top + borderTop + paddingTop);
    } else {
      left = bgRect.left;
      top = bgRect.top;
      clipTop = Math.max(0, chatRect.top - bgRect.top);
      clipRight = Math.max(0, bgRect.right - chatRect.right);
      clipBottom = Math.max(0, bgRect.bottom - chatRect.bottom);
      clipLeft = Math.max(0, chatRect.left - bgRect.left);
    }

    const values = [
      ['--tle-chat-fade-wallpaper-image', image || 'none'],
      ['--tle-chat-fade-wallpaper-size', size || 'auto'],
      ['--tle-chat-fade-wallpaper-position', position || '0 0'],
      ['--tle-chat-fade-wallpaper-repeat', repeat || 'repeat'],
      ['--tle-chat-fade-wallpaper-attachment', attachment || 'scroll'],
      ['--tle-chat-fade-wallpaper-origin', origin || 'padding-box'],
      ['--tle-chat-fade-wallpaper-clip', clip || 'border-box'],
      ['--tle-chat-fade-wallpaper-color', color || 'transparent'],
      ['--tle-chat-fade-wallpaper-blend', blend || 'normal'],
      ['--tle-chat-fade-wallpaper-filter', bgCss.filter || 'none'],
      ['--tle-chat-fade-wallpaper-opacity', bgCss.opacity || '1'],
      ['--tle-chat-fade-wallpaper-mix', bgCss.mixBlendMode || 'normal'],
      ['--tle-chat-fade-wallpaper-left', left + 'px'],
      ['--tle-chat-fade-wallpaper-top', top + 'px'],
      ['--tle-chat-fade-wallpaper-width', bgRect.width + 'px'],
      ['--tle-chat-fade-wallpaper-height', bgRect.height + 'px'],
      ['--tle-chat-fade-clip-top', clipTop + 'px'],
      ['--tle-chat-fade-clip-right', clipRight + 'px'],
      ['--tle-chat-fade-clip-bottom', clipBottom + 'px'],
      ['--tle-chat-fade-clip-left', clipLeft + 'px'],
    ];
    for (const [property, value] of values) {
      const nextValue = String(value);
      if (chat.style.getPropertyValue(property) !== nextValue) {
        chat.style.setProperty(property, nextValue);
      }
    }
  }

  function bindChatFadeWallpaperSync(bg1 = getChatFadeBg1()) {
    const chat = getChatFadeChat();
    const hasResizeObserver = typeof HOST_WIN.ResizeObserver === 'function';
    const parent = bg1?.parentElement || null;
    const hostSurface = HOST_DOC.getElementById('sheld');
    const resizeBindingReady = !hasResizeObserver
      || Boolean(state.chatFade.resizeObserver && state.chatFade.resizeChat === chat);
    const wallpaperBindingReady = bg1
      ? Boolean(state.chatFade.wallpaperObserver)
      : !state.chatFade.wallpaperObserver;
    const parentBindingReady = parent
      ? Boolean(state.chatFade.wallpaperParentObserver)
      : !state.chatFade.wallpaperParentObserver;
    const themeBindingReady = Boolean(state.chatFade.wallpaperThemeObserver);

    if (state.chatFade.bg1 === bg1 &&
        state.chatFade.wallpaperParent === parent &&
        state.chatFade.themeSurface === hostSurface &&
        wallpaperBindingReady &&
        parentBindingReady &&
        resizeBindingReady &&
        themeBindingReady) return;

    state.chatFade.wallpaperObserver?.disconnect();
    state.chatFade.wallpaperParentObserver?.disconnect();
    state.chatFade.wallpaperThemeObserver?.disconnect();
    state.chatFade.resizeObserver?.disconnect();
    state.chatFade.wallpaperObserver = null;
    state.chatFade.wallpaperParentObserver = null;
    state.chatFade.wallpaperThemeObserver = null;
    state.chatFade.resizeObserver = null;
    state.chatFade.resizeChat = null;
    state.chatFade.bg1 = bg1 || null;
    state.chatFade.wallpaperParent = parent;
    state.chatFade.themeSurface = hostSurface || null;

    if (bg1) {
      const observer = new HOST_WIN.MutationObserver(scheduleChatFadeWallpaperSync);
      observer.observe(bg1, {
        attributes: true,
        attributeFilter: ['style', 'class', 'src', 'srcset'],
        childList: true,
        subtree: true,
      });
      state.chatFade.wallpaperObserver = observer;
    }

    if (parent) {
      const parentObserver = new HOST_WIN.MutationObserver(() => {
        const currentBg = getChatFadeBg1();
        if (currentBg && (
          currentBg !== state.chatFade.bg1 ||
          currentBg.parentElement !== state.chatFade.wallpaperParent
        )) {
          bindChatFadeWallpaperSync(currentBg);
          scheduleChatFadeWallpaperSync();
        } else if (!currentBg) {
          scheduleChatFadeWallpaperSync();
        }
      });
      parentObserver.observe(parent, { childList: true });
      state.chatFade.wallpaperParentObserver = parentObserver;
    }

    // Observe page-level theme backgrounds independently from #bg1. This keeps
    // CSS-only themes working even when no wallpaper layer exists.
    const themeAncestors = new Set([HOST_DOC.documentElement, HOST_DOC.body].filter(Boolean));
    if (hostSurface) themeAncestors.add(hostSurface);
    for (let ancestor = parent; ancestor; ancestor = ancestor.parentElement) {
      themeAncestors.add(ancestor);
      if (ancestor === HOST_DOC.documentElement) break;
    }

    const isStylesheetNode = node => node?.nodeType === 1 && (
      node.tagName === 'STYLE'
      || (node.tagName === 'LINK' && node.relList?.contains('stylesheet'))
    );
    const containsStylesheetNode = node => isStylesheetNode(node)
      || Boolean(node?.querySelector?.('style, link[rel~="stylesheet"]'));
    const containsWallpaperNode = node => node?.nodeType === 1 && (
      node.id === 'bg1'
      || node.matches?.('#bg1')
      || Boolean(node.querySelector?.('#bg1'))
    );
    const containsHostSurfaceNode = node => node?.nodeType === 1 && (
      node.id === 'sheld' || Boolean(node.querySelector?.('#sheld'))
    );

    const themeObserver = new HOST_WIN.MutationObserver(records => {
      const relevant = records.some(record => {
        if (record.type === 'attributes' && themeAncestors.has(record.target)) return true;

        const target = record.target?.nodeType === 1
          ? record.target
          : record.target?.parentElement;
        if (isStylesheetNode(target)) return true;

        const changedNodes = [...record.addedNodes, ...record.removedNodes];
        if ((record.target === HOST_DOC.body || record.target === hostSurface) && record.type === 'childList') {
          if (changedNodes.some(node => containsWallpaperNode(node) || containsHostSurfaceNode(node) || containsStylesheetNode(node))) return true;
        }
        return changedNodes.some(containsStylesheetNode);
      });
      if (relevant) scheduleChatFadeWallpaperSync();
    });

    for (const ancestor of themeAncestors) {
      const options = {
        attributes: true,
        attributeFilter: ['class', 'style', 'data-theme', 'data-theme-name', 'data-theme-mode'],
      };
      if (ancestor === HOST_DOC.body) options.childList = true;
      if (ancestor === hostSurface) options.childList = true;
      themeObserver.observe(ancestor, options);
    }
    if (HOST_DOC.head) {
      themeObserver.observe(HOST_DOC.head, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['href', 'rel', 'disabled', 'media'],
        characterData: true,
      });
    }
    state.chatFade.wallpaperThemeObserver = themeObserver;

    if (hasResizeObserver) {
      const resizeObserver = new HOST_WIN.ResizeObserver(scheduleChatFadeWallpaperSync);
      if (bg1) resizeObserver.observe(bg1);
      if (chat) resizeObserver.observe(chat);
      state.chatFade.resizeObserver = resizeObserver;
      state.chatFade.resizeChat = chat;
    }
  }

  function createChatFadeMirror() {
    if (!chatFadeEnabled || state.destroyed) return false;
    syncChatFadeBottomPadding();

    const chat = getChatFadeChat();
    const bg1 = getChatFadeBg1();

    if (!chat) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠已开启，等待聊天区域加载。');
      return false;
    }

    bindChatFadeWallpaperSync(bg1);

    const chatCss = HOST_WIN.getComputedStyle(chat);
    const bgCss = bg1 ? HOST_WIN.getComputedStyle(bg1) : null;
    const backgroundImage = String(bgCss?.backgroundImage || 'none');
    const hasBgImage = Boolean(backgroundImage && backgroundImage !== 'none');
    const sourceImg = bg1?.querySelector('img');
    const hasSourceImg = Boolean(sourceImg && (sourceImg.currentSrc || sourceImg.src));
    const hasBgColor = bgCss ? !chatFadeIsTransparentColor(bgCss.backgroundColor) : false;
    const bgRect = bg1 ? bg1.getBoundingClientRect() : null;
    const bgLayerVisible = Boolean(
      bg1 &&
      bgCss &&
      bgCss.display !== 'none' &&
      bgCss.visibility !== 'hidden' &&
      Number(bgCss.opacity) > 0 &&
      bgRect &&
      bgRect.width > 0 &&
      bgRect.height > 0
    );
    const hasWallpaperImage = bgLayerVisible && (hasBgImage || hasSourceImg);
    const hasWallpaperSurface = hasWallpaperImage || (bgLayerVisible && hasBgColor);
    const pageBackground = getChatFadePageBackground();
    const backgroundMode = chatFadeSelectBackgroundMode(hasWallpaperImage, pageBackground, hasWallpaperSurface);
    const maskSupported = Boolean(
      HOST_WIN.CSS?.supports?.('mask-image', 'linear-gradient(to bottom, transparent, black)') ||
      HOST_WIN.CSS?.supports?.('-webkit-mask-image', 'linear-gradient(to bottom, transparent, black)')
    );

    if (backgroundMode === 'none') {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠暂不可用：当前没有可镜像的 #bg1 壁纸，也未检测到 html/body 主题 CSS 背景。未改变聊天显示。');
      return false;
    }
    if (!maskSupported) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠暂不可用：当前浏览器不支持 CSS Mask。未改变聊天显示。');
      return false;
    }

    const chatRect = chat.getBoundingClientRect();
    if (!(chatRect.width > 0 && chatRect.height > 0)) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠正在等待聊天区域完成布局。');
      return false;
    }

    if (backgroundMode === 'page') {
      const chatHasNativeBackground = !chatFadeIsTransparentColor(chatCss.backgroundColor)
        || (chatCss.backgroundImage && chatCss.backgroundImage !== 'none');

      // A native page-background mask has no wallpaper variables or pseudo
      // ownership to release. Keep the unchanged active mask mounted.
      if (state.chatFade.chat !== chat || state.chatFade.backgroundSource !== 'page' || !state.chatFade.active) {
        clearChatFadeVisual();
      }
      if (!chat.classList.contains(CHAT_FADE_CLASS)) chat.classList.add(CHAT_FADE_CLASS);
      state.chatFade.chat = chat;
      state.chatFade.bg1 = bg1 || null;
      state.chatFade.active = true;
      state.chatFade.pseudo = null;
      state.chatFade.backgroundSource = 'page';
      const pageElement = pageBackground.element === HOST_DOC.body ? 'body' : 'html';

      if (chatHasNativeBackground) {
        state.chatFade.renderMode = 'page-background-mask-only';
        setChatFadeStatus('渐隐侠已启用：检测到 ' + pageElement + ' 主题 CSS 背景，但 #chat 自身也有背景装饰；仅应用上下透明渐隐，不替换主题背景。');
      } else {
        state.chatFade.renderMode = 'page-background';
        setChatFadeStatus('渐隐侠已启用：当前使用 ' + pageElement + ' 主题 CSS 背景，仅启用透明渐隐；不复制渐变或绘制壁纸镜像。');
      }
      return true;
    }

    if (!bg1 || !bgCss || !bgRect) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠暂不可用：未找到可用的 #bg1 壁纸层。未改变聊天显示。');
      return false;
    }

    const transparentChat = chatFadeIsTransparentColor(chatCss.backgroundColor);
    if (!transparentChat) {
      clearChatFadeVisual();
      setChatFadeStatus('渐隐侠暂不可用：当前主题的 #chat 背景不透明。未改变聊天显示。');
      return false;
    }

    // Release our pseudo/background classes to test theme ownership, but retain
    // private wallpaper values on the same chat until the new mode is decided.
    // The variable writer below changes only values that actually changed.
    clearChatFadeVisual(state.chatFade.chat === chat && state.chatFade.backgroundSource === 'wallpaper' ? chat : null);

    const beforeFree = chatFadePseudoIsFree(chat, 'before');
    const afterFree = chatFadePseudoIsFree(chat, 'after');
    const pseudo = beforeFree ? 'before' : (afterFree ? 'after' : null);
    const display = chatCss.display || '';
    const flexColumn = display.includes('flex') && chatCss.flexDirection === 'column';
    const gridLayout = display === 'grid' || display === 'inline-grid';
    const rtlLayout = chatCss.direction === 'rtl';
    const afterNeedsFixed = pseudo === 'after' && !flexColumn;
    const fixedMode = gridLayout || (display.includes('flex') && !flexColumn) || rtlLayout || afterNeedsFixed;
    const fixedContainingBlock = fixedMode && chatFadeHasFixedContainingBlock(chat);

    if (pseudo && !fixedContainingBlock) {
      setChatFadeWallpaperVariables(
        chat,
        bgCss,
        hasBgImage ? null : sourceImg,
        { bgRect, chatRect, chatCss },
        fixedMode ? 'fixed' : 'sticky'
      );
      chat.classList.add(
        CHAT_FADE_CLASS,
        pseudo === 'before' ? CHAT_FADE_PSEUDO_BEFORE_CLASS : CHAT_FADE_PSEUDO_AFTER_CLASS
      );
      if (fixedMode) chat.classList.add(CHAT_FADE_FIXED_CLASS);
      state.chatFade.chat = chat;
      state.chatFade.bg1 = bg1;
      state.chatFade.active = true;
      state.chatFade.pseudo = pseudo;
      state.chatFade.backgroundSource = 'wallpaper';
      state.chatFade.renderMode = fixedMode ? 'fixed-pseudo' : 'sticky-pseudo';
      setChatFadeStatus('渐隐侠已启用：CSS 伪元素壁纸镜像、上下透明渐隐及主题毛玻璃采样均已运行；未向 #chat 插入节点。');
      return true;
    }

    const fallbackSafe = chatCss.backgroundImage === 'none'
      && bgCss.filter === 'none'
      && bgCss.opacity === '1'
      && bgCss.mixBlendMode === 'normal';

    if (fallbackSafe) {
      setChatFadeWallpaperVariables(
        chat,
        bgCss,
        hasBgImage ? null : sourceImg,
        { bgRect, chatRect, chatCss },
        'fixed'
      );
      chat.classList.add(CHAT_FADE_CLASS, CHAT_FADE_BACKGROUND_FALLBACK_CLASS);
      state.chatFade.chat = chat;
      state.chatFade.bg1 = bg1;
      state.chatFade.active = true;
      state.chatFade.pseudo = null;
      state.chatFade.backgroundSource = 'wallpaper';
      state.chatFade.renderMode = 'background-fallback';
      setChatFadeStatus('渐隐侠已启用：当前主题无法安全使用伪元素，已改用透明聊天背景绘制壁纸；未覆盖主题装饰或插入节点。');
      return true;
    }

    clearChatFadeWallpaperVariables(chat);
    chat.classList.add(CHAT_FADE_CLASS);
    state.chatFade.chat = chat;
    state.chatFade.bg1 = bg1;
    state.chatFade.active = true;
    state.chatFade.pseudo = null;
    state.chatFade.backgroundSource = 'wallpaper';
    state.chatFade.renderMode = 'mask-only';
    setChatFadeStatus('渐隐遮罩已启用；当前主题无法安全使用 #chat 伪元素或背景回退。为保护主题装饰，暂不绘制壁纸镜像。');
    return true;
  }

  function scheduleChatFadeWallpaperSync() {
    if (!chatFadeEnabled || state.destroyed || state.chatFade.wallpaperRaf) return;

    state.chatFade.wallpaperRaf = HOST_WIN.requestAnimationFrame(() => {
      state.chatFade.wallpaperRaf = 0;
      if (!chatFadeEnabled || state.destroyed) return;

      const currentBg = getChatFadeBg1();
      if (currentBg !== state.chatFade.bg1 ||
          (currentBg && currentBg.parentElement !== state.chatFade.wallpaperParent)) {
        bindChatFadeWallpaperSync(currentBg);
      }

      createChatFadeMirror();
    });
  }

  function scheduleChatFadeRefresh() {
    // Core refresh and wallpaper/theme/resize notifications share one frame.
    scheduleChatFadeWallpaperSync();
  }

  function setChatFadeEnabled(enabled) {
    chatFadeEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(CHAT_FADE_ENABLED_KEY, String(chatFadeEnabled)); } catch {}

    const input = state.panel?.querySelector('[data-tle-setting="chat-fade-enabled"]');
    if (input) input.checked = chatFadeEnabled;
    syncChatFadeBottomPadding();

    if (chatFadeEnabled) {
      ensureStyle();
      setChatFadeStatus('正在初始化渐隐侠…');
      createChatFadeMirror();
    } else {
      clearChatFadeVisual();
      stopChatFadeWallpaperObservers();
      removeStyle();
      setChatFadeStatus('渐隐侠已关闭。聊天区域、壁纸和毛玻璃均恢复主题原样。');
    }
  }

  function start() {
    if (state.destroyed) return false;
    if (chatFadeEnabled) {
      ensureStyle();
      syncChatFadeBottomPadding();
      createChatFadeMirror();
    } else {
      syncChatFadeBottomPadding();
      setChatFadeStatus('渐隐侠默认关闭。');
    }
    return true;
  }

  function destroy() {
    if (state.destroyed) return false;
    state.destroyed = true;
    clearChatFadeBottomPadding();
    clearChatFadeVisual();
    stopChatFadeWallpaperObservers();
    removeStyle();
    return true;
  }

  function getStatus() {
    return Object.freeze({
      enabled: chatFadeEnabled,
      active: state.chatFade.active,
      bottomPaddingEnabled: chatFadeBottomPaddingEnabled,
      pseudo: state.chatFade.pseudo,
      renderMode: state.chatFade.renderMode,
      backgroundSource: state.chatFade.backgroundSource,
      wallpaperObserverPresent: Boolean(state.chatFade.wallpaperObserver),
      parentObserverPresent: Boolean(state.chatFade.wallpaperParentObserver),
      themeObserverPresent: Boolean(state.chatFade.wallpaperThemeObserver),
      resizeObserverPresent: Boolean(state.chatFade.resizeObserver),
    });
  }

  return Object.freeze({
    version: '1.0.1',
    start,
    destroy,
    setEnabled: setChatFadeEnabled,
    setBottomPaddingEnabled: setChatFadeBottomPaddingEnabled,
    refresh: scheduleChatFadeRefresh,
    syncWallpaper: scheduleChatFadeWallpaperSync,
    containsWallpaperNode(node) {
      return Boolean(node && state.chatFade.bg1 && (node === state.chatFade.bg1 || state.chatFade.bg1.contains(node)));
    },
    getStatus,
  });
}
  /* TLE_CHAT_FADE_ENGINE_END */

  /* TLE_CHAT_SCROLL_BOTTOM_ENGINE_START */
// TLE Chat Scroll Bottom Engine — authoritative source for Core fallback and remote module.
// Preserves the existing return-to-latest control, generation indicator and native event semantics.
function createTLEChatScrollBottomEngine(HOST_WIN, HOST_DOC, options = {}) {
  if (!HOST_WIN || !HOST_DOC) throw new Error('Chat Scroll Bottom requires a host window and document.');
  const STYLE_ID = 'tle-chat-scroll-bottom-style';
  const STYLE_TEXT = `/* Return-to-latest control: anchored to the composer, never part of its layout. */
#tle-scroll-bottom {
  position: absolute !important; inset: auto auto calc(100% + 10px) 50% !important; z-index: 40 !important;
  display: grid !important; place-items: center !important; width: 30px !important; min-width: 30px !important;
  height: 30px !important; min-height: 30px !important; margin: 0 !important; padding: 0 !important;
  box-sizing: border-box !important; appearance: none !important; -webkit-appearance: none !important;
  border: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, var(--SmartThemeBodyColor, #fff)) 62%, transparent) !important;
  border-radius: 50% !important; color: var(--SmartThemeBodyColor, #f4eee9) !important;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, #292326) 92%, transparent) !important;
  box-shadow: 0 1px 2px rgb(0 0 0 / 12%) !important; font: inherit !important; font-size: 17px !important;
  line-height: 1 !important; opacity: 0; visibility: hidden; pointer-events: none;
  transform: translate(-50%, 5px); transition: opacity .18s ease, transform .18s ease, visibility .18s ease;
  cursor: pointer; touch-action: manipulation;
}
#tle-scroll-bottom[data-visible="true"] { opacity: 1; visibility: visible; pointer-events: auto; transform: translate(-50%, 0); }
#tle-scroll-bottom:disabled { cursor: default; opacity: 1; }
#tle-scroll-bottom > .tle-scroll-arrow { display: block; font-size: 16px; line-height: 1; }
#tle-scroll-bottom > .tle-scroll-dots { display: inline-flex; align-items: center; justify-content: center; gap: 3px; height: 12px; }
#tle-scroll-bottom > .tle-scroll-dots > i {
  display: block; width: 4px; height: 4px; border-radius: 50%; background: currentColor; opacity: .45;
  animation: tle-scroll-dot-pulse 1.05s ease-in-out infinite;
}
#tle-scroll-bottom > .tle-scroll-dots > i:nth-child(2) { animation-delay: .15s; }
#tle-scroll-bottom > .tle-scroll-dots > i:nth-child(3) { animation-delay: .3s; }
@keyframes tle-scroll-dot-pulse {
  0%, 65%, 100% { opacity: .35; transform: translateY(0); }
  32% { opacity: 1; transform: translateY(-2px); }
}
@media (prefers-reduced-motion: reduce) {
  #tle-scroll-bottom { transition: none; }
  #tle-scroll-bottom > .tle-scroll-dots > i { animation: none; opacity: .85; }
}`;
  const THRESHOLD = 100;
  const requestFrame = typeof HOST_WIN.requestAnimationFrame === 'function'
    ? HOST_WIN.requestAnimationFrame.bind(HOST_WIN) : callback => HOST_WIN.setTimeout(callback, 16);
  const cancelFrame = typeof HOST_WIN.cancelAnimationFrame === 'function'
    ? HOST_WIN.cancelAnimationFrame.bind(HOST_WIN) : id => HOST_WIN.clearTimeout(id);
  const state = {
    destroyed: false, started: false, enabled: Boolean(options.enabled),
    chat: null, form: null, button: null, frame: 0, generating: false,
    onScroll: null, eventSource: null, eventListeners: [],
  };

  function isNativeGenerationVisible() {
    if (typeof options.isGenerating === 'function') {
      try { return Boolean(options.isGenerating()); } catch { return false; }
    }
    const stop = HOST_DOC.querySelector('#mes_stop');
    if (!stop || stop.hidden) return false;
    let style;
    try { style = HOST_WIN.getComputedStyle(stop); } catch { return false; }
    return style.display !== 'none' && style.visibility !== 'hidden' && stop.getClientRects().length > 0;
  }
  function ensureStyle() {
    let style = HOST_DOC.getElementById(STYLE_ID);
    if (!style) {
      style = HOST_DOC.createElement('style'); style.id = STYLE_ID; style.textContent = STYLE_TEXT;
      (HOST_DOC.head || HOST_DOC.documentElement).appendChild(style);
    }
    return style;
  }
  function removeStyle() { HOST_DOC.getElementById(STYLE_ID)?.remove(); }
  function queueUpdate() {
    if (state.destroyed || state.frame) return;
    state.frame = requestFrame(() => { state.frame = 0; if (!state.destroyed) updateButton(); });
  }
  function updateButton() {
    const chat = state.chat, button = state.button;
    if (!chat?.isConnected || !button?.isConnected) return;
    const hasMessages = Boolean(chat.querySelector('.mes'));
    const distance = hasMessages ? Math.max(0, chat.scrollHeight - chat.clientHeight - chat.scrollTop) : 0;
    const away = hasMessages && distance > THRESHOLD;
    const generating = Boolean(state.generating && hasMessages);
    const visible = hasMessages && (away || generating);
    const mode = generating ? 'generating' : 'return';
    if (button.dataset.mode !== mode) {
      button.dataset.mode = mode;
      button.innerHTML = generating
        ? '<span class="tle-scroll-dots" aria-hidden="true"><i></i><i></i><i></i></span>'
        : '<i class="fa-solid fa-arrow-down tle-scroll-arrow" aria-hidden="true"></i>';
    }
    // The geometry is read once per frame above. Do not invalidate style or
    // awaken host observers when the visible/generation state has not changed.
    const visibleValue = String(visible);
    const ariaHidden = String(!visible);
    const ariaLabel = generating ? (away ? 'AI 正在回复，点击回到底部' : 'AI 正在回复') : '回到底部';
    const title = generating ? (away ? 'AI 正在回复 · 点击回到底部' : 'AI 正在回复') : '回到底部';
    if (button.dataset.visible !== visibleValue) button.dataset.visible = visibleValue;
    if (button.disabled !== !away) button.disabled = !away;
    if (button.getAttribute('aria-hidden') !== ariaHidden) button.setAttribute('aria-hidden', ariaHidden);
    if (button.getAttribute('aria-label') !== ariaLabel) button.setAttribute('aria-label', ariaLabel);
    if (button.title !== title) button.title = title;
  }
  function onButtonClick(event) {
    event.preventDefault(); event.stopPropagation();
    const chat = state.chat;
    if (!chat?.isConnected || !state.button || state.button.disabled) return;
    const reduced = HOST_WIN.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    try { chat.scrollTo({ top: chat.scrollHeight, behavior: reduced ? 'auto' : 'smooth' }); }
    catch { chat.scrollTop = chat.scrollHeight; }
    queueUpdate();
  }
  function syncElements() {
    if (state.destroyed || !state.enabled) return;
    const chat = HOST_DOC.getElementById('chat'), form = HOST_DOC.getElementById('form_sheld');
    if (state.chat !== chat) {
      if (state.chat && state.onScroll) state.chat.removeEventListener('scroll', state.onScroll);
      state.chat = chat || null;
      if (state.chat) { state.onScroll ||= queueUpdate; state.chat.addEventListener('scroll', state.onScroll, { passive: true }); }
    }
    if (state.form !== form) { state.button?.remove(); state.button = null; state.form = form || null; }
    if (!form) { state.button?.remove(); state.button = null; queueUpdate(); return; }
    if (!state.button || !state.button.isConnected || state.button.parentElement !== form) {
      state.button?.remove();
      const button = HOST_DOC.createElement('button');
      button.id = 'tle-scroll-bottom'; button.type = 'button'; button.className = 'tle-scroll-bottom';
      button.dataset.visible = 'false'; button.setAttribute('aria-label', '回到底部');
      button.setAttribute('aria-hidden', 'true'); button.title = '回到底部';
      button.addEventListener('click', onButtonClick); form.appendChild(button); state.button = button;
    }
    queueUpdate();
  }
  function clearEventSubscriptions() {
    if (!state.eventSource) return;
    const remove = state.eventSource.removeListener || state.eventSource.off;
    if (typeof remove === 'function') for (const { type, handler } of state.eventListeners) {
      try { remove.call(state.eventSource, type, handler); } catch {}
    }
    state.eventSource = null; state.eventListeners = [];
  }
  function bindEvents() {
    if (!state.enabled || state.eventSource) return;
    const context = HOST_WIN.SillyTavern?.getContext?.();
    const source = context?.eventSource, types = context?.eventTypes || context?.event_types;
    if (!source || typeof source.on !== 'function' || !types) return;
    const listeners = [];
    const add = (key, handler) => {
      const type = types[key];
      if (typeof type !== 'string' || !type) return;
      source.on(type, handler); listeners.push({ type, handler });
    };
    add('GENERATION_STARTED', (type, _details, dryRun) => {
      const generationType = String(type || '').toLowerCase();
      if (dryRun || generationType === 'quiet' || generationType === 'impersonate') return;
      state.generating = true; queueUpdate();
    });
    const finish = () => { state.generating = false; queueUpdate(); };
    add('GENERATION_ENDED', finish); add('GENERATION_STOPPED', finish);
    const refreshGeneration = () => { state.generating = isNativeGenerationVisible(); queueUpdate(); };
    add('CHAT_CHANGED', refreshGeneration); add('CHAT_LOADED', refreshGeneration);
    const refreshMessages = () => queueUpdate();
    for (const key of ['MESSAGE_SENT','MESSAGE_RECEIVED','MESSAGE_UPDATED','MESSAGE_SWIPED','MESSAGE_DELETED',
      'MORE_MESSAGES_LOADED','USER_MESSAGE_RENDERED','CHARACTER_MESSAGE_RENDERED']) add(key, refreshMessages);
    state.eventSource = source; state.eventListeners = listeners; state.generating = isNativeGenerationVisible();
  }
  function clearRuntime() {
    if (state.chat && state.onScroll) state.chat.removeEventListener('scroll', state.onScroll);
    if (state.frame) cancelFrame(state.frame);
    clearEventSubscriptions(); state.button?.remove();
    state.chat = null; state.form = null; state.button = null; state.frame = 0; state.generating = false;
  }
  function refresh() {
    if (state.destroyed || !state.started || !state.enabled) return false;
    syncElements(); queueUpdate(); return true;
  }
  function setEnabled(enabled) {
    if (state.destroyed) return false;
    state.enabled = Boolean(enabled);
    if (!state.started) return true;
    if (state.enabled) { ensureStyle(); syncElements(); bindEvents(); }
    else { clearRuntime(); removeStyle(); }
    return true;
  }
  function start() {
    if (state.destroyed) return false;
    if (state.started) return refresh();
    state.started = true;
    if (state.enabled) { ensureStyle(); syncElements(); bindEvents(); }
    return true;
  }
  function destroy() {
    if (state.destroyed) return false;
    state.destroyed = true; clearRuntime(); removeStyle(); return true;
  }
  function getStatus() {
    return Object.freeze({
      enabled: state.enabled, buttonPresent: Boolean(state.button?.isConnected),
      generating: state.generating, eventSourcePresent: Boolean(state.eventSource),
      listenerCount: state.eventListeners.length, chatPresent: Boolean(state.chat?.isConnected),
    });
  }
  return Object.freeze({ version: '1.0.1', start, destroy, setEnabled, refresh, getStatus });
}
  /* TLE_CHAT_SCROLL_BOTTOM_ENGINE_END */

  let chatFadeEngine = null;
  let chatFadeEngineOwner = 'none';
  const chatFadeModuleEventCleanups = [];

  function setChatFadeStatus(message) {
    const status = state.panel?.querySelector('[data-tle-fade-status]');
    if (status) status.textContent = String(message || '');
  }

  function getChatFadeStatus() {
    return chatFadeEngine?.getStatus?.() || {
      enabled: chatFadeEnabled,
      active: false,
      bottomPaddingEnabled: chatFadeBottomPaddingEnabled,
      pseudo: null,
      renderMode: null,
      backgroundSource: null,
      wallpaperObserverPresent: false,
      parentObserverPresent: false,
      themeObserverPresent: false,
      resizeObserverPresent: false,
    };
  }

  function setChatFadeEnabled(enabled) {
    chatFadeEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(CHAT_FADE_ENABLED_KEY, String(chatFadeEnabled)); } catch {}
    const input = state.panel?.querySelector('[data-tle-setting="chat-fade-enabled"]');
    if (input) input.checked = chatFadeEnabled;
    chatFadeEngine?.setEnabled?.(chatFadeEnabled);
  }

  function setChatFadeBottomPaddingEnabled(enabled) {
    chatFadeBottomPaddingEnabled = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(CHAT_FADE_BOTTOM_PADDING_KEY, String(chatFadeBottomPaddingEnabled)); } catch {}
    const input = state.panel?.querySelector('[data-tle-setting="chat-fade-bottom-padding"]');
    if (input) input.checked = chatFadeBottomPaddingEnabled;
    chatFadeEngine?.setBottomPaddingEnabled?.(chatFadeBottomPaddingEnabled);
  }

  function scheduleChatFadeWallpaperSync() {
    chatFadeEngine?.syncWallpaper?.();
  }

  function scheduleChatFadeRefresh() {
    chatFadeEngine?.refresh?.();
  }
  /* TLE_CHAT_FADE_CORE_END */

  function readRecentChatSettings(accountStorage) {
    try {
      const raw = accountStorage?.getItem?.('recentChatsSettings');
      const parsed = raw ? JSON.parse(raw) : {};
      const max = Number.parseInt(parsed?.maxDisplayed, 10);
      return { maxDisplayed: Number.isFinite(max) ? Math.min(1000, Math.max(1, max)) : 15 };
    } catch {
      return { maxDisplayed: 15 };
    }
  }

  function readPinnedRecentChats(accountStorage) {
    try {
      const raw = accountStorage?.getItem?.('pinnedChats');
      const parsed = raw ? JSON.parse(raw) : {};
      const values = Array.isArray(parsed) ? parsed : Object.values(parsed || {});
      return values.filter(item => item && typeof item.file_name === 'string');
    } catch {
      return [];
    }
  }

  function formatRecentChatDate(timestamp, context) {
    try {
      const value = context?.timestampToMoment?.(timestamp);
      if (value?.format && (typeof value.isValid !== 'function' || value.isValid())) {
        return { short: value.format('l'), long: value.format('LL LT') };
      }
    } catch {}
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return { short: '', long: '' };
    return { short: date.toLocaleDateString(), long: date.toLocaleString() };
  }

  async function fetchRecentChatItems() {
    const context = HOST_WIN.SillyTavern?.getContext?.();
    if (!context?.accountStorage || typeof context.getRequestHeaders !== 'function') {
      throw new Error('无法读取酒馆账户存储或请求凭证。');
    }

    const settings = readRecentChatSettings(context.accountStorage);
    const pinned = readPinnedRecentChats(context.accountStorage);
    const response = await HOST_WIN.fetch('/api/chats/recent', {
      method: 'POST',
      headers: context.getRequestHeaders(),
      body: JSON.stringify({ max: settings.maxDisplayed, pinned }),
      cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`最近聊天读取失败（HTTP ${response.status}）。`);

    const records = await response.json();
    if (!Array.isArray(records)) throw new Error('酒馆返回的最近聊天数据格式无效。');

    const characters = Array.isArray(context.characters) ? context.characters : [];
    const groups = Array.isArray(context.groups) ? context.groups : [];
    return records.map(record => {
      const character = record.avatar ? characters.find(item => item.avatar === record.avatar) : null;
      const group = record.group ? groups.find(item => String(item.id) === String(record.group)) : null;
      if (!character && !group) return null;

      const fileName = String(record.file_name || '');
      const chatName = String(record.file_id || fileName.replace(/\.jsonl$/i, ''));
      const isPinned = pinned.some(item => item.file_name === fileName
        && String(item.avatar || '') === String(record.avatar || '')
        && String(item.group || '') === String(record.group || ''));
      const date = formatRecentChatDate(record.last_mes, context);
      return {
        ...record,
        file_name: fileName,
        chat_name: chatName,
        avatar: String(record.avatar || ''),
        group: String(record.group || ''),
        is_group: Boolean(record.group),
        char_name: character?.name || group?.name || '未知角色',
        character_data: character,
        group_data: group,
        date_short: date.short,
        date_long: date.long,
        pinned: isPinned,
        mes: String(record.mes || ''),
        chat_items: Number(record.chat_items) || 0,
        file_size: String(record.file_size || ''),
      };
    }).filter(Boolean);
  }

  function createRecentChatAvatar(item, context) {
    const group = item.group_data;
    if (group) {
      const groupRow = [...HOST_DOC.querySelectorAll('.group_select[data-grid]')]
        .find(node => node.getAttribute('data-grid') === String(group.id));
      const nativeAvatar = groupRow?.querySelector('.avatar, .missing-avatar');
      if (nativeAvatar) return nativeAvatar.cloneNode(true);

      const customAvatar = typeof group.avatar_url === 'string'
        && (group.avatar_url.startsWith('data:') || group.avatar_url.startsWith('user') || group.avatar_url.startsWith('/user'))
        ? group.avatar_url : '';
      if (customAvatar) {
        const avatar = quickNode('div', 'avatar');
        avatar.title = `[Group] ${group.name}`;
        const image = quickNode('img');
        image.src = customAvatar;
        image.alt = group.name || '';
        avatar.appendChild(image);
        return avatar;
      }

      const memberUrls = (Array.isArray(group.members) ? group.members : [])
        .map(member => context.characters?.find(character => character.avatar === member))
        .filter(character => character && character.avatar && character.avatar !== 'none')
        .slice(0, 4)
        .map(character => context.getThumbnailUrl?.('avatar', character.avatar) || '');
      const collageTemplate = memberUrls.length
        ? HOST_DOC.querySelector(`#group_avatars_template .collage_${memberUrls.length}`)
        : null;
      if (collageTemplate) {
        const avatar = collageTemplate.cloneNode(true);
        avatar.title = `[Group] ${group.name}`;
        memberUrls.forEach((url, index) => {
          const image = avatar.querySelector(`.img_${index + 1}`);
          if (image) image.src = url;
        });
        return avatar;
      }

      if (!memberUrls.length) {
        const missing = quickNode('div', 'missing-avatar fa-solid fa-user-slash');
        missing.title = `[Group] ${group.name}`;
        return missing;
      }
      const fallback = quickNode('div', 'avatar');
      fallback.title = `[Group] ${group.name}`;
      const image = quickNode('img');
      image.src = memberUrls[0];
      image.alt = group.name || '';
      fallback.appendChild(image);
      return fallback;
    }

    const avatar = quickNode('div', 'avatar');
    avatar.title = `[Character] ${item.char_name}\nFile: ${item.avatar}`;
    const image = quickNode('img');
    image.alt = item.char_name || '';
    const source = item.character_data?.avatar;
    if (source && source !== 'none') image.src = context.getThumbnailUrl?.('avatar', source) || '';
    avatar.appendChild(image);
    return avatar;
  }

  function createRecentChatRow(item, context, currentIdentity) {
    const row = quickNode('div', `recentChat${item.is_group ? ' group' : ''}`);
    row.dataset.recentChatItem = '';
    row.dataset.file = item.chat_name;
    row.dataset.avatar = item.avatar;
    row.dataset.group = item.group;
    row.setAttribute('role', 'button');
    row.tabIndex = 0;

    const isCurrent = item.chat_name === currentIdentity.chatId
      && (item.is_group
        ? item.group === currentIdentity.groupId
        : !currentIdentity.groupId && item.avatar === currentIdentity.avatar);
    row.dataset.current = String(isCurrent);
    row.title = isCurrent ? '当前聊天' : '点击切换到此聊天';
    row.setAttribute('aria-label', `${isCurrent ? '当前聊天：' : '打开聊天：'}${item.char_name} - ${item.chat_name}`);
    row.dataset.searchText = [item.char_name, item.chat_name, item.mes, item.file_name].join(' ').toLocaleLowerCase();

    if (item.pinned) {
      const pinned = quickNode('div', 'recentChatPinned');
      const icon = quickNode('i', 'fa-solid fa-thumbtack fa-fw fa-xs');
      icon.title = '已置顶';
      pinned.appendChild(icon);
      row.appendChild(pinned);
    }

    row.appendChild(createRecentChatAvatar(item, context));

    const info = quickNode('div', 'recentChatInfo');
    const nameLine = quickNode('div', 'chatNameContainer');
    const name = quickNode('div', 'chatName');
    name.title = item.file_name;
    const characterName = quickNode('strong', 'characterName', item.char_name);
    const separator = quickNode('span', '', '–');
    const chatName = quickNode('span', '', item.chat_name);
    name.append(characterName, separator, chatName);
    const date = quickNode('small', 'chatDate', isCurrent ? '当前' : item.date_short);
    date.title = isCurrent ? '当前聊天' : item.date_long;
    nameLine.append(name, date);

    const messageLine = quickNode('div', 'chatMessageContainer');
    const preview = quickNode('div', 'chatMessage', item.mes || '（暂无消息预览）');
    preview.title = item.mes || '';
    const stats = quickNode('div', 'chatStats');
    const counter = quickNode('div', 'counterBlock');
    counter.appendChild(quickNode('i', 'fa-solid fa-comment fa-xs'));
    counter.appendChild(quickNode('small', '', String(item.chat_items)));
    stats.append(counter, quickNode('small', 'fileSize', item.file_size));
    messageLine.append(preview, stats);
    info.append(nameLine, messageLine);
    row.appendChild(info);
    return row;
  }

  function filterRecentChatRows() {
    const recent = state.chatTools.recent;
    if (!recent.list) return;
    const term = String(recent.search?.value || '').trim().toLocaleLowerCase();
    const context = HOST_WIN.SillyTavern?.getContext?.();
    const groupId = String(context?.groupId || '');
    const characterId = Number(context?.characterId);
    const character = Number.isInteger(characterId) && characterId >= 0 ? context?.characters?.[characterId] : null;
    const avatarId = String(character?.avatar || '');
    const rows = [...recent.list.querySelectorAll('.recentChat[data-recent-chat-item]')];
    let visible = 0;
    rows.forEach(row => {
      const matchesSearch = !term || String(row.dataset.searchText || '').includes(term);
      const matchesCurrent = !recent.onlyCurrent || (groupId
        ? row.dataset.group === groupId
        : Boolean(avatarId) && !row.dataset.group && row.dataset.avatar === avatarId);
      const matches = matchesSearch && matchesCurrent;
      row.classList.toggle('hidden', !matches);
      if (matches) visible++;
    });
    const noResults = recent.list.querySelector('[data-tle-recent-no-results]');
    if (noResults) noResults.hidden = (!term && !recent.onlyCurrent) || visible > 0;
    const count = state.chatTools.panel?.querySelector('[data-tle-recent-count]');
    if (count) count.textContent = visible === rows.length ? `${rows.length} 条` : `${visible}/${rows.length} 条`;
  }

  function renderRecentChatRows(items, context) {
    const recent = state.chatTools.recent;
    if (!recent.list) return;
    recent.items = items;
    recent.list.replaceChildren();

    if (!items.length) {
      recent.list.appendChild(quickNode('div', 'noRecentChat', '暂无最近聊天'));
      const count = state.chatTools.panel?.querySelector('[data-tle-recent-count]');
      if (count) count.textContent = '0 条';
      return;
    }

    const currentId = typeof context.getCurrentChatId === 'function'
      ? context.getCurrentChatId()
      : context.chatId;
    const characterId = Number(context.characterId);
    const currentCharacter = Number.isInteger(characterId) && characterId >= 0
      ? context.characters?.[characterId]
      : null;
    const currentIdentity = {
      chatId: String(currentId || ''),
      groupId: String(context.groupId || ''),
      avatar: String(currentCharacter?.avatar || ''),
    };
    if (state.chatTools.recent.filterButton) {
      state.chatTools.recent.filterButton.textContent = currentIdentity.groupId ? '当前群组' : '当前角色';
      state.chatTools.recent.filterButton.disabled = !currentIdentity.groupId && !currentIdentity.avatar;
    }

    for (const item of items) {
      recent.list.appendChild(createRecentChatRow(item, context, currentIdentity));
    }
    const noResults = quickNode('div', 'noRecentChat', '没有匹配的聊天');
    noResults.dataset.tleRecentNoResults = '';
    noResults.hidden = true;
    recent.list.appendChild(noResults);
    filterRecentChatRows();
  }

  async function refreshRecentChats() {
    const tools = state.chatTools;
    const recent = tools.recent;
    if (!tools.open || tools.page !== 'recent' || !recent.list || recent.loading) return;

    const requestId = ++recent.requestId;
    recent.loading = true;
    if (recent.refreshButton) recent.refreshButton.disabled = true;
    recent.list.replaceChildren(quickNode('div', 'noRecentChat', '正在读取最近聊天…'));

    try {
      const context = HOST_WIN.SillyTavern?.getContext?.();
      if (!context) throw new Error('无法读取酒馆上下文。');
      const items = await fetchRecentChatItems();
      if (requestId !== recent.requestId || !tools.open || tools.page !== 'recent') return;
      renderRecentChatRows(items, context);
    } catch (error) {
      if (requestId !== recent.requestId || !tools.open || tools.page !== 'recent') return;
      recent.list.replaceChildren(quickNode('div', 'noRecentChat', error?.message || '最近聊天读取失败。'));
      const count = tools.panel?.querySelector('[data-tle-recent-count]');
      if (count) count.textContent = '读取失败';
    } finally {
      if (requestId === recent.requestId) {
        recent.loading = false;
        if (recent.refreshButton) recent.refreshButton.disabled = false;
      }
    }
  }

  function setChatToolsPage(page, refresh = true) {
    const tools = state.chatTools;
    const panel = tools.panel;
    const nextPage = sessionPageRegistry.core.get(page);
    if (!panel || !nextPage || !nextPage.visible) return;
    if (tools.page !== page) {
      const previousPage = sessionPageRegistry.core.get(tools.page);
      try { previousPage?.onDeactivate?.(); }
      catch (error) {
        rememberDiagnosticError('session-page-deactivate', error?.message || error, tools.page);
      }
    }
    tools.page = page;
    panel.dataset.page = page;
    tools.pageRegistryUI?.setActive(page);
    if (refresh) {
      try { nextPage.onActivate?.(); }
      catch (error) {
        rememberDiagnosticError('session-page-activate', error?.message || error, page);
      }
    }
  }

  async function openRecentChatItem(row) {
    if (!row || row.dataset.opening === 'true') return;
    const avatarId = row.dataset.avatar || '';
    const groupId = row.dataset.group || '';
    const fileName = row.dataset.file || '';
    if (!fileName || (!avatarId && !groupId)) return;

    if (isNativeGenerationVisible()) {
      chatActionNotify('info', '请等待当前生成结束后再切换聊天。');
      return;
    }

    const context = HOST_WIN.SillyTavern?.getContext?.();
    if (!context) {
      chatActionNotify('error', '无法读取酒馆上下文。');
      return;
    }
    const currentId = typeof context.getCurrentChatId === 'function' ? context.getCurrentChatId() : context.chatId;
    const currentCharacter = context.characters?.[Number(context.characterId)];
    const alreadyCurrent = String(currentId || '') === fileName
      && (groupId ? String(context.groupId || '') === groupId
        : !context.groupId && currentCharacter?.avatar === avatarId);
    if (alreadyCurrent) {
      chatActionNotify('info', '当前已经是这个聊天。');
      return;
    }

    row.dataset.opening = 'true';
    try {
      const scriptModule = await quickImport('/script.js');
      if (scriptModule.isGenerating?.()) {
        delete row.dataset.opening;
        chatActionNotify('info', '请等待当前生成结束后再切换聊天。');
        return;
      }
      if (groupId) {
        const group = context.groups?.find(item => String(item.id) === groupId);
        if (!group) throw new Error('找不到对应的群组，可能已被删除。');
        const groupModule = await quickImport('/scripts/group-chats.js');
        await groupModule.openGroupById(groupId);
        const selectedGroupId = HOST_WIN.SillyTavern?.getContext?.()?.groupId;
        if (String(selectedGroupId || '') !== groupId) {
          throw new Error('酒馆暂时无法切换群组，请确认当前聊天已保存后重试。');
        }
        scriptModule.setActiveGroup(groupId);
        scriptModule.saveSettingsDebounced();
        if (scriptModule.getCurrentChatId() !== fileName) {
          await groupModule.openGroupChat(groupId, fileName);
        }
      } else {
        const characterId = context.characters?.findIndex(item => item.avatar === avatarId) ?? -1;
        if (characterId < 0) throw new Error('找不到对应的角色，可能已被删除。');
        await scriptModule.selectCharacterById(characterId);
        const selectedContext = HOST_WIN.SillyTavern?.getContext?.();
        const selectedCharacter = selectedContext?.characters?.[Number(selectedContext.characterId)];
        if (selectedCharacter?.avatar !== avatarId || selectedContext?.groupId) {
          throw new Error('酒馆暂时无法切换角色，请确认当前聊天已保存后重试。');
        }
        scriptModule.setActiveCharacter(avatarId);
        scriptModule.saveSettingsDebounced();
        if (scriptModule.getCurrentChatId() !== fileName) {
          await scriptModule.openCharacterChat(fileName);
        }
      }
      closeChatTools(false);
      queueChatShortcutRefresh();
    } catch (error) {
      delete row.dataset.opening;
      chatActionNotify('error', error?.message || '切换聊天失败。');
    }
  }

  function openChatTools() {
    if (!chatToolsEnabled) return;
    const tools = state.chatTools;
    const snapshot = getActiveChatActionContext();
    if (!tools.button || !tools.panel || !snapshot) return;
    if (hasOpenChatOverlay() || hasExternalFullscreenSurfaceAtChatToolsButton()) return;
    tools.chatKey = snapshot.chatKey;
    const defaultPage = getDefaultSessionPage();
    tools.recent.onlyCurrent = false;
    if (tools.recent.filterButton) {
      tools.recent.filterButton.classList.remove('active');
      tools.recent.filterButton.setAttribute('aria-pressed', 'false');
    }
    setChatToolsPage(defaultPage, false);
    tools.open = true;
    tools.panel.hidden = false;
    tools.button.setAttribute('aria-expanded', 'true');
    tools.button.setAttribute('aria-label', '关闭会话侠');
    queueChatShortcutRefresh();
  }

  function closeChatTools(restoreFocus = false) {
    const tools = state.chatTools;
    if (!tools.open && tools.panel?.hidden !== false) return;
    tools.open = false;
    tools.recent.requestId++;
    tools.recent.loading = false;
    if (tools.panel) tools.panel.hidden = true;
    tools.button?.setAttribute('aria-expanded', 'false');
    tools.button?.setAttribute('aria-label', '打开会话侠');
    if (restoreFocus && tools.button?.isConnected && !tools.button.hidden) tools.button.focus({ preventScroll: true });
  }

  function toggleChatTools() {
    if (!chatToolsEnabled) return;
    if (state.chatTools.open) closeChatTools(false);
    else openChatTools();
  }

  function handleChatToolsButtonClick(event) {
    let shortcuts = null;
    try { shortcuts = moduleKernel.getAPI('session.shortcuts'); } catch {}
    if (typeof shortcuts?.handleEllipsisClick === 'function') {
      try {
        if (shortcuts.handleEllipsisClick(event, {
          toggle: toggleChatTools,
          close: () => closeChatTools(false),
          notify: (type, message) => chatActionNotify(type, message),
        })) return;
      } catch (error) {
        chatActionNotify('error', error?.message || '快捷入口交互失败。');
      }
    }
    // No active shortcut profile: preserve the native single-click response with no delay.
    toggleChatTools();
  }

  function isNativeGenerationVisible() {
    const stop = HOST_DOC.querySelector('#mes_stop');
    if (!stop || stop.hidden) return false;
    const style = HOST_WIN.getComputedStyle(stop);
    return style.display !== 'none' && style.visibility !== 'hidden' && stop.getClientRects().length > 0;
  }

  function closePromptEditorSafely(element) {
    if (!element?.isConnected) return;
    // Prefer the editor's own explicit close control, never its save/undo controls.
    const close = element.querySelector(
      '.fa-xmark.interactable, .fa-times.interactable, [aria-label="关闭"], [title="关闭"], [aria-label="Close"], [title="Close"]'
    );
    if (close) close.click();
  }

  function returnToChat() {
    // Close engine-owned panel through its state-aware API.
    setPanelOpen(false);

    // Close native drawers through their original drawer-icon handlers.
    const openDrawers = [...HOST_DOC.querySelectorAll(
      '#top-settings-holder > .drawer > .drawer-content.openDrawer, #left-nav-panel.openDrawer, #right-nav-panel.openDrawer'
    )];
    for (const content of openDrawers) {
      const drawer = content.closest('.drawer');
      const icon = drawer?.querySelector(':scope > .drawer-toggle .drawer-icon');
      if (icon) icon.click();
    }

    // The prompt editor is a body-level drawer without a native .drawer-toggle.
    closePromptEditorSafely(HOST_DOC.getElementById('completion_prompt_manager_popup'));

    // Ask other modal implementations to use their standard Escape close path.
    HOST_DOC.dispatchEvent(new HOST_WIN.KeyboardEvent('keydown', {
      key: 'Escape',
      code: 'Escape',
      bubbles: true,
      cancelable: true,
    }));

    // Fold the navigation rail after native close handlers have run.
    HOST_WIN.requestAnimationFrame(() => {
      if (state.destroyed) return;

      // Optional destination: invoke the exact same jQuery action used by
      // SillyTavern's native /closechat slash command.
      // The native DOM contains duplicate #option_close_chat IDs, so
      // getElementById() can select the hidden copy. Keep this call aligned
      // with the verified native command implementation instead.
      if (chatShortcutDestination === 'welcome') {
        const jquery = HOST_WIN.jQuery || HOST_WIN.$;
        if (typeof jquery === 'function') {
          jquery('#option_close_chat').trigger('click');
        } else {
          console.error('[Tavern Layout Engine] 无法调用酒馆原生 /closechat：jQuery 不可用。');
        }
      }

      setMobileNavOpen(false);
      queueChatShortcutRefresh();
      HOST_DOC.getElementById('send_textarea')?.blur();
    });
  }

  function createChatShortcut() {
    const button = HOST_DOC.createElement('button');
    button.id = ID.chatShortcut;
    button.type = 'button';
    button.hidden = true;
    button.title = '返回聊天界面';
    button.setAttribute('aria-label', '返回聊天界面');
    button.innerHTML = '<i class="fa-regular fa-message" aria-hidden="true"></i>';
    HOST_DOC.body.appendChild(button);
    state.chatShortcut = button;
  }

  function createChatTools() {
    const button = HOST_DOC.createElement('button');
    button.id = ID.chatToolsButton;
    button.type = 'button';
    button.hidden = true;
    button.title = '单击：会话侠；双击：快捷入口';
    button.setAttribute('aria-label', '单击打开会话侠；双击打开快捷入口');
    button.style.touchAction = 'manipulation';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', ID.chatToolsPanel);
    button.setAttribute('aria-expanded', 'false');
    button.innerHTML = '<i class="fa-solid fa-ellipsis" aria-hidden="true"></i>';

    const panel = HOST_DOC.createElement('section');
    panel.id = ID.chatToolsPanel;
    panel.className = 'popup';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '会话侠');
    panel.setAttribute('aria-modal', 'false');
    panel.dataset.tleChatToolsPanel = '';
    panel.innerHTML = `
      <header class="tle-chat-tools-header">
        <strong>会话侠</strong>
        <div class="tle-chat-tools-header-actions" data-chat-quick-actions hidden>
          <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="new" title="新建聊天" aria-label="新建聊天">
            <i class="fa-solid fa-comments" aria-hidden="true"></i><span>新建</span>
          </button>
          <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="close" title="关闭当前聊天" aria-label="关闭当前聊天">
            <i class="fa-solid fa-times" aria-hidden="true"></i><span>关闭</span>
          </button>
          <button type="button" class="menu_button tle-chat-quick-action" data-chat-quick-action="files" title="管理聊天文件" aria-label="管理聊天文件">
            <i class="fa-solid fa-address-book" aria-hidden="true"></i><span>文件</span>
          </button>
        </div>
        <button type="button" class="menu_button menu_button_icon" data-chat-tools-close aria-label="关闭会话侠">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </header>
      <nav class="tle-chat-tools-tabs" aria-label="会话侠页面"></nav>
      <section class="tle-chat-tools-page" data-chat-tools-page="recent" hidden>
        <div class="tle-chat-tools-recent-toolbar">
          <input type="search" class="tle-search-field text_pole" data-chat-tools-recent-search placeholder="搜索角色名、聊天名称或消息" autocomplete="off" spellcheck="false" aria-label="搜索最近聊天">
          <button type="button" class="menu_button" data-chat-tools-current-filter aria-pressed="false">当前角色</button>
          <button type="button" class="menu_button menu_button_icon" data-chat-tools-recent-refresh title="刷新最近聊天" aria-label="刷新最近聊天">
            <i class="fa-solid fa-rotate" aria-hidden="true"></i>
          </button>
          <small class="tle-chat-tools-recent-count" data-tle-recent-count>—</small>
        </div>
        <div class="welcomePanel tle-chat-tools-recent-root">
          <div class="welcomeRecent">
            <div class="recentChatList" data-tle-recent-chat-list>
              <div class="noRecentChat">切换到此页面后读取最近聊天</div>
            </div>
          </div>
        </div>
      </section>
`;

    const quickActions = panel.querySelector('[data-chat-quick-actions]');
    if (quickActions) quickActions.hidden = !chatQuickActionsEnabled;

    state.chatTools.recent.list = panel.querySelector('[data-tle-recent-chat-list]');
    state.chatTools.recent.search = panel.querySelector('[data-chat-tools-recent-search]');
    state.chatTools.recent.refreshButton = panel.querySelector('[data-chat-tools-recent-refresh]');
    state.chatTools.recent.filterButton = panel.querySelector('[data-chat-tools-current-filter]');
    state.chatTools.recent.search?.addEventListener('input', filterRecentChatRows);
    panel.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const row = event.target?.closest?.('[data-recent-chat-item]');
      if (!row || event.target !== row) return;
      event.preventDefault();
      void openRecentChatItem(row);
    });

    HOST_DOC.body.append(button, panel);
    state.chatTools.button = button;
    state.chatTools.panel = panel;
    state.chatTools.pageRegistryUI = sessionPageRegistry.core.mountUI(panel, {
      getActivePage: () => state.chatTools.page,
      onFallback: page => setChatToolsPage(page, false),
    });
    state.chatTools.pageRegistryUI.setActive(state.chatTools.page);
    HOST_DOC.addEventListener('pointerdown', event => {
      if (!state.chatTools.open) return;
      const target = event.target;
      if (target?.closest?.('#' + ID.chatToolsPanel + ', #' + ID.chatToolsButton)) return;
      closeChatTools(false);
    }, { capture: true, signal: state.abort.signal });
  }

  function getNativeChatMenuActionElement(id) {
    const candidates = [...HOST_DOC.querySelectorAll(`#options [id="${id}"]`)];
    if (!candidates.length) return null;

    // ST currently has two option_close_chat anchors. The first is a hidden
    // compatibility copy; prefer the actual menu item without displayNone.
    return candidates.find(element => !element.classList.contains('displayNone'))
      || (id === 'option_close_chat' ? candidates[candidates.length - 1] : candidates[0]);
  }

  function runChatQuickAction(actionId) {
    if (!chatToolsEnabled || !chatQuickActionsEnabled) return;
    if (!getActiveChatActionContext()) {
      chatActionNotify('error', '请先进入一个角色或群聊。');
      return;
    }

    const nativeIds = {
      new: 'option_start_new_chat',
      close: 'option_close_chat',
      files: 'option_select_chat',
    };
    const nativeId = nativeIds[actionId];
    if (!nativeId) return;

    const target = getNativeChatMenuActionElement(nativeId);
    if (!target) {
      chatActionNotify('error', '当前酒馆未找到对应的原生聊天操作入口。');
      return;
    }

    closeChatTools(false);
    try {
      target.click();
      queueChatShortcutRefresh();
    } catch (error) {
      chatActionNotify('error', error?.message || '无法调用酒馆原生聊天操作。');
    }
  }

  const DEBUGGER_ID = 'tle-mobile-debugger';
  function openMobileDebugger() {
    let panel = HOST_DOC.getElementById(DEBUGGER_ID);
    if (panel) {
      if (typeof panel.showModal === 'function' && !panel.open) {
        try { panel.showModal(); } catch { panel.setAttribute('open', ''); }
      } else if (!panel.open) panel.setAttribute('open', '');
      return panel;
    }
    panel = HOST_DOC.createElement('dialog');
    panel.id = DEBUGGER_ID;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'TLE 移动端调试台');
    panel.innerHTML = `
      <header class="tle-debug-head">
        <strong>TLE Debugger</strong>
        <span>移动端调试台</span>
        <button type="button" data-debug-action="close" aria-label="关闭">×</button>
      </header>
      <div class="tle-debug-body">
        <p class="tle-debug-hint">在宿主酒馆页面执行 JS。可使用 window、document，以及下方提供的 TLE 辅助对象。</p>
        <textarea data-debug-code spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="// 示例：\nreturn [...document.querySelectorAll('#reasoning_select')].map(el => ({tag:el.tagName,value:el.value,html:el.outerHTML}));"></textarea>
        <div class="tle-debug-actions">
          <button type="button" data-debug-action="run">运行 JS</button>
          <button type="button" data-debug-action="copy">复制结果</button>
          <button type="button" data-debug-action="clear">清空</button>
          <button type="button" data-debug-action="report">复制完整诊断</button>
        </div>
        <div class="tle-debug-label">执行结果 / console 输出</div>
        <pre data-debug-output>等待执行。可使用 TLE.inspect(selector)、TLE.ancestors(selector)、TLE.styles(selector)。</pre>
        <div class="tle-debug-label">快捷查询</div>
        <div class="tle-debug-actions">
          <button type="button" data-debug-action="reasoning">检查推理控件</button>
          <button type="button" data-debug-action="station">检查信息站</button>
        </div>
      </div>`;
    // IMPORTANT: when AdvancedFormatting is open, mount the debugger inside it.
    // TT treats taps/focus outside a native drawer as a dismissal gesture. A
    // body-level fixed dialog is still an outside target, even if it visually
    // covers the drawer. Mounting inside makes the textarea and its controls
    // descendants of the active drawer in the actual event path.
    const nativeDrawerHost = HOST_DOC.querySelector('#AdvancedFormatting.openDrawer, #advanced_formatting.openDrawer');
    const debuggerMount = nativeDrawerHost || HOST_DOC.body;
    debuggerMount.appendChild(panel);
    panel.dataset.tleMount = nativeDrawerHost ? 'advanced-formatting' : 'body-fallback';
    // Do not install capture-phase stopPropagation handlers on this panel.
    // They run before child buttons' target handlers and make every button inert.
    // The debugger is mounted inside #AdvancedFormatting when that drawer is open,
    // so its DOM ancestry already keeps it inside the native drawer boundary.
    // Snapshot the currently open drawers when the debugger opens as a final
    // fallback; the continuous observer below retains the state if TT already
    // closed a drawer during the pointer/touch sequence.
    panel.addEventListener('cancel', event => {
      event.preventDefault();
      try { panel.close(); } catch { panel.removeAttribute('open'); }
    });
    panel.addEventListener('click', async event => {
      const button = event.target.closest('[data-debug-action]');
      if (!button) return;
      const action = button.dataset.debugAction;
      const output = panel.querySelector('[data-debug-output]');
      const code = panel.querySelector('[data-debug-code]');
      if (action === 'close') { try { panel.close(); } catch { panel.removeAttribute('open'); } return; }
      if (action === 'clear') { output.textContent = ''; return; }
      if (action === 'copy') {
        try { await HOST_WIN.navigator.clipboard.writeText(output.textContent); output.textContent += '\n\n[已复制]'; }
        catch (e) { output.textContent += '\n复制失败：' + e.message; }
        return;
      }
      if (action === 'report') { copyDiagnosticReport(); return; }
      if (action === 'reasoning') {
        code.value = `return [...document.querySelectorAll('#reasoning_select, #AdvancedFormatting select, #openai_reasoning_effort')].map(el => ({tag:el.tagName,id:el.id,value:el.value,selectedText:el.selectedOptions?.[0]?.textContent?.trim(),options:[...(el.options||[])].map(o=>({value:o.value,text:o.textContent.trim(),selected:o.selected})),html:el.outerHTML.slice(0,3000)}));`;
      } else if (action === 'station') {
        code.value = `return [...document.querySelectorAll('.tle-sidebar-info, .tle-sidebar-info *')].slice(0,100).map(el => {const s=getComputedStyle(el),r=el.getBoundingClientRect();return {tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',text:el.children.length?'':el.textContent?.trim().slice(0,120),display:s.display,visibility:s.visibility,opacity:s.opacity,color:s.color,rect:{x:r.x,y:r.y,width:r.width,height:r.height}}});`;
      }
      if (action === 'run' || action === 'reasoning' || action === 'station') {
        const logs = [];
        const original = {};
        const methods = ['log','info','warn','error','debug'];
        for (const method of methods) {
          original[method] = HOST_WIN.console[method];
          HOST_WIN.console[method] = (...args) => {
            logs.push(`[console.${method}] ` + args.map(v => {
              try { return typeof v === 'string' ? v : JSON.stringify(v); } catch { return String(v); }
            }).join(' '));
            if (logs.length > 100) logs.shift();
          };
        }
        const TLE = {
          inspect(selector, root = HOST_DOC) {
            return [...root.querySelectorAll(selector)].slice(0,100).map(el => ({
              tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',
              text:el.children.length?'':(el.textContent||'').trim().slice(0,200),
              html:el.outerHTML?.slice(0,4000),value:'value' in el?el.value:undefined,
              rect:(r=>({x:r.x,y:r.y,width:r.width,height:r.height}))(el.getBoundingClientRect())
            }));
          },
          styles(selector, root = HOST_DOC) {
            return [...root.querySelectorAll(selector)].slice(0,100).map(el => {
              const s=HOST_WIN.getComputedStyle(el),r=el.getBoundingClientRect();
              return {selector,tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',
                display:s.display,visibility:s.visibility,opacity:s.opacity,color:s.color,
                background:s.backgroundColor,position:s.position,zIndex:s.zIndex,overflow:s.overflow,
                pointerEvents:s.pointerEvents,rect:{x:r.x,y:r.y,width:r.width,height:r.height}};
            });
          },
          ancestors(selector) {
            const el=HOST_DOC.querySelector(selector); if(!el)return [];
            const rows=[];let n=el;
            while(n&&rows.length<20){const s=HOST_WIN.getComputedStyle(n),r=n.getBoundingClientRect();rows.push({
              tag:n.tagName,id:n.id,className:typeof n.className==='string'?n.className:'',
              display:s.display,visibility:s.visibility,opacity:s.opacity,position:s.position,zIndex:s.zIndex,
              overflow:s.overflow,rect:{x:r.x,y:r.y,width:r.width,height:r.height}});n=n.parentElement;}
            return rows;
          }
        };
        try {
          const runner = HOST_WIN.Function('TLE','window','document', `return (async()=>{${code.value}\n})()`);
          const result = await runner(TLE, HOST_WIN, HOST_DOC);
          let rendered;
          try { rendered = JSON.stringify(result, null, 2); } catch { rendered = String(result); }
          output.textContent = [rendered ?? String(result), ...logs].filter(Boolean).join('\n\n') || '执行完成（无返回值）。';
        } catch (error) {
          output.textContent = `${error?.name || 'Error'}: ${error?.message || error}\n${error?.stack || ''}`;
        } finally {
          for (const method of methods) HOST_WIN.console[method] = original[method];
        }
      }
    });
    try {
      if (typeof panel.showModal === 'function') {
        panel.showModal();
        panel.dataset.tleTopLayer = 'native-dialog';
      } else {
        panel.setAttribute('open', '');
        panel.dataset.tleTopLayer = 'open-attribute-fallback';
      }
    } catch (error) {
      panel.setAttribute('open', '');
      panel.dataset.tleTopLayer = 'open-attribute-fallback';
      rememberDiagnosticError('debugger-dialog-open', error?.message || error);
    }
    return panel;
  }

  function syncDiagnosticButtonPosition() {
    const button = state.diagnosticButton;
    if (!button?.isConnected) return;
    const viewport = HOST_WIN.visualViewport;
    const layoutWidth = HOST_DOC.documentElement.clientWidth || HOST_WIN.innerWidth || 0;
    const visualLeft = Math.max(0, Number(viewport?.offsetLeft) || 0);
    const visualTop = Math.max(0, Number(viewport?.offsetTop) || 0);
    const visualWidth = Number(viewport?.width) || layoutWidth;
    const rightGap = Math.max(0, layoutWidth - visualLeft - visualWidth);

    button.style.setProperty('top',
      `calc(env(safe-area-inset-top, 0px) + ${visualTop}px + 52px)`, 'important');
    button.style.setProperty('right',
      `calc(env(safe-area-inset-right, 0px) + ${rightGap}px + 12px)`, 'important');
    button.style.setProperty('bottom', 'auto', 'important');
    button.style.setProperty('left', 'auto', 'important');
  }

  function createDiagnosticButton() {
    if (!diagnosticMode || state.diagnosticButton?.isConnected) return;

    const staleButton = HOST_DOC.getElementById(ID.diagnosticButton);
    if (staleButton && staleButton !== state.diagnosticButton) {
      try { staleButton.hidePopover?.(); } catch {}
      staleButton.remove();
    }

    const button = HOST_DOC.createElement('button');
    button.id = ID.diagnosticButton;
    button.type = 'button';
    button.title = '一键采集并复制完整诊断报告';
    button.setAttribute('aria-label', '一键采集并复制完整诊断报告');
    button.innerHTML = '<i class="fa-solid fa-stethoscope" aria-hidden="true"></i>';
    HOST_DOC.body.appendChild(button);
    state.diagnosticButton = button;

    let popoverError = null;
    if (typeof button.showPopover === 'function') {
      button.setAttribute('popover', 'manual');
      try {
        button.showPopover();
        if (!button.matches(':popover-open')) {
          throw new Error('showPopover() returned without entering the Top Layer');
        }
        button.dataset.tlePositioning = 'top-layer-popover';
      } catch (error) {
        popoverError = error;
        try { button.hidePopover?.(); } catch {}
        button.removeAttribute('popover');
      }
    } else {
      popoverError = new Error('Popover API unavailable');
    }

    if (!button.dataset.tlePositioning) {
      // A failed/unsupported Popover must not retain the popover attribute:
      // a closed popover is UA-hidden regardless of ordinary display styling.
      button.removeAttribute('popover');
      button.dataset.tlePositioning = 'fixed-document-root-fallback';
      button.dataset.tlePositioningError = String(popoverError?.message || popoverError || 'Popover unavailable').slice(0, 220);
      // Move outside body-level transforms/overflow before using fixed positioning.
      HOST_DOC.documentElement.appendChild(button);
      button.style.setProperty('position', 'fixed', 'important');
      button.style.setProperty('z-index', '2147483647', 'important');
      button.style.setProperty('visibility', 'visible', 'important');
      button.style.setProperty('pointer-events', 'auto', 'important');
      rememberDiagnosticError('diagnostic-button-top-layer-fallback', button.dataset.tlePositioningError);
    }

    syncDiagnosticButtonPosition();
  }

  function watchDiagnosticButton() {
    if (state.diagnosticButtonObserver || typeof HOST_WIN.MutationObserver !== 'function') return;
    const observer = new HOST_WIN.MutationObserver(records => {
      if (state.destroyed || !diagnosticMode) return;
      const button = state.diagnosticButton;
      if (button?.isConnected) return;
      const removedCurrentButton = records.some(record =>
        [...record.removedNodes].some(node =>
          node === button || (node?.nodeType === 1 && node.contains?.(button))
        )
      );
      if (!removedCurrentButton || state.diagnosticButtonRepairFrame) return;
      state.diagnosticButtonRepairFrame = HOST_WIN.requestAnimationFrame(performanceSampler.wrapCallback('core.diagnostic-button.frame', () => {
        state.diagnosticButtonRepairFrame = 0;
        if (state.destroyed || !diagnosticMode || state.diagnosticButton?.isConnected) return;
        state.diagnosticButton = null;
        createDiagnosticButton();
      }));
    });
    if (HOST_DOC.body) observer.observe(HOST_DOC.body, { childList: true });
    if (HOST_DOC.documentElement) observer.observe(HOST_DOC.documentElement, { childList: true });
    state.diagnosticButtonObserver = observer;
  }

  function collectDiagnosticPreInteractionSnapshot(eventType) {
    const advanced = HOST_DOC.querySelector('#AdvancedFormatting, #advanced_formatting');
    const drawerIds = ['AdvancedFormatting', 'advanced_formatting', 'left-nav-panel', 'rm_api_block'];
    const drawers = drawerIds.map(id => {
      const el = HOST_DOC.getElementById(id);
      if (!el) return { id, exists: false };
      const style = HOST_WIN.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        id,
        exists: true,
        className: typeof el.className === 'string' ? el.className.slice(0, 180) : '',
        open: el.classList.contains('openDrawer'),
        display: style.display,
        visibility: style.visibility,
        rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
      };
    });

    const controls = advanced
      ? [...advanced.querySelectorAll('select, input, textarea, button, [role="combobox"], [role="listbox"], [aria-haspopup], [data-select], [class*="select"], [class*="dropdown"]')]
          .slice(0, 160).map((el, index) => {
            const style = HOST_WIN.getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            const isReasoningControl = el.id === 'reasoning_select' || el.id === 'openai_reasoning_effort';
            return {
              index,
              tag: el.tagName,
              id: el.id || '',
              className: typeof el.className === 'string' ? el.className.slice(0, 180) : '',
              type: el.getAttribute('type') || '',
              role: el.getAttribute('role') || '',
              ariaHaspopup: el.getAttribute('aria-haspopup') || '',
              dataAttributeNames: [...el.attributes].filter(a => a.name.startsWith('data-')).slice(0, 12).map(a => a.name),
              selectedIndex: isReasoningControl && el.tagName === 'SELECT' ? el.selectedIndex : null,
              optionCount: el.tagName === 'SELECT' ? el.options.length : null,
              visible: Boolean(el.getClientRects().length && rect.width > 0 && rect.height > 0
                && style.display !== 'none' && style.visibility !== 'hidden'),
              display: style.display,
              rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
            };
          })
      : [];

    const structure = [];
    if (advanced) {
      const walk = (root, depth = 0) => {
        if (depth > 7 || structure.length >= 220) return;
        for (const child of [...root.children]) {
          structure.push({
            depth,
            tag: child.tagName,
            id: child.id || '',
            className: typeof child.className === 'string' ? child.className.slice(0, 180) : '',
            role: child.getAttribute('role') || '',
            childCount: child.children?.length || 0,
          });
          walk(child, depth + 1);
          if (structure.length >= 220) break;
        }
      };
      walk(advanced);
    }

    const active = HOST_DOC.activeElement;
    return {
      capturedAt: new Date().toISOString(),
      eventType,
      activeElement: active ? {
        tag: active.tagName,
        id: active.id || '',
        className: typeof active.className === 'string' ? active.className.slice(0, 120) : '',
        type: active.getAttribute?.('type') || '',
        contentEditable: Boolean(active.isContentEditable),
      } : null,
      drawers,
      advancedFormattingExists: Boolean(advanced),
      advancedFormattingControls: controls,
      advancedFormattingStructure: structure,
      privacy: '仅记录控件结构与几何信息；不读取 input/textarea/select 的输入值或任意选项文本。',
    };
  }

  function captureDiagnosticBeforeDismiss(event) {
    if (!diagnosticMode || !state.diagnosticButton?.isConnected) return;
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    if (!target?.closest?.('#' + ID.diagnosticButton)) return;

    // Preserve the exact pre-click现场 before focus, keyboard, or native-drawer
    // dismissal can alter it. touchstart/pointerdown/mousedown share one snapshot.
    if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
    else event.stopPropagation();
    const now = Date.now();
    if (!diagnosticCaptureSnapshot || now - diagnosticCaptureSnapshot.capturedAtMs > 2500) {
      try {
        const pre = collectDiagnosticPreInteractionSnapshot(event.type);
        const report = collectDiagnosticReport();
        report.preInteractionSnapshot = pre;
        report.capture = { trigger: 'floating-diagnostic-button', eventType: event.type, capturedBeforeClick: true };
        diagnosticPreInteractionSnapshot = pre;
        diagnosticCaptureSnapshot = { capturedAtMs: now, report };
      } catch (error) {
        diagnosticCaptureSnapshot = { capturedAtMs: now, report: null, error: sanitizeDiagnosticText(error?.message || error, 240) };
      }
    }
  }

  function handleDiagnosticButtonClick(event) {
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    if (!target?.closest?.('#' + ID.diagnosticButton)) return;
    event.preventDefault();
    if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
    else event.stopPropagation();
    void copyDiagnosticReport();
  }

  function setDiagnosticMode(enabled) {
    diagnosticMode = Boolean(enabled);
    try { HOST_WIN.localStorage.setItem(DIAGNOSTIC_MODE_KEY, String(diagnosticMode)); } catch {}

    if (diagnosticMode) {
      try { requestDiagnosticClientHints(); } catch { diagnosticClientHints = { status: 'client-hints-error' }; }
      if (!state.diagnosticAbort) {
        state.diagnosticAbort = new HOST_WIN.AbortController();
        const positionSignal = state.diagnosticAbort.signal;
        const syncPosition = () => syncDiagnosticButtonPosition();
        HOST_WIN.addEventListener('resize', syncPosition, { passive: true, signal: positionSignal });
        if (HOST_WIN.visualViewport?.addEventListener) {
          HOST_WIN.visualViewport.addEventListener('resize', syncPosition, { passive: true, signal: positionSignal });
          HOST_WIN.visualViewport.addEventListener('scroll', syncPosition, { passive: true, signal: positionSignal });
        }
        HOST_WIN.addEventListener('click', handleDiagnosticButtonClick, {
          capture: true, signal: state.diagnosticAbort.signal,
        });
        // Guard the diagnostic gesture at window capture so it never reaches
        // document-level TT/ST outside-tap handlers that dismiss native drawers.
        // Keep the listeners passive and do not preventDefault, so click still fires.
        HOST_WIN.addEventListener('touchstart', captureDiagnosticBeforeDismiss, { capture: true, passive: true, signal: state.diagnosticAbort.signal });
        HOST_WIN.addEventListener('pointerdown', captureDiagnosticBeforeDismiss, { capture: true, passive: true, signal: state.diagnosticAbort.signal });
        HOST_WIN.addEventListener('mousedown', captureDiagnosticBeforeDismiss, { capture: true, passive: true, signal: state.diagnosticAbort.signal });
        HOST_WIN.addEventListener('error', event => {
          rememberDiagnosticError(
            'error', event.message || event.error?.message || 'Resource or script error',
            event.filename || '', event.lineno, event.colno,
          );
        }, { capture: true, signal: state.diagnosticAbort.signal });
        HOST_WIN.addEventListener('unhandledrejection', event => {
          const reason = event.reason;
          rememberDiagnosticError('unhandledrejection',
            typeof reason?.message === 'string' ? reason.message : (typeof reason === 'string' ? '[string rejection omitted for privacy]' : 'Unhandled Promise rejection'));
        }, { signal: state.diagnosticAbort.signal });
      }
      // Enabling diagnostic mode must create and protect the floating entry immediately.
      createDiagnosticButton();
      watchDiagnosticButton();
    } else {
      state.diagnosticAbort?.abort();
      state.diagnosticAbort = null;
      state.diagnosticButtonObserver?.disconnect();
      state.diagnosticButtonObserver = null;
      if (state.diagnosticButtonRepairFrame) HOST_WIN.cancelAnimationFrame(state.diagnosticButtonRepairFrame);
      state.diagnosticButtonRepairFrame = 0;
      diagnosticPreInteractionSnapshot = null;
      diagnosticCaptureSnapshot = null;
      try { state.diagnosticButton?.hidePopover?.(); } catch {}
      state.diagnosticButton?.remove();
      state.diagnosticButton = null;
    }

    const status = state.panel?.querySelector('[data-tle-diagnostic-status]');
    if (status) status.textContent = diagnosticMode
      ? '诊断模式已开启：悬浮按钮可采集报告，当前页面错误开始记录。'
      : '诊断模式已关闭：悬浮按钮已移除，页面错误监听已停止。';
  }

  function flashDiagnosticButton(success) {
    const button = state.diagnosticButton;
    if (!button) return;
    button.dataset.result = success ? 'success' : 'error';
    button.innerHTML = success
      ? '<i class="fa-solid fa-check" aria-hidden="true"></i>'
      : '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>';
    button.title = success ? '诊断报告已复制' : '复制失败，已尝试打开备用报告';
    HOST_WIN.setTimeout(() => {
      if (!button.isConnected) return;
      delete button.dataset.result;
      button.innerHTML = '<i class="fa-solid fa-stethoscope" aria-hidden="true"></i>';
      button.title = '一键采集并复制完整诊断报告';
    }, 1800);
  }

  // Sidebar search: host data is read through getContext, never imported into
  // this script's iframe (importing script.js there would boot a second host).
  const GLOBAL_SEARCH_ID = 'tle-global-search-panel';
  const SEARCH_PANELS = {
    'left-nav-panel': '预设管理', rm_api_block: 'API 连接配置',
    AdvancedFormatting: '高级格式化设置', WorldInfo: '世界书管理',
    'user-settings-block': '用户设置', Backgrounds: '背景设置',
    'bg-menu': '背景设置', rm_extensions_block: '扩展程序',
    PersonaManagement: 'User 身份管理', 'right-nav-panel': '角色管理',
    [ID.panel]: '布局引擎设置',
  };
  const search = {
    controls: new Map(), observer: null, refreshTimer: 0, renderTimer: 0,
    jumpAbort: null, highlight: null, highlightResolver: null, catalogPromise: null, limit: 60,
    matches: [], composing: false, lastIndexAt: 0,
  };
  const searchText = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
  const searchContext = () => HOST_WIN.SillyTavern?.getContext?.() || {};
  const searchSelector = id => '#' + HOST_WIN.CSS.escape(id);

  function searchLabel(node) {
    if (!node) return '';
    const copy = node.cloneNode(true);
    copy.querySelectorAll('input, select, textarea, button, script, style, .notes, .description').forEach(el => el.remove());
    return (copy.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 150);
  }

  function collectSearchControls(doc = HOST_DOC) {
    // Keep stable identifiers, not references to unmounted TT controls.
    for (const [panelId, panelName] of Object.entries(SEARCH_PANELS)) {
      const root = doc.getElementById(panelId);
      if (!root) continue;
      const labels = new Map([...root.querySelectorAll('label[for]')].map(label => [label.htmlFor, label]));
      for (const control of root.querySelectorAll('input[id]:not([type="hidden"]):not([type="password"]):not([type="file"]), select[id], textarea[id], button[id], [role="button"][id]')) {
        if (control.closest('#' + GLOBAL_SEARCH_ID + ', #character_template, #avatar_template, .popup')) continue;
        if (control.hasAttribute('data-for')) continue; // range + numeric counter represent one setting
        const label = labels.get(control.id) || control.closest('label');
        const rangeTitle = control.closest('.range-block')?.querySelector('.range-block-title');
        const title = searchLabel(label) || searchLabel(rangeTitle) || control.getAttribute('aria-label') || control.getAttribute('title') ||
          searchLabel(control.previousElementSibling) || control.getAttribute('placeholder');
        if (!title || title.length > 150) continue;
        const disclosures = [];
        for (let el = control.parentElement; el && el !== root; el = el.parentElement) {
          if (el.matches('details, .inline-drawer')) {
            const toggle = el.querySelector(':scope > summary, :scope > .inline-drawer-toggle');
            disclosures.unshift({ id: el.id, title: searchLabel(toggle) });
          }
        }
        let translated = title;
        try { translated = searchContext().translate?.(title) || title; } catch {}
        const apiBlock = control.closest('[id$="_api-settings"], [id$="_api-presets"], #openai_settings, #range_block_openai, #range_block_novel');
        const apiId = apiBlock?.id.match(/^(kobold|novel|openai|textgenerationwebui)_/)?.[1] ||
          apiBlock?.id.match(/^range_block_(openai|novel)$/)?.[1] ||
          (panelId === 'left-nav-panel' ? control.id.match(/_(openai|novel|textgenerationwebui)$/)?.[1] : null);
        const entry = { category: '设置', title: translated, subtitle: panelName, apiId,
          keywords: `${title} ${control.id} ${control.getAttribute('data-i18n') || ''}`,
          kind: 'control', panelId, targetId: control.id, disclosures };
        // Static HTML fills gaps; mounted, translated controls take precedence.
        if (doc === HOST_DOC || !search.controls.has(control.id)) search.controls.set(control.id, entry);
      }
    }
  }

  function buildGlobalSearchIndex() {
    collectSearchControls();
    const entries = [], keys = new Set();
    const add = entry => {
      if (!String(entry.title || '').trim()) return;
      const key = `${entry.kind}:${entry.panelId || ''}:${entry.targetId || entry.identity || entry.title}`;
      if (keys.has(key)) return;
      keys.add(key);
      entries.push({ ...entry, titleKey: searchText(entry.title),
        keywords: searchText(`${entry.category} ${entry.title} ${entry.subtitle || ''} ${entry.keywords || ''}`) });
    };
    for (const [panelId, title] of Object.entries(SEARCH_PANELS)) {
      if (HOST_DOC.getElementById(panelId)) add({ kind: 'panel', panelId, title, category: '导航', subtitle: '打开面板', keywords: panelId });
    }
    const ctx = searchContext();
    const activeApi = ctx.mainApi === 'koboldhorde' ? 'kobold' : ctx.mainApi;
    for (const entry of search.controls.values()) {
      if (entry.apiId && activeApi && entry.apiId !== activeApi) continue;
      add(entry);
    }
    for (const [setting, title] of [['record-preview-enabled', '首页 记录预览'], ['pc-hamburger', 'PC 汉堡导航'], ['diagnostic-mode', '诊断模式 引擎体检仪'],
      ['compat-layer-repair', '兼容性修复 标准层级'],
      ['compat-panel-bg', '兼容性修复 面板背景']]) {
      add({ kind: 'control', targetId: `tle-setting-${setting}`, selector: `[data-tle-setting="${setting}"]`,
        category: '设置', panelId: ID.panel, title, subtitle: '布局引擎设置' });
    }
    for (const character of ctx.characters || []) {
      if (!character?.avatar) continue;
      add({ kind: 'character', identity: character.avatar, title: character.name || character.avatar,
        category: '角色卡', subtitle: character.avatar, panelId: 'right-nav-panel', keywords: '角色 character' });
    }
    for (const [identity, name] of Object.entries(ctx.powerUserSettings?.personas || {})) {
      add({ kind: 'persona', identity, title: name || identity, category: 'User 身份',
        subtitle: ctx.powerUserSettings?.persona_descriptions?.[identity]?.title || identity,
        panelId: 'PersonaManagement', keywords: '用户 人设 persona' });
    }
    const presets = [
      ['openai', 'settings_preset_openai', '对话补全预设', 'left-nav-panel'],
      ['textgenerationwebui', 'settings_preset_textgenerationwebui', '文本补全预设', 'left-nav-panel'],
      ['context', 'context_presets', '上下文模板', 'AdvancedFormatting'],
      ['instruct', 'instruct_presets', '指令模板', 'AdvancedFormatting'],
      ['sysprompt', 'sysprompt_select', '系统提示词', 'AdvancedFormatting'],
      ['reasoning', 'reasoning_select', '推理格式', 'AdvancedFormatting'],
    ];
    for (const [apiId, targetId, category, panelId] of presets) {
      const select = HOST_DOC.getElementById(targetId);
      let names = [...(select?.options || [])].filter(o => o.value !== '' && !o.disabled).map(o => o.textContent.trim());
      try {
        const list = ctx.getPresetManager?.(apiId)?.getPresetList?.(apiId)?.preset_names;
        if (list) names = Array.isArray(list) ? list : Object.keys(list);
      } catch (error) { console.debug('[TLE Search] 预设索引暂不可用', apiId); }
      for (const title of names) add({ kind: 'preset', identity: `${apiId}:${title}`, targetId: `${targetId}:${title}`,
        selectId: targetId, apiId, title, category, panelId, subtitle: '定位预设选择器', keywords: 'preset 预设' });
    }
    for (const select of HOST_DOC.querySelectorAll('#themes, #world_editor_select')) {
      for (const option of select.options) {
        if (!option.value || option.disabled) continue;
        add({ kind: 'option', identity: `${select.id}:${option.value}`, selectId: select.id,
          title: option.textContent.trim(), category: select.id === 'themes' ? '主题' : '世界书',
          panelId: select.closest('.drawer-content')?.id, subtitle: '定位选择器' });
      }
    }
    const currentCharacter = ctx.characters?.[ctx.characterId];
    let presetRegex = [];
    try { presetRegex = ctx.getPresetManager?.()?.readPresetExtensionField?.({ path: 'regex_scripts' }) || []; } catch {}
    for (const [scripts, container, subtitle] of [
      [ctx.extensionSettings?.regex, 'saved_regex_scripts', '全局正则'],
      [currentCharacter?.data?.extensions?.regex_scripts, 'saved_scoped_scripts', '当前角色正则'],
      [presetRegex, 'saved_preset_scripts', '当前预设正则'],
    ]) {
      if (!Array.isArray(scripts)) continue;
      for (const rule of scripts) add({ kind: 'regex', identity: `${container}:${rule.id || rule.scriptName}`,
        ruleId: rule.id, title: rule.scriptName, category: '正则', subtitle,
        panelId: 'rm_extensions_block', container, keywords: 'regex 正则表达式' });
    }
    for (const row of HOST_DOC.querySelectorAll('#regex_container .regex-script-label')) {
      const container = row.closest('#saved_regex_scripts, #saved_scoped_scripts, #saved_preset_scripts')?.id;
      if (!container) continue;
      add({ kind: 'regex', identity: `${container}:${row.id || searchLabel(row.querySelector('.regex_script_name'))}`,
        ruleId: row.id, title: searchLabel(row.querySelector('.regex_script_name')), category: '正则',
        subtitle: '正则规则', panelId: 'rm_extensions_block', container });
    }
    search.lastIndexAt = Date.now();
    return entries;
  }

  function refreshSearchIndex() {
    if (state.destroyed) return;
    try {
      state.globalSearchIndex = buildGlobalSearchIndex();
      const input = state.globalSearchPanel?.querySelector('input');
      if (state.globalSearchView === 'search' && input?.value) renderGlobalSearchResults(input.value);
    } catch (error) { console.warn('[TLE Search] 索引刷新失败', error); }
  }

  function loadSearchCatalog() {
    // TT may park unopened settings outside document. Read markup only, using
    // the current host's same-origin page; never run scripts in the parsed HTML.
    if (search.catalogPromise) return search.catalogPromise;
    search.catalogPromise = HOST_WIN.fetch(HOST_WIN.location.pathname, { signal: state.abort.signal })
      .then(response => { if (!response.ok) throw new Error('设置目录不可用'); return response.text(); })
      .then(html => {
        if (state.destroyed) return;
        collectSearchControls(new HOST_WIN.DOMParser().parseFromString(html, 'text/html'));
        refreshSearchIndex();
      }).catch(error => {
        if (error.name !== 'AbortError') console.debug('[TLE Search] 使用已加载设置目录', error.message);
      });
    return search.catalogPromise;
  }

  function clearSearchHighlight() {
    search.highlight?.classList.remove('tle-search-highlight');
    search.highlight = null;
    search.highlightResolver = null;
    HOST_DOC.getElementById('tle-search-location')?.remove();
  }

  function revealSearchAncestors(target) {
    const ancestors = [];
    for (let el = target?.parentElement; el && el !== HOST_DOC.body; el = el.parentElement) ancestors.unshift(el);
    for (const el of ancestors) {
      if (el.tagName === 'DETAILS' && !el.open) el.open = true;
      if (el.classList.contains('inline-drawer-content') && HOST_WIN.getComputedStyle(el).display === 'none') {
        el.parentElement?.querySelector(':scope > .inline-drawer-toggle')?.click();
      }
      // The installed regex grouping UI uses its own disclosure, separate from
      // the enable/disable toggle. Only open the group; never toggle its rules.
      if (el.classList.contains('rgm-content') && HOST_WIN.getComputedStyle(el).display === 'none') {
        el.parentElement?.querySelector(':scope > .rgm-header > .rgm-title[aria-expanded="false"]')?.click();
      }
    }
  }

  function openSearchPanel(panelId) {
    if (panelId === ID.panel) { setPanelOpen(true); return state.panel; }
    const panel = HOST_DOC.getElementById(panelId);
    const drawer = panel?.closest('.drawer');
    if (!panel || !drawer) throw new Error('目标面板尚未加载');
    if (!panel.classList.contains('openDrawer')) {
      const toggle = drawer.querySelector(':scope > .drawer-toggle');
      (toggle?.querySelector('.drawer-icon') || toggle)?.click();
    }
    return panel;
  }

  function waitSearchTarget(find, signal, timeout = 4500) {
    return new Promise((resolve, reject) => {
      let timer, frame, done = false;
      const finish = (value, error) => {
        if (done) return;
        done = true;
        observer.disconnect(); HOST_WIN.clearTimeout(timer); HOST_WIN.cancelAnimationFrame(frame);
        signal.removeEventListener('abort', abort);
        error ? reject(error) : resolve(value);
      };
      const abort = () => finish(null, new HOST_WIN.DOMException('已取消定位', 'AbortError'));
      const check = () => {
        frame = 0;
        if (signal.aborted || state.destroyed) return abort();
        try { const target = find(); if (target) finish(target); } catch (error) { finish(null, error); }
      };
      const observer = new HOST_WIN.MutationObserver(() => {
        if (!frame && !done) frame = HOST_WIN.requestAnimationFrame(check);
      });
      observer.observe(HOST_DOC.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'open', 'hidden'] });
      signal.addEventListener('abort', abort, { once: true });
      timer = HOST_WIN.setTimeout(() => finish(null, new Error('目标未显示，可能被当前筛选条件隐藏或已被删除')), timeout);
      check();
    });
  }

  function revealSearchDisclosurePath(entry, root) {
    for (const step of entry.disclosures || []) {
      const el = (step.id && HOST_DOC.getElementById(step.id)) || [...root.querySelectorAll('details, .inline-drawer')]
        .find(node => searchLabel(node.querySelector(':scope > summary, :scope > .inline-drawer-toggle')) === step.title);
      if (!el) continue;
      if (el.tagName === 'DETAILS') { if (!el.open) el.open = true; }
      else {
        const content = el.querySelector(':scope > .inline-drawer-content');
        if (content && HOST_WIN.getComputedStyle(content).display === 'none') el.querySelector(':scope > .inline-drawer-toggle')?.click();
      }
    }
  }

  function searchPageForItem(paginationId, predicate) {
    const jq = HOST_WIN.jQuery;
    if (!jq?.fn?.pagination) return;
    const pagination = jq(searchSelector(paginationId));
    const data = pagination.data('pagination');
    const items = data?.attributes?.dataSource;
    if (!Array.isArray(items)) return;
    const index = items.findIndex(predicate), pageSize = Number(data.model?.pageSize || data.attributes.pageSize);
    if (index < 0 || !pageSize) return;
    const page = Math.floor(index / pageSize) + 1;
    if (Number(pagination.pagination('getSelectedPageNum')) !== page) pagination.pagination('go', page);
  }

  async function jumpToSearchResult(entry) {
    search.jumpAbort?.abort();
    const controller = new HOST_WIN.AbortController();
    search.jumpAbort = controller;
    const signal = controller.signal;
    clearSearchHighlight();
    closeGlobalSearch();
    try {
      // Hide the rail first: setMobileNavOpen also closes the TLE panel.
      if (usesHamburger()) setMobileNavOpen(false);
      const root = openSearchPanel(entry.panelId);
      let target;
      if (entry.kind === 'character' || entry.kind === 'persona') {
        const character = entry.kind === 'character';
        if (character) HOST_DOC.getElementById('rm_button_characters')?.click();
        const inputId = character ? 'character_search_bar' : 'persona_search_bar';
        const input = await waitSearchTarget(() => HOST_DOC.getElementById(inputId), signal);
        // Native filtering and pagination reveal the item without selecting a
        // different chat or changing the active User identity.
        input.value = entry.title;
        input.dispatchEvent(new HOST_WIN.Event('input', { bubbles: true }));
        target = await waitSearchTarget(() => {
          const ctx = searchContext();
          const id = character ? ctx.characters?.findIndex(c => c.avatar === entry.identity) : -1;
          searchPageForItem(character ? 'rm_print_characters_pagination' : 'persona_pagination_container',
            item => character ? item?.item?.avatar === entry.identity : item === entry.identity);
          const node = character ? HOST_DOC.getElementById(`CharID${id}`) :
            [...root.querySelectorAll('.avatar-container[data-avatar-id]')].find(el => el.dataset.avatarId === entry.identity);
          return node && isActuallyVisible(node) ? node : null;
        }, signal);
      } else if (entry.kind === 'regex') {
        const regexRoot = await waitSearchTarget(() => HOST_DOC.getElementById('regex_container'), signal);
        const disclosure = regexRoot.querySelector('.inline-drawer-content');
        if (disclosure) revealSearchAncestors(disclosure.firstElementChild || disclosure);
        const container = await waitSearchTarget(() => HOST_DOC.getElementById(entry.container), signal);
        revealSearchAncestors(container);
        target = await waitSearchTarget(() => {
          const rows = [...container.querySelectorAll('.regex-script-label')];
          const row = rows.find(row => entry.ruleId ? row.id === entry.ruleId : searchLabel(row.querySelector('.regex_script_name')) === entry.title);
          if (row) revealSearchAncestors(row);
          return row?.isConnected && isActuallyVisible(row) ? row : null;
        }, signal);
      } else if (entry.kind === 'preset' || entry.kind === 'option') {
        const descriptor = search.controls.get(entry.selectId);
        target = await waitSearchTarget(() => {
          if (descriptor) revealSearchDisclosurePath(descriptor, root);
          return HOST_DOC.getElementById(entry.selectId);
        }, signal);
        const option = [...target.options].find(o => o.textContent.trim() === entry.title);
        if (!option) throw new Error('该条目已被删除，请重新搜索');
        // Highlight the native select and identify the desired option. Opening
        // a search result never dispatches change or silently applies a preset.
        const note = HOST_DOC.createElement('div');
        note.id = 'tle-search-location'; note.className = 'tle-search-location';
        note.textContent = `已找到：${entry.title} · 点击下方选择器选择此项`;
        target.before(note);
      } else if (entry.kind === 'control') {
        target = await waitSearchTarget(() => {
          revealSearchDisclosurePath(entry, root);
          return entry.selector ? root.querySelector(entry.selector) : HOST_DOC.getElementById(entry.targetId);
        }, signal);
      } else target = root;
      if (signal.aborted || state.destroyed) return;
      revealSearchAncestors(target);
      await waitSearchTarget(() => isActuallyVisible(target) ? target : null, signal);
      if (signal.aborted || state.destroyed) return;
      search.highlightResolver = () => {
        if (entry.kind === 'character') {
          const id = searchContext().characters?.findIndex(c => c.avatar === entry.identity);
          return HOST_DOC.getElementById(`CharID${id}`);
        }
        if (entry.kind === 'persona') return [...HOST_DOC.querySelectorAll('#user_avatar_block .avatar-container[data-avatar-id]')]
          .find(el => el.dataset.avatarId === entry.identity);
        if (entry.selector) return HOST_DOC.querySelector(entry.selector);
        return target.id ? HOST_DOC.getElementById(target.id) : target.isConnected ? target : null;
      };
      target.classList.add('tle-search-highlight'); search.highlight = target;
      target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      if (target.matches('input, select, textarea, button')) target.focus({ preventScroll: true });
    } catch (error) {
      if (error.name === 'AbortError' || state.destroyed) return;
      clearSearchHighlight();
      openGlobalSearch();
      const input = state.globalSearchPanel?.querySelector('input');
      if (input) {
        input.value = entry.title;
        renderGlobalSearchResults(input.value);
      }
      const status = state.globalSearchPanel?.querySelector('.tle-search-status');
      if (status) status.textContent = `无法定位：${error.message}`;
      console.warn('[TLE Search] 跳转失败', error);
    }
  }

  function renderGlobalSearchResults(query = '', preserveLimit = false) {
    const panel = state.globalSearchPanel;
    if (!panel) return;
    const results = panel.querySelector('.tle-search-results');
    const q = searchText(query), tokens = q.split(' ').filter(Boolean);
    panel.classList.toggle('has-query', Boolean(q));
    panel.querySelector('.tle-search-clear').hidden = !query;
    if (!preserveLimit) search.limit = 60;
    results.replaceChildren();

    const status = HOST_DOC.createElement('div');
    status.className = 'tle-search-status';
    status.setAttribute('role', 'status');
    if (!q) {
      search.matches = [];
      status.textContent = '输入关键词，搜索设置、角色、身份、预设和正则';
      results.append(status);
      return;
    }

    const score = item => item.titleKey === q ? 0 : item.titleKey.startsWith(q) ? 1 : item.titleKey.includes(q) ? 2 : 3;
    search.matches = state.globalSearchIndex.filter(item => tokens.every(token => item.keywords.includes(token)))
      .sort((a, b) => score(a) - score(b) || a.category.localeCompare(b.category, 'zh-CN'));
    status.textContent = search.matches.length ? `找到 ${search.matches.length} 项` : '无结果';
    results.append(status);

    const fragment = HOST_DOC.createDocumentFragment();
    for (const [index, item] of search.matches.slice(0, search.limit).entries()) {
      const button = HOST_DOC.createElement('button');
      button.type = 'button';
      button.className = 'tle-search-result';
      button.dataset.searchResult = String(index);
      const title = HOST_DOC.createElement('span'), subtitle = HOST_DOC.createElement('small');
      title.textContent = item.title;
      subtitle.textContent = `${item.category} · ${item.subtitle || ''}`;
      button.append(title, subtitle);
      fragment.append(button);
    }
    if (search.matches.length > search.limit) {
      const more = HOST_DOC.createElement('button');
      more.type = 'button';
      more.className = 'tle-search-more';
      more.textContent = `显示更多（还剩 ${search.matches.length - search.limit} 项）`;
      fragment.append(more);
    }
    results.append(fragment);
  }

  function closeGlobalSearch(restoreFocus = false) {
    HOST_WIN.clearTimeout(search.renderTimer);
    const input = state.globalSearchPanel?.querySelector('.tle-search-field');
    if (input) input.value = '';
    const clear = state.globalSearchPanel?.querySelector('.tle-search-clear');
    if (clear) clear.hidden = true;
    state.globalSearchView = 'search';
    if (state.globalSearchPanel) {
      state.globalSearchPanel.hidden = true;
      state.globalSearchPanel.setAttribute('aria-hidden', 'true');
    }
    renderGlobalSearchResults('');
    HOST_DOC.body.classList.remove('tle-global-search-open');
    state.globalSearchOpen = false;
    state.workspaceHeader?.querySelector('#' + ID.searchToggle)?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) {
      state.workspaceHeader?.querySelector('#' + ID.searchToggle)?.focus({ preventScroll: true });
    }
  }

  function openGlobalSearch() {
    if (!globalSearchEnabled || !state.globalSearchPanel) return;
    if (state.globalSearchOpen) {
      closeGlobalSearch(true);
      return;
    }
    if (quickPanel) closeQuickPanel(false);
    search.jumpAbort?.abort();
    setPanelOpen(false);
    closeMobileNativeDrawers();
    const panel = state.globalSearchPanel;
    panel.hidden = false;
    panel.setAttribute('aria-hidden', 'false');
    state.globalSearchOpen = true;
    state.workspaceHeader?.querySelector('#' + ID.searchToggle)?.setAttribute('aria-expanded', 'true');
    state.globalSearchView = 'search';
    HOST_DOC.body.classList.add('tle-global-search-open');
    const input = panel.querySelector('.tle-search-field');
    renderGlobalSearchResults(input?.value || '');
    if (input?.isConnected) input.focus({ preventScroll: true });
    if (state.mobileNav.open && isMobileViewport()) {
      HOST_WIN.requestAnimationFrame(() => {
        if (!state.destroyed && state.mobileNav.open && state.globalSearchOpen) {
          setMobileNavOpen(false, true);
        }
      });
    }
  }

  function createGlobalSearch() {
    try {
      if (state.globalSearchPanel) return;
      const panel = HOST_DOC.createElement('section');
      state.globalSearchPanel = panel;
      panel.id = GLOBAL_SEARCH_ID;
      panel.className = 'tle-global-search-overlay';
      panel.setAttribute('aria-label', '全局搜索');
      panel.setAttribute('aria-hidden', 'true');
      panel.hidden = true;
      panel.innerHTML = `
        <div class="popup tle-search-surface" role="dialog" aria-modal="true" aria-label="全局搜索">
          <header class="tle-search-heading">
            <div class="tle-search-heading-copy">
              <strong class="tle-search-title">全局搜索</strong>
              <span class="tle-search-subtitle">搜索设置、角色、User 身份、预设与正则</span>
            </div>
            <button type="button" class="tle-search-organizer-jump" data-search-organizer-jump
              aria-label="进入整理侠资源管理" title="进入整理侠资源管理">
              <i class="fa-solid fa-layer-group" aria-hidden="true"></i><span>整理侠</span>
            </button>
            <button type="button" class="tle-search-close" aria-label="关闭全局搜索">×</button>
          </header>
          <div class="tle-search-input-wrap tle-search-field-wrap">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input class="tle-search-field text_pole" type="search" role="searchbox" enterkeyhint="search"
              autocomplete="off" spellcheck="false" placeholder="搜索设置、角色、User 身份、预设和正则…"
              aria-label="搜索设置、角色、User 身份、预设和正则" aria-controls="tle-search-results" />
            <button type="button" class="tle-search-clear" aria-label="清除搜索" hidden>×</button>
          </div>
          <div class="tle-organizer-search-view">
            <div id="tle-search-results" class="tle-search-results" role="list"></div>
          </div>
        </div>`;

      const input = panel.querySelector('.tle-search-field');
      input.addEventListener('focus', () => {
        search.jumpAbort?.abort();
        refreshSearchIndex();
        loadSearchCatalog();
      }, { signal: state.abort.signal });
      const onInput = () => {
        const clear = panel.querySelector('.tle-search-clear');
        if (clear) clear.hidden = !input.value;
        HOST_WIN.clearTimeout(search.renderTimer);
        renderGlobalSearchResults(input.value);
        if (Date.now() - search.lastIndexAt > 1500 && !search.composing) {
          search.renderTimer = HOST_WIN.setTimeout(refreshSearchIndex, 100);
        }
      };
      input.addEventListener('input', onInput, { signal: state.abort.signal });
      input.addEventListener('search', onInput, { signal: state.abort.signal });
      input.addEventListener('compositionstart', () => { search.composing = true; }, { signal: state.abort.signal });
      input.addEventListener('compositionend', () => { search.composing = false; onInput(); }, { signal: state.abort.signal });

      panel.addEventListener('click', event => {
        if (event.target === panel) {
          closeGlobalSearch(true);
          return;
        }
        const organizerJump = event.target.closest('[data-search-organizer-jump]');
        if (organizerJump) {
          closeGlobalSearch(false);
          state.organizerEntry?.querySelector(':scope > .drawer-toggle')?.click();
          return;
        }
        const result = event.target.closest('[data-search-result]');
        if (result) {
          const entry = search.matches[Number(result.dataset.searchResult)];
          if (entry) void jumpToSearchResult(entry);
        } else if (event.target.closest('.tle-search-clear')) {
          input.value = '';
          panel.querySelector('.tle-search-clear').hidden = true;
          renderGlobalSearchResults('');
          input.focus({ preventScroll: true });
        } else if (event.target.closest('.tle-search-more')) {
          search.limit += 60;
          renderGlobalSearchResults(input.value, true);
        } else if (event.target.closest('.tle-search-close')) {
          closeGlobalSearch(true);
        }
      }, { signal: state.abort.signal });

      panel.addEventListener('keydown', event => {
        if (event.isComposing) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeGlobalSearch(true);
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          const buttons = [...panel.querySelectorAll('.tle-search-result, .tle-search-more')];
          if (!buttons.length) return;
          event.preventDefault();
          const index = buttons.indexOf(HOST_DOC.activeElement);
          buttons[(index + (event.key === 'ArrowDown' ? 1 : buttons.length - 1) + buttons.length) % buttons.length]?.focus();
        } else if (event.key === 'Enter' && event.target === input) {
          event.preventDefault();
          if (search.matches[0]) void jumpToSearchResult(search.matches[0]);
        }
      }, { signal: state.abort.signal });

      HOST_DOC.addEventListener('click', event => {
        const highlight = search.highlight;
        if (highlight && (highlight.contains(event.target) || event.target.closest?.('label')?.control === highlight)) clearSearchHighlight();
      }, { capture: true, signal: state.abort.signal });

      search.observer = new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.global-search.body', records => {
        if (!state.destroyed && search.highlight && !search.highlight.isConnected) {
          const replacement = search.highlightResolver?.();
          if (replacement) {
            search.highlight = replacement;
            replacement.classList.add('tle-search-highlight');
            replacement.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
          }
        }
        if (state.destroyed || !state.globalSearchOpen || !records.some(record => {
          const el = record.target.nodeType === 1 ? record.target : record.target.parentElement;
          return el?.closest('.drawer-content') && !el.closest('#' + GLOBAL_SEARCH_ID);
        })) return;
        HOST_WIN.clearTimeout(search.refreshTimer);
        search.refreshTimer = HOST_WIN.setTimeout(refreshSearchIndex, 180);
      }));
      search.observer.observe(HOST_DOC.body, { childList: true, subtree: true, characterData: true });

      HOST_DOC.body.appendChild(panel);
      applyGlobalSearchAvailability();
      renderGlobalSearchResults('');
    } catch (error) {
      state.globalSearchPanel?.remove();
      state.globalSearchPanel = null;
      console.warn('[TLE Search] 搜索创建失败，导航保持可用', error);
    }
  }

  function createOrganizerPanel() {
    try {
      if (state.organizerPanel) return;
      const panel = HOST_DOC.createElement('section');
      state.organizerPanel = panel;
      panel.id = ID.organizerPanel;
      panel.className = 'drawer-content closedDrawer';
      panel.setAttribute('aria-label', '整理侠资源管理');
      panel.setAttribute('aria-hidden', 'true');
      panel.innerHTML = `
        <header class="tle-search-heading">
          <div class="tle-search-heading-copy">
            <strong class="tle-search-title">整理侠</strong>
            <span class="tle-search-subtitle">资源分组 · 批量管理</span>
          </div>
          <div class="tle-search-heading-tools" role="group" aria-label="整理侠工具"></div>
        </header>
        <div class="tle-search-input-wrap flex-container flexnowrap flex1">
          <input class="tle-search-field text_pole flex1" type="search" size="1" enterkeyhint="search"
            autocomplete="off" spellcheck="false" placeholder="筛选当前分类资源名称、备注或标签…"
            aria-label="筛选当前分类资源名称、备注或标签" />
        </div>
        <div class="tle-organizer-resources"></div>`;

      const input = panel.querySelector('.tle-search-field');
      input.addEventListener('input', () => {
        const clear = panel.querySelector('.tle-search-clear');
        if (clear) clear.hidden = !input.value;
        quickPanel?.onSearchInput?.();
      }, { signal: state.abort.signal });
      panel.addEventListener('click', event => {
        if (event.target.closest('.tle-search-clear')) {
          input.value = '';
          const clear = panel.querySelector('.tle-search-clear');
          if (clear) clear.hidden = true;
          quickPanel?.onSearchInput?.();
          input.focus({ preventScroll: true });
        }
      }, { signal: state.abort.signal });
      state.organizerEntry?.appendChild(panel);
      state.organizerObserver = new HOST_WIN.MutationObserver(() => {
        const isOpen = panel.classList.contains('openDrawer');
        const toggle = state.organizerEntry?.querySelector(':scope > .drawer-toggle');
        toggle?.setAttribute('aria-expanded', String(isOpen));
        syncOrganizerIconState(isOpen);
        panel.setAttribute('aria-hidden', String(!isOpen));
      });
      state.organizerObserver.observe(panel, { attributes: true, attributeFilter: ['class'] });
      try {
        const resume = JSON.parse(HOST_WIN.sessionStorage.getItem('tle.organizer.content.resume.v1') || 'null');
        if (resume && Date.now() - resume.at < 60000) HOST_WIN.setTimeout(() => {
          if (!state.destroyed) setOrganizerDrawerOpen(true);
        }, 1500);
      } catch { /* A missing resume record does not change ordinary startup. */ }
    } catch (error) {
      state.organizerPanel?.remove();
      state.organizerPanel = null;
      console.warn('[TLE Organizer] 管理界面创建失败，导航保持可用', error);
    }
  }

  function createRailControls() {
    const header = HOST_DOC.createElement('header');
    header.id = ID.workspaceHeader;
    header.className = 'tle-workspace-header';
    header.innerHTML = `
      <div class="tle-workspace-brand">
        <button id="${ID.greetingToggle}" class="tle-workspace-greeting" type="button"
          aria-label="切换当前 User 身份" aria-haspopup="dialog" aria-controls="tle-quick-picker" title="切换当前 User 身份">
          <span data-tle-greeting-text>Hello, User.</span>
          <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
        </button>
        <span class="tle-workspace-subtitle">SILLYTAVERN WORKSPACE</span>
      </div>
      <div class="tle-workspace-actions">
        <button id="${ID.searchToggle}" class="tle-workspace-icon-button" type="button"
          aria-label="打开全局搜索" aria-haspopup="dialog" aria-controls="tle-global-search-panel" aria-expanded="false" title="全局搜索">
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        </button>
        <button id="${ID.dockToggle}" class="tle-workspace-icon-button" type="button"
          aria-label="停靠侧边导航栏" aria-pressed="false" title="停靠侠：固定侧边导航栏">
          <i class="fa-solid fa-thumbtack" aria-hidden="true"></i>
        </button>
      </div>`;
    state.workspaceHeader = header;
    state.mobileNav.dockToggle = header.querySelector('#' + ID.dockToggle);
    HOST_DOC.getElementById('top-settings-holder')?.prepend(header);
    updateWorkspaceHeader();

    const hamburger = HOST_DOC.createElement('button');
    hamburger.id = ID.mobileToggle;
    hamburger.type = 'button';
    hamburger.setAttribute('aria-controls', 'top-settings-holder');
    hamburger.innerHTML = '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
    HOST_DOC.body.appendChild(hamburger);
    state.mobileNav.toggle = hamburger;
    const entry = HOST_DOC.createElement('section');
    entry.id = ID.nav;
    entry.innerHTML = `
      <button type="button" title="Tavern Layout Engine" aria-label="TLE 控制中心"
        aria-controls="${ID.panel}" aria-expanded="false">
        <span class="tle-engine-mark" aria-hidden="true">
          <svg viewBox="0 0 64 64" focusable="false">
            <defs>
              <linearGradient id="tle-engine-petal" x1="20" y1="14" x2="45" y2="51" gradientUnits="userSpaceOnUse">
                <stop offset="0" stop-color="var(--SmartThemeQuoteColor, #E8C7D4)"/><stop offset=".55" stop-color="var(--SmartThemeQuoteColor, #C994A7)" stop-opacity=".82"/><stop offset="1" stop-color="var(--SmartThemeBodyColor, #986176)" stop-opacity=".72"/>
              </linearGradient>
              <linearGradient id="tle-engine-ring" x1="15" y1="13" x2="49" y2="51" gradientUnits="userSpaceOnUse">
                <stop offset="0" stop-color="var(--SmartThemeQuoteColor, #E8C7D4)"/><stop offset="1" stop-color="var(--SmartThemeBodyColor, #89566A)"/>
              </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="24" fill="none" stroke="url(#tle-engine-ring)" stroke-width="1.7" opacity=".9"/>
            <circle cx="32" cy="32" r="18.5" fill="none" stroke="currentColor" stroke-opacity=".16"/>
            <g transform="translate(32 32)" fill="url(#tle-engine-petal)">
              <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z"/>
              <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(90)"/>
              <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(180)"/>
              <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(270)"/>
            </g>
            <rect x="27.5" y="27.5" width="9" height="9" rx="2" transform="rotate(45 32 32)" fill="var(--SmartThemeBodyColor, #FFF4F8)" stroke="var(--SmartThemeQuoteColor, #A9788B)" stroke-width=".8"/>
            <circle cx="49" cy="48" r="4.2" fill="var(--SmartThemeBlurTintColor, #21181D)" stroke="var(--SmartThemeQuoteColor, #C994A7)" stroke-width="1.3"/>
            <circle cx="49" cy="48" r="2" fill="var(--SmartThemeQuoteColor, #E6B5C5)"/>
          </svg>
        </span>
        <span class="tle-engine-copy"><strong>TLE</strong><small>Engine Hub</small></span>
        <span class="tle-engine-update-dot" data-tle-engine-update hidden aria-hidden="true"></span>
      </button>`;
    state.navEntry = entry;
    const organizerEntry = HOST_DOC.createElement('div');
    organizerEntry.id = ID.organizerEntry;
    organizerEntry.className = 'drawer';
    const organizerToggle = HOST_DOC.createElement('div');
    organizerToggle.className = 'drawer-toggle interactable';
    organizerToggle.tabIndex = 0;
    organizerToggle.setAttribute('role', 'button');
    organizerToggle.setAttribute('aria-label', '整理侠');
    organizerToggle.setAttribute('aria-controls', ID.organizerPanel);
    organizerToggle.setAttribute('aria-expanded', 'false');
    organizerToggle.title = '整理侠 · 资源分组与批量管理';
    const organizerIcon = HOST_DOC.createElement('div');
    organizerIcon.id = ID.organizerToggle;
    organizerIcon.className = 'drawer-icon fa-solid fa-layer-group interactable closedIcon';
    organizerIcon.setAttribute('aria-hidden', 'true');
    organizerToggle.appendChild(organizerIcon);
    organizerEntry.appendChild(organizerToggle);
    state.organizerEntry = organizerEntry;
    createOrganizerPanel();
    organizerToggle.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      event.stopPropagation();
      organizerToggle.click();
    }, { signal: state.abort.signal });
    organizerToggle.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      toggleOrganizerDrawer();
    }, { capture: true, signal: state.abort.signal });
    setMobileNavOpen(false);
  }

  function applyEngineHubMode() {
    const entry = state.navEntry;
    if (!entry) return;
    const compact = navigationMode === 'icons';
    entry.classList.toggle('tle-engine-compact', compact);
    const copy = entry.querySelector('.tle-engine-copy');
    if (copy) copy.hidden = compact;
    const button = entry.querySelector('button');
    if (button) button.setAttribute('aria-label', compact ? 'TLE 控制中心' : 'Tavern Layout Engine 控制中心');
  }

  // Legacy Test Loader 0.3.0 can still update v0.3.198 without another import.
  // Its checkRemote() prompts, so it must only be called on a user click.
  let legacyCandidate = null;
  function compareReleaseVersions(a,b) {
    const v = x => String(x||'').split(/[.-]/).slice(0,3).map(n=>Number(n)||0);
    const A=v(a),B=v(b);
    for(let i=0;i<3;i++) if(A[i]!==B[i]) return A[i]>B[i]?1:-1;
    return 0;
  }
  function getLegacyTestLoader() {
    const loader = HOST_WIN[LEGACY_TEST_LOADER_KEY];
    return loader?.channel === 'test' && typeof loader.checkRemote === 'function'
      ? loader : null;
  }
  function getStableLoader() {
    const loader = HOST_WIN[STABLE_LOADER_KEY];
    return loader?.channel === 'stable' && typeof loader.getInfo === 'function'
      ? loader : null;
  }

  function syncRemoteUpdateUI() {
    if (state.destroyed) return;
    const panel = state.panel;
    const runningVersion = HOST_WIN[INSTANCE_KEY]?.version || '未运行';
    const loader = getStableLoader();
    const legacy = loader ? null : getLegacyTestLoader();
    const info = loader?.getInfo?.();
    const bootstrap = HOST_WIN.__TLE_REMOTE_BOOTSTRAP_V1__;
    const bootstrapInfo = bootstrap?.getInfo?.();
    const legacyInfo = legacy?.diagnostics;
    const latest = info?.availableVersion || (legacy && legacyCandidate?.version) || null;
    const hasUpdate = Boolean(latest &&
      (loader ? info?.updateAvailable : compareReleaseVersions(latest, runningVersion) > 0));
    const canAutoUpdate = Boolean(loader && typeof loader.setAutoUpdateEnabled === 'function');
    const needsAdoption = Boolean(loader && info && !info.autoRestoreAuthorized
      && info.availableVersion === runningVersion);
    const isBusy = Boolean(loader ? info?.busy : legacyInfo?.busy);
    const hasLoaderUpdate = Boolean(bootstrapInfo?.updateAvailable);
    const loaderAvailable = panel?.querySelector('[data-tle-loader-available-version]');
    if (loaderAvailable) loaderAvailable.textContent = bootstrapInfo
      ? ((bootstrapInfo.currentLoaderVersion ? '当前 v' + bootstrapInfo.currentLoaderVersion : '未运行')
        + ' · GitHub ' + (bootstrapInfo.availableLoaderVersion ? 'v' + bootstrapInfo.availableLoaderVersion : '尚未获取')
        + ' · Bootstrap v' + bootstrapInfo.bootstrapVersion)
      : '尚未安装永久 Bootstrap（旧 Loader 不支持自身远程更新）';
    const checkLoader = panel?.querySelector('[data-tle-action="check-loader-update"]');
    const installLoader = panel?.querySelector('[data-tle-action="install-loader-update"]');
    if (checkLoader) {
      checkLoader.hidden = !bootstrap;
      checkLoader.disabled = Boolean(bootstrapInfo?.busy);
    }
    if (installLoader) {
      installLoader.hidden = !hasLoaderUpdate;
      installLoader.disabled = Boolean(bootstrapInfo?.busy);
      if (hasLoaderUpdate) installLoader.textContent = '更新 Loader · v' + bootstrapInfo.availableLoaderVersion;
    }
    const current = panel?.querySelector('[data-tle-runtime-version]');
    if (current) current.textContent = 'v' + runningVersion;
    const remote = panel?.querySelector('[data-tle-available-version]');
    if (remote) remote.textContent = latest ? 'v' + latest : '尚未获取';
    const channel = panel?.querySelector('[data-tle-update-channel]');
    if (channel) channel.textContent = loader
      ? 'Stable · Loader v' + info.loaderVersion
      : legacy ? 'Test · Loader v' + (legacy.version || '未知') : '未连接';
    const autoInput = panel?.querySelector('[data-tle-setting="auto-update"]');
    if (autoInput) {
      autoInput.disabled = !canAutoUpdate;
      autoInput.checked = canAutoUpdate ? info.autoUpdateEnabled !== false : false;
    }
    const policy = panel?.querySelector('[data-tle-update-policy]');
    if (policy) policy.textContent = canAutoUpdate
      ? '默认开启；启动、恢复联网及页面运行期间定期检查并安装经过验证的正式版。关闭后仍可手动更新。没有可靠回滚备份时不会自动替换。'
      : '当前 Loader 不支持自动安装；需要 Stable Loader v0.3.2 或更新版本。现有手动更新仍可使用。';
    const summary = panel?.querySelector('[data-tle-update-summary]');
    if (summary) summary.textContent = 'Core v' + runningVersion + ' · '
      + (isBusy || bootstrapInfo?.busy ? '检查中…' : hasUpdate ? '发现 Core v' + latest
        : hasLoaderUpdate ? '发现 Loader v' + bootstrapInfo.availableLoaderVersion
        : info?.checkedAt ? '已是最新或暂无更新' : '等待更新检查');
    const alert = panel?.querySelector('[data-tle-update-alert]');
    if (alert) alert.hidden = !hasUpdate && !hasLoaderUpdate;
    const update = panel?.querySelector('[data-tle-action="install-update"]');
    const check = panel?.querySelector('[data-tle-action="check-update"]');
    const adopt = panel?.querySelector('[data-tle-action="adopt-loader"]');
    const status = panel?.querySelector('[data-tle-loader-status]');
    const dot = state.navEntry?.querySelector('[data-tle-engine-update]');
    if (update) {
      update.hidden = !hasUpdate;
      update.disabled = isBusy;
      if (hasUpdate) update.textContent = '可更新 · v' + latest;
    }
    if (check) {
      check.hidden = !loader && !legacy;
      check.disabled = isBusy;
      check.textContent = isBusy ? '检查中…'
        : loader ? '检查更新' : '检查／安装更新';
      check.title = legacy
        ? '旧 Test Loader 检查后可能立即请求确认安装；不会静默替换'
        : '手动检查正式版更新';
    }
    if (adopt) {
      adopt.hidden = !needsAdoption;
      adopt.disabled = isBusy;
    }
    if (dot) dot.hidden = !hasUpdate && !hasLoaderUpdate;
    const engineButton = state.navEntry?.querySelector(':scope > button');
    if (engineButton) engineButton.title = hasUpdate
      ? 'TLE v' + runningVersion + ' · 可更新至 v' + latest
      : hasLoaderUpdate ? 'TLE Loader 可更新至 v' + bootstrapInfo.availableLoaderVersion
      : 'Tavern Layout Engine v' + runningVersion;
    if (status) {
      status.textContent = loader
        ? ('Stable Loader v' + info.loaderVersion + ' · ' + (isBusy ? '检查中'
          : hasUpdate ? '已发现正式版更新'
          : info.checkedAt ? '已是最新或暂无可用更新' : '尚未完成远程检查')
          + (info.lastStatus?.message ? ' · ' + info.lastStatus.message : '')
          + (bootstrapInfo?.lastStatus?.message ? ' · Loader：' + bootstrapInfo.lastStatus.message : ''))
        : legacy ? ('Test Loader v' + (legacy.version || '0.3.0') + ' · 测试通道 · '
          + (isBusy ? '检查中' : hasUpdate ? '已验证新版本' : '可手动检查并安装更新')
          + (legacyInfo?.lastStatus?.kind === 'error'
            ? ' · ' + String(legacyInfo.lastStatus.message).slice(0,180) : ''))
        : '尚未连接 Loader。安装 Stable Loader 后可在此查看和安装更新。';
    }
  }

  async function runLoaderUpdateAction(action) {
    const bootstrap = HOST_WIN.__TLE_REMOTE_BOOTSTRAP_V1__;
    if (action === 'check-loader-update' || action === 'install-loader-update') {
      try {
        if (action === 'check-loader-update') await bootstrap?.checkRemote?.();
        else await bootstrap?.loadRemote?.();
      } catch (error) {
        console.error('[TLE] Loader 自更新失败', error);
      } finally {
        if (!state.destroyed) syncRemoteUpdateUI();
      }
      return;
    }
    const stable = getStableLoader();
    const legacy = stable ? null : getLegacyTestLoader();
    if ((!stable && !legacy) || state.destroyed) {
      syncRemoteUpdateUI();
      return;
    }
    try {
      if (stable) {
        if (action === 'check-update') await stable.checkRemote();
        if (action === 'install-update') await stable.loadRemote();
        if (action === 'adopt-loader') await stable.adoptCurrent();
      } else if (legacy && action !== 'adopt-loader') {
        if (action === 'install-update' && legacyCandidate) {
          await legacy.loadRemote();
        } else if (action === 'check-update' || action === 'install-update') {
          // Older checkRemote() is not a silent check. It may prompt to install.
          const candidate = await legacy.checkRemote();
          if (candidate?.version && typeof candidate.sha256 === 'string')
            legacyCandidate = {version:candidate.version,sha256:candidate.sha256};
        }
      }
    } catch (error) {
      const status = state.panel?.querySelector('[data-tle-loader-status]');
      if (status) status.textContent = 'Loader 操作失败：' + (error?.message || error);
    } finally {
      if (!state.destroyed) syncRemoteUpdateUI();
    }
  }

  function syncOrganizerIconState(isOpen) {
    const icon = state.organizerEntry?.querySelector(':scope > .drawer-toggle > .drawer-icon');
    if (!icon) return;
    icon.classList.toggle('openIcon', Boolean(isOpen));
    icon.classList.toggle('closedIcon', !isOpen);
  }

  function setOrganizerDrawerOpen(open) {
    const panel = state.organizerPanel;
    const toggle = state.organizerEntry?.querySelector(':scope > .drawer-toggle');
    if (!panel || !toggle || quickPanel?.content?.writing) return;

    const expanded = Boolean(open);
    syncOrganizerIconState(expanded);
    const wasOpen = panel.classList.contains('openDrawer');
    if (expanded === wasOpen) {
      if (expanded && !(quickPanel?.embedded && quickPanel.module === 'groups')) {
        openQuickGroupManager(null);
      }
      return;
    }

    if (expanded) {
      if (state.globalSearchOpen) closeGlobalSearch(false);
      if (quickPanel) closeQuickPanel(false);
      setPanelOpen(false);
      closeMobileNativeDrawers();
    }

    panel.classList.toggle('openDrawer', expanded);
    panel.classList.toggle('closedDrawer', !expanded);
    panel.setAttribute('aria-hidden', String(!expanded));
    toggle.setAttribute('aria-expanded', String(expanded));

    if (expanded) {
      openQuickGroupManager(null);
    } else if (quickPanel?.embedded && quickPanel.node === panel) {
      closeQuickPanel(false);
    }
  }

  function toggleOrganizerDrawer() {
    const panel = state.organizerPanel;
    if (!panel) return;
    setOrganizerDrawerOpen(!panel.classList.contains('openDrawer'));
  }

  function setPanelOpen(open) {
    const panel = state.panel;
    if (!panel) return;
    const expanded = Boolean(open);
    panel.dataset.open = String(expanded);
    panel.classList.toggle('openDrawer', expanded);
    panel.classList.toggle('closedDrawer', !expanded);

    // Core baseline: never let a theme lower the TLE engine panel below
    // the 3005 navigation rail. This is always-on and is not a compatibility
    // repair toggle.
    panel.style.setProperty('z-index', '3006', 'important');

    state.navEntry?.querySelector('button')?.setAttribute('aria-expanded', String(expanded));
    if (expanded) syncRemoteUpdateUI();
  }

  function setActive(active) {
    state.active = Boolean(active);
    const status = state.panel?.querySelector('[data-tle-status]');
    const button = state.panel?.querySelector('[data-tle-action="pause"]');
    if (status) status.textContent = state.active ? '核心已启动' : '核心已暂停';
    if (button) button.textContent = state.active ? '暂停核心' : '恢复核心';
  }

  function makeRecord(node, label) {
    const marker = HOST_DOC.createComment(`TLE:${label}:original-position`);
    const parent = node.parentNode;
    if (!parent) return null;
    parent.insertBefore(marker, node);
    return { node, marker, parent };
  }

  function restoreRecord(record) {
    if (!record?.node || !record.marker?.parentNode) return;
    record.marker.parentNode.insertBefore(record.node, record.marker);
    record.marker.remove();
  }

  function isDesktopViewport() {
    return !isMobileViewport();
  }

  function applyPresetWorkspace() {
    if (!isDesktopViewport()) return false;
    if (state.destroyed || !state.active || state.preset.applied || state.preset.applying) return false;

    const panel = HOST_DOC.querySelector('#left-nav-panel');
    const scrollable = panel?.querySelector(':scope > .scrollableInner');
    const config = scrollable?.querySelector('#ai_response_configuration');
    const promptManager = config?.querySelector('#completion_prompt_manager');
    if (!panel || !scrollable || !config || !promptManager) return false;

    state.preset.applying = true;

    try {
      const promptWrapper = promptManager.parentElement;
      if (!promptWrapper) return false;

      const grid = HOST_DOC.createElement('div');
      grid.id = ID.presetGrid;
      const left = HOST_DOC.createElement('div');
      left.id = ID.presetSettings;
      const right = HOST_DOC.createElement('div');
      right.id = ID.presetPrompts;

      const topLevelBlocks = [...config.children];
      const records = topLevelBlocks.map((node, index) => makeRecord(node, `preset-block-${index}`)).filter(Boolean);
      const promptRecord = makeRecord(promptWrapper, 'prompt-manager-wrapper');

      Object.assign(state.preset, { root: config, grid, left, right, records, promptRecord });
      config.appendChild(grid);
      grid.append(left, right);

      for (const record of records) left.appendChild(record.node);
      right.appendChild(promptWrapper);

      panel.classList.add('tle-preset-wide');

      state.preset = {
        ...state.preset,
        applied: true,
        applying: false,
        root: config,
        grid,
        left,
        right,
        records,
        promptRecord,
      };

      const status = state.panel?.querySelector('[data-tle-preset-status]');
      if (status) status.textContent = '已应用';
      console.info('[Tavern Layout Engine] 预设双栏已应用。');
      return true;
    } catch (error) {
      console.error('[Tavern Layout Engine] 预设双栏应用失败。', error);
      restorePresetWorkspace();
      return false;
    } finally {
      state.preset.applying = false;
    }
  }

  function restorePresetWorkspace() {
    const preset = state.preset;

    // 即使状态记录不完整，也必须先解除会影响原生抽屉显示的 class。
    HOST_DOC.querySelector('#left-nav-panel')?.classList.remove('tle-preset-wide');

    if (preset.promptRecord) restoreRecord(preset.promptRecord);
    for (const record of [...preset.records].reverse()) restoreRecord(record);

    for (const column of [preset.left, preset.right]) {
      if (column && preset.root?.isConnected) {
        while (column.firstChild) preset.root.insertBefore(column.firstChild, preset.grid);
      }
    }
    preset.grid?.remove();

    state.preset = {
      applied: false,
      applying: false,
      root: null,
      grid: null,
      left: null,
      right: null,
      records: [],
      promptRecord: null,
    };

    const status = state.panel?.querySelector('[data-tle-preset-status]');
    if (status) status.textContent = '已恢复原生布局';
  }

  function newCharacterState() {
    return {
      applied: false, applying: false, panel: null, root: null, form: null,
      grid: null, identity: null, content: null, editBlock: null,
      hotSwap: null, hotSwapRecord: null, records: [], owners: [],
      detailObserver: null, selected: null, nullOwnerId: null,
    };
  }

  const characterMedia = HOST_WIN.matchMedia('(min-width: 1001px)');
  characterMedia.addEventListener('change', () => {
    if (!characterMedia.matches) restoreCharacterWorkspace();
    else if (state.active && !state.destroyed) applyCharacterWorkspace();
  }, { signal: state.abort.signal });

  function updateCharacterMode() {
    const c = state.character;
    if (!c.applied || c.applying) return;
    // Read native visibility. Do not write display/hidden on native elements.
    const selected = !c.editBlock.hidden && !c.form.hidden
      && HOST_WIN.getComputedStyle(c.editBlock).display !== 'none'
      && HOST_WIN.getComputedStyle(c.form).display !== 'none';
    if (selected === c.selected) return;
    c.selected = selected;
    c.panel.dataset.tleCharacterSelected = String(selected);
    if (selected) {
      // The hot-swap pin originally has no form. Moving it must not silently
      // add it (or any other hot-swap control) to form_create's submission.
      c.owners = [...c.hotSwap.querySelectorAll('button,fieldset,input,object,output,select,textarea')]
        .map(node => ({ node, attribute: node.getAttribute('form'), owner: node.form }));
      for (const record of c.owners) {
        if (!record.owner && record.attribute === null) record.node.setAttribute('form', c.nullOwnerId);
      }
      c.identity.prepend(c.hotSwap);
    } else {
      returnCharacterHotSwap(c);
    }
    const status = state.panel?.querySelector('[data-tle-character-status]');
    if (status) status.textContent = selected ? '角色详情 · 双栏' : '角色列表 · 全宽';
  }

  function returnCharacterHotSwap(c) {
    const record = c.hotSwapRecord;
    if (record?.marker.parentNode) record.marker.after(record.node);
    for (const { node, attribute } of c.owners) {
      if (attribute === null) node.removeAttribute('form');
      else node.setAttribute('form', attribute);
    }
    c.owners = [];
  }

  function applyCharacterWorkspace() {
    if (!isDesktopViewport()) return false;
    if (state.destroyed || !state.active || !characterMedia.matches
      || state.character.applied || state.character.applying) return false;
    const panel = HOST_DOC.querySelector('#right-nav-panel');
    const root = panel?.querySelector(':scope > .scrollableInner');
    const editBlock = root?.querySelector('#rm_ch_create_block');
    const form = editBlock?.querySelector('#form_create');
    const hotSwap = panel?.querySelector('#CharListButtonAndHotSwaps');
    const avatar = form?.querySelector('#avatar-and-name-block');
    const notes = form?.querySelector('#spoiler_free_desc');
    const description = form?.querySelector('#descriptionWrapper');
    const firstMessage = form?.querySelector('#firstMessageWrapper');
    if (!panel || !root || !form || !hotSwap || !avatar || !notes || !description || !firstMessage) return false;
    // These native top-level anchors are the supported structure. Fail without
    // changing DOM on an incompatible host rather than flattening unknown editors.
    if ([avatar, notes, description, firstMessage].some(node => node.parentNode !== form)) return false;
    // Existing externally associated hot-swap controls retain their association.
    // A control owned by another ancestor form without an explicit ID binding
    // is not safe to relocate; leave that host's layout untouched.
    if ([...hotSwap.querySelectorAll('button,fieldset,input,object,output,select,textarea')]
      .some(node => node.form && !node.hasAttribute('form'))) return false;

    // Remove empty engine-owned containers left by an interrupted prior teardown.
    // Never remove a container that still holds content or native controls.
    for (const id of [ID.characterIdentity, ID.characterContent]) {
      const leftover = HOST_DOC.getElementById(id);
      if (leftover && (leftover.parentNode !== form || leftover.childNodes.length)) return false;
    }
    for (const id of [ID.characterIdentity, ID.characterContent]) HOST_DOC.getElementById(id)?.remove();

    const c = newCharacterState();
    Object.assign(c, { applying: true, panel, root, editBlock, form, hotSwap });
    state.character = c; // Register rollback state BEFORE the first DOM mutation.
    try {
      c.grid = HOST_DOC.createElement('div');
      c.grid.id = ID.characterGrid;
      c.identity = HOST_DOC.createElement('section');
      c.identity.id = ID.characterIdentity;
      c.identity.setAttribute('aria-label', '角色身份与作者注释');
      c.content = HOST_DOC.createElement('section');
      c.content.id = ID.characterContent;
      c.content.setAttribute('aria-label', '角色描述与开场白');
      // An existing non-form element is a deterministic null form-owner target.
      c.nullOwnerId = ID.characterIdentity;
      c.hotSwapRecord = makeRecord(hotSwap, 'character-hotswap');
      const originalChildren = [...form.children];
      c.grid.append(c.identity, c.content);
      form.appendChild(c.grid); // form itself NEVER moves and keeps its display state.
      for (const node of originalChildren) {
        const record = makeRecord(node, `character-child-${c.records.length}`);
        c.records.push(record);
        const isContent = node === description || node === firstMessage || node.id === 'creators_note_desc_hidden';
        (isContent ? c.content : c.identity).appendChild(node);
      }
      panel.classList.add('tle-character-wide');
      c.applied = true;
      c.applying = false;
      c.detailObserver = new HOST_WIN.MutationObserver(updateCharacterMode);
      c.detailObserver.observe(editBlock, { attributes: true, subtree: true, attributeFilter: ['style', 'class', 'hidden'] });
      updateCharacterMode();
      return true;
    } catch (error) {
      console.error('[Tavern Layout Engine] 角色工作区应用失败，正在还原。', error);
      restoreCharacterWorkspace();
      return false;
    } finally {
      c.applying = false;
    }
  }

  function restoreCharacterWorkspace() {
    const c = state.character;
    c.detailObserver?.disconnect();
    c.panel?.classList.remove('tle-character-wide');
    if (c.panel) delete c.panel.dataset.tleCharacterSelected;
    returnCharacterHotSwap(c);
    for (const record of [...c.records].reverse()) restoreRecord(record);
    if (c.hotSwapRecord) restoreRecord(c.hotSwapRecord);
    // Preserve controls injected by extensions while the workspace was active.
    for (const column of [c.identity, c.content]) {
      if (column && c.form) while (column.firstChild) c.form.insertBefore(column.firstChild, c.grid);
    }
    if (c.grid && c.form) {
      for (const node of [...c.grid.childNodes]) {
        if (node !== c.identity && node !== c.content) c.form.insertBefore(node, c.grid);
      }
    }
    c.grid?.remove();
    state.character = newCharacterState();
    const status = state.panel?.querySelector('[data-tle-character-status]');
    if (status) status.textContent = '已恢复原生布局';
  }

  function emergencyRestore() {
    // Emergency recovery is a full release, not a pause. It must behave identically
    // at desktop and mobile breakpoints and leave no engine-owned layout residue.
    if (state.destroyed) return true;
    destroy();
    console.warn('[Tavern Layout Engine] 紧急恢复完成：已卸载布局引擎并恢复酒馆原生布局（PC / 手机通用）。');
    return true;
  }

  const NAV_LABEL_SELECTOR = '#top-settings-holder > .drawer > .tle-drawer-label';
  const NATIVE_TOGGLE_SELECTOR = '#top-settings-holder > .drawer > .drawer-toggle';

  function protectRailPress(event) {
    const target = event.target;
    if (!target?.closest || target.matches('.drawer-icon') || !HOST_DOC.querySelector('.openDrawer:not(.pinnedOpen)')) return;
    // ST closes drawers on touchstart/mousedown before click. It exempts only
    // a target with .drawer-icon, not labels, padding, or themed icon children.
    // A diagnostic tap is also an outside tap from SillyTavern's point of view.
    // Protect it at touchstart/mousedown: stopping the later click is too late
    // because mobile drawer dismissal happens before click on iOS.
    if (target.closest('#' + ID.chatShortcut + ', #' + ID.chatToolsButton + ', #' + ID.chatToolsPanel + ', #' + ID.diagnosticButton + ', #' + ID.mobileToggle + ', #' + ID.dockToggle + ', #' + ID.nav + ', #' + ID.organizerEntry + ', #' + ID.workspaceHeader + ', ' + NAV_LABEL_SELECTOR +
        ', #' + GLOBAL_SEARCH_ID + ', [data-tle-quick-panel], [data-tle-session-shortcut], .tle-sidebar-info, ' + NATIVE_TOGGLE_SELECTOR)) event.stopPropagation();
  }

  function onClickCapture(event) {
    const target = event.target;
    if (!target?.closest) return;
    if (target.closest('[data-tle-quick-panel], #' + GLOBAL_SEARCH_ID)) return;
    if (state.globalSearchOpen && !target.closest('#' + GLOBAL_SEARCH_ID) && !target.closest('#' + ID.searchToggle)) {
      closeGlobalSearch(false);
    }

    const chatToolsPanel = target.closest('#' + ID.chatToolsPanel);
    if (chatToolsPanel) {
      const quickAction = target.closest('[data-chat-quick-action]');
      if (quickAction) {
        event.preventDefault();
        event.stopPropagation();
        runChatQuickAction(quickAction.dataset.chatQuickAction);
        return;
      }

      const tab = target.closest('[data-chat-tools-tab]');
      if (tab) {
        event.preventDefault();
        event.stopPropagation();
        setChatToolsPage(tab.dataset.chatToolsTab);
        return;
      }
      if (target.closest('[data-chat-tools-current-filter]')) {
        event.preventDefault();
        event.stopPropagation();
        const recent = state.chatTools.recent;
        recent.onlyCurrent = !recent.onlyCurrent;
        const filterButton = recent.filterButton;
        if (filterButton) {
          filterButton.classList.toggle('active', recent.onlyCurrent);
          filterButton.setAttribute('aria-pressed', String(recent.onlyCurrent));
        }
        filterRecentChatRows();
        return;
      }
      if (target.closest('[data-chat-tools-recent-refresh]')) {
        event.preventDefault();
        event.stopPropagation();
        state.chatTools.recent.loading = false;
        void refreshRecentChats();
        return;
      }
      const recentRow = target.closest('[data-recent-chat-item]');
      if (recentRow) {
        event.preventDefault();
        event.stopPropagation();
        void openRecentChatItem(recentRow);
        return;
      }
      if (target.closest('[data-chat-tools-close]')) {
        event.preventDefault();
        event.stopPropagation();
        closeChatTools(false);
        return;
      }
      return;
    }
    if (target.closest('#' + ID.chatToolsButton)) {
      event.preventDefault();
      event.stopPropagation();
      handleChatToolsButtonClick(event);
      return;
    }

    // Native icon clicks must pass untouched, including delegated handlers.
    // For script-owned controls only, consume the original click before the
    // host's outside-click handlers interpret it as an unrelated click.
    if (target.closest('#' + ID.chatShortcut)) {
      event.preventDefault();
      event.stopPropagation();
      returnToChat();
      return;
    }
    if (target.closest('#' + ID.greetingToggle)) {
      event.preventDefault();
      event.stopPropagation();
      void openQuickPicker('persona', target.closest('#' + ID.greetingToggle));
      return;
    }
    if (target.closest('#' + ID.searchToggle)) {
      event.preventDefault();
      event.stopPropagation();
      openGlobalSearch();
      return;
    }
    if (target.closest('#' + ID.dockToggle)) {
      event.preventDefault();
      event.stopPropagation();
      setNavigationDocked(!state.mobileNav.docked);
      return;
    }
    if (target.closest('#' + ID.mobileToggle)) {
      event.preventDefault();
      event.stopPropagation();
      setMobileNavOpen(!state.mobileNav.open);
      if (state.mobileNav.open) queueInfoRefresh();
      return;
    }
    if (target.closest('#' + ID.nav + ' > button')) {
      event.stopPropagation();
      setPanelOpen(!state.panel?.classList.contains('openDrawer'));
      return;
    }
    if (target.closest('.tle-info-stream-toggle')) return;
    const label = target.closest(NAV_LABEL_SELECTOR);
    const info = target.closest('.tle-sidebar-info [data-info-item]');
    if (label || info) {
      event.stopPropagation();
      if (label) label.parentElement.querySelector(':scope > .drawer-toggle')?.click();
      else {
        const id = info.dataset.infoItem;
        if (target.closest('[data-info-jump]')) openNativePanelForInfo(id);
        else if (infoSettings[id].quick) void openQuickPicker(id, info.querySelector('.tle-info-copy'));
        else if (infoSettings[id].jump) openNativePanelForInfo(id);
      }
      return;
    }

    const inPanel = state.panel?.contains(target);
    if (state.panel?.classList.contains('openDrawer') && !inPanel) setPanelOpen(false);
    if (state.mobileNav.open && !inPanel && !target.closest('#top-settings-holder')) {
      setMobileNavOpen(false);
    }

    // Mobile drawers fill the screen. Fold away the rail only after the
    // native event finishes. On PC leave it open so a second click can close.
    if (state.mobileNav.open && isMobileViewport() && target.closest(NATIVE_TOGGLE_SELECTOR)) {
      HOST_WIN.requestAnimationFrame(() => {
        if (!state.destroyed && isMobileViewport()) setMobileNavOpen(false);
      });
    }
  }

  function describeNavigationEventNode(node) {
    if (!node) return null;
    return {
      tag: node.tagName || null,
      id: node.id || '',
      className: typeof node.className === 'string' ? node.className.slice(0, 160) : String(node.getAttribute?.('class') || '').slice(0, 160),
      role: node.getAttribute?.('role') || null,
    };
  }

  function getNavigationControlParts(button) {
    const drawer = button?.parentElement || null;
    const icon = button?.querySelector(':scope > .drawer-icon') ||
      button?.querySelector('.drawer-icon, i, svg, [class*="icon"]') ||
      (button?.matches?.('.drawer-icon') ? button : null);
    const label = drawer?.querySelector(':scope > .tle-drawer-label') || null;
    const content = drawer?.querySelector(':scope > .drawer-content') || null;
    return { drawer, icon, label, content };
  }

  function rectContainsPoint(rect, x, y) {
    return Boolean(rect && Number.isFinite(x) && Number.isFinite(y) &&
      x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom);
  }

  function findNavigationControlForEvent(event) {
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    const direct = target?.closest?.(NATIVE_TOGGLE_SELECTOR);
    if (direct) return direct;

    // Labels are siblings of the native toggle. Map them to the same control so
    // their programmatic-click path can be compared with a physical icon click.
    const label = target?.closest?.(NAV_LABEL_SELECTOR);
    if (label) return label.parentElement?.querySelector(':scope > .drawer-toggle') || null;

    const x = Number(event.clientX);
    const y = Number(event.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const root = HOST_DOC.getElementById('top-settings-holder');
    if (!root) return null;
    for (const drawer of root.children) {
      if (!drawer.matches?.('.drawer')) continue;
      const button = drawer.querySelector(':scope > .drawer-toggle');
      const parts = getNavigationControlParts(button);
      const buttonRect = button?.getBoundingClientRect?.();
      const iconRect = parts.icon?.getBoundingClientRect?.();
      const labelRect = parts.label?.getBoundingClientRect?.();
      if (rectContainsPoint(buttonRect, x, y) ||
          rectContainsPoint(iconRect, x, y) ||
          rectContainsPoint(labelRect, x, y)) return button;
    }
    return null;
  }

  function getNavigationEventDetails(button, event) {
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    const { icon, label } = getNavigationControlParts(button);
    const x = Number(event.clientX);
    const y = Number(event.clientY);
    const iconRect = diagnosticSafe(() => icon?.getBoundingClientRect?.(), null);
    const buttonRect = diagnosticSafe(() => button.getBoundingClientRect(), null);
    const labelRect = diagnosticSafe(() => label?.getBoundingClientRect?.(), null);
    const targetInsideIcon = Boolean(target && icon && (target === icon || icon.contains(target)));
    const targetInsideButton = Boolean(target && (target === button || button.contains(target)));
    const targetInsideLabel = Boolean(target && label && (target === label || label.contains(target)));
    let targetArea = 'unclassified';
    if (targetInsideIcon) targetArea = 'icon';
    else if (targetInsideButton) targetArea = 'toggle-wrapper';
    else if (targetInsideLabel) targetArea = 'label';
    else if (rectContainsPoint(iconRect, x, y)) targetArea = 'icon-region-hit-target-outside-icon';
    else if (rectContainsPoint(buttonRect, x, y)) targetArea = 'toggle-region-hit-target-outside-toggle';
    else if (rectContainsPoint(labelRect, x, y)) targetArea = 'label-region-hit-target-outside-label';

    const hitNodes = Number.isFinite(x) && Number.isFinite(y)
      ? diagnosticSafe(() => HOST_DOC.elementsFromPoint(x, y), []).slice(0, 8)
      : [];
    const topNode = Number.isFinite(x) && Number.isFinite(y)
      ? diagnosticSafe(() => HOST_DOC.elementFromPoint(x, y), null)
      : null;
    const containsHit = (node, parent) => Boolean(node && parent && (node === parent || parent.contains(node)));

    return {
      targetArea,
      targetInsideIcon,
      targetInsideButton,
      targetInsideLabel,
      iconRect: iconRect ? { x: Math.round(iconRect.x), y: Math.round(iconRect.y), width: Math.round(iconRect.width), height: Math.round(iconRect.height) } : null,
      labelRect: labelRect ? { x: Math.round(labelRect.x), y: Math.round(labelRect.y), width: Math.round(labelRect.width), height: Math.round(labelRect.height) } : null,
      hitTest: {
        topHit: describeNavigationEventNode(topNode),
        iconReceivesHit: containsHit(topNode, icon),
        buttonReceivesHit: containsHit(topNode, button),
        labelReceivesHit: containsHit(topNode, label),
        iconPresentInHitStack: hitNodes.some(node => containsHit(node, icon)),
        buttonPresentInHitStack: hitNodes.some(node => containsHit(node, button)),
        stack: hitNodes.map(describeNavigationEventNode),
      },
      eventPath: diagnosticSafe(() => event.composedPath?.().slice(0, 8).map(describeNavigationEventNode), []),
    };
  }

  function recordNavigationPointerDown(event) {
    const button = findNavigationControlForEvent(event);
    if (!button) return;
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    const rect = button.getBoundingClientRect();
    navigationInteractionProbe.lastPointerDown = {
      at: new Date().toISOString(),
      pointerType: event.pointerType || null,
      isTrusted: Boolean(event.isTrusted),
      label: getNavigationControlParts(button).label?.textContent?.trim().slice(0, 80) || '',
      point: { x: Number.isFinite(event.clientX) ? Math.round(event.clientX) : null, y: Number.isFinite(event.clientY) ? Math.round(event.clientY) : null },
      target: describeNavigationEventNode(target),
      ...getNavigationEventDetails(button, event),
      controlRect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
    };
  }

  function recordNavigationClickCapture(event) {
    const button = findNavigationControlForEvent(event);
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const parts = getNavigationControlParts(button);
    const record = {
      at: new Date().toISOString(),
      isTrusted: Boolean(event.isTrusted),
      label: parts.label?.textContent?.trim().slice(0, 80) || '',
      point: { x: Number.isFinite(event.clientX) ? Math.round(event.clientX) : null, y: Number.isFinite(event.clientY) ? Math.round(event.clientY) : null },
      target: describeNavigationEventNode(event.target?.nodeType === 1 ? event.target : event.target?.parentElement),
      ...getNavigationEventDetails(button, event),
      controlRect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
      drawerOpenAtCapture: Boolean(parts.content?.classList.contains('openDrawer')),
      drawerOpenAfterDispatch: null,
      defaultPreventedAtWindowCapture: Boolean(event.defaultPrevented),
      defaultPreventedAtDocumentBubble: null,
      defaultPreventedAfterDispatch: null,
      documentBubbleReached: false,
      windowBubbleReached: false,
    };
    navigationInteractionProbe.lastClickCapture = record;
    navigationInteractionProbe.activeClickEvent = event;
    Promise.resolve().then(() => {
      if (navigationInteractionProbe.lastClickCapture === record) {
        record.defaultPreventedAfterDispatch = Boolean(event.defaultPrevented);
        record.drawerOpenAfterDispatch = Boolean(parts.content?.classList.contains('openDrawer'));
      }
      if (navigationInteractionProbe.activeClickEvent === event) navigationInteractionProbe.activeClickEvent = null;
    });
  }

  function recordNavigationClickDocumentBubble(event) {
    const record = navigationInteractionProbe.lastClickCapture;
    if (!record || navigationInteractionProbe.activeClickEvent !== event) return;
    record.documentBubbleReached = true;
    record.defaultPreventedAtDocumentBubble = Boolean(event.defaultPrevented);
  }

  function recordNavigationClickWindowBubble(event) {
    const record = navigationInteractionProbe.lastClickCapture;
    if (!record || navigationInteractionProbe.activeClickEvent !== event) return;
    record.windowBubbleReached = true;
  }



  function collectModuleRuntimeSnapshot() {
    const loader = moduleLoader.getStatus();
    const kernelModules = moduleKernel.list().map(item => ({
      id: item.id, name: item.name, version: item.version, status: item.status,
      parentId: item.parentId, error: item.error ? String(item.error).slice(0, 160) : null,
    }));
    const smoke = diagnosticSafe(() => moduleKernel.getAPI('core.services-smoke')?.getStatus?.() || null, null);
    const avatarApi = diagnosticSafe(() => moduleKernel.getAPI('avatar.hd') || null, null);
    const avatar = diagnosticSafe(() => avatarApi?.getStatus?.() || null, null);
    const smokePass = Boolean(
      smoke && smoke.apiVersion === 2 &&
      smoke.moduleSignalAvailable === true &&
      smoke.abortSignalRequired === true &&
      smoke.foreignSignalRejected === true &&
      kernelModules.some(item => item.id === 'core.services-smoke' && item.status === 'active')
    );
    return {
      channel: moduleChannel,
      loader: {
        started: Boolean(loader.started), destroyed: Boolean(loader.destroyed),
        manifestLoaded: Boolean(loader.manifestLoaded),
        moduleCount: Number(loader.moduleCount) || 0,
        lastError: loader.lastError ? String(loader.lastError).slice(0, 180) : null,
      },
      kernel: { version: moduleKernel.version, apiVersion: moduleKernel.apiVersion, modules: kernelModules },
      servicesSmoke: {
        status: smokePass ? 'PASS' : (smoke ? 'INCOMPLETE' : 'NOT_ACTIVE'),
        apiVersion: smoke?.apiVersion ?? null,
        checks: {
          moduleSignalAvailable: smoke?.moduleSignalAvailable === true,
          abortSignalRequired: smoke?.abortSignalRequired === true,
          foreignSignalRejected: smoke?.foreignSignalRejected === true,
        },
      },
      avatar: avatar || avatarApi ? {
        version: avatar?.version || avatarApi?.version || null,
        owner: avatar?.owner || null, host: avatar?.host || null, active: Boolean(avatar?.active),
        reason: avatar.reason ? String(avatar.reason).slice(0, 120) : null,
      } : null,
    };
  }

  function moduleHealthStatusLabel(status) {
    const labels = {
      active: '运行中', disabled: '已停用', uninstalled: '未安装', 'not-loaded': '未加载',
      registered: '已注册', starting: '启动中', stopping: '停止中', destroyed: '已销毁',
    };
    return labels[status] || String(status || '未知');
  }

  async function refreshModuleHealth() {
    const root = state.panel?.querySelector('[data-tle-module-health]');
    if (!root || root.dataset.loading === 'true') return;
    root.dataset.loading = 'true';
    const button = root.querySelector('[data-tle-action="refresh-module-health"]');
    const summary = root.querySelector('[data-tle-module-health-summary]');
    const items = root.querySelector('[data-tle-module-health-items]');
    const updated = root.querySelector('[data-tle-module-health-updated]');
    if (button) { button.disabled = true; button.textContent = '读取中…'; }
    if (summary) summary.textContent = '正在读取';
    try {
      const loaderModules = await moduleLoader.list();
      updateGalleryHomeVersionLabel(loaderModules);
      const snapshot = collectModuleRuntimeSnapshot();
      const kernelById = new Map(snapshot.kernel.modules.map(item => [item.id, item]));
      const displayNames = {
        'avatar.hd': '高清头像引擎',
        'core.services-smoke': '服务检查',
        'session': '会话侠 · 页面注册',
        'session.companion': '配套侠',
        'session.shortcuts': '自定义快捷入口',
        'session.floor': '楼层侠',
        'session.mask': '伪装侠',
        'organizer.content': '整理侠 · 内容',
        'gallery.home': '首页 · 记录预览',
        'chat.fade': '渐隐侠',
        'chat.scroll-bottom': '回底侠',
      };
      const rows = [];
      const appendRow = (label, value, title = '') => {
        const row = HOST_DOC.createElement('div');
        row.className = 'tle-row tle-module-health-row';
        const nameNode = HOST_DOC.createElement('span');
        nameNode.textContent = label;
        if (title) nameNode.title = String(title);
        const valueNode = HOST_DOC.createElement('span');
        valueNode.textContent = value;
        row.append(nameNode, valueNode);
        rows.push(row);
      };
      for (const item of loaderModules) {
        const runtime = kernelById.get(item.id);
        const moduleVersion = item.version || runtime?.version || item.availableVersion || '未知';
        const status = moduleHealthStatusLabel(item.status || runtime?.status);
        const isBuiltInAvatar = item.id === 'avatar.hd' && moduleVersion === '0.0.0';
        let detail = isBuiltInAvatar
          ? `桃mini ${snapshot.avatar?.version || '版本未知'} · ${status}`
          : `v${moduleVersion} · ${status}`;
        if (item.availableVersion && item.availableVersion !== moduleVersion) {
          detail += ` · 可用 v${item.availableVersion}`;
        }
        if (item.id === 'core.services-smoke') {
          detail += snapshot.servicesSmoke.status === 'PASS' ? ' · Smoke PASS' : ' · Smoke 未通过';
        }
        const error = item.error || runtime?.error;
        if (error) detail += ` · 错误：${String(error).slice(0, 120)}`;
        appendRow(isBuiltInAvatar ? '高清头像引擎 · 内置版' : (displayNames[item.id] || item.name || item.id), detail, item.id);
      }
      if (!loaderModules.length) appendRow('模块清单', '暂无模块记录');
      if (items) items.replaceChildren(...rows);
      if (summary) summary.textContent = `已读取 ${loaderModules.length} 个模块`;
      if (updated) updated.textContent =
        `最近读取：${new Date().toLocaleString()}。只读检查，不执行启停或设置操作。`;
    } catch (error) {
      if (items) {
        const row = HOST_DOC.createElement('div');
        row.className = 'tle-row tle-module-health-row';
        row.textContent = `读取失败：${String(error?.message || error).slice(0, 180)}`;
        items.replaceChildren(row);
      }
      if (summary) summary.textContent = '读取失败';
      if (updated) updated.textContent = '模块版本读取失败；可以再次刷新。';
    } finally {
      root.dataset.loading = 'false';
      if (button) { button.disabled = false; button.textContent = '刷新模块状态'; }
    }
  }

  function collectDiagnosticReport() {
    const now = new Date();
    const body = HOST_DOC.body;
    const html = HOST_DOC.documentElement;
    const nav = HOST_WIN.navigator || {};
    const ua = String(nav.userAgent || '');
    const context = (() => {
      try { return HOST_WIN.SillyTavern?.getContext?.() || null; } catch { return null; }
    })();
    const ttRuntime = (() => { try { return HOST_WIN.__TAURITAVERN_PANEL_RUNTIME__ || null; } catch { return null; } })();
    const stApi = (() => { try { return HOST_WIN.SillyTavern || null; } catch { return null; } })();

    const safeString = value => (typeof value === 'string' || typeof value === 'number') && String(value).trim()
      ? String(value).trim().slice(0, 120) : null;
    const readVersion = (object, keys) => {
      if (!object) return null;
      for (const key of keys) {
        try {
          const value = safeString(object[key]);
          if (value && /^[0-9a-z][0-9a-z.+_-]{0,60}$/i.test(value)) return { value, source: key };
        } catch {}
      }
      return null;
    };
    const hostVersion = [
      ['TauriTavern runtime', ttRuntime],
      ['SillyTavern API', stApi],
      ['SillyTavern context', context],
    ].map(([label, object]) => {
      const found = readVersion(object, ['version', 'appVersion', 'buildVersion', 'versionString']);
      return found ? { ...found, source: `${label}.${found.source}` } : null;
    }).find(Boolean);
    const helperGlobals = (() => {
      try { return Object.getOwnPropertyNames(HOST_WIN).filter(name => /tavern.*helper|helper.*tavern/i.test(name)).slice(0, 20); }
      catch { return []; }
    })();
    const helperObject = (() => {
      try { return HOST_WIN.TavernHelper || HOST_WIN.tavernHelper || HOST_WIN.TAVERN_HELPER || null; }
      catch { return null; }
    })();
    const helperVersionRaw = readVersion(helperObject, ['version', 'VERSION', 'appVersion', 'buildVersion']);
    const helperVersion = helperVersionRaw ? { ...helperVersionRaw, source: `TavernHelper.${helperVersionRaw.source}` } : null;

    const clientHints = diagnosticClientHints || { status: 'unavailable' };
    const browserFromUA = (() => {
      const tests = [
        ['Microsoft Edge', /EdgA?\/([\d.]+)/],
        ['Opera', /OPR\/([\d.]+)/],
        ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
        ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
        ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
        ['Safari', /Version\/([\d.]+).*Safari/],
      ];
      for (const [name, regex] of tests) { const match = ua.match(regex); if (match) return { name, version: match[1], source: 'userAgent' }; }
      return { name: 'Unknown', version: null, source: 'unparsed userAgent' };
    })();
    const browser = (() => {
      const full = clientHints.fullVersionList?.find(item => item.brand && item.version);
      const brand = clientHints.brands?.find(item => item.brand && item.version && !/chromium/i.test(item.brand));
      const preferred = full || brand;
      if (preferred) return { name: preferred.brand, version: preferred.version, source: 'User-Agent Client Hints' };
      return browserFromUA;
    })();
    const osFromUA = (() => {
      let m;
      if ((m = ua.match(/Android\s+([\d.]+)/i))) return { name: 'Android', version: m[1], source: 'userAgent', confidence: 'medium' };
      if ((m = ua.match(/(?:iPhone|iPad|iPod).*?OS\s([\d_]+)/i)) || (m = ua.match(/CPU(?: iPhone)? OS\s([\d_]+)/i))) return { name: 'iOS/iPadOS', version: m[1].replace(/_/g, '.'), source: 'userAgent', confidence: 'medium' };
      if ((m = ua.match(/Windows NT\s([\d.]+)/i))) {
        const map = { '10.0': '10/11 family', '6.3': '8.1', '6.2': '8', '6.1': '7' };
        return { name: 'Windows', version: map[m[1]] || m[1], source: 'userAgent', confidence: 'medium' };
      }
      if (/Macintosh/i.test(ua) && Number(nav.maxTouchPoints || 0) > 1) return { name: 'iPadOS/macOS touch-capable UA (ambiguous)', version: null, source: 'userAgent + maxTouchPoints', confidence: 'low' };
      if ((m = ua.match(/Mac OS X\s([\d_]+)/i))) return { name: 'macOS', version: m[1].replace(/_/g, '.'), source: 'userAgent', confidence: 'medium' };
      if (/CrOS/i.test(ua)) return { name: 'ChromeOS', version: null, source: 'userAgent', confidence: 'low' };
      if (/Linux/i.test(ua)) return { name: 'Linux', version: null, source: 'userAgent', confidence: 'low' };
      return { name: 'Unknown', version: null, source: 'unavailable', confidence: 'none' };
    })();
    const os = clientHints.platform
      ? { name: clientHints.platform, version: clientHints.platformVersion || osFromUA.version, source: clientHints.platformVersion ? 'User-Agent Client Hints' : osFromUA.source, confidence: clientHints.platformVersion ? 'high' : osFromUA.confidence }
      : osFromUA;
    const touchPoints = Number(nav.maxTouchPoints || 0);
    const deviceClass = clientHints.mobile === true || /Android|iPhone|iPod|Mobile/i.test(ua)
      ? (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) ? 'tablet' : 'mobile')
      : (clientHints.mobile === false ? 'desktop' : (touchPoints > 0 && /MacIntel/i.test(String(nav.platform || '')) ? 'touch-capable desktop/tablet-class' : 'desktop/unknown'));
    const browserEngine = (() => {
      if (/Firefox|FxiOS/i.test(ua)) return { name: 'Gecko', version: (ua.match(/rv:([\d.]+)/i) || [])[1] || null };
      if (/AppleWebKit\/([\d.]+)/i.test(ua)) {
        const webkit = (ua.match(/AppleWebKit\/([\d.]+)/i) || [])[1] || null;
        return { name: /Chrome|CriOS|Edg|OPR/i.test(ua) ? 'Blink' : 'WebKit', version: webkit };
      }
      return { name: 'Unknown', version: null };
    })();

    const rectOf = el => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
    };
    const measureSafeArea = () => {
      try {
        const probe = HOST_DOC.createElement('div');
        probe.setAttribute('aria-hidden', 'true');
        probe.style.cssText = 'position:fixed;left:-10000px;top:0;width:0;height:0;visibility:hidden;pointer-events:none;contain:strict;padding-top:env(safe-area-inset-top, 0px);padding-right:env(safe-area-inset-right, 0px);padding-bottom:env(safe-area-inset-bottom, 0px);padding-left:env(safe-area-inset-left, 0px);';
        body.appendChild(probe);
        try {
          const cs = HOST_WIN.getComputedStyle(probe);
          return { top: cs.paddingTop, right: cs.paddingRight, bottom: cs.paddingBottom, left: cs.paddingLeft };
        } finally { probe.remove(); }
      } catch { return { status: 'unavailable' }; }
    };
    const safeArea = measureSafeArea();
    const vv = HOST_WIN.visualViewport;
    const active = HOST_DOC.activeElement;
    const activeTag = active?.tagName || '';
    const activeType = active?.getAttribute?.('type') || '';
    const activeIsTextEntry = Boolean(active && (
      activeTag === 'TEXTAREA' || (activeTag === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|hidden)$/i.test(activeType)) || active.isContentEditable
    ));
    const keyboardDelta = vv ? Math.max(0, Math.round(HOST_WIN.innerHeight - vv.height - Math.max(0, vv.offsetTop))) : null;
    const keyboardLikelyOpen = Boolean(activeIsTextEntry && keyboardDelta !== null && keyboardDelta > 100);
    const screenOrientation = (() => {
      try { return { type: HOST_WIN.screen?.orientation?.type || null, angle: HOST_WIN.screen?.orientation?.angle ?? null }; }
      catch { return { type: null, angle: null }; }
    })();
    const viewport = {
      window: { innerWidth: HOST_WIN.innerWidth, innerHeight: HOST_WIN.innerHeight, outerWidth: HOST_WIN.outerWidth, outerHeight: HOST_WIN.outerHeight, devicePixelRatio: HOST_WIN.devicePixelRatio || 1 },
      document: { clientWidth: html.clientWidth, clientHeight: html.clientHeight, scrollWidth: html.scrollWidth, scrollHeight: html.scrollHeight, scrollX: HOST_WIN.scrollX || 0, scrollY: HOST_WIN.scrollY || 0 },
      screen: { width: HOST_WIN.screen?.width ?? null, height: HOST_WIN.screen?.height ?? null, availWidth: HOST_WIN.screen?.availWidth ?? null, availHeight: HOST_WIN.screen?.availHeight ?? null, colorDepth: HOST_WIN.screen?.colorDepth ?? null, pixelDepth: HOST_WIN.screen?.pixelDepth ?? null },
      visualViewport: vv ? { width: vv.width, height: vv.height, offsetTop: vv.offsetTop, offsetLeft: vv.offsetLeft, pageTop: vv.pageTop, pageLeft: vv.pageLeft, scale: vv.scale } : null,
      orientation: screenOrientation,
      pointer: { coarse: diagnosticSafe(() => HOST_WIN.matchMedia('(pointer: coarse)').matches, null), fine: diagnosticSafe(() => HOST_WIN.matchMedia('(pointer: fine)').matches, null), hover: diagnosticSafe(() => HOST_WIN.matchMedia('(hover: hover)').matches, null), reducedMotion: diagnosticSafe(() => HOST_WIN.matchMedia('(prefers-reduced-motion: reduce)').matches, null) },
      focusedElement: active ? { tag: active.tagName, id: active.id || '', className: typeof active.className === 'string' ? active.className.slice(0, 120) : '', type: activeType || '', contentEditable: Boolean(active.isContentEditable), rect: rectOf(active) } : null,
      portraitMedia: diagnosticSafe(() => HOST_WIN.matchMedia('(orientation: portrait)').matches, null),
      fullscreen: Boolean(HOST_DOC.fullscreenElement),
      safeAreaInsets: safeArea,
      keyboard: { focusedElementIsTextEntry: activeIsTextEntry, likelyOpen: keyboardLikelyOpen, estimatedViewportDeltaPx: keyboardDelta, estimateMethod: 'innerHeight - visualViewport.height - visualViewport.offsetTop; heuristic only, not a directly measured keyboard height' },
    };

    const selectors = [
      'body', '#chat', '#sheld', '#form_sheld', '#send_form', '#send_textarea', '#send_but',
      '#top-bar', '#top-settings-holder', '#left-nav-panel', '.fillRight', '#right-nav-panel', '.drawer-content',
      '#tle-control-panel', '#tle-nav-entry', '#tle-mobile-hamburger', '#tle-chat-shortcut', '#tle-chat-tools-toggle',
      '#tle-chat-tools-panel', '#tle-scroll-bottom', '#tle-diagnostic-float', '#tle-global-search-panel',
      '#WorldInfo', '#completion_prompt_manager_popup', '#character_popup', '#user-settings-block',
      '#rm_api_block', '#advanced_formatting', '#AdvancedFormatting', '#reasoning_select', '#themes',
    ];
    const styleFields = [
      'display', 'visibility', 'opacity', 'position', 'zIndex', 'isolation', 'overflow', 'overflowX', 'overflowY',
      'pointerEvents', 'boxSizing', 'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
      'margin', 'padding', 'flex', 'flexDirection', 'flexWrap', 'alignItems', 'alignContent', 'justifyContent',
      'gap', 'rowGap', 'columnGap', 'gridTemplateColumns', 'gridTemplateRows', 'transform', 'translate',
      'filter', 'backdropFilter', 'perspective', 'contain', 'willChange',
    ];
    const describeElement = (el, selector) => {
      try {
        const style = HOST_WIN.getComputedStyle(el);
        const rect = rectOf(el);
        const computed = {};
        for (const field of styleFields) computed[field] = style[field] || '';
        return { selector, tag: el.tagName, id: el.id || '', className: typeof el.className === 'string' ? el.className.slice(0, 220) : '', connected: el.isConnected, visible: Boolean(el.getClientRects().length && rect?.width > 0 && rect?.height > 0), rect, computed, scroll: { scrollTop: el.scrollTop, scrollLeft: el.scrollLeft, scrollWidth: el.scrollWidth, scrollHeight: el.scrollHeight, clientWidth: el.clientWidth, clientHeight: el.clientHeight } };
      } catch (error) { return { selector, error: sanitizeDiagnosticText(error?.message || error, 160) }; }
    };
    const keyElements = [];
    for (const selector of selectors) {
      try {
        const nodes = [...HOST_DOC.querySelectorAll(selector)].slice(0, selector === '.drawer-content' ? 30 : 12);
        for (const node of nodes) keyElements.push(describeElement(node, selector));
      } catch {}
    }

    const ancestorChains = [];
    for (const selector of ['#sheld', '#chat', '#form_sheld', '#send_form', '#send_textarea', '#top-settings-holder', '#left-nav-panel', '.fillRight']) {
      try {
        const target = HOST_DOC.querySelector(selector);
        if (!target) { ancestorChains.push({ selector, found: false }); continue; }
        const chain = [];
        for (let node = target; node && node !== HOST_DOC && chain.length < 12; node = node.parentElement) {
          const style = HOST_WIN.getComputedStyle(node);
          const rect = rectOf(node);
          const createsStackingContext = style.position !== 'static' && style.zIndex !== 'auto'
            || Number(style.opacity) < 1 || style.transform !== 'none' || style.filter !== 'none'
            || (style.backdropFilter && style.backdropFilter !== 'none') || style.isolation === 'isolate'
            || style.perspective !== 'none' || /paint|layout|strict|content/.test(style.contain);
          chain.push({ tag: node.tagName, id: node.id || '', className: typeof node.className === 'string' ? node.className.slice(0, 180) : '', position: style.position, zIndex: style.zIndex, display: style.display, overflow: `${style.overflow}/${style.overflowX}/${style.overflowY}`, transform: style.transform, filter: style.filter, backdropFilter: style.backdropFilter || style.webkitBackdropFilter || 'none', opacity: style.opacity, isolation: style.isolation, contain: style.contain, createsStackingContext: Boolean(createsStackingContext), rect });
        }
        ancestorChains.push({ selector, found: true, chain });
      } catch (error) { ancestorChains.push({ selector, error: sanitizeDiagnosticText(error?.message || error, 160) }); }
    }

    const occlusion = [];
    if (typeof HOST_DOC.elementsFromPoint === 'function') {
      for (const selector of ['#send_form', '#form_sheld', '#chat', '#top-settings-holder', '#tle-control-panel']) {
        const el = HOST_DOC.querySelector(selector);
        const rect = rectOf(el);
        if (!el || !rect || rect.width <= 0 || rect.height <= 0) { occlusion.push({ selector, found: Boolean(el), status: 'not-visible' }); continue; }
        const x = Math.max(0, Math.min(HOST_WIN.innerWidth - 1, Math.round(rect.left + rect.width / 2)));
        const y = Math.max(0, Math.min(HOST_WIN.innerHeight - 1, Math.round(rect.top + rect.height / 2)));
        const stack = HOST_DOC.elementsFromPoint(x, y).slice(0, 6).map(node => {
          const style = HOST_WIN.getComputedStyle(node);
          return { tag: node.tagName, id: node.id || '', className: typeof node.className === 'string' ? node.className.slice(0, 140) : '', position: style.position, zIndex: style.zIndex, pointerEvents: style.pointerEvents };
        });
        occlusion.push({ selector, sample: { x, y }, stack, targetInStack: stack.some(item => item.id === el.id || (el.id === '' && item.tag === el.tagName)) });
      }
    } else occlusion.push({ status: 'elementsFromPoint-unavailable' });

    const visualCandidates = [];
    let visualNodesScanned = 0;
    try {
      const all = HOST_DOC.querySelectorAll('body *');
      for (const el of all) {
        visualNodesScanned++;
        if (visualNodesScanned > 3500 || visualCandidates.length >= 180) break;
        let style;
        try { style = HOST_WIN.getComputedStyle(el); } catch { continue; }
        const opacity = Number.parseFloat(style.opacity);
        const backdrop = style.backdropFilter || style.webkitBackdropFilter || 'none';
        const hasEffect = style.filter !== 'none' || (backdrop && backdrop !== 'none')
          || (Number.isFinite(opacity) && opacity < 0.99) || style.transform !== 'none'
          || style.perspective !== 'none' || /paint|layout|strict|content/.test(style.contain)
          || style.isolation === 'isolate' || (style.position !== 'static' && style.zIndex !== 'auto');
        if (!hasEffect) continue;
        const rect = rectOf(el);
        if (!rect || (!rect.width && !rect.height && style.display === 'none')) continue;
        visualCandidates.push({ tag: el.tagName, id: el.id || '', className: typeof el.className === 'string' ? el.className.slice(0, 180) : '', display: style.display, visibility: style.visibility, opacity: style.opacity, filter: style.filter, backdropFilter: backdrop, transform: style.transform, perspective: style.perspective, contain: style.contain, isolation: style.isolation, position: style.position, zIndex: style.zIndex, overflow: `${style.overflow}/${style.overflowX}/${style.overflowY}`, willChange: style.willChange, rect });
      }
    } catch {}

    const drawers = [...HOST_DOC.querySelectorAll('.drawer-content')].slice(0, 80).map(el => ({ id: el.id || '', className: typeof el.className === 'string' ? el.className.slice(0, 160) : '', open: el.classList.contains('openDrawer'), display: HOST_WIN.getComputedStyle(el).display, visibility: HOST_WIN.getComputedStyle(el).visibility, zIndex: HOST_WIN.getComputedStyle(el).zIndex, rect: rectOf(el) }));

    const navigationControlDiagnostics = (() => {
      const root = HOST_DOC.getElementById('top-settings-holder');
      if (!root) return { status: 'missing-top-settings-holder', mode: navigationMode, controls: [] };

      const describeNode = node => {
        if (!node) return null;
        const style = diagnosticSafe(() => HOST_WIN.getComputedStyle(node), null);
        const rect = diagnosticSafe(() => rectOf(node), null);
        return {
          tag: node.tagName || null,
          id: node.id || '',
          className: typeof node.className === 'string' ? node.className.slice(0, 160) : String(node.getAttribute?.('class') || '').slice(0, 160),
          role: node.getAttribute?.('role') || null,
          tabIndex: Number.isFinite(node.tabIndex) ? node.tabIndex : null,
          disabled: Boolean(node.disabled),
          ariaDisabled: node.getAttribute?.('aria-disabled') || null,
          display: style?.display || null,
          visibility: style?.visibility || null,
          opacity: style?.opacity || null,
          pointerEvents: style?.pointerEvents || null,
          cursor: style?.cursor || null,
          position: style?.position || null,
          zIndex: style?.zIndex || null,
          transform: style?.transform || null,
          filter: style?.filter || null,
          overflow: style ? [style.overflow, style.overflowX, style.overflowY].join('/') : null,
          rect,
        };
      };

      const drawers = [...root.children].filter(node => node.matches?.('.drawer'));
      const controls = drawers.map((drawer, index) => {
        const button = drawer.querySelector(':scope > .drawer-toggle');
        if (!button) return { index, status: 'missing-direct-drawer-toggle' };
        const label = drawer.querySelector(':scope > .tle-drawer-label')?.textContent?.trim().slice(0, 80) || '';
        const buttonRect = rectOf(button);
        const parts = getNavigationControlParts(button);
        const icon = parts.icon;
        const labelElement = parts.label;
        const iconRect = rectOf(icon);
        const labelRect = rectOf(labelElement);
        const points = [];
        if (buttonRect && buttonRect.width > 0 && buttonRect.height > 0) {
          points.push({
            name: 'button-center',
            x: Math.round(buttonRect.left + buttonRect.width / 2),
            y: Math.round(buttonRect.top + buttonRect.height / 2),
          });
        }
        if (iconRect && iconRect.width > 0 && iconRect.height > 0) {
          points.push({
            name: 'icon-center',
            x: Math.round(iconRect.left + iconRect.width / 2),
            y: Math.round(iconRect.top + iconRect.height / 2),
          });
        }
        if (labelRect && labelRect.width > 0 && labelRect.height > 0) {
          points.push({
            name: 'label-center',
            x: Math.round(labelRect.left + labelRect.width / 2),
            y: Math.round(labelRect.top + labelRect.height / 2),
          });
        }
        const hitTests = points.map(point => {
          const hitNodes = diagnosticSafe(() => HOST_DOC.elementsFromPoint(point.x, point.y), []).slice(0, 6);
          const stack = hitNodes.map(describeNode);
          const top = stack[0] || null;
          const topNode = diagnosticSafe(() => HOST_DOC.elementFromPoint(point.x, point.y), null);
          return {
            name: point.name,
            point: { x: point.x, y: point.y },
            topHit: top,
            buttonReceivesHit: Boolean(topNode && (topNode === button || button.contains(topNode))),
            buttonPresentInHitStack: hitNodes.some(node => node === button || button.contains(node)),
            iconReceivesHit: Boolean(topNode && icon && (topNode === icon || icon.contains(topNode))),
            iconPresentInHitStack: hitNodes.some(node => node === icon || icon?.contains(node)),
            labelReceivesHit: Boolean(topNode && labelElement && (topNode === labelElement || labelElement.contains(topNode))),
            labelPresentInHitStack: hitNodes.some(node => node === labelElement || labelElement?.contains(node)),
            stack,
          };
        });
        const ancestors = [];
        for (let node = button, depth = 0; node && node !== HOST_DOC && depth < 9; node = node.parentElement, depth++) {
          ancestors.push(describeNode(node));
        }
        const readPseudoElements = element => ['::before', '::after'].map(pseudo => {
          const style = diagnosticSafe(() => HOST_WIN.getComputedStyle(element, pseudo), null);
          return style ? {
            pseudo,
            content: style.content,
            display: style.display,
            visibility: style.visibility,
            opacity: style.opacity,
            pointerEvents: style.pointerEvents,
            position: style.position,
            zIndex: style.zIndex,
          } : { pseudo, status: 'unavailable' };
        });
        const pseudoElements = readPseudoElements(button);
        const iconPseudoElements = icon ? readPseudoElements(icon) : [];
        const buttonStyle = diagnosticSafe(() => HOST_WIN.getComputedStyle(button), null);
        const iconStyle = diagnosticSafe(() => icon && HOST_WIN.getComputedStyle(icon), null);
        return {
          index,
          label,
          drawerOpen: Boolean(drawer.querySelector(':scope > .drawer-content')?.classList.contains('openDrawer')),
          element: describeNode(button),
          icon: describeNode(icon),
          marginInline: buttonStyle ? { start: buttonStyle.marginInlineStart, end: buttonStyle.marginInlineEnd } : null,
          pseudoElements,
          iconPseudoElements,
          ancestors,
          hitTests,
          clickability: {
            iconPointerEvents: iconStyle?.pointerEvents || null,
            iconVisible: Boolean(iconStyle && iconStyle.display !== 'none' && iconStyle.visibility !== 'hidden' && Number(iconStyle.opacity) !== 0),
            iconCenterReceivesHit: hitTests.find(item => item.name === 'icon-center')?.iconReceivesHit ?? null,
            iconCenterButtonReceivesHit: hitTests.find(item => item.name === 'icon-center')?.buttonReceivesHit ?? null,
            labelCenterReceivesHit: hitTests.find(item => item.name === 'label-center')?.labelReceivesHit ?? null,
          },
          likelyCssBlockers: {
            selfPointerEventsNone: buttonStyle?.pointerEvents === 'none',
            selfHidden: Boolean(buttonStyle && (buttonStyle.display === 'none' || buttonStyle.visibility === 'hidden' || Number(buttonStyle.opacity) === 0)),
            iconPointerEventsNone: iconStyle?.pointerEvents === 'none',
            iconHidden: Boolean(iconStyle && (iconStyle.display === 'none' || iconStyle.visibility === 'hidden' || Number(iconStyle.opacity) === 0)),
            ancestorPointerEventsNone: ancestors.slice(1).some(item => item.pointerEvents === 'none'),
            ancestorHidden: ancestors.slice(1).some(item => item.display === 'none' || item.visibility === 'hidden' || Number(item.opacity) === 0),
            iconHitTestBlocked: hitTests.some(item => item.name === 'icon-center' && !item.buttonReceivesHit),
            hitTestBlocked: hitTests.some(item => !item.buttonReceivesHit),
          },
        };
      });

      return {
        status: 'captured',
        mode: navigationMode,
        compatibilityRepairEnabled: compatibilityNavigationRepair,
        expectedMarginInline: 'not-forced',
        count: controls.length,
        controls,
      };
    })();

    const reasoningControls = [...HOST_DOC.querySelectorAll('#reasoning_select, #openai_reasoning_effort')].slice(0, 12).map(el => ({ id: el.id || '', tag: el.tagName, type: el.getAttribute('type') || '', className: typeof el.className === 'string' ? el.className.slice(0, 160) : '', disabled: Boolean(el.disabled), selectedIndex: el.tagName === 'SELECT' ? el.selectedIndex : null, selectedLabel: el.tagName === 'SELECT' ? (el.selectedOptions?.[0]?.textContent?.trim().slice(0, 100) || '') : null, optionCount: el.tagName === 'SELECT' ? el.options.length : null, visible: Boolean(el.getClientRects().length && rectOf(el)?.width > 0 && HOST_WIN.getComputedStyle(el).display !== 'none' && HOST_WIN.getComputedStyle(el).visibility !== 'hidden'), rect: rectOf(el) }));
    const infoStation = HOST_DOC.querySelector('#top-settings-holder > .tle-sidebar-info');
    const reasoningRow = infoStation?.querySelector('[data-info-item="reasoning"]');
    const reasoningRowValue = reasoningRow?.querySelector('.tle-info-value')?.textContent?.trim().slice(0, 100) || '';
    const infoStationDiagnostic = {
      enabled: navigationMode === 'info',
      navigationMode,
      stationExists: Boolean(infoStation),
      stationHidden: infoStation ? infoStation.hidden : null,
      listExists: Boolean(infoStation?.querySelector('[data-tle-info-list]')),
      visibleModules: Object.fromEntries(Object.entries(infoSettings || {}).map(([key, value]) => [key, { visible: value.visible === true, jump: value.jump === true, quick: value.quick === true }])),
      reasoningRowExists: Boolean(reasoningRow),
      reasoningRowVisible: Boolean(reasoningRow && reasoningRow.getClientRects().length && rectOf(reasoningRow)?.width > 0),
      reasoningRowValue,
      reasoningControls,
      reasoningResolverResult: diagnosticSafe(() => selectedText('#reasoning_select'), null),
    };

    const quickGroupSummary = diagnosticSafe(() => {
      const raw = JSON.parse(HOST_WIN.localStorage.getItem(QUICK_GROUP_KEY) || 'null');
      if (!raw || raw.schema !== 2 || !raw.groupsByModule) return { status: raw ? 'unrecognized-schema' : 'not-configured', groupCounts: {}, assignmentCounts: {} };
      const groupCounts = {};
      const assignmentCounts = {};
      for (const item of QUICK_MODULES) {
        groupCounts[item.id] = Array.isArray(raw.groupsByModule[item.id]) ? raw.groupsByModule[item.id].length : 0;
        assignmentCounts[item.id] = raw.assignments?.[item.id] && typeof raw.assignments[item.id] === 'object' ? Object.keys(raw.assignments[item.id]).length : 0;
      }
      return { status: 'schema-v2', groupCounts, assignmentCounts, legacyV1Present: HOST_WIN.localStorage.getItem(QUICK_GROUP_LEGACY_KEY) !== null };
    }, { status: 'unavailable', groupCounts: {}, assignmentCounts: {} });
    const hostName = ttRuntime ? 'TauriTavern' : (typeof stApi?.getContext === 'function' ? 'SillyTavern' : 'Unknown');
    const slashContextAvailable = Boolean(context && typeof context === 'object');
    const slashExecutorAvailable = typeof context?.executeSlashCommandsWithOptions === 'function';
    const slashCommandDiagnostics = {
      hostContextAvailable: slashContextAvailable,
      contextExecutorAvailable: slashExecutorAvailable,
      fallbackDynamicImportConfigured: true,
      fallbackFunctionConstructorAvailable: typeof HOST_WIN.Function === 'function',
      commandsUsedByTLE: moduleKernel.getAPI('session.floor')?.commandsUsedByTLE || [],
      registryInspection: '当前源码未确认可安全读取的公开只读命令注册表；未执行任何命令，避免修改聊天或楼层状态。',
      executionProbe: 'not-run (non-destructive diagnostics only)',
      status: slashExecutorAvailable ? 'executor-api-present' : (typeof HOST_WIN.Function === 'function' ? 'context-executor-absent; dynamic-import fallback configured but not probed' : 'executor-api-unavailable'),
    };

    const requiredNodes = ['#chat', '#sheld', '#form_sheld', '#send_form', '#send_textarea', '#top-bar', '#top-settings-holder', '#left-nav-panel', '.fillRight', '#themes', '#reasoning_select'];
    const requiredNodeStatus = Object.fromEntries(requiredNodes.map(selector => [selector, Boolean(diagnosticSafe(() => HOST_DOC.querySelector(selector), null))]));
    const chatFadeStatus = getChatFadeStatus();
    const themeControl = HOST_DOC.querySelector('#themes');
    const currentTheme = themeControl?.selectedOptions?.[0]?.textContent?.trim().slice(0, 120) || null;
    const activeTheme = diagnosticSafe(() => {
      const candidates = [
        ['power_user.theme', HOST_WIN.power_user?.theme],
        ['powerUserSettings.theme', HOST_WIN.powerUserSettings?.theme],
        ['SillyTavern context.powerUserSettings.theme', context?.powerUserSettings?.theme],
        ['powerUserModule.power_user.theme', powerUserModule?.power_user?.theme],
      ];
      const found = candidates.find(([, value]) => typeof value === 'string' && value.trim());
      return found ? { name: found[1].trim().slice(0, 120), source: found[0], status: 'detected' } : { name: null, source: null, status: 'not-exposed-without-import' };
    }, { name: null, source: null, status: 'unavailable' });

    const engine = {
      version: api.version,
      instanceKey: '__TAVERN_LAYOUT_ENGINE_V02__',
      lifecycle: { registeredOnHost: HOST_WIN['__TAVERN_LAYOUT_ENGINE_V02__'] === api, hostWindowReferenceValid: api.hostWindow === HOST_WIN, hostDocumentReferenceValid: api.hostDocument === HOST_DOC, destroyMethodAvailable: typeof api.destroy === 'function', destroyed: state.destroyed, active: state.active },
      remoteLoaderTestVersion: diagnosticSafe(() => HOST_WIN.__TLE_REMOTE_LOADER_TEST_V1__?.version || null, null),
      active: state.active,
      destroyed: state.destroyed,
      navigation: {
        mode: navigationMode,
        docked: state.mobileNav.docked,
        mobileNavOpen: state.mobileNav.open,
        pcHamburgerEnabled,
        desktopNavLabels: getDesktopNavLabelsEnabled(),
        globalSearchEnabled,
        globalSearchOpen: state.globalSearchOpen,
        searchPanelPresent: Boolean(state.globalSearchPanel?.isConnected),
        navEntryPresent: Boolean(state.navEntry?.isConnected),
        searchObserverPresent: Boolean(search.observer),
        searchControlCount: search.controls?.size || 0,
        searchResultCount: search.matches?.length || 0,
        nativeControls: navigationControlDiagnostics,
        interactionProbe: {
          lastPointerDown: navigationInteractionProbe.lastPointerDown,
          lastClick: navigationInteractionProbe.lastClickCapture,
        },
      },
      workspace: { presetApplied: state.preset.applied, presetRootPresent: Boolean(state.preset.root?.isConnected), characterApplied: state.character.applied, characterRootPresent: Boolean(state.character.root?.isConnected) },
      informationStation: infoStationDiagnostic,
      quickSwitch: { moduleIds: QUICK_MODULES.map(item => item.id), groups: quickGroupSummary, groupManagerOpen: Boolean(quickPanel?.embedded && state.globalSearchOpen && state.globalSearchView === 'resources'), pickerOpen: Boolean(HOST_DOC.querySelector('#tle-quick-picker')) },
      optionalFolds: { enabled: foldConfig.enabled, options: { ...foldConfig.options }, activeFoldCount: foldRecords.size, observerPresent: Boolean(state.presetFoldObserver) },
      chatTools: { enabled: chatToolsEnabled, quickActionsEnabled: chatQuickActionsEnabled, open: state.chatTools.open, buttonPresent: Boolean(state.chatTools.button?.isConnected), panelPresent: Boolean(state.chatTools.panel?.isConnected), recentLoading: state.chatTools.recent.loading, recentItemCount: state.chatTools.recent.items?.length || 0, currentChatFilter: state.chatTools.recent.onlyCurrent, actions: moduleKernel.getAPI('session.floor')?.actions || [] },
      maskHero: moduleKernel.getAPI('session.mask')?.getStatus?.() || { enabled: maskHeroEnabled, moduleLoaded: false },
      chatShortcut: { present: Boolean(state.chatShortcut?.isConnected), destination: chatShortcutDestination },
      chatFade: {
        ...getChatFadeStatus(),
        legacyMirrorNodePresent: Boolean(HOST_DOC.getElementById('tle-chat-fade-wallpaper-anchor')?.isConnected),
      },
      chatSurface: (() => {
        const api = HOST_WIN.__TAURITAVERN__?.api?.chatSurface || null;
        const root = HOST_DOC.getElementById('chat');
        const children = root ? [...root.children].slice(0, 30).map(child => ({
          tag: child.tagName.toLowerCase(),
          id: child.id || '',
          className: typeof child.className === 'string' ? child.className.slice(0, 120) : '',
          isMessageRoot: child.matches('.mes'),
        })) : [];
        return {
          apiPresent: Boolean(api),
          protocolVersion: api?.protocolVersion ?? null,
          managedOwnershipRequired: diagnosticSafe(() => api?.isManagedOwnershipRequired?.() === true, null),
          scrollChatSurfaceToAvailable: typeof context?.scrollChatSurfaceTo === 'function',
          directChildCount: root?.children.length ?? 0,
          directChildren: children,
        };
      })(),
      scrollBottom: chatScrollBottomEngine?.getStatus?.() || { enabled: scrollBottomEnabled, buttonPresent: false, generating: false, eventSourcePresent: false, listenerCount: 0 },
      compatibility: { layerRepairEnabled: compatibilityLayerRepair, navigationRepairEnabled: compatibilityNavigationRepair, navIconOpacity, structureRepairEnabled: compatibilityStructureRepair, panelBackgroundRepairEnabled: compatibilityPanelBackground, panelBackgroundMode: compatibilityPanelBackgroundMode, panelBackgroundColor: compatibilityPanelBackgroundColor },
      diagnostics: (() => {
        const button = state.diagnosticButton;
        const rect = rectOf(button);
        const center = rect && rect.width > 0 && rect.height > 0
          ? { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) }
          : null;
        const hit = center && typeof HOST_DOC.elementFromPoint === 'function'
          ? diagnosticSafe(() => HOST_DOC.elementFromPoint(center.x, center.y), null)
          : null;
        const style = button ? diagnosticSafe(() => HOST_WIN.getComputedStyle(button), null) : null;
        const debuggerPanel = HOST_DOC.getElementById(DEBUGGER_ID);
        return {
          enabled: diagnosticMode,
          floatingButtonPresent: Boolean(button?.isConnected),
          errorListenerActive: Boolean(state.diagnosticAbort),
          recentErrorCount: diagnosticErrors.length,
          externalSurfaceFlag: body.hasAttribute('data-tle-external-surface'),
          floatingButton: {
            parent: button?.parentElement ? { tag: button.parentElement.tagName, id: button.parentElement.id || '' } : null,
            positioningMode: button?.dataset.tlePositioning || 'not-mounted',
            popoverSupported: Boolean(button && typeof button.showPopover === 'function'),
            popoverOpen: Boolean(button?.matches?.(':popover-open')),
            popoverAttribute: button?.getAttribute('popover') || null,
            positioningError: button?.dataset.tlePositioningError || null,
            disabled: Boolean(button?.disabled),
            hidden: Boolean(button?.hidden),
            position: style?.position || null,
            top: style?.top || null,
            right: style?.right || null,
            display: style?.display || null,
            visibility: style?.visibility || null,
            opacity: style?.opacity || null,
            pointerEvents: style?.pointerEvents || null,
            zIndex: style?.zIndex || null,
            rect,
            hitTest: center ? {
              point: center,
              target: hit ? { tag: hit.tagName, id: hit.id || '', className: typeof hit.className === 'string' ? hit.className.slice(0, 120) : '' } : null,
              buttonReceivesHit: Boolean(hit && (hit === button || button?.contains(hit))),
            } : null,
          },
          debuggerPanel: {
            present: Boolean(debuggerPanel?.isConnected),
            tag: debuggerPanel?.tagName || null,
            nativeDialog: Boolean(debuggerPanel && typeof debuggerPanel.showModal === 'function'),
            open: Boolean(debuggerPanel?.open),
            topLayerMode: debuggerPanel?.dataset.tleTopLayer || null,
            mount: debuggerPanel?.dataset.tleMount || null,
          },
        };
      })(),
      observers: { mainLayout: Boolean(state.observer), theme: Boolean(state.themeObserver), panel: Boolean(state.panelObserver), diagnosticButton: Boolean(state.diagnosticButtonObserver), presetFolds: Boolean(state.presetFoldObserver), advancedFormattingInit: Boolean(state.advancedFormattingInitObserver), reasoningFormat: Boolean(state.reasoningFormatObserver), globalSearch: Boolean(search.observer), characterWorkspace: Boolean(state.character.detailObserver), chatShortcut: Boolean(state.chatShortcutObserver), sessionFloor: Boolean(moduleKernel.getAPI('session.floor')?.isObserving?.()), chatFadeWallpaper: chatFadeStatus.wallpaperObserverPresent, chatFadeParent: chatFadeStatus.parentObserverPresent, chatFadeResize: chatFadeStatus.resizeObserverPresent },
      requiredNodes: requiredNodeStatus,
      missingRequiredNodes: Object.entries(requiredNodeStatus).filter(([, exists]) => !exists).map(([selector]) => selector),
    };

    const hostVersionResult = hostVersion ? { ...hostVersion, status: 'detected' } : { value: null, source: null, status: 'not-exposed-by-detected-runtime' };
    const helperVersionResult = helperVersion ? { ...helperVersion, status: 'detected' } : { value: null, source: null, status: helperGlobals.length ? 'helper-global-found-version-not-exposed' : 'not-exposed' };
    let storageReadable = false;
    try { HOST_WIN.localStorage.getItem(DIAGNOSTIC_MODE_KEY); storageReadable = true; } catch {}
    const performanceInfo = (() => {
      const result = { longTaskApiAvailable: false, longTaskCount: null, longTaskDurationMs: null, memory: null };
      try {
        if (typeof HOST_WIN.performance?.getEntriesByType === 'function') {
          const entries = HOST_WIN.performance.getEntriesByType('longtask');
          result.longTaskApiAvailable = true;
          result.longTaskCount = entries.length;
          result.longTaskDurationMs = Math.round(entries.reduce((sum, entry) => sum + (Number(entry.duration) || 0), 0));
        }
      } catch {}
      try {
        const memory = HOST_WIN.performance?.memory;
        if (memory) result.memory = { usedJSHeapSize: memory.usedJSHeapSize, totalJSHeapSize: memory.totalJSHeapSize, jsHeapSizeLimit: memory.jsHeapSizeLimit };
      } catch {}
      return result;
    })();

    return {
      reportType: 'Tavern Layout Engine Host Diagnostics',
      reportVersion: 2,
      generatedAt: now.toISOString(),
      captureMode: 'one-click floating-button snapshot; pre-click state preferred',
      privacy: {
        collected: ['设备与浏览器识别信息（UA/可用 Client Hints）', '宿主类型与实际暴露的版本字段', '屏幕、视口、安全区、焦点与键盘高度估算', 'TLE 功能开关与模块健康状态', '关键 DOM 几何、计算样式、祖先层叠上下文与遮挡命中', '原生导航按钮计算样式、命中测试与点击事件传播状态', '斜杠命令执行接口可用性（不执行命令）', '页面本次生命周期内最近 30 条脱敏 JS 错误', '低开销性能摘要（浏览器支持时）'],
        excluded: ['聊天正文、消息内容、角色卡、世界书正文、提示词', 'input/textarea 内容、表单值、API Key、令牌、Cookie、密码', 'localStorage/sessionStorage 原始数据', '任意 DOM innerText/innerHTML 与资源请求 URL 查询参数'],
        note: '设备型号、系统版本、宿主版本只在浏览器或宿主明确暴露时填写；UA 解析值会标注来源与置信度。',
      },
      environment: {
        host: { name: hostName, signals: { tauriTavernRuntimePresent: Boolean(ttRuntime), sillyTavernApiPresent: Boolean(stApi), sillyTavernGetContextPresent: typeof stApi?.getContext === 'function' }, version: hostVersionResult, tavernHelper: { scriptType: 'Tavern Helper script (package type=script)', version: helperVersionResult, matchingGlobalNames: helperGlobals } },
        device: { class: deviceClass, model: clientHints.model || null, modelSource: clientHints.model ? 'User-Agent Client Hints explicit model' : 'not-exposed; not inferred', touchSupported: 'ontouchstart' in HOST_WIN || touchPoints > 0, maxTouchPoints: touchPoints, platform: nav.platform || null },
        operatingSystem: os,
        browser: { ...browser, engine: browserEngine, userAgent: ua, clientHints },
        locale: { language: nav.language || null, languages: Array.isArray(nav.languages) ? nav.languages.slice(0, 10) : [], online: nav.onLine ?? null, cookieEnabled: nav.cookieEnabled ?? null, isSecureContext: HOST_WIN.isSecureContext ?? null },
        hardware: { hardwareConcurrency: nav.hardwareConcurrency ?? null, deviceMemoryGB: nav.deviceMemory ?? null, connection: diagnosticSafe(() => ({ effectiveType: nav.connection?.effectiveType || null, rtt: nav.connection?.rtt ?? null, downlinkMbps: nav.connection?.downlink ?? null, saveData: nav.connection?.saveData ?? null }), null) },
        capabilities: { visualViewport: Boolean(vv), userAgentClientHints: Boolean(nav.userAgentData), clipboardWrite: typeof nav.clipboard?.writeText === 'function', mutationObserver: typeof HOST_WIN.MutationObserver === 'function', resizeObserver: typeof HOST_WIN.ResizeObserver === 'function', intersectionObserver: typeof HOST_WIN.IntersectionObserver === 'function', elementsFromPoint: typeof HOST_DOC.elementsFromPoint === 'function', css: diagnosticSafe(() => ({ maskImage: HOST_WIN.CSS?.supports?.('mask-image', 'linear-gradient(to bottom, black, transparent)') || false, webkitMaskImage: HOST_WIN.CSS?.supports?.('-webkit-mask-image', 'linear-gradient(to bottom, black, transparent)') || false, backdropFilter: HOST_WIN.CSS?.supports?.('backdrop-filter', 'blur(2px)') || false, dynamicViewportUnit: HOST_WIN.CSS?.supports?.('height', '100dvh') || false, hasSelector: HOST_WIN.CSS?.supports?.('selector(:has(*))') || false }), null) },
        document: { readyState: HOST_DOC.readyState, compatMode: HOST_DOC.compatMode, visibilityState: HOST_DOC.visibilityState, hasFocus: diagnosticSafe(() => HOST_DOC.hasFocus(), null), htmlClass: html.className, bodyClass: body.className, htmlOverflow: HOST_WIN.getComputedStyle(html).overflow, bodyOverflow: HOST_WIN.getComputedStyle(body).overflow },
        viewport,
        theme: { activeTheme, themeSelectCatalogLabel: currentTheme, themeSelectPresent: Boolean(themeControl) },
        storage: { localStorageReadable: storageReadable, rawStorageCollected: false },
      },
      slashCommands: slashCommandDiagnostics,
      moduleRuntime: moduleChannel === 'test' ? diagnosticSafe(() => collectModuleRuntimeSnapshot(), null) : null,
      engine,
      drawers,
      keyElements,
      ancestorChains,
      occlusion,
      visualCandidates: { scannedNodes: visualNodesScanned, capturedCandidates: visualCandidates.length, candidates: visualCandidates },
      performance: performanceInfo,
      performanceSampling: performanceSampler.snapshot(),
      recentErrors: [...diagnosticErrors],
      notes: [
        '键盘高度为 visualViewport 差值估算，不是直接读取操作系统输入法高度。',
        'Slash command 检测只检查执行接口，不执行 /chat-jump、/hide、/unhide，避免修改聊天状态。',
        '宿主/Helper 版本若未由运行时公开则标记 unavailable，不从文件名或 UA 猜测。',
        '视觉候选最多 180 个，最多扫描 3500 个 DOM 节点；复杂页面可能截断。',
        'FPS 未进行主动采样，避免诊断动作自身增加负载。',
      ],
    };
  }

  function diagnosticSafe(fn, fallback = null) {
    try { return fn(); } catch { return fallback; }
  }

  function collectDiagnosticReportWithPanelHidden() {
    const panel = state.panel;
    const button = state.diagnosticButton;
    // Snapshot native drawers before touching any engine-owned diagnostic UI.
    // This is important on iOS, where touchstart can dismiss a drawer before click.
    const nativeDrawerStateBeforeCapture = [...HOST_DOC.querySelectorAll('.drawer-content')].map(el => ({
      id: el.id || '',
      open: el.classList.contains('openDrawer'),
      display: HOST_WIN.getComputedStyle(el).display,
      visibility: HOST_WIN.getComputedStyle(el).visibility,
    }));
    const panelWasOpen = Boolean(panel?.classList.contains('openDrawer'));
    const panelDisplay = panel?.style.getPropertyValue('display') || '';
    const panelPriority = panel?.style.getPropertyPriority('display') || '';
    const buttonWasHidden = !button || button.hidden;
    const buttonDisplay = button?.style.getPropertyValue('display') || '';
    const buttonDisplayPriority = button?.style.getPropertyPriority('display') || '';

    try {
      // Hide only engine-owned diagnostic controls. Keep the native drawer,
      // selected controls, and all navigation state untouched during capture.
      if (panel?.isConnected) panel.style.setProperty('display', 'none', 'important');
      if (button?.isConnected) button.style.setProperty('display', 'none', 'important');
      void HOST_DOC.body.getBoundingClientRect();
      const report = collectDiagnosticReport();
      report.preInteractionSnapshot = diagnosticPreInteractionSnapshot;
      report.preInteractionSnapshotMissing = !diagnosticPreInteractionSnapshot;
      diagnosticPreInteractionSnapshot = null;
      report.diagnosticCapture = {
        panelTemporarilyHidden: Boolean(panel?.isConnected),
        panelWasOpen,
        floatingButtonTemporarilyHidden: Boolean(button?.isConnected),
        nativeDrawerStateBeforeCapture,
        nativeDrawerStateAfterCapture: [...HOST_DOC.querySelectorAll('.drawer-content')].map(el => ({
          id: el.id || '',
          open: el.classList.contains('openDrawer'),
          display: HOST_WIN.getComputedStyle(el).display,
          visibility: HOST_WIN.getComputedStyle(el).visibility,
        })),
        diagnosticControlsRestoredAfterCapture: true,
      };
      return report;
    } finally {
      if (panel?.isConnected) {
        if (panelDisplay) panel.style.setProperty('display', panelDisplay, panelPriority);
        else panel.style.removeProperty('display');
      }
      if (button?.isConnected) {
        if (buttonDisplay) button.style.setProperty('display', buttonDisplay, buttonDisplayPriority);
        else button.style.removeProperty('display');
        button.hidden = buttonWasHidden;
      }
    }
  }

  function updatePerformanceSampleUI(message) {
    const root = state.panel;
    const status = root?.querySelector('[data-tle-performance-status]');
    const start = root?.querySelector('[data-tle-action="start-performance-sample"]');
    const stop = root?.querySelector('[data-tle-action="stop-performance-sample"]');
    const active = performanceSampler.isActive();
    if (start) start.disabled = active;
    if (stop) stop.disabled = !active;
    if (status) status.textContent = message || (active
      ? '正在采样：可像平常一样聊天、生成、切换面板；完成后点击“停止并导出性能报告”。'
      : '性能采样已停止。未开启时不会主动采样。');
  }

  function startPerformanceSample() {
    const snapshot = performanceSampler.start();
    updatePerformanceSampleUI('采样已开始（' + snapshot.startedAt + '）。请正常使用酒馆，建议采样 2–5 分钟。');
  }

  async function stopAndCopyPerformanceSample() {
    const report = performanceSampler.stop();
    if (!report) { updatePerformanceSampleUI('当前没有正在进行的性能采样。'); return; }
    const output = JSON.stringify(report, null, 2);
    let copied = false;
    try {
      if (HOST_WIN.navigator.clipboard?.writeText) {
        await HOST_WIN.navigator.clipboard.writeText(output);
        copied = true;
      }
    } catch {}
    if (!copied) {
      const panel = openMobileDebugger();
      const target = panel?.querySelector('[data-debug-output]');
      if (target) { target.textContent = output; target.style.userSelect = 'text'; target.style.webkitUserSelect = 'text'; }
    }
    const kb = Math.max(1, Math.round(output.length / 1024));
    const evidence = report.attribution;
    const top = evidence.sources.slice(0, 3).map(row => (row.source || '未暴露来源') + ' ' + row.totalDurationMs + 'ms').join('；');
    const summary = ' 长帧脚本证据 ' + evidence.framesWithScriptEvidence + '/' + evidence.framesProcessed + '。' + (top ? ' 来源耗时前三（非 CPU 占比）：' + top + '。' : ' 暂无脚本级证据。');
    updatePerformanceSampleUI((copied
      ? '性能报告已复制（' + kb + ' KB）。'
      : '浏览器未允许自动复制；完整报告已放入调试台，可长按/选择后复制（' + kb + ' KB）。') + summary);
    try { HOST_WIN.toastr?.success?.('TLE 性能采样完成', 'TLE'); } catch {}
  }

  async function copyDiagnosticReport() {
    const status = state.panel?.querySelector('[data-tle-diagnostic-status]');
    try {
      let report = null;
      if (diagnosticCaptureSnapshot && Date.now() - diagnosticCaptureSnapshot.capturedAtMs < 5000) {
        report = diagnosticCaptureSnapshot.report;
      }
      diagnosticCaptureSnapshot = null;
      diagnosticPreInteractionSnapshot = null;
      if (!report) report = collectDiagnosticReportWithPanelHidden();
      const text = JSON.stringify(report, null, 2);
      let copied = false;
      try {
        if (HOST_WIN.navigator.clipboard?.writeText) {
          await HOST_WIN.navigator.clipboard.writeText(text);
          copied = true;
        }
      } catch {}
      if (!copied) {
        try {
          const textarea = HOST_DOC.createElement('textarea');
          textarea.value = text;
          textarea.setAttribute('readonly', '');
          textarea.setAttribute('aria-label', 'TLE 诊断报告复制备用文本');
          textarea.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;opacity:0;';
          HOST_DOC.body.appendChild(textarea);
          textarea.select();
          copied = HOST_DOC.execCommand('copy');
          textarea.remove();
        } catch {}
      }
      if (!copied) {
        const panel = openMobileDebugger();
        const output = panel?.querySelector('[data-debug-output]');
        if (output) {
          output.textContent = text;
          output.style.userSelect = 'text';
          output.style.webkitUserSelect = 'text';
        }
        throw new Error('浏览器拒绝自动复制；完整报告已放入调试台，可长按/选择后手动复制。');
      }
      const kb = Math.max(1, Math.round(text.length / 1024));
      if (status) status.textContent = `诊断报告已复制（${kb} KB，${report.recentErrors?.length || 0} 条错误记录）。`;
      flashDiagnosticButton(true);
      try { HOST_WIN.toastr?.success?.(`完整诊断报告已复制（${kb} KB）`, 'TLE'); } catch {}
      console.info(`[Tavern Layout Engine] Host Diagnostics 2.0 已复制（${kb} KB）。`);
    } catch (error) {
      if (status) status.textContent = `复制失败：${error?.message || error}`;
      flashDiagnosticButton(false);
      console.error('[Tavern Layout Engine] 诊断报告复制失败。', error);
    }
  }

  function onClick(event) {
    const optionalButton = event.target.closest?.('#' + ID.panel + ' [data-tle-optional-action]');
    if (optionalButton?.closest('[data-tle-optional-override]')) {
      const action=optionalButton.dataset.tleOptionalAction;
      if(action==='details')overrideDetails(optionalButton);
      else if(action==='refresh')overrideRefresh();
      else if(['install','enable','disable','remove'].includes(action))void overrideChange(action);
      return;
    }
    if (optionalButton) {
      const action = optionalButton.dataset.tleOptionalAction;
      if (action === 'details') { optionalOpenDetails(optionalButton); return; }
      if (action === 'refresh') { optionalRefreshUI(); return; }
      if (['install','enable','disable','remove'].includes(action)) {
        void optionalChange(action);
        return;
      }
    }
    const action = event.target.closest?.('#' + ID.panel + ' [data-tle-action]')?.dataset.tleAction;
    if (action === 'check-update' || action === 'install-update' || action === 'adopt-loader'
        || action === 'check-loader-update' || action === 'install-loader-update') {
      void runLoaderUpdateAction(action);
      return;
    }
    if (action === 'refresh-module-health') { void refreshModuleHealth(); return; }
    if (action === 'emergency-restore') emergencyRestore();
    if (action === 'copy-diagnostic') copyDiagnosticReport();
    if (action === 'start-performance-sample') startPerformanceSample();
    if (action === 'stop-performance-sample') void stopAndCopyPerformanceSample();
    if (action === 'open-debugger') openMobileDebugger();
    if (action === 'clear-diagnostic-errors') {
      diagnosticErrors.length = 0;
      const status = state.panel?.querySelector('[data-tle-diagnostic-status]');
      if (status) status.textContent = '当前页面内存中的错误记录已清空。';
    }
    if (action === 'pause') {
      setActive(!state.active);
      if (state.active) scan();
      else {
        restoreCharacterWorkspace();
        restorePresetWorkspace();
      }
    }
  }

  function scan() {
    return performanceSampler.measure('core.layout.scan', scanImpl);
  }

  function scanImpl() {
    if (state.destroyed) return;
    if (!isDesktopViewport()) {
      if (state.character.applied) restoreCharacterWorkspace();
      if (state.preset.applied) restorePresetWorkspace();
      return;
    }
    if (!state.active) return;
    applyPresetWorkspace();
    applyCharacterWorkspace();
  }

  let galleryHome = null;
  let hdAvatarEngine = null;

/* TLE_AVATAR_ENGINE_START */
// TLE integrated engine, based on 桃mini「哇！头像变清晰啦！」v4.5.14.
// Original avatar-loading technique by 桃mini, integrated with the author's permission.
// TLE host adaptation and compatibility handling: 小松鼠 & ChatGPT（小松7）.
function createTLEHDAvatarEngine(SCRIPT_WIN, WIN, DOC) {
  'use strict';
  const VERSION = '4.5.14';
  const noop = () => false;
  if (WIN?.__TAURITAVERN__ || WIN?.__TAURI_RUNNING__ === true) {
    return { version: VERSION, owner: 'TT-native', host: 'tt', active: false, stop: noop,
      getStatus: () => ({ version: VERSION, owner: 'TT-native', host: 'tt', active: false }) };
  }
  if (!DOC?.body || typeof WIN?.MutationObserver !== 'function' ||
      typeof WIN?.AbortController !== 'function' || typeof WIN?.requestAnimationFrame !== 'function') {
    return { version: VERSION, owner: 'TLE', host: 'st', active: false, reason: 'unsupported-host-api', stop: noop,
      getStatus: () => ({ version: VERSION, owner: 'TLE', host: 'st', active: false, reason: 'unsupported-host-api' }) };
  }
  const CHAT_SELECTOR = '.mesAvatarWrapper img';
  const SELECTOR = '.mesAvatarWrapper img, #right-nav-panel #avatar-and-name-block .expander #avatar_div img, #right-nav-panel #rm_print_characters_block .character_select > .avatar img, #user_avatar_block > .avatar-container > .avatar img, .freesia-gallery-avatar img, .freesia-gallery-avatar-frame img, .freesia-gallery-detail-avatar img';
  const INSTANCE = '__hdAvatar459Cleanup';
  // Share the original instance key so standalone 桃mini 4.5.14 and TLE never
  // run two URL-rewriting engines against the same images.
  const previous = WIN[INSTANCE];
  if (typeof previous === 'function') {
    try { previous(); }
    catch (error) { console.warn('[TLE HD Avatar] Previous engine cleanup failed.', error); }
  }
  const state = {
    cleaned: false, queued: false, frame: null, observer: null,
    pendingImages: new Set(), pendingFullScan: false,
    records: new WeakMap(), versions: new Map(), off: [],
    generation: { avatar: 0, persona: 0 },
    session: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    abort: new WIN.AbortController(),
  };
  const temporary = img => img.dataset.tempIdentityAvatarBound === '1';
  function isLegacyChatOverlay(img) {
    if (!img?.matches?.(CHAT_SELECTOR)) return false;
    const wrapper = img.closest('.mesAvatarWrapper');
    // The 260402 Div/Canvas script owns chat avatars when these markers exist.
    // Keep it isolated to chat avatars; TLE still enhances every other target.
    return Boolean(img.dataset.hdFixed === 'true' ||
      wrapper?.querySelector('.hd-avatar-layer-div, .hd-avatar-layer-canvas'));
  }
  const isAvatar = img => img?.matches?.(SELECTOR) && !isLegacyChatOverlay(img);
  const setAttr = (img, name, value) => {
    if (value === null) img.removeAttribute(name);
    else if (img.getAttribute(name) !== value) img.setAttribute(name, value);
  };

  // Accept direct /characters/ and /User%20Avatars/ URLs as well as thumbnails.
  // This is idempotent with AvatarDeblur's thumbnail-to-original URL rewrite.
  // TLE does not wrap fetch or rewrite CSS backgrounds.
  function parseSource(source) {
    if (!source) return null;
    try {
      const url = new WIN.URL(source, DOC.baseURI);
      if (url.origin !== new WIN.URL(DOC.baseURI).origin) return null;
      let file, type, hd;
      if (/\/thumbnail\/?$/i.test(url.pathname)) {
        type = url.searchParams.get('type');
        file = url.searchParams.get('file'); // URLSearchParams already decodes once.
        if (!file || !['avatar', 'persona'].includes(type)) return null;
        // Preserve literal %, # and ? in filenames; encode each path segment once.
        const encoded = file.split('/').map(encodeURIComponent).join('/');
        hd = new WIN.URL((type === 'persona' ? '/User%20Avatars/' : '/characters/') + encoded, DOC.baseURI);
      } else if (/^\/(characters|User%20Avatars)\//i.test(url.pathname)) {
        type = /^\/characters\//i.test(url.pathname) ? 'avatar' : 'persona';
        file = decodeURIComponent(url.pathname.replace(/^\/[^/]+\//, ''));
        hd = new WIN.URL(url.href);
        // Strip only metadata added by this script when re-adopting an HD URL.
        if (hd.searchParams.has('hd_avatar')) hd.searchParams.delete('file');
        hd.searchParams.delete('hd_avatar');
      } else return null;
      return { file, type, hd: hd.href, key: `${type}:${file}` };
    } catch { return null; }
  }

  function token(info) {
    return `${state.session}-${state.generation[info.type]}-${state.versions.get(info.key) || 0}`;
  }
  function invalidate(key) {
    state.versions.set(key, (state.versions.get(key) || 0) + 1);
  }
  function clearMarkers(img) {
    for (const key of Object.keys(img.dataset)) {
      if (key.startsWith('hd55')) delete img.dataset[key];
    }
  }
  function mirror(img, rec) {
    // Keep the existing temporary-identity script's snapshot/restore protocol.
    img.dataset.hd55ThumbSrc = rec.source;
    img.dataset.hd55File = rec.info.file;
    img.dataset.hd55HdUrl = rec.info.hd;
    img.dataset.hd55Bound = '1';
    for (const [attr, key] of [['srcset', 'Srcset'], ['sizes', 'Sizes']]) {
      img.dataset[`hd55Original${key}`] = rec[attr] ?? '';
      if (rec[attr] !== null) img.dataset[`hd55Original${key}Stored`] = '1';
      else delete img.dataset[`hd55Original${key}Stored`];
    }
  }
  function suppress(img, rec) {
    for (const attr of ['srcset', 'sizes']) {
      if (img.hasAttribute(attr)) {
        rec[attr] = img.getAttribute(attr);
        img.removeAttribute(attr);
      }
    }
    mirror(img, rec);
  }
  function restoreResponsive(img, rec) {
    // Respect an external update that arrived immediately before cleanup.
    for (const attr of ['srcset', 'sizes']) {
      if (!img.hasAttribute(attr)) setAttr(img, attr, rec[attr]);
    }
  }

  function apply(img) {
    if (state.cleaned || temporary(img) || !isAvatar(img)) return;
    let rec = state.records.get(img);
    const current = img.getAttribute('src');
    if (!rec || (current !== rec.applied && current !== rec.source)) {
      const info = parseSource(current);
      if (!info) {
        if (rec) {
          // An external/data/blob/default avatar replaces this image; leave it alone.
          clearMarkers(img);
          state.records.delete(img);
        }
        return;
      }
      // A DOM node reused for a different avatar starts with fresh source metadata.
      rec = { source: current, info, applied: null, failed: null,
        srcset: img.getAttribute('srcset'), sizes: img.getAttribute('sizes') };
      state.records.set(img, rec);
    }
    const version = token(rec.info);
    if (rec.failed === version) return;
    suppress(img, rec);
    const url = new WIN.URL(rec.info.hd);
    url.searchParams.set('hd_avatar', version);
    // Tavern's native avatar zoom reads the filename after the final '='.
    // Keep the encoded filename last; the static image route ignores the query.
    // encodeURIComponent preserves spaces as %20 (URLSearchParams uses '+').
    url.searchParams.delete('file');
    rec.applied = `${url.href}&file=${encodeURIComponent(rec.info.file)}`;
    setAttr(img, 'src', rec.applied);
  }
  function scan(images = null) {
    if (state.cleaned) return;
    if (images === null) DOC.querySelectorAll(SELECTOR).forEach(apply);
    else images.forEach(apply);
  }
  function collectAvatarImages(node, target) {
    if (!node || node.nodeType !== 1) return;
    if (isAvatar(node)) target.add(node);
    node.querySelectorAll?.(SELECTOR).forEach(img => {
      if (isAvatar(img)) target.add(img);
    });
  }
  function queueScan(images = null) {
    if (state.cleaned) return;
    if (images === null) state.pendingFullScan = true;
    else images.forEach(img => state.pendingImages.add(img));
    if (state.queued) return;
    state.queued = true;
    state.frame = WIN.requestAnimationFrame(() => {
      state.queued = false;
      state.frame = null;
      const fullScan = state.pendingFullScan;
      const pending = state.pendingImages;
      state.pendingFullScan = false;
      state.pendingImages = new Set();
      scan(fullScan ? null : pending);
    });
  }

  function onMutations(mutations) {
    if (state.cleaned) return;
    const relevantImages = new Set();
    const changed = new Set();
    for (const mutation of mutations) {
      const img = mutation.target;
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach(node => collectAvatarImages(node, relevantImages));
        continue;
      }
      if (!isAvatar(img) || temporary(img)) continue;
      const rec = state.records.get(img);
      if (mutation.attributeName === 'src' && rec) {
        const current = img.getAttribute('src');
        // Ignore our own src assignment and error fallback. Detect native reloads,
        // including assigning an unchanged src after a same-name avatar upload.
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
    // Ignore an obsolete request's error after another source has already loaded.
    if (!rec || img.getAttribute('src') !== rec.applied || !img.complete || img.naturalWidth > 0) return;
    rec.failed = token(rec.info);
    setAttr(img, 'src', rec.source);
    restoreResponsive(img, rec);
    clearMarkers(img);
  }

  function bindTavernEvents() {
    let context;
    try { context = WIN.SillyTavern?.getContext?.(); } catch {}
    const helper = WIN.TavernHelper;
    const eventTypes = SCRIPT_WIN.tavern_events || WIN.tavern_events || context?.eventTypes || {};
    const names = {
      CHARACTER_EDITED: 'character_edited', CHARACTER_PAGE_LOADED: 'character_page_loaded',
      PERSONA_CHANGED: 'persona_changed', PERSONA_UPDATED: 'persona_updated',
      CHAT_CHANGED: 'chat_id_changed', MORE_MESSAGES_LOADED: 'more_messages_loaded',
      USER_MESSAGE_RENDERED: 'user_message_rendered', CHARACTER_MESSAGE_RENDERED: 'character_message_rendered',
      MESSAGE_UPDATED: 'message_updated',
    };
    for (const [name, fallback] of Object.entries(names)) {
      const callback = () => {
        if (state.cleaned) return;
        if (name === 'CHARACTER_EDITED') state.generation.avatar++;
        if (name === 'PERSONA_UPDATED' || name === 'PERSONA_CHANGED') state.generation.persona++;
        // Never put an old thumbnail back when switching chats/personas.
        queueScan();
      };
      const event = eventTypes[name] || fallback;
      try {
        if (context?.eventSource?.on && context.eventSource.removeListener) {
          context.eventSource.on(event, callback);
          state.off.push(() => context.eventSource.removeListener(event, callback));
        } else {
          const owner = typeof SCRIPT_WIN.eventOn === 'function' ? SCRIPT_WIN : helper;
          if (typeof owner?.eventOn !== 'function') continue;
          const handle = owner.eventOn(event, callback);
          state.off.push(() => {
            if (typeof handle?.stop === 'function') handle.stop();
            else owner.eventRemoveListener?.(event, callback);
          });
        }
      } catch (error) { console.warn('[高清头像 4.5.14] 事件绑定失败', name, error); }
    }
  }

  let api = null;

  function cleanup() {
    if (state.cleaned) return;
    state.cleaned = true;
    state.observer?.disconnect();
    state.abort.abort();
    if (state.frame !== null) WIN.cancelAnimationFrame(state.frame);
    state.off.forEach(off => { try { off(); } catch {} });
    DOC.querySelectorAll(SELECTOR).forEach(img => {
      if (temporary(img)) return;
      const rec = state.records.get(img);
      if (!rec) return;
      if (img.getAttribute('src') === rec.applied) {
        setAttr(img, 'src', rec.source);
        restoreResponsive(img, rec);
      }
      clearMarkers(img);
    });
    state.versions.clear();
    if (WIN.__TLE_HD_AVATAR_ENGINE__ === api) delete WIN.__TLE_HD_AVATAR_ENGINE__;
    if (WIN[INSTANCE] === cleanup) delete WIN[INSTANCE];
  }

  cleanup.__tleHdAvatarEngine = true;
  cleanup.version = VERSION;
  WIN[INSTANCE] = cleanup;
  state.observer = new WIN.MutationObserver(onMutations);
  state.observer.observe(DOC.body, {
    subtree: true, childList: true, attributes: true, attributeOldValue: true,
    attributeFilter: ['src', 'srcset', 'sizes', 'class', 'is_user', 'data-temp-identity-avatar-bound'],
  });
  DOC.addEventListener('error', onError, { capture: true, signal: state.abort.signal });
  SCRIPT_WIN.addEventListener('pagehide', cleanup, { once: true, signal: state.abort.signal });
  SCRIPT_WIN.addEventListener('beforeunload', cleanup, { once: true, signal: state.abort.signal });
  bindTavernEvents();
  scan();
  api = {
    version: VERSION,
    owner: 'TLE',
    host: 'st',
    active: true,
    stop: cleanup,
    getStatus: function () {
      return {
        version: VERSION,
        owner: 'TLE',
        host: 'st',
        active: !state.cleaned,
        observerActive: Boolean(state.observer && !state.cleaned),
        legacyChatOverlayDetected: Boolean(DOC.querySelector('.mesAvatarWrapper img[data-hd-fixed="true"], .mesAvatarWrapper .hd-avatar-layer-div, .mesAvatarWrapper .hd-avatar-layer-canvas')),
      };
    },
  };
  WIN.__TLE_HD_AVATAR_ENGINE__ = api;
  console.log('[TLE HD Avatar] 桃mini 4.5.14 引擎已接管 ST 头像区域。');
  return api;
}
/* TLE_AVATAR_ENGINE_END */
/* TLE_GALLERY_HOME_START */
function createTLEGalleryHome(window, document) {
    'use strict';

    // TLE_GALLERY_DRAWER_VISIBILITY_FIX
    function getCharacterManagementDrawer() {
        const rightPanel = document.getElementById('right-nav-panel');
        const drawer = rightPanel?.closest?.('.drawer');
        const toggle = drawer?.querySelector?.(':scope > .drawer-toggle');
        const panel = drawer?.querySelector?.(':scope > .drawer-content') || rightPanel;
        return { rightPanel, drawer, toggle, panel };
    }

    function isElementVisible(element) {
        if (!element) return false;
        const style = window.getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const width = Number(rect.width ?? (rect.right - rect.left));
        const height = Number(rect.height ?? (rect.bottom - rect.top));
        const viewportWidth = Number(window.innerWidth || 0);
        const viewportHeight = Number(window.innerHeight || 0);
        return style.display !== 'none'
            && style.visibility !== 'hidden'
            && style.opacity !== '0'
            && width > 0
            && height > 0
            && (!viewportWidth || (rect.right > 0 && rect.left < viewportWidth))
            && (!viewportHeight || (rect.bottom > 0 && rect.top < viewportHeight));
    }

    function isCharacterManagementDrawerOpen() {
        const { panel } = getCharacterManagementDrawer();
        return Boolean(panel?.classList?.contains('openDrawer') && isElementVisible(panel));
    }

    function isCharacterManagementDrawerVisible() {
        const { rightPanel } = getCharacterManagementDrawer();
        return isCharacterManagementDrawerOpen() && isElementVisible(rightPanel);
    }

    async function openCharacterManagementDrawer(waitForNativeCondition) {
        const { toggle, panel } = getCharacterManagementDrawer();
        if (!panel || !toggle || typeof toggle.click !== 'function') {
            throw new Error('未找到酒馆原生角色管理抽屉及其开关按钮。');
        }
        // The caller conceals #right-nav-panel. Verify the outer drawer instead,
        // so the default character-management list never flashes onscreen.
        if (!panel.classList.contains('openDrawer')) toggle.click();
        const opened = await waitForNativeCondition(isCharacterManagementDrawerOpen, 5000);
        if (!opened) throw new Error('酒馆原生角色管理抽屉未能展开。');
    }

    async function selectCharacterForEditor(getContext, targetIndex, expectedAvatar, waitForNativeCondition) {
        let context = getContext();
        if (!context || !Array.isArray(context.characters)
            || typeof context.selectCharacterById !== 'function') {
            throw new Error('当前环境未提供酒馆原生角色选择 API。');
        }
        targetIndex = context.characters.findIndex(character => character?.avatar === expectedAvatar);
        if (targetIndex < 0) throw new Error('角色列表中已找不到目标角色。');

        const { rightPanel } = getCharacterManagementDrawer();
        if (!rightPanel?.style) throw new Error('未找到酒馆原生角色编辑面板。');
        const previousVisibility = rightPanel.style.visibility;
        let restored = false;
        const restorePanelVisibility = () => {
            if (restored) return;
            rightPanel.style.visibility = previousVisibility;
            restored = true;
        };

        // Keep the outer drawer as a transition cover, but hide its default
        // management screen. The native handler fills the target editor first.
        rightPanel.style.visibility = 'hidden';

        try {
            await openCharacterManagementDrawer(waitForNativeCondition);
            context = getContext();
            const currentIndex = context?.characterId ?? context?.this_chid;
            if (!context || !Array.isArray(context.characters)
                || typeof context.selectCharacterById !== 'function') {
                throw new Error('角色切换期间，酒馆原生角色上下文不可用。');
            }
            if (context.groupId != null || String(currentIndex) !== String(targetIndex)) {
                await context.selectCharacterById(targetIndex);
            }

            const selectionReady = await waitForNativeCondition(() => {
                const active = getContext();
                const activeIndex = active?.characterId ?? active?.this_chid;
                const activeCharacter = Array.isArray(active?.characters) && activeIndex != null
                    ? active.characters[Number(activeIndex)]
                    : null;
                return Boolean(active && activeCharacter?.avatar === expectedAvatar
                    && String(activeIndex) === String(targetIndex) && active?.groupId == null);
            }, 5000);
            if (!selectionReady) throw new Error('酒馆未能将目标角色切换为当前角色；已阻止打开错误的编辑对象。');

            context = getContext();
            const resolvedIndex = Array.isArray(context?.characters)
                ? context.characters.findIndex(character => character?.avatar === expectedAvatar) : -1;
            const activeIndex = context?.characterId ?? context?.this_chid;
            const activeCharacter = Array.isArray(context?.characters) && activeIndex != null
                ? context.characters[Number(activeIndex)] : null;
            if (!context || resolvedIndex < 0 || String(activeIndex) !== String(resolvedIndex)
                || activeCharacter?.avatar !== expectedAvatar || context.groupId != null) {
                throw new Error('目标角色状态在打开编辑器前发生变化。');
            }

            const expectedName = String(activeCharacter?.name || activeCharacter?.data?.name || '').trim();
            const editorFormReady = () => {
                const active = getContext();
                const index = active?.characterId ?? active?.this_chid;
                const character = Array.isArray(active?.characters) && index != null
                    ? active.characters[Number(index)] : null;
                const editPanel = document.getElementById('rm_ch_create_block');
                const nameField = document.getElementById('character_name_pole');
                return Boolean(character?.avatar === expectedAvatar
                    && String(index) === String(resolvedIndex) && active?.groupId == null
                    && isCharacterManagementDrawerOpen()
                    && rightPanel.dataset.menuType === 'character_edit'
                    && editPanel && window.getComputedStyle(editPanel).display !== 'none'
                    && editPanel.getBoundingClientRect().width > 0
                    && editPanel.getBoundingClientRect().height > 0
                    && nameField
                    && (!expectedName || String(nameField.value || '').trim() === expectedName));
            };

            const revealCompletedEditor = async () => {
                if (!await waitForNativeCondition(editorFormReady, 4000)) return false;
                restorePanelVisibility();
                return await waitForNativeCondition(() => {
                    const editPanel = document.getElementById('rm_ch_create_block');
                    return Boolean(editorFormReady() && isCharacterManagementDrawerVisible()
                        && editPanel && window.getComputedStyle(editPanel).visibility !== 'hidden');
                }, 4000);
            };

            const nativeHeader = document.getElementById('rm_button_selected_ch');
            if (nativeHeader && typeof nativeHeader.click === 'function') {
                nativeHeader.click();
                if (await revealCompletedEditor()) return resolvedIndex;
            }
            const fallbackContext = getContext();
            if (fallbackContext && typeof fallbackContext.selectCharacterById === 'function') {
                await fallbackContext.selectCharacterById(resolvedIndex, { switchMenu: true });
                if (await revealCompletedEditor()) return resolvedIndex;
            }
            throw new Error('已选中目标角色，但原生角色编辑表单未能在隐藏状态下就绪。');
        } finally {
            restorePanelVisibility();
        }
    }
    const GLOBAL_NAME = 'FreesiaGalleryHome';
    const VERSION = '0.3.373';
    const STYLE_ID = 'freesia-gallery-home-style';
    const ACTIVE_CLASS = 'freesia-gallery-active';
    const NATIVE_CLASS = 'freesia-gallery-native';
    const PAGE_CLASSES = ['freesia-gallery-page-gallery', 'freesia-gallery-page-detail', 'freesia-gallery-page-files'];
    const GRID_CLASS = 'freesia-gallery-grid';
    const API_RECENT = '/api/chats/recent';
    const API_CHARACTER_CHATS = '/api/characters/chats';
    const API_CHAT_SEARCH = '/api/chats/search';
    const DEFAULT_MAX_DISPLAYED = 15;
    const DEFAULT_COLLAPSED_DISPLAYED = 3;
    const GALLERY_SETTINGS_KEY = 'freesiaGallerySettings';
    const DETAIL_PINNED_CHATS_KEY = 'freesiaGalleryDetailPinnedChats';
    const DEFAULT_GALLERY_COLUMNS = 4;
    const DEFAULT_GALLERY_ROWS = 3;
    const DEFAULT_DISPLAY_MODE = 'chatted';
    const MAX_GALLERY_ROWS = 15;
    const MAX_GALLERY_RECENT_CHATS = 1000;

    const previous = window[GLOBAL_NAME];
    if (previous && typeof previous.stop === 'function') {
        try { previous.stop(); } catch (error) { console.warn('[Freesia Gallery] Previous instance cleanup failed.', error); }
    }

    const state = {
        started: false,
        enabled: true,
        panel: null,
        welcomeRecent: null,
        nativeList: null,
        grid: null,
        paginationRoot: null,
        columnsSelect: null,
        rowsSelect: null,
        displayModeSelect: null,
        settingsPopupObserver: null,
        settingsPopupDialog: null,
        settingsPopupClickHandler: null,
        greetingsDialogs: new Set(),
        greetingsDialogSequence: 0,
        detailRoot: null,
        filesRoot: null,
        title: null,
        titleGroup: null,
        nativeTitle: null,
        originalTitle: null,
        backButton: null,
        viewToggle: null,
        viewToggleIcon: null,
        summary: null,
        observer: null,
        waitObserver: null,
        countObserver: null,
        refreshTimer: null,
        requestController: null,
        generation: 0,
        eventCleanups: [],
        page: 'gallery',
        galleryPage: 0,
        galleryGroups: [],
        galleryBaseOrder: new Map(),
        layoutSettings: { columns: DEFAULT_GALLERY_COLUMNS, rows: DEFAULT_GALLERY_ROWS, displayMode: DEFAULT_DISPLAY_MODE },
        selectedAvatar: '',
        detailCharacter: null,
        detailChats: [],
        fileSearch: '',
        countCache: new Map(),
        countRequests: new Map(),
        resizeHandler: null,
        settings: { maxDisplayed: DEFAULT_MAX_DISPLAYED, collapsedDisplayed: DEFAULT_COLLAPSED_DISPLAYED },
        source: 'none',
        lastError: null,
    };

    const CSS = [
        "#chat .welcomePanel." + ACTIVE_CLASS + " { --freesia-gallery-avatar-radius: 12px; --freesia-gallery-description-margin: 0; --freesia-gallery-description-padding: 8px 10px; --freesia-gallery-description-size: inherit; --freesia-gallery-description-line: 1.4; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeRecent > .recentChatList:not(." + GRID_CLASS + ") { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " ." + GRID_CLASS + " { display: grid; grid-template-columns: repeat(var(--freesia-gallery-columns, 4), minmax(0, 1fr)); grid-auto-rows: auto; align-items: start; align-content: start; justify-content: stretch; gap: clamp(5px, 0.7vw, 8px); width: 100%; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card { position: relative; display: block; width: 100%; min-width: 0; height: auto; min-height: 0; aspect-ratio: 2 / 3; align-self: start; margin: 0; padding: 0; box-sizing: border-box; --freesia-gallery-card-radius: var(--freesia-gallery-avatar-radius, 12px); border: 0 !important; border-image: none !important; border-image-source: none !important; border-radius: var(--freesia-gallery-card-radius) !important; box-shadow: none !important; filter: none !important; outline: 0 !important; background: transparent !important; overflow: hidden; cursor: default; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity { position: absolute; inset: 0; display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; border: 0 !important; border-image: none !important; border-image-source: none !important; border-radius: inherit !important; box-shadow: none !important; filter: none !important; outline: 0 !important; background: transparent !important; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity > .freesia-gallery-avatar-frame { position: absolute; inset: 0; display: block; width: 100% !important; height: 100% !important; min-width: 0 !important; max-width: none !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; padding: 0 !important; overflow: hidden; box-sizing: border-box; border: 0 !important; border-image: none !important; border-image-source: none !important; border-radius: inherit !important; box-shadow: none !important; filter: none !important; outline: 0 !important; background: transparent !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity > .freesia-gallery-avatar-frame > img { display: block; position: absolute; inset: 0; width: 100% !important; height: 100% !important; min-width: 0 !important; max-width: none !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; padding: 0 !important; box-sizing: border-box; border: 0 !important; border-image: none !important; border-image-source: none !important; border-radius: inherit !important; box-shadow: none !important; filter: none !important; outline: 0 !important; background: transparent !important; object-fit: cover !important; object-position: center !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity > .freesia-gallery-avatar-frame::before, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity > .freesia-gallery-avatar-frame::after { content: none !important; display: none !important; border: 0 !important; border-image: none !important; box-shadow: none !important; filter: none !important; background: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay { position: absolute; inset: auto 0 0; z-index: 2; display: flex; flex-direction: column; align-items: stretch; justify-content: flex-end; gap: 2px; width: auto; min-width: 0; min-height: 48%; height: auto; max-height: 60%; padding: 30px 5px 5px; box-sizing: border-box; overflow: hidden; border-bottom-left-radius: var(--freesia-gallery-card-radius); border-bottom-right-radius: var(--freesia-gallery-card-radius); --freesia-gallery-overlay-color: #fff; color: var(--freesia-gallery-overlay-color, #fff); background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.035) 14%, rgba(0, 0, 0, 0.12) 30%, rgba(0, 0, 0, 0.32) 46%, rgba(0, 0, 0, 0.56) 64%, rgba(0, 0, 0, 0.78) 82%, rgba(0, 0, 0, 0.92) 100%); text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9); pointer-events: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0; cursor: pointer; outline-offset: 3px; pointer-events: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-heading .chatName { display: block; flex: 1 1 auto; width: auto; min-width: 0; margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-heading .characterName { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; text-align: left !important; font-size: 0.94em; font-weight: 600; line-height: 1.25; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-count { display: block; flex: 0 0 auto; max-width: 42%; margin: 0; padding: 0; overflow: hidden; color: inherit; background: none; white-space: nowrap; text-overflow: ellipsis; font-size: clamp(10px,0.72em,12px); font-weight: 500; line-height: 1.3; pointer-events: auto; -webkit-user-select: text; user-select: text; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-date-row { display: flex; flex: 0 0 auto; align-items: center; justify-content: flex-start; gap: 0; width: 100%; min-width: 0; pointer-events: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-date-row .chatDate { display: block; flex: 1 1 auto; width: auto; min-width: 0; margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; text-align: left !important; font-size: 0.78em; line-height: 1.25; color: var(--freesia-gallery-overlay-color, #fff) !important; opacity: 0.92; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9); cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions { display: flex; flex: 0 0 auto; align-items: center; justify-content: flex-end; gap: 2px; margin-inline-start: 0; pointer-events: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button { display: inline-flex !important; flex: 0 0 24px; align-items: center; justify-content: center; width: 24px !important; min-width: 24px !important; max-width: 24px !important; height: 24px !important; min-height: 24px !important; max-height: 24px !important; margin: 0 !important; padding: 0 !important; box-sizing: border-box; font-size: 0.9em; line-height: 1; background: transparent !important; background-image: none !important; border: 0 !important; border-image: none !important; box-shadow: none !important; color: var(--freesia-gallery-overlay-color, #fff) !important; opacity: 0.92; transition: opacity 0.15s ease; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button > i, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button > svg { color: inherit !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button:hover, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions button:focus-visible { opacity: 1; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-chat-actions .freesia-gallery-character-pin.active { color: var(--freesia-gallery-overlay-color, #fff) !important; opacity: 1; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatMessageContainer { display: flex; flex: 0 0 auto; align-items: flex-start; justify-content: flex-start; width: 100%; min-width: 0; min-height: 0; max-height: 2.7em; margin: 0; overflow: hidden; pointer-events: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatMessageContainer > .chatMessage { display: -webkit-box !important; flex: 0 0 auto; width: 100%; min-width: 0; min-height: 0; max-height: 2.7em; margin: 0 !important; padding: 0; overflow: hidden; white-space: normal; overflow-wrap: anywhere; text-align: left !important; -webkit-box-orient: vertical; -webkit-box-pack: start; -webkit-line-clamp: 2; line-clamp: 2; line-height: 1.35em; font-size: 0.78em; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats { display: flex !important; flex: 0 0 auto; flex-direction: row; align-items: end !important; justify-content: flex-end !important; align-self: stretch !important; width: 100% !important; min-width: 0; min-height: 0.85em; margin: 0 !important; padding: 0 2px; box-sizing: border-box; overflow: visible; white-space: nowrap; text-align: right !important; font-size: 0.85em; gap: 6px; color: var(--freesia-gallery-overlay-color, #fff) !important; pointer-events: auto; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats * { color: inherit !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats .counterBlock { display: flex !important; flex: 0 0 auto; align-items: center !important; justify-content: flex-end !important; gap: 3px; margin: 0 !important; text-align: right !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats .fileSize { display: inline-block; flex: 0 0 auto; margin: 0 !important; text-align: right !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-summary { display: inline-block; margin-inline-end: var(--freesia-gallery-summary-gap, 8px); font-size: 0.78em; opacity: 0.7; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader > .freesia-gallery-back { order: 1; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader > .freesia-gallery-summary { order: 2; flex: 0 0 auto; white-space: nowrap; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader > .welcomeShortcuts { order: 3; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader { display: flex; align-items: center; justify-content: space-between; flex-wrap: var(--freesia-gallery-header-wrap, wrap); gap: var(--freesia-gallery-header-gap, 8px 12px); width: 100%; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeader .welcomeShortcuts { display: flex; flex: 0 1 auto; align-items: center; justify-content: flex-end; margin-inline-start: auto; max-width: 100%; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-back { flex: 0 0 auto; margin-inline-end: 6px; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-view-toggle { cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " [hidden] { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-pagination { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px; margin-block: 10px; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-title-group { display: flex; flex: 1 1 auto; flex-direction: column; align-items: flex-start; justify-content: center; flex-wrap: nowrap; gap: 2px; min-width: 0; max-width: 100%; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-title-group > .welcomeHeaderVersionDisplay { display: block !important; flex: 0 1 auto; width: auto; max-width: 100%; margin: 0; font-size: 0.68em; font-weight: 400; line-height: 1.2; opacity: 0.62; white-space: normal; overflow-wrap: anywhere; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-title { display: inline; font-size: calc(var(--mainFontSize) * 1.3); font-weight: 600; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeaderLogo, #chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeaderVersionDisplay { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .recentChatsTitle { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeaderTitle { display: flex; align-items: center; justify-content: space-between; flex-wrap: nowrap; gap: 8px; width: 100%; min-width: 0; box-sizing: border-box; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .welcomeHeaderTitle > .mes_button { flex: 0 0 auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " ." + GRID_CLASS + ", #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-detail, #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-files, #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-pagination { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .welcomeRecent > .recentChatList:not(." + GRID_CLASS + ") { display: flex !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-summary, #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-back, #chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .freesia-gallery-title-group { display: none !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .welcomeHeaderLogo { display: block !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .welcomeHeaderVersionDisplay { display: block !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + "." + NATIVE_CLASS + " .recentChatsTitle { display: block !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-gallery .freesia-gallery-detail, #chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-gallery .freesia-gallery-files { display: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-detail ." + GRID_CLASS + ", #chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-files ." + GRID_CLASS + " { display: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-detail .freesia-gallery-files, #chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-files .freesia-gallery-detail { display: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-detail .freesia-gallery-detail, #chat .welcomePanel." + ACTIVE_CLASS + ".freesia-gallery-page-files .freesia-gallery-files { display: block; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-hero { display: grid; grid-template-columns: var(--freesia-gallery-detail-columns, minmax(180px, 262px) minmax(0, 1fr)); gap: var(--freesia-gallery-detail-gap, 24px); align-items: stretch; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-avatar { display: block; align-self: start; grid-column: 1; grid-row: 1; width: 100% !important; height: auto !important; aspect-ratio: 2 / 3 !important; min-width: 0 !important; min-height: 0 !important; max-width: none !important; max-height: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; outline: 0 !important; box-sizing: border-box !important; overflow: hidden; position: relative; border-radius: var(--freesia-gallery-avatar-radius, 12px) !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-avatar > img { display: block; position: absolute; inset: 0; width: 100% !important; height: 100% !important; min-width: 0 !important; max-width: none !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; object-fit: cover !important; border-radius: inherit !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-main { display: flex; flex-direction: column; align-self: stretch; width: 100%; height: auto; min-width: 0; min-height: 0; gap: var(--freesia-gallery-detail-main-gap, 8px); box-sizing: border-box; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description-wrap { position: relative; display: flex; flex: 1 1 0; width: 100%; min-width: 0; min-height: 0; overflow: hidden; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description { display: block; flex: 1 1 auto; width: 100%; min-width: 0; min-height: 0 !important; height: 100% !important; max-height: none !important; margin: var(--freesia-gallery-description-margin, initial); padding: var(--freesia-gallery-description-padding, initial); padding-inline-end: 34px; box-sizing: border-box; font-size: var(--freesia-gallery-description-size, inherit); line-height: var(--freesia-gallery-description-line, normal); overflow: auto; resize: none; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description-edit { position: absolute; top: 5px; right: 6px; z-index: 2; display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; min-width: 22px; min-height: 22px; margin: 0; padding: 2px; border: 0; border-radius: 4px; background: transparent; box-shadow: none; color: inherit; opacity: 0.72; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description-edit:hover { opacity: 1; color: var(--SmartThemeQuoteColor, currentColor); }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-meta { display: flex; flex: 0 0 auto; align-items: center; flex-wrap: wrap; gap: 6px 10px; width: 100%; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-meta-status { display: inline-flex; flex: 0 1 auto; align-items: center; min-width: 0; color: inherit; font-size: 0.82em; line-height: 1.3; opacity: 0.78; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-favorite { flex: 0 0 auto; font-size: 0.62em; line-height: 1; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-attribution { overflow-wrap: anywhere; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-greetings-button { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; margin-inline-start: auto; font-size: 1em; white-space: nowrap; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-greetings-button:disabled { opacity: 0.5; cursor: not-allowed; }",
        "dialog.popup.freesia-gallery-greetings-popup { width: min(820px, calc(100vw - 28px)); min-width: 0; max-width: calc(100vw - 28px); max-height: min(88vh, 820px); max-height: min(88dvh, 820px); text-align: start; }",
        "dialog.popup.freesia-gallery-greetings-popup .popup-body { display: flex; flex-direction: column; min-height: 0; max-height: min(88vh, 820px); max-height: min(88dvh, 820px); }",
        "dialog.popup.freesia-gallery-greetings-popup .popup-content { display: flex; flex: 1 1 auto; flex-direction: column; gap: 12px; min-height: 0; max-height: min(84vh, 780px); max-height: min(84dvh, 780px); padding: 0 10px 10px; overflow: hidden; text-align: start; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; }",
        "dialog.popup.freesia-gallery-greetings-popup .popup-header { flex: 1 1 auto; min-width: 0; margin: 0; text-align: start; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-count { flex: 0 0 auto; font-size: 1em; line-height: 1.3; opacity: 0.72; white-space: nowrap; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-list { display: flex; flex: 1 1 auto; flex-direction: column; gap: 12px; min-height: 0; max-height: min(76vh, 700px); max-height: min(76dvh, 700px); overflow-y: auto; overscroll-behavior: contain; padding: 2px 4px 10px; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-footer { flex: 0 0 auto; justify-content: center; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-item { display: flex; flex: 0 0 auto; flex-direction: column; gap: 6px; min-width: 0; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-item-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-label { flex: 1 1 auto; min-width: 0; font-size: 1em; font-weight: 600; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-jump { flex: 0 0 auto; font-size: 1em; white-space: nowrap; }",
        "dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-preview { display: block; width: 100%; height: 9em; min-height: 9em; max-height: 12em; margin: 0; padding: 8px 10px; box-sizing: border-box; resize: none; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; font-size: 0.9em; line-height: 1.5; user-select: text; }",
        "@media screen and (max-width: 600px) { dialog.popup.freesia-gallery-greetings-popup { width: calc(100vw - 20px); min-width: 0; max-width: calc(100vw - 20px); max-height: 88vh; max-height: 88dvh; } dialog.popup.freesia-gallery-greetings-popup .popup-content { max-height: 86vh; max-height: 86dvh; padding-inline: 6px; } dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-list { max-height: 74vh; max-height: 74dvh; gap: 10px; } dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-preview { height: 8em; min-height: 8em; max-height: 10em; padding: 8px 10px; } dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greeting-jump, dialog.popup.freesia-gallery-greetings-popup .freesia-gallery-greetings-cancel { font-size: 1em; } }",
        "@media screen and (max-width: 820px) { #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-meta { gap: 4px 8px; } #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-greetings-button { font-size: 1em; } }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; text-align: left !important; flex-wrap: var(--freesia-gallery-detail-heading-wrap, wrap); gap: var(--freesia-gallery-detail-heading-gap, 8px 12px); width: 100%; min-width: 0; min-height: 0; overflow: var(--freesia-gallery-detail-heading-overflow, visible); }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-character-name { display: block; flex: 1 1 auto; min-width: 0; overflow: hidden; color: inherit; text-overflow: ellipsis; white-space: nowrap; cursor: default; }",

        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-lorebook:hover, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-chat-count:hover { color: var(--SmartThemeQuoteColor, currentColor); text-decoration: underline; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-card .chatNameContainer { display: flex; align-items: center; gap: 8px; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-card .chatName { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-session-card .chatName { text-align: left !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-file-session-card .chatName { text-align: left !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-card .chatDate { flex: 0 0 auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 3px; margin-inline-start: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-name { display: flex; flex: var(--freesia-gallery-detail-name-flex, 0 1 auto); align-items: center; gap: 6px; min-width: 0; max-width: var(--freesia-gallery-detail-name-max, 100%); margin: 0; font-size: var(--freesia-gallery-detail-name-size, 1.5em); font-weight: 500; line-height: var(--freesia-gallery-detail-name-line, normal); white-space: var(--freesia-gallery-detail-name-white-space, normal); overflow: var(--freesia-gallery-detail-name-overflow, visible); text-overflow: var(--freesia-gallery-detail-name-text-overflow, clip); overflow-wrap: var(--freesia-gallery-detail-name-wrap, anywhere); text-align: left !important; margin-inline-end: auto; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-lorebook { flex: var(--freesia-gallery-lorebook-flex, 0 1 auto); min-width: 0; margin-inline-start: auto; color: inherit; font-size: 0.9em; opacity: 0.76; text-decoration: none; cursor: pointer; white-space: var(--freesia-gallery-lorebook-white-space, normal); overflow: var(--freesia-gallery-lorebook-overflow, visible); text-overflow: var(--freesia-gallery-lorebook-text-overflow, clip); overflow-wrap: anywhere; text-align: right !important; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-chat-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: var(--freesia-gallery-detail-chat-margin, 12px 0 10px); }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-chat-count { display: inline-flex; align-items: center; color: inherit; font-size: 1.05em; font-weight: 500; text-decoration: none; cursor: pointer; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-files-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; margin-bottom: 8px; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-file-search { flex: 1 1 12em; min-width: 0; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-empty { padding: 24px 12px; text-align: center; opacity: 0.7; }",
        "#chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-identity:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-heading:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-date-row .chatDate:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatMessageContainer:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-card-overlay > .chatStats:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-session-card:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-file-row:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-description-edit:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-lorebook:focus-visible, #chat .welcomePanel." + ACTIVE_CLASS + " .freesia-gallery-detail-chat-count:focus-visible { outline: 2px solid var(--SmartThemeQuoteColor, currentColor); outline-offset: 3px; }",
        "@media screen and (min-width: 821px) { #chat .welcomePanel." + ACTIVE_CLASS + " { --freesia-gallery-header-wrap: nowrap; --freesia-gallery-header-gap: 8px; --freesia-gallery-summary-gap: 2px; } }",
        "@media screen and (max-width: 820px) { #chat .welcomePanel." + ACTIVE_CLASS + " { --freesia-gallery-detail-columns: 104px minmax(0, 1fr); --freesia-gallery-detail-gap: 8px; --freesia-gallery-detail-main-gap: 5px; --freesia-gallery-detail-heading-wrap: nowrap; --freesia-gallery-detail-heading-gap: 4px; --freesia-gallery-detail-heading-overflow: hidden; --freesia-gallery-detail-name-flex: 0 1 auto; --freesia-gallery-detail-name-max: 100%; --freesia-gallery-detail-name-size: 1.05em; --freesia-gallery-detail-name-line: 1.2; --freesia-gallery-detail-name-white-space: nowrap; --freesia-gallery-detail-name-overflow: hidden; --freesia-gallery-detail-name-text-overflow: ellipsis; --freesia-gallery-detail-name-wrap: normal; --freesia-gallery-lorebook-white-space: nowrap; --freesia-gallery-lorebook-overflow: hidden; --freesia-gallery-lorebook-text-overflow: ellipsis; --freesia-gallery-description-margin: 0; --freesia-gallery-description-padding: 6px 8px; --freesia-gallery-description-size: 0.86em; --freesia-gallery-description-line: 1.3; --freesia-gallery-detail-chat-margin: 10px 0 10px;  } }",
        "dialog.popup.freesia-gallery-description-editor-popup .popup-body { display: flex; flex: 1 1 auto; flex-direction: column; min-height: 0; height: 100%; }",
        "dialog.popup.freesia-gallery-description-editor-popup .popup-content { flex: 0 0 auto; flex-grow: 0; min-height: 0; }",
        "dialog.popup.freesia-gallery-description-editor-popup textarea.popup-input { flex: 1 1 auto; min-height: 0; height: auto; max-height: none; }",
        "dialog.popup.freesia-gallery-description-editor-popup .popup-controls { flex: 0 0 auto; }",
    ].join('\n');

    function createElement(tagName, className, text) {
        const element = document.createElement(tagName);
        if (className) element.className = className;
        if (text !== undefined && text !== null) element.textContent = String(text);
        return element;
    }

    function getContext() {
        try {
            return window.SillyTavern && typeof window.SillyTavern.getContext === 'function'
                ? window.SillyTavern.getContext()
                : null;
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read SillyTavern context.', error);
            return null;
        }
    }

    function readSettings(context) {
        const defaults = { maxDisplayed: DEFAULT_MAX_DISPLAYED, collapsedDisplayed: DEFAULT_COLLAPSED_DISPLAYED };
        try {
            const raw = context && context.accountStorage && context.accountStorage.getItem('recentChatsSettings');
            if (!raw) return defaults;
            const parsed = JSON.parse(raw);
            const maxDisplayed = Math.min(1000, Math.max(1, parseInt(parsed.maxDisplayed, 10) || defaults.maxDisplayed));
            const collapsedDisplayed = Math.min(maxDisplayed, Math.max(1, parseInt(parsed.collapsedDisplayed, 10) || defaults.collapsedDisplayed));
            return { maxDisplayed, collapsedDisplayed };
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read native recent chat settings.', error);
            return defaults;
        }
    }

    function readGallerySettings(context) {
        const defaults = { columns: DEFAULT_GALLERY_COLUMNS, rows: DEFAULT_GALLERY_ROWS, displayMode: DEFAULT_DISPLAY_MODE };
        try {
            const raw = context && context.accountStorage && context.accountStorage.getItem(GALLERY_SETTINGS_KEY);
            if (!raw) return defaults;
            const parsed = JSON.parse(raw);
            const columnsValue = parseInt(parsed.columns, 10);
            const rowsValue = parseInt(parsed.rows, 10);
            return {
                columns: [2, 3, 4].includes(columnsValue) ? columnsValue : defaults.columns,
                rows: Math.min(MAX_GALLERY_ROWS, Math.max(1, Number.isFinite(rowsValue) ? rowsValue : defaults.rows)),
                displayMode: parsed.displayMode === 'all' ? 'all' : DEFAULT_DISPLAY_MODE,
            };
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read gallery layout settings.', error);
            return defaults;
        }
    }

    function saveGallerySettings() {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.setItem !== 'function') return false;
        try {
            storage.setItem(GALLERY_SETTINGS_KEY, JSON.stringify(state.layoutSettings));
            return true;
        } catch (error) {
            console.warn('[Freesia Gallery] Could not save gallery layout settings.', error);
            return false;
        }
    }

    function isNarrowGalleryViewport() {
        if (typeof window.matchMedia === 'function') return window.matchMedia('(max-width: 480px)').matches;
        return Number(window.innerWidth || 0) <= 480;
    }

    function getEffectiveGalleryColumns() {
        return isNarrowGalleryViewport() ? Math.min(2, state.layoutSettings.columns) : state.layoutSettings.columns;
    }

    function syncResponsiveLayoutControls() {
        const narrow = isNarrowGalleryViewport();
        if (state.columnsSelect) {
            [3, 4].forEach(value => {
                const option = state.columnsSelect.querySelector('option[value="' + value + '"]');
                if (!option) return;
                option.disabled = narrow;
                option.textContent = narrow ? value + ' 列（桌面）' : value + ' 列';
            });
        }
        if (state.displayModeSelect) state.displayModeSelect.value = state.layoutSettings.displayMode;
        if (state.grid) state.grid.style.setProperty('--freesia-gallery-columns', String(getEffectiveGalleryColumns()));
    }

    function getGalleryPageSize() {
        return getEffectiveGalleryColumns() * state.layoutSettings.rows;
    }

    function getPinnedCharacterState() {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.getItem !== 'function') return {};
        try {
            const raw = storage.getItem('freesiaGalleryPinnedCharacters');
            if (!raw) return {};
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read pinned character state.', error);
            return {};
        }
    }

    function savePinnedCharacterState(value) {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.setItem !== 'function') {
            reportError('当前环境无法保存角色置顶状态。');
            return false;
        }
        try {
            storage.setItem('freesiaGalleryPinnedCharacters', JSON.stringify(value));
            return true;
        } catch (error) {
            reportError('保存角色置顶状态失败。', error);
            return false;
        }
    }

    function isCharacterPinned(avatar) {
        return Object.prototype.hasOwnProperty.call(getPinnedCharacterState(), String(avatar || ''));
    }

    function toggleCharacterPin(avatar) {
        const pinned = getPinnedCharacterState();
        const key = String(avatar || '');
        if (!key) return;
        if (Object.prototype.hasOwnProperty.call(pinned, key)) delete pinned[key];
        else pinned[key] = Date.now();
        if (!savePinnedCharacterState(pinned)) return;
        renderGallery(state.galleryGroups, state.source, state.lastError);
    }

    function orderPinnedCharacters(groups) {
        const pinned = getPinnedCharacterState();
        const showAllCharacters = state.layoutSettings.displayMode === 'all';
        return (Array.isArray(groups) ? groups : [])
            .map((group, index) => ({
                group: group,
                hasChats: Array.isArray(group.chats) && group.chats.length > 0,
                index: state.galleryBaseOrder.has(String(group.avatar || ''))
                    ? state.galleryBaseOrder.get(String(group.avatar || ''))
                    : index,
                pinnedAt: Number(pinned[String(group.avatar || '')] || 0),
            }))
            .sort((a, b) => {
                if (showAllCharacters && a.hasChats !== b.hasChats) return a.hasChats ? -1 : 1;
                if (!!a.pinnedAt !== !!b.pinnedAt) return a.pinnedAt ? -1 : 1;
                if (a.pinnedAt && b.pinnedAt && a.pinnedAt !== b.pinnedAt) return b.pinnedAt - a.pinnedAt;
                return a.index - b.index;
            })
            .map(item => item.group);
    }

    function createCharacterPinButton(group) {
        const pinned = isCharacterPinned(group.avatar);
        const button = createElement('button', 'menu_button menu_button_icon freesia-gallery-character-pin');
        button.type = 'button';
        button.title = pinned ? '取消置顶角色' : '置顶角色';
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', pinned ? 'true' : 'false');
        button.classList.toggle('active', pinned);
        button.append(createElement('i', 'fa-solid fa-thumbtack fa-fw'));
        button.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            toggleCharacterPin(group.avatar);
        });
        return button;
    }

    function getPinnedChats(context) {
        try {
            const value = context && context.accountStorage && context.accountStorage.getItem('pinnedChats');
            if (!value) return [];
            const parsed = typeof value === 'string' ? JSON.parse(value) : value;
            return parsed && typeof parsed === 'object' ? Object.values(parsed) : [];
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read native pinned chat state.', error);
            return [];
        }
    }

    function parseTimestamp(value) {
        if (typeof value === 'number' && Number.isFinite(value)) {
            return value > 0 && value < 1000000000000 ? value * 1000 : value;
        }
        const result = Date.parse(String(value || ''));
        return Number.isFinite(result) ? result : 0;
    }

    function formatDate(value) {
        const timestamp = parseTimestamp(value);
        if (!timestamp) return '日期未知';
        return new Date(timestamp).toLocaleDateString();
    }

    function formatLongDate(value) {
        const timestamp = parseTimestamp(value);
        if (!timestamp) return '';
        return new Date(timestamp).toLocaleString();
    }

    function chatNameOf(raw) {
        const source = raw && (raw.chat_name || raw.file_id || raw.file_name);
        return String(source || '').replace(/\.jsonl$/i, '');
    }

    function isPinned(raw, pinnedChats) {
        return pinnedChats.some(function (item) {
            if (!item) return false;
            const itemName = String(item.file_name || '').replace(/\.jsonl$/i, '');
            return String(item.avatar || '') === String(raw.avatar || '')
                && String(item.group || '') === String(raw.group || '')
                && itemName === chatNameOf(raw);
        }) || !!raw.pinned;
    }

    function normaliseRecentChat(raw, context, pinnedChats) {
        const avatar = String(raw.avatar || '');
        const chatName = chatNameOf(raw);
        const character = context && Array.isArray(context.characters)
            ? context.characters.find(item => item && item.avatar === avatar)
            : null;
        const fileName = String(raw.file_name || (chatName + '.jsonl'));
        return {
            avatar: avatar,
            chatName: chatName,
            fileName: fileName,
            characterName: String(raw.char_name || (character && character.name) || avatar.replace(/\.png$/i, '') || '未命名角色'),
            thumbnail: String(raw.char_thumbnail || ''),
            preview: String(raw.mes || raw.preview_message || ''),
            timestamp: parseTimestamp(raw.last_mes),
            dateShort: String(raw.date_short || formatDate(raw.last_mes)),
            dateLong: String(raw.date_long || formatLongDate(raw.last_mes)),
            messageCount: raw.chat_items == null ? '' : String(raw.chat_items),
            fileSize: String(raw.file_size || ''),
            pinned: isPinned(raw, pinnedChats),
        };
    }

    function findNativeEntry(chat) {
        if (!state.nativeList || !chat) return null;
        const rows = state.nativeList.querySelectorAll('.recentChat');
        for (const row of rows) {
            const file = row.getAttribute('data-file') || '';
            const avatar = row.getAttribute('data-avatar') || '';
            if (file === chat.chatName && avatar === chat.avatar) return row;
        }
        return null;
    }

    function groupCharacterChats(records, context, pinnedChats) {
        const recentByAvatar = new Map();
        (Array.isArray(records) ? records : []).forEach(function (raw) {
            if (!raw || !raw.avatar || raw.group) return;
            const chat = normaliseRecentChat(raw, context, pinnedChats);
            if (!chat.chatName) return;
            if (!recentByAvatar.has(chat.avatar)) recentByAvatar.set(chat.avatar, []);
            recentByAvatar.get(chat.avatar).push(chat);
        });

        const characters = context && Array.isArray(context.characters) ? context.characters : [];
        const result = [];
        const included = new Set();

        characters.forEach(function (character) {
            if (!character || !character.avatar || character.avatar === 'none') return;
            const avatar = String(character.avatar);
            const chats = recentByAvatar.get(avatar) || [];
            chats.sort((a, b) => b.timestamp - a.timestamp);
            result.push({
                avatar: avatar,
                name: String(character.name || chats[0]?.characterName || avatar.replace(/\.png$/i, '')),
                thumbnail: chats.find(chat => chat.thumbnail)?.thumbnail || '',
                chats: chats,
                latestChat: chats[0] || null,
                lastActive: chats.reduce((latest, chat) => Math.max(latest, chat.timestamp), 0),
                pinned: chats.some(chat => chat.pinned),
                totalCount: null,
            });
            included.add(avatar);
        });

        // If context.characters is unavailable or incomplete, retain characters
        // represented by the native recent-chat API rather than dropping them.
        recentByAvatar.forEach(function (chats, avatar) {
            if (included.has(avatar)) return;
            chats.sort((a, b) => b.timestamp - a.timestamp);
            result.push({
                avatar: avatar,
                name: chats[0]?.characterName || avatar.replace(/\.png$/i, ''),
                thumbnail: chats.find(chat => chat.thumbnail)?.thumbnail || '',
                chats: chats,
                latestChat: chats[0] || null,
                lastActive: chats.reduce((latest, chat) => Math.max(latest, chat.timestamp), 0),
                pinned: chats.some(chat => chat.pinned),
                totalCount: null,
            });
        });

        const showAllCharacters = state.layoutSettings.displayMode === 'all';
        const visibleResult = showAllCharacters ? result : result.filter(group => group.chats.length > 0);
        visibleResult.sort(function (a, b) {
            const aHasChats = a.chats.length > 0;
            const bHasChats = b.chats.length > 0;
            if (showAllCharacters && aHasChats !== bHasChats) return aHasChats ? -1 : 1;
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            if (a.lastActive !== b.lastActive) return b.lastActive - a.lastActive;
            return a.name.localeCompare(b.name);
        });
        visibleResult.forEach((group, index) => {
            group.hidden = index >= state.settings.collapsedDisplayed;
        });
        return visibleResult;
    }

    function groupFallbackChats() {
        if (!state.nativeList) return [];
        const records = [];
        state.nativeList.querySelectorAll('.recentChat[data-avatar]').forEach(function (row) {
            const avatar = row.getAttribute('data-avatar') || '';
            if (!avatar || row.getAttribute('data-group')) return;
            const file = row.getAttribute('data-file') || '';
            if (!file) return;
            const date = row.querySelector('.chatDate');
            const message = row.querySelector('.chatMessage');
            records.push({
                avatar: avatar,
                file_name: file + '.jsonl',
                char_name: (row.querySelector('.characterName') || {}).textContent || avatar,
                mes: message ? message.textContent : '',
                last_mes: date && (date.getAttribute('title') || date.textContent),
                chat_items: (row.querySelector('.counterBlock small') || {}).textContent || '',
                file_size: (row.querySelector('.fileSize') || {}).textContent || '',
                pinned: !!row.querySelector('.pinChat.active, .recentChatPinned'),
            });
        });
        return groupCharacterChats(records, getContext(), []);
    }

    function createAvatar(avatarKey, thumbnail, name, nativeRow) {
        const nativeImage = nativeRow && nativeRow.querySelector('.avatar img');
        const avatar = createElement('div', 'freesia-gallery-avatar-frame');
        avatar.title = name;
        avatar.setAttribute('aria-hidden', 'true');

        const image = nativeImage ? nativeImage.cloneNode(false) : createElement('img');
        ['id', 'class', 'style', 'width', 'height', 'border'].forEach(attribute => image.removeAttribute(attribute));
        image.alt = name;
        image.loading = 'lazy';
        image.decoding = 'async';

        if (!image.getAttribute('src') && !image.getAttribute('srcset')) {
            const context = getContext();
            image.src = thumbnail || (avatarKey === 'none' ? 'img/ai4.png' : (context && typeof context.getThumbnailUrl === 'function'
                ? context.getThumbnailUrl('avatar', avatarKey)
                : ''));
        }

        avatar.append(image);
        return avatar;
    }

    function createNativeActions(chat) {
        const nativeRow = findNativeEntry(chat);
        const nativeActions = nativeRow && nativeRow.querySelector('.chatActions');
        const actions = createElement('div', 'chatActions');
        if (nativeActions) {
            Array.from(nativeActions.querySelectorAll('button')).filter(button => !button.classList.contains('pinChat')).forEach(function (nativeButton) {
                const clone = nativeButton.cloneNode(true);
                clone.addEventListener('click', function (event) {
                    event.preventDefault();
                    event.stopPropagation();
                    nativeButton.click();
                    scheduleRefresh(300);
                });
                actions.append(clone);
            });
            return actions;
        }

        [
            { className: 'renameChat', icon: 'fa-solid fa-pen-to-square fa-fw', title: '重命名聊天' },
            { className: 'deleteChat', icon: 'fa-solid fa-trash fa-fw', title: '删除聊天' },
        ].forEach(function (item) {
            const button = createElement('button', 'menu_button menu_button_icon ' + item.className);
            button.type = 'button';
            button.title = item.title;
            button.append(createElement('i', item.icon));
            button.disabled = true;
            actions.append(button);
        });
        return actions;
    }

    function openCharacterChat(avatar, chatName) {
        const context = getContext();
        if (!context || !Array.isArray(context.characters)) return Promise.reject(new Error('当前酒馆上下文不可用。'));
        const characterIndex = context.characters.findIndex(character => character && character.avatar === avatar);
        if (characterIndex < 0) return Promise.reject(new Error('找不到对应角色。'));

        const nativeRow = findNativeEntry({ avatar: avatar, chatName: chatName });
        if (nativeRow) {
            nativeRow.click();
            return Promise.resolve(true);
        }

        return Promise.resolve(context.selectCharacterById(characterIndex))
            .then(() => {
                if (typeof context.openCharacterChat !== 'function') throw new Error('当前酒馆未提供打开聊天的方法。');
                return context.openCharacterChat(chatName);
            })
            .then(() => true);
    }

    function reportError(message, error) {
        console.error('[Freesia Gallery]', message, error || '');
        if (window.toastr && typeof window.toastr.error === 'function') window.toastr.error(message);
    }

    function activateSurface(element, callback) {
        element.setAttribute('role', 'button');
        element.setAttribute('tabindex', '0');
        element.addEventListener('click', callback);
        element.addEventListener('keydown', function (event) {
            if (event.target !== element && event.target.closest && event.target.closest('button, a, input, select, textarea, [contenteditable="true"]')) {
                return;
            }
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                callback(event);
            }
        });
    }

    function createNavigationLink(className, text, ariaLabel, callback) {
        const link = createElement('a', className, text);
        link.href = '#';
        link.title = ariaLabel || String(text || '');
        if (ariaLabel) link.setAttribute('aria-label', ariaLabel);
        link.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            if (typeof callback !== 'function') return;
            try {
                const result = callback(event);
                if (result && typeof result.catch === 'function') {
                    result.catch(error => reportError('页面跳转失败。', error));
                }
            } catch (error) {
                reportError('页面跳转失败。', error);
            }
        });
        return link;
    }

    function createGalleryCard(group) {
        const latest = group.latestChat;
        const nativeRow = latest && findNativeEntry(latest);
        const card = createElement('article', 'freesia-gallery-card');
        card.dataset.avatar = group.avatar;
        card.dataset.galleryAvatar = group.avatar;

        const identity = createElement('div', 'freesia-gallery-card-identity');
        identity.append(createAvatar(group.avatar, group.thumbnail, group.name, nativeRow));
        activateSurface(identity, function () { void openDetail(group.avatar); });

        const overlay = createElement('div', 'freesia-gallery-card-overlay');

        const heading = createElement('div', 'chatNameContainer freesia-gallery-card-heading');
        const name = createElement('div', 'chatName');
        name.append(createElement('strong', 'characterName', group.name));
        const count = createElement('span', 'freesia-gallery-chat-count', (group.totalCount ?? group.chats.length) + ' 个聊天');
        heading.append(name, count);
        activateSurface(heading, function () { void openDetail(group.avatar); });

        const dateRow = createElement('div', 'chatNameContainer freesia-gallery-card-date-row');
        const date = createElement('small', 'chatDate', latest ? latest.dateShort : '—');
        date.title = latest ? latest.dateLong : '';
        dateRow.append(date);

        const characterPin = createCharacterPinButton(group);
        const actions = latest ? createNativeActions(latest) : createElement('div', 'chatActions');
        actions.classList.add('freesia-gallery-chat-actions');
        actions.prepend(characterPin);
        dateRow.append(actions);

        const openLatestChat = function () {
            if (!latest) return;
            openCharacterChat(group.avatar, latest.chatName).catch(error => reportError('打开最近聊天失败。', error));
        };
        if (latest) activateSurface(date, openLatestChat);

        const messageContainer = createElement('div', 'chatMessageContainer');
        const preview = createElement('div', 'chatMessage', latest ? latest.preview : '暂无最近聊天记录');
        preview.title = latest ? latest.preview : '';
        messageContainer.append(preview);
        if (latest) activateSurface(messageContainer, openLatestChat);

        const stats = createElement('div', 'chatStats');
        if (latest && latest.messageCount) {
            const counter = createElement('div', 'counterBlock');
            counter.append(createElement('i', 'fa-solid fa-comment fa-xs'));
            counter.append(createElement('small', '', latest.messageCount));
            stats.append(counter);
        }
        if (latest && latest.fileSize) stats.append(createElement('small', 'fileSize', latest.fileSize));
        if (latest && (latest.messageCount || latest.fileSize)) activateSurface(stats, openLatestChat);

        overlay.append(heading, dateRow, messageContainer, stats);
        card.append(identity, overlay);
        return card;
    }

    async function fetchChatCount(avatar) {
        if (state.countCache.has(avatar)) return state.countCache.get(avatar);
        if (state.countRequests.has(avatar)) return state.countRequests.get(avatar);
        const context = getContext();
        if (!context || typeof context.getRequestHeaders !== 'function') return null;

        const request = window.fetch(API_CHARACTER_CHATS, {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify({ avatar_url: avatar, simple: true }),
            cache: 'no-cache',
        }).then(async response => {
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            if (!Array.isArray(data)) throw new Error('聊天文件列表格式不正确。');
            state.countCache.set(avatar, data.length);
            return data.length;
        }).catch(error => {
            console.warn('[Freesia Gallery] Could not read total chat count for', avatar, error);
            return null;
        }).finally(() => state.countRequests.delete(avatar));

        state.countRequests.set(avatar, request);
        return request;
    }

    async function updateCardCount(card) {
        if (!card || !card.isConnected || card.dataset.countRequested === 'true') return;
        card.dataset.countRequested = 'true';
        const avatar = card.dataset.galleryAvatar;
        const count = await fetchChatCount(avatar);
        if (count === null || !card.isConnected) return;
        const label = card.querySelector('.freesia-gallery-chat-count');
        if (label) label.textContent = count + ' 个聊天';
    }

    function observeCardCounts() {
        if (state.countObserver) state.countObserver.disconnect();
        state.countObserver = null;
        if (!state.grid) return;

        const cards = Array.from(state.grid.querySelectorAll('.freesia-gallery-card:not(.freesia-gallery-collapsed)'));
        if (typeof window.IntersectionObserver === 'function') {
            state.countObserver = new window.IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    state.countObserver.unobserve(entry.target);
                    void updateCardCount(entry.target);
                });
            }, { root: document.getElementById('chat'), rootMargin: '120px' });
            cards.forEach(card => state.countObserver.observe(card));
        } else {
            cards.slice(0, 12).forEach(card => { void updateCardCount(card); });
        }
    }

    function renderPagination(total) {
        if (!state.paginationRoot) return;
        const pageSize = getGalleryPageSize();
        const pageCount = Math.max(1, Math.ceil(total / pageSize));
        state.galleryPage = Math.min(Math.max(0, state.galleryPage), pageCount - 1);
        state.paginationRoot.replaceChildren();
        state.paginationRoot.hidden = state.page !== 'gallery' || pageCount <= 1;

        if (pageCount <= 1) return;
        const previous = createElement('button', 'menu_button menu_button_icon');
        previous.type = 'button';
        previous.textContent = '‹ 上一页';
        previous.disabled = state.galleryPage <= 0;
        previous.addEventListener('click', function () {
            if (state.galleryPage <= 0) return;
            state.galleryPage -= 1;
            renderGallery(state.galleryGroups, state.source, state.lastError);
        });

        const pageLabel = createElement('small', '', '第 ' + (state.galleryPage + 1) + ' / ' + pageCount + ' 页');
        const next = createElement('button', 'menu_button menu_button_icon');
        next.type = 'button';
        next.textContent = '下一页 ›';
        next.disabled = state.galleryPage >= pageCount - 1;
        next.addEventListener('click', function () {
            if (state.galleryPage >= pageCount - 1) return;
            state.galleryPage += 1;
            renderGallery(state.galleryGroups, state.source, state.lastError);
        });
        state.paginationRoot.append(previous, pageLabel, next);
    }

    function renderGallery(groups, source, error) {
        if (!state.grid || !state.panel) return;
        state.source = source;
        state.lastError = error || null;
        state.galleryGroups = orderPinnedCharacters(groups);

        const pageSize = getGalleryPageSize();
        const pageCount = Math.max(1, Math.ceil(state.galleryGroups.length / pageSize));
        state.galleryPage = Math.min(Math.max(0, state.galleryPage), pageCount - 1);
        syncResponsiveLayoutControls();

        const start = state.galleryPage * pageSize;
        const visibleGroups = state.galleryGroups.slice(start, start + pageSize);
        const fragment = document.createDocumentFragment();
        visibleGroups.forEach(function (group, index) {
            const card = createGalleryCard(group);
            card.dataset.galleryIndex = String(start + index);
            fragment.append(card);
        });

        if (!state.galleryGroups.length) {
            fragment.append(createElement('div', 'freesia-gallery-empty', source === 'api'
                ? '还没有可展示的角色。'
                : '无法从原生角色列表中读取角色。'));
        }

        state.grid.replaceChildren(fragment);
        renderPagination(state.galleryGroups.length);

        if (state.summary) {
            state.summary.textContent = state.galleryGroups.length + ' 位角色'
                + (pageCount > 1 ? ' · 第 ' + (state.galleryPage + 1) + ' / ' + pageCount + ' 页' : '');
            state.summary.title = state.layoutSettings.displayMode === 'all'
                ? '显示全部角色；有聊天记录的角色按最近聊天时间优先排列，未聊过的角色排在后面。每页显示 ' + pageSize + ' 位角色。'
                : '只显示有聊天记录的角色，按最近聊天时间排序。每页显示 ' + pageSize + ' 位角色。';
        }
        observeCardCounts();
    }

    async function fetchRecentChats(context, signal) {
        if (!context || typeof context.getRequestHeaders !== 'function') throw new Error('当前环境未提供酒馆请求上下文。');
        const response = await window.fetch(API_RECENT, {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify({ max: MAX_GALLERY_RECENT_CHATS, pinned: getPinnedChats(context) }),
            cache: 'no-cache',
            signal: signal,
        });
        if (!response.ok) throw new Error('读取最近聊天失败（HTTP ' + response.status + '）。');
        const records = await response.json();
        if (!Array.isArray(records)) throw new Error('最近聊天接口返回的数据格式不正确。');
        return records;
    }

    async function refresh() {
        if (!state.panel || !state.grid) {
            syncPanel();
            if (!state.panel || !state.grid) return false;
        }
        if (state.panel.classList.contains(NATIVE_CLASS) || state.page !== 'gallery') return false;

        const generation = ++state.generation;
        if (state.requestController) {
            try { state.requestController.abort(); } catch (error) { /* ignore */ }
        }
        state.requestController = window.AbortController ? new window.AbortController() : null;

        const context = getContext();
        state.settings = readSettings(context);
        state.countCache.clear();
        try {
            const records = await fetchRecentChats(context, state.requestController ? state.requestController.signal : undefined);
            if (generation !== state.generation || !state.panel) return false;
            const groups = groupCharacterChats(records, context, getPinnedChats(context));
            state.galleryBaseOrder = new Map(groups.map((group, index) => [String(group.avatar || ''), index]));
            renderGallery(groups, 'api');
            return true;
        } catch (error) {
            if (error && error.name === 'AbortError') return false;
            console.warn('[Freesia Gallery] Recent chat API failed; using native DOM fallback.', error);
            if (generation !== state.generation || !state.panel) return false;
            const groups = groupFallbackChats();
            state.galleryBaseOrder = new Map(groups.map((group, index) => [String(group.avatar || ''), index]));
            renderGallery(groups, 'fallback', error);
            return groups.length > 0;
        }
    }

    function setHeader(title, backLabel, backAction) {
        if (state.title) state.title.textContent = title;
        if (state.backButton) {
            state.backButton.hidden = !backAction;
            state.backButton.title = backLabel || '';
            state.backButton.setAttribute('aria-label', backLabel || '返回');
            state.backButton.onclick = backAction || null;
        }
        if (state.viewToggle) state.viewToggle.hidden = state.page !== 'gallery';
        if (state.panel) {
            PAGE_CLASSES.forEach(name => state.panel.classList.remove(name));
            state.panel.classList.add('freesia-gallery-page-' + state.page);
        }
        if (state.paginationRoot) state.paginationRoot.hidden = state.page !== 'gallery';
    }

    function setPage(page) {
        state.page = page;
        if (page === 'gallery') {
            setHeader('记录预览', '返回记录预览', null);
            if (state.summary) state.summary.hidden = false;
            renderPagination(state.galleryGroups.length);
        } else if (page === 'detail') {
            setHeader('记录详情', '返回记录预览', () => setPage('gallery'));
            if (state.summary) state.summary.hidden = true;
        } else {
            setHeader('聊天文件', '返回记录详情', () => setPage('detail'));
            if (state.summary) state.summary.hidden = true;
        }
    }

    function toggleView() {
        if (!state.panel || state.page !== 'gallery') return false;
        state.panel.classList.toggle(NATIVE_CLASS);
        const nativeMode = state.panel.classList.contains(NATIVE_CLASS);
        if (state.title) state.title.textContent = '记录预览';
        if (state.viewToggle) {
            const label = nativeMode ? '切换到记录预览' : '切换到酒馆默认首页';
            state.viewToggle.title = label;
            state.viewToggle.setAttribute('aria-label', label);
        }
        if (state.viewToggleIcon) state.viewToggleIcon.className = 'fa-solid ' + (nativeMode ? 'fa-images' : 'fa-list') + ' fa-fw fa-lg';
        if (state.paginationRoot) state.paginationRoot.hidden = nativeMode || state.galleryGroups.length <= getGalleryPageSize();
        if (state.summary) state.summary.hidden = nativeMode;
        return !nativeMode;
    }

    function createViewToggle(header) {
        const toggle = createElement('div', 'mes_button freesia-gallery-view-toggle');
        toggle.setAttribute('role', 'button');
        toggle.setAttribute('tabindex', '0');
        toggle.title = '切换到酒馆默认首页';
        toggle.setAttribute('aria-label', toggle.title);
        const icon = createElement('i', 'fa-solid fa-list fa-fw fa-lg');
        toggle.append(icon);
        toggle.addEventListener('click', toggleView);
        toggle.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                toggleView();
            }
        });
        header.append(toggle);
        state.viewToggle = toggle;
        state.viewToggleIcon = icon;
    }

    function createBackButton(header) {
        const button = createElement('button', 'menu_button menu_button_icon freesia-gallery-back');
        button.type = 'button';
        button.hidden = true;
        button.append(createElement('i', 'fa-solid fa-arrow-left fa-fw'));
        const nativeTitle = header.querySelector('.recentChatsTitle');
        header.insertBefore(button, nativeTitle || header.firstChild);
        state.backButton = button;
    }

    function clearNativeSettingsPopup(dialog) {
        const target = dialog || state.settingsPopupDialog;
        if (!target) return;
        if (state.settingsPopupClickHandler) {
            target.removeEventListener('click', state.settingsPopupClickHandler, true);
        }
        target.querySelectorAll('.freesia-gallery-popup-layout-title, .freesia-gallery-popup-layout-inputs, .freesia-gallery-popup-display-inputs, .freesia-gallery-popup-layout-note').forEach(element => element.remove());
        delete target.dataset.freesiaGalleryLayoutAttached;
        if (!dialog || state.settingsPopupDialog === target) {
            state.settingsPopupDialog = null;
            state.settingsPopupClickHandler = null;
            state.columnsSelect = null;
            state.rowsSelect = null;
            state.displayModeSelect = null;
        }
    }

    function attachGallerySettingsToNativePopup(dialog) {
        if (!dialog || dialog.dataset.freesiaGalleryLayoutAttached === 'true') return false;
        if (!dialog.querySelector('#maxRecentChats') || !dialog.querySelector('#collapsedRecentChats')) return false;
        const nativeInputs = dialog.querySelector('.popup-inputs');
        const popupBody = dialog.querySelector('.popup-body');
        if (!nativeInputs || !popupBody) return false;

        const title = createElement('div', 'popup-content freesia-gallery-popup-layout-title', '记录预览设置');
        const displayInputs = createElement('div', 'popup-inputs freesia-gallery-popup-display-inputs');
        const displayModeLabel = createElement('label', 'text_label justifyCenter');
        displayModeLabel.append(createElement('span', '', '显示范围'));
        const displayMode = createElement('select', 'text_pole');
        displayMode.id = 'freesiaGalleryDisplayMode';
        displayMode.setAttribute('aria-label', '记录预览显示范围');
        [
            { value: 'chatted', label: '只显示有聊天记录的角色' },
            { value: 'all', label: '显示全部角色' },
        ].forEach(item => {
            const option = createElement('option', '', item.label);
            option.value = item.value;
            displayMode.append(option);
        });
        displayMode.value = state.layoutSettings.displayMode;
        displayModeLabel.append(displayMode);
        displayInputs.append(displayModeLabel);

        const galleryInputs = createElement('div', 'popup-inputs freesia-gallery-popup-layout-inputs');

        const columnsLabel = createElement('label', 'text_label justifyCenter');
        columnsLabel.append(createElement('span', '', '每行列数（手机端最多2列）'));
        const columns = createElement('select', 'text_pole');
        columns.id = 'freesiaGalleryColumns';
        columns.setAttribute('aria-label', '每行列数');
        [2, 3, 4].forEach(value => {
            const option = createElement('option', '', value === 4 ? '4 列' : value + ' 列');
            option.value = String(value);
            columns.append(option);
        });
        columns.value = String(state.layoutSettings.columns);
        columnsLabel.append(columns);

        const rowsLabel = createElement('label', 'text_label justifyCenter');
        rowsLabel.append(createElement('span', '', '每页显示行数（1–15）'));
        const rows = createElement('select', 'text_pole');
        rows.id = 'freesiaGalleryRows';
        rows.setAttribute('aria-label', '每页显示行数');
        for (let value = 1; value <= MAX_GALLERY_ROWS; value += 1) {
            const option = createElement('option', '', value + ' 行');
            option.value = String(value);
            rows.append(option);
        }
        rows.value = String(state.layoutSettings.rows);
        rowsLabel.append(rows);

        galleryInputs.append(columnsLabel, rowsLabel);
        const note = createElement('small', 'freesia-gallery-popup-layout-note', '每页显示数量由列数 × 行数决定；其他角色可通过分页查看。');
        const popupControls = popupBody.querySelector('.popup-controls');
        const insertBefore = popupControls || null;
        popupBody.insertBefore(title, insertBefore);
        popupBody.insertBefore(displayInputs, insertBefore);
        popupBody.insertBefore(galleryInputs, insertBefore);
        popupBody.insertBefore(note, insertBefore);

        state.settingsPopupDialog = dialog;
        state.columnsSelect = columns;
        state.rowsSelect = rows;
        state.displayModeSelect = displayMode;
        dialog.dataset.freesiaGalleryLayoutAttached = 'true';

        state.settingsPopupClickHandler = function (event) {
            const saveButton = event.target && event.target.closest
                ? event.target.closest('.popup-button-ok')
                : null;
            if (!saveButton || !dialog.contains(saveButton)) return;

            const nextColumns = parseInt(columns.value, 10);
            const nextRows = parseInt(rows.value, 10);
            const nextDisplayMode = displayMode.value;
            if (![2, 3, 4].includes(nextColumns) || !Number.isInteger(nextRows)
                || nextRows < 1 || nextRows > MAX_GALLERY_ROWS || !['chatted', 'all'].includes(nextDisplayMode)) {
                reportError('记录预览设置无效，请检查显示范围、列数和行数。');
                return;
            }

            const displayModeChanged = nextDisplayMode !== state.layoutSettings.displayMode;
            state.layoutSettings = { columns: nextColumns, rows: nextRows, displayMode: nextDisplayMode };
            state.galleryPage = 0;
            saveGallerySettings();
            syncResponsiveLayoutControls();
            if (displayModeChanged) void refresh();
            else renderGallery(state.galleryGroups, state.source, state.lastError);
        };
        dialog.addEventListener('click', state.settingsPopupClickHandler, true);

        const cleanup = function () { clearNativeSettingsPopup(dialog); };
        dialog.addEventListener('close', cleanup, { once: true });
        dialog.addEventListener('cancel', cleanup, { once: true });
        syncResponsiveLayoutControls();
        return true;
    }

    function observeNativeSettingsPopups() {
        if (state.settingsPopupObserver) state.settingsPopupObserver.disconnect();
        if (!document.body || !window.MutationObserver) return;

        const inspect = function (node) {
            if (!node || node.nodeType !== 1) return;
            const closestDialog = node.closest && node.closest('dialog.popup');
            if (closestDialog) attachGallerySettingsToNativePopup(closestDialog);
            if (node.matches && node.matches('dialog.popup')) attachGallerySettingsToNativePopup(node);
            if (node.querySelectorAll) {
                node.querySelectorAll('dialog.popup').forEach(attachGallerySettingsToNativePopup);
            }
        };

        // Native settings dialogs are mounted under document.body. Watching the
        // entire body subtree wakes this popup-only observer for ordinary chat
        // message rendering, so observe body-level insertions/removals only.
        state.settingsPopupObserver = new window.MutationObserver(function (records) {
            records.forEach(record => {
                record.addedNodes.forEach(inspect);
                record.removedNodes.forEach(node => {
                    if (state.settingsPopupDialog && node === state.settingsPopupDialog) {
                        clearNativeSettingsPopup(state.settingsPopupDialog);
                    } else if (state.settingsPopupDialog && node.nodeType === 1
                        && node.contains && node.contains(state.settingsPopupDialog)) {
                        clearNativeSettingsPopup(state.settingsPopupDialog);
                    }
                });
            });
        });
        state.settingsPopupObserver.observe(document.body, { childList: true });
        document.querySelectorAll('dialog.popup').forEach(attachGallerySettingsToNativePopup);
    }

    function findCharacter(avatar) {
        const context = getContext();
        if (!context || !Array.isArray(context.characters)) return { context, character: null, index: -1 };
        const index = context.characters.findIndex(item => item && item.avatar === avatar);
        return { context, character: index >= 0 ? context.characters[index] : null, index };
    }

    async function loadFullCharacter(avatar) {
        let found = findCharacter(avatar);
        if (found.index < 0) throw new Error('找不到对应角色。');
        if (found.character && found.character.shallow && found.context && typeof found.context.unshallowCharacter === 'function') {
            await found.context.unshallowCharacter(String(found.index));
            found = findCharacter(avatar);
        } else if (found.character && !found.character.data && found.context && typeof found.context.getOneCharacter === 'function') {
            await found.context.getOneCharacter(avatar);
            found = findCharacter(avatar);
        }
        return found;
    }

    async function fetchCharacterChatFiles(avatar) {
        const context = getContext();
        if (!context || typeof context.getRequestHeaders !== 'function') throw new Error('当前环境未提供请求头。');
        const response = await window.fetch(API_CHAT_SEARCH, {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify({ query: '', avatar_url: avatar, group_id: null }),
            cache: 'no-cache',
        });
        if (!response.ok) throw new Error('读取聊天文件失败（HTTP ' + response.status + '）。');
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error('聊天文件接口返回的数据格式不正确。');
        return data.map(function (item) {
            const chatName = String(item.file_name || item.file_id || '').replace(/\.jsonl$/i, '');
            return {
                chatName: chatName,
                fileName: chatName + '.jsonl',
                fileSize: String(item.file_size || ''),
                messageCount: item.message_count == null ? '' : String(item.message_count),
                timestamp: parseTimestamp(item.last_mes),
                dateShort: formatDate(item.last_mes),
                dateLong: formatLongDate(item.last_mes),
                preview: String(item.preview_message || ''),
            };
        }).filter(item => item.chatName).sort((a, b) => b.timestamp - a.timestamp);
    }

    function showLorebook(character, context) {
        const name = String(character && (character.data?.extensions?.world || character.extensions?.world) || '').trim();
        if (!name) return '';
        const names = context && typeof context.getWorldInfoNames === 'function' ? context.getWorldInfoNames() : [];
        if (Array.isArray(names) && names.length && !names.includes(name)) return name;
        return name;
    }

    function getDetailPinnedState() {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.getItem !== 'function') return {};
        try {
            const raw = storage.getItem(DETAIL_PINNED_CHATS_KEY);
            if (!raw) return {};
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (error) {
            console.warn('[Freesia Gallery] Could not read detail-page pinned chats.', error);
            return {};
        }
    }

    function setDetailPinnedState(value) {
        const context = getContext();
        const storage = context && context.accountStorage;
        if (!storage || typeof storage.setItem !== 'function') return false;
        try {
            storage.setItem(DETAIL_PINNED_CHATS_KEY, JSON.stringify(value));
            return true;
        } catch (error) {
            console.warn('[Freesia Gallery] Could not save detail-page pinned chats.', error);
            reportError('保存聊天置顶状态失败。', error);
            return false;
        }
    }

    function detailPinnedKey(avatar, chatName) {
        return JSON.stringify([String(avatar || ''), String(chatName || '')]);
    }

    function isDetailChatPinned(chat) {
        return !!getDetailPinnedState()[detailPinnedKey(state.selectedAvatar, chat.chatName)];
    }

    function sortDetailChats() {
        const pinned = getDetailPinnedState();
        state.detailChats.sort(function (a, b) {
            const aPinned = !!pinned[detailPinnedKey(state.selectedAvatar, a.chatName)];
            const bPinned = !!pinned[detailPinnedKey(state.selectedAvatar, b.chatName)];
            if (aPinned !== bPinned) return aPinned ? -1 : 1;
            return b.timestamp - a.timestamp;
        });
    }

    function toggleDetailChatPin(chat) {
        const pinned = getDetailPinnedState();
        const key = detailPinnedKey(state.selectedAvatar, chat.chatName);
        if (pinned[key]) delete pinned[key];
        else pinned[key] = { avatar: state.selectedAvatar, chatName: chat.chatName };
        if (!setDetailPinnedState(pinned)) return;
        sortDetailChats();
        renderDetail();
    }

    function migrateDetailChatPin(oldName, newName) {
        const pinned = getDetailPinnedState();
        const oldKey = detailPinnedKey(state.selectedAvatar, oldName);
        if (!pinned[oldKey]) return;
        delete pinned[oldKey];
        pinned[detailPinnedKey(state.selectedAvatar, newName)] = {
            avatar: state.selectedAvatar,
            chatName: newName,
        };
        setDetailPinnedState(pinned);
    }

    function removeDetailChatPin(chatName) {
        const pinned = getDetailPinnedState();
        const key = detailPinnedKey(state.selectedAvatar, chatName);
        if (!pinned[key]) return;
        delete pinned[key];
        setDetailPinnedState(pinned);
    }

    async function requestChatRename(chatName) {
        const context = getContext();
        if (context && typeof context.callGenericPopup === 'function' && context.POPUP_TYPE) {
            const value = await context.callGenericPopup('重命名聊天文件', context.POPUP_TYPE.INPUT, chatName);
            return typeof value === 'string' ? value.trim() : '';
        }
        return typeof window.prompt === 'function' ? String(window.prompt('重命名聊天文件', chatName) || '').trim() : '';
    }

    async function requestChatDelete(chatName) {
        const context = getContext();
        if (context && typeof context.callGenericPopup === 'function' && context.POPUP_TYPE) {
            return !!(await context.callGenericPopup('确定删除聊天文件「' + chatName + '」？此操作不可撤销。', context.POPUP_TYPE.CONFIRM));
        }
        return typeof window.confirm === 'function' && window.confirm('确定删除聊天文件「' + chatName + '」？此操作不可撤销。');
    }

    async function emitChatEvent(name, data) {
        const context = getContext();
        const source = context && context.eventSource;
        const types = context && (context.eventTypes || context.event_types);
        const type = types && types[name];
        if (source && typeof source.emit === 'function' && type) {
            await source.emit(type, data);
        }
    }

    async function updateCharacterChatPointer(character, chatName, context) {
        const response = await window.fetch('/api/characters/merge-attributes', {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify({ avatar: character.avatar, chat: chatName }),
        });
        if (!response.ok) {
            console.warn('[Freesia Gallery] Could not update the character current-chat pointer.', response.status);
            return false;
        }
        character.chat = chatName;
        return true;
    }

    async function renameDetailChat(chat) {
        const context = getContext();
        if (!context || typeof context.getRequestHeaders !== 'function') {
            reportError('当前环境无法重命名聊天文件。');
            return;
        }
        const requestedName = await requestChatRename(chat.chatName);
        if (!requestedName || requestedName === chat.chatName) return;

        const characterIndex = Array.isArray(context.characters)
            ? context.characters.findIndex(character => character && character.avatar === state.selectedAvatar)
            : -1;
        if (characterIndex < 0) {
            reportError('找不到当前角色，无法重命名聊天文件。');
            return;
        }

        try {
            const oldName = chat.chatName;
            const body = {
                is_group: false,
                avatar_url: state.selectedAvatar,
                original_file: oldName + '.jsonl',
                renamed_file: requestedName + '.jsonl',
            };
            const response = await window.fetch('/api/chats/rename', {
                method: 'POST',
                headers: context.getRequestHeaders(),
                body: JSON.stringify(body),
            });
            if (!response.ok) throw new Error('重命名请求失败（HTTP ' + response.status + '）。');
            const data = await response.json();
            if (data && data.error) throw new Error('酒馆拒绝了重命名请求。');

            const newName = String(data && data.sanitizedFileName || requestedName).replace(/\.jsonl$/i, '');
            const character = context.characters[characterIndex];
            if (character && character.chat === oldName) {
                await updateCharacterChatPointer(character, newName, context);
            }

            migrateDetailChatPin(oldName, newName);
            chat.chatName = newName;
            chat.fileName = newName + '.jsonl';
            await emitChatEvent('CHAT_RENAMED', {
                avatarId: state.selectedAvatar,
                oldFileName: body.original_file,
                newFileName: body.renamed_file,
            });
            sortDetailChats();
            renderDetail();
            scheduleRefresh(260);
            if (window.toastr && typeof window.toastr.success === 'function') window.toastr.success('聊天已重命名。');
        } catch (error) {
            reportError('重命名聊天失败。', error);
        }
    }

    async function deleteDetailChat(chat) {
        const context = getContext();
        if (!context || typeof context.getRequestHeaders !== 'function') {
            reportError('当前环境无法删除聊天文件。');
            return;
        }
        if (!(await requestChatDelete(chat.chatName))) return;

        const characterIndex = Array.isArray(context.characters)
            ? context.characters.findIndex(character => character && character.avatar === state.selectedAvatar)
            : -1;
        if (characterIndex < 0) {
            reportError('找不到当前角色，无法删除聊天文件。');
            return;
        }

        try {
            const character = context.characters[characterIndex];
            const response = await window.fetch('/api/chats/delete', {
                method: 'POST',
                headers: context.getRequestHeaders(),
                body: JSON.stringify({
                    chatfile: chat.chatName + '.jsonl',
                    avatar_url: state.selectedAvatar,
                }),
            });
            if (!response.ok) throw new Error('删除请求失败（HTTP ' + response.status + '）。');

            if (character && character.chat === chat.chatName) {
                const chatsResponse = await window.fetch(API_CHARACTER_CHATS, {
                    method: 'POST',
                    headers: context.getRequestHeaders(),
                    body: JSON.stringify({ avatar_url: state.selectedAvatar }),
                });
                if (!chatsResponse.ok) throw new Error('聊天已删除，但读取剩余聊天列表失败。');
                const remaining = Object.values(await chatsResponse.json()).filter(item => item && item.file_name);
                remaining.sort((a, b) => parseTimestamp(b.last_mes) - parseTimestamp(a.last_mes));
                const nextName = remaining.length
                    ? String(remaining[0].file_name).replace(/\.jsonl$/i, '')
                    : String(character.name || '新聊天') + ' - ' + new Date().toLocaleString();
                await updateCharacterChatPointer(character, nextName, context);
            }

            removeDetailChatPin(chat.chatName);
            state.detailChats = state.detailChats.filter(item => item.chatName !== chat.chatName);
            await emitChatEvent('CHAT_DELETED', chat.chatName);
            renderDetail();
            scheduleRefresh(260);
            if (window.toastr && typeof window.toastr.success === 'function') window.toastr.success('聊天已删除。');
        } catch (error) {
            reportError('删除聊天失败。', error);
        }
    }

    function createDetailChatActions(chat) {
        const actions = createElement('div', 'chatActions freesia-gallery-session-actions');
        const pin = createElement('button', 'menu_button menu_button_icon pinChat');
        pin.type = 'button';
        pin.title = isDetailChatPinned(chat) ? '取消置顶' : '置顶聊天';
        pin.setAttribute('aria-label', pin.title);
        pin.classList.toggle('active', isDetailChatPinned(chat));
        pin.append(createElement('i', 'fa-solid fa-thumbtack fa-fw'));
        pin.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            toggleDetailChatPin(chat);
        });

        const rename = createElement('button', 'menu_button menu_button_icon renameChat');
        rename.type = 'button';
        rename.title = '重命名聊天';
        rename.setAttribute('aria-label', rename.title);
        rename.append(createElement('i', 'fa-solid fa-pen-to-square fa-fw'));
        rename.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            void renameDetailChat(chat);
        });

        const remove = createElement('button', 'menu_button menu_button_icon deleteChat');
        remove.type = 'button';
        remove.title = '删除聊天';
        remove.setAttribute('aria-label', remove.title);
        remove.append(createElement('i', 'fa-solid fa-trash fa-fw'));
        remove.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            void deleteDetailChat(chat);
        });
        actions.append(pin, rename, remove);
        return actions;
    }

    function createNativeSessionCard(chat, label, index, variant) {
        const cardClass = variant === 'file'
            ? 'recentChat freesia-gallery-session-card freesia-gallery-file-session-card'
            : 'recentChat freesia-gallery-session-card freesia-gallery-detail-session-card';
        const card = createElement('article', cardClass);
        card.dataset.file = chat.chatName;
        card.dataset.avatar = state.selectedAvatar;
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');

        const info = createElement('div', 'recentChatInfo');
        const top = createElement('div', 'chatNameContainer');
        const name = createElement('div', 'chatName');
        name.append(createElement('strong', 'characterName', label || chat.chatName));
        const date = createElement('small', 'chatDate', chat.dateShort);
        date.title = chat.dateLong || '';
        top.append(name, date, createDetailChatActions(chat));

        const messageContainer = createElement('div', 'chatMessageContainer');
        const preview = createElement('div', 'chatMessage', chat.preview || '暂无消息预览');
        const stats = createElement('div', 'chatStats');
        if (chat.messageCount) {
            const counter = createElement('div', 'counterBlock');
            counter.append(createElement('i', 'fa-solid fa-comment fa-xs'));
            counter.append(createElement('small', '', chat.messageCount));
            stats.append(counter);
        }
        if (chat.fileSize) stats.append(createElement('small', 'fileSize', chat.fileSize));
        messageContainer.append(preview, stats);
        info.append(top, messageContainer);
        card.append(info);

        activateSurface(card, function () {
            openCharacterChat(state.selectedAvatar, chat.chatName).catch(error => reportError('打开聊天失败。', error));
        });
        return card;
    }

    function createDetailSession(chat, index) {
        return createNativeSessionCard(chat, chat.chatName, index, 'detail');
    }

    async function openDetail(avatar) {
        if (!state.panel) return false;
        closeAllGreetingsDialogs();
        state.selectedAvatar = avatar;
        state.fileSearch = '';
        state.detailCharacter = null;
        state.detailChats = [];
        setPage('detail');
        state.detailRoot.replaceChildren(createElement('div', 'freesia-gallery-empty', '正在读取角色资料与聊天文件…'));

        try {
            const found = await loadFullCharacter(avatar);
            const chats = await fetchCharacterChatFiles(avatar);
            if (!state.panel || state.selectedAvatar !== avatar) return false;
            state.detailCharacter = found.character;
            state.detailChats = chats;
            sortDetailChats();
            renderDetail();
            return true;
        } catch (error) {
            console.error('[Freesia Gallery] Could not load character details.', error);
            if (state.detailRoot) state.detailRoot.replaceChildren(createElement('div', 'freesia-gallery-empty', '角色资料读取失败：' + (error.message || '未知错误')));
            return false;
        }
    }

    // Gallery Home is loaded as a Blob ESM module. Import host modules through
    // the host window's importer so they share the app's module graph.
    const hostModulePromises = new Map();
    function importHostModule(path) {
        const key = String(path);
        if (!hostModulePromises.has(key)) {
            const task = Promise.resolve().then(() => {
                const importHost = window.Function('url', 'return import(url)');
                const moduleUrl = new window.URL(key, window.location.href).href;
                return importHost(moduleUrl);
            }).catch(error => {
                hostModulePromises.delete(key);
                throw error;
            });
            hostModulePromises.set(key, task);
        }
        return hostModulePromises.get(key);
    }

    async function openCharacterManagement(avatar) {
        const found = findCharacter(avatar);
        if (found.index < 0 || !found.context || typeof found.context.selectCharacterById !== 'function') {
            reportError('当前环境无法打开角色编辑界面。');
            return false;
        }

        const expectedAvatar = String(avatar);
        let targetIndex = found.index;
        let expectedName = String(found.character?.name || found.character?.data?.name || '').trim();
        let stage = '准备角色切换';

        try {
            stage = '调用酒馆原生角色按钮打开编辑表单';
            targetIndex = await selectCharacterForEditor(
                () => getContext(),
                targetIndex,
                expectedAvatar,
                waitForNativeCondition
            );

            const refreshed = findCharacter(expectedAvatar);
            const active = getContext();
            const activeIndex = active?.characterId ?? active?.this_chid;
            const activeCharacter = Array.isArray(active?.characters) && activeIndex != null
                ? active.characters[Number(activeIndex)]
                : null;
            if (refreshed.index < 0 || refreshed.character?.avatar !== expectedAvatar
                || String(activeIndex) !== String(refreshed.index)
                || activeCharacter?.avatar !== expectedAvatar
                || active?.groupId != null) {
                throw new Error('打开编辑面板前，目标角色不再是当前角色。');
            }

            targetIndex = refreshed.index;
            expectedName = String(refreshed.character?.name || refreshed.character?.data?.name || expectedName).trim();

            stage = '等待原生角色编辑面板就绪';
            const editorReady = await waitForNativeCondition(() => {
                const rightPanel = document.getElementById('right-nav-panel');
                const editPanel = document.getElementById('rm_ch_create_block');
                const nameField = document.getElementById('character_name_pole');
                return Boolean(isCharacterManagementDrawerVisible()
                    && rightPanel?.dataset.menuType === 'character_edit'
                    && editPanel
                    && window.getComputedStyle(editPanel).display !== 'none'
                    && window.getComputedStyle(editPanel).visibility !== 'hidden'
                    && editPanel.getBoundingClientRect().width > 0
                    && editPanel.getBoundingClientRect().height > 0
                    && nameField
                    && (!expectedName || String(nameField.value || '').trim() === expectedName));
            }, 4000);

            if (!editorReady) {
                const rightPanel = document.getElementById('right-nav-panel');
                const editPanel = document.getElementById('rm_ch_create_block');
                const nameField = document.getElementById('character_name_pole');
                const actualMenu = rightPanel?.dataset.menuType || '未知';
                const actualDisplay = editPanel ? window.getComputedStyle(editPanel).display : '不存在';
                const actualName = String(nameField?.value || '').trim() || '空';
                throw new Error('酒馆原生编辑面板未就绪（菜单=' + actualMenu
                    + '；编辑区=' + actualDisplay
                    + '；当前名称=' + actualName
                    + '；目标名称=' + (expectedName || '未知') + '）。');
            }
            return true;
        } catch (error) {
            const active = getContext();
            const rightPanel = document.getElementById('right-nav-panel');
            const editPanel = document.getElementById('rm_ch_create_block');
            const nameField = document.getElementById('character_name_pole');
            const actualIndex = active?.characterId ?? active?.this_chid;
            const actualName = String(nameField?.value || '').trim() || '空';
            const diagnostic = '（阶段=' + stage
                + '；目标索引=' + targetIndex
                + '；当前索引=' + (actualIndex ?? '无')
                + '；群组=' + (active?.groupId ?? '无')
                + '；菜单=' + (rightPanel?.dataset.menuType || '未知')
                + '；外层抽屉=' + (isCharacterManagementDrawerVisible() ? '已打开' : '未打开')
                + '；编辑区=' + (editPanel ? window.getComputedStyle(editPanel).display : '不存在')
                + '；名称=' + actualName + '）';
            reportError('打开角色编辑界面失败：' + (error?.message || '未知原因') + diagnostic, error);
            return false;
        }
    }

    async function openCharacterGreetingEditor(avatar, entry) {
        const opened = await openCharacterManagement(avatar);
        if (!opened) return false;
        try {
            if (entry?.kind === 'default') {
                const textarea = await waitForNativeElement('#firstmessage_textarea', 1200);
                if (!textarea) throw new Error('未找到酒馆原生默认开场白编辑框。');
                textarea.scrollIntoView?.({ block: 'center', behavior: 'auto' });
                textarea.focus();
                return true;
            }

            const alternateButton = document.querySelector('#firstMessageWrapper .open_alternate_greetings')
                || document.querySelector('.open_alternate_greetings');
            if (!alternateButton || typeof alternateButton.click !== 'function') {
                throw new Error('未找到酒馆原生备选开场白入口。');
            }
            alternateButton.click();

            const popup = await waitForNativeElement('.popup .alternate_grettings', 3000);
            if (!popup) throw new Error('酒馆没有打开原生备选开场白编辑窗口。');
            const fields = Array.from(popup.querySelectorAll('.alternate_greetings_list .alternate_greeting_text'));
            const index = entry?.alternateIndex;
            if (!Number.isInteger(index) || index < 0 || !fields[index]) {
                throw new Error('没有找到对应的备选开场白编辑框。');
            }

            const field = fields[index];
            const block = field.closest('.alternate_greeting');
            const details = block?.querySelector('details');
            if (details) details.open = true;
            (block || field).scrollIntoView?.({ block: 'center', behavior: 'auto' });
            field.focus();
            return true;
        } catch (error) {
            reportError('跳转到开场白编辑位置失败。', error);
            return false;
        }
    }

    async function openBoundLorebook(worldName) {
        const name = String(worldName || '').trim();
        if (!name) return false;
        const context = getContext();
        const names = context && typeof context.getWorldInfoNames === 'function'
            ? context.getWorldInfoNames()
            : [];
        if (Array.isArray(names) && names.length && !names.includes(name)) {
            reportError('当前角色绑定的世界书「' + name + '」未在酒馆世界书列表中找到。');
            return false;
        }

        let importError = null;
        try {
            const worldInfoModule = await importHostModule('/scripts/world-info.js');
            if (worldInfoModule && typeof worldInfoModule.openWorldInfoEditor === 'function') {
                worldInfoModule.openWorldInfoEditor(name);
                return true;
            }
            importError = new Error('当前酒馆未提供 openWorldInfoEditor 接口。');
        } catch (error) {
            importError = error;
        }

        // Compatibility fallback for TT builds that expose the native editor DOM
        // but do not expose the world-info module through the same import path.
        const drawer = document.getElementById('WIDrawerIcon');
        const worldInfo = document.getElementById('WorldInfo');
        const worldInfoVisible = !!worldInfo && worldInfo.getClientRects().length > 0
            && window.getComputedStyle(worldInfo).display !== 'none';
        if (drawer && !worldInfoVisible) drawer.click();

        const select = document.getElementById('world_editor_select');
        if (select) {
            const index = Array.isArray(names) ? names.indexOf(name) : -1;
            const option = Array.from(select.options || []).find(item => String(item.textContent || '').trim() === name);
            const value = index >= 0 ? String(index) : (option ? option.value : undefined);
            if (value !== undefined && Array.from(select.options || []).some(item => item.value === value)) {
                select.value = value;
                select.dispatchEvent(new window.Event('change', { bubbles: true }));
                return true;
            }
        }

        reportError('无法打开角色绑定的世界书「' + name + '」。', importError);
        return false;
    }


    function isCharacterFavorite(character) {
        const value = character && character.fav;
        const normalized = String(value ?? '').trim().toLowerCase();
        return value === true || value === 1 || normalized === 'true' || normalized === '1' || normalized === 'yes';
    }

    function getCharacterDescription(character) {
        if (typeof character?.description === 'string') return character.description;
        if (typeof character?.data?.description === 'string') return character.data.description;
        return '';
    }

    async function openCharacterDescriptionEditor(character, preview) {
        const context = getContext();
        const avatar = String(character?.avatar || '').trim();
        if (!avatar) {
            reportError('无法识别目标角色卡，未打开描述编辑器。');
            return false;
        }
        if (!context || typeof context.callGenericPopup !== 'function'
            || !context.POPUP_TYPE || context.POPUP_TYPE.INPUT === undefined
            || typeof context.getRequestHeaders !== 'function') {
            reportError('当前酒馆环境未提供原生文本编辑弹窗或角色保存接口。');
            return false;
        }

        const title = createElement('h3', 'freesia-gallery-description-popup-title',
            '角色描述 · ' + String(character?.name || '未命名角色'));
        const spec = String(character?.spec || character?.data?.spec || '').trim().toLowerCase();
        const isV2Card = /^chara_card_v[2-9]$/.test(spec);
        let saved = false;

        try {
            await context.callGenericPopup(title, context.POPUP_TYPE.INPUT, getCharacterDescription(character), {
                rows: 18,
                wide: true,
                large: true,
                okButton: '保存',
                cancelButton: '取消',
                onOpen: popup => {
                    popup.dlg.classList.add('freesia-gallery-description-editor-popup');
                },
                onClosing: async popup => {
                    if (Number(popup?.result) < 1) return true;
                    const value = String(popup?.value ?? '');
                    const payload = isV2Card
                        ? { avatar, data: { description: value } }
                        : { avatar, description: value };

                    try {
                        const response = await window.fetch('/api/characters/merge-attributes', {
                            method: 'POST',
                            headers: context.getRequestHeaders(),
                            body: JSON.stringify(payload),
                        });
                        if (!response?.ok) {
                            let message = '';
                            try {
                                const body = await response.json();
                                message = String(body?.error || body?.message || '').trim();
                            } catch (error) { /* Some host versions return an empty status response. */ }
                            throw new Error(message || 'HTTP ' + String(response?.status ?? '未知'));
                        }

                        const liveContext = getContext();
                        const liveCharacter = Array.isArray(liveContext?.characters)
                            ? liveContext.characters.find(item => item?.avatar === avatar) || character
                            : character;
                        if (isV2Card) {
                            liveCharacter.data = {
                                ...(liveCharacter.data && typeof liveCharacter.data === 'object' ? liveCharacter.data : {}),
                                description: value,
                            };
                            liveCharacter.description = value;
                        } else {
                            liveCharacter.description = value;
                        }
                        if (state.detailCharacter?.avatar === avatar) state.detailCharacter = liveCharacter;
                        if (preview) preview.value = value || '暂无角色描述';
                        saved = true;
                        return true;
                    } catch (error) {
                        reportError('保存角色描述失败，编辑内容已保留。', error);
                        return false;
                    }
                },
            });
            return saved;
        } catch (error) {
            reportError('打开角色描述编辑器失败。', error);
            return false;
        }
    }

    function getCharacterAttributionLabel(character) {
        const creator = [character?.data?.creator, character?.creator]
            .map(value => String(value ?? '').trim()).find(Boolean);
        if (creator) return { text: '作者：' + creator, title: '角色卡作者：' + creator };
        const rawTags = [
            ...(Array.isArray(character?.data?.tags) ? character.data.tags : []),
            ...(Array.isArray(character?.tags) ? character.tags : []),
        ];
        const tags = [...new Set(rawTags.map(value => String(value ?? '').trim()).filter(Boolean))];
        if (tags.length) return { text: '标签：' + tags.join(' · '), title: '角色卡标签：' + tags.join('、') };
        return { text: '未填写作者/标签', title: '角色卡没有提供作者或标签信息' };
    }

    function getCharacterGreetingEntries(character) {
        const entries = [];
        const firstMessage = typeof character?.first_mes === 'string'
            ? character.first_mes
            : (typeof character?.data?.first_mes === 'string' ? character.data.first_mes : '');
        if (firstMessage.trim()) {
            entries.push({ label: '默认开场白', text: firstMessage, kind: 'default' });
        }
        const rawAlternates = character?.data?.alternate_greetings ?? character?.alternate_greetings;
        const alternates = Array.isArray(rawAlternates)
            ? rawAlternates
            : (typeof rawAlternates === 'string' ? [rawAlternates] : []);
        alternates.forEach((message, index) => {
            if (typeof message === 'string' && message.trim()) {
                entries.push({
                    label: '备选开场白 ' + (index + 1),
                    text: message,
                    kind: 'alternate',
                    alternateIndex: index,
                });
            }
        });
        return entries;
    }

    function waitForNativeCondition(predicate, timeoutMs = 2500) {
        return new Promise(resolve => {
            const startedAt = Date.now();
            let settled = false;
            let timerId = null;
            const finish = result => {
                if (settled) return;
                settled = true;
                if (timerId !== null) window.clearTimeout(timerId);
                resolve(Boolean(result));
            };
            const check = () => {
                if (settled) return;
                try {
                    if (predicate()) {
                        finish(true);
                        return;
                    }
                } catch (error) { /* The host may still be rebuilding its native panel. */ }
                if (Date.now() - startedAt >= timeoutMs) {
                    finish(false);
                    return;
                }
                timerId = window.setTimeout(check, 50);
            };
            check();
        });
    }

    function waitForNativeElement(selector, timeoutMs = 2200) {
        return new Promise(resolve => {
            const existing = document.querySelector(selector);
            if (existing) {
                resolve(existing);
                return;
            }
            if (typeof window.MutationObserver !== 'function' || !document.body) {
                resolve(null);
                return;
            }

            let settled = false;
            let timeoutId = null;
            const observer = new window.MutationObserver(() => {
                const target = document.querySelector(selector);
                if (target) finish(target);
            });
            const finish = target => {
                if (settled) return;
                settled = true;
                observer.disconnect();
                if (timeoutId !== null) window.clearTimeout(timeoutId);
                resolve(target || null);
            };
            observer.observe(document.body, { childList: true, subtree: true });
            timeoutId = window.setTimeout(() => finish(null), timeoutMs);
        });
    }

    function closeAllGreetingsDialogs() {
        for (const popup of [...state.greetingsDialogs]) {
            try {
                if (popup.open && typeof popup.close === 'function') popup.close();
                else popup.removeAttribute('open');
            } catch (error) { /* ignore */ }
            popup.remove();
        }
        state.greetingsDialogs.clear();
    }

    function openGreetingsDialog(character, entries) {
        if (!state.detailRoot || !Array.isArray(entries) || !entries.length || !document.body) return false;
        closeAllGreetingsDialogs();
        const popupTemplate = document.getElementById('popup_template');
        let popup = popupTemplate?.content ? popupTemplate.content.cloneNode(true).querySelector('.popup') : null;
        if (!popup) {
            popup = createElement('dialog', 'popup');
            const body = createElement('div', 'popup-body');
            const content = createElement('div', 'popup-content');
            const header = createElement('h3', 'popup-header');
            content.append(header); body.append(content); popup.append(body);
        }
        popup.classList.add('freesia-gallery-greetings-popup', 'left_aligned_dialogue_popup');
        popup.setAttribute('aria-modal', 'true');
        popup.setAttribute('data-tle-gallery-greetings', '');
        const sequence = ++state.greetingsDialogSequence;
        const titleId = 'freesia-gallery-greetings-title-' + sequence;
        popup.setAttribute('aria-labelledby', titleId);
        const popupContent = popup.querySelector('.popup-content');
        if (!popupContent) {
            popup.remove();
            reportError('当前酒馆的原生弹窗模板不完整，无法打开开场白列表。');
            return false;
        }
        const title = popupContent.querySelector('.popup-header') || createElement('h3', 'popup-header');
        title.id = titleId;
        title.textContent = (character.name || '未命名角色') + ' · 开场白';
        const heading = createElement('div', 'freesia-gallery-greetings-heading');
        const count = createElement('span', 'freesia-gallery-greetings-count', entries.length + ' 条');
        heading.append(title, count);
        const list = createElement('div', 'freesia-gallery-greetings-list');
        list.setAttribute('aria-label', '开场白只读预览列表');

        const close = () => {
            try {
                if (popup.open && typeof popup.close === 'function') popup.close();
                else popup.removeAttribute('open');
            } catch (error) { /* ignore */ }
            popup.remove();
            state.greetingsDialogs.delete(popup);
        };

        entries.forEach(entry => {
            const item = createElement('article', 'freesia-gallery-greeting-item');
            const itemHeading = createElement('div', 'freesia-gallery-greeting-item-heading');
            const label = createElement('div', 'freesia-gallery-greeting-label', entry.label);
            const jumpButton = createElement('button', 'menu_button freesia-gallery-greeting-jump', '跳转');
            jumpButton.type = 'button';
            jumpButton.title = '跳转到酒馆原生编辑器中的' + entry.label;
            jumpButton.setAttribute('aria-label', jumpButton.title);
            jumpButton.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                close();
                void openCharacterGreetingEditor(character.avatar, entry);
            });

            const preview = createElement('textarea', 'text_pole freesia-gallery-greeting-preview');
            preview.readOnly = true;
            preview.rows = 5;
            preview.value = entry.text;
            preview.spellcheck = false;
            preview.setAttribute('aria-label', entry.label + '正文预览');
            preview.setAttribute('aria-readonly', 'true');

            itemHeading.append(label, jumpButton);
            item.append(itemHeading, preview);
            list.append(item);
        });

        // Preview content remains read-only. The jump action only navigates to the native editor.
        popupContent.replaceChildren(heading, list);
        popup.querySelectorAll('.popup-crop-wrap, .popup-input, .popup-inputs, .popup-controls, .popup-button-close').forEach(element => element.remove());
        const footer = createElement('div', 'popup-controls freesia-gallery-greetings-footer');
        const cancelButton = createElement('button', 'menu_button freesia-gallery-greetings-cancel', '取消');
        cancelButton.type = 'button';
        cancelButton.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            close();
        });
        footer.append(cancelButton);
        popup.querySelector('.popup-body')?.append(footer);
        popup.addEventListener('click', event => { if (event.target === popup) close(); });
        popup.addEventListener('cancel', event => { event.preventDefault(); close(); });
        popup.addEventListener('close', () => { popup.remove(); state.greetingsDialogs.delete(popup); }, { once: true });
        state.greetingsDialogs.add(popup);
        document.body.append(popup);
        try {
            if (typeof popup.showModal === 'function') popup.showModal();
            else popup.setAttribute('open', '');
        } catch (error) {
            console.warn('[Freesia Gallery] Native popup could not be opened with showModal().', error);
            popup.setAttribute('open', '');
        }
        return true;
    }

    function renderDetail() {
        if (!state.detailRoot || !state.detailCharacter) return;
        const character = state.detailCharacter;
        const context = getContext();
        const fragment = document.createDocumentFragment();

        const hero = createElement('section', 'freesia-gallery-detail-hero');
        const nativeRow = state.nativeList && Array.from(state.nativeList.querySelectorAll('.recentChat[data-avatar]')).find(row => row.getAttribute('data-avatar') === character.avatar);
        const avatar = createAvatar(
            character.avatar,
            context && typeof context.getThumbnailUrl === 'function' ? context.getThumbnailUrl('avatar', character.avatar) : '',
            character.name,
            nativeRow
        );
        avatar.classList.add('freesia-gallery-detail-avatar');

        const main = createElement('div', 'freesia-gallery-detail-main');
        const heading = createElement('div', 'freesia-gallery-detail-heading');
        const nameHeading = createElement('h2', 'freesia-gallery-detail-name');
        const favorite = isCharacterFavorite(character);
        if (favorite) {
            const favoriteStar = createElement('i', 'fa-solid fa-star fav_on freesia-gallery-detail-favorite');
            favoriteStar.title = '已收藏';
            favoriteStar.setAttribute('aria-label', '已收藏');
            nameHeading.append(favoriteStar);
        }
        const characterName = createElement('span', 'freesia-gallery-character-name', character.name || '未命名角色');
        nameHeading.append(characterName);
        heading.append(nameHeading);

        const lorebook = showLorebook(character, context);
        if (lorebook) {
            heading.append(createNavigationLink(
                'freesia-gallery-lorebook',
                lorebook,
                '打开绑定世界书：' + lorebook,
                () => openBoundLorebook(lorebook)
            ));
        }
        const metadata = createElement('div', 'freesia-gallery-detail-meta');
        const attributionData = getCharacterAttributionLabel(character);
        const attribution = createElement(
            'span',
            'freesia-gallery-detail-meta-status freesia-gallery-detail-attribution',
            attributionData.text
        );
        attribution.title = attributionData.title;
        const greetings = getCharacterGreetingEntries(character);
        const greetingsButton = createElement(
            'button',
            'menu_button freesia-gallery-greetings-button',
            greetings.length ? '开场白 ' + greetings.length : '暂无开场白'
        );
        greetingsButton.type = 'button';
        greetingsButton.disabled = greetings.length === 0;
        greetingsButton.title = greetings.length
            ? '查看该角色已有的全部开场白'
            : '当前角色没有可读取的开场白';
        greetingsButton.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            openGreetingsDialog(character, greetings);
        });
        metadata.append(attribution, greetingsButton);

        const descriptionWrap = createElement('div', 'freesia-gallery-description-wrap');
        const description = createElement('textarea', 'text_pole freesia-gallery-description');
        description.readOnly = true;
        description.rows = 3;
        description.setAttribute('aria-label', '角色描述');
        description.spellcheck = false;
        const currentDescription = getCharacterDescription(character);
        description.value = currentDescription || '暂无角色描述';

        const nativeDescription = document.getElementById('description_textarea');
        if (nativeDescription && nativeDescription.className) {
            // Reuse native classes for theme styling, but never inherit its fixed height or inline sizing.
            description.className = nativeDescription.className + ' freesia-gallery-description';
        }

        const descriptionEditButton = createElement('button', 'freesia-gallery-description-edit');
        descriptionEditButton.type = 'button';
        descriptionEditButton.title = '放大查看与编辑角色描述';
        descriptionEditButton.setAttribute('aria-label', '放大查看与编辑角色描述');
        descriptionEditButton.append(createElement('i', 'fa-solid fa-expand'));
        descriptionEditButton.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            if (descriptionEditButton.disabled) return;
            descriptionEditButton.disabled = true;
            void openCharacterDescriptionEditor(character, description).finally(() => {
                if (descriptionEditButton.isConnected) descriptionEditButton.disabled = false;
            });
        });
        descriptionWrap.append(description, descriptionEditButton);

        main.append(heading, metadata, descriptionWrap);
        hero.append(avatar, main);
        fragment.append(hero);

        const chatHeader = createElement('div', 'freesia-gallery-detail-chat-header');
        chatHeader.append(createNavigationLink(
            'freesia-gallery-detail-chat-count',
            state.detailChats.length + ' 个聊天',
            '打开当前角色的全部聊天文件',
            function () {
                setPage('files');
                renderFiles();
            }
        ));
        fragment.append(chatHeader);

        const sessions = createElement('div', 'recentChatList freesia-gallery-session-list');
        if (!state.detailChats.length) {
            sessions.append(createElement('div', 'freesia-gallery-empty', '这个角色还没有聊天文件。'));
        } else {
            state.detailChats.slice(0, 3).forEach((chat, index) => sessions.append(createDetailSession(chat, index)));
        }
        fragment.append(sessions);
        state.detailRoot.replaceChildren(fragment);
    }

    function renderFiles() {
        if (!state.filesRoot) return;
        const fragment = document.createDocumentFragment();
        const toolbar = createElement('div', 'freesia-gallery-files-toolbar');
        const search = createElement('input', 'text_pole freesia-gallery-file-search');
        search.type = 'search';
        search.placeholder = '搜索聊天文件名称或内容';
        search.value = state.fileSearch;
        const count = createElement('small', '', state.detailChats.length + ' 个聊天文件');
        toolbar.append(search, count);
        fragment.append(toolbar);

        const list = createElement('div', 'recentChatList freesia-gallery-file-list');
        const query = state.fileSearch.trim().toLocaleLowerCase();
        const filtered = state.detailChats.filter(chat => !query
            || chat.chatName.toLocaleLowerCase().includes(query)
            || chat.preview.toLocaleLowerCase().includes(query));

        if (!filtered.length) {
            list.append(createElement('div', 'freesia-gallery-empty', query ? '没有匹配的聊天文件。' : '没有聊天文件。'));
        } else {
            filtered.forEach(function (chat) {
                list.append(createNativeSessionCard(chat, chat.chatName, -1, 'file'));
            });
        }

        fragment.append(list);
        state.filesRoot.replaceChildren(fragment);
        const input = state.filesRoot.querySelector('.freesia-gallery-file-search');
        if (input) {
            input.addEventListener('input', function () {
                state.fileSearch = input.value;
                const cursor = input.selectionStart;
                renderFiles();
                const nextInput = state.filesRoot.querySelector('.freesia-gallery-file-search');
                if (nextInput) {
                    nextInput.focus();
                    try { nextInput.setSelectionRange(cursor, cursor); } catch (error) { /* ignore */ }
                }
            });
        }
    }

    function scheduleRefresh(delay) {
        if (!state.started || !state.panel || state.page !== 'gallery') return;
        if (state.refreshTimer) window.clearTimeout(state.refreshTimer);
        state.refreshTimer = window.setTimeout(function () {
            state.refreshTimer = null;
            void refresh();
        }, Number.isFinite(delay) ? delay : 180);
    }

    function mountPanel(panel) {
        const welcomeRecent = panel.querySelector('.welcomeRecent');
        if (!welcomeRecent) return;
        const nativeList = Array.from(welcomeRecent.children).find(element =>
            element.classList.contains('recentChatList') && !element.classList.contains(GRID_CLASS)
        );
        if (!nativeList) return;

        state.panel = panel;
        state.welcomeRecent = welcomeRecent;
        state.nativeList = nativeList;
        state.nativeTitle = panel.querySelector('.recentChatsTitle');
        state.originalTitle = state.nativeTitle ? state.nativeTitle.textContent : 'Recent Chats';
        state.layoutSettings = readGallerySettings(getContext());
        state.galleryPage = 0;
        state.resizeHandler = function () {
            syncResponsiveLayoutControls();
            if (state.page === 'gallery' && state.grid && state.panel && !state.panel.classList.contains(NATIVE_CLASS)) {
                renderGallery(state.galleryGroups, state.source, state.lastError);
            }
        };
        window.addEventListener('resize', state.resizeHandler, { passive: true });

        const grid = createElement('div', 'recentChatList ' + GRID_CLASS);
        grid.setAttribute('role', 'list');
        nativeList.insertAdjacentElement('afterend', grid);
        state.grid = grid;

        const pagination = createElement('div', 'freesia-gallery-pagination');
        grid.insertAdjacentElement('afterend', pagination);
        state.paginationRoot = pagination;

        const detailRoot = createElement('section', 'freesia-gallery-detail');
        const filesRoot = createElement('section', 'freesia-gallery-files');
        welcomeRecent.append(detailRoot, filesRoot);
        state.detailRoot = detailRoot;
        state.filesRoot = filesRoot;

        const headerTitle = panel.querySelector('.welcomeHeaderTitle');
        if (headerTitle) {
            const titleGroup = createElement('div', 'freesia-gallery-title-group');
            const galleryTitle = createElement('span', 'freesia-gallery-title', '记录预览');
            titleGroup.append(galleryTitle);
            const nativeVersion = headerTitle.querySelector('.welcomeHeaderVersionDisplay');
            if (nativeVersion) titleGroup.append(nativeVersion.cloneNode(true));
            headerTitle.insertBefore(titleGroup, headerTitle.firstChild);
            state.titleGroup = titleGroup;
            state.title = galleryTitle;
            createViewToggle(headerTitle);
        }

        const header = panel.querySelector('.welcomeHeader');
        if (header) {
            createBackButton(header);
            const summary = createElement('small', 'freesia-gallery-summary', '');
            const shortcuts = header.querySelector('.welcomeShortcuts');
            header.insertBefore(summary, shortcuts || null);
            state.summary = summary;
        }

        panel.classList.add(ACTIVE_CLASS);
        state.page = 'gallery';
        setPage('gallery');
        void refresh();
    }

    function unmountPanel() {
        if (state.resizeHandler) {
            window.removeEventListener('resize', state.resizeHandler);
            state.resizeHandler = null;
        }
        if (state.requestController) {
            try { state.requestController.abort(); } catch (error) { /* ignore */ }
        }
        state.generation += 1;
        if (state.countObserver) state.countObserver.disconnect();
        state.countObserver = null;

        if (state.grid) state.grid.remove();
        if (state.paginationRoot) state.paginationRoot.remove();
        if (state.detailRoot) state.detailRoot.remove();
        if (state.filesRoot) state.filesRoot.remove();
        if (state.viewToggle) state.viewToggle.remove();
        if (state.backButton) state.backButton.remove();
        if (state.summary) state.summary.remove();
        if (state.titleGroup) state.titleGroup.remove();
        if (state.panel) {
            state.panel.classList.remove(ACTIVE_CLASS, NATIVE_CLASS, ...PAGE_CLASSES);
        }

        state.panel = null;
        state.welcomeRecent = null;
        state.nativeList = null;
        state.grid = null;
        state.paginationRoot = null;
        state.detailRoot = null;
        state.filesRoot = null;
        state.title = null;
        state.titleGroup = null;
        state.nativeTitle = null;
        state.originalTitle = null;
        state.backButton = null;
        state.viewToggle = null;
        state.viewToggleIcon = null;
        state.summary = null;
        state.page = 'gallery';
        state.galleryPage = 0;
        state.galleryGroups = [];
        state.galleryBaseOrder = new Map();
        state.selectedAvatar = '';
        state.detailCharacter = null;
        state.detailChats = [];
        state.fileSearch = '';
    }

    function syncPanel() {
        if (typeof document === 'undefined') return;
        if (!state.enabled) {
            if (state.panel) unmountPanel();
            return;
        }
        const panel = document.querySelector('#chat > .welcomePanel') || document.querySelector('#chat .welcomePanel');
        if (panel && panel !== state.panel) {
            unmountPanel();
            mountPanel(panel);
        } else if (!panel && state.panel) {
            unmountPanel();
        }
    }

    function observeChatRoot() {
        if (typeof document === 'undefined' || !window.MutationObserver) return;
        const chatRoot = document.getElementById('chat');
        if (!chatRoot) {
            if (document.body) {
                state.waitObserver = new window.MutationObserver(function () {
                    if (document.getElementById('chat')) {
                        state.waitObserver.disconnect();
                        state.waitObserver = null;
                        observeChatRoot();
                    }
                });
                state.waitObserver.observe(document.body, { childList: true, subtree: true });
            }
            return;
        }

        state.observer = new window.MutationObserver(function (records) {
            const changed = records.some(record => {
                const nodes = Array.from(record.addedNodes).concat(Array.from(record.removedNodes));
                return nodes.some(node => node.nodeType === 1
                    && (node.matches('.welcomePanel') || (node.querySelector && node.querySelector('.welcomePanel'))));
            });
            if (changed) syncPanel();
        });
        state.observer.observe(chatRoot, { childList: true });
        syncPanel();
    }

    function subscribeContextEvents() {
        const context = getContext();
        const source = context && context.eventSource;
        const types = context && (context.eventTypes || context.event_types);
        if (!source || typeof source.on !== 'function' || !types) return;

        ['APP_READY', 'CHAT_CHANGED', 'CHAT_RENAMED', 'CHAT_DELETED', 'CHARACTER_RENAMED', 'CHARACTER_DELETED'].forEach(name => {
            const type = types[name];
            if (!type) return;
            const handler = () => scheduleRefresh(220);
            source.on(type, handler);
            state.eventCleanups.push(function () {
                if (typeof source.off === 'function') source.off(type, handler);
                else if (typeof source.removeListener === 'function') source.removeListener(type, handler);
            });
        });
    }

    function start() {
        if (state.started || !state.enabled || typeof document === 'undefined') return window[GLOBAL_NAME];
        state.started = true;
        if (!document.getElementById(STYLE_ID)) {
            const style = createElement('style');
            style.id = STYLE_ID;
            style.textContent = CSS;
            (document.head || document.documentElement).append(style);
        }
        observeChatRoot();
        observeNativeSettingsPopups();
        subscribeContextEvents();
        return window[GLOBAL_NAME];
    }

    function stop() {
        state.started = false;
        if (state.settingsPopupObserver) state.settingsPopupObserver.disconnect();
        state.settingsPopupObserver = null;
        clearNativeSettingsPopup();
        closeAllGreetingsDialogs();
        if (state.observer) state.observer.disconnect();
        if (state.waitObserver) state.waitObserver.disconnect();
        state.observer = null;
        state.waitObserver = null;
        if (state.refreshTimer) window.clearTimeout(state.refreshTimer);
        state.refreshTimer = null;
        state.eventCleanups.forEach(cleanup => {
            try { cleanup(); } catch (error) { /* ignore */ }
        });
        state.eventCleanups = [];
        unmountPanel();
        const style = document.getElementById(STYLE_ID);
        if (style) style.remove();
        return true;
    }

    const api = {
        version: VERSION,
        start: start,
        stop: stop,
        refresh: refresh,
        toggleView: toggleView,
        setEnabled: function (enabled) {
            const next = Boolean(enabled);
            if (state.enabled === next) return next;
            state.enabled = next;
            if (!next) stop();
            else start();
            return next;
        },
        openDetail: openDetail,
        openFiles: function () { setPage('files'); renderFiles(); },
        getSettings: function () { return Object.assign({}, state.settings); },
        getLayoutSettings: function () { return Object.assign({}, state.layoutSettings); },
        setLayoutSettings: function (settings) {
            if (!settings || typeof settings !== 'object') return false;
            const columns = parseInt(settings.columns, 10);
            const rows = parseInt(settings.rows, 10);
            const displayMode = settings.displayMode;
            if (settings.columns !== undefined && ![2, 3, 4].includes(columns)) return false;
            if (settings.rows !== undefined && (!Number.isInteger(rows) || rows < 1 || rows > MAX_GALLERY_ROWS)) return false;
            if (settings.displayMode !== undefined && !['chatted', 'all'].includes(displayMode)) return false;
            const displayModeChanged = settings.displayMode !== undefined && displayMode !== state.layoutSettings.displayMode;
            state.layoutSettings = {
                columns: settings.columns === undefined ? state.layoutSettings.columns : columns,
                rows: settings.rows === undefined ? state.layoutSettings.rows : rows,
                displayMode: settings.displayMode === undefined ? state.layoutSettings.displayMode : displayMode,
            };
            syncResponsiveLayoutControls();
            if (state.columnsSelect) state.columnsSelect.value = String(state.layoutSettings.columns);
            if (state.rowsSelect) state.rowsSelect.value = String(state.layoutSettings.rows);
            if (state.displayModeSelect) state.displayModeSelect.value = state.layoutSettings.displayMode;
            state.galleryPage = 0;
            saveGallerySettings();
            if (displayModeChanged && state.panel) void refresh();
            else renderGallery(state.galleryGroups, state.source, state.lastError);
            return Object.assign({}, state.layoutSettings);
        },
        getPage: function () { return state.page; },
        _groupCharacterChats: groupCharacterChats,
        _groupFallbackChats: groupFallbackChats,
        _orderPinnedCharacters: orderPinnedCharacters,
    };

    window[GLOBAL_NAME] = api;
    return api;
}
/* TLE_GALLERY_HOME_END */

  /* TLE_SESSION_PAGE_REGISTRY_START */
  const TLESessionPageRegistryBundle = (() => {
  function createSessionPageRegistry(options = {}) {
    const pages = new Map();
    const listeners = new Set();
    const idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
    const ownerPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
    const onError = typeof options.onError === 'function' ? options.onError : () => {};
    let destroyed = false;
  
    function fail(message) {
      return new Error('[TLE Session Page Registry] ' + message);
    }
  
    function assertAlive() {
      if (destroyed) throw fail('Registry 已销毁。');
    }
  
    function assertSignal(signal) {
      if (!signal || typeof signal.aborted !== 'boolean' ||
          typeof signal.addEventListener !== 'function' ||
          typeof signal.removeEventListener !== 'function') {
        throw fail('模块页面必须绑定有效的生命周期 AbortSignal。');
      }
      if (signal.aborted) throw fail('模块生命周期已结束，不能注册页面。');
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
        ownerId: page.ownerId,
      });
    }
  
    function list() {
      return Object.freeze([...pages.values()].sort(comparePages).map(snapshot));
    }
  
    function report(error, details = {}) {
      try {
        onError(error instanceof Error ? error : new Error(String(error)), details);
      } catch {}
    }
  
    function emit(type, page) {
      const event = Object.freeze({
        type,
        page: snapshot(page),
        pages: list(),
      });
      for (const listener of [...listeners]) {
        if (!listener.active) continue;
        try {
          listener.handler(event);
        } catch (error) {
          report(error, { type: 'listener', ownerId: listener.ownerId, pageId: page.id });
        }
      }
    }
  
    function normalize(input, ownerId, legacy) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw fail('页面定义必须是对象。');
      }
      const id = String(input.id || '').trim();
      const label = String(input.label || '').trim();
      const order = input.order === undefined ? 100 : Number(input.order);
      const mount = input.mount === undefined ? null : input.mount;
      const onActivate = input.onActivate === undefined ? null : input.onActivate;
      const onDeactivate = input.onDeactivate === undefined ? null : input.onDeactivate;
  
      if (!idPattern.test(id)) throw fail('无效页面 ID：' + id);
      if (!label || label.length > 32) throw fail('页面标签必须为 1–32 个字符：' + id);
      if (!Number.isFinite(order)) throw fail('页面顺序必须是有限数字：' + id);
      if (!legacy && typeof mount !== 'function') throw fail('模块页面必须提供 mount(container)：' + id);
      if (mount !== null && typeof mount !== 'function') throw fail('页面 mount 必须是函数：' + id);
      if (onActivate !== null && typeof onActivate !== 'function') throw fail('页面 onActivate 必须是函数：' + id);
      if (onDeactivate !== null && typeof onDeactivate !== 'function') throw fail('页面 onDeactivate 必须是函数：' + id);
  
      return {
        id,
        label,
        order,
        visible: input.visible !== false,
        ownerId,
        legacy,
        mount,
        onActivate,
        onDeactivate,
      };
    }
  
    function registerInternal(input, ownerId, signal = null, legacy = false) {
      assertAlive();
      if (signal) assertSignal(signal);
      const page = normalize(input, ownerId, legacy);
      if (pages.has(page.id)) throw fail('页面 ID 已注册：' + page.id);
      pages.set(page.id, page);
  
      let active = true;
      const unregister = () => {
        if (!active) return false;
        active = false;
        signal?.removeEventListener('abort', unregister);
        if (pages.get(page.id) !== page) return false;
        pages.delete(page.id);
        emit('unregistered', page);
        return true;
      };
      page.unregister = unregister;
      signal?.addEventListener('abort', unregister, { once: true });
      emit('registered', page);
      return unregister;
    }
  
    function unregisterInternal(ownerId, id) {
      assertAlive();
      const normalizedId = String(id || '');
      const page = pages.get(normalizedId);
      if (!page) return false;
      if (page.ownerId !== ownerId) {
        throw fail('模块 ' + ownerId + ' 不能注销其他模块的页面：' + normalizedId);
      }
      const remove = page.unregister;
      if (typeof remove === 'function') return remove();
      pages.delete(normalizedId);
      emit('unregistered', page);
      return true;
    }
  
    function setVisibleInternal(ownerId, id, visible) {
      assertAlive();
      const normalizedId = String(id || '');
      const page = pages.get(normalizedId);
      if (!page) return false;
      if (page.ownerId !== ownerId) {
        throw fail('模块 ' + ownerId + ' 不能修改其他模块的页面：' + normalizedId);
      }
      const next = Boolean(visible);
      if (page.visible === next) return true;
      page.visible = next;
      emit('visibility', page);
      return true;
    }
  
    function subscribeInternal(handler, signal = null, ownerId = 'core') {
      assertAlive();
      if (typeof handler !== 'function') throw fail('页面订阅处理器必须是函数。');
      if (signal) assertSignal(signal);
      const listener = { handler, ownerId, active: true };
      listeners.add(listener);
      const unsubscribe = () => {
        if (!listener.active) return false;
        listener.active = false;
        listeners.delete(listener);
        signal?.removeEventListener('abort', unsubscribe);
        return true;
      };
      signal?.addEventListener('abort', unsubscribe, { once: true });
      return unsubscribe;
    }
  
    function createModuleView({ id, signal } = {}) {
      assertAlive();
      const ownerId = String(id || '').trim();
      if (!ownerPattern.test(ownerId)) throw fail('无效模块 ID：' + ownerId);
      assertSignal(signal);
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
          const page = pages.get(String(pageId || ''));
          return page ? snapshot(page) : null;
        },
        list,
        subscribe(handler) {
          return subscribeInternal(handler, signal, ownerId);
        },
      });
    }
  
    function mountUI(panel, uiOptions = {}) {
      assertAlive();
      if (!panel || typeof panel.querySelector !== 'function') throw fail('会话侠面板无效。');
      const nav = panel.querySelector('.tle-chat-tools-tabs');
      const doc = panel.ownerDocument;
      if (!nav || !doc?.createElement) throw fail('会话侠页面导航容器不存在。');
      const dynamicSections = new Map();
      let uiDestroyed = false;
  
      function removeDynamic(id, record) {
        if (String(uiOptions.getActivePage?.() || '') === id) {
          try { record.page?.onDeactivate?.(); }
          catch (error) { report(error, { type: 'page-deactivate', pageId: id }); }
        }
        try { record.cleanup?.(); } catch (error) { report(error, { type: 'page-cleanup', pageId: id }); }
        record.section.remove();
        dynamicSections.delete(id);
      }
  
      function setActive(pageId) {
        const id = String(pageId || '');
        const page = pages.get(id);
        if (!page || !page.visible) return false;
        nav.querySelectorAll('[data-chat-tools-tab]').forEach(button => {
          const active = button.dataset.chatToolsTab === id;
          button.classList.toggle('active', active);
          button.setAttribute('aria-pressed', String(active));
        });
        panel.querySelectorAll('[data-chat-tools-page]').forEach(section => {
          section.hidden = section.dataset.chatToolsPage !== id;
        });
        panel.dataset.page = id;
        return true;
      }
  
      function render() {
        if (uiDestroyed) return;
        const ordered = [...pages.values()].sort(comparePages);
        const ids = new Set(ordered.map(page => page.id));
  
        for (const [id, record] of [...dynamicSections]) {
          if (!ids.has(id)) removeDynamic(id, record);
        }
  
        const oldButtons = new Map(
          [...nav.querySelectorAll('[data-chat-tools-tab]')].map(button => [button.dataset.chatToolsTab, button])
        );
        const buttons = [];
        for (const page of ordered) {
          let button = oldButtons.get(page.id);
          if (!button) button = doc.createElement('button');
          button.type = 'button';
          button.className = 'menu_button tle-chat-tools-tab';
          button.dataset.chatToolsTab = page.id;
          button.textContent = page.label;
          button.hidden = !page.visible;
          buttons.push(button);
  
          let section = [...panel.querySelectorAll('[data-chat-tools-page]')]
            .find(item => item.dataset.chatToolsPage === page.id);
          if (!section) {
            section = doc.createElement('section');
            section.className = 'tle-chat-tools-page';
            section.dataset.chatToolsPage = page.id;
            section.hidden = true;
            panel.appendChild(section);
            if (!page.legacy) {
              const record = { section, cleanup: null, page };
              dynamicSections.set(page.id, record);
              try {
                const cleanup = page.mount(section);
                if (cleanup !== undefined && typeof cleanup !== 'function') {
                  throw fail('页面 mount 必须返回清理函数或 undefined：' + page.id);
                }
                record.cleanup = cleanup || null;
              } catch (error) {
                section.dataset.tlePageMountError = '';
                section.textContent = '此页面暂时无法加载。';
                report(error, { type: 'page-mount', pageId: page.id, ownerId: page.ownerId });
              }
            } else {
              report(fail('Core 内置页面缺少对应容器：' + page.id), { type: 'legacy-page-missing', pageId: page.id });
            }
          }
        }
        nav.replaceChildren(...buttons);
  
        const activeId = String(uiOptions.getActivePage?.() || '');
        const activePage = pages.get(activeId);
        if (!activePage || !activePage.visible) {
          const fallback = ordered.find(page => page.visible)?.id || '';
          if (fallback) uiOptions.onFallback?.(fallback);
        }
        const currentId = String(uiOptions.getActivePage?.() || '');
        if (currentId) setActive(currentId);
        else {
          nav.querySelectorAll('[data-chat-tools-tab]').forEach(button => {
            button.classList.remove('active');
            button.setAttribute('aria-pressed', 'false');
          });
          panel.querySelectorAll('[data-chat-tools-page]').forEach(section => { section.hidden = true; });
        }
      }
  
      const unsubscribe = subscribeInternal(render);
      render();
      return Object.freeze({
        render,
        setActive,
        destroy() {
          if (uiDestroyed) return false;
          uiDestroyed = true;
          unsubscribe();
          for (const [id, record] of [...dynamicSections]) removeDynamic(id, record);
          nav.replaceChildren();
          return true;
        },
      });
    }
  
    const service = Object.freeze({ createModuleView });
  
    const core = Object.freeze({
      register(definition) {
        return registerInternal(definition, 'core', null, true);
      },
      unregister(id) {
        return unregisterInternal('core', id);
      },
      setVisible(id, visible) {
        return setVisibleInternal('core', id, visible);
      },
      get(id) {
        return pages.get(String(id || '')) || null;
      },
      list,
      subscribe(handler) {
        return subscribeInternal(handler, null, 'core');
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
      get destroyed() { return destroyed; },
    });
  
    return Object.freeze({ service, core });
  }
  
    return { createSessionPageRegistry };
  })();
  /* TLE_SESSION_PAGE_REGISTRY_END */

  const sessionPageRegistry = TLESessionPageRegistryBundle.createSessionPageRegistry({
    onError(error, details = {}) {
      rememberDiagnosticError('session-pages-' + (details.type || 'runtime'),
        error?.message || error, details.ownerId || details.pageId || 'session-pages');
    },
  });
  sessionPageRegistry.core.register({
    id: 'recent', label: '最近聊天', order: 20,
    onActivate() {
      state.chatTools.recent.loading = false;
      void refreshRecentChats();
    },
  });
  function getDefaultSessionPage() {
    return sessionPageRegistry.core.get('session.floor')?.visible ? 'session.floor' : 'recent';
  }

  const chatContextLifecycleListeners = new Set();

  function emitChatContextLifecycle(type) {
    let snapshot = null;
    try { snapshot = getActiveChatActionContext(); } catch {}
    const event = Object.freeze({ type, chatKey: snapshot?.chatKey || null });
    for (const listener of [...chatContextLifecycleListeners]) {
      try { listener(event); }
      catch (error) { rememberDiagnosticError('chat-context-lifecycle', error?.message || error, 'chat-context'); }
    }
  }

  const coreModuleServices = Object.freeze({

    'session-pages': sessionPageRegistry.service,
    'chat-context': Object.freeze({
      createModuleView({ signal } = {}) {
        if (!signal || typeof signal.addEventListener !== 'function' || signal.aborted) throw new Error('Chat Context 必须绑定有效的模块 AbortSignal。');
        const assertActive = () => { if (signal.aborted) throw new Error('Chat Context 模块服务引用已失效。'); };
        return Object.freeze({
          getActive() {
            assertActive();
            const snapshot = getActiveChatActionContext();
            if (!snapshot) return null;
            const chat = snapshot.chat.map(message => {
              const extra = message?.extra && typeof message.extra === 'object' ? message.extra : {};
              const genId = extra.gen_id ?? message?.gen_id ?? '';
              const sendDate = message?.send_date ?? message?.sendDate ?? extra.send_date ?? '';
              return Object.freeze({is_system:message?.is_system,is_user:message?.is_user,mes:message?.mes??message?.message??'',message:message?.message??'',name:message?.name??message?.name2??'',name2:message?.name2??'',send_date:sendDate,sendDate:message?.sendDate??'',gen_id:genId,extra:Object.freeze({gen_id:genId,send_date:sendDate})});
            });
            return Object.freeze({chatKey:snapshot.chatKey,lastMessageId:snapshot.lastMessageId,chat:Object.freeze(chat)});
          },
          getCurrentRole(){assertActive();const context=HOST_WIN.SillyTavern?.getContext?.();if(!context||context.groupId!=null)return null;const character=context.characters?.[context.characterId];return character?.avatar?Object.freeze({key:String(character.avatar),name:String(character.name||'未命名角色')}):null;},
          isGenerating(){assertActive();return isNativeGenerationVisible();},
          executeSlashCommand(command,expectedChatKey){
            assertActive();const snapshot=getActiveChatActionContext();
            if(!snapshot)throw new Error('请先进入一个角色或群聊。');
            if(expectedChatKey&&snapshot.chatKey!==expectedChatKey)throw new Error('聊天已切换，已取消操作。');
            return executeTLESlashCommand(String(command||''),snapshot.context);
          },
          subscribeLifecycle(handler){
            assertActive();if(typeof handler!=='function')throw new Error('Chat Context 生命周期处理器必须是函数。');
            let active=true;const cleanups=[];
            const deliver=event=>{if(!active||signal.aborted)return;try{handler(event);}catch(error){rememberDiagnosticError('chat-context-lifecycle-handler',error?.message||error,'chat-context');}};
            chatContextLifecycleListeners.add(deliver);
            const context=HOST_WIN.SillyTavern?.getContext?.(),source=context?.eventSource,types=context?.eventTypes||context?.event_types;
            if(source&&typeof source.on==='function'&&types){
              const seen=new Set();
              for(const key of ['CHAT_CHANGED','CHAT_LOADED']){
                const eventType=types[key];if(typeof eventType!=='string'||!eventType||seen.has(eventType))continue;seen.add(eventType);
                const sourceHandler=()=>{let snapshot=null;try{snapshot=getActiveChatActionContext();}catch{}deliver(Object.freeze({type:key==='CHAT_CHANGED'?'chat-changed':'chat-loaded',chatKey:snapshot?.chatKey||null}));};
                try{source.on(eventType,sourceHandler);cleanups.push(()=>{const remove=source.removeListener||source.off;if(typeof remove==='function')remove.call(source,eventType,sourceHandler);});}
                catch(error){rememberDiagnosticError('chat-context-lifecycle-subscribe',error?.message||error,'chat-context');}
              }
            }
            const unsubscribe=()=>{if(!active)return false;active=false;chatContextLifecycleListeners.delete(deliver);for(const cleanup of cleanups.splice(0).reverse()){try{cleanup();}catch{}}signal.removeEventListener('abort',unsubscribe);return true;};
            signal.addEventListener('abort',unsubscribe,{once:true});return unsubscribe;
          }
        });
      }
    }),
    'native-navigation': Object.freeze({
      createModuleView({ signal } = {}) {
        if (!signal || typeof signal.addEventListener !== 'function' || signal.aborted) {
          throw new Error('Native Navigation 必须绑定有效的模块 AbortSignal。');
        }
        const assertActive = () => { if (signal.aborted) throw new Error('Native Navigation 模块服务引用已失效。'); };
        return Object.freeze({
          openExtensionsPanel() {
            assertActive();
            const target = HOST_DOC.querySelector('#extensions_settings');
            const drawer = target?.closest('.drawer');
            if (!drawer?.querySelector(':scope > .drawer-toggle')) return false;
            openNativePanelForInfo('extensions');
            return true;
          },
          openCharacterWorldBook() {
            assertActive();
            const current = HOST_WIN.SillyTavern?.getContext?.();
            if (!current || current.groupId != null) return false;
            openCharacterWorldBook();
            return true;
          },
        });
      },
    }),
    'resource-catalog': Object.freeze({
      createModuleView({ signal }) {
        const assertSignal = suppliedSignal => {
          if (suppliedSignal !== signal) {
            throw new Error('Resource Catalog 必须接收调用模块自己的 AbortSignal。');
          }
          if (signal?.aborted) throw new Error('Resource Catalog 模块服务引用已失效。');
        };
        return Object.freeze({
          list(id, options = {}) {
            assertSignal(options?.signal);
            return quickCatalog(String(id || ''), options?.mount !== false, signal);
          },
          listForManagement(id, suppliedSignal) {
            assertSignal(suppliedSignal);
            return quickManagerCatalog(String(id || ''), signal);
          },
          applyChoice(id, item, suppliedSignal) {
            assertSignal(suppliedSignal);
            return applyQuickChoice(String(id || ''), item, signal);
          },
          readGroups(id, suppliedSignal) {
            assertSignal(suppliedSignal);
            return readQuickGroupModule(String(id || ''));
          },
          writeGroups(id, groups, assignments, suppliedSignal) {
            assertSignal(suppliedSignal);
            return writeQuickGroupModule(String(id || ''), groups, assignments);
          },
          readBackup(suppliedSignal) {
            assertSignal(suppliedSignal);
            return readQuickGroupBackup();
          },
          replaceBackup(raw, suppliedSignal) {
            assertSignal(suppliedSignal);
            return replaceQuickGroupBackup(raw);
          },
          groupModules(suppliedSignal) {
            assertSignal(suppliedSignal);
            return ORGANIZER_GROUP_MODULES.map(item => ({ id: item.id, title: item.title }));
          },
        });
      },
    }),
    'quick-ui': Object.freeze({
      createModuleView({ signal } = {}) {
        if (!signal || typeof signal.addEventListener !== 'function' || signal.aborted) {
          throw new Error('Quick UI 必须绑定有效的模块 AbortSignal。');
        }
        const assertActive = () => { if (signal.aborted) throw new Error('Quick UI 模块服务引用已失效。'); };
        return Object.freeze({
          node(...args) { assertActive(); return quickNode(...args); },
          button(...args) { assertActive(); return quickButton(...args); },
          select(id) { assertActive(); return quickSelect(String(id || '')); },
          withWorldInfoControl(action) { assertActive(); return withQuickWorldInfoControl(action); },
          withThemeControl(action) { assertActive(); return withQuickThemeControl(action); },
          modelSelects() { assertActive(); return quickModelSelects(); },
          makePanel(...args) { assertActive(); return makeQuickPanel(...args); },
          closePanel(...args) { assertActive(); return closeQuickPanel(...args); },
          isCurrentPanel(panel) { assertActive(); return quickPanel === panel; },
          getCurrentPanelModule() { assertActive(); return quickPanel?.module || null; },
          closeOwnedPanel(prefix) { if (quickPanel?.module?.startsWith(String(prefix || ''))) closeQuickPanel(false); },
          closeChatTools() { assertActive(); return closeChatTools(false); },
          importScript(path) { assertActive(); return quickImport(String(path || '')); },
          nextSequence() { assertActive(); return ++quickSequence; },
        });
      },
    }),
  });

  const moduleKernel = TLEModuleKernelBundle.createModuleKernel({
    coreVersion: '0.3.373',
    AbortController: HOST_WIN.AbortController,
    host: { scriptWindow: SCRIPT_WIN, window: HOST_WIN, document: HOST_DOC },
    services: coreModuleServices,
    storage: (() => { try { return HOST_WIN.localStorage; } catch { return null; } })(),
    onError(error, details = {}) {
      rememberDiagnosticError('module-' + (details.type || 'runtime'), error?.message || error, details.id || 'module-kernel');
    },
  });

  const moduleChannel = HOST_WIN.__TLE_REMOTE_LOADER_DIAGNOSTICS__?.channel === 'test' ? 'test' : 'stable';
  const ROOT = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
  const moduleManifestUrl = moduleChannel === 'test'
    ? ROOT + 'main/modules/test.json'
    : ROOT + 'main/modules/stable-v2.json';
  const moduleLoader = TLEModuleLoaderBundle.createModuleLoader({
    kernel: moduleKernel,
    channel: moduleChannel,
    manifestUrl: moduleManifestUrl,
    onVerifiedModuleSource: (url, id, version) => performanceSampler.registerVerifiedModuleSource(url, id, version),
    fetch: typeof HOST_WIN.fetch === 'function' ? HOST_WIN.fetch.bind(HOST_WIN) : null,
    indexedDB: HOST_WIN.indexedDB,
    crypto: HOST_WIN.crypto,
    URL: HOST_WIN.URL,
    Blob: HOST_WIN.Blob,
    AbortController: HOST_WIN.AbortController,
    TextEncoder: HOST_WIN.TextEncoder,
    setTimeout: HOST_WIN.setTimeout.bind(HOST_WIN),
    clearTimeout: HOST_WIN.clearTimeout.bind(HOST_WIN),
    onError(error, details = {}) {
      rememberDiagnosticError('module-loader-' + (details.type || 'runtime'), error?.message || error, details.id || 'module-loader');
    },
    fallbackModules: [{
      id: 'avatar.hd',
      name: 'HD Avatar Engine',
      version: '0.0.0',
      apiVersion: 1,
      parentId: null,
      dependencies: [],
      permissions: ['host:script-window', 'host:window', 'host:document'],
      settingsSchemaVersion: 1,
      enabledByDefault: true,
      init(context) {
        const engine = createTLEHDAvatarEngine(context.host.scriptWindow, context.host.window, context.host.document);
        hdAvatarEngine = engine;
        return {
          api: engine,
          destroy() {
            try { engine?.stop?.(); }
            finally { if (hdAvatarEngine === engine) hdAvatarEngine = null; }
          },
        };
      },
    }],
  });


  function destroy() {
    if (state.destroyed) return;
    performanceSampler.destroy();
    if (HOST_WIN[PERFORMANCE_SAMPLER_KEY] === performanceSampler) delete HOST_WIN[PERFORMANCE_SAMPLER_KEY];
    /* TLE_GALLERY_MODULE_DESTROY_START */
    for (const unsubscribe of galleryModuleEventCleanups.splice(0)) {
      try { unsubscribe(); } catch {}
    }
    /* TLE_GALLERY_MODULE_DESTROY_END */
    try { moduleLoader.destroy(); } catch (error) { console.error('[TLE Module Loader] 卸载模块加载器失败。', error); }
    try { moduleKernel.destroy(); } catch (error) { console.error('[TLE Module Kernel] 卸载模块失败。', error); }
    try { state.chatTools.pageRegistryUI?.destroy(); } catch (error) {
      console.warn('[TLE Session] 卸载页面注册 UI 失败。', error);
    }
    state.chatTools.pageRegistryUI = null;
    try { sessionPageRegistry.core.destroy(); } catch (error) {
      console.warn('[TLE Session] 卸载页面注册表失败。', error);
    }
    try { galleryHome?.stop(); } catch (error) { console.warn('[TLE Gallery] 卸载画廊失败', error); }
    galleryHome = null;
    hdAvatarEngine = null;

    // Stop every observer/listener before moving DOM back. Otherwise the observer can
    // see the restoration itself and immediately re-apply the engine workspace.
    state.destroyed = true;
    navEdgeSwipeAbort?.abort();
    navEdgeSwipeAbort = null;
    if (state.floorZeroClearanceFrame) HOST_WIN.cancelAnimationFrame(state.floorZeroClearanceFrame);
    state.floorZeroClearanceFrame = 0;
    clearFloorZeroClearance();
    closeQuickPanel(false);
    closeChatTools(false);
    optionalCleanup();
    for (const unsubscribe of chatFadeModuleEventCleanups.splice(0)) {
      try { unsubscribe(); } catch {}
    }
    try { chatFadeEngine?.destroy?.(); } catch (error) {
      console.error('[TLE Fade] Engine cleanup failed.', error);
    }
    chatFadeEngine = null;
    chatFadeEngineOwner = 'none';
    search.observer?.disconnect();
    state.organizerObserver?.disconnect();
    state.organizerObserver = null;
    search.jumpAbort?.abort();
    HOST_WIN.clearTimeout(search.refreshTimer);
    HOST_WIN.clearTimeout(search.renderTimer);
    clearSearchHighlight();
    search.controls.clear();
    state.globalSearchIndex = [];
    search.matches = [];
    state.observer?.disconnect();
    state.themeObserver?.disconnect();
    state.panelObserver?.disconnect();
    state.character?.detailObserver?.disconnect();
    state.chatShortcutObserver?.disconnect();
    if (state.chatShortcutFrame) HOST_WIN.cancelAnimationFrame(state.chatShortcutFrame);
    for (const unsubscribe of chatScrollBottomModuleEventCleanups.splice(0)) {
      try { unsubscribe(); } catch {}
    }
    try { chatScrollBottomEngine?.destroy?.(); } catch (error) {
      console.error('[TLE Scroll Bottom] Engine cleanup failed.', error);
    }
    chatScrollBottomEngine = null;
    chatScrollBottomEngineOwner = 'none';
    state.abort.abort();
    state.diagnosticAbort?.abort();
    state.diagnosticAbort = null;
    state.diagnosticButtonObserver?.disconnect();
    state.diagnosticButtonObserver = null;
    if (state.diagnosticButtonRepairFrame) HOST_WIN.cancelAnimationFrame(state.diagnosticButtonRepairFrame);
    state.diagnosticButtonRepairFrame = 0;

    // Restore all native DOM nodes before removing the engine stylesheet.
    for (const key of [...foldRecords.keys()]) removeNativeFold(key);
    restoreCharacterWorkspace();
    restorePresetWorkspace();

    HOST_WIN.cancelAnimationFrame(state.layoutFrame);
    HOST_DOC.querySelectorAll('#top-settings-holder > .drawer > .tle-drawer-label, #top-settings-holder > .tle-sidebar-info').forEach(node => node.remove());
    state.navEntry?.remove();
    state.organizerEntry?.remove();
    state.mobileNav.toggle?.remove();
    state.workspaceHeader?.remove();
    state.globalSearchPanel?.remove();
    HOST_DOC.body.classList.remove('tle-global-search-open', 'tle-quick-modal-open');
    HOST_DOC.body.removeAttribute('data-tle-external-surface');
    HOST_DOC.body.removeAttribute('data-tle-search-available');
    HOST_DOC.body.removeAttribute('data-tle-compat-layer-repair');
    HOST_DOC.body.removeAttribute('data-tle-compat-nav-repair');
    HOST_DOC.body.removeAttribute('data-tle-compat-structure-repair');
    HOST_DOC.body.removeAttribute('data-tle-compat-panel-bg');
    HOST_DOC.body.removeAttribute('data-tle-compat-panel-bg-mode');
    HOST_DOC.body.style.removeProperty('--tle-compat-panel-bg-custom');
    HOST_DOC.body.removeAttribute('data-tle-compat-nav-text');
    HOST_DOC.body.style.removeProperty('--tle-nav-text-color');
    HOST_DOC.body.style.removeProperty('--tle-nav-icon-opacity');
    state.chatShortcut?.remove();
    state.chatTools.button?.remove();
    state.chatTools.panel?.remove();
    try { state.diagnosticButton?.hidePopover?.(); } catch {}
    state.diagnosticButton?.remove();
    const debuggerPanel = HOST_DOC.getElementById(DEBUGGER_ID);
    try { if (debuggerPanel?.open) debuggerPanel.close(); } catch {}
    debuggerPanel?.remove();
    state.panel?.remove();
    state.style?.remove();
    delete HOST_DOC.body.dataset.tleNav;
    delete HOST_DOC.body.dataset.tleOverlay;
    delete HOST_DOC.body.dataset.tleDocked;
    delete HOST_DOC.body.dataset.tleCompact;
    HOST_DOC.body.style.removeProperty('--tle-half-rows');
    HOST_DOC.body.style.removeProperty('--tle-requested-width');
    HOST_DOC.body.style.removeProperty('--tle-rows');

    if (HOST_WIN[INSTANCE_KEY] === api) delete HOST_WIN[INSTANCE_KEY];
    console.info('[Tavern Layout Engine] 已完整卸载：原生 DOM、导航结构、样式与布局变量均已恢复。');
  }

  const api = {
    modules: moduleKernel,
    moduleLoader,
    moduleApiVersion: moduleKernel.apiVersion,
    version: '0.3.373',
    ready: false,
    destroy,
    state,
    emergencyRestore,
    restorePresetWorkspace,
    restoreCharacterWorkspace,
    applyCharacterWorkspace,
    hostWindow: HOST_WIN,
    hostDocument: HOST_DOC,
  };
  HOST_WIN[INSTANCE_KEY] = api;

  HOST_DOC.addEventListener('click', event => {
    if (event.target.closest?.('#top-settings-holder .drawer-toggle, #openai_settings, #user-settings-block')) {
      HOST_WIN.requestAnimationFrame(applyOptionalFolds);
    }
  }, { capture: true, signal: state.abort.signal });
  HOST_DOC.addEventListener('click', onClickCapture, { capture: true, signal: state.abort.signal });
  HOST_DOC.addEventListener('tle-session-shortcuts-config-change', queueChatShortcutRefresh, { signal: state.abort.signal });
  HOST_DOC.addEventListener('click', onClick, { signal: state.abort.signal });
  HOST_DOC.addEventListener('click', queueChatShortcutRefresh, { signal: state.abort.signal });
  HOST_DOC.addEventListener('keydown', queueChatShortcutRefresh, { signal: state.abort.signal });
  // Passive observation only: record hit-target and propagation outcomes for native
  // sidebar clicks without preventing, stopping, or replaying any host interaction.
  HOST_WIN.addEventListener('pointerdown', recordNavigationPointerDown, { capture: true, passive: true, signal: state.abort.signal });
  HOST_WIN.addEventListener('click', recordNavigationClickCapture, { capture: true, passive: true, signal: state.abort.signal });
  HOST_DOC.addEventListener('click', recordNavigationClickDocumentBubble, { passive: true, signal: state.abort.signal });
  HOST_WIN.addEventListener('click', recordNavigationClickWindowBubble, { passive: true, signal: state.abort.signal });
  const isRoutineChatNode = node =>
    node?.nodeType === 1 &&
    (node.matches?.('.mes, #show_more_messages, #tle-scroll-bottom') ||
     node.closest?.('.mes'));
  const hasElementMatching = (nodes, predicate) => {
    if (!nodes) return false;
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index];
      if (node?.nodeType === 1 && predicate(node)) return true;
    }
    return false;
  };
  const hasRelevantMutationNode = (record, predicate) =>
    hasElementMatching(record.addedNodes, predicate) ||
    hasElementMatching(record.removedNodes, predicate);
  const isRelevantChatMutationNode = node =>
    !isRoutineChatNode(node) && !isTleOwnedOverlayElement(node);
  const isRelevantBodyMutationNode = node => !isTleOwnedOverlayElement(node);

  state.chatShortcutObserver = new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.chat-shortcut.body', records => {
    if (state.destroyed) return;

    let relevant = false;
    for (const record of records) {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;

      // Keep all existing Tavern modal/drawer detection paths intact.
      if (target?.matches?.(CHAT_SHORTCUT_OVERLAY_SELECTOR) ||
          target?.closest?.(CHAT_SHORTCUT_OVERLAY_SELECTOR)) {
        relevant = true;
        break;
      }

      // Ignore TLE-owned surfaces and their internal state changes.
      if (target && isTleOwnedOverlayElement(target)) continue;

      // Ordinary chat message rendering is frequent and cannot create the
      // body-level full-screen app shell this detector is looking for.
      if (target?.closest?.('#form_sheld')) continue;
      if (target?.closest?.('#chat')) {
        if (record.type === 'attributes' || target.closest?.('.mes')) continue;
        if (hasRelevantMutationNode(record, isRelevantChatMutationNode)) {
          relevant = true;
          break;
        }
        continue;
      }

      if (record.type === 'attributes') {
        if (target) {
          relevant = true;
          break;
        }
        continue;
      }

      if (record.type === 'childList' &&
          hasRelevantMutationNode(record, isRelevantBodyMutationNode)) {
        relevant = true;
        break;
      }
    }

    if (relevant) queueChatShortcutRefresh();
  }));

  state.chatShortcutObserver.observe(HOST_DOC.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
  });
  HOST_DOC.addEventListener('change', (event) => {
    if (event.target?.matches?.('#themes') && compatibilityStructureRepair) {
      setCompatibilityStructureRepair(false);
    }

    const autoUpdateInput = event.target.closest?.('[data-tle-setting="auto-update"]');
    if (autoUpdateInput) {
      const loader = getStableLoader();
      if (typeof loader?.setAutoUpdateEnabled === 'function') {
        try { loader.setAutoUpdateEnabled(autoUpdateInput.checked); }
        catch (error) { console.error('[TLE] 自动更新设置保存失败', error); }
      }
      syncRemoteUpdateUI();
    }

    const foldMaster = event.target.closest?.('[data-tle-fold-master]');
    if (foldMaster) setFoldConfig(foldMaster.checked);
    const foldOption = event.target.closest?.('[data-tle-fold-option]');
    if (foldOption) setFoldConfig(undefined, foldOption.dataset.tleFoldOption, foldOption.checked);

    const recordPreviewSetting = event.target.closest?.('[data-tle-setting="record-preview-enabled"]');
    if (recordPreviewSetting) setRecordPreviewEnabled(recordPreviewSetting.checked);

    const chatShortcutDestinationSetting = event.target.closest?.('[data-tle-setting="chat-shortcut-destination"]');
    if (chatShortcutDestinationSetting) setChatShortcutDestination(chatShortcutDestinationSetting.value);

    const chatToolsEnabledSetting = event.target.closest?.('[data-tle-setting="chat-tools-enabled"]');
    if (chatToolsEnabledSetting) setChatToolsEnabled(chatToolsEnabledSetting.checked);


    const maskHeroEnabledSetting = event.target.closest?.('[data-tle-setting="mask-hero-enabled"]');
    if (maskHeroEnabledSetting) setMaskHeroEnabled(maskHeroEnabledSetting.checked);

    const chatQuickActionsSetting = event.target.closest?.('[data-tle-setting="chat-quick-actions-enabled"]');
    if (chatQuickActionsSetting) setChatQuickActionsEnabled(chatQuickActionsSetting.checked);

    const chatFadeEnabledSetting = event.target.closest?.('[data-tle-setting="chat-fade-enabled"]');
    if (chatFadeEnabledSetting) setChatFadeEnabled(chatFadeEnabledSetting.checked);

    const scrollBottomEnabledSetting = event.target.closest?.('[data-tle-setting="scroll-bottom-enabled"]');
    if (scrollBottomEnabledSetting) setScrollBottomEnabled(scrollBottomEnabledSetting.checked);

    const chatFadeBottomPaddingSetting = event.target.closest?.('[data-tle-setting="chat-fade-bottom-padding"]');
    if (chatFadeBottomPaddingSetting) setChatFadeBottomPaddingEnabled(chatFadeBottomPaddingSetting.checked);

    const pcHamburgerSetting = event.target.closest?.('[data-tle-setting="pc-hamburger"]');
    if (pcHamburgerSetting) setPcHamburgerEnabled(pcHamburgerSetting.checked);
    const edgeSwipeSetting = event.target.closest?.('[data-tle-setting="nav-edge-swipe"]');
    if (edgeSwipeSetting) setNavEdgeSwipeEnabled(edgeSwipeSetting.checked);
    const navTextSetting = event.target.closest?.('[data-tle-setting="compat-nav-text"]');
    if (navTextSetting) setCompatibilityNavText(navTextSetting.checked);
    const navTextValue = event.target.closest?.('[data-tle-setting="compat-nav-text-color"], [data-tle-setting="compat-nav-text-hex"]');
    if (navTextValue) {
      if (/^#[0-9a-f]{6}$/i.test(navTextValue.value.trim())) setCompatibilityNavTextColor(navTextValue.value);
      else navTextValue.value = compatibilityNavTextColor;
    }

    const modeSetting = event.target.closest?.('[data-tle-setting="navigation-mode"]');
    if (modeSetting) setNavigationMode(modeSetting.value);
    if (event.target?.id === 'tle-nav-icon-opacity') setNavIconOpacity(event.target.value, true);

    const globalSearchSetting = event.target.closest?.('[data-tle-setting="global-search"]');
    if (globalSearchSetting) setGlobalSearchEnabled(globalSearchSetting.checked);

    const diagnosticModeInput = event.target.closest('[data-tle-setting="diagnostic-mode"]');
    if (diagnosticModeInput) setDiagnosticMode(diagnosticModeInput.checked);

    const compatLayerInput = event.target.closest('[data-tle-setting="compat-layer-repair"]');
    if (compatLayerInput) setCompatibilityLayerRepair(compatLayerInput.checked);

    const compatNavInput = event.target.closest('[data-tle-setting="compat-nav-repair"]');
    if (compatNavInput) setCompatibilityNavigationRepair(compatNavInput.checked);

    const compatStructureInput = event.target.closest('[data-tle-setting="compat-structure-repair"]');
    if (compatStructureInput) setCompatibilityStructureRepair(compatStructureInput.checked);

    const compatBgInput = event.target.closest('[data-tle-setting="compat-panel-bg"]');
    if (compatBgInput) setCompatibilityPanelBackground(compatBgInput.checked);

    const compatBgMode = event.target.closest('[data-tle-setting="compat-panel-bg-mode"]');
    if (compatBgMode) setCompatibilityPanelBackgroundMode(compatBgMode.value);

    const compatBgColor = event.target.closest('[data-tle-setting="compat-panel-bg-color"]');
    if (compatBgColor) setCompatibilityPanelBackgroundColor(compatBgColor.value);

    const compatBgHex = event.target.closest('[data-tle-setting="compat-panel-bg-hex"]');
    if (compatBgHex && /^#[0-9a-f]{6}$/i.test(compatBgHex.value.trim())) {
      setCompatibilityPanelBackgroundColor(compatBgHex.value.trim());
    }

    if (event.target?.id === 'tle-info-nav-width') {
      infoNavWidth = Number(event.target.value);
      saveInfoNavWidth();
      applyInfoNavWidth();
    }

    const option = event.target.closest?.('[data-info-option]');
    const row = option?.closest('[data-info-setting]');
    if (option && row) {
      const id = row.dataset.infoSetting;
      const key = option.dataset.infoOption;
      infoSettings[id][key] = option.checked;
      if (key === 'visible') {
        row.querySelectorAll('[data-info-option="jump"], [data-info-option="quick"]').forEach(input => { input.disabled = !option.checked; });
      }
      closeQuickPanel(false);
      saveInfoSettings();
      updateInfoStation();
    }
  }, { signal: state.abort.signal });
  HOST_DOC.addEventListener('keydown', (event) => {
    const label = event.target.closest?.(NAV_LABEL_SELECTOR);
    if (label && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      if (!event.repeat) label.click();
      return;
    }
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (state.chatTools.open) {
      event.preventDefault();
      event.stopPropagation();
      closeChatTools(true);
      return;
    }
    if (state.panel?.classList.contains('openDrawer')) {
      setPanelOpen(false);
      state.navEntry?.querySelector('button')?.focus();
    } else if ((isMobileViewport() || pcHamburgerEnabled) && state.mobileNav.open) {
      setMobileNavOpen(false);
    }
  }, { signal: state.abort.signal });
  HOST_DOC.addEventListener('input', event => {
    if (event.target?.matches?.('[data-tle-setting="compat-nav-text-color"], [data-tle-setting="compat-nav-text-hex"]')) {
      if (/^#[0-9a-f]{6}$/i.test(event.target.value.trim())) setCompatibilityNavTextColor(event.target.value);
      return;
    }
    if (event.target?.id === 'tle-nav-icon-opacity') {
      setNavIconOpacity(event.target.value);
      return;
    }
    if (event.target?.id === 'tle-info-nav-width') {
      infoNavWidth = Number(event.target.value);
      applyInfoNavWidth();
      const output = state.panel.querySelector('[data-info-nav-width-value]');
      if (output) output.textContent = `${infoNavWidth}px`;
      return;
    }
    if (event.target?.matches?.('[data-tle-setting="compat-panel-bg-hex"]')) {
      const value = String(event.target.value || '').trim();
      if (/^#[0-9a-f]{6}$/i.test(value)) setCompatibilityPanelBackgroundColor(value);
    }
  }, { signal: state.abort.signal });

  for (const type of ['mousedown', 'touchstart']) {
    HOST_DOC.addEventListener(type, protectRailPress, { capture: true, passive: true, signal: state.abort.signal });
  }
  HOST_WIN.addEventListener('resize', () => {
    if (state.destroyed) return;
    const rows = Number(HOST_DOC.body.style.getPropertyValue('--tle-rows'));
    HOST_DOC.body.toggleAttribute('data-tle-compact', rows >= 10 || HOST_WIN.innerHeight < 415);
    scheduleChatFadeRefresh();
  }, { passive: true, signal: state.abort.signal });
  HOST_WIN.addEventListener('orientationchange', scheduleChatFadeRefresh, {
    passive: true,
    signal: state.abort.signal,
  });

  const mobileMedia = HOST_WIN.matchMedia('(max-width: 1000px)');
  mobileMedia.addEventListener('change', () => {
    setPanelOpen(false);
    setMobileNavOpen(false);
    scan();
  }, { signal: state.abort.signal });

  moduleLoaderReady = performanceSampler.measure('core.module-loader.startup', () => moduleLoader.start())
    .then(() => {
      refreshModuleHealth();
      queueChatShortcutRefresh();
      return true;
    })
    .catch(error => {
      console.error('[TLE Module Loader] 启动失败。', error);
      void refreshModuleHealth();
      return false;
    });
  galleryHome = createTLEGalleryHome(HOST_WIN, HOST_DOC);
  galleryHome.setEnabled(recordPreviewEnabled);
  galleryHome.start();

  /* TLE_GALLERY_MODULE_BRIDGE_START */
  let galleryHomeOwner = 'fallback';
  const galleryModuleEventCleanups = [];

  function updateGalleryHomeVersionLabel(availableModules = null) {
    const label = state.panel?.querySelector('[data-tle-gallery-version]');
    if (!label) return false;
    const moduleState = moduleKernel.get('gallery.home');
    const manifestModule = Array.isArray(availableModules)
      ? availableModules.find(item => item.id === 'gallery.home')
      : null;
    const moduleVersion = String(moduleState?.version || manifestModule?.version || '').trim();
    const implementationVersion = String(galleryHome?.version || '').trim();

    if (galleryHomeOwner === 'module' && moduleState?.status === 'active') {
      if (implementationVersion && moduleVersion && implementationVersion !== moduleVersion) {
        label.textContent = '版本不一致 · v' + implementationVersion;
        label.title = '实际运行版本 v' + implementationVersion + '；模块清单版本 v' + moduleVersion;
      } else {
        label.textContent = 'v' + (implementationVersion || moduleVersion || '未知');
        label.title = '当前运行：独立 Gallery Home 模块';
      }
      label.dataset.source = 'module';
      return true;
    }

    if (moduleVersion) {
      const status = moduleHealthStatusLabel(moduleState?.status || manifestModule?.status || 'not-loaded');
      const fallback = implementationVersion ? 'Core 回退 v' + implementationVersion : 'Core 回退';
      label.textContent = 'v' + moduleVersion + ' · Core 回退';
      label.title = 'Gallery Home 独立模块版本 v' + moduleVersion
        + '；当前运行：' + fallback + '；模块状态：' + status;
      label.dataset.source = 'manifest';
      return true;
    }

    if (galleryHomeOwner === 'fallback' && implementationVersion) {
      label.textContent = 'Core 回退 v' + implementationVersion;
      label.title = '当前运行：Core 内置记录预览回退实现；独立模块版本尚未读取';
      label.dataset.source = 'core-fallback';
      return true;
    }

    label.textContent = '版本待确认';
    label.title = '记录预览尚未确认实际运行来源';
    label.dataset.source = 'pending';
    return false;
  }

  function startGalleryFallback() {
    if (state.destroyed || state.abort.signal.aborted) return false;
    if (galleryHomeOwner === 'fallback' && galleryHome && HOST_WIN.FreesiaGalleryHome === galleryHome) {
      galleryHome.setEnabled(recordPreviewEnabled);
      galleryHome.start();
      updateGalleryHomeVersionLabel();
      return true;
    }
    try {
      const fallback = createTLEGalleryHome(HOST_WIN, HOST_DOC);
      fallback.setEnabled(recordPreviewEnabled);
      fallback.start();
      galleryHome = fallback;
      galleryHomeOwner = 'fallback';
      updateGalleryHomeVersionLabel();
      return true;
    } catch (error) {
      console.error('[TLE Gallery] Core fallback startup failed.', error);
      return false;
    }
  }

  function activateGalleryModule() {
    if (state.destroyed || state.abort.signal.aborted || galleryHomeOwner === 'module') return false;
    const api = moduleKernel.getAPI('gallery.home');
    if (!api || typeof api.create !== 'function') return false;
    try {
      const remote = api.create({
        window: HOST_WIN,
        document: HOST_DOC,
        signal: state.abort.signal,
      });
      remote.setEnabled(recordPreviewEnabled);
      remote.start();
      galleryHome = remote;
      galleryHomeOwner = 'module';
      updateGalleryHomeVersionLabel();
      return true;
    } catch (error) {
      console.error('[TLE Gallery] Remote module activation failed; retaining Core fallback.', error);
      startGalleryFallback();
      return false;
    }
  }

  function onGalleryModuleLifecycle(payload, meta) {
    if ((payload?.id || payload?.moduleId) !== 'gallery.home') return;
    if (meta?.event === 'module:started') activateGalleryModule();
    else if (['module:stopped', 'module:failed', 'module:unregistered'].includes(meta?.event)) {
      startGalleryFallback();
    }
    updateGalleryHomeVersionLabel();
  }

  for (const event of ['module:started', 'module:stopped', 'module:failed', 'module:unregistered']) {
    galleryModuleEventCleanups.push(moduleKernel.events.on(event, onGalleryModuleLifecycle));
  }
  if (moduleKernel.getAPI('gallery.home')) activateGalleryModule();
  updateGalleryHomeVersionLabel();
  /* TLE_GALLERY_MODULE_BRIDGE_END */

  /* TLE_CHAT_FADE_MODULE_BRIDGE_START */
  function startChatFadeFallback() {
    if (state.destroyed || state.abort.signal.aborted) return false;
    if (chatFadeEngineOwner === 'fallback' && chatFadeEngine) {
      chatFadeEngine.setEnabled(chatFadeEnabled);
      chatFadeEngine.setBottomPaddingEnabled(chatFadeBottomPaddingEnabled);
      chatFadeEngine.start();
      return true;
    }
    try {
      const fallback = createTLEChatFadeEngine(HOST_WIN, HOST_DOC, {
        getPanel: () => state.panel,
        enabled: chatFadeEnabled,
        bottomPaddingEnabled: chatFadeBottomPaddingEnabled,
      });
      fallback.start();
      chatFadeEngine = fallback;
      chatFadeEngineOwner = 'fallback';
      return true;
    } catch (error) {
      console.error('[TLE Fade] Core fallback startup failed.', error);
      return false;
    }
  }

  function activateChatFadeModule() {
    if (state.destroyed || state.abort.signal.aborted || chatFadeEngineOwner === 'module') return false;
    const api = moduleKernel.getAPI('chat.fade');
    if (!api || typeof api.create !== 'function') return false;

    const previous = chatFadeEngine;
    chatFadeEngine = null;
    chatFadeEngineOwner = 'none';
    try { previous?.destroy?.(); } catch (error) {
      console.warn('[TLE Fade] Previous engine cleanup failed before remote promotion.', error);
    }

    let remote = null;
    try {
      remote = api.create({
        window: HOST_WIN,
        document: HOST_DOC,
        signal: state.abort.signal,
        getPanel: () => state.panel,
        enabled: chatFadeEnabled,
        bottomPaddingEnabled: chatFadeBottomPaddingEnabled,
      });
      remote.start();
      chatFadeEngine = remote;
      chatFadeEngineOwner = 'module';
      return true;
    } catch (error) {
      try { remote?.destroy?.(); } catch (cleanupError) {
        console.warn('[TLE Fade] Failed remote instance cleanup failed.', cleanupError);
      }
      console.error('[TLE Fade] Remote module activation failed; restoring Core fallback.', error);
      startChatFadeFallback();
      return false;
    }
  }

  function onChatFadeModuleLifecycle(payload, meta) {
    if ((payload?.id || payload?.moduleId) !== 'chat.fade') return;
    if (meta?.event === 'module:started') activateChatFadeModule();
    else if (['module:stopped', 'module:failed', 'module:unregistered'].includes(meta?.event)) {
      startChatFadeFallback();
    }
  }

  for (const event of ['module:started', 'module:stopped', 'module:failed', 'module:unregistered']) {
    chatFadeModuleEventCleanups.push(moduleKernel.events.on(event, onChatFadeModuleLifecycle));
  }
  startChatFadeFallback();
  // Close the startup race if the Test module completed before lifecycle listeners attached.
  if (moduleKernel.getAPI('chat.fade')) activateChatFadeModule();
  /* TLE_CHAT_FADE_MODULE_BRIDGE_END */

  /* TLE_CHAT_SCROLL_BOTTOM_MODULE_BRIDGE_START */
  let chatScrollBottomEngine = null;
  let chatScrollBottomEngineOwner = 'none';
  const chatScrollBottomModuleEventCleanups = [];

  function startChatScrollBottomFallback() {
    if (state.destroyed || state.abort.signal.aborted) return false;
    if (chatScrollBottomEngineOwner === 'fallback' && chatScrollBottomEngine) {
      chatScrollBottomEngine.setEnabled(scrollBottomEnabled);
      chatScrollBottomEngine.refresh();
      return true;
    }
    try {
      const fallback = createTLEChatScrollBottomEngine(HOST_WIN, HOST_DOC, {
        enabled: scrollBottomEnabled,
        isGenerating: isNativeGenerationVisible,
      });
      fallback.start();
      chatScrollBottomEngine = fallback;
      chatScrollBottomEngineOwner = 'fallback';
      return true;
    } catch (error) {
      console.error('[TLE Scroll Bottom] Core fallback startup failed.', error);
      return false;
    }
  }

  function activateChatScrollBottomModule() {
    if (state.destroyed || state.abort.signal.aborted || chatScrollBottomEngineOwner === 'module') return false;
    const api = moduleKernel.getAPI('chat.scroll-bottom');
    if (!api || typeof api.create !== 'function') return false;

    const previous = chatScrollBottomEngine;
    chatScrollBottomEngine = null;
    chatScrollBottomEngineOwner = 'none';
    try { previous?.destroy?.(); } catch (error) {
      console.warn('[TLE Scroll Bottom] Previous engine cleanup failed before remote promotion.', error);
    }

    let remote = null;
    try {
      remote = api.create({
        window: HOST_WIN,
        document: HOST_DOC,
        signal: state.abort.signal,
        enabled: scrollBottomEnabled,
        isGenerating: isNativeGenerationVisible,
      });
      remote.start();
      chatScrollBottomEngine = remote;
      chatScrollBottomEngineOwner = 'module';
      return true;
    } catch (error) {
      try { remote?.destroy?.(); } catch (cleanupError) {
        console.warn('[TLE Scroll Bottom] Failed remote instance cleanup failed.', cleanupError);
      }
      console.error('[TLE Scroll Bottom] Remote module activation failed; restoring Core fallback.', error);
      startChatScrollBottomFallback();
      return false;
    }
  }

  function onChatScrollBottomModuleLifecycle(payload, meta) {
    if ((payload?.id || payload?.moduleId) !== 'chat.scroll-bottom') return;
    if (meta?.event === 'module:started') activateChatScrollBottomModule();
    else if (['module:stopped', 'module:failed', 'module:unregistered'].includes(meta?.event)) {
      startChatScrollBottomFallback();
    }
  }

  for (const event of ['module:started', 'module:stopped', 'module:failed', 'module:unregistered']) {
    chatScrollBottomModuleEventCleanups.push(moduleKernel.events.on(event, onChatScrollBottomModuleLifecycle));
  }
  startChatScrollBottomFallback();
  if (moduleKernel.getAPI('chat.scroll-bottom')) activateChatScrollBottomModule();
  /* TLE_CHAT_SCROLL_BOTTOM_MODULE_BRIDGE_END */



  createStyle();
  createPanel();
  applyCompatibilitySettings();
  createRailControls();
  syncNavEdgeSwipe();
  applyEngineHubMode();
  syncRemoteUpdateUI();
  HOST_WIN.addEventListener('tle-loader-state-change', syncRemoteUpdateUI, { signal: state.abort.signal });
  HOST_WIN.addEventListener('tle-loader-bootstrap-state-change', syncRemoteUpdateUI, { signal: state.abort.signal });
  createGlobalSearch();
  createChatShortcut();
  createChatTools();
  queueChatShortcutRefresh();
  if (chatFadeEnabled) scheduleChatFadeRefresh();
  else setChatFadeStatus('渐隐侠默认关闭。');
  startChatScrollBottomFallback();
  setDiagnosticMode(diagnosticMode);
  syncRail();
  state.panelObserver = new HOST_WIN.MutationObserver(() => {
    const open = String(state.panel.classList.contains('openDrawer'));
    state.panel.dataset.open = open;
    state.navEntry.querySelector('button')?.setAttribute('aria-expanded', open);
  });
  state.panelObserver.observe(state.panel, { attributes: true, attributeFilter: ['class'] });
  scan();
  queueChatShortcutRefresh();

  // One coalesced structural update per frame, only for relevant DOM changes.
  const structuralSelector = '#top-settings-holder, .drawer, #left-nav-panel, #right-nav-panel, #completion_prompt_manager, #character_popup, #chat, #form_sheld';
  state.observer = new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.layout.body', records => {
    if (state.destroyed || state.layoutFrame) return;

    const changedNodes = records.flatMap(record => [...record.addedNodes, ...record.removedNodes]);
    const chatRootChanged = changedNodes.some(node => node.nodeType === 1
      && (node.matches?.('#chat') || node.querySelector?.('#chat')));
    const structuralChanged = records.some(record =>
      record.target.id === 'top-settings-holder'
      || record.target.matches?.('.drawer')
      || [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1
        && (node.matches(structuralSelector) || node.querySelector(structuralSelector)))
    );
    if (!structuralChanged) return;

    state.layoutFrame = HOST_WIN.requestAnimationFrame(performanceSampler.wrapCallback('core.layout.frame', () => {
      state.layoutFrame = 0;
      syncRail();
      scan();
      chatScrollBottomEngine?.refresh?.();
      queueInfoRefresh();
      if (chatRootChanged) {
        emitChatContextLifecycle('chat-root-changed');
      }
      if (chatRootChanged && chatFadeEnabled) scheduleChatFadeRefresh();
    }));
  }));
  state.observer.observe(HOST_DOC.body, { childList: true, subtree: true });

  // TT may park/remount settings or rebuild a parameter without a click. Watch
  // structure only; native source visibility changes must remain native-owned.
  let presetFoldFrame = 0;
  const presetFoldObserver = new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.preset-folds.body', records => {
    if (state.destroyed || presetFoldFrame || !foldConfig.enabled ||
        !foldConfig.options['preset-model-settings']) return;
    const relevant = records.some(record => record.target.closest?.('#openai_settings') ||
      [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 &&
        (node.matches('#openai_settings') || node.querySelector('#openai_settings'))));
    if (!relevant) return;
    presetFoldFrame = HOST_WIN.requestAnimationFrame(performanceSampler.wrapCallback('core.preset-folds.frame', () => {
      presetFoldFrame = 0;
      applyOptionalFolds();
    }));
  }));
  presetFoldObserver.observe(HOST_DOC.body, { childList: true, subtree: true });
  state.presetFoldObserver = presetFoldObserver;
  state.abort.signal.addEventListener('abort', () => {
    presetFoldObserver.disconnect();
    HOST_WIN.cancelAnimationFrame(presetFoldFrame);
  }, { once: true });

  // Track late-loaded or replaced controls without polling or observing unrelated changes.
  const infoControlSelector = '#themes, #UI-Theme-Block, #reasoning_select';
  state.themeObserver = new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.theme-controls.body', (records) => {
    if (state.destroyed) return;
    const floorZeroStyleChanged = records.some(record => {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (target?.id === 'chat') return true;
      if (!target?.matches?.('.mes') || target.parentElement?.id !== 'chat') return false;
      // Direct message class/style mutations can affect theme geometry.
      // Plain streamed text changes cannot replace a resident layout element.
      if (record.type === 'attributes') return true;
      if (record.type !== 'childList') return false;
      return [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1);
    });
    if (floorZeroStyleChanged) queueFloorZeroClearanceSync();
    const relevant = records.some(record => {
      const target = record.target.nodeType === 1
        ? record.target
        : record.target.parentElement;
      if (target?.closest?.(infoControlSelector)) return true;
      if (record.type === 'attributes' &&
          (target?.matches?.('.drawer-content, #reasoning_select, #themes, #UI-Theme-Block')
            || target?.closest?.('.drawer-content'))) return true;
      return [...record.addedNodes, ...record.removedNodes].some(node => {
        if (node.nodeType !== 1) return false;
        return node.matches?.(infoControlSelector)
          || Boolean(node.querySelector?.(infoControlSelector));
      });
    });
    if (relevant) queueInfoRefresh();
  }));
  state.themeObserver.observe(HOST_DOC.body, {
    childList: true,
    subtree: true,
    // TT may reveal an already-mounted Advanced Formatting drawer without
    // inserting new nodes. Refresh when its drawer state changes.
    attributes: true,
    attributeFilter: ['class', 'open', 'style'],
  });

  // Refresh only on host UI mutations/events; no timer or continuous DOM polling.
  let infoRefreshFrame = 0;
  const queueInfoRefresh = () => {
    if (infoRefreshFrame || state.destroyed || navigationMode !== 'info') return;
    infoRefreshFrame = HOST_WIN.requestAnimationFrame(() => {
      infoRefreshFrame = 0;
      if (!state.destroyed && navigationMode === 'info') updateInfoStation();
    });
  };
  state.abort.signal.addEventListener('abort', () => {
    if (infoRefreshFrame) HOST_WIN.cancelAnimationFrame(infoRefreshFrame);
    infoRefreshFrame = 0;
  }, { once: true });
  // Initialize the nested reasoning disclosure automatically when TT opens
  // Advanced Formatting. Also retry if TT inserts the parked panel contents later.
  // The reasoning controls live inside the native settings holder. Keep these
  // lifecycle observers off the chat subtree so streamed message rendering
  // cannot wake them thousands of times per generation.
  const settingsMutationRoot = HOST_DOC.getElementById('top-settings-holder') || HOST_DOC.body;
  const advancedFormattingInitObserver = new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.advanced-formatting.body', records => {
    if (state.destroyed || reasoningDisclosureInitDone) return;
    const panel = HOST_DOC.querySelector('#AdvancedFormatting, #advanced_formatting');
    if (!panel?.classList.contains('openDrawer')) return;
    const relevant = records.some(record => {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      return target === panel || panel.contains(target)
        || [...record.addedNodes].some(node => node.nodeType === 1 && (node === panel || panel.contains(node) || node.contains?.(panel)));
    });
    if (relevant) initializeReasoningDisclosure();
  }));
  advancedFormattingInitObserver.observe(settingsMutationRoot, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
  });
  state.abort.signal.addEventListener('abort', () => advancedFormattingInitObserver.disconnect(), { once: true });
  state.advancedFormattingInitObserver = advancedFormattingInitObserver;
  // Handle the case where the drawer was already open when TLE initialized.
  initializeReasoningDisclosure();
  const nativeStreamingJQuery = HOST_WIN.jQuery || HOST_WIN.$;
  if (typeof nativeStreamingJQuery === 'function') {
    const nativeStreamingDocument = nativeStreamingJQuery(HOST_DOC);
    nativeStreamingDocument.on('input.tleNativeStreamingSync', '#stream_toggle', syncNativeStreamingToggleViews);
    state.abort.signal.addEventListener('abort', () => {
      nativeStreamingDocument.off('.tleNativeStreamingSync');
    }, { once: true });
  }
  HOST_DOC.addEventListener('change', event => {
    if (event.target?.id === 'stream_toggle') syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });
  HOST_DOC.addEventListener('input', event => {
    if (event.target?.id === 'stream_toggle') syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });
  HOST_DOC.addEventListener('click', queueInfoRefresh, { signal: state.abort.signal });
  // Watch TT's parked-panel lifecycle: controls may be inserted/removed without
  // emitting a change event. Cache a mounted select and refresh the station on
  // either mount or unmount; the cached value keeps the row alive on unmount.
  const reasoningFormatObserver = new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.reasoning-format.body', records => {
    if (state.destroyed) return;
    let relevant = false;
    for (const record of records) {
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node.nodeType !== 1) continue;
        if (node.id === 'reasoning_select' || node.querySelector?.('#reasoning_select')) {
          relevant = true;
          break;
        }
      }
      if (relevant) break;
    }
    const mounted = HOST_DOC.querySelector('#reasoning_select');
    if (mounted?.value) rememberReasoningFormat(mounted.selectedOptions?.[0]?.textContent?.trim() || mounted.value);
    if (relevant) queueInfoRefresh();
  }));
  reasoningFormatObserver.observe(settingsMutationRoot, { childList: true, subtree: true });
  state.reasoningFormatObserver = reasoningFormatObserver;
  state.abort.signal.addEventListener('abort', () => reasoningFormatObserver.disconnect(), { once: true });
  HOST_WIN.addEventListener('chat_changed', queueInfoRefresh, { signal: state.abort.signal });
  HOST_WIN.addEventListener('chat_changed', queueFloorZeroClearanceSync, { signal: state.abort.signal });
  HOST_WIN.addEventListener('chat_changed', queueChatShortcutRefresh, { signal: state.abort.signal });
  HOST_WIN.addEventListener('chat_changed', scheduleChatFadeRefresh, { signal: state.abort.signal });
  HOST_WIN.addEventListener('character_selected', queueInfoRefresh, { signal: state.abort.signal });
  HOST_WIN.addEventListener('character_selected', queueChatShortcutRefresh, { signal: state.abort.signal });
  HOST_WIN.addEventListener('persona_changed', queueInfoRefresh, { signal: state.abort.signal });
  HOST_WIN.addEventListener('chat_changed', updateWorkspaceHeader, { signal: state.abort.signal });
  HOST_WIN.addEventListener('persona_changed', updateWorkspaceHeader, { signal: state.abort.signal });
  HOST_DOC.addEventListener('input', event => {
    if (event.target?.id === 'your_name') updateWorkspaceHeader();
  }, { signal: state.abort.signal });
  HOST_DOC.addEventListener('change', event => {
    if (event.target?.id === 'your_name') updateWorkspaceHeader();
    if (event.target?.matches?.('select#themes')) scheduleChatFadeWallpaperSync();
  }, { capture: true, signal: state.abort.signal });
  HOST_DOC.addEventListener('load', event => {
    const target = event.target;
    if (target?.matches?.('link[rel~="stylesheet"]')
      || (target?.tagName === 'IMG' && chatFadeEngine?.containsWallpaperNode?.(target))) {
      scheduleChatFadeWallpaperSync();
    }
  }, { capture: true, signal: state.abort.signal });
  HOST_WIN.addEventListener('preset_changed', () => {
    syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });
  HOST_WIN.addEventListener('resize', queueFloorZeroClearanceSync, { passive: true, signal: state.abort.signal });

  queueInfoRefresh();
  SCRIPT_WIN.addEventListener('pagehide', destroy, { once: true, signal: state.abort.signal });
  SCRIPT_WIN.addEventListener('beforeunload', destroy, { once: true, signal: state.abort.signal });

  api.ready = true;
  console.info('[Tavern Layout Engine] Core v0.3.373 · Host Diagnostics 2.0 已启动 · 作者：小松鼠 & ChatGPT（小松7）。');
})();
