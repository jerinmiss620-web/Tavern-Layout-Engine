import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createUpdateManagementService } from '../runtime/core/update-management.js';
import { isNonMainBranch } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const test = JSON.parse(read('channels/test.json'));
const version = test.latest_version;
const sourcePath = existsSync('development/organizer/TLE.js') ? 'development/organizer/TLE.js' : test.release.source_path;
const tle = read(sourcePath);
const loader = read('tests/fixtures/legacy/test-loader-v0.3.0.js');
new vm.Script(tle);
new vm.Script(loader);
assert.equal(test.channel, 'test');
assert.match(loader, /const CHANNEL = 'test'/);
assert.match(loader, /main\/channels\/test\.json/);
assert.match(loader, /checkRemote: \(\) => checkRemote\(\{ promptUpdate: true \}\)/);
assert.match(loader, /loadRemote: \(\) => candidate/);
assert.match(loader, /diagnostics: diagnosticState/);

if (isNonMainBranch()) {
  const updateManagement = read('runtime/core/update-management.js');
  const enginePanel = read('runtime/core/engine-panel.js');
  const diagnostics = read('runtime/core/engine-diagnostics.js');

  assert.doesNotMatch(tle, /parseTestRemoteVersion/,
    'Core API v3 must not retain the legacy Core-owned Test Loader message parser.');
  assert.match(updateManagement, /function getActiveLoader\(\)/);
  assert.match(updateManagement, /testLoader\?\.channel === 'test'/);
  assert.match(updateManagement, /typeof testLoader\.checkRemote === 'function'/);
  assert.match(updateManagement, /normalizeVersion\(testCandidate\?\.version\)/);
  assert.match(updateManagement, /const candidate = await loader\.api\.checkRemote\(\)/);
  assert.match(updateManagement, /await loader\.api\.loadRemote\(\)/);
  assert.match(enginePanel, /options\.updateManagement\?\.getStatus/);
  assert.match(enginePanel, /options\.updateManagement\[method\]\(\)/);
  assert.match(enginePanel, /Test Loader/);
  assert.match(enginePanel, /检查 Core 更新/);

  const legacyLoaderCalls = [];
  const legacyLoader = {
    version: '0.3.0',
    channel: 'test',
    diagnostics: {
      destroyed: false,
      cache: { lkg: true, previous: true },
      lastStatus: { message: '已找到远程版本 v0.3.382，正在下载并校验源码……', kind: 'info' },
    },
    async checkRemote() { legacyLoaderCalls.push('check'); return { version: '0.3.382' }; },
    async loadRemote() { legacyLoaderCalls.push('load'); return true; },
    destroy() {},
  };
  const hostWindow = {
    __TLE_REMOTE_LOADER_TEST_V1__: legacyLoader,
    __TAVERN_LAYOUT_ENGINE_V02__: { version: '0.3.381' },
  };
  const service = createUpdateManagementService({
    hostWindow,
    getCoreVersion: () => '0.3.381',
    now: () => '2026-12-08T03:45:00.000Z',
  });
  const beforeCheck = service.getStatus();
  assert.equal(beforeCheck.channel, 'test');
  assert.equal(beforeCheck.remoteCoreVersion, null,
    'Legacy diagnostic text must not be mistaken for a verified remote candidate.');
  assert.equal(beforeCheck.canCheckCore, true);
  const checked = await service.checkCoreUpdate();
  assert.equal(checked.ok, true);
  assert.equal(checked.remoteVersion, '0.3.382');
  assert.equal(checked.updateAvailable, true);
  assert.equal(service.getStatus().canInstallCore, true);
  const installed = await service.installCoreUpdate();
  assert.equal(installed.ok, true);
  assert.deepEqual(legacyLoaderCalls, ['check', 'load']);
  service.destroy();

  assert.match(diagnostics, /const FLOAT_BUTTON_ID = 'tle-diagnostic-float'/);
  assert.match(diagnostics, /function syncFloatingButtonPosition\(\)/);
  assert.match(diagnostics, /button\.style\.setProperty\('top'/);
  assert.match(diagnostics, /button\.style\.setProperty\('right'/);
  assert.match(diagnostics, /button\.style\.setProperty\('bottom', 'auto'/);
  assert.match(diagnostics, /button\.style\.setProperty\('left', 'auto'/);
  assert.match(diagnostics, /button\.showPopover/);
  assert.match(diagnostics, /visualViewport/);
  assert.doesNotMatch(diagnostics, /bottom:max\(/,
    'The diagnostic escape hatch must never be anchored to a bottom corner.');
  assert.match(enginePanel, /#tle-diagnostic-float/);
  assert.match(enginePanel, /top: calc\(env\(safe-area-inset-top/);
  assert.match(enginePanel, /right: calc\(env\(safe-area-inset-right/);

  console.log('Core API v3 bridges the legacy Test Loader through its public candidate API and preserves the top-right diagnostic escape hatch.');
} else {
  const remoteVersionHelper = tle.match(/function parseTestRemoteVersion\(message\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(remoteVersionHelper, 'Test Loader remote-version parser must exist.');
  const parseTestRemoteVersion = new Function(remoteVersionHelper + '; return parseTestRemoteVersion;')();
  assert.equal(parseTestRemoteVersion('已找到远程版本 v0.3.382，正在下载并校验源码……'), '0.3.382');
  assert.equal(parseTestRemoteVersion('远程源码校验通过：v0.3.381。当前运行版本已经是最新版本。'), '0.3.381');
  assert.equal(parseTestRemoteVersion('检查失败：HTTP 503 Service Unavailable。'), null);
  assert.equal(parseTestRemoteVersion('Headless Loader v0.3.8 已启动。'), null);
  assert.match(tle, /legacyInfo\?\.lastStatus\?\.message/);
  assert.match(tle, /检查失败/);
  assert.match(tle, /function getLegacyTestLoader\(\)/);
  assert.match(tle, /loader\?\.channel === 'test'/);
  assert.match(tle, /function compareReleaseVersions\(a,b\)/);
  assert.match(tle, /const candidate = await legacy\.checkRemote\(\)/);
  assert.match(tle, /await legacy\.loadRemote\(\)/);
  assert.match(tle, /await stable\.loadRemote\(\)/);
  assert.match(tle, /Test Loader v/);
  assert.match(tle, /检查／安装更新/);
  assert.match(tle, /const hasUpdate = Boolean\(latest &&/);
  assert.match(tle, /function syncDiagnosticButtonPosition\(\)/);
  assert.match(tle, /button\.style\.setProperty\('top'/);
  assert.match(tle, /button\.style\.setProperty\('right'/);
  assert.doesNotMatch(tle, /width: fit-content !important;/);
  console.log('TLE legacy Loader compatibility checks passed: v' + version);
  
}
