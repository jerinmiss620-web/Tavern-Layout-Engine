import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isNonMainBranch, normalizeCoreSource } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const core = read('development/organizer/TLE.js');
const testManifest = JSON.parse(read('channels/test.json'));
const stableManifest = JSON.parse(read('latest.json'));
const stableCore = read(stableManifest.release.source_path);

const developmentVersion = core.match(/Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/)?.[1];

assert.match(developmentVersion, /^\d+\.\d+\.\d+$/);
assert.equal(testManifest.latest_version, testManifest.release.version);
assert.equal(stableManifest.latest_version, stableManifest.release.version);
assert.equal(developmentVersion, stableManifest.release.version);
assert.ok(stableCore.includes('Host Diagnostics 2.0 · v' + stableManifest.release.version));
if (isNonMainBranch()) {
  assert.equal(normalizeCoreSource(core, stableCore), normalizeCoreSource(stableCore),
    'The performance diagnostic candidate must preserve Stable behavior outside its isolated diagnostic regions.');
  const testCore = read(testManifest.release.source_path);
  let expectedTestCore = core;
  const currentVersion = developmentVersion;
  const nextVersion = testManifest.release.version;
  const replaceVersion = (source, before, after, label) => {
    assert.equal(source.split(before).length - 1, 1, label + ': expected one version anchor');
    return source.replace(before, after);
  };
  expectedTestCore = replaceVersion(expectedTestCore,
    'Host Diagnostics 2.0 · v' + currentVersion,
    'Host Diagnostics 2.0 · v' + nextVersion, 'Core header');
  expectedTestCore = replaceVersion(expectedTestCore,
    'data-tle-update-summary>v' + currentVersion + ' ·',
    'data-tle-update-summary>v' + nextVersion + ' ·', 'Update summary');
  expectedTestCore = replaceVersion(expectedTestCore,
    'data-tle-runtime-version>v' + currentVersion + '</strong>',
    'data-tle-runtime-version>v' + nextVersion + '</strong>', 'Runtime version');
  expectedTestCore = replaceVersion(expectedTestCore,
    "coreVersion: '" + currentVersion + "',",
    "coreVersion: '" + nextVersion + "',", 'Kernel version');
  const apiStart = expectedTestCore.indexOf('  const api = {\n    modules: moduleKernel,');
  const apiEnd = expectedTestCore.indexOf('\n  };', apiStart);
  assert.ok(apiStart >= 0 && apiEnd > apiStart, 'Core API block must be found');
  let apiBlock = expectedTestCore.slice(apiStart, apiEnd);
  apiBlock = replaceVersion(apiBlock, "version: '" + currentVersion + "',",
    "version: '" + nextVersion + "',", 'Public API version');
  expectedTestCore = expectedTestCore.slice(0, apiStart) + apiBlock + expectedTestCore.slice(apiEnd);
  expectedTestCore = replaceVersion(expectedTestCore,
    'Core v' + currentVersion + ' ·', 'Core v' + nextVersion + ' ·', 'Startup version');
  expectedTestCore = replaceVersion(expectedTestCore,
    "const VERSION = '" + currentVersion + "';",
    "const VERSION = '" + nextVersion + "';", 'Gallery version');
  assert.equal(testCore, expectedTestCore,
    'The pinned Test Core must equal the Development Core with only its Test version anchors advanced.');
} else {
  assert.equal(stableCore, core,
    'The Stable release must be byte-identical to the assembled Development Core on main.');
}

const manifestCommit = core.match(/ROOT \+ '([a-f0-9]{40})\/modules\/test\.json'/)?.[1];
assert.equal(manifestCommit, 'd2bd9be79fcc94ee6199d656bdf9fdbc4972aa54');
assert.match(core, /const moduleManifestUrl = moduleChannel === 'test'[\s\S]*?d2bd9be79fcc94ee6199d656bdf9fdbc4972aa54\/modules\/test\.json/);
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
assert.match(core, /function collectModuleRuntimeSnapshot\(\)/);
assert.match(core, /moduleLoaderReady\s*=\s*moduleLoader\.start\(\)\s*\.then\(/);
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
assert.match(refreshFunction, /collectModuleRuntimeSnapshot\(\)/);
assert.doesNotMatch(refreshFunction, /moduleLoader\.(start|stop|enable|disable|uninstall|update|updateAll)\s*\(/);
assert.doesNotMatch(refreshFunction, /moduleKernel\.(start|stop|register|unregister|replace|destroy)\s*\(/);
assert.doesNotMatch(refreshFunction, /localStorage|setItem\(|removeItem\(/);

console.log('TLE module versions, Engine Diagnostics fold, default-open Chat Interface Features and read-only module status layout passed.');
