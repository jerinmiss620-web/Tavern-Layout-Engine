import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFileSync(path.join(root, relative), 'utf8');
const manifest = JSON.parse(read('latest.json'));
const stableModules = JSON.parse(read('modules/stable-v2.json'));
const legacyModules = JSON.parse(read('modules/stable.json'));
const testModules = JSON.parse(read('modules/test.json'));
const remote = process.argv.includes('--remote');

assert.equal(manifest.schema_version, 1, 'Unsupported stable manifest schema');
assert.equal(manifest.project, 'Tavern Layout Engine');
assert.equal(manifest.channel, 'stable');
assert.equal(manifest.latest_version, manifest.release?.version, 'Stable version fields differ');

assert.equal(stableModules.schema_version, 1);
assert.equal(stableModules.project, 'Tavern Layout Engine');
assert.equal(stableModules.channel, 'stable');
assert.equal(stableModules.core_api_version, 2);
assert.deepEqual(legacyModules.modules.map(module => module.id), ['session', 'session.floor'],
  'Legacy modules/stable.json must remain compatible with Core v0.3.313 and earlier.');
const stableModuleIds = [
  'session', 'session.companion', 'session.shortcuts', 'session.floor', 'session.mask',
  'organizer.content', 'gallery.home', 'chat.fade', 'chat.scroll-bottom',
];
assert.deepEqual(stableModules.modules.map(module => module.id), stableModuleIds,
  'Stable API v2 must contain the complete approved production module set and exclude Test-only modules.');
const immutableTestUpgrades = {
  'session.companion': {
    version: '1.0.3',
    source_commit: 'dc8cd0f4af74666a966885ddb71a642241805d90',
    sha256: '8b9288a153794f2f7148145037d81b16e3ada096c86a22c02897c7922d5c00c2',
    size_bytes: 109912,
  },
  'session.shortcuts': {
    version: '2.4.6',
    source_commit: '1f6f897c8643703ffdcf9ec64c099d851cb0dac9',
    sha256: '19f4b9f54c3e89cf8dc992f4e2df01b89391bddc94479deb1873e2e70fc61ad6',
    size_bytes: 53236,
  },
  'session.floor': {
    version: '1.0.0',
    source_commit: 'a3af891d67b007ae61fd5739764ab098317c21bb',
    sha256: '7db028a0e6cfbe84bbf0096697944639f1b3650d77b539db37888f783a068c79',
    size_bytes: 60855,
  },
  'session.mask': {
    version: '1.0.1',
    source_commit: '2f40b10602d7c16ed1b7774b96f4767c51ef3803',
    sha256: 'a0f4f8682963a96b3bac90053cbee62b422e301fc61d1b5f2c54b57ad44b320a',
    size_bytes: 68595,
  },
  'gallery.home': {
    version: '1.1.20',
    source_commit: 'd79d03c9134d532134dc123793d94a13fb3be41b',
    sha256: 'ee24b0a04c3c7173b1329cffc3cd804dbbdc6372c8ee974a22035a3a5e1fb3e5',
    size_bytes: 148805,
  },
  'chat.fade': {
    version: '1.0.0',
    source_commit: 'a66cb34bd8246d9b1bdc60671148d0f3742d587a',
    sha256: 'c8b34da8e21d95a9d68629536a4ec36c852f1813c5db0c4347682ee4c11ba407',
    size_bytes: 35558,
  },
  'chat.scroll-bottom': {
    version: '1.0.0',
    source_commit: '670d9081eeb76ca2b07e4a1f73dce3162f06cd1f',
    sha256: '258ac4f40ebda8a70a07ecc70e4bc70831e29c9530bd8d46bf70e4051412276d',
    size_bytes: 12942,
  },
};
for (const entry of stableModules.modules) {
  const testEntry = testModules.modules.find(module => module.id === entry.id);
  assert.ok(testEntry, 'Stable module must exist in the verified Test manifest: ' + entry.id);
  const immutablePin = immutableTestUpgrades[entry.id];
  if (immutablePin) {
    assert.equal(entry.version, immutablePin.version, 'Stable module version pin changed: ' + entry.id);
    assert.equal(entry.source_commit, immutablePin.source_commit, 'Stable module Commit pin changed: ' + entry.id);
    assert.equal(entry.sha256, immutablePin.sha256, 'Stable module hash pin changed: ' + entry.id);
    assert.equal(entry.size_bytes, immutablePin.size_bytes, 'Stable module size pin changed: ' + entry.id);
    assert.equal(entry.source_url,
      'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/'
        + immutablePin.source_commit + '/' + entry.source_path,
      'Stable module URL must pin its immutable Commit and source path: ' + entry.id);
    for (const field of [
      'name', 'api_version', 'settings_schema_version', 'source_path',
      'parent_id', 'dependencies', 'permissions', 'enabled_by_default',
    ]) {
      assert.deepEqual(entry[field], testEntry[field],
        'Stable/Test module contract differs: ' + entry.id + '.' + field);
    }
  } else {
    assert.deepEqual(entry, testEntry, 'Unchanged Stable module must retain its exact Test pin: ' + entry.id);
    const moduleSource = read(entry.source_path);
    assert.equal(Buffer.byteLength(moduleSource, 'utf8'), entry.size_bytes,
      'Stable module byte size mismatch: ' + entry.id);
    assert.equal(createHash('sha256').update(moduleSource, 'utf8').digest('hex'), entry.sha256,
      'Stable module SHA-256 mismatch: ' + entry.id);
  }
  assert.equal(entry.source_url,
    'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + entry.source_commit + '/' + entry.source_path,
    'Stable module URL must pin its exact Commit and source path: ' + entry.id);
}


const release = manifest.release;
assert.match(release.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
assert.equal(release.source_path, `releases/v${release.version}/TLE.js`);
assert.match(release.source_commit, /^[a-f0-9]{40}$/);
assert.match(release.sha256, /^[a-f0-9]{64}$/);
assert.ok(Number.isSafeInteger(release.size_bytes) && release.size_bytes > 0);
assert.ok(release.changelog_path, 'Missing release changelog path');
assert.ok(existsSync(path.join(root, release.changelog_path)), 'Release changelog does not exist');

const sourceUrl = new URL(release.source_url);
assert.equal(sourceUrl.protocol, 'https:');
assert.equal(sourceUrl.hostname, 'raw.githubusercontent.com');
assert.equal(sourceUrl.username, '');
assert.equal(sourceUrl.password, '');
assert.equal(sourceUrl.search, '');
assert.equal(sourceUrl.hash, '');
assert.equal(
  sourceUrl.pathname,
  `/jerinmiss620-web/Tavern-Layout-Engine/${release.source_commit}/${release.source_path}`,
  'Stable source URL does not match repository, commit and path'
);

function verifySource(source, label) {
  const bytes = Buffer.from(source, 'utf8');
  assert.equal(bytes.byteLength, release.size_bytes, label + ': UTF-8 byte-size mismatch');
  const hash = createHash('sha256').update(bytes).digest('hex');
  assert.equal(hash, release.sha256, label + ': SHA-256 mismatch');
  new vm.Script(source, { filename: release.source_path });
  return hash;
}

const localSource = read(release.source_path);
const localHash = verifySource(localSource, 'Local source');

if (remote) {
  const remoteRef = process.env.GITHUB_HEAD_REF || 'main';
  const remoteBase = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + remoteRef + '/';
  // Raw GitHub can briefly serve a cached branch manifest after a rapid sequence
  // of commits. A cache-busting query keeps PR verification pinned to this head.
  const manifestUrl = remoteBase + 'latest.json?_tle=' + Date.now();
  const manifestResponse = await fetch(manifestUrl, { cache: 'no-store' });
  assert.ok(manifestResponse.ok, 'Could not fetch remote latest.json: HTTP ' + manifestResponse.status);
  const remoteManifest = await manifestResponse.json();
  assert.deepEqual(remoteManifest, manifest, 'Remote stable manifest differs from local latest.json');

  const sourceResponse = await fetch(release.source_url, { cache: 'no-store' });
  assert.ok(sourceResponse.ok, 'Could not fetch pinned source: HTTP ' + sourceResponse.status);
  const remoteSource = await sourceResponse.text();
  const remoteHash = verifySource(remoteSource, 'Remote source');
  assert.equal(remoteHash, localHash, 'Local and remote source hashes differ');

  const moduleManifestResponse = await fetch(
    remoteBase + 'modules/stable-v2.json?_tle=' + Date.now(),
    { cache: 'no-store' },
  );
  assert.ok(moduleManifestResponse.ok, 'Could not fetch remote Stable API v2 module manifest');
  assert.deepEqual(await moduleManifestResponse.json(), stableModules,
    'Remote Stable API v2 module manifest differs from the local pinned manifest.');
  for (const entry of stableModules.modules) {
    const response = await fetch(entry.source_url, { cache: 'no-store' });
    assert.ok(response.ok, 'Could not fetch Stable module ' + entry.id + ': HTTP ' + response.status);
    const source = await response.text();
    assert.equal(Buffer.byteLength(source, 'utf8'), entry.size_bytes, 'Remote module byte size mismatch: ' + entry.id);
    assert.equal(createHash('sha256').update(source, 'utf8').digest('hex'), entry.sha256,
      'Remote module SHA-256 mismatch: ' + entry.id);
  }
}

console.log(
  'Stable release verification passed: TLE v' + release.version +
  ', ' + release.size_bytes + ' UTF-8 bytes, SHA-256 ' + localHash +
  (remote ? ' (local + remote).' : ' (local).')
);
