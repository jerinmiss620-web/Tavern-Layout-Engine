import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeCoreSource } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const stableManifest = JSON.parse(read('latest.json'));
const stableCore = read(stableManifest.release.source_path);
const developmentCore = read('development/organizer/TLE.js');

function replaceFunctionWithBaseline(candidate, baseline, name) {
  const block = (source, label) => {
    const start = source.indexOf('  function ' + name + '(');
    assert.ok(start >= 0, label + ': missing ' + name);
    const next = source.indexOf('\n  function ', start + 1);
    const end = next >= 0 ? next + 1 : source.length;
    return { start, end, text: source.slice(start, end) };
  };
  const current = block(candidate, 'Test candidate');
  const stable = block(baseline, 'Stable baseline');
  return candidate.slice(0, current.start) + stable.text + candidate.slice(current.end);
}

function removeStreamingHelperRegion(candidate) {
  const start = candidate.indexOf('  function getNativeStreamingControl() {');
  const end = candidate.indexOf('  function getActiveChatActionContext() {', start);
  assert.ok(start >= 0 && end > start, 'Streaming helper region must be present in the Test candidate.');
  return candidate.slice(0, start) + candidate.slice(end);
}

function restoreStreamingEventBindings(candidate, stable) {
  const jqueryStart = candidate.indexOf('  const nativeStreamingJQuery = HOST_WIN.jQuery || HOST_WIN.$;');
  const jqueryEnd = candidate.indexOf("  HOST_DOC.addEventListener('change', event => {", jqueryStart);
  assert.ok(jqueryStart >= 0 && jqueryEnd > jqueryStart, 'Streaming jQuery bridge must be present.');
  candidate = candidate.slice(0, jqueryStart) + candidate.slice(jqueryEnd);
  const candidateEvents = `  HOST_DOC.addEventListener('change', event => {
    if (event.target?.id === 'stream_toggle') syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });
  HOST_DOC.addEventListener('input', event => {
    if (event.target?.id === 'stream_toggle') syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });`;
  const stableEvents = `  HOST_DOC.addEventListener('change', queueInfoRefresh, { signal: state.abort.signal });
  HOST_DOC.addEventListener('input', queueInfoRefresh, { signal: state.abort.signal });`;
  assert.equal(candidate.split(candidateEvents).length - 1, 1, 'Streaming DOM event wrappers must occur once.');
  candidate = candidate.replace(candidateEvents, stableEvents);
  const candidatePreset = `  HOST_WIN.addEventListener('preset_changed', () => {
    syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });`;
  const stablePreset = `  HOST_WIN.addEventListener('preset_changed', queueInfoRefresh, { signal: state.abort.signal });`;
  assert.equal(candidate.split(candidatePreset).length - 1, 1, 'Streaming preset event wrapper must occur once.');
  return candidate.replace(candidatePreset, stablePreset);
}

function normalizeExpectedUiCandidate(candidate, stable) {
  // createStyle and createPanel are already restored to Stable by normalizeCoreSource.
  // These two standalone renderers are the only remaining intentional UI differences.
  candidate = replaceFunctionWithBaseline(candidate, stable, 'optionalCardMarkup');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'renderInfoSettings');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'updateInfoStation');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'makeQuickPanel');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'onClickCapture');
  candidate = removeStreamingHelperRegion(candidate);
  candidate = restoreStreamingEventBindings(candidate, stable);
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
