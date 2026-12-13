import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
const pinnedSource = async sourcePath => {
  const record = test.modules.find(module => module.source_path === sourcePath);
  assert.ok(record, 'Test manifest missing source record for ' + sourcePath);
  const url = new URL(record.source_url);
  assert.equal(url.hostname, 'raw.githubusercontent.com',
    'Pinned module sources must be fetched from raw.githubusercontent.com.');
  assert.equal(url.pathname,
    '/jerinmiss620-web/Tavern-Layout-Engine/' + record.source_commit + '/' + record.source_path);
  const response = await fetch(url);
  assert.equal(response.status, 200,
    'Pinned module source is not remotely available: ' + record.source_url);
  return response.text();
};

// Module manifests pin immutable source commits. Verify the actual remote pinned bytes, not a moving working-tree copy or a locally available Git object.
const moduleSource = await pinnedSource('modules/src/hd-avatar-engine.js');
const smokeSource = await pinnedSource('modules/src/core-services-smoke.js');
const sessionParentSource = await pinnedSource('modules/src/session-parent.js');
const sessionFloorSource = await pinnedSource('modules/src/session-floor.js');
const sessionMaskSource = await pinnedSource('modules/src/session-mask.js');
const sessionCompanionSource = await pinnedSource('modules/src/session-companion.js');
const sessionShortcutsSource = await pinnedSource('modules/src/session-shortcuts.js');
const organizerContentSource = await pinnedSource('modules/src/organizer-content.js');
const organizerResourcesSource = await pinnedSource('modules/src/organizer-resources.js');
const organizerSource = await pinnedSource('modules/src/organizer.js');
const galleryHomeSource = await pinnedSource('modules/src/gallery-home.js');
const chatFadeSource = await pinnedSource('modules/src/chat-fade.js');
const chatScrollBottomSource = await pinnedSource('modules/src/chat-scroll-bottom.js');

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
assert.equal(test.modules.length, 13, 'Test manifest must include all pinned modules, including the Organizer parent and Resources package.');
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

const organizerResources = test.modules.find(module => module.id === 'organizer.resources');
assert.ok(organizerResources);
assert.equal(organizerResources.version, '1.1.0');
assert.equal(organizerResources.api_version, 2);
assert.equal(organizerResources.parent_id, null);
assert.deepEqual(organizerResources.dependencies, []);
assert.deepEqual(organizerResources.permissions, ['host:window', 'host:document']);
assert.equal(organizerResources.enabled_by_default, true);
assert.equal(organizerResources.source_commit, 'a6ac0cba20aa49160de8452e21217b8bccd8d97b');
assert.equal(organizerResources.source_path, 'modules/src/organizer-resources.js');
assert.equal(organizerResources.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + organizerResources.source_commit + '/' + organizerResources.source_path);
assert.equal(organizerResources.sha256, createHash('sha256').update(organizerResourcesSource, 'utf8').digest('hex'));
assert.equal(organizerResources.size_bytes, Buffer.byteLength(organizerResourcesSource, 'utf8'));
assert.doesNotMatch(organizerResourcesSource, /^\\s*import\\s/m,
  'The verified remote Organizer Resources module must be self-contained.');

const organizer = test.modules.find(module => module.id === 'organizer');
assert.ok(organizer);
assert.equal(organizer.version, '1.0.0');
assert.equal(organizer.api_version, 2);
assert.equal(organizer.settings_schema_version, 1);
assert.equal(organizer.parent_id, null);
assert.deepEqual(organizer.dependencies, ['organizer.resources', 'organizer.content']);
assert.deepEqual(organizer.permissions, []);
assert.equal(organizer.enabled_by_default, true);
assert.equal(organizer.source_commit, 'e483209fea233b72f7752a3e840247e9e8413b4c');
assert.equal(organizer.source_path, 'modules/src/organizer.js');
assert.equal(organizer.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + organizer.source_commit + '/' + organizer.source_path);
assert.equal(organizer.sha256, createHash('sha256').update(organizerSource, 'utf8').digest('hex'));
assert.equal(organizer.size_bytes, Buffer.byteLength(organizerSource, 'utf8'));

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
assert.equal(sessionFloor.version, '1.0.11');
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
assert.equal(stableSessionMask.version, '1.0.6', 'The promoted Stable mask pin must remain immutable.');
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
  version: '1.1.21',
  source_commit: '39974735075367cbc55314f7f6d11ae0eb28572b',
  sha256: '84442d7a621f55e85c1387c6443b5ae36d61e64f5743bf9264eed5f9022199ee',
  size_bytes: 148938,
});
const stableV2SessionCompanion = stablePinFromTest(sessionCompanion, {
  version: '1.0.9',
  source_commit: 'b538390719b8f8160d96c928fc7fe3fa2f4779ff',
  sha256: 'ca6681607a37509bca577388160e0f064292c4c4d618458c2caa430eca74547b',
  size_bytes: 113634,
});
const stableV2SessionShortcuts = stablePinFromTest(sessionShortcuts, {
  version: '2.4.8',
  source_commit: '253fc8ce3b50674937ab126593f191f9aa8b06a5',
  sha256: '871f8c9399fe552ff9da6fcbec62ac62fe3d4184e15563e7de54ffa7b9157db2',
  size_bytes: 54329,
});
const stableV2SessionFloor = stablePinFromTest(sessionFloor, {
  version: '1.0.11',
  source_commit: '50943f3a61365d0078d6950f4d2cc172fd5b7e33',
  sha256: '0f8e3e8916d0bdbdc35fe6fdb84143e77a5a12c3a2cba0bc9b666b36abc39786',
  size_bytes: 85007,
});
const stableV2SessionMask = stablePinFromTest(sessionMask, {
  version: '1.0.6',
  source_commit: '77e04b61cdd41a0d8441083e71c9aea9d40d7eb7',
  sha256: '95a3e82b7b95c6259553eeb94768f61998363586fd53933d290d6acae0ef4a07',
  size_bytes: 78146,
});
const stableV2ChatFade = stablePinFromTest(chatFade, {
  version: '1.0.1',
  source_commit: '8caed4536235e1c1de87b66ee26a994b38b04a7d',
  sha256: 'ef8616274cde51bf690a8c3b93b684cc516c9ec5a9b9ec6880d9ae38dece7b54',
  size_bytes: 36074,
});
const stableV2ChatScrollBottom = stablePinFromTest(chatScrollBottom, {
  version: '1.0.1',
  source_commit: 'a593f2e006004f1e0c69ccdd0e8de1779273bca1',
  sha256: 'c14bb45e3b2bb1b557c9ef9b10bf2a728090441f23dd1937b202834aab20e8d1',
  size_bytes: 13443,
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
