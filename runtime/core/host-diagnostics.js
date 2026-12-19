const KEY_SELECTORS = [
  'body', '#chat', '#sheld', '#form_sheld', '#send_form', '#send_textarea', '#send_but',
  '#top-bar', '#top-settings-holder', '#left-nav-panel', '.fillRight', '#right-nav-panel', '.drawer-content',
  '#tle-control-panel', '#tle-nav-entry', '#tle-mobile-hamburger', '#tle-chat-shortcut',
  '#tle-chat-tools-toggle', '#tle-chat-tools-panel', '#tle-scroll-bottom', '#tle-diagnostic-float', '#tle-debugger-restore',
  '#tle-global-search-panel', '#tle-organizer-panel', '#tle-quick-picker',
  '#WorldInfo', '#completion_prompt_manager_popup', '#character_popup', '#user-settings-block',
  '#rm_api_block', '#advanced_formatting', '#AdvancedFormatting', '#reasoning_select', '#themes',
];
const STYLE_FIELDS = [
  'display', 'visibility', 'opacity', 'position', 'zIndex', 'isolation', 'overflow', 'overflowX', 'overflowY',
  'pointerEvents', 'boxSizing', 'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
  'margin', 'padding', 'flex', 'flexDirection', 'flexWrap', 'alignItems', 'alignContent', 'justifyContent',
  'gap', 'rowGap', 'columnGap', 'gridTemplateColumns', 'gridTemplateRows', 'transform', 'translate',
  'filter', 'backdropFilter', 'perspective', 'contain', 'willChange',
];

const EXTENSION_LIST_LIMIT = 120;
const SCRIPT_LIST_LIMIT = 120;
const SCRIPT_SCOPES = ['global', 'preset', 'character'];
const THIRD_PARTY_ASSET_RE = /(?:^|\/)scripts\/extensions\/third-party\/([^/?#]+)\/([^?#]*)/i;
const THIRD_PARTY_CODE_OR_STYLE_RE = /\.(?:js|mjs|css|wasm)$/i;
const DISCOVER_TIMEOUT_MS = 2500;

function safeLabel(value, limit = 160) {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, limit);
}

function sanitizeExtensionName(raw) {
  const text = safeLabel(raw, 120);
  if (!text || /[:?#\\]/.test(text) || /^https?:\/\//i.test(text)) return null;
  let decoded = text;
  if (text.includes('%')) {
    try { decoded = decodeURIComponent(text); } catch { decoded = text; }
    decoded = safeLabel(decoded, 120);
    if (!decoded || /[:?#\\]/.test(decoded)) return null;
  }
  const hasThirdPartyPrefix = /^\/?third-party\//i.test(decoded);
  const name = decoded.replace(/^\/?(?:third-party\/)?/i, '').trim();
  if (!name || name === '.' || name === '..' || name.includes('/')) return null;
  return { raw: decoded, name: safeLabel(name, 80), hasThirdPartyPrefix };
}

async function discoverHostExtensionsAsync(hostWindow, stApi) {
  if (!stApi || typeof hostWindow?.fetch !== 'function') return null;
  let timer = null;
  const controller = typeof hostWindow.AbortController === 'function' ? new hostWindow.AbortController() : null;
  try {
    if (controller && typeof hostWindow.setTimeout === 'function') {
      timer = hostWindow.setTimeout(() => {
        try { controller.abort(); } catch {}
      }, DISCOVER_TIMEOUT_MS);
    }
    const fetchOptions = controller ? { signal: controller.signal, credentials: 'same-origin' } : { credentials: 'same-origin' };
    const response = await hostWindow.fetch('/api/extensions/discover', fetchOptions);
    if (!response?.ok || typeof response.json !== 'function') return null;
    const payload = await response.json();
    return Array.isArray(payload) ? payload : null;
  } catch {
    return null;
  } finally {
    if (timer !== null) {
      try { hostWindow.clearTimeout?.(timer); } catch {}
    }
  }
}

function collectExtensionsSnapshot(hostWindow, hostDocument, context, stApi, discoveredExtensions = null) {
  const extensionSettings = diagnosticSafe(() => context?.extensionSettings || context?.extension_settings || null, null);
  const extensionTypes = diagnosticSafe(
    () => context?.extensionTypes || context?.extension_types || hostWindow?.extension_types || null,
    null
  );
  const disabledCamel = diagnosticSafe(
    () => (Array.isArray(extensionSettings?.disabledExtensions) ? extensionSettings.disabledExtensions : null),
    null
  );
  const disabledSnake = diagnosticSafe(
    () => (Array.isArray(extensionSettings?.disabled_extensions) ? extensionSettings.disabled_extensions : null),
    null
  );
  const rawDisabledList = (disabledCamel || disabledSnake)
    ? [...(disabledCamel || []), ...(disabledSnake || [])]
    : null;

  const disabledEntries = [];
  const disabledSet = new Set();
  if (rawDisabledList) {
    for (const item of rawDisabledList) {
      const parsed = sanitizeExtensionName(item);
      if (!parsed) continue;
      const key = parsed.name.toLowerCase();
      if (!disabledSet.has(key)) {
        disabledSet.add(key);
        disabledEntries.push(parsed);
      }
    }
  }

  const sources = new Set();
  if (disabledCamel) sources.add('extensionSettings.disabledExtensions');
  if (disabledSnake) sources.add('extensionSettings.disabled_extensions');
  if (extensionTypes && typeof extensionTypes === 'object') sources.add('extensionTypes');

  const candidates = new Map();
  function addCandidate(rawName, sourceTag, hints = {}) {
    const parsed = sanitizeExtensionName(rawName);
    if (!parsed) return;
    if (sourceTag) sources.add(sourceTag);
    const key = parsed.name.toLowerCase();
    const prev = candidates.get(key) || {
      name: parsed.name,
      hasThirdPartyPrefix: false,
      explicitType: null,
      explicitDisabled: null,
      fromThirdPartyAsset: false,
      installedOnHost: false,
    };
    const rawType = extensionTypes && typeof extensionTypes === 'object'
      ? (extensionTypes[parsed.raw] || extensionTypes[parsed.name] || extensionTypes['third-party/' + parsed.name] || null)
      : null;
    candidates.set(key, {
      name: prev.name,
      hasThirdPartyPrefix: prev.hasThirdPartyPrefix || parsed.hasThirdPartyPrefix || Boolean(hints.hasThirdPartyPrefix),
      explicitType: hints.explicitType || prev.explicitType || (typeof rawType === 'string' ? safeLabel(rawType, 40) : null),
      explicitDisabled: typeof hints.explicitDisabled === 'boolean' ? hints.explicitDisabled : prev.explicitDisabled,
      fromThirdPartyAsset: prev.fromThirdPartyAsset || Boolean(hints.fromThirdPartyAsset),
      installedOnHost: prev.installedOnHost || hints.installedOnHost !== false,
    });
  }

  if (Array.isArray(discoveredExtensions)) {
    for (const item of discoveredExtensions) {
      if (typeof item === 'string') {
        addCandidate(item, 'api:/api/extensions/discover');
      } else if (item && typeof item === 'object' && item.name) {
        addCandidate(item.name, 'api:/api/extensions/discover', {
          explicitType: typeof item.type === 'string' ? safeLabel(item.type, 40) : null,
        });
      }
    }
  }

  const rawExtensionNames = diagnosticSafe(() => {
    if (Array.isArray(context?.extensionNames)) return { list: context.extensionNames, source: 'context.extensionNames' };
    if (Array.isArray(stApi?.extensionNames)) return { list: stApi.extensionNames, source: 'SillyTavern.extensionNames' };
    return null;
  }, null);
  if (rawExtensionNames) {
    for (const item of rawExtensionNames.list) addCandidate(item, rawExtensionNames.source);
  }

  const rawThirdPartyNames = diagnosticSafe(
    () => (Array.isArray(context?.thirdPartyExtensionNames) ? context.thirdPartyExtensionNames : null),
    null
  );
  if (rawThirdPartyNames) {
    for (const item of rawThirdPartyNames) {
      addCandidate(item, 'context.thirdPartyExtensionNames', { explicitType: 'third-party' });
    }
  }

  const rawExtensionDescriptors = diagnosticSafe(() => context?.extensions || stApi?.extensions || null, null);
  if (Array.isArray(rawExtensionDescriptors)) {
    for (const item of rawExtensionDescriptors) {
      if (typeof item === 'string') addCandidate(item, 'context.extensions');
      else if (item && typeof item === 'object') {
        addCandidate(item.name || item.id, 'context.extensions', {
          explicitType: typeof item.type === 'string' ? safeLabel(item.type, 40) : null,
          explicitDisabled: typeof item.disabled === 'boolean' ? item.disabled : (typeof item.enabled === 'boolean' ? !item.enabled : null),
        });
      }
    }
  } else if (rawExtensionDescriptors && typeof rawExtensionDescriptors === 'object') {
    for (const [key, item] of Object.entries(rawExtensionDescriptors)) {
      if (item && typeof item === 'object') {
        addCandidate(item.name || key, 'context.extensions', {
          explicitType: typeof item.type === 'string' ? safeLabel(item.type, 40) : null,
          explicitDisabled: typeof item.disabled === 'boolean' ? item.disabled : (typeof item.enabled === 'boolean' ? !item.enabled : null),
        });
      } else {
        addCandidate(key, 'context.extensions');
      }
    }
  }

  // Resource timing and DOM stylesheet/script tags reveal third-party ST extensions
  // by folder segment only; full URLs and query strings are never retained.
  // Manifest fetches happen for disabled extensions too, so only JS/CSS/WASM assets
  // or explicit DOM/runtime flags indicate activation when disabledExtensions is absent.
  const performanceEntries = diagnosticSafe(
    () => (typeof hostWindow.performance?.getEntriesByType === 'function' ? hostWindow.performance.getEntriesByType('resource') : []),
    []
  );
  for (const entry of performanceEntries) {
    const match = String(entry?.name || '').match(THIRD_PARTY_ASSET_RE);
    if (!match?.[1]) continue;
    const tail = String(match[2] || '');
    const isCodeOrStyle = THIRD_PARTY_CODE_OR_STYLE_RE.test(tail);
    addCandidate(
      'third-party/' + match[1],
      isCodeOrStyle ? 'resource-timing:third-party' : 'resource-timing:third-party-manifest',
      { fromThirdPartyAsset: true }
    );
  }

  const domAssetNodes = diagnosticSafe(() => hostDocument.querySelectorAll('link[href], script[src]'), []);
  for (const node of domAssetNodes) {
    const ref = node.getAttribute?.('href') || node.getAttribute?.('src') || '';
    const match = String(ref).match(THIRD_PARTY_ASSET_RE);
    if (match?.[1]) {
      addCandidate('third-party/' + match[1], 'dom-third-party-assets', { fromThirdPartyAsset: true });
    }
  }

  const domExtNodes = diagnosticSafe(
    () => hostDocument.querySelectorAll(
      '#extensions_settings [data-extension-name], #extensions_settings2 [data-extension-name], ' +
      '#rm_extensions_block [data-extension-name], #rm_extensions_block [data-name], .extension_block[data-name]'
    ),
    []
  );
  for (const node of domExtNodes) {
    const extName = node.getAttribute?.('data-extension-name') || node.getAttribute?.('data-name');
    if (!extName) continue;
    const checkbox = diagnosticSafe(() => node.querySelector?.('.extension_toggle input[type="checkbox"], input.extension_enabled[type="checkbox"]'), null);
    const explicitDisabled = diagnosticSafe(() => {
      if (node.classList?.contains('checkbox_disabled') || node.querySelector?.('.checkbox_disabled, .extension_disabled')) return true;
      if (checkbox && typeof checkbox.checked === 'boolean') return !checkbox.checked;
      return null;
    }, null);
    addCandidate(extName, 'dom-extension-attrs', {
      hasThirdPartyPrefix: /^\/|third-party\//i.test(extName),
      explicitDisabled,
    });
  }

  for (const disabledItem of disabledEntries) {
    const key = disabledItem.name.toLowerCase();
    if (!candidates.has(key)) {
      addCandidate(disabledItem.raw, null, { explicitDisabled: true, installedOnHost: false });
    } else {
      const existing = candidates.get(key);
      if (disabledItem.hasThirdPartyPrefix) existing.hasThirdPartyPrefix = true;
      existing.explicitDisabled = true;
    }
  }

  let hasThirdPartyClassificationSignal = Boolean(extensionTypes && typeof extensionTypes === 'object');
  if (!hasThirdPartyClassificationSignal) {
    for (const item of candidates.values()) {
      if (item.hasThirdPartyPrefix || item.fromThirdPartyAsset || item.explicitType === 'third-party'
        || item.explicitType === 'local' || item.explicitType === 'global') {
        hasThirdPartyClassificationSignal = true;
        break;
      }
    }
  }

  const manifestMap = new Map();
  let anyManifestFound = false;
  if (typeof context?.getExtensionManifest === 'function') {
    for (const [key, item] of candidates.entries()) {
      const manifest = diagnosticSafe(
        () => context.getExtensionManifest('third-party/' + item.name) || context.getExtensionManifest(item.name),
        null
      );
      if (manifest && typeof manifest === 'object') {
        manifestMap.set(key, manifest);
        anyManifestFound = true;
      }
    }
  }

  function formatExtensionLabel(item, manifest) {
    if (manifest && typeof manifest === 'object') {
      const displayName = safeLabel(manifest.display_name || manifest.name || '', 60);
      const version = safeLabel(manifest.version || '', 24);
      let label = item.name;
      if (displayName && displayName.toLowerCase() !== item.name.toLowerCase()) {
        label = displayName + ' (' + item.name + ')';
      } else if (displayName) {
        label = displayName;
      }
      if (version) label += ' v' + version;
      return label;
    }
    return item.name;
  }

  const canDetectStaleDisabled = Array.isArray(discoveredExtensions) || anyManifestFound || domExtNodes.length > 0;
  const enabled = [];
  const disabled = [];
  const staleDisabledEntries = [];
  let builtInSystemCount = 0;

  for (const [key, item] of candidates.entries()) {
    const manifest = manifestMap.get(key) || null;
    const typeLower = String(item.explicitType || '').toLowerCase();
    const isThirdParty = item.hasThirdPartyPrefix
      || item.fromThirdPartyAsset
      || typeLower === 'local'
      || typeLower === 'global'
      || typeLower === 'third-party'
      || (typeLower !== 'system' && !hasThirdPartyClassificationSignal);

    if (!isThirdParty) {
      builtInSystemCount++;
      continue;
    }

    const isDisabled = disabledSet.has(item.name.toLowerCase()) || item.explicitDisabled === true;
    const isStaleDisabled = isDisabled && canDetectStaleDisabled && !item.installedOnHost && !manifest;
    if (isStaleDisabled) {
      staleDisabledEntries.push(item.name);
      continue;
    }

    const label = formatExtensionLabel(item, manifest);
    if (isDisabled) disabled.push(label);
    else enabled.push(label);
  }

  const hasCatalogSource = [...sources].some(
    src => src !== 'extensionSettings.disabledExtensions' && src !== 'extensionSettings.disabled_extensions' && src !== 'extensionTypes'
  );
  const status = hasCatalogSource
    ? 'detected'
    : (disabledEntries.length > 0 ? 'partial-disabled-only' : 'not-exposed-by-host');

  return {
    status,
    classificationMode: hasThirdPartyClassificationSignal ? 'typed-or-third-party-prefixed' : 'untyped-extension-names',
    enabledCount: enabled.length,
    disabledCount: disabled.length,
    totalCount: enabled.length + disabled.length,
    builtInSystemCount,
    staleDisabledCount: staleDisabledEntries.length,
    truncated: enabled.length > EXTENSION_LIST_LIMIT || disabled.length > EXTENSION_LIST_LIMIT,
    enabled: enabled.slice(0, EXTENSION_LIST_LIMIT),
    disabled: disabled.slice(0, EXTENSION_LIST_LIMIT),
    staleDisabledEntries: staleDisabledEntries.slice(0, EXTENSION_LIST_LIMIT),
    sources: [...sources],
  };
}

function resolveGetScriptTreesApi(options, hostWindow) {
  if (typeof options?.getScriptTrees === 'function') {
    return { read: options.getScriptTrees, source: 'options.getScriptTrees' };
  }
  try {
    if (typeof getScriptTrees === 'function') {
      const owner = options?.scriptWindow || hostWindow || globalThis;
      return { read: getScriptTrees.bind(owner), source: 'lexical:getScriptTrees' };
    }
  } catch {}
  const runtimeWin = typeof window !== 'undefined' ? window : null;
  const candidates = [
    ['scriptWindow', options?.scriptWindow],
    ['scriptWindow.TavernHelper', options?.scriptWindow?.TavernHelper],
    ['hostWindow', hostWindow],
    ['hostWindow.TavernHelper', hostWindow?.TavernHelper],
    ['hostWindow.tavernHelper', hostWindow?.tavernHelper],
    ['hostWindow.TAVERN_HELPER', hostWindow?.TAVERN_HELPER],
    ['runtimeWindow', runtimeWin],
    ['runtimeWindow.TavernHelper', runtimeWin?.TavernHelper],
  ];
  for (const [label, candidate] of candidates) {
    try {
      if (candidate && typeof candidate.getScriptTrees === 'function') {
        return { read: candidate.getScriptTrees.bind(candidate), source: label + '.getScriptTrees' };
      }
    } catch {}
  }
  return null;
}

function summarizeScriptTree(trees) {
  const enabled = [];
  const disabled = [];
  let enabledCount = 0;
  let disabledCount = 0;
  let rawEnabledButBlockedCount = 0;
  let folderCount = 0;
  let disabledFolderCount = 0;

  function visit(nodes, blockedByFolder, folderTrail) {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue;
      if (node.type === 'folder') {
        folderCount++;
        const folderDisabled = node.enabled !== true;
        if (folderDisabled) disabledFolderCount++;
        const folderName = safeLabel(node.name || '未命名分组', 60);
        visit(node.scripts, blockedByFolder || folderDisabled, folderName ? [...folderTrail, folderName] : folderTrail);
      } else if (node.type === 'script') {
        const rawEnabled = node.enabled === true;
        const effectiveEnabled = rawEnabled && !blockedByFolder;
        const name = safeLabel(node.name || '未命名脚本', 100) || '未命名脚本';
        if (effectiveEnabled) {
          enabledCount++;
          if (enabled.length < SCRIPT_LIST_LIMIT) enabled.push(name);
        } else {
          disabledCount++;
          if (rawEnabled && blockedByFolder) rawEnabledButBlockedCount++;
          if (disabled.length < SCRIPT_LIST_LIMIT) {
            disabled.push(rawEnabled && blockedByFolder ? name + '（所在分组已停用）' : name);
          }
        }
      }
    }
  }

  visit(trees, false, []);
  return {
    status: 'ready',
    totalCount: enabledCount + disabledCount,
    enabledCount,
    disabledCount,
    rawEnabledButBlockedCount,
    folderCount,
    disabledFolderCount,
    truncated: enabledCount > SCRIPT_LIST_LIMIT || disabledCount > SCRIPT_LIST_LIMIT,
    enabled,
    disabled,
  };
}

function buildEmptyScriptScope(status, error = null) {
  return {
    status,
    totalCount: 0,
    enabledCount: 0,
    disabledCount: 0,
    rawEnabledButBlockedCount: 0,
    folderCount: 0,
    disabledFolderCount: 0,
    truncated: false,
    enabled: [],
    disabled: [],
    ...(error ? { error: safeLabel(error, 160) } : {}),
  };
}

function finalizeTavernHelperScripts(api, scopeResults) {
  if (!api) {
    return {
      status: 'unavailable',
      apiSource: null,
      scopes: {
        global: buildEmptyScriptScope('unavailable'),
        preset: buildEmptyScriptScope('unavailable'),
        character: buildEmptyScriptScope('unavailable'),
      },
    };
  }
  const statuses = Object.values(scopeResults).map(item => item.status);
  const status = statuses.includes('ready')
    ? 'ready'
    : (statuses.includes('async-pending') ? 'async-pending' : 'unavailable');
  return {
    status,
    apiSource: api.source,
    scopes: scopeResults,
  };
}

function collectTavernHelperScriptsSync(options, hostWindow) {
  const api = resolveGetScriptTreesApi(options, hostWindow);
  if (!api) return finalizeTavernHelperScripts(null, {});
  const scopes = {};
  for (const scope of SCRIPT_SCOPES) {
    try {
      const result = api.read({ type: scope });
      if (result && typeof result.then === 'function') {
        result.catch(() => {});
        scopes[scope] = buildEmptyScriptScope('async-pending', 'getScriptTrees returned a Promise; use async report');
      } else if (Array.isArray(result)) {
        scopes[scope] = summarizeScriptTree(result);
      } else {
        scopes[scope] = buildEmptyScriptScope('unavailable');
      }
    } catch (error) {
      scopes[scope] = buildEmptyScriptScope('unavailable', error?.message || error || 'unavailable');
    }
  }
  return finalizeTavernHelperScripts(api, scopes);
}

async function collectTavernHelperScriptsAsync(options, hostWindow) {
  const api = resolveGetScriptTreesApi(options, hostWindow);
  if (!api) return finalizeTavernHelperScripts(null, {});
  const entries = await Promise.all(SCRIPT_SCOPES.map(async scope => {
    try {
      const result = await Promise.resolve(api.read({ type: scope }));
      return [scope, Array.isArray(result) ? summarizeScriptTree(result) : buildEmptyScriptScope('unavailable')];
    } catch (error) {
      return [scope, buildEmptyScriptScope('unavailable', error?.message || error || 'unavailable')];
    }
  }));
  return finalizeTavernHelperScripts(api, Object.fromEntries(entries));
}

function diagnosticSafe(fn, fallback = null) {
  try { return fn(); } catch { return fallback; }
}

function rectOf(element) {
  if (!element) return null;
  try {
    const rect = element.getBoundingClientRect();
    return {
      x: Math.round(rect.x), y: Math.round(rect.y),
      top: Math.round(rect.top), right: Math.round(rect.right),
      bottom: Math.round(rect.bottom), left: Math.round(rect.left),
      width: Math.round(rect.width), height: Math.round(rect.height),
    };
  } catch {
    return null;
  }
}

function collectChatCornerIncidentSnapshot(hostWindow, hostDocument) {
  const body = hostDocument.body;
  const html = hostDocument.documentElement;
  const viewportWidth = Number(html?.clientWidth || hostWindow.innerWidth || 0);
  const viewportHeight = Number(html?.clientHeight || hostWindow.innerHeight || 0);
  const targets = {
    hamburger: { selector: '#tle-mobile-hamburger', fallback: { x: 20, y: 22 } },
    workspaceHeader: { selector: '#tle-workspace-header' },
    sessionButton: { selector: '#tle-chat-tools-toggle', fallback: { x: viewportWidth - 26, y: 22 } },
    sessionReturnButton: { selector: '#tle-chat-shortcut', fallback: { x: viewportWidth - 26, y: 64 } },
    sessionPanel: { selector: '#tle-chat-tools-panel' },
    debuggerRestoreHandle: { selector: '#tle-debugger-restore' },
    debuggerPanel: { selector: '#tle-mobile-debugger' },
  };

  function describeNode(node, selector, includeAncestors = true) {
    if (!node) return { selector, present: false };
    const rect = rectOf(node);
    const style = diagnosticSafe(() => hostWindow.getComputedStyle(node), null);
    const ancestors = [];
    if (includeAncestors) {
      for (let current = node, depth = 0; current && current !== hostDocument && depth < 10; current = current.parentElement, depth++) {
        const currentStyle = diagnosticSafe(() => hostWindow.getComputedStyle(current), null);
        const currentRect = rectOf(current);
        ancestors.push({
          tag: current.tagName || '',
          id: current.id || '',
          className: typeof current.className === 'string' ? safeLabel(current.className, 180) : '',
          display: currentStyle?.display || null,
          visibility: currentStyle?.visibility || null,
          opacity: currentStyle?.opacity || null,
          contentVisibility: currentStyle?.contentVisibility || null,
          pointerEvents: currentStyle?.pointerEvents || null,
          position: currentStyle?.position || null,
          zIndex: currentStyle?.zIndex || null,
          rect: currentRect,
        });
      }
    }
    const hiddenByAncestor = ancestors.find(item =>
      item.display === 'none' || item.visibility === 'hidden'
      || item.contentVisibility === 'hidden' || Number(item.opacity) === 0
    ) || null;
    return {
      selector,
      present: true,
      connected: Boolean(node.isConnected),
      tag: node.tagName || '',
      id: node.id || '',
      className: typeof node.className === 'string' ? safeLabel(node.className, 220) : '',
      hiddenAttribute: diagnosticSafe(() => node.hasAttribute('hidden'), false),
      hiddenProperty: Boolean(node.hidden),
      disabled: Boolean(node.disabled),
      ariaHidden: diagnosticSafe(() => node.getAttribute('aria-hidden'), null),
      ariaModal: diagnosticSafe(() => node.getAttribute('aria-modal'), null),
      openAttribute: diagnosticSafe(() => node.hasAttribute('open'), false),
      data: {
        chatToolsBlocked: diagnosticSafe(() => node.getAttribute('data-tle-chat-tools-blocked'), null),
        chatToolsVisibilityReason: diagnosticSafe(() => node.getAttribute('data-tle-chat-tools-visibility-reason'), null),
        chatToolsEnabled: diagnosticSafe(() => node.getAttribute('data-tle-chat-tools-enabled'), null),
        chatContextAvailable: diagnosticSafe(() => node.getAttribute('data-tle-chat-context-available'), null),
        minimized: diagnosticSafe(() => node.getAttribute('data-tle-minimized'), null),
        mount: diagnosticSafe(() => node.getAttribute('data-tle-mount'), null),
        positioning: diagnosticSafe(() => node.getAttribute('data-tle-positioning'), null),
      },
      computed: style ? {
        display: style.display,
        visibility: style.visibility,
        opacity: style.opacity,
        contentVisibility: style.contentVisibility,
        pointerEvents: style.pointerEvents,
        position: style.position,
        zIndex: style.zIndex,
        transform: style.transform,
        overflow: style.overflow,
      } : null,
      rect,
      visibleByOwnStyleAndRect: Boolean(
        style && style.display !== 'none' && style.visibility !== 'hidden'
        && style.contentVisibility !== 'hidden' && Number(style.opacity || 1) > 0.01
        && rect?.width > 0 && rect?.height > 0
      ),
      hiddenByAncestor,
      ancestorChain: ancestors,
    };
  }

  function describeStackNode(node) {
    const style = diagnosticSafe(() => hostWindow.getComputedStyle(node), null);
    return {
      tag: node?.tagName || '',
      id: node?.id || '',
      className: typeof node?.className === 'string' ? safeLabel(node.className, 160) : '',
      position: style?.position || null,
      zIndex: style?.zIndex || null,
      display: style?.display || null,
      visibility: style?.visibility || null,
      opacity: style?.opacity || null,
      pointerEvents: style?.pointerEvents || null,
      rect: rectOf(node),
      tleOwned: Boolean(/^tle-/i.test(node?.id || '') || node?.closest?.('[data-tle-runtime-root="3"]')),
      debuggerSelf: Boolean(node?.id === 'tle-mobile-debugger' || node?.closest?.('#tle-mobile-debugger')),
    };
  }

  function hitTest(key, target) {
    const node = hostDocument.querySelector(target.selector);
    const rect = rectOf(node);
    const hasRect = Boolean(rect?.width > 0 && rect?.height > 0);
    const fallback = target.fallback || { x: 20, y: 20 };
    const x = Math.max(0, Math.min(Math.max(0, viewportWidth - 1),
      Math.round(hasRect ? rect.left + rect.width / 2 : fallback.x)));
    const y = Math.max(0, Math.min(Math.max(0, viewportHeight - 1),
      Math.round(hasRect ? rect.top + rect.height / 2 : fallback.y)));
    let stack = [];
    let method = 'unavailable';
    try {
      if (typeof hostDocument.elementsFromPoint === 'function') {
        stack = hostDocument.elementsFromPoint(x, y).slice(0, 10).map(describeStackNode);
        method = 'elementsFromPoint';
      } else if (typeof hostDocument.elementFromPoint === 'function') {
        const hit = hostDocument.elementFromPoint(x, y);
        stack = hit ? [describeStackNode(hit)] : [];
        method = 'elementFromPoint';
      }
    } catch (error) {
      method = 'error: ' + safeLabel(error?.message || error, 120);
    }
    return {
      target: target.selector,
      targetPresent: Boolean(node),
      sampleSource: hasRect ? 'visible-target-center' : 'expected-corner-fallback',
      sample: { x, y },
      method,
      stack,
      topHit: stack[0] || null,
      targetInStack: Boolean(node && stack.some(item => item.id && item.id === node.id)),
    };
  }

  const buttons = Object.fromEntries(Object.entries(targets).map(([key, target]) => [
    key,
    describeNode(hostDocument.querySelector(target.selector), target.selector),
  ]));
  const overlaySelector = 'dialog[open], .popup, .modal, .modal-overlay, .ui-dialog, .swal2-container, [role="dialog"], [aria-modal="true"]';
  const overlayCandidates = [];
  try {
    for (const node of [...hostDocument.querySelectorAll(overlaySelector)].slice(0, 80)) {
      const description = describeNode(node, overlaySelector, false);
      const isDebuggerSelf = node.id === 'tle-mobile-debugger' || Boolean(node.closest?.('#tle-mobile-debugger'));
      const tleOwned = Boolean(/^tle-/i.test(node.id || '') || node.closest?.('[data-tle-runtime-root="3"]'));
      const rect = rectOf(node);
      const style = diagnosticSafe(() => hostWindow.getComputedStyle(node), null);
      const visible = Boolean(
        style && style.display !== 'none' && style.visibility !== 'hidden'
        && style.contentVisibility !== 'hidden' && Number(style.opacity || 1) > 0.01
        && rect?.width > 0 && rect?.height > 0
      );
      const coversViewport = Boolean(
        visible && style.position === 'fixed'
        && rect.width >= viewportWidth * 0.84 && rect.height >= viewportHeight * 0.84
        && rect.left <= Math.max(8, viewportWidth * 0.08)
        && rect.top <= Math.max(8, viewportHeight * 0.08)
        && rect.right >= viewportWidth - Math.max(8, viewportWidth * 0.08)
        && rect.bottom >= viewportHeight - Math.max(8, viewportHeight * 0.08)
      );
      overlayCandidates.push({
        ...description,
        visible,
        tleOwned,
        debuggerSelf: isDebuggerSelf,
        coversViewport,
        classification: isDebuggerSelf ? 'tle-debugger-self'
          : tleOwned ? 'tle-owned-overlay'
            : visible ? 'host-or-third-party-overlay-candidate' : 'not-visible',
      });
    }
  } catch {}

  const debuggerPanel = hostDocument.getElementById('tle-mobile-debugger');
  const sessionButton = hostDocument.getElementById('tle-chat-tools-toggle');
  return {
    captureMode: 'read-only; no visibility refresh, DOM/CSS mutation, page navigation, or clipboard access',
    viewport: { width: viewportWidth, height: viewportHeight },
    bodyFlags: {
      externalSurface: Boolean(body?.hasAttribute('data-tle-external-surface')),
      chatToolsBlocked: Boolean(body?.hasAttribute('data-tle-chat-tools-blocked')),
      chatToolsBlockedAttribute: body?.getAttribute('data-tle-chat-tools-blocked') || null,
      overlay: body?.getAttribute('data-tle-overlay') || null,
      v3Overlay: body?.getAttribute('data-tle-v3-overlay') || null,
      navigationMode: body?.getAttribute('data-tle-nav') || null,
    },
    buttons,
    sessionButtonState: sessionButton ? {
      hidden: Boolean(sessionButton.hidden),
      hiddenAttribute: sessionButton.hasAttribute('hidden'),
      visibilityReason: sessionButton.dataset?.tleChatToolsVisibilityReason || null,
      blocked: sessionButton.dataset?.tleChatToolsBlocked || null,
      enabled: sessionButton.dataset?.tleChatToolsEnabled || null,
      chatContextAvailable: sessionButton.dataset?.tleChatContextAvailable || null,
    } : { present: false },
    debuggerSelf: {
      present: Boolean(debuggerPanel?.isConnected),
      open: Boolean(debuggerPanel?.open),
      minimized: debuggerPanel?.dataset?.tleMinimized === 'true',
      excludedFromExternalBlockerClassification: true,
    },
    hitTests: {
      hamburger: hitTest('hamburger', targets.hamburger),
      sessionButton: hitTest('sessionButton', targets.sessionButton),
    },
    overlayCandidates,
  };
}

function versionFrom(objects) {
  for (const [label, object] of objects) {
    if (!object) continue;
    for (const key of ['version', 'appVersion', 'buildVersion', 'versionString', 'VERSION']) {
      const value = diagnosticSafe(() => object[key], null);
      if ((typeof value === 'string' || typeof value === 'number') && String(value).trim()
        && /^[0-9a-z][0-9a-z.+_-]{0,60}$/i.test(String(value).trim())) {
        return { value: String(value).trim(), source: label + '.' + key, status: 'detected' };
      }
    }
  }
  return { value: null, source: null, status: 'not-exposed-by-host' };
}

function parseBrowser(userAgent, clientHints) {
  const tests = [
    ['Microsoft Edge', /EdgA?\/([\d.]+)/],
    ['Opera', /OPR\/([\d.]+)/],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
    ['Safari', /Version\/([\d.]+).*Safari/],
  ];
  let parsed = { name: 'Unknown', version: null, source: 'unparsed userAgent' };
  for (const [name, regex] of tests) {
    const match = userAgent.match(regex);
    if (match) { parsed = { name, version: match[1], source: 'userAgent' }; break; }
  }
  const preferred = clientHints.fullVersionList?.find(item => item.brand && item.version)
    || clientHints.brands?.find(item => item.brand && item.version && !/chromium/i.test(item.brand));
  if (preferred) parsed = { name: preferred.brand, version: preferred.version, source: 'User-Agent Client Hints' };
  let engine = { name: 'Unknown', version: null };
  if (/Firefox|FxiOS/i.test(userAgent)) {
    engine = { name: 'Gecko', version: (userAgent.match(/rv:([\d.]+)/i) || [])[1] || null };
  } else if (/AppleWebKit\/([\d.]+)/i.test(userAgent)) {
    engine = {
      name: /Chrome|CriOS|Edg|OPR/i.test(userAgent) ? 'Blink' : 'WebKit',
      version: (userAgent.match(/AppleWebKit\/([\d.]+)/i) || [])[1] || null,
    };
  }
  return { ...parsed, engine };
}

function parseOperatingSystem(userAgent, nav) {
  let match;
  if ((match = userAgent.match(/Android\s+([\d.]+)/i))) {
    return { name: 'Android', version: match[1], source: 'userAgent', confidence: 'medium' };
  }
  if ((match = userAgent.match(/(?:iPhone|iPad|iPod).*?OS\s([\d_]+)/i))
    || (match = userAgent.match(/CPU(?: iPhone)? OS\s([\d_]+)/i))) {
    return { name: 'iOS/iPadOS', version: match[1].replace(/_/g, '.'), source: 'userAgent', confidence: 'medium' };
  }
  if ((match = userAgent.match(/Windows NT\s([\d.]+)/i))) {
    const versions = { '10.0': '10/11 family', '6.3': '8.1', '6.2': '8', '6.1': '7' };
    return { name: 'Windows', version: versions[match[1]] || match[1], source: 'userAgent', confidence: 'medium' };
  }
  if (/Macintosh/i.test(userAgent) && Number(nav.maxTouchPoints || 0) > 1) {
    return { name: 'iPadOS/macOS touch-capable UA (ambiguous)', version: null, source: 'userAgent + maxTouchPoints', confidence: 'low' };
  }
  if ((match = userAgent.match(/Mac OS X\s([\d_]+)/i))) {
    return { name: 'macOS', version: match[1].replace(/_/g, '.'), source: 'userAgent', confidence: 'medium' };
  }
  if (/CrOS/i.test(userAgent)) return { name: 'ChromeOS', version: null, source: 'userAgent', confidence: 'low' };
  if (/Linux/i.test(userAgent)) return { name: 'Linux', version: null, source: 'userAgent', confidence: 'low' };
  return { name: 'Unknown', version: null, source: 'unavailable', confidence: 'none' };
}

function collectSafeArea(hostWindow, hostDocument) {
  const body = hostDocument?.body;
  if (!body) return { status: 'unavailable' };
  let probe = null;
  try {
    probe = hostDocument.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = [
      'position:fixed', 'left:-10000px', 'top:0', 'width:0', 'height:0',
      'visibility:hidden', 'pointer-events:none', 'contain:strict',
      'padding-top:env(safe-area-inset-top, 0px)',
      'padding-right:env(safe-area-inset-right, 0px)',
      'padding-bottom:env(safe-area-inset-bottom, 0px)',
      'padding-left:env(safe-area-inset-left, 0px)',
    ].join(';');
    body.appendChild(probe);
    const style = hostWindow.getComputedStyle(probe);
    return { top: style.paddingTop, right: style.paddingRight, bottom: style.paddingBottom, left: style.paddingLeft };
  } catch {
    return { status: 'unavailable' };
  } finally {
    try { probe?.remove(); } catch {}
  }
}

function buildHostDiagnosticsSnapshot(options = {}, prebuiltScripts = null, prebuiltExtensions = null) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  if (!hostWindow || !hostDocument?.documentElement) {
    return {
      environment: { host: { name: 'unknown' }, status: 'host window/document unavailable' },
      extensions: {
        status: 'unavailable',
        classificationMode: 'none',
        enabledCount: 0,
        disabledCount: 0,
        totalCount: 0,
        builtInSystemCount: 0,
        staleDisabledCount: 0,
        truncated: false,
        enabled: [],
        disabled: [],
        staleDisabledEntries: [],
        sources: [],
      },
      tavernHelperScripts: prebuiltScripts || finalizeTavernHelperScripts(null, {}),
      slashCommands: { status: 'unavailable' },
      moduleRuntime: { status: 'unavailable', modules: [] },
      engine: { lifecycle: { active: false, destroyed: true } },
      drawers: [], keyElements: [], ancestorChains: [], occlusion: [],
      visualCandidates: { scannedNodes: 0, capturedCandidates: 0, candidates: [] },
      performance: { longTaskApiAvailable: false, longTaskCount: null, longTaskDurationMs: null, memory: null },
      notes: ['宿主 window/document 不可用，无法采集页面诊断。'],
    };
  }

  const body = hostDocument.body;
  const html = hostDocument.documentElement;
  const nav = hostWindow.navigator || {};
  const userAgent = String(nav.userAgent || '');
  const context = diagnosticSafe(() => hostWindow.SillyTavern?.getContext?.(), null);
  const ttRuntime = diagnosticSafe(() => hostWindow.__TAURITAVERN_PANEL_RUNTIME__ || hostWindow.__TAURITAVERN__ || null, null);
  const stApi = diagnosticSafe(() => hostWindow.SillyTavern || null, null);
  const userAgentData = diagnosticSafe(() => nav.userAgentData || null, null);
  const clientHints = {
    available: Boolean(userAgentData),
    mobile: typeof userAgentData?.mobile === 'boolean' ? userAgentData.mobile : null,
    platform: safeLabel(userAgentData?.platform || '', 80) || null,
    brands: Array.isArray(userAgentData?.brands)
      ? userAgentData.brands.slice(0, 8).map(item => ({
        brand: safeLabel(item?.brand || '', 80),
        version: safeLabel(item?.version || '', 40),
      }))
      : [],
    highEntropyValuesRequested: false,
  };
  const hostName = ttRuntime ? 'TauriTavern' : stApi ? 'SillyTavern' : 'unknown';
  const hostVersion = versionFrom([
    ['TauriTavern runtime', ttRuntime],
    ['SillyTavern API', stApi],
    ['SillyTavern context', context],
  ]);
  const helperGlobals = diagnosticSafe(
    () => Object.getOwnPropertyNames(hostWindow).filter(name => /tavern.*helper|helper.*tavern/i.test(name)).slice(0, 20),
    []
  );
  const helperObject = diagnosticSafe(
    () => hostWindow.TavernHelper || hostWindow.tavernHelper || hostWindow.TAVERN_HELPER || null,
    null
  );
  const helperVersion = versionFrom([['TavernHelper', helperObject]]);
  const helperScriptApi = resolveGetScriptTreesApi(options, hostWindow);
  const extensions = prebuiltExtensions || collectExtensionsSnapshot(hostWindow, hostDocument, context, stApi);
  const tavernHelperScripts = prebuiltScripts || collectTavernHelperScriptsSync(options, hostWindow);
  const browser = parseBrowser(userAgent, clientHints);
  const osFromUA = parseOperatingSystem(userAgent, nav);
  const operatingSystem = clientHints.platform
    ? {
      name: clientHints.platform,
      version: osFromUA.version,
      source: 'User-Agent Client Hints platform',
      confidence: 'high',
    }
    : osFromUA;
  const touchPoints = Number(nav.maxTouchPoints || 0);
  const deviceClass = clientHints.mobile === true || /Android|iPhone|iPod|Mobile/i.test(userAgent)
    ? (/iPad|Tablet/i.test(userAgent) || (/Android/i.test(userAgent) && !/Mobile/i.test(userAgent)) ? 'tablet' : 'mobile')
    : clientHints.mobile === false
      ? 'desktop'
      : (touchPoints > 0 && /MacIntel/i.test(String(nav.platform || '')) ? 'touch-capable desktop/tablet-class' : 'desktop/unknown');

  const visualViewport = hostWindow.visualViewport || null;
  const active = hostDocument.activeElement;
  const activeTag = active?.tagName || '';
  const activeType = active?.getAttribute?.('type') || '';
  const activeIsTextEntry = Boolean(active && (
    activeTag === 'TEXTAREA'
    || (activeTag === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|hidden)$/i.test(activeType))
    || active.isContentEditable
  ));
  const keyboardDelta = visualViewport
    ? Math.max(0, Math.round(hostWindow.innerHeight - visualViewport.height - Math.max(0, visualViewport.offsetTop)))
    : null;
  const keyboardLikelyOpen = Boolean(activeIsTextEntry && keyboardDelta !== null && keyboardDelta > 100);
  const orientation = diagnosticSafe(() => ({
    type: hostWindow.screen?.orientation?.type || null,
    angle: hostWindow.screen?.orientation?.angle ?? null,
  }), { type: null, angle: null });
  const safeAreaInsets = collectSafeArea(hostWindow, hostDocument);
  const screen = hostWindow.screen || {};
  const pointer = {
    coarse: diagnosticSafe(() => hostWindow.matchMedia('(pointer: coarse)').matches, null),
    fine: diagnosticSafe(() => hostWindow.matchMedia('(pointer: fine)').matches, null),
    hover: diagnosticSafe(() => hostWindow.matchMedia('(hover: hover)').matches, null),
    reducedMotion: diagnosticSafe(() => hostWindow.matchMedia('(prefers-reduced-motion: reduce)').matches, null),
    portrait: diagnosticSafe(() => hostWindow.matchMedia('(orientation: portrait)').matches, null),
  };
  const themeControl = hostDocument.querySelector('#themes');
  const currentTheme = themeControl?.selectedOptions?.[0]?.textContent?.trim().slice(0, 120) || null;
  const storageReadable = diagnosticSafe(() => {
    hostWindow.localStorage.getItem('tle.diagnosticMode');
    return true;
  }, false);

  const viewport = {
    window: {
      innerWidth: hostWindow.innerWidth, innerHeight: hostWindow.innerHeight,
      outerWidth: hostWindow.outerWidth, outerHeight: hostWindow.outerHeight,
      devicePixelRatio: hostWindow.devicePixelRatio || 1,
    },
    document: {
      clientWidth: html.clientWidth, clientHeight: html.clientHeight,
      scrollWidth: html.scrollWidth, scrollHeight: html.scrollHeight,
      scrollX: hostWindow.scrollX || 0, scrollY: hostWindow.scrollY || 0,
    },
    screen: {
      width: screen.width ?? null, height: screen.height ?? null,
      availWidth: screen.availWidth ?? null, availHeight: screen.availHeight ?? null,
      colorDepth: screen.colorDepth ?? null, pixelDepth: screen.pixelDepth ?? null,
    },
    visualViewport: visualViewport ? {
      width: visualViewport.width, height: visualViewport.height,
      offsetTop: visualViewport.offsetTop, offsetLeft: visualViewport.offsetLeft,
      pageTop: visualViewport.pageTop, pageLeft: visualViewport.pageLeft, scale: visualViewport.scale,
    } : null,
    orientation,
    pointer,
    focusedElement: active ? {
      tag: active.tagName, id: active.id || '',
      className: typeof active.className === 'string' ? active.className.slice(0, 120) : '',
      type: activeType || '', contentEditable: Boolean(active.isContentEditable), rect: rectOf(active),
    } : null,
    fullscreen: Boolean(hostDocument.fullscreenElement),
    safeAreaInsets,
    keyboard: {
      focusedElementIsTextEntry: activeIsTextEntry,
      likelyOpen: keyboardLikelyOpen,
      estimatedViewportDeltaPx: keyboardDelta,
      estimateMethod: 'innerHeight - visualViewport.height - visualViewport.offsetTop; heuristic only',
    },
  };

  const styleFields = STYLE_FIELDS;
  const describeElement = (element, selector) => {
    try {
      const style = hostWindow.getComputedStyle(element);
      const rect = rectOf(element);
      const computed = {};
      for (const field of styleFields) computed[field] = style[field] || '';
      return {
        selector, tag: element.tagName, id: element.id || '',
        className: typeof element.className === 'string' ? element.className.slice(0, 220) : '',
        connected: element.isConnected,
        visible: Boolean(element.getClientRects().length && rect?.width > 0 && rect?.height > 0),
        rect, computed,
        scroll: {
          scrollTop: element.scrollTop, scrollLeft: element.scrollLeft,
          scrollWidth: element.scrollWidth, scrollHeight: element.scrollHeight,
          clientWidth: element.clientWidth, clientHeight: element.clientHeight,
        },
      };
    } catch (error) {
      return { selector, error: safeLabel(error?.message || error, 160) };
    }
  };

  const chatCornerIncident = collectChatCornerIncidentSnapshot(hostWindow, hostDocument);

  const keyElements = [];
  for (const selector of KEY_SELECTORS) {
    try {
      const nodes = [...hostDocument.querySelectorAll(selector)].slice(0, selector === '.drawer-content' ? 30 : 12);
      for (const node of nodes) keyElements.push(describeElement(node, selector));
    } catch {}
  }

  const ancestorChains = [];
  for (const selector of [
    '#sheld', '#chat', '#form_sheld', '#send_form', '#send_textarea',
    '#top-settings-holder', '#left-nav-panel', '.fillRight',
  ]) {
    try {
      const target = hostDocument.querySelector(selector);
      if (!target) { ancestorChains.push({ selector, found: false }); continue; }
      const chain = [];
      for (let node = target; node && node !== hostDocument && chain.length < 12; node = node.parentElement) {
        const style = hostWindow.getComputedStyle(node);
        const rect = rectOf(node);
        const createsStackingContext =
          (style.position !== 'static' && style.zIndex !== 'auto')
          || Number(style.opacity) < 1 || style.transform !== 'none' || style.filter !== 'none'
          || (style.backdropFilter && style.backdropFilter !== 'none')
          || style.isolation === 'isolate' || style.perspective !== 'none'
          || /paint|layout|strict|content/.test(style.contain);
        chain.push({
          tag: node.tagName, id: node.id || '',
          className: typeof node.className === 'string' ? node.className.slice(0, 180) : '',
          position: style.position, zIndex: style.zIndex, display: style.display,
          overflow: [style.overflow, style.overflowX, style.overflowY].join('/'),
          transform: style.transform, filter: style.filter,
          backdropFilter: style.backdropFilter || style.webkitBackdropFilter || 'none',
          opacity: style.opacity, isolation: style.isolation, contain: style.contain,
          createsStackingContext: Boolean(createsStackingContext), rect,
        });
      }
      ancestorChains.push({ selector, found: true, chain });
    } catch (error) {
      ancestorChains.push({ selector, error: safeLabel(error?.message || error, 160) });
    }
  }

  const occlusion = [];
  if (typeof hostDocument.elementsFromPoint === 'function') {
    for (const selector of ['#send_form', '#form_sheld', '#chat', '#top-settings-holder', '#tle-control-panel']) {
      const element = hostDocument.querySelector(selector);
      const rect = rectOf(element);
      if (!element || !rect || rect.width <= 0 || rect.height <= 0) {
        occlusion.push({ selector, found: Boolean(element), status: 'not-visible' });
        continue;
      }
      const x = Math.max(0, Math.min((hostWindow.innerWidth || 1) - 1, Math.round(rect.left + rect.width / 2)));
      const y = Math.max(0, Math.min((hostWindow.innerHeight || 1) - 1, Math.round(rect.top + rect.height / 2)));
      const stack = hostDocument.elementsFromPoint(x, y).slice(0, 6).map(node => {
        const style = hostWindow.getComputedStyle(node);
        return {
          tag: node.tagName, id: node.id || '',
          className: typeof node.className === 'string' ? node.className.slice(0, 140) : '',
          position: style.position, zIndex: style.zIndex, pointerEvents: style.pointerEvents,
        };
      });
      occlusion.push({
        selector, sample: { x, y }, stack,
        targetInStack: stack.some(item => item.id === element.id || (element.id === '' && item.tag === element.tagName)),
      });
    }
  } else {
    occlusion.push({ status: 'elementsFromPoint-unavailable' });
  }

  const visualCandidates = [];
  let visualNodesScanned = 0;
  try {
    for (const element of hostDocument.querySelectorAll('body *')) {
      visualNodesScanned++;
      if (visualNodesScanned > 3500 || visualCandidates.length >= 180) break;
      let style;
      try { style = hostWindow.getComputedStyle(element); } catch { continue; }
      const opacity = Number.parseFloat(style.opacity);
      const backdrop = style.backdropFilter || style.webkitBackdropFilter || 'none';
      const hasEffect = style.filter !== 'none'
        || (backdrop && backdrop !== 'none')
        || (Number.isFinite(opacity) && opacity < 0.99)
        || style.transform !== 'none' || style.perspective !== 'none'
        || /paint|layout|strict|content/.test(style.contain)
        || style.isolation === 'isolate'
        || (style.position !== 'static' && style.zIndex !== 'auto');
      if (!hasEffect) continue;
      const rect = rectOf(element);
      if (!rect || (!rect.width && !rect.height && style.display === 'none')) continue;
      visualCandidates.push({
        tag: element.tagName, id: element.id || '',
        className: typeof element.className === 'string' ? element.className.slice(0, 180) : '',
        display: style.display, visibility: style.visibility, opacity: style.opacity,
        filter: style.filter, backdropFilter: backdrop, transform: style.transform,
        perspective: style.perspective, contain: style.contain, isolation: style.isolation,
        position: style.position, zIndex: style.zIndex,
        overflow: [style.overflow, style.overflowX, style.overflowY].join('/'),
        willChange: style.willChange, rect,
      });
    }
  } catch {}

  const drawers = [...hostDocument.querySelectorAll('.drawer-content')].slice(0, 80).map(element => ({
    id: element.id || '',
    className: typeof element.className === 'string' ? element.className.slice(0, 160) : '',
    open: element.classList.contains('openDrawer'),
    display: diagnosticSafe(() => hostWindow.getComputedStyle(element).display, null),
    visibility: diagnosticSafe(() => hostWindow.getComputedStyle(element).visibility, null),
    zIndex: diagnosticSafe(() => hostWindow.getComputedStyle(element).zIndex, null),
    rect: rectOf(element),
  }));

  const modules = Array.isArray(options.modules) ? options.modules : [];
  const moduleById = id => modules.find(item => item.id === id) || null;
  const diagnosticsButton = hostDocument.getElementById('tle-diagnostic-float');
  const debuggerPanel = hostDocument.getElementById('tle-mobile-debugger');
  const debuggerRestoreButton = hostDocument.getElementById('tle-debugger-restore');
  const navRoot = hostDocument.getElementById('top-settings-holder');
  const informationStation = hostDocument.querySelector('.tle-sidebar-info');
  const chatRoot = hostDocument.getElementById('chat');
  const requiredSelectors = [
    '#chat', '#send_form', '#send_textarea', '#top-settings-holder',
    '#left-nav-panel', '#right-nav-panel', '#tle-control-panel',
  ];
  const requiredNodes = Object.fromEntries(requiredSelectors.map(selector => [
    selector, Boolean(hostDocument.querySelector(selector)),
  ]));
  const missingRequiredNodes = Object.entries(requiredNodes)
    .filter(([, exists]) => !exists).map(([selector]) => selector);

  const slashCommands = {
    contextAvailable: Boolean(context),
    getRequestHeadersAvailable: typeof context?.getRequestHeaders === 'function',
    executeSlashCommandsWithOptions: typeof context?.executeSlashCommandsWithOptions === 'function',
    executeSlashCommands: typeof context?.executeSlashCommands === 'function',
    executeSlashCommand: typeof context?.executeSlashCommand === 'function',
    commandsExecuted: false,
  };

  const performance = {
    longTaskApiAvailable: false,
    longTaskCount: null,
    longTaskDurationMs: null,
    memory: null,
    supportedEntryTypes: [],
  };
  try {
    if (typeof hostWindow.performance?.getEntriesByType === 'function') {
      const entries = hostWindow.performance.getEntriesByType('longtask');
      performance.longTaskApiAvailable = true;
      performance.longTaskCount = entries.length;
      performance.longTaskDurationMs = Math.round(entries.reduce((sum, entry) => sum + (Number(entry.duration) || 0), 0));
    }
  } catch {}
  try {
    const memory = hostWindow.performance?.memory;
    if (memory) {
      performance.memory = {
        usedJSHeapSize: memory.usedJSHeapSize,
        totalJSHeapSize: memory.totalJSHeapSize,
        jsHeapSizeLimit: memory.jsHeapSizeLimit,
      };
    }
  } catch {}
  try {
    performance.supportedEntryTypes = Array.isArray(hostWindow.PerformanceObserver?.supportedEntryTypes)
      ? hostWindow.PerformanceObserver.supportedEntryTypes.filter(value => ['longtask', 'long-animation-frame'].includes(value))
      : [];
  } catch {}

  const engine = {
    version: safeLabel(options.coreVersion || 'unknown', 40),
    apiVersion: 3,
    lifecycle: {
      active: options.started === true && options.destroyed !== true,
      destroyed: options.destroyed === true,
      diagnosticsStarted: options.started === true,
      hostWindowReferenceValid: Boolean(hostWindow),
      hostDocumentReferenceValid: Boolean(hostDocument?.documentElement),
    },
    modules,
    navigation: {
      mode: body?.getAttribute('data-tle-nav') || 'native',
      docked: Boolean(hostDocument.querySelector('#tle-navigation-dock, [data-tle-navigation-docked]')),
      navRootPresent: Boolean(navRoot),
      navEntryPresent: Boolean(hostDocument.getElementById('tle-nav-entry')),
      mobileHamburgerPresent: Boolean(hostDocument.getElementById('tle-mobile-hamburger')),
      globalSearchPresent: Boolean(hostDocument.getElementById('tle-global-search-panel')),
      moduleStatus: moduleById('navigation'),
    },
    workspace: {
      moduleStatus: moduleById('host.workspaces'),
      organizerPanelPresent: Boolean(hostDocument.getElementById('tle-organizer-panel')),
    },
    informationStation: {
      present: Boolean(informationStation),
      itemCount: informationStation?.querySelectorAll('*').length || 0,
    },
    quickSwitch: {
      pickerOpen: Boolean(hostDocument.getElementById('tle-quick-picker')),
      quickPanelPresent: Boolean(hostDocument.querySelector('[data-tle-quick-panel]')),
      groupManagerPresent: Boolean(hostDocument.querySelector('[data-tle-group-manager]')),
    },
    optionalFolds: {
      activeFoldCount: hostDocument.querySelectorAll('[data-tle-fold-wrapper]').length,
      moduleStatus: moduleById('native-folds'),
    },
    chatTools: {
      enabledButtonPresent: Boolean(hostDocument.getElementById('tle-chat-tools-toggle')),
      panelPresent: Boolean(hostDocument.getElementById('tle-chat-tools-panel')),
      moduleStatus: moduleById('session.floor'),
    },
    maskHero: moduleById('session.mask') || { status: 'not-exposed' },
    chatShortcut: {
      present: Boolean(hostDocument.getElementById('tle-chat-shortcut')),
      destination: hostDocument.getElementById('tle-chat-shortcut')?.dataset?.destination || null,
    },
    chatFade: moduleById('chat.fade') || { status: 'not-exposed' },
    chatSurface: {
      apiPresent: Boolean(hostWindow.__TAURITAVERN__?.api?.chatSurface),
      directChildCount: chatRoot?.children.length ?? 0,
      directChildren: chatRoot
        ? [...chatRoot.children].slice(0, 30).map(child => ({
          tag: child.tagName.toLowerCase(), id: child.id || '',
          className: typeof child.className === 'string' ? child.className.slice(0, 120) : '',
          isMessageRoot: child.matches('.mes'),
        }))
        : [],
    },
    scrollBottom: {
      buttonPresent: Boolean(hostDocument.getElementById('tle-scroll-bottom')),
      moduleStatus: moduleById('chat.scroll-bottom'),
    },
    compatibility: {
      layerRepair: body?.getAttribute('data-tle-compat-layer-repair') || null,
      navigationRepair: body?.getAttribute('data-tle-compat-navigation-repair') || null,
      structureRepair: body?.getAttribute('data-tle-compat-structure-repair') || null,
      moduleStatus: moduleById('host.compatibility'),
    },
    diagnostics: {
      enabled: options.enabled === true,
      floatingButtonPresent: Boolean(diagnosticsButton?.isConnected),
      recentErrorCount: Number(options.errorCount) || 0,
      debuggerPanel: {
        present: Boolean(debuggerPanel?.isConnected),
        tag: debuggerPanel?.tagName || null,
        nativeDialog: Boolean(debuggerPanel && typeof debuggerPanel.showModal === 'function'),
        open: Boolean(debuggerPanel?.open),
        topLayerMode: debuggerPanel?.dataset?.tleTopLayer || null,
        mount: debuggerPanel?.dataset?.tleMount || null,
        minimized: debuggerPanel?.dataset?.tleMinimized === 'true',
        restoreHandle: {
          present: Boolean(debuggerRestoreButton?.isConnected),
          mount: debuggerRestoreButton?.dataset?.tleMount || null,
          positioning: debuggerRestoreButton?.dataset?.tlePositioning || null,
        },
      },
    },
    observers: { status: 'not-exposed-through-public-Core-v3-diagnostics-api' },
    requiredNodes,
    missingRequiredNodes,
  };

  return {
    environment: {
      host: {
        name: hostName,
        signals: {
          tauriTavernRuntimePresent: Boolean(ttRuntime),
          sillyTavernApiPresent: Boolean(stApi),
          sillyTavernGetContextPresent: typeof stApi?.getContext === 'function',
        },
        version: hostVersion,
        tavernHelper: {
          scriptType: 'Tavern Helper script (package type=script)',
          version: helperVersion,
          matchingGlobalNames: helperGlobals,
          scriptTreeApiAvailable: Boolean(helperScriptApi),
        },
      },
      device: {
        class: deviceClass,
        model: null,
        modelSource: 'not-exposed; not inferred',
        touchSupported: ('ontouchstart' in hostWindow) || touchPoints > 0,
        maxTouchPoints: touchPoints,
        platform: safeLabel(nav.platform || '', 80) || null,
      },
      operatingSystem,
      browser: { ...browser, userAgent: userAgent.slice(0, 260), clientHints },
      locale: {
        language: safeLabel(nav.language || '', 40) || null,
        languages: Array.isArray(nav.languages) ? nav.languages.slice(0, 10).map(value => safeLabel(value, 40)) : [],
        online: typeof nav.onLine === 'boolean' ? nav.onLine : null,
        cookieEnabled: typeof nav.cookieEnabled === 'boolean' ? nav.cookieEnabled : null,
        isSecureContext: typeof hostWindow.isSecureContext === 'boolean' ? hostWindow.isSecureContext : null,
      },
      hardware: {
        hardwareConcurrency: nav.hardwareConcurrency ?? null,
        deviceMemoryGB: nav.deviceMemory ?? null,
        connection: diagnosticSafe(() => ({
          effectiveType: nav.connection?.effectiveType || null,
          rtt: nav.connection?.rtt ?? null,
          downlinkMbps: nav.connection?.downlink ?? null,
          saveData: nav.connection?.saveData ?? null,
        }), null),
      },
      capabilities: {
        visualViewport: Boolean(visualViewport),
        userAgentClientHints: Boolean(userAgentData),
        clipboardWrite: typeof nav.clipboard?.writeText === 'function',
        mutationObserver: typeof hostWindow.MutationObserver === 'function',
        resizeObserver: typeof hostWindow.ResizeObserver === 'function',
        intersectionObserver: typeof hostWindow.IntersectionObserver === 'function',
        elementsFromPoint: typeof hostDocument.elementsFromPoint === 'function',
        css: diagnosticSafe(() => ({
          maskImage: hostWindow.CSS?.supports?.('mask-image', 'linear-gradient(to bottom, black, transparent)') || false,
          webkitMaskImage: hostWindow.CSS?.supports?.('-webkit-mask-image', 'linear-gradient(to bottom, black, transparent)') || false,
          backdropFilter: hostWindow.CSS?.supports?.('backdrop-filter', 'blur(2px)') || false,
          dynamicViewportUnit: hostWindow.CSS?.supports?.('height', '100dvh') || false,
          hasSelector: hostWindow.CSS?.supports?.('selector(:has(*))') || false,
        }), null),
      },
      document: {
        readyState: hostDocument.readyState,
        compatMode: hostDocument.compatMode,
        visibilityState: hostDocument.visibilityState,
        hasFocus: diagnosticSafe(() => hostDocument.hasFocus(), null),
        htmlClass: safeLabel(html.className || '', 180),
        bodyClass: safeLabel(body?.className || '', 180),
        htmlOverflow: diagnosticSafe(() => hostWindow.getComputedStyle(html).overflow, null),
        bodyOverflow: diagnosticSafe(() => body ? hostWindow.getComputedStyle(body).overflow : null, null),
      },
      viewport,
      theme: { activeTheme: null, themeSelectCatalogLabel: currentTheme, themeSelectPresent: Boolean(themeControl) },
      storage: { localStorageReadable: storageReadable, rawStorageCollected: false },
    },
    extensions,
    tavernHelperScripts,
    slashCommands,
    moduleRuntime: {
      source: 'Core API v3 public module status registry',
      count: modules.length,
      modules,
    },
    engine,
    chatCornerIncident,
    drawers,
    keyElements,
    ancestorChains,
    occlusion,
    visualCandidates: {
      scannedNodes: visualNodesScanned,
      capturedCandidates: visualCandidates.length,
      candidates: visualCandidates,
    },
    performance,
    notes: [
      '键盘高度为 visualViewport 差值估算，不是直接读取操作系统输入法高度。',
      'Slash command 检测只检查执行接口，不执行任何斜杠命令。',
      '宿主、浏览器与 Helper 版本只在运行时明确公开时填写，不从文件名或 UA 猜测。',
      '第三方扩展与酒馆助手脚本只采集扩展名、脚本名称、分组阻塞状态与启用统计，不读取脚本源码、配置值或完整 URL。',
      '视觉候选最多 180 个，最多扫描 3500 个 DOM 节点；复杂页面可能截断。',
      'FPS 未进行主动采样，避免诊断动作自身增加负载。',
      'DOM 诊断只采集元素标识、几何和计算样式，不读取聊天正文、输入值或任意 HTML。',
    ],
  };
}

export function collectHostDiagnosticsSnapshot(options = {}) {
  return buildHostDiagnosticsSnapshot(options, null);
}

export async function collectHostDiagnosticsSnapshotAsync(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  if (!hostWindow || !hostDocument?.documentElement) {
    return buildHostDiagnosticsSnapshot(options, null, null);
  }
  const context = diagnosticSafe(() => hostWindow.SillyTavern?.getContext?.(), null);
  const stApi = diagnosticSafe(() => hostWindow.SillyTavern || null, null);
  const [tavernHelperScripts, discoveredExtensions] = await Promise.all([
    collectTavernHelperScriptsAsync(options, hostWindow),
    discoverHostExtensionsAsync(hostWindow, stApi),
  ]);
  const prebuiltExtensions = collectExtensionsSnapshot(hostWindow, hostDocument, context, stApi, discoveredExtensions);
  return buildHostDiagnosticsSnapshot(options, tavernHelperScripts, prebuiltExtensions);
}
