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
