import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { validateManifest } from '../runtime/core/package-updater.js';

const compareVersion = (left, right) => {
  const a = left.split('.').map(Number), b = right.split('.').map(Number);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
};

// The source catalog is the release's feature contract. A Test feed for the
// exact working Core is the immutable package set to promote, not just a
// version label. A stale Test feed may not override a Stable-only release.
export function selectStablePackageFeed(runtime, stableInput, testInput) {
  const stable = validateManifest(stableInput);
  const test = validateManifest(testInput);
  assert.equal(stable.channel, 'stable');
  assert.equal(test.channel, 'test');
  const core = runtime.packages.find(item => item.id === 'core')?.version;
  assert.match(core || '', /^\d+\.\d+\.\d+$/);
  assert.ok(compareVersion(core, stable.version) >= 0, 'Stable Core downgrade');
  const catalog = runtime.packages
    .filter(item => item?.api_version === 3 && typeof item.globalName === 'string' && item.globalName)
    .sort((a, b) => Number(a.order) - Number(b.order) || a.id.localeCompare(b.id));
  // A directly staged Stable hotfix may be ahead of Test at the same
  // Core version. Allow only a complete Stable catalog with a strictly
  // older/equal Test set and identical contracts and same-version bytes.
  // Never merge pins across feeds or accept an unpublished catalog advance.
  const contract = ({ version, source_commit, source_path, source_url, sha256, size_bytes, ...fixed }) => fixed;
  const stableAhead = stable.version === core && test.version === core &&
    stable.packages.length === test.packages.length &&
    stable.packages.some((item, i) => compareVersion(item.version, test.packages[i].version) > 0) &&
    stable.packages.every((item, i) => {
      const prior = test.packages[i], order = compareVersion(item.version, prior.version);
      return isDeepStrictEqual(contract(item), contract(prior)) &&
        order >= 0 && (order > 0 || (item.sha256 === prior.sha256 && item.size_bytes === prior.size_bytes));
    });
  const selected = test.version === core && !stableAhead ? test : stable;
  assert.deepEqual(selected.packages.map(item => item.id), catalog.map(item => item.id),
    'Release package IDs differ from Runtime catalog; do not sign an incomplete bundle');
  for (const [index, expected] of catalog.entries()) {
    const actual = selected.packages[index];
    for (const key of ['version', 'name', 'api_version', 'settings_schema_version', 'enabled_by_default', 'permissions', 'order']) {
      assert.deepEqual(actual[key], expected[key], 'Release package catalog mismatch: ' + expected.id + ' / ' + key);
    }
    assert.equal(actual.global_name, expected.globalName, 'Release package global mismatch: ' + expected.id);
  }
  const selectedById = new Map(selected.packages.map(item => [item.id, item]));
  for (const old of stable.packages) {
    const item = selectedById.get(old.id);
    assert.ok(item, 'Release would omit existing Stable package: ' + old.id);
    assert.ok(compareVersion(item.version, old.version) >= 0, 'Release package downgrade: ' + old.id);
    if (item.version === old.version) {
      assert.equal(item.sha256, old.sha256, 'Immutable package version has different SHA-256: ' + old.id);
      assert.equal(item.size_bytes, old.size_bytes, 'Immutable package version has different size: ' + old.id);
    }
  }
  return { ...stable, packages: selected.packages };
}

export function verifyPackageSourceBytes(feed, readSource = path => readFileSync(path)) {
  for (const item of feed.packages) {
    const source = readSource(item.source_path);
    assert.equal(Buffer.byteLength(source), item.size_bytes, 'Release package byte length mismatch: ' + item.id);
    assert.equal(createHash('sha256').update(source).digest('hex'), item.sha256,
      'Release package SHA-256 mismatch: ' + item.id);
  }
  return true;
}
