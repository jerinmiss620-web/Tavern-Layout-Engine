const STYLE_ID = 'tle-v3-chat-tools-style';
const BUTTON_ID = 'tle-chat-tools-toggle';
const PANEL_ID = 'tle-chat-tools-panel';
const SHORTCUTS_EVENT = 'tle-session-shortcuts-config-change';
const BEFORE_TOGGLE_EVENT = 'tle-chat-tools-before-toggle';

const STYLE_TEXT = String.raw`
#${BUTTON_ID} {
  position: fixed;
  inset: calc(env(safe-area-inset-top, 0px) + 4px) 8px auto auto;
  z-index: 10042;
  display: none;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  box-sizing: border-box;
  color: var(--SmartThemeBodyColor, inherit);
  background: var(--SmartThemeBlurTintColor, #282027);
  box-shadow: 0 0 2px rgb(0 0 0 / 22%);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  touch-action: manipulation;
  transition: color .16s ease, background-color .16s ease, transform .16s ease;
}
#${BUTTON_ID}:not([hidden]) { display: grid; }
#${BUTTON_ID}:hover,
#${BUTTON_ID}:focus-visible,
#${BUTTON_ID}[aria-expanded="true"] {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  outline: none;
}
#${BUTTON_ID}:active { transform: translateY(1px); }

#${PANEL_ID} {
  position: fixed;
  inset: calc(env(safe-area-inset-top, 0px) + 46px) 8px auto auto;
  z-index: 10043;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 0;
  width: min(460px, calc(100vw - 16px));
  height: auto;
  min-height: 0;
  max-height: min(80dvh, 700px);
  min-width: 0;
  box-sizing: border-box;
  overflow: visible;
  padding-block: 12px;
  text-align: start;
}
#${PANEL_ID}[hidden] { display: none !important; }
#${PANEL_ID}[data-page="session.mask"] { height: min(80dvh, 700px); }
#${PANEL_ID} [hidden] { display: none !important; }
#${PANEL_ID} .tle-chat-tools-header {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
#${PANEL_ID} .tle-chat-tools-header > strong {
  flex: 0 0 auto;
  white-space: nowrap;
}
#${PANEL_ID} .tle-chat-tools-header > [data-chat-tools-close] { flex: 0 0 auto; }
#${PANEL_ID} .tle-chat-tools-tabs {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
}
#${PANEL_ID} .tle-chat-tools-page {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  gap: 5px;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}
@media (max-width: 600px) {
  #${PANEL_ID} {
    inset-inline: 8px;
    width: auto;
    max-height: min(80dvh, 700px);
  }
}
`;

function report(onError, error, details = {}) {
  try { onError?.(error, details); } catch {}
}

export function createChatToolsUI(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  const sessionPages = options.sessionPages || null;
  const chatContextService = options.chatContextService || null;
  const mountTarget = options.mountTarget || hostDocument?.body || null;
  const onError = typeof options.onError === 'function' ? options.onError : null;
  if (!hostWindow || !hostDocument?.createElement || !mountTarget
    || !sessionPages?.mountUI || !sessionPages?.list || !chatContextService?.createModuleView) {
    throw new Error('[TLE Chat Tools] 缺少宿主 UI、Session Pages 或 Chat Context 服务。');
  }
  const AbortControllerCtor = hostWindow.AbortController;
  if (typeof AbortControllerCtor !== 'function') {
    throw new Error('[TLE Chat Tools] 当前宿主不支持 AbortController。');
  }

  const controller = new AbortControllerCtor();
  const { signal } = controller;
  const chatContext = chatContextService.createModuleView({ id: 'core.chat-tools', signal });
  const style = hostDocument.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE_TEXT;

  const button = hostDocument.createElement('button');
  button.id = BUTTON_ID;
  button.type = 'button';
  button.hidden = true;
  button.title = '打开会话侠';
  button.setAttribute('aria-label', '打开会话侠');
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', PANEL_ID);
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = '<i class="fa-solid fa-ellipsis" aria-hidden="true"></i>';

  const panel = hostDocument.createElement('section');
  panel.id = PANEL_ID;
  panel.className = 'popup';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', '会话侠');
  panel.setAttribute('aria-modal', 'false');
  panel.dataset.tleChatToolsPanel = '';
  panel.innerHTML = `
    <header class="tle-chat-tools-header">
      <strong>会话侠</strong>
      <button type="button" class="menu_button menu_button_icon" data-chat-tools-close aria-label="关闭会话侠">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <nav class="tle-chat-tools-tabs" aria-label="会话侠页面"></nav>
  `;

  let destroyed = false;
  let activePage = '';
  let activeChatKey = '';
  let refreshFrame = 0;
  let refreshTimer = 0;
  let unsubscribePages = null;
  let unsubscribeChat = null;
  let pageUI = null;

  function getSnapshot() {
    try { return chatContext.getActive() || null; }
    catch { return null; }
  }

  function getVisiblePages() {
    try { return sessionPages.list().filter(page => page.visible); }
    catch { return []; }
  }

  function getDefaultPage() {
    const pages = getVisiblePages();
    return pages.find(page => page.id === 'session.floor')?.id || pages[0]?.id || '';
  }

  function isBlockingSurface() {
    const body = hostDocument.body;
    return body?.dataset?.tleOverlay === 'open' || body?.hasAttribute('data-tle-external-surface') === true;
  }

  function notify(type, message) {
    const text = String(message || '');
    const toastr = hostWindow.toastr;
    const toast = toastr?.[String(type || 'info')];
    if (typeof toast === 'function') {
      try { toast.call(toastr, text, 'TLE 会话侠'); return true; } catch {}
    }
    try { hostWindow.console?.[type === 'error' ? 'error' : 'info']?.('[TLE 会话侠] ' + text); } catch {}
    return false;
  }

  function close(restoreFocus = false) {
    if (destroyed) return false;
    const wasOpen = !panel.hidden;
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', '打开会话侠');
    button.title = '打开会话侠';
    if (restoreFocus && button.isConnected && !button.hidden) {
      try { button.focus({ preventScroll: true }); } catch { try { button.focus(); } catch {} }
    }
    return wasOpen;
  }

  function open() {
    if (destroyed || signal.aborted) return false;
    const snapshot = getSnapshot();
    if (!snapshot || isBlockingSurface()) return false;
    const page = getDefaultPage();
    if (!page) return false;
    activeChatKey = String(snapshot.chatKey || '');
    activePage = page;
    if (!pageUI?.setActive(page)) return false;
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-label', '关闭会话侠');
    button.title = '关闭会话侠';
    return true;
  }

  function toggle() {
    if (destroyed || signal.aborted) return false;
    return panel.hidden ? open() : close(false);
  }

  function scheduleRefresh() {
    if (destroyed || signal.aborted || refreshFrame || refreshTimer) return;
    if (typeof hostWindow.requestAnimationFrame === 'function') {
      refreshFrame = hostWindow.requestAnimationFrame(() => {
        refreshFrame = 0;
        refreshNow();
      });
    } else {
      refreshTimer = hostWindow.setTimeout(() => {
        refreshTimer = 0;
        refreshNow();
      }, 16);
    }
  }

  function refreshNow() {
    if (destroyed || signal.aborted) return false;
    const snapshot = getSnapshot();
    const available = Boolean(snapshot && getVisiblePages().length);
    const hidden = !available || isBlockingSurface();
    button.dataset.tleChatContextAvailable = String(Boolean(snapshot));
    button.dataset.tleChatToolsEnabled = 'true';
    if (button.hidden !== hidden) button.hidden = hidden;
    if (!panel.hidden && (!snapshot || isBlockingSurface()
      || (activeChatKey && String(snapshot.chatKey || '') !== activeChatKey))) {
      close(false);
    }
    return !hidden;
  }

  function onButtonClick(event) {
    if (destroyed || signal.aborted) return;
    const beforeToggle = new hostWindow.CustomEvent(BEFORE_TOGGLE_EVENT, {
      bubbles: false,
      cancelable: true,
      detail: Object.freeze({
        event,
        toggle,
        close: () => close(false),
        notify,
      }),
    });
    button.dispatchEvent(beforeToggle);
    if (beforeToggle.defaultPrevented) {
      event.preventDefault();
      return;
    }
    toggle();
  }

  function onPanelClick(event) {
    if (event.target?.closest?.('[data-chat-tools-close]')) {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  }

  function onOutsidePointerDown(event) {
    if (panel.hidden) return;
    const target = event.target;
    if (target?.closest?.('#' + PANEL_ID + ', #' + BUTTON_ID)) return;
    close(false);
  }

  function onEscape(event) {
    if (event.key === 'Escape' && !panel.hidden) close(true);
  }

  function onProtectedDrawerPress(event) {
    const target = event.target;
    if (!target?.closest) return;
    if (target.closest('#' + BUTTON_ID + ', #' + PANEL_ID + ', .tle-session-shortcuts-rail, [data-tle-session-shortcut]')) {
      event.stopPropagation();
    }
  }

  function onChatLifecycle(event) {
    if (['chat-changed', 'chat-loaded', 'chat-root-changed'].includes(event?.type)) {
      const snapshot = getSnapshot();
      if (!snapshot || (activeChatKey && String(snapshot.chatKey || '') !== activeChatKey)) close(false);
    }
    scheduleRefresh();
  }

  button.addEventListener('click', onButtonClick, { signal });
  panel.addEventListener('click', onPanelClick, { signal });
  hostDocument.addEventListener('pointerdown', onOutsidePointerDown, true);
  hostDocument.addEventListener('keydown', onEscape);
  hostDocument.addEventListener('touchstart', onProtectedDrawerPress, true);
  hostDocument.addEventListener('mousedown', onProtectedDrawerPress, true);
  hostDocument.addEventListener(SHORTCUTS_EVENT, scheduleRefresh);
  hostWindow.addEventListener('resize', scheduleRefresh);

  mountTarget.append(style, button, panel);
  pageUI = sessionPages.mountUI(panel, {
    getActivePage: () => activePage,
    onFallback: id => { activePage = id; },
    onSelect: id => { activePage = id; },
  });
  unsubscribePages = sessionPages.subscribe(scheduleRefresh);
  unsubscribeChat = chatContext.subscribeLifecycle(onChatLifecycle);
  scheduleRefresh();

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    close(false);
    if (refreshFrame && typeof hostWindow.cancelAnimationFrame === 'function') {
      hostWindow.cancelAnimationFrame(refreshFrame);
    }
    if (refreshTimer) hostWindow.clearTimeout(refreshTimer);
    refreshFrame = 0;
    refreshTimer = 0;
    try { controller.abort(); } catch {}
    try { unsubscribePages?.(); } catch {}
    try { unsubscribeChat?.(); } catch {}
    try { chatContext.destroy?.(); } catch {}
    unsubscribePages = null;
    unsubscribeChat = null;
    try { pageUI?.destroy(); } catch (error) { report(onError, error, { type: 'chat-tools-ui-destroy' }); }
    pageUI = null;
    hostDocument.removeEventListener('pointerdown', onOutsidePointerDown, true);
    hostDocument.removeEventListener('keydown', onEscape);
    hostDocument.removeEventListener('touchstart', onProtectedDrawerPress, true);
    hostDocument.removeEventListener('mousedown', onProtectedDrawerPress, true);
    hostDocument.removeEventListener(SHORTCUTS_EVENT, scheduleRefresh);
    hostWindow.removeEventListener('resize', scheduleRefresh);
    button.remove();
    panel.remove();
    style.remove();
    return true;
  }

  return Object.freeze({
    button,
    panel,
    open,
    close,
    toggle,
    refresh: refreshNow,
    destroy,
    getStatus() {
      return Object.freeze({
        destroyed,
        open: !panel.hidden,
        visible: !button.hidden,
        activePage: activePage || null,
        chatKey: activeChatKey || null,
      });
    },
  });
}
