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

function normalizeExpectedUiCandidate(candidate, stable) {
  // Restore Core UI-only regions before comparing the remaining functional implementation.
  candidate = replaceFunctionWithBaseline(candidate, stable, 'createStyle');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'createPanel');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'queueChatShortcutRefresh');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'optionalCardMarkup');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'renderInfoSettings');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'updateInfoStation');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'makeQuickPanel');
  candidate = replaceFunctionWithBaseline(candidate, stable, 'onClickCapture');
  // The preset-stream controls are Test-only. Their event wiring is covered
  // by tle-stream-toggle.test.mjs; restore the Stable host event listeners here.
  const streamingJQueryBlock = `const nativeStreamingJQuery = HOST_WIN.jQuery || HOST_WIN.$;
  if (typeof nativeStreamingJQuery === 'function') {
    const nativeStreamingDocument = nativeStreamingJQuery(HOST_DOC);
    nativeStreamingDocument.on('input.tleNativeStreamingSync', '#stream_toggle', syncNativeStreamingToggleViews);
    state.abort.signal.addEventListener('abort', () => {
      nativeStreamingDocument.off('.tleNativeStreamingSync');
    }, { once: true });
  }
`;
  const streamingJQueryCount = candidate.split(streamingJQueryBlock).length - 1;
  assert.ok(streamingJQueryCount === 0 || streamingJQueryCount === 1,
    'Expected at most one namespaced native streaming listener block.');
  if (streamingJQueryCount === 1) candidate = candidate.replace(streamingJQueryBlock, '');
  const streamingChange = `HOST_DOC.addEventListener('change', event => {
    if (event.target?.id === 'stream_toggle') syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });`;
  const stableChange = `HOST_DOC.addEventListener('change', queueInfoRefresh, { signal: state.abort.signal });`;
  const changeCount = candidate.split(streamingChange).length - 1;
  assert.ok(changeCount === 0 || changeCount === 1);
  if (changeCount === 1) candidate = candidate.replace(streamingChange, stableChange);
  const streamingInput = `HOST_DOC.addEventListener('input', event => {
    if (event.target?.id === 'stream_toggle') syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });`;
  const stableInput = `HOST_DOC.addEventListener('input', queueInfoRefresh, { signal: state.abort.signal });`;
  const inputCount = candidate.split(streamingInput).length - 1;
  assert.ok(inputCount === 0 || inputCount === 1);
  if (inputCount === 1) candidate = candidate.replace(streamingInput, stableInput);
  const streamingPreset = `HOST_WIN.addEventListener('preset_changed', () => {
    syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });`;
  const stablePreset = `HOST_WIN.addEventListener('preset_changed', queueInfoRefresh, { signal: state.abort.signal });`;
  const presetCount = candidate.split(streamingPreset).length - 1;
  assert.ok(presetCount === 0 || presetCount === 1);
  if (presetCount === 1) candidate = candidate.replace(streamingPreset, stablePreset);
  // Profiler wrappers are diagnostic-only. Compare the observer callbacks,
  // not the opt-in instrumentation adapters, across all seven wrapped observers.
  const observerWrappers = [
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.global-search.body', records => {", "new HOST_WIN.MutationObserver(records => {", "      }));\n      search.observer.observe(HOST_DOC.body", "      });\n      search.observer.observe(HOST_DOC.body", "global search"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.chat-shortcut.body', records => {", "new HOST_WIN.MutationObserver(records => {", "  }));\n\n  state.chatShortcutObserver.observe(HOST_DOC.body", "  });\n  state.chatShortcutObserver.observe(HOST_DOC.body", "chat shortcut"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.layout.body', records => {", "new HOST_WIN.MutationObserver(records => {", "  }));\n  state.observer.observe(HOST_DOC.body", "  });\n  state.observer.observe(HOST_DOC.body", "layout"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.preset-folds.body', records => {", "new HOST_WIN.MutationObserver(records => {", "  }));\n  presetFoldObserver.observe(HOST_DOC.body", "  });\n  presetFoldObserver.observe(HOST_DOC.body", "preset folds"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.theme-controls.body', (records) => {", "new HOST_WIN.MutationObserver((records) => {", "  }));\n  state.themeObserver.observe(HOST_DOC.body", "  });\n  state.themeObserver.observe(HOST_DOC.body", "theme controls"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.advanced-formatting.body', records => {", "new HOST_WIN.MutationObserver(records => {", "  }));\n  advancedFormattingInitObserver.observe(settingsMutationRoot", "  });\n  advancedFormattingInitObserver.observe(settingsMutationRoot", "advanced formatting"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.reasoning-format.body', records => {", "new HOST_WIN.MutationObserver(records => {", "  }));\n  reasoningFormatObserver.observe(settingsMutationRoot", "  });\n  reasoningFormatObserver.observe(settingsMutationRoot", "reasoning format"],
  ];
  for (const [open, openReplacement, close, closeReplacement, label] of observerWrappers) {
    const openCount = candidate.split(open).length - 1;
    const closeCount = candidate.split(close).length - 1;
    assert.equal(openCount, closeCount, 'Profiler observer wrapper boundaries must stay paired: ' + label);
    if (openCount === 1) {
      candidate = candidate.replace(open, openReplacement);
      candidate = candidate.replace(close, closeReplacement);
    }
  }
  candidate = removeStreamingHelperRegion(candidate);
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
