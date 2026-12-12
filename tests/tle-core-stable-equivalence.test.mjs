import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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

if (isNonMainCandidate) {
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
