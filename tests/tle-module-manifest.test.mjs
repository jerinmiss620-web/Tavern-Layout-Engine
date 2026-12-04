import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFileSync(path.join(root, relative), 'utf8');
const raw = commit => 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + commit + '/';

function readPinnedSource(entry) {
  try {
    return execFileSync('git', ['show', entry.source_commit + ':' + entry.source_path], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    // A shallow CI checkout may not contain historical immutable objects.
    // The remote release verifier checks those exact bytes separately.
    return null;
  }
}

const legacyStable = JSON.parse(read('modules/stable.json'));
const stable = JSON.parse(read('modules/stable-v2.json'));
const test = JSON.parse(read('modules/test.json'));
const schema = JSON.parse(read('modules/manifest.schema.json'));

assert.equal(legacyStable.schema_version, 1);
assert.equal(legacyStable.project, 'Tavern Layout Engine');
assert.equal(legacyStable.channel, 'stable');
assert.deepEqual(legacyStable.modules.map(module => module.id), ['session', 'session.floor'],
  'Legacy Stable must retain the pre-API-v2 Session compatibility pins.');

assert.equal(stable.schema_version, 1);
assert.equal(stable.project, 'Tavern Layout Engine');
assert.equal(stable.channel, 'stable');
assert.equal(stable.core_api_version, 2);
assert.equal(test.schema_version, 1);
assert.equal(test.project, 'Tavern Layout Engine');
assert.equal(test.channel, 'test');
assert.equal(test.core_api_version, 2);

const expectedTestIds = [
  'avatar.hd',
  'core.services-smoke',
  'session',
  'session.companion',
  'session.shortcuts',
  'session.floor',
  'session.mask',
  'organizer.content',
  'gallery.home',
  'chat.fade',
  'chat.scroll-bottom',
  'organizer.resources',
];
const actualTestIds = test.modules.map(module => module.id);
assert.equal(new Set(actualTestIds).size, actualTestIds.length, 'Test manifest module IDs must be unique.');
for (const id of expectedTestIds) assert.ok(actualTestIds.includes(id), 'Missing established Test module: ' + id);

const moduleContracts = {
  'avatar.hd': {
    api_version: 1, parent_id: null, permissions: ['host:script-window', 'host:window', 'host:document'],
  },
  'core.services-smoke': {
    api_version: 2, parent_id: null, permissions: ['services:chat-context', 'services:resource-catalog'],
  },
  session: {
    api_version: 2, parent_id: null, permissions: ['services:session-pages'],
  },
  'session.companion': {
    api_version: 2, parent_id: 'session',
    permissions: ['services:session-pages', 'services:chat-context', 'services:resource-catalog', 'services:quick-ui', 'host:window', 'host:document'],
  },
  'session.shortcuts': {
    api_version: 2, parent_id: null, permissions: ['services:native-navigation', 'host:window', 'host:document'],
  },
  'session.floor': {
    api_version: 2, parent_id: 'session',
    permissions: ['services:session-pages', 'services:chat-context', 'host:window', 'host:document'],
  },
  'session.mask': {
    api_version: 2, parent_id: 'session',
    permissions: ['services:session-pages', 'services:chat-context', 'host:window', 'host:document'],
  },
  'organizer.content': {
    api_version: 2, parent_id: null, permissions: ['host:window', 'host:document'],
  },
  'gallery.home': {
    api_version: 2, parent_id: null, permissions: ['host:window', 'host:document'],
  },
  'chat.fade': {
    api_version: 2, parent_id: null, permissions: ['host:window', 'host:document'],
  },
  'chat.scroll-bottom': {
    api_version: 2, parent_id: null, permissions: ['host:window', 'host:document'],
  },
  'organizer.resources': {
    api_version: 2, parent_id: null, permissions: ['host:window', 'host:document'],
  },
  organizer: {
    api_version: 2, parent_id: null,
    permissions: [], dependencies: ['organizer.resources', 'organizer.content'],
  },
};

const testById = new Map();
for (const entry of test.modules) {
  assert.ok(!testById.has(entry.id), 'Duplicate Test module id: ' + entry.id);
  testById.set(entry.id, entry);
  const contract = moduleContracts[entry.id];
  assert.ok(contract, 'Missing explicit module contract test for ' + entry.id);
  assert.match(entry.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  assert.equal(entry.settings_schema_version, 1);
  assert.match(entry.source_commit, /^[a-f0-9]{40}$/);
  assert.match(entry.source_path, /^modules\/src\/[a-z0-9-]+\.js$/);
  assert.equal(entry.source_url, raw(entry.source_commit) + entry.source_path);
  assert.match(entry.sha256, /^[a-f0-9]{64}$/);
  assert.ok(Number.isSafeInteger(entry.size_bytes) && entry.size_bytes > 0);
  assert.deepEqual(entry.dependencies, contract.dependencies || [], entry.id + ': dependency contract');
  assert.equal(entry.enabled_by_default, true);
  assert.ok(existsSync(path.join(root, entry.source_path)), entry.id + ': current source entry is missing');

  assert.equal(entry.api_version, contract.api_version, entry.id + ': API version');
  assert.equal(entry.parent_id, contract.parent_id, entry.id + ': parent module');
  assert.deepEqual(entry.permissions, contract.permissions, entry.id + ': permission contract');

  const pinnedSource = readPinnedSource(entry);
  if (pinnedSource !== null) {
    const bytes = Buffer.from(pinnedSource, 'utf8');
    assert.equal(bytes.byteLength, entry.size_bytes, entry.id + ': immutable source byte size');
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256,
      entry.id + ': immutable source SHA-256');
  }
}

const stableIds = [
  'session',
  'session.companion',
  'session.shortcuts',
  'session.floor',
  'session.mask',
  'organizer.content',
  'gallery.home',
  'chat.fade',
  'chat.scroll-bottom',
];
assert.deepEqual(stable.modules.map(module => module.id), stableIds,
  'Stable API v2 must contain the approved production set and exclude Test-only modules.');

const stablePins = {
  session: {
    version: '1.0.0',
    source_commit: 'b96648e2e515de84b9e6fee3bd0cd7ae397bfc1f',
    sha256: '7e8d301ad13e37f5fb6bf4b5215a5580c084574e18401c9ad98ac0dd1b09e3e1',
    size_bytes: 721,
  },
  'session.companion': {
    version: '1.0.9',
    source_commit: 'b538390719b8f8160d96c928fc7fe3fa2f4779ff',
    sha256: 'ca6681607a37509bca577388160e0f064292c4c4d618458c2caa430eca74547b',
    size_bytes: 113634,
  },
  'session.shortcuts': {
    version: '2.4.8',
    source_commit: '253fc8ce3b50674937ab126593f191f9aa8b06a5',
    sha256: '871f8c9399fe552ff9da6fcbec62ac62fe3d4184e15563e7de54ffa7b9157db2',
    size_bytes: 54329,
  },
  'session.floor': {
    version: '1.0.11',
    source_commit: '50943f3a61365d0078d6950f4d2cc172fd5b7e33',
    sha256: '0f8e3e8916d0bdbdc35fe6fdb84143e77a5a12c3a2cba0bc9b666b36abc39786',
    size_bytes: 85007,
  },
  'session.mask': {
    version: '1.0.6',
    source_commit: '77e04b61cdd41a0d8441083e71c9aea9d40d7eb7',
    sha256: '95a3e82b7b95c6259553eeb94768f61998363586fd53933d290d6acae0ef4a07',
    size_bytes: 78146,
  },
  'organizer.content': {
    version: '1.0.0',
    source_commit: '120f4e8ce4d5316a21e0ad3199069dcfd4954d0d',
    sha256: '97141892ebefa779fa2966527b1facdfcacc35bdfe50639a1a87e48d790586bd',
    size_bytes: 144091,
  },
  'gallery.home': {
    version: '1.1.21',
    source_commit: '39974735075367cbc55314f7f6d11ae0eb28572b',
    sha256: '84442d7a621f55e85c1387c6443b5ae36d61e64f5743bf9264eed5f9022199ee',
    size_bytes: 148938,
  },
  'chat.fade': {
    version: '1.0.1',
    source_commit: '8caed4536235e1c1de87b66ee26a994b38b04a7d',
    sha256: 'ef8616274cde51bf690a8c3b93b684cc516c9ec5a9b9ec6880d9ae38dece7b54',
    size_bytes: 36074,
  },
  'chat.scroll-bottom': {
    version: '1.0.1',
    source_commit: 'a593f2e006004f1e0c69ccdd0e8de1779273bca1',
    sha256: 'c14bb45e3b2bb1b557c9ef9b10bf2a728090441f23dd1937b202834aab20e8d1',
    size_bytes: 13443,
  },
};

for (const entry of stable.modules) {
  const testEntry = testById.get(entry.id);
  const pin = stablePins[entry.id];
  assert.ok(testEntry && pin, 'Missing Stable/Test contract or immutable pin for ' + entry.id);
  for (const field of [
    'name', 'api_version', 'settings_schema_version', 'source_path',
    'parent_id', 'dependencies', 'permissions', 'enabled_by_default',
  ]) {
    assert.deepEqual(entry[field], testEntry[field], entry.id + ': Stable/Test contract field ' + field);
  }
  for (const field of ['version', 'source_commit', 'sha256', 'size_bytes']) {
    assert.equal(entry[field], pin[field], entry.id + ': Stable immutable pin field ' + field);
  }
  assert.equal(entry.source_url, raw(entry.source_commit) + entry.source_path,
    entry.id + ': Stable immutable URL');
}

assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
assert.equal(schema.$defs.module.required.includes('source_commit'), true);
assert.equal(schema.$defs.module.required.includes('sha256'), true);
assert.equal(schema.$defs.module.required.includes('size_bytes'), true);
assert.equal(schema.$defs.module.required.includes('dependencies'), true);
assert.equal(schema.$defs.module.required.includes('parent_id'), true);
assert.equal(schema.$defs.module.required.includes('permissions'), true);
assert.equal(schema.$defs.module.properties.source_url.pattern.includes('raw\\.githubusercontent\\.com'), true);

console.log('TLE module manifests passed: Test pins are version-independent, Stable pins remain immutable, and all module contracts are verified.');
