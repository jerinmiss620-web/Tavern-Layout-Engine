const PANEL_ID = 'tle-quick-picker';
const STYLE_ID = 'tle-v3-quick-ui-style';
const SELECT_IDS = new Set([
  'settings_preset_openai',
  'connection_profiles',
  'world_info',
  'themes',
  'reasoning_select',
]);

const STYLE = `
body.tle-quick-modal-open { overflow: hidden !important; }
.tle-v3-quick-overlay {
  position: fixed;
  inset: 0;
  z-index: 10080;
  display: grid;
  place-items: center;
  padding: 16px;
  box-sizing: border-box;
  background: rgb(0 0 0 / 48%);
}
.tle-v3-quick-surface {
  display: flex !important;
  flex-direction: column;
  gap: 10px;
  width: min(560px, calc(100vw - 32px));
  height: min(680px, 70dvh);
  max-height: calc(100dvh - 32px);
  min-height: 220px;
  min-width: 0;
  padding: 14px;
  box-sizing: border-box;
  overflow: auto;
  color: var(--SmartThemeBodyColor, inherit);
  background: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1);
  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
  border-radius: 12px;
  text-align: start;
}
.tle-v3-quick-surface .tle-quick-heading {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
}
.tle-v3-quick-surface .tle-quick-title {
  min-width: 0;
  overflow: hidden;
  font-size: 1.08em;
  font-weight: 700;
  text-overflow: ellipsis;
}
.tle-v3-quick-surface .tle-quick-close {
  display: grid;
  flex: 0 0 34px;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 9px;
  color: inherit;
  background: rgb(127 127 127 / 12%);
  font-size: 21px;
  line-height: 1;
  cursor: pointer;
}
.tle-v3-quick-surface .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }
.tle-v3-quick-surface .tle-quick-heading-actions[hidden] { display: none !important; }
@media (max-width: 700px) {
  .tle-v3-quick-overlay { padding: 8px; }
  .tle-v3-quick-surface {
    width: 100%;
    height: calc(100dvh - 16px);
    max-height: calc(100dvh - 16px);
    min-height: 180px;
    padding: 12px;
  }
}
`;

function fail(message) {
  return new Error('[TLE Quick UI] ' + message);
}

function unsupported(capability, message) {
  const error = fail(message);
  error.code = 'TLE_HOST_CAPABILITY_UNSUPPORTED';
  error.capability = capability;
  return error;
}

export function createQuickUIService(options = {}) {
  const hostAdapter = options.hostAdapter || null;
  const hostWindow = options.hostWindow || hostAdapter?.hostWindow || null;
  const hostDocument = options.hostDocument || hostAdapter?.hostDocument || null;
  const AbortControllerCtor = options.AbortController || hostWindow?.AbortController;
  const importCache = new Map();
  let panel = null;
  let sequence = 0;
  let destroyed = false;
  let styleNode = null;

  if (!hostWindow || !hostDocument?.createElement || !hostDocument.body) {
    throw fail('需要完整的宿主 window/document。');
  }
  if (typeof AbortControllerCtor !== 'function') {
    throw fail('宿主 AbortController 不可用。');
  }

  function assertAlive() {
    if (destroyed) throw fail('Service 已销毁。');
  }

  function ensureStyle() {
    assertAlive();
    if (styleNode?.isConnected) return styleNode;
    const existing = hostDocument.getElementById(STYLE_ID);
    if (existing) throw fail('检测到重复 Quick UI 样式节点。');
    styleNode = hostDocument.createElement('style');
    styleNode.id = STYLE_ID;
    styleNode.textContent = STYLE;
    (hostDocument.head || hostDocument.documentElement).appendChild(styleNode);
    return styleNode;
  }

  function createNode(tagName, className = '', text = '') {
    assertAlive();
    const tag = String(tagName || '').toLowerCase();
    if (!/^[a-z][a-z0-9-]{0,30}$/.test(tag)) throw fail('无效元素标签：' + tag);
    const node = hostDocument.createElement(tag);
    node.className = String(className || '');
    node.textContent = String(text ?? '');
    return node;
  }

  function closePanelInternal(restoreFocus = true) {
    const current = panel;
    if (!current) return false;
    panel = null;
    try { current.abort.abort(); } catch {}
    current.node?.remove();
    hostDocument.body.classList.remove('tle-quick-modal-open');
    current.trigger?.setAttribute?.('aria-expanded', 'false');
    if (restoreFocus && current.trigger?.isConnected) {
      try { current.trigger.focus({ preventScroll: true }); } catch {}
    }
    return true;
  }

  function makePanel(ownerId, title, trigger, moduleName) {
    assertAlive();
    closePanelInternal(false);
    ensureStyle();
    const existing = hostDocument.getElementById(PANEL_ID);
    if (existing) throw fail('发现非 Quick UI 所有的同 ID 弹窗；拒绝覆盖。');

    const module = String(moduleName || ownerId).trim();
    if (!module || module.length > 96) throw fail('弹窗模块标识无效。');
    const node = createNode('div', 'tle-quick-overlay tle-v3-quick-overlay');
    node.id = PANEL_ID;
    node.dataset.tleQuickPanel = module;
    node.dataset.tleOwner = ownerId;
    node.setAttribute('role', 'presentation');

    const body = createNode('section', 'popup tle-quick-surface tle-quick-picker-surface tle-v3-quick-surface');
    body.setAttribute('role', 'dialog');
    body.setAttribute('aria-modal', 'true');
    body.setAttribute('aria-label', String(title || ''));
    body.tabIndex = -1;
    node.appendChild(body);

    const controller = new AbortControllerCtor();
    const current = {
      node, body, trigger: trigger || null, module, ownerId,
      abort: controller, sequence: ++sequence, headingActions: null,
    };
    panel = current;
    hostDocument.body.classList.add('tle-quick-modal-open');
    trigger?.setAttribute?.('aria-expanded', 'true');

    const heading = createNode('div', 'flex-container alignItemsCenter justifySpaceBetween tle-quick-heading');
    const headingTitle = createNode('b', 'tle-quick-title', title);
    const headingActions = createNode('div', 'tle-quick-heading-actions');
    headingActions.hidden = true;
    const closeButton = createNode('button', 'tle-quick-close', '×');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', '关闭');
    closeButton.addEventListener('click', () => closePanelInternal(), { signal: controller.signal });
    heading.append(headingTitle, headingActions, closeButton);
    current.headingActions = headingActions;
    body.appendChild(heading);

    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick']) {
      node.addEventListener(type, event => event.stopPropagation(), { signal: controller.signal });
    }
    node.addEventListener('click', event => {
      if (event.target === node) closePanelInternal();
    }, { signal: controller.signal });
    hostDocument.addEventListener('pointerdown', event => {
      if (panel === current && !node.contains(event.target) && !trigger?.contains?.(event.target)) {
        closePanelInternal(false);
      }
    }, { capture: true, signal: controller.signal });
    hostDocument.addEventListener('keydown', event => {
      if (panel !== current || event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      closePanelInternal();
    }, { capture: true, signal: controller.signal });

    hostDocument.body.appendChild(node);
    try { body.focus({ preventScroll: true }); } catch {}
    return current;
  }

  function select(id) {
    assertAlive();
    const key = String(id || '');
    if (!SELECT_IDS.has(key)) return null;
    const element = hostDocument.getElementById(key);
    return element?.tagName === 'SELECT' && element.isConnected ? element : null;
  }

  function withWorldInfoControl(action) {
    assertAlive();
    if (typeof action !== 'function') throw fail('withWorldInfoControl 需要回调。');
    // Only use the real connected native control. Do not reach into TT's
    // undocumented parked-panel runtime to force-mount a drawer.
    return action(select('world_info'));
  }

  function withThemeControl(action) {
    assertAlive();
    if (typeof action !== 'function') throw fail('withThemeControl 需要回调。');
    if (typeof hostAdapter?.withThemeControl !== 'function') return action(null);
    return hostAdapter.withThemeControl(action);
  }

  function modelSelects() {
    assertAlive();
    const root = hostDocument.querySelector('#rm_api_block');
    if (!root) return Object.freeze([]);
    const result = [...root.querySelectorAll('select[id]')].filter(element => {
      if (!/model/i.test(element.id)) return false;
      for (let node = element; node && node !== root; node = node.parentElement) {
        if (node.hidden) return false;
        try {
          if (hostWindow.getComputedStyle(node).display === 'none') return false;
        } catch { return false; }
      }
      return element.isConnected;
    });
    return Object.freeze(result);
  }

  async function importScript(path) {
    assertAlive();
    const source = String(path || '');
    if (!/^\/scripts\/[a-z0-9._/-]+\.js$/i.test(source) || source.includes('..')) {
      throw fail('仅允许导入酒馆 /scripts/ 下的模块。');
    }
    if (importCache.has(source)) return importCache.get(source);
    if (typeof hostAdapter?.importHostModule !== 'function') {
      throw unsupported('script:import', '当前宿主不支持已验证的原生脚本导入接口。');
    }
    const task = Promise.resolve().then(() => hostAdapter.importHostModule(source))
      .catch(error => {
        importCache.delete(source);
        throw error;
      });
    importCache.set(source, task);
    return task;
  }

  function closeChatTools() {
    assertAlive();
    if (typeof options.closeChatTools === 'function') return options.closeChatTools();
    const target = hostDocument.getElementById('tle-chat-tools-panel');
    if (!target) return false;
    target.hidden = true;
    target.setAttribute('aria-hidden', 'true');
    return true;
  }

  function createModuleView({ id, signal } = {}) {
    assertAlive();
    const ownerId = String(id || '').trim();
    if (!/^[a-z][a-z0-9.-]{0,95}$/.test(ownerId)) throw fail('无效模块 ID。');
    if (!signal || typeof signal.aborted !== 'boolean' ||
        typeof signal.addEventListener !== 'function' ||
        typeof signal.removeEventListener !== 'function' || signal.aborted) {
      throw fail('必须绑定有效且尚未终止的模块 AbortSignal。');
    }
    let viewDestroyed = false;
    function assertActive() {
      assertAlive();
      if (viewDestroyed || signal.aborted) throw fail('模块服务引用已失效：' + ownerId);
    }
    function onAbort() {
      viewDestroyed = true;
      if (panel?.ownerId === ownerId) closePanelInternal(false);
    }
    signal.addEventListener('abort', onAbort, { once: true });

    function createButton(label, action, className = 'menu_button') {
      assertActive();
      if (typeof action !== 'function') throw fail('button 需要点击回调。');
      const button = createNode('button', className, label);
      if (button.classList.contains('menu_button')) button.classList.add('menu_button_icon');
      button.type = 'button';
      button.addEventListener('click', action, { signal });
      return button;
    }

    const view = Object.freeze({
      node(...args) { assertActive(); return createNode(...args); },
      button(...args) { return createButton(...args); },
      select(id) { assertActive(); return select(id); },
      withWorldInfoControl(action) { assertActive(); return withWorldInfoControl(action); },
      withThemeControl(action) { assertActive(); return withThemeControl(action); },
      modelSelects() { assertActive(); return modelSelects(); },
      makePanel(title, trigger, moduleName) {
        assertActive();
        return makePanel(ownerId, title, trigger, moduleName);
      },
      closePanel(restoreFocus = true) {
        assertActive();
        if (panel?.ownerId !== ownerId) return false;
        return closePanelInternal(restoreFocus);
      },
      isCurrentPanel(value) {
        assertActive();
        return panel === value && panel?.ownerId === ownerId;
      },
      getCurrentPanelModule() {
        assertActive();
        return panel?.ownerId === ownerId ? panel.module : null;
      },
      closeOwnedPanel(prefix) {
        assertActive();
        if (panel?.ownerId !== ownerId) return false;
        const value = String(prefix || '');
        if (value && !panel.module.startsWith(value)) return false;
        return closePanelInternal(false);
      },
      closeChatTools() { assertActive(); return closeChatTools(); },
      importScript(path) { assertActive(); return importScript(path); },
      nextSequence() { assertActive(); return ++sequence; },
      destroy() {
        if (viewDestroyed) return false;
        viewDestroyed = true;
        signal.removeEventListener('abort', onAbort);
        if (panel?.ownerId === ownerId) closePanelInternal(false);
        return true;
      },
    });
    return view;
  }

  return Object.freeze({
    createModuleView,
    destroy() {
      if (destroyed) return false;
      closePanelInternal(false);
      styleNode?.remove();
      styleNode = null;
      importCache.clear();
      destroyed = true;
      return true;
    },
  });
}
