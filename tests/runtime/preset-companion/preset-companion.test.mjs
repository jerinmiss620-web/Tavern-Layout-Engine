import { normalizeEngineToggle } from '../../../runtime/core/engine-package-settings.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createPresetCompanionModule } from '../../../runtime/features/preset-companion/index.js';
import { definition } from '../../../runtime/features/preset-companion/entry.js';
assert.equal(definition.version, '1.0.29');

test('the preset switch can be rendered before the disabled package is started', () => {
  const toggle = normalizeEngineToggle(definition.engineToggle);
  assert.equal(toggle.section, 'preset-scheme');
  assert.equal(toggle.label, '预设推理配套');
  assert.equal(definition.enabledByDefault, true);
});

function tick() {
  return new Promise(resolve => setTimeout(resolve, 0));
}

async function waitFor(predicate, message) {
  for (let attempt = 0; attempt < 20; attempt++) {
    if (predicate()) return;
    await tick();
  }
  assert.fail(message || 'Timed out waiting for the expected UI state.');
}

test('preset companion mounts 推理 beside the native preset actions and uses Tavern popups', async () => {
  const dom = new JSDOM('<!doctype html><body>' +
    '<section id="openai_api-presets">' +
      '<div class="standoutHeader">' +
        '<span>对话补全预设</span>' +
        '<div class="flex-container gap3px">' +
          '<label><input id="bind_preset_to_connection" type="checkbox">绑定</label>' +
          '<button id="import_preset">导入</button>' +
          '<button id="export_preset">导出</button>' +
          '<button id="delete_preset">删除</button>' +
        '</div>' +
      '</div>' +
      '<select id="settings_preset_openai">' +
        '<option value="0" selected>Preset A</option>' +
        '<option value="1">Preset B</option>' +
        '<option value="2">Preset C</option>' +
      '</select>' +
    '</section>' +
    '<select id="reasoning_select">' +
      '<option value="Format X" selected>Format X</option>' +
      '<option value="Format Y">Format Y</option>' +
    '</select>' +
    '</body>', { url: 'https://tle.test/' });

  const { window } = dom;
  const { document } = window;
  const controller = new window.AbortController();
  const reasoningSelect = document.getElementById('reasoning_select');
  const reasoningChanges = [];
  reasoningSelect.addEventListener('change', () => reasoningChanges.push(reasoningSelect.value));

  const preset = {
    selectId: 'settings_preset_openai',
    value: '0',
    key: JSON.stringify(['settings_preset_openai', '0']),
    identity: 'Preset A',
    label: 'Preset A',
    selected: true,
    disabled: false,
  };
  const presets = [
    { ...preset, value: '1', key: JSON.stringify(['settings_preset_openai', '1']),
      identity: 'Preset B', label: 'Preset B', selected: false },
    preset,
    { ...preset, value: '2', key: JSON.stringify(['settings_preset_openai', '2']),
      identity: 'Preset C', label: 'Preset C', selected: false },
  ];
  const reasoningTemplates = [
    { name: 'Format X', prefix: '<thinking>', suffix: '</thinking>', separator: '\n\n' },
    { name: 'Format Y', prefix: '<analysis>', suffix: '</analysis>', separator: '\n' },
  ];
  const savedTemplates = [];
  const bindings = new Map();
  const bindingWrites = [];
  const presetBindingApplies = [];
  const promptSchemes = [{
    id: 'scheme-preset-b',
    name: 'Preset B Scheme',
    presetIdentity: JSON.stringify(['settings_preset_openai', '1']),
    presetName: 'Preset B',
    states: { entryA: true, entryB: false, entryC: true },
  }];
  const promptSchemeBindings = new Map();
  const lastApplied = new Map();
  const promptSchemeBindingWrites = [];
  const promptSchemeWrites = [];
  const presetConfigurationWrites = [];
  const appliedSchemeIds = [];
  let activationCount = 0;

  const manager = {
    getPresetList() {
      return {
        presets: reasoningTemplates,
        preset_names: reasoningTemplates.map(item => item.name),
      };
    },
    getCompletionPresetByName(name) {
      return reasoningTemplates.find(item => item.name === name) || null;
    },
    async savePreset(name, settings, options) {
      savedTemplates.push({ name, settings: structuredClone(settings), options });
    },
  };

  const popupInstances = [];
  class FakePopup {
    constructor(content, type, inputValue, options) {
      this.rootContent = content;
      this.content = document.createElement('div');
      this.content.className = 'popup-content';
      this.type = type;
      this.inputValue = inputValue;
      this.options = options;
      this.resolved = false;
      popupInstances.push(this);
    }
    show() {
      const wrapper = document.createElement('div');
      wrapper.className = 'popup';
      const body = document.createElement('div');
      body.className = 'popup-body';
      body.appendChild(this.content);
      this.content.appendChild(this.rootContent);
      wrapper.appendChild(body);
      document.body.appendChild(wrapper);
      this.body = body;
      this.wrapper = wrapper;
      return new Promise(resolve => { this.resolve = resolve; });
    }
    complete(result) {
      if (this.resolved) return;
      this.resolved = true;
      this.wrapper?.remove();
      this.resolve?.(result);
    }
    completeCancelled() {
      this.complete(0);
    }
  }

  const nativeContext = {
    Popup: FakePopup,
    POPUP_TYPE: { TEXT: 1, CONFIRM: 2 },
    POPUP_RESULT: { AFFIRMATIVE: 1, CANCELLED: 0 },
    powerUserSettings: {
      reasoning: { name: 'Format X', prefix: '<thinking>', suffix: '</thinking>', separator: '\n\n' },
    },
    getPresetManager(apiId) {
      return apiId === 'reasoning' ? manager : null;
    },
  };
  window.SillyTavern = { getContext: () => nativeContext };

  const resourceCatalog = {
    activatePresetBindings() {
      activationCount++;
      return () => { activationCount--; };
    },
    async list(id) {
      if (id === 'preset') return presets;
      if (id === 'reasoning') {
        return [...reasoningSelect.options].map(option => ({
          selectId: 'reasoning_select',
          value: option.value,
          label: option.textContent.trim(),
          selected: option.selected,
          disabled: option.disabled,
        }));
      }
      return [];
    },
    getPresetBinding(selectedPreset) {
      return bindings.get(selectedPreset.identity) || null;
    },
    async setPresetBinding(selectedPreset, selectedFormat) {
      const value = selectedFormat?.value ?? null;
      if (value == null) bindings.delete(selectedPreset.identity);
      else bindings.set(selectedPreset.identity, { selectId: 'reasoning_select', value });
      bindingWrites.push({ preset: selectedPreset.identity, format: value });
      return { changed: true };
    },
    async applyCurrentPresetBinding(selectedPreset) {
      const activePreset = presets.find(item =>
        String(item.value) === String(document.getElementById('settings_preset_openai').value));
      if (activePreset?.identity !== selectedPreset.identity) return { status: 'not-current' };
      const binding = bindings.get(selectedPreset.identity);
      if (!binding) return { status: 'unbound' };
      presetBindingApplies.push(selectedPreset.identity);
      if (reasoningSelect.value === binding.value) return { status: 'unchanged' };
      reasoningSelect.value = binding.value;
      reasoningSelect.dispatchEvent(new window.Event('change', { bubbles: true }));
      return { status: 'applied' };
    },
    getLastPromptEntryScheme(name) { return lastApplied.get(name); },
    getPromptEntrySchemes(selectedPreset = null) {
      return promptSchemes.filter(item => !selectedPreset || (typeof selectedPreset === 'string' ? item.presetName === selectedPreset : item.presetIdentity === selectedPreset.key));
    },
    getPresetPromptEntryScheme(selectedPreset) {
      const id = promptSchemeBindings.get(selectedPreset.identity);
      return promptSchemes.find(item => item.id === id) || null;
    },
    async savePromptEntryScheme({ preset: selectedPreset, name, states, id = null }) {
      const scheme = { id: id || 'scheme-' + (promptSchemeWrites.length + 1), name,
        presetIdentity: selectedPreset.key, presetName: selectedPreset.identity, states: { ...states } };
      const index = promptSchemes.findIndex(item => item.id === scheme.id);
      if (index >= 0) promptSchemes[index] = scheme;
      else promptSchemes.push(scheme);
      promptSchemeWrites.push({ id: scheme.id, name, preset: selectedPreset.identity });
      return { changed: true, scheme };
    },
    async savePresetConfiguration({ preset: selectedPreset, reasoning, name, states, id = null }) {
      const scheme = {
        id: id || 'scheme-' + (promptSchemeWrites.length + 1),
        name,
        presetIdentity: selectedPreset.key,
        presetName: selectedPreset.identity,
        states: { ...states },
      };
      const existingIndex = promptSchemes.findIndex(item => item.id === scheme.id);
      if (existingIndex < 0) promptSchemes.push(scheme);
      else promptSchemes[existingIndex] = scheme;
      promptSchemeWrites.push({ id: scheme.id, name, preset: selectedPreset.identity });
      bindings.set(selectedPreset.identity, {
        selectId: 'reasoning_select',
        value: reasoning.value,
      });
      bindingWrites.push({ preset: selectedPreset.identity, format: reasoning.value });
      presetConfigurationWrites.push({
        preset: selectedPreset.identity,
        reasoning: reasoning.value,
        name,
        states: { ...states },
        ...(id ? { id } : {}),
      });
      return {
        changed: true,
        scheme,
        binding: { selectId: 'reasoning_select', value: reasoning.value },
      };
    },
    async renamePromptEntryScheme(id, name) {
      const scheme = promptSchemes.find(item => item.id === id);
      scheme.name = name;
      return { changed: true, scheme };
    },
    async deletePromptEntryScheme(id) {
      const index = promptSchemes.findIndex(item => item.id === id);
      if (index >= 0) promptSchemes.splice(index, 1);
      return { changed: index >= 0 };
    },
    async setPresetPromptEntryScheme(selectedPreset, id) {
      if (id) promptSchemeBindings.set(selectedPreset.identity, id);
      else promptSchemeBindings.delete(selectedPreset.identity);
      promptSchemeBindingWrites.push({ preset: selectedPreset.identity, id: id || null });
      return { changed: true };
    },
    async applyPromptEntryScheme(id) {
      const scheme = promptSchemes.find(item => item.id === id);
      for (const item of nativePromptOrder) item.enabled = scheme.states[item.identifier];
      appliedSchemeIds.push(id);
      lastApplied.set(scheme.presetName, scheme);
      return { applied: [{ id }], missing: [], locked: [] };
    },
  };

  const nativePromptDefinitions = [
    { identifier: 'entryA', marker: false },
    { identifier: 'entryB', marker: false },
  ];
  const nativePromptOrder = [
    { identifier: 'entryA', enabled: true },
    { identifier: 'entryB', enabled: false },
  ];
  let openaiModule;
  const quickUI = {
    node(tag, className = '', text = '') {
      const node = document.createElement(tag);
      node.className = className;
      node.textContent = String(text ?? '');
      return node;
    },
    button(label, action, className = 'menu_button') {
      const button = document.createElement('button');
      button.className = className;
      if (button.classList.contains('menu_button')) button.classList.add('menu_button_icon');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', action, { signal: controller.signal });
      return button;
    },
    select(id) {
      const element = document.getElementById(id);
      return element?.isConnected ? element : null;
    },
    async importScript(path) {
      if (path === '/scripts/openai.js') {
        openaiModule = {
          promptManager: {
            configuration: { promptOrder: { strategy: 'global', dummyId: '1' }, toggleDisabled: [] },
            serviceSettings: {
              prompts: nativePromptDefinitions,
              prompt_order: [{ character_id: '1', order: nativePromptOrder }],
            },
            activeCharacter: '1',
            isPromptToggleAllowed: prompt => !prompt.marker,
          },
          async getPresetApplicationPromise() {},
        };
        return openaiModule;
      }
      assert.equal(path, '/scripts/utils.js');
      return {
        async getSanitizedFilename(value) {
          return String(value || '').replace(/[\\/]/g, '_').trim();
        },
      };
    },
  };

  const services = new Map([
    ['resource-catalog', resourceCatalog],
    ['quick-ui', quickUI],
  ]);
  assert.equal(definition.id, 'preset.companion');
  assert.equal(definition.name, '预设配套');
  assert.equal(definition.version, '1.0.29');
  assert.ok(definition.permissions.includes('service:session-pages'));

  const destroy = createPresetCompanionModule({
    signal: controller.signal,
    services: { get(name) { return services.get(name); } },
  });
  assert.equal(activationCount, 1);

  const actions = document.querySelector('#openai_api-presets .standoutHeader .flex-container');
  const entry = actions.querySelector('[data-tle-preset-scheme-entry]');
  const bindingLabel = actions.querySelector('#bind_preset_to_connection').closest('label');
  assert.ok(entry, 'The native preset header must receive one unified preset-scheme entry.');
  assert.equal(entry.textContent, '方案');
  assert.ok(entry.querySelector('.fa-sliders'));
  assert.equal(entry.nextElementSibling, bindingLabel,
    'The entry belongs immediately before the existing connection-binding action.');

  entry.click();
  await waitFor(() => popupInstances.length === 1 && popupInstances[0].wrapper,
    'The native Tavern popup should open from the preset header entry.');
  await waitFor(() => popupInstances[0].rootContent.querySelector('select'),
    'The preset/reasoning binding list should render inside the native popup.');
  const managerPopup = popupInstances[0];
  assert.equal(managerPopup.type, nativeContext.POPUP_TYPE.TEXT);
  assert.equal(managerPopup.options.large, true);
  assert.equal(managerPopup.options.okButton, false);
  assert.equal(managerPopup.options.cancelButton, undefined,
    'The native footer cancel button must not be forced; the manager uses its top-right close action.');
  assert.equal(managerPopup.options.allowVerticalScrolling, false,
    'The native popup content must not own scrolling; only the inner manager region scrolls.');
  assert.match(managerPopup.rootContent.textContent, /预设方案管理/);
  assert.match(managerPopup.rootContent.textContent, /推理格式/);
  assert.match(managerPopup.rootContent.textContent, /条目方案/);
  assert.match(managerPopup.rootContent.textContent, /推理格式按预设独立绑定，切换时自动应用/);
  assert.match(managerPopup.rootContent.textContent, /新建格式保存到酒馆原生高级格式化列表/);
  assert.match(managerPopup.rootContent.textContent, /条目方案只保存条目标识与启用状态/);
  assert.match(managerPopup.rootContent.textContent, /「应用」只修改当前预设的条目开关/);
  assert.match(managerPopup.rootContent.textContent, /「设为默认」只修改该预设的默认绑定/);
  assert.match(managerPopup.rootContent.textContent, /保存当前配置为方案/);
  assert.match(managerPopup.rootContent.textContent, /同时保存当前推理格式和条目状态/);
  assert.ok(!managerPopup.rootContent.querySelector('[data-tle-preset-scheme-tabs]'),
    'Both preset companion features should be visible together without tabs.');
  const modalHeader = managerPopup.rootContent.querySelector('[data-tle-preset-reasoning-header]');
  const modalHeading = modalHeader?.querySelector('h3');
  const headerActions = managerPopup.rootContent.querySelector('[data-tle-preset-scheme-header-actions]');
  const refreshButton = managerPopup.rootContent.querySelector('[data-tle-preset-scheme-refresh]');
  const closeButton = managerPopup.rootContent.querySelector('[data-tle-preset-scheme-close]');
  assert.ok(modalHeader && modalHeading && headerActions && refreshButton && closeButton);
  assert.equal(modalHeading.parentElement, modalHeader);
  assert.equal(modalHeading.style.textAlign, 'left');
  assert.equal(headerActions.parentElement, modalHeader);
  assert.equal(refreshButton.parentElement, headerActions);
  assert.equal(closeButton.parentElement, headerActions);
  assert.equal(modalHeader.style.justifyContent, 'space-between');
  assert.equal(modalHeader.style.flexWrap, 'wrap');
  assert.equal(modalHeader.style.gap, '0.35rem');
  assert.equal(modalHeader.style.paddingBlock, '2px');
  assert.equal(modalHeader.parentElement, managerPopup.rootContent,
    'The title bar must be a direct child of the manager root, not inside the scroll area.');
  assert.equal(modalHeader.style.position, '');
  assert.equal(modalHeader.style.top, '');
  assert.equal(modalHeader.style.zIndex, '');
  assert.equal(modalHeader.style.backgroundColor, '',
    'The title bar must not paint an overlay background.');
  assert.equal(modalHeader.style.borderBottom, '1px solid var(--SmartThemeBorderColor, currentColor)');
  assert.equal(managerPopup.rootContent.style.boxSizing, 'border-box');
  assert.equal(managerPopup.rootContent.style.paddingInline, '4px');
  const managerScrollArea = managerPopup.rootContent.querySelector('[data-tle-preset-scheme-scroll-area]');
  assert.ok(managerScrollArea);
  assert.equal(managerScrollArea.style.marginInline, '-4px');
  assert.equal(managerScrollArea.style.paddingInline, '4px');
  assert.equal(modalHeader.nextElementSibling, managerScrollArea,
    'The fixed header and scrolling content must be separate sibling regions.');
  assert.equal(managerScrollArea.contains(managerPopup.rootContent.querySelector('[data-tle-preset-manager-description]')), true);
  assert.equal(managerScrollArea.contains(managerPopup.rootContent.querySelector('[data-tle-preset-manager-list]')), true);
  assert.equal(managerScrollArea.style.flex, '1 1 auto');
  assert.equal(managerScrollArea.style.minHeight, '0px');
  assert.equal(managerScrollArea.style.overflowY, 'auto');
  assert.equal(managerPopup.content.style.display, 'flex');
  assert.equal(managerPopup.content.style.flexDirection, 'column');
  assert.equal(managerPopup.content.style.minHeight, '0px');
  assert.equal(managerPopup.content.style.overflow, 'hidden');
  const managerDescription = managerPopup.rootContent.querySelector('[data-tle-preset-manager-description]');
  assert.ok(managerDescription);
  assert.equal(managerDescription.style.textAlign, 'left');
  assert.equal(managerDescription.style.fontSize, 'clamp(12px, 0.85em, 14px)');
  assert.equal(managerDescription.style.margin, '0.35rem 0px 0.45rem');
  const mobileLayout = managerPopup.rootContent.querySelector('style[data-tle-preset-reasoning-mobile]');
  assert.ok(mobileLayout, 'The manager should include scoped mobile-only layout rules.');
  assert.match(mobileLayout.textContent, /@media\s*\(max-width:\s*700px\)/);
  assert.match(mobileLayout.textContent, /grid-template-areas:\s*"label select create"/);
  assert.match(mobileLayout.textContent, /row-gap:\s*0\.1rem/);
  assert.match(mobileLayout.textContent, /margin-bottom:\s*0\.45rem/);
  const reasoningRows = [...managerPopup.rootContent.querySelectorAll('[data-tle-preset-reasoning-row]')];
  assert.equal(reasoningRows.length, presets.length);
  assert.deepEqual(reasoningRows.map(row => row.dataset.tlePresetReasoningPreset),
  ['Preset A', 'Preset B', 'Preset C'],
  'The selected preset must be moved to the top while preserving the other presets’ relative order.');
  assert.equal(reasoningRows[0].dataset.tlePresetReasoningCurrent, 'true');
  assert.equal(reasoningRows[1].dataset.tlePresetReasoningCurrent, undefined);
  const reasoningDivider = managerPopup.rootContent.querySelector('[data-tle-prompt-entry-divider]');
  const otherPresetsHeading = managerPopup.rootContent.querySelector('[data-tle-preset-manager-other-heading]');
  assert.ok(reasoningDivider && otherPresetsHeading);
  assert.equal(reasoningRows[0].closest('[data-tle-prompt-entry-preset-group]').nextElementSibling,
    reasoningDivider);
  assert.equal(reasoningDivider.nextElementSibling, otherPresetsHeading);
  assert.equal(otherPresetsHeading.textContent, '其他预设');
  assert.equal(otherPresetsHeading.style.textAlign, 'left');
  assert.equal(otherPresetsHeading.style.margin, '0.4rem 0px 0.15rem');
  assert.equal(otherPresetsHeading.nextElementSibling, reasoningRows[1].closest('[data-tle-prompt-entry-preset-group]'));
  const bindingSelects = [...managerPopup.rootContent.querySelectorAll('select')];
  assert.equal(bindingSelects.length, presets.length);
  for (const select of bindingSelects) {
    assert.equal(select.options[0].textContent, '未绑定',
      'The unbound option should stay concise; its behavior is explained above the list.');
    assert.ok(!select.options[0].textContent.includes('角色方案'));
    const row = select.parentElement;
    const label = row.querySelector('[data-tle-preset-reasoning-label]');
    const createAction = row.querySelector('[data-tle-preset-reasoning-create]');
    assert.equal(row.dataset.tlePresetReasoningRow, 'true');
    assert.equal(label.textContent, '推理格式');
    assert.equal(label.style.whiteSpace, 'nowrap');
    assert.equal(createAction.parentElement, row);
    assert.equal(label, row.children[0]);
    assert.equal(select, row.children[1]);
    assert.equal(createAction, row.children[2]);
  }

  const createButton = [...managerPopup.rootContent.querySelectorAll('button')]
    .find(button => button.textContent.trim() === '新建');
  assert.ok(createButton, 'Each preset row should offer a native-format creation action.');
  createButton.click();
  await waitFor(() => popupInstances.length === 2 && popupInstances[1].wrapper,
    'The new-format editor should use a second native Tavern popup.');

  const createPopup = popupInstances[1];
  assert.equal(createPopup.type, nativeContext.POPUP_TYPE.CONFIRM);
  assert.equal(createPopup.options.okButton, '创建并绑定');
  const nameInput = createPopup.rootContent.querySelector('[data-tle-reasoning-field="name"]');
  const prefixInput = createPopup.rootContent.querySelector('[data-tle-reasoning-field="prefix"]');
  const suffixInput = createPopup.rootContent.querySelector('[data-tle-reasoning-field="suffix"]');
  const separatorInput = createPopup.rootContent.querySelector('[data-tle-reasoning-field="separator"]');
  assert.ok(nameInput && prefixInput && suffixInput && separatorInput);
  assert.equal(createPopup.rootContent.style.textAlign, 'left');
  const purposeParagraph = [...createPopup.rootContent.querySelectorAll('p')].find(p => p.textContent.startsWith('用途：'));
  assert.ok(purposeParagraph?.querySelector('small'), 'Only the purpose guidance uses native small text.');
  assert.ok([...createPopup.rootContent.querySelectorAll('p')].filter(p => p !== purposeParagraph).every(p => !p.querySelector('small')));
  for (const paragraph of createPopup.rootContent.querySelectorAll('p')) {
    assert.equal(paragraph.style.textAlign, 'left');
  }
  for (const [input, label] of [[nameInput, '格式名称'], [prefixInput, '前缀'], [suffixInput, '后缀'], [separatorInput, '分隔符']]) {
    const row = input.closest('label');
    assert.equal(row.style.display, 'grid');
    assert.match(row.style.gridTemplateColumns, /^4em minmax\(0(?:px)?,\s*1fr\)$/);
    assert.equal(row.style.textAlign, 'left');
    assert.equal(row.children[0].textContent, label);
    assert.equal(row.children[1], input);
    assert.equal(row.children[2].tagName, 'SMALL');
    assert.equal(row.children[2].style.gridColumn, '1 / -1');
    assert.equal(row.children[2].style.textAlign, 'left');
    assert.match(input.style.minWidth, /^0(?:px)?$/);
    assert.equal(input.style.textAlign, 'left');
  }
  assert.match(createPopup.rootContent.textContent,
    /开启高级格式化中的「自动解析」后，若模型回复以前缀开头，且推理区块以后缀结束/);
  assert.match(createPopup.rootContent.textContent,
    /如果是当前预设，会立即切换到新格式/);
  assert.match(createPopup.rootContent.textContent,
    /不会强制模型输出隐藏思维链/);
  const prefixHelp = prefixInput.closest('label')?.querySelector('small');
  const suffixHelp = suffixInput.closest('label')?.querySelector('small');
  const separatorHelp = separatorInput.closest('label')?.querySelector('small');
  assert.ok(prefixHelp && prefixHelp.textContent.includes('开始标记'));
  assert.ok(suffixHelp && suffixHelp.textContent.includes('结束标记'));
  assert.ok(separatorHelp && separatorHelp.textContent.includes('推理区块与普通回复之间'));
  assert.ok(separatorHelp.textContent.includes('不参与推理区块识别'));
  assert.equal(nameInput.value, 'Format X 副本',
    'The new template should start as a copy of the currently active reasoning format.');
  assert.equal(prefixInput.value, '<thinking>');
  assert.equal(suffixInput.value, '</thinking>');
  assert.equal(separatorInput.value, '\n\n');

  nameInput.value = 'Format Z';
  prefixInput.value = '<thought>';
  suffixInput.value = '</thought>';
  separatorInput.value = '\n---\n';
  createPopup.complete(nativeContext.POPUP_RESULT.AFFIRMATIVE);

  await waitFor(() => bindingWrites.length === 1 && savedTemplates.length === 1,
    'The new native format should be saved and bound to the selected preset.');
  await waitFor(() => {
    const select = managerPopup.rootContent.querySelector('select');
    return [...select.options].some(option => option.value === 'Format Z') && select.value === 'Format Z';
  }, 'The new format should appear in the binding selector and become the preset binding.');

  assert.deepEqual(savedTemplates[0], {
    name: 'Format Z',
    settings: {
      name: 'Format Z',
      prefix: '<thought>',
      suffix: '</thought>',
      separator: '\n---\n',
    },
    options: { skipUpdate: true },
  });
  assert.deepEqual(bindingWrites, [{ preset: 'Preset A', format: 'Format Z' }]);
  assert.deepEqual(bindings.get('Preset A'), { selectId: 'reasoning_select', value: 'Format Z' });
  assert.equal(reasoningSelect.value, 'Format Z',
    'Creating and binding a format for the active preset must immediately switch to it.');
  assert.deepEqual(reasoningChanges, ['Format Z']);
  assert.deepEqual(presetBindingApplies, ['Preset A']);

  const activePresetFormatSelect = managerPopup.rootContent.querySelector(
    '[data-tle-preset-reasoning-current="true"] [data-tle-preset-reasoning-select]'
  );
  assert.ok(activePresetFormatSelect);
  activePresetFormatSelect.value = 'Format Y';
  activePresetFormatSelect.dispatchEvent(new window.Event('change', { bubbles: true }));
  await waitFor(() => reasoningSelect.value === 'Format Y',
    'Changing the current preset reasoning binding should immediately switch the active format.');
  assert.deepEqual(presetBindingApplies, ['Preset A', 'Preset A']);
  assert.deepEqual(bindingWrites, [
    { preset: 'Preset A', format: 'Format Z' },
    { preset: 'Preset A', format: 'Format Y' },
  ]);

  reasoningSelect.value = 'Format X';
  reasoningSelect.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.deepEqual(reasoningChanges, ['Format Z', 'Format Y', 'Format X'],
    'A later manual global format choice should remain possible before saving the paired configuration.');

  assert.ok(managerPopup.rootContent.querySelector('[data-tle-prompt-entry-save-current]'),
    'The current preset entry-scheme save action should be visible without switching tabs.');

  assert.match(managerDescription.textContent, /条目方案只保存条目标识与启用状态/);
  assert.match(managerDescription.textContent, /手动调整需主动保存或覆盖/);
  const actionsRow = managerPopup.rootContent.querySelector('[data-tle-preset-configuration-actions]');
  assert.ok(actionsRow);
  const saveSchemeButton = [...actionsRow.querySelectorAll('button')]
    .find(button => button.textContent.trim() === '保存当前配置为方案');
  assert.ok(saveSchemeButton);
  const currentSection = managerPopup.rootContent.querySelector('[data-tle-preset-manager-current-preset]');
  assert.equal(actionsRow.parentElement, currentSection);
  assert.equal(currentSection.lastElementChild, actionsRow,
    'Save configuration belongs to the entire current preset section, not its entry-scheme heading.');
  assert.equal(actionsRow.querySelectorAll('button').length, 2);
  assert.ok(actionsRow.querySelector('[data-tle-prompt-entry-inherit]'));
  assert.equal(managerPopup.rootContent.querySelectorAll('[data-tle-preset-configuration-actions]').length, 1);
  assert.ok([...managerPopup.rootContent.querySelectorAll('[data-tle-prompt-entry-heading]')]
    .every(heading => !heading.querySelector('button')));
  assert.equal(managerPopup.rootContent.querySelectorAll('select').length, presets.length,
    'Reasoning-format bindings remain visible alongside entry schemes.');
  assert.ok(![...managerPopup.rootContent.querySelectorAll('button')]
    .some(button => button.textContent.trim() === '立即应用'),
    'The duplicate immediate-apply action should be removed.');

  let presetGroups = [...managerPopup.rootContent.querySelectorAll('[data-tle-prompt-entry-preset-group]')];
  const entrySchemeHeadingLabel = managerPopup.rootContent.querySelector('[data-tle-prompt-entry-heading]')?.firstElementChild;
  const reasoningLabel = managerPopup.rootContent.querySelector('[data-tle-preset-reasoning-label]');
  assert.ok(entrySchemeHeadingLabel && reasoningLabel);
  assert.equal(entrySchemeHeadingLabel.tagName, 'SPAN');
  assert.equal(reasoningLabel.tagName, 'SPAN');
  assert.equal(entrySchemeHeadingLabel.style.fontWeight, reasoningLabel.style.fontWeight);
  assert.equal(presetGroups.length, 3,
    'The current preset group should be shown even before it has a saved scheme.');
  assert.deepEqual(presetGroups.map(group =>
    group.querySelector('[data-tle-prompt-entry-preset-heading]').textContent),
  ['当前预设：Preset A', 'Preset B', 'Preset C']);
  assert.equal(presetGroups[0].querySelectorAll('[data-tle-prompt-entry-scheme-row]').length, 0);
  const currentPresetEntryHeading = presetGroups[0].querySelector('[data-tle-prompt-entry-heading]');
  const currentPresetEmpty = currentPresetEntryHeading?.querySelector('[data-tle-prompt-entry-empty]');
  assert.ok(currentPresetEmpty);
  assert.equal(currentPresetEmpty.parentElement, currentPresetEntryHeading,
    'The current preset empty state should share the entry-scheme heading row.');
  assert.equal(currentPresetEmpty.style.marginLeft, 'auto');
  assert.equal(currentPresetEntryHeading.nextElementSibling, actionsRow,
    'The current preset empty state must not consume a separate row.');
  assert.equal(presetGroups[0].nextElementSibling.dataset.tlePromptEntryDivider, 'true',
    'A native hr should separate the current preset group from the other preset groups.');
  assert.equal(presetGroups[1].nextElementSibling, presetGroups[2],
    'Lower preset groups should not be separated by another hr.');
  assert.match(presetGroups[2].textContent, /条目方案无/,
    'An other preset without saved schemes must explicitly show 无.');
  const otherPresetEntryHeading = presetGroups[2].querySelector('[data-tle-prompt-entry-heading]');
  const otherPresetEmpty = otherPresetEntryHeading?.querySelector('[data-tle-prompt-entry-empty]');
  assert.ok(otherPresetEmpty);
  assert.equal(otherPresetEmpty.parentElement, otherPresetEntryHeading,
    'An other preset empty state should share the entry-scheme heading row.');
  assert.equal(otherPresetEmpty.style.marginLeft, 'auto');
  assert.equal(otherPresetEntryHeading.nextElementSibling, null,
    'An other preset empty state must not consume a separate row.');
  assert.equal(presetGroups[2].dataset.tlePromptEntryGroupBorder, 'true');
  assert.equal(presetGroups[2].style.borderTop, '1px solid var(--SmartThemeBorderColor, currentColor)',
    'Subsequent non-current preset groups should use a plain theme-inheriting solid border.');
  assert.equal(presetGroups[2].style.paddingTop, '0.35rem');
  assert.equal(presetGroups[2].style.marginTop, '0.35rem');
  const presetBActions = [...presetGroups[1].querySelectorAll('[data-tle-prompt-entry-scheme-actions] button')];
  assert.deepEqual(presetBActions.map(button => button.textContent.trim() || button.getAttribute('aria-label')),
    ['设为默认', '覆盖', '重命名', '删除']);
  assert.ok(presetBActions.slice(1).every(button => button.textContent.trim() === '' && button.querySelector('i')),
    'Other preset groups should retain icon-only management actions beside the explicit default action.');
  assert.ok(presetBActions.every(button => !button.hasAttribute('data-tle-prompt-entry-apply')),
    'A scheme from another preset must not expose an Apply action.');
  const presetBOverwrite = presetBActions.find(button => button.getAttribute('aria-label') === '覆盖');
  assert.equal(presetBOverwrite.disabled, true,
    'A scheme from another preset cannot be overwritten using the currently loaded preset state.');
  assert.equal(presetBOverwrite.title, '切换到该预设后才能覆盖');

  saveSchemeButton.click();
  await waitFor(() => popupInstances.length === 3 && popupInstances[2].wrapper,
    'Saving current entry switches should use a native confirmation popup.');
  const schemePopup = popupInstances[2];
  const schemeNameInput = schemePopup.rootContent.querySelector('input');
  assert.ok(schemeNameInput);
  schemeNameInput.value = '日常聊天';
  schemePopup.complete(nativeContext.POPUP_RESULT.AFFIRMATIVE);
  await waitFor(() => promptSchemeWrites.length === 1
    && managerPopup.rootContent.querySelector('[data-tle-prompt-entry-scheme-row]'),
  'The current entry state should be saved as a reusable preset configuration.');
  assert.deepEqual(promptSchemeWrites, [{ id: 'scheme-1', name: '日常聊天', preset: 'Preset A' }]);
  assert.deepEqual(presetConfigurationWrites, [{
    preset: 'Preset A',
    reasoning: 'Format X',
    name: '日常聊天',
    states: { entryA: true, entryB: false },
  }], 'The one-click save must capture the currently active reasoning format and current entry states together.');
  assert.deepEqual(bindingWrites, [
    { preset: 'Preset A', format: 'Format Z' },
    { preset: 'Preset A', format: 'Format Y' },
    { preset: 'Preset A', format: 'Format X' },
  ], 'Saving the current configuration must replace the prior binding with the currently active format.');
  assert.deepEqual(bindings.get('Preset A'), { selectId: 'reasoning_select', value: 'Format X' });
  assert.equal(promptSchemeBindings.has('Preset A'), false,
    'Saving a configuration must not silently change the preset default entry scheme.');
  assert.deepEqual(promptSchemeBindingWrites, []);

  presetGroups = [...managerPopup.rootContent.querySelectorAll('[data-tle-prompt-entry-preset-group]')];
  assert.deepEqual(presetGroups.map(group =>
    group.querySelector('[data-tle-prompt-entry-preset-heading]').textContent),
  ['当前预设：Preset A', 'Preset B', 'Preset C']);
  assert.equal(presetGroups[1].nextElementSibling, presetGroups[2]);
  assert.equal(presetGroups[2].style.borderTop, '1px solid var(--SmartThemeBorderColor, currentColor)');

  let savedDefaultRow = presetGroups[0].querySelector('[data-tle-prompt-entry-scheme-row]');
  assert.equal(presetGroups[0].lastElementChild.dataset.tlePresetConfigurationActions, 'true');
  assert.equal(savedDefaultRow.nextElementSibling, presetGroups[0].lastElementChild,
    'The configuration save action follows the saved scheme list.');
  assert.equal(savedDefaultRow.querySelector('[data-tle-prompt-entry-current]'), null,
    'Saving a configuration must not mark it as the default.');
  assert.ok(savedDefaultRow.querySelector('[data-tle-prompt-entry-set-default]'),
    'The saved scheme must expose a separate Set Default action.');
  assert.equal(savedDefaultRow.querySelectorAll('button').length, 5,
    'A non-default scheme exposes independent Apply and Set Default actions.');

  const nativeBeforeSetDefault = structuredClone(nativePromptOrder);
  savedDefaultRow.querySelector('[data-tle-prompt-entry-set-default]').click();
  await waitFor(() => promptSchemeBindings.get('Preset A') === 'scheme-1'
    && managerPopup.rootContent.querySelector('[data-tle-prompt-entry-current]'),
  'The explicit Set Default action should update the default binding.');
  assert.deepEqual(nativePromptOrder, nativeBeforeSetDefault,
    'Setting a default must not apply the scheme to live native entry switches.');
  assert.deepEqual(appliedSchemeIds, [],
    'Setting a default must not count as an application.');
  assert.deepEqual(promptSchemeBindingWrites, [{ preset: 'Preset A', id: 'scheme-1' }]);

  presetGroups = [...managerPopup.rootContent.querySelectorAll('[data-tle-prompt-entry-preset-group]')];
  savedDefaultRow = presetGroups[0].querySelector('[data-tle-prompt-entry-scheme-row]');
  const savedDefaultCount = savedDefaultRow.querySelector('[data-tle-prompt-entry-scheme-count]');
  assert.equal(savedDefaultCount.textContent, '1/2');
  assert.equal(savedDefaultCount.title, '开启条目数/条目总数');
  assert.equal(savedDefaultCount.getAttribute('aria-label'), '1 个已开启，2 个条目');
  assert.equal(savedDefaultCount.style.marginLeft, '0.45rem',
    'The enabled/total count should have visible separation from the scheme name.');
  assert.equal(savedDefaultCount.style.whiteSpace, 'nowrap');
  assert.ok(savedDefaultRow.querySelector('[data-tle-prompt-entry-current]'));
  assert.equal(savedDefaultRow.querySelectorAll('button').length, 4,
    'A default scheme keeps Apply but no longer exposes Set Default.');

  // Same count, different switches: a saved default must still be applicable.
  nativePromptOrder[0].enabled = false;
  nativePromptOrder[1].enabled = true;
  refreshButton.click();
  await waitFor(() => managerPopup.rootContent.querySelector('[data-tle-prompt-entry-apply]'));
  assert.ok(managerPopup.rootContent.querySelector('[data-tle-prompt-entry-current]'));
  assert.match(managerPopup.rootContent.textContent, /上次应用：尚未应用/);
  assert.equal(managerPopup.rootContent.querySelector('[data-tle-prompt-entry-last-applied]'), null,
    'No scheme row should be highlighted as last-applied before any scheme has been applied.');
  nativePromptOrder[0].enabled = true;
  nativePromptOrder[1].enabled = false;
  promptSchemes.push({
    id: 'scheme-preset-a-alt',
    name: '备用方案',
    presetIdentity: preset.key,
    presetName: 'Preset A',
    states: { entryA: false, entryB: true },
  });
  refreshButton.click();
  const currentPresetGroup = () => [...managerPopup.rootContent.querySelectorAll(
    '[data-tle-prompt-entry-preset-group]'
  )].find(group => group.dataset.tlePromptEntryPresetGroup === String(preset.key));
  await waitFor(() => currentPresetGroup()?.querySelectorAll('[data-tle-prompt-entry-scheme-row]').length === 2,
    'Refreshing should show the other saved scheme for the current preset.');

  presetGroups = [...managerPopup.rootContent.querySelectorAll('[data-tle-prompt-entry-preset-group]')];
  const presetARows = [...presetGroups[0].querySelectorAll('[data-tle-prompt-entry-scheme-row]')];
  const presetARow = presetARows.find(row => row.textContent.includes('日常聊天'));
  const presetAAltRow = presetARows.find(row => row.textContent.includes('备用方案'));
  assert.ok(presetARow && presetAAltRow);
  const presetAIconActions = [...presetARow.querySelectorAll('[data-tle-prompt-entry-scheme-actions] button:not([data-tle-prompt-entry-apply])')];
  assert.deepEqual(presetAIconActions.map(button => button.getAttribute('aria-label')), ['覆盖', '重命名', '删除']);
  assert.ok(presetAIconActions.every(button => button.textContent.trim() === '' && button.querySelector('i')));
  assert.ok(presetAIconActions.every(button => button.querySelector('i').classList.contains('fa-fw')),
    'Icon actions should use consistent fixed-width Font Awesome glyphs.');
  assert.ok(presetARow.querySelector('[data-tle-prompt-entry-current]'));
  assert.equal(presetARow.querySelectorAll('button').length, 4);
  const presetAAltActions = [...presetAAltRow.querySelectorAll('[data-tle-prompt-entry-scheme-actions] button')];
  const applySchemeButton = presetAAltActions.find(button => button.textContent.trim() === '应用');
  assert.ok(applySchemeButton && !applySchemeButton.disabled);
  assert.equal(applySchemeButton.getAttribute('data-tle-prompt-entry-apply'), 'true');
  assert.deepEqual(presetAAltActions.filter(button => button !== applySchemeButton
    && !button.hasAttribute('data-tle-prompt-entry-set-default'))
    .map(button => button.getAttribute('aria-label')), ['覆盖', '重命名', '删除']);
  assert.ok(presetAAltRow.querySelector('[data-tle-prompt-entry-set-default]'));
  assert.equal(presetAAltRow.querySelectorAll('button').length, 5);
  assert.ok(!presetGroups[1].querySelector('[data-tle-prompt-entry-apply]'),
    'Schemes belonging to another preset must not be applicable from the current preset view.');

  const defaultBeforeApply = promptSchemeBindings.get('Preset A');
  applySchemeButton.click();
  await waitFor(() => appliedSchemeIds.includes('scheme-preset-a-alt')
    && lastApplied.get('Preset A')?.id === 'scheme-preset-a-alt'
    && managerPopup.rootContent.querySelector('[data-tle-prompt-entry-last-applied="true"]'),
  'Applying another current-preset scheme should update the last-applied record.');
  assert.equal(promptSchemeBindings.get('Preset A'), defaultBeforeApply,
    'Applying a scheme must not change the preset default binding.');
  assert.deepEqual(promptSchemeBindingWrites, [{ preset: 'Preset A', id: 'scheme-1' }],
    'Only the explicit Set Default action may write the default binding.');
  const currentPresetRow = [...managerPopup.rootContent.querySelectorAll('[data-tle-prompt-entry-current]')]
    .map(node => node.closest('[data-tle-prompt-entry-scheme-row]'))
    .find(Boolean);
  const currentTag = currentPresetRow.querySelector('[data-tle-prompt-entry-current]');
  assert.ok(currentTag);
  assert.equal(currentTag.textContent, '默认');
  assert.equal(currentTag.style.color, 'var(--SmartThemeQuoteColor, inherit)');
  assert.equal(currentTag.style.border, '1px solid var(--SmartThemeQuoteColor, inherit)');
  assert.equal(currentTag.style.borderRadius, '999px');
  assert.equal(currentTag.style.padding, '0.1em 0.55em');
  assert.equal(currentTag.style.whiteSpace, 'nowrap');
  assert.equal(currentTag.style.backgroundColor, '',
    'The current capsule must not add a custom background color.');
  assert.equal(currentPresetRow.querySelectorAll('button').length, 4,
    'The default badge must not replace the explicit Apply action.');
  assert.ok(currentPresetRow.querySelector('[data-tle-prompt-entry-apply]'));
  const lastAppliedRows = [...managerPopup.rootContent.querySelectorAll('[data-tle-prompt-entry-last-applied="true"]')];
  assert.equal(lastAppliedRows.length, 1, 'Exactly one row in the current preset should show the active/last-applied indicator.');
  assert.match(lastAppliedRows[0].textContent, /备用方案/);
  assert.equal(lastAppliedRows[0].querySelector('[data-tle-prompt-entry-last-applied-badge]')?.textContent, '当前（上次应用）');
  assert.equal(currentPresetRow.querySelector('[data-tle-prompt-entry-last-applied-badge]'), null,
    'The default badge and last-applied badge remain independent when another scheme is applied.');
  const currentEntryHeader = presetGroups[0].querySelector('[data-tle-prompt-entry-heading]')
    || managerPopup.rootContent.querySelector('[data-tle-prompt-entry-preset-group] [data-tle-prompt-entry-heading]');
  assert.doesNotMatch(currentEntryHeader?.textContent || '', /上次应用：备用方案/,
    'Header should not duplicate the last-applied scheme name once the matching row is badged.');
  const mobileStyle = managerPopup.rootContent.querySelector('[data-tle-preset-reasoning-mobile]')?.textContent || '';
  assert.match(mobileStyle, /\[data-tle-prompt-entry-scheme-row="true"\]\s*\{[^}]*flex-direction:\s*column !important;/,
    'Mobile layout stacks scheme label/badges above action buttons in two rows.');
  assert.ok(![...managerPopup.rootContent.querySelectorAll('button')]
    .some(button => button.textContent.trim() === '立即应用'));
  assert.ok(!presetGroups[1].querySelector('[data-tle-prompt-entry-apply]'));
  // Existing schemes can be updated through the same configuration Save action,
  // keeping their ID and role references while capturing newly added entries.
  nativePromptDefinitions.push({ identifier: 'entryC', marker: false });
  nativePromptOrder.push({ identifier: 'entryC', enabled: true });
  nativePromptOrder[0].enabled = false;
  nativePromptOrder[1].enabled = false;
  const updateConfiguration = [...managerPopup.rootContent.querySelectorAll(
    '[data-tle-preset-configuration-actions] button')]
    .find(button => button.textContent.trim() === '保存当前配置为方案');
  updateConfiguration.click();
  await waitFor(() => popupInstances.length === 4 && popupInstances[3].wrapper,
    'The configuration dialog should allow an existing destination.');
  const updatePopup = popupInstances[3];
  const destination = updatePopup.rootContent.querySelector('[data-tle-prompt-entry-save-destination]');
  assert.ok(destination);
  assert.deepEqual([...destination.options].map(option => option.value).sort(),
    ['', 'scheme-1', 'scheme-preset-a-alt'].sort());
  destination.value = 'scheme-1';
  destination.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(updatePopup.rootContent.querySelector('input').value, '日常聊天');
  // Reloading the same preset while naming a scheme detaches the old manager.
  // Its stale switches must never overwrite the replacement's current values.
  const previousManager = openaiModule.promptManager;
  openaiModule.promptManager = { ...previousManager };
  previousManager.serviceSettings = structuredClone(previousManager.serviceSettings);
  previousManager.serviceSettings.prompt_order[0].order[2].enabled = false;
  updatePopup.complete(nativeContext.POPUP_RESULT.AFFIRMATIVE);
  await waitFor(() => presetConfigurationWrites.length === 2
    && promptSchemes.find(item => item.id === 'scheme-1')?.states.entryC === true,
  'Updating an existing scheme should capture the new entry without creating a duplicate.');
  assert.equal(promptSchemes.length, 3);
  assert.deepEqual(promptSchemes.find(item => item.id === 'scheme-1').states,
    { entryA: false, entryB: false, entryC: true });
  assert.equal(presetConfigurationWrites[1].id, 'scheme-1');

  // Inherit from another version: saved source is unchanged and the target
  // native list is never mutated. New native entries retain their current value.
  const source = promptSchemes.find(item => item.id === 'scheme-preset-b');
  source.states.removed = false;
  delete source.states.entryC;
  nativePromptDefinitions.push({ identifier: 'locked', marker: true });
  nativePromptOrder.push({ identifier: 'locked', enabled: false });
  source.states.locked = true;
  const sourceBefore = structuredClone(source);
  const nativeBefore = structuredClone(nativePromptOrder);
  refreshButton.click();
  await tick();
  const inheritButton = managerPopup.rootContent.querySelector('[data-tle-prompt-entry-inherit]');
  inheritButton.click();
  await waitFor(() => popupInstances.length === 5 && popupInstances[4].wrapper);
  const inheritPopup = popupInstances[4];
  assert.match(inheritPopup.rootContent.querySelector('[data-tle-prompt-entry-inheritance-preview]').textContent,
    /精确匹配 2 项；缺失 1 项；锁定 1 项；新增 1 项/);
  inheritPopup.rootContent.querySelector('input').value = '继承 B 版本';
  inheritPopup.complete(nativeContext.POPUP_RESULT.AFFIRMATIVE);
  await waitFor(() => promptSchemes.some(item => item.name === '继承 B 版本'));
  const inherited = promptSchemes.find(item => item.name === '继承 B 版本');
  assert.deepEqual(inherited.states, { entryA: true, entryB: false, entryC: true });
  assert.deepEqual(source, sourceBefore);
  assert.deepEqual(nativePromptOrder, nativeBefore);
  assert.equal(promptSchemeBindings.get('Preset A'), 'scheme-1');
  await tick();
  const secondCreateButton = managerPopup.rootContent.querySelector(
    '[data-tle-preset-reasoning-current="true"] [data-tle-preset-reasoning-create]');
  secondCreateButton.click();
  await waitFor(() => popupInstances.length === 6 && popupInstances[5].wrapper,
    'A second nested editor should open before the module is stopped.');
  const pendingChildPopup = popupInstances[5];
  closeButton.click();
  await waitFor(() => managerPopup.resolved,
    'The top-right close action should close the native manager popup.');
  destroy();
  await waitFor(() => pendingChildPopup.resolved,
    'Stopping the module should also close its nested native editor.');
  assert.equal(entry.getAttribute('aria-expanded'), 'false');
  assert.equal(activationCount, 0);
  assert.equal(entry.isConnected, false);
  controller.abort();
  dom.window.close();
});
