import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  assertCandidateVersion,
  buildTestManifest,
  createTestInstallerInfo,
} from '../../../scripts/release-test.mjs';
import { validateTestManifest } from '../../../scripts/sync-test-feed-compat.mjs';

const releaseScript = readFileSync(
  fileURLToPath(new URL('../../../scripts/release-test.mjs', import.meta.url)),
  'utf8',
);

test('Test release metadata recommends personal Test Loader 0.3.15 while retaining legacy compatibility', () => {
  assertCandidateVersion('0.3.381', '0.3.372', '0.3.369', '0.3.380');
  const source = '/* Test Core artifact */';
  const commit = 'a'.repeat(40);
  const base = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'test',
    minimum_loader_version: '0.3.11',
    recommended_loader_version: '0.3.11',
    loader_release: { version: '0.3.9' },
  };
  const manifest = buildTestManifest(base, '0.3.381', source, commit, 'Runtime package feed', '0.3.369');
  assert.equal(manifest.latest_version, '0.3.381');
  assert.equal(manifest.release.source_commit, commit);
  assert.equal(manifest.stable_baseline_version, '0.3.369');
  assert.equal(manifest.minimum_loader_version, '0.3.11');
  assert.equal(manifest.recommended_loader_version, '0.3.15');
  assert.equal(manifest.loader_release.version, '0.3.15');
  assert.equal(manifest.loader_release.source_path, 'loader/TLE-Remote-Loader-Test-0.3.15.js');
  assert.equal(createTestInstallerInfo('0.3.381', 'Runtime package feed', '0.3.369').name,
    'TLE 0.3.381 Test Core');
});

// 0.3.11 adds the explicit stop-and-restore action; legacy Test Loader baselines remain valid without it.
test('Test feed compatibility validator accepts the readiness-aware Loader 0.3.11', () => {
  const coreCommit = 'a'.repeat(40);
  const loaderCommit = 'b'.repeat(40);
  const raw = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
  const corePath = 'test-releases/v0.3.410/TLE.js';
  const loaderPath = 'loader/TLE-Remote-Loader-Test-0.3.11.js';
  const manifest = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'test',
    latest_version: '0.3.410',
    minimum_loader_version: '0.3.11',
    recommended_loader_version: '0.3.11',
    release: {
      version: '0.3.410',
      source_path: corePath,
      source_commit: coreCommit,
      source_url: raw + coreCommit + '/' + corePath,
      sha256: 'c'.repeat(64),
      size_bytes: 100,
    },
    loader_release: {
      version: '0.3.11',
      source_path: loaderPath,
      source_commit: loaderCommit,
      source_url: raw + loaderCommit + '/' + loaderPath,
      sha256: 'd'.repeat(64),
      size_bytes: 100,
    },
  };
  assert.equal(validateTestManifest(manifest).latest_version, '0.3.410');
  const upgraded = { ...manifest, minimum_loader_version: '0.3.15', recommended_loader_version: '0.3.15', loader_release: { ...manifest.loader_release, version: '0.3.15', source_path: 'loader/TLE-Remote-Loader-Test-0.3.15.js', source_url: raw + loaderCommit + '/loader/TLE-Remote-Loader-Test-0.3.15.js' } };
  assert.equal(validateTestManifest(upgraded).minimum_loader_version, '0.3.15');
  assert.throws(() => validateTestManifest({ ...upgraded, recommended_loader_version: '0.3.11' }));
});

test('Test release pipeline stages all Runtime packages, pins the Test feed and verifies every remote bundle', () => {
  assert.match(releaseScript, /await buildRuntimeArtifacts\(\{ root: ROOT, write: true \}\)/);
  assert.match(releaseScript, /'runtime\/packages'/);
  assert.match(releaseScript, /createTestPackageManifest\(json\('runtime\/packages\.json'\), artifacts, sourceCommit, version\)/);
  assert.match(releaseScript, /writeJson\(RUNTIME_PACKAGE_FEED_PATH, runtimeFeed\)/);
  assert.match(releaseScript, /for \(const record of remoteRuntime\.packages\)/);
  assert.match(releaseScript, /verifyPinnedArtifacts\(runtimeFeed, readPinnedGitSource\)/);
});
