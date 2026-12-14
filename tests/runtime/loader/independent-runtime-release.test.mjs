import { newerBaseline } from './independent-runtime-fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createIndependentRuntimeCandidate, buildIndependentRuntimeArtifact } from '../../../scripts/prepare-runtime-package-release.mjs';
import { assertIndependentReleaseBaseline, releaseScope } from '../../../scripts/release-runtime-package-test.mjs';
import { chooseRuntimePackageManifest, validateRuntimePackageManifest } from '../../../scripts/sync-test-feed-compat.mjs';

const read = name => JSON.parse(readFileSync(new URL('../../../' + name, import.meta.url), 'utf8'));
const current = read('channels/test-runtime-packages.json');
const publishedIds = new Set(['core', ...current.packages.map(item => item.id)]);
const catalog = read('runtime/packages.json');
// Independent-release fixtures model only packages already present in the published feed.
// Newly introduced local packages are reserved for the next full Core/catalog release.
catalog.packages = catalog.packages.filter(item => publishedIds.has(item.id));
const stableCatalog = structuredClone(catalog);
const stableCore = read('channels/stable.json');
const stableHistory = read('loader/stable-v2/free-history.json');
// The working feed may already stage a newer Core candidate before Stable promotion.
// This fixture models the currently published Stable feed, so pin its header to signed history.
const stableFeed = { ...read('runtime/packages/latest.json'), version: stableHistory.version, revision: stableHistory.revision };
const localCore = read('channels/test.json');
// Give each single-package fixture its own baseline. Release code still
// rejects unrelated upgrades, including the negative cases below.
function pinOtherPackages(catalog, feed, targetId) {
  // These fixtures model a Test package publication, not the newer Stable
  // candidate that may coexist in the shared source catalog.
  catalog.version = localCore.latest_version;
  const core = catalog.packages.find(item => item.id === 'core');
  if (core) core.version = localCore.latest_version;
  for (const item of catalog.packages) {
    if (item.id === targetId) continue;
    const pin = feed.packages.find(record => record.id === item.id);
    if (!pin) continue;
    item.version = pin.version;
    item.permissions = [...pin.permissions];
  }
}
pinOtherPackages(catalog, current, null);

const packageId = 'chat.scroll-bottom';
function fixture() {
  const pinned = structuredClone(current);
  const working = structuredClone(catalog);
  working.version = pinned.version;
  working.packages.find(item => item.id === 'core').version = pinned.version;
  for (const item of working.packages) {
    const published = pinned.packages.find(record => record.id === item.id);
    if (published) item.version = published.version;
  }
  const target = working.packages.find(item => item.id === packageId);
  const parts = target.version.split('.').map(Number);
  parts[2]++;
  target.version = parts.join('.');
  const source = '/* candidate 回底侠 */';
  const artifact = { id: packageId, version: target.version,
    path: 'runtime/packages/' + packageId + '/v' + target.version + '/' + packageId + '.js',
    source, sha256: createHash('sha256').update(source, 'utf8').digest('hex'),
    size_bytes: Buffer.byteLength(source, 'utf8') };
  return { current: pinned, catalog: working, artifact, sourceCommit: 'a'.repeat(40), packageId };
}
test('new preset companion is registered for independent updates after its initial catalog release', () => {
  assert.equal(releaseScope('preset.companion'), 'preset-companion');
});

test('independent package baseline accepts a newer published Runtime feed than the local Core manifest', () => {
  const { remoteCore, remoteFeed } = newerBaseline(localCore, current);
  assert.notEqual(localCore.latest_version, remoteFeed.version);
  assert.equal(remoteCore.latest_version, remoteFeed.version);
  assert.equal(assertIndependentReleaseBaseline({
    localCore,
    remoteCore,
    localFeed: remoteFeed,
    remoteFeed,
    catalog,
    packageId: 'organizer',
  }), true);
});
test('independent package release rejects a newly introduced unpublished package', () => {
  const expanded = structuredClone(catalog);
  expanded.packages.push({
    id: 'unpublished.fixture',
    name: 'Unpublished fixture',
    version: '1.0.0',
    api_version: 3,
    settings_schema_version: 1,
    enabled_by_default: true,
    permissions: [],
    globalName: 'TLEUnpublishedFixture',
    order: 999,
  });
  pinOtherPackages(expanded, current, 'organizer');
  assert.throws(() => assertIndependentReleaseBaseline({
    localCore,
    remoteCore: localCore,
    localFeed: current,
    remoteFeed: current,
    catalog: expanded,
    packageId: 'organizer',
  }), /published package IDs and order/,
  'The real preset.companion package is now published; this negative fixture must add a synthetic unpublished package.');
});

test('independent package baseline accepts a Stable catalog while Test Core is newer', () => {
  // After promotion the real feeds agree. Keep this scenario strictly newer
  // by advancing only a cloned Test baseline, including its artifact paths.
  const { remoteCore: localCore, remoteFeed: current } = newerBaseline(
    read('channels/test.json'), read('channels/test-runtime-packages.json'), 2);
  const working = structuredClone(stableCatalog);
  // Model the Stable catalog explicitly, independent of the checkout's active Test catalog.
  working.version = stableCore.latest_version;
  working.packages.find(item => item.id === 'core').version = stableCore.latest_version;
  for (const item of working.packages) {
    // Packages not yet present in Stable must retain their published Test pin;
    // otherwise a newer local Test candidate is misclassified as unrelated.
    const pin = stableFeed.packages.find(record => record.id === item.id)
      || current.packages.find(record => record.id === item.id);
    if (pin) { item.version = pin.version; item.permissions = [...pin.permissions]; }
  }
  const target = working.packages.find(item => item.id === 'session.companion');
  const published = current.packages.find(item => item.id === 'session.companion');
  assert.ok(target && published);
  const parts = published.version.split('.').map(Number);
  parts[2] += 1;
  target.version = parts.join('.');
  const compareVersion = (left, right) => {
    const a = left.split('.').map(Number);
    const b = right.split('.').map(Number);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const difference = (a[i] || 0) - (b[i] || 0);
      if (difference) return difference;
    }
    return 0;
  };
  assert.equal(stableFeed.channel, 'stable');
  assert.equal(stableFeed.version, stableCore.latest_version);
  assert.equal(working.version, stableCore.latest_version);
  assert.equal(working.packages.find(item => item.id === 'core').version, stableCore.latest_version);
  assert.ok(compareVersion(localCore.latest_version, stableCore.latest_version) > 0,
    'This fixture must exercise a Stable catalog older than the published Test Core.');
  assert.equal(assertIndependentReleaseBaseline({
    localCore,
    remoteCore: localCore,
    localFeed: current,
    remoteFeed: current,
    catalog: working,
    packageId: 'session.companion',
    stableCoreVersion: stableCore.latest_version,
    stableFeed,
  }), true);
});

test('single-package build returns only the requested independent artifact', async () => {
  const artifact = await buildIndependentRuntimeArtifact({ catalog, packageId });
  assert.equal(artifact.id, packageId);
  assert.equal(artifact.version, catalog.packages.find(item => item.id === packageId).version);
  await assert.rejects(buildIndependentRuntimeArtifact({ catalog, packageId: 'core' }), /Unknown independent Runtime package/);
});
test('candidate advances only target package and feed revision; no Core version or other pins change', () => {
  const args = fixture();
  const before = structuredClone(args.current);
  const next = createIndependentRuntimeCandidate(args);
  assert.deepEqual(args.current, before, 'must not mutate published feed');
  assert.equal(next.version, before.version);
  assert.equal(next.revision, (before.revision ?? 0) + 1);
  for (const row of before.packages) {
    const candidate = next.packages.find(item => item.id === row.id);
    if (row.id !== packageId) assert.deepEqual(candidate, row);
    else {
      assert.equal(candidate.version, args.artifact.version);
      assert.equal(candidate.source_commit, args.sourceCommit);
      assert.equal(candidate.sha256, args.artifact.sha256);
      assert.equal(candidate.size_bytes, args.artifact.size_bytes);
    }
  }
  assert.equal(chooseRuntimePackageManifest(next, before), next);
  assert.equal(chooseRuntimePackageManifest(before, next), next);
});
test('Organizer can publish on the newer remote Test baseline without changing Core or Information Station', () => {
  const { remoteFeed: remote } = newerBaseline(localCore, current);
  const catalog = read('runtime/packages.json');
  catalog.packages = catalog.packages.filter(item => publishedIds.has(item.id));
  pinOtherPackages(catalog, remote, 'organizer');
  const target = catalog.packages.find(item => item.id === 'organizer');
  const parts = remote.packages.find(item => item.id === 'organizer').version.split('.').map(Number);
  parts[2]++;
  target.version = parts.join('.');
  const packageId = 'organizer';
  const version = catalog.packages.find(item => item.id === packageId).version;
  const source = '/* candidate 整理侠 ' + version + ' */';
  const artifact = {
    id: packageId,
    version,
    path: 'runtime/packages/organizer/v' + version + '/organizer.js',
    source,
    sha256: createHash('sha256').update(source, 'utf8').digest('hex'),
    size_bytes: Buffer.byteLength(source, 'utf8'),
  };
  const next = createIndependentRuntimeCandidate({
    current: remote, catalog, artifact, sourceCommit: 'd'.repeat(40), packageId,
  });
  assert.equal(next.version, remote.version);
  assert.equal(next.revision, remote.revision + 1);
  assert.deepEqual(next.packages.find(item => item.id === 'information-station'),
    remote.packages.find(item => item.id === 'information-station'));
  assert.equal(next.packages.find(item => item.id === 'organizer').version, version);
  for (const item of remote.packages) {
    if (item.id === packageId) continue;
    assert.deepEqual(next.packages.find(candidate => candidate.id === item.id), item);
  }
  assert.equal(validateRuntimePackageManifest(next), next);
});
test('independent candidate rejects unrelated version edits, contract edits, same-version replacement and bad hashes', () => {
  let args = fixture();
  args.catalog.packages.find(item => item.id === 'organizer').version = '99.0.0';
  assert.throws(() => createIndependentRuntimeCandidate(args), /Unrelated local package version/);
  args = fixture();
  args.catalog.packages.find(item => item.id === packageId).permissions.push('settings:read');
  assert.throws(() => createIndependentRuntimeCandidate(args));
  args = fixture();
  args.catalog.packages.find(item => item.id === packageId).version = args.current.packages.find(item => item.id === packageId).version;
  assert.throws(() => createIndependentRuntimeCandidate(args), /version must advance/);
  args = fixture();
  args.artifact.sha256 = 'b'.repeat(64);
  assert.throws(() => createIndependentRuntimeCandidate(args));
});
test('compatibility selection rejects revision collisions, downgrades and mutation of unchanged package pins', () => {
  const args = fixture();
  const next = createIndependentRuntimeCandidate(args);
  const collision = structuredClone(next);
  collision.packages.find(item => item.id === packageId).sha256 = 'c'.repeat(64);
  assert.throws(() => chooseRuntimePackageManifest(next, collision), /same Test Runtime package feed version/);
  const downgrade = { ...args.current, revision: next.revision + 1 };
  assert.throws(() => chooseRuntimePackageManifest(next, downgrade), /cannot downgrade/);
  const mutation = structuredClone(next);
  mutation.packages.find(item => item.id === 'organizer').sha256 = 'd'.repeat(64);
  assert.throws(() => chooseRuntimePackageManifest(args.current, mutation), /cannot change immutable bytes/);
  assert.throws(() => validateRuntimePackageManifest({ ...next, revision: -1 }), /revision/);
});

test('only session.shortcuts 1.0.4 → 1.0.5 can add the helper menu Quick UI service', () => {
  const packageId = 'session.shortcuts';
  const catalog = read('runtime/packages.json');
  // Keep this historical independent-release fixture pinned to the packages
  // that already exist in the published feed; new local packages are tested
  // separately and must not change the expected permission-migration failure.
  catalog.packages = catalog.packages.filter(item => publishedIds.has(item.id));
  const { remoteCore, remoteFeed: current } = newerBaseline(localCore, read('channels/test-runtime-packages.json'));
  pinOtherPackages(catalog, current, packageId);
  const old = current.packages.find(item => item.id === packageId);
  old.version = '1.0.4';
  old.permissions = ['service:host', 'service:native-navigation'];
  old.source_path = 'runtime/packages/session.shortcuts/v1.0.4/session.shortcuts.js';
  old.source_commit = '95d135ffef3bfab0d9ac7b82cae0658dcef77c38';
  old.sha256 = '961a0d75bc46f10dbca7c8db97317771c73dd23a1b6ce8a143e979a8053da995';
  old.size_bytes = 68134;
  old.source_url = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + old.source_commit + '/' + old.source_path;
  const target = catalog.packages.find(item => item.id === packageId);
  // Exercise the original permission migration with its immutable 1.0.5 bundle.
  target.version = '1.0.5';
  const path = 'runtime/packages/session.shortcuts/v1.0.5/session.shortcuts.js';
  const source = readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
  const artifact = { id: packageId, version: target.version, path, source,
    sha256: createHash('sha256').update(source, 'utf8').digest('hex'),
    size_bytes: Buffer.byteLength(source, 'utf8') };
  const args = { current, catalog, artifact, sourceCommit: 'd'.repeat(40), packageId };
  const baseline = { localCore, remoteCore, localFeed: current, remoteFeed: current, catalog, packageId };
  target.version = '1.0.6';
  assert.throws(() => assertIndependentReleaseBaseline(baseline), /permissions/);
  target.version = artifact.version;
  assert.equal(assertIndependentReleaseBaseline(baseline), true);
  const next = createIndependentRuntimeCandidate(args);
  assert.deepEqual(next.packages.find(item => item.id === packageId).permissions,
    [...old.permissions, 'service:quick-ui']);
  assert.equal(chooseRuntimePackageManifest(next, current), next);
  target.permissions.push('settings:write');
  assert.throws(() => assertIndependentReleaseBaseline(baseline));
  assert.throws(() => createIndependentRuntimeCandidate(args));
  next.packages.find(item => item.id === packageId).permissions.push('settings:write');
  assert.throws(() => chooseRuntimePackageManifest(next, current));
});
