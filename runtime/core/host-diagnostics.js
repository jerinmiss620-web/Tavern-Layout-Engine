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

function safeLabel(value, limit = 160) {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, limit);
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
    sessionReturnButton: { selector: '#tle-chat-tools-return', fallback: { x: viewportWidth - 26, y: 64 } },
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

export function collectHostDiagnosticsSnapshot(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  if (!hostWindow || !hostDocument?.documentElement) {
    return {
      environment: { host: { name: 'unknown' }, status: 'host window/document unavailable' },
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
      '视觉候选最多 180 个，最多扫描 3500 个 DOM 节点；复杂页面可能截断。',
      'FPS 未进行主动采样，避免诊断动作自身增加负载。',
      'DOM 诊断只采集元素标识、几何和计算样式，不读取聊天正文、输入值或任意 HTML。',
    ],
  };
}
