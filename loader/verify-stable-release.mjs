import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFileSync(path.join(root, relative), 'utf8');
const manifest = JSON.parse(read('channels/stable.json'));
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
  const manifestUrl = remoteBase + 'channels/stable.json?_tle=' + Date.now();
  const manifestResponse = await fetch(manifestUrl, { cache: 'no-store' });
  assert.ok(manifestResponse.ok, 'Could not fetch remote channels/stable.json: HTTP ' + manifestResponse.status);
  const remoteManifest = await manifestResponse.json();
  assert.deepEqual(remoteManifest, manifest, 'Remote stable manifest differs from local channels/stable.json');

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
