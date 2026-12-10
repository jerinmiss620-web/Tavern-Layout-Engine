import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { releaseScope, assertIndependentReleaseBaseline, assertRemoteReleaseResult } from '../../../scripts/release-runtime-package-test.mjs';
const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const core = JSON.parse(read('channels/test.json'));
const feed = JSON.parse(read('channels/test-runtime-packages.json'));
const catalog = JSON.parse(read('runtime/packages.json'));
test('independent release has explicit feature-only scope and rejects Core/Loader/unknown', () => {
  assert.equal(releaseScope('chat.scroll-bottom'), 'chat-scroll-bottom');
  assert.equal(releaseScope('organizer'), 'organizer');
  for (const id of ['core', 'loader', 'unknown', 'constructor', '../core']) assert.throws(() => releaseScope(id));
});
test('publication baseline refuses stale feeds and pending Core changes', () => {
  const working = structuredClone(catalog);
  working.version = core.latest_version;
  working.packages.find(x => x.id === 'core').version = core.latest_version;
  const args = { localCore: core, remoteCore: structuredClone(core), localFeed: feed, remoteFeed: structuredClone(feed), catalog: working };
  assertIndependentReleaseBaseline(args);
  assert.throws(() => assertIndependentReleaseBaseline({ ...args, remoteFeed: { ...feed, revision: (feed.revision ?? 0) + 1 } }), /Runtime feed changed/);
  assert.throws(() => assertIndependentReleaseBaseline({ ...args, catalog: { ...working, version: '99.0.0' } }), /Core candidate pending/);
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
test('package workflow shares the Core publication lock and uses one non-forced atomic push', () => {
  const full = read('.github/workflows/tle-test-release.yml');
  const single = read('.github/workflows/tle-runtime-package-test-release.yml');
  const script = read('scripts/release-runtime-package-test.mjs');
  assert.match(full, /group: tle-test-core-release/);
  assert.match(single, /group: tle-test-core-release/);
  assert.match(single, /workflow_dispatch:/);
  assert.match(script, /git\('push', '--atomic', 'origin'/);
  assert.doesNotMatch(script, /git\('push', '--force/);
  assert.doesNotMatch(script, /scripts\/build-core\.mjs/);
});
