import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { existsSync, readFileSync } from 'node:fs';
import { buildCoreV3 } from '../scripts/build-core.mjs';
import { assertCandidateVersion, buildTestManifest, resolveTestVersionBaseline } from '../scripts/release-test.mjs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const branchRef = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF || '';
const isFeatureBranch = Boolean(branchRef) && branchRef !== 'main' && branchRef !== 'refs/heads/main';
const runtimeManifest = JSON.parse(read('runtime/packages.json'));
const testManifest = JSON.parse(read('channels/test.json'));
const stableManifest = JSON.parse(read('channels/stable.json'));
const workingCoreVersion = runtimeManifest.packages.find(item => item.id === 'core')?.version;
assert.ok(workingCoreVersion, 'Runtime build manifest must declare a working Core version');
assert.equal(runtimeManifest.version, workingCoreVersion,
  'Runtime package manifest version must stay aligned with its Core package version.');
const pinnedTestSource = read(testManifest.release.source_path);
assert.equal(
  createHash('sha256').update(pinnedTestSource, 'utf8').digest('hex'),
  testManifest.release.sha256,
  'The previously published Test Core must remain byte-identical to its immutable SHA-256 pin',
);
assert.equal(
  Buffer.byteLength(pinnedTestSource, 'utf8'),
  testManifest.release.size_bytes,
  'The previously published Test Core must retain its pinned UTF-8 byte size',
);
const built = await buildCoreV3({ version: workingCoreVersion });
assert.equal(built.version, workingCoreVersion);
assert.equal(built.requiredPackageIds.length, 14);
assert.deepEqual(
  built.requiredPackageIds,
  runtimeManifest.packages
    .filter(item => item.api_version === 3 && item.globalName)
    .sort((a, b) => Number(a.order) - Number(b.order) || a.id.localeCompare(b.id))
    .map(item => item.id),
);
assert.ok(built.inputFiles.every(path => path.startsWith('runtime/core/') || path === 'development/avatar-engine/avatar-engine.js'));
assert.ok(built.inputFiles.includes('development/avatar-engine/avatar-engine.js'));
assert.match(built.source, /function createTLEHDAvatarEngine/);
assert.ok(built.source.includes('avatar.hd'));
assert.match(built.source, /scriptWindow/);
assert.match(built.source, /__TAVERN_LAYOUT_ENGINE_V02__/);
assert.match(built.source, /channels\/test-runtime-packages\.json/);
assert.doesNotMatch(built.source, /TLEModuleKernelBundle|TLEModuleLoaderBundle|createModuleKernel|moduleLoader\.start\s*\(/);
assert.match(built.source, /TLE_Core_Module_Cache/);
new vm.Script(built.source, { filename: 'TLE-Core-API-v3-test.js' });
const entry = read('runtime/core/entry.js');
const startup = read('runtime/core/startup.js');
const coreIndex = read('runtime/core/index.js');
assert.match(entry, /startTLECore\(/);
assert.match(entry, /__TLE_CORE_VERSION__/);
assert.match(entry, /__TLE_REQUIRED_PACKAGE_IDS__/);
assert.match(entry, /scriptWindow/);
assert.match(startup, /scriptWindow: options\.scriptWindow \|\| hostWindow/);
assert.match(startup, /hostWindow\[globalKey\] = pendingApi/);
assert.match(startup, /await startupTrace\.measure\('core\.previous-runtime\.destroy', \(\) => previous\.destroy\(\)\)/);
assert.match(startup, /requiredPackageIds\.filter/);
assert.match(startup, /resolveReady\(true\)/);
assert.match(coreIndex, /ready: options\.ready && typeof options\.ready\.then === 'function'/);
const testLoader = read('loader/TLE-Remote-Loader-Test-0.3.11.js');
const testLoaderImport = JSON.parse(read('loader/TLE-Remote-Loader-Test-0.3.11.json'));
assert.match(testLoader, /const LOADER_VERSION = '0\.3\.11'/);
assert.match(testLoader, /async function waitForCore\(expectedVersion/);
assert.match(testLoader, /await waitForCore\(record\.version\)/);
assert.match(testLoader, /async function stopRuntime\(\)/);
assert.match(testLoader, /await target\.destroy\(\)/);
assert.match(testLoader, /function destroy\(options = \{\}\)/);
assert.match(testLoader, /stable_baseline_version/);
assert.ok(testLoader.includes(String.raw`!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(manifest.stable_baseline_version)`),
  'Test Loader must accept a standard Stable SemVer baseline without a double-escaped digit matcher');
assert.match(testLoader, /api\.ready !== false/);
assert.match(testLoader, /api\.state\.ready !== false/);
assert.match(testLoader, /Branch Headless Remote Loader TEST 0\.3\.11/);
assert.equal(testLoaderImport.name, 'TLE Remote Loader Test 0.3.11');
assert.equal(testLoaderImport.content, testLoader);
assert.match(testLoaderImport.info, /0\.3\.11/);
const testBaselineVersion = resolveTestVersionBaseline({
  candidateVersion: built.version,
  currentFeedVersion: testManifest.latest_version,
  previousFeedVersion: process.env.TLE_PREVIOUS_TEST_VERSION || null,
});
assert.notEqual(testBaselineVersion, built.version,
  'A staged candidate must be compared against a prior Test baseline, never against itself');
if (built.version === stableManifest.latest_version) {
  const pinnedStableSource = read(stableManifest.release.source_path);
  assert.equal(createHash('sha256').update(pinnedStableSource, 'utf8').digest('hex'), stableManifest.release.sha256,
    'Stable Core source must match its immutable SHA-256 pin');
  assert.equal(Buffer.byteLength(pinnedStableSource, 'utf8'), stableManifest.release.size_bytes,
    'Stable Core source must match its immutable UTF-8 byte size');
  assert.equal(pinnedStableSource, built.source,
    'The working Core source must match the immutable Stable artifact when their versions are equal');
  assert.throws(() => assertCandidateVersion(built.version, testBaselineVersion, stableManifest.latest_version, built.version), /higher than Stable Core/);
} else {
  assertCandidateVersion(built.version, testBaselineVersion, stableManifest.latest_version, built.version);
}
assert.throws(
  () => assertCandidateVersion(
    testManifest.latest_version, testManifest.latest_version, stableManifest.latest_version, built.version,
  ),
  /higher than Test feed/,
);
const nextManifest = buildTestManifest(
  testManifest, built.version, built.source, 'a'.repeat(40),
  'Core API v3 functional parity restoration', stableManifest.latest_version,
);
assert.equal(nextManifest.minimum_loader_version, '0.3.11');
assert.equal(nextManifest.recommended_loader_version, '0.3.14');
assert.equal(nextManifest.loader_release.version, '0.3.14');
assert.equal(nextManifest.loader_release.source_path, 'loader/TLE-Remote-Loader-Test-0.3.14.js');
assert.equal(nextManifest.stable_baseline_version, stableManifest.latest_version);
assert.equal(nextManifest.release.size_bytes, Buffer.byteLength(built.source, 'utf8'));
const candidatePath = 'test-releases/v' + built.version + '/TLE.js';
if (existsSync(new URL('../' + candidatePath, import.meta.url))) {
  // A feature branch may intentionally advance the working Core before the
  // immutable Test channel is promoted. Its pinned SHA/size are checked above;
  // byte-for-byte candidate parity is required only on main or explicit release verification.
  if (!isFeatureBranch || process.env.TLE_VERIFY_IMMUTABLE_TEST_CANDIDATE === '1') {
    assert.equal(read(candidatePath), built.source);
  }
}
console.log('Core API v3 build, package-feed wiring, Bootstrap contract and readiness-aware Test Loader checks passed.');
