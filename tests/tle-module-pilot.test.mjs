import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { usesRuntimeV3 } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const originalEngine = read('development/avatar-engine/avatar-engine.js');
const comparableOriginalEngine = originalEngine.replace('export function createTLEHDAvatarEngine(', 'function createTLEHDAvatarEngine(');
const moduleSource = read('modules/src/hd-avatar-engine.js');
const core = read('development/organizer/TLE.js');
const stable = JSON.parse(read('modules/stable.json'));
const stableV2 = JSON.parse(read('modules/stable-v2.json'));
const test = JSON.parse(read('modules/test.json'));

assert.ok(moduleSource.endsWith(comparableOriginalEngine), 'The independent pilot must preserve the audited avatar engine implementation byte-for-byte; only the Core-side ES module export keyword is normalized');
assert.match(moduleSource, /export default function createHDAvatarModule\(context\)/);
assert.match(moduleSource, /context\.host\.scriptWindow/);
assert.match(moduleSource, /context\.host\.window/);
assert.match(moduleSource, /context\.host\.document/);
assert.match(moduleSource, /createTLEHDAvatarEngine\(SCRIPT_WIN, WIN, DOC\)/);
if (usesRuntimeV3()) {
  const runtimeCore = read('runtime/core/index.js');
  assert.ok(core.includes('createTLEHDAvatarEngine'),
    'Core API v3 must embed the audited HD Avatar engine as a built-in Core capability.');
  assert.ok(runtimeCore.includes("import { createTLEHDAvatarEngine } from '../../development/avatar-engine/avatar-engine.js';"));
  assert.ok(originalEngine.includes("const VERSION = '4.5.14';"));
  assert.ok(core.includes('channels/test-runtime-packages.json'));
  assert.equal(core.includes('main/modules/test.json'), false,
    'Core API v3 must use the independent Runtime package feed, not the legacy Module Loader feed.');
  assert.equal(core.includes('TLEModuleKernelBundle'), false);
  assert.equal(core.includes('TLEModuleLoaderBundle'), false);
} else {
  assert.match(core, /id: 'avatar\.hd'/);
  assert.match(core, /name: 'HD Avatar Engine'/);
  assert.match(core, /permissions: \['host:script-window', 'host:window', 'host:document'\]/);
  assert.match(core, /moduleLoader\.start\(\)/);
}
assert.equal(stable.core_api_version, 2);
assert.deepEqual(stableV2.modules.map(module => module.id), [
  'session', 'session.companion', 'session.shortcuts', 'session.floor', 'session.mask',
  'organizer.content', 'gallery.home', 'chat.fade', 'chat.scroll-bottom',
]);
assert.deepEqual(stable.modules.map(module => module.id), ['session', 'session.floor'],
  'Stable should promote Session Floor without promoting the separate Avatar pilot.');
assert.equal(test.channel, 'test');
assert.equal(test.modules.length, 13);
assert.ok(test.modules.some(module => module.id === 'organizer.content' && module.version === '1.0.0'));
assert.ok(test.modules.some(module => module.id === 'organizer.resources' && module.version === '1.3.1'));
const organizer = test.modules.find(module => module.id === 'organizer');
assert.ok(organizer && organizer.version === '1.0.0' && organizer.api_version === 2);
assert.equal(organizer.parent_id, null);
assert.deepEqual(organizer.dependencies, ['organizer.resources', 'organizer.content']);
assert.ok(test.modules.some(module => module.id === 'gallery.home' && module.version === '1.1.21'));
assert.ok(test.modules.some(module => module.id === 'chat.fade' && module.version === '1.0.1'));
assert.ok(test.modules.some(module => module.id === 'chat.scroll-bottom' && module.version === '1.0.1'));
assert.equal(test.modules[0].id, 'avatar.hd');
const pilot = test.modules.find(module => module.id === 'avatar.hd');
assert.ok(test.modules.some(module => module.id === 'core.services-smoke' && module.api_version === 2));
const sessionParent = test.modules.find(module => module.id === 'session');
const sessionFloor = test.modules.find(module => module.id === 'session.floor');
const sessionMask = test.modules.find(module => module.id === 'session.mask');
const sessionCompanion = test.modules.find(module => module.id === 'session.companion');
assert.equal(sessionParent.api_version, 2);
assert.equal(sessionParent.parent_id, null);
assert.deepEqual(sessionParent.permissions, ['services:session-pages']);
assert.equal(sessionFloor.api_version, 2);
assert.equal(sessionFloor.parent_id, 'session');
assert.deepEqual(sessionFloor.permissions, ['services:session-pages', 'services:chat-context', 'host:window', 'host:document']);
assert.equal(sessionCompanion.api_version, 2);
assert.equal(sessionCompanion.parent_id, 'session');
const sessionShortcuts = test.modules.find(module => module.id === 'session.shortcuts');
assert.equal(sessionShortcuts.parent_id, null);
assert.equal(sessionShortcuts.version, '2.4.8');
assert.deepEqual(sessionCompanion.permissions, ['services:session-pages', 'services:chat-context', 'services:resource-catalog', 'services:quick-ui', 'host:window', 'host:document']);
assert.equal(sessionMask.version, '1.0.6');
assert.equal(sessionMask.api_version, 2);
assert.equal(sessionMask.parent_id, 'session');
assert.deepEqual(sessionMask.permissions, ['services:session-pages', 'services:chat-context', 'host:window', 'host:document']);
assert.deepEqual(stable.modules.map(module => module.id), ['session', 'session.floor']);
const stableSessionParent = stable.modules.find(module => module.id === 'session');
const stableSessionFloor = stable.modules.find(module => module.id === 'session.floor');
assert.ok(stableSessionParent && stableSessionFloor);
assert.equal(stableSessionParent.version, '1.0.0');
assert.equal(stableSessionFloor.version, '1.0.0',
  'Stable legacy Floor pin must remain independent from the newer Test instrumentation version.');
if (usesRuntimeV3()) {
  assert.ok(core.includes('createTLEHDAvatarEngine'));
  assert.ok(core.includes('channels/test-runtime-packages.json'));
} else {
  assert.match(core, /sessionPageRegistry\.core\.mountUI\(panel/);
  assert.match(core, /sessionPageRegistry\.service/);
  assert.match(core, /subscribeLifecycle\(handler\)/);
  assert.match(core, /emitChatContextLifecycle\('chat-root-changed'\)/);
  assert.doesNotMatch(core, /hiddenFloorGuard|CHAT_ACTIONS|COMPANION_KEY|companionApply\(/);
  assert.ok(core.includes('main/modules/test.json'));
}
assert.match(pilot.source_commit, /^[a-f0-9]{40}$/);
assert.equal(pilot.source_path, 'modules/src/hd-avatar-engine.js');
assert.equal(pilot.source_url,
  'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
  pilot.source_commit + '/' + pilot.source_path);
assert.equal(pilot.sha256, createHash('sha256').update(moduleSource, 'utf8').digest('hex'));
assert.equal(pilot.size_bytes, Buffer.byteLength(moduleSource, 'utf8'));

const namespace = await import('data:text/javascript;charset=utf-8,' + encodeURIComponent(moduleSource));
assert.equal(typeof namespace.default, 'function');
const thumbnail = '/thumbnail?type=avatar&file=module-pilot.png';
const dom = new JSDOM(
  '<div class="freesia-gallery-avatar"><img id="pilot" src="' + thumbnail + '"></div>',
  { url: 'https://tavern.test/', pretendToBeVisual: true }
);
const context = {
  host: {
    scriptWindow: dom.window,
    window: dom.window,
    document: dom.window.document,
  },
};
const instance = namespace.default(context);
const image = dom.window.document.getElementById('pilot');
assert.equal(instance.api.active, true);
assert.equal(instance.api.host, 'st');
assert.equal(new URL(image.getAttribute('src'), dom.window.location.href).pathname, '/characters/module-pilot.png');
instance.destroy();
assert.equal(image.getAttribute('src'), thumbnail, 'Module cleanup must restore the original thumbnail');
dom.window.close();

const ttDom = new JSDOM(
  '<div class="mesAvatarWrapper"><img id="tt" src="' + thumbnail + '"></div>',
  { url: 'https://tavern.test/', pretendToBeVisual: true }
);
ttDom.window.__TAURITAVERN__ = {};
const ttInstance = namespace.default({
  host: {
    scriptWindow: ttDom.window,
    window: ttDom.window,
    document: ttDom.window.document,
  },
});
assert.equal(ttInstance.api.active, false);
assert.equal(ttInstance.api.host, 'tt');
assert.equal(ttDom.window.document.getElementById('tt').getAttribute('src'), thumbnail);
ttInstance.destroy();
ttDom.window.close();

console.log('HD Avatar Engine pilot packaging, independent module factory, cleanup and TT-native bypass passed.');
