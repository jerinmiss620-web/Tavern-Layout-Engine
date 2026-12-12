import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { usesRuntimeV3 } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const isV3 = usesRuntimeV3();
const corePath = isV3 ? 'development/core/TLE-v3.js' : 'development/organizer/TLE.js';
const core = read(corePath);
const testManifest = JSON.parse(read('channels/test.json'));
const stableManifest = JSON.parse(read('channels/stable.json'));
const stableCore = read(stableManifest.release.source_path);

const developmentVersion = isV3
  ? core.match(/var version = "(\d+\.\d+\.\d+)";/)?.[1]
  : core.match(/Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/)?.[1];

assert.match(developmentVersion, /^\d+\.\d+\.\d+$/);
assert.equal(testManifest.latest_version, testManifest.release.version);
assert.equal(stableManifest.latest_version, stableManifest.release.version);

function compareVersions(left, right) {
  const a = left.split('.').map(Number);
  const b = right.split('.').map(Number);
  for (let index = 0; index < 3; index++) {
    if (a[index] !== b[index]) return a[index] > b[index] ? 1 : -1;
  }
  return 0;
}

if (isV3) {
  const runtimeManifest = JSON.parse(read('runtime/packages.json'));
  const runtimeCoreVersion = runtimeManifest.packages.find(item => item.id === 'core')?.version;
  assert.equal(developmentVersion, runtimeCoreVersion,
    'Development Core v3 must match the current Runtime package manifest version.');
  assert.ok(compareVersions(developmentVersion, testManifest.release.version) >= 0,
    'A rebuild candidate must not be older than the immutable pinned Test Core.');
} else {
  assert.equal(developmentVersion, testManifest.release.version,
    'Development Core must match the pinned Test Core candidate.');
}
if (developmentVersion === stableManifest.release.version) {
  assert.equal(stableCore, core, 'A promoted Stable candidate must match Development Core byte-for-byte, including on its release branch.');
  const stableBytes = Buffer.byteLength(stableCore, 'utf8');
  const stableSha256 = createHash('sha256').update(stableCore, 'utf8').digest('hex');
  assert.equal(stableManifest.release.size_bytes, stableBytes,
    'Stable release metadata must match the exact immutable Core byte length.');
  assert.equal(stableManifest.release.sha256, stableSha256,
    'Stable release metadata must match the exact immutable Core SHA-256.');
  if (developmentVersion === testManifest.release.version) {
    assert.equal(stableManifest.release.sha256, testManifest.release.sha256,
      'Same-version promotion must preserve the verified Test Core hash.');
    assert.equal(stableManifest.release.size_bytes, testManifest.release.size_bytes);
  } else {
    assert.ok(compareVersions(developmentVersion, testManifest.release.version) > 0,
      'A Stable-only hotfix must be strictly newer than the immutable Test Core.');
  }
} else {
  assert.ok(compareVersions(developmentVersion, testManifest.release.version) >= 0,
    'A Test-only candidate must not be older than the immutable pinned Test artifact.');
  assert.notEqual(stableCore, core,
    'A Test-only candidate must not overwrite the immutable Stable artifact.');
}
assert.ok(stableCore.includes('var version = "' + stableManifest.release.version + '"'));

if (isV3) {
  const enginePanel = read('runtime/core/engine-panel.js');
  const diagnostics = read('runtime/core/engine-diagnostics.js');
  const hostDiagnostics = read('runtime/core/host-diagnostics.js');
  const mobileDebugger = read('runtime/core/mobile-debugger.js');
  const updateManagement = read('runtime/core/update-management.js');
  assert.doesNotMatch(core, /Host Diagnostics 2\.0/);
  assert.ok(core.includes('"session.mask"') && core.includes('"gallery.home"'),
    'The Core API v3 bundle must declare the migrated session and Gallery Home packages.');
  assert.match(enginePanel, /function renderModules\(\)/);
  assert.match(enginePanel, /typeof options\.getModuleStatus === 'function'/);
  assert.match(enginePanel, /item\.name \|\| item\.id \|\| 'unknown'/,
    'Module health renders the localized package name while retaining the internal ID separately.');
  assert.match(enginePanel, /item\.version \|\| '—'/,
    'Module health renders the version in its own column without combining it with the name.');
  for (const heading of ['名称', '版本号', '状态']) {
    assert.ok(enginePanel.includes("'" + heading + "'"), 'Module health table includes the ' + heading + ' column.');
  }
  assert.match(enginePanel, /data-tle-module-health-header/);
  assert.match(enginePanel, /moduleHealthSummary\.textContent = list\.length \?/);
  assert.match(diagnostics, /function createEngineDiagnosticsService/);

  assert.match(diagnostics, /collectHostDiagnosticsSnapshot/);
  for (const feature of ['safeAreaInsets', 'ancestorChains', 'occlusion', 'visualCandidates', 'slashCommands', 'moduleRuntime']) {
    assert.ok(hostDiagnostics.includes(feature), 'full host diagnostics retain the ' + feature + ' section');
  }

  assert.match(enginePanel, /createMobileDebugger/);
  assert.match(enginePanel, /mobileDebugger\.open\(\)/);
  assert.match(enginePanel, /mobileDebugger\.destroy\(\)/);
  assert.match(mobileDebugger, /hostWindow\.Function/);
  for (const feature of ['TLE Debugger', 'data-debug-code', 'data-debug-action="run"', 'data-debug-action="reasoning"', 'data-debug-action="station"', 'inspect(selector', 'styles(selector', 'ancestors(selector)']) {
    assert.ok(mobileDebugger.includes(feature), 'mobile debugger retains Stable 0.3.369 feature: ' + feature);
  }
  assert.match(diagnostics, /function getStatus\(\)/);
  assert.match(diagnostics, /function collectReport\(\)/);
  assert.match(diagnostics, /safeModuleSnapshot/);
  assert.match(diagnostics, /safeErrorMessage/);
  assert.match(diagnostics, /ERROR_LIMIT/);
  assert.match(updateManagement, /function createUpdateManagementService/);
  assert.match(updateManagement, /function getActiveLoader\(\)/);
  assert.match(updateManagement, /function getStatus\(\)/);
  assert.match(updateManagement, /testLoader\?\.channel === 'test'/);
  console.log('Core API v3 module status, Engine Diagnostics and update-management boundaries passed.');
} else {
  const testManifestRoute = core.match(/const moduleManifestUrl = moduleChannel === 'test'\s*\?\s*ROOT \+ '([^']+)'/);
  assert.ok(testManifestRoute, 'Test Core must declare its Test module manifest route.');
  assert.equal(testManifestRoute[1], 'main/modules/test.json',
    'Test Core must not pin the Test module manifest to a historical Commit.');
  assert.doesNotMatch(core, /moduleChannel !== 'test' \|\| root\.dataset\.loading/);
  assert.match(core, /void refreshModuleHealth\(\);\s*updateGalleryHomeVersionLabel\(\)/);
  assert.match(core, /data-tle-module-health/);
  assert.match(core, /模块内部版本/);
  assert.match(core, /v\$\{moduleVersion\}/);
  assert.match(core, /data-tle-action="refresh-module-health"/);
  
  const updateStart = core.indexOf('data-tle-update-details');
  const healthStart = core.indexOf('<div class="tle-module-health" data-tle-module-health>', updateStart);
  const diagnosticsStart = core.indexOf('data-tle-engine-diagnostics');
  assert.ok(updateStart >= 0 && healthStart > updateStart && healthStart < diagnosticsStart,
    'Internal module versions must be nested under Version & Update, before Engine Diagnostics.');
  const healthBlock = core.slice(healthStart, diagnosticsStart);
  assert.match(healthBlock, /aria-expanded="false"/);
  assert.match(healthBlock, /style="display:none;"/);
  assert.match(healthBlock, /data-tle-module-health-summary/);
  assert.doesNotMatch(healthBlock, /Module Kernel|Test Loader/,
    'The internal list should contain feature modules, not loader/kernel implementation rows.');
  assert.match(core, /tle-module-health-row[\s\S]*?font-size: 12px;/);
  
  const diagnosticsBlock = core.slice(diagnosticsStart, core.indexOf('<footer class="tle-muted tle-author-credit"', diagnosticsStart));
  assert.match(diagnosticsBlock, /aria-expanded="false"/);
  assert.match(diagnosticsBlock, /data-tle-setting="diagnostic-mode"/);
  assert.match(diagnosticsBlock, /data-tle-action="copy-diagnostic"/);
  assert.match(diagnosticsBlock, /data-tle-action="open-debugger"/);
  assert.match(diagnosticsBlock, /data-tle-action="clear-diagnostic-errors"/);
  assert.match(diagnosticsBlock, /宿主环境/);
  assert.doesNotMatch(diagnosticsBlock, /data-tle-module-health/,
    'Module versions must not appear inside Engine Diagnostics.');
  
  const chatStart = core.indexOf('data-tle-chat-feature-settings');
  const navStyleStart = core.indexOf('<strong>导航栏样式</strong>', chatStart);
  assert.ok(chatStart >= 0 && navStyleStart > chatStart);
  const chatBlock = core.slice(chatStart, navStyleStart);
  assert.match(chatBlock, /aria-expanded="true"/);
  assert.match(chatBlock, /fa-circle-chevron-up/);
  assert.match(chatBlock, /style="display:block;"/);
  assert.match(chatBlock, /data-tle-setting="chat-tools-enabled"/);
  assert.match(chatBlock, /data-tle-setting="mask-hero-enabled"/);
  
  const homeMarkupStart = core.indexOf('const HOME_FEATURE_SECTION_MARKUP');
  const homeEnsureStart = core.indexOf('function ensureHomeFeatureSection(panel)');
  const homeEnsureEnd = core.indexOf('function ensureCompatibilitySection(panel)', homeEnsureStart);
  assert.ok(homeMarkupStart >= 0 && homeEnsureStart > homeMarkupStart && homeEnsureEnd > homeEnsureStart);
  const homeMarkup = core.slice(homeMarkupStart, homeEnsureStart);
  const homeEnsure = core.slice(homeEnsureStart, homeEnsureEnd);
  assert.doesNotMatch(homeMarkup, /data-tle-gallery-version/,
    'Record Preview must not duplicate its version beside the setting label.');
  assert.match(homeEnsure, /querySelectorAll\('\[data-tle-gallery-version\]'\)\.forEach\(node => node\.remove\(\)\)/,
    'An already-open legacy panel must remove its old Gallery version badge.');
  
  assert.match(core, /moduleChannel === 'test' \?/);
  assert.match(core, /moduleRuntime: moduleChannel === 'test' \?/);
  assert.match(core, /testLoader: diagnosticSafe\(\(\) => \{/,
    'Engine Diagnostics must expose a safe Test Loader status snapshot for host update failures');
  for (const field of ['scriptInjectionAvailable', 'lastLoadMethod', 'remoteScriptError', 'lastStatus', 'lkg', 'previous']) {
    assert.ok(core.includes(field), 'Test Loader diagnostics must include ' + field);
  }
  assert.match(core, /function collectModuleRuntimeSnapshot\(\)/);
  assert.ok(core.includes("const avatarApi = diagnosticSafe(() => moduleKernel.getAPI('avatar.hd') || null, null);"));
  assert.ok(core.includes('version: avatar?.version || avatarApi?.version || null,'));
  assert.match(core, /moduleLoaderReady\s*=\s*(?:performanceSampler\.measure\('core\.module-loader\.startup',\s*\(\)\s*=>\s*moduleLoader\.start\(\)\)|moduleLoader\.start\(\))\s*\.then\(/);
  assert.match(core, /refreshModuleHealth\(\);\s*queueChatShortcutRefresh\(\);\s*return true;/);
  assert.match(core, /snapshot\.servicesSmoke\.status === 'PASS'/);
  assert.match(core, /sessionPageRegistry\.core\.mountUI\(panel/);
  assert.match(core, /sessionPageRegistry\.service/);
  assert.match(core, /subscribeLifecycle\(handler\)/);
  assert.match(core, /emitChatContextLifecycle\('chat-root-changed'\)/);
  assert.doesNotMatch(core, /hiddenFloorGuard|CHAT_ACTIONS/);
  
  const start = core.indexOf('  async function refreshModuleHealth()');
  const end = core.indexOf('\n  function collectDiagnosticReport()', start + 1);
  assert.ok(start >= 0 && end > start, 'read-only module health refresh function must exist');
  const refreshFunction = core.slice(start, end);
  assert.match(refreshFunction, /await moduleLoader\.list\(\)/);
  assert.ok(refreshFunction.includes("const isBuiltInAvatar = item.id === 'avatar.hd' && moduleVersion === '0.0.0';"));
  assert.ok(refreshFunction.includes("`桃mini ${snapshot.avatar?.version || '版本未知'} · ${status}`"));
  assert.ok(refreshFunction.includes("isBuiltInAvatar ? '高清头像引擎 · 内置版'"));
  assert.ok(refreshFunction.includes('item.availableVersion && item.availableVersion !== moduleVersion'));
  assert.match(refreshFunction, /collectModuleRuntimeSnapshot\(\)/);
  assert.doesNotMatch(refreshFunction, /moduleLoader\.(start|stop|enable|disable|uninstall|update|updateAll)\s*\(/);
  assert.doesNotMatch(refreshFunction, /moduleKernel\.(start|stop|register|unregister|replace|destroy)\s*\(/);
  assert.doesNotMatch(refreshFunction, /localStorage|setItem\(|removeItem\(/);
  
  console.log('TLE module versions, Engine Diagnostics fold, default-open Chat Interface Features and read-only module status layout passed.');
  
}