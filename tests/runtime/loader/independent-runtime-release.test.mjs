import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createIndependentRuntimeCandidate, buildIndependentRuntimeArtifact } from '../../../scripts/prepare-runtime-package-release.mjs';
import { chooseRuntimePackageManifest, validateRuntimePackageManifest } from '../../../scripts/sync-test-feed-compat.mjs';

const read = name => JSON.parse(readFileSync(new URL('../../../' + name, import.meta.url), 'utf8'));
const current = read('channels/test-runtime-packages.json');
const catalog = read('runtime/packages.json');
const packageId = 'chat.scroll-bottom';
function fixture(targetId = packageId) {
  const pinned = structuredClone(current);
  const working = structuredClone(catalog);
  working.version = pinned.version;
  working.packages.find(item => item.id === 'core').version = pinned.version;
  // Isolate the candidate against published metadata for every unrelated package.
  for (const item of working.packages) {
    const published = pinned.packages.find(record => record.id === item.id);
    if (!published) continue;
    item.version = published.version;
    if (item.id !== targetId) {
      item.name = published.name;
      item.globalName = published.global_name;
      item.permissions = [...published.permissions];
      item.settings_schema_version = published.settings_schema_version;
      item.enabled_by_default = published.enabled_by_default;
      item.order = published.order;
    }
  }
  const target = working.packages.find(item => item.id === targetId);
  const parts = target.version.split('.').map(Number);
  parts[2]++;
  target.version = parts.join('.');
  const source = '/* candidate ' + targetId + ' */';
  const artifact = { id: targetId, version: target.version,
    path: 'runtime/packages/' + targetId + '/v' + target.version + '/' + targetId + '.js',
    source, sha256: createHash('sha256').update(source, 'utf8').digest('hex'),
    size_bytes: Buffer.byteLength(source, 'utf8') };
  return { current: pinned, catalog: working, artifact, sourceCommit: 'a'.repeat(40), packageId: targetId };
}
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
test('independent candidate rejects unrelated version edits, contract edits, same-version replacement and bad hashes', () => {
  let args = fixture();
  args.catalog.packages.find(item => item.id === 'organizer').version = '99.0.0';
  assert.throws(() => createIndependentRuntimeCandidate(args), /Unrelated package version changed/);
  args = fixture();
  args.catalog.packages.find(item => item.id === 'organizer').permissions.push('settings:read');
  assert.throws(() => createIndependentRuntimeCandidate(args));
  args = fixture();
  args.catalog.packages.find(item => item.id === packageId).version = args.current.packages.find(item => item.id === packageId).version;
  assert.throws(() => createIndependentRuntimeCandidate(args), /version must advance/);
  args = fixture();
  args.artifact.sha256 = 'b'.repeat(64);
  assert.throws(() => createIndependentRuntimeCandidate(args));
});
test('a versioned package candidate may request a new Core service permission', () => {
  const args = fixture('session.shortcuts');
  const target = args.catalog.packages.find(item => item.id === 'session.shortcuts');
  assert.equal(target.version, '1.0.5');
  assert.ok(target.permissions.includes('service:quick-ui'));
  const next = createIndependentRuntimeCandidate(args);
  const record = next.packages.find(item => item.id === 'session.shortcuts');
  assert.equal(record.version, '1.0.5');
  assert.ok(record.permissions.includes('service:quick-ui'));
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
