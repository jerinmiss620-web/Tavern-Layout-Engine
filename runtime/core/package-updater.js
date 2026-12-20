import { createPackageEvidence } from './package-evidence.js';
import { PACKAGE_MANIFEST_URLS, getPackageManifestRoutes } from './package-channel.js';

// Stable hotfix: fetch the mutable Runtime manifest from multiple origins before activating packages.

const DB_NAME = 'TLE_Core_Module_Cache';
const DB_VERSION = 1;
const STORE_MODULES = 'modules';
const STORE_MANIFESTS = 'manifests';
const STORE_STATES = 'states';
const MAX_PACKAGE_BYTES = 10 * 1024 * 1024;
const CACHE_READ_BATCH_SIZE = 16;
const RESTORE_PRELOAD_CONCURRENCY = 3;
const TEST_RESTORE_ACTIVATION_BUDGET_MS = 32;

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
  const failed = settled.find(result => result.status === 'rejected');
  if (failed) throw failed.reason;
}
const ID_PATTERN = /^[a-z][a-z0-9.-]{0,95}$/;
const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const PERMISSION_PATTERN = /^(?:settings:(?:read|write)|events:subscribe|service:[a-z][a-z0-9.-]{0,95})$/;

function versionParts(value) {
  return String(value).split(/[+-]/, 1)[0].split('.').map(Number);
}
function compareVersions(left, right) {
  const a = versionParts(left), b = versionParts(right);
  for (let index = 0; index < 3; index++) {
    const av = Number.isFinite(a[index]) ? a[index] : 0;
    const bv = Number.isFinite(b[index]) ? b[index] : 0;
    if (av !== bv) return av > bv ? 1 : -1;
  }
  return 0;
}
function safeString(value, limit = 160) {
  return String(value ?? '').slice(0, limit);
}
function makeKey(channel, id, suffix) {
  return 'v3:' + channel + ':' + id + ':' + suffix;
}
function manifestKey(channel) {
  return 'v3:' + channel + ':latest';
}
function hexToBase64(hex, win) {
  const bytes = new Uint8Array(hex.match(/.{2}/g).map(value => parseInt(value, 16)));
  let binary = '';
  for (const value of bytes) binary += String.fromCharCode(value);
  return win.btoa(binary);
}
function sourceRoutes(sourceUrl) {
  const match = String(sourceUrl).match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([a-f0-9]{40})\/(.+)$/);
  if (!match) throw new Error('Package source_url 必须是固定 commit 的 raw GitHub 地址。');
  const [, owner, repo, commit, path] = match;
  const immutable = owner + '/' + repo + '@' + commit + '/' + path;
  return [
    'https://cdn.jsdelivr.net/gh/' + immutable,
    'https://fastly.jsdelivr.net/gh/' + immutable,
    sourceUrl,
  ];
}
function validateManifest(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      input.schema_version !== 1 || input.project !== 'Tavern Layout Engine' ||
      input.api_version !== 3 || !VERSION_PATTERN.test(String(input.version || '')) ||
      !['stable', 'test'].includes(input.channel) ||
      !Array.isArray(input.packages) || input.packages.length > 64) {
    throw new Error('[TLE Package Updater] Package manifest schema/channel/API version is invalid.');
  }
  const ids = new Set();
  const packages = input.packages.map(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Package record must be an object.');
    const id = String(item.id || '');
    const version = String(item.version || '');
    const name = String(item.name || '').trim();
    const commit = String(item.source_commit || '');
    const path = String(item.source_path || '');
    const sourceUrl = String(item.source_url || '');
    const globalName = String(item.global_name || '');
    const permissions = item.permissions;
    const settingsVersion = Number(item.settings_schema_version);
    const size = Number(item.size_bytes);
    const sha = String(item.sha256 || '').toLowerCase();
    if (!ID_PATTERN.test(id) || ids.has(id)) throw new Error('Package ID is invalid or duplicated: ' + id);
    ids.add(id);
    if (!VERSION_PATTERN.test(version)) throw new Error('Package version is invalid: ' + id);
    if (!name || name.length > 64) throw new Error('Package name is invalid: ' + id);
    if (item.api_version !== 3) throw new Error('Package API version must be 3: ' + id);
    if (!Number.isInteger(settingsVersion) || settingsVersion < 1) throw new Error('Package settings schema version is invalid: ' + id);
    if (typeof item.enabled_by_default !== 'boolean') throw new Error('Package enabled_by_default must be boolean: ' + id);
    if (!Array.isArray(permissions) || permissions.some(value => typeof value !== 'string' || !PERMISSION_PATTERN.test(value)) ||
        new Set(permissions).size !== permissions.length) throw new Error('Package permissions are invalid: ' + id);
    if (item.dependencies !== undefined && (!Array.isArray(item.dependencies) || item.dependencies.length !== 0)) {
      throw new Error('Core API v3 packages cannot declare dependencies: ' + id);
    }
    if (!globalName.startsWith('TLEPackages.') ||
        !/^TLEPackages(?:\.[A-Za-z][A-Za-z0-9]*)+$/.test(globalName)) {
      throw new Error('Package global_name is invalid: ' + id);
    }
    if (!commit || !/^[a-f0-9]{40}$/.test(commit)) throw new Error('Package source commit is invalid: ' + id);
    const expectedPrefix = 'runtime/packages/' + id + '/v' + version + '/';
    if (!path.startsWith(expectedPrefix) || path.includes('..') || !/\.js$/.test(path)) {
      throw new Error('Package source_path is invalid: ' + id);
    }
    const expectedUrl = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + commit + '/' + path;
    if (sourceUrl !== expectedUrl) throw new Error('Package source_url does not match its immutable commit/path: ' + id);
    if (!/^[a-f0-9]{64}$/.test(sha)) throw new Error('Package SHA-256 is invalid: ' + id);
    if (!Number.isInteger(size) || size < 1 || size > MAX_PACKAGE_BYTES) throw new Error('Package size is outside the allowed range: ' + id);
    const order = item.order === undefined ? 0 : Number(item.order);
    if (!Number.isFinite(order)) throw new Error('Package order is invalid: ' + id);
    return Object.freeze({
      id, name, version, api_version: 3, settings_schema_version: settingsVersion,
      enabled_by_default: item.enabled_by_default,
      permissions: Object.freeze([...permissions]),
      global_name: globalName, source_path: path, source_commit: commit,
      source_url: sourceUrl, sha256: sha, size_bytes: size, order,
    });
  });
  packages.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return Object.freeze({
    schema_version: 1, project: input.project, api_version: 3,
    version: String(input.version), channel: input.channel,
    revision: Number.isSafeInteger(input.revision) && input.revision >= 0 ? input.revision : 0,
    packages: Object.freeze(packages),
  });
}

function createPackageCache(factory) {
  let dbPromise = null;
  let closed = false;
  function open() {
    if (closed) return Promise.reject(new Error('Package cache 已关闭。'));
    if (dbPromise) return dbPromise;
    if (!factory || typeof factory.open !== 'function') return Promise.reject(new Error('IndexedDB 不可用，Package LKG 无法安全保存。'));
    const pending = new Promise((resolve, reject) => {
      let request;
      try { request = factory.open(DB_NAME, DB_VERSION); }
      catch (error) { reject(error); return; }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_MODULES)) db.createObjectStore(STORE_MODULES, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(STORE_MANIFESTS)) db.createObjectStore(STORE_MANIFESTS, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(STORE_STATES)) db.createObjectStore(STORE_STATES, { keyPath: 'key' });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          try { db.close(); } catch {}
          if (dbPromise === pending) dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error('Package cache open failed.'));
      request.onblocked = () => reject(new Error('Package cache open blocked.'));
    });
    dbPromise = pending;
    pending.catch(() => { if (dbPromise === pending) dbPromise = null; });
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
        const req = method === 'getAll' ? objectStore.getAll()
          : method === 'get' ? objectStore.get(value)
          : method === 'put' ? objectStore.put(value)
          : null;
        if (!req) throw new Error('Unsupported cache operation: ' + method);
        req.onsuccess = () => { result = req.result; };
        req.onerror = () => reject(req.error || new Error('Package cache request failed.'));
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = () => reject(transaction.error || new Error('Package cache transaction failed.'));
        transaction.onabort = () => reject(transaction.error || new Error('Package cache transaction aborted.'));
      } catch (error) { reject(error); }
    });
  }
  async function put(storeName, record) {
    await request(storeName, 'readwrite', 'put', record);
    const saved = await request(storeName, 'readonly', 'get', record.key);
    if (!saved || saved.key !== record.key) throw new Error('Package cache read-back failed: ' + record.key);
    return saved;
  }
  async function getModule(channel, id, version) {
    return request(STORE_MODULES, 'readonly', 'get', makeKey(channel, id, version));
  }
  async function readBatch(storeName, items, keyFor, measureRead) {
    const requests = Array.isArray(items) ? items : [];
    if (!requests.length) return [];
    const db = await open();
    return new Promise((resolve, reject) => {
      let transaction = null;
      let objectStore = null;
      try {
        transaction = db.transaction(storeName, 'readonly');
        objectStore = transaction.objectStore(storeName);
      } catch (error) {
        try { transaction?.abort(); } catch {}
        reject(error);
        return;
      }
      const transactionDone = new Promise((resolveTransaction, rejectTransaction) => {
        transaction.oncomplete = () => resolveTransaction(true);
        transaction.onerror = () => rejectTransaction(transaction.error || new Error('Package cache transaction failed.'));
        transaction.onabort = () => rejectTransaction(transaction.error || new Error('Package cache transaction aborted.'));
      });
      let reads;
      try {
        reads = requests.map(item => {
          const read = () => new Promise((resolveRead, rejectRead) => {
            let request;
            try { request = objectStore.get(keyFor(item)); }
            catch (error) { rejectRead(error); return; }
            request.onsuccess = () => resolveRead(request.result || null);
            request.onerror = () => rejectRead(request.error || new Error('Package cache request failed.'));
          });
          return typeof measureRead === 'function' ? measureRead(item, read) : read();
        });
      } catch (error) {
        try { transaction.abort(); } catch {}
        reject(error);
        return;
      }
      const readsDone = Promise.all(reads);
      readsDone.catch(() => {});
      Promise.all([readsDone, transactionDone]).then(([records]) => resolve(records), reject);
    });
  }
  async function getModules(channel, items, measureRead) {
    return readBatch(STORE_MODULES, items, item => makeKey(channel, item.id, item.version), measureRead);
  }
  async function getStates(items) {
    return readBatch(STORE_STATES, items, item => makeKey(item.channel, item.id, 'state'));
  }
  async function putModule(record) {
    const saved = await put(STORE_MODULES, record);
    if (saved.sha256 !== record.sha256 || saved.source !== record.source ||
        saved.size_bytes !== record.size_bytes) throw new Error('Package source cache verification failed: ' + record.id);
    return saved;
  }
  async function getState(channel, id) {
    return request(STORE_STATES, 'readonly', 'get', makeKey(channel, id, 'state'));
  }
  async function putState(state) {
    const saved = await put(STORE_STATES, state);
    if (saved.activeVersion !== state.activeVersion || saved.previousVersion !== state.previousVersion ||
        saved.enabled !== state.enabled) throw new Error('Package state cache verification failed: ' + state.id);
    return saved;
  }
  async function listStates(channel) {
    const all = await request(STORE_STATES, 'readonly', 'getAll');
    return all.filter(item => item?.channel === channel && typeof item.id === 'string' &&
      item.key === makeKey(channel, item.id, 'state'));
  }
  async function putManifest(manifest) {
    return put(STORE_MANIFESTS, manifest);
  }
  function close() {
    if (closed) return false;
    closed = true;
    if (dbPromise) void dbPromise.then(db => { try { db.close(); } catch {} }).catch(() => {});
    dbPromise = null;
    return true;
  }
  return Object.freeze({ open, getModule, getModules, putModule, getState, getStates, putState, listStates, putManifest, close });
}

export function createPackageUpdater(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  const channel = String(options.channel || 'stable');
  if (!Object.hasOwn(PACKAGE_MANIFEST_URLS, channel)) throw new Error('Unsupported package update channel: ' + channel);
  const evidence = createPackageEvidence(channel);
  const manifestUrl = String(options.manifestUrl || PACKAGE_MANIFEST_URLS[channel]);
  const expectedManifestVersion = String(options.coreVersion || '').trim();
  const fetcher = options.fetcher || hostWindow?.fetch?.bind(hostWindow);
  const TextEncoderCtor = options.TextEncoder || hostWindow?.TextEncoder || globalThis.TextEncoder;
  const setTimer = hostWindow?.setTimeout?.bind(hostWindow) || globalThis.setTimeout.bind(globalThis);
  const clearTimer = hostWindow?.clearTimeout?.bind(hostWindow) || globalThis.clearTimeout.bind(globalThis);
  const configuredManifestTimeout = Number(options.manifestTimeoutMs);
  const manifestTimeoutMs = Number.isFinite(configuredManifestTimeout) && configuredManifestTimeout > 0
    ? Math.min(60000, Math.max(1, Math.round(configuredManifestTimeout)))
    : 12000;
  const cache = options.cache || createPackageCache(hostWindow?.indexedDB);
  const executeOverride = typeof options.executeSource === 'function' ? options.executeSource : null;
  const onVerifiedModuleSource = typeof options.onVerifiedModuleSource === 'function' ? options.onVerifiedModuleSource : null;
  const startupTrace = options.startupTrace || null;
  function measureStartup(name, callback, metadata = {}) {
    return typeof startupTrace?.measure === 'function'
      ? startupTrace.measure(name, callback, metadata)
      : callback();
  }
  function yieldToMainThread() {
    const scheduler = hostWindow?.scheduler;
    if (typeof scheduler?.yield === 'function') {
      try {
        const scheduled = scheduler.yield.call(scheduler);
        if (scheduled && typeof scheduled.then === 'function') return scheduled;
      } catch {}
    }

    const MessageChannelCtor = hostWindow?.MessageChannel || globalThis.MessageChannel;
    if (typeof MessageChannelCtor === 'function') {
      let channel = null;
      try { channel = new MessageChannelCtor(); } catch {}
      if (channel?.port1 && channel?.port2) {
        return new Promise(resolve => {
          let settled = false;
          const cleanup = () => {
            try { channel.port1.onmessage = null; } catch {}
            try { channel.port1.close?.(); } catch {}
            try { channel.port2.close?.(); } catch {}
          };
          const finish = () => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve();
          };
          try {
            channel.port1.onmessage = finish;
            channel.port2.postMessage(0);
          } catch {
            if (!settled) {
              settled = true;
              cleanup();
              setTimer(resolve, 0);
            }
          }
        });
      }
      try { channel?.port1?.close?.(); } catch {}
      try { channel?.port2?.close?.(); } catch {}
    }

    return new Promise(resolve => setTimer(resolve, 0));
  }
  const now = typeof options.now === 'function' ? options.now : () => new Date().toISOString();
  let destroyed = false;
  let updatePromise = null;
  let remotePromise = null;
  let remoteController = null;

  function assertAlive() {
    if (destroyed) throw new Error('[TLE Package Updater] Updater 已销毁。');
  }
  function assertSignal(signal) {
    // destroy() is also a cancellation boundary, even if a host AbortController
    // does not propagate its event to an in-flight adapter consistently.
    if (signal?.aborted || destroyed) {
      const error = new Error('Package update 已取消。');
      error.name = 'AbortError';
      throw error;
    }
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
        const x = w[i - 15];
        const y = w[i - 2];
        const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
        const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
    }
    return H.map(value => value.toString(16).padStart(8, '0')).join('');
  }
  
  async function hashSource(source) {
    if (typeof TextEncoderCtor !== 'function') {
      throw new Error('当前宿主缺少 UTF-8 编码能力，无法验证 Package SHA-256。');
    }
    const bytes = new TextEncoderCtor().encode(source);
    // SubtleCrypto is restricted to secure contexts; LAN HTTP origins on iPhone
    // must still verify the exact pinned digest rather than fail every package.
    const subtle = hostWindow?.crypto?.subtle;
    if (typeof subtle?.digest === 'function') {
      try {
        const digest = await subtle.digest('SHA-256', bytes);
        const sha256 = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
        return { bytes, sha256 };
      } catch {
        // Non-secure origins and restricted WebKit contexts may expose WebCrypto
        // without a usable SubtleCrypto digest. Preserve SHA-256 verification
        // with the same deterministic implementation used by the legacy Loader.
      }
    }
    return { bytes, sha256: sha256Fallback(bytes) };
  }
  async function fetchSource(record, signal, attempt = null) {
    if (typeof fetcher !== 'function') throw new Error('Package 源码下载接口不可用。');
    let lastError = null;
    const routes = sourceRoutes(record.source_url);
    const routeNames = ['jsdelivr', 'fastly', 'raw'];
    for (let index = 0; index < routes.length; index++) {
      const url = routes[index];
      const route = routeNames[index] || 'raw';
      assertSignal(signal);
      const metadata = { packageId: record.id, version: record.version, source: 'network', route };
      try {
        if (attempt) { attempt.route = route; attempt.stage = 'download'; }
        const response = await measureStartup('runtime.package.source-fetch', () => fetcher(url, { cache: 'no-cache', signal }), metadata);
        if (!response?.ok) throw new Error('HTTP ' + (response?.status ?? 'unknown'));
        const source = await measureStartup('runtime.package.source-read', () => response.text(), metadata);
        const verified = await measureStartup('runtime.package.source-verify', () => hashSource(source), metadata);
        if (attempt) { attempt.stage = 'integrity'; attempt.digest = verified.sha256; }
        if (verified.bytes.byteLength !== record.size_bytes || verified.sha256 !== record.sha256) {
          if (attempt) attempt.mismatch = { route, digest: verified.sha256 };
          throw new Error('Package 源码大小或 SHA-256 校验失败。');
        }
        return source;
      } catch (error) {
        if (error?.name === 'AbortError') throw error;
        lastError = error;
      }
    }
    if (attempt?.mismatch) Object.assign(attempt, attempt.mismatch, { stage: 'integrity' });
    throw new Error('Package 源码下载/校验失败：' + record.id + ' · ' + safeString(lastError?.message || lastError));
  }
  function resolveGlobal(globalName) {
    let current = hostWindow;
    for (const part of globalName.split('.')) current = current?.[part];
    return current || null;
  }
  function assignGlobal(globalName, value) {
    const parts = globalName.split('.');
    let current = hostWindow;
    for (const part of parts.slice(0, -1)) {
      if (!current[part] || typeof current[part] !== 'object') current[part] = {};
      current = current[part];
    }
    const last = parts.at(-1);
    if (value == null) {
      try { delete current[last]; } catch { current[last] = undefined; }
    } else current[last] = value;
  }
  function definitionFromGlobal(record) {
    const module = resolveGlobal(record.global_name);
    return module && typeof module === 'object' ? module.definition || null : null;
  }
  function validateDefinition(record, definition) {
    if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
      throw new Error('Package 未导出 definition：' + record.id);
    }
    if (definition.id !== record.id || definition.name !== record.name ||
        definition.version !== record.version || definition.apiVersion !== 3 ||
        definition.settingsSchemaVersion !== record.settings_schema_version ||
        definition.enabledByDefault !== record.enabled_by_default) {
      throw new Error('Package definition 与 manifest 元数据不一致：' + record.id);
    }
    if (!Array.isArray(definition.permissions)) throw new Error('Package permissions 缺失：' + record.id);
    const expected = [...record.permissions].sort();
    const actual = [...definition.permissions].sort();
    if (JSON.stringify(expected) !== JSON.stringify(actual)) throw new Error('Package permissions 与 manifest 不一致：' + record.id);
    if (Object.prototype.hasOwnProperty.call(definition, 'dependencies') ||
        Object.prototype.hasOwnProperty.call(definition, 'parentId')) {
      throw new Error('Core API v3 禁止 package dependencies/parentId：' + record.id);
    }
    return definition;
  }
  function integrityFor(sha256) {
    return 'sha256-' + hexToBase64(sha256, hostWindow);
  }
  async function appendScript(url, integrity, signal, phase, metadata = {}) {
    if (!hostDocument?.createElement || !hostDocument.head) throw new Error('宿主 document.head 不可用。');
    const script = measureStartup('runtime.package.' + phase + '.script-element-create', () => {
      const element = hostDocument.createElement('script');
      element.async = true;
      element.src = url;
      element.crossOrigin = 'anonymous';
      if (integrity) element.integrity = integrity;
      return element;
    }, metadata);
    await measureStartup('runtime.package.' + phase + '.script-append-wait', async () => {
      let finish = null;
      const loadPromise = new Promise((resolve, reject) => {
        let settled = false;
        const cleanup = () => {
          signal?.removeEventListener?.('abort', onAbort);
          script.onload = null;
          script.onerror = null;
          try { script.remove(); } catch {}
        };
        finish = error => {
          if (settled) return;
          settled = true;
          cleanup();
          if (error) reject(error); else resolve(true);
        };
        const onAbort = () => finish(Object.assign(new Error('Package script load aborted.'), { name: 'AbortError' }));
        script.onload = () => finish(null);
        script.onerror = () => finish(new Error('Package script load failed: ' + url));
        signal?.addEventListener?.('abort', onAbort, { once: true });
      });
      if (signal?.aborted) {
        finish?.(Object.assign(new Error('Package script load aborted.'), { name: 'AbortError' }));
      } else {
        try {
          measureStartup('runtime.package.' + phase + '.script-append', () => hostDocument.head.appendChild(script), metadata);
        } catch (error) {
          finish?.(error);
        }
      }
      await measureStartup('runtime.package.' + phase + '.script-load-wait', () => loadPromise, metadata);
    }, metadata);
  }
  async function executeBlobSource(record, source, signal, phase, metadata) {
    if (typeof hostWindow?.Blob !== 'function' || typeof hostWindow?.URL?.createObjectURL !== 'function') {
      throw new Error('Blob script fallback is unavailable.');
    }
    const url = measureStartup('runtime.package.' + phase + '.blob-create', () =>
      hostWindow.URL.createObjectURL(new hostWindow.Blob([source], { type: 'text/javascript' })),
    metadata);
    try {
      await appendScript(url, null, signal, phase, metadata);
      const module = measureStartup('runtime.package.' + phase + '.module-resolve', () => {
        const resolved = resolveGlobal(record.global_name);
        if (resolved?.definition?.id === record.id && resolved.definition.version === record.version) return resolved;
        throw new Error('Verified cached Package did not expose its definition.');
      }, metadata);
      try { onVerifiedModuleSource?.(url, record.id, record.version); } catch {}
      return module;
    } finally {
      try {
        measureStartup('runtime.package.' + phase + '.blob-revoke', () => hostWindow.URL.revokeObjectURL(url), metadata);
      } catch {}
    }
  }
  async function executeNetworkSource(record, signal, phase = 'update', initialError = null) {
    const integrity = integrityFor(record.sha256);
    const routeNames = ['jsdelivr', 'fastly', 'raw'];
    let lastError = initialError;
    const routes = sourceRoutes(record.source_url);
    for (let index = 0; index < routes.length; index++) {
      const url = routes[index];
      const route = routeNames[index] || 'raw';
      assertSignal(signal);
      try {
        return await measureStartup('runtime.package.' + phase + '.script-load', async () => {
          await appendScript(url, integrity, signal, phase, { packageId: record.id, version: record.version, source: 'network', route });
          return measureStartup('runtime.package.' + phase + '.module-resolve', () => {
            const module = resolveGlobal(record.global_name);
            if (module?.definition?.id === record.id && module.definition.version === record.version) return module;
            throw new Error('Package script loaded but its definition is missing or mismatched.');
          }, { packageId: record.id, version: record.version, source: 'network', route });
        }, { packageId: record.id, version: record.version, source: 'network', route });
      } catch (error) {
        if (error?.name === 'AbortError') throw error;
        lastError = error;
      }
    }
    throw new Error('Package script execution failed: ' + record.id + ' · ' + safeString(lastError?.message || lastError));
  }
  async function executeSource(record, source, signal, phase = 'update') {
    if (executeOverride) return executeOverride(record, source);
    const metadata = { packageId: record.id, version: record.version, source: 'memory', route: 'blob' };

    // Every caller supplies source only after fetchSource() or verifyCached() has
    // checked its SHA-256. Execute those exact verified bytes locally first;
    // use immutable remote SRI routes only as a CSP/Blob compatibility fallback.
    try {
      return await measureStartup('runtime.package.' + phase + '.script-load', () =>
        executeBlobSource(record, source, signal, phase, metadata), metadata);
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      return executeNetworkSource(record, signal, phase, error);
    }
  }
  async function cachedRecord(record) {
    return {
      key: makeKey(record.channel, record.id, record.version),
      channel: record.channel, id: record.id, name: record.name, version: record.version,
      api_version: record.api_version, settings_schema_version: record.settings_schema_version,
      enabled_by_default: record.enabled_by_default, permissions: [...record.permissions],
      global_name: record.global_name, source_path: record.source_path,
      source_commit: record.source_commit, source_url: record.source_url,
      sha256: record.sha256, size_bytes: record.size_bytes, source: record.source,
    };
  }
  async function verifyCached(record) {
    if (!record || typeof record.source !== 'string') throw new Error('Package LKG source is missing.');
    const verified = await hashSource(record.source);
    if (verified.sha256 !== record.sha256 || verified.bytes.byteLength !== record.size_bytes) {
      throw new Error('Package LKG hash/size verification failed: ' + record.id);
    }
    return verified;
  }
  async function applyRecord(core, record, source, enabled, signal, phase = 'update', prepared = null) {
    const metadata = { packageId: record.id, version: record.version };
    const current = core.getStatus(record.id);
    const previousGlobal = prepared ? prepared.previousGlobal : resolveGlobal(record.global_name);
    const previousDefinition = prepared ? prepared.previousDefinition : previousGlobal?.definition || null;
    let coreMutationStarted = false;
    try {
      const module = prepared?.module || await executeSource(record, source, signal, phase);
      const definition = validateDefinition(record, module?.definition || definitionFromGlobal(record));
      if (current && !enabled && current.status === 'active') {
        coreMutationStarted = true;
        await measureStartup('runtime.package.' + phase + '.core-stop', () => core.stop(record.id), metadata);
      }
      if (current) {
        coreMutationStarted = true;
        await core.replace(record.id, definition);
      } else {
        coreMutationStarted = true;
        core.register(definition);
      }
      let status = core.getStatus(record.id);
      if (enabled && status?.status !== 'active') {
        coreMutationStarted = true;
        await measureStartup('runtime.package.' + phase + '.core-start', () => core.start(record.id), metadata);
      } else if (!enabled && status?.status === 'active') {
        coreMutationStarted = true;
        await measureStartup('runtime.package.' + phase + '.core-stop', () => core.stop(record.id), metadata);
      }
      coreMutationStarted = true;
      core.setEnabledState(record.id, enabled);
      status = core.getStatus(record.id);
      if (enabled && status?.status !== 'active') throw new Error('Package 未进入 active 状态：' + record.id);
      if (!enabled && status?.status === 'active') throw new Error('Package 应保持停用状态：' + record.id);
      return { status, previousVersion: current?.version || null };
    } catch (error) {
      if (coreMutationStarted) {
        // Core.replace already restarts the previous definition if init fails.
        // Replacing it again would tear down a healthy instance a second time.
        const restored = current?.status === 'active' && current.version !== record.version
          ? core.getStatus(record.id) : null;
        if (restored?.status === 'active' && restored.version === current.version) {
          assignGlobal(record.global_name, previousGlobal);
          throw error;
        }
        if (current && previousDefinition) {
          try { await core.replace(record.id, previousDefinition); } catch {}
        } else {
          try {
            if (core.getStatus(record.id)) await core.stop(record.id);
            if (core.getStatus(record.id)) core.setEnabledState(record.id, false);
          } catch {}
        }
      }
      assignGlobal(record.global_name, previousGlobal);
      throw error;
    }
  }
  async function restore(core) {
    assertAlive();
    if (updatePromise || remotePromise) throw new Error('Package update 正在执行，不能并行恢复。');
    await measureStartup('package.restore.cache-open', () => cache.open(), { source: 'indexeddb' });
    const states = await measureStartup('package.restore.state-list', () => cache.listStates(channel), { source: 'indexeddb' });
    const restored = [], rolledBack = [], failed = [];
    const activeCache = new Map();

    // Batch only the current-version reads. Package verification, script execution,
    // Core registration/start and LKG rollback remain sequential and unchanged.
    if (typeof cache.getModules === 'function') {
      const activeRequests = states
        .filter(state => typeof state.activeVersion === 'string')
        .map(state => ({ id: state.id, version: state.activeVersion }));
      for (let offset = 0; offset < activeRequests.length; offset += CACHE_READ_BATCH_SIZE) {
        const batch = activeRequests.slice(offset, offset + CACHE_READ_BATCH_SIZE);
        try {
          const records = await measureStartup('package.restore.cache-batch-read', () =>
            cache.getModules(channel, batch, (item, read) => measureStartup(
              'runtime.package.restore.cache-read',
              read,
              { packageId: item.id, version: item.version, source: 'indexeddb' },
            )),
          { source: 'indexeddb' });
          batch.forEach((item, index) => {
            activeCache.set(makeKey(channel, item.id, item.version), records[index] || null);
          });
        } catch {
          // If a batch transaction is unavailable, retain the original per-package read path.
          break;
        }
      }
    }

    const activePreparation = new Map();
    const activePreloadCandidates = [];
    if (!executeOverride) {
      for (const state of states) {
        if (typeof state.activeVersion !== 'string') continue;
        const cacheKey = makeKey(channel, state.id, state.activeVersion);
        if (!activeCache.has(cacheKey)) continue;
        const cached = activeCache.get(cacheKey);
        if (!cached) continue;
        const previousGlobal = resolveGlobal(cached.global_name);
        activePreloadCandidates.push({
          cacheKey,
          cached,
          previousGlobal,
          previousDefinition: previousGlobal?.definition || null,
        });
      }

      // Package entry points publish their own definition globals at evaluation
      // time; Core registration, init/start and state commits remain ordered below.
      await runBounded(activePreloadCandidates, RESTORE_PRELOAD_CONCURRENCY, async item => {
        const { cached, cacheKey, previousGlobal, previousDefinition } = item;
        const record = { ...cached, channel };
        const prepared = { previousGlobal, previousDefinition, module: null, verifyError: null, blobError: null };
        activePreparation.set(cacheKey, prepared);
        try {
          await measureStartup('runtime.package.restore.cache-verify', () => verifyCached(cached), {
            packageId: record.id, version: record.version, source: 'lkg',
          });
        } catch (error) {
          prepared.verifyError = error;
          return;
        }
        try {
          prepared.module = await measureStartup('runtime.package.restore.script-load', () =>
            executeBlobSource(record, cached.source, null, 'restore', {
              packageId: record.id, version: record.version, source: 'memory', route: 'blob',
            }),
          { packageId: record.id, version: record.version, source: 'memory', route: 'blob' });
        } catch (error) {
          if (error?.name === 'AbortError') throw error;
          prepared.blobError = error;
          // A failed Blob script may have partially assigned its package global.
          // Restore the pre-load value before attempting the immutable SRI fallback.
          assignGlobal(record.global_name, previousGlobal);
        }
      });
    }

    // Test-only experiment: yield between complete package transactions, never
    // during registration/start or LKG rollback. Keep the Core Ready barrier.
    const activationClock = hostWindow?.performance?.now?.bind(hostWindow.performance) || Date.now;
    let activationSliceStart = activationClock();
    let completedActivation = false;
    for (const state of states) {
      const versions = [state.activeVersion, state.previousVersion].filter((value, index, all) =>
        typeof value === 'string' && all.indexOf(value) === index);
      if (!versions.length) continue;
      assertAlive();
      if (channel === 'test' && completedActivation &&
          activationClock() - activationSliceStart >= TEST_RESTORE_ACTIVATION_BUDGET_MS) {
        await measureStartup('package.restore.activation-yield', yieldToMainThread);
        assertAlive();
        activationSliceStart = activationClock();
      }
      let loaded = false;
      let lastError = null;
      for (const version of versions) {
        const metadata = { packageId: state.id, version, source: 'indexeddb' };
        const cacheKey = makeKey(channel, state.id, version);
        const cached = version === state.activeVersion && activeCache.has(cacheKey)
          ? activeCache.get(cacheKey)
          : await measureStartup('runtime.package.restore.cache-read', () =>
            cache.getModule(channel, state.id, version), metadata);
        if (!cached) { lastError = new Error('Cached Package record missing.'); continue; }
        try {
          const record = { ...cached, channel };
          const enabled = state.enabled !== false;
          let prepared = null;
          const active = version === state.activeVersion ? activePreparation.get(cacheKey) : null;
          if (active) {
            if (active.verifyError) throw active.verifyError;
            let module = active.module;
            if (!module) {
              try {
                module = await executeNetworkSource(record, null, 'restore', active.blobError);
              } catch (error) {
                assignGlobal(record.global_name, active.previousGlobal);
                throw error;
              }
            }
            prepared = {
              module,
              previousGlobal: active.previousGlobal,
              previousDefinition: active.previousDefinition,
            };
          } else {
            await measureStartup('runtime.package.restore.cache-verify', () => verifyCached(cached), {
              packageId: state.id, version, source: 'lkg',
            });
          }
          await applyRecord(core, record, cached.source, enabled, null, 'restore', prepared);
          if (version !== state.activeVersion) {
            await measureStartup('runtime.package.restore.state-write', () => cache.putState({
              ...state, activeVersion: version, previousVersion: state.activeVersion,
              failedVersion: state.activeVersion, updatedAt: now(),
            }), { packageId: state.id, version, source: 'indexeddb' });
            rolledBack.push({ id: state.id, from: state.activeVersion, to: version });
          } else restored.push({ id: state.id, version });
          evidence.applied(record, version === state.activeVersion ? 'cache' : 'rollback');
          loaded = true;
          break;
        } catch (error) {
          evidence.attempt(cached, 'restore', 'cache');
          lastError = error;
        }
      }
      if (!loaded) failed.push({ id: state.id, error: safeString(lastError?.message || lastError) });
      completedActivation = true;
    }
    return Object.freeze({
      restored: Object.freeze(restored), rolledBack: Object.freeze(rolledBack), failed: Object.freeze(failed),
    });
  }
  async function update(core, input, internalOptions = {}) {
    assertAlive();
    if (updatePromise || (remotePromise && internalOptions.fromRemote !== true)) throw new Error('Package update 已在执行。');
    const signal = internalOptions.signal || null;
    const manifest = validateManifest(input);
    if (manifest.channel !== channel) throw new Error('Package manifest channel does not match this Loader channel.');
    evidence.manifest(manifest, internalOptions.route || 'direct');
    const task = (async () => {
      await measureStartup('package.update.cache-open', () => cache.open(), { source: 'indexeddb' });
      const updated = [], unchanged = [], disabled = [], failed = [];
      for (const record of manifest.packages) {
        assertSignal(signal);
        const metadata = { packageId: record.id, version: record.version, source: 'indexeddb' };
        const state = await measureStartup('runtime.package.update.state-read', () => cache.getState(channel, record.id), metadata);
        const current = core.getStatus(record.id);
        const enabled = state?.enabled ?? record.enabled_by_default;
        const installedVersion = current?.version || state?.activeVersion;
        if (internalOptions.fromRemote === true && installedVersion &&
            compareVersions(record.version, installedVersion) < 0) {
          evidence.attempt(record, 'stale', internalOptions.route);
          unchanged.push({ id: record.id, version: installedVersion, enabled });
          continue;
        }
        if (current?.version === record.version) {
          const refresh = { stage: 'activation', route: null };
          try {
            if (enabled && current.status !== 'active') await core.start(record.id);
            else if (!enabled && current.status === 'active') await core.stop(record.id);
            core.setEnabledState(record.id, enabled);
            refresh.stage = 'cache-read';
            let saved = await measureStartup('runtime.package.update.cache-read', () => cache.getModule(channel, record.id, record.version), metadata);
            if (saved) {
              try { await measureStartup('runtime.package.update.cache-verify', () => verifyCached(saved), { ...metadata, source: 'lkg' }); }
              catch { saved = null; }
            }
            if (!saved) {
              const source = await fetchSource(record, signal, refresh);
              refresh.stage = 'cache-write';
              await measureStartup('runtime.package.update.module-cache-write', async () => cache.putModule(await cachedRecord({ ...record, channel, source })), metadata);
            }
            refresh.stage = 'state-write';
            await measureStartup('runtime.package.update.state-write', () => cache.putState({
              key: makeKey(channel, record.id, 'state'), channel, id: record.id,
              activeVersion: record.version, previousVersion: state?.previousVersion || null,
              enabled, updatedAt: state?.updatedAt || now(),
            }), metadata);
            evidence.settled(record.id);
            unchanged.push({ id: record.id, version: record.version, enabled });
          } catch (error) {
            if (error?.name === 'AbortError') throw error;
            evidence.attempt(record, refresh.stage, refresh.route, refresh.digest);
            failed.push({ id: record.id, version: record.version, error: safeString(error?.message || error) });
          }
          continue;
        }

        const attempt = { stage: 'download', route: null };
        let previousGlobal = resolveGlobal(record.global_name);
        let previousDefinition = previousGlobal?.definition || null;
        try {
          const source = await fetchSource(record, signal, attempt);
          attempt.stage = 'cache-write';
          await measureStartup('runtime.package.update.module-cache-write', async () => cache.putModule(await cachedRecord({ ...record, channel, source })), metadata);
          attempt.stage = 'activation';
          const result = await applyRecord(core, record, source, enabled, signal, 'update');
          attempt.stage = 'state-write';
          const previousVersion = result.previousVersion || state?.activeVersion || null;
          const nextState = {
            key: makeKey(channel, record.id, 'state'), channel, id: record.id,
            activeVersion: record.version,
            previousVersion: previousVersion && previousVersion !== record.version ? previousVersion : null,
            enabled, updatedAt: now(),
          };
          try { await measureStartup('runtime.package.update.state-write', () => cache.putState(nextState), metadata); }
          catch (error) {
            if (previousDefinition && core.getStatus(record.id)) {
              try { await core.replace(record.id, previousDefinition); } catch {}
              assignGlobal(record.global_name, previousGlobal);
            } else {
              try { await core.stop(record.id); } catch {}
            }
            throw error;
          }
          evidence.applied(record, attempt.route);
          if (enabled) updated.push({ id: record.id, version: record.version });
          else disabled.push({ id: record.id, version: record.version });
        } catch (error) {
          if (error?.name === 'AbortError') throw error;
          evidence.attempt(record, attempt.stage, attempt.route, attempt.digest);
          failed.push({ id: record.id, version: record.version, error: safeString(error?.message || error) });
        }
      }
      await measureStartup('package.update.manifest-write', () => cache.putManifest({
        key: manifestKey(channel), channel, version: manifest.version, revision: manifest.revision,
        packageIds: manifest.packages.map(item => item.id), updatedAt: now(),
      }), { source: 'indexeddb' });
      const manifestIds = new Set(manifest.packages.map(item => item.id));
      const unlistedInstalled = core.getStatus().filter(item => !manifestIds.has(item.id)).map(item => item.id);
      return Object.freeze({
        channel, manifestVersion: manifest.version, manifestRevision: manifest.revision,
        manifestRoute: internalOptions.route || null,
        updated: Object.freeze(updated), unchanged: Object.freeze(unchanged),
        disabled: Object.freeze(disabled), failed: Object.freeze(failed),
        unlistedInstalled: Object.freeze(unlistedInstalled),
      });
    })();
    updatePromise = task;
    try { return await task; }
    finally { if (updatePromise === task) updatePromise = null; }
  }

  async function updateFromRemote(core) {
    assertAlive();
    if (updatePromise || remotePromise) throw new Error('Package update 已在执行。');
    if (typeof fetcher !== 'function') throw new Error('Package manifest fetch is unavailable.');
    const AbortControllerCtor = hostWindow?.AbortController || globalThis.AbortController;
    const routes = getPackageManifestRoutes(channel, manifestUrl);
    const controller = typeof AbortControllerCtor === 'function' ? new AbortControllerCtor() : null;
    remoteController = controller;
    const signal = controller?.signal || null;
    const task = (async () => {
      // All routes are bounded concurrently, not by three serial timeouts.
      // A successful old CDN response is not evidence that no update exists.
      const candidates = await Promise.allSettled(routes.map(async url => {
        const route = url.includes('fastly.jsdelivr.net') ? 'fastly' :
          url.includes('cdn.jsdelivr.net') ? 'jsdelivr' : 'raw';
        const local = typeof AbortControllerCtor === 'function' ? new AbortControllerCtor() : null;
        const localSignal = local?.signal || signal;
        let timer;
        let rejectAbort;
        const abort = () => {
          local?.abort();
          rejectAbort?.(Object.assign(new Error('Package update 已取消。'), { name: 'AbortError' }));
        };
        const cancelled = new Promise((_, reject) => { rejectAbort = reject; });
        signal?.addEventListener('abort', abort, { once: true });
        const metadata = { source: 'network', route };
        const request = (async () => {
          const response = await measureStartup('package.update.manifest-fetch',
            () => fetcher(url, { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'follow', signal: localSignal }), metadata);
          if (!response?.ok) throw new Error('Package manifest HTTP ' + (response?.status ?? 'unknown'));
          const raw = await measureStartup('package.update.manifest-read', () => response.text(), metadata);
          const byteLength = typeof TextEncoderCtor === 'function' ? new TextEncoderCtor().encode(raw).byteLength : raw.length;
          if (byteLength > 1024 * 1024) throw new Error('Package manifest exceeds the 1 MiB safety limit.');
          const manifest = await measureStartup('package.update.manifest-parse', () => validateManifest(JSON.parse(raw)), metadata);
          if (manifest.channel !== channel) throw new Error('Package manifest channel mismatch.');
          if (expectedManifestVersion && manifest.version !== expectedManifestVersion)
            throw new Error('Package manifest version mismatch: expected Core ' + expectedManifestVersion + ', received ' + manifest.version + '.');
          return { manifest, route };
        })();
        const timeout = new Promise((_, reject) => {
          timer = setTimer(() => {
            const error = new Error('Package manifest request timed out after ' + manifestTimeoutMs + ' ms (' + route + ').');
            error.name = 'TimeoutError';
            reject(error);
            local?.abort();
          }, manifestTimeoutMs);
        });
        try {
          if (signal?.aborted) abort();
          return await Promise.race([request, timeout, cancelled]);
        } finally {
          clearTimer(timer);
          signal?.removeEventListener('abort', abort);
        }
      }));
      // Preserve the caller-visible cancellation contract when destroy() aborts the manifest request.
      assertSignal(signal);
      assertAlive();
      const valid = candidates.filter(result => result.status === 'fulfilled').map(result => result.value);
      valid.sort((a, b) => b.manifest.revision - a.manifest.revision ||
        Number(b.route === 'raw') - Number(a.route === 'raw'));
      if (!valid.length) {
        evidence.manifest(null, 'unavailable');
        const errors = candidates.map(result => result.reason);
        if (errors.length === 1) throw errors[0];
        throw new Error('Package manifest unavailable from all routes: ' + errors.map(error => safeString(error?.message || error, 360)).join('；'));
      }
      const selected = valid[0];
      return update(core, selected.manifest, { fromRemote: true, signal, route: selected.route });
    })();
    remotePromise = task;
    try { return await task; }
    finally {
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
          await applyRecord(core, { ...cached, channel }, cached.source, false, null, 'rollback');
          await cache.putState({
            key: makeKey(channel, key, 'state'), channel, id: key,
            activeVersion: previousVersion, previousVersion: failedVersion,
            failedVersion, enabled: false, updatedAt: now(),
          });
          evidence.applied(cached, 'rollback');
          return true;
        }
      } catch {}
    }
    try { await core.stop(key); } catch {}
    const status = core.getStatus(key);
    if (status && status.status !== 'active' && status.status !== 'starting') {
      try { core.setEnabledState(key, false); } catch {}
    }
    try {
      await cache.putState({
        key: makeKey(channel, key, 'state'), channel, id: key,
        activeVersion: failedVersion, previousVersion,
        failedVersion, enabled: false, updatedAt: now(),
      });
    } catch {}
    return false;
  }

  async function setEnabled(core, id, enabled) {
    assertAlive();
    if (updatePromise || remotePromise) throw new Error('Package update 正在执行，不能并行切换模块状态。');
    const task = (async () => {
      const key = String(id || '');
      if (!ID_PATTERN.test(key) || typeof enabled !== 'boolean') throw new Error('Package enable state is invalid.');
      const state = await cache.getState(channel, key);
      const current = core.getStatus(key);
      if (!current) throw new Error('Package is not installed: ' + key);
      const previousEnabled = state?.enabled ?? current.enabled ?? current.enabledByDefault;
      if (previousEnabled === enabled && (enabled ? current.status === 'active' : current.status !== 'active')) {
        return Object.freeze({ id: key, enabled, status: 'unchanged' });
      }
      if (enabled) {
        if (current.status !== 'active') {
          try { await core.start(key); }
          catch (error) {
            if (!previousEnabled) await rollbackFailedEnable(core, key, state, current);
            throw error;
          }
        }
      } else if (current.status === 'active') {
        await core.stop(key);
      }
      core.setEnabledState(key, enabled);
      try {
        await cache.putState({
          key: makeKey(channel, key, 'state'), channel, id: key,
          activeVersion: state?.activeVersion || current.version,
          previousVersion: state?.previousVersion || null,
          enabled, updatedAt: now(),
        });
      } catch (error) {
        try {
          if (previousEnabled && core.getStatus(key)?.status !== 'active') await core.start(key);
          else if (!previousEnabled && core.getStatus(key)?.status === 'active') await core.stop(key);
          core.setEnabledState(key, previousEnabled);
        } catch {}
        throw error;
      }
      return Object.freeze({ id: key, enabled, status: 'updated' });
    })();
    updatePromise = task;
    try { return await task; }
    finally { if (updatePromise === task) updatePromise = null; }
  }

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    try { remoteController?.abort(); } catch {}
    evidence.clear();
    cache.close();
    return true;
  }

  return Object.freeze({ restore, update, updateFromRemote, setEnabled, destroy, getPackageEvidence: evidence.snapshot });
}

// The complete Stable distribution reuses the same schema and preferences.
export { validateManifest, createPackageCache };
