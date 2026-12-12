const DB_NAME = 'TLE_Remote_Loader_Test_Cache';
const DB_VERSION = 1;
const STORE_NAME = 'records';
const SLOT_KEYS = Object.freeze({
  lkg: 'tle.loader.test.lastKnownGood.v1',
  previous: 'tle.loader.test.previousKnownGood.v1',
});
const LOST_CONNECTION = /connection to indexed database server lost|database connection (?:is|has been) clos(?:ed|ing)|database (?:has been|is) closed|connection (?:was|is) closed|backing store.*(?:closed|disconnect)/i;

function serialize(record) {
  return {
    schema_version: 1,
    version: record.version,
    source: record.source,
    source_path: record.source_path,
    source_url: record.source_url,
    source_commit: record.source_commit,
    sha256: record.sha256,
    size_bytes: record.size_bytes,
    saved_at: new Date().toISOString(),
  };
}

export function createLoaderCache(options = {}) {
  const hostWindow = options.hostWindow;
  const verify = options.verify;
  const warn = typeof options.onWarning === 'function' ? options.onWarning : () => {};
  if (!hostWindow || typeof verify !== 'function') throw new Error('[TLE Loader Cache] hostWindow 和 verify 必须提供。');
  let dbPromise = null;

  function storage() {
    try { return hostWindow.localStorage || null; } catch { return null; }
  }
  function invalidate() {
    const previous = dbPromise;
    dbPromise = null;
    previous?.then(db => { try { db.close(); } catch {} }).catch(() => {});
  }
  function getDb() {
    if (!dbPromise) {
      const opening = new Promise((resolve, reject) => {
        let factory;
        try { factory = hostWindow.indexedDB; }
        catch (error) { reject(error); return; }
        if (!factory?.open) { reject(new Error('IndexedDB 不可用。')); return; }
        let request;
        try { request = factory.open(DB_NAME, DB_VERSION); }
        catch (error) { reject(error); return; }
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'slot' });
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => { try { db.close(); } catch {} if (dbPromise === opening) dbPromise = null; };
          db.onclose = () => { if (dbPromise === opening) dbPromise = null; };
          resolve(db);
        };
        request.onerror = () => reject(request.error || new Error('IndexedDB 打开失败。'));
        request.onblocked = () => reject(new Error('IndexedDB 升级被其他页面阻塞。'));
      });
      dbPromise = opening;
      opening.catch(() => { if (dbPromise === opening) dbPromise = null; });
    }
    return dbPromise;
  }
  async function withReconnect(operation) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try { return await operation(await getDb()); }
      catch (error) {
        if (!LOST_CONNECTION.test(String(error?.message || error))) throw error;
        invalidate();
        if (attempt === 1) throw new Error('IndexedDB 断连后重新连接仍失败；原缓存未删除。' + (error?.message || error));
        warn('IndexedDB 连接中断，正在安全重连一次。', error);
      }
    }
  }
  async function idbRead(slot) {
    return withReconnect(db => new Promise((resolve, reject) => {
      let result = null;
      let transaction;
      try {
        transaction = db.transaction(STORE_NAME, 'readonly');
        const request = transaction.objectStore(STORE_NAME).get(slot);
        request.onsuccess = () => { result = request.result || null; };
        request.onerror = () => reject(request.error || new Error('IndexedDB 读取失败。'));
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = () => reject(transaction.error || new Error('IndexedDB 读取事务失败。'));
        transaction.onabort = () => reject(transaction.error || new Error('IndexedDB 读取事务中止。'));
      } catch (error) { reject(error); }
    }));
  }
  async function idbWrite(slot, record) {
    const payload = { ...serialize(record), slot };
    await withReconnect(db => new Promise((resolve, reject) => {
      let transaction;
      try {
        transaction = db.transaction(STORE_NAME, 'readwrite');
        transaction.objectStore(STORE_NAME).put(payload);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error('IndexedDB 写入失败。'));
        transaction.onabort = () => reject(transaction.error || new Error('IndexedDB 写入事务中止。'));
      } catch (error) { reject(error); }
    }));
    const readback = await idbRead(slot);
    if (!readback) throw new Error('IndexedDB 写入后没有读回缓存。');
    await verify(readback);
    if (readback.version !== record.version || readback.sha256 !== record.sha256) {
      throw new Error('IndexedDB 缓存读回与写入版本不一致。');
    }
    return readback;
  }
  function writePointer(key, slot, record) {
    const target = storage();
    if (!target) return false;
    try {
      target.removeItem(key);
      target.setItem(key, JSON.stringify({
        schema_version: 2, backend: 'indexedDB', slot,
        version: record.version, sha256: record.sha256,
        size_bytes: record.size_bytes, saved_at: new Date().toISOString(),
      }));
      return true;
    } catch (error) {
      warn('IndexedDB 缓存已验证，但 localStorage 索引写入失败。', error);
      return false;
    }
  }
  async function read(slot) {
    if (!['lkg', 'previous'].includes(slot)) throw new Error('未知缓存槽位：' + slot);
    const key = SLOT_KEYS[slot];
    try {
      const indexed = await idbRead(slot);
      if (indexed) {
        await verify(indexed);
        writePointer(key, slot, indexed);
        return indexed;
      }
    } catch (error) {
      warn('IndexedDB ' + slot + ' 读取失败，尝试兼容缓存。', error);
    }
    const target = storage();
    if (!target) return null;
    let legacy;
    try { legacy = JSON.parse(target.getItem(key) || 'null'); } catch { return null; }
    if (!legacy || legacy.schema_version === 2 || typeof legacy.source !== 'string') return null;
    try {
      await verify(legacy);
      try {
        const migrated = await idbWrite(slot, legacy);
        writePointer(key, slot, migrated);
        return migrated;
      } catch (error) {
        warn('旧 localStorage 缓存迁移失败；保留原始源码，不删除旧数据。', error);
        return legacy;
      }
    } catch (error) {
      warn('旧 localStorage 缓存完整性校验失败。', error);
      return null;
    }
  }
  async function write(slot, record) {
    if (!['lkg', 'previous', 'candidate'].includes(slot)) throw new Error('未知缓存槽位：' + slot);
    await verify(record);
    let db;
    try { db = await getDb(); }
    catch (openError) {
      if (slot === 'candidate') throw new Error('IndexedDB 不可用，候选源码不写入临时缓存：' + (openError?.message || openError));
      const target = storage();
      if (!target) throw new Error('IndexedDB 与 localStorage 均不可用。');
      const key = SLOT_KEYS[slot];
      const payload = JSON.stringify(serialize(record));
      target.setItem(key, payload);
      const readback = JSON.parse(target.getItem(key) || 'null');
      await verify(readback);
      return readback;
    }
    // Once IndexedDB opens, write failures are fatal. Never fork cache versions into localStorage.
    const stored = await idbWrite(slot, record);
    if (slot !== 'candidate') writePointer(SLOT_KEYS[slot], slot, stored);
    return stored;
  }
  async function close() {
    invalidate();
    return true;
  }
  return Object.freeze({ read, write, close });
}
