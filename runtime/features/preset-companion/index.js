const PAGE_ID = 'preset.companion';
export function createPresetCompanionModule(context) {
  const signal = context.signal;
  const services = context.services;
  const resourceCatalog = services.get('resource-catalog');
  const registry = services.get('session-pages');
  const quickUI = services.get('quick-ui');
  if (!signal || signal.aborted || !resourceCatalog?.list || !resourceCatalog?.getPresetBinding
    || !resourceCatalog?.setPresetBinding || !resourceCatalog?.activatePresetBindings
    || !registry?.register || !quickUI?.node || !quickUI?.button) {
    throw new Error('Preset Companion requires Core API v3 preset-binding services.');
  }
  let unregisterPage = null;
  let deactivateBindings = null;
  let pageState = null;
  let renderSequence = 0;
  let destroyed = false;

  function setStatus(state, message) {
    if (pageState !== state || signal.aborted) return;
    state.status.textContent = String(message || '');
  }

  function makeTextButton(label, action) {
    const button = quickUI.button(label, action, 'menu_button');
    button.classList.remove('menu_button_icon');
    return button;
  }

  async function render(state) {
    if (!state || pageState !== state || signal.aborted || destroyed) return;
    const sequence = ++renderSequence;
    state.refresh.disabled = true;
    setStatus(state, '正在读取预设和推理格式…');
    try {
      const presets = await resourceCatalog.list('preset', { mount: true });
      const formats = await resourceCatalog.list('reasoning', { mount: true });
      if (sequence !== renderSequence || pageState !== state || signal.aborted) return;
      state.list.replaceChildren();
      if (!presets.length) {
        setStatus(state, '当前无法读取对话补全预设。请打开酒馆预设设置后刷新。');
        return;
      }
      const usableFormats = formats.filter(item => !item.disabled);
      for (const preset of presets) {
        const row = quickUI.node('div', 'tle-preset-companion-row');
        row.style.display = 'flex';
        row.style.flexWrap = 'wrap';
        row.style.alignItems = 'center';
        row.style.gap = '8px';
        row.style.padding = '7px 0';
        row.style.borderBottom = '1px solid var(--SmartThemeBorderColor, currentColor)';

        const name = quickUI.node('span', 'tle-preset-companion-name', preset.label || preset.identity || '未命名预设');
        name.style.flex = '1 1 140px';
        name.style.minWidth = '0';
        name.style.overflowWrap = 'anywhere';

        const select = quickUI.node('select', 'text_pole');
        select.style.flex = '1 1 180px';
        select.style.minWidth = '0';
        select.setAttribute('aria-label', '预设「' + String(preset.label || preset.identity || '') + '」的推理格式绑定');

        const unbound = quickUI.node('option', '', '不绑定（由角色方案决定）');
        unbound.value = '';
        select.appendChild(unbound);

        const binding = resourceCatalog.getPresetBinding(preset);
        for (const format of usableFormats) {
          const option = quickUI.node('option', '', format.label || format.value);
          option.value = String(format.value);
          select.appendChild(option);
        }
        if (binding && !usableFormats.some(item => String(item.value) === String(binding.value))) {
          const stale = quickUI.node('option', '', '原绑定格式不可用（可解除绑定）');
          stale.value = String(binding.value);
          stale.disabled = true;
          select.appendChild(stale);
        }
        select.value = binding?.value == null ? '' : String(binding.value);
        select.disabled = Boolean(preset.disabled);

        select.addEventListener('change', async () => {
          const selected = usableFormats.find(item => String(item.value) === String(select.value)) || null;
          const previousValue = binding?.value == null ? '' : String(binding.value);
          select.disabled = true;
          try {
            const result = await resourceCatalog.setPresetBinding(preset, selected);
            if (pageState === state && !signal.aborted) {
              state.status.textContent = result.changed
                ? '已保存「' + String(preset.label || preset.identity || '当前预设') + '」的推理格式绑定。'
                : '绑定没有变化，无需写入。';
            }
          } catch (error) {
            select.value = previousValue;
            setStatus(state, '保存失败：' + (error?.message || String(error)));
          } finally {
            if (pageState === state && !signal.aborted) select.disabled = Boolean(preset.disabled);
          }
        }, { signal });

        row.append(name, select);
        state.list.appendChild(row);
      }
      setStatus(state, '已读取 ' + presets.length + ' 个预设、' + usableFormats.length + ' 个可用推理格式。');
    } catch (error) {
      setStatus(state, '读取失败：' + (error?.message || String(error)));
    } finally {
      if (pageState === state && sequence === renderSequence && !signal.aborted) {
        state.refresh.disabled = false;
      }
    }
  }

  function mountPage(container) {
    const root = quickUI.node('div', 'tle-preset-companion');
    const description = quickUI.node('p', 'notes',
      '为每个对话补全预设独立绑定推理格式。手动切换预设时生效；通过配套侠应用角色方案时，由统一事务仲裁，不会重复切换。');
    const toolbar = quickUI.node('div', 'flex-container alignItemsCenter');
    const status = quickUI.node('p', 'notes', '等待读取…');
    const list = quickUI.node('div', 'tle-preset-companion-list');
    const state = { root, status, list, refresh: null };
    const refresh = makeTextButton('刷新预设与格式', () => void render(state));
    state.refresh = refresh;
    toolbar.appendChild(refresh);
    root.append(description, toolbar, status, list);
    container.replaceChildren(root);
    pageState = state;
    void render(state);
    return () => {
      if (pageState === state) {
        pageState = null;
        renderSequence++;
      }
      root.remove();
    };
  }

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    renderSequence++;
    try { deactivateBindings?.(); } catch {}
    deactivateBindings = null;
    try { unregisterPage?.(); } catch {}
    unregisterPage = null;
    pageState?.root?.remove();
    pageState = null;
    return true;
  }

  try {
    deactivateBindings = resourceCatalog.activatePresetBindings();
    unregisterPage = registry.register({
      id: PAGE_ID,
      label: '预设配套',
      order: 34,
      mount: mountPage,
      onActivate() {
        if (pageState) void render(pageState);
      },
    });
  } catch (error) {
    destroy();
    throw error;
  }

  signal.addEventListener('abort', destroy, { once: true });
  return destroy;
}
