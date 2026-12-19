import { createMobileDebugger } from './mobile-debugger.js';

const STYLE_ID = 'tle-engine-panel-style';

const STYLE = '';


function makeNode(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function makeInlineDrawer(document, id, headingContent, expanded = false) {
  const drawer = makeNode(document, 'div', id ? 'inline-drawer ' + id : 'inline-drawer');
  if (id) drawer.id = id;

  const heading = makeNode(document, 'div', 'inline-drawer-toggle inline-drawer-header interactable');
  heading.tabIndex = 0;
  heading.setAttribute('role', 'button');
  heading.setAttribute('aria-expanded', String(Boolean(expanded)));

  const headingNodes = Array.isArray(headingContent) ? headingContent : [headingContent];
  for (const node of headingNodes) {
    if (node) heading.appendChild(node);
  }

  const icon = makeNode(document, 'div', expanded
    ? 'fa-solid fa-circle-chevron-up inline-drawer-icon up interactable'
    : 'fa-solid fa-circle-chevron-down inline-drawer-icon down interactable');
  icon.setAttribute('aria-hidden', 'true');
  heading.appendChild(icon);

  const content = makeNode(document, 'div', 'inline-drawer-content');
  content.style.display = expanded ? 'block' : 'none';
  drawer.append(heading, content);

  function setOpen(value) {
    const next = Boolean(value);
    heading.setAttribute('aria-expanded', String(next));
    content.style.display = next ? 'block' : 'none';
    icon.classList.toggle('fa-circle-chevron-up', next);
    icon.classList.toggle('fa-circle-chevron-down', !next);
    icon.classList.toggle('up', next);
    icon.classList.toggle('down', !next);
    return next;
  }

  // Tavern owns pointer-click delegation for `.inline-drawer-toggle`; a second
  // click listener here toggles the same content twice and closes it immediately.
  // Keep a local keyboard fallback, isolated from document-level handlers.
  heading.addEventListener('keydown', event => {
    if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(content.style.display !== 'block');
  });

  return { drawer, heading, content, setOpen };
}

export function createEnginePanelUI(options = {}) {
  const hostWindow = options.hostWindow;
  const hostDocument = options.hostDocument || hostWindow?.document;
  const uiRoot = options.uiRoot;
  const surfaces = options.surfaces;
  const router = options.router;
  const navigation = options.navigation;
  if (!hostWindow || !hostDocument?.createElement || !uiRoot?.mountToBody
    || !surfaces?.register || !surfaces?.acquireExclusive
    || !router?.register || !navigation?.register) {
    throw new Error('[TLE Engine Panel] 缺少 Core UI、Surface 或 Navigation 服务。');
  }
  const quickUIController = new hostWindow.AbortController();
  const quickUIView = options.quickUI?.createModuleView?.({
    id: 'engine-hub',
    signal: quickUIController.signal,
  }) || null;

  const style = hostDocument.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE + "/* Stable 0.3.369 Engine Hub drawer root. */\nbody[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {\n  position: absolute !important;\n  inset: var(--tle-panel-top) auto auto var(--tle-panel-left) !important;\n  display: none !important;\n  width: min(480px, calc(100vw - var(--tle-panel-left) - 12px)) !important;\n  min-width: 0 !important;\n  max-width: none !important;\n  height: calc(100dvh - var(--tle-panel-top) - var(--tle-panel-bottom)) !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  margin: 0 !important;\n  overflow: hidden !important;\n  padding: 14px !important;\n  box-sizing: border-box !important;\n  z-index: 3006 !important;\n}\nbody[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer {\n  display: block !important;\n  z-index: 3006 !important;\n}\nbody[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer input[type='checkbox'] {\n  transform: none !important;\n}\nbody[data-tle-nav] :is(.TH-popup[role=\"dialog\"], .vfm[role=\"dialog\"], .modal-overlay) { z-index: 10020 !important; }\n\n      #tle-control-panel > section { margin-block: 5px 10px; }\n      #tle-control-panel .tle-engine-shell {\n        display: flex;\n        flex-direction: column;\n        height: 100%;\n        min-height: 0;\n        overflow: hidden;\n      }\n      #tle-control-panel .tle-engine-scroll {\n        flex: 1 1 auto;\n        min-height: 0;\n        overflow-y: auto;\n        overflow-x: hidden;\n        overscroll-behavior: contain;\n        -webkit-overflow-scrolling: touch;\n        padding-inline-end: 2px;\n      }\n      #tle-control-panel .tle-engine-scroll > section { margin-block: 5px 10px; }\n      #tle-control-panel .tle-header {\n        display: flex;\n        flex: 0 0 auto;\n        flex-direction: column;\n        align-items: flex-start;\n        gap: 8px;\n        justify-content: center;\n        margin-bottom: 10px;\n      }\n      #tle-control-panel .tle-title {\n        margin: 0;\n        font-size: 1.15rem;\n        font-weight: 700;\n      }\n      #tle-control-panel .tle-header .tle-muted {\n        font-size: .76em;\n        opacity: .5;\n        letter-spacing: .015em;\n      }\n      #tle-control-panel .tle-update-heading {\n        display: flex; flex: 1 1 auto; align-items: center; flex-wrap: wrap;\n        gap: 4px 9px; min-width: 0;\n      }\n      #tle-control-panel .tle-update-summary { font-size: .85em; opacity: .76; overflow-wrap: anywhere; }\n      #tle-control-panel .tle-update-alert { font-size: .79em; font-weight: 650; color: #63ae84; border-radius: 999px; padding: 2px 7px; background: color-mix(in srgb, #63ae84 12%, transparent); }\n      #tle-control-panel .tle-update-alert[hidden] { display: none !important; }\n      #tle-control-panel .tle-update-content {\n        display: grid; gap: 9px; padding: 10px 0 2px; min-width: 0;\n      }\n      #tle-control-panel .tle-update-content .tle-row { min-width: 0; width: 100%; box-sizing: border-box; flex-wrap: wrap; justify-content: space-between; }\n      #tle-control-panel .tle-update-content .tle-row > :last-child { min-width: 0; margin-left: auto; text-align: right; overflow-wrap: anywhere; }\n      #tle-control-panel .tle-module-health { margin-top: 8px; min-width: 0; font-size: 12px; }\n      #tle-control-panel .tle-module-health > .inline-drawer { padding-top: 8px; }\n      #tle-control-panel .tle-module-health .inline-drawer-toggle { display: flex; align-items: center; gap: 8px; min-width: 0; }\n      #tle-control-panel .tle-module-health-summary { margin-left: auto; min-width: 0; font-size: 12px; text-align: right; opacity: .72; }\n      #tle-control-panel .tle-module-health .inline-drawer-content { padding-top: 6px; }\n      #tle-control-panel .tle-module-health [data-tle-module-health-items] { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: 12px; }\n      #tle-control-panel .tle-module-health .tle-module-health-header,\n      #tle-control-panel .tle-module-health .tle-module-health-row { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, .85fr) minmax(0, .7fr); gap: 8px; align-items: center; min-width: 0; }\n      #tle-control-panel .tle-module-health .tle-module-health-header { padding: 0 0 5px; font-size: 11px; font-weight: 650; opacity: .72; }\n      #tle-control-panel .tle-module-health [data-tle-module-health-header][hidden] { display: none !important; }\n      #tle-control-panel .tle-module-health .tle-module-health-row { padding: 4px 0; border-bottom: 1px solid var(--SmartThemeBorderColor, rgba(128,128,128,.16)); font-size: 12px; line-height: 1.4; }\n      #tle-control-panel .tle-module-health .tle-module-health-header > span,\n      #tle-control-panel .tle-module-health .tle-module-health-row > span { min-width: 0; overflow-wrap: anywhere; }\n      #tle-control-panel .tle-module-health [data-tle-module-health-updated] { margin: 6px 0 0; font-size: 12px; line-height: 1.4; }\n      #tle-control-panel .tle-update-toggle { padding: 5px 0; cursor: pointer; }\n      #tle-control-panel .tle-update-toggle input { flex: 0 0 auto; margin: 0; }\n      #tle-control-panel .tle-update-policy { margin: -5px 0 2px; }\n      #tle-control-panel .tle-version-meta { display: flex; flex-wrap: wrap; gap: 6px 9px; align-items: center; min-width: 0; margin-top: 3px; }\n      #tle-control-panel .tle-version-meta [hidden] { display: none !important; }\n      #tle-nav-entry .tle-engine-update-dot { position: absolute; top: 2px; right: 2px; width: 7px; height: 7px; border-radius: 50%; background: #63ae84; pointer-events: none; box-shadow: 0 0 0 1px var(--SmartThemeBlurTintColor, #282027); }\n      #tle-nav-entry .tle-engine-update-dot[hidden] { display: none !important; }\n      #tle-control-panel .tle-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }\n      #tle-control-panel label.tle-row { justify-content: flex-start; }\n      #tle-control-panel small:not(#version_display) { min-width: 0; max-width: 100%; white-space: normal; overflow-wrap: anywhere; }\n      #tle-control-panel .tle-muted { opacity: .72; font-size: .88em; }\n      #tle-control-panel .tle-author-credit { font-size: .76em; opacity: .5; letter-spacing: .015em; }\n      #tle-control-panel footer.tle-author-credit { margin-top: 8px; padding-top: 7px; text-align: right; border-top: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, rgba(127,127,127,.3)) 45%, transparent); }\n      #tle-control-panel .tle-select-heading {\n        display: flex;\n        flex-wrap: wrap;\n        align-items: baseline;\n        gap: 2px 10px;\n      }\n      #tle-control-panel .tle-select-heading label { margin: 0; }\n      #tle-control-panel .tle-section-select {\n        display: block;\n        width: 100%;\n        min-width: 0;\n        max-width: 100%;\n        margin: 6px 0;\n        box-sizing: border-box;\n      }\n      #tle-control-panel .tle-action-group {\n        display: flex;\n        flex-wrap: wrap;\n        align-items: center;\n        gap: 6px 8px;\n        margin-block: 7px 12px;\n      }\n      #tle-control-panel .tle-action-group + .tle-muted,\n      #tle-control-panel .tle-muted:has(+ .tle-action-group) { margin: 0; }\n      #tle-control-panel .tle-action-group .tle-action { margin: 0; max-width: 100%; }\n      #tle-control-panel .tle-info-settings {\n        display: grid;\n        gap: 8px;\n        margin-top: 10px;\n      }\n      #tle-control-panel .tle-info-setting {\n        display: grid;\n        grid-template-columns: minmax(0,1fr) repeat(3,48px);\n        align-items: center;\n        gap: 8px 6px;\n        min-width: 0;\n        font-size: .9em;\n      }\n      #tle-control-panel .tle-info-setting > span:first-child {\n        min-width: 0;\n        line-height: 1.35;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-info-setting > label,\n      #tle-control-panel .tle-info-setting > .tle-info-option-disabled {\n        display: flex;\n        flex-direction: column;\n        align-items: center;\n        justify-content: center;\n        gap: 3px;\n        width: 48px;\n        min-height: 34px;\n        margin: 0;\n        padding: 0;\n      }\n      #tle-control-panel .tle-info-setting small { opacity: .65; line-height: 1.2; }\n      #tle-control-panel .tle-info-setting input { margin: 0; flex: 0 0 auto; }\n      #tle-control-panel .tle-info-option-disabled {\n        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor));\n        opacity: .42;\n        pointer-events: none;\n        user-select: none;\n      }\n      #tle-control-panel .tle-info-option-disabled > i { font-size: .86em; line-height: 1; }\n      #tle-control-panel .tle-info-width-setting {\n        display: grid;\n        grid-template-columns: minmax(0,1fr) auto;\n        gap: 6px 12px;\n        margin-top: 12px;\n        align-items: center;\n      }\n      #tle-control-panel .tle-info-width-setting input { grid-column: 1 / -1; width: 100%; }\n      #tle-control-panel .tle-info-width-setting small { grid-column: 1 / -1; opacity: .65; }\n      #tle-control-panel [data-tle-compat-nav-opacity][hidden] { display: none !important; }\n\n      /* Optional packages are separate, theme-aware cards; actions stay in each card footer. */\n      #tle-control-panel .tle-optional-package-list {\n        display: grid;\n        gap: 12px;\n        min-width: 0;\n        margin-top: 12px;\n      }\n      #tle-control-panel .tle-optional-card {\n        display: grid;\n        grid-template-columns: minmax(0, 1fr);\n        gap: 9px;\n        min-width: 0;\n        padding: 12px;\n        border: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 70%, transparent);\n        border-radius: 12px;\n        background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 16%, transparent);\n      }\n      #tle-control-panel .tle-optional-card-header {\n        display: flex;\n        align-items: flex-start;\n        justify-content: space-between;\n        gap: 8px;\n        min-width: 0;\n      }\n      #tle-control-panel .tle-optional-heading-copy {\n        display: grid;\n        flex: 1 1 auto;\n        gap: 5px;\n        min-width: 0;\n      }\n      #tle-control-panel .tle-optional-title-line {\n        display: flex;\n        flex-wrap: wrap;\n        align-items: center;\n        gap: 5px 8px;\n        min-width: 0;\n      }\n      #tle-control-panel .tle-optional-title-line > strong {\n        min-width: 0;\n        font-size: .98em;\n        line-height: 1.35;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-optional-version {\n        display: block;\n        min-width: 0;\n        font-size: .78em;\n        line-height: 1.45;\n        opacity: .72;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-optional-summary {\n        display: block;\n        margin: 0;\n        font-size: .84em;\n        line-height: 1.45;\n        opacity: .78;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-optional-meta {\n        display: grid;\n        gap: 4px;\n        min-width: 0;\n        font-size: .78em;\n        line-height: 1.45;\n        opacity: .72;\n      }\n      #tle-control-panel .tle-optional-entry { display: block; overflow-wrap: anywhere; }\n      #tle-control-panel .tle-optional-more { flex: 0 0 auto; }\n      #tle-control-panel .tle-optional-status {\n        margin: 0;\n        padding: 7px 9px;\n        border-radius: 8px;\n        background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 18%, transparent);\n        font-size: .78em;\n        line-height: 1.4;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-optional-card .tle-optional-actions {\n        display: flex !important;\n        flex-flow: row wrap !important;\n        align-items: center;\n        justify-content: flex-start;\n        gap: 7px;\n        min-width: 0;\n        padding-top: 8px;\n        border-top: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 55%, transparent);\n      }\n      #tle-control-panel .tle-optional-card .tle-optional-actions > .menu_button {\n        display: inline-flex !important;\n        flex: 0 0 auto;\n        align-items: center;\n        justify-content: center;\n        width: auto !important;\n        min-width: 0;\n        max-width: 100%;\n        margin: 0 !important;\n      }\n      #tle-control-panel .tle-optional-card .tle-optional-actions > .menu_button[hidden] {\n        display: none !important;\n      }\n      @media (max-width: 480px) {\n        #tle-control-panel .tle-optional-card { gap: 8px; padding: 10px; }\n        #tle-control-panel .tle-optional-card .tle-optional-actions { gap: 6px; }\n      }\n\n      \n      [data-tle-fold-wrapper] { width: 100%; }\n      [data-tle-fold-wrapper] > .inline-drawer-toggle { cursor: pointer; }\n      [data-tle-fold-wrapper] > .inline-drawer-content { min-width: 0; }\n      #tle-control-panel .tle-fold-options {\n        display: grid;\n        gap: 8px;\n        margin-top: 12px;\n      }\n      #tle-control-panel .tle-fold-options .tle-row { justify-content: flex-start; gap: 10px; }\n\n      /* Mobile debugger geometry only; dialog and native controls inherit the UI theme. */\n      #tle-mobile-debugger {\n        position: fixed !important;\n        inset: calc(env(safe-area-inset-top, 0px) + 8px) 8px calc(env(safe-area-inset-bottom, 0px) + 8px) 8px !important;\n        width: min(920px, calc(100vw - 16px)) !important;\n        height: min(84dvh, 820px) !important;\n        max-width: calc(100vw - 16px) !important;\n        max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px) !important;\n        min-width: 0 !important;\n        min-height: 0 !important;\n        margin: auto !important;\n        padding: 0 !important;\n        display: none !important;\n        flex-direction: column !important;\n        overflow: hidden !important;\n      }\n      #tle-mobile-debugger[open] { display: flex !important; }\n      #tle-mobile-debugger .tle-debug-head {\n        display: flex; flex: 0 0 auto; align-items: center; gap: 9px; padding: 12px;\n      }\n      #tle-mobile-debugger .tle-debug-head span { opacity: .7; }\n      #tle-mobile-debugger .tle-debug-window-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 6px; margin-left: auto; }\n#tle-mobile-debugger .tle-debug-window-actions > .menu_button { display: inline-grid !important; flex: 0 0 30px !important; width: 30px !important; min-width: 30px !important; height: 30px !important; min-height: 30px !important; aspect-ratio: 1 / 1 !important; box-sizing: border-box !important; margin: 0 !important; padding: 0 !important; place-items: center !important; text-align: center !important; font-size: 17px !important; line-height: 1 !important; }\n#tle-debugger-restore { position: fixed !important; top: calc(env(safe-area-inset-top, 0px) + 104px) !important; right: calc(env(safe-area-inset-right, 0px) + 12px) !important; bottom: auto !important; left: auto !important; z-index: 2147483647 !important; display: none !important; place-items: center; width: 42px !important; min-width: 42px !important; height: 42px !important; min-height: 42px !important; margin: 0 !important; padding: 0 !important; box-sizing: border-box !important; touch-action: manipulation !important; pointer-events: auto !important; }\n#tle-debugger-restore:popover-open { display: grid !important; }\n#tle-debugger-restore[data-tle-positioning='fixed-document-root-fallback'] { display: grid !important; }\n      #tle-mobile-debugger .tle-debug-body {\n        display: flex; flex: 1 1 auto; min-height: 0; flex-direction: column;\n        gap: 9px; padding: 10px; overflow: auto; overscroll-behavior: contain;\n        -webkit-overflow-scrolling: touch;\n      }\n      #tle-mobile-debugger .tle-debug-head,\n      #tle-mobile-debugger .tle-debug-body,\n      #tle-mobile-debugger .tle-debug-body > :not(.tle-debug-actions),\n      #tle-mobile-debugger .tle-debug-hint,\n      #tle-mobile-debugger .tle-debug-label,\n      #tle-mobile-debugger textarea.text_pole,\n      #tle-mobile-debugger pre { text-align: left !important; }\n      #tle-mobile-debugger .tle-debug-actions { justify-content: flex-start !important; }\n      #tle-mobile-debugger .tle-debug-hint { margin: 0; font-size: 12px; opacity: .75; }\n      #tle-mobile-debugger textarea.text_pole { width: 100%; min-height: 150px; max-height: 34vh; margin: 0; resize: vertical; box-sizing: border-box; }\n      #tle-mobile-debugger .tle-debug-actions { display: flex; flex-wrap: wrap; gap: 7px; flex: 0 0 auto; }\n      #tle-mobile-debugger .tle-debug-actions > .menu_button { flex: 0 0 auto; width: auto; margin: 0; white-space: nowrap; }\n      #tle-mobile-debugger .tle-debug-label { font-weight: 650; font-size: 12px; opacity: .85; }\n      #tle-mobile-debugger pre {\n        margin: 0; min-height: 100px; max-height: 34vh; overflow: auto;\n        white-space: pre-wrap; overflow-wrap: anywhere; padding: 10px;\n        font: 11px/1.5 ui-monospace, monospace; user-select: text;\n      }\n      @media (max-width: 480px) {\n        #tle-mobile-debugger {\n          width: calc(100vw - 16px) !important;\n          height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px) !important;\n          max-width: calc(100vw - 16px) !important;\n          max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px) !important;\n        }\n      }\n\n      \n      /* Diagnostic escape hatch: position and hit-area only; button visuals inherit menu_button. */\n#tle-diagnostic-float {\n  position: fixed !important;\n  top: calc(env(safe-area-inset-top, 0px) + 52px) !important;\n  right: calc(env(safe-area-inset-right, 0px) + 12px) !important;\n  bottom: auto !important;\n  left: auto !important;\n  z-index: 2147483647 !important;\n  display: none;\n  place-items: center;\n  width: 42px !important;\n  min-width: 42px !important;\n  height: 42px !important;\n  min-height: 42px !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  box-sizing: border-box !important;\n  touch-action: manipulation !important;\n  pointer-events: auto !important;\n}\n#tle-diagnostic-float:popover-open { display: grid !important; }\n#tle-diagnostic-float[data-tle-positioning=fixed-document-root-fallback] { display: grid !important; }\n\n      /* Hide in place: TT owns parameter parents, order and source visibility. */\n      [data-tle-preset-folded] { display: none !important; }\n\n      /* Search is a centered modal; the rail always keeps its navigation and information visible. */\n\n\n\n\n/* Native inline-drawer markup intentionally inherits the host's Stable drawer styling. */\n";
  (hostDocument.head || hostDocument.documentElement).appendChild(style);
  const tleSurfaceSelector = ':is([id^="tle-"], [data-tle-quick-panel], .tle-sidebar-info, [data-tle-gallery-greetings], .tle-companion-worldbook-menu, .welcomePanel.freesia-gallery-active, .freesia-gallery-greetings-popup, .freesia-gallery-description-editor-popup)';
  style.textContent += `
    [data-tle-quick-panel] .menu_button,
    ${tleSurfaceSelector} .menu_button,
    ${tleSurfaceSelector}.menu_button { white-space: nowrap; }
    /* Only native dialogs opened or augmented by TLE own this scrim. */
    dialog.popup:is([data-tle-native-popup], [data-tle-gallery-greetings], .freesia-gallery-description-editor-popup, [data-freesia-gallery-layout-attached="true"])::backdrop,
    dialog.popup:has([data-tle-native-popup])::backdrop { background: rgb(from var(--SmartThemeBlurTintColor) r g b / .5); }
  `;
  style.textContent += '\n#tle-control-panel[hidden] { display: none !important; }\n#tle-control-panel.openDrawer:not([hidden]) { display: block !important; }\n'
    + '#tle-control-panel .tle-section[hidden] { display: none !important; }\n'
    + '#tle-control-panel .tle-engine-tabs { display: grid; flex: 0 0 auto; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; margin: 0 0 8px; padding: 0; }\n'
    + '#tle-control-panel .tle-engine-tab { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 4px; width: 100%; min-width: 0; margin: 0; white-space: nowrap; }\n'
    + '#tle-control-panel .tle-engine-tab[aria-pressed="true"] { border-color: var(--SmartThemeQuoteColor, currentColor); color: var(--SmartThemeQuoteColor, inherit); }\n'
    + '#tle-control-panel .tle-engine-tab-dot { width: 6px; height: 6px; border-radius: 50%; flex: 0 0 auto; background: #63ae84; box-shadow: 0 0 0 1px var(--SmartThemeBlurTintColor, #282027); }\n'
    + '#tle-control-panel .tle-engine-tab-dot[hidden] { display: none !important; }\n'
    + '#tle-control-panel .tle-update-heading { margin-top: 6px; }\n'
    + '#tle-quick-picker[data-tle-quick-panel="optional-details"] > .tle-quick-picker-surface { overflow: hidden; }\n'
    + '#tle-quick-picker[data-tle-quick-panel="optional-details"] .tle-optional-detail-content { display: flex; flex: 1 1 auto; flex-direction: column; gap: 12px; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding-inline-end: 2px; text-align: left; }\n'
    + '#tle-quick-picker[data-tle-quick-panel="optional-details"] .tle-optional-detail-section { display: flex; flex-direction: column; gap: 6px; min-width: 0; }\n'
    + '#tle-quick-picker[data-tle-quick-panel="optional-details"] .tle-optional-detail-section :is(ul, ol) { margin: 0; padding-inline-start: 1.5em; }\n'
    + '#tle-quick-picker[data-tle-quick-panel="optional-details"] .tle-optional-detail-section li { margin-block: 0 6px; overflow-wrap: anywhere; }\n'
    + '#tle-quick-picker[data-tle-quick-panel="optional-details"] .tle-optional-detail-content > p { margin: 0; overflow-wrap: anywhere; }\n';

  const panel = makeNode(hostDocument, 'section', 'drawer-content');
  panel.hidden = true;
  panel.id = 'tle-control-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'false');
  panel.setAttribute('aria-label', 'Engine Hub');
  panel.dataset.tleEnginePanel = '';

  const header = makeNode(hostDocument, 'header', 'tle-header');
  header.append(
    makeNode(hostDocument, 'h2', 'tle-title', 'Tavern Layout Engine'),
    makeNode(hostDocument, 'small', 'tle-muted', '作者：小松鼠 & ChatGPT（小松7）'),
  );

  const updateSection = makeNode(hostDocument, 'section', 'tle-section');
  updateSection.dataset.tleUpdateSection = '';
  updateSection.dataset.tleEngineSection = 'updates';
  const updateTitle = makeNode(hostDocument, 'div', 'standoutHeader', '版本与更新');
  const updateHeading = makeNode(hostDocument, 'div', 'tle-update-heading');
  const updateSummary = makeNode(hostDocument, 'span', 'tle-update-summary', '等待 Loader 连接');
  const updateAlert = makeNode(hostDocument, 'span', 'tle-update-alert', '可更新');
  updateAlert.hidden = true;
  updateHeading.append(updateSummary, updateAlert);
  const updateGrid = makeNode(hostDocument, 'div', 'tle-update-content');
  function makeUpdateRow(labelText, key) {
    const row = makeNode(hostDocument, 'div', 'tle-row');
    row.appendChild(makeNode(hostDocument, 'span', '', labelText));
    const value = makeNode(hostDocument, 'span', '', '读取中…');
    value.dataset.tleUpdateValue = key;
    row.appendChild(value);
    updateGrid.appendChild(row);
    return value;
  }
  const updateCoreVersion = makeUpdateRow('当前 Core', 'core-version');
  const updateRemoteCoreVersion = makeUpdateRow('远程 Core', 'remote-core-version');
  const updateLoaderVersion = makeUpdateRow('Loader', 'loader-version');
  const updateBootstrapVersion = makeUpdateRow('Bootstrap', 'bootstrap-version');
  const updateAutoLabel = makeNode(hostDocument, 'label', 'tle-row tle-update-toggle');
  const updateAutoInput = hostDocument.createElement('input');
  updateAutoInput.type = 'checkbox';
  updateAutoInput.dataset.tleUpdateAuto = '';
  updateAutoLabel.append(makeNode(hostDocument, 'span', '', '自动安装已验证的更新（仅 Stable Loader）'), updateAutoInput);
  updateGrid.appendChild(updateAutoLabel);
  const updatePolicy = makeNode(hostDocument, 'small', 'tle-muted tle-update-policy',
    'Stable Loader 支持自动更新；Test Loader 使用手动确认。Bootstrap 1.0.6 为固定契约。');
  updatePolicy.dataset.tleUpdatePolicy = '';
  const updateStatus = makeNode(hostDocument, 'small', 'tle-muted', '正在读取 Loader 状态…');
  updateStatus.dataset.tleUpdateStatus = '';
  const updateActions = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-update-actions tle-version-meta');
  const updateActionButtons = new Map();
  for (const [action, labelText] of [
    ['check-core', '检查 Core 更新'],
    ['install-core', '安装 Core 更新'],
    ['adopt-current', '启用 Loader 接管'],
    ['rollback', '恢复上一版本'],
    ['check-loader', '检查 Loader 更新'],
    ['install-loader', '更新 Loader'],
  ]) {
    const button = makeNode(hostDocument, 'button', 'menu_button tle-action', labelText);
    button.type = 'button';
    button.dataset.tleUpdateAction = action;
    updateActions.appendChild(button);
    updateActionButtons.set(action, button);
  }
  const stopTestButton = makeNode(hostDocument, 'button', 'menu_button', '停止 Test 并恢复酒馆原始布局');
  stopTestButton.type = 'button';
  stopTestButton.dataset.tleTestStop = '';
  updateActions.appendChild(stopTestButton);
  const historyButton = makeNode(hostDocument, 'button', 'menu_button', '查看更新内容');
  historyButton.type = 'button';
  historyButton.dataset.tleUpdateHistory = '';
  historyButton.setAttribute('aria-expanded', 'false');
  historyButton.setAttribute('aria-controls', 'tle-update-history-content');
  updateActions.appendChild(historyButton);
  const historyContent = makeNode(hostDocument, 'div', 'tle-update-history-content');
  historyContent.id = 'tle-update-history-content';
  historyContent.hidden = true;
  historyContent.setAttribute('aria-live', 'polite');
  let historyChannel = null;
  let historyGeneration = 0;
  updateGrid.append(updatePolicy, updateStatus, updateActions, historyContent);
  updateSection.append(updateTitle, updateHeading, updateGrid);

  const homeSection = makeNode(hostDocument, 'section', 'tle-section');
  homeSection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '首页功能'));
  const recordPreviewSetting = makeNode(hostDocument, 'label', 'tle-row');
  const recordPreviewInput = hostDocument.createElement('input');
  recordPreviewInput.type = 'checkbox';
  recordPreviewInput.dataset.tleSetting = 'record-preview-enabled';
  recordPreviewSetting.style.justifyContent = 'flex-start';
  recordPreviewSetting.style.gap = '10px';
  recordPreviewSetting.style.marginTop = '10px';
  recordPreviewSetting.append(recordPreviewInput, makeNode(hostDocument, 'span', '', '首页 · 记录预览'));
  const recordPreviewHint = makeNode(hostDocument, 'p', 'tle-muted',
    '默认开启。开启后首页显示「记录预览」；点击首页右上角的切换图标，可快速返回酒馆默认首页，再次点击即可切回「记录预览」。关闭后恢复酒馆原生首页。记录预览头像由 TLE 独立控制：统一 2:3 比例、12px 圆角、无边框和无阴影，不影响酒馆原生头像。');
  homeSection.append(recordPreviewSetting, recordPreviewHint);

  const navigationInteractionSection = makeNode(hostDocument, 'section', 'tle-section');
  navigationInteractionSection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '导航交互'));
  function makeNavigationSetting(key, labelText) {
    const label = makeNode(hostDocument, 'label', 'tle-row');
    const input = hostDocument.createElement('input');
    input.type = 'checkbox';
    input.dataset.tleSetting = key;
    label.style.justifyContent = 'flex-start';
    label.style.gap = '10px';
    label.style.marginTop = '10px';
    label.append(input, makeNode(hostDocument, 'span', '', labelText));
    return { label, input };
  }
  const pcHamburgerSetting = makeNavigationSetting('pc-hamburger', 'PC 端启用汉堡式隐藏导航栏');
  const pcHamburgerHint = makeNode(hostDocument, 'p', 'tle-muted',
    '关闭时 PC 保持常驻侧边栏；开启后默认收起为左上角汉堡，点击展开所选导航方案。点击空白处或再次点击汉堡即可收起。手机端始终使用汉堡交互。');
  const edgeSwipeSetting = makeNavigationSetting('nav-edge-swipe', '滑动开关侧栏（自动关闭原生翻页）');
  const edgeSwipeHint = makeNode(hostDocument, 'p', 'tle-muted',
    '默认关闭。开启时自动关闭酒馆「用户设置」里的原生左右翻页手势；关闭时仅恢复 TLE 曾自动关闭的设置，回复切换箭头不受影响。支持在 PC 浏览器的移动设备模拟模式中使用模拟触摸测试展开/关闭侧栏（普通鼠标拖动不算触摸）；安卓真机可能与系统返回手势冲突，测试失败请关闭。PC 宽屏测试时需启用上方汉堡模式。');
  navigationInteractionSection.append(
    pcHamburgerSetting.label, pcHamburgerHint,
    edgeSwipeSetting.label, edgeSwipeHint,
  );

  const navigationSection = makeNode(hostDocument, 'section', 'tle-section');
  navigationSection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '导航栏样式'));
  const navigationField = makeNode(hostDocument, 'div', 'tle-select-heading');
  const navigationLabel = makeNode(hostDocument, 'label', 'tle-muted', '显示模式');
  const navigationMode = hostDocument.createElement('select');
  navigationMode.classList.add('tle-section-select');
  navigationMode.dataset.tleEngineNavigationMode = '';
  for (const [value, label] of [
    ['icons', '极简：仅图标'],
    ['labels', '标准：图标 + 文字'],
    ['info', '完整：图标 + 文字 + 信息站'],
  ]) {
    const option = hostDocument.createElement('option');
    option.value = value;
    option.textContent = label;
    navigationMode.appendChild(option);
  }
  navigationLabel.htmlFor = 'tle-engine-navigation-mode';
  navigationMode.id = 'tle-engine-navigation-mode';
  navigationField.append(navigationLabel, navigationMode);
  navigationSection.appendChild(navigationField);
  const navigationHint = makeNode(hostDocument, 'p', 'tle-muted',
    '极简模式固定为窄侧栏。完整模式下，信息站由下方总开关和各项复选框控制。导航图标透明度按主题原样显示；仅在“兼容性修复”开启时才会覆盖。');
  navigationSection.appendChild(navigationHint);
  const globalSearchSetting = makeNavigationSetting('global-search', '启用整理侠导航入口（所有导航模式显示）');
  globalSearchSetting.label.style.margin = '12px 0 4px';
  const globalSearchHint = makeNode(hostDocument, 'p', 'tle-muted',
    '整理侠现在是独立导航项：默认打开原全局搜索，也可切换到资源管理。搜索与资源整理共用同一个搜索框；关闭此选项会隐藏导航入口。');
  navigationSection.append(globalSearchSetting.label, globalSearchHint);
  const navWidthField = makeNode(hostDocument, 'div', 'tle-info-width-setting');
  const navWidthLabel = makeNode(hostDocument, 'label', '', '导航栏宽度（PC / 平板）');
  const navWidthInput = hostDocument.createElement('input');
  navWidthInput.id = 'tle-info-nav-width';
  navWidthLabel.htmlFor = navWidthInput.id;
  navWidthInput.type = 'range';
  navWidthInput.min = '160';
  navWidthInput.max = '420';
  navWidthInput.step = '2';
  navWidthInput.dataset.tleSetting = 'nav-width';
  const navWidthOutput = makeNode(hostDocument, 'output', 'tle-nav-width-output', '260px');
  const navWidthHint = makeNode(hostDocument, 'small', 'tle-muted',
    '标准和完整模式可调；≤480px 手机窄屏固定为 85dvw，右侧保留空白用于收起导航。');
  navWidthField.append(navWidthLabel, navWidthOutput, navWidthInput, navWidthHint);
  navigationSection.appendChild(navWidthField);

  const informationSection = makeNode(hostDocument, 'section', 'tle-section');
  const informationSettings = makeNode(hostDocument, 'div', 'tle-info-settings');
  const informationSettingRows = new Map();
  const informationProviders = [
    ['preset', '预设', true],
    ['preset-scheme', '预设方案', false],
    ['reasoning', '推理格式', true],
    ['api', '模型', true],
    ['world-info', '全局世界书', true],
    ['theme', 'UI 主题', true],
    ['character', '角色', true],
    ['character-world-book', '角色世界书', false],
  ];
  const informationQuickIds = new Set(informationProviders.filter(([, , supportsQuick]) => supportsQuick).map(([id]) => id));
  for (const [id, labelText, supportsQuick] of informationProviders) {
    const row = makeNode(hostDocument, 'div', 'tle-info-setting');
    row.dataset.tleInfoSetting = id;
    row.appendChild(makeNode(hostDocument, 'span', '', labelText));
    const rowControls = {};
    for (const [key, caption] of [['visible', '显示'], ['quick', '快切'], ['jump', '跳转']]) {
      const label = makeNode(hostDocument, 'label', '');
      const input = hostDocument.createElement('input');
      input.type = 'checkbox';
      input.dataset.tleInfoId = id;
      input.dataset.tleInfoOption = key;
      if (key === 'quick' && !supportsQuick) {
        input.disabled = true;
        input.title = id === 'preset-scheme' ? '预设方案直通方案管理，无需额外快切' : '角色世界书仅支持跳转';
      }
      label.append(input, makeNode(hostDocument, 'small', '', caption));
      row.appendChild(label);
      rowControls[key] = input;
    }
    informationSettings.appendChild(row);
    informationSettingRows.set(id, rowControls);
  }
  const streamingShortcutRow = makeNode(hostDocument, 'div', 'tle-info-setting');
  streamingShortcutRow.dataset.tleInfoStreamingSetting = '';
  streamingShortcutRow.appendChild(makeNode(hostDocument, 'span', '', '流式传输'));
  const streamingShortcutLabel = makeNode(hostDocument, 'label', '');
  const streamingShortcutInput = hostDocument.createElement('input');
  streamingShortcutInput.type = 'checkbox';
  streamingShortcutInput.dataset.tleInfoStreamOption = 'enabled';
  streamingShortcutLabel.append(streamingShortcutInput, makeNode(hostDocument, 'small', '', '启用'));
  streamingShortcutRow.appendChild(streamingShortcutLabel);
  informationSettings.prepend(streamingShortcutRow);
  const informationHint = makeNode(hostDocument, 'p', 'tle-muted',
    '信息站由上方导航栏展示模式控制：选择「完整：图标 + 文字 + 信息站」即可开启；切换到极简或标准模式会自动关闭。首次使用时，所有可用项目默认勾选「显示」及支持的「快切 / 跳转」；不需要的项目可在下方取消。预设方案直通方案管理，角色世界书仅支持跳转。「流式传输」只控制信息站快捷入口的显示，不改变酒馆原生流式状态。');
  informationHint.dataset.tleInfoHint = '';
  const informationQuickHint = makeNode(hostDocument, 'p', 'tle-muted',
    '快切：点击信息打开居中选择弹窗；右侧箭头仍可跳转。分组整理与批量删除统一进入侧边导航栏「整理侠」。User 身份切换已移至导航顶部的 Hello 问候按钮。');
  informationSection.append(informationHint, informationSettings, informationQuickHint);
  const companionActions = makeNode(hostDocument, 'div', 'tle-action-group');
  for (const [action, labelText] of [['new', '配套侠 · 保存当前'], ['manage', '配套侠 · 管理方案']]) {
    const button = makeNode(hostDocument, 'button', 'menu_button tle-action', labelText);
    button.type = 'button';
    button.dataset.tleCompanionOpen = action;
    companionActions.appendChild(button);
  }
  informationSection.appendChild(companionActions);

  const chatShortcutSection = makeNode(hostDocument, 'section', 'tle-section');
  chatShortcutSection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '快捷聊天按钮'));
  const chatShortcutField = makeNode(hostDocument, 'div', 'tle-select-heading');
  const chatShortcutLabel = makeNode(hostDocument, 'label', '', '点击后的目标');
  const chatShortcutDestination = hostDocument.createElement('select');
  chatShortcutDestination.classList.add('tle-section-select');
  chatShortcutDestination.id = 'tle-engine-chat-shortcut-destination';
  chatShortcutDestination.dataset.tleSetting = 'chat-shortcut-destination';
  for (const [value, label] of [
    ['chat', '当前聊天界面（保留当前对话）'],
    ['welcome', '欢迎界面（关闭当前聊天）'],
  ]) {
    const option = hostDocument.createElement('option');
    option.value = value;
    option.textContent = label;
    chatShortcutDestination.appendChild(option);
  }
  chatShortcutLabel.htmlFor = chatShortcutDestination.id;
  chatShortcutField.append(chatShortcutLabel, chatShortcutDestination);
  const chatShortcutHint = makeNode(hostDocument, 'p', 'tle-muted',
    '当前聊天模式只关闭抽屉和弹窗；欢迎界面模式会在关闭面板后调用酒馆原生「关闭聊天」操作。不会删除聊天记录。');
  chatShortcutSection.append(chatShortcutField, chatShortcutHint);

  const chatSection = makeNode(hostDocument, 'section', 'tle-section');
  chatSection.dataset.tleEngineSection = 'chat';
  chatSection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '聊天界面功能'));
  function makeSetting(key, labelText, margin = '12px 0 0') {
    const label = makeNode(hostDocument, 'label', 'tle-row');
    const input = hostDocument.createElement('input');
    input.type = 'checkbox';
    input.dataset.tleSetting = key;
    label.style.justifyContent = 'flex-start';
    label.style.gap = '10px';
    label.style.margin = margin;
    label.append(input, makeNode(hostDocument, 'span', '', labelText));
    return { label, input };
  }
  const chatToolsSetting = makeSetting('chat-tools-enabled', '启用会话侠', '10px 0 0');
  const chatToolsHint = makeNode(hostDocument, 'p', 'tle-muted',
    '默认开启。关闭后停用会话侠面板；若自定义快捷入口启用了双击或滑动模式，右上角仍保留对应触发入口。');
  const chatToolsDefaultPageField = makeNode(hostDocument, 'div', 'tle-select-heading');
  const chatToolsDefaultPageLabel = makeNode(hostDocument, 'label', '', '默认展开标签页');
  const chatToolsDefaultPage = hostDocument.createElement('select');
  chatToolsDefaultPage.id = 'tle-engine-chat-tools-default-page';
  chatToolsDefaultPage.classList.add('tle-section-select');
  chatToolsDefaultPage.dataset.tleSetting = 'chat-tools-default-page';
  chatToolsDefaultPageLabel.htmlFor = chatToolsDefaultPage.id;
  chatToolsDefaultPageField.append(chatToolsDefaultPageLabel, chatToolsDefaultPage);
  const chatToolsDefaultPageHint = makeNode(hostDocument, 'p', 'tle-muted',
    '仅影响下次打开会话侠；所选页面暂不可用时，会自动回退到最近聊天。');
  const chatToolsStatus = makeNode(hostDocument, 'small', 'tle-muted', '');
  chatToolsStatus.dataset.tleChatToolsStatus = '';
  chatToolsStatus.hidden = true;
  chatSection.append(chatToolsSetting.label, chatToolsHint,
    chatToolsDefaultPageField, chatToolsDefaultPageHint, chatToolsStatus);

  const maskSetting = makeSetting('mask-hero-enabled', '启用伪装侠');
  const maskHint = makeNode(hostDocument, 'p', 'tle-muted',
    '默认关闭。启用后在会话侠中显示独立的「伪装侠」页面；只替换当前聊天的显示层，不修改聊天文件、角色卡或原始消息数据。关闭时卸除效果，保留已保存方案。');
  chatSection.append(maskSetting.label, maskHint);

  const quickActionsSetting = makeSetting('chat-quick-actions-enabled', '在会话侠标题栏显示聊天快捷操作');
  const quickActionsHint = makeNode(hostDocument, 'p', 'tle-muted',
    '默认开启。会话侠标题栏提供「新建聊天」「关闭聊天」「管理聊天文件」三个原生操作；可手动关闭，仅在聊天界面有效。');
  chatSection.append(quickActionsSetting.label, quickActionsHint);

  const scrollSetting = makeSetting('scroll-bottom-enabled', '启用回底侠');
  const scrollHint = makeNode(hostDocument, 'p', 'tle-muted',
    '默认开启。离开最新消息位置时显示快速回到底部按钮；AI 回复期间也会显示状态提示。关闭后移除按钮并停止相关滚动与生成事件监听。');
  chatSection.append(scrollSetting.label, scrollHint);

  const fadeSetting = makeSetting('chat-fade-enabled', '启用渐隐侠 · 上下透明渐隐');
  const fadeHint = makeNode(hostDocument, 'p', 'tle-muted',
    '默认关闭。自动识别 #bg1 壁纸与 html/body 主题 CSS 背景：主题明确设置 CSS 背景图（包括渐变）时优先透出主题背景；普通底色下仍优先镜像可见壁纸。主题切换后自动重新识别，保留消息毛玻璃与上下透明渐隐，不覆盖主题装饰。');
  chatSection.append(fadeSetting.label, fadeHint);

  const fadePaddingSetting = makeSetting('chat-fade-bottom-padding', '增加最新消息免遮挡留白（35px）', '10px 0 0 24px');
  const fadePaddingHint = makeNode(hostDocument, 'p', 'tle-muted',
    '默认勾选。仅在渐隐侠开启时，为 #chat 增加 padding-block-end: 35px；取消勾选即可关闭这段额外留白。');
  fadePaddingHint.style.marginLeft = '24px';
  chatSection.append(fadePaddingSetting.label, fadePaddingHint);
  const fadeStatus = makeNode(hostDocument, 'small', 'tle-muted', '渐隐侠默认关闭。');
  fadeStatus.dataset.tleFadeStatus = '';
  chatSection.appendChild(fadeStatus);

  const foldSection = makeNode(hostDocument, 'section', 'tle-section');
  foldSection.dataset.tleEngineSection = 'fold';
  foldSection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '折叠侠设置'));
  const foldMasterLabel = makeNode(hostDocument, 'label', 'tle-row');
  foldMasterLabel.style.marginTop = '10px';
  const foldMasterInput = hostDocument.createElement('input');
  foldMasterInput.type = 'checkbox';
  foldMasterInput.dataset.tleFoldMaster = '';
  foldMasterLabel.append(foldMasterInput, makeNode(hostDocument, 'span', '', '启用折叠侠'));
  foldSection.appendChild(foldMasterLabel);
  const foldHint = makeNode(hostDocument, 'p', 'tle-muted',
    '仅为勾选的区域增加酒馆原生折叠标题。默认全部关闭；不修改内部控件值、事件或设置逻辑。');
  foldHint.dataset.tleFoldHint = '';
  foldSection.appendChild(foldHint);
  const foldGroups = makeNode(hostDocument, 'div', 'tle-fold-options');
  const foldOptionInputs = new Map();
  const foldOptionGroups = [
    ['用户设置', [
      ['user-theme-toggles', '界面行为设置（19 项复选框）'],
      ['user-character', '角色处理'],
      ['user-misc', '杂项'],
      ['user-chat', '聊天/消息处理'],
    ]],
    ['对话补全预设', [
      ['preset-model-settings', '模型与请求选项（续写预填充、思维链、推理强度等）'],
    ]],
  ];
  for (const [groupTitle, entries] of foldOptionGroups) {
    const group = makeNode(hostDocument, 'div', '');
    group.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', groupTitle));
    const settings = makeNode(hostDocument, 'div', 'tle-rows');
    for (const [key, labelText] of entries) {
      const label = makeNode(hostDocument, 'label', 'tle-row');
      const input = hostDocument.createElement('input');
      input.type = 'checkbox';
      input.dataset.tleFoldOption = key;
      label.append(input, makeNode(hostDocument, 'span', '', labelText));
      settings.appendChild(label);
      foldOptionInputs.set(key, input);
    }
    group.appendChild(settings);
    foldGroups.appendChild(group);
  }
  foldSection.appendChild(foldGroups);

  const layoutSection = makeNode(hostDocument, 'section', 'tle-section');
  layoutSection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '布局模块'));
  const presetLayoutRow = makeNode(hostDocument, 'div', 'tle-row');
  presetLayoutRow.append(makeNode(hostDocument, 'span', '', '预设双栏工作区'));
  const presetLayoutStatus = makeNode(hostDocument, 'span', 'tle-muted', '等待预设面板');
  presetLayoutStatus.dataset.tleLayoutPresetStatus = '';
  presetLayoutRow.appendChild(presetLayoutStatus);
  const characterLayoutRow = makeNode(hostDocument, 'div', 'tle-row');
  characterLayoutRow.append(makeNode(hostDocument, 'span', '', '角色浏览 / 编辑双栏'));
  const characterLayoutStatus = makeNode(hostDocument, 'span', 'tle-muted', '等待角色面板');
  characterLayoutStatus.dataset.tleLayoutCharacterStatus = '';
  characterLayoutRow.appendChild(characterLayoutStatus);
  layoutSection.append(presetLayoutRow, characterLayoutRow);

  const OPTIONAL_DISPLAY = Object.freeze({
    wallpaper: {
      name: '🎨 主题绑定壁纸',
      summary: '主题绑定壁纸／多图随机切换／跨文件夹选图／配套侠联动',
      version: 'v4.1',
      author: '小松鼠 & Gemini',
      entry: '酒馆原生「背景」面板 → 顶部工具栏 → 主题壁纸绑定管理器',
      intro: '给不同 UI 主题保存各自的壁纸。切换主题时，从已绑定的原生图库图片中自动选择背景。',
      features: [
        { title: '主题壁纸绑定', items: [
          '每个 UI 主题可以绑定一张或多张背景图片；切换到对应主题时，从已绑定图片中随机选择。',
          '不需要为每位角色重复设置壁纸，图片来自酒馆原生背景图库。'
        ]},
        { title: '原生图库选图', items: [
          '通过「看图多选」在原生图库勾选图片，支持跨文件夹继续挑选、批量追加与解绑。',
          '管理面板提供主题搜索、重复图片过滤；选图时不会立即应用壁纸。'
        ]},
        { title: '配置保存与联动', items: [
          '绑定信息保存到全局变量；脚本暂停或版本更新不会主动清空记录。',
          '配套侠切换 UI 主题后，本脚本可让背景跟随对应主题变化。'
        ]}
      ],
      steps: [
        '在 TLE →「可选功能包」找到此脚本，点击「安装并启用」；已安装时只需启用。首次安装后刷新酒馆。',
        '进入酒馆原生「背景」面板，点击顶部工具栏「🎨 主题壁纸绑定管理器」。',
        '选择需要绑定壁纸的 UI 主题，也可使用搜索查找主题，然后点击「看图多选」。',
        '在原生图库中勾选图片；可以更换文件夹继续选，勾选不代表立即更换当前背景。',
        '点击底部「返回并追加」，回到管理面板后再点击「💾 保存设置」。',
        '以后手动切换该 UI 主题，或让配套侠切换主题，已绑定的壁纸就会跟随。'
      ],
      notes: [
        '需先在酒馆原生背景图库里准备可用图片；聊天独立背景锁定可能覆盖全局背景。',
        '停用或卸载脚本不会主动删除原生图片和绑定信息；需要清除绑定请在原脚本中操作。',
        'TLE 只管理此独立脚本的安装与启停；网络下载先经过来源、文件大小与 SHA-256 校验。'
      ]
    },
    override: {
      name: '🔤 Freesia 覆盖侠',
      summary: '气泡居中／自定义字体／行高与字间距／滚动条宽度与 Gutter／头像定位',
      version: 'v1.88.26',
      author: '小松鼠 & ChatGPT（小松7）',
      entry: '酒馆底栏 → 扩展菜单（魔法棒）→ Freesia 覆盖侠',
      intro: '独立的主题调校工具：可以边看聊天边调整布局和字体。不想修改主题 CSS，也能仅开启实时使用。',
      features: [
        { title: '气泡居中与留白测算', items: [
          '通过滑块调整聊天消息正文的左右留白，观察气泡/正文的居中效果，并按需选择测算范围。',
          '开启测算时，最多为当前可见的 3 条消息显示边界辅助线；退出测算后不持续绘制辅助线。'
        ]},
        { title: '自定义字体与字体库', items: [
          '可切换现有字体预设、添加在线字体方案，也可上传 WOFF2、WOFF、TTF、OTF 字体本体。',
          '支持字体预览、实时使用、方案管理与删除。本地上传字体保存到当前设备的 IndexedDB。'
        ]},
        { title: '正文排版与字体比例', items: [
          '分别调节正文行高、文字字间距、段落首行缩进（跟随主题或 2em），支持实时预览与常驻使用。',
          '字体比例直接联动酒馆「用户设置」里的原生数值，在 iPhone TT 已可调节；字体比例不写入主题 CSS。'
        ]},
        { title: '滚动条与头像定位', items: [
          '调整聊天与全局滚动条宽度及 scrollbar-gutter 留位方式；聊天宽度、聊天 Gutter 和全局 Gutter 适配 PC 与 Android，全局宽度仅适配 PC，避免移动端其他面板被挤压。',
          '分别调节 Char 与 User 头像的位置，便于适配不同主题排版。'
        ]},
        { title: '实时效果与 CSS 写入', items: [
          '点击「实时预览」可暂时查看效果，按钮会变为「取消预览」；点击「实时使用」后可常驻，按钮会变为「取消使用」。',
          '字体、排版、留白、滚动条、头像可分别管理实时效果；不写入 CSS 也能使用。',
          '需要固化到主题时，再单独使用 CSS 写入及撤销功能；最小化面板后仍可观察聊天布局。'
        ]}
      ],
      steps: [
        '在 TLE →「可选功能包」中安装并启用覆盖侠；首次安装后刷新酒馆。',
        '打开酒馆底栏扩展菜单（魔法棒），点击「Freesia 覆盖侠」。',
        '在对应区域调整气泡留白、字体、行高、字间距、滚动条宽度或头像位置。',
        '先点「实时预览」观察效果；要退出预览，点同一个按钮上的「取消预览」。',
        '要让效果持续生效，点「实时使用」；不再需要时点「取消使用」。',
        '如果是主题作者，再按需要使用独立的「写入主题 CSS」及撤销操作；字体比例始终通过酒馆原生设置同步。'
      ],
      notes: [
        '覆盖侠是独立脚本，TLE 不提供它的调校界面；入口始终位于底栏扩展菜单。',
        '本地字体只在当前浏览器或 TT 的本地库中保存，PC、Android 和 iPhone 不会自动互相同步。',
        '停用/卸载不会主动清空已写入的主题 CSS 或已导入的字体文件。',
        '部分字形数据异常的字体可能被浏览器拒绝解析；全局滚动条宽度仅作用于 PC，避免移动端内部面板被挤压；Android 的覆盖式滚动条不一定产生可见的 Gutter 留白。'
      ]
    },
    mobileEdit: {
      name: '📱 Freesia 移动端编辑优化',
      summary: '先浏览后输入／悬浮编辑栏／准星定位／编辑框限高／正文与思维链适配',
      version: 'v1.3.4',
      author: '小松鼠 & Gemini 4',
      entry: '酒馆「扩展程序」面板 → Freesia 移动端编辑优化',
      intro: '专为手机和触屏平板优化的酒馆原生消息与思维链编辑增强工具；不搬运 DOM，完整继承当前主题样式，PC 桌面端自动休眠。',
      features: [
        { title: '先浏览后输入', items: [
          '点击消息或思维链的小铅笔后拦截原生自动聚焦，不立即弹出输入法，并自动对齐消息头部到第 1 行；轻点编辑框文字后再唤起键盘。'
        ]},
        { title: '顶层悬浮编辑栏与准星定位', items: [
          '聚焦打字时将原版编辑按钮单行固定在输入法正上方，零 DOM 搬运并保留主题原有按钮外观。',
          '可在取消按钮左侧插入「定位编辑框」准星按钮，翻看前文后一键秒回当前编辑框且不收起输入法。'
        ]},
        { title: '编辑框限高与防遮挡', items: [
          '分别限制浏览态（默认 55 dvh）与聚焦/输入法态（默认 35 dvh）最大高度，并自动贴合键盘上方可用视口空间，避免编辑框或底栏输入框被遮挡。'
        ]},
        { title: '正文与思维链全覆盖', items: [
          '同时适配正文消息（.edit_textarea）与思维链（.reasoning_edit_textarea）编辑区及其操作按钮。'
        ]},
        { title: '悬浮栏外观与实时预览', items: [
          '在扩展设置面板内可分别开关并自定义悬浮栏底色、边框、圆角、阴影及各自透明度，并提供实时预览条。'
        ]}
      ],
      steps: [
        '在 TLE →「可选功能包」找到此脚本，点击「安装并启用」；已安装时只需启用。首次安装后刷新酒馆。',
        '打开酒馆「扩展程序」面板（方块图标），找到并展开「Freesia 移动端编辑优化」。',
        '按需调整「先浏览后输入」、编辑框浏览态/输入法态最大高度，以及准星定位按钮开关。',
        '在「悬浮按钮组外观」中调节底色、边框、圆角、阴影与透明度，并观察实时预览条效果。',
        '在手机或触屏设备中点击消息或思维链小铅笔，即可先浏览再点击编辑，并用准星按钮随时快速定位。'
      ],
      notes: [
        '本脚本入口仅位于酒馆「扩展程序」面板内，不在底栏扩展菜单（魔法棒）中。',
        '仅在手机或触屏设备（支持软键盘/触控环境）生效；PC 桌面端处于待机状态，不影响桌面编辑行为。',
        '设置保存在当前设备 localStorage 与酒馆扩展设置中；停用或卸载不会主动清除已保存配置。',
        'TLE 只管理此独立脚本的安装与启停；网络下载先经过来源、文件大小与 SHA-256 校验。'
      ]
    }
  });

  const groupingSection = makeNode(hostDocument, 'section', 'tle-section');
  groupingSection.dataset.tleEngineSection = 'grouping';
  groupingSection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '列表分组'));
  const groupingSettings = new Map([
    ['regex-grouping-enabled', { id: 'regex.grouping', name: '正则分组', help: '原生正则列表分组、搜索和批量管理；默认关闭。启用前请先停用原正则管理脚本。' }],
    ['preset-grouping-enabled', { id: 'preset.grouping', name: '预设分组', help: '自动识别提示词分组并折叠，不修改提示词数据；默认关闭。启用前请先停用其他会操作原生预设列表的分组、折叠或隐藏脚本，包括预设绑定脚本内置的同类功能；同时运行可能导致分组条目无法展开或隐藏。' }],
    ['world-info-layout-enabled', { id: 'world-info.layout', name: '世界书布局', help: '移动端 Select2 搜索恢复、全局世界书分离标签、PC 单行 / 移动端两行左展操作条与双折叠抽屉；默认关闭。如已启用柏宝箱等扩展的世界书布局优化，请保持关闭以免冲突。' }],
  ]);
  for (const [key, item] of groupingSettings) {
    if (key === 'world-info-layout-enabled') continue;
    item.setting = makeSetting(key, item.name, '10px 0 0');
    groupingSection.append(item.setting.label, makeNode(hostDocument, 'p', 'tle-muted', item.help));
  }
  const worldInfoLayoutItem = groupingSettings.get('world-info-layout-enabled');
  worldInfoLayoutItem.setting = makeSetting('world-info-layout-enabled', worldInfoLayoutItem.name, '10px 0 0');
  layoutSection.append(worldInfoLayoutItem.setting.label, makeNode(hostDocument, 'p', 'tle-muted', worldInfoLayoutItem.help));

  const presetSection = makeNode(hostDocument, 'section', 'tle-section');
  presetSection.dataset.tleEngineSection = 'preset-scheme';
  presetSection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '预设方案与配套'));
  const presetReasoningSetting = makeSetting('preset-reasoning-enabled', '预设推理配套', '10px 0 0');
  const presetReasoningHint = makeNode(hostDocument, 'p', 'tle-muted',
    '默认开启。为对话补全预设绑定推理格式，切换预设时自动应用，支持直接新建原生推理格式。关闭后停止自动应用并移除入口，保留已有格式及绑定。');
  const presetActions = makeNode(hostDocument, 'div', 'tle-action-group');
  const openPresetSchemeButton = makeNode(hostDocument, 'button', 'menu_button tle-action', '打开预设方案管理');
  openPresetSchemeButton.type = 'button';
  openPresetSchemeButton.dataset.tleOpenPresetSchemeManager = 'true';
  openPresetSchemeButton.addEventListener('click', () => {
    const entry = hostDocument.querySelector('[data-tle-preset-scheme-entry]');
    if (!entry) {
      status.textContent = presetReasoningSetting.input.checked
        ? '预设方案入口尚未就绪，请确认原生预设面板已加载。'
        : '请先开启「预设推理配套」，才能打开预设方案管理。';
      return;
    }
    entry.click();
  });
  presetActions.appendChild(openPresetSchemeButton);
  presetSection.append(presetReasoningSetting.label, presetReasoningHint, presetActions);

  const optionalSection = makeNode(hostDocument, 'section', 'tle-section');
  optionalSection.dataset.tleEngineSection = 'optional';
  const optionalHeading = makeNode(hostDocument, 'div', 'standoutHeader', '可选功能包');
  const optionalHint = makeNode(hostDocument, 'p', 'tle-muted',
    '按需下载独立脚本，安装到酒馆助手的全局脚本库。未安装的功能不会执行；安装后仍可在酒馆助手中独立管理。各脚本相互独立；卸载不会主动清除脚本保存的壁纸绑定、字体、主题或编辑器设置。');
  optionalHint.style.marginTop = '10px';
  optionalSection.append(optionalHeading, optionalHint);
  const optionalList = makeNode(hostDocument, 'div', 'tle-optional-package-list');
  const optionalCards = new Map();
  const optionalDefinitions = [
    { key: 'theme-wallpaper', kind: 'wallpaper', details: OPTIONAL_DISPLAY.wallpaper },
    { key: 'freesia-override', kind: 'override', details: OPTIONAL_DISPLAY.override },
    { key: 'freesia-mobile-edit', kind: 'mobileEdit', details: OPTIONAL_DISPLAY.mobileEdit },
  ];
  for (const definition of optionalDefinitions) {
    const details = definition.details;
    const card = makeNode(hostDocument, 'article', 'tle-optional-card');
    card.dataset.tleOptionalCard = definition.key;
    card.dataset.tleOptionalKind = definition.kind;
    if (definition.kind === 'override') card.dataset.tleOptionalOverride = '';
    const cardHeader = makeNode(hostDocument, 'header', 'tle-optional-card-header');
    const copy = makeNode(hostDocument, 'div', 'tle-optional-heading-copy');
    const titleLine = makeNode(hostDocument, 'div', 'tle-optional-title-line');
    titleLine.appendChild(makeNode(hostDocument, 'strong', '', details.name));
    copy.append(titleLine, makeNode(hostDocument, 'small', 'tle-optional-summary', details.summary));
    const detailsButton = makeNode(hostDocument, 'button', 'menu_button tle-optional-more');
    detailsButton.type = 'button';
    detailsButton.dataset.tleOptionalKey = definition.key;
    detailsButton.dataset.tleOptionalKind = definition.kind;
    detailsButton.dataset.tleOptionalAction = 'details';
    detailsButton.setAttribute('aria-label', '更多：查看' + details.name + '完整介绍和使用方式');
    detailsButton.title = '更多 · 功能与使用说明';
    detailsButton.appendChild(makeNode(hostDocument, 'i', 'fa-solid fa-ellipsis'));
    detailsButton.querySelector('i')?.setAttribute('aria-hidden', 'true');
    cardHeader.append(copy, detailsButton);
    const meta = makeNode(hostDocument, 'div', 'tle-optional-meta');
    meta.append(
      makeNode(hostDocument, 'small', 'tle-optional-version', '版本：' + details.version + ' · 作者：' + details.author),
      makeNode(hostDocument, 'small', 'tle-optional-entry', '入口：' + details.entry),
    );
    const statusNode = makeNode(hostDocument, 'p', 'tle-optional-status', '正在检查酒馆助手脚本库…');
    statusNode.dataset.tleOptionalStatus = '';
    statusNode.setAttribute('aria-live', 'polite');
    const actionGroup = makeNode(hostDocument, 'div', 'tle-optional-actions');
    const actionButtons = new Map();
    for (const [action, labelText] of [
      ['install', '安装并启用'],
      ['enable', '启用'],
      ['disable', '停用'],
      ['remove', '卸载脚本'],
      ['refresh', '刷新状态'],
    ]) {
      const button = makeNode(hostDocument, 'button', 'menu_button', labelText);
      button.type = 'button';
      button.dataset.tleOptionalKey = definition.key;
      button.dataset.tleOptionalKind = definition.kind;
      button.dataset.tleOptionalAction = action;
      button.hidden = action !== 'install' && action !== 'refresh';
      actionGroup.appendChild(button);
      actionButtons.set(action, button);
    }
    card.append(cardHeader, meta, statusNode, actionGroup);
    optionalList.appendChild(card);
    optionalCards.set(definition.key, { card, statusNode, actionButtons, detailsButton });
  }
  optionalSection.appendChild(optionalList);

  const OPTIONAL_KEY_TO_KIND = {
    'theme-wallpaper': 'wallpaper',
    'freesia-override': 'override',
    'freesia-mobile-edit': 'mobileEdit',
  };
  function openOptionalDetails(key, trigger) {
    const details = OPTIONAL_DISPLAY[OPTIONAL_KEY_TO_KIND[key]];
    if (!details) return false;
    if (!quickUIView) {
      status.textContent = '功能说明弹窗暂不可用：Quick UI 服务尚未连接。';
      return false;
    }
    const popup = quickUIView.makePanel(details.name + ' · 功能与使用说明', trigger, 'optional-details');
    const body = quickUIView.node('div', 'tle-optional-detail-content');
    body.append(
      quickUIView.node('p', '', details.intro),
      quickUIView.node('p', 'tle-muted', '版本：' + details.version + ' · 作者：' + details.author),
      quickUIView.node('p', 'tle-muted', '入口：' + details.entry),
      quickUIView.node('strong', 'tle-optional-detail-title', '主要功能'),
    );
    const addSection = (heading, values, numbered = false) => {
      const group = quickUIView.node('section', 'tle-optional-detail-section');
      group.appendChild(quickUIView.node('strong', '', heading));
      const list = quickUIView.node(numbered ? 'ol' : 'ul');
      for (const value of values) list.appendChild(quickUIView.node('li', '', value));
      group.appendChild(list);
      body.appendChild(group);
    };
    for (const feature of details.features) addSection(feature.title, feature.items);
    addSection('使用方法', details.steps, true);
    addSection('注意事项', details.notes);
    popup.body.appendChild(body);
    return true;
  }

  const compatibilitySection = makeNode(hostDocument, 'section', 'tle-section');
  compatibilitySection.dataset.tleEngineSection = 'compatibility';
  compatibilitySection.appendChild(makeNode(hostDocument, 'div', 'standoutHeader', '兼容性修复'));
  const compatibilityHint = makeNode(hostDocument, 'p', 'tle-muted',
    '仅在遇到主题修改 TLE / 酒馆原生层级、面板透明或侧边栏文字看不清时启用。除「修复 TLE 面板透明背景」默认开启外，其余修复默认关闭，正常主题不会受到这些额外规则影响。');
  compatibilityHint.dataset.tleCompatHint = '';
  compatibilityHint.style.marginTop = '10px';
  const compatibilityInputs = new Map();
  const compatibilityTextInputs = new Map();
  compatibilitySection.appendChild(compatibilityHint);

  function makeCompatibilityCheckbox(key, labelText, helpText, marginTop = '12px') {
    const label = makeNode(hostDocument, 'label', 'tle-row');
    label.style.justifyContent = 'flex-start';
    label.style.gap = '10px';
    label.style.marginTop = marginTop;
    const input = hostDocument.createElement('input');
    input.type = 'checkbox';
    input.dataset.tleCompatSetting = key;
    label.append(input, makeNode(hostDocument, 'span', '', labelText));
    compatibilitySection.append(label, makeNode(hostDocument, 'p', 'tle-muted', helpText));
    compatibilityInputs.set(key, input);
    return input;
  }

  makeCompatibilityCheckbox(
    'layerRepair', '恢复酒馆 / TLE 标准层级',
    '强制恢复：#left-nav-panel / .fillRight = 3000；#top-bar / #top-settings-holder = 3005；TLE 引擎面板 = 3006；普通 .drawer-content.openDrawer / .popup = auto；补全管理器 = 3010。',
    '10px',
  );
  makeCompatibilityCheckbox(
    'navigationRepair', '修复侧边导航按钮宽度与图标可见性',
    '默认关闭，仅用于图标被主题隐藏、拉宽或点击区域错位的情况。正常主题不要开启：此修复会强制调整按钮与图标尺寸，可能造成图文错位。关闭后不干预主题原有透明度。',
  );

  const opacityField = makeNode(hostDocument, 'div', 'tle-info-width-setting');
  opacityField.dataset.tleCompatNavOpacity = '';
  opacityField.hidden = true;
  const opacityLabel = makeNode(hostDocument, 'label', '', '恢复导航图标透明度');
  opacityLabel.htmlFor = 'tle-nav-icon-opacity';
  const opacityOutput = makeNode(hostDocument, 'output', '', '70%');
  opacityOutput.dataset.tleNavIconOpacityValue = '';
  const opacityInput = hostDocument.createElement('input');
  opacityInput.id = 'tle-nav-icon-opacity';
  opacityInput.type = 'range';
  opacityInput.min = '0.4';
  opacityInput.max = '1';
  opacityInput.step = '0.05';
  opacityInput.value = '0.7';
  opacityInput.dataset.tleCompatSetting = 'navIconOpacity';
  opacityInput.setAttribute('aria-label', '导航图标兼容修复透明度');
  opacityField.append(
    opacityLabel,
    opacityOutput,
    opacityInput,
    makeNode(hostDocument, 'small', 'tle-muted',
      '仅在本项兼容修复开启后生效。默认 70%，可调 40%–100%，实时预览；不会改变主题贴图。'),
  );
  compatibilitySection.appendChild(opacityField);
  compatibilityInputs.set('navIconOpacity', opacityInput);

  makeCompatibilityCheckbox(
    'structureRepair', '修复聊天区 / 底栏绝对定位冲突',
    '仅在主题将 #chat 或 #form_sheld 设为 absolute / fixed，导致聊天区脱离 Flex 布局或底栏跑位时启用。恢复两个核心容器的正常布局流；不扫描主题 CSS，不修改消息内部定位、背景、毛玻璃、Mask 或渐隐效果。默认关闭，不写入长期设置；切换 UI 主题时自动关闭。',
  );
  makeCompatibilityCheckbox(
    'panelBackground', '修复 TLE 面板透明背景',
    '默认开启，只处理 TLE 自己的侧边导航和引擎面板（默认使用主题自身的 SmartThemeBlurTintColor 实色）。可随时关闭以恢复主题原有配色。',
  );

  const backgroundModeField = makeNode(hostDocument, 'div', 'tle-info-width-setting');
  backgroundModeField.style.marginTop = '10px';
  const backgroundModeLabel = makeNode(hostDocument, 'label', '', '背景颜色来源');
  backgroundModeLabel.htmlFor = 'tle-compat-panel-bg-mode';
  const backgroundMode = hostDocument.createElement('select');
  backgroundMode.id = 'tle-compat-panel-bg-mode';
  backgroundMode.classList.add('tle-section-select');
  backgroundMode.dataset.tleCompatSetting = 'panelBackgroundMode';
  for (const [value, labelText] of [
    ['smart', 'SmartThemeBlurTintColor（实色）'],
    ['custom', '自定义颜色'],
  ]) {
    const option = hostDocument.createElement('option');
    option.value = value;
    option.textContent = labelText;
    backgroundMode.appendChild(option);
  }
  backgroundModeField.append(backgroundModeLabel, backgroundMode);
  compatibilitySection.appendChild(backgroundModeField);
  compatibilityInputs.set('panelBackgroundMode', backgroundMode);

  const customColorRow = makeNode(hostDocument, 'div', '');
  customColorRow.dataset.tleCompatCustomColor = '';
  customColorRow.hidden = true;
  customColorRow.style.marginTop = '10px';
  const backgroundColorLabel = makeNode(hostDocument, 'label', '', '自定义面板颜色');
  backgroundColorLabel.htmlFor = 'tle-compat-panel-bg-color';
  const backgroundColorControls = makeNode(hostDocument, 'div', '');
  backgroundColorControls.style.display = 'flex';
  backgroundColorControls.style.alignItems = 'center';
  backgroundColorControls.style.gap = '8px';
  backgroundColorControls.style.marginTop = '6px';
  const backgroundColorInput = hostDocument.createElement('input');
  backgroundColorInput.id = 'tle-compat-panel-bg-color';
  backgroundColorInput.type = 'color';
  backgroundColorInput.dataset.tleCompatSetting = 'panelBackgroundColor';
  backgroundColorInput.value = '#282027';
  backgroundColorInput.setAttribute('aria-label', '自定义面板颜色');
  const backgroundColorHex = hostDocument.createElement('input');
  backgroundColorHex.type = 'text';
  backgroundColorHex.className = 'text_pole';
  backgroundColorHex.dataset.tleCompatSetting = 'panelBackgroundColor';
  backgroundColorHex.value = '#282027';
  backgroundColorHex.maxLength = 7;
  backgroundColorHex.inputMode = 'text';
  backgroundColorHex.spellcheck = false;
  backgroundColorHex.setAttribute('aria-label', '自定义面板颜色 HEX');
  backgroundColorControls.append(backgroundColorInput, backgroundColorHex);
  customColorRow.append(
    backgroundColorLabel,
    backgroundColorControls,
    makeNode(hostDocument, 'small', 'tle-muted',
      '支持 #RRGGBB。颜色只在“修复 TLE 面板透明背景”开启且来源选择“自定义颜色”时生效。'),
  );
  compatibilitySection.appendChild(customColorRow);
  const backgroundColor = { input: backgroundColorInput, textInput: backgroundColorHex };
  compatibilityInputs.set('panelBackgroundColor', backgroundColorInput);
  compatibilityTextInputs.set('panelBackgroundColor', backgroundColorHex);

  makeCompatibilityCheckbox(
    'navTextEnabled', '自定义侧边栏文字颜色',
    '仅覆盖侧边栏问候语、导航名称、信息站和引擎入口文字，以及 TLE 自己的栏内按钮。不会修改原生导航图标、聊天正文或其他面板。关闭即恢复主题颜色。',
  );

  const navTextFields = makeNode(hostDocument, 'div', '');
  navTextFields.dataset.tleCompatNavTextFields = '';
  navTextFields.hidden = true;
  const navTextColorLabel = makeNode(hostDocument, 'label', '', '文字颜色');
  navTextColorLabel.htmlFor = 'tle-compat-nav-text-color';
  const navTextColorControls = makeNode(hostDocument, 'div', '');
  navTextColorControls.style.display = 'flex';
  navTextColorControls.style.alignItems = 'center';
  navTextColorControls.style.gap = '8px';
  navTextColorControls.style.marginTop = '6px';
  const navTextColorInput = hostDocument.createElement('input');
  navTextColorInput.id = 'tle-compat-nav-text-color';
  navTextColorInput.type = 'color';
  navTextColorInput.dataset.tleCompatSetting = 'navTextColor';
  navTextColorInput.value = '#ffffff';
  navTextColorInput.setAttribute('aria-label', '侧边栏文字颜色');
  const navTextColorHex = hostDocument.createElement('input');
  navTextColorHex.type = 'text';
  navTextColorHex.className = 'text_pole';
  navTextColorHex.dataset.tleCompatSetting = 'navTextColor';
  navTextColorHex.maxLength = 7;
  navTextColorHex.value = '#ffffff';
  navTextColorHex.spellcheck = false;
  navTextColorHex.setAttribute('aria-label', '侧边栏文字颜色 HEX');
  navTextColorControls.append(navTextColorInput, navTextColorHex);
  navTextFields.append(
    navTextColorLabel,
    navTextColorControls,
    makeNode(hostDocument, 'small', 'tle-muted',
      '支持 #RRGGBB，实时生效。深色背景可先尝试 #FFFFFF；设置跨刷新保留。'),
  );
  compatibilitySection.appendChild(navTextFields);
  const navTextColor = { input: navTextColorInput, textInput: navTextColorHex };
  compatibilityInputs.set('navTextColor', navTextColorInput);
  compatibilityTextInputs.set('navTextColor', navTextColorHex);

  const engineStateSection = makeNode(hostDocument, 'section', 'tle-section');
  const engineStateHeading = makeNode(hostDocument, 'div', 'standoutHeader', '引擎状态');
  const coreSafetyStatus = makeNode(hostDocument, 'p', 'tle-muted', 'Core 功能包正常运行。');
  coreSafetyStatus.dataset.tleStatus = '';
  const coreSafetyHint = makeNode(hostDocument, 'p', 'tle-muted',
    'Core 功能包可独立暂停或恢复；紧急恢复只卸载当前页面 Core，不修改 Loader 或 Bootstrap。');
  const coreSafetyActions = makeNode(hostDocument, 'div', 'tle-action-group');
  const coreSafetyButtons = new Map();
  for (const [action, label] of [
    ['pause-core', '暂停全部功能包'],
    ['resume-core', '恢复全部功能包'],
    ['emergency-restore', '紧急恢复原生界面'],
  ]) {
    const button = makeNode(hostDocument, 'button', 'menu_button tle-action', label);
    button.type = 'button';
    button.dataset.tleDiagnosticsAction = action;
    coreSafetyActions.appendChild(button);
    coreSafetyButtons.set(action, button);
  }
  engineStateSection.append(engineStateHeading, coreSafetyStatus, coreSafetyHint, coreSafetyActions);

  const diagnosticsSection = makeNode(hostDocument, 'section', 'tle-section');
  const diagnosticsHeading = makeNode(hostDocument, 'b', '', '引擎体检仪');
  const diagnosticsDrawer = makeInlineDrawer(hostDocument, '', diagnosticsHeading, false);
  diagnosticsDrawer.drawer.dataset.tleEngineSection = 'diagnostics';
  const diagnosticsHint = makeNode(hostDocument, 'p', 'tle-muted',
    '正常模式不显示悬浮按钮，也不监听页面运行错误。仅在诊断模式开启期间记录最近 30 条错误；关闭后立即停止监听并移除悬浮按钮。');
  const diagnosticsGroups = makeNode(hostDocument, 'div', '');
  const diagnosticModeLabel = makeNode(hostDocument, 'label', 'tle-row');
  const diagnosticModeInput = hostDocument.createElement('input');
  diagnosticModeInput.type = 'checkbox';
  diagnosticModeInput.dataset.tleDiagnosticEnabled = '';
  diagnosticModeLabel.append(diagnosticModeInput, makeNode(hostDocument, 'span', '', '诊断模式（开启后显示悬浮诊断按钮）'));
  const diagnosticsStatus = makeNode(hostDocument, 'small', 'tle-muted');
  diagnosticsStatus.dataset.tleDiagnosticsStatus = '';
  const diagnosticReportHint = makeNode(hostDocument, 'p', 'tle-muted',
    '悬浮按钮单击即可采集并复制完整报告。报告包含设备/宿主/视口、TLE 模块、斜杠命令接口、布局层级与近期错误；不会收集聊天正文、提示词、角色设定、表单内容或密钥。');
  const performanceActions = makeNode(hostDocument, 'div', 'tle-action-group');
  const diagnosticActionButtons = new Map();
  for (const [action, label] of [
    ['start-performance-sample', '开始性能采样'],
    ['stop-performance-sample', '停止并导出性能报告'],
  ]) {
    const button = makeNode(hostDocument, 'button', 'menu_button tle-action', label);
    button.type = 'button';
    button.dataset.tleDiagnosticsAction = action;
    performanceActions.appendChild(button);
    diagnosticActionButtons.set(action, button);
  }
  const diagnosticsPerformanceHint = makeNode(hostDocument, 'p', 'tle-muted',
    '性能采样默认关闭；开启后统计全部已交付长帧的脚本来源、函数、执行入口和布局耗时，以及 TLE 已埋点同步工作。浏览器未提供归因时保留未知；不读取聊天内容。');
  const diagnosticsActions = makeNode(hostDocument, 'div', 'tle-action-group');
  for (const [action, label] of [
    ['copy-diagnostic', '复制诊断报告'],
    ['open-debugger', '打开调试台'],
    ['clear-diagnostic-errors', '清空错误记录'],
  ]) {
    const button = makeNode(hostDocument, 'button', 'menu_button tle-action', label);
    button.type = 'button';
    button.dataset.tleDiagnosticsAction = action;
    diagnosticsActions.appendChild(button);
    diagnosticActionButtons.set(action, button);
  }
  const diagnosticsRetentionHint = makeNode(hostDocument, 'p', 'tle-muted',
    '错误记录仅保存在当前页面内存中，最多保留最近 30 条。');
  const diagnosticErrorSummary = makeNode(hostDocument, 'b', '', '错误记录（0）');
  const diagnosticErrorDrawer = makeInlineDrawer(hostDocument, 'tle-diagnostics-error-details', diagnosticErrorSummary, false);
  const diagnosticErrorList = makeNode(hostDocument, 'ol', 'tle-diagnostics-errors');
  diagnosticErrorList.dataset.tleDiagnosticsErrors = '';
  diagnosticErrorDrawer.content.appendChild(diagnosticErrorList);

  const diagnosticReportOutputSummary = makeNode(hostDocument, 'b', '', '报告输出');
  const diagnosticReportOutputDrawer = makeInlineDrawer(hostDocument, 'tle-diagnostics-report-output', diagnosticReportOutputSummary, false);
  const diagnosticOutput = hostDocument.createElement('textarea');
  diagnosticOutput.readOnly = true;
  diagnosticOutput.rows = 8;
  diagnosticOutput.spellcheck = false;
  diagnosticOutput.className = 'text_pole textarea_compact tle-diagnostics-output';
  diagnosticOutput.dataset.tleDiagnosticsOutput = '';
  diagnosticOutput.placeholder = '诊断报告或性能报告会在此处提供；如果浏览器不允许自动复制，可在这里手动选择复制。';
  diagnosticReportOutputDrawer.content.appendChild(diagnosticOutput);

  const hostEnvironmentHeading = makeNode(hostDocument, 'div', 'standoutHeader', '宿主环境');
  const iframeHostRow = makeNode(hostDocument, 'div', 'tle-row');
  iframeHostRow.append(makeNode(hostDocument, 'span', '', 'iframe 宿主访问'));
  const iframeHostStatus = makeNode(hostDocument, 'span', '', hostWindow ? '已连接' : '未连接');
  iframeHostStatus.dataset.tleHostWindowStatus = '';
  iframeHostRow.appendChild(iframeHostStatus);
  const mainDocumentRow = makeNode(hostDocument, 'div', 'tle-row');
  mainDocumentRow.append(makeNode(hostDocument, 'span', '', '主页面 document'));
  const mainDocumentStatus = makeNode(hostDocument, 'span', '', hostDocument?.documentElement ? '已连接' : '未连接');
  mainDocumentStatus.dataset.tleHostDocumentStatus = '';
  mainDocumentRow.appendChild(mainDocumentStatus);

  diagnosticsGroups.append(
    diagnosticModeLabel,
    diagnosticsStatus,
    diagnosticReportHint,
    performanceActions,
    diagnosticsPerformanceHint,
    diagnosticsActions,
    diagnosticsRetentionHint,
    diagnosticErrorDrawer.drawer,
    diagnosticReportOutputDrawer.drawer,
    hostEnvironmentHeading,
    iframeHostRow,
    mainDocumentRow,
  );
  diagnosticsDrawer.content.append(diagnosticsHint, diagnosticsGroups);
  diagnosticsSection.appendChild(diagnosticsDrawer.drawer);

  const moduleHealthSummary = makeNode(hostDocument, 'small', 'tle-module-health-summary', '等待读取');
  moduleHealthSummary.dataset.tleModuleHealthSummary = '';
  const moduleTitle = makeNode(hostDocument, 'b', '', '模块内部版本');
  const moduleHealthDrawer = makeInlineDrawer(hostDocument, 'tle-module-details', [moduleTitle, moduleHealthSummary], false);
  moduleHealthDrawer.drawer.dataset.tleEngineSection = 'module-versions';
  const moduleHealth = makeNode(hostDocument, 'div', 'tle-module-health');
  moduleHealth.dataset.tleModuleHealth = '';
  const moduleHeader = makeNode(hostDocument, 'div', 'tle-module-health-header');
  moduleHeader.dataset.tleModuleHealthHeader = '';
  moduleHeader.append(
    makeNode(hostDocument, 'span', '', '名称'),
    makeNode(hostDocument, 'span', '', '版本号'),
    makeNode(hostDocument, 'span', '', '状态'),
  );
  const modules = makeNode(hostDocument, 'div', 'tle-module-health-list');
  modules.dataset.tleModuleHealthItems = '';
  const moduleActions = makeNode(hostDocument, 'div', 'tle-action-group');
  const refreshButton = makeNode(hostDocument, 'button', 'menu_button', '刷新模块状态');
  refreshButton.type = 'button';
  refreshButton.dataset.tleEngineRefresh = '';
  const updateButton = makeNode(hostDocument, 'button', 'menu_button', '检查并修复功能包');
  updateButton.type = 'button';
  updateButton.dataset.tleEngineUpdate = '';
  moduleActions.append(refreshButton, updateButton);
  const moduleUpdated = makeNode(hostDocument, 'p', 'tle-muted',
    '显示当前更新通道的独立功能包及子模块内部版本；只读检查，不执行启停或设置操作。');
  moduleUpdated.dataset.tleModuleHealthUpdated = '';
  moduleHealthDrawer.content.append(moduleHeader, modules, moduleActions, moduleUpdated);
  moduleHealth.appendChild(moduleHealthDrawer.drawer);
  updateGrid.appendChild(moduleHealth);

  const status = makeNode(hostDocument, 'div', 'tle-muted tle-engine-status');
  status.dataset.tleEngineStatus = '';
  status.setAttribute('role', 'status');
  const footer = makeNode(hostDocument, 'footer', 'tle-muted tle-author-credit');
  footer.setAttribute('aria-label', 'TLE 作者署名');
  footer.appendChild(makeNode(hostDocument, 'small', '', '小松鼠 & ChatGPT（小松7） · Tavern Layout Engine'));
  function wrapSectionInDrawer(section, key, title, expanded = false) {
    const disclosure = makeInlineDrawer(
      hostDocument,
      'tle-engine-' + key + '-details',
      makeNode(hostDocument, 'b', '', title),
      expanded,
    );
    disclosure.drawer.dataset.tleEngineSection = key;
    for (const child of [...section.childNodes]) {
      if (child.nodeType === 1 && child.tagName === 'STRONG') continue;
      disclosure.content.appendChild(child);
    }
    section.replaceChildren(disclosure.drawer);
    return disclosure;
  }
  wrapSectionInDrawer(informationSection, 'information', '侧栏信息站设置', false);

  const ENGINE_TABS = [
    {
      id: 'navigation',
      label: '导航·信息',
      sections: [navigationInteractionSection, navigationSection, informationSection],
    },
    {
      id: 'layout',
      label: '布局·分组',
      sections: [homeSection, foldSection, groupingSection, layoutSection],
    },
    {
      id: 'chat',
      label: '聊天增强',
      sections: [chatShortcutSection, chatSection],
    },
    {
      id: 'extensions',
      label: '预设·扩展',
      sections: [presetSection, optionalSection],
    },
    {
      id: 'compat',
      label: '兼容修复',
      sections: [compatibilitySection],
    },
    {
      id: 'system',
      label: '更新·排查',
      sections: [updateSection, engineStateSection, diagnosticsSection],
    },
  ];
  const panelShell = makeNode(hostDocument, 'div', 'tle-engine-shell');
  const panelScroll = makeNode(hostDocument, 'div', 'tle-engine-scroll');
  panelScroll.dataset.tleEngineScroll = '';
  const tabBar = makeNode(hostDocument, 'div', 'tle-engine-tabs');
  tabBar.dataset.tleEngineTabs = 'true';
  tabBar.setAttribute('role', 'tablist');
  tabBar.setAttribute('aria-label', 'TLE 设置分区');
  const tabButtons = new Map();
  let systemTabDot = null;
  let activeTabId = 'navigation';

  function setActiveTab(nextTabId) {
    const target = ENGINE_TABS.find(item => item.id === nextTabId) || ENGINE_TABS[0];
    const changed = activeTabId !== target.id;
    activeTabId = target.id;
    const visibleSections = new Set(target.sections);
    for (const tab of ENGINE_TABS) {
      const selected = tab.id === target.id;
      const button = tabButtons.get(tab.id);
      if (button) {
        button.setAttribute('aria-pressed', String(selected));
        button.setAttribute('aria-selected', String(selected));
        button.tabIndex = selected ? 0 : -1;
      }
      for (const section of tab.sections) {
        section.hidden = !visibleSections.has(section);
      }
    }
    if (changed) panelScroll.scrollTop = 0;
  }

  for (const tab of ENGINE_TABS) {
    const button = makeNode(hostDocument, 'button', 'menu_button menu_button_icon tle-engine-tab', tab.label);
    button.type = 'button';
    button.dataset.tleEngineTab = tab.id;
    button.setAttribute('role', 'tab');
    if (tab.id === 'system') {
      systemTabDot = makeNode(hostDocument, 'span', 'tle-engine-tab-dot');
      systemTabDot.dataset.tleTabAlert = 'system';
      systemTabDot.hidden = true;
      systemTabDot.setAttribute('aria-hidden', 'true');
      button.appendChild(systemTabDot);
    }
    button.addEventListener('click', () => {
      setActiveTab(tab.id);
    });
    tabButtons.set(tab.id, button);
    tabBar.appendChild(button);
  }
  setActiveTab(activeTabId);

  panelScroll.append(
    navigationInteractionSection,
    navigationSection,
    informationSection,
    homeSection,
    foldSection,
    groupingSection,
    layoutSection,
    chatShortcutSection,
    chatSection,
    presetSection,
    optionalSection,
    compatibilitySection,
    updateSection,
    engineStateSection,
    diagnosticsSection,
    status,
    footer,
  );
  panelShell.append(header, tabBar, panelScroll);
  panel.append(panelShell);

  let destroyed = false;
  let busy = false;
  let presetReasoningBusy = false;
  let groupingBusy = false;
  let lease = null;
  const unmount = uiRoot.mountToBody(panel);
  const unregisterSurface = surfaces.register('engine-hub', panel);
  const unregisterRoute = router.register('engine-hub', () => isDrawerOpen() ? close() : open());
  const unregisterNavigation = navigation.register({
    id: 'engine-hub',
    label: 'Engine Hub',
    icon: 'tle-engine-mark',
    routeId: 'engine-hub',
    order: 5,
    placement: 'after-info',
  });

  function refreshUpdateManagement() {
    if (destroyed) return false;
    const updateState = options.updateManagement?.getStatus?.() || null;
    updateCoreVersion.textContent = updateState?.coreVersion ? 'v' + updateState.coreVersion : '未识别';
    updateSummary.textContent = updateState?.coreVersion
      ? 'v' + updateState.coreVersion + ' · ' + (updateState.channel === 'test' ? 'Test 通道' : 'Stable 通道')
      : '等待 Loader 连接';
    updateAlert.hidden = updateState?.updateAvailable !== true;
    if (systemTabDot) systemTabDot.hidden = updateState?.updateAvailable !== true;
    const channel = updateState?.channel;
    historyButton.hidden = !['test', 'stable'].includes(channel)
      || typeof options.updateManagement?.getUpdateHistory !== 'function';
    if (channel !== historyChannel) {
      historyChannel = channel;
      historyGeneration++;
      historyContent.hidden = true;
      historyContent.replaceChildren();
      historyButton.setAttribute('aria-expanded', 'false');
    }
    updateRemoteCoreVersion.textContent = updateState?.remoteCoreVersion
      ? 'v' + updateState.remoteCoreVersion
      : updateState?.checkedAt ? '暂无更新' : '尚未检查';
    updateLoaderVersion.textContent = updateState?.loaderLabel || '未连接';
    updateBootstrapVersion.textContent = updateState?.bootstrapLabel || '未连接';
    updateAutoInput.checked = updateState?.autoUpdateEnabled === true;
    updateAutoInput.disabled = !updateState?.autoUpdateSupported || updateState?.busy === true;
    updatePolicy.textContent = updateState?.policyText || '更新管理服务尚未连接。';
    updateStatus.textContent = updateState?.statusText || '没有可用的 Loader 状态。';
    const testLoader = hostWindow.__TLE_REMOTE_LOADER_TEST_V1__;
    stopTestButton.hidden = typeof testLoader?.stopRuntime !== 'function';
    stopTestButton.disabled = stopTestButton.hidden || updateState?.busy === true;
    const visibility = {
      'check-core': updateState?.canCheckCore === true,
      'install-core': updateState?.canInstallCore === true,
      'adopt-current': updateState?.canAdoptCurrent === true,
      rollback: updateState?.canRollback === true,
      'check-loader': updateState?.canCheckLoader === true,
      'install-loader': updateState?.canInstallLoader === true,
    };
    for (const [action, button] of updateActionButtons) {
      button.hidden = visibility[action] !== true;
      button.disabled = !updateState || updateState.busy === true;
    }
    updateActionButtons.get('check-core').textContent = updateState?.coreCheckLabel || '检查 Core 更新';
    updateActionButtons.get('install-core').textContent = updateState?.coreInstallLabel || '安装 Core 更新';
    updateActionButtons.get('check-loader').textContent = updateState?.loaderCheckLabel || '检查 Loader 更新';
    updateActionButtons.get('install-loader').textContent = updateState?.loaderInstallLabel || '更新 Loader';
    return true;
  }

  async function toggleUpdateHistory() {
    if (destroyed || historyButton.hidden) return;
    const generation = ++historyGeneration;
    if (!historyContent.hidden) {
      historyContent.hidden = true;
      historyButton.setAttribute('aria-expanded', 'false');
      return;
    }
    historyContent.hidden = false;
    historyButton.setAttribute('aria-expanded', 'true');
    historyContent.textContent = '正在读取更新说明…';
    const channel = historyChannel;
    try {
      const entries = await options.updateManagement.getUpdateHistory();
      if (destroyed || historyGeneration !== generation || historyChannel !== channel) return;
      historyContent.replaceChildren();
      if (!entries?.length) {
        historyContent.textContent = '暂无当前通道的更新说明。';
        return;
      }
      for (const [index, entry] of entries.entries()) {
        const date = entry.publishedAt ? String(entry.publishedAt).slice(0, 10) : '';
        const heading = makeNode(hostDocument, 'b', '', entry.title + ' v' + entry.version + (date ? ' · ' + date : ''));
        const disclosure = makeInlineDrawer(hostDocument, '', heading, index === 0);
        const list = makeNode(hostDocument, 'ul', '');
        for (const item of entry.items || []) list.appendChild(makeNode(hostDocument, 'li', '', item));
        if (list.childElementCount) disclosure.content.appendChild(list);
        else disclosure.content.appendChild(makeNode(hostDocument, 'p', '', '暂无本轮更新说明。'));
        historyContent.appendChild(disclosure.drawer);
      }
    } catch {
      if (!destroyed && historyGeneration === generation && historyChannel === channel) {
        historyContent.textContent = '暂时无法读取更新说明，请稍后重试。';
      }
    }
  }

  async function performUpdateAction(action) {
    if (destroyed) return false;
    const methods = {
      'check-core': 'checkCoreUpdate',
      'install-core': 'installCoreUpdate',
      'adopt-current': 'adoptCurrent',
      rollback: 'rollback',
      'check-loader': 'checkLoaderUpdate',
      'install-loader': 'installLoaderUpdate',
    };
    const method = methods[action];
    if (!method || typeof options.updateManagement?.[method] !== 'function') {
      updateStatus.textContent = '当前 Loader 不支持此操作。';
      return false;
    }
    for (const button of updateActionButtons.values()) button.disabled = true;
    updateStatus.textContent = '正在执行更新管理操作…';
    try {
      const result = await options.updateManagement[method]();
      if (destroyed) return false;
      refreshUpdateManagement();
      updateStatus.textContent = result?.message || (result?.ok ? '操作完成。' : '操作未完成。');
      status.textContent = updateStatus.textContent;
      return result?.ok === true;
    } catch (error) {
      if (!destroyed) {
        refreshUpdateManagement();
        updateStatus.textContent = '更新管理操作失败：' + (error?.message || error);
        status.textContent = updateStatus.textContent;
      }
      return false;
    } finally {
      if (!destroyed) refreshUpdateManagement();
    }
  }

  // A successful Test stop destroys Core and detaches this panel; the loader toast remains the visible completion signal.
  async function stopTestRuntime() {
    const testLoader = hostWindow.__TLE_REMOTE_LOADER_TEST_V1__;
    if (typeof testLoader?.stopRuntime !== 'function') {
      updateStatus.textContent = '当前 Test Loader 不支持停止并恢复布局；请先更新 Test Loader。';
      return false;
    }
    stopTestButton.disabled = true;
    updateStatus.textContent = '正在停止 Test Core 并恢复酒馆原始布局…';
    try {
      const result = await testLoader.stopRuntime();
      const message = result?.message || (result?.ok ? 'Test Core 已停止，酒馆原始布局已恢复。' : 'Test Core 停止失败。');
      updateStatus.textContent = message;
      status.textContent = message;
      return result?.ok === true;
    } catch (error) {
      const message = '停止 Test Core 失败：' + (error?.message || error);
      updateStatus.textContent = message;
      status.textContent = message;
      return false;
    } finally {
      if (!destroyed) refreshUpdateManagement();
    }
  }

  function renderModules() {
    const result = typeof options.getModuleStatus === 'function' ? options.getModuleStatus() : [];
    const list = Array.isArray(result) ? result : [];
    moduleHealthSummary.textContent = list.length ? list.length + ' 个功能包' : '未读取';
    modules.replaceChildren();
    moduleHeader.hidden = !list.length;
    if (!list.length) {
      modules.appendChild(makeNode(hostDocument, 'div', 'tle-muted', '当前尚未读取到功能包状态。'));
      return;
    }
    for (const item of list) {
      const row = makeNode(hostDocument, 'div', 'tle-module-health-row');
      row.dataset.tleModuleId = item.id || 'unknown';
      const name = makeNode(hostDocument, 'span', '', item.name || item.id || 'unknown');
      const version = makeNode(hostDocument, 'span', '', item.version || '—');
      const state = makeNode(hostDocument, 'span', '', item.status || (item.enabled === false ? 'inactive' : 'unknown'));
      row.append(name, version, state);
      modules.appendChild(row);
    }
  }

  function readLegacyBoolean(key, fallback) {
    try {
      const value = hostWindow.localStorage.getItem(key);
      return value === null ? fallback : value === 'true';
    } catch { return fallback; }
  }
  function writeLegacyBoolean(key, value) {
    try { hostWindow.localStorage.setItem(key, String(Boolean(value))); } catch {}
  }
  function refreshOptionalScriptUI() {
    const managerState = options.optionalScripts?.getStatus?.() || null;
    for (const [key, record] of optionalCards) {
      const packageState = managerState?.packages?.[key] || null;
      const mode = packageState?.mode || 'unavailable';
      record.card.dataset.optionalMode = mode;
      record.statusNode.textContent = packageState?.message ||
        (managerState ? '脚本状态尚未读取。' : '可选功能包管理服务尚未就绪。');
      for (const [action, button] of record.actionButtons) {
        const visible = action === 'refresh' || action === 'install' && mode === 'uninstalled' ||
          action === 'enable' && mode === 'disabled' ||
          action === 'disable' && mode === 'enabled' ||
          action === 'remove' && (mode === 'enabled' || mode === 'disabled');
        button.hidden = !visible;
        button.disabled = !managerState || managerState.busy || mode === 'unavailable' ||
          mode === 'error' || mode === 'collision';
      }
    }
  }

  async function refreshOptionalScripts() {
    if (destroyed) return false;
    refreshOptionalScriptUI();
    if (typeof options.optionalScripts?.refresh !== 'function') return false;
    try {
      await options.optionalScripts.refresh();
      refreshOptionalScriptUI();
      return true;
    } catch (error) {
      refreshOptionalScriptUI();
      status.textContent = '可选功能包状态刷新失败：' + (error?.message || error);
      return false;
    }
  }

  async function performOptionalScriptAction(key, action) {
    if (destroyed || typeof options.optionalScripts?.perform !== 'function') {
      status.textContent = '可选功能包管理服务尚未就绪。';
      return false;
    }
    refreshOptionalScriptUI();
    try {
      const result = await options.optionalScripts.perform(key, action);
      refreshOptionalScriptUI();
      status.textContent = result?.message || (result?.ok ? '可选功能包操作完成。' : '可选功能包操作未完成。');
      return result?.ok === true;
    } catch (error) {
      refreshOptionalScriptUI();
      status.textContent = '可选功能包操作失败：' + (error?.message || error);
      return false;
    }
  }

  function refreshPresetReasoningSetting() {
    const module = (options.getModuleStatus?.() || []).find(item => item.id === 'preset.companion');
    presetReasoningSetting.input.checked = module?.enabled ?? module?.enabledByDefault ?? true;
    presetReasoningSetting.input.disabled = presetReasoningBusy || !module ||
      typeof options.setPackageEnabled !== 'function' || ['starting', 'stopping'].includes(module.status) ||
      options.getCoreState?.()?.paused === true;
  }
  async function setPresetReasoningEnabled(enabled) {
    if (presetReasoningBusy || destroyed) return;
    presetReasoningBusy = true;
    presetReasoningSetting.input.disabled = true;
    try {
      const result = await options.setPackageEnabled('preset.companion', enabled);
      if (result?.enabled !== enabled) throw new Error('功能包状态未能保存');
      if (!destroyed) status.textContent = enabled
        ? '预设推理配套已启用。' : '预设推理配套已停用；原有格式和绑定保留。';
    } catch (error) {
      if (!destroyed) status.textContent = '预设推理配套启停失败：' + (error?.message || error);
    } finally {
      presetReasoningBusy = false;
      if (!destroyed) {
        refreshPresetReasoningSetting();
        renderModules();
      }
    }
  }

  function refreshGroupingSettings() {
    const modules = options.getModuleStatus?.() || [];
    for (const item of groupingSettings.values()) {
      const module = modules.find(value => value.id === item.id);
      item.setting.input.checked = module?.enabled ?? module?.enabledByDefault ?? false;
      item.setting.input.disabled = groupingBusy || !module ||
        typeof options.setPackageEnabled !== 'function' ||
        ['starting', 'stopping'].includes(module.status) ||
        options.getCoreState?.()?.paused === true;
    }
  }

  async function setGroupingEnabled(item, enabled) {
    if (groupingBusy || destroyed) return;
    groupingBusy = true;
    refreshGroupingSettings();
    try {
      const result = await options.setPackageEnabled(item.id, enabled);
      if (result?.enabled !== enabled) throw new Error('功能包状态未能保存');
      if (!destroyed) status.textContent = item.name + (enabled ? '已启用。' : '已停用；原有数据保留。');
    } catch (error) {
      if (!destroyed) status.textContent = item.name + '启停失败：' + (error?.message || error);
    } finally {
      groupingBusy = false;
      if (!destroyed) { refreshGroupingSettings(); renderModules(); }
    }
  }

  function refreshSettings() {
    refreshPresetReasoningSetting();
    refreshGroupingSettings();
    const navigationState = options.getModuleAPI?.('navigation')?.getStatus?.();
    pcHamburgerSetting.input.checked = typeof navigationState?.pcHamburgerEnabled === 'boolean'
      ? navigationState.pcHamburgerEnabled : readLegacyBoolean('tle.pcHamburgerEnabled', false);
    globalSearchSetting.input.checked = typeof navigationState?.globalSearchEnabled === 'boolean'
      ? navigationState.globalSearchEnabled : readLegacyBoolean('tle.globalSearch.enabled', true);
    edgeSwipeSetting.input.checked = typeof navigationState?.edgeSwipeEnabled === 'boolean'
      ? navigationState.edgeSwipeEnabled : readLegacyBoolean('tle.navigation.edgeSwipe', false);
    const width = Number(navigationState?.railWidth) || Number(hostWindow.localStorage.getItem('tle.sidebarInfo.navWidth')) || 260;
    navWidthInput.value = String(Math.min(420, Math.max(160, width)));
    navWidthOutput.textContent = navWidthInput.value + 'px';
    navWidthInput.disabled = navigationMode.value === 'icons';

    const chatToolsState = options.chatTools?.getStatus?.();
    chatShortcutDestination.value = chatToolsState?.chatShortcutDestination === 'welcome'
      ? 'welcome' : 'chat';
    const chatToolsPages = Array.isArray(chatToolsState?.pages) && chatToolsState.pages.length
      ? chatToolsState.pages : [{ id: 'recent', label: '最近聊天', visible: true }];
    const savedDefaultPage = String(chatToolsState?.defaultPage || 'recent');
    chatToolsDefaultPage.replaceChildren();
    for (const page of chatToolsPages) {
      if (!page?.id) continue;
      const option = hostDocument.createElement('option');
      option.value = String(page.id);
      option.textContent = String(page.label || page.id) + (page.visible === false ? '（暂不可用）' : '');
      option.disabled = page.visible === false;
      chatToolsDefaultPage.appendChild(option);
    }
    if (!chatToolsPages.some(page => String(page?.id || '') === savedDefaultPage)) {
      const unavailable = hostDocument.createElement('option');
      unavailable.value = savedDefaultPage;
      unavailable.textContent = '已保存的默认页面（当前不可用）';
      unavailable.disabled = true;
      chatToolsDefaultPage.appendChild(unavailable);
    }
    chatToolsDefaultPage.value = savedDefaultPage;
    if (chatToolsDefaultPage.value !== savedDefaultPage) {
      chatToolsDefaultPage.value = String(chatToolsState?.resolvedDefaultPage || 'recent');
    }
    const chatToolsVisibilityMessages = {
      'no-chat-context': '入口未显示：Core 尚未识别当前角色或群聊上下文。',
      'no-visible-pages': '入口未显示：会话侠当前没有可显示页面。',
      'external-surface': '入口暂时隐藏：检测到外部全屏界面覆盖右上角。',
      modal: '入口暂时隐藏：有弹窗正在显示。',
      'native-drawer': '入口暂时隐藏：原生面板正在显示。',
      'tle-overlay': '入口暂时隐藏：TLE 覆盖层正在显示。',
      'tle-v3-overlay': '入口暂时隐藏：TLE 覆盖层正在显示。',
    };
    const chatToolsReason = String(chatToolsState?.visibilityReason || '');
    const chatToolsStatusText = chatToolsState?.enabled && chatToolsState.visible === false
      ? (chatToolsVisibilityMessages[chatToolsReason]
        || (chatToolsReason.startsWith('surface-owner:')
          ? '入口暂时隐藏：另一个 TLE 工作区正在占用界面。'
          : '入口暂不可见；原因：' + (chatToolsReason || '尚未取得诊断信息') + '。'))
      : '';
    chatToolsStatus.textContent = chatToolsStatusText;
    chatToolsStatus.hidden = !chatToolsStatusText;
    chatToolsSetting.input.checked = readLegacyBoolean('tle.chatTools.enabled', true);
    maskSetting.input.checked = readLegacyBoolean('tle.maskHero.enabled', false);
    quickActionsSetting.input.checked = readLegacyBoolean('tle.chatQuickActions.enabled', true);
    scrollSetting.input.checked = readLegacyBoolean('tle.scrollBottom.enabled', true);
    fadeSetting.input.checked = readLegacyBoolean('tle.chatFade.enabled', false);
    fadePaddingSetting.input.checked = readLegacyBoolean('tle.chatFade.bottomPadding', true);
    const maskStatus = options.getModuleAPI?.('session.mask')?.getStatus?.();
    if (typeof maskStatus?.enabled === 'boolean') maskSetting.input.checked = maskStatus.enabled;
    const fadeState = options.getModuleAPI?.('chat.fade')?.getStatus?.();
    if (typeof fadeState?.enabled === 'boolean') fadeSetting.input.checked = fadeState.enabled;
    if (typeof fadeState?.bottomPaddingEnabled === 'boolean') fadePaddingSetting.input.checked = fadeState.bottomPaddingEnabled;
    const scrollState = options.getModuleAPI?.('chat.scroll-bottom')?.getStatus?.();
    if (typeof scrollState?.enabled === 'boolean') scrollSetting.input.checked = scrollState.enabled;

    const informationApi = options.getModuleAPI?.('information-station');
    const informationState = informationApi?.getSettings?.() || null;
    for (const [id, controls] of informationSettingRows) {
      const setting = informationState?.[id];
      const available = Boolean(informationApi && setting);
      controls.visible.checked = setting?.visible !== false;
      controls.quick.checked = setting?.quick === true;
      controls.jump.checked = setting?.jump === true;
      controls.visible.disabled = !available;
      controls.quick.disabled = !available || !informationQuickIds.has(id);
      controls.jump.disabled = !available;
    }
    streamingShortcutInput.checked = informationState?.streamingShortcut?.enabled !== false;
    streamingShortcutInput.disabled = typeof informationApi?.setStreamingShortcutEnabled !== 'function';
    informationHint.textContent = informationApi
      ? '信息站由上方导航栏展示模式控制：选择「完整：图标 + 文字 + 信息站」即可开启；切换到极简或标准模式会自动关闭。首次使用时，所有可用项目默认勾选「显示」及支持的「快切 / 跳转」；不需要的项目可在下方取消。预设方案直通方案管理，角色世界书仅支持跳转。「流式传输」只控制信息站快捷入口的显示，不改变酒馆原生流式状态。'
      : '信息站功能包尚未就绪；启动后可读取并修改各项目设置。';

    const galleryHomeApi = options.getModuleAPI?.('gallery.home');
    recordPreviewInput.checked = readLegacyBoolean('tle.home.recordPreview.enabled', true);
    recordPreviewInput.disabled = typeof galleryHomeApi?.setEnabled !== 'function';
    recordPreviewHint.textContent = galleryHomeApi
      ? '默认开启。开启后首页显示「记录预览」；点击首页右上角的切换图标，可快速返回酒馆默认首页，再次点击即可切回「记录预览」。关闭后恢复酒馆原生首页。记录预览头像由 TLE 独立控制：统一 2:3 比例、12px 圆角、无边框和无阴影，不影响酒馆原生头像。'
      : '记录预览功能包尚未就绪；当前不能修改启停状态。';

    const workspaceStatus = options.getModuleAPI?.('host.workspaces')?.getStatus?.() || null;
    presetLayoutStatus.textContent = !workspaceStatus
      ? '工作区模块未就绪'
      : workspaceStatus.desktop === false ? '仅桌面端可用'
        : workspaceStatus.presetApplied ? '已应用' : '等待预设面板';
    characterLayoutStatus.textContent = !workspaceStatus
      ? '工作区模块未就绪'
      : workspaceStatus.desktop === false ? '仅桌面端可用'
        : workspaceStatus.characterApplied ? '已应用' : '等待角色面板';

    const foldState = options.nativeFolds?.getStatus?.() || null;
    foldMasterInput.checked = foldState?.enabled === true;
    foldMasterInput.disabled = !foldState;
    for (const [key, input] of foldOptionInputs) {
      input.checked = foldState?.options?.[key] === true;
      input.disabled = !foldState || foldState.enabled !== true;
    }
    foldHint.textContent = foldState
      ? '仅为勾选的区域增加酒馆原生折叠标题。默认全部关闭；不修改内部控件值、事件或设置逻辑。'
      : '折叠侠服务尚未就绪；当前不能修改折叠设置。';

    const compatibilityState = options.hostCompatibility?.getStatus?.() || null;
    const compatibilitySettings = compatibilityState?.settings || {};
    for (const key of ['layerRepair', 'navigationRepair', 'structureRepair', 'panelBackground', 'navTextEnabled']) {
      const input = compatibilityInputs.get(key);
      if (input) input.checked = compatibilitySettings[key] === true;
    }
    for (const key of ['panelBackgroundMode', 'panelBackgroundColor', 'navTextColor']) {
      const input = compatibilityInputs.get(key);
      if (input) input.value = compatibilitySettings[key] || (key === 'panelBackgroundMode'
        ? 'smart' : key === 'panelBackgroundColor' ? '#282027' : '#ffffff');
    }
    for (const [key, input] of compatibilityTextInputs) {
      input.value = compatibilitySettings[key] || (key === 'panelBackgroundColor' ? '#282027' : '#ffffff');
    }
    opacityInput.value = String(compatibilitySettings.navIconOpacity ?? 0.7);
    opacityOutput.textContent = Math.round(Number(opacityInput.value) * 100) + '%';
    opacityField.hidden = !compatibilitySettings.navigationRepair;
    opacityInput.disabled = !compatibilitySettings.navigationRepair;
    backgroundMode.disabled = !compatibilitySettings.panelBackground;
    backgroundColor.input.disabled = !compatibilitySettings.panelBackground || compatibilitySettings.panelBackgroundMode !== 'custom';
    backgroundColor.textInput.disabled = !compatibilitySettings.panelBackground || compatibilitySettings.panelBackgroundMode !== 'custom';
    customColorRow.hidden = !compatibilitySettings.panelBackground || compatibilitySettings.panelBackgroundMode !== 'custom';
    navTextColor.input.disabled = !compatibilitySettings.navTextEnabled;
    navTextColor.textInput.disabled = !compatibilitySettings.navTextEnabled;
    navTextFields.hidden = !compatibilitySettings.navTextEnabled;
    compatibilityHint.textContent = compatibilityState
      ? '仅在遇到主题修改 TLE / 酒馆原生层级、面板透明或侧边栏文字看不清时启用。除「修复 TLE 面板透明背景」默认开启外，其余修复默认关闭，正常主题不会受到这些额外规则影响。'
      : '宿主兼容性服务尚未就绪；当前不能修改兼容性设置。';
    refreshDiagnosticsUI();
  }

  function refreshDiagnosticsUI() {
    const diagnosticsState = options.diagnostics?.getStatus?.() || null;
    diagnosticModeInput.checked = diagnosticsState?.enabled === true;
    diagnosticModeInput.disabled = !diagnosticsState;
    diagnosticsHint.textContent = diagnosticsState
      ? '正常模式不显示悬浮按钮，也不监听页面运行错误。仅在诊断模式开启期间记录最近 30 条错误；关闭后立即停止监听并移除悬浮按钮。'
      : '引擎诊断服务尚未就绪。';
    const errors = options.diagnostics?.getErrors?.() || [];
    diagnosticErrorSummary.textContent = '错误记录（' + errors.length + '）';
    diagnosticErrorList.replaceChildren();
    if (!errors.length) {
      diagnosticErrorList.appendChild(makeNode(hostDocument, 'li', '', '暂无错误记录'));
    } else {
      for (const item of errors) {
        const location = item.source ? ' · ' + item.source : '';
        const position = item.line ? ':' + item.line + (item.column ? ':' + item.column : '') : '';
        diagnosticErrorList.appendChild(makeNode(hostDocument, 'li', '',
          '[' + item.time + '] ' + item.type + '：' + item.message + location + position));
      }
    }
    const sampleState = options.performanceSampler?.snapshot?.() || { active: false };
    diagnosticActionButtons.get('start-performance-sample').disabled = !options.performanceSampler || sampleState.active === true;
    diagnosticActionButtons.get('stop-performance-sample').disabled = !options.performanceSampler || sampleState.active !== true;
    diagnosticActionButtons.get('copy-diagnostic').disabled = !diagnosticsState;
    diagnosticActionButtons.get('clear-diagnostic-errors').disabled = !diagnosticsState;
    diagnosticActionButtons.get('open-debugger').disabled = !diagnosticsState;
    diagnosticsStatus.textContent = diagnosticsState
      ? (diagnosticsState.enabled ? '诊断模式已开启' : '诊断模式已关闭')
        + ' · 错误 ' + errors.length + '/' + (diagnosticsState.errorLimit || 30)
        + ' · 性能采样 ' + (sampleState.active ? '进行中' : '未开始')
      : '诊断服务未连接。';

    const coreState = options.getCoreState?.() || { state: 'running', paused: false, destroyed: false };
    const corePauseState = coreState.state || (coreState.paused ? 'paused' : 'running');
    coreSafetyStatus.textContent = corePauseState === 'paused'
      ? '全部功能包已暂停；控制中心仍保持可用，可在此恢复。'
      : corePauseState === 'partial'
        ? '部分功能包暂停或恢复失败；建议复制诊断报告检查。'
        : corePauseState === 'pausing'
          ? '正在暂停功能包…'
          : corePauseState === 'resuming'
            ? '正在恢复功能包…'
            : coreState.destroyed
              ? 'Core 已卸载；Loader 与 Bootstrap 保持原样。'
              : 'Core 功能包正常运行。';
    coreSafetyButtons.get('pause-core').disabled = !options.pauseCore || coreState.destroyed === true ||
      ['paused', 'pausing', 'resuming'].includes(corePauseState);
    coreSafetyButtons.get('resume-core').disabled = !options.resumeCore || coreState.destroyed === true ||
      !['paused', 'partial'].includes(corePauseState);
    coreSafetyButtons.get('emergency-restore').disabled = !options.emergencyRestore || coreState.destroyed === true;
  }

  async function copyDiagnosticsText(value, label) {
    const output = String(value || '');
    diagnosticOutput.value = output;
    let copied = false;
    try {
      if (hostWindow.navigator?.clipboard?.writeText) {
        await hostWindow.navigator.clipboard.writeText(output);
        copied = true;
      }
    } catch {}
    if (copied) {
      diagnosticsStatus.textContent = label + '已复制。';
      return true;
    }
    diagnosticReportOutputDrawer.setOpen(true);
    diagnosticsStatus.textContent = '浏览器未允许自动复制；' + label + '已放入报告输出文本框，可手动选择复制。';
    return false;
  }

  function collectDiagnosticsSnapshot() {
    const report = options.diagnostics?.collectReport?.();
    if (!report) throw new Error('引擎诊断服务尚未就绪。');
    return report;
  }

  async function copyDiagnosticsReport() {
    try {
      const report = typeof options.diagnostics?.collectReportAsync === 'function'
        ? await options.diagnostics.collectReportAsync()
        : collectDiagnosticsSnapshot();
      const reportText = JSON.stringify(report, null, 2);
      const copied = await copyDiagnosticsText(reportText, '诊断报告');
      if (copied) {
        const kb = Math.max(1, Math.round(reportText.length / 1024));
        try { hostWindow.toastr?.success?.('完整诊断报告已复制（' + kb + ' KB）', 'TLE'); } catch {}
      }
      return copied;
    } catch (error) {
      diagnosticsStatus.textContent = '诊断报告生成失败：' + (error?.message || error);
      return false;
    }
  }

  const mobileDebugger = createMobileDebugger({
    hostWindow,
    hostDocument,
    onCapture: collectDiagnosticsSnapshot,
    onReport: copyDiagnosticsReport,
  });

  async function performCoreSafetyAction(action) {
    if (destroyed) return false;
    if (action === 'emergency-restore') {
      const confirmed = hostWindow?.confirm?.(
        '紧急恢复会卸载当前页面的 TLE Core，停止功能包并恢复 Core 管理的原生 DOM/CSS。Loader 与 Bootstrap 1.0.6 不会被修改；刷新页面后，Loader 仍可能按现有授权恢复 Core。确定继续？'
      ) === true;
      if (!confirmed) return false;
      await options.emergencyRestore?.();
      return true;
    }
    try {
      const result = action === 'pause-core'
        ? await options.pauseCore?.()
        : action === 'resume-core'
          ? await options.resumeCore?.()
          : false;
      if (destroyed) return false;
      refreshDiagnosticsUI();
      diagnosticsStatus.textContent = result === true
        ? (action === 'pause-core' ? '全部功能包已暂停；控制中心仍可用于恢复。' : 'Core 功能包已恢复。')
        : 'Core 安全操作未能完整完成；请检查诊断报告。';
      return result === true;
    } catch (error) {
      if (!destroyed) diagnosticsStatus.textContent = 'Core 安全操作失败：' + (error?.message || error);
      return false;
    }
  }

  function onPanelChange(event) {
    const autoUpdateToggle = event.target?.closest?.('[data-tle-update-auto]');
    if (autoUpdateToggle) {
      const result = options.updateManagement?.setAutoUpdateEnabled?.(Boolean(autoUpdateToggle.checked));
      if (result?.ok !== true) {
        refreshUpdateManagement();
        status.textContent = result?.message || '当前 Loader 不支持自动更新设置。';
        return;
      }
      refreshUpdateManagement();
      status.textContent = result.message || '自动更新设置已保存。';
      return;
    }
    const diagnosticToggle = event.target?.closest?.('[data-tle-diagnostic-enabled]');
    if (diagnosticToggle) {
      const saved = options.diagnostics?.setEnabled?.(Boolean(diagnosticToggle.checked));
      if (saved !== true) {
        refreshSettings();
        status.textContent = '诊断模式设置未能保存。';
        return;
      }
      refreshSettings();
      status.textContent = diagnosticToggle.checked
        ? '诊断模式已开启；现在开始记录脱敏错误。'
        : '诊断模式已关闭；错误监听与悬浮按钮已移除。';
      return;
    }
    const compatibilityInput = event.target?.closest?.('[data-tle-compat-setting]');
    if (compatibilityInput && compatibilityInput.type !== 'range') {
      const key = compatibilityInput.dataset.tleCompatSetting;
      let value = compatibilityInput.type === 'checkbox' ? Boolean(compatibilityInput.checked) : compatibilityInput.value;
      if (key === 'panelBackgroundColor' || key === 'navTextColor') {
        value = String(value || '').trim();
        if (!/^#[0-9a-f]{6}$/i.test(value)) {
          refreshSettings();
          status.textContent = '颜色格式无效，请使用 #RRGGBB。';
          return;
        }
        value = value.toLowerCase();
      }
      const saved = options.hostCompatibility?.setSetting?.(key, value);
      if (saved !== true) {
        refreshSettings();
        status.textContent = '宿主兼容性设置未能保存；请确认 Core 存储可用。';
        return;
      }
      refreshSettings();
      status.textContent = '宿主兼容性设置已更新。';
      return;
    }
    const foldMaster = event.target?.closest?.('[data-tle-fold-master]');
    if (foldMaster) {
      const saved = options.nativeFolds?.setEnabled?.(Boolean(foldMaster.checked));
      if (saved !== true) {
        refreshSettings();
        status.textContent = '折叠侠设置未能保存；请确认 Core 存储可用。';
        return;
      }
      refreshSettings();
      status.textContent = foldMaster.checked
        ? '折叠侠已启用。'
        : '折叠侠已关闭，原生区域已恢复。';
      return;
    }
    const foldOption = event.target?.closest?.('[data-tle-fold-option]');
    if (foldOption) {
      const key = foldOption.dataset.tleFoldOption;
      const saved = options.nativeFolds?.setOption?.(key, Boolean(foldOption.checked));
      if (saved !== true) {
        refreshSettings();
        status.textContent = '折叠侠区域设置未能保存；请确认 Core 存储可用。';
        return;
      }
      refreshSettings();
      status.textContent = '折叠侠「' + (foldOption.checked ? '已启用' : '已关闭') + '」区域设置已保存。';
      return;
    }
    const streamingShortcutOption = event.target?.closest?.('[data-tle-info-stream-option]');
    if (streamingShortcutOption) {
      const api = options.getModuleAPI?.('information-station');
      const result = api?.setStreamingShortcutEnabled?.(Boolean(streamingShortcutOption.checked));
      if (result !== true) {
        refreshSettings();
        status.textContent = '信息站流式传输设置未能保存；请确认信息站功能包正在运行。';
        return;
      }
      status.textContent = streamingShortcutOption.checked
        ? '信息站流式快捷复选框已启用。'
        : '信息站流式快捷复选框已隐藏；酒馆原生流式状态不变。';
      return;
    }
    const infoOption = event.target?.closest?.('[data-tle-info-option]');
    if (infoOption) {
      const id = infoOption.dataset.tleInfoId;
      const key = infoOption.dataset.tleInfoOption;
      const api = options.getModuleAPI?.('information-station');
      const result = api?.setProviderSetting?.(id, key, Boolean(infoOption.checked));
      if (result !== true) {
        refreshSettings();
        status.textContent = '信息站设置未能保存；请确认信息站功能包正在运行。';
        return;
      }
      status.textContent = '信息站「' + id + '」的'
        + ({ visible: '显示', quick: '快切', jump: '跳转' }[key] || key) + '设置已保存。';
      return;
    }
    const defaultPage = event.target?.closest?.('[data-tle-setting="chat-tools-default-page"]');
    if (defaultPage) {
      const result = options.chatTools?.setDefaultPage?.(defaultPage.value);
      if (result === false || result == null) {
        refreshSettings();
        status.textContent = '会话侠默认标签页设置未能保存；请确认该页面当前可用。';
        return;
      }
      const label = defaultPage.selectedOptions?.[0]?.textContent || defaultPage.value;
      status.textContent = '会话侠下次打开时将默认显示「' + label + '」。';
      return;
    }
    const destination = event.target?.closest?.('[data-tle-setting="chat-shortcut-destination"]');
    if (destination) {
      const result = options.chatTools?.setChatShortcutDestination?.(destination.value);
      if (result === false || result == null) {
        destination.value = options.chatTools?.getStatus?.()?.chatShortcutDestination === 'welcome' ? 'welcome' : 'chat';
        status.textContent = '快捷聊天按钮设置未能保存。';
        return;
      }
      status.textContent = result === 'welcome'
        ? '快捷聊天按钮将返回欢迎界面。'
        : '快捷聊天按钮将保留当前对话。';
      return;
    }
    const input = event.target?.closest?.('[data-tle-setting]');
    if (!input || input.type !== 'checkbox') return;
    const enabled = Boolean(input.checked);
    const key = input.dataset.tleSetting;
    if (groupingSettings.has(key)) {
      if (groupingBusy || typeof options.setPackageEnabled !== 'function') {
        refreshGroupingSettings();
        return;
      }
      void setGroupingEnabled(groupingSettings.get(key), enabled);
      return;
    }
    if (key === 'preset-reasoning-enabled') {
      if (presetReasoningBusy || typeof options.setPackageEnabled !== 'function') {
        refreshPresetReasoningSetting();
        return;
      }
      void setPresetReasoningEnabled(enabled);
      return;
    }
    if (key === 'record-preview-enabled') {
      const api = options.getModuleAPI?.('gallery.home');
      if (typeof api?.setEnabled !== 'function') {
        input.checked = readLegacyBoolean('tle.home.recordPreview.enabled', true);
        status.textContent = '记录预览功能包尚未就绪，设置未更改。';
        return;
      }
      writeLegacyBoolean('tle.home.recordPreview.enabled', enabled);
      api.setEnabled(enabled);
      status.textContent = enabled ? '记录预览已启用。' : '记录预览已关闭；原有记录与聊天文件均保留。';
      return;
    }
    if (key === 'pc-hamburger') {
      const api = options.getModuleAPI?.('navigation');
      if (typeof api?.setPcHamburgerEnabled !== 'function') {
        input.checked = readLegacyBoolean('tle.pcHamburgerEnabled', false);
        status.textContent = '导航功能包尚未就绪，设置未更改。';
        return;
      }
      api.setPcHamburgerEnabled(enabled);
    } else if (key === 'global-search') {
      const api = options.getModuleAPI?.('navigation');
      if (typeof api?.setGlobalSearchEnabled !== 'function') {
        input.checked = readLegacyBoolean('tle.globalSearch.enabled', true);
        status.textContent = '导航功能包尚未就绪，设置未更改。';
        return;
      }
      api.setGlobalSearchEnabled(enabled);
    } else if (key === 'nav-edge-swipe') {
      const api = options.getModuleAPI?.('navigation');
      if (typeof api?.setEdgeSwipeEnabled !== 'function') {
        input.checked = readLegacyBoolean('tle.navigation.edgeSwipe', false);
        status.textContent = '导航功能包尚未就绪，设置未更改。';
        return;
      }
      api.setEdgeSwipeEnabled(enabled);
    } else if (key === 'chat-tools-enabled') {
      writeLegacyBoolean('tle.chatTools.enabled', enabled);
      options.chatTools?.setEnabled?.(enabled);
      if (!enabled) {
        writeLegacyBoolean('tle.maskHero.enabled', false);
        maskSetting.input.checked = false;
        options.getModuleAPI?.('session.mask')?.setEnabled?.(false);
      }
    } else if (key === 'mask-hero-enabled') {
      if (enabled && !readLegacyBoolean('tle.chatTools.enabled', true)) {
        input.checked = false;
        status.textContent = '请先启用会话侠，再启用伪装侠。';
        return;
      }
      const api = options.getModuleAPI?.('session.mask');
      if (typeof api?.setEnabled !== 'function') {
        input.checked = readLegacyBoolean('tle.maskHero.enabled', false);
        status.textContent = '伪装侠功能包尚未就绪，设置未更改。';
        return;
      }
      writeLegacyBoolean('tle.maskHero.enabled', enabled);
      api.setEnabled(enabled);
    } else if (key === 'chat-quick-actions-enabled') {
      writeLegacyBoolean('tle.chatQuickActions.enabled', enabled);
      options.chatTools?.setQuickActionsEnabled?.(enabled);
    } else if (key === 'scroll-bottom-enabled') {
      writeLegacyBoolean('tle.scrollBottom.enabled', enabled);
    } else if (key === 'chat-fade-enabled') {
      writeLegacyBoolean('tle.chatFade.enabled', enabled);
    } else if (key === 'chat-fade-bottom-padding') {
      writeLegacyBoolean('tle.chatFade.bottomPadding', enabled);
    }
    status.textContent = '聊天功能设置已保存。';
  }
  function onPanelInput(event) {
    const compatibilityColor = event.target?.closest?.('[data-tle-compat-setting="panelBackgroundColor"], [data-tle-compat-setting="navTextColor"]');
    if (compatibilityColor?.type === 'text') {
      const key = compatibilityColor.dataset.tleCompatSetting;
      const value = String(compatibilityColor.value || '').trim();
      if (!/^#[0-9a-f]{6}$/i.test(value)) return;
      const saved = options.hostCompatibility?.setSetting?.(key, value.toLowerCase());
      if (saved !== true) {
        refreshSettings();
        status.textContent = '兼容性颜色设置未能保存。';
        return;
      }
      const colorInput = compatibilityInputs.get(key);
      if (colorInput) colorInput.value = value;
      return;
    }
    const compatibilityOpacity = event.target?.closest?.('[data-tle-compat-setting="navIconOpacity"]');
    if (compatibilityOpacity) {
      const saved = options.hostCompatibility?.setSetting?.('navIconOpacity', Number(compatibilityOpacity.value));
      if (saved !== true) {
        refreshSettings();
        status.textContent = '导航图标透明度设置未能保存。';
        return;
      }
      opacityOutput.textContent = Math.round(Number(compatibilityOpacity.value) * 100) + '%';
      return;
    }
    const input = event.target?.closest?.('[data-tle-setting="nav-width"]');
    if (!input) return;
    const api = options.getModuleAPI?.('navigation');
    if (typeof api?.setRailWidth !== 'function') {
      status.textContent = '导航功能包尚未就绪，宽度设置未更改。';
      return;
    }
    const value = Number(input.value);
    if (api.setRailWidth(value) === false) {
      status.textContent = '导航宽度必须在 160–420px 之间。';
      return;
    }
    navWidthOutput.textContent = value + 'px';
    status.textContent = '导航宽度已更新。';
  }

  function refresh() {
    if (destroyed) return false;
    refreshUpdateManagement();
    navigationMode.value = navigation.getMode();
    refreshSettings();
    renderModules();
    void refreshOptionalScripts();
    return true;
  }

  function setNavigationExpanded(value) {
    const toggle = hostDocument.querySelector('#tle-nav-entry > button');
    toggle?.setAttribute('aria-expanded', String(Boolean(value)));
    toggle?.classList.toggle('active', Boolean(value));
  }

  function isDrawerOpen() {
    return !panel.hidden && panel.classList.contains('openDrawer') && !panel.classList.contains('closedDrawer') && panel.style.display !== 'none';
  }

  // The host may close native drawers without invoking our route or close button.
  // Release the owned lease when that happens, rather than keeping a hidden drawer active.
  const drawerObserver = typeof hostWindow.MutationObserver === 'function'
    ? new hostWindow.MutationObserver(() => {
      if (!destroyed && lease && !lease.released && !isDrawerOpen()) close();
    }) : null;
  drawerObserver?.observe(panel, { attributes: true, attributeFilter: ['class', 'hidden', 'style'] });

  function open() {
    if (destroyed) return false;
    if (lease?.released) lease = null;
    try {
      // Acquire the surface lease before revealing the panel. This prevents a
      // first-frame flash in the host's original drawer position.
      if (!lease || lease.released) lease = surfaces.acquireExclusive('engine-hub', {
        preserve: ['top-bar', 'navigation', 'information-station'],
      });
      panel.hidden = false;
      if (panel.style.display === 'none') panel.style.removeProperty('display');
      panel.classList.add('openDrawer');
      panel.classList.remove('closedDrawer');
      setNavigationExpanded(true);
      refresh();
      status.textContent = 'Runtime 状态已刷新。';
      return true;
    } catch (error) {
      close();
      status.textContent = error?.message || '无法打开 Engine Hub。';
      return false;
    }
  }

  function close() {
    if (destroyed) return false;
    const wasOpen = !panel.hidden || Boolean(lease && !lease.released);
    try { quickUIView?.closeOwnedPanel('optional-details'); } catch {}
    panel.hidden = true;
    panel.classList.remove('openDrawer');
    panel.classList.add('closedDrawer');
    setNavigationExpanded(false);
    try { if (lease && !lease.released) lease.release(); } catch {}
    lease = null;
    return wasOpen;
  }

  async function update() {
    if (destroyed || busy) return false;
    if (typeof options.updatePackages !== 'function') {
      status.textContent = 'Package Updater 尚未就绪。';
      return false;
    }
    busy = true;
    updateButton.disabled = true;
    refreshButton.disabled = true;
    status.textContent = '正在检查并修复远程 Runtime 功能包…';
    try {
      const result = await options.updatePackages();
      const failed = Array.isArray(result?.failed) ? result.failed : [];
      status.textContent = failed.length
        ? '更新完成，但有 ' + failed.length + ' 个功能包失败；请查看诊断信息。'
        : '远程 Runtime 检查完成。';
      refresh();
      return failed.length === 0;
    } catch (error) {
      status.textContent = '更新失败：' + (error?.message || error);
      return false;
    } finally {
      busy = false;
      updateButton.disabled = false;
      refreshButton.disabled = false;
    }
  }

  panel.addEventListener('change', onPanelChange);
  panel.addEventListener('input', onPanelInput);

  navigationMode.addEventListener('change', () => {
    try {
      navigation.setMode(navigationMode.value);
      refreshSettings();
      status.textContent = '导航显示模式已更新。';
    } catch (error) {
      navigationMode.value = navigation.getMode();
      status.textContent = error?.message || '导航显示模式更新失败。';
    }
  });

  const onClick = event => {
    if (event.target?.closest?.('[data-tle-update-history]')) {
      event.preventDefault();
      void toggleUpdateHistory();
      return;
    }
    const updateAction = event.target?.closest?.('[data-tle-update-action]')?.dataset.tleUpdateAction;
    if (updateAction) {
      event.preventDefault();
      void performUpdateAction(updateAction);
      return;
    }
    const diagnosticsAction = event.target?.closest?.('[data-tle-diagnostics-action]')?.dataset.tleDiagnosticsAction;
    if (diagnosticsAction) {
      event.preventDefault();
      if (diagnosticsAction === 'copy-diagnostic') {
        void copyDiagnosticsReport();
      } else if (diagnosticsAction === 'open-debugger') {
        mobileDebugger.open();
      } else if (diagnosticsAction === 'clear-diagnostic-errors') {
        const cleared = options.diagnostics?.clearErrors?.();
        refreshDiagnosticsUI();
        diagnosticsStatus.textContent = cleared === true ? '当前页面内存中的错误记录已清空。' : '错误记录清理失败。';
      } else if (diagnosticsAction === 'start-performance-sample') {
        try {
          const sample = options.performanceSampler?.start?.();
          refreshDiagnosticsUI();
          diagnosticsStatus.textContent = sample?.active
            ? '性能采样已开始（' + sample.startedAt + '）。建议正常使用酒馆 2–5 分钟后停止。'
            : '性能采样未能启动。';
        } catch (error) {
          diagnosticsStatus.textContent = '性能采样启动失败：' + (error?.message || error);
        }
      } else if (diagnosticsAction === 'stop-performance-sample') {
        try {
          const report = options.performanceSampler?.stop?.();
          refreshDiagnosticsUI();
          if (!report) diagnosticsStatus.textContent = '当前没有正在进行的性能采样。';
          else void copyDiagnosticsText(JSON.stringify(report, null, 2), '性能报告');
        } catch (error) {
          diagnosticsStatus.textContent = '性能报告生成失败：' + (error?.message || error);
        }
      } else if (['pause-core', 'resume-core', 'emergency-restore'].includes(diagnosticsAction)) {
        void performCoreSafetyAction(diagnosticsAction);
      }
      return;
    }
    const optionalButton = event.target?.closest?.('[data-tle-optional-action]');
    if (optionalButton) {
      event.preventDefault();
      const key = optionalButton.dataset.tleOptionalKey;
      const action = optionalButton.dataset.tleOptionalAction;
      if (action === 'details') {
        try { openOptionalDetails(key, optionalButton); }
        catch (error) { status.textContent = '功能说明打开失败：' + (error?.message || error); }
      } else if (action === 'refresh') void refreshOptionalScripts();
      else void performOptionalScriptAction(key, action);
      return;
    }
    if (event.target?.closest?.('[data-tle-engine-close]')) {
      event.preventDefault();
      close();
    } else if (event.target?.closest?.('[data-tle-engine-refresh]')) {
      event.preventDefault();
      refresh();
      status.textContent = 'Runtime 状态已刷新。';
    } else if (event.target?.closest?.('[data-tle-test-stop]')) {
      event.preventDefault();
      void stopTestRuntime();
    } else if (event.target?.closest?.('[data-tle-engine-update]')) {
      event.preventDefault();
      void update();
    }
  };
  panel.addEventListener('click', onClick);

  function destroy() {
    if (destroyed) return false;
    close();
    destroyed = true;
    try { mobileDebugger.destroy(); } catch {}
    drawerObserver?.disconnect();
    panel.removeEventListener('click', onClick);
    panel.removeEventListener('change', onPanelChange);
    panel.removeEventListener('input', onPanelInput);
    try { quickUIView?.destroy(); } catch {}
    try { quickUIController.abort(); } catch {}
    try { unregisterNavigation?.(); } catch {}
    try { unregisterRoute?.(); } catch {}
    try { unregisterSurface?.(); } catch {}
    try { unmount?.(); } catch {}
    style.remove();
    return true;
  }

  return Object.freeze({ open, close, refresh, refreshUpdateManagement, refreshOptionalScripts, update, copyDiagnosticsReport, destroy, get element() { return panel; }, get isOpen() { return isDrawerOpen(); } });
}
