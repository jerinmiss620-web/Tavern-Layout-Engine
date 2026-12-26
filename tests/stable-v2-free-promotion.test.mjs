import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { validateFreeArtifacts, createLoaderManifest } from '../scripts/promote-stable-v2-free.mjs';
import { selectStablePackageFeed, verifyPackageSourceBytes } from '../scripts/stable-v2-package-parity.mjs';
import { validateSigningHistoryAgainstFeed, createStagedRevisionFeed, validateStagedFreeRehearsal } from '../scripts/build-stable-v2.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const keyPair = generateKeyPairSync('ed25519');
const publicKey = Buffer.from(keyPair.publicKey.export({ format: 'jwk' }).x, 'base64url').toString('hex');
const coreSource = 'globalThis.__testCore = true;';
const packageSource = 'globalThis.__testPackage = true;';
const core = {
  version: '0.3.473',
  source: coreSource,
  size_bytes: Buffer.byteLength(coreSource),
  sha256: hash(coreSource),
};
const item = {
  id: 'sample',
  size_bytes: Buffer.byteLength(packageSource),
  sha256: hash(packageSource),
};
const source = JSON.stringify({
  core,
  feed: {
    channel: 'stable',
    version: '0.3.473',
    revision: 11,
    api_version: 3,
    packages: [item],
  },
  sources: [packageSource],
});
const header = {
  format: 'tle-stable-v2',
  version: '0.3.473',
  revision: 11,
  sha256: hash(source),
  size_bytes: Buffer.byteLength(source),
  origins: ['https://cdn.jsdelivr.net/gh/owner/repo@0123456789012345678901234567890123456789/distribution/stable/'],
};
const payload = JSON.stringify(header);
const proof = {
  payload,
  signature: sign(null, Buffer.from(payload), keyPair.privateKey).toString('hex'),
};
const loader = '(() => { /* stable loader */ })();';
const checksums = {
  header,
  publicKey,
  loader: {
    version: '2.0.0',
    sha256: hash(loader),
    size_bytes: Buffer.byteLength(loader),
  },
};
const history = {
  loader: '2.0.0',
  version: header.version,
  revision: header.revision,
  trust: { [hash(payload)]: publicKey },
};
const currentManifest = { latest_version: '0.3.13' };
const input = () => ({
  checksums,
  proof,
  source,
  loader,
  history,
  currentManifest,
});

test('valid free release verifies signature, package bytes and history', async () => {
  const verified = await validateFreeArtifacts(input());
  assert.equal(verified.sha256, header.sha256);
  assert.equal(verified.version, '0.3.473');
});

test('free release rejects a forged signature', async () => {
  const value = input();
  value.proof = { ...proof, signature: '0'.repeat(128) };
  await assert.rejects(validateFreeArtifacts(value), /签名验证失败/);
});

test('free release rejects a changed package body', async () => {
  const value = input();
  value.source += ' ';
  await assert.rejects(validateFreeArtifacts(value), /SHA-256 或长度错误/);
});

test('free release requires the current signer to remain in history', async () => {
  const value = input();
  value.history = { ...history, trust: {} };
  await assert.rejects(validateFreeArtifacts(value), /未保留当前签名公钥/);
});

test('free release increments Loader patch version from the published manifest', async () => {
  const value = input();
  value.currentManifest = { latest_version: '2.0.4' };
  await assert.rejects(validateFreeArtifacts(value), /补丁版本必须/);
});

test('Loader manifest pins the exact immutable artifact commit and Bootstrap floor', () => {
  const artifactCommit = 'a'.repeat(40);
  const manifest = createLoaderManifest({ currentManifest, checksums, artifactCommit });
  assert.equal(manifest.latest_version, '2.0.0');
  assert.equal(manifest.minimum_bootstrap_version, '1.0.6');
  assert.equal(manifest.release.source_commit, artifactCommit);
  assert.equal(
    manifest.release.source_url,
    'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
      artifactCommit + '/loader/runtime/v2.0.0/TLE-Remote-Loader.js'
  );
  assert.equal(manifest.release.sha256, checksums.loader.sha256);
});


test('free release advances beyond the consumed 2.0.4/r15 candidate without reusing its Core or revision', async () => {
  const feed = JSON.parse(readFileSync(new URL('../runtime/packages/latest.json', import.meta.url), 'utf8'));
  const expectedRevision = Math.max(16, feed.revision);
  const previousHistory = {
    loader: '2.0.4',
    version: '0.3.475',
    revision: 15,
    trust: { [hash(payload)]: publicKey },
  };
  const bundle = JSON.parse(source);
  bundle.core.version = '0.3.475';
  bundle.feed.version = '0.3.475';
  bundle.feed.revision = expectedRevision;
  const nextSource = JSON.stringify(bundle);
  const nextHeader = {
    ...header,
    version: '0.3.475',
    revision: expectedRevision,
    sha256: hash(nextSource),
    size_bytes: Buffer.byteLength(nextSource),
  };
  const nextPayload = JSON.stringify(nextHeader);
  const nextProof = {
    payload: nextPayload,
    signature: sign(null, Buffer.from(nextPayload), keyPair.privateKey).toString('hex'),
  };
  const nextLoader = '(() => { /* stable loader 2.0.5 */ })();';
  const nextHistory = {
    loader: '2.0.5',
    version: '0.3.475',
    revision: expectedRevision,
    trust: { ...previousHistory.trust, [hash(nextPayload)]: publicKey },
  };
  const nextChecksums = {
    header: nextHeader,
    publicKey,
    loader: {
      version: '2.0.5',
      sha256: hash(nextLoader),
      size_bytes: Buffer.byteLength(nextLoader),
    },
  };
  const verified = await validateFreeArtifacts({
    checksums: nextChecksums,
    proof: nextProof,
    source: nextSource,
    loader: nextLoader,
    history: nextHistory,
    currentManifest: { latest_version: '2.0.0' },
    previousHistory,
  });
  assert.equal(verified.version, '0.3.475');
  assert.equal(verified.revision, expectedRevision);
  assert.ok(verified.revision > previousHistory.revision);
  assert.equal(nextChecksums.loader.version, '2.0.5');
});

test('free release rejects reusing the reserved Loader version', async () => {
  const value = input();
  value.previousHistory = { loader: '2.0.1', version: '0.3.473', revision: 12, trust: history.trust };
  value.checksums = {
    ...value.checksums,
    loader: { ...value.checksums.loader, version: '2.0.1' },
  };
  value.history = { ...history, loader: '2.0.1' };
  await assert.rejects(validateFreeArtifacts(value), /补丁版本必须按签名历史连续递增/);
});

test('free release rejects reusing a reserved bundle revision', async () => {
  const value = input();
  value.previousHistory = { loader: '2.0.1', version: '0.3.473', revision: 12, trust: history.trust };
  value.checksums = {
    ...value.checksums,
    loader: { ...value.checksums.loader, version: '2.0.2' },
  };
  value.history = { ...history, loader: '2.0.2' };
  await assert.rejects(validateFreeArtifacts(value), /整包修订号必须按已签名发行历史单调递增/);
});

test('build accepts a reserved signed Core candidate ahead of the production package feed', () => {
  assert.equal(validateSigningHistoryAgainstFeed(
    { version: '0.3.474', revision: 14 },
    { version: '0.3.473', revision: 11 }
  ), true);
});

test('build rejects signing history behind the production package feed', () => {
  assert.throws(() => validateSigningHistoryAgainstFeed(
    { version: '0.3.473', revision: 14 },
    { version: '0.3.474', revision: 14 }
  ), /签名历史 Core 版本不得落后/);
});

test('build requires matching-Core signing history revision not to trail the package feed', () => {
  assert.throws(() => validateSigningHistoryAgainstFeed(
    { version: '0.3.473', revision: 10 },
    { version: '0.3.473', revision: 11 }
  ), /签名历史整包修订号不得落后/);
});

test('unsigned staging derives revision from staged Core rather than the older production feed', () => {
  const staged = createStagedRevisionFeed(
    { version: '0.3.473', revision: 11, packages: [] },
    '0.3.475',
    { version: '0.3.474', revision: 14 }
  );
  assert.deepEqual(staged, { version: '0.3.475', revision: 15, packages: [] });
});

test('staging refuses to build a Core older than the reserved signed candidate', () => {
  assert.throws(() => createStagedRevisionFeed(
    { version: '0.3.473', revision: 11 },
    '0.3.473',
    { version: '0.3.474', revision: 14 }
  ), /禁止降级正式整包 Core/);
});

test('unsigned free-release staging permits a precisely aligned newer Core before signing history is advanced', () => {
  assert.equal(validateStagedFreeRehearsal({
    history: { version: '0.3.474', revision: 14 },
    publishedFeed: { version: '0.3.475', revision: 15 },
    runtimeCoreVersion: '0.3.475',
    stableManifestVersion: '0.3.475',
    stableReleaseVersion: '0.3.475',
    releasePlanCoreVersion: '0.3.475',
  }), true);
});

test('unsigned free-release staging permits a same-Core retry only when its bundle is not behind signed history', () => {
  assert.equal(validateStagedFreeRehearsal({
    history: { version: '0.3.475', revision: 14 },
    publishedFeed: { version: '0.3.475', revision: 14 },
    runtimeCoreVersion: '0.3.475',
    stableManifestVersion: '0.3.475',
    stableReleaseVersion: '0.3.475',
    releasePlanCoreVersion: '0.3.475',
  }), true);
  assert.throws(() => validateStagedFreeRehearsal({
    history: { version: '0.3.475', revision: 15 },
    publishedFeed: { version: '0.3.475', revision: 14 },
    runtimeCoreVersion: '0.3.475',
    stableManifestVersion: '0.3.475',
    stableReleaseVersion: '0.3.475',
    releasePlanCoreVersion: '0.3.475',
  }), /暂存整包不得低于已签名发行历史/);
});

test('unsigned free-release staging rejects any mismatch among staged Core, Stable manifest, feed and release plan', () => {
  const base = {
    history: { version: '0.3.474', revision: 14 },
    publishedFeed: { version: '0.3.475', revision: 15 },
    runtimeCoreVersion: '0.3.475',
    stableManifestVersion: '0.3.475',
    stableReleaseVersion: '0.3.475',
    releasePlanCoreVersion: '0.3.475',
  };
  for (const key of ['runtimeCoreVersion', 'stableManifestVersion', 'stableReleaseVersion', 'releasePlanCoreVersion']) {
    assert.throws(() => validateStagedFreeRehearsal({ ...base, [key]: '0.3.476' }));
  }
  assert.throws(() => validateStagedFreeRehearsal({
    ...base, publishedFeed: { version: '0.3.474', revision: 14 },
  }));
});

const paritySource = 'globalThis.TLEPackages = {};';
const parityOld = {
  id: 'sample', name: 'Sample', version: '1.0.0', api_version: 3,
  settings_schema_version: 1, enabled_by_default: false, permissions: [],
  global_name: 'TLEPackages.sample', order: 10,
  source_commit: 'a'.repeat(40), source_path: 'runtime/packages/sample/v1.0.0/sample.js',
  sha256: hash(paritySource), size_bytes: Buffer.byteLength(paritySource),
};
parityOld.source_url = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + parityOld.source_commit + '/' + parityOld.source_path;
const parityNew = { ...parityOld, version: '1.0.1', source_commit: 'b'.repeat(40),
  source_path: 'runtime/packages/sample/v1.0.1/sample.js' };
parityNew.source_url = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + parityNew.source_commit + '/' + parityNew.source_path;
const parityCatalog = { packages: [{ id: 'core', version: '0.3.494' },
  { ...parityNew, globalName: parityNew.global_name }] };
const parityStable = { schema_version: 1, project: 'Tavern Layout Engine', api_version: 3,
  channel: 'stable', version: '0.3.485', revision: 20, packages: [parityOld] };
const parityTest = { ...parityStable, channel: 'test', version: '0.3.494', revision: 3, packages: [parityNew] };
test('matching Test Core promotes exact package records, not old Stable versions', () => {
  const feed = selectStablePackageFeed(parityCatalog, parityStable, parityTest);
  assert.equal(feed.channel, 'stable');
  assert.equal(feed.revision, 20);
  assert.deepEqual(feed.packages, [parityNew]);
  assert.equal(verifyPackageSourceBytes(feed, () => Buffer.from(paritySource)), true);
});
test('missing or stale Test packages cannot silently fall back to old Stable packages', () => {
  assert.throws(() => selectStablePackageFeed(parityCatalog, parityStable, { ...parityTest, packages: [] }), /package IDs/);
  assert.throws(() => selectStablePackageFeed(parityCatalog, parityStable, { ...parityTest, packages: [parityOld] }), /catalog mismatch/);
  assert.throws(() => selectStablePackageFeed(parityCatalog, parityStable, { ...parityTest, version: '0.3.493' }), /catalog mismatch/);
});
test('same-version package mutation and downgrade are rejected even with an aligned catalog', () => {
  const oldCatalog = { packages: [parityCatalog.packages[0], { ...parityOld, globalName: parityOld.global_name }] };
  assert.throws(() => selectStablePackageFeed(oldCatalog, parityStable, { ...parityTest, packages: [{ ...parityOld, sha256: '0'.repeat(64) }] }), /Immutable package version/);
  assert.throws(() => selectStablePackageFeed(oldCatalog, { ...parityStable, packages: [parityNew] }, { ...parityTest, packages: [parityOld] }), /downgrade/);
});
test('same-Core direct Stable hotfix can sign an exact immutable catalog without publishing Test', () => {
  const direct = { ...parityStable, version: parityTest.version, revision: 21, packages: [parityNew] };
  const lagging = { ...parityTest, packages: [parityOld] };
  assert.deepEqual(selectStablePackageFeed(parityCatalog, direct, lagging).packages, [parityNew]);
  assert.throws(() => selectStablePackageFeed(parityCatalog, direct, {
    ...lagging, packages: [{ ...parityOld, permissions: ['service:host'] }],
  }), /catalog mismatch|downgrade/);
  assert.throws(() => selectStablePackageFeed(parityCatalog, { ...direct, packages: [parityOld] }, lagging), /catalog mismatch/);
});
test('package byte and metadata mismatches fail before signing', () => {
  assert.throws(() => selectStablePackageFeed(parityCatalog, parityStable, { ...parityTest, packages: [{ ...parityNew, enabled_by_default: true }] }), /enabled_by_default/);
  const feed = selectStablePackageFeed(parityCatalog, parityStable, parityTest);
  assert.throws(() => verifyPackageSourceBytes(feed, () => Buffer.from(paritySource + ' ')), /byte length mismatch/);
  assert.throws(() => verifyPackageSourceBytes(feed, () => Buffer.from('x'.repeat(paritySource.length))), /SHA-256 mismatch/);
});
test('actual release bytes stay pinned and unpublished package advances cannot be signed', async () => {
  const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
  const catalog = read('runtime/packages.json');
  const stable = read('runtime/packages/latest.json');
  const testFeed = read('channels/test-runtime-packages.json');
  const core = catalog.packages.find(item => item.id === 'core').version;
  const newer = (left, right) => {
    assert.match(left, /^\d+\.\d+\.\d+$/);
    const a = left.split('.').map(Number), b = right.split('.').map(Number);
    return (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) > 0;
  };
  // A development Core can be ahead of both channels. Verify each advance
  // against its real entry and require the signing gate to reject that tree.
  const releaseContract = structuredClone(catalog);
  if (newer(core, stable.version) && newer(core, testFeed.version)) {
    const published = new Map(stable.packages.map(pkg => [pkg.id, pkg]));
    for (const item of releaseContract.packages) {
      const old = published.get(item.id);
      if (!old || old.version === item.version) continue;
      assert.ok(newer(item.version, old.version), 'development downgrade: ' + item.id);
      const { definition } = await import(new URL('../' + item.entry, import.meta.url));
      assert.equal(definition.id, item.id);
      assert.equal(definition.version, item.version);
      // Change only the version in the test copy. All other contract fields
      // must still agree with the published packages, including permissions.
      item.version = old.version;
    }
    if (JSON.stringify(releaseContract) !== JSON.stringify(catalog)) {
      assert.throws(() => selectStablePackageFeed(catalog, stable, testFeed), /catalog mismatch: .* \/ version/);
    }
  }
  const selected = selectStablePackageFeed(releaseContract, stable, testFeed);
  assert.equal(verifyPackageSourceBytes(selected), true);
  if (testFeed.version === catalog.packages.find(item => item.id === 'core').version) {
    const testPins = testFeed.packages;
    for (const [index, pin] of selected.packages.entries()) {
      const prior = testPins[index];
      assert.equal(pin.id, prior.id);
      if (pin.version === prior.version) assert.equal(pin.sha256, prior.sha256);
      else {
        assert.ok(newer(pin.version, prior.version));
        assert.deepEqual(pin, stable.packages[index], 'direct Stable release must use its exact immutable pin');
      }
    }
  }
});
