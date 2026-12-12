import assert from 'node:assert/strict';
import { buildRuntimeArtifacts, createTestPackageManifest, selectManagedPackages } from './build-runtime-feed.mjs';
import { isShortcutMenuUpgrade, compareVersions, validateRuntimePackageManifest, chooseRuntimePackageManifest } from './sync-test-feed-compat.mjs';

// Pure candidate construction. The currently published remote Test feed is
// authoritative; a package-only release may advance one package while the
// local rebuild branch is behind on Core or other independently published
// packages. No live feed or Core artifact is edited here.
function assertPackageContract(item, record) {
  assert.equal(item.name, record.name);
  assert.equal(item.api_version, record.api_version);
  assert.equal(item.settings_schema_version, record.settings_schema_version);
  assert.equal(item.enabled_by_default, record.enabled_by_default);
  assert.deepEqual(item.permissions, record.permissions);
  assert.equal(item.globalName, record.global_name);
  assert.equal(Number(item.order), Number(record.order));
}

export function createIndependentRuntimeCandidate({ current, catalog, artifact, sourceCommit, packageId }) {
  validateRuntimePackageManifest(current);
  const catalogCore = catalog.packages.find(item => item.id === 'core');
  assert.equal(catalogCore?.version, catalog.version,
    'Local Core catalog version must match the local Core source version');
  assert.ok(compareVersions(catalog.version, current.version) <= 0,
    'Local Core candidate cannot be newer than the published Test feed');

  const managed = selectManagedPackages(catalog);
  assert.deepEqual(managed.map(item => item.id), current.packages.map(item => item.id),
    'Required package IDs and order must remain unchanged');
  const target = managed.find(item => item.id === packageId);
  const old = current.packages.find(item => item.id === packageId);
  assert.ok(target && old, 'Unknown independent package: ' + packageId);
  assert.ok(compareVersions(target.version, old.version) > 0,
    'Target package version must advance');
  assert.equal(artifact?.id, packageId);
  assert.equal(artifact.version, target.version);

  for (const item of managed) {
    const record = current.packages.find(entry => entry.id === item.id);
    const upgrade = item.id === packageId && isShortcutMenuUpgrade(record, item);
    assertPackageContract(item, upgrade ? { ...record, permissions: item.permissions } : record);
    if (item.id !== packageId) {
      assert.ok(compareVersions(item.version, record.version) <= 0,
        'Unrelated local package version cannot be newer than the published feed: ' + item.id);
    }
  }

  const scoped = { ...catalog, packages: [target] };
  const replacement = createTestPackageManifest(scoped, [artifact], sourceCommit, current.version).packages[0];
  const revision = (current.revision ?? 0) + 1;
  assert.ok(Number.isSafeInteger(revision), 'Runtime feed revision exhausted');
  const candidate = {
    ...current, revision,
    packages: current.packages.map(item => item.id === packageId ? replacement : item),
  };
  validateRuntimePackageManifest(candidate);
  assert.equal(chooseRuntimePackageManifest(current, candidate), candidate);
  return candidate;
}

export async function buildIndependentRuntimeArtifact({ catalog, packageId, root, write = false }) {
  const [artifact] = await buildRuntimeArtifacts({ runtimeManifest: catalog, packageId, root, write });
  return artifact;
}
