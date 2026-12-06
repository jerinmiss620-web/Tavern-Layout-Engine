import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { buildCoreV3 } from '../scripts/build-core.mjs';
import { assertCandidateVersion, buildTestManifest } from '../scripts/release-test.mjs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const runtimeManifest = JSON.parse(read('runtime/packages.json'));
const testManifest = JSON.parse(read('channels/test.json'));
const stableManifest = JSON.parse(read('latest.json'));
const workingCoreVersion = runtimeManifest.packages.find(item => item.id === 'core')?.version;
assert.ok(workingCoreVersion, 'Runtime build manifest must declare a working Core version');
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
assert.equal(built.requiredPackageIds.length, 10);
assert.deepEqual(
  built.requiredPackageIds,
  runtimeManifest.packages
    .filter(item => item.api_version === 3 && item.globalName)
    .sort((a, b) => Number(a.order) - Number(b.order) || a.id.localeCompare(b.id))
    .map(item => item.id),
);
assert.ok(built.inputFiles.every(path => path.startsWith('runtime/core/')));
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
assert.match(startup, /hostWindow\[globalKey\] = pendingApi/);
assert.match(startup, /await previous\.destroy\(\)/);
assert.match(startup, /requiredPackageIds\.filter/);
assert.match(startup, /resolveReady\(true\)/);
assert.match(coreIndex, /ready: options\.ready && typeof options\.ready\.then === 'function'/);
const testLoader = read('loader/TLE-Remote-Loader-Test-0.3.9.js');
const testLoaderImport = JSON.parse(read('loader/TLE-Remote-Loader-Test-0.3.9.json'));
assert.match(testLoader, /const LOADER_VERSION = '0\.3\.9'/);
assert.match(testLoader, /async function waitForCore\(expectedVersion/);
assert.match(testLoader, /await waitForCore\(record\.version\)/);
assert.match(testLoader, /api\.ready !== false/);
assert.match(testLoader, /api\.state\.ready !== false/);
assert.match(testLoader, /Branch Headless Remote Loader TEST 0\.3\.9/);
assert.equal(testLoaderImport.name, 'TLE Remote Loader Test 0.3.9');
assert.equal(testLoaderImport.content, testLoader);
assert.match(testLoaderImport.info, /0\.3\.9/);
function compareVersions(left, right) {
  const a = String(left).split('.').map(Number);
  const b = String(right).split('.').map(Number);
  for (let index = 0; index < 3; index++) {
    if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) - (b[index] || 0);
  }
  return 0;
}
const priorTestVersions = readdirSync(new URL('../test-releases/', import.meta.url), { withFileTypes: true })
  .filter(item => item.isDirectory())
  .map(item => item.name.match(/^v(\d+\.\d+\.\d+)$/)?.[1])
  .filter(version => version && compareVersions(version, built.version) < 0)
  .sort(compareVersions);
const testBaselineVersion = process.env.TLE_PREVIOUS_TEST_VERSION
  || (testManifest.latest_version === built.version
    ? priorTestVersions.at(-1) || testManifest.latest_version
    : testManifest.latest_version);
if (testManifest.latest_version === built.version) {
  assert.notEqual(testBaselineVersion, testManifest.latest_version,
    'A staged candidate must be compared against the previous published Test release, not itself');
}
assertCandidateVersion(
  built.version, testBaselineVersion, stableManifest.latest_version, built.version,
);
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
assert.equal(nextManifest.minimum_loader_version, '0.3.9');
assert.equal(nextManifest.recommended_loader_version, '0.3.9');
assert.equal(nextManifest.loader_release.version, '0.3.9');
assert.equal(nextManifest.loader_release.source_path, 'loader/TLE-Remote-Loader-Test-0.3.9.js');
assert.equal(nextManifest.release.size_bytes, Buffer.byteLength(built.source, 'utf8'));
const candidatePath = 'test-releases/v' + built.version + '/TLE.js';
if (existsSync(new URL('../' + candidatePath, import.meta.url))) {
  assert.equal(read(candidatePath), built.source);
}
console.log('Core API v3 build, package-feed wiring, Bootstrap contract and readiness-aware Test Loader checks passed.');
