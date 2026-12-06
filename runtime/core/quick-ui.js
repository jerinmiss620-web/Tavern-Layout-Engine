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
    styleNode.textContent = STYLE + "/* Centered modal surfaces for the group manager and information-station quick pickers. */\n      body.tle-quick-modal-open { overflow: hidden !important; }\n      .tle-quick-overlay {\n        position: fixed;\n        inset: 0;\n        z-index: 10080;\n        display: grid;\n        place-items: center;\n        padding: 16px;\n        box-sizing: border-box;\n        /* The scrim dims the page without blurring the popup or its contents. */\n        background: rgb(0 0 0 / 48%);\n      }\n      .tle-quick-surface {\n        display: flex;\n        flex-direction: column;\n        gap: 7px;\n        width: min(960px, calc(100vw - 32px));\n        height: min(780px, calc(100dvh - 40px));\n        max-height: calc(100dvh - 32px);\n        min-height: 280px;\n        min-width: 0;\n        padding: 14px;\n        box-sizing: border-box;\n        overflow: hidden;\n        text-align: left;\n        color: var(--SmartThemeBodyColor, inherit);\n      }\n\n      /* All TLE popup bodies use an opaque theme-aware surface. This explicitly\n         overrides host .popup glass skins without changing native or third-party popups. */\n      #tle-chat-tools-panel,\n      #tle-global-search-panel > .tle-search-surface,\n      #tle-quick-picker > .tle-quick-surface {\n        color: var(--SmartThemeBodyColor, inherit) !important;\n        background: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1) !important;\n        background-image: none !important;\n        background-blend-mode: normal !important;\n        -webkit-backdrop-filter: none !important;\n        backdrop-filter: none !important;\n        opacity: 1 !important;\n      }\n\n      #tle-quick-picker > .tle-quick-picker-surface {\n        width: min(560px, calc(100vw - 32px));\n        height: min(680px, 70dvh);\n        max-height: calc(100dvh - 32px);\n        min-height: 280px;\n        min-width: 0;\n        padding: 14px;\n        gap: 10px;\n        box-sizing: border-box;\n        overflow: visible;\n      }\n      /* Companion plan management uses the Session Tools plan-page height.\n         Desktop stays 560px wide (wider than Session Tools' 460px). */\n      #tle-quick-picker[data-tle-quick-panel=\"companion-manager\"] > .tle-quick-picker-surface {\n        height: min(80dvh, 700px);\n        max-height: min(80dvh, 700px);\n      }\n.tle-quick-picker-surface .tle-quick-heading {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  min-width: 0;\n  padding-bottom: 10px;\n  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n}\n.tle-quick-picker-surface .tle-quick-title {\n  min-width: 0;\n  font-size: 1.08em;\n  font-weight: 700;\n}\n.tle-quick-picker-surface .tle-quick-close {\n  display: grid;\n  flex: 0 0 34px;\n  place-items: center;\n  width: 34px;\n  height: 34px;\n  padding: 0;\n  border: 0;\n  border-radius: 9px;\n  color: inherit;\n  background: rgb(127 127 127 / 12%);\n  font-size: 21px;\n  line-height: 1;\n  cursor: pointer;\n}\n.tle-quick-picker-surface .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }\n.tle-quick-picker-surface .tle-search-field { flex: 0 0 auto; }\n.tle-quick-picker-surface .scrollableInner {\n  flex: 1 1 auto;\n  min-height: 0 !important;\n  overflow: auto;\n  overscroll-behavior: contain;\n}\n\n      .tle-quick-manager .tle-quick-heading {\n        display: flex;\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        align-items: center;\n        gap: 6px;\n        min-width: 0;\n        padding-bottom: 8px;\n        border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n      }\n      .tle-quick-manager .tle-quick-title {\n        flex: 1 1 auto;\n        min-width: 0;\n        overflow: hidden;\n        text-overflow: ellipsis;\n        white-space: nowrap;\n        font-size: 1.12em;\n        font-weight: 700;\n      }\n      .tle-quick-manager .tle-quick-heading-actions {\n        display: flex;\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        align-items: center;\n        justify-content: flex-end;\n        gap: 4px;\n        min-width: 0;\n        margin-left: auto;\n      }\n      .tle-quick-manager .tle-quick-heading-actions[hidden] { display: none !important; }\n      .tle-quick-manager .tle-quick-heading-actions > button {\n        flex: 0 0 auto;\n        white-space: nowrap;\n      }\n      .tle-quick-manager .tle-quick-close {\n        display: grid;\n        place-items: center;\n        flex: 0 0 36px;\n        width: 36px;\n        height: 36px;\n        padding: 0;\n        border: 0;\n        border-radius: 8px;\n        color: inherit;\n        background: rgb(127 127 127 / 12%);\n        font-size: 20px;\n        line-height: 1;\n        cursor: pointer;\n      }\n      .tle-quick-manager .tle-quick-close:hover { background: rgb(127 127 127 / 22%); }\n      .tle-quick-manager .tle-quick-hint,\n      .tle-quick-manager .tle-quick-status {\n        flex: 0 0 auto;\n        opacity: .68;\n        font-size: .82em;\n      }\n      .tle-quick-manager .tle-quick-tabs,\n      .tle-quick-manager .tle-quick-operations {\n        flex: 0 0 auto;\n        gap: 5px;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-tabs {\n        flex-wrap: nowrap;\n        overflow-x: auto;\n        padding-bottom: 3px;\n      }\n      .tle-quick-manager .tle-quick-tabs > button { flex: 0 0 auto; }\n      .tle-quick-manager .tle-quick-tabs > button[aria-pressed=\"true\"],\n      .tle-quick-manager .tle-quick-group-bar > button[aria-pressed=\"true\"] {\n        border-color: var(--SmartThemeQuoteColor, currentColor);\n        color: var(--SmartThemeQuoteColor, inherit);\n      }\n      .tle-quick-manager .tle-quick-group-bar {\n        flex: 0 0 auto;\n        flex-wrap: nowrap;\n        gap: 6px;\n        min-width: 0;\n        overflow-x: auto;\n        padding: 3px 0 8px;\n        border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 18%));\n      }\n      .tle-quick-manager .tle-quick-group-bar > button { flex: 0 0 auto; }\n      .tle-quick-manager .tle-quick-edit {\n        display: grid;\n        grid-template-columns: minmax(0, 1fr) repeat(3, auto);\n        align-items: center;\n        gap: 8px;\n        flex: 0 0 auto;\n        min-width: 0;\n      }\n      .tle-quick-manager .tle-quick-edit > input { width: 100%; min-width: 0; }\n      .tle-quick-manager .tle-quick-list .checkbox_label {\n        display: flex;\n        align-items: flex-start;\n        gap: 10px;\n        width: 100%;\n        min-width: 0;\n        margin: 0;\n        padding: 8px 4px;\n        border-bottom: 1px solid rgb(127 127 127 / 12%);\n        box-sizing: border-box;\n      }\n      .tle-quick-manager .tle-quick-list .checkbox_label:last-child { border-bottom: 0; }\n      .tle-quick-manager .tle-quick-list .checkbox_label > span {\n        min-width: 0;\n        overflow-wrap: anywhere;\n      }\n\n      /* Quick picker entries are plain list rows, not Tavern menu buttons.\n         Keep the native popup surface and group headings; remove only the\n         inherited button skin from each selectable option. */\n      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel=\"groups\"]) .tle-quick-option {\n        appearance: none !important;\n        -webkit-appearance: none !important;\n        display: flex !important;\n        align-items: flex-start !important;\n        justify-content: flex-start !important;\n        width: 100% !important;\n        min-width: 0 !important;\n        min-height: 0 !important;\n        margin: 0 !important;\n        padding: 7px 8px !important;\n        border: 0 !important;\n        border-radius: 0 !important;\n        outline: 0;\n        box-shadow: none !important;\n        background: transparent !important;\n        color: var(--SmartThemeBodyColor, inherit) !important;\n        font: inherit !important;\n        font-weight: 400;\n        line-height: 1.4;\n        text-align: left !important;\n        text-decoration: none !important;\n        cursor: pointer;\n      }\n      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel=\"groups\"]) .tle-quick-option:hover,\n      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel=\"groups\"]) .tle-quick-option:focus-visible {\n        border: 0 !important;\n        outline: 0 !important;\n        box-shadow: none !important;\n        background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 8%, transparent) !important;\n        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit)) !important;\n      }\n      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel=\"groups\"]) .tle-quick-option[aria-pressed=\"true\"] {\n        color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit)) !important;\n        font-weight: 600;\n      }\n      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel=\"groups\"]) .tle-quick-option:disabled {\n        opacity: .45;\n        cursor: not-allowed;\n        background: transparent !important;\n      }\n      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel=\"groups\"]) .tle-quick-option-row {\n        display: flex;\n        align-items: center;\n        gap: 9px;\n        width: 100%;\n        min-width: 0;\n      }\n      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel=\"groups\"]) .tle-quick-option-copy {\n        display: flex;\n        flex: 1 1 auto;\n        flex-direction: column;\n        align-items: flex-start;\n        min-width: 0;\n        gap: 2px;\n      }\n      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel=\"groups\"]) .tle-quick-option-name {\n        display: block;\n        width: 100%;\n        min-width: 0;\n        overflow: hidden;\n        text-overflow: ellipsis;\n        white-space: nowrap;\n      }\n      #tle-quick-picker[data-tle-quick-panel]:not([data-tle-quick-panel=\"groups\"]) .tle-quick-option small {\n        font-size: .8em;\n        opacity: .62;\n      }\n\n      @media (max-width: 700px) {\n        .tle-quick-overlay { padding: 8px; }\n        .tle-quick-surface {\n          width: 100%;\n          height: calc(100dvh - 16px);\n          max-height: calc(100dvh - 16px);\n          min-height: 220px;\n          padding: 12px;\n          gap: 10px;\n          border-radius: 12px;\n        }\n\n        .tle-quick-manager .tle-quick-edit {\n          grid-template-columns: repeat(3, minmax(0, 1fr));\n          gap: 6px;\n        }\n        .tle-quick-manager .tle-quick-edit > input { grid-column: 1 / -1; }\n        .tle-quick-manager .tle-quick-create-row {\n          grid-template-columns: minmax(0, 1fr) auto;\n        }\n        .tle-quick-manager .tle-quick-target-row {\n          grid-template-columns: minmax(0, 1fr) repeat(2, auto);\n          gap: 5px;\n        }\n        .tle-quick-manager .tle-quick-target-row > button,\n        .tle-quick-manager .tle-quick-create-row > button {\n          padding-inline: 8px;\n        }\n        .tle-quick-manager .tle-quick-operations > button {\n          flex: 1 1 calc(50% - 6px);\n        }\n        .tle-quick-manager .tle-quick-group-tag {\n          max-width: 38%;\n          padding-inline: 6px;\n        }\n        .tle-quick-manager .tle-quick-item {\n          gap: 7px;\n          padding-block: 8px;\n        }\n        .tle-quick-avatar {\n          flex-basis: 29px;\n          width: 29px;\n          height: 29px;\n          border-radius: 6px;\n        }\n        .tle-quick-manager .tle-quick-edit > button {\n          min-width: 0;\n          padding-inline: 6px;\n        }\n        .tle-quick-picker-surface {\n          translate: 0 clamp(16px, 2.5dvh, 24px);\n          width: 85dvw;\n          height: 80dvh;\n          max-width: 85dvw;\n          max-height: 80dvh;\n          min-height: 240px;\n          padding: 12px;\n          gap: 9px;\n          border-radius: 12px;\n          overflow: visible;\n        }\n        /* Companion management/editing needs the same usable mobile width as\n           the Session Tools panel. Keep their 560px desktop width unchanged. */\n        #tle-quick-picker:is([data-tle-quick-panel=\"companion-manager\"], [data-tle-quick-panel=\"companion-editor\"]) > .tle-quick-picker-surface {\n          width: calc(100vw - 16px);\n          max-width: calc(100vw - 16px);\n        }\n      }\n\n      ";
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
