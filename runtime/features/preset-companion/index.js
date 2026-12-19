// One compact entry point hosts both reasoning-format and prompt-entry scheme management.
const ENTRY_SELECTOR = '[data-tle-preset-scheme-entry], [data-tle-preset-reasoning-entry]';

export function createPresetCompanionModule(context) {
  const signal = context.signal;
  const services = context.services;
  const resourceCatalog = services.get('resource-catalog');
  const quickUI = services.get('quick-ui');
  if (!signal || signal.aborted || !resourceCatalog?.list || !resourceCatalog?.getPresetBinding
    || !resourceCatalog?.setPresetBinding || !resourceCatalog?.applyCurrentPresetBinding
    || !resourceCatalog?.activatePresetBindings
    || !resourceCatalog?.getPromptEntrySchemes || !resourceCatalog?.getPresetPromptEntryScheme
    || !resourceCatalog?.savePromptEntryScheme || !resourceCatalog?.savePresetConfiguration
    || !resourceCatalog?.renamePromptEntryScheme
    || !resourceCatalog?.deletePromptEntryScheme || !resourceCatalog?.setPresetPromptEntryScheme
    || !resourceCatalog?.applyPromptEntryScheme
    || !quickUI?.node || !quickUI?.button || !quickUI?.select || !quickUI?.importScript) {
    throw new Error('Preset Companion requires Core API v3 preset and prompt-entry scheme services.');
  }

  let entryButton = null;
  let deactivateBindings = null;
  let modalState = null;
  let renderSequence = 0;
  let destroyed = false;
  let utilsPromise = null;
  let promptModulePromise = null;
  const activePopupClosers = new Set();

  function assertActive() {
    if (destroyed || signal.aborted) throw new Error('预设方案模块已停用。');
  }

  function nativeContext() {
    const anchor = quickUI.select('settings_preset_openai') || quickUI.select('reasoning_select');
    const hostWindow = anchor?.ownerDocument?.defaultView;
    const getter = hostWindow?.SillyTavern?.getContext;
    if (typeof getter !== 'function') {
      throw new Error('当前酒馆没有提供已验证的原生上下文，无法打开原生弹窗。');
    }
    const native = getter.call(hostWindow.SillyTavern);
    if ((!native?.Popup && typeof native?.callGenericPopup !== 'function') ||
        !native?.POPUP_TYPE || !native?.POPUP_RESULT ||
        typeof native.getPresetManager !== 'function') {
      throw new Error('当前酒馆没有提供完整的原生弹窗或推理格式管理接口。');
    }
    return native;
  }

  function openNativePopup(content, type, options = {}) {
    assertActive();
    const native = nativeContext();
    content.dataset.tleNativePopup = '';
    const popupType = native.POPUP_TYPE[type];
    if (popupType == null) throw new Error('酒馆原生弹窗类型不可用：' + type);
    if (typeof native.Popup !== 'function') {
      return {
        popup: null,
        promise: Promise.resolve(native.callGenericPopup(content, popupType, '', options)),
        affirmative: native.POPUP_RESULT.AFFIRMATIVE,
        close: () => false,
      };
    }

    const popup = new native.Popup(content, popupType, '', options);
    let closed = false;
    const close = () => {
      if (closed) return false;
      closed = true;
      activePopupClosers.delete(close);
      try { void popup.completeCancelled?.(); } catch {}
      return true;
    };
    activePopupClosers.add(close);
    signal.addEventListener('abort', close, { once: true });
    let shown;
    try {
      shown = popup.show();
    } catch (error) {
      close();
      signal.removeEventListener('abort', close);
      throw error;
    }
    const promise = Promise.resolve(shown).finally(() => {
      closed = true;
      activePopupClosers.delete(close);
      signal.removeEventListener('abort', close);
    });
    return {
      popup,
      promise,
      affirmative: native.POPUP_RESULT.AFFIRMATIVE,
      close,
    };
  }

  function setStatus(state, message) {
    if (modalState !== state || signal.aborted) return;
    state.status.textContent = String(message || '');
  }

  function makeTextButton(label, action) {
    const button = quickUI.button(label, action, 'menu_button');
    button.classList.remove('menu_button_icon');
    return button;
  }

  function makeIconButton(label, iconClass, action) {
    const button = quickUI.button('', action, 'menu_button menu_button_icon');
    button.setAttribute('aria-label', label);
    button.title = label;
    const icon = quickUI.node('i', iconClass);
    icon.setAttribute('aria-hidden', 'true');
    button.appendChild(icon);
    return button;
  }

  function normalizeName(value) {
    return String(value || '').trim().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  }

  async function getUtils() {
    if (!utilsPromise) utilsPromise = quickUI.importScript('/scripts/utils.js');
    return await utilsPromise;
  }


  async function getPromptManager() {
    assertActive();
    if (!promptModulePromise) {
      promptModulePromise = quickUI.importScript('/scripts/openai.js').catch(error => {
        promptModulePromise = null;
        throw error;
      });
    }
    const module = await promptModulePromise;
    await module?.getPresetApplicationPromise?.();
    assertActive();
    const manager = module?.promptManager;
    const order = promptOrder(manager);
    if (!manager || !Array.isArray(manager.serviceSettings?.prompts) || !Array.isArray(order)) {
      throw new Error('原生对话补全条目管理器尚未就绪。请先加载目标预设后重试。');
    }
    return manager;
  }

  function promptOrder(manager) {
    if (!manager) return null;
    const strategy = manager.configuration?.promptOrder?.strategy || 'global';
    if (strategy === 'global') {
      const dummyId = manager.configuration?.promptOrder?.dummyId;
      const promptOrders = manager.serviceSettings?.prompt_order;
      const list = Array.isArray(promptOrders) ? promptOrders.find(item =>
        dummyId != null && String(item?.character_id) === String(dummyId)) : null;
      if (Array.isArray(list?.order)) return list.order;
    }
    try {
      const order = manager.getPromptOrderForCharacter?.(manager.activeCharacter);
      if (Array.isArray(order)) return order;
    } catch {}
    return null;
  }

  function promptCanToggle(manager, prompt) {
    if (!prompt || !prompt.identifier) return false;
    try {
      if (typeof manager.isPromptToggleAllowed === 'function') return Boolean(manager.isPromptToggleAllowed(prompt));
    } catch { return false; }
    if (prompt.marker) return false;
    const disabled = manager.configuration?.toggleDisabled;
    return !(Array.isArray(disabled) ? disabled : []).includes(prompt.identifier);
  }

  function readPromptEntryStates(manager) {
    const order = promptOrder(manager);
    const prompts = manager?.serviceSettings?.prompts;
    if (!Array.isArray(order) || !Array.isArray(prompts)) {
      throw new Error('原生预设条目列表尚未就绪。');
    }
    const promptMap = new Map(prompts.filter(item => item?.identifier != null)
      .map(item => [String(item.identifier), item]));
    const states = Object.create(null);
    for (const entry of order) {
      if (entry?.identifier == null) continue;
      const id = String(entry.identifier);
      const prompt = promptMap.get(id);
      if (prompt && promptCanToggle(manager, prompt)) states[id] = Boolean(entry.enabled);
    }
    if (!Object.keys(states).length) throw new Error('当前预设没有可记录的可切换条目。');
    return states;
  }

  function countStates(states) {
    const values = Object.values(states);
    return values.filter(Boolean).length + '/' + values.length;
  }

  function lastSchemeSnapshot(name, candidates = null) {
    const active = resourceCatalog.getLastPromptEntryScheme?.(name);
    const schemes = candidates ?? resourceCatalog.getPromptEntrySchemes(name);
    return {
      label: active?.name || '尚未应用',
      activeId: active?.id,
      entries: schemes.map(item => ({
        key: item.id, label: item.name, detail: countStates(item.states),
        selected: item.id === active?.id, presetName: name,
      })),
    };
  }

  async function applyAndVerify(id, name) {
    // The applier validates the actual native preset and verifies only the
    // writable matched identifiers. Missing/locked entries are not failures.
    const result = await resourceCatalog.applyPromptEntryScheme(id, name);
    if (!result?.applied?.length) throw new Error('没有可应用的匹配条目，方案未应用。');
    return result;
  }

  function promptSchemePresetName(preset) {
    return String(preset?.identity || preset?.label || preset?.value || '').trim();
  }

  async function promptSchemeNameDialog(state, title, initialValue = '', destinationSchemes = null) {
    const content = quickUI.node('div', '');
    content.style.textAlign = 'left';
    const label = quickUI.node('p', 'notes', title);
    const input = quickUI.node('input', 'text_pole');
    input.type = 'text';
    input.autocomplete = 'off';
    input.value = String(initialValue || '');
    content.appendChild(label);
    let destination = null;
    if (Array.isArray(destinationSchemes)) {
      const choiceLabel = quickUI.node('label', '', '保存方式');
      destination = quickUI.node('select', 'text_pole');
      destination.dataset.tlePromptEntrySaveDestination = 'true';
      const newOption = quickUI.node('option', '', '新建方案');
      newOption.value = '';
      destination.appendChild(newOption);
      for (const scheme of destinationSchemes) {
        const option = quickUI.node('option', '', '更新已有方案：' + scheme.name);
        option.value = scheme.id;
        destination.appendChild(option);
      }
      destination.addEventListener('change', () => {
        const selected = destinationSchemes.find(scheme => scheme.id === destination.value);
        input.value = selected?.name || String(initialValue || '');
      }, { signal });
      choiceLabel.appendChild(destination);
      content.appendChild(choiceLabel);
    }
    content.appendChild(input);
    const dialog = openNativePopup(content, 'CONFIRM', {
      okButton: '保存',
      cancelButton: '取消',
      wide: true,
      allowVerticalScrolling: true,
    });
    state.childPopup = dialog;
    let result;
    try { result = await dialog.promise; }
    finally { if (state.childPopup === dialog) state.childPopup = null; }
    if (result !== dialog.affirmative || signal.aborted || modalState !== state) return null;
    const name = input.value.trim();
    if (!name) throw new Error('方案名称不能为空。');
    return destination ? { name, id: destination.value || null } : name;
  }

  async function saveCurrentPromptScheme(state, preset, existing = null) {
    const manager = await getPromptManager();
    const actualName = String(nativeContext().getPresetManager('openai')?.getSelectedPresetName?.()
      || promptSchemePresetName(preset)).trim();
    if (actualName !== promptSchemePresetName(preset)) {
      throw new Error('当前原生条目管理器加载的预设与选中的预设不一致，请刷新后重试。');
    }
    const name = await promptSchemeNameDialog(
      state,
      existing ? '将当前条目开关覆盖到方案：' + existing.name : '保存当前预设的条目启用状态为新方案。',
      existing?.name || (actualName + ' 条目方案')
    );
    if (!name) return false;
    const latestName = String(nativeContext().getPresetManager('openai')?.getSelectedPresetName?.()
      || promptSchemePresetName(preset)).trim();
    if (latestName !== promptSchemePresetName(preset)) {
      throw new Error('保存期间当前预设发生变化，请重新读取后再保存。');
    }
    const states = readPromptEntryStates(await getPromptManager());
    await resourceCatalog.savePromptEntryScheme({
      preset,
      name,
      states,
      id: existing?.id || null,
    });
    return true;
  }

  async function saveCurrentPresetConfiguration(state, preset) {
    const manager = await getPromptManager();
    const actualName = String(nativeContext().getPresetManager('openai')?.getSelectedPresetName?.()
      || promptSchemePresetName(preset)).trim();
    if (actualName !== promptSchemePresetName(preset)) {
      throw new Error('当前原生条目管理器加载的预设与选中的预设不一致，请刷新后重试。');
    }

    const destination = await promptSchemeNameDialog(
      state,
      '同时保存当前推理格式与全部可切换条目。选择已有方案可原位更新，无需另存为新方案。',
      actualName + ' 配置方案',
      resourceCatalog.getPromptEntrySchemes(preset)
    );
    if (!destination) return null;
    const { name, id } = destination;

    const latestName = String(nativeContext().getPresetManager('openai')?.getSelectedPresetName?.()
      || promptSchemePresetName(preset)).trim();
    if (latestName !== promptSchemePresetName(preset)) {
      throw new Error('保存期间当前预设发生变化，请重新读取后再保存。');
    }

    const states = readPromptEntryStates(manager);
    const formats = await resourceCatalog.list('reasoning', { mount: true });
    const reasoningSelect = quickUI.select('reasoning_select');
    const selectedValue = String(reasoningSelect?.value || '');
    const reasoning = formats.find(item => String(item.value) === selectedValue && item.disabled !== true);
    if (!reasoning) {
      throw new Error('无法确认当前实际应用的推理格式，请先切换到有效格式后重试。');
    }

    const finalName = String(nativeContext().getPresetManager('openai')?.getSelectedPresetName?.()
      || promptSchemePresetName(preset)).trim();
    if (finalName !== promptSchemePresetName(preset)
      || String(quickUI.select('reasoning_select')?.value || '') !== selectedValue) {
      throw new Error('保存期间当前预设或推理格式发生变化，请重新读取后再保存。');
    }

    return resourceCatalog.savePresetConfiguration({ preset, reasoning, name, states, id });
  }

  function inheritancePreview(manager, source) {
    const current = readPromptEntryStates(manager);
    const order = promptOrder(manager);
    const existing = new Set(order.filter(entry => entry?.identifier != null).map(entry => String(entry.identifier)));
    const definitions = new Set(manager.serviceSettings.prompts.filter(prompt => prompt?.identifier != null).map(prompt => String(prompt.identifier)));
    const states = { ...current };
    let matched = 0, missing = 0, locked = 0, added = 0;
    for (const [id, enabled] of Object.entries(source.states)) {
      if (Object.hasOwn(current, id)) { states[id] = enabled; matched++; }
      else if (existing.has(id) && definitions.has(id)) locked++;
      else missing++;
    }
    for (const id of Object.keys(current)) if (!Object.hasOwn(source.states, id)) added++;
    return { states, matched, missing, locked, added };
  }

  async function inheritPromptScheme(state, preset, sources) {
    const targetName = promptSchemePresetName(preset);
    const manager = await getPromptManager();
    const activeName = () => String(nativeContext().getPresetManager('openai')?.getSelectedPresetName?.()
      || quickUI.select('settings_preset_openai')?.selectedOptions?.[0]?.textContent || '').trim();
    if (activeName() !== targetName) throw new Error('预设已切换，请刷新。');
    if (modalState !== state || signal.aborted) return false;
    const content = quickUI.node('div', '');
    const select = quickUI.node('select', 'text_pole');
    select.dataset.tlePromptEntryInheritanceSource = 'true';
    for (const item of sources) {
      const option = quickUI.node('option', '', item.presetName + ' · ' + item.name);
      option.value = item.id;
      select.appendChild(option);
    }
    const name = quickUI.node('input', 'text_pole');
    name.type = 'text';
    name.placeholder = '新方案名称';
    const preview = quickUI.node('p', 'notes');
    preview.dataset.tlePromptEntryInheritancePreview = 'true';
    const selection = () => sources.find(item => item.id === select.value);
    let shown = null;
    const update = () => {
      const source = selection();
      if (!source) return;
      shown = inheritancePreview(manager, source);
      name.value = source.name;
      preview.textContent = '精确匹配 ' + shown.matched + ' 项；缺失 ' + shown.missing
        + ' 项；锁定 ' + shown.locked + ' 项；新增 ' + shown.added + ' 项保留当前状态。'
        + (shown.matched ? '' : ' 没有匹配条目，不可继承。');
    };
    select.addEventListener('change', update);
    content.append(
      quickUI.node('p', 'notes', '从另一预设复制条目方案到「' + targetName + '」。只按条目标识继承，保留原方案，不切换任何条目，也不修改默认绑定。'),
      quickUI.node('label', '', '来源方案'), select, quickUI.node('label', '', '新方案名称'), name, preview);
    update();
    const dialog = openNativePopup(content, 'CONFIRM', { okButton: '创建新方案', cancelButton: '取消', wide: true });
    state.childPopup = dialog;
    let result;
    try { result = await dialog.promise; }
    finally { select.removeEventListener('change', update); if (state.childPopup === dialog) state.childPopup = null; }
    if (result !== dialog.affirmative || modalState !== state || signal.aborted) return false;
    const source = selection();
    if (!source || !shown?.matched) throw new Error('没有精确匹配的条目，未创建方案。');
    if (!name.value.trim()) throw new Error('方案名称不能为空。');
    const finalManager = await getPromptManager();
    if (activeName() !== targetName) throw new Error('预设已切换，请重新预览。');
    const freshSource = resourceCatalog.getPromptEntrySchemes().find(item => item.id === source.id);
    if (!freshSource || JSON.stringify(freshSource.states) !== JSON.stringify(source.states)
      || freshSource.presetName !== source.presetName) throw new Error('来源方案已变化，请重新预览。');
    const final = inheritancePreview(finalManager, freshSource);
    if (JSON.stringify(final) !== JSON.stringify(shown)) throw new Error('目标条目状态已变化，请重新预览。');
    await resourceCatalog.savePromptEntryScheme({ preset, name: name.value.trim(), states: final.states });
    return true;
  }

  async function renamePromptScheme(state, scheme) {
    const name = await promptSchemeNameDialog(state, '重命名条目方案：' + scheme.name, scheme.name);
    if (!name) return false;
    await resourceCatalog.renamePromptEntryScheme(scheme.id, name);
    return true;
  }

  async function deletePromptScheme(state, scheme) {
    const content = quickUI.node('div', '');
    content.style.textAlign = 'left';
    content.appendChild(quickUI.node('p', 'notes',
      '确定删除「' + scheme.name + '」？删除后，引用该方案的预设默认绑定也会解除。'));
    const dialog = openNativePopup(content, 'CONFIRM', {
      okButton: '删除',
      cancelButton: '取消',
      wide: true,
    });
    state.childPopup = dialog;
    let result;
    try { result = await dialog.promise; }
    finally { if (state.childPopup === dialog) state.childPopup = null; }
    if (result !== dialog.affirmative || signal.aborted || modalState !== state) return false;
    await resourceCatalog.deletePromptEntryScheme(scheme.id);
    return true;
  }

  async function getFormatDefaults(sourceFormat) {
    assertActive();
    const native = nativeContext();
    const manager = native.getPresetManager('reasoning');
    const sourceName = String(sourceFormat?.label || sourceFormat?.value || '').trim();
    let source = null;
    if (sourceName && typeof manager?.getCompletionPresetByName === 'function') {
      source = manager.getCompletionPresetByName(sourceName);
    }
    const fallback = native.powerUserSettings?.reasoning || {};
    const value = source && typeof source === 'object' ? source : fallback;
    return {
      sourceName,
      prefix: String(value.prefix ?? ''),
      suffix: String(value.suffix ?? ''),
      separator: String(value.separator ?? ''),
    };
  }

  async function createReasoningFormat(values) {
    assertActive();
    const native = nativeContext();
    const manager = native.getPresetManager('reasoning');
    const select = quickUI.select('reasoning_select');
    if (!manager || typeof manager.savePreset !== 'function' ||
        typeof manager.getPresetList !== 'function' || !select) {
      throw new Error('高级格式化的原生推理格式管理器尚未就绪。请稍后重试。');
    }

    const utils = await getUtils();
    assertActive();
    if (typeof utils?.getSanitizedFilename !== 'function') {
      throw new Error('酒馆原生文件名校验接口不可用。');
    }
    const name = String(await utils.getSanitizedFilename(String(values.name || '').trim()) || '').trim();
    if (!name) throw new Error('推理格式名称不能为空。');
    if (normalizeName(name) === 'gui') throw new Error('GUI 是酒馆保留名称，请换一个名称。');

    const currentList = manager.getPresetList('reasoning');
    const presets = currentList?.presets;
    const names = Array.isArray(currentList?.preset_names)
      ? currentList.preset_names
      : Array.isArray(presets) ? presets.map(item => item?.name).filter(Boolean) : [];
    if (!Array.isArray(presets)) throw new Error('无法读取酒馆原生推理格式列表。');
    if (names.some(existing => normalizeName(existing) === normalizeName(name))) {
      throw new Error('推理格式「' + name + '」已经存在，请使用其他名称。');
    }

    const template = {
      name,
      prefix: String(values.prefix ?? ''),
      suffix: String(values.suffix ?? ''),
      separator: String(values.separator ?? ''),
    };

    // Save through the native PresetManager without updateList(): its default
    // update path would select the new format as an unrelated global side effect.
    // The preset coordinator applies it explicitly only when this is the active preset.
    await manager.savePreset(name, template, { skipUpdate: true });
    assertActive();

    const refreshed = manager.getPresetList('reasoning');
    if (!refreshed?.presets?.some(item => normalizeName(item?.name) === normalizeName(name))) {
      refreshed.presets.push(template);
    }
    let option = [...select.options].find(item =>
      item.value === name || item.textContent.trim() === name);
    if (!option) {
      option = select.ownerDocument.createElement('option');
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    }

    return Object.freeze({
      selectId: 'reasoning_select',
      value: name,
      label: name,
      selected: false,
      disabled: false,
      multiple: false,
    });
  }

  function createField(label, fieldName, value, multiline = false, helpText = '') {
    const wrapper = quickUI.node('label', '');
    wrapper.dataset.tleReasoningEditorRow = fieldName;
    Object.assign(wrapper.style, {
      display: 'grid', gridTemplateColumns: '4em minmax(0, 1fr)',
      alignItems: 'center', columnGap: '0.5rem', rowGap: '0.15rem',
      width: '100%', minWidth: '0', textAlign: 'left',
    });
    const caption = quickUI.node('span', '', label);
    caption.style.textAlign = 'left';
    const input = quickUI.node(multiline ? 'textarea' : 'input', 'text_pole');
    Object.assign(input.style, {
      width: '100%', minWidth: '0', maxWidth: '100%',
      boxSizing: 'border-box', margin: '0', textAlign: 'left',
    });
    if (multiline) {
      input.rows = 2;
    } else {
      input.type = 'text';
      input.autocomplete = 'off';
      if (fieldName === 'name') input.autofocus = true;
    }
    input.value = String(value ?? '');
    input.dataset.tleReasoningField = fieldName;
    wrapper.append(caption, input);
    if (helpText) {
      const help = quickUI.node('small', 'notes', helpText);
      help.dataset.tleReasoningFieldHelp = fieldName;
      Object.assign(help.style, {
        gridColumn: '1 / -1', display: 'block', textAlign: 'left',
        whiteSpace: 'normal', overflowWrap: 'anywhere',
      });
      wrapper.appendChild(help);
    }
    return { wrapper, input };
  }

  async function createAndBindFormat(preset, state, formats, select, button) {
    if (signal.aborted || modalState !== state) return;
    button.disabled = true;
    let created = null;
    let bindingSaved = false;
    try {
      const sourceFormat = formats.find(item => String(item.value) === String(select.value))
        || formats.find(item => item.selected)
        || null;
      const defaults = await getFormatDefaults(sourceFormat);
      if (signal.aborted || modalState !== state) return;

      const content = quickUI.node('div', '');
      content.dataset.tleReasoningEditor = 'true';
      content.style.textAlign = 'left';
      const note = quickUI.node('p', 'notes',
        '新格式会保存到高级格式化的原生推理格式列表，并自动绑定到所选预设；如果是当前预设，会立即切换到新格式，其他预设则在切换时自动应用。');
      note.style.textAlign = 'left';
      const purpose = quickUI.node('p', 'notes');
      const purposeText = quickUI.node('small', '',
        '用途：定义酒馆如何标记和组织推理区块。开启高级格式化中的「自动解析」后，若模型回复以前缀开头，且推理区块以后缀结束，酒馆会将两者之间的文本提取为独立推理内容，后缀之后的文本仍为普通回复。这只整理模型实际返回的文本，不会强制模型输出隐藏思维链。');
      purpose.appendChild(purposeText);
      purpose.style.textAlign = 'left';
      const fields = quickUI.node('div', 'popup-inputs');
      Object.assign(fields.style, {
        display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)',
        gap: '0.7rem', width: '100%', minWidth: '0', textAlign: 'left',
      });
      const defaultName = defaults.sourceName ? defaults.sourceName + ' 副本' : '新建推理格式';
      const nameField = createField('格式名称', 'name', defaultName, false,
        '用于在酒馆的推理格式列表中识别该格式。');
      const prefixField = createField('前缀', 'prefix', defaults.prefix, true,
        '推理区块的开始标记，须与模型实际输出一致，例如 <think>。');
      const suffixField = createField('后缀', 'suffix', defaults.suffix, true,
        '推理区块的结束标记，须与模型实际输出一致，例如 </think>。');
      const separatorField = createField('分隔符', 'separator', defaults.separator, true,
        '酒馆拼接对话上下文时，插在推理区块与普通回复之间；通常使用换行，不参与推理区块识别。');
      const { input: nameInput } = nameField;
      const { input: prefixInput } = prefixField;
      const { input: suffixInput } = suffixField;
      const { input: separatorInput } = separatorField;
      fields.append(nameField.wrapper, prefixField.wrapper, suffixField.wrapper, separatorField.wrapper);
      content.append(note, purpose, fields);

      const dialog = openNativePopup(content, 'CONFIRM', {
        okButton: '创建并绑定',
        cancelButton: '取消',
        wide: true,
        allowVerticalScrolling: true,
      });
      state.childPopup = dialog;
      let result;
      try {
        result = await dialog.promise;
      } finally {
        if (state.childPopup === dialog) state.childPopup = null;
      }
      if (result !== dialog.affirmative || signal.aborted || modalState !== state) return;

      created = await createReasoningFormat({
        name: nameInput.value,
        prefix: prefixInput.value,
        suffix: suffixInput.value,
        separator: separatorInput.value,
      });
      if (signal.aborted || modalState !== state) return;

      await resourceCatalog.setPresetBinding(preset, created);
      bindingSaved = true;
      const applied = await resourceCatalog.applyCurrentPresetBinding(preset);
      if (applied.status === 'failed') {
        throw new Error('绑定已保存，但立即应用失败：' +
          (applied.error?.message || '酒馆未能确认推理格式切换。'));
      }
      if (applied.status === 'unavailable') {
        throw new Error('绑定已保存，但新格式当前不可用；当前格式未切换。');
      }
      if (signal.aborted || modalState !== state) return;
      await render(state);
      const applyMessage = applied.status === 'applied' || applied.status === 'unchanged'
        ? '当前预设已立即切换到新格式。'
        : '切换到该预设时会自动应用新格式。';
      setStatus(state, '已创建推理格式「' + created.label + '」，并绑定到预设「' +
        String(preset.label || preset.identity || '当前预设') + '」。' + applyMessage);
    } catch (error) {
      if (created && bindingSaved) {
        setStatus(state, '格式「' + created.label + '」已创建并绑定，但立即应用失败：' +
          (error?.message || String(error)));
      } else if (created) {
        setStatus(state, '格式「' + created.label + '」已创建，但绑定失败：' +
          (error?.message || String(error)));
      } else {
        setStatus(state, '新建失败：' + (error?.message || String(error)));
      }
    } finally {
      if (modalState === state && !signal.aborted) button.disabled = false;
    }
  }

  async function render(state) {
    if (!state || modalState !== state || signal.aborted || destroyed) return;
    const sequence = ++renderSequence;
    state.refresh.disabled = true;
    setStatus(state, '正在读取预设配套…');
    try {
      const [presets, formats] = await Promise.all([
        resourceCatalog.list('preset', { mount: true }),
        resourceCatalog.list('reasoning', { mount: true }),
      ]);
      const schemes = resourceCatalog.getPromptEntrySchemes();
      if (sequence !== renderSequence || modalState !== state || signal.aborted) return;
      state.list.replaceChildren();
      if (!presets.length) {
        setStatus(state, '当前无法读取对话补全预设。请打开酒馆预设设置后刷新。');
        return;
      }

      const currentPreset = presets.find(item => item.selected) || null;
      if (!currentPreset) {
        setStatus(state, '当前无法识别已加载的对话补全预设。请打开预设设置后刷新。');
        return;
      }

      const currentName = promptSchemePresetName(currentPreset);
      const usableFormats = formats.filter(item => !item.disabled);
      const presetSchemes = new Map();
      const matchedSchemeIds = new Set();

      for (const preset of presets) {
        const presetName = promptSchemePresetName(preset);
        const matchingSchemes = schemes.filter(scheme => {
          if (scheme.presetIdentity) return String(scheme.presetIdentity) === String(preset.key);
          return String(scheme.presetName || '') === presetName;
        });
        presetSchemes.set(preset, matchingSchemes);
        for (const scheme of matchingSchemes) matchedSchemeIds.add(scheme.id);
      }

      const live = lastSchemeSnapshot(currentName, presetSchemes.get(currentPreset));
      if (sequence !== renderSequence || modalState !== state || signal.aborted) return;
      const description = quickUI.node('p', 'notes',
        '推理格式按预设独立绑定，切换时自动应用；新建格式保存到酒馆原生高级格式化列表。条目方案只保存条目标识与启用状态；「应用」只修改当前预设的条目开关，「设为默认」只修改该预设的默认绑定，两者互不影响。「保存当前配置为方案」同时保存当前推理格式和条目状态，但不改变默认方案。上次应用名称不代表实时状态。手动调整需主动保存或覆盖。');
      description.dataset.tlePresetManagerDescription = 'true';
      description.style.textAlign = 'left';
      description.style.fontSize = 'clamp(12px, 0.85em, 14px)';
      description.style.margin = '0.35rem 0 0.45rem';
      state.list.appendChild(description);

      const createReasoningRow = (preset, isCurrentPreset) => {
        const row = quickUI.node('div', 'flex-container alignItemsCenter');
        row.dataset.tlePresetReasoningRow = 'true';
        row.dataset.tlePresetReasoningPreset = promptSchemePresetName(preset);
        if (isCurrentPreset) row.dataset.tlePresetReasoningCurrent = 'true';
        row.style.gap = '0.5rem';

        const label = quickUI.node('span', '', '推理格式');
        label.dataset.tlePresetReasoningLabel = 'true';
        label.style.whiteSpace = 'nowrap';

        const select = quickUI.node('select', 'text_pole flex1');
        select.dataset.tlePresetReasoningSelect = 'true';
        select.setAttribute('aria-label',
          '预设「' + String(preset.label || preset.identity || '') + '」的推理格式');

        const unbound = quickUI.node('option', '', '未绑定');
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

        let currentValue = binding?.value == null ? '' : String(binding.value);
        select.value = currentValue;
        select.disabled = Boolean(preset.disabled);
        select.addEventListener('change', async () => {
          const selected = usableFormats.find(item => String(item.value) === String(select.value)) || null;
          const previousValue = currentValue;
          let bindingSaved = false;
          select.disabled = true;
          try {
            const result = await resourceCatalog.setPresetBinding(preset, selected);
            bindingSaved = true;
            currentValue = selected?.value == null ? '' : String(selected.value);
            let applyMessage = '';
            if (isCurrentPreset && selected) {
              const applied = await resourceCatalog.applyCurrentPresetBinding(preset);
              if (applied.status === 'failed') {
                throw new Error(applied.error?.message || '酒馆未能确认推理格式切换。');
              }
              if (applied.status === 'unavailable') {
                throw new Error('该推理格式当前不可用；当前格式未切换。');
              }
              if (applied.status === 'applied' || applied.status === 'unchanged') {
                applyMessage = '已立即应用当前预设的推理格式。';
              } else if (applied.status === 'not-current' || applied.status === 'superseded') {
                applyMessage = '绑定已保存；当前预设或推理格式已变化，没有覆盖后续操作。';
              }
            } else if (isCurrentPreset && !selected) {
              applyMessage = '已解除推理格式绑定，当前实际格式保持不变。';
            }
            if (modalState === state && !signal.aborted) {
              state.status.textContent = applyMessage || (result.changed
                ? '已保存「' + String(preset.label || preset.identity || '当前预设') + '」的推理格式绑定。'
                : '绑定没有变化，无需写入。');
            }
          } catch (error) {
            if (!bindingSaved) select.value = previousValue;
            setStatus(state, (bindingSaved ? '绑定已保存，但应用失败：' : '保存失败：')
              + (error?.message || String(error)));
          } finally {
            if (modalState === state && !signal.aborted) select.disabled = Boolean(preset.disabled);
          }
        }, { signal });

        const createButton = makeTextButton('新建', () =>
          void createAndBindFormat(preset, state, usableFormats, select, createButton));
        createButton.disabled = Boolean(preset.disabled);
        createButton.dataset.tlePresetReasoningCreate = 'true';
        row.append(label, select, createButton);
        return row;
      };

      const appendSchemeRows = (container, schemeList, preset, isCurrentPreset, lastAppliedId = null) => {
        if (!schemeList.length) return;

        for (const scheme of schemeList) {
          const row = quickUI.node('div', 'flex-container alignItemsCenter');
          row.dataset.tlePromptEntrySchemeRow = 'true';
          row.style.gap = '0.5rem';
          row.style.marginBottom = '0.35rem';
          const copy = quickUI.node('div', 'flex1');
          copy.style.minWidth = '0';
          copy.style.overflowWrap = 'anywhere';
          const name = quickUI.node('strong', '', scheme.name);
          const stateValues = Object.values(scheme.states || {});
          const enabledCount = stateValues.filter(enabled => enabled === true).length;
          const totalCount = stateValues.length;
          const detail = quickUI.node('small', 'notes', enabledCount + '/' + totalCount);
          detail.dataset.tlePromptEntrySchemeCount = 'true';
          detail.style.marginLeft = '0.45rem';
          detail.style.whiteSpace = 'nowrap';
          detail.title = '开启条目数/条目总数';
          detail.setAttribute('aria-label', enabledCount + ' 个已开启，' + totalCount + ' 个条目');
          copy.append(name, detail);

          const actions = quickUI.node('div', 'flex-container alignItemsCenter');
          actions.dataset.tlePromptEntrySchemeActions = 'true';
          actions.style.flexShrink = '0';
          actions.style.gap = '0.25rem';
          const belongsToPreset = Boolean(preset
            && (String(scheme.presetIdentity) === String(preset.key)
              || (!scheme.presetIdentity && scheme.presetName === promptSchemePresetName(preset))));
          const belongsToCurrentPreset = Boolean(isCurrentPreset && belongsToPreset);
          const presetDefault = belongsToPreset
            ? resourceCatalog.getPresetPromptEntryScheme(preset)
            : null;
          const isDefaultScheme = belongsToPreset && presetDefault?.id === scheme.id;
          const isLastAppliedScheme = Boolean(belongsToCurrentPreset && lastAppliedId && scheme.id === lastAppliedId);

          if (isLastAppliedScheme) {
            row.dataset.tlePromptEntryLastApplied = 'true';
            row.style.borderLeft = '2px solid var(--SmartThemeQuoteColor, currentColor)';
            row.style.paddingLeft = '0.45rem';
            const lastAppliedTag = quickUI.node('span', '', '当前（上次应用）');
            lastAppliedTag.dataset.tlePromptEntryLastAppliedBadge = 'true';
            lastAppliedTag.style.display = 'inline-block';
            lastAppliedTag.style.marginLeft = '0.45rem';
            lastAppliedTag.style.fontSize = '0.8em';
            lastAppliedTag.style.fontWeight = '600';
            lastAppliedTag.style.color = 'var(--SmartThemeQuoteColor, inherit)';
            lastAppliedTag.style.border = '1px solid var(--SmartThemeQuoteColor, inherit)';
            lastAppliedTag.style.borderRadius = '999px';
            lastAppliedTag.style.padding = '0.05em 0.5em';
            lastAppliedTag.style.whiteSpace = 'nowrap';
            lastAppliedTag.title = '当前预设最近一次应用的方案（手动调整单条开关不会自动变更此标记）';
            copy.appendChild(lastAppliedTag);
          }

          if (isDefaultScheme) {
            const currentTag = quickUI.node('span', '', '默认');
            currentTag.dataset.tlePromptEntryCurrent = 'true';
            currentTag.style.color = 'var(--SmartThemeQuoteColor, inherit)';
            currentTag.style.border = '1px solid var(--SmartThemeQuoteColor, inherit)';
            currentTag.style.borderRadius = '999px';
            currentTag.style.padding = '0.1em 0.55em';
            currentTag.style.whiteSpace = 'nowrap';
            actions.appendChild(currentTag);
          }
          if (belongsToCurrentPreset) {
            const applyButton = makeTextButton('应用', async () => {
              if (applyButton.disabled) return;
              applyButton.disabled = true;
              let resultMessage = '';
              try {
                const result = await applyAndVerify(scheme.id, currentName);
                resultMessage = '已应用「' + scheme.name + '」：成功 ' +
                  (result?.applied?.length ?? 0) + ' 项，跳过 ' +
                  ((result?.missing?.length ?? 0) + (result?.locked?.length ?? 0)) + ' 项（缺失 ' +
                  (result?.missing?.length ?? 0) + '，锁定 ' + (result?.locked?.length ?? 0) +
                  '）；新增 ' + (result?.newEntries?.length ?? 0) + ' 项保持原状态。默认方案未改变。';
              } catch (error) {
                resultMessage = '应用失败：' + (error?.message || String(error));
              } finally {
                if (modalState === state && !signal.aborted) {
                  await render(state);
                  if (resultMessage) setStatus(state, resultMessage);
                }
              }
            });
            applyButton.dataset.tlePromptEntryApply = 'true';
            applyButton.title = isLastAppliedScheme ? '重新应用该方案的条目开关' : '将该方案的条目开关应用到当前预设';
            actions.appendChild(applyButton);
          }

          if (belongsToPreset && !isDefaultScheme) {
            const defaultButton = makeTextButton('设为默认', async () => {
              if (defaultButton.disabled) return;
              defaultButton.disabled = true;
              try {
                await resourceCatalog.setPresetPromptEntryScheme(preset, scheme.id);
                if (modalState === state && !signal.aborted) {
                  await render(state);
                  setStatus(state, '已将「' + scheme.name + '」设为预设「'
                    + promptSchemePresetName(preset) + '」的默认方案；当前条目状态未改变。');
                }
              } catch (error) {
                setStatus(state, '设置默认失败：' + (error?.message || String(error)));
              } finally {
                if (modalState === state && !signal.aborted) defaultButton.disabled = false;
              }
            });
            defaultButton.dataset.tlePromptEntrySetDefault = 'true';
            actions.appendChild(defaultButton);
          }

          const overwriteButton = makeIconButton('覆盖', 'fa-solid fa-floppy-disk fa-fw', async () => {
            if (!belongsToCurrentPreset) return;
            overwriteButton.disabled = true;
            try {
              if (await saveCurrentPromptScheme(state, currentPreset, scheme)) {
                await render(state);
                setStatus(state, '已用当前完整条目状态更新「' + scheme.name + '」，方案 ID 与角色引用保持不变。');
              }
            } catch (error) {
              setStatus(state, '覆盖失败：' + (error?.message || String(error)));
            } finally {
              if (modalState === state && !signal.aborted) overwriteButton.disabled = false;
            }
          });
          overwriteButton.disabled = !belongsToCurrentPreset;
          if (!belongsToCurrentPreset) overwriteButton.title = '切换到该预设后才能覆盖';

          const renameButton = makeIconButton('重命名', 'fa-solid fa-pen-to-square fa-fw', async () => {
            renameButton.disabled = true;
            try {
              if (await renamePromptScheme(state, scheme)) {
                setStatus(state, '已重命名条目方案。');
                await render(state);
              }
            } catch (error) {
              setStatus(state, '重命名失败：' + (error?.message || String(error)));
            } finally {
              if (modalState === state && !signal.aborted) renameButton.disabled = false;
            }
          });
          const deleteButton = makeIconButton('删除', 'fa-solid fa-trash-can fa-fw', async () => {
            deleteButton.disabled = true;
            try {
              if (await deletePromptScheme(state, scheme)) {
                setStatus(state, '已删除条目方案。');
                await render(state);
              }
            } catch (error) {
              setStatus(state, '删除失败：' + (error?.message || String(error)));
            } finally {
              if (modalState === state && !signal.aborted) deleteButton.disabled = false;
            }
          });

          actions.append(overwriteButton, renameButton, deleteButton);
          row.append(copy, actions);
          container.appendChild(row);
        }
      };

      const createEntryHeader = (hasSchemes) => {
        const header = quickUI.node('div', 'flex-container alignItemsCenter');
        header.dataset.tlePromptEntryHeading = 'true';
        header.style.justifyContent = 'space-between';
        header.style.gap = '0.5rem';
        header.style.margin = '0.35rem 0 0.15rem';
        header.appendChild(quickUI.node('span', '', '条目方案'));
        if (!hasSchemes) {
          const empty = quickUI.node('small', 'notes', '无');
          empty.dataset.tlePromptEntryEmpty = 'true';
          empty.style.marginLeft = 'auto';
          empty.style.whiteSpace = 'nowrap';
          header.appendChild(empty);
        }
        return header;
      };

      const createPresetSection = (preset, isCurrentPreset, schemeList) => {
        const section = quickUI.node('div', '');
        section.dataset.tlePromptEntryPresetGroup = String(preset.key || '');
        if (isCurrentPreset) section.dataset.tlePresetManagerCurrentPreset = 'true';

        const heading = quickUI.node('p', '');
        heading.dataset.tlePromptEntryPresetHeading = 'true';
        heading.style.textAlign = 'left';
        heading.style.margin = '0.4rem 0 0.15rem';
        if (isCurrentPreset) {
          heading.append(
            quickUI.node('strong', '', '当前预设：'),
            quickUI.node('strong', '', promptSchemePresetName(preset)),
          );
        } else {
          heading.appendChild(quickUI.node('strong', '', promptSchemePresetName(preset)));
        }
        section.appendChild(heading);
        section.appendChild(createReasoningRow(preset, isCurrentPreset));
        const entryHeader = createEntryHeader(schemeList.length > 0);
        const hasMatchedLastApplied = Boolean(isCurrentPreset && live.activeId
          && schemeList.some(scheme => scheme.id === live.activeId));
        if (isCurrentPreset && schemeList.length && !hasMatchedLastApplied) {
          entryHeader.appendChild(quickUI.node('small', 'notes', '上次应用：' + live.label));
        }
        section.appendChild(entryHeader);
        appendSchemeRows(section, schemeList, preset, isCurrentPreset, isCurrentPreset ? live.activeId : null);
        if (isCurrentPreset) {
          const saveButton = makeTextButton('保存当前配置为方案', async () => {
            saveButton.disabled = true;
            try {
              const saved = await saveCurrentPresetConfiguration(state, currentPreset);
              if (saved && modalState === state && !signal.aborted) {
                setStatus(state, '已保存当前预设的推理格式与条目方案；默认方案未改变。');
                await render(state);
              }
            } catch (error) {
              setStatus(state, '保存失败：' + (error?.message || String(error)));
            } finally {
              if (modalState === state && !signal.aborted) saveButton.disabled = false;
            }
          });
          saveButton.dataset.tlePromptEntrySaveCurrent = 'true';
          const actions = quickUI.node('div', 'flex-container alignItemsCenter');
          actions.dataset.tlePresetConfigurationActions = 'true';
          actions.style.justifyContent = 'center';
          actions.appendChild(saveButton);
          const sources = schemes.filter(item => item.presetName !== currentName);
          if (sources.length) {
            const inherit = makeTextButton('继承方案', async () => {
              inherit.disabled = true;
              try {
                if (await inheritPromptScheme(state, currentPreset, sources)) {
                  await render(state);
                  setStatus(state, '已创建继承方案，原方案与当前条目状态均未修改。');
                }
              } catch (error) { setStatus(state, '继承失败：' + (error?.message || String(error))); }
              finally { inherit.disabled = false; }
            });
            inherit.dataset.tlePromptEntryInherit = 'true';
            actions.appendChild(inherit);
          }
          section.appendChild(actions);
        }
        return section;
      };

      const currentSection = createPresetSection(
        currentPreset, true, presetSchemes.get(currentPreset) || []);
      state.list.appendChild(currentSection);

      const otherPresets = presets.filter(preset => preset !== currentPreset);
      if (otherPresets.length) {
        const divider = quickUI.node('hr', '');
        divider.dataset.tlePromptEntryDivider = 'true';
        divider.style.margin = '0.45rem 0';
        const otherHeading = quickUI.node('p', '');
        otherHeading.dataset.tlePresetManagerOtherHeading = 'true';
        otherHeading.style.textAlign = 'left';
        otherHeading.style.margin = '0.4rem 0 0.15rem';
        otherHeading.appendChild(quickUI.node('strong', '', '其他预设'));
        state.list.append(divider, otherHeading);

        for (const [index, preset] of otherPresets.entries()) {
          const section = createPresetSection(preset, false, presetSchemes.get(preset) || []);
          if (index > 0) {
            section.dataset.tlePromptEntryGroupBorder = 'true';
            section.style.borderTop = '1px solid var(--SmartThemeBorderColor, currentColor)';
            section.style.marginTop = '0.35rem';
            section.style.paddingTop = '0.35rem';
          }
          state.list.appendChild(section);
        }
      }

      const orphanSchemes = schemes.filter(scheme => !matchedSchemeIds.has(scheme.id));
      if (orphanSchemes.length) {
        const orphanHeading = quickUI.node('p', '');
        orphanHeading.dataset.tlePresetManagerOrphanHeading = 'true';
        orphanHeading.style.textAlign = 'left';
        orphanHeading.style.margin = '0.5rem 0 0.15rem';
        orphanHeading.appendChild(quickUI.node('strong', '', '未匹配预设的条目方案'));
        state.list.appendChild(orphanHeading);

        const orphanGroups = new Map();
        for (const scheme of orphanSchemes) {
          const key = String(scheme.presetIdentity || scheme.presetName || '未知预设');
          let group = orphanGroups.get(key);
          if (!group) {
            group = { name: String(scheme.presetName || key), schemes: [] };
            orphanGroups.set(key, group);
          }
          group.schemes.push(scheme);
        }
        for (const [index, group] of orphanGroups.values().entries()) {
          const section = quickUI.node('div', '');
          section.dataset.tlePromptEntryPresetGroup = 'orphan:' + index;
          if (index > 0) {
            section.style.borderTop = '1px solid var(--SmartThemeBorderColor, currentColor)';
            section.style.marginTop = '0.35rem';
            section.style.paddingTop = '0.35rem';
          }
          const heading = quickUI.node('p', '');
          heading.dataset.tlePromptEntryPresetHeading = 'true';
          heading.style.textAlign = 'left';
          heading.style.margin = '0.4rem 0 0.15rem';
          heading.appendChild(quickUI.node('strong', '', group.name));
          section.appendChild(heading);
          section.appendChild(createEntryHeader(true));
          appendSchemeRows(section, group.schemes, null, false);
          state.list.appendChild(section);
        }
      }

      setStatus(state, '已读取 ' + presets.length + ' 个预设、' + usableFormats.length +
        ' 个可用推理格式、' + schemes.length + ' 套条目方案。');
    } catch (error) {
      setStatus(state, '读取失败：' + (error?.message || String(error)));
    } finally {
      if (modalState === state && sequence === renderSequence && !signal.aborted) {
        state.refresh.disabled = false;
      }
    }
  }

  async function openModal() {
    if (signal.aborted || destroyed || modalState) return;
    const root = quickUI.node('div', '');
    root.dataset.tlePresetReasoningManager = 'true';
    root.dataset.tlePresetSchemeManager = 'true';
    root.style.display = 'flex';
    root.style.flexDirection = 'column';
    root.style.height = '100%';
    root.style.minHeight = '0';
    root.style.boxSizing = 'border-box';
    root.style.paddingInline = '4px';
    root.style.overflow = 'hidden';
    const mobileLayout = quickUI.node('style', '');
    mobileLayout.dataset.tlePresetReasoningMobile = 'true';
    mobileLayout.textContent = `
      @media (max-width: 700px) {
        [data-tle-preset-reasoning-manager="true"] [data-tle-preset-reasoning-row="true"] {
          display: grid !important;
          grid-template-columns: 4.5em minmax(0, 1fr) auto;
          grid-template-areas: "label select create";
          align-items: center;
          column-gap: 0.5rem;
          row-gap: 0.1rem;
          margin-bottom: 0.45rem;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-preset-reasoning-label="true"] {
          grid-area: label;
          min-width: 0;
          text-align: left;
          white-space: nowrap;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-preset-reasoning-select="true"] {
          grid-area: select;
          width: 100%;
          min-width: 0;
          max-width: 100%;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-preset-reasoning-create="true"] {
          grid-area: create;
          justify-self: end;
          white-space: nowrap;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-row="true"] {
          display: flex !important;
          flex-direction: column !important;
          align-items: stretch !important;
          gap: 0.3rem !important;
          margin-bottom: 0.55rem !important;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-row="true"] > .flex1 {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.25rem 0.45rem;
          width: 100%;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-row="true"] [data-tle-prompt-entry-scheme-count="true"],
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-row="true"] [data-tle-prompt-entry-last-applied-badge="true"] {
          margin-left: 0 !important;
        }
        [data-tle-preset-reasoning-manager="true"] [data-tle-prompt-entry-scheme-actions="true"] {
          display: flex !important;
          flex-wrap: wrap !important;
          align-items: center !important;
          justify-content: flex-end !important;
          gap: 0.25rem !important;
          width: 100%;
        }
      }
    `;
    const header = quickUI.node('div', 'flex-container alignItemsCenter');
    header.dataset.tlePresetReasoningHeader = 'true';
    header.style.display = 'flex';
    header.style.alignItems = 'center';
    header.style.justifyContent = 'space-between';
    header.style.gap = '0.35rem';
    header.style.flexWrap = 'wrap';
    header.style.paddingBlock = '2px';
    header.style.marginBottom = '0.2rem';
    header.style.width = '100%';
    header.style.flex = '0 0 auto';
    header.style.paddingBottom = '0.35rem';
    header.style.borderBottom = '1px solid var(--SmartThemeBorderColor, currentColor)';

    const heading = quickUI.node('h3', '', '预设方案管理');
    heading.style.margin = '0';
    heading.style.textAlign = 'left';
    const headerActions = quickUI.node('div', 'flex-container alignItemsCenter');
    headerActions.dataset.tlePresetSchemeHeaderActions = 'true';
    headerActions.style.display = 'flex';
    headerActions.style.alignItems = 'center';
    headerActions.style.justifyContent = 'flex-end';
    headerActions.style.gap = '0.35rem';
    headerActions.style.marginLeft = 'auto';
    headerActions.style.flexShrink = '0';
    const status = quickUI.node('p', 'notes', '等待读取…');
    status.style.textAlign = 'left';
    status.style.margin = '0.2rem 0 0.25rem';
    const list = quickUI.node('div', '');
    list.dataset.tlePresetManagerList = 'true';
    list.style.textAlign = 'left';
    list.style.marginTop = '0';
    const scrollArea = quickUI.node('div', '');
    scrollArea.dataset.tlePresetSchemeScrollArea = 'true';
    scrollArea.style.display = 'block';
    scrollArea.style.marginInline = '-4px';
    scrollArea.style.paddingInline = '4px';
    scrollArea.style.flex = '1 1 auto';
    scrollArea.style.minHeight = '0';
    scrollArea.style.overflowY = 'auto';
    scrollArea.style.overflowX = 'hidden';
    scrollArea.style.webkitOverflowScrolling = 'touch';
    scrollArea.append(status, list);
    const state = {
      root, heading, status, list, scrollArea,
      refresh: null, popup: null, closePopup: null, childPopup: null,
    };
    const refresh = makeTextButton('刷新', () => void render(state));
    refresh.dataset.tlePresetSchemeRefresh = 'true';
    refresh.style.margin = '0';
    state.refresh = refresh;
    const close = makeTextButton('关闭', () => state.closePopup?.());
    close.dataset.tlePresetSchemeClose = 'true';
    close.setAttribute('aria-label', '关闭预设方案管理');
    close.style.margin = '0';
    headerActions.append(refresh, close);
    header.append(heading, headerActions);
    root.append(mobileLayout, header, scrollArea);
    modalState = state;
    entryButton?.setAttribute('aria-expanded', 'true');

    try {
      const dialog = openNativePopup(root, 'TEXT', {
        okButton: false,
        wide: true,
        large: true,
        allowVerticalScrolling: false,
      });
      state.popup = dialog.popup;
      state.closePopup = dialog.close;
      const popupContent = dialog.popup?.content || root.closest('.popup-content');
      if (popupContent) {
        popupContent.style.display = 'flex';
        popupContent.style.flexDirection = 'column';
        popupContent.style.minHeight = '0';
        popupContent.style.overflow = 'hidden';
      }
      void render(state);
      await dialog.promise;
    } catch (error) {
      console.error('[预设方案] 无法打开酒馆原生弹窗：', error);
    } finally {
      state.childPopup?.close?.();
      if (modalState === state) {
        modalState = null;
        renderSequence++;
      }
      root.remove();
      entryButton?.setAttribute('aria-expanded', 'false');
    }
  }

  const useService = resourceCatalog.presetSchemeServiceVersion === 1;
  let unregisterManager = null;
  // A pre-service station may still be installed during a staged package update.
  const legacyEntry = !useService || !resourceCatalog.hasPresetSchemeSubscriber();
  const schemeManager = Object.freeze({
    open: () => { void openModal(); },
    label: name => resourceCatalog.getLastPromptEntryScheme?.(name)?.name || '尚未应用',
    read: name => lastSchemeSnapshot(name),
    choose: (name, id) => applyAndVerify(id, name),
  });
  function notifyStation() {
    if (!legacyEntry) return;
    const doc = entryButton?.ownerDocument;
    const station = doc?.querySelector('[data-tle-owner="information-station"]');
    station?.dispatchEvent(new doc.defaultView.Event('tle-preset-scheme-change'));
  }

  function mountEntryButton() {
    const presetSelect = quickUI.select('settings_preset_openai');
    const section = presetSelect?.closest('#openai_api-presets');
    const actions = section?.querySelector('.standoutHeader > .flex-container.gap3px');
    if (!actions) return false;

    const stale = actions.querySelector(ENTRY_SELECTOR);
    if (stale) stale.remove();

    const button = quickUI.button('方案', () => { void openModal(); }, 'margin0 menu_button');
    button.type = 'button';
    button.dataset.tlePresetSchemeEntry = 'true';
    // Compatibility for hosts without the catalog service.
    if (legacyEntry) button.tlePresetSchemes = Object.freeze({
      label: schemeManager.label, read: schemeManager.read, choose: schemeManager.choose,
    });
    button.title = '管理预设推理格式与条目启用方案';
    button.setAttribute('aria-label', '方案');
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');

    const icon = quickUI.node('i', 'fa-solid fa-sliders');
    icon.setAttribute('aria-hidden', 'true');
    const label = quickUI.node('span', '', '方案');
    button.replaceChildren(icon, label);

    const connectionBinding = actions.querySelector('#bind_preset_to_connection')?.closest('label');
    actions.insertBefore(button, connectionBinding || actions.firstChild);
    entryButton = button;
    notifyStation();
    return true;
  }

  function destroy() {
    if (destroyed) return false;
    destroyed = true;
    renderSequence++;
    for (const close of [...activePopupClosers]) close();
    modalState?.root?.remove();
    modalState = null;
    entryButton?.setAttribute('aria-expanded', 'false');
    unregisterManager?.();
    unregisterManager = null;
    if (entryButton && legacyEntry) delete entryButton.tlePresetSchemes;
    entryButton?.remove();
    notifyStation();
    entryButton = null;
    try { deactivateBindings?.(); } catch {}
    deactivateBindings = null;
    return true;
  }

  try {
    deactivateBindings = resourceCatalog.activatePresetBindings();
    if (useService) unregisterManager = resourceCatalog.registerPresetSchemeManager(schemeManager);
    if (!mountEntryButton()) {
      console.warn('[预设方案] 未找到对话补全预设标题栏，未注入方案入口。');
    }
  } catch (error) {
    destroy();
    throw error;
  }

  signal.addEventListener('abort', destroy, { once: true });
  return destroy;
}
