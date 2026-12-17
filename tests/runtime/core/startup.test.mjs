import assert from 'node:assert/strict';
import test from 'node:test';
import { startTLECore } from '../../../runtime/core/startup.js';

const KEY = '__TAVERN_LAYOUT_ENGINE_V02__';
const STARTUP_SAMPLE_KEY = 'tle.test.startupPerformanceSampleOnce';
function deferred() {
  let resolve;
  const promise = new Promise(yes => { resolve = yes; });
  return { promise, resolve };
}
function makeHarness(options = {}) {
  const storageValues = new Map(options.startupSample ? [[STARTUP_SAMPLE_KEY, 'true']] : []);
  const order = options.order || [];
  const hostWindow = {
    document: {}, AbortController,
    __TLE_REMOTE_LOADER_TEST_V1__: { version: '0.3.12', channel: 'test', diagnostics: { startedAt: new Date(Date.now() - 25).toISOString() }, ready: Promise.resolve(true) },
    localStorage: {
      getItem(key) { order.push('storage.get'); return storageValues.get(key) ?? null; },
      removeItem(key) { order.push('storage.remove'); storageValues.delete(key); },
      setItem(key, value) { storageValues.set(key, String(value)); },
    },
  };
  const previousState = { destroyed: false };
  const previous = options.previous === false ? null : {
    version: '0.3.382',
    state: previousState,
    async destroy() {
      order.push('previous.destroy');
      if (options.previousDestroyFails) throw new Error('old runtime could not stop');
      previousState.destroyed = true;
    },
  };
  if (previous) hostWindow[KEY] = previous;
  let coreState = null;
  let destroyed = false;
  let packageStartupSignal = null;
  const statuses = new Map();
  const startup = startTLECore({
    hostWindow, hostDocument: hostWindow.document,
    performanceSampler: options.performanceSampler,
    version: '0.3.383', requiredPackageIds: ['navigation', 'organizer', ...(options.optionalGrouping ? ['regex.grouping', 'preset.grouping'] : [])],
    resolveHostAdapter: async (...args) => {
      order.push('host.resolve');
      return options.resolveHostAdapter ? options.resolveHostAdapter(...args) : { kind: 'mock' };
    },
    resolvePackageFeed: () => ({ channel: 'test', manifestUrl: 'https://example.invalid/feed.json' }),
    createPackageUpdater: options => {
      assert.equal(typeof options.startupTrace?.measure, 'function');
      packageStartupSignal = options.startupSignal;
      return {
        startDeferredOptionalPackages(core) {
          assert.equal(core.state, coreState, 'scheduler must receive the active Core instance');
          assert.equal(coreState?.ready, true, 'optional package scheduling must happen after Core Ready');
          order.push('optional.starts.schedule');
          return true;
        },
        destroy() { order.push('updater.destroy'); },
      };
    },
    createCore: coreOptions => {
      order.push('core.create');
      assert.equal(typeof coreOptions.startupTrace?.snapshot, 'function');
      assert.equal(coreOptions.scriptWindow, hostWindow, 'Core receives the original script realm, defaulting to hostWindow in this harness');
      coreState = coreOptions.state;
      return {
        version: coreOptions.version, apiVersion: 3, remoteLoaderManaged: true,
        ready: coreOptions.ready, state: coreOptions.state,
        hostWindow, hostDocument: hostWindow.document,
        setPackageUpdater() { order.push('updater.attach'); },
        async restorePackages() {
          order.push('packages.restore');
          if (options.restoredPackages) {
            statuses.set('navigation', { status: 'active', enabled: true });
            if (!options.missingOrganizer) {
              statuses.set('organizer', options.disabledOrganizer
                ? { status: 'inactive', enabled: false }
                : { status: 'active', enabled: true });
            }
          }
          return { failed: [] };
        },
        async updatePackages() {
          order.push('packages.update');
          if (options.updateGate) await options.updateGate.promise;
          statuses.set('navigation', { status: 'active', enabled: true });
          if (!options.missingOrganizer) {
            statuses.set('organizer', options.disabledOrganizer
              ? { status: 'inactive', enabled: false }
              : { status: 'active', enabled: true });
          }
          if (options.optionalGrouping) statuses.set('regex.grouping', { status: 'failed', enabled: true });
          return { failed: options.updateFailures || [] };
        },
        getStatus(id) { return statuses.get(id) || null; },
        activate() { order.push('core.activate'); },
        async destroy() {
          destroyed = true;
          coreState.destroyed = true;
          order.push('core.destroy');
          return true;
        },
      };
    },
    onError: error => order.push('error:' + error.message),
  });
  return {
    ...startup, hostWindow, previous, previousState, order,
    get packageStartupSignal() { return packageStartupSignal; },
    get coreDestroyed() { return destroyed; },
  };
}

test('v3 startup publishes a non-healthy placeholder, then stops v2 before loading packages', async () => {
  const gate = deferred();
  const harness = makeHarness({ resolveHostAdapter: async () => {
    await gate.promise;
    return { kind: 'mock' };
  }});
  assert.equal(harness.hostWindow[KEY], harness.pendingApi);
  assert.equal(harness.pendingApi.state.destroyed, true);
  assert.equal(typeof harness.pendingApi.ready.then, 'function');
  assert.equal(harness.previousState.destroyed, false);
  gate.resolve(true);
  const core = await harness.startup;
  assert.ok(core);
  await harness.ready;
  assert.equal(harness.hostWindow[KEY], core);
  assert.equal(harness.previousState.destroyed, true);
  assert.ok(harness.order.indexOf('previous.destroy') < harness.order.indexOf('core.create'));
  assert.ok(harness.order.indexOf('core.create') < harness.order.indexOf('packages.restore'));
  assert.ok(harness.order.indexOf('packages.update') < harness.order.indexOf('core.activate'));
  assert.ok(harness.order.indexOf('core.activate') < harness.order.indexOf('optional.starts.schedule'));
  assert.equal(core.state.destroyed, false);
  assert.equal(core.state.ready, true);
});

test('warm cached required packages reach Core Ready without waiting for the remote package feed', async () => {
  const gate = deferred();
  const harness = makeHarness({ previous: false, restoredPackages: true, updateGate: gate });
  const core = await Promise.race([
    harness.startup,
    new Promise((_, reject) => setTimeout(() => reject(new Error('warm startup waited for remote package feed')), 500)),
  ]);
  await harness.ready;
  assert.ok(core);
  assert.equal(core.state.ready, true);
  assert.ok(harness.order.indexOf('core.activate') < harness.order.indexOf('packages.update'));
  assert.equal(harness.order.includes('packages.update'), true);
  assert.equal(harness.coreDestroyed, false);
  gate.resolve(true);
});

test('one-shot Test startup sampling starts before package restore and consumes its flag', async () => {
  const order = [];
  const sampler = { start() { order.push('sampler.start'); return { active: true }; } };
  const harness = makeHarness({ startupSample: true, performanceSampler: sampler, order });
  const core = await harness.startup;
  await harness.ready;
  assert.ok(core);
  assert.ok(order.indexOf('sampler.start') < order.indexOf('host.resolve'));
  assert.ok(order.indexOf('sampler.start') < order.indexOf('packages.restore'));
  assert.ok(order.indexOf('storage.remove') < order.indexOf('sampler.start'));
  assert.equal(harness.hostWindow.localStorage.getItem(STARTUP_SAMPLE_KEY), null);
  assert.ok(harness.performance.snapshot().stages.some(stage => stage.name === 'core.startup-performance-sampler.start'));
});

test('startup sampling remains disabled without the one-shot flag', async () => {
  const order = [];
  const sampler = { start() { order.push('sampler.start'); return { active: true }; } };
  const harness = makeHarness({ performanceSampler: sampler, order });
  const core = await harness.startup;
  await harness.ready;
  assert.ok(core);
  assert.equal(order.includes('sampler.start'), false);
  assert.equal(core.state.ready, true);
});

test('sampler startup failure does not block Core readiness when explicitly armed', async () => {
  const order = [];
  const sampler = { start() { order.push('sampler.start'); throw new Error('observer unavailable'); } };
  const harness = makeHarness({ startupSample: true, performanceSampler: sampler, order });
  const core = await harness.startup;
  await harness.ready;
  assert.ok(core);
  assert.equal(order.includes('sampler.start'), true);
  assert.equal(core.state.ready, true);
  const stage = harness.performance.snapshot().stages.find(item => item.name === 'core.startup-performance-sampler.start');
  assert.equal(stage?.status, 'failed');
});

test('v3 startup records Loader-to-Core timing and the fully activated Core-ready barrier', async () => {
  const harness = makeHarness({ previous: false });
  const core = await harness.startup;
  assert.ok(core);
  await harness.ready;
  const report = harness.performance.snapshot();
  assert.equal(report.loader.channel, 'test');
  assert.equal(report.loader.version, '0.3.12');
  assert.equal(report.startSource, 'loader.diagnostics.startedAt');
  assert.ok(report.totalToCoreReadyMs >= 0);
  assert.ok(report.loaderToCoreEntryMs >= 0);
  assert.ok(report.stages.some(stage => stage.name === 'core.host-adapter.resolve'));
  assert.ok(report.stages.some(stage => stage.name === 'core.packages.restore'));
  assert.ok(report.stages.some(stage => stage.name === 'core.packages.update'));
  assert.ok(report.stages.some(stage => stage.name === 'core.activate'));
  assert.ok(report.stages.some(stage => stage.name === 'core.ready'));
});

test('v3 startup accepts intentionally disabled packages but requires every enabled package and navigation', async () => {
  const harness = makeHarness({ disabledOrganizer: true });
  const core = await harness.startup;
  assert.ok(core);
  await harness.ready;
  assert.equal(core.state.destroyed, false);
  assert.equal(core.state.ready, true);
});

test('v3 startup rejects missing required packages and restores the old Core reference for Loader LKG recovery', async () => {
  const harness = makeHarness({ missingOrganizer: true });
  const readyResult = harness.ready.then(() => null, error => error);
  const core = await harness.startup;
  const error = await readyResult;
  assert.equal(core, null);
  assert.match(error.message, /未就绪功能包：organizer/);
  assert.equal(harness.coreDestroyed, true);
  assert.equal(harness.hostWindow[KEY], harness.previous);
  assert.equal(harness.previousState.destroyed, true);
});

test('v3 startup includes per-package verification failures in the rollback reason', async () => {
  const harness = makeHarness({
    missingOrganizer: true,
    updateFailures: [{ id: 'organizer', error: '当前宿主缺少 Package SHA-256 验证能力。' }],
  });
  const readyResult = harness.ready.then(() => null, error => error);
  const core = await harness.startup;
  const error = await readyResult;
  assert.equal(core, null);
  assert.match(error.message, /功能包错误：organizer：当前宿主缺少 Package SHA-256 验证能力/);
  assert.equal(harness.hostWindow[KEY], harness.previous);
});

test('host-adapter failure leaves the old Core untouched', async () => {
  const harness = makeHarness({ resolveHostAdapter: async () => { throw new Error('host adapter unavailable'); } });
  const readyResult = harness.ready.then(() => null, error => error);
  const result = await harness.startup;
  const error = await readyResult;
  assert.equal(result, null);
  assert.match(error.message, /host adapter unavailable/);
  assert.equal(harness.previousState.destroyed, false);
  assert.equal(harness.hostWindow[KEY], harness.previous);
});

test('a previous Core that refuses to stop prevents a second runtime from starting', async () => {
  const harness = makeHarness({ previousDestroyFails: true });
  const readyResult = harness.ready.then(() => null, error => error);
  const result = await harness.startup;
  const error = await readyResult;
  assert.equal(result, null);
  assert.match(error.message, /old runtime could not stop/);
  assert.equal(harness.order.includes('core.create'), false);
  assert.equal(harness.hostWindow[KEY], harness.previous);
});

test('package updater receives the Core startup abort signal and it aborts before teardown', async () => {
  const harness = makeHarness({ previous: false, restoredPackages: true });
  const core = await harness.startup;
  await harness.ready;
  assert.ok(harness.packageStartupSignal);
  assert.equal(harness.packageStartupSignal.aborted, false);
  await core.destroy();
  assert.equal(harness.packageStartupSignal.aborted, true);
});

test('cold start installs v3 without requiring an existing Core', async () => {
  const harness = makeHarness({ previous: false });
  assert.equal(harness.hostWindow[KEY], harness.pendingApi);
  const core = await harness.startup;
  assert.ok(core);
  await harness.ready;
  assert.equal(harness.hostWindow[KEY], core);
  assert.equal(harness.order.includes('previous.destroy'), false);
  assert.equal(core.state.destroyed, false);
});

test('cancelling a pending host-adapter start leaves the previous Core untouched', async () => {
  const gate = deferred();
  const harness = makeHarness({ resolveHostAdapter: async () => {
    await gate.promise;
    return { kind: 'mock' };
  }});
  const readyResult = harness.ready.then(() => null, error => error);
  await harness.cancel();
  gate.resolve(true);
  const result = await harness.startup;
  const error = await readyResult;
  assert.equal(result, null);
  assert.equal(error.name, 'AbortError');
  assert.equal(harness.previousState.destroyed, false);
  assert.equal(harness.hostWindow[KEY], harness.previous);
  assert.equal(harness.order.includes('core.create'), false);
});


test('optional grouping startup failure or absence does not roll back the Core', async () => {
  const harness = makeHarness({ previous: false, optionalGrouping: true, updateFailures: [{ id: 'regex.grouping', error: 'legacy script running' }] });
  const core = await harness.startup;
  assert.ok(core);
  assert.equal(await harness.ready, true);
  assert.equal(core.state.ready, true);
});
