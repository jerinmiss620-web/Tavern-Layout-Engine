import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';

function makeCore(window, version = '0.3.398') {
  return createTLECoreRuntime({
    hostWindow: window,
    hostDocument: window.document,
    version,
  });
}

test('Core pause stops enabled packages without destroying Engine Hub; resume restarts the same packages', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  const core = makeCore(window);
  let starts = 0;
  let disposals = 0;

  core.register({
    id: 'safety-probe',
    name: 'Safety Probe',
    version: '1.0.0',
    apiVersion: 3,
    permissions: [],
    init(context) {
      starts += 1;
      const marker = window.document.createElement('div');
      marker.dataset.safetyProbe = String(starts);
      window.document.body.appendChild(marker);
      context.onDispose(() => {
        disposals += 1;
        marker.remove();
      });
    },
  });

  assert.equal(await core.start('safety-probe'), true);
  assert.equal(core.getStatus('safety-probe').status, 'active');
  assert.equal(window.document.querySelectorAll('[data-safety-probe]').length, 1);

  assert.equal(await core.pauseCore(), true);
  assert.equal(core.getCoreState().state, 'paused');
  assert.equal(core.getStatus('safety-probe').status, 'registered');
  assert.equal(window.document.querySelectorAll('[data-safety-probe]').length, 0);
  assert.equal(disposals, 1);
  assert.equal(core.enginePanel.element.isConnected, true,
    'Engine Hub must remain mounted so the user can resume Core');

  assert.equal(await core.resumeCore(), true);
  assert.equal(core.getCoreState().state, 'running');
  assert.equal(core.getStatus('safety-probe').status, 'active');
  assert.equal(window.document.querySelectorAll('[data-safety-probe]').length, 1);
  assert.equal(starts, 2);
  assert.equal(disposals, 1);

  await core.destroy();
  assert.equal(disposals, 2);
  assert.equal(window.document.querySelectorAll('[data-safety-probe]').length, 0);
  assert.equal(window.document.querySelector('#tle-v3-root'), null);
  assert.equal(core.state.destroyed, true);
  dom.window.close();
});

test('emergency Core restore disposes active packages and preserves independently owned Loader and Bootstrap', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  let loaderDestroyCalls = 0;
  let bootstrapDestroyCalls = 0;
  const testLoader = {
    version: '0.3.9',
    channel: 'test',
    diagnostics: { version: '0.3.9', channel: 'test', destroyed: false, busy: false, activeVersion: '0.3.398' },
    async checkRemote() { return null; },
    destroy() { loaderDestroyCalls += 1; },
  };
  const bootstrap = {
    version: '1.0.6',
    getInfo() { return { bootstrapVersion: '1.0.6' }; },
    destroy() { bootstrapDestroyCalls += 1; },
  };
  window.__TLE_REMOTE_LOADER_TEST_V1__ = testLoader;
  window.__TLE_REMOTE_BOOTSTRAP_V1__ = bootstrap;

  const core = makeCore(window);
  let disposed = 0;
  core.register({
    id: 'emergency-probe',
    name: 'Emergency Probe',
    version: '1.0.0',
    apiVersion: 3,
    permissions: [],
    init(context) {
      const marker = window.document.createElement('div');
      marker.id = 'emergency-probe-owned';
      window.document.body.appendChild(marker);
      context.onDispose(() => {
        disposed += 1;
        marker.remove();
      });
    },
  });
  await core.start('emergency-probe');
  assert.ok(window.document.getElementById('emergency-probe-owned'));
  assert.equal(core.enginePanel.open(), true);
  assert.equal(core.enginePanel.isOpen, true);

  assert.equal(await core.destroy(), true);
  assert.equal(disposed, 1);
  assert.equal(window.document.getElementById('emergency-probe-owned'), null);
  assert.equal(window.document.querySelector('#tle-v3-root'), null);
  assert.equal(core.state.destroyed, true);
  assert.equal(core.enginePanel.isOpen, false);
  assert.equal(core.enginePanel.element.isConnected, false,
    'emergency restore closes and removes an open Engine Hub before removing the Core root');
  assert.strictEqual(window.__TLE_REMOTE_LOADER_TEST_V1__, testLoader);
  assert.strictEqual(window.__TLE_REMOTE_BOOTSTRAP_V1__, bootstrap);
  assert.equal(loaderDestroyCalls, 0, 'Core emergency restore must not destroy the independently owned Loader');
  assert.equal(bootstrapDestroyCalls, 0, 'Core emergency restore must never mutate Bootstrap 1.0.6');
  assert.equal(await core.pauseCore(), false);
  assert.equal(await core.resumeCore(), false);
  dom.window.close();
});
