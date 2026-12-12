const DB_NAME = 'TLEHiddenFloorGuard';
const DB_VERSION = 1;
const STORE_NAME = 'chats';

function fail(message, cause) {
  const error = new Error('[TLE Chat Visibility Store] ' + message);
  if (cause !== undefined) error.cause = cause;
  return error;
}
function abortError() {
  const error = fail('模块已停用，数据库操作已取消。');
  error.name = 'AbortError';
  return error;
}

export function createChatVisibilityStore(options = {}) {
  const factory = options.indexedDB || null;
  let db = null;
  let opening = null;
  let destroyed = false;

  function assertAlive() {
    if (destroyed) throw fail('Service 已销毁。');
  }
  function assertSignal(signal) {
    assertAlive();
    if (signal?.aborted) throw abortError();
  }
  function open() {
    assertAlive();
    if (db) return Promise.resolve(db);
    if (opening) return opening;
    if (typeof factory?.open !== 'function') {
      const error = fail('当前宿主不支持 IndexedDB，隐藏楼层保护无法启用。');
      error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
      error.capability = 'storage:indexeddb';
      throw error;
    }
    opening = new Promise((resolve, reject) => {
      let request;
      try { request = factory.open(DB_NAME, DB_VERSION); }
      catch (error) { reject(error); return; }
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: 'chatKey' });
        }
      };
      request.onsuccess = () => {
        const database = request.result;
        if (destroyed) {
          try { database.close(); } catch {}
          reject(fail('Service 已销毁，拒绝保留数据库连接。'));
          return;
        }
        database.onversionchange = () => {
          try { database.close(); } catch {}
          if (db === database) db = null;
        };
        db = database;
        resolve(database);
      };
      request.onerror = () => reject(request.error || fail('隐藏楼层保护数据库打开失败。'));
      request.onblocked = () => reject(fail('隐藏楼层保护数据库被其他页面占用，请关闭重复的酒馆页面后重试。'));
    }).finally(() => { opening = null; });
    return opening;
  }
  function transact(mode, operation, signal, resolveOnRequest = false) {
    assertSignal(signal);
    return open().then(database => new Promise((resolve, reject) => {
      assertSignal(signal);
      let transaction;
      let settled = false;
      const cleanup = () => signal?.removeEventListener?.('abort', onAbort);
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error);
        else resolve(value);
      };
      const onAbort = () => {
        try { transaction?.abort(); } catch {}
        finish(abortError());
      };
      try {
        transaction = database.transaction(STORE_NAME, mode);
        signal?.addEventListener?.('abort', onAbort, { once: true });
        const store = transaction.objectStore(STORE_NAME);
        const request = operation(store);
        let value = null;
        if (request) {
          request.onsuccess = () => {
            value = request.result ?? null;
            // A readonly request's result is complete and stable at onsuccess.
            // Do not hold the caller behind transaction.oncomplete; writes still
            // wait for oncomplete below as their durable acknowledgement.
            if (resolveOnRequest) finish(null, value);
          };
          request.onerror = () => finish(request.error || fail('IndexedDB 请求失败。'));
        }
        transaction.oncomplete = () => finish(null, value);
        transaction.onerror = () => finish(transaction.error || fail('IndexedDB 事务失败。'));
        transaction.onabort = () => finish(signal?.aborted ? abortError() :
          (transaction.error || fail('IndexedDB 事务已中止。')));
        if (signal?.aborted) onAbort();
      } catch (error) { finish(error); }
    }));
  }
  async function read(chatKey, signal) {
    assertSignal(signal);
    const key = String(chatKey || '');
    if (!key || key.length > 1024) throw fail('聊天标识无效。');
    return transact('readonly', store => store.get(key), signal, true);
  }
  async function write(record, signal) {
    assertSignal(signal);
    if (!record || typeof record !== 'object' || Array.isArray(record) ||
        record.schemaVersion !== 1 || typeof record.chatKey !== 'string' ||
        !record.chatKey || record.chatKey.length > 1024 || !Array.isArray(record.records)) {
      throw fail('隐藏楼层保护记录格式无效。');
    }
    const value = {
      schemaVersion: 1,
      chatKey: record.chatKey,
      records: record.records,
      updatedAt: Number.isFinite(Number(record.updatedAt)) ? Number(record.updatedAt) : Date.now(),
    };
    await transact('readwrite', store => store.put(value), signal);
    assertSignal(signal);
    // IDB transaction completion is the write acknowledgement. The feature's
    // scheduled verification performs the next read; avoid a second full
    // record-array read/serialization on every hide operation.
    return true;
  }

  function createModuleView({ id, signal } = {}) {
    const ownerId = String(id || '').trim();
    if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail('模块 ID 无效。');
    if (!signal || typeof signal.aborted !== 'boolean' ||
        typeof signal.addEventListener !== 'function' || signal.aborted) {
      throw fail('必须绑定有效且尚未终止的模块 AbortSignal。');
    }
    let viewDestroyed = false;
    const assertActive = () => {
      assertAlive();
      if (viewDestroyed || signal.aborted) throw abortError();
    };
    return Object.freeze({
      async read(chatKey) { assertActive(); return read(chatKey, signal); },
      async write(record) { assertActive(); return write(record, signal); },
      destroy() { viewDestroyed = true; return true; },
    });
  }

  return Object.freeze({
    createModuleView,
    destroy() {
      if (destroyed) return false;
      destroyed = true;
      try { db?.close(); } catch {}
      db = null;
      return true;
    },
  });
}
