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
const organizerContentSource = read('modules/src/organizer-content.js');
const galleryHomeSource = read('modules/src/gallery-home-1.1.19.js');
const stableGalleryHomeSource = read('modules/src/gallery-home-1.1.1.js');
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
assert.equal(test.modules.length, 10, 'Test manifest must contain the existing nine modules plus Chat Scroll Bottom.');
assert.equal(new Set(test.modules.map(module => module.id)).size, test.modules.length,
  'Every independently versioned module must have a unique ID.');
for (const entry of test.modules) {
  assert.match(entry.version, /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/,
    entry.id + ': every module and child module must declare its own SemVer.');
}
const pilot = test.modules.find(module => module.id === 'avatar.hd');
const smoke = test.modules.find(module => module.id === 'core.services-smoke');
assert.equal(pilot.id, 'avatar.hd');
assert.equal(pilot.version, '1.0.0');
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
assert.equal(sessionCompanion.version, '1.0.2');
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
assert.equal(galleryHome.version, '1.1.19');
assert.equal(galleryHome.api_version, 2);
assert.equal(galleryHome.parent_id, null);
assert.deepEqual(galleryHome.dependencies, []);
assert.deepEqual(galleryHome.permissions, ['host:window', 'host:document']);
assert.equal(galleryHome.enabled_by_default, true);
assert.match(galleryHome.source_commit, /^[a-f0-9]{40}$/);
assert.equal(galleryHome.source_path, 'modules/src/gallery-home-1.1.19.js');
assert.equal(galleryHome.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + galleryHome.source_commit + '/' + galleryHome.source_path);
assert.equal(galleryHome.sha256, createHash('sha256').update(galleryHomeSource, 'utf8').digest('hex'));
assert.equal(galleryHome.size_bytes, Buffer.byteLength(galleryHomeSource, 'utf8'));
assert.match(galleryHomeSource, /async function selectCharacterForEditor\(getContext, targetIndex, expectedAvatar, waitForNativeCondition\)/);
assert.match(galleryHomeSource, /function getCharacterManagementDrawer\(\)/);
assert.match(galleryHomeSource, /function isCharacterManagementDrawerOpen\(\)/);
assert.match(galleryHomeSource, /function isCharacterManagementDrawerVisible\(\)/);
assert.ok(galleryHomeSource.includes("rightPanel.style.visibility = 'hidden'"));
assert.match(galleryHomeSource, /await openCharacterManagementDrawer\(waitForNativeCondition\)/,
  'The outer native character drawer must open before the selected-character header is clicked.');
assert.match(galleryHomeSource, /panel\?\.classList\?\.contains\('openDrawer'\)/,
  'Drawer readiness must check the native openDrawer state.');
assert.match(galleryHomeSource, /toggle\.click\(\)/,
  'Gallery Home must reuse the native drawer toggle.');
assert.match(galleryHomeSource, /nativeHeader\.click\(\)/,
  'The host native header handler opens the character editor form.');
assert.match(galleryHomeSource, /await fallbackContext\.selectCharacterById\(resolvedIndex, \{ switchMenu: true \}\)/,
  'The supported context API remains as a compatibility fallback.');
assert.match(galleryHomeSource, /isCharacterManagementDrawerVisible\(\)/,
  'Editor readiness must include actual outer drawer visibility.');
assert.ok(!galleryHomeSource.includes("importHostModule('/script.js')"),
  'Gallery Home must not re-import the cyclic host entry module from its Blob context.');
assert.doesNotMatch(galleryHomeSource, /^\s*import\s/m,
  'The verified remote Gallery Home module must be self-contained.');
assert.doesNotMatch(galleryHomeSource, /freesia-gallery-character-edit-button/,
  'The record detail no longer exposes a character-editor jump button.');
assert.match(galleryHomeSource, /fa-solid fa-star fav_on freesia-gallery-detail-favorite/,
  'Favorite state reuses the native golden star class.');
assert.match(galleryHomeSource, /async function openCharacterDescriptionEditor\(character, preview\)/);
assert.match(galleryHomeSource, /context\.POPUP_TYPE\.INPUT/);
assert.match(galleryHomeSource, /\/api\/characters\/merge-attributes/);
assert.match(galleryHomeSource, /freesia-gallery-description-edit \{ position: absolute;/,
  'The description editor control overlays the existing row.');
assert.doesNotMatch(galleryHomeSource, /freesia-gallery-character-link/,
  'The character name remains passive.');

const stableGalleryHome = stableV2.modules.find(module => module.id === 'gallery.home');
assert.ok(stableGalleryHome);
assert.equal(stableGalleryHome.version, '1.1.1');
assert.equal(stableGalleryHome.api_version, 2);
assert.equal(stableGalleryHome.parent_id, null);
assert.deepEqual(stableGalleryHome.dependencies, []);
assert.deepEqual(stableGalleryHome.permissions, ['host:window', 'host:document']);
assert.equal(stableGalleryHome.enabled_by_default, true);
assert.equal(stableGalleryHome.source_commit, 'caefcd5edd39c80ccbe12801bdf7a20f0d29f48a');
assert.equal(stableGalleryHome.source_path, 'modules/src/gallery-home-1.1.1.js');
assert.equal(stableGalleryHome.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + stableGalleryHome.source_commit + '/' + stableGalleryHome.source_path);
assert.equal(stableGalleryHome.sha256, createHash('sha256').update(stableGalleryHomeSource, 'utf8').digest('hex'));
assert.equal(stableGalleryHome.size_bytes, Buffer.byteLength(stableGalleryHomeSource, 'utf8'));
assert.notEqual(stableGalleryHome.source_commit, galleryHome.source_commit,
  'Stable must retain its immutable Gallery Home pin while Test advances independently.');

const chatFade = test.modules.find(module => module.id === 'chat.fade');
assert.ok(chatFade);
assert.equal(chatFade.version, '1.0.0');
assert.equal(chatFade.api_version, 2);
assert.equal(chatFade.parent_id, null);
assert.deepEqual(chatFade.dependencies, []);
assert.deepEqual(chatFade.permissions, ['host:window', 'host:document']);
assert.equal(chatFade.enabled_by_default, true);
assert.equal(chatFade.source_commit, 'a66cb34bd8246d9b1bdc60671148d0f3742d587a');
assert.equal(chatFade.source_path, 'modules/src/chat-fade.js');
assert.equal(chatFade.source_url, 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + chatFade.source_commit + '/' + chatFade.source_path);
assert.equal(chatFade.sha256, createHash('sha256').update(chatFadeSource, 'utf8').digest('hex'));
assert.equal(chatFade.size_bytes, Buffer.byteLength(chatFadeSource, 'utf8'));
assert.doesNotMatch(chatFadeSource, /^\s*import\s/m,
  'The verified remote Chat Fade module must be self-contained.');

const chatScrollBottom = test.modules.find(module => module.id === 'chat.scroll-bottom');
assert.ok(chatScrollBottom);
assert.equal(chatScrollBottom.version, '1.0.0');
assert.equal(chatScrollBottom.api_version, 2);
assert.equal(chatScrollBottom.parent_id, null);
assert.deepEqual(chatScrollBottom.dependencies, []);
assert.deepEqual(chatScrollBottom.permissions, ['host:window', 'host:document']);
assert.equal(chatScrollBottom.enabled_by_default, true);
assert.equal(chatScrollBottom.source_commit, '670d9081eeb76ca2b07e4a1f73dce3162f06cd1f');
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
assert.equal(sessionFloor.version, '1.0.0');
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
assert.equal(sessionMask.version, '1.0.0');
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

assert.deepEqual(stable.modules, [session, sessionFloor],
  'Legacy Stable manifest must remain compatible with Core v0.3.313 and earlier.');
assert.deepEqual(stableV2.modules, [session, sessionCompanion, sessionFloor, sessionMask, organizerContent, stableGalleryHome, chatFade, chatScrollBottom],
  'Stable API v2 must retain its own immutable pins for the approved production modules, independently of newer Test-channel module versions.');

assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
assert.equal(schema.$defs.module.required.includes('source_commit'), true);
assert.equal(schema.$defs.module.required.includes('sha256'), true);
assert.equal(schema.$defs.module.required.includes('size_bytes'), true);
assert.equal(schema.$defs.module.required.includes('dependencies'), true);
assert.equal(schema.$defs.module.required.includes('parent_id'), true);
assert.equal(schema.$defs.module.required.includes('permissions'), true);
assert.equal(schema.$defs.module.properties.source_url.pattern.includes('raw\\.githubusercontent\\.com'), true);

console.log('TLE module manifests passed: legacy Stable compatibility, eight independently pinned Stable modules, Test Gallery Home update and Test-only Avatar/Smoke pins are verified.');
