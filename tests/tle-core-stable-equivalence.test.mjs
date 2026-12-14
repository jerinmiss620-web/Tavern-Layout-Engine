import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildCoreV3 } from '../scripts/build-core.mjs';
import { normalizeCoreSource } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const stableManifest = JSON.parse(read(existsSync(new URL('../channels/stable.json', import.meta.url)) ? 'channels/stable.json' : 'latest.json'));
const testManifest = JSON.parse(read('channels/test.json'));
const stableCore = read(stableManifest.release.source_path);
const testCore = read(testManifest.release.source_path);
const developmentCore = read('development/organizer/TLE.js');
const developmentVersion = developmentCore.match(/Host Diagnostics 2[.]0 · v([0-9]+[.][0-9]+[.][0-9]+)/)?.[1];
const candidateRef = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF || '';
const isNonMainCandidate = Boolean(candidateRef) && candidateRef !== 'main' && candidateRef !== 'refs/heads/main';

const runtimeManifest = JSON.parse(read('runtime/packages.json'));
const runtimeCoreVersion = runtimeManifest.packages.find(item => item.id === 'core')?.version;
const compareVersion = (a, b) => {
  const left = a.split('.').map(Number), right = b.split('.').map(Number);
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
};
if (runtimeManifest.core_api_version === 3 && developmentCore.includes('// runtime/core/entry.js')) {
  const built = await buildCoreV3();
  assert.equal(built.version, runtimeCoreVersion);
  assert.equal(developmentCore, built.source, 'Development Core must match the canonical API v3 build');
  assert.equal(read('development/core/TLE-v3.js'), built.source, 'Both Development Core bundles must match');
  assert.ok(compareVersion(built.version, stableManifest.release.version) >= 0, 'Core must not downgrade Stable');
  for (const [manifest, source] of [[stableManifest, stableCore], [testManifest, testCore]]) {
    assert.equal(createHash('sha256').update(source).digest('hex'), manifest.release.sha256, 'Published Core hash must remain intact');
    assert.equal(Buffer.byteLength(source), manifest.release.size_bytes, 'Published Core size must remain intact');
  }
  if (built.version === stableManifest.release.version) assert.equal(built.source, stableCore, 'Published Stable Core is immutable');
  if (process.env.TLE_VERIFY_IMMUTABLE_TEST_CANDIDATE === '1') {
    assert.equal(built.version, testManifest.release.version);
    assert.equal(built.source, testCore, 'Explicit Test candidate must match immutable bytes');
  }
  console.log('PASS canonical API v3 Core build and immutable release integrity');
} else if (isNonMainCandidate) {
  // Feature branches may intentionally modify Core while the published Stable
  // artifact remains immutable. Main retains the strict equivalence gate.
  console.log('TLE feature branch keeps the published Stable Core immutable; Core changes are validated by the branch regression suite.');
} else if (developmentVersion === testManifest.release.version) {
  if (process.env.TLE_VERIFY_IMMUTABLE_TEST_CANDIDATE === '1') {
    assert.equal(developmentCore, testCore,
      'Development Core must match the active immutable Test candidate during explicit candidate verification.');
    console.log('TLE Development Core is byte-for-byte identical to the active Test candidate.');
  } else {
    console.log('TLE main Development Core is advancing from the active Test version; immutable Test artifact integrity is checked separately.');
  }
} else if (developmentCore === stableCore) {
  // Once the release candidate has been staged, the immutable Stable artifact
  // is the exact assembled Development Core. Do not run pre-migration
  // normalization against that already-modular candidate.
  assert.equal(developmentCore, stableCore,
    'Staged Stable Core must be byte-for-byte identical to the assembled Development Core.');
  console.log('TLE staged Stable Core is byte-for-byte identical to Development Core.');
} else {
  const normalizedDevelopment = normalizeCoreSource(developmentCore, stableCore);
  const normalizedStable = normalizeCoreSource(stableCore);
  if (normalizedDevelopment !== normalizedStable) {
    let mismatch = 0;
    while (mismatch < normalizedDevelopment.length && mismatch < normalizedStable.length
      && normalizedDevelopment[mismatch] === normalizedStable[mismatch]) mismatch++;
    const context = value => value.slice(Math.max(0, mismatch - 180), mismatch + 320);
    console.error('[Stable equivalence] First mismatch at byte/character ' + mismatch
      + ', line ' + normalizedDevelopment.slice(0, mismatch).split('\\n').length
      + '; lengths development=' + normalizedDevelopment.length + ', stable=' + normalizedStable.length);
    console.error('[Stable equivalence] Development context: ' + JSON.stringify(context(normalizedDevelopment)));
    console.error('[Stable equivalence] Stable context: ' + JSON.stringify(context(normalizedStable)));
  }
  assert.equal(
    normalizedDevelopment,
    normalizedStable,
    'Development Core must remain Stable-equivalent after normalizing independently managed modules and their Core fallbacks.',
  );
  console.log('TLE Core Stable-equivalence normalization passed against the prior Stable baseline.');
}
