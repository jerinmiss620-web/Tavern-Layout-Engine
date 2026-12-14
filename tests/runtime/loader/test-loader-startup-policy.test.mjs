import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = name => readFileSync(new URL('../../../loader/' + name, import.meta.url), 'utf8');
const source = read('TLE-Remote-Loader-Test-0.3.15.js');
const installer = JSON.parse(read('TLE-Remote-Loader-Test-0.3.15.json'));

test('Test Loader 0.3.15 installer is pinned to the exact headless source', () => {
  assert.equal(installer.content, source);
  assert.equal(installer.enabled, false);
  assert.match(source, /const LOADER_VERSION = '0\.3\.15'/);
  assert.match(source, /const AUTO_RESTORE_KEY = 'tle\.loader\.test\.autoRestore\.v2'/);
  assert.match(source, /const MANUAL_STOP_KEY = 'tle\.loader\.test\.manualStop\.v1'/);
  assert.doesNotMatch(source, /getStableChainConflict|blocked-by-stable-chain|startupConflict/);
  new vm.Script(source);
  assert.match(read('TLE-Remote-Loader-Test-0.3.14.js'), /const LOADER_VERSION = '0\.3\.14'/);
});

function startupHarness({ authorized = true, stopped = false, explicitlyDisabled = false } = {}) {
  const remoteCalls = [];
  const status = [];
  const storage = new Map();
  if (explicitlyDisabled) storage.set('tle.loader.test.autoRestore.v2', 'false');
  const sandbox = {
    startupPromise: null,
    quietStartup: false,
    closed: false,
    scriptInjectionAvailable: true,
    previousLoaderStop: Promise.resolve(),
    AUTO_RESTORE_KEY: 'tle.loader.test.autoRestore.v2',
    diagnosticState: {},
    setBusy() {},
    refreshButtons() {},
    setStatus(message, kind = 'info') { status.push({ message, kind }); },
    testClassicScriptCapability() {},
    async autoRestore() {},
    isAutoRestoreEnabled: () => authorized,
    isManualStopEnabled: () => stopped,
    getStorage: () => ({ getItem: key => storage.get(key) ?? null }),
    async checkRemote(options) { remoteCalls.push({ ...options, quiet: sandbox.quietStartup }); },
  };
  const start = source.indexOf('  function startup() {');
  const end = source.indexOf('  async function stopRuntime()', start);
  vm.runInNewContext(source.slice(start, end) + '\nglobalThis.startup = startup;', sandbox);
  return { sandbox, remoteCalls, status };
}

test('authorized startup checks Test on every Loader start without a 120-second throttle', async () => {
  const h = startupHarness();
  const first = h.sandbox.startup();
  assert.equal(h.sandbox.startup(), first, 'startup remains single-flight');
  await first;
  assert.deepEqual(h.remoteCalls, [{ promptUpdate: false, automatic: true, quiet: true }]);
  assert.equal(h.sandbox.quietStartup, false);
});

test('first install requests permission; explicit disable and manual stop remain respected', async () => {
  const firstInstall = startupHarness({ authorized: false });
  await firstInstall.sandbox.startup();
  assert.deepEqual(firstInstall.remoteCalls, [{ promptUpdate: true, quiet: true }]);

  const disabled = startupHarness({ authorized: false, explicitlyDisabled: true });
  await disabled.sandbox.startup();
  assert.deepEqual(disabled.remoteCalls, []);
  assert.match(disabled.status.at(-1).message, /自动恢复已关闭/);

  const stopped = startupHarness({ stopped: true });
  await stopped.sandbox.startup();
  assert.deepEqual(stopped.remoteCalls, []);
});

function permissionHarness({ legacy = null, current = null, manualStop = null, cache = null } = {}) {
  const storage = new Map();
  if (legacy !== null) storage.set('tle.loader.test.autoRestore.v1', legacy);
  if (current !== null) storage.set('tle.loader.test.autoRestore.v2', current);
  if (manualStop !== null) storage.set('tle.loader.test.manualStop.v1', manualStop);
  const diagnosticState = {};
  const sandbox = {
    AUTO_RESTORE_KEY: 'tle.loader.test.autoRestore.v2',
    LEGACY_AUTO_RESTORE_KEY: 'tle.loader.test.autoRestore.v1',
    MANUAL_STOP_KEY: 'tle.loader.test.manualStop.v1',
    diagnosticState,
    getStorage: () => ({
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
    }),
    isAutoRestoreEnabled: () => storage.get('tle.loader.test.autoRestore.v2') === 'true',
    isManualStopEnabled: () => storage.get('tle.loader.test.manualStop.v1') === 'true',
    async readLastKnownGood() { return cache; },
    async readPreviousKnownGood() { return null; },
    setAutoRestoreEnabled(enabled) {
      storage.set('tle.loader.test.autoRestore.v2', enabled ? 'true' : 'false');
      diagnosticState.autoRestoreAuthorized = Boolean(enabled);
      if (enabled) storage.set('tle.loader.test.manualStop.v1', 'false');
    },
  };
  const start = source.indexOf('  async function ensureAutoRestorePermission()');
  const end = source.indexOf('  function testClassicScriptCapability()', start);
  vm.runInNewContext(source.slice(start, end) + '\nglobalThis.ensureAutoRestorePermission = ensureAutoRestorePermission;', sandbox);
  return { sandbox, storage, diagnosticState };
}

test('Stable v1 false no longer revokes Test authorization when a verified cache exists', async () => {
  const h = permissionHarness({ legacy: 'false', cache: { version: '0.3.475', sha256: 'a'.repeat(64) } });
  assert.equal(await h.sandbox.ensureAutoRestorePermission(), true);
  assert.equal(h.storage.get('tle.loader.test.autoRestore.v1'), 'false');
  assert.equal(h.storage.get('tle.loader.test.autoRestore.v2'), 'true');
  assert.equal(h.diagnosticState.autoRestoreMigration.from, 'verified-test-cache');
});

test('explicit Test v2 disable and persistent manual stop override legacy authorization', async () => {
  const disabled = permissionHarness({ legacy: 'true', current: 'false', cache: { version: '0.3.475' } });
  assert.equal(await disabled.sandbox.ensureAutoRestorePermission(), false);
  assert.equal(disabled.storage.get('tle.loader.test.autoRestore.v2'), 'false');

  const stopped = permissionHarness({ legacy: 'true', manualStop: 'true', cache: { version: '0.3.475' } });
  assert.equal(await stopped.sandbox.ensureAutoRestorePermission(), false);
});

function takeoverHarness() {
  const calls = [];
  const host = {};
  const core = {
    version: '0.3.475',
    state: { destroyed: false },
    async destroy() {
      calls.push('core');
      this.state.destroyed = true;
      if (host.__TAVERN_LAYOUT_ENGINE_V02__ === this) delete host.__TAVERN_LAYOUT_ENGINE_V02__;
    },
  };
  const stableLoader = {
    version: '2.0.5',
    diagnostics: { destroyed: false },
    destroy() {
      calls.push('stable-loader');
      this.diagnostics.destroyed = true;
      if (host.__TLE_REMOTE_LOADER_STABLE_V1__ === this) delete host.__TLE_REMOTE_LOADER_STABLE_V1__;
    },
  };
  const bootstrap = {
    version: '1.0.6',
    async destroy() {
      calls.push('bootstrap');
      if (host.__TLE_REMOTE_BOOTSTRAP_V1__ === this) delete host.__TLE_REMOTE_BOOTSTRAP_V1__;
      stableLoader.destroy();
      await core.destroy();
    },
  };
  host.__TAVERN_LAYOUT_ENGINE_V02__ = core;
  host.__TLE_REMOTE_LOADER_STABLE_V1__ = stableLoader;
  host.__TLE_REMOTE_BOOTSTRAP_V1__ = bootstrap;
  const sandbox = {
    HOST_WIN: host,
    BOOTSTRAP_KEY: '__TLE_REMOTE_BOOTSTRAP_V1__',
    STABLE_LOADER_KEY: '__TLE_REMOTE_LOADER_STABLE_V1__',
    managedCore: null,
    diagnosticState: {},
    getActiveInstance: () => host.__TAVERN_LAYOUT_ENGINE_V02__ || null,
    delay: async () => {},
  };
  const start = source.indexOf('  async function takeOverStableChain()');
  const end = source.indexOf('  function setRestoreGuard(', start);
  vm.runInNewContext(source.slice(start, end) + '\nglobalThis.takeOverStableChain = takeOverStableChain;', sandbox);
  return { sandbox, host, core, calls };
}

test('Test takes over Bootstrap 1.0.6 and Stable Loader 2.0.5 instead of blocking on their global registrations', async () => {
  const h = takeoverHarness();
  const stopped = await h.sandbox.takeOverStableChain();
  assert.deepEqual(h.calls, ['bootstrap', 'stable-loader', 'core']);
  assert.equal(h.host.__TLE_REMOTE_BOOTSTRAP_V1__, undefined);
  assert.equal(h.host.__TLE_REMOTE_LOADER_STABLE_V1__, undefined);
  assert.equal(h.host.__TAVERN_LAYOUT_ENGINE_V02__, undefined);
  assert.equal(h.core.state.destroyed, true);
  assert.equal(stopped.includes('Permanent Bootstrap 1.0.6'), true);
  assert.equal(stopped.includes('TLE Core v0.3.475'), true);
  assert.equal(h.sandbox.diagnosticState.restoreGuard.mode, 'test-takeover-complete');
});

function remoteHarness({ same = false, authorized = true, badSource = false, missingBackup = false, mismatchedBackup = false, installed = true } = {}) {
  const calls = [];
  const oldVersion = '0.3.438';
  const nextVersion = same ? oldVersion : '0.3.439';
  const release = { version: nextVersion, sha256: 'a'.repeat(64), size_bytes: 10, source_url: 'source' };
  let active = { version: oldVersion, state: { destroyed: false } };
  const lkg = missingBackup ? null : {
    version: mismatchedBackup ? '0.3.437' : oldVersion,
    sha256: same ? release.sha256 : 'b'.repeat(64),
    size_bytes: 10,
  };
  const storage = new Map();
  const sandbox = {
    busy: false, loadPromise: null, closed: false, candidate: null, managedCore: active,
    diagnosticState: {},
    MANIFEST_URL: 'manifest', STARTUP_CHECK_KEY: 'lastCheck', STARTUP_CHECK_INTERVAL: 120000,
    getStorage: () => ({ getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) }),
    getActiveInstance: () => active,
    isHealthy: (core, version) => core?.version === version,
    isAutoRestoreEnabled: () => authorized,
    isManualStopEnabled: () => false,
    setBusy: value => { sandbox.busy = value; },
    setStatus: (message, kind = 'info') => { sandbox.diagnosticState.lastStatus = { message, kind }; },
    refreshButtons() {},
    async fetchText(url) { calls.push(url.startsWith('manifest') ? 'manifest' : 'source'); return url.startsWith('manifest') ? JSON.stringify({ release }) : 'source'; },
    validateManifest: manifest => manifest.release,
    async verifySource() { if (badSource) throw new Error('invalid source'); },
    async readLastKnownGood() { return lkg; },
    async saveLastKnownGood() {},
    async savePreviousKnownGood() {},
    async loadRecord(record, label, options) {
      calls.push({ version: record.version, confirmed: options.confirmed });
      if (installed) {
        active = { version: record.version, state: { destroyed: false } };
        sandbox.setStatus('healthy', 'success');
      }
      return installed;
    },
    console: { error() {}, warn() {} },
  };
  const start = source.indexOf('  function recentStartupCheck(');
  const end = source.indexOf('  function loadRecord(', start);
  vm.runInNewContext(source.slice(start, end) + '\nglobalThis.checkRemote = checkRemote; globalThis.recentStartupCheck = recentStartupCheck;', sandbox);
  return { sandbox, calls, get active() { return active; } };
}

test('authorized startup avoids unchanged source downloads and records a bounded successful check', async () => {
  const h = remoteHarness({ same: true });
  await h.sandbox.checkRemote({ promptUpdate: false, automatic: true });
  assert.deepEqual(h.calls, ['manifest']);
  assert.equal(h.sandbox.recentStartupCheck(h.active), true);
});

test('Test automatic updates are not blocked by a missing or mismatched rollback cache', async () => {
  for (const options of [{ missingBackup: true }, { mismatchedBackup: true }]) {
    const h = remoteHarness(options);
    await h.sandbox.checkRemote({ promptUpdate: false, automatic: true });
    assert.deepEqual(h.calls, ['manifest', 'source', { version: '0.3.439', confirmed: true }]);
    assert.equal(h.active.version, '0.3.439');
  }
  const unauthorized = remoteHarness({ authorized: false });
  await unauthorized.sandbox.checkRemote({ promptUpdate: false, automatic: true });
  assert.deepEqual(unauthorized.calls, ['manifest', 'source']);
  assert.equal(unauthorized.active.version, '0.3.438');

  const invalid = remoteHarness({ badSource: true });
  await invalid.sandbox.checkRemote({ promptUpdate: false, automatic: true });
  assert.deepEqual(invalid.calls, ['manifest', 'source']);
  assert.equal(invalid.active.version, '0.3.438');

  const failed = remoteHarness({ installed: false });
  await failed.sandbox.checkRemote({ promptUpdate: false, automatic: true });
  assert.equal(failed.active.version, '0.3.438');
  assert.equal(failed.sandbox.recentStartupCheck(failed.active), false);
});

test('quiet status records errors, while only confirmed success notifies', () => {
  const notifications = [];
  const sandbox = {
    quietStartup: true, closed: false, diagnosticState: {},
    HOST_WIN: {
      console: { info() {}, warn() {}, error() {} },
      toastr: { success: message => notifications.push(message), error: message => notifications.push(message) },
    },
  };
  const start = source.indexOf('  function setStatus(');
  const end = source.indexOf('  function setMeta(', start);
  vm.runInNewContext(source.slice(start, end) + '\nglobalThis.setStatus = setStatus;', sandbox);
  sandbox.setStatus('restored', 'success');
  sandbox.setStatus('failed', 'error');
  assert.deepEqual(notifications, []);
  assert.equal(sandbox.diagnosticState.lastStatus.kind, 'error');
  sandbox.setStatus('installed', 'success', true);
  assert.deepEqual(notifications, ['installed']);
});
