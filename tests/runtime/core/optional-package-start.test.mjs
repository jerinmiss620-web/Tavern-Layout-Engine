import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { scheduleOptionalPackageStarts } from '../../../runtime/core/optional-package-start.js';

const tick = () => new Promise(resolve => setImmediate(resolve));

test('optional package startup waits for browser idle and respects current enabled state', async () => {
  let idleCallback = null, idleOptions = null;
  const calls = [];
  const statuses = new Map([
    ['regex.grouping', { enabled: true, status: 'registered' }],
    ['already.active', { enabled: true, status: 'active' }],
    ['disabled.package', { enabled: false, status: 'inactive' }],
  ]);
  const host = {
    requestIdleCallback(callback, options) {
      idleCallback = callback;
      idleOptions = options;
      return 17;
    },
    cancelIdleCallback() { assert.fail('completed idle work should not be cancelled'); },
  };
  const core = {
    getStatus(id) { return statuses.get(id) || null; },
    async start(id) {
      calls.push(id);
      statuses.set(id, { enabled: true, status: 'active' });
      return true;
    },
  };

  const cancel = scheduleOptionalPackageStarts(host, core, [
    { id: 'regex.grouping' },
    { id: 'already.active' },
    { id: 'disabled.package' },
  ], { idleTimeoutMs: 1800 });

  assert.deepEqual(calls, []);
  assert.equal(idleOptions.timeout, 1800);
  idleCallback();
  await tick();
  assert.deepEqual(calls, ['regex.grouping']);
  assert.equal(cancel(), false);
});

test('a deferred optional package failure is reported without blocking later optional packages', async () => {
  let idleCallback = null;
  const calls = [], warnings = [];
  const statuses = new Map([
    ['regex.grouping', { enabled: true, status: 'registered' }],
    ['preset.grouping', { enabled: true, status: 'registered' }],
  ]);
  const host = {
    requestIdleCallback(callback) { idleCallback = callback; return 18; },
    cancelIdleCallback() {},
  };
  const core = {
    getStatus(id) { return statuses.get(id) || null; },
    async start(id) {
      calls.push(id);
      if (id === 'regex.grouping') throw new Error('native import failed');
      statuses.set(id, { enabled: true, status: 'active' });
      return true;
    },
  };

  scheduleOptionalPackageStarts(host, core, [
    { id: 'regex.grouping' },
    { id: 'preset.grouping' },
  ], { onWarning: message => warnings.push(message) });

  idleCallback();
  await tick();
  assert.deepEqual(calls, ['regex.grouping', 'preset.grouping']);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /regex\.grouping.*native import failed/);
});

test('startup abort cancels queued optional starts before they run', async () => {
  let idleCallback = null, cancelledId = null;
  const controller = new AbortController();
  const calls = [];
  const host = {
    requestIdleCallback(callback) { idleCallback = callback; return 19; },
    cancelIdleCallback(id) { cancelledId = id; },
  };
  const core = {
    getStatus() { return { enabled: true, status: 'registered' }; },
    async start(id) { calls.push(id); return true; },
  };

  scheduleOptionalPackageStarts(host, core, [{ id: 'regex.grouping' }], { signal: controller.signal });
  controller.abort();
  idleCallback();
  await tick();
  assert.equal(cancelledId, 19);
  assert.deepEqual(calls, []);
});

test('stable entry pre-opens preference storage and defers only the measured slow regex package', () => {
  const source = readFileSync(new URL('../../../runtime/core/stable-entry.js', import.meta.url), 'utf8');
  assert.match(source, /openBundledStartupPreferenceCache\(cache, options\.startupTrace\)/);
  const preferenceSource = readFileSync(new URL('../../../runtime/core/bundled-preferences.js', import.meta.url), 'utf8');
  assert.match(preferenceSource, /bundle\.preferences\.cache-open/);
  assert.match(source, /if \(enabled && def\.id === 'regex\.grouping'\)/);
  assert.match(source, /startDeferredOptionalPackages: \(core\) => \{/);
  assert.match(source, /scheduleOptionalPackageStarts\(hostWindow, core, deferredOptionalStarts/);
  assert.match(source, /signal: options\.startupSignal/);
  const startupSource = readFileSync(new URL('../../../runtime/core/startup.js', import.meta.url), 'utf8');
  assert.match(startupSource, /startupSignal: controller\.signal/);
  assert.match(startupSource, /packageUpdater\?\.startDeferredOptionalPackages\?\.\(core\)/);
});
