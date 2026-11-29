import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeCoreSource } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const stableManifest = JSON.parse(read('latest.json'));
const stableCore = read(stableManifest.release.source_path);
const developmentCore = read('development/organizer/TLE.js');

if (developmentCore === stableCore) {
  // Once the release candidate has been staged, the immutable Stable artifact
  // is the exact assembled Development Core. Do not run pre-migration
  // normalization against that already-modular candidate.
  assert.equal(developmentCore, stableCore,
    'Staged Stable Core must be byte-for-byte identical to the assembled Development Core.');
  console.log('TLE staged Stable Core is byte-for-byte identical to Development Core.');
} else {
  // Before promotion, compare the in-progress modular Core against the prior
  // Stable baseline after restoring independently managed module fallbacks.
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
