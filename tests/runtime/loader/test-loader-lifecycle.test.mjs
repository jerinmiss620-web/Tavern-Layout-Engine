import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash, webcrypto } from 'node:crypto';
import { TextEncoder } from 'node:util';
import { indexedDB } from 'fake-indexeddb';

const loaderSource = readFileSync(new URL('../../../loader/TLE-Remote-Loader-Test-0.3.15.js', import.meta.url), 'utf8');
const MANIFEST_URL = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/integration/phase-3.6.3-scroll-bottom-20261130/channels/test.json';
const CORE_KEY = '__TAVERN_LAYOUT_ENGINE_V02__';
const LOADER_KEY = '__TLE_REMOTE_LOADER_TEST_V1__';
let databaseSequence = 0;

function hash(source) {
  return createHash('sha256').update(source, 'utf8').digest('hex');
}

function coreSource(version, { failReady = false } = {}) {
  const ready = failReady
    ? "const ready = Promise.reject(new Error('simulated Core ready failure')); ready.catch(() => {});"
    : 'const ready = Promise.resolve();';
  return `(() => {
    const key = '${CORE_KEY}';
    const previous = window[key];
    if (previous?.state) previous.state.destroyed = true;
    const state = { ready: true, destroyed: false };
    ${ready}
    const api = {
      version: '${version}',
      ready,
      state,
      hostWindow: window,
      hostDocument: document,
      async destroy() {
        state.destroyed = true;
        if (window[key] === api) delete window[key];
        return true;
      },
    };
    window[key] = api;
  })();`;
}

async function openCacheDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('records')) {
        request.result.createObjectStore('records', { keyPath: 'slot' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function writeSlot(name, slot, record) {
  const db = await openCacheDatabase(name);
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('records', 'readwrite');
      tx.objectStore('records').put({ schema_version: 1, ...record, slot });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('cache seed aborted'));
    });
  } finally { db.close(); }
}

async function readSlot(name, slot) {
  const db = await openCacheDatabase(name);
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('records', 'readonly');
      const request = tx.objectStore('records').get(slot);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

function makeHarness({
  authorized = true,
  seedVersion = '0.3.441',
  candidateVersion = '0.3.442',
  failRemoteScript = false,
  failCandidateReady = false,
  tamperSource = false,
  failSourceFetch = false,
  stableChain = false,
  legacyRestoreFlag = null,
} = {}) {
  const dbName = 'TLE_Remote_Loader_Lifecycle_' + (++databaseSequence);
  const oldSource = coreSource(seedVersion);
  const candidateSource = coreSource(candidateVersion, { failReady: failCandidateReady });
  const commit = 'a'.repeat(40);
  const sourceUrl = `https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/${commit}/test-releases/v${candidateVersion}/TLE.js`;
  const release = {
    version: candidateVersion,
    sha256: hash(candidateSource),
    size_bytes: Buffer.byteLength(candidateSource, 'utf8'),
    source_url: sourceUrl,
    source_path: `test-releases/v${candidateVersion}/TLE.js`,
    source_commit: commit,
  };
  const manifest = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'test',
    latest_version: candidateVersion,
    minimum_loader_version: '0.3.15',
    stable_baseline_version: '0.3.369',
    release,
  };
  const fetches = [];
  const notifications = { success: [], warning: [], error: [] };
  const logs = { info: [], warn: [], error: [] };
  const storageValues = new Map(authorized ? [['tle.loader.test.autoRestore.v2', 'true']] : []);
  if (legacyRestoreFlag !== null) storageValues.set('tle.loader.test.autoRestore.v1', legacyRestoreFlag);
  const localStorage = {
    getItem(key) { return storageValues.has(key) ? storageValues.get(key) : null; },
    setItem(key, value) { storageValues.set(key, String(value)); },
    removeItem(key) { storageValues.delete(key); },
  };
  const blobSources = new Map();
  let blobSequence = 0;
  let context;

  class TestBlob {
    constructor(parts, options = {}) {
      this.source = parts.map(value => String(value)).join('');
      this.type = options.type || '';
    }
  }

  const window = {
    document: null,
    localStorage,
    indexedDB,
    AbortController,
    TextEncoder,
    crypto: webcrypto,
    Blob: TestBlob,
    btoa: value => Buffer.from(value, 'binary').toString('base64'),
    URL: {
      createObjectURL(blob) {
        const url = 'blob:tle-loader-' + (++blobSequence);
        blobSources.set(url, blob.source);
        return url;
      },
      revokeObjectURL(url) { blobSources.delete(url); },
    },
    setTimeout(callback, delay, ...args) {
      return setTimeout(callback, delay === 900 || delay === 30 ? 0 : delay, ...args);
    },
    clearTimeout,
    addEventListener() {},
    confirm() { return true; },
    console: {
      info(...args) { logs.info.push(args); },
      warn(...args) { logs.warn.push(args); },
      error(...args) { logs.error.push(args); },
    },
    toastr: {
      success(message) { notifications.success.push(message); },
      warning(message) { notifications.warning.push(message); },
      error(message) { notifications.error.push(message); },
    },
  };
  window.window = window;
  window.parent = window;
  let stableCore = null;
  if (stableChain) {
    stableCore = {
      version: '0.3.475',
      state: { destroyed: false },
      async destroy() {
        this.state.destroyed = true;
        if (window[CORE_KEY] === this) delete window[CORE_KEY];
        return true;
      },
    };
    const stableLoader = {
      version: '2.0.5',
      diagnostics: { destroyed: false },
      destroy() {
        this.diagnostics.destroyed = true;
        if (window.__TLE_REMOTE_LOADER_STABLE_V1__ === this) delete window.__TLE_REMOTE_LOADER_STABLE_V1__;
      },
    };
    const bootstrap = {
      version: '1.0.6',
      async destroy() {
        if (window.__TLE_REMOTE_BOOTSTRAP_V1__ === this) delete window.__TLE_REMOTE_BOOTSTRAP_V1__;
        stableLoader.destroy();
        await stableCore.destroy();
      },
    };
    window[CORE_KEY] = stableCore;
    window.__TLE_REMOTE_LOADER_STABLE_V1__ = stableLoader;
    window.__TLE_REMOTE_BOOTSTRAP_V1__ = bootstrap;
  }

  const head = {
    appendChild(script) {
      queueMicrotask(() => {
        const isBlob = String(script.src).startsWith('blob:');
        if (!isBlob && failRemoteScript) {
          script.onerror?.();
          return;
        }
        const code = isBlob ? blobSources.get(script.src)
          : script.src === sourceUrl ? candidateSource : null;
        if (typeof code !== 'string') {
          script.onerror?.();
          return;
        }
        try {
          vm.runInContext(code, context, { timeout: 1000 });
          script.onload?.();
        } catch {
          script.onerror?.();
        }
      });
      return script;
    },
  };
  const document = {
    head,
    documentElement: {},
    body: {},
    createElement(tag) {
      assert.equal(tag, 'script');
      return {
        dataset: {},
        remove() {},
      };
    },
  };
  window.document = document;
  window.fetch = async url => {
    const value = String(url);
    fetches.push(value);
    if (value.startsWith(MANIFEST_URL)) {
      return { ok: true, text: async () => JSON.stringify(manifest) };
    }
    if (value.startsWith(sourceUrl)) {
      if (failSourceFetch) return { ok: false, status: 503, statusText: 'Unavailable', text: async () => '' };
      return { ok: true, text: async () => tamperSource ? '!' + candidateSource.slice(1) : candidateSource };
    }
    return { ok: false, status: 404, statusText: 'Not Found', text: async () => '' };
  };

  context = vm.createContext({
    window, document, URL, TextEncoder, Uint8Array, AbortController,
    Promise, Date, JSON, Number, String, Object, Array, Map, Set, Math,
    Error, RegExp, unescape, encodeURIComponent, console: window.console,
  });

  function boot() {
    const isolatedSource = loaderSource.replace(
      "const CACHE_DB_NAME = 'TLE_Remote_Loader_Test_Cache';",
      `const CACHE_DB_NAME = '${dbName}';`,
    );
    vm.runInContext(isolatedSource, context, { timeout: 2000 });
    const api = window[LOADER_KEY];
    assert.ok(api, 'Loader API must be installed');
    return api;
  }

  function active() { return window[CORE_KEY] || null; }
  function resetFetches() { fetches.length = 0; }
  return { dbName, oldSource, candidateSource, release, fetches, notifications, logs,
    storageValues, window, stableCore, boot, active, resetFetches };
}

async function seedLastKnownGood(harness, version = '0.3.441') {
  const source = version === harness.release.version ? harness.candidateSource : harness.oldSource;
  await writeSlot(harness.dbName, 'lkg', {
    version,
    sha256: hash(source),
    size_bytes: Buffer.byteLength(source, 'utf8'),
    source,
    source_url: null,
    source_commit: null,
  });
}

test('real Loader startup updates from verified cache and falls back to a verified Blob when remote script transport fails', async () => {
  const h = makeHarness({ failRemoteScript: true });
  await seedLastKnownGood(h);
  const loader = h.boot();
  await loader.ready;

  assert.equal(h.active()?.version, '0.3.442');
  assert.equal(loader.diagnostics.lastLoadMethod, 'verified-blob-script-fallback');
  assert.equal(h.fetches.filter(url => url.startsWith(MANIFEST_URL)).length, 1);
  assert.equal(h.fetches.filter(url => url.startsWith(h.release.source_url)).length, 1);
  assert.equal(h.notifications.success.length, 1, 'only confirmed healthy activation notifies success');

  const lkg = await readSlot(h.dbName, 'lkg');
  const previous = await readSlot(h.dbName, 'previous');
  assert.equal(lkg.version, '0.3.442');
  assert.equal(lkg.sha256, h.release.sha256);
  assert.equal(previous.version, '0.3.441');
  assert.equal(previous.sha256, hash(h.oldSource));
  await loader.destroy({ preserveAutoRestore: true });
});

test('real Loader restores the previous verified Core when the downloaded candidate fails its ready barrier', async () => {
  const h = makeHarness({ failCandidateReady: true });
  await seedLastKnownGood(h);
  const loader = h.boot();
  await loader.ready;

  assert.equal(h.active()?.version, '0.3.441');
  assert.equal(h.active()?.state.destroyed, false);
  assert.equal(loader.diagnostics.lastStatus.kind, 'warning');
  assert.match(loader.diagnostics.lastStatus.message, /已自动恢复到 TLE v0\.3\.441/);
  assert.equal(h.notifications.success.length, 0, 'a failed candidate must never produce an update-success notification');
  assert.equal((await readSlot(h.dbName, 'lkg')).version, '0.3.441');
  assert.equal((await readSlot(h.dbName, 'previous')).version, '0.3.441');
  await loader.destroy({ preserveAutoRestore: true });
});

test('real Loader preserves the current Core and verified cache when the source endpoint returns HTTP 503', async () => {
  const h = makeHarness({ failSourceFetch: true });
  await seedLastKnownGood(h);
  const loader = h.boot();
  await loader.ready;

  assert.equal(h.active()?.version, '0.3.441');
  assert.equal(h.active()?.state.destroyed, false);
  assert.equal(loader.diagnostics.lastStatus.kind, 'error');
  assert.match(loader.diagnostics.lastStatus.message, /HTTP 503 Unavailable/);
  assert.equal(h.notifications.success.length, 0);
  assert.equal((await readSlot(h.dbName, 'lkg')).version, '0.3.441');
  assert.equal(h.fetches.some(url => url.startsWith(h.release.source_url)), true);
  await loader.destroy({ preserveAutoRestore: true });
});

test('real Loader rejects a source integrity mismatch without touching the running Core or its LKG cache', async () => {
  const h = makeHarness({ tamperSource: true });
  await seedLastKnownGood(h);
  const loader = h.boot();
  await loader.ready;

  assert.equal(h.active()?.version, '0.3.441');
  assert.equal(h.active()?.state.destroyed, false);
  assert.equal(loader.diagnostics.lastStatus.kind, 'error');
  assert.match(loader.diagnostics.lastStatus.message, /SHA-256 校验失败/);
  assert.equal(h.notifications.success.length, 0);
  assert.equal((await readSlot(h.dbName, 'lkg')).version, '0.3.441');
  await loader.destroy({ preserveAutoRestore: true });
});

test('first install prompts; every authorized restart quietly checks the manifest without re-downloading unchanged Core', async () => {
  const h = makeHarness({ authorized: false, seedVersion: '0.3.441' });
  const first = h.boot();
  await first.ready;
  assert.equal(h.active()?.version, '0.3.442');
  assert.equal(h.storageValues.get('tle.loader.test.autoRestore.v2'), 'true');
  assert.equal(h.notifications.success.length, 1, 'first confirmed install shows one success notification');

  await first.destroy({ preserveAutoRestore: true });
  h.resetFetches();
  h.notifications.success.length = 0;

  const second = h.boot();
  await second.ready;
  assert.equal(h.active()?.version, '0.3.442');
  assert.equal(h.fetches.filter(url => url.startsWith(MANIFEST_URL)).length, 1,
    'the first authorized restart quietly checks the manifest but skips source download');
  assert.equal(h.fetches.some(url => url.startsWith(h.release.source_url)), false);
  assert.equal(h.notifications.success.length, 0, 'restoring a healthy cached Core is silent');

  await second.destroy({ preserveAutoRestore: true });
  h.resetFetches();
  const third = h.boot();
  await third.ready;
  assert.equal(h.active()?.version, '0.3.442');
  assert.equal(h.fetches.filter(url => url.startsWith(MANIFEST_URL)).length, 1,
    'Test checks the manifest on every Loader startup');
  assert.equal(h.fetches.some(url => url.startsWith(h.release.source_url)), false,
    'an unchanged Core is not downloaded again');
  assert.equal(h.notifications.success.length, 0);
  const stopped = await third.stopRuntime();
  assert.equal(stopped.ok, true);
  h.resetFetches();

  const fourth = h.boot();
  await fourth.ready;
  assert.equal(h.active(), null, 'manual stop remains respected across a full Loader restart');
  assert.equal(h.fetches.length, 0, 'a manually stopped Test installation does not silently re-enable itself');
});


test('Test Loader takes over Stable Bootstrap 1.0.6 and Stable Loader 2.0.5 even when the shared legacy authorization is false', async () => {
  const h = makeHarness({ authorized: false, stableChain: true, legacyRestoreFlag: 'false' });
  await seedLastKnownGood(h);
  const loader = h.boot();
  await loader.ready;

  assert.equal(h.stableCore.state.destroyed, true);
  assert.equal(h.window.__TLE_REMOTE_BOOTSTRAP_V1__, undefined);
  assert.equal(h.window.__TLE_REMOTE_LOADER_STABLE_V1__, undefined);
  assert.equal(h.active()?.version, '0.3.442');
  assert.equal(h.storageValues.get('tle.loader.test.autoRestore.v1'), 'false',
    'Stable legacy preference remains untouched');
  assert.equal(h.storageValues.get('tle.loader.test.autoRestore.v2'), 'true',
    'Test migration uses its own authorization key');
  assert.equal(loader.diagnostics.autoRestoreMigration.from, 'verified-test-cache');
  assert.equal(loader.diagnostics.restoreGuard.mode, 'test-takeover-complete');
  assert.equal(loader.diagnostics.stableTakeover.stoppedOwners.includes('Permanent Bootstrap 1.0.6'), true);
  assert.equal(loader.diagnostics.stableTakeover.stoppedOwners.includes('TLE Core v0.3.475'), true);
  assert.equal(h.notifications.success.length, 1);
  await loader.destroy({ preserveAutoRestore: true });
});
