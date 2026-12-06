import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildCoreV3 } from '../scripts/build-core.mjs';

const root = process.cwd();
const read = path => readFileSync(path, 'utf8');
const stableManifestBefore = read('latest.json');
const releasePlanBefore = read('release-plan.json');
const developmentV2ReferenceBefore = read('development/organizer/TLE.js');
const stableCoreBefore = read('releases/v0.3.369/TLE.js');
const bootstrapJsBefore = read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js');
const bootstrapJsonBefore = read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.json');

let failure;
try {
  execFileSync(process.execPath, [
    'scripts/release.mjs', 'stage', 'core', '0.3.383', 'notes.md',
  ], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
} catch (error) {
  failure = error;
}
assert.ok(failure, 'Stable Core staging must be blocked during the API v3 rebuild.');
assert.match(String(failure.stderr), /Stable Core v2 staging is frozen/);
assert.equal(read('latest.json'), stableManifestBefore);
assert.equal(read('release-plan.json'), releasePlanBefore);
assert.equal(read('development/organizer/TLE.js'), developmentV2ReferenceBefore,
  'The old Core source is retained as a reference and must not be silently regenerated.');
assert.equal(read('releases/v0.3.369/TLE.js'), stableCoreBefore);
assert.equal(read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.js'), bootstrapJsBefore);
assert.equal(read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.6.json'), bootstrapJsonBefore);
assert.equal(existsSync('releases/v0.3.383'), false,
  'A blocked Stable stage must not create a candidate directory.');

const built = await buildCoreV3({ version: '0.3.383' });
assert.equal(built.version, '0.3.383');
assert.equal(built.requiredPackageIds.length, 10);
assert.match(built.source, /__TAVERN_LAYOUT_ENGINE_V02__/);
assert.doesNotMatch(built.source, /TLEModuleKernelBundle|TLEModuleLoaderBundle|createModuleKernel|moduleLoader\.start\s*\(/);
console.log('TLE release guard passed: Stable v2 promotion is blocked, Bootstrap and release pointers are unchanged, and the v3 candidate builds independently.');
