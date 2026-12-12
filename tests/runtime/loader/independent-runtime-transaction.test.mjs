import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { releaseScope, assertIndependentReleaseBaseline, assertRemoteReleaseResult } from '../../../scripts/release-runtime-package-test.mjs';
const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const core = JSON.parse(read('channels/test.json'));
const feed = JSON.parse(read('channels/test-runtime-packages.json'));
const catalog = JSON.parse(read('runtime/packages.json'));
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
pinOtherPackages(catalog, feed, 'organizer');


function newerRemoteBaseline() {
  const remoteCore = structuredClone(core);
  remoteCore.latest_version = '0.3.464';
  remoteCore.release.version = '0.3.464';
  remoteCore.release.source_path = 'test-releases/v0.3.464/TLE.js';
  remoteCore.release.source_commit = 'a'.repeat(40);
  remoteCore.release.source_url = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
    remoteCore.release.source_commit + '/' + remoteCore.release.source_path;
  remoteCore.release.changelog_path = 'test-releases/v0.3.464/CHANGELOG.md';
  remoteCore.release.sha256 = 'b'.repeat(64);
  remoteCore.release.size_bytes = 835683;
  const remoteFeed = structuredClone(feed);
  remoteFeed.version = '0.3.464';
  remoteFeed.revision = (remoteFeed.revision ?? 0) + 1;
  return { remoteCore, remoteFeed };
}

test('independent release has explicit feature-only scope and rejects Core/Loader/unknown', () => {
  assert.equal(releaseScope('chat.scroll-bottom'), 'chat-scroll-bottom');
  assert.equal(releaseScope('organizer'), 'organizer');
  for (const id of ['core', 'loader', 'unknown', 'constructor', '../core']) assert.throws(() => releaseScope(id));
});
test('publication baseline accepts an already-published newer Core/feed without merging its feature branch', () => {
  const newer = newerRemoteBaseline();
  const args = {
    localCore: core, remoteCore: newer.remoteCore,
    localFeed: feed, remoteFeed: newer.remoteFeed,
    catalog, packageId: 'organizer',
  };
  assert.equal(assertIndependentReleaseBaseline(args), true);
  assert.throws(() => assertIndependentReleaseBaseline({
    ...args, remoteFeed: { ...newer.remoteFeed, version: '0.3.462' },
  }), /Published Test Core and Runtime package feed versions must match/);
  assert.throws(() => assertIndependentReleaseBaseline({
    ...args, localFeed: { ...feed, version: '0.3.465' },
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
  const newer = newerRemoteBaseline();
  const args = {
    localCore: core, remoteCore: newer.remoteCore,
    localFeed: feed, remoteFeed: newer.remoteFeed,
    catalog, packageId: 'organizer',
  };
  const newerCore = structuredClone(core);
  newerCore.latest_version = '0.3.465';
  newerCore.release.version = '0.3.465';
  newerCore.release.source_path = 'test-releases/v0.3.465/TLE.js';
  newerCore.release.source_commit = 'f'.repeat(40);
  newerCore.release.source_url = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
    newerCore.release.source_commit + '/' + newerCore.release.source_path;
  newerCore.release.changelog_path = 'test-releases/v0.3.465/CHANGELOG.md';
  newerCore.release.sha256 = 'e'.repeat(64);
  newerCore.release.size_bytes = 835683;
  const newerFeed = structuredClone(newer.remoteFeed);
  newerFeed.version = '0.3.465';
  assert.throws(() => assertIndependentReleaseBaseline({
    ...args, localCore: newerCore, localFeed: newerFeed,
  }), /Local Test Core cannot be newer than the published Test Core/);
  const changedCore = structuredClone(newer.remoteCore);
  changedCore.release.sha256 = 'e'.repeat(64);
  assert.throws(() => assertIndependentReleaseBaseline({ ...args, localCore: changedCore }),
    /same Test Core version points to different immutable bytes/);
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
  assert.match(single, /sed -nE/);
  assert.match(script, /git\('push', '--atomic', 'origin'/);
  assert.doesNotMatch(script, /git\('push', '--force/);
  assert.doesNotMatch(script, /scripts\/build-core\.mjs/);
});
