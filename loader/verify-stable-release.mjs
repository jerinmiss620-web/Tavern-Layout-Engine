import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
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
  'session', 'session.companion', 'session.floor', 'session.mask',
  'organizer.content', 'gallery.home', 'chat.fade', 'chat.scroll-bottom',
];
assert.deepEqual(stableModules.modules.map(module => module.id), stableModuleIds,
  'Stable API v2 must contain the complete approved production module set and exclude Test-only modules.');
function compareSemver(left, right) {
  const parse = value => {
    const match = String(value || '').match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
    assert.ok(match, 'Invalid module SemVer: ' + value);
    return {
      core: match.slice(1, 4).map(Number),
      prerelease: match[4] ? match[4].split('.') : null,
    };
  };
  const a = parse(left);
  const b = parse(right);
  for (let i = 0; i < 3; i++) {
    if (a.core[i] !== b.core[i]) return a.core[i] > b.core[i] ? 1 : -1;
  }
  if (!a.prerelease && !b.prerelease) return 0;
  if (!a.prerelease) return 1;
  if (!b.prerelease) return -1;
  const count = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < count; i++) {
    if (a.prerelease[i] == null) return -1;
    if (b.prerelease[i] == null) return 1;
    const leftNumeric = /^\d+$/.test(a.prerelease[i]);
    const rightNumeric = /^\d+$/.test(b.prerelease[i]);
    if (leftNumeric && rightNumeric) {
      const diff = Number(a.prerelease[i]) - Number(b.prerelease[i]);
      if (diff) return diff > 0 ? 1 : -1;
    } else if (leftNumeric !== rightNumeric) {
      return leftNumeric ? -1 : 1;
    } else if (a.prerelease[i] !== b.prerelease[i]) {
      return a.prerelease[i] > b.prerelease[i] ? 1 : -1;
    }
  }
  return 0;
}
for (const entry of stableModules.modules) {
  const testEntry = testModules.modules.find(module => module.id === entry.id);
  assert.ok(testEntry, 'Stable module must exist in the verified Test manifest: ' + entry.id);
  assert.match(entry.source_commit, /^[a-f0-9]{40}$/, 'Stable module source commit must be immutable: ' + entry.id);
  assert.match(entry.sha256, /^[a-f0-9]{64}$/, 'Stable module SHA-256 pin is invalid: ' + entry.id);
  assert.ok(Number.isSafeInteger(entry.size_bytes) && entry.size_bytes > 0,
    'Stable module byte size pin is invalid: ' + entry.id);
  assert.equal(entry.source_url,
    'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + entry.source_commit + '/' + entry.source_path,
    'Stable module URL must pin its exact Commit and source path: ' + entry.id);

  if (isDeepStrictEqual(entry, testEntry)) {
    const moduleSource = read(entry.source_path);
    assert.equal(Buffer.byteLength(moduleSource, 'utf8'), entry.size_bytes,
      'Stable module byte size mismatch: ' + entry.id);
    assert.equal(createHash('sha256').update(moduleSource, 'utf8').digest('hex'), entry.sha256,
      'Stable module SHA-256 mismatch: ' + entry.id);
  } else {
    assert.ok(compareSemver(testEntry.version, entry.version) > 0,
      'A Test module may differ from Stable only as a strictly newer candidate: ' + entry.id);
    for (const key of [
      'id', 'name', 'api_version', 'settings_schema_version', 'source_path',
      'parent_id', 'dependencies', 'permissions', 'enabled_by_default',
    ]) {
      assert.deepEqual(testEntry[key], entry[key],
        'Test candidate must preserve the Stable module contract field ' + key + ': ' + entry.id);
    }
  }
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
  const manifestUrl = remoteBase + 'latest.json';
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
    remoteBase + 'modules/stable-v2.json',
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
