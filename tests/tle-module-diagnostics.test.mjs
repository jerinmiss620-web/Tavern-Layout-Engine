import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const core = read('development/organizer/TLE.js');
const testManifest = JSON.parse(read('channels/test.json'));
const plan = JSON.parse(read('release-plan.json'));
const coreVersion = core.match(/Host Diagnostics 2\\.0 · v(\\d+\\.\\d+\\.\\d+)/)?.[1];

assert.equal(testManifest.latest_version, testManifest.release.version);
assert.match(core, /data-tle-module-health/);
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
assert.ok([plan.core, testManifest.release.version].includes(coreVersion),
  'Development Core must use either the staged Stable version or active Test candidate.');
assert.ok(core.slice(galleryStart, galleryEnd).includes("const VERSION = '" + coreVersion + "';"),
  'Embedded Gallery Home version must remain synchronized with the actual Core version.');

const start = core.indexOf('  async function refreshModuleHealth()');
const end = core.indexOf('\n  function ', start + 1);
assert.ok(start >= 0 && end > start, 'read-only module health refresh function must exist');
const refresh = core.slice(start, end);
assert.match(refresh, /await moduleLoader\.list\(\)/);
assert.match(refresh, /collectModuleRuntimeSnapshot\(\)/);
assert.doesNotMatch(refresh, /moduleLoader\.(start|stop|enable|disable|uninstall|update|updateAll)\s*\(/);
assert.doesNotMatch(refresh, /moduleKernel\.(start|stop|register|unregister|replace|destroy)\s*\(/);
assert.doesNotMatch(refresh, /localStorage|setItem\(|removeItem\(/);

console.log('TLE Test-only module health diagnostics: read-only UI and runtime status contract passed.');
