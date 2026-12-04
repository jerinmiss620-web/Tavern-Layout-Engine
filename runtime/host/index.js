const HOST_IDS = new Set(['st', 'tt']);
const CAPABILITY_ID = /^[a-z][a-z0-9.-]{0,95}$/;

export function createHostAdapter(options = {}) {
  const id = String(options.id || '').toLowerCase();
  const version = String(options.version || '1.0.0');
  const capabilities = options.capabilities || {};
  if (!HOST_IDS.has(id)) throw new Error('[TLE Host Adapter] Host ID 必须是 st 或 tt。');
  if (!capabilities || typeof capabilities !== 'object' || Array.isArray(capabilities)) {
    throw new Error('[TLE Host Adapter] capabilities 必须是对象。');
  }
  const map = Object.create(null);
  for (const [name, implementation] of Object.entries(capabilities)) {
    if (!CAPABILITY_ID.test(name)) throw new Error('[TLE Host Adapter] 无效 capability：' + name);
    if (implementation === undefined || implementation === null) throw new Error('[TLE Host Adapter] capability 不得为空：' + name);
    if (typeof implementation !== 'function' &&
        (typeof implementation !== 'object' || Array.isArray(implementation))) {
      throw new Error('[TLE Host Adapter] capability 必须是函数或对象：' + name);
    }
    map[name] = typeof implementation === 'object' ? Object.freeze({ ...implementation }) : implementation;
  }
  Object.freeze(map);
  function requireCapability(name) {
    const key = String(name || '');
    if (!Object.prototype.hasOwnProperty.call(map, key)) {
      const error = new Error('[TLE Host Adapter ' + id + '] 不支持 capability：' + key);
      error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
      error.host = id;
      error.capability = key;
      throw error;
    }
    return map[key];
  }
  return Object.freeze({
    id, version,
    has(name) { return Object.prototype.hasOwnProperty.call(map, String(name || '')); },
    get(name) { return requireCapability(name); },
    require: requireCapability,
    list() { return Object.freeze(Object.keys(map)); },
  });
}

export function selectHostAdapter(hostId, adapters) {
  const id = String(hostId || '').toLowerCase();
  if (!HOST_IDS.has(id)) throw new Error('[TLE Host Adapter] 必须由启动层明确指定 st 或 tt；禁止猜测宿主。');
  const adapter = adapters && adapters[id];
  if (!adapter || adapter.id !== id) throw new Error('[TLE Host Adapter] 未提供匹配的宿主适配器：' + id);
  return adapter;
}
