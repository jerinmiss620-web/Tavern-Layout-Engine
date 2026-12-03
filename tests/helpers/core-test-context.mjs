import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
export function isNonMainBranch() {
  const ref = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF || '';
  let branch = ref.replace(/^refs\/heads\//, '');
  if (!branch) {
    try { branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
    catch { branch = ''; }
  }
  return Boolean(branch && branch !== 'main');
}
function count(source, value) { return source.split(value).length - 1; }
function replaceOnce(source, before, after, label) {
  assert.equal(count(source, before), 1, label + ': expected exactly one module integration block');
  return source.replace(before, after);
}


export function normalizePerformanceSamplerOverlay(source, referenceSource = null) {
  let normalized = source;
  const samplerStart = '  /* TLE_PERFORMANCE_SAMPLER_START */';
  const samplerEnd = '  /* TLE_PERFORMANCE_SAMPLER_END */';
  const start = normalized.indexOf(samplerStart);
  const end = normalized.indexOf(samplerEnd, start);
  assert.ok(start >= 0 && end > start, 'Performance sampler source markers must be present together.');
  // Removing the development-only sampler must also remove its leading boundary newline.
  const beforeSampler = normalized.slice(0, start);
  const afterSampler = normalized.slice(end + samplerEnd.length);
  normalized = beforeSampler + afterSampler.replace(/^\n/, '');
  const replace = (before, after, label) => {
    normalized = replaceOnce(normalized, before, after, 'Performance sampler ' + label);
  };
  const samplerRegistration = normalized.includes('createTLEPerformanceSampler(HOST_WIN, () => api.version)')
    ? 'createTLEPerformanceSampler(HOST_WIN, () => api.version)'
    : 'createTLEPerformanceSampler(HOST_WIN)';
  replace(
    "  const PERFORMANCE_SAMPLER_KEY = '__TLE_PERFORMANCE_SAMPLER_V1__';\n  const performanceSampler = " + samplerRegistration + ";\n  HOST_WIN[PERFORMANCE_SAMPLER_KEY] = performanceSampler;\n",
    '',
    'global registration',
  );
  const profilerV5 = normalized.includes("performanceSampler.wrapCallback('core.layout.frame'");
  replace(
    '            <div class="tle-action-group">\n              <button class="tle-action" type="button" data-tle-action="start-performance-sample">开始性能采样</button>\n              <button class="tle-action" type="button" data-tle-action="stop-performance-sample" disabled>停止并导出性能报告</button>\n            </div>\n            <p class="tle-muted" data-tle-performance-status aria-live="polite">' + (profilerV5 ? '性能采样默认关闭；开启后统计全部已交付长帧的脚本来源、函数、执行入口和布局耗时，以及 TLE 已埋点同步工作。浏览器未提供归因时保留未知；不读取聊天内容。' : '性能采样默认关闭；开始后记录已接入的 TLE 观察器、操作耗时与浏览器 Long Task，不读取聊天内容。') + '</p>\n',
    '',
    'panel controls',
  );
  replace('      performanceSampling: performanceSampler.snapshot(),\n', '', 'diagnostic snapshot field');
  const helperStart = normalized.indexOf('  function updatePerformanceSampleUI(message) {');
  const helperEnd = normalized.indexOf('  async function copyDiagnosticReport() {', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, 'Performance sample UI helpers must be present.');
  normalized = normalized.slice(0, helperStart) + normalized.slice(helperEnd);
  replace("    if (action === 'start-performance-sample') startPerformanceSample();\n", '', 'start action');
  replace("    if (action === 'stop-performance-sample') void stopAndCopyPerformanceSample();\n", '', 'stop action');
  replace(
    '    performanceSampler.destroy();\n    if (HOST_WIN[PERFORMANCE_SAMPLER_KEY] === performanceSampler) delete HOST_WIN[PERFORMANCE_SAMPLER_KEY];\n',
    '',
    'teardown',
  );
  replace(
    "  moduleLoaderReady = performanceSampler.measure('core.module-loader.startup', () => moduleLoader.start())",
    '  moduleLoaderReady = moduleLoader.start()',
    'module-loader timing',
  );
  if (profilerV5) {
    // Restore only the five explicitly instrumented rAF wrappers. Preserve their
    // original bodies so any functional changes still fail Stable equivalence.
    for (const [target, label] of [
      ['state.layoutFrame', 'core.layout.frame'],
      ['state.chatShortcutFrame', 'core.chat-shortcut.frame'],
      ['presetFoldFrame', 'core.preset-folds.frame'],
      ['state.floorZeroClearanceFrame', 'core.floor-zero.frame'],
      ['state.diagnosticButtonRepairFrame', 'core.diagnostic-button.frame'],
    ]) {
      const open = target + " = HOST_WIN.requestAnimationFrame(performanceSampler.wrapCallback('" + label + "', () => {";
      assert.equal(count(normalized, open), 1, 'Expected one deferred profiler wrapper: ' + label);
      const index = normalized.indexOf(open);
      const lineStart = normalized.lastIndexOf('\n', index) + 1;
      const indentation = normalized.slice(lineStart, index);
      assert.match(indentation, /^\s*$/);
      const close = '\n' + indentation + '}));';
      const end = normalized.indexOf(close, index);
      assert.ok(end > index, 'Missing deferred profiler wrapper close: ' + label);
      normalized = normalized.slice(0, index) + target + ' = HOST_WIN.requestAnimationFrame(() => {'
        + normalized.slice(index + open.length, end) + '\n' + indentation + '});'
        + normalized.slice(end + close.length);
    }
    replace("    onVerifiedModuleSource: (url, id, version) => performanceSampler.registerVerifiedModuleSource(url, id, version),\n", '', 'verified module identity callback');
  }
  const observerWrappers = [
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.global-search.body', records => {", "new HOST_WIN.MutationObserver(records => {", "global search open"],
    ["      }));\n      search.observer.observe(HOST_DOC.body", "      });\n      search.observer.observe(HOST_DOC.body", "global search close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.chat-shortcut.body', records => {", "new HOST_WIN.MutationObserver(records => {", "chat shortcut open"],
    ["  }));\n\n  state.chatShortcutObserver.observe(HOST_DOC.body", "  });\n  state.chatShortcutObserver.observe(HOST_DOC.body", "chat shortcut close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.layout.body', records => {", "new HOST_WIN.MutationObserver(records => {", "layout open"],
    ["  }));\n  state.observer.observe(HOST_DOC.body", "  });\n  state.observer.observe(HOST_DOC.body", "layout close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.preset-folds.body', records => {", "new HOST_WIN.MutationObserver(records => {", "preset folds open"],
    ["  }));\n  presetFoldObserver.observe(HOST_DOC.body", "  });\n  presetFoldObserver.observe(HOST_DOC.body", "preset folds close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.theme-controls.body', (records) => {", "new HOST_WIN.MutationObserver((records) => {", "theme controls open"],
    ["  }));\n  state.themeObserver.observe(HOST_DOC.body", "  });\n  state.themeObserver.observe(HOST_DOC.body", "theme controls close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.advanced-formatting.body', records => {", "new HOST_WIN.MutationObserver(records => {", "advanced formatting open"],
    ["  }));\n  advancedFormattingInitObserver.observe(settingsMutationRoot", "  });\n  advancedFormattingInitObserver.observe(settingsMutationRoot", "advanced formatting close"],
    ["new HOST_WIN.MutationObserver(performanceSampler.wrapObserver('core.reasoning-format.body', records => {", "new HOST_WIN.MutationObserver(records => {", "reasoning format open"],
    ["  }));\n  reasoningFormatObserver.observe(settingsMutationRoot", "  });\n  reasoningFormatObserver.observe(settingsMutationRoot", "reasoning format close"],
  ];
  for (const [open, openReplacement, close, closeReplacement, label] of observerWrappers) {
    const openCount = count(normalized, open);
    const closeCount = count(normalized, close);
    assert.equal(openCount, closeCount, 'Profiler observer wrapper boundaries must stay paired: ' + label);
    if (openCount === 1) {
      replace(open, openReplacement, label + ' open');
      replace(close, closeReplacement, label + ' close');
    }
  }
  replace(
    "  function scan() {\n    return performanceSampler.measure('core.layout.scan', scanImpl);\n  }\n\n  function scanImpl() {",
    '  function scan() {',
    'layout scan timing',
  );
  if (referenceSource) {
    // Keep the immutable Test Core pinned to its own Test Manifest commit while
    // the development candidate advances the manifest independently.
    const manifestUrlPattern = /(const moduleManifestUrl = moduleChannel === 'test'\s*\?\s*ROOT \+ ')([a-f0-9]{40})(\/modules\/test\.json')/;
    const currentManifestUrl = normalized.match(manifestUrlPattern);
    const referenceManifestUrl = referenceSource.match(manifestUrlPattern);
    assert.ok(currentManifestUrl && referenceManifestUrl,
      'Both Core candidates must retain their pinned Test Manifest URL');
    normalized = normalized.replace(
      currentManifestUrl[0],
      currentManifestUrl[1] + referenceManifestUrl[2] + currentManifestUrl[3],
    );

    // The immutable v0.3.351 Test Core predates the two low-risk audit changes in PR #74.
    // Restore those exact regions from the pinned artifact before comparing the assembled Core.
    const themeObserverStart = '  state.themeObserver = new HOST_WIN.MutationObserver';
    const themeObserverEnd = '  // Refresh only on host UI mutations/events; no timer or continuous DOM polling.';
    const currentThemeStart = normalized.indexOf(themeObserverStart);
    const currentThemeEnd = normalized.indexOf(themeObserverEnd, currentThemeStart);
    const referenceThemeStart = referenceSource.indexOf(themeObserverStart);
    const referenceThemeEnd = referenceSource.indexOf(themeObserverEnd, referenceThemeStart);
    assert.ok(currentThemeStart >= 0 && currentThemeEnd > currentThemeStart
      && referenceThemeStart >= 0 && referenceThemeEnd > referenceThemeStart,
      'Cannot restore the pre-audit theme observer from the pinned Test Core');
    normalized = normalized.slice(0, currentThemeStart)
      + referenceSource.slice(referenceThemeStart, referenceThemeEnd)
      + normalized.slice(currentThemeEnd);

    const currentReasoning = topLevelFunctionBlock(normalized, 'initializeReasoningDisclosure');
    const referenceReasoning = topLevelFunctionBlock(referenceSource, 'initializeReasoningDisclosure');
    const reasoningStart = normalized.indexOf(currentReasoning);
    assert.ok(reasoningStart >= 0, 'Cannot locate the current reasoning disclosure initializer');
    normalized = normalized.slice(0, reasoningStart) + referenceReasoning
      + normalized.slice(reasoningStart + currentReasoning.length);
    if (normalized.includes('  function markReasoningDisclosureInitialized() {')) {
      normalized = removeFunctionBlock(normalized, 'markReasoningDisclosureInitialized');
    }
  }
  return normalized;
}

function topLevelFunctionBlock(source, name) {
  const lines = source.split('\n');
  const signature = new RegExp('^  (?:async )?function ' + name + '\\(');
  const start = lines.findIndex(line => signature.test(line));
  assert.ok(start >= 0, 'Expected one top-level function in Core source: ' + name);
  assert.equal(lines.filter(line => signature.test(line)).length, 1,
    'Expected exactly one top-level function in Core source: ' + name);
  let end = start + 1;
  while (end < lines.length && !/^  (?:async )?function [A-Za-z0-9_]+\(/.test(lines[end])) end++;
  return lines.slice(start, end).join('\n') + '\n';
}
function replaceFunctionFromReference(source, reference, name) {
  const currentBlock = topLevelFunctionBlock(source, name);
  const referenceBlock = topLevelFunctionBlock(reference, name);
  const start = source.indexOf(currentBlock);
  assert.ok(start >= 0, 'Cannot locate current Core function: ' + name);
  return source.slice(0, start) + referenceBlock + source.slice(start + currentBlock.length);
}


function removeFunctionBlock(source, name) {
  const block = topLevelFunctionBlock(source, name);
  const start = source.indexOf(block);
  assert.ok(start >= 0, 'Cannot locate Core function to remove: ' + name);
  return source.slice(0, start) + source.slice(start + block.length);
}
function topLevelConstBlock(source, name) {
  const lines = source.split('\n');
  const start = lines.findIndex(line => line.startsWith('  const ' + name + ' ='));
  assert.ok(start >= 0, 'Expected top-level Core constant: ' + name);
  if (name !== 'CHAT_ACTIONS') return lines[start] + '\n';
  let end = start + 1;
  while (end < lines.length && lines[end] !== '  ];') end++;
  assert.ok(end < lines.length, 'Unterminated Core constant: ' + name);
  return lines.slice(start, end + 1).join('\n') + '\n';
}
function topLevelObjectPropertyBlock(source, name) {
  const lines = source.split('\n');
  const start = lines.findIndex(line => line === '    ' + name + ': {');
  assert.ok(start >= 0, 'Expected Core state object property: ' + name);
  let end = start + 1;
  while (end < lines.length && lines[end] !== '    },') end++;
  assert.ok(end < lines.length, 'Unterminated Core state object property: ' + name);
  return lines.slice(start, end + 1).join('\n') + '\n';
}
function replaceObjectPropertyFromReference(source, reference, name) {
  const currentBlock = topLevelObjectPropertyBlock(source, name);
  const referenceBlock = topLevelObjectPropertyBlock(reference, name);
  const start = source.indexOf(currentBlock);
  assert.ok(start >= 0, 'Cannot locate current Core state object property: ' + name);
  return source.slice(0, start) + referenceBlock + source.slice(start + currentBlock.length);
}
function insertBefore(source, anchor, block, label) {
  assert.equal(count(source, anchor), 1, label + ': expected one insertion anchor');
  const index = source.indexOf(anchor);
  return source.slice(0, index) + block + source.slice(index);
}
function insertFunctionsBefore(source, reference, names, anchor, label) {
  const blocks = names.map(name => topLevelFunctionBlock(reference, name).trimEnd());
  return insertBefore(source, anchor, blocks.join('\n\n') + '\n\n', label);
}
function restoreSessionFloorForStableComparison(source, reference) {
  let normalized = source;
  normalized = replaceObjectPropertyFromReference(normalized, reference, 'chatTools');
  normalized = replaceFunctionFromReference(normalized, reference, 'createStyle');

  normalized = replaceOnce(normalized, "        emitChatContextLifecycle('chat-root-changed');\n", "        hiddenFloorGuardAttachObserver();\n        hiddenFloorGuardScheduleVerify();\n", 'Session chat-root lifecycle dispatch');

  normalized = insertFunctionsBefore(normalized, reference, [
    'parseChatActionRangePaste',
    'bindChatActionRangePaste',
    'syncChatActionClearButton',
    'makeChatActionInput',
    'createChatActionRow',
  ], '  async function executeTLESlashCommand(', 'Session Floor action helpers');
  const actions = topLevelConstBlock(reference, 'CHAT_ACTIONS');
  normalized = insertBefore(normalized, '  function readInfoSettings(', actions, 'Session Floor action catalogue');
  normalized = replaceOnce(normalized, '  ];\n  function readInfoSettings(', '  ];\n\n  function readInfoSettings(',
    'Session Floor action catalogue boundary spacing');
  normalized = insertFunctionsBefore(normalized, reference, ['runChatAction'],
    '  function updateInfoStation(', 'Session Floor action runner');

  normalized = insertFunctionsBefore(normalized, reference, [
    'getHiddenMessageRangeSummary',
    'hiddenFloorGuardIsHidden',
    'hiddenFloorGuardHash',
    'hiddenFloorGuardCreateFingerprints',
    'hiddenFloorGuardMatchFingerprint',
    'hiddenFloorGuardAnalyze',
    'hiddenFloorGuardGroupRanges',
    'hiddenFloorGuardSelectRecoveryBatch',
    'hiddenFloorGuardCreateRecord',
    'hiddenFloorGuardOpenDb',
    'hiddenFloorGuardReadRecord',
    'hiddenFloorGuardWriteRecord',
    'hiddenFloorGuardNotify',
    'hiddenFloorGuardUpdateUI',
    'hiddenFloorGuardAfterPaint',
    'hiddenFloorGuardVerify',
    'hiddenFloorGuardScheduleVerify',
    'hiddenFloorGuardAttachObserver',
    'hiddenFloorGuardBindEvents',
    'hiddenFloorGuardStart',
    'hiddenFloorGuardStop',
    'hiddenFloorGuardCommitNativeAction',
    'hiddenFloorGuardRestorePending',
    'hiddenFloorGuardAcceptPending',
  ], '  function readRecentChatSettings(', 'Hidden Floor Guard functions');
  normalized = insertFunctionsBefore(normalized, reference, [
    'updateChatToolsPanel',
    'queueChatToolsRangeRefresh',
    'observeChatToolsHiddenState',
  ], '  function openChatTools(', 'Session Floor panel helpers');
  normalized = replaceOnce(normalized, '          state.chatTools.chatKey = snapshot.chatKey;\n',
    '          updateChatToolsPanel(snapshot);\n', 'Session Floor page refresh ownership');
  normalized = insertBefore(normalized, "      const maskAction = target.closest('[data-mask-hero-action]');\n", [
    "      const guardAction = target.closest('[data-hidden-guard-action]');",
    '      if (guardAction) {',
    '        event.preventDefault();',
    '        event.stopPropagation();',
    "        if (guardAction.dataset.hiddenGuardAction === 'restore') void hiddenFloorGuardRestorePending();",
    "        if (guardAction.dataset.hiddenGuardAction === 'accept') void hiddenFloorGuardAcceptPending();",
    '        return;',
    '      }',
  ].join('\n') + '\n', 'Session Floor protection click handlers');
  normalized = insertBefore(normalized, "      const tab = target.closest('[data-chat-tools-tab]');\n", [
    "      const clearButton = target.closest('[data-chat-action-clear]');",
    '      if (clearButton) {',
    '        event.preventDefault();',
    '        event.stopPropagation();',
    "        const row = clearButton.closest('[data-chat-action-row]');",
    "        const input = clearButton.closest('.tle-chat-tools-input-wrap')?.querySelector('[data-chat-action-input]');",
    '        if (input && !input.disabled) {',
    "          input.value = '';",
    '          syncChatActionClearButton(input, clearButton);',
    '          input.focus({ preventScroll: true });',
    '        }',
    '        return;',
    '      }',
    '',
  ].join('\n') + '\n', 'Session Floor clear-button click handler');
  normalized = insertBefore(normalized, "      if (target.closest('[data-chat-tools-recent-refresh]')) {\n", [
    "      const submit = target.closest('[data-chat-action-submit]');",
    '      if (submit) {',
    '        event.preventDefault();',
    '        event.stopPropagation();',
    "        const row = submit.closest('[data-chat-action-row]');",
    "        const input = row?.querySelector('[data-chat-action-input=\"jump\"], [data-chat-action-input=\"range-start\"]');",
    '        void runChatAction(submit.dataset.chatActionSubmit, input, submit);',
    '        return;',
    '      }',
    "      if (target.closest('[data-chat-tools-copy]')) {",
    '        event.preventDefault();',
    '        event.stopPropagation();',
    '        void copyHiddenMessageRanges();',
    '        return;',
    '      }',
  ].join('\n') + '\n', 'Session Floor submit and copy click handlers');
  const copyBlock = topLevelFunctionBlock(reference, 'copyHiddenMessageRanges')
    .replace(/\n+  const SCROLL_BOTTOM_THRESHOLD = 100;\n/, '\n');
  normalized = insertBefore(normalized, '  const SCROLL_BOTTOM_THRESHOLD = 100;', copyBlock, 'Session Floor copy action');
  return normalized;
}

function restoreAvatarEngineForStableComparison(source, reference) {
  const startMarker = '/* TLE_AVATAR_ENGINE_START */';
  const endMarker = '/* TLE_AVATAR_ENGINE_END */';
  if (!source.includes(startMarker) || !reference.includes(startMarker)) return source;

  function region(value, label) {
    assert.equal(count(value, startMarker), 1, label + ': expected one HD Avatar start marker');
    assert.equal(count(value, endMarker), 1, label + ': expected one HD Avatar end marker');
    const markerStart = value.indexOf(startMarker);
    const contentStart = value.indexOf('\n', markerStart) + 1;
    const end = value.indexOf(endMarker, contentStart);
    assert.ok(contentStart > markerStart && end > contentStart, label + ': invalid HD Avatar boundaries');
    return { start: contentStart, end, content: value.slice(contentStart, end) };
  }

  const current = region(source, 'Development Core');
  const stable = region(reference, 'Stable Core');
  return source.slice(0, current.start) + stable.content + source.slice(current.end);
}

function restoreGalleryHomeForStableComparison(source, reference) {
  const startMarker = '/* TLE_GALLERY_HOME_START */';
  const endMarker = '/* TLE_GALLERY_HOME_END */';
  if (!source.includes(startMarker) || !reference.includes(startMarker)) return source;

  function region(value, label) {
    assert.equal(count(value, startMarker), 1, label + ': expected one Gallery Home start marker');
    assert.equal(count(value, endMarker), 1, label + ': expected one Gallery Home end marker');
    const markerStart = value.indexOf(startMarker);
    const contentStart = value.indexOf('\n', markerStart) + 1;
    const end = value.indexOf(endMarker, contentStart);
    assert.ok(contentStart > markerStart && end > contentStart, label + ': invalid Gallery Home boundaries');
    return { start: contentStart, end, content: value.slice(contentStart, end) };
  }

  const current = region(source, 'Development Core');
  const stable = region(reference, 'Stable Core');
  return source.slice(0, current.start) + stable.content + source.slice(current.end);
}

function restoreOrganizerContentForStableComparison(source, reference) {
  const startMarker = '  /* TLE_CONTENT_BUNDLE_START */';
  const endMarker = '  /* TLE_CONTENT_BUNDLE_END */';
  function region(value, label) {
    assert.equal(count(value, startMarker), 1, label + ': expected one Organizer Content start marker');
    assert.equal(count(value, endMarker), 1, label + ': expected one Organizer Content end marker');
    const markerStart = value.indexOf(startMarker);
    const contentStart = value.indexOf('\n', markerStart) + 1;
    const end = value.indexOf(endMarker, contentStart);
    assert.ok(contentStart > markerStart && end > contentStart,
      label + ': invalid Organizer Content bundle boundaries');
    return { start: contentStart, end, content: value.slice(contentStart, end) };
  }
  const current = region(source, 'Development Core');
  const stable = region(reference, 'Stable Core');
  return source.slice(0, current.start) + stable.content + source.slice(current.end);
}

function restoreChatFadeForStableComparison(source, reference) {
  let normalized = source;
  // Keep the adjacent Scroll Bottom factory out of the legacy Fade range while
  // restoring the pre-module Fade implementation for Stable-equivalence tests.
  const scrollEngineStartMarker = '  /* TLE_CHAT_SCROLL_BOTTOM_ENGINE_START */';
  const scrollEngineEndMarker = '  /* TLE_CHAT_SCROLL_BOTTOM_ENGINE_END */';
  let scrollEngineRegion = null;
  if (normalized.includes(scrollEngineStartMarker)) {
    const start = normalized.indexOf(scrollEngineStartMarker);
    const end = normalized.indexOf(scrollEngineEndMarker, start);
    assert.ok(start >= 0 && end > start, 'Cannot isolate Scroll Bottom factory during Fade normalization.');
    scrollEngineRegion = normalized.slice(start, end + scrollEngineEndMarker.length);
    normalized = normalized.slice(0, start) + normalized.slice(end + scrollEngineEndMarker.length);
  }
  const fadeStart = reference.indexOf('  // Optional Fade Engine.');
  const fadeEnd = reference.indexOf('  function readRecentChatSettings(', fadeStart);
  assert.ok(fadeStart >= 0 && fadeEnd > fadeStart,
    'Cannot restore the legacy Chat Fade implementation for Stable comparison.');
  const legacyFade = reference.slice(fadeStart, fadeEnd);
  const coreStart = normalized.indexOf('  /* TLE_CHAT_FADE_CORE_START */');
  const coreEnd = normalized.indexOf('  /* TLE_CHAT_FADE_CORE_END */', coreStart);
  assert.ok(coreStart >= 0 && coreEnd > coreStart, 'Cannot locate the modular Chat Fade Core API block.');
  const coreEndAfter = normalized.indexOf('\n', coreEnd) + 1;
  normalized = normalized.slice(0, coreStart) + legacyFade + normalized.slice(coreEndAfter);

  const fadeState = topLevelObjectPropertyBlock(reference, 'chatFade');
  normalized = replaceOnce(
    normalized,
    '    // Fade runtime state is private to the active chat.fade engine.\n',
    fadeState,
    'Stable Chat Fade runtime state',
  );

  const diagnosticStart = 'function collectModuleRuntimeSnapshot()';
  function diagnosticFadeBlock(value, label) {
    const section = value.indexOf(diagnosticStart);
    const start = value.indexOf('      chatFade: {', section);
    const end = value.indexOf('      },', start);
    assert.ok(section >= 0 && start > section && end > start,
      label + ': cannot locate Chat Fade diagnostics property');
    return { start, end: end + '      },'.length, content: value.slice(start, end + '      },'.length) };
  }
  const currentDiagnostic = diagnosticFadeBlock(normalized, 'Development Core');
  const stableDiagnostic = diagnosticFadeBlock(reference, 'Stable Core');
  normalized = normalized.slice(0, currentDiagnostic.start) + stableDiagnostic.content
    + normalized.slice(currentDiagnostic.end);

  const currentDestroyStart = normalized.lastIndexOf('  function destroy() {');
  const stableDestroyStart = reference.lastIndexOf('  function destroy() {');
  const currentCleanupStart = normalized.indexOf('    for (const unsubscribe of chatFadeModuleEventCleanups.splice(0))', currentDestroyStart);
  const currentCleanupEnd = normalized.indexOf('    search.observer?.disconnect();', currentCleanupStart);
  const stableCleanupStart = reference.indexOf('    clearChatFadeBottomPadding();', stableDestroyStart);
  const stableCleanupEnd = reference.indexOf('    search.observer?.disconnect();', stableCleanupStart);
  assert.ok(currentDestroyStart >= 0 && currentCleanupStart > currentDestroyStart && currentCleanupEnd > currentCleanupStart,
    'Cannot locate modular Chat Fade teardown block.');
  assert.ok(stableCleanupStart > stableDestroyStart && stableCleanupEnd > stableCleanupStart,
    'Cannot locate Stable Chat Fade teardown block.');
  normalized = normalized.slice(0, currentCleanupStart)
    + reference.slice(stableCleanupStart, stableCleanupEnd)
    + normalized.slice(currentCleanupEnd);

  normalized = replaceOnce(
    normalized,
    'chatFadeWallpaper: chatFadeStatus.wallpaperObserverPresent, chatFadeParent: chatFadeStatus.parentObserverPresent, chatFadeResize: chatFadeStatus.resizeObserverPresent',
    'chatFadeWallpaper: Boolean(state.chatFade.wallpaperObserver), chatFadeParent: Boolean(state.chatFade.wallpaperParentObserver), chatFadeResize: Boolean(state.chatFade.resizeObserver)',
    'Stable Chat Fade observer diagnostics',
  );

  normalized = replaceOnce(
    normalized,
    '    const chatFadeStatus = getChatFadeStatus();\n',
    '',
    'Stable Chat Fade diagnostics facade',
  );

  normalized = replaceOnce(
    normalized,
    "|| (target?.tagName === 'IMG' && chatFadeEngine?.containsWallpaperNode?.(target))) {",
    "|| (target?.tagName === 'IMG' && state.chatFade.bg1?.contains(target))) {",
    'Stable Chat Fade wallpaper image listener',
  );
  normalized = replaceFunctionFromReference(normalized, reference, 'createStyle');
  if (normalized.includes('  /* TLE_CHAT_FADE_MODULE_BRIDGE_START */')) {
    normalized = removeRegion(normalized,
      '  /* TLE_CHAT_FADE_MODULE_BRIDGE_START */',
      '  /* TLE_CHAT_FADE_MODULE_BRIDGE_END */');
  }
  if (scrollEngineRegion) {
    normalized = insertBefore(normalized, '  function closePromptEditorSafely(',
      scrollEngineRegion + '\n\n', 'Scroll Bottom factory relocation');
  }
  return normalized;
}


function restoreChatScrollBottomForStableComparison(source, reference) {
  let normalized = source;
  // Remove the module-owned region first so its private helpers do not collide
  // with the legacy Core function names restored for the equivalence comparison.
  normalized = removeRegion(normalized,
    '  /* TLE_CHAT_SCROLL_BOTTOM_MODULE_BRIDGE_START */',
    '  /* TLE_CHAT_SCROLL_BOTTOM_MODULE_BRIDGE_END */');
  normalized = removeRegion(normalized,
    '  /* TLE_CHAT_SCROLL_BOTTOM_ENGINE_START */',
    '  /* TLE_CHAT_SCROLL_BOTTOM_ENGINE_END */');
  normalized = replaceOnce(
    normalized,
    "    for (const unsubscribe of chatScrollBottomModuleEventCleanups.splice(0)) {\n      try { unsubscribe(); } catch {}\n    }\n    try { chatScrollBottomEngine?.destroy?.(); } catch (error) {\n      console.error('[TLE Scroll Bottom] Engine cleanup failed.', error);\n    }\n    chatScrollBottomEngine = null;\n    chatScrollBottomEngineOwner = 'none';\n",
    '    destroyScrollBottom();\n',
    'Stable Scroll Bottom teardown',
  );
  const stateComment = '    // Scroll Bottom runtime state is private to the active chat.scroll-bottom engine.\n';
  normalized = replaceOnce(normalized, stateComment,
    topLevelObjectPropertyBlock(reference, 'scrollBottom'), 'Stable Scroll Bottom runtime state');

  normalized = insertFunctionsBefore(normalized, reference,
    ['queueScrollBottomUpdate', 'updateScrollBottomButton', 'onScrollBottomClick'],
    '  function isNativeGenerationVisible(', 'Stable Scroll Bottom update helpers');
  normalized = insertBefore(normalized, '  function queueScrollBottomUpdate(',
    topLevelConstBlock(reference, 'SCROLL_BOTTOM_THRESHOLD').trimEnd() + '\n\n',
    'Stable Scroll Bottom threshold');
  normalized = insertFunctionsBefore(normalized, reference,
    ['syncScrollBottomElements', 'bindScrollBottomEvents', 'destroyScrollBottom'],
    '  function closePromptEditorSafely(', 'Stable Scroll Bottom DOM and event helpers');
  normalized = replaceFunctionFromReference(normalized, reference, 'setScrollBottomEnabled');

  const diagnosticLine = value => {
    const line = value.split('\n').find(item => item.includes('scrollBottom: ') && item.includes('buttonPresent:'));
    assert.ok(line, 'Cannot locate Scroll Bottom diagnostics line');
    return line;
  };
  normalized = replaceOnce(normalized, diagnosticLine(normalized), diagnosticLine(reference),
    'Stable Scroll Bottom diagnostics');

  normalized = replaceOnce(
    normalized,
    "  if (chatFadeEnabled) scheduleChatFadeRefresh();\n  else setChatFadeStatus('渐隐侠默认关闭。');\n  startChatScrollBottomFallback();\n  setDiagnosticMode(diagnosticMode);",
    "  if (chatFadeEnabled) scheduleChatFadeRefresh();\n  else setChatFadeStatus('渐隐侠默认关闭。');\n  if (scrollBottomEnabled) {\n    syncScrollBottomElements();\n    bindScrollBottomEvents();\n  }\n  setDiagnosticMode(diagnosticMode);",
    'Stable Scroll Bottom startup',
  );
  normalized = replaceOnce(
    normalized,
    '      chatScrollBottomEngine?.refresh?.();\n      queueInfoRefresh();',
    '      syncScrollBottomElements();\n      queueInfoRefresh();',
    'Stable Scroll Bottom structural refresh',
  );

  return normalized;
}

function removeRegion(source, startMarker, endMarker) {
  assert.equal(count(source, startMarker), 1, 'Expected one module start marker: ' + startMarker);
  assert.equal(count(source, endMarker), 1, 'Expected one module end marker: ' + endMarker);
  const start = source.indexOf(startMarker), end = source.indexOf(endMarker, start);
  assert.ok(end > start, 'Invalid module marker order: ' + startMarker);
  return source.slice(0, start) + source.slice(end + endMarker.length);
}
function restoreSessionMaskForStableComparison(source, reference) {
  let normalized = source;
  normalized = replaceObjectPropertyFromReference(normalized, reference, 'chatTools');
  normalized = replaceFunctionFromReference(normalized, reference, 'createStyle');
  normalized = replaceOnce(normalized, '      pageRegistryUI: null,\n', '', 'Session Page Registry state');

  const legacyClickStart = reference.indexOf("      const maskAction = target.closest('[data-mask-hero-action]');");
  const legacyClickEnd = reference.indexOf("      const quickAction = target.closest('[data-chat-quick-action]');", legacyClickStart);
  assert.ok(legacyClickStart >= 0 && legacyClickEnd > legacyClickStart, 'Cannot restore legacy Mask Hero click delegation for stable comparison');
  normalized = insertBefore(
    normalized,
    "      const quickAction = target.closest('[data-chat-quick-action]');",
    reference.slice(legacyClickStart, legacyClickEnd),
    'Stable Mask Hero click delegation',
  );

  const runtimeStart = reference.indexOf('  let maskHeroRuntime = {');
  const runtimeEnd = reference.indexOf('\n  };', runtimeStart);
  assert.ok(runtimeStart >= 0 && runtimeEnd > runtimeStart, 'Cannot restore legacy Mask Hero runtime state for stable comparison');
  const runtimeBlock = reference.slice(runtimeStart, runtimeEnd + '\n  };'.length);
  normalized = insertBefore(
    normalized,
    '  let chatToolsEnabled = getStoredBool(CHAT_TOOLS_ENABLED_KEY, true);',
    runtimeBlock + '\n',
    'Stable Mask Hero runtime state',
  );

  const functionsStart = reference.indexOf('  function maskHeroIsUnsafeRegex(');
  const functionsEnd = reference.indexOf('  async function openRecentChatItem(', functionsStart);
  assert.ok(functionsStart >= 0 && functionsEnd > functionsStart, 'Cannot restore legacy Mask Hero functions for stable comparison');
  const functionsBlock = reference.slice(functionsStart, functionsEnd);
  normalized = insertBefore(normalized, '  async function openRecentChatItem(', functionsBlock, 'Stable Mask Hero functions');

  // Restore the legacy Core destroy hooks only in the Stable-equivalence view.
  // The modular Core delegates these effects to session.mask's stop lifecycle.
  normalized = replaceOnce(
    normalized,
    '    closeQuickPanel(false);\n    closeChatTools(false);\n',
    '    closeQuickPanel(false);\n    maskHeroClearEffects();\n    maskHeroClearAssetHistoryPreviews();\n    closeChatTools(false);\n',
    'Stable Mask Hero destroy cleanup',
  );

  const stableDiagnostic = reference.split('\n').find(line => line.includes('maskHero: { enabled: maskHeroEnabled,'));
  assert.ok(stableDiagnostic, 'Cannot locate Stable Mask Hero diagnostic field');
  const currentDiagnostic = normalized.split('\n').find(line => line.includes("maskHero: moduleKernel.getAPI('session.mask')"));
  assert.ok(currentDiagnostic, 'Cannot locate modular Session Mask diagnostic field');
  normalized = replaceOnce(normalized, currentDiagnostic, stableDiagnostic, 'Stable Mask Hero diagnostic field');

  return normalized;
}

function stripSessionCompanionLegacy(source) {
  let normalized = source;
  const cssStart = '#tle-chat-tools-panel [data-chat-tools-page="plans"]';
  const cssEnd = '.tle-companion-schedule-row > select { grid-column: 1 / -1; }\n}';
  const cssIndex = normalized.indexOf(cssStart);
  if (cssIndex >= 0) {
    const end = normalized.indexOf(cssEnd, cssIndex);
    assert.ok(end > cssIndex, 'Cannot locate legacy Companion CSS end');
    normalized = normalized.slice(0, cssIndex) + normalized.slice(end + cssEnd.length);
  }

  const businessStart = normalized.indexOf('// 配套侠：角色方案与当前宿主快切控件共享同一套原生切换器');
  if (businessStart >= 0) {
    const businessEnd = normalized.indexOf('  function setChatToolsPage(', businessStart);
    assert.ok(businessEnd > businessStart, 'Cannot locate legacy Companion Core block end');
    normalized = normalized.slice(0, businessStart) + normalized.slice(businessEnd);
  }

  const pageStart = '      <section class="tle-chat-tools-page" data-chat-tools-page="plans" hidden>';
  const pageIndex = normalized.indexOf(pageStart);
  if (pageIndex >= 0) {
    const pageEndToken = '      </section>\n';
    const pageEnd = normalized.indexOf(pageEndToken, pageIndex);
    assert.ok(pageEnd > pageIndex, 'Cannot locate legacy Companion page markup end');
    normalized = normalized.slice(0, pageIndex) + normalized.slice(pageEnd + pageEndToken.length);
  }

  const registration = "  sessionPageRegistry.core.register({\n    id: 'plans', label: '配套方案', order: 30,\n    onActivate() {\n      companionRefreshList();\n      companionOnChatChanged();\n    },\n  });\n";
  normalized = normalized.replace(registration, '');

  const clickStart = "      const companionAction = target.closest('[data-companion-action]')?.dataset.companionAction;\n";
  const clickEnd = "      const tab = target.closest('[data-chat-tools-tab]');";
  const clickIndex = normalized.indexOf(clickStart);
  if (clickIndex >= 0) {
    const end = normalized.indexOf(clickEnd, clickIndex);
    assert.ok(end > clickIndex, 'Cannot locate legacy Companion page click handler end');
    normalized = normalized.slice(0, clickIndex) + normalized.slice(end);
  }

  const optionalClick = "    const companionAction = event.target.closest?.('#' + ID.panel + ' [data-tle-companion-open]')?.dataset.tleCompanionOpen;\n    if (companionAction === 'new') { void companionOpenEditor(); return; }\n    if (companionAction === 'manage') { companionOpenManager(); return; }\n";
  normalized = normalized.replace(optionalClick, '');
  normalized = normalized.replace('  companionBindEvents();\n', '');
  normalized = normalized.replaceAll('class="tle-companion-actions"', 'class="tle-optional-actions"');
  normalized = normalized.replace('    companionCleanup();\n', '');
  normalized = normalized.replace('      companionOnChatChanged(); // native quick switch fallback\n', '');

  const quickUIStart = "    'quick-ui': Object.freeze({";
  const quickUIIndex = normalized.indexOf(quickUIStart);
  if (quickUIIndex >= 0) {
    const quickUIEndToken = "    }),\n  });\n\n  const moduleKernel";
    const end = normalized.indexOf(quickUIEndToken, quickUIIndex);
    assert.ok(end > quickUIIndex, 'Cannot locate Quick UI service boundary');
    normalized = normalized.slice(0, quickUIIndex) + normalized.slice(end + "    }),\n".length);
  }

  normalized = normalized.replace(
    "          getCurrentRole(){assertActive();const role=companionCurrentRole();return role?Object.freeze({...role}):null;},",
    "          getCurrentRole(){assertActive();const context=HOST_WIN.SillyTavern?.getContext?.();if(!context||context.groupId!=null)return null;const character=context.characters?.[context.characterId];return character?.avatar?Object.freeze({key:String(character.avatar),name:String(character.name||'未命名角色')}):null;},",
  );
  return normalized;
}

function restoreSessionShortcutsForStableComparison(source, reference) {
  let normalized = source;
  const stateStart = "  const CHAT_TOOLS_ENABLED_KEY = 'tle.chatTools.enabled';";
  const stateEnd = '  function setRecordPreviewEnabled(enabled) {';
  const currentStart = normalized.indexOf(stateStart);
  const currentEnd = normalized.indexOf(stateEnd, currentStart);
  const referenceStart = reference.indexOf(stateStart);
  const referenceEnd = reference.indexOf(stateEnd, referenceStart);
  assert.ok(currentStart >= 0 && currentEnd > currentStart && referenceStart >= 0 && referenceEnd > referenceStart,
    'Cannot restore the Stable Session Hero preference/state block');
  normalized = normalized.slice(0, currentStart)
    + reference.slice(referenceStart, referenceEnd)
    + normalized.slice(currentEnd);


  for (const name of [
    'setChatShortcutDestination',
    'createStyle',
    'quickCatalog',
    'createPanel',
    'queueChatShortcutRefresh',
    'handleChatToolsButtonClick',
    'protectRailPress',
    'openNativePanelForInfo',
  ]) {
    normalized = replaceFunctionFromReference(normalized, reference, name);
  }
  return normalized;
}
function normalizePresetStreamingFeature(source, reference) {
  let normalized = source;
  // These are the exact Core UI regions changed only to host the Test-only
  // streaming controls. Their dedicated regression test covers the new UI.
  for (const name of [
    'createStyle',
    'createPanel',
    'queueChatShortcutRefresh',
    'optionalCardMarkup',
    'renderInfoSettings',
    'updateInfoStation',
    'makeQuickPanel',
    'onClickCapture',
  ]) {
    const signature = new RegExp('^  function ' + name + '\\(', 'm');
    if (signature.test(normalized) && signature.test(reference)) {
      normalized = replaceFunctionFromReference(normalized, reference, name);
    }
  }

  // Restore the Stable document listeners after removing the delegated jQuery
  // handler and the two event-aware wrappers added for the streaming control.
  const clickListener = "  HOST_DOC.addEventListener('click', queueInfoRefresh, { signal: state.abort.signal });";
  const currentEventStart = normalized.indexOf('  const nativeStreamingJQuery = HOST_WIN.jQuery || HOST_WIN.$;');
  if (currentEventStart >= 0) {
    const currentEventEndIndex = normalized.indexOf(clickListener, currentEventStart);
    const referenceEventStart = reference.indexOf("  HOST_DOC.addEventListener('change', queueInfoRefresh, { signal: state.abort.signal });");
    const referenceEventEndIndex = reference.indexOf(clickListener, referenceEventStart);
    assert.ok(currentEventEndIndex > currentEventStart && referenceEventEndIndex > referenceEventStart,
      'Cannot normalize the Test-only streaming event listener region.');
    normalized = normalized.slice(0, currentEventStart)
      + reference.slice(referenceEventStart, referenceEventEndIndex + clickListener.length)
      + normalized.slice(currentEventEndIndex + clickListener.length);
  }

  const currentPresetListener = `  HOST_WIN.addEventListener('preset_changed', () => {
    syncNativeStreamingToggleViews();
    queueInfoRefresh();
  }, { signal: state.abort.signal });`;
  const stablePresetListener = `  HOST_WIN.addEventListener('preset_changed', queueInfoRefresh, { signal: state.abort.signal });`;
  if (normalized.includes(currentPresetListener)) {
    normalized = normalized.replace(currentPresetListener, stablePresetListener);
  }

  // The new helpers exist only to render/control the Test-only UI.
  const helperStart = normalized.indexOf('  function getNativeStreamingControl() {');
  const helperEnd = normalized.indexOf('  function getActiveChatActionContext() {', helperStart);
  if (helperStart >= 0 || helperEnd >= 0) {
    assert.ok(helperStart >= 0 && helperEnd > helperStart,
      'Native streaming helper region boundaries must stay paired.');
    normalized = normalized.slice(0, helperStart) + normalized.slice(helperEnd);
  }
  return normalized;
}

export function normalizeCoreSource(source, referenceSource = null) {
  let normalized = source;
  if (normalized.includes('TLE_PERFORMANCE_SAMPLER_START')) {
    normalized = normalizePerformanceSamplerOverlay(normalized);
  }
  const hasModules = normalized.includes('TLE_MODULE_KERNEL_START') || normalized.includes('TLE_MODULE_LOADER_START') || normalized.includes('TLE_SESSION_PAGE_REGISTRY_START');
  if (hasModules) {
    if (referenceSource && source !== referenceSource) {
      const channelStart = "  const moduleChannel = HOST_WIN.__TLE_REMOTE_LOADER_DIAGNOSTICS__?.channel === 'test' ? 'test' : 'stable';";
      const loaderStart = '  const moduleLoader = TLEModuleLoaderBundle.createModuleLoader({';
      const currentStart = normalized.indexOf(channelStart);
      const currentEnd = normalized.indexOf(loaderStart, currentStart);
      const referenceStart = referenceSource.indexOf(channelStart);
      const referenceEnd = referenceSource.indexOf(loaderStart, referenceStart);
      assert.ok(currentStart >= 0 && currentEnd > currentStart && referenceStart >= 0 && referenceEnd > referenceStart,
        'Test manifest URL normalization requires the matching Stable baseline block');
      normalized = normalized.slice(0, currentStart) + referenceSource.slice(referenceStart, referenceEnd) + normalized.slice(currentEnd);
    }
    if (referenceSource && source !== referenceSource) {
      // Restore the legacy Stable implementation only when the reference predates the modular Core.
      // manager function only inside the Stable-equivalence comparison.
      normalized = restoreAvatarEngineForStableComparison(normalized, referenceSource);
      normalized = restoreGalleryHomeForStableComparison(normalized, referenceSource);
      normalized = restoreOrganizerContentForStableComparison(normalized, referenceSource);
      if (!referenceSource.includes('TLE_CHAT_FADE_MODULE_BRIDGE_START')) {
        normalized = restoreChatFadeForStableComparison(normalized, referenceSource);
      }
      if (!referenceSource.includes('TLE_CHAT_SCROLL_BOTTOM_MODULE_BRIDGE_START')) {
        normalized = restoreChatScrollBottomForStableComparison(normalized, referenceSource);
      }
      // Keep both independently optimized engines on their immutable Stable
      // fallback source for equivalence only; build tests cover current parity.
      for (const engine of ['CHAT_FADE_ENGINE', 'CHAT_SCROLL_BOTTOM_ENGINE']) {
        const start = '  /* TLE_' + engine + '_START */';
        const end = '  /* TLE_' + engine + '_END */';
        const a = normalized.indexOf(start), b = normalized.indexOf(end, a);
        const ra = referenceSource.indexOf(start), rb = referenceSource.indexOf(end, ra);
        if (a >= 0 && b > a && ra >= 0 && rb > ra) {
          normalized = normalized.slice(0, a) + referenceSource.slice(ra, rb + end.length) + normalized.slice(b + end.length);
        }
      }
      if (!referenceSource.includes('  let moduleLoaderReady = Promise.resolve(false);\n\n')) {
        normalized = replaceOnce(normalized,
          '  let moduleLoaderReady = Promise.resolve(false);\n\n',
          '',
          'Organizer Content module readiness state');
      }
      normalized = replaceFunctionFromReference(normalized, referenceSource, 'openQuickGroupManager');
      normalized = restoreSessionShortcutsForStableComparison(normalized, referenceSource);
      // Phase 5 Test-only candidate differences; the actual behavior is covered
      // separately by tle-phase5-hotspots.test.mjs.
      for (const name of [
        'syncFloorZeroClearance', 'isActuallyVisible', 'hasOpenChatOverlay',
        'isViewportCoveringFixedSurface', 'hasExternalFullscreenSurfaceAtChatToolsButton',
        'openQuickPicker', 'updateInfoStation', 'getInfoValues', 'rememberReasoningFormat',
        'updateWorkspaceHeader', 'updateDockToggle',
      ]) {
        normalized = replaceFunctionFromReference(normalized, referenceSource, name);
      }
      // Restore the optimized Core Chat Shortcut observer for Stable-equivalence comparison.
      const chatShortcutObserverStartMarker = '  state.chatShortcutObserver = new HOST_WIN.MutationObserver';
      const chatShortcutObserverEnd = "  HOST_DOC.addEventListener('change', (event) => {";
      const currentChatShortcutStart = normalized.indexOf(chatShortcutObserverStartMarker);
      const currentChatShortcutEnd = normalized.indexOf(chatShortcutObserverEnd, currentChatShortcutStart);
      // The Stable baseline itself contains the opt-in profiler wrappers. Strip
      // those adapters before restoring this observer block, otherwise the
      // normalization step would reintroduce the very wrappers removed above.
      const referenceWithoutProfiler = referenceSource.includes('TLE_PERFORMANCE_SAMPLER_START')
        ? normalizePerformanceSamplerOverlay(referenceSource)
        : referenceSource;
      const referenceChatShortcutStart = referenceWithoutProfiler.indexOf(chatShortcutObserverStartMarker);
      const referenceChatShortcutEnd = referenceWithoutProfiler.indexOf(chatShortcutObserverEnd, referenceChatShortcutStart);
      assert.ok(currentChatShortcutStart >= 0 && currentChatShortcutEnd > currentChatShortcutStart
        && referenceChatShortcutStart >= 0 && referenceChatShortcutEnd > referenceChatShortcutStart,
      'Cannot isolate the Core Chat Shortcut observer during Stable-equivalence normalization');
      normalized = normalized.slice(0, currentChatShortcutStart)
        + referenceWithoutProfiler.slice(referenceChatShortcutStart, referenceChatShortcutEnd)
        + normalized.slice(currentChatShortcutEnd);
      // Restore the pre-audit Core observer block for Stable-equivalence comparison.
      const themeObserverStart = '  state.themeObserver = new HOST_WIN.MutationObserver';
      const themeObserverEnd = '  // Refresh only on host UI mutations/events; no timer or continuous DOM polling.';
      const currentThemeObserverStart = normalized.indexOf(themeObserverStart);
      const currentThemeObserverEnd = normalized.indexOf(themeObserverEnd, currentThemeObserverStart);
      const referenceThemeObserverStart = referenceSource.indexOf(themeObserverStart);
      const referenceThemeObserverEnd = referenceSource.indexOf(themeObserverEnd, referenceThemeObserverStart);
      assert.ok(currentThemeObserverStart >= 0 && currentThemeObserverEnd > currentThemeObserverStart
        && referenceThemeObserverStart >= 0 && referenceThemeObserverEnd > referenceThemeObserverStart,
      'Cannot isolate the Core theme observer during Stable-equivalence normalization');
      normalized = normalized.slice(0, currentThemeObserverStart)
        + referenceSource.slice(referenceThemeObserverStart, referenceThemeObserverEnd)
        + normalized.slice(currentThemeObserverEnd);
      // Information-station refresh cancellation is a Test-only lifecycle change.
      const infoRefreshStart = '  // Refresh only on host UI mutations/events; no timer or continuous DOM polling.';
      const infoRefreshEnd = '  // Initialize the nested reasoning disclosure automatically when TT opens';
      const ia = normalized.indexOf(infoRefreshStart), ib = normalized.indexOf(infoRefreshEnd, ia);
      const ira = referenceSource.indexOf(infoRefreshStart), irb = referenceSource.indexOf(infoRefreshEnd, ira);
      assert.ok(ia >= 0 && ib > ia && ira >= 0 && irb > ira, 'Cannot normalize the station refresh lifecycle');
      normalized = normalized.slice(0, ia) + referenceSource.slice(ira, irb) + normalized.slice(ib);
      // Restore the complete pre-optimization settings-observer region for Stable-equivalence comparison.
      // The Test candidate narrows both observers to the native settings root; Stable keeps the original body scope.
      const settingsObserverStart = '  // Initialize the nested reasoning disclosure automatically when TT opens';
      const settingsObserverEnd = "  HOST_WIN.addEventListener('chat_changed', queueInfoRefresh, { signal: state.abort.signal });";
      const currentSettingsObserverStart = normalized.indexOf(settingsObserverStart);
      const currentSettingsObserverEnd = normalized.indexOf(settingsObserverEnd, currentSettingsObserverStart);
      const referenceSettingsObserverStart = referenceSource.indexOf('  // Initialize the nested reasoning disclosure automatically when TT opens');
      const referenceSettingsObserverEnd = referenceSource.indexOf(settingsObserverEnd, referenceSettingsObserverStart);
      assert.ok(currentSettingsObserverStart >= 0 && currentSettingsObserverEnd > currentSettingsObserverStart
        && referenceSettingsObserverStart >= 0 && referenceSettingsObserverEnd > referenceSettingsObserverStart,
      'Cannot isolate the settings-observer region during Stable-equivalence normalization');
      normalized = normalized.slice(0, currentSettingsObserverStart)
        + referenceSource.slice(referenceSettingsObserverStart, referenceSettingsObserverEnd)
        + normalized.slice(currentSettingsObserverEnd);
      normalized = replaceFunctionFromReference(normalized, referenceSource, 'initializeReasoningDisclosure');
      if (/^  function markReasoningDisclosureInitialized\(/m.test(normalized)
        && !/^  function markReasoningDisclosureInitialized\(/m.test(referenceSource)) {
        normalized = removeFunctionBlock(normalized, 'markReasoningDisclosureInitialized');
      }
      // Engine Panel presentation is intentionally being reorganized in the
      // Test Core. Restore the Stable panel implementation for this comparison
      // while dedicated UI tests verify the new folds and version list.
      normalized = replaceFunctionFromReference(normalized, referenceSource, 'createPanel');
      normalized = replaceFunctionFromReference(normalized, referenceSource, 'ensureHomeFeatureSection');
      normalized = replaceFunctionFromReference(normalized, referenceSource, 'updateGalleryHomeVersionLabel');
      for (const name of ['createLegacyPanelInlineDrawer', 'migrateLegacyPanelSectionToDrawer', 'migrateLegacyPanelFoldLayout']) {
        if (new RegExp('^  function ' + name + '\\(', 'm').test(normalized)
          && !new RegExp('^  function ' + name + '\\(', 'm').test(referenceSource)) {
          normalized = removeFunctionBlock(normalized, name);
        }
      }
    }
    normalized = removeRegion(normalized, '  /* TLE_MODULE_KERNEL_START */', '  /* TLE_MODULE_KERNEL_END */');
    normalized = removeRegion(normalized, '  /* TLE_MODULE_LOADER_START */', '  /* TLE_MODULE_LOADER_END */');
    normalized = removeRegion(normalized, '  /* TLE_SESSION_PAGE_REGISTRY_START */', '  /* TLE_SESSION_PAGE_REGISTRY_END */');
    if (normalized.includes('  /* TLE_GALLERY_MODULE_BRIDGE_START */')) {
      normalized = removeRegion(normalized, '  /* TLE_GALLERY_MODULE_BRIDGE_START */', '  /* TLE_GALLERY_MODULE_BRIDGE_END */');
    }
    normalized = normalized.replace(
      '  galleryHome.start();\n\n  createStyle();',
      '  galleryHome.start();\n  createStyle();',
    );
    if (normalized.includes('  /* TLE_GALLERY_MODULE_DESTROY_START */')) {
      normalized = removeRegion(normalized, '  /* TLE_GALLERY_MODULE_DESTROY_START */', '  /* TLE_GALLERY_MODULE_DESTROY_END */');
    }
    normalized = normalized.replace(
      '  function destroy() {\n    if (state.destroyed) return;\n  \n    try { moduleLoader.destroy(); }',
      '  function destroy() {\n    if (state.destroyed) return;\n    try { moduleLoader.destroy(); }',
    );
    if (referenceSource) {
      for (const name of ['setChatToolsPage', 'setMaskHeroEnabled', 'createChatTools', 'openChatTools', 'closeChatTools']) {
        normalized = replaceFunctionFromReference(normalized, referenceSource, name);
      }
    }
    normalized = replaceOnce(normalized, '      pageRegistryUI: null,\n', '', 'Session Page Registry state');
    const registrySetupStart = '  const sessionPageRegistry = TLESessionPageRegistryBundle.createSessionPageRegistry({';
    const registrySetupEnd = '  const coreModuleServices = Object.freeze({';
    const registrySetupStartIndex = normalized.indexOf(registrySetupStart);
    const registrySetupEndIndex = normalized.indexOf(registrySetupEnd, registrySetupStartIndex);
    assert.ok(registrySetupStartIndex >= 0 && registrySetupEndIndex > registrySetupStartIndex,
      'Cannot isolate the Session Page Registry Core registration block');
    assert.equal(count(normalized, registrySetupStart), 1);
    assert.equal(count(normalized, registrySetupEnd), 1);
    normalized = normalized.slice(0, registrySetupStartIndex) + normalized.slice(registrySetupEndIndex);
    const servicesStart = '  const coreModuleServices = Object.freeze({';
    const servicesEnd = '  const moduleKernel = TLEModuleKernelBundle.createModuleKernel({';
    const servicesStartIndex = normalized.indexOf(servicesStart);
    const servicesEndIndex = normalized.indexOf(servicesEnd, servicesStartIndex);
    assert.ok(servicesStartIndex >= 0 && servicesEndIndex > servicesStartIndex,
      'Cannot isolate the Core shared services registry');
    assert.equal(count(normalized, servicesStart), 1);
    assert.equal(count(normalized, servicesEnd), 1);
    normalized = normalized.slice(0, servicesStartIndex) + normalized.slice(servicesEndIndex);
    for (const marker of [
      '/* TLE_AVATAR_ENGINE_START */\n','/* TLE_AVATAR_ENGINE_END */\n',
      '/* TLE_GALLERY_HOME_START */\n','/* TLE_GALLERY_HOME_END */\n',
    ]) normalized = normalized.replaceAll(marker, '');
    const setupStart = '  const moduleKernel = TLEModuleKernelBundle.createModuleKernel({';
    const setupEnd = '  function destroy() {\n    if (state.destroyed) return;';
    const start = normalized.indexOf(setupStart), end = normalized.indexOf(setupEnd, start);
    assert.ok(start >= 0 && end > start, 'Cannot isolate the Module Kernel/Loader Core integration block');
    assert.equal(count(normalized, setupStart), 1);
    assert.equal(count(normalized, setupEnd), 1);
    normalized = normalized.slice(0, start) + normalized.slice(end);
    const moduleDestroy =
      "    try { moduleLoader.destroy(); } catch (error) { console.error('[TLE Module Loader] 卸载模块加载器失败。', error); }\n" +
      "    try { moduleKernel.destroy(); } catch (error) { console.error('[TLE Module Kernel] 卸载模块失败。', error); }\n" +
      "    try { state.chatTools.pageRegistryUI?.destroy(); } catch (error) {\n" +
      "      console.warn('[TLE Session] 卸载页面注册 UI 失败。', error);\n" +
      "    }\n" +
      "    state.chatTools.pageRegistryUI = null;\n" +
      "    try { sessionPageRegistry.core.destroy(); } catch (error) {\n" +
      "      console.warn('[TLE Session] 卸载页面注册表失败。', error);\n" +
      "    }\n" +
      "    try { galleryHome?.stop(); } catch (error) { console.warn('[TLE Gallery] 卸载画廊失败', error); }\n" +
      "    galleryHome = null;\n    hdAvatarEngine = null;";
    const stableDestroy =
      "    try { galleryHome?.stop(); } catch (error) { console.warn('[TLE Gallery] 卸载画廊失败', error); }\n" +
      "    galleryHome = null;\n" +
      "    try { hdAvatarEngine?.stop?.(); } catch (error) { console.warn('[TLE HD Avatar] 卸载高清头像引擎失败', error); }\n" +
      "    hdAvatarEngine = null;";
    normalized = replaceOnce(normalized, moduleDestroy, stableDestroy, 'Core destroy');
    if (referenceSource && /^  function hiddenFloorGuardStop\(/m.test(referenceSource)) {
      normalized = replaceOnce(normalized,
        '    state.destroyed = true;\n    navEdgeSwipeAbort?.abort();',
        '    state.destroyed = true;\n    hiddenFloorGuardStop();\n    navEdgeSwipeAbort?.abort();',
        'Session Floor destroy cleanup order',
      );
    }
    normalized = replaceOnce(normalized, '      commandsUsedByTLE: moduleKernel.getAPI(\'session.floor\')?.commandsUsedByTLE || [],',
      '      commandsUsedByTLE: CHAT_ACTIONS.map(item => `/${item.id === \'jump\' ? \'chat-jump\' : item.id}`),',
      'Session Floor diagnostics command list');
    normalized = replaceOnce(normalized, 'actions: moduleKernel.getAPI(\'session.floor\')?.actions || []',
      'actions: CHAT_ACTIONS.map(item => item.id)', 'Session Floor diagnostics action list');
    normalized = replaceOnce(normalized, 'sessionFloor: Boolean(moduleKernel.getAPI(\'session.floor\')?.isObserving?.())',
      'chatTools: Boolean(state.chatTools.observer)', 'Session Floor diagnostics observer field');
    normalized = replaceOnce(normalized, '    modules: moduleKernel,\n    moduleLoader,\n    moduleApiVersion: moduleKernel.apiVersion,\n', '', 'Core public API');

    const moduleHealthMarker = '<div class="tle-module-health" data-tle-module-health>';
    if (normalized.includes(moduleHealthMarker)) {
      assert.equal(count(normalized, moduleHealthMarker), 1, 'Expected one module health UI block');
      const markerIndex = normalized.indexOf(moduleHealthMarker);
      const lineStart = normalized.lastIndexOf('\n', markerIndex) + 1;
      const blockStart = normalized.slice(lineStart, markerIndex).trim() === '' ? lineStart : markerIndex;
      const divTags = /<\/?div\b[^>]*>/g;
      divTags.lastIndex = markerIndex;
      let depth = 0;
      let blockEnd = -1;
      let match;
      while ((match = divTags.exec(normalized))) {
        if (match[0].startsWith('</')) depth -= 1;
        else if (!match[0].endsWith('/>')) depth += 1;
        if (depth === 0) {
          blockEnd = divTags.lastIndex;
          break;
        }
      }
      assert.ok(blockEnd > markerIndex, 'Cannot isolate the current nested module-health drawer');
      normalized = normalized.slice(0, blockStart) + normalized.slice(blockEnd);

      const oldDiagnosticSpacing = '        <p class="tle-muted" data-tle-diagnostic-status aria-live="polite">错误记录仅保存在当前页面内存中，最多保留最近 30 条。</p>\n\n      </section>';
      const normalizedDiagnosticSpacing = '        <p class="tle-muted" data-tle-diagnostic-status aria-live="polite">错误记录仅保存在当前页面内存中，最多保留最近 30 条。</p>\n      </section>';
      const spacingCount = count(normalized, oldDiagnosticSpacing);
      assert.ok(spacingCount <= 1, 'Diagnostic status spacing must not be duplicated');
      if (spacingCount === 1) {
        normalized = replaceOnce(normalized, oldDiagnosticSpacing, normalizedDiagnosticSpacing,
          'Test-only module health UI spacing');
      }
    }

    const healthStart = '  function collectModuleRuntimeSnapshot() {';
    const healthEnd = '  function collectDiagnosticReport() {';
    assert.equal(count(normalized, healthStart), 1, 'Expected one Test-only module health helper block');
    assert.equal(count(normalized, healthEnd), 1, 'Expected one diagnostic report function');
    const healthStartIndex = normalized.indexOf(healthStart);
    const healthEndIndex = normalized.indexOf(healthEnd, healthStartIndex);
    assert.ok(healthEndIndex > healthStartIndex, 'Invalid Test-only module health helper boundaries');
    normalized = normalized.slice(0, healthStartIndex) + normalized.slice(healthEndIndex);
    normalized = replaceOnce(
      normalized,
      '      moduleRuntime: moduleChannel === \'test\' ? diagnosticSafe(() => collectModuleRuntimeSnapshot(), null) : null,\n',
      '',
      'Test-only diagnostic report property',
    );

    normalized = replaceOnce(
      normalized,
      "    if (action === 'refresh-module-health') { void refreshModuleHealth(); return; }\n",
      '',
      'Test-only module health refresh action',
    );
    const legacyModuleHealthStartup = "  moduleLoader.start()\n    .then(() => refreshModuleHealth())\n    .catch(error => {\n      console.error('[TLE Module Loader] 启动失败。', error);\n      void refreshModuleHealth();\n    });\n";
    const awaitedModuleHealthStartup = "  moduleLoaderReady = moduleLoader.start()\n    .then(() => {\n      refreshModuleHealth();\n      queueChatShortcutRefresh();\n      return true;\n    })\n    .catch(error => {\n      console.error('[TLE Module Loader] 启动失败。', error);\n      void refreshModuleHealth();\n      return false;\n    });\n";
    const stableAwaitedModuleHealthStartup = "  moduleLoaderReady = moduleLoader.start()\n    .then(() => {\n      refreshModuleHealth();\n      return true;\n    })\n    .catch(error => {\n      console.error('[TLE Module Loader] 启动失败。', error);\n      void refreshModuleHealth();\n      return false;\n    });\n";
    if (count(normalized, awaitedModuleHealthStartup) === 1) {
      normalized = replaceOnce(normalized, awaitedModuleHealthStartup, '', 'Awaited Test-only module health startup refresh');
    } else if (count(normalized, stableAwaitedModuleHealthStartup) === 1) {
      normalized = replaceOnce(normalized, stableAwaitedModuleHealthStartup, '', 'Stable awaited module health startup refresh');
    } else {
      normalized = replaceOnce(normalized, legacyModuleHealthStartup, '', 'Legacy Test-only module health startup refresh');
    }
    normalized = normalized.replace(/^[ \t]*void refreshModuleHealth\(\);\n/gm, '');
    const legacyModuleStartup = "  moduleLoader.start().catch(error => console.error('[TLE Module Loader] 启动失败。', error));\\n";
    if (count(normalized, legacyModuleStartup) === 1) {
      normalized = replaceOnce(normalized, legacyModuleStartup, '', 'Legacy Module Loader startup');
    } else {
      assert.equal(count(normalized, legacyModuleStartup), 0,
        'Unexpected duplicate or unrecognized Module Loader startup integration');
    }
    normalized = replaceOnce(normalized,
      '  galleryHome = createTLEGalleryHome(HOST_WIN, HOST_DOC);',
      '  hdAvatarEngine = createTLEHDAvatarEngine(SCRIPT_WIN, HOST_WIN, HOST_DOC);\n  galleryHome = createTLEGalleryHome(HOST_WIN, HOST_DOC);',
      'HD Avatar fallback');
      // Stable Core v0.3.304 still owned Floor business logic. Stable v0.3.313
      // has extracted it into session.floor, so only restore the legacy block
      // when the comparison baseline still declares the old top-level function.
      if (referenceSource && /^  function parseChatActionRangePaste\(/m.test(referenceSource)) {
        normalized = restoreSessionFloorForStableComparison(normalized, referenceSource);
      }
  }
  if (referenceSource && !/function maskHeroApplyDraft\(/.test(normalized) && /function maskHeroApplyDraft\(/.test(referenceSource)) {
    normalized = restoreSessionMaskForStableComparison(normalized, referenceSource);
  }
  normalized = normalized.replace(/\/\* TLE_AVATAR_ENGINE_START \*\/\n?/g, '');
  normalized = normalized.replace(/\/\* TLE_AVATAR_ENGINE_END \*\/\n?/g, '');
  normalized = normalized.replace(/\/\* TLE_GALLERY_HOME_START \*\/\n?/g, '');
  normalized = normalized.replace(/\/\* TLE_GALLERY_HOME_END \*\/\n?/g, '');
  // Removing the Avatar/Gallery build markers collapses one source-only blank line.
  // Normalize this exact formatting boundary; executable code remains compared byte-for-byte.
  normalized = normalized.replace(
    '  return api;\n}\nfunction createTLEGalleryHome(window, document) {',
    '  return api;\n}\n\nfunction createTLEGalleryHome(window, document) {',
  );
  // Session Page Registry adds an ephemeral UI cache field to chatTools; omit it in Stable-source equivalence comparisons.
  normalized = normalized.replace(/^\s*pageRegistryUI: null,\n/m, '');
  normalized = stripSessionCompanionLegacy(normalized);
  normalized = normalized.replaceAll('data-page="session.mask"', 'data-page="mask"');
  const moduleHealthCssStart = normalized.indexOf('      #${ID.panel} .tle-module-health {');
  if (moduleHealthCssStart >= 0) {
    const moduleHealthCssEndMarker = '      #${ID.panel} .tle-module-health [data-tle-module-health-updated] {';
    const markerIndex = normalized.indexOf(moduleHealthCssEndMarker, moduleHealthCssStart);
    assert.ok(markerIndex > moduleHealthCssStart, 'Cannot isolate Test-only module version CSS.');
    const end = normalized.indexOf('\n', markerIndex);
    assert.ok(end > markerIndex, 'Cannot locate end of Test-only module version CSS.');
    normalized = normalized.slice(0, moduleHealthCssStart) + normalized.slice(end + 1);
  }

  // Test Core may append a compact runtime-version badge beside the Record Preview
  // setting. It is a Test-only diagnostic affordance, not a Stable business-logic
  // divergence, so omit only this exact badge in Stable-equivalence comparisons.
  const galleryVersionBadge = "<span>首页 · 记录预览 <small class='tle-muted' data-tle-gallery-version title='正在确认当前记录预览版本'>读取中…</small></span>";
  if (normalized.includes(galleryVersionBadge)) {
    normalized = replaceOnce(normalized, galleryVersionBadge,
      "<span>首页 · 记录预览</span>", 'Test-only Gallery Home runtime version badge');
  }
  // Older Test Core builds called this helper in both createPanel branches.
  // The inline badge has been removed, so normalize those obsolete refresh hooks
  // whether or not the old badge markup is present.
  normalized = normalized.replaceAll("      updateGalleryHomeVersionLabel();\n", '');
  normalized = normalized.replaceAll("    updateGalleryHomeVersionLabel();\n", '');

  // Test Core intentionally uses the Font Awesome 6 message glyph (f27a) for chat return.
  // Normalize only this exact icon substitution in the Stable-equivalence guard.
  normalized = normalized.replace(
    'button.innerHTML = \'<i class="fa-regular fa-message" aria-hidden="true"></i>\';',
    'button.innerHTML = \'<i class="fa-solid fa-comments" aria-hidden="true"></i>\';',
  );
  normalized = normalized.replace(
    'button.innerHTML = \'<i class="fa-solid fa-message" aria-hidden="true"></i>\';',
    'button.innerHTML = \'<i class="fa-solid fa-comments" aria-hidden="true"></i>\';',
  );
  normalized = normalized.replace(/(?<!\\)(?:\\\\)*\\u([0-9a-fA-F]{4})/g, (_match, hex) => String.fromCharCode(parseInt(hex, 16)));
  normalized = normalized.replace(/(Host Diagnostics 2[.]0 · v)[0-9]+[.][0-9]+[.][0-9]+/g, '$1<version>');
  normalized = normalized.replace(/const VERSION = '[0-9]+[.][0-9]+[.][0-9]+'/g, "const VERSION = '<version>'");
  normalized = normalized.replace(/(data-tle-update-summary>v)[0-9]+[.][0-9]+[.][0-9]+/g, '$1<version>');
  // A Test release may have a different human-readable changelog heading
  // without changing executable behavior. Normalize just this text node.
  normalized = normalized.replace(/(data-tle-update-summary>v<version> · )[^<]*/g, '$1<release-summary>');
  normalized = normalized.replace(/(data-tle-runtime-version>v)[0-9]+[.][0-9]+[.][0-9]+/g, '$1<version>');
  normalized = normalized.replace(/Core v[0-9]+[.][0-9]+[.][0-9]+ · Host Diagnostics 2[.]0/g, 'Core v<version> · Host Diagnostics 2.0');
  normalized = normalized.replace(/version: '[0-9]+[.][0-9]+[.][0-9]+'/g, "version: '<version>'");
  normalized = normalized.replace(/([=!]==?)[ \t]*void 0/g, '$1 undefined');
  normalized = normalized.replace(/\n{2,}/g, '\n\n');
  normalized = normalized.replace(/(  galleryHome\.start\(\);\n)[ \t]*\n([ \t]*createStyle\(\);)/, '$1$2');
  if (referenceSource && source !== referenceSource) {
    // normalizeCoreSource(development, stable) compares normalized sources.
    // The streaming-only UI restoration must therefore use the normalized
    // Stable baseline too; inserting raw Stable functions reintroduces module
    // fallbacks and creates a false Stable-equivalence failure.
    const normalizedReference = normalizeCoreSource(referenceSource);
    normalized = normalizePresetStreamingFeature(normalized, normalizedReference);
  }
  return normalized;
}
