const STORAGE_KEYS = Object.freeze({
  layerRepair: 'tle.compatibility.layerRepair',
  navigationRepair: 'tle.compatibility.navigationRepair',
  navIconOpacity: 'tle.navigation.iconOpacity',
  panelBackground: 'tle.compatibility.panelBackground',
  panelBackgroundMode: 'tle.compatibility.panelBackgroundMode',
  panelBackgroundColor: 'tle.compatibility.panelBackgroundColor',
  navTextEnabled: 'tle.compatibility.navTextEnabled',
  navTextColor: 'tle.compatibility.navTextColor',
});
const BODY_ATTRIBUTES = Object.freeze([
  'data-tle-compat-layer-repair',
  'data-tle-compat-nav-repair',
  'data-tle-compat-structure-repair',
  'data-tle-compat-panel-bg',
  'data-tle-compat-panel-bg-mode',
  'data-tle-compat-nav-text',
]);
const STYLE_PROPERTIES = Object.freeze([
  '--tle-nav-icon-opacity',
  '--tle-compat-panel-bg-custom',
  '--tle-nav-text-color',
]);
const STYLE_ID = 'tle-v3-host-compatibility-style';
const STYLE = [
  '/* Layer repair: restore host stacking without overriding the TLE Engine Hub. */',
  'body[data-tle-compat-layer-repair="true"] #top-settings-holder#top-settings-holder#top-settings-holder { z-index: 3005 !important; }',
  'body[data-tle-compat-layer-repair="true"] #top-bar#top-bar#top-bar { z-index: 3005 !important; }',
  'body[data-tle-compat-layer-repair="true"] #left-nav-panel#left-nav-panel#left-nav-panel, body[data-tle-compat-layer-repair="true"] .fillRight.fillRight.fillRight { z-index: 3000 !important; }',
  'body[data-tle-compat-layer-repair="true"] .popup { z-index: auto !important; }',
  'body[data-tle-compat-layer-repair="true"] .drawer-content.openDrawer:not(#tle-control-panel):not(#completion_prompt_manager_popup) { z-index: auto !important; }',
  'body[data-tle-compat-layer-repair="true"] #completion_prompt_manager_popup#completion_prompt_manager_popup#completion_prompt_manager_popup { z-index: 3010 !important; }',
  '/* Native and TLE v3 navigation hitbox repair. */',
  'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle { display:flex !important; position:relative !important; flex:0 0 min(44px,var(--tle-v3-item-size,44px)) !important; width:min(44px,var(--tle-v3-item-size,44px)) !important; min-width:min(44px,var(--tle-v3-item-size,44px)) !important; max-width:min(44px,var(--tle-v3-item-size,44px)) !important; height:min(44px,var(--tle-v3-item-size,44px)) !important; min-height:min(44px,var(--tle-v3-item-size,44px)) !important; max-height:min(44px,var(--tle-v3-item-size,44px)) !important; align-self:center !important; align-items:center !important; justify-content:center !important; padding:0 !important; margin:0 !important; box-sizing:border-box !important; pointer-events:auto !important; touch-action:manipulation !important; }',
  'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon { display:flex !important; position:relative !important; flex:0 0 100% !important; width:100% !important; min-width:100% !important; max-width:100% !important; height:100% !important; min-height:100% !important; max-height:100% !important; align-items:center !important; justify-content:center !important; padding:0 !important; margin:0 !important; box-sizing:border-box !important; pointer-events:auto !important; visibility:visible !important; opacity:var(--tle-nav-icon-opacity,.7) !important; }',
  'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon > *, body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon::before { display:inline-block !important; visibility:visible !important; opacity:1 !important; }',
  'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] .tle-v3-nav-owned-drawer, #tle-nav-entry { position:relative !important; min-width:44px !important; min-height:44px !important; pointer-events:auto !important; touch-action:manipulation !important; }',
  'body[data-tle-v3-nav][data-tle-compat-nav-repair="true"] .tle-v3-nav-owned-drawer > .drawer-toggle > .drawer-icon, #tle-nav-entry .tle-engine-mark { opacity:var(--tle-nav-icon-opacity,.7) !important; }',
  '/* Nav text color is limited to text nodes; icon trees are not recolored. */',
  'body[data-tle-v3-nav][data-tle-compat-nav-text="true"] #top-settings-holder .tle-drawer-label, body[data-tle-v3-nav][data-tle-compat-nav-text="true"] #top-settings-holder .tle-v3-nav-owned-drawer, #tle-nav-entry > :is(span,strong,small), body[data-tle-v3-nav][data-tle-compat-nav-text="true"] #top-settings-holder :is(.tle-workspace-greeting,.tle-workspace-subtitle,.tle-v3-info-title,.tle-v3-info-value,.tle-v3-info-copy,.tle-v3-info-arrow,.tle-v3-info-empty) { color:var(--tle-nav-text-color,#fff) !important; }',
  '/* Structural repair is opt-in and only restores #chat and #form_sheld under #sheld. */',
  'body[data-tle-compat-structure-repair="true"] #sheld#sheld#sheld #chat#chat { position:relative !important; inset:auto !important; flex:1 1 auto !important; height:auto !important; min-height:0 !important; max-height:none !important; overflow-y:auto !important; }',
  'body[data-tle-compat-structure-repair="true"] #sheld#sheld#sheld #form_sheld#form_sheld { position:relative !important; inset:auto !important; flex:0 0 auto !important; }',
  '/* Solid surface repair is scoped to TLE rail and Engine Hub only. */',
  'body[data-tle-compat-panel-bg="true"] #top-settings-holder#top-settings-holder#top-settings-holder, body[data-tle-compat-panel-bg="true"] #tle-control-panel#tle-control-panel#tle-control-panel { background-color:var(--SmartThemeBlurTintColor,#282027) !important; background-color:rgb(from var(--SmartThemeBlurTintColor,#282027) r g b / 1) !important; }',
  'body[data-tle-compat-panel-bg="true"][data-tle-compat-panel-bg-mode="custom"] #top-settings-holder#top-settings-holder#top-settings-holder, body[data-tle-compat-panel-bg="true"][data-tle-compat-panel-bg-mode="custom"] #tle-control-panel#tle-control-panel#tle-control-panel { background-color:var(--tle-compat-panel-bg-custom,#282027) !important; }',
].join('\n');

function createDefaultSettings() {
  return {
    layerRepair: false,
    navigationRepair: false,
    navIconOpacity: 0.7,
    structureRepair: false,
    panelBackground: false,
    panelBackgroundMode: 'smart',
    panelBackgroundColor: '#282027',
    navTextEnabled: false,
    navTextColor: '#ffffff',
  };
}

function normalizeColor(value, fallback) {
  const text = String(value || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(text) ? text.toLowerCase() : fallback;
}

function normalizeOpacity(value, fallback = 0.7) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.round(Math.min(1, Math.max(0.4, number)) * 100) / 100;
}

export function createHostCompatibilityService(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  const storage = (() => { try { return hostWindow?.localStorage || null; } catch { return null; } })();
  let settings = createDefaultSettings();
  let started = false;
  let destroyed = false;
  let style = null;
  const previousAttributes = new Map();
  const previousProperties = new Map();

  function readBoolean(key, fallback) {
    try {
      const value = storage?.getItem(STORAGE_KEYS[key]);
      return value === null || value === undefined ? fallback : value === 'true';
    } catch {
      return fallback;
    }
  }

  function readString(key, fallback) {
    try {
      const value = storage?.getItem(STORAGE_KEYS[key]);
      return value === null || value === undefined ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function readSettings() {
    const defaults = createDefaultSettings();
    const mode = readString('panelBackgroundMode', defaults.panelBackgroundMode);
    const opacity = normalizeOpacity(readString('navIconOpacity', String(defaults.navIconOpacity)), defaults.navIconOpacity);
    return {
      layerRepair: readBoolean('layerRepair', defaults.layerRepair),
      navigationRepair: readBoolean('navigationRepair', defaults.navigationRepair),
      navIconOpacity: opacity,
      structureRepair: false,
      panelBackground: readBoolean('panelBackground', defaults.panelBackground),
      panelBackgroundMode: mode === 'custom' ? 'custom' : 'smart',
      panelBackgroundColor: normalizeColor(readString('panelBackgroundColor', defaults.panelBackgroundColor), defaults.panelBackgroundColor),
      navTextEnabled: readBoolean('navTextEnabled', defaults.navTextEnabled),
      navTextColor: normalizeColor(readString('navTextColor', defaults.navTextColor), defaults.navTextColor),
    };
  }

  settings = readSettings();

  function persist(key, value) {
    const storageKey = STORAGE_KEYS[key];
    if (!storageKey || !storage || typeof storage.setItem !== 'function') return false;
    try {
      storage.setItem(storageKey, String(value));
      return true;
    } catch {
      return false;
    }
  }

  function snapshotHostState() {
    const body = hostDocument?.body;
    if (!body) return false;
    for (const name of BODY_ATTRIBUTES) previousAttributes.set(name, body.hasAttribute(name) ? body.getAttribute(name) : null);
    for (const name of STYLE_PROPERTIES) {
      previousProperties.set(name, {
        value: body.style.getPropertyValue(name),
        priority: body.style.getPropertyPriority(name),
      });
    }
    return true;
  }

  function restoreAttribute(name) {
    const body = hostDocument?.body;
    if (!body || !previousAttributes.has(name)) return;
    const value = previousAttributes.get(name);
    if (value === null) body.removeAttribute(name);
    else body.setAttribute(name, value);
  }

  function restoreProperty(name) {
    const body = hostDocument?.body;
    const previous = previousProperties.get(name);
    if (!body || !previous) return;
    if (previous.value) body.style.setProperty(name, previous.value, previous.priority);
    else body.style.removeProperty(name);
  }

  function setAttribute(name, enabled) {
    const body = hostDocument?.body;
    if (!body) return;
    if (enabled) body.setAttribute(name, 'true');
    else body.removeAttribute(name);
  }

  function setProperty(name, value, enabled) {
    const body = hostDocument?.body;
    if (!body) return;
    if (enabled) body.style.setProperty(name, String(value));
    else restoreProperty(name);
  }

  function apply() {
    if (!started || destroyed || !hostDocument?.body) return false;
    setAttribute('data-tle-compat-layer-repair', settings.layerRepair);
    setAttribute('data-tle-compat-nav-repair', settings.navigationRepair);
    setAttribute('data-tle-compat-structure-repair', settings.structureRepair);
    setAttribute('data-tle-compat-panel-bg', settings.panelBackground);
    setAttribute('data-tle-compat-nav-text', settings.navTextEnabled);
    const body = hostDocument.body;
    if (settings.panelBackground) body.setAttribute('data-tle-compat-panel-bg-mode', settings.panelBackgroundMode);
    else body.removeAttribute('data-tle-compat-panel-bg-mode');
    setProperty('--tle-nav-icon-opacity', settings.navIconOpacity, settings.navigationRepair);
    setProperty('--tle-compat-panel-bg-custom', settings.panelBackgroundColor,
      settings.panelBackground && settings.panelBackgroundMode === 'custom');
    setProperty('--tle-nav-text-color', settings.navTextColor, settings.navTextEnabled);
    return true;
  }

  function getStatus() {
    return Object.freeze({
      started,
      destroyed,
      storageAvailable: Boolean(storage),
      settings: Object.freeze({ ...settings }),
    });
  }

  function setSetting(key, value) {
    if (destroyed) return false;
    const next = { ...settings };
    let persistValue = value;
    switch (key) {
      case 'layerRepair':
      case 'navigationRepair':
      case 'structureRepair':
      case 'panelBackground':
      case 'navTextEnabled':
        next[key] = Boolean(value);
        persistValue = next[key];
        break;
      case 'navIconOpacity':
        next.navIconOpacity = normalizeOpacity(value, NaN);
        if (!Number.isFinite(next.navIconOpacity)) return false;
        persistValue = String(next.navIconOpacity);
        break;
      case 'panelBackgroundMode':
        if (value !== 'smart' && value !== 'custom') return false;
        next.panelBackgroundMode = value;
        persistValue = value;
        break;
      case 'panelBackgroundColor':
        next.panelBackgroundColor = normalizeColor(value, '');
        if (!next.panelBackgroundColor) return false;
        persistValue = next.panelBackgroundColor;
        break;
      case 'navTextColor':
        next.navTextColor = normalizeColor(value, '');
        if (!next.navTextColor) return false;
        persistValue = next.navTextColor;
        break;
      default:
        return false;
    }

    if (key !== 'structureRepair' && !persist(key, persistValue)) return false;
    settings = next;
    if (started) apply();
    return true;
  }

  function onThemeChange(event) {
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    if (!target?.matches?.('#themes')) return;
    if (settings.structureRepair) setSetting('structureRepair', false);
  }

  function start() {
    if (destroyed || !hostWindow || !hostDocument?.body) return false;
    if (started) return true;
    if (!snapshotHostState()) return false;
    style = hostDocument.getElementById(STYLE_ID);
    if (!style) {
      style = hostDocument.createElement('style');
      style.id = STYLE_ID;
      (hostDocument.head || hostDocument.documentElement).appendChild(style);
    }
    style.textContent = STYLE;
    hostDocument.addEventListener('change', onThemeChange, true);
    started = true;
    apply();
    return true;
  }

  function refresh() {
    if (!started || destroyed) return false;
    return apply();
  }

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    if (started) hostDocument?.removeEventListener('change', onThemeChange, true);
    for (const name of BODY_ATTRIBUTES) restoreAttribute(name);
    for (const name of STYLE_PROPERTIES) restoreProperty(name);
    style?.remove();
    style = null;
    started = false;
    return true;
  }

  return Object.freeze({ start, refresh, getStatus, setSetting, destroy });
}
