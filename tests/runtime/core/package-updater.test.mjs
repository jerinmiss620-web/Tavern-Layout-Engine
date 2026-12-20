import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createCoreRuntime, createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createPackageUpdater } from '../../../runtime/core/package-updater.js';
import { createStartupPerformanceTrace } from '../../../runtime/core/startup-performance.js';

const COMMIT = 'c'.repeat(40);
function makeRecord(id, version, source, options = {}) {
  const path = 'runtime/packages/' + id + '/v' + version + '/TLE-' + id + '.js';
  return {
    id, name: options.name || '演示模块', version, api_version: 3,
    settings_schema_version: 1, enabled_by_default: options.enabledByDefault !== false,
    permissions: [], global_name: 'TLEPackages.' + id,
    source_path: path, source_commit: COMMIT,
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + COMMIT + '/' + path,
    sha256: options.sha256 || createHash('sha256').update(source, 'utf8').digest('hex'),
    size_bytes: Buffer.byteLength(source, 'utf8'),
    dependencies: [],
  };
}
function makeManifest(records, version = '1.0.0') {
  return {
    schema_version: 1, project: 'Tavern Layout Engine', api_version: 3,
    version, channel: 'test', packages: records,
  };
}
function makeDefinition(record, fail = false) {
  return {
    id: record.id, name: record.name, version: record.version, apiVersion: 3,
    settingsSchemaVersion: record.settings_schema_version,
    enabledByDefault: record.enabled_by_default,
    permissions: record.permissions,
    init() {
      if (fail) throw new Error('simulated package startup failure');
      return () => {};
    },
  };
}
function makeHarness(indexedDB, executeOptions = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: indexedDB });
  Object.defineProperty(win, 'crypto', { configurable: true, value: executeOptions.disableSubtle ? {} : executeOptions.rejectSubtle ? { subtle: { async digest() { throw new Error('simulated SubtleCrypto failure'); } } } : webcrypto });
  win.TextEncoder = TextEncoder;
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document, version: '0.3.377',
  });
  const sourceByUrl = new Map();
  const executeSource = async (record, source) => {
    if (executeOptions.failVersions?.has(record.version)) throw new Error('simulated script execution failure');
    const module = { definition: makeDefinition(record, executeOptions.failInitVersions?.has(record.version)) };
    win.TLEPackages ||= {};
    win.TLEPackages[record.id] = module;
    return module;
  };
  const updater = createPackageUpdater({
    hostWindow: win, hostDocument: win.document, channel: 'test',
    fetcher: async url => {
      const value = String(url);
      const source = [...sourceByUrl.entries()].find(([key]) => value === key || value.includes(key))?.[1];
      if (source === undefined) return { ok: false, status: 404, async text() { return ''; } };
      return { ok: true, status: 200, async text() { return source; } };
    },
    executeSource,
  });
  core.setPackageUpdater(updater);
  return { dom, win, core, updater, sourceByUrl, executeOptions };
}
function addSource(harness, record, source) {
  harness.sourceByUrl.set(record.source_url, source);
  harness.sourceByUrl.set('/' + record.source_path, source);
}

test('package updater installs, toggles, rolls back a failed update, and restores the previous LKG offline', async () => {
  const indexedDB = new IDBFactory();
  const harness = makeHarness(indexedDB);
  const v1Source = 'demo-package-v1';
  const v1 = makeRecord('demo', '1.0.0', v1Source);
  addSource(harness, v1, v1Source);

  const first = await harness.core.updatePackages(makeManifest([v1]));
  assert.deepEqual(first.updated, [{ id: 'demo', version: '1.0.0' }]);
  assert.equal(harness.core.getStatus('demo').status, 'active');

  const proof = harness.core.diagnostics.collectReport().core.packageEvidence;
  assert.equal(proof.channel, 'test');
  assert.equal(proof.packages[0].sourceCommit, COMMIT);
  assert.equal(proof.packages[0].verifiedSha256, v1.sha256);
  assert.equal(proof.packages[0].route, 'jsdelivr');
  assert.equal(JSON.stringify(proof).includes(v1Source), false);
  const disabled = await harness.core.setPackageEnabled('demo', false);
  assert.equal(disabled.enabled, false);
  assert.equal(harness.core.getStatus('demo').status, 'inactive');
  assert.equal(harness.core.getStatus('demo').enabled, false);
  const enabled = await harness.core.setPackageEnabled('demo', true);
  assert.equal(enabled.enabled, true);
  assert.equal(harness.core.getStatus('demo').status, 'active');
  assert.equal(harness.core.getStatus('demo').enabled, true);

  const v11Source = 'demo-package-v1.1-broken';
  const v11 = makeRecord('demo', '1.1.0', v11Source);
  addSource(harness, v11, v11Source);
  harness.executeOptions.failInitVersions = new Set(['1.1.0']);
  const failed = await harness.core.updatePackages(makeManifest([v11], '1.1.0'));
  assert.equal(failed.failed.length, 1);
  assert.equal(harness.core.getStatus('demo').version, '1.0.0');
  assert.equal(harness.core.getStatus('demo').status, 'active');
  const afterFailure = harness.core.diagnostics.collectReport().core.packageEvidence;
  assert.equal(afterFailure.packages[0].version, v1.version);
  assert.equal(afterFailure.attempts[0].version, v11.version);
  assert.equal(afterFailure.attempts[0].stage, 'activation');
  assert.ok(!JSON.stringify(afterFailure).includes('simulated'));
  harness.executeOptions.failInitVersions = new Set();

  const v12Source = 'demo-package-v1.2';
  const v12 = makeRecord('demo', '1.2.0', v12Source);
  addSource(harness, v12, v12Source);
  const upgraded = await harness.core.updatePackages(makeManifest([v12], '1.2.0'));
  assert.deepEqual(upgraded.updated, [{ id: 'demo', version: '1.2.0' }]);
  assert.equal(harness.core.getStatus('demo').version, '1.2.0');

  await harness.core.destroy();
  harness.dom.window.close();

  const restored = makeHarness(indexedDB, { failVersions: new Set(['1.2.0']) });
  const restoreReport = await restored.core.restorePackages();
  assert.deepEqual(restoreReport.rolledBack, [{ id: 'demo', from: '1.2.0', to: '1.0.0' }]);
  assert.equal(restored.core.getStatus('demo').version, '1.0.0');
  assert.equal(restored.core.getStatus('demo').status, 'active');
  const recovered = restored.core.diagnostics.collectReport().core.packageEvidence;
  assert.equal(recovered.packages[0].route, 'rollback');
  assert.equal(recovered.packages[0].verifiedSha256, v1.sha256);
  const disabledAfterRestore = await restored.core.setPackageEnabled('demo', false);
  assert.equal(disabledAfterRestore.enabled, false);
  assert.equal(restored.core.getStatus('demo').status, 'inactive');
  await restored.core.destroy();
  restored.dom.window.close();
});

test('package updater rejects invalid manifests and hash mismatches before registering code', async () => {
  const harness = makeHarness(new IDBFactory());
  const source = 'tampered-package';
  const invalid = makeRecord('tampered', '1.0.0', source, { sha256: '0'.repeat(64) });
  addSource(harness, invalid, source);

  await assert.rejects(() => harness.core.updatePackages(makeManifest([
    { ...invalid, dependencies: ['another-package'] },
  ])), /cannot declare dependencies/);
  const report = await harness.core.updatePackages(makeManifest([invalid]));
  assert.equal(report.failed.length, 1);
  assert.equal(harness.core.getStatus('tampered'), null);
  const proof = harness.core.diagnostics.collectReport().core.packageEvidence;
  assert.deepEqual(proof.packages, []);
  assert.equal(proof.attempts[0].stage, 'integrity');
  assert.equal(proof.attempts[0].actualSha256, createHash('sha256').update(source).digest('hex'));
  assert.equal(proof.attempts[0].expectedSha256, invalid.sha256);
  await harness.core.destroy();
  harness.dom.window.close();
});

test('package updater retains SHA-256 integrity checks when WebCrypto subtle is unavailable', async () => {
  const harness = makeHarness(new IDBFactory(), { disableSubtle: true });
  const source = 'verified-package-over-insecure-origin';
  const record = makeRecord('insecureorigin', '1.0.0', source);
  addSource(harness, record, source);
  try {
    assert.equal(harness.win.crypto.subtle, undefined);
    const result = await harness.core.updatePackages(makeManifest([record]));
    assert.deepEqual(result.failed, []);
    assert.deepEqual(result.updated, [{ id: 'insecureorigin', version: '1.0.0' }]);
    assert.equal(harness.core.getStatus('insecureorigin')?.status, 'active');
  } finally {
    harness.updater.destroy();
    await harness.core.destroy();
    harness.dom.window.close();
  }
});

test('package updater falls back when SubtleCrypto digest rejects on an iPhone-style host', async () => {
  const harness = makeHarness(new IDBFactory(), { rejectSubtle: true });
  const source = 'verified-package-after-subtle-digest-rejection';
  const record = makeRecord('subtlereject', '1.0.0', source);
  addSource(harness, record, source);
  try {
    assert.equal(typeof harness.win.crypto.subtle.digest, 'function');
    const result = await harness.core.updatePackages(makeManifest([record]));
    assert.deepEqual(result.failed, []);
    assert.deepEqual(result.updated, [{ id: 'subtlereject', version: '1.0.0' }]);
    assert.equal(harness.core.getStatus('subtlereject')?.status, 'active');
  } finally {
    harness.updater.destroy();
    await harness.core.destroy();
    harness.dom.window.close();
  }
});

test('package updater rejects a tampered source when using the pure-JavaScript SHA-256 fallback', async () => {
  const harness = makeHarness(new IDBFactory(), { disableSubtle: true });
  const source = 'tampered-package-source';
  const record = makeRecord('tamperedfallback', '1.0.0', source, { sha256: '0'.repeat(64) });
  addSource(harness, record, source);
  try {
    const result = await harness.core.updatePackages(makeManifest([record]));
    assert.equal(result.updated.length, 0);
    assert.equal(result.failed.length, 1);
    assert.match(result.failed[0].error, /SHA-256 校验失败/);
    assert.equal(harness.core.getStatus('tamperedfallback'), null);
  } finally {
    harness.updater.destroy();
    await harness.core.destroy();
    harness.dom.window.close();
  }
});

test('unlisted installed packages are retained and reported, not silently removed', async () => {
  const harness = makeHarness(new IDBFactory());
  const manual = {
    id: 'manual', name: '手动注册', version: '1.0.0', apiVersion: 3,
    settingsSchemaVersion: 1, enabledByDefault: true, permissions: [],
    init() { return () => {}; },
  };
  harness.core.register(manual);
  await harness.core.start('manual');

  const source = 'listed-package';
  const record = makeRecord('listed', '1.0.0', source);
  addSource(harness, record, source);
  const report = await harness.core.updatePackages(makeManifest([record]));
  assert.deepEqual(report.unlistedInstalled, ['manual']);
  assert.equal(harness.core.getStatus('manual').status, 'active');
  assert.equal(harness.core.getStatus('listed').status, 'active');
  await harness.core.destroy();
  harness.dom.window.close();
});


test('restores verified cached package sources through Blob first and records per-package restore timings', async () => {
  const indexedDB = new IDBFactory();
  const initial = makeHarness(indexedDB);
  const source = 'restore-from-verified-lkg';
  const record = makeRecord('restoreblob', '1.0.0', source);
  addSource(initial, record, source);
  await initial.core.updatePackages(makeManifest([record]));
  await initial.core.destroy();
  initial.dom.window.close();

  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: indexedDB });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const blobUrl = 'blob:https://tavern.test/restore-verified-lkg';
  const appendedScripts = [];
  Object.defineProperty(win.URL, 'createObjectURL', { configurable: true, value: () => blobUrl });
  Object.defineProperty(win.URL, 'revokeObjectURL', { configurable: true, value: () => {} });
  const originalAppend = win.document.head.appendChild.bind(win.document.head);
  win.document.head.appendChild = node => {
    if (String(node?.tagName || '').toUpperCase() === 'SCRIPT') {
      appendedScripts.push(String(node.src || ''));
      win.setTimeout(() => {
        if (node.src === blobUrl) {
          win.TLEPackages ||= {};
          win.TLEPackages.restoreblob = { definition: makeDefinition(record) };
          node.onload?.();
        } else {
          node.onerror?.();
        }
      }, 0);
      return node;
    }
    return originalAppend(node);
  };

  const trace = createStartupPerformanceTrace(win, '0.3.456');
  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.456' });
  const updater = createPackageUpdater({
    hostWindow: win, hostDocument: win.document, channel: 'test', startupTrace: trace,
  });
  core.setPackageUpdater(updater);
  try {
    const report = await core.restorePackages();
    assert.deepEqual(report.restored, [{ id: 'restoreblob', version: '1.0.0' }]);
    assert.deepEqual(report.failed, []);
    assert.deepEqual(appendedScripts, [blobUrl], 'verified LKG source should not make a remote script request');
    const stages = trace.snapshot().stages;
    assert.ok(stages.some(stage => stage.name === 'package.restore.cache-open'));
    assert.ok(stages.some(stage => stage.name === 'package.restore.state-list'));
    assert.ok(stages.some(stage => stage.name === 'runtime.package.restore.cache-read' && stage.packageId === 'restoreblob'));
    assert.ok(stages.some(stage => stage.name === 'runtime.package.restore.cache-verify' && stage.packageId === 'restoreblob'));
    assert.ok(stages.some(stage => stage.name === 'runtime.package.restore.script-load' &&
      stage.packageId === 'restoreblob' && stage.route === 'blob'));
    const blobSubstageNames = [
      'runtime.package.restore.blob-create',
      'runtime.package.restore.script-element-create',
      'runtime.package.restore.script-append-wait',
      'runtime.package.restore.script-append',
      'runtime.package.restore.script-load-wait',
      'runtime.package.restore.module-resolve',
      'runtime.package.restore.blob-revoke',
    ];
    const blobSubstages = blobSubstageNames.map(stageName => {
      const stage = stages.find(item => item.name === stageName && item.packageId === 'restoreblob');
      assert.ok(stage, 'expected Blob restore substage: ' + stageName);
      assert.equal(stage.version, '1.0.0');
      assert.equal(stage.source, 'memory');
      assert.equal(stage.route, 'blob');
      assert.equal(stage.status, 'success');
      assert.ok(Number.isFinite(stage.durationMs) && stage.durationMs >= 0,
        'Blob restore substage must expose a non-negative duration: ' + stageName);
      return stage;
    });
    assert.deepEqual(blobSubstages.map(stage => stage.name), blobSubstageNames);
    assert.ok(blobSubstages.every((stage, index) => index === 0 ||
      stage.startOffsetMs >= blobSubstages[index - 1].startOffsetMs),
    'Blob restore substages must retain their sequential timing order');
    assert.ok(stages.some(stage => stage.name === 'runtime.package.restore.core-start' && stage.packageId === 'restoreblob'));
  } finally {
    updater.destroy();
    await core.destroy();
    dom.window.close();
  }
});


test('warm restore preloads verified Blob package sources concurrently but activates packages in manifest order', async () => {
  const indexedDB = new IDBFactory();
  const initial = makeHarness(indexedDB);
  const sources = {
    alpha: 'parallel-alpha-source',
    beta: 'parallel-beta-source',
    gamma: 'parallel-gamma-source',
  };
  const records = [
    makeRecord('alpha', '1.0.0', sources.alpha),
    makeRecord('beta', '1.0.0', sources.beta),
    makeRecord('gamma', '1.0.0', sources.gamma),
  ];
  for (const record of records) addSource(initial, record, sources[record.id]);
  const seed = await initial.core.updatePackages(makeManifest(records));
  assert.equal(seed.updated.length, records.length);
  await initial.core.destroy();
  initial.dom.window.close();

  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: indexedDB });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const NativeBlob = win.Blob;
  const sourceToId = new Map(Object.entries(sources).map(([id, source]) => [source, id]));
  const urlToId = new Map();
  let nextUrl = 0;
  Object.defineProperty(win, 'Blob', {
    configurable: true,
    value: class extends NativeBlob {
      constructor(parts, options) {
        super(parts, options);
        this.tleSource = String(parts?.[0] ?? '');
      }
    },
  });
  Object.defineProperty(win.URL, 'createObjectURL', {
    configurable: true,
    value(blob) {
      const url = 'blob:https://tavern.test/parallel-' + (++nextUrl);
      const id = sourceToId.get(blob.tleSource);
      assert.ok(id, 'expected the exact verified package source bytes');
      urlToId.set(url, id);
      return url;
    },
  });
  Object.defineProperty(win.URL, 'revokeObjectURL', { configurable: true, value() {} });

  const active = { count: 0, max: 0 };
  const loadOrder = [];
  const initOrder = [];
  const yieldOrder = [];
  let schedulerYieldCalls = 0;
  let messageChannelCalls = 0;
  let messageChannelCloseCalls = 0;
  Object.defineProperty(win, 'scheduler', {
    configurable: true,
    value: {
      yield() {
        schedulerYieldCalls += 1;
        // First handoff uses scheduler.yield(); the second deliberately
        // returns no Promise so the MessageChannel fallback is exercised.
        if (schedulerYieldCalls === 1) return new Promise(resolve => win.setTimeout(resolve, 0));
        return undefined;
      },
    },
  });
  Object.defineProperty(win, 'MessageChannel', {
    configurable: true,
    value: class {
      constructor() {
        messageChannelCalls += 1;
        const channel = this;
        this.port1 = {
          onmessage: null,
          close() { messageChannelCloseCalls += 1; },
        };
        this.port2 = {
          postMessage() {
            win.setTimeout(() => channel.port1.onmessage?.({ data: 0 }), 0);
          },
          close() { messageChannelCloseCalls += 1; },
        };
      }
    },
  });
  let activationClock = 0;
  Object.defineProperty(win.performance, 'now', { configurable: true, value: () => activationClock });
  const delays = { alpha: 100, beta: 40, gamma: 70 };
  const originalAppend = win.document.head.appendChild.bind(win.document.head);
  win.document.head.appendChild = node => {
    if (String(node?.tagName || '').toUpperCase() !== 'SCRIPT') return originalAppend(node);
    const id = urlToId.get(String(node.src || ''));
    assert.ok(id, 'expected a verified Blob URL for every package');
    active.count += 1;
    active.max = Math.max(active.max, active.count);
    win.setTimeout(() => {
      active.count -= 1;
      loadOrder.push(id);
      const record = records.find(item => item.id === id);
      win.TLEPackages ||= {};
      win.TLEPackages[id] = {
        definition: {
          ...makeDefinition(record),
          init() {
            assert.equal(loadOrder.length, records.length,
              'all preloaded scripts must finish before the first Core activation');
            initOrder.push(id);
            activationClock += 40;
            if (id !== 'gamma') win.setTimeout(() => yieldOrder.push(id), 0);
            if (id === 'beta') assert.deepEqual(yieldOrder, ['alpha']);
            if (id === 'gamma') assert.deepEqual(yieldOrder, ['alpha', 'beta']);
            return () => {};
          },
        },
      };
      node.onload?.();
    }, delays[id]);
    return node;
  };

  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.460' });
  const trace = createStartupPerformanceTrace(win, '0.3.461');
  const updater = createPackageUpdater({ hostWindow: win, hostDocument: win.document, channel: 'test', startupTrace: trace });
  core.setPackageUpdater(updater);
  try {
    const report = await core.restorePackages();
    assert.deepEqual(report.failed, []);
    assert.deepEqual(report.restored.map(item => item.id), ['alpha', 'beta', 'gamma']);
    assert.equal(active.max, 3, 'restore must use the configured bounded preload concurrency');
    assert.deepEqual(loadOrder, ['beta', 'gamma', 'alpha'],
      'Blob script loading may complete out of order');
    assert.deepEqual(initOrder, ['alpha', 'beta', 'gamma'],
      'Core package initialization must remain in manifest order');
    for (const record of records) assert.equal(core.getStatus(record.id)?.status, 'active');
    assert.deepEqual(yieldOrder, ['alpha', 'beta']);
    assert.equal(schedulerYieldCalls, 2, 'prefer scheduler.yield when the host exposes it');
    assert.equal(messageChannelCalls, 1, 'use MessageChannel when scheduler.yield does not return a Promise');
    assert.equal(messageChannelCloseCalls, 2, 'close both MessageChannel ports after the handoff');
    assert.equal(trace.snapshot().stages.filter(stage => stage.name === 'package.restore.activation-yield').length, 2,
      'yield only between completed package transactions, not after the final activation');
  } finally {
    updater.destroy();
    await core.destroy();
    dom.window.close();
  }
});

test('warm restore falls back to immutable SRI when one preloaded Blob script fails', async () => {
  const indexedDB = new IDBFactory();
  const initial = makeHarness(indexedDB);
  const sources = { alpha: 'fallback-alpha-source', beta: 'fallback-beta-source' };
  const records = [
    makeRecord('alpha', '1.0.0', sources.alpha),
    makeRecord('beta', '1.0.0', sources.beta),
  ];
  for (const record of records) addSource(initial, record, sources[record.id]);
  const seed = await initial.core.updatePackages(makeManifest(records));
  assert.equal(seed.updated.length, records.length);
  await initial.core.destroy();
  initial.dom.window.close();

  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: indexedDB });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const NativeBlob = win.Blob;
  const sourceToId = new Map(Object.entries(sources).map(([id, source]) => [source, id]));
  const urlToId = new Map();
  let nextUrl = 0;
  Object.defineProperty(win, 'Blob', {
    configurable: true,
    value: class extends NativeBlob {
      constructor(parts, options) {
        super(parts, options);
        this.tleSource = String(parts?.[0] ?? '');
      }
    },
  });
  Object.defineProperty(win.URL, 'createObjectURL', {
    configurable: true,
    value(blob) {
      const url = 'blob:https://tavern.test/fallback-' + (++nextUrl);
      urlToId.set(url, sourceToId.get(blob.tleSource));
      return url;
    },
  });
  Object.defineProperty(win.URL, 'revokeObjectURL', { configurable: true, value() {} });

  const initOrder = [];
  const remoteFallbacks = [];
  const originalAppend = win.document.head.appendChild.bind(win.document.head);
  win.document.head.appendChild = node => {
    if (String(node?.tagName || '').toUpperCase() !== 'SCRIPT') return originalAppend(node);
    const url = String(node.src || '');
    const isBlob = url.startsWith('blob:');
    const id = isBlob
      ? urlToId.get(url)
      : records.find(record => url.includes(record.source_path))?.id;
    assert.ok(id, 'expected the script URL to map to a known package');
    win.setTimeout(() => {
      const record = records.find(item => item.id === id);
      if (isBlob && id === 'alpha') {
        // Simulate a partially assigned global before the Blob loader reports failure.
        win.TLEPackages ||= {};
        win.TLEPackages.alpha = { definition: { id: 'partial', version: '0.0.0' } };
        node.onerror?.();
        return;
      }
      if (!isBlob) remoteFallbacks.push(id);
      win.TLEPackages ||= {};
      win.TLEPackages[id] = {
        definition: {
          ...makeDefinition(record),
          init() { initOrder.push(id); return () => {}; },
        },
      };
      node.onload?.();
    }, isBlob ? 10 : 0);
    return node;
  };

  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.460' });
  const updater = createPackageUpdater({ hostWindow: win, hostDocument: win.document, channel: 'test' });
  core.setPackageUpdater(updater);
  try {
    const report = await core.restorePackages();
    assert.deepEqual(report.failed, []);
    assert.deepEqual(report.restored.map(item => item.id), ['alpha', 'beta']);
    assert.deepEqual(remoteFallbacks, ['alpha'],
      'only the package whose Blob preload failed should use immutable SRI');
    assert.deepEqual(initOrder, ['alpha', 'beta'],
      'a failed Blob preload must not reorder Core activation');
    assert.equal(win.TLEPackages.alpha.definition.id, 'alpha',
      'a partial global from the failed Blob must be replaced by the verified SRI definition');
    assert.equal(core.getStatus('alpha')?.status, 'active');
    assert.equal(core.getStatus('beta')?.status, 'active');
  } finally {
    updater.destroy();
    await core.destroy();
    dom.window.close();
  }
});


test('parallel restore rolls back one failed preloaded package to its LKG without blocking later packages', async () => {
  const indexedDB = new IDBFactory();
  const initial = makeHarness(indexedDB);
  const sources = {
    alphaV1: 'rollback-alpha-v1-source',
    betaV1: 'rollback-beta-v1-source',
    alphaV2: 'rollback-alpha-v2-source',
    betaV2: 'rollback-beta-v2-source',
  };
  const v1Records = [
    makeRecord('alpha', '1.0.0', sources.alphaV1),
    makeRecord('beta', '1.0.0', sources.betaV1),
  ];
  const v2Records = [
    makeRecord('alpha', '2.0.0', sources.alphaV2),
    makeRecord('beta', '2.0.0', sources.betaV2),
  ];
  for (const record of v1Records) addSource(initial, record, sources.alphaV1 && record.id === 'alpha' ? sources.alphaV1 : sources.betaV1);
  const first = await initial.core.updatePackages(makeManifest(v1Records, '1.0.0'));
  assert.equal(first.updated.length, 2);
  for (const record of v2Records) addSource(initial, record, record.id === 'alpha' ? sources.alphaV2 : sources.betaV2);
  const second = await initial.core.updatePackages(makeManifest(v2Records, '2.0.0'));
  assert.equal(second.updated.length, 2);
  await initial.core.destroy();
  initial.dom.window.close();

  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: indexedDB });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const NativeBlob = win.Blob;
  const sourceToRecord = new Map([
    [sources.alphaV1, v1Records[0]],
    [sources.betaV1, v1Records[1]],
    [sources.alphaV2, v2Records[0]],
    [sources.betaV2, v2Records[1]],
  ]);
  const urlToRecord = new Map();
  let nextUrl = 0;
  Object.defineProperty(win, 'Blob', {
    configurable: true,
    value: class extends NativeBlob {
      constructor(parts, options) {
        super(parts, options);
        this.tleSource = String(parts?.[0] ?? '');
      }
    },
  });
  Object.defineProperty(win.URL, 'createObjectURL', {
    configurable: true,
    value(blob) {
      const url = 'blob:https://tavern.test/rollback-' + (++nextUrl);
      const record = sourceToRecord.get(blob.tleSource);
      assert.ok(record, 'expected a known immutable cached package source');
      urlToRecord.set(url, record);
      return url;
    },
  });
  Object.defineProperty(win.URL, 'revokeObjectURL', { configurable: true, value() {} });

  const loadOrder = [];
  const initOrder = [];
  const delays = { 'alpha@2.0.0': 60, 'beta@2.0.0': 5, 'alpha@1.0.0': 0 };
  const originalAppend = win.document.head.appendChild.bind(win.document.head);
  win.document.head.appendChild = node => {
    if (String(node?.tagName || '').toUpperCase() !== 'SCRIPT') return originalAppend(node);
    const record = urlToRecord.get(String(node.src || ''));
    assert.ok(record, 'expected a verified Blob URL');
    const key = record.id + '@' + record.version;
    win.setTimeout(() => {
      loadOrder.push(key);
      win.TLEPackages ||= {};
      win.TLEPackages[record.id] = {
        definition: {
          ...makeDefinition(record),
          init() {
            initOrder.push(key);
            if (key === 'alpha@2.0.0') throw new Error('simulated alpha v2 startup failure');
            return () => {};
          },
        },
      };
      node.onload?.();
    }, delays[key] ?? 0);
    return node;
  };

  const core = createTLECoreRuntime({ hostWindow: win, hostDocument: win.document, version: '0.3.460' });
  const updater = createPackageUpdater({ hostWindow: win, hostDocument: win.document, channel: 'test' });
  core.setPackageUpdater(updater);
  try {
    const report = await core.restorePackages();
    assert.deepEqual(report.failed, []);
    assert.deepEqual(report.rolledBack, [{ id: 'alpha', from: '2.0.0', to: '1.0.0' }]);
    assert.deepEqual(report.restored, [{ id: 'beta', version: '2.0.0' }]);
    assert.deepEqual(loadOrder, ['beta@2.0.0', 'alpha@2.0.0', 'alpha@1.0.0'],
      'active package preloads may finish out of order; LKG fallback loads only after its package fails');
    assert.deepEqual(initOrder, ['alpha@2.0.0', 'alpha@1.0.0', 'beta@2.0.0'],
      'Core init and per-package LKG rollback must remain ordered before the next package commits');
    assert.equal(core.getStatus('alpha')?.version, '1.0.0');
    assert.equal(core.getStatus('alpha')?.status, 'active');
    assert.equal(core.getStatus('beta')?.version, '2.0.0');
    assert.equal(core.getStatus('beta')?.status, 'active');
  } finally {
    updater.destroy();
    await core.destroy();
    dom.window.close();
  }
});

test('verified Blob fallback registers the exact module source identity only after the package definition matches', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  Object.defineProperty(win, 'indexedDB', { configurable: true, value: new IDBFactory() });
  Object.defineProperty(win, 'crypto', { configurable: true, value: webcrypto });
  win.TextEncoder = TextEncoder;
  const source = 'verified-blob-module-source';
  const record = makeRecord('blobdemo', '1.0.0', source);
  const blobUrl = 'blob:https://tavern.test/verified-module';
  const registrations = [];
  Object.defineProperty(win.URL, 'createObjectURL', { configurable: true, value: () => blobUrl });
  Object.defineProperty(win.URL, 'revokeObjectURL', { configurable: true, value: () => {} });
  const originalAppend = win.document.head.appendChild.bind(win.document.head);
  win.document.head.appendChild = node => {
    if (String(node?.tagName || '').toUpperCase() === 'SCRIPT') {
      const isBlob = node.src === blobUrl;
      win.setTimeout(() => {
        if (isBlob) {
          win.TLEPackages ||= {};
          win.TLEPackages.blobdemo = { definition: makeDefinition(record) };
          node.onload?.();
        } else {
          node.onerror?.();
        }
      }, 0);
      return node;
    }
    return originalAppend(node);
  };
  const core = createCoreRuntime({ coreVersion: '0.3.395' });
  const updater = createPackageUpdater({
    hostWindow: win,
    hostDocument: win.document,
    channel: 'test',
    fetcher: async () => ({ ok: true, status: 200, async text() { return source; } }),
    onVerifiedModuleSource: (url, id, version) => registrations.push([url, id, version]),
  });
  try {
    const report = await updater.update(core, makeManifest([record]));
    assert.deepEqual(report.updated, [{ id: 'blobdemo', version: '1.0.0' }]);
    assert.deepEqual(registrations, [[blobUrl, 'blobdemo', '1.0.0']]);
  } finally {
    updater.destroy();
    await core.destroy();
    dom.window.close();
  }
});

test('remote stale manifests cannot downgrade an installed package', async () => {
  const h = makeHarness(new IDBFactory());
  const newer = makeRecord('demo', '1.0.5', 'newer');
  const older = makeRecord('demo', '1.0.4', 'older');
  addSource(h, newer, 'newer');
  addSource(h, older, 'older');
  await h.core.updatePackages(makeManifest([newer]));
  h.sourceByUrl.set('/channels/test-runtime-packages.json', JSON.stringify(makeManifest([older])));
  try {
    const report = await h.core.updatePackages();
    assert.equal(h.core.getStatus('demo').version, '1.0.5');
    const evidence = h.core.diagnostics.collectReport().core.packageEvidence;
    assert.equal(evidence.packages[0].verifiedSha256, newer.sha256);
    assert.equal(evidence.attempts[0].stage, 'stale');
    assert.equal(evidence.attempts[0].version, older.version);
    assert.equal(evidence.route, 'raw');
    assert.equal(report.updated.length, 0);
  } finally { await h.core.destroy(); h.win.close(); }
});
