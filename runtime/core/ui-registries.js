const ID_PATTERN = /^[a-z][a-z0-9.-]{0,95}$/;
const NAVIGATION_MODES = new Set(['icons', 'labels', 'info']);

function makeEmitter() {
  const listeners = new Set();
  let destroyed = false;
  function subscribe(listener) {
    if (destroyed) throw new Error('UI registry 已销毁。');
    if (typeof listener !== 'function') throw new Error('UI registry listener 必须是函数。');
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
      try { listener(payload); } catch {}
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

export function createUINavigationRegistry(router) {
  if (!router || typeof router.dispatch !== 'function') throw new Error('UI Navigation 需要 Core Router。');
  const items = new Map();
  const events = makeEmitter();
  let mode = 'icons';
  let destroyed = false;

  function assertAlive() {
    if (destroyed) throw new Error('UI Navigation Registry 已销毁。');
  }
  function register(input) {
    assertAlive();
    if (!input || typeof input !== 'object') throw new Error('导航项定义必须是对象。');
    const id = String(input.id || '').trim();
    const label = String(input.label || '').trim();
    const routeId = String(input.routeId || id).trim();
    const icon = String(input.icon || '').trim();
    const order = Number(input.order || 0);
    const placement = String(input.placement || 'before-info');
    if (!ID_PATTERN.test(id) || !ID_PATTERN.test(routeId)) throw new Error('导航项 ID 或 routeId 无效。');
    if (!label || label.length > 64) throw new Error('导航项 label 必须为 1–64 个字符。');
    if (!icon || icon.length > 96 || /[<>]/.test(icon)) throw new Error('导航项 icon 必须是安全的图标 class。');
    if (!Number.isFinite(order)) throw new Error('导航项 order 必须是有限数字。');
    if (!['before-info', 'after-info'].includes(placement)) throw new Error('导航项 placement 无效：' + placement);
    if (items.has(id)) throw new Error('导航项已注册：' + id);
    const item = Object.freeze({ id, label, routeId, icon, order, placement });
    items.set(id, item);
    events.emit({ type: 'register', id });
    let active = true;
    return () => {
      if (!active) return false;
      active = false;
      if (items.get(id) === item) {
        items.delete(id);
        events.emit({ type: 'unregister', id });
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
    const item = items.get(String(id || ''));
    if (!item) throw new Error('导航项不存在：' + id);
    return router.dispatch(item.routeId, payload);
  }
  function getMode() {
    assertAlive();
    return mode;
  }
  function setMode(value) {
    assertAlive();
    const next = String(value || '');
    if (!NAVIGATION_MODES.has(next)) throw new Error('无效导航模式：' + next);
    if (next === mode) return mode;
    mode = next;
    events.emit({ type: 'mode', mode });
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

export function createUIInfoRegistry(router) {
  if (!router || typeof router.dispatch !== 'function') throw new Error('UI Info Registry 需要 Core Router。');
  const items = new Map();
  const events = makeEmitter();
  let destroyed = false;

  function assertAlive() {
    if (destroyed) throw new Error('UI Info Registry 已销毁。');
  }
  function register(input) {
    assertAlive();
    if (!input || typeof input !== 'object') throw new Error('信息项定义必须是对象。');
    const id = String(input.id || '').trim();
    const label = String(input.label || '').trim();
    const routeId = input.routeId == null ? null : String(input.routeId).trim();
    const order = Number(input.order || 0);
    if (!ID_PATTERN.test(id)) throw new Error('信息项 ID 无效。');
    if (!label || label.length > 64) throw new Error('信息项 label 必须为 1–64 个字符。');
    if (routeId !== null && !ID_PATTERN.test(routeId)) throw new Error('信息项 routeId 无效。');
    if (!Number.isFinite(order) || typeof input.read !== 'function') throw new Error('信息项需要有限 order 和 read()。');
    if (items.has(id)) throw new Error('信息项已注册：' + id);
    const item = Object.freeze({ id, label, routeId, order, read: input.read });
    items.set(id, item);
    events.emit({ type: 'register', id });
    let active = true;
    return () => {
      if (!active) return false;
      active = false;
      if (items.get(id) === item) {
        items.delete(id);
        events.emit({ type: 'unregister', id });
      }
      return true;
    };
  }
  function list() {
    assertAlive();
    return Object.freeze([...items.values()]
      .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
      .map(({ id, label, routeId, order }) => Object.freeze({ id, label, routeId, order })));
  }
  function snapshot({ ids = null } = {}) {
    assertAlive();
    const included = Array.isArray(ids) ? new Set(ids.map(id => String(id || ''))) : null;
    return Object.freeze([...items.values()]
      .filter(item => !included || included.has(item.id))
      .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
      .map(item => {
        let value = '';
        let error = false;
        try {
          const result = item.read();
          if (result && typeof result.then === 'function') throw new Error('信息项 read() 必须同步返回。');
          value = String(result ?? '').trim().slice(0, 240);
        } catch { error = true; }
        return Object.freeze({
          id: item.id, label: item.label, routeId: item.routeId,
          value, error,
        });
      }));
  }
  function activate(id, payload) {
    assertAlive();
    const item = items.get(String(id || ''));
    if (!item) throw new Error('信息项不存在：' + id);
    if (!item.routeId) return false;
    return router.dispatch(item.routeId, payload);
  }
  function invalidate(id = null) {
    assertAlive();
    const key = id == null ? null : String(id);
    if (key !== null && !items.has(key)) return false;
    events.emit({ type: 'invalidate', id: key });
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
