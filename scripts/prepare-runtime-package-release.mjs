import assert from 'node:assert/strict';
import { buildRuntimeArtifacts, createTestPackageManifest, selectManagedPackages } from './build-runtime-feed.mjs';
import { compareVersions, validateRuntimePackageManifest, chooseRuntimePackageManifest } from './sync-test-feed-compat.mjs';

// Pure candidate construction. Publication, locking and remote byte verification
// are separate steps. This function never edits a live feed or a Core artifact.
export function createIndependentRuntimeCandidate({ current, catalog, artifact, sourceCommit, packageId }) {
  validateRuntimePackageManifest(current);
  assert.equal(catalog.version, current.version, 'Independent publication must keep the published Core version');
  assert.equal(catalog.packages.find(item => item.id === 'core')?.version, current.version);
  const managed = selectManagedPackages(catalog);
  assert.deepEqual(managed.map(item => item.id), current.packages.map(item => item.id),
    'Required package IDs and order must remain unchanged');
  const target = managed.find(item => item.id === packageId);
  const old = current.packages.find(item => item.id === packageId);
  assert.ok(target && old, 'Unknown independent package: ' + packageId);
  assert.ok(compareVersions(target.version, old.version) > 0, 'Target package version must advance');
  assert.equal(artifact?.id, packageId);
  assert.equal(artifact.version, target.version);
  for (const item of managed) {
    const record = current.packages.find(entry => entry.id === item.id);
    assert.equal(item.name, record.name);
    assert.equal(item.globalName, record.global_name);
    // A new permission is allowed only on the package being versioned and released.
    // Unrelated published packages keep their exact permission contract.
    if (item.id !== packageId) assert.deepEqual(item.permissions, record.permissions);
    assert.equal(item.settings_schema_version, record.settings_schema_version);
    assert.equal(item.enabled_by_default, record.enabled_by_default);
    assert.equal(Number(item.order), Number(record.order));
    if (item.id !== packageId) assert.equal(item.version, record.version,
      'Unrelated package version changed: ' + item.id);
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
