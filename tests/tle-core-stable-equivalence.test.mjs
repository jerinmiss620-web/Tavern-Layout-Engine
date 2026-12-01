import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeCoreSource } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const stableManifest = JSON.parse(read('latest.json'));
const stableCore = read(stableManifest.release.source_path);
const developmentCore = read('development/organizer/TLE.js');

function replaceRegionWithBaseline(candidate, baseline, startMarkers, endMarker, label) {
  const candidateStart = candidate.indexOf(startMarkers.candidate);
  const candidateEnd = candidate.indexOf(endMarker, candidateStart);
  const baselineStart = baseline.indexOf(startMarkers.baseline);
  const baselineEnd = baseline.indexOf(endMarker, baselineStart);
  assert.ok(candidateStart >= 0 && candidateEnd > candidateStart, label + ': candidate region missing');
  assert.ok(baselineStart >= 0 && baselineEnd > baselineStart, label + ': Stable baseline region missing');
  return candidate.slice(0, candidateStart)
    + baseline.slice(baselineStart, baselineEnd)
    + candidate.slice(candidateEnd);
}

function normalizeExpectedUiCandidate(candidate, stable) {
  // These are the only intentional Core UI differences in this Test candidate.
  // Dedicated tests/tle-ui-regressions.test.mjs assert their exact new behavior.
  candidate = replaceRegionWithBaseline(candidate, stable, {
    candidate: '      /* Optional packages are separate, theme-aware cards; actions stay in each card footer. */',
    baseline: '      /* Optional package actions use compact horizontal rows while retaining native Tavern button skin. */',
  }, '      /* TLE-owned button labels never wrap.', 'Optional package presentation');

  candidate = replaceRegionWithBaseline(candidate, stable, {
    candidate: '#${ID.panel} .tle-info-settings {',
    baseline: '#${ID.panel} .tle-info-settings {',
  }, '#${ID.panel} .tle-info-subheading {', 'Information-station option grid');

  candidate = replaceRegionWithBaseline(candidate, stable, {
    candidate: '  function optionalCardMarkup(kind) {',
    baseline: '  function optionalCardMarkup(kind) {',
  }, '  function optionalDetailsRender(kind, trigger) {', 'Optional package card renderer');

  candidate = replaceRegionWithBaseline(candidate, stable, {
    candidate: '  function renderInfoSettings() {',
    baseline: '  function renderInfoSettings() {',
  }, '  // Shared TLE picker.', 'Information-station renderer');

  const candidateMount = `            <div class="tle-optional-package-list">
              ${optionalCardMarkup('wallpaper')}
              ${optionalCardMarkup('override')}
            </div>`;
  const baselineMount = `            ${optionalCardMarkup('wallpaper')}
            ${optionalCardMarkup('override')}`;
  assert.equal(candidate.split(candidateMount).length - 1, 1,
    'Optional package candidate mount must be unique');
  candidate = candidate.replace(candidateMount, baselineMount);
  return candidate;
}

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
  const normalizedDevelopment = normalizeExpectedUiCandidate(
    normalizeCoreSource(developmentCore, stableCore),
    normalizeCoreSource(stableCore),
  );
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
