import { newerBaseline } from './independent-runtime-fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { verifyPinnedArtifacts } from '../../../scripts/build-runtime-feed.mjs';
import { releaseScope, assertIndependentReleaseSource, assertIndependentReleaseBaseline, assertRemoteReleaseResult } from '../../../scripts/release-runtime-package-test.mjs';
const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const core = JSON.parse(read('channels/test.json'));
const feed = JSON.parse(read('channels/test-runtime-packages.json'));
const catalog = JSON.parse(read('runtime/packages.json'));
const publishedIds = new Set(['core', ...feed.packages.map(item => item.id)]);
// Independent publication fixtures intentionally model only packages already
// present in the published feed; new local packages are not part of that baseline.
catalog.packages = catalog.packages.filter(item => publishedIds.has(item.id));
// Give each single-package fixture its own baseline. Release code still
// rejects unrelated upgrades, including the negative cases below.
function pinOtherPackages(catalog, feed, targetId) {
  // Model a Test package publication from the pinned Test Core baseline.
  catalog.version = core.latest_version;
  const coreEntry = catalog.packages.find(item => item.id === 'core');
  if (coreEntry) coreEntry.version = core.latest_version;
  for (const item of catalog.packages) {
    if (item.id === targetId) continue;
    const pin = feed.packages.find(record => record.id === item.id);
    if (!pin) continue;
    item.version = pin.version;
    item.permissions = [...pin.permissions];
  }
}
pinOtherPackages(catalog, feed, 'organizer');
test('independent release has explicit feature-only scope and rejects Core/Loader/unknown', () => {
  assert.equal(releaseScope('chat.scroll-bottom'), 'chat-scroll-bottom');
  assert.equal(releaseScope('organizer'), 'organizer');
  assert.equal(releaseScope('preset.companion'), 'preset-companion');
  for (const id of ['core', 'loader', 'unknown', 'constructor', '../core']) assert.throws(() => releaseScope(id));
});
test('issue-branch publication is explicit, feature-only and cannot combine release types', () => {
  const branch = 'rebuild/issue-175-organizer-directory-width-20261213';
  const marker = 'fix(organizer): directory width [release-package:organizer]';
  assert.equal(assertIndependentReleaseSource('rebuild/tle-runtime-20261206', '', 'organizer'), false);
  assert.equal(assertIndependentReleaseSource(branch, marker, 'organizer'), true);
  for (const invalid of ['main', 'integration/phase-3.6.3-scroll-bottom-20261130', 'rebuild/other', 'rebuild/issue-abc', 'rebuild/issue-0-a', '']) {
    assert.throws(() => assertIndependentReleaseSource(invalid, marker, 'organizer'), /explicit issue branch/);
  }
  for (const invalid of ['', '[release-package:navigation]', marker + ' [release-package:organizer]', marker + ' [release-test]']) {
    assert.throws(() => assertIndependentReleaseSource(branch, invalid, 'organizer'));
  }
  assert.throws(() => assertIndependentReleaseSource(branch, '[release-package:core]', 'core'));
});

test('publication baseline accepts an already-published newer Core/feed without merging its feature branch', () => {
  const newer = newerBaseline(core, feed);
  const args = {
    localCore: core, remoteCore: newer.remoteCore,
    localFeed: feed, remoteFeed: newer.remoteFeed,
    catalog, packageId: 'organizer',
  };
  assert.equal(assertIndependentReleaseBaseline(args), true);
  assert.throws(() => assertIndependentReleaseBaseline({
    ...args, remoteFeed: { ...newer.remoteFeed, version: core.latest_version },
  }), /Published Test Core and Runtime package feed versions must match/);
  assert.throws(() => assertIndependentReleaseBaseline({
    ...args, localFeed: { ...feed, version: newerBaseline(core, feed, 2).remoteFeed.version },
  }), /Local Test Runtime feed cannot be newer than the published Test Runtime feed/);
  const oldTarget = structuredClone(catalog);
  oldTarget.packages.find(item => item.id === 'organizer').version = '1.0.36';
  assert.throws(() => assertIndependentReleaseBaseline({ ...args, catalog: oldTarget }),
    /Target package catalog cannot be older/);
  const unrelatedAhead = structuredClone(catalog);
  unrelatedAhead.packages.find(item => item.id === 'navigation').version = '99.0.0';
  assert.throws(() => assertIndependentReleaseBaseline({ ...args, catalog: unrelatedAhead }),
    /Unrelated local package version cannot be newer/);
});
test('publication baseline rejects a newer local Core candidate and mismatched same-version Core bytes', () => {
  const newer = newerBaseline(core, feed);
  const args = {
    localCore: core, remoteCore: newer.remoteCore,
    localFeed: feed, remoteFeed: newer.remoteFeed,
    catalog, packageId: 'organizer',
  };
  const { remoteCore: newerCore, remoteFeed: newerFeed } = newerBaseline(core, feed, 2);
  assert.throws(() => assertIndependentReleaseBaseline({
    ...args, localCore: newerCore, localFeed: newerFeed,
  }), /Local Test Core cannot be newer than the published Test Core/);
  const changedCore = structuredClone(newer.remoteCore);
  changedCore.release.sha256 = 'e'.repeat(64);
  assert.throws(() => assertIndependentReleaseBaseline({ ...args, localCore: changedCore }),
    /same Test Core version points to different immutable bytes/);
});
test('Stable-only pins are verified with explicit channel, while publication defaults to Test', () => {
  const source = '/* pinned */';
  const record = { ...feed.packages[0], size_bytes: Buffer.byteLength(source), sha256: createHash('sha256').update(source).digest('hex') };
  const stable = { channel: 'stable', packages: [record] };
  assert.throws(() => verifyPinnedArtifacts(stable, () => source), /channel mismatch/);
  assert.equal(verifyPinnedArtifacts(stable, () => source, { channel: 'stable' }), true);
  assert.throws(() => verifyPinnedArtifacts(stable, () => 'bad', { channel: 'stable' }), /byte length mismatch/);
});
test('remote verification checks exact Core and entire feed plus target bytes', () => {
  const candidate = structuredClone(feed);
  const packageId = 'chat.scroll-bottom';
  const record = candidate.packages.find(x => x.id === packageId);
  const source = '/* verified 回底侠 */';
  record.sha256 = createHash('sha256').update(source, 'utf8').digest('hex');
  record.size_bytes = Buffer.byteLength(source, 'utf8');
  const args = { beforeCore: core, actualCore: structuredClone(core), candidate, actualFeed: structuredClone(candidate), packageId, source };
  assertRemoteReleaseResult(args);
  assert.throws(() => assertRemoteReleaseResult({ ...args, actualCore: { ...core, extra: true } }), /must not change Core/);
  assert.throws(() => assertRemoteReleaseResult({ ...args, actualFeed: { ...candidate, revision: 999 } }), /does not match/);
  assert.throws(() => assertRemoteReleaseResult({ ...args, source: 'x'.repeat(record.size_bytes) }), /SHA-256 mismatch/);
});
test('package release is reachable from rebuild branch commits and shares Core publication lock', () => {
  const full = read('.github/workflows/tle-test-release.yml');
  const single = read('.github/workflows/tle-runtime-package-test-release.yml');
  const script = read('scripts/release-runtime-package-test.mjs');
  assert.match(full, /group: tle-test-core-release/);
  assert.match(single, /group: tle-test-core-release/);
  assert.match(single, /push:/);
  assert.match(single, /rebuild\/\*\*/);
  assert.match(single, /contains\(github\.event\.head_commit\.message, '\[release-package:'/);
  assert.doesNotMatch(single, /workflow_dispatch:/);
  assert.match(single, /startsWith\(github\.ref, 'refs\/heads\/rebuild\/issue-'\)/);
  assert.match(script, /git\('merge-base', '--is-ancestor', publishedTarget\.source_commit, originalHead\)/);
  assert.match(script, /pinned\(stableHead, 'channels\/stable\.json'\)/);
  assert.match(script, /pinned\(stableHead, 'runtime\/packages\/latest\.json'\)/);
  assert.match(script, /head\(\) \+ ':refs\/heads\/' \+ sourceBranch/);
  assert.match(single, /sed -nE/);
  assert.match(script, /git\('push', '--atomic', 'origin'/);
  assert.doesNotMatch(script, /git\('push', '--force/);
  assert.doesNotMatch(script, /scripts\/build-core\.mjs/);
});
