const DEBUGGER_ID = 'tle-mobile-debugger';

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
  if (!hostWindow || !hostDocument?.createElement) {
    throw new Error('[TLE Mobile Debugger] 缺少宿主 window/document。');
  }

  let panel = null;
  let destroyed = false;
  let executionActive = false;

  function open() {
    if (destroyed) return null;

    const existing = hostDocument.getElementById(DEBUGGER_ID);
    if (existing) {
      panel = existing;
      if (typeof panel.showModal === 'function' && !panel.open) {
        try { panel.showModal(); } catch { panel.setAttribute('open', ''); }
      } else if (!panel.open) {
        panel.setAttribute('open', '');
      }
      return panel;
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
      '<button class="menu_button interactable" type="button" data-debug-action="close" aria-label="关闭"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>',
      '</header>',
      '<div class="tle-debug-body">',
      '<p class="tle-debug-hint">在宿主酒馆页面执行 JavaScript。可使用 window、document，以及 TLE 辅助查询对象。</p>',
      '<textarea class="text_pole interactable" data-debug-code spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="// 示例：&#10;return [...document.querySelectorAll(&quot;#reasoning_select&quot;)].map(el => ({tag:el.tagName,value:el.value,html:el.outerHTML}));"></textarea>',
      '<div class="tle-debug-actions">',
      '<button class="menu_button interactable" type="button" data-debug-action="run">运行 JS</button>',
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

    // TT dismisses taps/focus outside an active native drawer. When Advanced
    // Formatting is already open, keep the debugger inside that real event path.
    // Do not install capture-phase propagation blockers: they can disable child buttons.
    const nativeDrawerHost = hostDocument.querySelector(
      '#AdvancedFormatting.openDrawer, #advanced_formatting.openDrawer'
    );
    const mount = nativeDrawerHost || hostDocument.body || hostDocument.documentElement;
    mount.appendChild(panel);
    panel.dataset.tleMount = nativeDrawerHost ? 'advanced-formatting' : 'body-fallback';

    panel.addEventListener('cancel', event => {
      event.preventDefault();
      closeDialog(panel);
    });

    panel.addEventListener('click', async event => {
      const button = event.target?.closest?.('[data-debug-action]');
      if (!button || !panel.contains(button)) return;

      const action = button.dataset.debugAction;
      const output = panel.querySelector('[data-debug-output]');
      const code = panel.querySelector('[data-debug-code]');

      if (action === 'close') {
        closeDialog(panel);
        return;
      }
      if (action === 'clear') {
        output.textContent = '';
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

    try {
      if (typeof panel.showModal === 'function') {
        panel.showModal();
        panel.dataset.tleTopLayer = 'native-dialog';
      } else {
        panel.setAttribute('open', '');
        panel.dataset.tleTopLayer = 'open-attribute-fallback';
      }
    } catch (error) {
      panel.setAttribute('open', '');
      panel.dataset.tleTopLayer = 'open-attribute-fallback';
    }
    return panel;
  }

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    const current = panel || hostDocument.getElementById(DEBUGGER_ID);
    closeDialog(current);
    try { current?.remove(); } catch {}
    panel = null;
    return true;
  }

  return Object.freeze({
    open,
    destroy,
    get panel() { return panel; },
  });
}
