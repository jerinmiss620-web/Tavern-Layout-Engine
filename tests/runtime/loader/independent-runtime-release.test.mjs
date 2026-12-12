import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createIndependentRuntimeCandidate, buildIndependentRuntimeArtifact } from '../../../scripts/prepare-runtime-package-release.mjs';
import { assertIndependentReleaseBaseline } from '../../../scripts/release-runtime-package-test.mjs';
import { chooseRuntimePackageManifest, validateRuntimePackageManifest } from '../../../scripts/sync-test-feed-compat.mjs';

const read = name => JSON.parse(readFileSync(new URL('../../../' + name, import.meta.url), 'utf8'));
const current = read('channels/test-runtime-packages.json');
const catalog = read('runtime/packages.json');
// Give each single-package fixture its own baseline. Release code still
// rejects unrelated upgrades, including the negative cases below.
function pinOtherPackages(catalog, feed, targetId) {
  for (const item of catalog.packages) {
    if (item.id === targetId) continue;
    const pin = feed.packages.find(record => record.id === item.id);
    if (!pin) continue;
    item.version = pin.version;
    item.permissions = [...pin.permissions];
  }
}
pinOtherPackages(catalog, current, 'organizer');

const localCore = read('channels/test.json');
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
function newerPublishedFeed() {
  const remote = structuredClone(current);
  remote.version = '0.3.464';
  remote.revision = (remote.revision ?? 0) + 1;
  const organizer = remote.packages.find(item => item.id === 'organizer');
  organizer.version = '1.0.39';
  organizer.source_path = 'runtime/packages/organizer/v1.0.39/organizer.js';
  organizer.source_commit = '817e7bf8cc14dd5d92ffe07ca1ee0cf0b89f13d7';
  organizer.source_url = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
    organizer.source_commit + '/' + organizer.source_path;
  organizer.sha256 = 'd63129f7541e5ca01d17c531e68e3f6fddb15523549e95d125952812f5098d65';
  organizer.size_bytes = 289350;
  return remote;
}
function newerPublishedCore() {
  const remote = structuredClone(localCore);
  remote.latest_version = '0.3.464';
  remote.release.version = '0.3.464';
  remote.release.source_path = 'test-releases/v0.3.464/TLE.js';
  remote.release.changelog_path = 'test-releases/v0.3.464/CHANGELOG.md';
  remote.release.source_commit = 'e'.repeat(40);
  remote.release.source_url = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
    remote.release.source_commit + '/' + remote.release.source_path;
  remote.release.sha256 = 'f'.repeat(64);
  remote.release.size_bytes = 100;
  return remote;
}
test('independent package baseline accepts a newer published Runtime feed than the local Core manifest', () => {
  const remoteCore = newerPublishedCore();
  const remoteFeed = newerPublishedFeed();
  assert.equal(localCore.latest_version, '0.3.463');
  assert.equal(current.version, '0.3.464');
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
  const remote = newerPublishedFeed();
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
  assert.equal(next.version, '0.3.464');
  assert.equal(next.revision, remote.revision + 1);
  assert.equal(next.packages.find(item => item.id === 'information-station').version, '1.0.27');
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

test('only session.shortcuts 1.0.4 → 1.0.5 can add the helper menu Quick UI service', async () => {
  const packageId = 'session.shortcuts';
  const catalog = read('runtime/packages.json');
  const current = read('channels/test-runtime-packages.json');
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
  const artifact = await buildIndependentRuntimeArtifact({ catalog, packageId });
  const args = { current, catalog, artifact, sourceCommit: 'd'.repeat(40), packageId };
  const baseline = { localCore, remoteCore: newerPublishedCore(), localFeed: current,
    remoteFeed: current, catalog, packageId };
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
