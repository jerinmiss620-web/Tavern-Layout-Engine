import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createUpdateManagementService } from '../../../runtime/core/update-management.js';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';

function makeDom() {
  return new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
  });
}

test('active Test Loader takes precedence and never triggers Stable Loader or Bootstrap updates', async () => {
  const dom = makeDom();
  const { window } = dom;
  const calls = { test: [], stable: [], bootstrap: [] };
  let changes = 0;
  const testLoader = {
    version: '0.3.9',
    channel: 'test',
    diagnostics: {
      version: '0.3.9',
      channel: 'test',
      destroyed: false,
      busy: false,
      activeVersion: '0.3.396',
      autoRestoreAuthorized: true,
      cache: { lkg: true, previous: true },
      lastStatus: { message: 'Test Loader ready', kind: 'success', at: '2026-12-07T00:00:00.000Z' },
    },
    async checkRemote() {
      calls.test.push('check-core');
      return { version: '0.3.397', sha256: 'a'.repeat(64) };
    },
    async loadRemote() { calls.test.push('install-core'); return true; },
    async rollback() { calls.test.push('rollback'); return true; },
    setAutoRestore() {},
    destroy() {},
  };
  const stableLoader = {
    version: '0.3.9',
    channel: 'stable',
    getInfo() { return { loaderVersion: '0.3.9', channel: 'stable', currentVersion: '0.3.396' }; },
    async checkRemote() { calls.stable.push('check-core'); return null; },
    async loadRemote() { calls.stable.push('install-core'); return true; },
    async adoptCurrent() { calls.stable.push('adopt'); return true; },
    async rollback() { calls.stable.push('rollback'); return true; },
    setAutoUpdateEnabled() { calls.stable.push('auto-update'); return true; },
    diagnostics: { cache: { lkg: true, previous: true } },
  };
  const bootstrap = {
    version: '1.0.6',
    getInfo() {
      return {
        bootstrapVersion: '1.0.6',
        currentLoaderVersion: null,
        availableLoaderVersion: '0.3.10',
        updateAvailable: true,
        busy: false,
        lastStatus: { message: 'Stable Loader candidate available', kind: 'info' },
      };
    },
    async checkRemote() { calls.bootstrap.push('check-loader'); return { version: '0.3.10' }; },
    async loadRemote() { calls.bootstrap.push('install-loader'); return true; },
    destroy() { calls.bootstrap.push('destroy'); },
  };
  window.__TLE_REMOTE_LOADER_TEST_V1__ = testLoader;
  window.__TLE_REMOTE_LOADER_STABLE_V1__ = stableLoader;
  window.__TLE_REMOTE_BOOTSTRAP_V1__ = bootstrap;

  const service = createUpdateManagementService({
    hostWindow: window,
    getCoreVersion: () => '0.3.396',
    onChange: () => { changes += 1; },
  });
  const initial = service.getStatus();
  assert.equal(initial.channel, 'test');
  assert.equal(initial.loaderVersion, '0.3.9');
  assert.equal(initial.loaderLabel, 'Test Loader v0.3.9');
  assert.equal(initial.bootstrapVersion, '1.0.6');
  assert.match(initial.bootstrapLabel, /固定/);
  assert.equal(initial.autoUpdateSupported, false);
  assert.equal(initial.autoUpdateEnabled, null);
  assert.equal(initial.canCheckLoader, false);
  assert.equal(initial.canInstallLoader, false);
  assert.equal(initial.canRollback, true);
  assert.equal(initial.updateAvailable, false);
  assert.equal(initial.checkedAt, null, 'Loader startup status is not mistaken for a remote Core check');
  assert.deepEqual(calls, { test: [], stable: [], bootstrap: [] },
    'reading update state must never check or install anything');

  const checked = await service.checkCoreUpdate();
  assert.equal(checked.ok, true);
  assert.equal(checked.updateAvailable, true);
  assert.equal(checked.remoteVersion, '0.3.397');
  assert.ok(service.getStatus().checkedAt, 'explicit remote checks receive their own timestamp');
  assert.equal(service.getStatus().canInstallCore, true);

  const installed = await service.installCoreUpdate();
  assert.equal(installed.ok, true);
  assert.deepEqual(calls.test, ['check-core', 'install-core']);
  assert.equal(service.getStatus().updateAvailable, false);

  const rolledBack = await service.rollback();
  assert.equal(rolledBack.ok, true);
  assert.deepEqual(calls.test, ['check-core', 'install-core', 'rollback']);

  assert.equal((await service.setAutoUpdateEnabled(true)).ok, false);
  assert.equal((await service.adoptCurrent()).ok, false);
  assert.equal((await service.checkLoaderUpdate()).ok, false);
  assert.equal((await service.installLoaderUpdate()).ok, false);
  assert.deepEqual(calls.stable, []);
  assert.deepEqual(calls.bootstrap, []);

  const beforeDestroy = changes;
  service.destroy();
  window.dispatchEvent(new window.Event('tle-loader-state-change'));
  window.dispatchEvent(new window.Event('tle-loader-bootstrap-state-change'));
  assert.equal(changes, beforeDestroy, 'destroy removes Loader and Bootstrap listeners');
  dom.window.close();
});

test('Stable Loader exposes auto-update, adoption, rollback and Bootstrap-managed Loader update actions', async () => {
  const dom = makeDom();
  const { window } = dom;
  const calls = [];
  let autoUpdateEnabled = true;
  let adoptionAuthorized = false;
  const info = {
    loaderVersion: '0.3.9',
    channel: 'stable',
    currentVersion: '0.3.396',
    availableVersion: '0.3.397',
    updateAvailable: true,
    hasLastKnownGood: true,
    autoRestoreAuthorized: false,
    autoUpdateEnabled: true,
    checkedAt: '2026-12-07T00:00:00.000Z',
    busy: false,
    lastStatus: { message: 'Stable Loader ready', kind: 'success' },
  };
  const stableLoader = {
    version: '0.3.9',
    channel: 'stable',
    diagnostics: { cache: { lkg: true, previous: true } },
    getInfo() { return { ...info, autoUpdateEnabled }; },
    async checkRemote() { calls.push('check-core'); return { version: '0.3.397' }; },
    async loadRemote() { calls.push('install-core'); return true; },
    async adoptCurrent() { calls.push('adopt'); adoptionAuthorized = true; return true; },
    async rollback() { calls.push('rollback'); return true; },
    setAutoUpdateEnabled(value) { calls.push('auto-update:' + value); autoUpdateEnabled = Boolean(value); return autoUpdateEnabled; },
  };
  const bootstrapInfo = {
    bootstrapVersion: '1.0.6',
    currentLoaderVersion: '0.3.9',
    availableLoaderVersion: '0.3.10',
    updateAvailable: true,
    busy: false,
    lastStatus: { message: 'Loader v0.3.10 ready', kind: 'success' },
  };
  const bootstrap = {
    version: '1.0.6',
    getInfo() { return { ...bootstrapInfo }; },
    async checkRemote() { calls.push('check-loader'); return { version: '0.3.10' }; },
    async loadRemote() { calls.push('install-loader'); return true; },
    destroy() { calls.push('bootstrap-destroy'); },
  };
  window.__TLE_REMOTE_LOADER_STABLE_V1__ = stableLoader;
  window.__TLE_REMOTE_BOOTSTRAP_V1__ = bootstrap;

  const service = createUpdateManagementService({
    hostWindow: window,
    getCoreVersion: () => '0.3.396',
  });
  let state = service.getStatus();
  assert.equal(state.channel, 'stable');
  assert.equal(state.autoUpdateSupported, true);
  assert.equal(state.autoUpdateEnabled, true);
  assert.equal(state.canCheckCore, true);
  assert.equal(state.canInstallCore, true);
  assert.equal(state.canCheckLoader, true);
  assert.equal(state.canInstallLoader, true);
  assert.equal(state.canRollback, true);
  assert.equal(state.canAdoptCurrent, false);
  assert.match(state.bootstrapLabel, /Bootstrap v1\.0\.6/);
  assert.match(state.bootstrapLabel, /固定/);

  const auto = await service.setAutoUpdateEnabled(false);
  assert.equal(auto.ok, true);
  assert.equal(autoUpdateEnabled, false);
  assert.equal(service.getStatus().autoUpdateEnabled, false);

  assert.equal((await service.checkCoreUpdate()).ok, true);
  assert.equal((await service.installCoreUpdate()).ok, true);

  info.availableVersion = '0.3.396';
  info.updateAvailable = false;
  state = service.getStatus();
  assert.equal(state.canAdoptCurrent, true);
  assert.equal((await service.adoptCurrent()).ok, true);
  assert.equal(adoptionAuthorized, true);

  assert.equal((await service.checkLoaderUpdate()).ok, true);
  assert.equal((await service.installLoaderUpdate()).ok, true);
  assert.equal((await service.rollback()).ok, true);
  assert.deepEqual(calls, [
    'auto-update:false',
    'check-core',
    'install-core',
    'adopt',
    'check-loader',
    'install-loader',
    'rollback',
  ]);
  assert.equal(bootstrapInfo.bootstrapVersion, '1.0.6', 'Bootstrap 1.0.6 remains a fixed contract');
  service.destroy();
  assert.equal(calls.includes('bootstrap-destroy'), false, 'update management never destroys or replaces Bootstrap');
  dom.window.close();
});

test('Core wires Loader update management into Engine Hub and cleans it up on Core destroy', async () => {
  const dom = makeDom();
  const { window } = dom;
  let loaderDestroyCalls = 0;
  window.__TLE_REMOTE_LOADER_TEST_V1__ = {
    version: '0.3.9',
    channel: 'test',
    diagnostics: {
      version: '0.3.9',
      channel: 'test',
      destroyed: false,
      busy: false,
      activeVersion: '0.3.396',
      autoRestoreAuthorized: true,
      cache: { lkg: true, previous: false },
      lastStatus: { message: 'Test Loader ready', kind: 'info' },
    },
    async checkRemote() { return null; },
    async loadRemote() { return false; },
    async rollback() { return false; },
    setAutoRestore() {},
    destroy() { loaderDestroyCalls += 1; },
  };
  const core = createTLECoreRuntime({
    hostWindow: window,
    hostDocument: window.document,
    version: '0.3.396',
  });
  assert.equal(core.updateManagement.getStatus().channel, 'test');
  assert.ok(core.enginePanel.element.querySelector('[data-tle-update-section]'));
  core.enginePanel.refresh();
  assert.match(core.enginePanel.element.querySelector('[data-tle-update-status]').textContent, /Test Loader v0\.3\.9/);
  assert.equal((await core.pauseCore()), true);
  assert.equal(core.getCoreState().state, 'paused');
  assert.equal((await core.resumeCore()), true);
  assert.equal(core.getCoreState().state, 'running');
  await core.destroy();
  window.dispatchEvent(new window.Event('tle-loader-state-change'));
  assert.equal(loaderDestroyCalls, 0, 'Core must not destroy the independently owned Loader');
  dom.window.close();
});


test('history fetch is on demand and follows the active Test channel', async () => {
  const dom = makeDom();
  const win = dom.window;
  win.__TLE_REMOTE_LOADER_TEST_V1__ = {
    channel: 'test', diagnostics: {}, checkRemote() {}, destroy() {},
  };
  const requests = [];
  const service = createUpdateManagementService({
    hostWindow: win,
    fetcher: async url => {
      requests.push(url);
      return { ok: true, json: async () => ({ schema_version: 1, channel: 'test', releases: [
        { id: 'core@0.3.438', title: 'TLE', version: '0.3.438', published_at: '2026-12-10T06:15:29Z', items: ['测试更新说明。'] },
      ] }) };
    },
  });
  service.getStatus();
  assert.equal(requests.length, 0);
  assert.equal((await service.getUpdateHistory())[0].version, '0.3.438');
  assert.equal(requests.length, 1);
  assert.match(requests[0], /test-update-history\.json$/);
  service.destroy();
  assert.deepEqual(await service.getUpdateHistory(), []);
  dom.window.close();
});
