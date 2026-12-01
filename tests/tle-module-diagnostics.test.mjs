import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const core = read('development/organizer/TLE.js');
const testManifest = JSON.parse(read('channels/test.json'));
const stableManifest = JSON.parse(read('latest.json'));
const stableCore = read(stableManifest.release.source_path);
const testCore = read(testManifest.release.source_path);
const developmentVersion = core.match(/Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/)?.[1];
assert.ok(developmentVersion, 'Development Core version must be readable');

assert.equal(testManifest.latest_version, testManifest.release.version);
assert.equal(stableManifest.latest_version, stableManifest.release.version);
assert.equal(developmentVersion, testManifest.release.version);
assert.ok(testCore.includes('Host Diagnostics 2.0 · v' + testManifest.release.version));
assert.ok(stableCore.includes('Host Diagnostics 2.0 · v' + stableManifest.release.version));
assert.ok(core.includes('015157f524ea03d937c11cdf36493696381bd9f5/modules/test.json'));
assert.match(core, /const moduleManifestUrl = moduleChannel === 'test'[\s\S]*?994307281fe77232948067e3d5c4432672de896a\/modules\/test\.json/);
assert.match(core, /列出当前更新通道的全部独立模块及子模块内部版本/);
assert.doesNotMatch(core, /moduleChannel !== 'test' \|\| root\.dataset\.loading/);
assert.match(core, /void refreshModuleHealth\(\);\s*updateGalleryHomeVersionLabel\(\)/);
assert.match(core, /data-tle-module-health/);
assert.match(core, /模块内部版本与状态（只读）/);
assert.match(core, /内部版本 v/);
assert.match(core, /data-tle-action="refresh-module-health"/);
const homeEnsureStart = core.indexOf('function ensureHomeFeatureSection(panel)');
const homeEnsureEnd = core.indexOf('function ensureCompatibilitySection(panel)', homeEnsureStart);
assert.ok(homeEnsureStart >= 0 && homeEnsureEnd > homeEnsureStart);
const homeEnsure = core.slice(homeEnsureStart, homeEnsureEnd);
assert.match(homeEnsure, /recordPreviewInput/);
assert.match(homeEnsure, /data-tle-gallery-version/);
assert.match(homeEnsure, /HOST_DOC\.createElement\('small'\)/);
assert.doesNotMatch(homeEnsure, /if \(!panel \|\| panel\.querySelector\('\[data-tle-setting="record-preview-enabled"\]'\)\) return/);
const galleryLabelStart = core.indexOf('function updateGalleryHomeVersionLabel');
const galleryLabelEnd = core.indexOf('function startGalleryFallback', galleryLabelStart);
assert.ok(galleryLabelStart >= 0 && galleryLabelEnd > galleryLabelStart);
const galleryLabel = core.slice(galleryLabelStart, galleryLabelEnd);
assert.match(galleryLabel, /availableModules/);
assert.match(galleryLabel, /manifestModule/);
assert.match(galleryLabel, /moduleVersion/);
assert.match(core, /updateGalleryHomeVersionLabel\(loaderModules\)/);
assert.match(testCore, /data-tle-gallery-version/);
assert.match(stableCore, /data-tle-gallery-version/);

assert.match(core, /moduleChannel === 'test' \?/);
assert.match(core, /moduleRuntime: moduleChannel === 'test' \?/);
assert.match(core, /function collectModuleRuntimeSnapshot\(\)/);
assert.match(core, /moduleLoaderReady\s*=\s*moduleLoader\.start\(\)\s*\.then\(/);
assert.match(core, /refreshModuleHealth\(\);\s*queueChatShortcutRefresh\(\);\s*return true;/);
assert.match(core, /snapshot\.avatar\?\.owner === 'TT-native'/);
assert.match(core, /snapshot\.servicesSmoke\.status === 'PASS'/);
assert.match(core, /sessionPageRegistry\.core\.mountUI\(panel/);
assert.match(core, /sessionPageRegistry\.service/);
assert.match(core, /subscribeLifecycle\(handler\)/);
assert.match(core, /emitChatContextLifecycle\('chat-root-changed'\)/);
assert.doesNotMatch(core, /hiddenFloorGuard|CHAT_ACTIONS/);


const galleryStart = core.indexOf('/* TLE_GALLERY_HOME_START */');
const galleryEnd = core.indexOf('/* TLE_GALLERY_HOME_END */', galleryStart);
assert.ok(galleryStart >= 0 && galleryEnd > galleryStart);
assert.ok(core.slice(galleryStart, galleryEnd).includes("const VERSION = '" + developmentVersion + "';"));
const testGalleryStart = testCore.indexOf('/* TLE_GALLERY_HOME_START */');
const testGalleryEnd = testCore.indexOf('/* TLE_GALLERY_HOME_END */', testGalleryStart);
assert.ok(testGalleryStart >= 0 && testGalleryEnd > testGalleryStart);
assert.ok(testCore.slice(testGalleryStart, testGalleryEnd).includes("const VERSION = '" + testManifest.release.version + "';"));

const start = core.indexOf('  async function refreshModuleHealth()');
const end = core.indexOf('\n  function ', start + 1);
assert.ok(start >= 0 && end > start, 'read-only module health refresh function must exist');
const refresh = core.slice(start, end);
assert.match(refresh, /await moduleLoader\.list\(\)/);
assert.match(refresh, /collectModuleRuntimeSnapshot\(\)/);
assert.doesNotMatch(refresh, /moduleLoader\.(start|stop|enable|disable|uninstall|update|updateAll)\s*\(/);
assert.doesNotMatch(refresh, /moduleKernel\.(start|stop|register|unregister|replace|destroy)\s*\(/);
assert.doesNotMatch(refresh, /localStorage|setItem\(|removeItem\(/);

console.log('TLE Test module-version diagnostics: all independent module and child versions are exposed read-only.');
