import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createPackageUpdater } from '../../../runtime/core/package-updater.js';

const COMMIT = 'd'.repeat(40);

function makeRecord(id, version, source, enabledByDefault = true) {
  const path = 'runtime/packages/' + id + '/v' + version + '/TLE-' + id + '.js';
  return {
    id, name: id, version, api_version: 3, settings_schema_version: 1,
    enabled_by_default: enabledByDefault, permissions: [], global_name: 'TLEPackages.' + id,
    source_path: path, source_commit: COMMIT,
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + COMMIT + '/' + path,
    sha256: createHash('sha256').update(source, 'utf8').digest('hex'),
    size_bytes: Buffer.byteLength(source), dependencies: [],
  };
}

function makeManifest(packages, version = '1.0.0') {
  return { schema_version: 1, project: 'Tavern Layout Engine', api_version: 3, version, channel: 'test', packages };
}

function makeDefinition(record, shouldFail) {
  return {
    id: record.id, name: record.name, version: record.version, apiVersion: 3,
    settingsSchemaVersion: record.settings_schema_version,
    enabledByDefault: record.enabled_by_default, permissions: [],
    init() {
      if (typeof shouldFail === 'function' ? shouldFail() : shouldFail) {
        throw new Error('simulated package startup failure');
      }
      return () => {};
    },
  };
}

function makeCountingIndexedDB() {
  const indexedDB = new IDBFactory();
  const counters = { moduleReadonlyTransactions: 0 };
  let failNextModuleReadonly = false;
  const factory = {
    open(...args) {
      const request = indexedDB.open(...args);
      request.addEventListener('success', () => {
        const db = request.result;
        if (db.__tleTransactionCounterInstalled) return;
        const originalTransaction = db.transaction.bind(db);
        Object.defineProperty(db, 'transaction', {
          configurable: true,
          value(storeNames, mode, options) {
            const names = typeof storeNames === 'string' ? [storeNames] : Array.from(storeNames || []);
            if (names.includes('modules') && (mode === 'readonly' || mode === undefined)) {
              counters.moduleReadonlyTransactions += 1;
              if (failNextModuleReadonly) {
                failNextModuleReadonly = false;
                throw new Error('simulated module cache transaction failure');
              }
            }
            return originalTransaction(storeNames, mode, options);
          },
        });
        Object.defineProperty(db, '__tleTransactionCounterInstalled', { value: true });
      }, { once: true });
      return request;
    },
  };
  return {
    factory,
    counters,
    reset() { counters.moduleReadonlyTransactions = 0; },
    failNextModuleReadonlyTransaction() { failNextModuleReadonly = true; },
  };
}

function makeHarness(indexedDB, options = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://package-updater-orchestration.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: indexedDB });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.380' });
  const sources = new Map();
  const updater = createPackageUpdater({
    hostWindow: win,
    hostDocument: win.document,
    channel: 'test',
    fetcher: async url => {
      const value = String(url);
      const source = [...sources.entries()].find(([key]) => value === key || value.includes(key))?.[1];
      if (source === undefined) return { ok: false, status: 404, async text() { return ''; } };
      return { ok: true, status: 200, async text() { return source; } };
    },
    executeSource: async record => {
      options.restoreOrder?.push(record.id);
      const key = record.id + '@' + record.version;
      const definition = makeDefinition(record, () => options.failInitRecords?.has(key));
      win.TLEPackages ||= {};
      win.TLEPackages[record.id] = { definition };
      return win.TLEPackages[record.id];
    },
  });
  core.setPackageUpdater(updater);
  return { dom, win, core, sources, options };
}

function addSource(harness, record, source) {
  harness.sources.set(record.source_url, source);
  harness.sources.set('/' + record.source_path, source);
}

test('warm restore batches active module reads in one readonly transaction and preserves package order', async () => {
  const indexedDB = makeCountingIndexedDB();
  const restoreOrder = [];
  const harness = makeHarness(indexedDB.factory, { restoreOrder });
  const records = [
    makeRecord('alpha', '1.0.0', 'alpha-v1'),
    makeRecord('beta', '1.0.0', 'beta-v1'),
    makeRecord('gamma', '1.0.0', 'gamma-v1'),
  ];
  for (const record of records) addSource(harness, record, record.id + '-v1');
  const update = await harness.core.updatePackages(makeManifest(records));
  assert.equal(update.updated.length, records.length);
  await harness.core.destroy();
  harness.dom.window.close();

  restoreOrder.length = 0;
  indexedDB.reset();
  const restored = makeHarness(indexedDB.factory, { restoreOrder });
  const report = await restored.core.restorePackages();
  assert.deepEqual(report.failed, []);
  assert.deepEqual(report.restored.map(item => item.id), ['alpha', 'beta', 'gamma']);
  assert.equal(indexedDB.counters.moduleReadonlyTransactions, 1);
  assert.deepEqual(restoreOrder, ['alpha', 'beta', 'gamma']);
  for (const record of records) {
    assert.equal(restored.core.getStatus(record.id)?.status, 'active');
  }
  await restored.core.destroy();
  restored.dom.window.close();
});

test('warm restore falls back to per-package reads if a batch transaction fails', async () => {
  const indexedDB = makeCountingIndexedDB();
  const harness = makeHarness(indexedDB.factory);
  const records = [
    makeRecord('alpha', '1.0.0', 'alpha-v1'),
    makeRecord('beta', '1.0.0', 'beta-v1'),
  ];
  for (const record of records) addSource(harness, record, record.id + '-v1');
  const update = await harness.core.updatePackages(makeManifest(records));
  assert.equal(update.updated.length, records.length);
  await harness.core.destroy();
  harness.dom.window.close();

  indexedDB.reset();
  indexedDB.failNextModuleReadonlyTransaction();
  const restored = makeHarness(indexedDB.factory);
  const report = await restored.core.restorePackages();
  assert.deepEqual(report.failed, []);
  assert.equal(indexedDB.counters.moduleReadonlyTransactions, 3);
  for (const record of records) {
    assert.equal(restored.core.getStatus(record.id)?.status, 'active');
  }
  await restored.core.destroy();
  restored.dom.window.close();
});

test('one package failure rolls back only that package while unrelated packages advance and restore independently', async () => {
  const indexedDB = new IDBFactory();
  const harness = makeHarness(indexedDB);
  const alphaV1Source = 'alpha-v1';
  const betaV1Source = 'beta-v1';
  const alphaV1 = makeRecord('alpha', '1.0.0', alphaV1Source);
  const betaV1 = makeRecord('beta', '1.0.0', betaV1Source);
  addSource(harness, alphaV1, alphaV1Source);
  addSource(harness, betaV1, betaV1Source);
  const first = await harness.core.updatePackages(makeManifest([alphaV1, betaV1]));
  assert.equal(first.updated.length, 2);

  const alphaV2Source = 'alpha-v2-broken';
  const betaV2Source = 'beta-v2';
  const alphaV2 = makeRecord('alpha', '2.0.0', alphaV2Source);
  const betaV2 = makeRecord('beta', '2.0.0', betaV2Source);
  addSource(harness, alphaV2, alphaV2Source);
  addSource(harness, betaV2, betaV2Source);
  // Inject startup failure only for alpha v2 without affecting beta v2.
  harness.options.failInitRecords = new Set(['alpha@2.0.0']);
  const failed = await harness.core.updatePackages(makeManifest([alphaV2, betaV2], '2.0.0'));
  assert.deepEqual(failed.failed.map(item => item.id), ['alpha']);
  assert.deepEqual(failed.updated.map(item => item.id), ['beta']);
  assert.equal(harness.core.getStatus('alpha').version, '1.0.0');
  assert.equal(harness.core.getStatus('alpha').status, 'active');
  assert.equal(harness.core.getStatus('beta').version, '2.0.0');
  assert.equal(harness.core.getStatus('beta').status, 'active');

  await harness.core.destroy();
  harness.dom.window.close();
  const restored = makeHarness(indexedDB);
  const report = await restored.core.restorePackages();
  assert.deepEqual(report.failed, []);
  assert.equal(restored.core.getStatus('alpha').version, '1.0.0');
  assert.equal(restored.core.getStatus('beta').version, '2.0.0');
  assert.equal(restored.core.getStatus('alpha').status, 'active');
  assert.equal(restored.core.getStatus('beta').status, 'active');
  await restored.core.destroy();
  restored.dom.window.close();
});

test('enabling a disabled package with a broken new version rolls back to its previous LKG and remains disabled', async () => {
  const indexedDB = new IDBFactory();
  const harness = makeHarness(indexedDB);
  const v1Source = 'demo-v1';
  const v1 = makeRecord('demo', '1.0.0', v1Source);
  addSource(harness, v1, v1Source);
  await harness.core.updatePackages(makeManifest([v1]));
  await harness.core.setPackageEnabled('demo', false);
  assert.equal(harness.core.getStatus('demo').status, 'inactive');

  const v2Source = 'demo-v2-broken-on-enable';
  const v2 = makeRecord('demo', '2.0.0', v2Source);
  addSource(harness, v2, v2Source);
  const update = await harness.core.updatePackages(makeManifest([v2], '2.0.0'));
  assert.deepEqual(update.disabled, [{ id: 'demo', version: '2.0.0' }]);
  assert.equal(harness.core.getStatus('demo').version, '2.0.0');
  assert.equal(harness.core.getStatus('demo').status, 'inactive');

  // Swap the test package factory so only v2 fails when the disabled package is enabled.
  const current = harness.core.getStatus('demo');
  assert.equal(current.enabled, false);
  harness.options.failInitRecords = new Set(['demo@2.0.0']);
  const enabled = harness.core.setPackageEnabled('demo', true);
  await assert.rejects(enabled, /simulated package startup failure/);
  assert.equal(harness.core.getStatus('demo').version, '1.0.0');
  assert.equal(harness.core.getStatus('demo').status, 'inactive');
  assert.equal(harness.core.getStatus('demo').enabled, false);

  await harness.core.destroy();
  harness.dom.window.close();
  const restored = makeHarness(indexedDB);
  const report = await restored.core.restorePackages();
  assert.deepEqual(report.failed, []);
  assert.equal(restored.core.getStatus('demo').version, '1.0.0');
  assert.equal(restored.core.getStatus('demo').status, 'inactive');
  assert.equal(restored.core.getStatus('demo').enabled, false);
  await restored.core.destroy();
  restored.dom.window.close();
});

test('remote package manifest fetches are serialized and aborted when the updater is destroyed', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://package-updater-cancel.test/',
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.380' });
  let requestedSignal = null;
  const updater = createPackageUpdater({
    hostWindow: win,
    hostDocument: win.document,
    channel: 'test',
    fetcher: (_url, options) => new Promise((_resolve, reject) => {
      requestedSignal = options.signal;
      options.signal?.addEventListener('abort', () => {
        const error = new Error('manifest fetch aborted');
        error.name = 'AbortError';
        reject(error);
      }, { once: true });
    }),
  });
  core.setPackageUpdater(updater);
  const pending = updater.updateFromRemote(core);
  assert.ok(requestedSignal);
  await assert.rejects(() => updater.updateFromRemote(core), /已在执行/);
  assert.equal(updater.destroy(), true);
  await assert.rejects(pending, error => error?.name === 'AbortError');
  await core.destroy();
  dom.window.close();
});

test('remote package manifest fetch has a bounded timeout and aborts the pending request', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://package-updater-timeout.test/',
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.456' });
  let requestedSignal = null;
  const updater = createPackageUpdater({
    hostWindow: win,
    hostDocument: win.document,
    channel: 'test',
    manifestTimeoutMs: 20,
    fetcher: (_url, options) => new Promise((_resolve, reject) => {
      requestedSignal = options.signal;
      options.signal?.addEventListener('abort', () => {
        const error = new Error('manifest fetch aborted');
        error.name = 'AbortError';
        reject(error);
      }, { once: true });
    }),
  });
  core.setPackageUpdater(updater);
  const startedAt = Date.now();
  await assert.rejects(
    () => updater.updateFromRemote(core),
    error => error?.name === 'TimeoutError' && /20 ms/.test(error.message),
  );
  assert.ok(Date.now() - startedAt < 1000);
  assert.equal(requestedSignal?.aborted, true);
  updater.destroy();
  await core.destroy();
  dom.window.close();
});
