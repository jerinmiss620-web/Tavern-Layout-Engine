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
assert.equal(developmentVersion, stableManifest.latest_version);
for (const source of [core, stableCore, testCore]) {
  assert.match(source, /data-tle-module-health/);
  assert.match(source, /模块内部版本与状态（只读）/);
  assert.match(source, /列出当前更新通道的全部独立模块及子模块内部版本/);
  assert.match(source, /data-tle-gallery-version/);
  assert.match(source, /main\\/modules\\/test\\.json/);
  assert.doesNotMatch(source, /8aa336550cfe0de891e5d0fca083473d9736cef2\\/modules\\/test\\.json/);
  assert.doesNotMatch(source, /moduleChannel !== 'test' \\|\\| root\\.dataset\\.loading/);
}
assert.match(stableCore, /Host Diagnostics 2\\.0 · v0\\.3\\.315/);
assert.match(testCore, /Host Diagnostics 2\\.0 · v0\\.3\\.338/);
assert.match(core, /main\/modules\/test\.json/);
assert.doesNotMatch(core, /8aa336550cfe0de891e5d0fca083473d9736cef2\/modules\/test\.json/);
assert.match(core, /列出当前更新通道的全部独立模块及子模块内部版本/);
assert.doesNotMatch(core, /moduleChannel !== 'test' \|\| root\.dataset\.loading/);
assert.match(core, /void refreshModuleHealth\(\);\s*updateGalleryHomeVersionLabel\(\)/);
assert.match(core, /data-tle-module-health/);
assert.match(core, /模块内部版本与状态（只读）/);
assert.match(core, /内部版本 v/);
assert.match(core, /data-tle-action="refresh-module-health"/);
assert.match(core, /moduleChannel === 'test' \?/);
assert.match(core, /moduleRuntime: moduleChannel === 'test' \?/);
assert.match(core, /function collectModuleRuntimeSnapshot\(\)/);
assert.match(core, /moduleLoaderReady\s*=\s*moduleLoader\.start\(\)\s*\.then\(/);
assert.match(core, /refreshModuleHealth\(\);\s*return true;/);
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
