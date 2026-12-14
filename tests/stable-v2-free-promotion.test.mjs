import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { validateFreeArtifacts, createLoaderManifest } from '../scripts/promote-stable-v2-free.mjs';
import { validateSigningHistoryAgainstFeed, createStagedRevisionFeed, validateStagedFreeRehearsal } from '../scripts/build-stable-v2.mjs';
import { createStablePackagePromotion } from '../scripts/promote-stable-package.mjs';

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


test('Stable package promotion advances one package using the previous Core signed history', () => {
  const oldRecord = {
    id: 'preset.grouping', name: '预设分组', version: '1.0.0', api_version: 3,
    settings_schema_version: 1, enabled_by_default: false, permissions: ['service:quick-ui'],
    global_name: 'TLEPackages.presetGrouping',
    source_path: 'runtime/packages/preset.grouping/v1.0.0/preset.grouping.js',
    source_commit: 'a'.repeat(40),
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
      'a'.repeat(40) + '/runtime/packages/preset.grouping/v1.0.0/preset.grouping.js',
    sha256: 'b'.repeat(64), size_bytes: 100, order: 62,
  };
  const otherRecord = { ...oldRecord, id: 'navigation', name: '导航侠', version: '1.0.1', order: 10 };
  const currentFeed = {
    schema_version: 1, project: 'Tavern Layout Engine', api_version: 3,
    version: '0.3.485', channel: 'stable', revision: 19,
    packages: [otherRecord, oldRecord],
  };
  const catalog = {
    schema_version: 1,
    packages: [
      { id: 'core', version: '0.3.485' },
      {
        id: 'preset.grouping', name: '预设分组', version: '1.0.3', api_version: 3,
        settings_schema_version: 1, enabled_by_default: false,
        permissions: ['service:quick-ui'], globalName: 'TLEPackages.presetGrouping', order: 62,
      },
    ],
  };
  const source = 'globalThis.__stablePresetGrouping103 = true;';
  const artifact = {
    id: 'preset.grouping', version: '1.0.3',
    path: 'runtime/packages/preset.grouping/v1.0.3/preset.grouping.js',
    source, sha256: hash(source), size_bytes: Buffer.byteLength(source),
  };
  const promoted = createStablePackagePromotion({
    currentFeed, catalog,
    stableManifest: { latest_version: '0.3.485', release: { version: '0.3.485' } },
    history: { version: '0.3.484', revision: 18 },
    pending: { schema_version: 1, package_id: 'preset.grouping', version: '1.0.3' },
    artifact, sourceCommit: 'c'.repeat(40),
  });
  assert.equal(promoted.revision, 20);
  assert.equal(promoted.version, '0.3.485');
  assert.equal(promoted.packages.find(item => item.id === 'preset.grouping').version, '1.0.3');
  assert.equal(promoted.packages.find(item => item.id === 'preset.grouping').source_commit, 'c'.repeat(40));
  assert.deepEqual(promoted.packages.find(item => item.id === 'navigation'), otherRecord);
  assert.equal(currentFeed.revision, 19, 'promotion must not mutate the published baseline object');
  assert.equal(currentFeed.packages.find(item => item.id === 'preset.grouping').version, '1.0.0');
});

test('Stable package promotion refuses a mismatched Core or non-advancing package', () => {
  const currentFeed = {
    schema_version: 1, project: 'Tavern Layout Engine', api_version: 3,
    version: '0.3.484', channel: 'stable', revision: 17,
    packages: [{
      id: 'preset.grouping', name: '预设分组', version: '1.0.3', api_version: 3,
      settings_schema_version: 1, enabled_by_default: false, permissions: ['service:quick-ui'],
      global_name: 'TLEPackages.presetGrouping',
      source_path: 'runtime/packages/preset.grouping/v1.0.3/preset.grouping.js',
      source_commit: 'a'.repeat(40),
      source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
        'a'.repeat(40) + '/runtime/packages/preset.grouping/v1.0.3/preset.grouping.js',
      sha256: 'b'.repeat(64), size_bytes: 100, order: 62,
    }],
  };
  const catalog = {
    schema_version: 1,
    packages: [
      { id: 'core', version: '0.3.484' },
      {
        id: 'preset.grouping', name: '预设分组', version: '1.0.3', api_version: 3,
        settings_schema_version: 1, enabled_by_default: false,
        permissions: ['service:quick-ui'], globalName: 'TLEPackages.presetGrouping', order: 62,
      },
    ],
  };
  const source = 'same version must not be republished';
  const artifact = {
    id: 'preset.grouping', version: '1.0.3',
    path: 'runtime/packages/preset.grouping/v1.0.3/preset.grouping.js',
    source, sha256: hash(source), size_bytes: Buffer.byteLength(source),
  };
  const input = {
    currentFeed, catalog,
    stableManifest: { latest_version: '0.3.484', release: { version: '0.3.484' } },
    history: { version: '0.3.484', revision: 17 },
    pending: { schema_version: 1, package_id: 'preset.grouping', version: '1.0.3' },
    artifact, sourceCommit: 'c'.repeat(40),
  };
  assert.throws(() => createStablePackagePromotion({
    ...input, stableManifest: { latest_version: '0.3.483', release: { version: '0.3.483' } },
  }));
  assert.throws(() => createStablePackagePromotion({
    ...input, pending: { schema_version: 1, package_id: 'preset.grouping', version: '1.0.2' },
  }));
  assert.throws(() => createStablePackagePromotion({
    ...input, history: { version: '0.3.485', revision: 17 },
  }), /Signed history must not be newer than the Stable Core/);
});
