const STYLE_ID = 'tle-v3-engine-panel-style';

const STYLE = `
/* Keep the control center as a direct body child, matching Stable 0.3.369.
   Tavern's native .drawer-content surface styles then apply without a custom card layer. */
.tle-v3-engine-panel {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 0;
  box-sizing: border-box;
  overflow: auto;
  color: inherit;
}
.tle-v3-engine-panel[hidden] { display: none !important; }
.tle-v3-engine-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.tle-v3-engine-panel-header h2 { margin: 0; font-size: 1.12rem; }
.tle-v3-engine-panel-header p { margin: 3px 0 0; font-size: .82rem; opacity: .68; }
.tle-v3-engine-panel-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.tle-v3-engine-panel-stat {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 20%));
  border-radius: 10px;
}
.tle-v3-engine-panel-stat small { opacity: .65; }
.tle-v3-engine-panel-stat strong { overflow-wrap: anywhere; }
.tle-v3-engine-panel-section { display: grid; gap: 8px; min-width: 0; }
.tle-v3-engine-panel-section h3 { margin: 0; font-size: .94rem; }
.tle-v3-engine-panel-update-details { min-width: 0; }
.tle-v3-engine-panel-update-grid { display: grid; gap: 7px; min-width: 0; }
.tle-v3-engine-panel-update-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); align-items: start; gap: 8px; font-size: .8rem; }
.tle-v3-engine-panel-update-row > span:last-child { min-width: 0; text-align: right; overflow-wrap: anywhere; opacity: .78; }
.tle-v3-engine-panel-update-actions { display: flex; flex-wrap: wrap; gap: 7px; }
.tle-v3-engine-panel-update-actions button { font-size: .78rem; }
.tle-v3-engine-panel-update-policy, .tle-v3-engine-panel-update-status { margin: 0; font-size: .76rem; opacity: .72; overflow-wrap: anywhere; }
.tle-v3-engine-panel-field { display: grid; gap: 5px; min-width: 0; }
.tle-v3-engine-panel-field label { font-size: .82em; opacity: .72; }
.tle-v3-engine-panel-field select { width: 100%; min-width: 0; }
.tle-v3-engine-panel-modules { display: grid; gap: 5px; }
.tle-v3-engine-panel-module {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 16%));
  border-radius: 8px;
}
.tle-v3-engine-panel-module strong { min-width: 0; overflow-wrap: anywhere; }
.tle-v3-engine-panel-module small { display: block; margin-top: 2px; opacity: .65; }
.tle-v3-engine-panel-status, .tle-v3-engine-panel-layout-status { min-height: 1.3em; font-size: .82rem; opacity: .75; }
.tle-v3-engine-panel-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.tle-v3-engine-panel-settings { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px 12px; min-width: 0; }
.tle-v3-engine-panel-setting { display: flex; align-items: center; gap: 7px; min-width: 0; font-size: .84rem; }
.tle-v3-engine-panel-setting input { flex: 0 0 auto; margin: 0; accent-color: var(--SmartThemeQuoteColor, currentColor); }
.tle-v3-engine-panel-setting span { min-width: 0; overflow-wrap: anywhere; }
.tle-v3-engine-panel-range { display: flex; align-items: center; gap: 9px; min-width: 0; }
.tle-v3-engine-panel-range input { flex: 1 1 auto; min-width: 0; }
.tle-v3-engine-panel-range output { flex: 0 0 48px; text-align: right; font-variant-numeric: tabular-nums; font-size: .82rem; }
.tle-v3-engine-panel-hint { margin: 0; font-size: .76rem; opacity: .68; }
.tle-v3-engine-panel-info-settings { min-width: 0; }
.tle-v3-engine-panel-info-option:has(input:disabled) { opacity: .45; }
.tle-v3-engine-panel-fold-groups { display: grid; gap: 10px; }
.tle-v3-engine-panel-fold-group { display: grid; gap: 6px; min-width: 0; }
.tle-v3-engine-panel-fold-group > strong { font-size: .8rem; opacity: .68; }
.tle-v3-engine-panel-optional-list { display: grid; gap: 8px; }
.tle-v3-engine-panel-optional-card { display: grid; gap: 7px; min-width: 0; padding: 10px; border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 18%)); border-radius: 9px; }
.tle-v3-engine-panel-optional-header { display: grid; gap: 3px; min-width: 0; }
.tle-v3-engine-panel-optional-header strong { overflow-wrap: anywhere; }
.tle-v3-engine-panel-optional-header small, .tle-v3-engine-panel-optional-meta, .tle-v3-engine-panel-optional-status { font-size: .78rem; opacity: .7; }
.tle-v3-engine-panel-optional-meta { overflow-wrap: anywhere; }
.tle-v3-engine-panel-optional-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.tle-v3-engine-panel-optional-actions button { font-size: .78rem; }
.tle-v3-engine-panel-optional-details .inline-drawer-toggle { cursor: pointer; font-size: .78rem; opacity: .7; }
.tle-v3-engine-panel-optional-details p { margin: 5px 0 0; font-size: .78rem; opacity: .72; }
.tle-v3-engine-panel-compat-groups { display: grid; gap: 10px; }
.tle-v3-engine-panel-compat-group { display: grid; gap: 6px; min-width: 0; }
.tle-v3-engine-panel-compat-group > strong { font-size: .8rem; opacity: .68; }
.tle-v3-engine-panel-compat-setting { display: grid; gap: 3px; min-width: 0; }
.tle-v3-engine-panel-compat-setting > small { font-size: .76rem; opacity: .65; }
.tle-v3-engine-panel-compat-field { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; min-width: 0; }
.tle-v3-engine-panel-compat-field input[type="color"] { width: 42px; min-width: 42px; height: 28px; padding: 0; }
.tle-v3-engine-panel-compat-range { display: flex; align-items: center; gap: 8px; min-width: 0; }
.tle-v3-engine-panel-compat-range input { flex: 1 1 auto; min-width: 0; }
.tle-v3-engine-panel-compat-range output { min-width: 3.5em; text-align: right; font-variant-numeric: tabular-nums; }
.tle-v3-engine-panel-compat-details .inline-drawer-toggle { cursor: pointer; font-size: .94rem; font-weight: 700; }
.tle-v3-engine-panel-diagnostics-groups { display:grid; gap:8px; min-width:0; }
.tle-v3-engine-panel-diagnostics-actions { display:flex; flex-wrap:wrap; gap:6px; }
.tle-v3-engine-panel-diagnostics-actions button { font-size:.8rem; }
.tle-v3-engine-panel-diagnostics-output { width:100%; min-height:130px; max-height:36dvh; resize:vertical; box-sizing:border-box; font:12px/1.45 ui-monospace,monospace; }
.tle-v3-engine-panel-diagnostics-errors { max-height:160px; overflow:auto; padding-left:22px; margin:6px 0 0; font-size:.76rem; }
.tle-v3-engine-panel-diagnostics-errors li { overflow-wrap:anywhere; margin:3px 0; }
.tle-v3-engine-panel-diagnostics-debugger .inline-drawer-toggle, .tle-v3-engine-panel-diagnostics-error-details .inline-drawer-toggle { cursor:pointer; font-size:.8rem; opacity:.78; }
@media (max-width: 560px) { .tle-v3-engine-panel-settings { grid-template-columns: 1fr; } }
@media (max-width: 560px) {
  .tle-v3-engine-panel-summary { grid-template-columns: 1fr; }
}
`;

function makeNode(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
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
  style.textContent = STYLE + "/* Core panel layer: TLE itself must always stay above the 3005 navigation rail.\n   This is part of the normal engine baseline, not an optional compatibility repair. */\nbody[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {\n  position: absolute !important;\n  inset: var(--tle-panel-top) auto auto var(--tle-panel-left) !important;\n  display: none !important;\n  width: min(420px, calc(100vw - var(--tle-panel-left) - 12px)) !important;\n  min-width: 0 !important;\n  max-width: none !important;\n  height: calc(100dvh - var(--tle-panel-top) - var(--tle-panel-bottom)) !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  margin: 0 !important;\n  overflow: auto !important;\n  padding: 14px !important;\n  box-sizing: border-box !important;\n  z-index: 3006 !important;\n}\nbody[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer {\n  display: flex !important;\n  z-index: 3006 !important;\n}\nbody[data-tle-nav] :is(.TH-popup[role=\"dialog\"], .vfm[role=\"dialog\"], .modal-overlay) { z-index: 10020 !important; }\n\n      #tle-control-panel .tle-header {\n        display: flex; align-items: center; justify-content: space-between;\n        gap: 12px; margin-bottom: 14px;\n      }\n      #tle-control-panel .tle-title { margin: 0; font-size: 1.15rem; font-weight: 700; }\n      #tle-control-panel .tle-update-heading {\n        display: flex; flex: 1 1 auto; align-items: center; flex-wrap: wrap;\n        gap: 4px 9px; min-width: 0;\n      }\n      #tle-control-panel .tle-update-summary { font-size: .85em; opacity: .76; overflow-wrap: anywhere; }\n      #tle-control-panel .tle-update-alert { font-size: .79em; font-weight: 650; color: #63ae84; border-radius: 999px; padding: 2px 7px; background: color-mix(in srgb, #63ae84 12%, transparent); }\n      #tle-control-panel .tle-update-alert[hidden] { display: none !important; }\n      #tle-control-panel .tle-update-content {\n        display: grid; gap: 9px; padding: 10px 0 2px; min-width: 0;\n      }\n      #tle-control-panel .tle-update-content .tle-row { min-width: 0; flex-wrap: wrap; }\n      #tle-control-panel .tle-update-content .tle-row > :last-child { overflow-wrap: anywhere; }\n      #tle-control-panel .tle-module-health { margin-top: 8px; min-width: 0; font-size: 12px; }\n      #tle-control-panel .tle-module-health > .inline-drawer { border-top: 1px solid var(--SmartThemeBorderColor, rgba(128,128,128,.2)); padding-top: 8px; }\n      #tle-control-panel .tle-module-health .inline-drawer-toggle { display: flex; align-items: center; gap: 8px; min-width: 0; cursor: pointer; }\n      #tle-control-panel .tle-module-health .inline-drawer-toggle > b { font-size: 12px; font-weight: 600; }\n      #tle-control-panel .tle-module-health-summary { margin-left: auto; min-width: 0; font-size: 12px; text-align: right; opacity: .72; }\n      #tle-control-panel .tle-module-health .inline-drawer-content { padding-top: 6px; }\n      #tle-control-panel .tle-module-health [data-tle-module-health-items] { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: 12px; }\n      #tle-control-panel .tle-module-health .tle-module-health-row { display: grid; grid-template-columns: minmax(108px, .8fr) minmax(0, 1.2fr); gap: 8px; align-items: start; min-width: 0; padding: 4px 0; border-bottom: 1px solid var(--SmartThemeBorderColor, rgba(128,128,128,.16)); font-size: 12px; line-height: 1.4; }\n      #tle-control-panel .tle-module-health .tle-module-health-row > span { min-width: 0; overflow-wrap: anywhere; }\n      #tle-control-panel .tle-module-health [data-tle-module-health-updated] { margin: 6px 0 0; font-size: 12px; line-height: 1.4; }\n      #tle-control-panel .tle-update-toggle { padding: 5px 0; cursor: pointer; }\n      #tle-control-panel .tle-update-toggle input { flex: 0 0 auto; margin: 0; }\n      #tle-control-panel .tle-update-policy { margin: -5px 0 2px; }\n      #tle-control-panel .tle-version-meta { display: flex; flex-wrap: wrap; gap: 6px 9px; align-items: center; min-width: 0; margin-top: 3px; }\n      #tle-control-panel .tle-version-meta [hidden] { display: none !important; }\n      #tle-control-panel .tle-version-meta > .menu_button { white-space: nowrap; }\n      #tle-nav-entry .tle-engine-update-dot { position: absolute; top: 2px; right: 2px; width: 7px; height: 7px; border-radius: 50%; background: #63ae84; pointer-events: none; box-shadow: 0 0 0 1px var(--SmartThemeBlurTintColor, #282027); }\n      #tle-nav-entry .tle-engine-update-dot[hidden] { display: none !important; }\n      #tle-control-panel .tle-section {\n        padding: 12px 0;\n        border-top: 1px solid var(--SmartThemeBorderColor, rgba(127,127,127,.3));\n      }\n      #tle-control-panel .tle-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }\n      #tle-control-panel .tle-muted { opacity: .72; font-size: .88em; }\n      #tle-control-panel .tle-author-credit { font-size: .76em; opacity: .5; letter-spacing: .015em; }\n      #tle-control-panel footer.tle-author-credit { margin-top: 8px; padding-top: 7px; text-align: right; border-top: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, rgba(127,127,127,.3)) 45%, transparent); }\n      #tle-control-panel .tle-select-heading {\n        display: flex;\n        flex-wrap: wrap;\n        align-items: baseline;\n        gap: 2px 10px;\n      }\n      #tle-control-panel .tle-select-heading label { margin: 0; }\n      #tle-control-panel .tle-section-select {\n        display: block;\n        width: 100%;\n        min-width: 0;\n        max-width: 100%;\n        margin: 6px 0;\n        box-sizing: border-box;\n      }\n      #tle-control-panel .tle-action-group {\n        display: flex;\n        flex-wrap: wrap;\n        align-items: center;\n        gap: 6px 8px;\n        margin-block: 7px 12px;\n      }\n      #tle-control-panel .tle-action-group + .tle-muted,\n      #tle-control-panel .tle-muted:has(+ .tle-action-group) { margin: 0; }\n      #tle-control-panel .tle-action-group .tle-action { margin: 0; max-width: 100%; }\n      #tle-control-panel .tle-action[data-tle-action=\"emergency-restore\"] {\n        border-color: var(--toast-error, #a44);\n      }\n      #tle-control-panel button { cursor: pointer; }\n      #tle-control-panel .tle-action {\n        padding: 7px 12px; border: 1px solid var(--SmartThemeBorderColor, rgba(127,127,127,.4));\n        border-radius: 7px; color: inherit; background: var(--SmartThemeBlurTintColor, transparent);\n      }\n            #tle-control-panel .tle-info-settings {\n        display: grid;\n        gap: 8px;\n        margin-top: 10px;\n      }\n      #tle-control-panel .tle-info-setting {\n        display: grid;\n        grid-template-columns: minmax(0,1fr) repeat(3,48px);\n        align-items: center;\n        gap: 8px 6px;\n        min-width: 0;\n        font-size: .9em;\n      }\n      #tle-control-panel .tle-info-setting > span:first-child {\n        min-width: 0;\n        line-height: 1.35;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-info-setting > label,\n      #tle-control-panel .tle-info-setting > .tle-info-option-disabled {\n        display: flex;\n        flex-direction: column;\n        align-items: center;\n        justify-content: center;\n        gap: 3px;\n        width: 48px;\n        min-height: 34px;\n        margin: 0;\n        padding: 0;\n      }\n      #tle-control-panel .tle-info-setting small { opacity: .65; line-height: 1.2; }\n      #tle-control-panel .tle-info-setting input { margin: 0; flex: 0 0 auto; }\n      #tle-control-panel .tle-info-option-disabled {\n        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor));\n        opacity: .42;\n        pointer-events: none;\n        user-select: none;\n      }\n      #tle-control-panel .tle-info-option-disabled > i { font-size: .86em; line-height: 1; }\n      #tle-control-panel .tle-info-subheading {\n        display: block;\n        margin-top: 14px;\n      }\n      #tle-control-panel .tle-info-width-setting {\n        display: grid;\n        grid-template-columns: minmax(0,1fr) auto;\n        gap: 6px 12px;\n        margin-top: 12px;\n        align-items: center;\n      }\n      #tle-control-panel .tle-info-width-setting input { grid-column: 1 / -1; width: 100%; }\n      #tle-control-panel .tle-info-width-setting small { grid-column: 1 / -1; opacity: .65; }\n      #tle-control-panel [data-tle-compat-nav-opacity][hidden] { display: none !important; }\n\n      /* Optional packages are separate, theme-aware cards; actions stay in each card footer. */\n      #tle-control-panel .tle-optional-package-list {\n        display: grid;\n        gap: 12px;\n        min-width: 0;\n        margin-top: 12px;\n      }\n      #tle-control-panel .tle-optional-card {\n        display: grid;\n        grid-template-columns: minmax(0, 1fr);\n        gap: 9px;\n        min-width: 0;\n        padding: 12px;\n        border: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 70%, transparent);\n        border-radius: 12px;\n        background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 16%, transparent);\n      }\n      #tle-control-panel .tle-optional-card-header {\n        display: flex;\n        align-items: flex-start;\n        justify-content: space-between;\n        gap: 8px;\n        min-width: 0;\n      }\n      #tle-control-panel .tle-optional-heading-copy {\n        display: grid;\n        flex: 1 1 auto;\n        gap: 5px;\n        min-width: 0;\n      }\n      #tle-control-panel .tle-optional-title-line {\n        display: flex;\n        flex-wrap: wrap;\n        align-items: center;\n        gap: 5px 8px;\n        min-width: 0;\n      }\n      #tle-control-panel .tle-optional-title-line > strong {\n        min-width: 0;\n        font-size: .98em;\n        line-height: 1.35;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-optional-version {\n        display: block;\n        min-width: 0;\n        font-size: .78em;\n        line-height: 1.45;\n        opacity: .72;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-optional-summary {\n        display: block;\n        margin: 0;\n        font-size: .84em;\n        line-height: 1.45;\n        opacity: .78;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-optional-meta {\n        display: grid;\n        gap: 4px;\n        min-width: 0;\n        font-size: .78em;\n        line-height: 1.45;\n        opacity: .72;\n      }\n      #tle-control-panel .tle-optional-entry { display: block; overflow-wrap: anywhere; }\n      #tle-control-panel .tle-optional-more {\n        display: grid !important;\n        flex: 0 0 32px;\n        place-items: center;\n        width: 32px !important;\n        min-width: 32px !important;\n        height: 30px;\n        margin: 0 !important;\n        padding: 0 !important;\n        border-radius: 8px;\n      }\n      #tle-control-panel .tle-optional-status {\n        margin: 0;\n        padding: 7px 9px;\n        border-radius: 8px;\n        background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 18%, transparent);\n        font-size: .78em;\n        line-height: 1.4;\n        overflow-wrap: anywhere;\n      }\n      #tle-control-panel .tle-optional-card .tle-optional-actions {\n        display: flex !important;\n        flex-flow: row wrap !important;\n        align-items: center;\n        justify-content: flex-start;\n        gap: 7px;\n        min-width: 0;\n        padding-top: 8px;\n        border-top: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 55%, transparent);\n      }\n      #tle-control-panel .tle-optional-card .tle-optional-actions > .menu_button {\n        display: inline-flex !important;\n        flex: 0 0 auto;\n        align-items: center;\n        justify-content: center;\n        width: auto !important;\n        min-width: 0;\n        max-width: 100%;\n        margin: 0 !important;\n      }\n      #tle-control-panel .tle-optional-card .tle-optional-actions > .menu_button[hidden] {\n        display: none !important;\n      }\n      @media (max-width: 480px) {\n        #tle-control-panel .tle-optional-card { gap: 8px; padding: 10px; }\n        #tle-control-panel .tle-optional-card .tle-optional-actions { gap: 6px; }\n      }\n\n      \n      [data-tle-fold-wrapper] { width: 100%; }\n      [data-tle-fold-wrapper] > .inline-drawer-toggle { cursor: pointer; }\n      [data-tle-fold-wrapper] > .inline-drawer-content { min-width: 0; }\n      #tle-control-panel .tle-fold-options {\n        display: grid;\n        gap: 8px;\n        margin-top: 12px;\n      }\n      #tle-control-panel .tle-fold-options > strong {\n        margin-top: 5px;\n        font-size: .88em;\n        opacity: .72;\n      }\n\n      /* Mobile debugger uses native dialog Top Layer; its body scrolls independently. */\n      #tle-mobile-debugger {\n        position: fixed !important;\n        inset: calc(env(safe-area-inset-top, 0px) + 8px) 8px calc(env(safe-area-inset-bottom, 0px) + 8px) 8px !important;\n        width: min(920px, calc(100vw - 16px)) !important;\n        height: min(84dvh, 820px) !important;\n        max-width: calc(100vw - 16px) !important;\n        max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px) !important;\n        min-width: 0 !important;\n        min-height: 0 !important;\n        margin: auto !important;\n        padding: 0 !important;\n        display: none !important;\n        flex-direction: column !important;\n        background: #171518 !important;\n        color: #f2e9e8 !important;\n        border: 1px solid #75636b !important;\n        border-radius: 14px !important;\n        box-shadow: 0 8px 32px #0009 !important;\n        overflow: hidden !important;\n        font: 14px/1.45 system-ui, sans-serif !important;\n      }\n      #tle-mobile-debugger[open] { display: flex !important; }\n      #tle-mobile-debugger::backdrop { background: rgb(8 7 9 / 58%); }\n      #tle-mobile-debugger .tle-debug-head {\n        display: flex; flex: 0 0 auto; align-items: center; gap: 9px; padding: 12px;\n        border-bottom: 1px solid #51454a;\n      }\n      #tle-mobile-debugger .tle-debug-head span { opacity: .7; font-size: 12px; }\n      #tle-mobile-debugger .tle-debug-head button {\n        margin-left: auto; font-size: 24px; background: transparent;\n        color: inherit; border: 0; padding: 0 8px;\n      }\n      #tle-mobile-debugger .tle-debug-body {\n        display: flex; flex: 1 1 auto; min-height: 0; flex-direction: column;\n        gap: 9px; padding: 10px; overflow: auto; overscroll-behavior: contain;\n        -webkit-overflow-scrolling: touch;\n      }\n      #tle-mobile-debugger .tle-debug-hint { margin: 0; font-size: 12px; opacity: .75; }\n      #tle-mobile-debugger textarea {\n        width: 100%; min-height: 150px; max-height: 34vh; resize: vertical;\n        box-sizing: border-box; background: #242126; color: #f5eeee;\n        border: 1px solid #62545c; border-radius: 8px; padding: 10px;\n        font: 12px/1.5 ui-monospace, monospace;\n      }\n      #tle-mobile-debugger .tle-debug-actions { display: flex; flex-wrap: wrap; gap: 7px; flex: 0 0 auto; }\n      #tle-mobile-debugger button {\n        background: #393038; color: #f7eeee; border: 1px solid #796670;\n        border-radius: 7px; padding: 8px 10px; font-size: 12px;\n      }\n      #tle-mobile-debugger .tle-debug-label { font-weight: 650; font-size: 12px; opacity: .85; }\n      #tle-mobile-debugger pre {\n        margin: 0; min-height: 100px; max-height: 34vh; overflow: auto;\n        white-space: pre-wrap; overflow-wrap: anywhere; background: #100f12;\n        border: 1px solid #40383e; border-radius: 8px; padding: 10px;\n        font: 11px/1.5 ui-monospace, monospace; user-select: text;\n      }\n      @media (max-width: 480px) {\n        #tle-mobile-debugger {\n          width: calc(100vw - 16px) !important;\n          height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px) !important;\n          max-width: calc(100vw - 16px) !important;\n          max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px) !important;\n        }\n      }\n\n      \n/* Diagnostic escape hatch:\n   - fixed top-right only; never anchor critical controls in bottom corners.\n   - Popover Top Layer is preferred. Unsupported/failed Popover uses a document-root\n     fixed fallback, explicitly displayed by its data attribute.\n   - syncDiagnosticButtonPosition() writes measured VisualViewport offsets inline. */\n#tle-diagnostic-float {\n  position: fixed !important;\n  top: calc(env(safe-area-inset-top, 0px) + 52px) !important;\n  right: calc(env(safe-area-inset-right, 0px) + 12px) !important;\n  bottom: auto !important;\n  left: auto !important;\n  z-index: 2147483647 !important;\n  display: none;\n  place-items: center;\n  width: 42px !important;\n  min-width: 42px !important;\n  height: 42px !important;\n  min-height: 42px !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: 1px solid rgb(255 255 255 / 18%) !important;\n  border-radius: 50% !important;\n  box-sizing: border-box !important;\n  color: var(--SmartThemeBodyColor, #f4e9e2) !important;\n  background: rgb(42 31 35 / 96%) !important;\n  box-shadow: 0 3px 14px rgb(0 0 0 / 35%) !important;\n  -webkit-backdrop-filter: none !important;\n  backdrop-filter: none !important;\n  font-size: 16px !important;\n  line-height: 1 !important;\n  cursor: pointer !important;\n  touch-action: manipulation !important;\n  pointer-events: auto !important;\n  opacity: 1 !important;\n  visibility: visible !important;\n  transform: none !important;\n}\n#tle-diagnostic-float:popover-open { display: grid !important; }\n#tle-diagnostic-float[data-tle-positioning=\"fixed-document-root-fallback\"] { display: grid !important; }\n#tle-diagnostic-float:active { transform: scale(.94) !important; }\n\n/* All TLE-owned panel roots use the tle-* ID namespace. Quick UI panels\n   expose data-tle-quick-panel, and Information Station uses its own root class.\n   This changes button text only; parent flex/grid wrapping remains untouched. */\n      [id^='tle-'] .menu_button,\n      [data-tle-quick-panel] .menu_button,\n      .tle-sidebar-info .menu_button,\n      #tle-mobile-hamburger.menu_button,\n      #tle-navigation-dock-toggle.menu_button,\n      #tle-chat-shortcut.menu_button,\n      #tle-chat-tools-toggle.menu_button,\n      #tle-scroll-bottom.menu_button,\n      #tle-diagnostic-float.menu_button {\n        white-space: nowrap;\n      }\n\n      /* Hide in place: TT owns parameter parents, order and source visibility. */\n      [data-tle-preset-folded] { display: none !important; }\n\n      /* Search is a centered modal; the rail always keeps its navigation and information visible. */\n\n\n\n\n/* Shared TLE drawer contract.\n   Keep every TLE-owned drawer at its final position; only opacity may animate.\n   This overrides Tavern's native drawer transform/transition in both states. */\n@keyframes tle-drawer-surface-enter {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}\n[id^='tle-'].drawer-content {\n  transition: none !important;\n  transform: none !important;\n  translate: none !important;\n}\n[id^='tle-'].drawer-content:not(.openDrawer) {\n  animation: none !important;\n}\n[id^='tle-'].drawer-content.openDrawer {\n  animation: tle-drawer-surface-enter 140ms cubic-bezier(.2, .8, .2, 1) both !important;\n}\n@media (prefers-reduced-motion: reduce) {\n  [id^='tle-'].drawer-content.openDrawer { animation: none !important; }\n}\n\n/* Stable 0.3.369 host-native inline-drawer structure and presentation. */\n\n/* Native inline-drawer markup below intentionally inherits the host's Stable drawer styling. */\n      #tle-control-panel .tle-action[data-tle-action=\"emergency-restore\"] {\n  border-color: var(--toast-error, #a44);\n}\nbody[data-tle-compat-panel-bg][data-tle-compat-panel-bg-mode=\"custom\"] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {\n  background-color: var(--tle-compat-panel-bg-custom, #282027) !important;\n}\n";
  (hostDocument.head || hostDocument.documentElement).appendChild(style);
  style.textContent += '\nbody[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content[hidden],\n#tle-control-panel[hidden] { display: none !important; }\n#tle-control-panel.openDrawer:not([hidden]) { display: flex !important; }\n';

  const panel = makeNode(hostDocument, 'section', 'drawer-content tle-v3-engine-panel');
  panel.hidden = true;
  panel.id = 'tle-control-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'false');
  panel.setAttribute('aria-label', 'TLE 控制中心');
  panel.dataset.tleEnginePanel = '';

  const header = makeNode(hostDocument, 'header', 'tle-v3-engine-panel-header tle-header');
  const heading = hostDocument.createElement('div');
  heading.append(
    makeNode(hostDocument, 'h2', 'tle-title', 'Tavern Layout Engine'),
    makeNode(hostDocument, 'small', 'tle-muted tle-author-credit', '作者：小松鼠 & ChatGPT（小松7）'),
  );
  const closeButton = makeNode(hostDocument, 'button', 'menu_button menu_button_icon');
  closeButton.type = 'button';
  closeButton.dataset.tleEngineClose = '';
  closeButton.setAttribute('aria-label', '关闭 TLE 控制中心');
  closeButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
  header.append(heading, closeButton);

  const summary = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-summary');
  const coreStat = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-stat');
  coreStat.append(makeNode(hostDocument, 'small', '', 'Core 版本'));
  const coreVersion = makeNode(hostDocument, 'strong', '', '读取中…');
  coreStat.appendChild(coreVersion);
  const apiStat = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-stat');
  apiStat.append(makeNode(hostDocument, 'small', '', 'Runtime API'));
  const apiVersion = makeNode(hostDocument, 'strong', '', 'v3');
  apiStat.appendChild(apiVersion);
  const loaderStat = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-stat');
  loaderStat.append(makeNode(hostDocument, 'small', '', 'Loader'));
  const loaderVersion = makeNode(hostDocument, 'strong', '', 'Remote Loader 管理');
  loaderStat.appendChild(loaderVersion);
  summary.append(coreStat, apiStat, loaderStat);

  function makeInlineDrawer(className, headingContent, expanded = false) {
    const drawer = makeNode(hostDocument, 'div', ['inline-drawer', className].filter(Boolean).join(' '));
    const heading = makeNode(hostDocument, 'div', 'inline-drawer-toggle inline-drawer-header interactable');
    heading.tabIndex = 0;
    heading.setAttribute('role', 'button');
    heading.setAttribute('aria-expanded', String(Boolean(expanded)));
    if (Array.isArray(headingContent)) heading.append(...headingContent);
    else if (headingContent) heading.appendChild(headingContent);
    const icon = makeNode(hostDocument, 'div', [
      'fa-solid',
      expanded ? 'fa-circle-chevron-up' : 'fa-circle-chevron-down',
      'inline-drawer-icon',
      expanded ? 'up' : 'down',
      'interactable',
    ].join(' '));
    icon.setAttribute('aria-hidden', 'true');
    heading.appendChild(icon);
    const content = makeNode(hostDocument, 'div', 'inline-drawer-content');
    content.style.display = expanded ? 'block' : 'none';

    const setOpen = value => {
      const next = Boolean(value);
      content.style.display = next ? 'block' : 'none';
      heading.setAttribute('aria-expanded', String(next));
      icon.classList.toggle('fa-circle-chevron-up', next);
      icon.classList.toggle('fa-circle-chevron-down', !next);
      icon.classList.toggle('up', next);
      icon.classList.toggle('down', !next);
      return next;
    };
    const toggle = () => setOpen(content.style.display !== 'block');
    heading.addEventListener('click', event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      toggle();
    });
    heading.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      toggle();
    });

    drawer.append(heading, content);
    return Object.freeze({ drawer, heading, content, icon, setOpen, get isOpen() { return content.style.display === 'block'; } });
  }

  const updateSection = makeNode(hostDocument, 'section', 'tle-section');
  const updateHeading = makeNode(hostDocument, 'span', 'tle-update-heading');
  const updateTitle = makeNode(hostDocument, 'b', '', '版本与更新');
  const updateSummary = makeNode(hostDocument, 'span', 'tle-update-summary', '等待 Loader 连接');
  const updateAlert = makeNode(hostDocument, 'span', 'tle-update-alert', '可更新');
  updateAlert.hidden = true;
  updateHeading.append(updateTitle, updateSummary, updateAlert);
  const updateDrawer = makeInlineDrawer('tle-v3-engine-panel-update-details', updateHeading, false);
  updateDrawer.drawer.dataset.tleUpdateSection = '';
  updateDrawer.drawer.dataset.tleEngineSection = 'updates';
  const updateGrid = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-update-grid tle-update-content');
  function makeUpdateRow(labelText, key) {
    const row = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-update-row');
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
  const updateAutoLabel = makeNode(hostDocument, 'label', 'tle-v3-engine-panel-setting tle-row tle-update-toggle');
  const updateAutoInput = hostDocument.createElement('input');
  updateAutoInput.type = 'checkbox';
  updateAutoInput.dataset.tleUpdateAuto = '';
  updateAutoLabel.append(updateAutoInput, makeNode(hostDocument, 'span', '', '自动安装已验证的更新（仅 Stable Loader）'));
  updateGrid.appendChild(updateAutoLabel);
  const updatePolicy = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-update-policy tle-update-policy',
    'Stable Loader 支持自动更新；Test Loader 使用手动确认。Bootstrap 1.0.6 为固定契约。');
  updatePolicy.dataset.tleUpdatePolicy = '';
  const updateStatus = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-update-status', '正在读取 Loader 状态…');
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
  const stopTestButton = makeNode(hostDocument, 'button', 'menu_button tle-action', '停止 Test 并恢复酒馆原始布局');
  stopTestButton.type = 'button';
  stopTestButton.dataset.tleTestStop = '';
  updateActions.appendChild(stopTestButton);
  updateGrid.append(updatePolicy, updateStatus, updateActions);
  updateDrawer.content.appendChild(updateGrid);
  updateSection.appendChild(updateDrawer.drawer);

  const homeSection = makeNode(hostDocument, 'section', 'tle-section');
  homeSection.appendChild(makeNode(hostDocument, 'h3', '', '首页功能'));
  const recordPreviewSetting = makeNode(hostDocument, 'label', 'tle-v3-engine-panel-setting');
  const recordPreviewInput = hostDocument.createElement('input');
  recordPreviewInput.type = 'checkbox';
  recordPreviewInput.dataset.tleSetting = 'record-preview-enabled';
  recordPreviewSetting.append(recordPreviewInput, makeNode(hostDocument, 'span', '', '启用记录预览'));
  const recordPreviewHint = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-hint',
    '默认开启。关闭后仅停用首页记录预览，不删除记录、聊天文件或角色数据。');
  homeSection.append(recordPreviewSetting, recordPreviewHint);

  const navigationSection = makeNode(hostDocument, 'section', 'tle-section');
  navigationSection.appendChild(makeNode(hostDocument, 'h3', '', '侧边导航'));
  const navigationField = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-field');
  const navigationLabel = makeNode(hostDocument, 'label', '', '导航显示模式');
  const navigationMode = hostDocument.createElement('select');
  navigationMode.classList.add('tle-section-select');
  navigationMode.dataset.tleEngineNavigationMode = '';
  for (const [value, label] of [
    ['icons', '仅图标'],
    ['labels', '图标 + 文字'],
    ['info', '信息站'],
  ]) {
    const option = hostDocument.createElement('option');
    option.value = value;
    option.textContent = label;
    navigationMode.appendChild(option);
  }
  navigationLabel.htmlFor = 'tle-v3-engine-navigation-mode';
  navigationMode.id = 'tle-v3-engine-navigation-mode';
  navigationField.append(navigationLabel, navigationMode);
  navigationSection.appendChild(navigationField);
  function makeNavigationSetting(key, labelText) {
    const label = makeNode(hostDocument, 'label', 'tle-v3-engine-panel-setting');
    const input = hostDocument.createElement('input');
    input.type = 'checkbox';
    input.dataset.tleSetting = key;
    label.append(input, makeNode(hostDocument, 'span', '', labelText));
    return { label, input };
  }
  const navigationSettings = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-settings');
  const pcHamburgerSetting = makeNavigationSetting('pc-hamburger', 'PC 显示折叠按钮');
  const globalSearchSetting = makeNavigationSetting('global-search', '启用整理侠导航入口');
  const edgeSwipeSetting = makeNavigationSetting('nav-edge-swipe', '启用侧边缘滑动');
  for (const item of [pcHamburgerSetting, globalSearchSetting, edgeSwipeSetting]) navigationSettings.appendChild(item.label);
  navigationSection.appendChild(navigationSettings);
  const navWidthField = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-field tle-info-width-setting');
  const navWidthLabel = makeNode(hostDocument, 'label', '', '文字模式导航宽度');
  const navWidthInput = hostDocument.createElement('input');
  navWidthInput.type = 'range';
  navWidthInput.min = '160';
  navWidthInput.max = '420';
  navWidthInput.step = '1';
  navWidthInput.dataset.tleSetting = 'nav-width';
  const navWidthOutput = hostDocument.createElement('output');
  navWidthOutput.textContent = '220px';
  navWidthField.append(navWidthLabel, makeNode(hostDocument, 'div', 'tle-v3-engine-panel-range'));
  navWidthField.lastElementChild.append(navWidthInput, navWidthOutput);
  navigationSection.appendChild(navWidthField);

  const informationSection = makeNode(hostDocument, 'section', 'tle-section');
  informationSection.appendChild(makeNode(hostDocument, 'h3', '', '信息站项目设置'));
  const informationSettings = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-info-settings tle-info-settings');
  const informationSettingRows = new Map();
  const informationProviders = [
    ['preset', '当前预设', true],
    ['api', 'API 连接与模型', true],
    ['reasoning', '当前推理格式', true],
    ['world-info', '全局世界书', true],
    ['theme', '当前 UI 主题', true],
    ['character', '当前角色', true],
    ['character-world-book', '当前角色世界书', false],
  ];
  for (const [id, labelText, supportsQuick] of informationProviders) {
    const row = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-info-row tle-info-setting');
    row.dataset.tleInfoSetting = id;
    row.appendChild(makeNode(hostDocument, 'span', '', labelText));
    const rowControls = {};
    for (const [key, caption] of [['visible', '显示'], ['quick', '快切'], ['jump', '跳转']]) {
      const label = makeNode(hostDocument, 'label', 'tle-v3-engine-panel-info-option');
      const input = hostDocument.createElement('input');
      input.type = 'checkbox';
      input.dataset.tleInfoId = id;
      input.dataset.tleInfoOption = key;
      if (key === 'quick' && !supportsQuick) {
        input.disabled = true;
        input.title = '当前角色世界书仅支持跳转';
      }
      label.append(input, makeNode(hostDocument, 'small', '', caption));
      row.appendChild(label);
      rowControls[key] = input;
    }
    informationSettings.appendChild(row);
    informationSettingRows.set(id, rowControls);
  }
  informationSection.appendChild(informationSettings);
  const informationHint = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-hint',
    '每个项目独立控制显示、快切和原生面板跳转；当前角色世界书不支持快切。');
  informationHint.dataset.tleInfoHint = '';
  informationSection.appendChild(informationHint);
  const companionActions = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-actions tle-action-group');
  for (const [action, labelText] of [['new', '配套侠 · 保存当前'], ['manage', '配套侠 · 管理方案']]) {
    const button = makeNode(hostDocument, 'button', 'menu_button tle-action', labelText);
    button.type = 'button';
    button.dataset.tleCompanionOpen = action;
    companionActions.appendChild(button);
  }
  informationSection.appendChild(companionActions);

  const chatSection = makeNode(hostDocument, 'section', 'tle-section');
  chatSection.appendChild(makeNode(hostDocument, 'h3', '', '聊天功能'));
  function makeSetting(key, labelText) {
    const label = makeNode(hostDocument, 'label', 'tle-v3-engine-panel-setting');
    const input = hostDocument.createElement('input');
    input.type = 'checkbox';
    input.dataset.tleSetting = key;
    label.append(input, makeNode(hostDocument, 'span', '', labelText));
    return { label, input };
  }
  const chatToolsSetting = makeSetting('chat-tools-enabled', '启用会话侠');
  const chatToolsHint = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-hint', '关闭后隐藏会话侠入口，并同时关闭伪装侠');
  chatSection.append(chatToolsSetting.label, chatToolsHint);
  const chatShortcutField = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-field');
  const chatShortcutHeading = makeNode(hostDocument, 'div', 'tle-select-heading');
  const chatShortcutLabel = makeNode(hostDocument, 'label', '', '快捷聊天按钮点击后的目标');
  const chatShortcutDestination = hostDocument.createElement('select');
  chatShortcutDestination.classList.add('tle-section-select');
  chatShortcutDestination.id = 'tle-v3-engine-chat-shortcut-destination';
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
  chatShortcutHeading.appendChild(chatShortcutLabel);
  chatShortcutField.append(chatShortcutHeading, chatShortcutDestination);
  chatSection.appendChild(chatShortcutField);
  const chatShortcutHint = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-hint',
    '当前聊天模式只关闭抽屉和面板；欢迎界面模式会调用酒馆原生关闭聊天操作，不会删除聊天记录。');
  chatSection.appendChild(chatShortcutHint);
  const chatSettings = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-settings');
  const maskSetting = makeSetting('mask-hero-enabled', '伪装侠');
  const quickActionsSetting = makeSetting('chat-quick-actions-enabled', '会话侠快捷操作');
  const scrollSetting = makeSetting('scroll-bottom-enabled', '回底侠');
  const fadeSetting = makeSetting('chat-fade-enabled', '渐隐侠');
  const fadePaddingSetting = makeSetting('chat-fade-bottom-padding', '渐隐侠底部留白');
  for (const item of [maskSetting, quickActionsSetting, scrollSetting, fadeSetting, fadePaddingSetting]) chatSettings.appendChild(item.label);
  chatSection.appendChild(chatSettings);
  const fadeStatus = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-hint', '');
  fadeStatus.dataset.tleFadeStatus = '';
  chatSection.appendChild(fadeStatus);

  const foldSection = makeNode(hostDocument, 'section', 'tle-section');
  foldSection.appendChild(makeNode(hostDocument, 'h3', '', '折叠侠设置'));
  const foldMasterLabel = makeNode(hostDocument, 'label', 'tle-v3-engine-panel-setting');
  const foldMasterInput = hostDocument.createElement('input');
  foldMasterInput.type = 'checkbox';
  foldMasterInput.dataset.tleFoldMaster = '';
  foldMasterLabel.append(foldMasterInput, makeNode(hostDocument, 'span', '', '启用折叠侠'));
  foldSection.appendChild(foldMasterLabel);
  const foldHint = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-hint',
    '仅为勾选区域增加酒馆原生折叠标题，不修改内部控件值、事件或设置逻辑。');
  foldHint.dataset.tleFoldHint = '';
  foldSection.appendChild(foldHint);
  const foldGroups = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-fold-groups tle-fold-options');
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
    const group = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-fold-group');
    group.appendChild(makeNode(hostDocument, 'strong', '', groupTitle));
    const settings = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-settings');
    for (const [key, labelText] of entries) {
      const label = makeNode(hostDocument, 'label', 'tle-v3-engine-panel-setting');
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
  layoutSection.appendChild(makeNode(hostDocument, 'h3', '', '布局模块'));
  const presetLayoutRow = makeNode(hostDocument, 'div', 'tle-row');
  presetLayoutRow.append(makeNode(hostDocument, 'span', '', '预设双栏工作区'));
  const presetLayoutStatus = makeNode(hostDocument, 'span', 'tle-v3-engine-panel-layout-status', '等待预设面板');
  presetLayoutStatus.dataset.tleLayoutPresetStatus = '';
  presetLayoutRow.appendChild(presetLayoutStatus);
  const characterLayoutRow = makeNode(hostDocument, 'div', 'tle-row');
  characterLayoutRow.append(makeNode(hostDocument, 'span', '', '角色浏览 / 编辑双栏'));
  const characterLayoutStatus = makeNode(hostDocument, 'span', 'tle-v3-engine-panel-layout-status', '等待角色面板');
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
      version: 'v1.88.7',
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
    }
  });

  const optionalSection = makeNode(hostDocument, 'section', 'tle-section');
  const optionalHint = makeNode(hostDocument, 'small', 'tle-muted',
    '仅在此处手动安装、启用、停用或卸载；两个脚本相互独立。卸载不会主动清除脚本保存的壁纸绑定、字体或主题数据。');
  optionalSection.appendChild(optionalHint);
  const optionalList = makeNode(hostDocument, 'div', 'tle-optional-package-list');
  const optionalCards = new Map();
  const optionalDefinitions = [
    { key: 'theme-wallpaper', kind: 'wallpaper', details: OPTIONAL_DISPLAY.wallpaper },
    { key: 'freesia-override', kind: 'override', details: OPTIONAL_DISPLAY.override },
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

  function openOptionalDetails(key, trigger) {
    const details = OPTIONAL_DISPLAY[key === 'theme-wallpaper' ? 'wallpaper' : 'override'];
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
  const compatibilityHeading = makeNode(hostDocument, 'b', '', '宿主兼容性修复');
  const compatibilityDrawer = makeInlineDrawer('tle-v3-engine-panel-compat-details', compatibilityHeading, false);
  const compatibilityHint = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-hint',
    '所有修复默认关闭。只在遇到对应宿主或主题问题时单独开启；关闭或卸载 Core 会恢复原有 DOM/CSS 状态。');
  compatibilityHint.dataset.tleCompatHint = '';
  const compatibilityGroups = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-compat-groups');
  const compatibilityInputs = new Map();
  const compatibilityOutputs = new Map();

  function makeCompatibilityCheckbox(key, labelText, helpText) {
    const wrapper = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-compat-setting');
    const label = makeNode(hostDocument, 'label', 'tle-v3-engine-panel-setting');
    const input = hostDocument.createElement('input');
    input.type = 'checkbox';
    input.dataset.tleCompatSetting = key;
    label.append(input, makeNode(hostDocument, 'span', '', labelText));
    wrapper.append(label, makeNode(hostDocument, 'small', '', helpText));
    compatibilityInputs.set(key, input);
    return wrapper;
  }

  function makeCompatibilityField(key, labelText, inputType, value, helpText) {
    const wrapper = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-compat-setting');
    const label = makeNode(hostDocument, 'label', '', labelText);
    const field = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-compat-field');
    const input = hostDocument.createElement('input');
    input.type = inputType;
    input.value = value;
    input.dataset.tleCompatSetting = key;
    field.appendChild(input);
    wrapper.append(label, field, makeNode(hostDocument, 'small', '', helpText));
    compatibilityInputs.set(key, input);
    return { wrapper, field, input };
  }

  function addCompatibilityGroup(title) {
    const group = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-compat-group');
    group.appendChild(makeNode(hostDocument, 'strong', '', title));
    compatibilityGroups.appendChild(group);
    return group;
  }

  const layerGroup = addCompatibilityGroup('层级与聊天结构');
  layerGroup.appendChild(makeCompatibilityCheckbox(
    'layerRepair', '层级修复',
    '修正酒馆顶栏、侧栏、弹窗与抽屉之间的 z-index 冲突。'
  ));
  layerGroup.appendChild(makeCompatibilityCheckbox(
    'structureRepair', '聊天结构修复（仅当前会话）',
    '将 #chat 与 #form_sheld 恢复为 #sheld 下的正常布局项；切换 UI 主题后自动关闭。'
  ));

  const navigationGroup = addCompatibilityGroup('导航兼容');
  navigationGroup.appendChild(makeCompatibilityCheckbox(
    'navigationRepair', '导航点击区域与图标修复',
    '修复主题对原生导航按钮尺寸、图标可见性和点击区域的覆盖。'
  ));
  const opacityField = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-compat-setting');
  opacityField.appendChild(makeNode(hostDocument, 'label', '', '导航图标透明度'));
  const opacityRow = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-compat-range');
  const opacityInput = hostDocument.createElement('input');
  opacityInput.type = 'range';
  opacityInput.min = '0.4';
  opacityInput.max = '1';
  opacityInput.step = '0.05';
  opacityInput.value = '0.7';
  opacityInput.dataset.tleCompatSetting = 'navIconOpacity';
  const opacityOutput = makeNode(hostDocument, 'output', '', '0.70');
  opacityRow.append(opacityInput, opacityOutput);
  opacityField.appendChild(opacityRow);
  opacityField.appendChild(makeNode(hostDocument, 'small', '', '仅在启用导航兼容修复时生效。'));
  navigationGroup.appendChild(opacityField);
  compatibilityInputs.set('navIconOpacity', opacityInput);
  compatibilityOutputs.set('navIconOpacity', opacityOutput);

  const appearanceGroup = addCompatibilityGroup('侧栏外观');
  appearanceGroup.appendChild(makeCompatibilityCheckbox(
    'panelBackground', 'TLE 面板不透明背景',
    '只影响 TLE 导航栏和控制中心，不修改聊天区或其他插件面板。'
  ));
  const backgroundMode = hostDocument.createElement('select');
  backgroundMode.classList.add('tle-section-select');
  backgroundMode.dataset.tleCompatSetting = 'panelBackgroundMode';
  for (const [value, label] of [['smart', '跟随主题智能背景'], ['custom', '自定义纯色']]) {
    const option = hostDocument.createElement('option');
    option.value = value;
    option.textContent = label;
    backgroundMode.appendChild(option);
  }
  const backgroundModeField = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-compat-setting');
  backgroundModeField.append(
    makeNode(hostDocument, 'label', '', '面板背景模式'),
    backgroundMode,
  );
  appearanceGroup.appendChild(backgroundModeField);
  compatibilityInputs.set('panelBackgroundMode', backgroundMode);

  const backgroundColor = makeCompatibilityField(
    'panelBackgroundColor', '自定义背景颜色', 'color', '#282027',
    '仅在选择「自定义纯色」时使用。'
  );
  appearanceGroup.appendChild(backgroundColor.wrapper);

  appearanceGroup.appendChild(makeCompatibilityCheckbox(
    'navTextEnabled', '侧栏文字颜色覆盖',
    '只修改导航标签与信息站文字，不改变图标和原生控件颜色。'
  ));
  const navTextColor = makeCompatibilityField(
    'navTextColor', '侧栏文字颜色', 'color', '#ffffff',
    '仅在启用侧栏文字颜色覆盖时使用。'
  );
  appearanceGroup.appendChild(navTextColor.wrapper);

  compatibilityDrawer.content.append(compatibilityHint, compatibilityGroups);
  compatibilitySection.appendChild(compatibilityDrawer.drawer);

  const engineStateSection = makeNode(hostDocument, 'section', 'tle-section');
  const engineStateRow = makeNode(hostDocument, 'div', 'tle-row');
  const coreSafetyStatus = makeNode(hostDocument, 'span', 'tle-muted', 'Core 功能包正常运行。');
  coreSafetyStatus.dataset.tleStatus = '';
  engineStateRow.append(makeNode(hostDocument, 'strong', '', '引擎状态'), coreSafetyStatus);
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
  engineStateSection.append(engineStateRow, coreSafetyHint, coreSafetyActions);

  const diagnosticsSection = makeNode(hostDocument, 'section', 'tle-section');
  const diagnosticsHeading = makeNode(hostDocument, 'b', '', '引擎体检仪');
  const diagnosticsDrawer = makeInlineDrawer('tle-v3-engine-panel-diagnostics-details', diagnosticsHeading, false);
  diagnosticsDrawer.drawer.dataset.tleEngineSection = 'diagnostics';
  const diagnosticsHint = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-hint',
    '诊断模式默认关闭；启用后才会监听错误，并在内存中保留最近 30 条脱敏记录。性能采样必须手动开始和停止。');
  const diagnosticsGroups = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-diagnostics-groups');
  const diagnosticModeLabel = makeNode(hostDocument, 'label', 'tle-v3-engine-panel-setting');
  const diagnosticModeInput = hostDocument.createElement('input');
  diagnosticModeInput.type = 'checkbox';
  diagnosticModeInput.dataset.tleDiagnosticEnabled = '';
  diagnosticModeLabel.append(diagnosticModeInput, makeNode(hostDocument, 'span', '', '启用错误诊断模式'));
  const diagnosticsStatus = makeNode(hostDocument, 'small', 'tle-v3-engine-panel-hint');
  diagnosticsStatus.dataset.tleDiagnosticsStatus = '';
  const diagnosticsActions = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-diagnostics-actions');
  const diagnosticButtons = [
    ['copy-diagnostic', '复制诊断报告'],
    ['open-debugger', '打开调试台'],
    ['clear-diagnostic-errors', '清空错误记录'],
    ['start-performance-sample', '开始性能采样'],
    ['stop-performance-sample', '停止并导出性能报告'],
  ];
  const diagnosticActionButtons = new Map();
  for (const [action, label] of diagnosticButtons) {
    const button = makeNode(hostDocument, 'button', 'menu_button tle-action', label);
    button.type = 'button';
    button.dataset.tleDiagnosticsAction = action;
    diagnosticsActions.appendChild(button);
    diagnosticActionButtons.set(action, button);
  }
  const diagnosticErrorSummary = makeNode(hostDocument, 'b', '', '错误记录（0）');
  const diagnosticErrorDrawer = makeInlineDrawer('tle-v3-engine-panel-diagnostics-error-details', diagnosticErrorSummary, false);
  const diagnosticErrorList = makeNode(hostDocument, 'ol', 'tle-v3-engine-panel-diagnostics-errors');
  diagnosticErrorList.dataset.tleDiagnosticsErrors = '';
  diagnosticErrorDrawer.content.appendChild(diagnosticErrorList);

  const diagnosticDebuggerSummary = makeNode(hostDocument, 'b', '', '报告输出 / 调试台');
  const diagnosticDebuggerDrawer = makeInlineDrawer('tle-v3-engine-panel-diagnostics-debugger', diagnosticDebuggerSummary, false);
  const diagnosticOutput = hostDocument.createElement('textarea');
  diagnosticOutput.readOnly = true;
  diagnosticOutput.rows = 8;
  diagnosticOutput.spellcheck = false;
  diagnosticOutput.className = 'text_pole textarea_compact tle-v3-engine-panel-diagnostics-output';
  diagnosticOutput.dataset.tleDiagnosticsOutput = '';
  diagnosticOutput.placeholder = '诊断报告或性能报告会在此处提供；如果浏览器不允许自动复制，可在这里手动选择复制。';
  diagnosticDebuggerDrawer.content.appendChild(diagnosticOutput);

  const hostEnvironmentHeading = makeNode(hostDocument, 'strong', '', '宿主环境');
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
    diagnosticsActions,
    diagnosticErrorDrawer.drawer,
    diagnosticDebuggerDrawer.drawer,
    hostEnvironmentHeading,
    iframeHostRow,
    mainDocumentRow,
  );
  diagnosticsDrawer.content.append(diagnosticsHint, diagnosticsGroups);
  diagnosticsSection.appendChild(diagnosticsDrawer.drawer);

  const moduleHealthSummary = makeNode(hostDocument, 'small', 'tle-module-health-summary', '等待读取');
  moduleHealthSummary.dataset.tleModuleHealthSummary = '';
  const moduleTitle = makeNode(hostDocument, 'b', '', '模块内部版本');
  const moduleHealthDrawer = makeInlineDrawer('tle-v3-engine-panel-module-details', [moduleTitle, moduleHealthSummary], false);
  moduleHealthDrawer.drawer.dataset.tleEngineSection = 'module-versions';
  const moduleHealth = makeNode(hostDocument, 'div', 'tle-module-health');
  moduleHealth.dataset.tleModuleHealth = '';
  const modules = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-modules');
  modules.dataset.tleModuleHealthItems = '';
  const moduleActions = makeNode(hostDocument, 'div', 'tle-action-group');
  const refreshButton = makeNode(hostDocument, 'button', 'menu_button tle-action', '刷新模块状态');
  refreshButton.type = 'button';
  refreshButton.dataset.tleEngineRefresh = '';
  const updateButton = makeNode(hostDocument, 'button', 'menu_button tle-action', '检查并修复功能包');
  updateButton.type = 'button';
  updateButton.dataset.tleEngineUpdate = '';
  moduleActions.append(refreshButton, updateButton);
  const moduleUpdated = makeNode(hostDocument, 'p', 'tle-muted',
    '显示当前更新通道的独立功能包及子模块内部版本；只读检查，不执行启停或设置操作。');
  moduleUpdated.dataset.tleModuleHealthUpdated = '';
  moduleHealthDrawer.content.append(modules, moduleActions, moduleUpdated);
  moduleHealth.appendChild(moduleHealthDrawer.drawer);
  updateGrid.appendChild(moduleHealth);

  const status = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-status tle-muted');
  status.setAttribute('role', 'status');
  const footer = makeNode(hostDocument, 'footer', 'tle-muted tle-author-credit');
  footer.setAttribute('aria-label', 'TLE 作者署名');
  footer.appendChild(makeNode(hostDocument, 'small', '', '小松鼠 & ChatGPT（小松7） · Tavern Layout Engine'));
  summary.hidden = true;
  function wrapSectionInDrawer(section, key, title, expanded = false) {
    const disclosure = makeInlineDrawer(
      'tle-v3-engine-panel-' + key + '-details',
      makeNode(hostDocument, 'b', '', title),
      expanded,
    );
    disclosure.drawer.dataset.tleEngineSection = key;
    for (const child of [...section.childNodes]) {
      if (child.nodeType === 1 && child.tagName === 'H3') continue;
      disclosure.content.appendChild(child);
    }
    section.replaceChildren(disclosure.drawer);
    return disclosure;
  }
  wrapSectionInDrawer(chatSection, 'chat', '聊天界面功能', true);
  wrapSectionInDrawer(informationSection, 'information', '侧栏信息站设置', false);
  wrapSectionInDrawer(foldSection, 'fold', '折叠侠设置', false);
  wrapSectionInDrawer(optionalSection, 'optional', '可选功能包', false);
  panel.append(
    header,
    updateSection,
    engineStateSection,
    homeSection,
    navigationSection,
    informationSection,
    chatSection,
    foldSection,
    layoutSection,
    optionalSection,
    compatibilitySection,
    diagnosticsSection,
    status,
    footer,
  );

  let destroyed = false;
  let busy = false;
  let lease = null;
  const unmount = uiRoot.mountToBody(panel);
  const unregisterSurface = surfaces.register('engine-hub', panel);
  const unregisterRoute = router.register('engine-hub', () => isDrawerOpen() ? close() : open());
  const unregisterNavigation = navigation.register({
    id: 'engine-hub',
    label: 'TLE 控制中心',
    icon: 'tle-engine-mark',
    routeId: 'engine-hub',
    order: 5,
    placement: 'after-info',
  });

  function getLoaderLabel() {
    return options.updateManagement?.getStatus?.()?.loaderLabel || '未连接';
  }

  function refreshUpdateManagement() {
    if (destroyed) return false;
    const updateState = options.updateManagement?.getStatus?.() || null;
    updateCoreVersion.textContent = updateState?.coreVersion ? 'v' + updateState.coreVersion : '未识别';
    updateSummary.textContent = updateState?.coreVersion
      ? 'v' + updateState.coreVersion + ' · ' + (updateState.channel === 'test' ? 'Test 通道' : 'Stable 通道')
      : '等待 Loader 连接';
    updateAlert.hidden = updateState?.updateAvailable !== true;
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
    loaderVersion.textContent = getLoaderLabel();
    return true;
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
    if (!list.length) {
      modules.appendChild(makeNode(hostDocument, 'div', 'tle-v3-engine-panel-status', '当前尚未读取到功能包状态。'));
      return;
    }
    for (const item of list) {
      const row = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-module tle-module-health-row');
      const copy = hostDocument.createElement('div');
      const label = makeNode(hostDocument, 'strong', '', item.id || 'unknown');
      const meta = makeNode(hostDocument, 'small', '', [
        item.version ? 'v' + item.version : '',
        item.enabled === false ? '已停用' : '',
      ].filter(Boolean).join(' · ') || '版本信息未提供');
      copy.append(label, meta);
      const state = makeNode(hostDocument, 'span', '', item.status || (item.enabled === false ? 'inactive' : 'unknown'));
      row.append(copy, state);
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

  function refreshSettings() {
    const navigationState = options.getModuleAPI?.('navigation')?.getStatus?.();
    pcHamburgerSetting.input.checked = typeof navigationState?.pcHamburgerEnabled === 'boolean'
      ? navigationState.pcHamburgerEnabled : readLegacyBoolean('tle.pcHamburgerEnabled', false);
    globalSearchSetting.input.checked = typeof navigationState?.globalSearchEnabled === 'boolean'
      ? navigationState.globalSearchEnabled : readLegacyBoolean('tle.globalSearch.enabled', true);
    edgeSwipeSetting.input.checked = typeof navigationState?.edgeSwipeEnabled === 'boolean'
      ? navigationState.edgeSwipeEnabled : readLegacyBoolean('tle.navigation.edgeSwipe', false);
    const width = Number(navigationState?.railWidth) || Number(hostWindow.localStorage.getItem('tle.sidebarInfo.navWidth')) || 220;
    navWidthInput.value = String(Math.min(420, Math.max(160, width)));
    navWidthOutput.textContent = navWidthInput.value + 'px';
    navWidthInput.disabled = navigationMode.value === 'icons';

    const chatToolsState = options.chatTools?.getStatus?.();
    chatShortcutDestination.value = chatToolsState?.chatShortcutDestination === 'welcome'
      ? 'welcome' : 'chat';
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
      controls.quick.disabled = !available || id === 'character-world-book';
      controls.jump.disabled = !available;
    }
    informationHint.textContent = informationApi
      ? '每个项目独立控制显示、快切和原生面板跳转；当前角色世界书不支持快切。'
      : '信息站功能包尚未就绪；启动后可读取并修改各项目设置。';

    const galleryHomeApi = options.getModuleAPI?.('gallery.home');
    recordPreviewInput.checked = readLegacyBoolean('tle.home.recordPreview.enabled', true);
    recordPreviewInput.disabled = typeof galleryHomeApi?.setEnabled !== 'function';
    recordPreviewHint.textContent = galleryHomeApi
      ? '默认开启。关闭后仅停用首页记录预览，不删除记录、聊天文件或角色数据。'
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
      ? '仅为勾选区域增加酒馆原生折叠标题，不修改内部控件值、事件或设置逻辑。'
      : '折叠侠服务尚未就绪；当前不能修改折叠设置。';

    const compatibilityState = options.hostCompatibility?.getStatus?.() || null;
    const compatibilitySettings = compatibilityState?.settings || {};
    for (const key of ['layerRepair', 'navigationRepair', 'structureRepair', 'panelBackground', 'navTextEnabled']) {
      const input = compatibilityInputs.get(key);
      if (input) input.checked = compatibilitySettings[key] === true;
    }
    for (const key of ['panelBackgroundMode', 'panelBackgroundColor', 'navTextColor']) {
      const input = compatibilityInputs.get(key);
      if (input) input.value = compatibilitySettings[key] || (key === 'panelBackgroundMode' ? 'smart' : '#ffffff');
    }
    opacityInput.value = String(compatibilitySettings.navIconOpacity ?? 0.7);
    opacityOutput.textContent = Number(opacityInput.value).toFixed(2);
    opacityInput.disabled = !compatibilitySettings.navigationRepair;
    backgroundMode.disabled = !compatibilitySettings.panelBackground;
    backgroundColor.input.disabled = !compatibilitySettings.panelBackground || compatibilitySettings.panelBackgroundMode !== 'custom';
    navTextColor.input.disabled = !compatibilitySettings.navTextEnabled;
    compatibilityHint.textContent = compatibilityState
      ? '所有修复默认关闭。只在遇到对应宿主或主题问题时单独开启；切换主题会自动关闭临时聊天结构修复。'
      : '宿主兼容性服务尚未就绪；当前不能修改兼容性设置。';
    refreshDiagnosticsUI();
  }

  function refreshDiagnosticsUI() {
    const diagnosticsState = options.diagnostics?.getStatus?.() || null;
    diagnosticModeInput.checked = diagnosticsState?.enabled === true;
    diagnosticModeInput.disabled = !diagnosticsState;
    diagnosticsHint.textContent = diagnosticsState
      ? '诊断模式默认关闭；启用后才会监听错误，并在内存中保留最近 30 条脱敏记录。性能采样必须手动开始和停止。'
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
    diagnosticDebuggerDrawer.setOpen(true);
    diagnosticsStatus.textContent = '浏览器未允许自动复制；' + label + '已放入调试台文本框，可手动选择复制。';
    return false;
  }

  async function copyDiagnosticsReport() {
    try {
      const report = options.diagnostics?.collectReport?.();
      if (!report) {
        diagnosticsStatus.textContent = '引擎诊断服务尚未就绪。';
        return false;
      }
      return await copyDiagnosticsText(JSON.stringify(report, null, 2), '诊断报告');
    } catch (error) {
      diagnosticsStatus.textContent = '诊断报告生成失败：' + (error?.message || error);
      return false;
    }
  }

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
      const value = compatibilityInput.type === 'checkbox' ? Boolean(compatibilityInput.checked) : compatibilityInput.value;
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
    const compatibilityOpacity = event.target?.closest?.('[data-tle-compat-setting="navIconOpacity"]');
    if (compatibilityOpacity) {
      const saved = options.hostCompatibility?.setSetting?.('navIconOpacity', Number(compatibilityOpacity.value));
      if (saved !== true) {
        refreshSettings();
        status.textContent = '导航图标透明度设置未能保存。';
        return;
      }
      opacityOutput.textContent = Number(compatibilityOpacity.value).toFixed(2);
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
    coreVersion.textContent = 'v' + String(options.getCoreVersion?.() || '—');
    apiVersion.textContent = 'v' + String(options.getApiVersion?.() || 3);
    loaderVersion.textContent = getLoaderLabel();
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
      status.textContent = error?.message || '无法打开 TLE 控制中心。';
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
        diagnosticDebuggerDrawer.setOpen(true);
        diagnosticOutput.scrollIntoView?.({ block: 'nearest' });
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
