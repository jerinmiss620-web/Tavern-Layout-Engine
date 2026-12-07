import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  assertCandidateVersion,
  buildTestManifest,
  createTestInstallerInfo,
} from '../../../scripts/release-test.mjs';

const releaseScript = readFileSync(
  fileURLToPath(new URL('../../../scripts/release-test.mjs', import.meta.url)),
  'utf8',
);

test('Test release metadata remains independent from Stable and pins the readiness-aware Test Loader 0.3.10', () => {
  assertCandidateVersion('0.3.381', '0.3.372', '0.3.369', '0.3.380');
  const source = '/* Test Core artifact */';
  const commit = 'a'.repeat(40);
  const base = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'test',
    minimum_loader_version: '0.3.10',
    recommended_loader_version: '0.3.10',
    loader_release: { version: '0.3.9' },
  };
  const manifest = buildTestManifest(base, '0.3.381', source, commit, 'Runtime package feed', '0.3.369');
  assert.equal(manifest.latest_version, '0.3.381');
  assert.equal(manifest.release.source_commit, commit);
  assert.equal(manifest.stable_baseline_version, '0.3.369');
  assert.equal(manifest.minimum_loader_version, '0.3.10');
  assert.equal(manifest.loader_release.version, '0.3.10');
  assert.equal(createTestInstallerInfo('0.3.381', 'Runtime package feed', '0.3.369').name,
    'TLE 0.3.381 Test Core');
});

test('Test release pipeline stages all Runtime packages, pins the Test feed and verifies every remote bundle', () => {
  assert.match(releaseScript, /await buildRuntimeArtifacts\(\{ root: ROOT, write: true \}\)/);
  assert.match(releaseScript, /'runtime\/packages'/);
  assert.match(releaseScript, /createTestPackageManifest\(json\('runtime\/packages\.json'\), artifacts, sourceCommit, version\)/);
  assert.match(releaseScript, /writeJson\(RUNTIME_PACKAGE_FEED_PATH, runtimeFeed\)/);
  assert.match(releaseScript, /for \(const record of remoteRuntime\.packages\)/);
  assert.match(releaseScript, /verifyPinnedArtifacts\(runtimeFeed, readPinnedGitSource\)/);
});
