import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildIndependentRuntimeArtifact } from '../../../scripts/prepare-runtime-package-release.mjs';

// Keep the fixed build probe in Loader regression only. The release job
// builds its actual target, which can be any registered feature.
const packageId = 'chat.scroll-bottom';
const read = name => JSON.parse(readFileSync(new URL('../../../' + name, import.meta.url), 'utf8'));

test('single-package build returns only the requested independent artifact', async () => {
  // A real source build must use the checked-out catalog, not the synthetic
  // pinned baseline used by transaction fixtures above.
  const sourceCatalog = read('runtime/packages.json');
  const artifact = await buildIndependentRuntimeArtifact({ catalog: sourceCatalog, packageId });
  assert.equal(artifact.id, packageId);
  assert.equal(artifact.version, sourceCatalog.packages.find(item => item.id === packageId).version);
  await assert.rejects(buildIndependentRuntimeArtifact({ catalog: sourceCatalog, packageId: 'core' }), /Unknown independent Runtime package/);
});
