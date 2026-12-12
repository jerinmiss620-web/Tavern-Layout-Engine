import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../../../loader/candidates/v0.3.10/TLE-Remote-Loader.js', import.meta.url), 'utf8');

function exposeFunction(source, startMarker, endMarker, sandbox, expose) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, 'Could not isolate source function: ' + startMarker);
  vm.runInNewContext(source.slice(start, end) + '\n' + expose, sandbox);
}

function statusHarness() {
  const notices = { success: [], warning: [], error: [] };
  const sandbox = {
    closed: false,
    quietAutomaticCheck: true,
    diagnosticState: {},
    notifyHostState() {},
    HOST_WIN: {
      console: { info() {}, warn() {}, error() {} },
      toastr: {
        success(message) { notices.success.push(message); },
        warning(message) { notices.warning.push(message); },
        error(message) { notices.error.push(message); },
      },
    },
  };
  exposeFunction(source, '  function setStatus(', '  function setMeta(', sandbox, 'globalThis.setStatus = setStatus;');
  return { sandbox, notices };
}

test('Stable candidate remains pinned to its own Stable channel and is not published', () => {
  assert.ok(source.includes("const LOADER_VERSION = '0.3.10';"));
  assert.ok(source.includes("const CHANNEL = 'stable';"));
  assert.ok(source.includes("https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/main/latest.json"));
  assert.ok(source.includes("__TLE_REMOTE_LOADER_STABLE_V1__"));
  assert.ok(!source.includes("integration/phase-3.6.3-scroll-bottom-20261130/channels/test.json"));
  assert.ok(source.includes("const STARTUP_CHECK_INTERVAL = 120000;"));
  assert.ok(source.includes("const STARTUP_CHECK_KEY = 'tle.loader.stable.startupCheck.v1';"));
  assert.ok(source.includes("if (options.automatic === true && !cacheWarning) rememberStartupCheck(record.version);"));
  assert.ok(source.includes("setStatus('更新成功：实际运行 TLE v' + getActiveInstance().version + '；Last Known Good 已持久保存并读回校验，刷新将恢复此版本。', 'success', true);"));
});

test('quiet automatic status retains diagnostics but suppresses routine toasts', () => {
  const h = statusHarness();
  h.sandbox.setStatus('No update is available.', 'success');
  h.sandbox.setStatus('Temporary network failure.', 'error');
  assert.equal(h.sandbox.diagnosticState.lastStatus.kind, 'error');
  assert.deepEqual(h.notices, { success: [], warning: [], error: [] });
  h.sandbox.setStatus('Update installed successfully.', 'success', true);
  assert.deepEqual(h.notices.success, ['Update installed successfully.']);
  assert.equal(h.notices.error.length, 0);
});

test('persistent throttle only skips a recent check for the same healthy Core version', () => {
  const now = Date.now();
  const values = new Map([['tle.loader.stable.startupCheck.v1', JSON.stringify({ version: '0.3.369', at: now - 60000 })]]);
  const sandbox = {
    STARTUP_CHECK_KEY: 'tle.loader.stable.startupCheck.v1',
    STARTUP_CHECK_INTERVAL: 120000,
    getStorage: () => ({
      getItem(key) { return values.get(key) ?? null; },
      setItem(key, value) { values.set(key, value); },
    }),
    isHealthy: (active, version) => Boolean(active && active.version === version && active.state?.destroyed === false),
  };
  exposeFunction(source, '  function startupCheckRemaining(', '  function rememberStartupCheck(', sandbox,
    'globalThis.startupCheckRemaining = startupCheckRemaining;');
  exposeFunction(source, '  function rememberStartupCheck(', '  function serializeRecord(', sandbox,
    'globalThis.rememberStartupCheck = rememberStartupCheck;');
  const active = { version: '0.3.369', state: { destroyed: false } };
  const remaining = sandbox.startupCheckRemaining(active);
  assert.ok(remaining > 0 && remaining <= 60000);
  assert.equal(sandbox.startupCheckRemaining({ ...active, version: '0.3.370' }), 0);
  assert.equal(sandbox.startupCheckRemaining({ ...active, state: { destroyed: true } }), 0);
  values.set('tle.loader.stable.startupCheck.v1', JSON.stringify({ version: '0.3.369', at: now - 180000 }));
  assert.equal(sandbox.startupCheckRemaining(active), 0);
  sandbox.rememberStartupCheck('0.3.370');
  assert.equal(JSON.parse(values.get('tle.loader.stable.startupCheck.v1')).version, '0.3.370');
});

test('automatic refresh is quiet, honours the persisted throttle and only notifies after confirmed installation', async () => {
  const h = statusHarness();
  const calls = [];
  const scheduled = [];
  let remaining = 45000;
  let updateAvailable = false;
  Object.assign(h.sandbox, {
    closed: false,
    busy: false,
    candidate: null,
    CHECK_INTERVAL: 21600000,
    RETRY_INTERVAL: 60000,
    startupCheckRemaining: () => remaining,
    getActiveInstance: () => ({ version: '0.3.369', state: { destroyed: false } }),
    scheduleCheck(ms) { scheduled.push(ms); },
    async checkRemote(options) {
      calls.push({ options, quiet: h.sandbox.quietAutomaticCheck });
      h.sandbox.setStatus('Routine check completed.', 'success');
      h.sandbox.candidate = { version: updateAvailable ? '0.3.370' : '0.3.369' };
    },
    async maybeAutoInstallUpdate() {
      if (updateAvailable) h.sandbox.setStatus('Update installed successfully.', 'success', true);
    },
  });
  exposeFunction(source, '  async function refreshAutomatic()', '  function scheduleCheck(', h.sandbox,
    'globalThis.refreshAutomatic = refreshAutomatic;');

  await h.sandbox.refreshAutomatic();
  assert.deepEqual(calls, []);
  assert.deepEqual(scheduled, [45000]);
  assert.equal(h.sandbox.quietAutomaticCheck, true, 'nested startup caller retains its quiet state');

  remaining = 0;
  await h.sandbox.refreshAutomatic();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.promptUpdate, false);
  assert.equal(calls[0].options.automatic, true);
  assert.equal(calls[0].quiet, true);
  assert.deepEqual(h.notices.success, []);
  assert.equal(scheduled.at(-1), 21600000);

  updateAvailable = true;
  await h.sandbox.refreshAutomatic();
  assert.equal(calls.length, 2);
  assert.deepEqual(h.notices.success, ['Update installed successfully.']);
  assert.equal(scheduled.at(-1), 21600000);
  assert.equal(h.sandbox.quietAutomaticCheck, true);
});
