#!/usr/bin/env node
/**
 * TLE test-channel publication guard.
 *
 * Run from any working directory:
 *   node loader/verify-test-channel.mjs
 *   node loader/verify-test-channel.mjs --remote
 *
 * No third-party dependencies. The default mode validates the checked-out
 * manifest, immutable commit URLs, source hashes/byte sizes, installer sync,
 * and the diagnostic-button regression contract. --remote additionally
 * downloads each immutable GitHub artifact and verifies the published bytes.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OWNER = 'jerinmiss620-web';
const REPO = 'Tavern-Layout-Engine';
const REMOTE = process.argv.includes('--remote');
const REQUIRE_REMOTE_MODULE_MANIFEST = process.argv.includes('--require-remote-module-manifest');
const TEST_COMPAT_BRANCH = 'integration/phase-3.6.3-scroll-bottom-20261130';

const legacyFiles = {
  'releases/v0.3.204/TLE.js': 'tests/fixtures/legacy/core-v0.3.204.js',
  'test-releases/v0.3.204/TLE.js': 'tests/fixtures/legacy/core-v0.3.204.js',
  'loader/TLE-Remote-Loader-Test-0.3.0.js': 'tests/fixtures/legacy/test-loader-v0.3.0.js',
  'loader/TLE-Remote-Loader-Test-0.3.0.json': 'tests/fixtures/legacy/test-loader-v0.3.0.json',
};
function readText(path) {
  return readFileSync(join(ROOT, legacyFiles[path] || path), 'utf8');
}
function readBytes(path) {
  return readFileSync(join(ROOT, legacyFiles[path] || path));
}
function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}
function expectedRawUrl(commit, path) {
  return `https://raw.githubusercontent.com/${OWNER}/${REPO}/${commit}/${path}`;
}
function checkPinnedUrl(urlText, commit, path, label) {
  assert.match(commit || '', /^[a-f0-9]{40}$/, `${label}: source_commit must be exactly 40 lowercase hex characters`);
  const expected = expectedRawUrl(commit, path);
  assert.equal(urlText, expected, `${label}: immutable raw URL must exactly match repository, commit and path`);
  const url = new URL(urlText);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.hostname, 'raw.githubusercontent.com');
  assert.equal(url.username, '');
  assert.equal(url.password, '');
  assert.equal(url.port, '');
  assert.equal(url.search, '');
  assert.equal(url.hash, '');
}
function checkLocalSource(path, expectedHash, expectedSize, label) {
  const bytes = readBytes(path);
  assert.equal(bytes.byteLength, expectedSize, `${label}: byte size mismatch`);
  assert.equal(sha256(bytes), expectedHash, `${label}: SHA-256 mismatch`);
  return bytes;
}
async function checkRemoteSource(url, expectedHash, expectedSize, label) {
  const response = await fetch(url, { redirect: 'error', cache: 'no-store' });
  assert.equal(response.status, 200, `${label}: remote fetch failed (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.byteLength, expectedSize, `${label}: remote byte size mismatch`);
  assert.equal(sha256(bytes), expectedHash, `${label}: remote SHA-256 mismatch`);
  return bytes;
}

const manifest = JSON.parse(readText('channels/test.json'));
assert.equal(manifest.schema_version, 1);
assert.equal(manifest.project, 'Tavern Layout Engine');
assert.equal(manifest.channel, 'test');
assert.equal(manifest.latest_version, manifest.release?.version);
assert.equal(manifest.minimum_loader_version, '0.3.8');

const release = manifest.release;
assert.equal(release.source_path, `test-releases/v${release.version}/TLE.js`);
checkPinnedUrl(release.source_url, release.source_commit, release.source_path, 'TLE release');
const tleBytes = checkLocalSource(release.source_path, release.sha256, release.size_bytes, 'TLE release');
new Function(tleBytes.toString('utf8'));

const loaderRelease = manifest.loader_release;
assert.ok(loaderRelease, 'loader_release is required');
assert.equal(loaderRelease.version, '0.3.8');
assert.equal(loaderRelease.source_path, `loader/TLE-Remote-Loader-Test-${loaderRelease.version}.js`);
checkPinnedUrl(loaderRelease.source_url, loaderRelease.source_commit, loaderRelease.source_path, 'Loader release');
const loaderBytes = checkLocalSource(loaderRelease.source_path, loaderRelease.sha256, loaderRelease.size_bytes, 'Loader release');
const loaderSource = loaderBytes.toString('utf8');
new Function(loaderSource);

// The importable Tavern Helper JSON must contain exactly the pinned loader source.
const installer = JSON.parse(readText(loaderRelease.installer_path));
assert.equal(installer.type, 'script');
assert.equal(installer.content, loaderSource, 'Loader installer content is stale');
assert.match(loaderRelease.installer_commit || '', /^[a-f0-9]{40}$/);
assert.equal(
  loaderRelease.installer_url,
  `https://github.com/${OWNER}/${REPO}/blob/${loaderRelease.installer_commit}/${loaderRelease.installer_path}`,
  'Loader installer URL must use its pinned commit and path',
);

// Phase 3.2 Core API v2 and Session Page Registry Test manifest contract.
const moduleManifest = JSON.parse(readText('modules/test.json'));
assert.equal(moduleManifest.core_api_version, 2, 'Test manifest must require Core API v2');
assert.ok(moduleManifest.modules.some(module => module.id === 'avatar.hd' && module.api_version === 1));
const servicesSmoke = moduleManifest.modules.find(module => module.id === 'core.services-smoke');
assert.ok(servicesSmoke, 'Test manifest must include the Core Services smoke module');
assert.equal(servicesSmoke.api_version, 2);
assert.deepEqual(servicesSmoke.permissions, ['services:chat-context', 'services:resource-catalog']);
const servicesSmokeSource = readText(servicesSmoke.source_path);
assert.equal(createHash('sha256').update(servicesSmokeSource, 'utf8').digest('hex'), servicesSmoke.sha256);
assert.equal(Buffer.byteLength(servicesSmokeSource, 'utf8'), servicesSmoke.size_bytes);
assert.equal(moduleManifest.modules.length, 13, 'Test manifest must include the Organizer parent, Resources and Content modules.');
const sessionParent = moduleManifest.modules.find(module => module.id === 'session');
const sessionFloor = moduleManifest.modules.find(module => module.id === 'session.floor');
assert.ok(sessionParent && sessionFloor, 'Session parent and Floor child are required.');
assert.equal(sessionParent.parent_id, null);
assert.equal(sessionFloor.parent_id, 'session');
assert.deepEqual(sessionParent.permissions, ['services:session-pages']);
assert.deepEqual(sessionFloor.permissions, ['services:session-pages', 'services:chat-context', 'host:window', 'host:document']);
const sessionMask = moduleManifest.modules.find(module => module.id === 'session.mask');
const sessionCompanion = moduleManifest.modules.find(module => module.id === 'session.companion');
const sessionShortcuts = moduleManifest.modules.find(module => module.id === 'session.shortcuts');
const organizerContent = moduleManifest.modules.find(module => module.id === 'organizer.content');
const organizerResources = moduleManifest.modules.find(module => module.id === 'organizer.resources');
const organizerParent = moduleManifest.modules.find(module => module.id === 'organizer');
assert.ok(organizerParent, 'Test manifest must include the Organizer parent module');
assert.equal(organizerParent.version, '1.0.0');
assert.deepEqual(organizerParent.dependencies, ['organizer.resources', 'organizer.content']);
assert.deepEqual(organizerParent.permissions, []);
const organizerParentSource = readText(organizerParent.source_path);
assert.equal(createHash('sha256').update(organizerParentSource, 'utf8').digest('hex'), organizerParent.sha256);
assert.equal(Buffer.byteLength(organizerParentSource, 'utf8'), organizerParent.size_bytes);
const galleryHome = moduleManifest.modules.find(module => module.id === 'gallery.home');
const chatFade = moduleManifest.modules.find(module => module.id === 'chat.fade');
const chatScrollBottom = moduleManifest.modules.find(module => module.id === 'chat.scroll-bottom');
assert.ok(sessionMask && sessionCompanion && organizerContent && galleryHome && chatFade, 'Session Mask, Companion, Organizer Content, Gallery Home and Chat Fade are required.');
assert.equal(sessionFloor.version, '1.0.11');
assert.equal(sessionMask.version, '1.0.6');
assert.equal(sessionMask.parent_id, 'session');
assert.equal(sessionCompanion.parent_id, 'session');
assert.equal(sessionCompanion.version, '1.0.9');
assert.ok(sessionShortcuts, 'Test manifest must include Session Shortcuts');
assert.equal(sessionShortcuts.version, '2.4.8');
assert.equal(sessionShortcuts.parent_id, null);
assert.deepEqual(sessionShortcuts.permissions, ['services:native-navigation', 'host:window', 'host:document']);
assert.equal(organizerContent.parent_id, null);
assert.equal(organizerContent.version, '1.0.0');
assert.deepEqual(organizerContent.permissions, ['host:window', 'host:document']);
assert.ok(organizerResources, 'Test manifest must include Organizer Resources');
assert.equal(organizerResources.version, '1.3.1');
assert.equal(organizerResources.api_version, 2);
assert.equal(organizerResources.parent_id, null);
assert.deepEqual(organizerResources.dependencies, []);
assert.deepEqual(organizerResources.permissions, ['host:window', 'host:document']);
assert.equal(organizerResources.enabled_by_default, true);
assert.equal(galleryHome.parent_id, null);
assert.equal(galleryHome.version, '1.1.21');
assert.deepEqual(galleryHome.permissions, ['host:window', 'host:document']);
assert.equal(chatFade.parent_id, null);
assert.equal(chatFade.version, '1.0.1');
assert.deepEqual(chatFade.permissions, ['host:window', 'host:document']);
assert.ok(chatScrollBottom, 'Test manifest must include Chat Scroll Bottom');
assert.equal(chatScrollBottom.version, '1.0.1');
assert.equal(chatScrollBottom.parent_id, null);
assert.deepEqual(chatScrollBottom.permissions, ['host:window', 'host:document']);
for (const entry of moduleManifest.modules) {
  checkPinnedUrl(entry.source_url, entry.source_commit, entry.source_path, entry.id);
  const source = readText(entry.source_path);
  assert.equal(createHash('sha256').update(source, 'utf8').digest('hex'), entry.sha256, entry.id + ': SHA-256 mismatch');
  assert.equal(Buffer.byteLength(source, 'utf8'), entry.size_bytes, entry.id + ': byte size mismatch');
}
assert.ok(tleBytes.toString('utf8').includes("const KERNEL_VERSION = '1.1.1';"));
assert.ok(tleBytes.toString('utf8').includes('const API_VERSION = 2;'));
assert.ok(tleBytes.toString('utf8').includes('function assertServiceLease('));
assert.ok(tleBytes.toString('utf8').includes('function createServiceView('));
assert.ok(tleBytes.toString('utf8').includes('createModuleView({ signal })'));
assert.ok(tleBytes.toString('utf8').includes('options?.signal !== signal'));
assert.ok(tleBytes.toString('utf8').includes('suppliedSignal !== signal'));
assert.ok(tleBytes.toString('utf8').includes('data-tle-module-health'), 'Test-only module health panel must be present');
assert.ok(tleBytes.toString('utf8').includes('data-tle-action="refresh-module-health"'), 'Read-only refresh control must be present');
assert.ok(tleBytes.toString('utf8').includes('function collectModuleRuntimeSnapshot()'), 'Module runtime snapshot must be exposed to diagnostics');
assert.ok(tleBytes.toString('utf8').includes('显示当前更新通道的独立模块及子模块内部版本'), 'Module health UI must be shared by Stable and Test');
assert.ok(!tleBytes.toString('utf8').includes("${moduleChannel === 'test' ? `"), 'Module health UI must not be hidden on Stable');
const healthRefreshStart = tleBytes.toString('utf8').indexOf('async function refreshModuleHealth()');
const healthRefreshEnd = tleBytes.toString('utf8').indexOf('function collectDiagnosticReport()', healthRefreshStart);
assert.ok(healthRefreshStart >= 0 && healthRefreshEnd > healthRefreshStart, 'Module health refresh function must exist');
assert.doesNotMatch(tleBytes.toString('utf8').slice(healthRefreshStart, healthRefreshEnd), /moduleChannel !== 'test'/, 'Module health refresh must work on Stable and Test');
assert.ok(tleBytes.toString('utf8').includes("if (WIN?.__TAURITAVERN__ || WIN?.__TAURI_RUNNING__ === true)"),
  'TT-native avatar bypass must detect the TauriTavern host before installing the ST avatar engine.');
assert.ok(tleBytes.toString('utf8').includes("owner: 'TT-native'"),
  'TT-native avatar bypass must retain its explicit host-ownership marker.');
assert.match(tleBytes.toString('utf8'),
  /moduleLoaderReady = (?:performanceSampler\.measure\('core\.module-loader\.startup',\s*\(\)\s*=>\s*moduleLoader\.start\(\)\)|moduleLoader\.start\(\))/,
  'Core must retain the module-loader readiness promise, including the optional performance-sampler wrapper.');
assert.match(tleBytes.toString('utf8'),
  /moduleLoaderReady = [\s\S]*?\.then\(\(\) => \{\s*refreshModuleHealth\(\);\s*queueChatShortcutRefresh\(\);\s*return true;/,
  'Module health and shortcut status must refresh after Loader startup.');
const galleryStart = tleBytes.toString('utf8').indexOf('/* TLE_GALLERY_HOME_START */');
const galleryEnd = tleBytes.toString('utf8').indexOf('/* TLE_GALLERY_HOME_END */', galleryStart);
assert.ok(galleryStart >= 0 && galleryEnd > galleryStart, 'Embedded Gallery Home boundaries must exist');
assert.ok(tleBytes.toString('utf8').slice(galleryStart, galleryEnd).includes("const VERSION = '" + release.version + "';"), 'Embedded Gallery Home version must match the Test Core version');
assert.ok(tleBytes.toString('utf8').includes('const coreModuleServices = Object.freeze('));
assert.ok(tleBytes.toString('utf8').includes("services: coreModuleServices,"));
function readTestManifestRoute(source) {
  const start = source.indexOf("const moduleManifestUrl = moduleChannel === 'test'");
  const end = source.indexOf(';', start);
  if (start < 0 || end <= start) return null;
  const block = source.slice(start, end);
  return block.split("ROOT + '")[1]?.split("'")[0] || null;
}
const developmentManifestRoute = readTestManifestRoute(readText('development/organizer/TLE.js'));
assert.equal(developmentManifestRoute, TEST_COMPAT_BRANCH + '/modules/test.json',
  'Development Core must read the separately published Test module manifest from the Test Loader compatibility branch.');
const pinnedTestManifestRoute = readTestManifestRoute(tleBytes.toString('utf8'));
assert.ok([TEST_COMPAT_BRANCH + '/modules/test.json', 'main/modules/test.json'].includes(pinnedTestManifestRoute),
  'Pinned Test Core must use the current Test compatibility manifest or its previously published main manifest.');
assert.ok(tleBytes.toString('utf8').includes('TLE_SESSION_PAGE_REGISTRY_START'));
assert.ok(tleBytes.toString('utf8').includes('sessionPageRegistry.core.mountUI(panel'));
assert.ok(tleBytes.toString('utf8').includes("'session-pages': sessionPageRegistry.service"));
assert.ok(loaderSource.includes("const LOADER_VERSION = '0.3.8'"));
assert.ok(loaderSource.includes('integration/phase-3.6.3-scroll-bottom-20261130/channels/test.json'));

// Loader trust-policy contract: commit pinning must remain strict.
assert.ok(loaderSource.includes('[a-f0-9]{40}'), 'Loader must require a 40-character commit SHA');
assert.ok(loaderSource.includes("sourceUrl.hostname !== 'raw.githubusercontent.com'"));
assert.ok(loaderSource.includes('release.source_commit && release.source_commit !== commitMatch[1]'));

// Diagnostic-button regression contract. This is a static guard, not a substitute
// for an actual ST/TT/iPhone interaction test.
const tleSource = tleBytes.toString('utf8');
assert.ok(tleSource.includes("const raw = await fetchText(manifestUrl + '?_tle=' + Date.now(), MAX_MANIFEST_BYTES);"),
  'Test Core must cache-bust mutable module manifest requests.');
assert.ok(tleSource.includes("if (ref === 'main' && /^modules\\/(?:stable|stable-v2|test)\\.json$/.test(path)) {"),
  'Core must retain the raw-first path for any mutable main-branch manifest.');
assert.ok(tleSource.includes('return [official, ...cdnRoutes];'),
  'Mutable main-branch manifests must not prefer potentially stale CDN aliases.');
const coreApiStart = tleSource.indexOf('  const api = {');
const coreApiEnd = tleSource.indexOf('\n  };', coreApiStart);
assert.ok(coreApiStart >= 0 && coreApiEnd > coreApiStart, 'TLE runtime API object must exist');
assert.ok(tleSource.slice(coreApiStart, coreApiEnd).includes(`version: '${release.version}'`), 'TLE runtime API version must match manifest release.version');
const diagStart = tleSource.indexOf('/* Diagnostic escape hatch:');
const diagEnd = tleSource.indexOf('/* Core panel layer:', diagStart);
assert.ok(diagStart >= 0 && diagEnd > diagStart, 'Diagnostic CSS block must remain identifiable');
const diagnosticCss = tleSource.slice(diagStart, diagEnd);
assert.ok(diagnosticCss.includes('position: fixed !important'), 'Diagnostic button must remain viewport-fixed');
assert.ok(diagnosticCss.includes('top: calc(env(safe-area-inset-top, 0px) + 52px) !important;'), 'Diagnostic button must remain top-anchored');
assert.ok(diagnosticCss.includes('right: calc(env(safe-area-inset-right, 0px) + 12px) !important;'), 'Diagnostic button must remain right-anchored');
assert.ok(diagnosticCss.includes('bottom: auto !important;'), 'Diagnostic button must explicitly clear bottom anchoring');
assert.ok(!diagnosticCss.includes('bottom: 12px'), 'Diagnostic button must not return to a bottom-corner anchor');
assert.ok(diagnosticCss.includes(':popover-open { display: grid !important; }'), 'Popover-open state must remain visible');
assert.ok(diagnosticCss.includes('[data-tle-positioning="fixed-document-root-fallback"] { display: grid !important; }'), 'Non-Popover fallback must remain visible');

assert.ok(tleSource.includes("button.setAttribute('popover', 'manual')"));
assert.ok(tleSource.includes('button.showPopover()'));
assert.ok(tleSource.includes('function syncDiagnosticButtonPosition()'));
assert.ok(tleSource.includes("visualViewport.addEventListener('resize', syncPosition"));
assert.ok(tleSource.includes("visualViewport.addEventListener('scroll', syncPosition"));
assert.ok(tleSource.includes('state.diagnosticButton?.remove()'));
assert.ok(tleSource.includes("panel = HOST_DOC.createElement('dialog')"));
assert.ok(tleSource.includes('panel.showModal()'));
assert.ok(tleSource.includes('positioningMode: button?.dataset.tlePositioning'));
assert.ok(tleSource.includes('popoverSupported: Boolean(button && typeof button.showPopover'));
assert.ok(tleSource.includes('popoverOpen: Boolean(button?.matches?.(\':popover-open\'))'));
assert.ok(tleSource.includes('buttonReceivesHit: Boolean(hit && (hit === button || button?.contains(hit)))'));
assert.ok(tleSource.includes('debuggerPanel: {'));
assert.ok(tleSource.includes("setDiagnosticMode(diagnosticMode);"));
assert.ok(tleSource.includes("if (action === 'open-debugger') openMobileDebugger();"));
assert.ok(tleSource.includes("HOST_WIN.addEventListener('click', handleDiagnosticButtonClick, {"));
assert.ok(tleSource.includes('event.stopImmediatePropagation()'));
assert.ok(tleSource.includes("button.removeAttribute('popover')"));
assert.ok(tleSource.includes('HOST_DOC.documentElement.appendChild(button)'));
assert.ok(tleSource.includes('data-tle-positioning="fixed-document-root-fallback"'));
assert.ok(tleSource.includes('function watchDiagnosticButton()'));
assert.ok(tleSource.includes('diagnosticButtonObserver'));
assert.ok(tleSource.includes('buttonDisplayPriority'));
assert.ok(tleSource.includes('buttonReceivesHit'));

// Current Core regression contracts are maintained by the focused regression tests
// and the Phase 3 service checks above. Do not carry stale v0.3.196 UI assertions
// into newer Test candidates.

if (REMOTE) {
  if (REQUIRE_REMOTE_MODULE_MANIFEST) {
    const remoteModuleManifestUrl = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${TEST_COMPAT_BRANCH}/modules/test.json?_tle=${Date.now()}`;
    const remoteModuleManifestResponse = await fetch(remoteModuleManifestUrl, { redirect: 'error', cache: 'no-store' });
    assert.equal(remoteModuleManifestResponse.status, 200, 'Remote Test module manifest fetch failed');
    assert.equal(await remoteModuleManifestResponse.text(), readText('modules/test.json'),
      'Remote Test module manifest differs from the locally verified Test manifest.');
  }
  await checkRemoteSource(release.source_url, release.sha256, release.size_bytes, 'TLE release');
  await checkRemoteSource(loaderRelease.source_url, loaderRelease.sha256, loaderRelease.size_bytes, 'Loader release');
  for (const entry of moduleManifest.modules) {
    await checkRemoteSource(entry.source_url, entry.sha256, entry.size_bytes, entry.id + ' module');
  }
  const installerUrl = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${loaderRelease.installer_commit}/${loaderRelease.installer_path}`;
  const response = await fetch(installerUrl, { redirect: 'error', cache: 'no-store' });
  assert.equal(response.status, 200, `Installer remote fetch failed (${response.status})`);
  const remoteInstaller = JSON.parse(await response.text());
  assert.equal(remoteInstaller.content, loaderSource, 'Remote installer content is stale');
}

console.log('TLE test-channel verification passed.');
console.log(`TLE v${release.version}: ${release.source_commit} · ${release.size_bytes} bytes · SHA-256 OK`);
console.log(`Loader v${loaderRelease.version}: ${loaderRelease.source_commit} · ${loaderRelease.size_bytes} bytes · SHA-256 OK`);
console.log('Loader installer sync: OK');
console.log('Mobile diagnostic Top Layer / top-right regression contract: OK');
if (REMOTE) console.log('Immutable GitHub artifacts and remote installer: OK');
if (REMOTE && REQUIRE_REMOTE_MODULE_MANIFEST) console.log('Remote Test module manifest: OK');
