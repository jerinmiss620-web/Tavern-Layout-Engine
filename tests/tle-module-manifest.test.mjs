import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFileSync(path.join(root, relative), 'utf8');
const stable = JSON.parse(read('modules/stable.json'));
const stableV2 = JSON.parse(read('modules/stable-v2.json'));
const test = JSON.parse(read('modules/test.json'));
const schema = JSON.parse(read('modules/manifest.schema.json'));
const moduleSource = read('modules/src/hd-avatar-engine.js');
const smokeSource = read('modules/src/core-services-smoke.js');
const sessionParentSource = read('modules/src/session-parent.js');
const sessionFloorSource = read('modules/src/session-floor.js');
const sessionMaskSource = read('modules/src/session-mask.js');
const sessionCompanionSource = read('modules/src/session-companion.js');
const sessionShortcutsSource = read('modules/src/session-shortcuts.js');
const organizerContentSource = read('modules/src/organizer-content.js');
const galleryHomeSource = read('modules/src/gallery-home.js');
const chatFadeSource = read('modules/src/chat-fade.js');
const chatScrollBottomSource = read('modules/src/chat-scroll-bottom.js');

assert.equal(stable.schema_version, 1);
assert.equal(stable.project, 'Tavern Layout Engine');
assert.equal(stable.channel, 'stable');
assert.equal(stable.core_api_version, 2);
assert.equal(stableV2.schema_version, 1);
assert.equal(stableV2.project, 'Tavern Layout Engine');
assert.equal(stableV2.channel, 'stable');
assert.equal(stableV2.core_api_version, 2);
assert.deepEqual(stable.modules.map(module => module.id), ['session', 'session.floor'],
  'Stable must promote only the Session parent and Floor child; Avatar and smoke stay out.');
assert.equal(test.schema_version, 1);
assert.equal(test.project, 'Tavern Layout Engine');
assert.equal(test.channel, 'test');
assert.equal(test.core_api_version, 2);
assert.equal(test.modules.length, 11, 'Test manifest must contain the existing ten modules plus Session Shortcuts.');
const pilot = test.modules.find(module => module.id === 'avatar.hd');
const smoke = test.modules.find(module => module.id === 'core.services-smoke');
assert.equal(pilot.id, 'avatar.hd');
assert.equal(pilot.version, '1.0.1');
assert.equal(pilot.api_version, 1);
assert.equal(pilot.settings_schema_version, 1);
assert.match(pilot.source_commit, /^[a-f0-9]{40}$/);
assert.equal(pilot.source_path, 'modules/src/hd-avatar-engine.js');
assert.equal(pilot.source_url,
  'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
  pilot.source_commit + '/' + pilot.source_path);
assert.equal(pilot.sha256, createHash('sha256').update(moduleSource, 'utf8').digest('hex'));
assert.equal(pilot.size_bytes, Buffer.byteLength(moduleSource, 'utf8'));
assert.equal(pilot.parent_id, null);
assert.deepEqual(pilot.dependencies, []);
assert.deepEqual(pilot.permissions, ['host:script-window', 'host:window', 'host:document']);
assert.equal(pilot.enabled_by_default, true);

assert.equal(smoke.id, 'core.services-smoke');
assert.equal(smoke.version, '1.0.1');
assert.equal(smoke.api_version, 2);
assert.equal(smoke.settings_schema_version, 1);
assert.match(smoke.source_commit, /^[a-f0-9]{40}$/);
assert.equal(smoke.source_commit, '66b22349cd2200ba76052265cfc88c1cb2d240f5');
assert.equal(smoke.source_path, 'modules/src/core-services-smoke.js');
assert.equal(smoke.source_url,
  'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
  smoke.source_commit + '/' + smoke.source_path);
assert.equal(smoke.sha256, createHash('sha256').update(smokeSource, 'utf8').digest('hex'));
assert.equal(smoke.size_bytes, Buffer.byteLength(smokeSource, 'utf8'));
assert.equal(smoke.parent_id, null);
assert.deepEqual(smoke.dependencies, []);
assert.deepEqual(smoke.permissions, ['services:chat-context', 'services:resource-catalog']);
assert.equal(smoke.enabled_by_default, true);

const session = test.modules.find(module => module.id === 'session');
const sessionCompanion = test.modules.find(module => module.id === 'session.companion');
assert.ok(sessionCompanion);
assert.equal(sessionCompanion.version, '1.0.9');
assert.equal(sessionCompanion.api_version, 2);
assert.equal(sessionCompanion.parent_id, 'session');
assert.deepEqual(sessionCompanion.dependencies, []);
assert.deepEqual(sessionCompanion.permissions, ['services:session-pages', 'services:chat-context', 'services:resource-catalog', 'services:quick-ui', 'host:window', 'host:document']);
assert.equal(sessionCompanion.enabled_by_default, true);
assert.match(sessionCompanion.source_commit, /^[a-f0-9]{40}$/);
assert.equal(sessionCompanion.source_path, 'modules/src/session-companion.js');
assert.equal(sessionCompanion.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + sessionCompanion.source_commit + '/' + sessionCompanion.source_path);
assert.equal(sessionCompanion.sha256, createHash('sha256').update(sessionCompanionSource, 'utf8').digest('hex'));
assert.equal(sessionCompanion.size_bytes, Buffer.byteLength(sessionCompanionSource, 'utf8'));

const sessionShortcuts = test.modules.find(module => module.id === 'session.shortcuts');
assert.ok(sessionShortcuts);
assert.equal(sessionShortcuts.version, '2.4.8');
assert.equal(sessionShortcuts.api_version, 2);
assert.equal(sessionShortcuts.parent_id, null);
assert.deepEqual(sessionShortcuts.dependencies, []);
assert.deepEqual(sessionShortcuts.permissions, ['services:native-navigation', 'host:window', 'host:document']);
assert.equal(sessionShortcuts.enabled_by_default, true);
assert.equal(sessionShortcuts.source_commit, '253fc8ce3b50674937ab126593f191f9aa8b06a5');
assert.equal(sessionShortcuts.source_path, 'modules/src/session-shortcuts.js');
assert.equal(sessionShortcuts.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + sessionShortcuts.source_commit + '/' + sessionShortcuts.source_path);
assert.equal(sessionShortcuts.sha256, createHash('sha256').update(sessionShortcutsSource, 'utf8').digest('hex'));
assert.equal(sessionShortcuts.size_bytes, Buffer.byteLength(sessionShortcutsSource, 'utf8'));
assert.doesNotMatch(sessionShortcutsSource, /^\s*import\s/m,
  'The verified remote Session Shortcuts module must be self-contained.');

const organizerContent = test.modules.find(module => module.id === 'organizer.content');
assert.ok(organizerContent);
assert.equal(organizerContent.version, '1.0.0');
assert.equal(organizerContent.api_version, 2);
assert.equal(organizerContent.parent_id, null);
assert.deepEqual(organizerContent.dependencies, []);
assert.deepEqual(organizerContent.permissions, ['host:window', 'host:document']);
assert.equal(organizerContent.enabled_by_default, true);
assert.equal(organizerContent.source_commit, '120f4e8ce4d5316a21e0ad3199069dcfd4954d0d');
assert.equal(organizerContent.source_path, 'modules/src/organizer-content.js');
assert.equal(organizerContent.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + organizerContent.source_commit + '/' + organizerContent.source_path);
assert.equal(organizerContent.sha256, createHash('sha256').update(organizerContentSource, 'utf8').digest('hex'));
assert.equal(organizerContent.size_bytes, Buffer.byteLength(organizerContentSource, 'utf8'));
assert.doesNotMatch(organizerContentSource, /^\s*import\s/m,
  'The verified remote Organizer module must be self-contained.');

const galleryHome = test.modules.find(module => module.id === 'gallery.home');
assert.ok(galleryHome);
assert.equal(galleryHome.version, '1.1.21');
assert.equal(galleryHome.api_version, 2);
assert.equal(galleryHome.parent_id, null);
assert.deepEqual(galleryHome.dependencies, []);
assert.deepEqual(galleryHome.permissions, ['host:window', 'host:document']);
assert.equal(galleryHome.enabled_by_default, true);
assert.match(galleryHome.source_commit, /^[a-f0-9]{40}$/);
assert.equal(galleryHome.source_path, 'modules/src/gallery-home.js');
assert.equal(galleryHome.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + galleryHome.source_commit + '/' + galleryHome.source_path);
assert.equal(galleryHome.sha256, createHash('sha256').update(galleryHomeSource, 'utf8').digest('hex'));
assert.equal(galleryHome.size_bytes, Buffer.byteLength(galleryHomeSource, 'utf8'));
assert.doesNotMatch(galleryHomeSource, /^\s*import\s/m,
  'The verified remote Gallery Home module must be self-contained.');

const chatFade = test.modules.find(module => module.id === 'chat.fade');
assert.ok(chatFade);
assert.equal(chatFade.version, '1.0.1');
assert.equal(chatFade.api_version, 2);
assert.equal(chatFade.parent_id, null);
assert.deepEqual(chatFade.dependencies, []);
assert.deepEqual(chatFade.permissions, ['host:window', 'host:document']);
assert.equal(chatFade.enabled_by_default, true);
assert.equal(chatFade.source_commit, '8caed4536235e1c1de87b66ee26a994b38b04a7d');
assert.equal(chatFade.source_path, 'modules/src/chat-fade.js');
assert.equal(chatFade.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + chatFade.source_commit + '/' + chatFade.source_path);
assert.equal(chatFade.sha256, createHash('sha256').update(chatFadeSource, 'utf8').digest('hex'));
assert.equal(chatFade.size_bytes, Buffer.byteLength(chatFadeSource, 'utf8'));
assert.doesNotMatch(chatFadeSource, /^\s*import\s/m,
  'The verified remote Chat Fade module must be self-contained.');

const chatScrollBottom = test.modules.find(module => module.id === 'chat.scroll-bottom');
assert.ok(chatScrollBottom);
assert.equal(chatScrollBottom.version, '1.0.1');
assert.equal(chatScrollBottom.api_version, 2);
assert.equal(chatScrollBottom.parent_id, null);
assert.deepEqual(chatScrollBottom.dependencies, []);
assert.deepEqual(chatScrollBottom.permissions, ['host:window', 'host:document']);
assert.equal(chatScrollBottom.enabled_by_default, true);
assert.equal(chatScrollBottom.source_commit, 'a593f2e006004f1e0c69ccdd0e8de1779273bca1');
assert.equal(chatScrollBottom.source_path, 'modules/src/chat-scroll-bottom.js');
assert.equal(chatScrollBottom.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + chatScrollBottom.source_commit + '/' + chatScrollBottom.source_path);
assert.equal(chatScrollBottom.sha256, createHash('sha256').update(chatScrollBottomSource, 'utf8').digest('hex'));
assert.equal(chatScrollBottom.size_bytes, Buffer.byteLength(chatScrollBottomSource, 'utf8'));
assert.doesNotMatch(chatScrollBottomSource, /^\s*import\s/m,
  'The verified remote Chat Scroll Bottom module must be self-contained.');


const sessionFloor = test.modules.find(module => module.id === 'session.floor');
assert.ok(session);
assert.equal(session.version, '1.0.0');
assert.equal(session.api_version, 2);
assert.equal(session.parent_id, null);
assert.deepEqual(session.dependencies, []);
assert.deepEqual(session.permissions, ['services:session-pages']);
assert.equal(session.enabled_by_default, true);
assert.match(session.source_commit, /^[a-f0-9]{40}$/);
assert.equal(session.source_path, 'modules/src/session-parent.js');
assert.equal(session.source_url,
  'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
  session.source_commit + '/' + session.source_path);
assert.equal(session.sha256, createHash('sha256').update(sessionParentSource, 'utf8').digest('hex'));
assert.equal(session.size_bytes, Buffer.byteLength(sessionParentSource, 'utf8'));

assert.ok(sessionFloor);
assert.equal(sessionFloor.version, '1.0.8');
assert.equal(sessionFloor.api_version, 2);
assert.equal(sessionFloor.parent_id, 'session');
assert.deepEqual(sessionFloor.dependencies, []);
assert.deepEqual(sessionFloor.permissions, ['services:session-pages', 'services:chat-context', 'host:window', 'host:document']);
assert.equal(sessionFloor.enabled_by_default, true);
assert.match(sessionFloor.source_commit, /^[a-f0-9]{40}$/);
assert.equal(sessionFloor.source_path, 'modules/src/session-floor.js');
assert.equal(sessionFloor.source_url,
  'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
  sessionFloor.source_commit + '/' + sessionFloor.source_path);
assert.equal(sessionFloor.sha256, createHash('sha256').update(sessionFloorSource, 'utf8').digest('hex'));
assert.equal(sessionFloor.size_bytes, Buffer.byteLength(sessionFloorSource, 'utf8'));
const sessionMask = test.modules.find(module => module.id === 'session.mask');
assert.ok(sessionMask);
assert.equal(sessionMask.version, '1.0.6');
assert.equal(sessionMask.api_version, 2);
assert.equal(sessionMask.parent_id, 'session');
assert.deepEqual(sessionMask.dependencies, []);
assert.deepEqual(sessionMask.permissions, ['services:session-pages', 'services:chat-context', 'host:window', 'host:document']);
assert.equal(sessionMask.enabled_by_default, true);
assert.match(sessionMask.source_commit, /^[a-f0-9]{40}$/);
assert.equal(sessionMask.source_path, 'modules/src/session-mask.js');
assert.equal(sessionMask.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + sessionMask.source_commit + '/' + sessionMask.source_path);
assert.equal(sessionMask.sha256, createHash('sha256').update(sessionMaskSource, 'utf8').digest('hex'));
assert.equal(sessionMask.size_bytes, Buffer.byteLength(sessionMaskSource, 'utf8'));

assert.deepEqual(stable.modules.map(module => module.id), ['session', 'session.floor'],
  'Legacy Stable manifest must retain only the Session parent and Floor child for Core v0.3.313 and earlier.');
const stableSession = stable.modules.find(module => module.id === 'session');
const stableSessionFloor = stable.modules.find(module => module.id === 'session.floor');
assert.ok(stableSession && stableSessionFloor);
assert.equal(stableSession.version, '1.0.0');
assert.equal(stableSessionFloor.version, '1.0.0',
  'The published legacy Stable Floor pin must remain unchanged independently of the Test candidate.');
const stableSessionMask = stableV2.modules.find(module => module.id === 'session.mask');
assert.ok(stableSessionMask);
assert.equal(stableSessionMask.version, '1.0.1', 'The published Stable mask pin must remain unchanged.');
assert.equal(sessionMask.version, '1.0.6', 'The Test channel may carry the newer Disguise candidate independently.');
assert.equal(sessionMask.api_version, stableSessionMask.api_version);
assert.equal(sessionMask.parent_id, stableSessionMask.parent_id);
assert.deepEqual(sessionMask.dependencies, stableSessionMask.dependencies);
assert.deepEqual(sessionMask.permissions, stableSessionMask.permissions);
assert.equal(sessionMask.enabled_by_default, stableSessionMask.enabled_by_default);
assert.equal(stableSessionMask.source_path, 'modules/src/session-mask.js');
function stablePinFromTest(module, pin) {
  return {
    ...module,
    version: pin.version,
    source_commit: pin.source_commit,
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/'
      + pin.source_commit + '/' + module.source_path,
    sha256: pin.sha256,
    size_bytes: pin.size_bytes,
  };
}
const stableV2GalleryHome = stablePinFromTest(galleryHome, {
  version: '1.1.20',
  source_commit: 'd79d03c9134d532134dc123793d94a13fb3be41b',
  sha256: 'ee24b0a04c3c7173b1329cffc3cd804dbbdc6372c8ee974a22035a3a5e1fb3e5',
  size_bytes: 148805,
});
const stableV2SessionCompanion = stablePinFromTest(sessionCompanion, {
  version: '1.0.3',
  source_commit: 'dc8cd0f4af74666a966885ddb71a642241805d90',
  sha256: '8b9288a153794f2f7148145037d81b16e3ada096c86a22c02897c7922d5c00c2',
  size_bytes: 109912,
});
const stableV2SessionShortcuts = stablePinFromTest(sessionShortcuts, {
  version: '2.4.6',
  source_commit: '1f6f897c8643703ffdcf9ec64c099d851cb0dac9',
  sha256: '19f4b9f54c3e89cf8dc992f4e2df01b89391bddc94479deb1873e2e70fc61ad6',
  size_bytes: 53236,
});
const stableV2SessionFloor = stablePinFromTest(sessionFloor, {
  version: '1.0.0',
  source_commit: 'a3af891d67b007ae61fd5739764ab098317c21bb',
  sha256: '7db028a0e6cfbe84bbf0096697944639f1b3650d77b539db37888f783a068c79',
  size_bytes: 60855,
});
const stableV2SessionMask = stablePinFromTest(sessionMask, {
  version: '1.0.1',
  source_commit: '2f40b10602d7c16ed1b7774b96f4767c51ef3803',
  sha256: 'a0f4f8682963a96b3bac90053cbee62b422e301fc61d1b5f2c54b57ad44b320a',
  size_bytes: 68595,
});
const stableV2ChatFade = stablePinFromTest(chatFade, {
  version: '1.0.0',
  source_commit: 'a66cb34bd8246d9b1bdc60671148d0f3742d587a',
  sha256: 'c8b34da8e21d95a9d68629536a4ec36c852f1813c5db0c4347682ee4c11ba407',
  size_bytes: 35558,
});
const stableV2ChatScrollBottom = stablePinFromTest(chatScrollBottom, {
  version: '1.0.0',
  source_commit: '670d9081eeb76ca2b07e4a1f73dce3162f06cd1f',
  sha256: '258ac4f40ebda8a70a07ecc70e4bc70831e29c9530bd8d46bf70e4051412276d',
  size_bytes: 12942,
});
assert.deepEqual(stableV2.modules, [
  session,
  stableV2SessionCompanion,
  stableV2SessionShortcuts,
  stableV2SessionFloor,
  stableV2SessionMask,
  organizerContent,
  stableV2GalleryHome,
  stableV2ChatFade,
  stableV2ChatScrollBottom,
], 'Stable API v2 must retain its published immutable pins; Test-only module upgrades must not alter Stable.');
assert.equal(stableV2.modules.some(module => module.id === 'session.shortcuts'), true,
  'Session Shortcuts is an approved production module in Stable API v2.');
assert.deepEqual(stableV2.modules.find(module => module.id === 'session.shortcuts'), stableV2SessionShortcuts);

assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
assert.equal(schema.$defs.module.required.includes('source_commit'), true);
assert.equal(schema.$defs.module.required.includes('sha256'), true);
assert.equal(schema.$defs.module.required.includes('size_bytes'), true);
assert.equal(schema.$defs.module.required.includes('dependencies'), true);
assert.equal(schema.$defs.module.required.includes('parent_id'), true);
assert.equal(schema.$defs.module.required.includes('permissions'), true);
assert.equal(schema.$defs.module.properties.source_url.pattern.includes('raw\\.githubusercontent\\.com'), true);

console.log('TLE module manifests passed: legacy Stable compatibility, nine approved Stable modules and all immutable Test-only pins are verified.');
