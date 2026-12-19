import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildCoreV3 } from '../scripts/build-core.mjs';

const root = process.cwd();
const read = path => readFileSync(path, 'utf8');
const runtimeManifest = JSON.parse(read('runtime/packages.json'));
const developmentCoreVersion = runtimeManifest.packages.find(item => item.id === 'core')?.version;
assert.ok(developmentCoreVersion, 'Runtime catalog must declare the active Core version');
const stableManifestBefore = read('channels/stable.json');
const releasePlanBefore = read('release-plan.json');
const developmentV2ReferenceBefore = read('development/organizer/TLE.js');
const stableCoreBefore = read('releases/v0.3.369/TLE.js');
const bootstrapJsBefore = read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js');
const bootstrapJsonBefore = read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.json');

const existedBefore = existsSync('releases/v' + developmentCoreVersion);
let failure;
try {
  execFileSync(process.execPath, [
    'scripts/release.mjs', 'stage', 'core', developmentCoreVersion, 'notes.md',
  ], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
} catch (error) {
  failure = error;
}
assert.ok(failure, 'Stable Core staging must be blocked during the API v3 rebuild.');
assert.match(String(failure.stderr), /Stable Core v2 staging is frozen/);
assert.equal(read('channels/stable.json'), stableManifestBefore);
assert.equal(read('release-plan.json'), releasePlanBefore);
assert.equal(read('development/organizer/TLE.js'), developmentV2ReferenceBefore,
  'The old Core source is retained as a reference and must not be silently regenerated.');
assert.equal(read('releases/v0.3.369/TLE.js'), stableCoreBefore);
assert.equal(read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js'), bootstrapJsBefore);
assert.equal(read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.json'), bootstrapJsonBefore);
assert.equal(existsSync('releases/v' + developmentCoreVersion), existedBefore,
  'A blocked Stable stage must not create a candidate directory.');

const built = await buildCoreV3({ version: developmentCoreVersion });
assert.equal(built.version, developmentCoreVersion);
assert.deepEqual(built.requiredPackageIds, runtimeManifest.packages
  .filter(item => item.api_version === 3 && typeof item.globalName === 'string' && item.globalName)
  .sort((a, b) => Number(a.order) - Number(b.order) || a.id.localeCompare(b.id))
  .map(item => item.id));
for (const id of ['regex.grouping', 'preset.grouping', 'world-info.layout']) {
  assert.ok(built.requiredPackageIds.includes(id), 'Optional grouping package must be present in the catalog: ' + id);
  assert.equal(runtimeManifest.packages.find(item => item.id === id)?.enabled_by_default, false);
}
assert.match(built.source, /__TAVERN_LAYOUT_ENGINE_V02__/);
assert.doesNotMatch(built.source, /TLEModuleKernelBundle|TLEModuleLoaderBundle|createModuleKernel|moduleLoader\.start\s*\(/);
console.log('TLE release guard passed: Stable v2 promotion is blocked, Bootstrap and release pointers are unchanged, and the v3 candidate builds independently.');
