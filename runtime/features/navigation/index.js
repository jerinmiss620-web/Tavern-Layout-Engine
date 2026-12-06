import { createWorkspaceHeader } from './workspace-header.js';

const STYLE_ID = 'tle-v3-navigation-style';
const MODE_SET = new Set(['icons', 'labels', 'info']);

const STYLE = `
/* Keep the 68px rail for icon-only mode. Text modes must allocate real label space.
   The rail is fixed-position, so widening it does not reflow the reading column. */
body[data-tle-v3-nav] {
  --tle-v3-rail-width: min(var(--layout-nav-width, 68px), calc(100vw - 16px));
  --tle-v3-item-size: 44px;
}
body[data-tle-v3-nav="labels"] {
  --tle-v3-rail-width: min(var(--layout-nav-label-width, 184px), calc(100vw - 16px));
}
body[data-tle-v3-nav="info"] {
  --tle-v3-rail-width: min(var(--layout-nav-info-width, 232px), calc(100vw - 16px));
}
body[data-tle-v3-nav] :is(#top-bar, #top-settings-holder) {
  position: fixed !important;
  inset: 0 auto auto 0 !important;
  width: var(--tle-v3-rail-width) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: 100dvh !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  transform: none !important;
  translate: none !important;
}
body[data-tle-v3-nav] #top-bar {
  display: block !important;
  z-index: 3005 !important;
  pointer-events: none !important;
}
body[data-tle-v3-nav] #top-settings-holder {
  z-index: 3005 !important;
  display: flex !important;
  flex-flow: column nowrap !important;
  align-items: stretch !important;
  justify-content: flex-start !important;
  gap: 3px !important;
  padding: calc(env(safe-area-inset-top, 0px) + 4px) 6px max(6px, env(safe-area-inset-bottom, 0px)) !important;
  overflow: visible !important;
  border-radius: 0 !important;
}
body[data-tle-v3-nav] #top-settings-holder > .drawer {
  position: static !important;
  display: flex !important;
  flex: 0 0 var(--tle-v3-item-size) !important;
  flex-flow: row nowrap !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  width: 100% !important;
  min-width: 0 !important;
  height: var(--tle-v3-item-size) !important;
  min-height: 0 !important;
  margin: 0 !important;
  overflow: visible !important;
  box-sizing: border-box !important;
}
body[data-tle-v3-nav] #top-settings-holder > .drawer > .drawer-toggle {
  display: grid !important;
  flex: 0 0 var(--tle-v3-item-size) !important;
  place-items: center !important;
  width: var(--tle-v3-item-size) !important;
  min-width: var(--tle-v3-item-size) !important;
  height: var(--tle-v3-item-size) !important;
  margin: 0 !important;
}
body[data-tle-v3-nav] #top-settings-holder > .drawer > .drawer-content.openDrawer {
  position: fixed !important;
  inset: 0 auto auto var(--tle-v3-rail-width) !important;
  width: min(var(--sheldWidth, 70vw), calc(100vw - var(--tle-v3-rail-width) - 12px)) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: 100dvh !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  overflow: auto !important;
  box-sizing: border-box !important;
  z-index: 3010 !important;
}
.tle-v3-drawer-label { display: none; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
body[data-tle-v3-nav="labels"] .tle-v3-drawer-label,
body[data-tle-v3-nav="info"] .tle-v3-drawer-label { display: block; flex: 1 1 auto; }
body[data-tle-v3-nav="labels"] #top-settings-holder > .drawer,
body[data-tle-v3-nav="info"] #top-settings-holder > .drawer { justify-content: flex-start !important; }
.tle-v3-nav-items { display: grid; flex: 0 0 auto; gap: 3px; min-width: 0; margin-top: 4px; }
.tle-v3-nav-items[data-placement="before-info"],
.tle-v3-nav-items[data-placement="after-info"] { position: relative; }
.tle-v3-nav-item {
  display: flex !important;
  flex: 0 0 var(--tle-v3-item-size) !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 7px !important;
  width: 100% !important;
  min-width: 0 !important;
  height: var(--tle-v3-item-size) !important;
  min-height: var(--tle-v3-item-size) !important;
  margin: 0 !important;
  padding: 0 7px !important;
  overflow: hidden !important;
  color: var(--SmartThemeBodyColor, inherit) !important;
  background: transparent !important;
  border: 0 !important;
  border-radius: 9px !important;
  box-shadow: none !important;
  cursor: pointer;
}
.tle-v3-nav-item > i { display: grid; flex: 0 0 28px; place-items: center; width: 28px; font-size: 17px; }
.tle-v3-nav-item > .tle-engine-mark { display: grid; flex: 0 0 30px; place-items: center; width: 30px; height: 30px; }
.tle-v3-nav-item > .tle-engine-mark svg { display: block; width: 100%; height: 100%; overflow: visible; }
.tle-v3-nav-label { display: none; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
body[data-tle-v3-nav="labels"] .tle-v3-nav-item,
body[data-tle-v3-nav="info"] .tle-v3-nav-item { justify-content: flex-start !important; }
body[data-tle-v3-nav="labels"] .tle-v3-nav-label,
body[data-tle-v3-nav="info"] .tle-v3-nav-label { display: block; flex: 1 1 auto; }
.tle-v3-nav-item:hover,
.tle-v3-nav-item:focus-visible,
.tle-v3-nav-item[aria-current="page"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit)) !important;
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent) !important;
  outline: none;
}

body[data-tle-v3-nav] #top-settings-holder { transition: transform .18s ease; }
body[data-tle-v3-nav][data-tle-v3-overlay="closed"] #top-settings-holder,
body[data-tle-v3-nav][data-tle-v3-overlay="closed"] #top-bar {
  transform: translateX(-110%) !important;
  pointer-events: none !important;
}
body[data-tle-v3-nav][data-tle-v3-docked="true"] #top-settings-holder { transform: none !important; }
.tle-v3-workspace-header {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  gap: 2px;
  width: 100%;
  min-width: 0;
  padding: 0 1px 3px;
  box-sizing: border-box;
}
.tle-v3-header-greeting,
.tle-v3-header-action {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: auto;
  min-width: 0;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  color: var(--SmartThemeBodyColor, inherit);
  background: transparent;
  cursor: pointer;
}
.tle-v3-header-greeting { flex: 0 0 25px; justify-content: flex-start; min-width: 0; width: 100%; height: 25px; padding: 0 4px; }
.tle-v3-header-greeting > i,
.tle-v3-header-action > i { display: grid; flex: 0 0 18px; place-items: center; font-size: 14px; }
.tle-v3-header-action[hidden],
.tle-v3-floating-hamburger[hidden] { display: none !important; }
.tle-v3-header-greeting-label {
  display: block;
  min-width: 0;
  overflow: hidden;
  font-size: .68em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
body[data-tle-v3-nav="labels"] .tle-v3-header-greeting-label,
body[data-tle-v3-nav="info"] .tle-v3-header-greeting-label { display: block; }
.tle-v3-header-actions { display: flex; flex: 0 0 24px; align-items: center; justify-content: space-between; gap: 1px; width: 100%; }
.tle-v3-header-greeting:hover,
.tle-v3-header-action:hover,
.tle-v3-header-greeting:focus-visible,
.tle-v3-header-action:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent);
  outline: none;
}
.tle-v3-floating-hamburger {
  position: fixed !important;
  inset: calc(env(safe-area-inset-top, 0px) + 8px) auto auto 8px !important;
  z-index: 3020 !important;
  display: grid !important;
  flex: 0 0 36px !important;
  width: 36px !important;
  min-width: 36px !important;
  height: 36px !important;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 28%)) !important;
  border-radius: 10px !important;
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeChatTintColor, #28232b)) !important;
  box-shadow: 0 3px 14px rgb(0 0 0 / 18%);
}
.tle-v3-command-overlay {
  position: fixed;
  inset: 0;
  z-index: 10070;
  display: grid;
  place-items: start center;
  padding: max(8vh, env(safe-area-inset-top, 0px) + 12px) 10px 12px;
  background: rgb(0 0 0 / 38%);
  box-sizing: border-box;
}
.tle-v3-command-overlay[hidden] { display: none !important; }
.tle-v3-command-dialog {
  display: flex;
  flex-direction: column;
  gap: 9px;
  width: min(560px, calc(100vw - 20px));
  max-height: min(78dvh, 720px);
  padding: 12px;
  overflow: hidden;
  color: var(--SmartThemeBodyColor, inherit);
  background: var(--SmartThemeBlurTintColor, var(--SmartThemeChatTintColor, #28232b));
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 24%));
  border-radius: 13px;
  box-shadow: 0 14px 48px rgb(0 0 0 / 32%);
}
.tle-v3-command-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tle-v3-command-header strong { font-size: .95rem; }
.tle-v3-command-input { width: 100%; min-width: 0; box-sizing: border-box; }
.tle-v3-command-results { display: grid; gap: 4px; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.tle-v3-command-result {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-width: 0;
  padding: 9px 10px;
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 16%));
  border-radius: 8px;
  color: inherit;
  background: transparent;
  text-align: start;
  cursor: pointer;
}
.tle-v3-command-result:hover,
.tle-v3-command-result:focus-visible {
  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 10%, transparent);
  outline: none;
}
.tle-v3-command-result-copy { display: grid; gap: 2px; min-width: 0; }
.tle-v3-command-result-copy strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .88em; }
.tle-v3-command-result-copy small { opacity: .62; font-size: .75em; }
.tle-v3-command-empty { padding: 14px 8px; text-align: center; opacity: .66; font-size: .84em; }
`;

function drawerLabel(drawer, index) {
  const panel = drawer.querySelector(':scope > .drawer-content');
  const toggle = drawer.querySelector(':scope > .drawer-toggle');
  const known = {
    WorldInfo: '世界/知识书',
    'user-settings-block': '用户设置',
    extensions_settings: '扩展',
    API: 'API 配置',
  };
  if (known[panel?.id]) return known[panel.id];
  const title = [toggle, toggle?.querySelector('.drawer-icon'), drawer, panel]
    .flatMap(node => [node?.getAttribute('aria-label'), node?.getAttribute('title')])
    .find(value => value?.trim());
  return title?.trim() || '导航 ' + (index + 1);
}

export function createNavigationModule(context) {
  const host = context.services.get('host');
  const uiNavigation = context.services.get('ui-navigation');
  const surfaces = context.services.get('ui-surface');
  const doc = host.hostDocument;
  const win = host.hostWindow;
  const body = doc?.body;
  const topBar = doc?.getElementById('top-bar');
  const holder = doc?.getElementById('top-settings-holder');
  if (!body || !topBar || !holder) {
    throw new Error('导航初始化失败：未找到酒馆原生 #top-bar / #top-settings-holder。');
  }
  if (doc.getElementById(STYLE_ID)) throw new Error('检测到重复的 TLE v3 Navigation 样式。');

  const previousMode = body.getAttribute('data-tle-v3-nav');
  const previousWidth = body.style.getPropertyValue('--tle-v3-rail-width');
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE;
  (doc.head || doc.documentElement).appendChild(style);

  const beforeInfoItems = doc.createElement('div');
  beforeInfoItems.className = 'tle-v3-nav-items';
  beforeInfoItems.dataset.tleOwner = 'navigation';
  beforeInfoItems.dataset.placement = 'before-info';
  const afterInfoItems = doc.createElement('div');
  afterInfoItems.className = 'tle-v3-nav-items';
  afterInfoItems.dataset.tleOwner = 'navigation';
  afterInfoItems.dataset.placement = 'after-info';
  holder.append(beforeInfoItems, afterInfoItems);

  const workspaceHeader = createWorkspaceHeader({
    context, host, uiNavigation, holder, body, drawerLabel,
  });

  const NAV_EDGE_SWIPE_KEY = 'tle.navigation.edgeSwipe';
  const NAV_WIDTH_KEY = 'tle.sidebarInfo.navWidth';
  function readStoredBoolean(key, fallback) {
    try {
      const value = host.getLegacyStorageItem(key);
      return value == null ? fallback : value === 'true';
    } catch { return fallback; }
  }
  function readStoredWidth() {
    try {
      const value = Number(host.getLegacyStorageItem(NAV_WIDTH_KEY));
      return Number.isFinite(value) && value >= 160 && value <= 420 ? value : 220;
    } catch { return 220; }
  }
  let railWidth = readStoredWidth();
  let edgeSwipeEnabled = readStoredBoolean(NAV_EDGE_SWIPE_KEY, false);
  let edgeSwipeController = null;
  const previousLabelWidth = body.style.getPropertyValue('--layout-nav-label-width');
  const previousInfoWidth = body.style.getPropertyValue('--layout-nav-info-width');
  const previousRequestedWidth = body.style.getPropertyValue('--tle-requested-width');

  function applyRailWidth() {
    body.style.setProperty('--layout-nav-label-width', railWidth + 'px');
    body.style.setProperty('--layout-nav-info-width', railWidth + 'px');
    body.style.setProperty('--tle-requested-width', uiNavigation.getMode() === 'icons' ? '68px' : railWidth + 'px');
  }
  function setRailWidth(value) {
    const next = Number(value);
    if (!Number.isFinite(next) || next < 160 || next > 420) return false;
    railWidth = Math.round(next);
    try { host.setLegacyStorageItem(NAV_WIDTH_KEY, String(railWidth)); } catch {}
    applyRailWidth();
    return railWidth;
  }

  function ensureRailLayout() {
    const nativeDrawers = [...holder.querySelectorAll(':scope > .drawer')]
      .filter(drawer => drawer.id !== 'tle-organizer-entry' && drawer.dataset.tleOwner !== 'navigation');
    const lastNativeDrawer = nativeDrawers.at(-1);
    const header = holder.querySelector(':scope > .tle-v3-workspace-header');
    const anchor = lastNativeDrawer || header;
    const beforeReference = anchor ? anchor.nextSibling : holder.firstChild;
    if (beforeReference !== beforeInfoItems) holder.insertBefore(beforeInfoItems, beforeReference);

    const station = holder.querySelector(':scope > .tle-v3-sidebar-info');
    const stationReference = beforeInfoItems.nextSibling;
    if (station && stationReference !== station) holder.insertBefore(station, stationReference);

    const afterReference = station ? station.nextSibling : beforeInfoItems.nextSibling;
    if (afterReference !== afterInfoItems) holder.insertBefore(afterInfoItems, afterReference);
  }

  function applyMode(mode) {
    const next = MODE_SET.has(mode) ? mode : 'icons';
    body.dataset.tleV3Nav = next;
    return next;
  }
  const storedMode = context.settings.get('mode', null);
  let legacyMode = null;
  let legacyDesktopLabels = false;
  try { legacyMode = host.getLegacyStorageItem('tle.navigationMode'); } catch {}
  try { legacyDesktopLabels = host.getLegacyStorageItem('tle.desktopNavLabels') === 'true'; } catch {}
  const initialMode = MODE_SET.has(storedMode)
    ? storedMode
    : MODE_SET.has(legacyMode)
      ? legacyMode
      : (legacyDesktopLabels ? 'labels' : 'icons');
  uiNavigation.setMode(initialMode);
  applyMode(uiNavigation.getMode());

  function syncNativeLabels() {
    const drawers = [...holder.querySelectorAll(':scope > .drawer')];
    for (const [index, drawer] of drawers.entries()) {
      const toggle = drawer.querySelector(':scope > .drawer-toggle');
      if (!toggle) continue;
      let label = drawer.querySelector(':scope > .tle-v3-drawer-label');
      if (!label) {
        label = doc.createElement('span');
        label.className = 'tle-v3-drawer-label';
        label.setAttribute('role', 'button');
        label.tabIndex = 0;
        drawer.appendChild(label);
      }
      const value = drawerLabel(drawer, index);
      if (label.textContent !== value) label.textContent = value;
      if (label.title !== value) label.title = value;
    }
  }

  function createTleEngineMark() {
    const mark = doc.createElement('span');
    mark.className = 'tle-engine-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
      <defs>
        <linearGradient id="tle-v3-engine-petal" x1="20" y1="14" x2="45" y2="51" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="var(--SmartThemeQuoteColor, #E8C7D4)"/>
          <stop offset=".55" stop-color="var(--SmartThemeQuoteColor, #C994A7)" stop-opacity=".82"/>
          <stop offset="1" stop-color="var(--SmartThemeBodyColor, #986176)" stop-opacity=".72"/>
        </linearGradient>
        <linearGradient id="tle-v3-engine-ring" x1="15" y1="13" x2="49" y2="51" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="var(--SmartThemeQuoteColor, #E8C7D4)"/>
          <stop offset="1" stop-color="var(--SmartThemeBodyColor, #89566A)"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="24" fill="none" stroke="url(#tle-v3-engine-ring)" stroke-width="1.7" opacity=".9"/>
      <circle cx="32" cy="32" r="18.5" fill="none" stroke="currentColor" stroke-opacity=".16"/>
      <g transform="translate(32 32)" fill="url(#tle-v3-engine-petal)">
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z"/>
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(90)"/>
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(180)"/>
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(270)"/>
      </g>
      <rect x="27.5" y="27.5" width="9" height="9" rx="2" transform="rotate(45 32 32)" fill="var(--SmartThemeBodyColor, #FFF4F8)" stroke="var(--SmartThemeQuoteColor, #A9788B)" stroke-width=".8"/>
      <circle cx="49" cy="48" r="4.2" fill="var(--SmartThemeBlurTintColor, #21181D)" stroke="var(--SmartThemeQuoteColor, #C994A7)" stroke-width="1.3"/>
      <circle cx="49" cy="48" r="2" fill="var(--SmartThemeQuoteColor, #E6B5C5)"/>
    </svg>`;
    return mark;
  }

  function renderItems() {
    const items = uiNavigation.list();
    const globalSearchEnabled = workspaceHeader.getSettings().globalSearchEnabled;
    for (const [placement, container] of [
      ['before-info', beforeInfoItems],
      ['after-info', afterInfoItems],
    ]) {
      const existing = new Map([...container.children].map(node => [node.dataset.navId, node]));
      for (const item of items.filter(entry => entry.placement === placement
        && (entry.id !== 'organizer' || globalSearchEnabled))) {
        let button = existing.get(item.id);
        if (!button) {
          button = doc.createElement('button');
          button.type = 'button';
          button.className = 'tle-v3-nav-item';
          button.dataset.navId = item.id;
          button.setAttribute('aria-label', item.label);
          const icon = item.icon === 'tle-engine-mark'
            ? createTleEngineMark()
            : doc.createElement('i');
          if (icon.tagName.toLowerCase() === 'i') icon.className = item.icon;
          icon.setAttribute('aria-hidden', 'true');
          const label = doc.createElement('span');
          label.className = 'tle-v3-nav-label';
          button.append(icon, label);
          button.addEventListener('click', () => {
            try { uiNavigation.activate(item.id, { source: 'navigation' }); }
            catch (error) { context.reportError(error, { action: 'navigation.activate', item: item.id }); }
          });
          container.appendChild(button);
        }
        button.querySelector('.tle-v3-nav-label').textContent = item.label;
        button.setAttribute('aria-label', item.label);
        button.title = item.label;
        container.appendChild(button);
        existing.delete(item.id);
      }
      for (const stale of existing.values()) stale.remove();
    }
  }

  function edgeSwipeDirection(start, end, elapsed) {
    if (!start || !end || elapsed > 800 || elapsed < 0) return false;
    const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
    return (start.open ? dx <= -64 : dx >= 64)
      && Math.abs(dy) <= 38 && Math.abs(dx) >= Math.abs(dy) * 1.8;
  }
  function edgeSwipeAllowed() {
    if (!edgeSwipeEnabled || !workspaceHeader.isHamburgerActive()
      || workspaceHeader.getSettings().docked || workspaceHeader.isSearchOpen()) return false;
    if (body.hasAttribute('data-tle-external-surface')
      || body.classList.contains('tle-global-search-open')
      || body.classList.contains('tle-quick-modal-open')
      || doc.querySelector('dialog[open], .popup.openDrawer')) return false;
    const nativeGesture = doc.querySelector('#swipe_navigation, [data-setting="swipe_navigation"]');
    if (nativeGesture?.checked) return false;
    for (const drawer of doc.querySelectorAll('.drawer-content.openDrawer:not(.pinnedOpen)')) {
      if (drawer.closest('#top-settings-holder')) continue;
      const style = win.getComputedStyle(drawer);
      if (drawer.getClientRects().length && style.display !== 'none' && style.visibility !== 'hidden') return false;
    }
    const viewport = win.visualViewport;
    if (viewport && (viewport.scale > 1.05 || viewport.height < doc.documentElement.clientHeight * .75)) return false;
    return true;
  }
  function blockedSwipeTarget(target) {
    if (!target?.closest) return true;
    if (target.closest('input, textarea, select, button, a, [contenteditable], pre, code, table, .swipe_left, .swipe_right, [role="slider"], [data-tle-quick-panel], .popup, dialog, #form_sheld')) return true;
    for (let element = target; element && element !== body; element = element.parentElement) {
      if (element.scrollWidth <= element.clientWidth + 2) continue;
      const overflow = win.getComputedStyle(element).overflowX;
      if (overflow === 'auto' || overflow === 'scroll') return true;
    }
    return false;
  }
  function syncEdgeSwipe() {
    edgeSwipeController?.abort();
    edgeSwipeController = null;
    if (!edgeSwipeEnabled || context.signal.aborted) return;
    const controller = new win.AbortController();
    edgeSwipeController = controller;
    const listenerOptions = { capture: true, passive: true, signal: controller.signal };
    let start = null;
    const clear = () => { start = null; };
    const findTouch = (list, identifier) => Array.from(list || []).find(touch => touch.identifier === identifier);
    doc.addEventListener('touchstart', event => {
      clear();
      if (!edgeSwipeAllowed() || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const open = workspaceHeader.isOverlayOpen();
      if (open) {
        if (!event.target?.closest?.('#top-settings-holder')) return;
      } else if (touch.clientX < 0 || touch.clientX > 28) return;
      if (blockedSwipeTarget(event.target)) return;
      start = { identifier: touch.identifier, clientX: touch.clientX, clientY: touch.clientY,
        open, time: win.performance?.now?.() ?? Date.now() };
    }, listenerOptions);
    doc.addEventListener('touchmove', event => {
      if (!start) return;
      const touch = findTouch(event.touches, start.identifier);
      if (event.touches.length !== 1 || !touch) return clear();
      const dx = touch.clientX - start.clientX, dy = touch.clientY - start.clientY;
      if (Math.abs(dy) > 38 || (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.2)
        || (start.open ? dx > 16 : dx < -16)) clear();
    }, listenerOptions);
    doc.addEventListener('touchend', event => {
      const origin = start;
      clear();
      if (!origin || event.touches.length || !edgeSwipeAllowed()
        || origin.open !== workspaceHeader.isOverlayOpen()) return;
      const touch = findTouch(event.changedTouches, origin.identifier);
      const elapsed = (win.performance?.now?.() ?? Date.now()) - origin.time;
      if (edgeSwipeDirection(origin, touch, elapsed)) workspaceHeader.setOverlayOpen(!origin.open);
    }, listenerOptions);
    doc.addEventListener('touchcancel', clear, listenerOptions);
    win.addEventListener('blur', clear, listenerOptions);
    context.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  function setEdgeSwipeEnabled(value) {
    edgeSwipeEnabled = Boolean(value);
    try { host.setLegacyStorageItem(NAV_EDGE_SWIPE_KEY, String(edgeSwipeEnabled)); } catch {}
    syncEdgeSwipe();
    return edgeSwipeEnabled;
  }
  function setGlobalSearchEnabled(value) {
    const enabled = workspaceHeader.setGlobalSearchEnabled(value);
    renderItems();
    return enabled;
  }
  function setPcHamburgerEnabled(value) {
    return workspaceHeader.setPcHamburgerEnabled(value);
  }
  function setOverlayOpen(open) {
    return workspaceHeader.setOverlayOpen(Boolean(open));
  }
  function getStatus() {
    return Object.freeze({ mode: uiNavigation.getMode(), ...workspaceHeader.getSettings(), edgeSwipeEnabled, railWidth });
  }

  const unsubscribeItems = uiNavigation.subscribe(change => {
    if (change.type === 'mode') {
      applyMode(change.mode);
      context.settings.set('mode', change.mode);
      try { host.setLegacyStorageItem('tle.navigationMode', change.mode); } catch {}
      applyRailWidth();
    }
    renderItems();
  });
  const unregisterNavigationSurface = surfaces.register('navigation', holder);
  const unregisterTopBarSurface = surfaces.register('top-bar', topBar);

  let syncFrame = 0;
  function queueSync() {
    if (syncFrame || context.signal.aborted) return;
    syncFrame = win.requestAnimationFrame(() => {
      syncFrame = 0;
      if (context.signal.aborted) return;
      ensureRailLayout();
      syncNativeLabels();
      renderItems();
    });
  }
  const observer = new win.MutationObserver(records => {
    if (records.some(record => {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      return target !== beforeInfoItems && target !== afterInfoItems && !target?.closest?.('.tle-v3-nav-items');
    })) queueSync();
  });
  observer.observe(holder, { childList: true, subtree: true });

  holder.addEventListener('click', event => {
    const label = event.target.closest?.('.tle-v3-drawer-label');
    if (!label || !holder.contains(label)) return;
    event.preventDefault();
    label.parentElement?.querySelector(':scope > .drawer-toggle')?.click();
  }, { signal: context.signal });
  holder.addEventListener('keydown', event => {
    const label = event.target.closest?.('.tle-v3-drawer-label');
    if (!label || !holder.contains(label) || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) label.parentElement?.querySelector(':scope > .drawer-toggle')?.click();
  }, { signal: context.signal });

  ensureRailLayout();
  syncNativeLabels();
  renderItems();
  applyRailWidth();
  syncEdgeSwipe();

  const api = Object.freeze({ setGlobalSearchEnabled, setPcHamburgerEnabled, setEdgeSwipeEnabled, setRailWidth, setOverlayOpen, getStatus });
  const dispose = () => {
    edgeSwipeController?.abort();
    edgeSwipeController = null;
    observer.disconnect();
    if (syncFrame) win.cancelAnimationFrame(syncFrame);
    unsubscribeItems();
    unregisterTopBarSurface();
    unregisterNavigationSurface();
    workspaceHeader.destroy();
    beforeInfoItems.remove();
    afterInfoItems.remove();
    holder.querySelectorAll(':scope > .drawer > .tle-v3-drawer-label').forEach(node => node.remove());
    style.remove();
    if (previousMode === null) body.removeAttribute('data-tle-v3-nav');
    else body.setAttribute('data-tle-v3-nav', previousMode);
    if (previousWidth) body.style.setProperty('--tle-v3-rail-width', previousWidth);
    else body.style.removeProperty('--tle-v3-rail-width');
    if (previousLabelWidth) body.style.setProperty('--layout-nav-label-width', previousLabelWidth);
    else body.style.removeProperty('--layout-nav-label-width');
    if (previousInfoWidth) body.style.setProperty('--layout-nav-info-width', previousInfoWidth);
    else body.style.removeProperty('--layout-nav-info-width');
    if (previousRequestedWidth) body.style.setProperty('--tle-requested-width', previousRequestedWidth);
    else body.style.removeProperty('--tle-requested-width');
  };
  return Object.freeze({ api, dispose });
}

export const NAVIGATION_PACKAGE = Object.freeze({
  id: 'navigation',
  apiVersion: 3,
  dependencies: Object.freeze([]),
  description: 'Native left navigation shell with deterministic pre/post Information Station mount slots.',
});
