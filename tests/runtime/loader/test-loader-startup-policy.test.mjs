import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = name => readFileSync(new URL('../../../loader/' + name, import.meta.url), 'utf8');
const source = read('TLE-Remote-Loader-Test-0.3.12.js');
const installer = JSON.parse(read('TLE-Remote-Loader-Test-0.3.12.json'));

test('candidate installer matches exact source; startup policy is separately versioned', () => {
  assert.equal(installer.content, source);
  assert.equal(installer.enabled, false);
  assert.match(source, /const LOADER_VERSION = '0\.3\.12'/);
  new vm.Script(source);
  assert.match(read('TLE-Remote-Loader-Test-0.3.11.js'), /const LOADER_VERSION = '0\.3\.11'/);
});

function harness({ authorized = true, stopped = false, conflict = false, recent = false, revoked = false } = {}) {
  const calls = [];
  const sandbox = {
    startupPromise: null, quietStartup: false, closed: false, startupConflict: conflict,
    scriptInjectionAvailable: true, previousLoaderStop: Promise.resolve(),
    setBusy() {}, refreshButtons() {}, setStatus() {},
    testClassicScriptCapability() {}, async autoRestore() {},
    isAutoRestoreEnabled: () => authorized,
    isManualStopEnabled: () => stopped,
    getStorage: () => ({ getItem: () => revoked ? 'false' : null }),
    AUTO_RESTORE_KEY: 'auth', getActiveInstance: () => ({}),
    recentStartupCheck: () => recent,
    async checkRemote(options) { calls.push({ ...options, quiet: sandbox.quietStartup }); },
    diagnosticState: {}, console,
  };
  const start = source.indexOf('  function startup() {');
  const end = source.indexOf('  async function stopRuntime()', start);
  vm.runInNewContext(source.slice(start, end) + '\nglobalThis.startup = startup;', sandbox);
  return { calls, sandbox };
}
test('authorized startup is quiet and single-flight; first install still asks', async () => {
  const h = harness();
  const first = h.sandbox.startup();
  assert.equal(h.sandbox.startup(), first);
  await first;
  assert.deepEqual(h.calls, [{ promptUpdate: false, automatic: true, quiet: true }]);
  assert.equal(h.sandbox.quietStartup, false);
  const newUser = harness({ authorized: false });
  await newUser.sandbox.startup();
  assert.deepEqual(newUser.calls, [{ promptUpdate: true, quiet: false }]);
});
test('manual stop, revoked permission, existing-instance conflict and throttle skip startup requests', async () => {
  for (const options of [{ stopped: true }, { authorized: false, revoked: true }, { conflict: true }, { recent: true }]) {
    const h = harness(options);
    await h.sandbox.startup();
    assert.deepEqual(h.calls, []);
  }
});


function remoteHarness({ same = false, authorized = true, badSource = false, missingBackup = false, installed = true } = {}) {
  const calls = [];
  const oldVersion = '0.3.438';
  const nextVersion = same ? oldVersion : '0.3.439';
  const release = { version: nextVersion, sha256: 'a'.repeat(64), size_bytes: 10, source_url: 'source' };
  let active = { version: oldVersion, state: { destroyed: false } };
  const lkg = missingBackup ? null : { version: oldVersion, sha256: same ? release.sha256 : 'b'.repeat(64), size_bytes: 10 };
  const storage = new Map();
  const sandbox = {
    busy: false, loadPromise: null, closed: false, candidate: null, startupConflict: false, managedCore: active,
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

test('authorized startup installs only a verified candidate with a matching rollback cache', async () => {
  const h = remoteHarness();
  await h.sandbox.checkRemote({ promptUpdate: false, automatic: true });
  assert.deepEqual(h.calls, ['manifest', 'source', { version: '0.3.439', confirmed: true }]);
  assert.equal(h.sandbox.recentStartupCheck(h.active), true);
  for (const options of [{ authorized: false }, { badSource: true }, { missingBackup: true }]) {
    const blocked = remoteHarness(options);
    await blocked.sandbox.checkRemote({ promptUpdate: false, automatic: true });
    assert.deepEqual(blocked.calls, ['manifest', 'source']);
    assert.equal(blocked.active.version, '0.3.438');
    assert.equal(blocked.sandbox.recentStartupCheck(blocked.active), false);
  }
  const failed = remoteHarness({ installed: false });
  await failed.sandbox.checkRemote({ promptUpdate: false, automatic: true });
  assert.equal(failed.active.version, '0.3.438');
  assert.equal(failed.sandbox.recentStartupCheck(failed.active), false);
});

test('quiet status still records errors, but only confirmed success notifies', () => {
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
