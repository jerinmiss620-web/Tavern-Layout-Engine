const DEBUGGER_ID = 'tle-mobile-debugger';
const RESTORE_BUTTON_ID = 'tle-debugger-restore';
const DEBUGGER_ISOLATED_EVENTS = [
  'pointerdown', 'pointerup', 'mousedown', 'mouseup',
  'touchstart', 'touchend', 'click', 'dblclick', 'contextmenu',
];

function isolateHostPointerEvents(target) {
  if (!target?.addEventListener) return;
  const stop = event => event.stopPropagation();
  for (const type of DEBUGGER_ISOLATED_EVENTS) {
    target.addEventListener(type, stop);
  }
}

function closeDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === 'function') {
    try {
      if (dialog.open) dialog.close();
      else dialog.removeAttribute('open');
      return;
    } catch {}
  }
  dialog.removeAttribute('open');
}

function formatConsoleValue(value) {
  if (typeof value === 'string') return value;
  try {
    const json = JSON.stringify(value);
    return json === undefined ? String(value) : json;
  } catch {
    return String(value);
  }
}

export function createMobileDebugger(options = {}) {
  const hostWindow = options.hostWindow || null;
  const hostDocument = options.hostDocument || hostWindow?.document || null;
  const onReport = typeof options.onReport === 'function' ? options.onReport : null;
  const onCapture = typeof options.onCapture === 'function' ? options.onCapture : null;
  if (!hostWindow || !hostDocument?.createElement) {
    throw new Error('[TLE Mobile Debugger] 缺少宿主 window/document。');
  }

  let panel = null;
  let restoreButton = null;
  let destroyed = false;
  let minimized = false;
  let executionActive = false;
  let fullscreenListenersAttached = false;

  function getFullscreenElement() {
    return hostDocument.fullscreenElement || hostDocument.webkitFullscreenElement || null;
  }

  function getPanelMount() {
    const fullscreenElement = getFullscreenElement();
    if (fullscreenElement && fullscreenElement !== hostDocument.body
      && fullscreenElement !== hostDocument.documentElement
      && typeof fullscreenElement.appendChild === 'function') {
      return { root: fullscreenElement, mode: 'fullscreen-element' };
    }
    if (fullscreenElement) {
      return { root: hostDocument.body || hostDocument.documentElement, mode: 'fullscreen-document-root' };
    }
    const nativeDrawerHost = hostDocument.querySelector(
      '#AdvancedFormatting.openDrawer, #advanced_formatting.openDrawer'
    );
    if (nativeDrawerHost) return { root: nativeDrawerHost, mode: 'advanced-formatting' };
    return { root: hostDocument.body || hostDocument.documentElement, mode: 'body-fallback' };
  }

  function getRestoreMount() {
    const fullscreenElement = getFullscreenElement();
    if (fullscreenElement && fullscreenElement !== hostDocument.body
      && fullscreenElement !== hostDocument.documentElement
      && typeof fullscreenElement.appendChild === 'function') {
      return { root: fullscreenElement, mode: 'fullscreen-element' };
    }
    return {
      root: hostDocument.body || hostDocument.documentElement,
      mode: fullscreenElement ? 'fullscreen-document-root' : 'body-fallback',
    };
  }

  function presentPanel() {
    if (!panel || destroyed) return null;
    const mount = getPanelMount();
    if (mount.root && panel.parentElement !== mount.root) mount.root.appendChild(panel);
    panel.dataset.tleMount = mount.mode;
    panel.dataset.tleMinimized = 'false';
    if (typeof panel.showModal === 'function' && !panel.open) {
      try {
        panel.showModal();
        panel.dataset.tleTopLayer = 'native-dialog';
      } catch {
        panel.setAttribute('open', '');
        panel.dataset.tleTopLayer = 'open-attribute-fallback';
      }
    } else if (!panel.open) {
      panel.setAttribute('open', '');
      panel.dataset.tleTopLayer = 'open-attribute-fallback';
    }
    return panel;
  }

  function detachFullscreenListeners() {
    if (!fullscreenListenersAttached) return;
    hostDocument.removeEventListener('fullscreenchange', syncRestoreButtonMount);
    hostDocument.removeEventListener('webkitfullscreenchange', syncRestoreButtonMount);
    fullscreenListenersAttached = false;
  }

  function removeRestoreButton() {
    detachFullscreenListeners();
    const current = restoreButton || hostDocument.getElementById(RESTORE_BUTTON_ID);
    try { current?.hidePopover?.(); } catch {}
    try { current?.remove(); } catch {}
    restoreButton = null;
    return Boolean(current);
  }

  function syncRestoreButtonMount() {
    // Removing a fullscreen root detaches the handle before fullscreenchange fires.
    if (!minimized || !restoreButton) return false;
    const mount = getRestoreMount();
    if (restoreButton.parentElement === mount.root) {
      restoreButton.dataset.tleMount = mount.mode;
      return true;
    }

    const usesPopover = restoreButton.dataset.tlePositioning === 'top-layer-popover';
    if (usesPopover) {
      try { restoreButton.hidePopover(); } catch {}
    }
    mount.root.appendChild(restoreButton);
    restoreButton.dataset.tleMount = mount.mode;

    if (usesPopover) {
      try {
        restoreButton.showPopover();
        if (!restoreButton.matches(':popover-open')) {
          throw new Error('showPopover() returned without entering the Top Layer');
        }
      } catch (error) {
        try { restoreButton.hidePopover?.(); } catch {}
        restoreButton.removeAttribute('popover');
        restoreButton.dataset.tlePositioning = 'fixed-document-root-fallback';
        restoreButton.dataset.tlePositioningError = String(error?.message || error);
      }
    }
    return true;
  }

  function attachFullscreenListeners() {
    if (fullscreenListenersAttached) return;
    hostDocument.addEventListener('fullscreenchange', syncRestoreButtonMount);
    hostDocument.addEventListener('webkitfullscreenchange', syncRestoreButtonMount);
    fullscreenListenersAttached = true;
  }

  function captureIncidentSnapshot(trigger) {
    if (!onCapture) return null;
    const capturedAt = new Date().toISOString();
    const debuggerPanelOpenAtCapture = Boolean(panel?.open);
    try {
      const report = onCapture({
        trigger,
        capturedAt,
        debuggerPanelOpenAtCapture,
        minimizedAtCapture: minimized,
      });
      if (!report || typeof report !== 'object') {
        throw new Error('引擎诊断服务尚未就绪。');
      }
      return {
        ...report,
        incidentCapture: {
          capturedAt,
          trigger,
          debuggerPanelOpenAtCapture,
          minimizedAtCapture: minimized,
          captureOrder: 'read-only snapshot before debugger restore or clipboard access',
          clipboardUsed: false,
        },
      };
    } catch (error) {
      return {
        incidentCapture: {
          capturedAt,
          trigger,
          debuggerPanelOpenAtCapture,
          minimizedAtCapture: minimized,
          captureOrder: 'read-only snapshot before debugger restore or clipboard access',
          clipboardUsed: false,
        },
        captureError: String(error?.message || error),
      };
    }
  }

  function renderIncidentSnapshot(snapshot) {
    if (!snapshot || !panel) return false;
    const output = panel.querySelector('[data-debug-output]');
    if (!output) return false;
    try { output.textContent = JSON.stringify(snapshot, null, 2); }
    catch { output.textContent = String(snapshot); }
    output.dataset.debugOutputKind = 'incident-snapshot';
    output.scrollTop = 0;
    return true;
  }

  function restore() {
    if (destroyed || !panel) return null;
    minimized = false;
    removeRestoreButton();
    return presentPanel();
  }

  function close() {
    if (destroyed) return false;
    minimized = false;
    if (panel) panel.dataset.tleMinimized = 'false';
    removeRestoreButton();
    closeDialog(panel);
    return true;
  }

  function createRestoreButton() {
    if (restoreButton?.isConnected) {
      syncRestoreButtonMount();
      return restoreButton;
    }

    const stale = hostDocument.getElementById(RESTORE_BUTTON_ID);
    if (stale && stale !== restoreButton) {
      try { stale.hidePopover?.(); } catch {}
      stale.remove();
    }

    const button = hostDocument.createElement('button');
    button.id = RESTORE_BUTTON_ID;
    button.className = 'menu_button interactable tle-debug-restore';
    button.type = 'button';
    button.setAttribute('aria-label', '保存故障现场并展开 TLE 调试台');
    button.title = '保存故障现场并展开 TLE 调试台';
    button.dataset.tleIncidentCapture = 'before-restore';
    button.innerHTML = '<i class="fa-solid fa-code" aria-hidden="true"></i>';
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      // Capture before opening the modal so the debugger cannot hide the incident.
      const snapshot = captureIncidentSnapshot('minimized-restore-handle');
      restore();
      if (snapshot) renderIncidentSnapshot(snapshot);
    });
    isolateHostPointerEvents(button);

    const mount = getRestoreMount();
    mount.root.appendChild(button);
    button.dataset.tleMount = mount.mode;

    let popoverError = null;
    if (typeof button.showPopover === 'function') {
      button.setAttribute('popover', 'manual');
      try {
        button.showPopover();
        if (!button.matches(':popover-open')) {
          throw new Error('showPopover() returned without entering the Top Layer');
        }
        button.dataset.tlePositioning = 'top-layer-popover';
      } catch (error) {
        popoverError = error;
        try { button.hidePopover?.(); } catch {}
        button.removeAttribute('popover');
      }
    } else {
      popoverError = new Error('Popover API unavailable');
    }

    if (!button.dataset.tlePositioning) {
      button.removeAttribute('popover');
      button.dataset.tlePositioning = 'fixed-document-root-fallback';
      button.dataset.tlePositioningError = String(popoverError?.message || popoverError);
    }

    restoreButton = button;
    attachFullscreenListeners();
    return button;
  }

  function minimize() {
    if (destroyed || !panel) return false;
    if (!minimized) {
      minimized = true;
      panel.dataset.tleMinimized = 'true';
      closeDialog(panel);
    }
    createRestoreButton();
    return true;
  }

  function open() {
    if (destroyed) return null;

    if (minimized && panel) return restore();
    const existing = hostDocument.getElementById(DEBUGGER_ID);
    if (existing) {
      panel = existing;
      if (minimized || restoreButton) return restore();
      return presentPanel();
    }

    panel = hostDocument.createElement('dialog');
    panel.id = DEBUGGER_ID;
    panel.className = 'popup left_aligned_dialogue_popup';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'TLE 移动端调试台');
    panel.innerHTML = [
      '<header class="tle-debug-head">',
      '<strong>TLE Debugger</strong>',
      '<span>移动端调试台</span>',
      '<div class="tle-debug-window-actions">',
      '<button class="menu_button interactable" type="button" data-debug-action="minimize" aria-label="最小化" title="最小化"><i class="fa-solid fa-minus" aria-hidden="true"></i></button>',
      '<button class="menu_button interactable" type="button" data-debug-action="close" aria-label="关闭" title="关闭"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>',
      '</div>',
      '</header>',
      '<div class="tle-debug-body">',
      '<p class="tle-debug-hint">在宿主酒馆页面执行 JavaScript。最小化后点击悬浮入口，会先保存故障现场，再打开调试台；采集不刷新页面、不改变被调查按钮状态，也不需要剪贴板。</p>',
      '<textarea class="text_pole interactable" data-debug-code spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="// 示例：&#10;return [...document.querySelectorAll(&quot;#reasoning_select&quot;)].map(el => ({tag:el.tagName,value:el.value,html:el.outerHTML}));"></textarea>',
      '<div class="tle-debug-actions">',
      '<button class="menu_button interactable" type="button" data-debug-action="run">运行 JS</button>',
      '<button class="menu_button interactable" type="button" data-debug-action="capture">采集现场</button>',
      '<button class="menu_button interactable" type="button" data-debug-action="copy">复制结果</button>',
      '<button class="menu_button interactable" type="button" data-debug-action="clear">清空</button>',
      '<button class="menu_button interactable" type="button" data-debug-action="report">复制完整诊断</button>',
      '</div>',
      '<div class="tle-debug-label">执行结果 / console 输出</div>',
      '<pre class="text_pole" data-debug-output>等待执行。可使用 TLE.inspect(selector)、TLE.ancestors(selector)、TLE.styles(selector)。</pre>',
      '<div class="tle-debug-label">快捷查询</div>',
      '<div class="tle-debug-actions">',
      '<button class="menu_button interactable" type="button" data-debug-action="reasoning">检查推理控件</button>',
      '<button class="menu_button interactable" type="button" data-debug-action="station">检查信息站</button>',
      '</div>',
      '</div>',
    ].join('');

    // Mount into the active native fullscreen element when one exists. Otherwise
    // preserve TT's Advanced Formatting event path, then fall back to the host body.
    presentPanel();

    panel.addEventListener('cancel', event => {
      event.preventDefault();
      close();
    });

    panel.addEventListener('click', async event => {
      const button = event.target?.closest?.('[data-debug-action]');
      if (!button || !panel.contains(button)) return;

      const action = button.dataset.debugAction;
      const output = panel.querySelector('[data-debug-output]');
      const code = panel.querySelector('[data-debug-code]');

      if (action === 'minimize') {
        minimize();
        return;
      }
      if (action === 'close') {
        close();
        return;
      }
      if (action === 'clear') {
        output.textContent = '';
        delete output.dataset.debugOutputKind;
        return;
      }
      if (action === 'capture') {
        const snapshot = captureIncidentSnapshot('debugger-panel');
        if (snapshot) renderIncidentSnapshot(snapshot);
        else output.textContent = '现场采集服务尚未就绪。';
        return;
      }
      if (action === 'copy') {
        try {
          if (!hostWindow.navigator?.clipboard?.writeText) {
            throw new Error('当前环境未开放剪贴板 API；可长按结果文本手动复制。');
          }
          await hostWindow.navigator.clipboard.writeText(output.textContent);
          output.textContent += '\n\n[已复制]';
        } catch (error) {
          output.textContent += '\n复制失败：' + (error?.message || error);
        }
        return;
      }
      if (action === 'report') {
        try { await onReport?.(); }
        catch (error) { output.textContent = '诊断报告生成失败：' + (error?.message || error); }
        return;
      }
      if (action === 'reasoning') {
        code.value = "return [...document.querySelectorAll('#reasoning_select, #AdvancedFormatting select, #openai_reasoning_effort')].map(el => ({tag:el.tagName,id:el.id,value:el.value,selectedText:el.selectedOptions?.[0]?.textContent?.trim(),options:[...(el.options||[])].map(o=>({value:o.value,text:o.textContent.trim(),selected:o.selected})),html:el.outerHTML.slice(0,3000)}));";
      } else if (action === 'station') {
        code.value = "return [...document.querySelectorAll('.tle-sidebar-info, .tle-sidebar-info *')].slice(0,100).map(el => {const s=getComputedStyle(el),r=el.getBoundingClientRect();return {tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',text:el.children.length?'':el.textContent?.trim().slice(0,120),display:s.display,visibility:s.visibility,opacity:s.opacity,color:s.color,rect:{x:r.x,y:r.y,width:r.width,height:r.height}}});";
      }

      if (action === 'run' || action === 'reasoning' || action === 'station') {
        if (executionActive) {
          output.textContent = '上一段 JavaScript 尚未执行完成，请稍后再运行。';
          return;
        }
        executionActive = true;
        const executionControls = panel.querySelectorAll(
          '[data-debug-action="run"], [data-debug-action="reasoning"], [data-debug-action="station"]'
        );
        executionControls.forEach(control => { control.disabled = true; });
        const logs = [];
        const methods = ['log', 'info', 'warn', 'error', 'debug'];
        const consoleObject = hostWindow.console;
        const original = Object.create(null);

        for (const method of methods) {
          original[method] = consoleObject?.[method];
          try {
            if (consoleObject) {
              consoleObject[method] = (...args) => {
                logs.push('[console.' + method + '] ' + args.map(formatConsoleValue).join(' '));
                if (logs.length > 100) logs.shift();
              };
            }
          } catch {}
        }

        try {
          if (typeof hostWindow.Function !== 'function') {
            throw new Error('当前宿主不支持 JavaScript 动态执行。');
          }
          const runner = hostWindow.Function(
            'TLE',
            'window',
            'document',
            'return (async()=>{' + code.value + '\n})()'
          );
          const TLE = {
            inspect(selector, root = hostDocument) {
              return [...root.querySelectorAll(selector)].slice(0, 100).map(el => ({
                tag: el.tagName,
                id: el.id,
                className: typeof el.className === 'string' ? el.className : '',
                text: el.children.length ? '' : (el.textContent || '').trim().slice(0, 200),
                html: el.outerHTML?.slice(0, 4000),
                value: 'value' in el ? el.value : undefined,
                rect: ((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height }))(el.getBoundingClientRect()),
              }));
            },
            styles(selector, root = hostDocument) {
              return [...root.querySelectorAll(selector)].slice(0, 100).map(el => {
                const style = hostWindow.getComputedStyle(el);
                const rect = el.getBoundingClientRect();
                return {
                  selector,
                  tag: el.tagName,
                  id: el.id,
                  className: typeof el.className === 'string' ? el.className : '',
                  display: style.display,
                  visibility: style.visibility,
                  opacity: style.opacity,
                  color: style.color,
                  background: style.backgroundColor,
                  position: style.position,
                  zIndex: style.zIndex,
                  overflow: style.overflow,
                  pointerEvents: style.pointerEvents,
                  rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
                };
              });
            },
            ancestors(selector) {
              const element = hostDocument.querySelector(selector);
              if (!element) return [];
              const rows = [];
              let current = element;
              while (current && rows.length < 20) {
                const style = hostWindow.getComputedStyle(current);
                const rect = current.getBoundingClientRect();
                rows.push({
                  tag: current.tagName,
                  id: current.id,
                  className: typeof current.className === 'string' ? current.className : '',
                  display: style.display,
                  visibility: style.visibility,
                  opacity: style.opacity,
                  position: style.position,
                  zIndex: style.zIndex,
                  overflow: style.overflow,
                  rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
                });
                current = current.parentElement;
              }
              return rows;
            },
          };

          const result = await runner(TLE, hostWindow, hostDocument);
          let rendered;
          try { rendered = JSON.stringify(result, null, 2); }
          catch { rendered = String(result); }
          output.textContent = [rendered ?? String(result), ...logs].filter(Boolean).join('\n\n')
            || '执行完成（无返回值）。';
        } catch (error) {
          output.textContent = (error?.name || 'Error') + ': ' + (error?.message || error)
            + '\n' + (error?.stack || '');
        } finally {
          for (const method of methods) {
            try { consoleObject[method] = original[method]; } catch {}
          }
          executionActive = false;
          executionControls.forEach(control => { control.disabled = false; });
        }
      }
    });
    isolateHostPointerEvents(panel);

    presentPanel();
    return panel;
  }

  function destroy() {
    if (destroyed) return false;
    close();
    destroyed = true;
    const current = panel || hostDocument.getElementById(DEBUGGER_ID);
    closeDialog(current);
    try { current?.remove(); } catch {}
    panel = null;
    minimized = false;
    return true;
  }

  return Object.freeze({
    open,
    minimize,
    restore,
    close,
    destroy,
    get panel() { return panel; },
    get isMinimized() { return minimized; },
  });
}
