import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createPresetCompanionModule } from '../../../runtime/features/preset-companion/index.js';
import { definition } from '../../../runtime/features/preset-companion/entry.js';
assert.equal(definition.version, '1.0.15');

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
  const promptSchemes = [{
    id: 'scheme-preset-b',
    name: 'Preset B Scheme',
    presetIdentity: JSON.stringify(['settings_preset_openai', '1']),
    presetName: 'Preset B',
    states: { entryA: true, entryB: false, entryC: true },
  }, {
    id: 'scheme-preset-c',
    name: 'Preset C Scheme',
    presetIdentity: JSON.stringify(['settings_preset_openai', '2']),
    presetName: 'Preset C',
    states: { entryA: false, entryB: true, entryC: false },
  }];
  const promptSchemeBindings = new Map();
  const promptSchemeBindingWrites = [];
  const promptSchemeWrites = [];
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
      this.content = content;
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
      body.className = 'popup-content';
      body.appendChild(this.content);
      wrapper.appendChild(body);
      document.body.appendChild(wrapper);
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
    getPromptEntrySchemes(selectedPreset = null) {
      return promptSchemes.filter(item => !selectedPreset || item.presetIdentity === selectedPreset.key);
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
      appliedSchemeIds.push(id);
      return { applied: [{ id }], missing: [], locked: [] };
    },
  };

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
        return {
          promptManager: {
            configuration: { promptOrder: { strategy: 'global', dummyId: '1' }, toggleDisabled: [] },
            serviceSettings: {
              prompts: [{ identifier: 'entryA', marker: false }, { identifier: 'entryB', marker: false }],
              prompt_order: [{ character_id: '1', order: [
                { identifier: 'entryA', enabled: true }, { identifier: 'entryB', enabled: false },
              ] }],
            },
            activeCharacter: '1',
            isPromptToggleAllowed: prompt => !prompt.marker,
          },
          async getPresetApplicationPromise() {},
        };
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
  assert.equal(definition.version, '1.0.15');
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
  await waitFor(() => popupInstances[0].content.querySelector('select'),
    'The preset/reasoning binding list should render inside the native popup.');
  const managerPopup = popupInstances[0];
  assert.equal(managerPopup.type, nativeContext.POPUP_TYPE.TEXT);
  assert.equal(managerPopup.options.large, true);
  assert.equal(managerPopup.options.okButton, false);
  assert.equal(managerPopup.options.cancelButton, undefined,
    'The native footer cancel button must not be forced; the manager uses its top-right close action.');
  assert.match(managerPopup.content.textContent, /预设方案管理/);
  assert.match(managerPopup.content.textContent, /推理格式/);
  assert.match(managerPopup.content.textContent, /条目方案/);
  assert.match(managerPopup.content.textContent, /切换预设时自动应用；未绑定时保留当前格式/);
  assert.match(managerPopup.content.textContent,
    /新建格式直接保存到酒馆高级格式化的原生推理格式列表，不另存数据/);
  const modalHeader = managerPopup.content.querySelector('[data-tle-preset-reasoning-header]');
  const modalHeading = modalHeader?.querySelector('h3');
  const headerActions = managerPopup.content.querySelector('[data-tle-preset-scheme-header-actions]');
  const tabsBar = managerPopup.content.querySelector('[data-tle-preset-scheme-tabs]');
  const refreshButton = managerPopup.content.querySelector('[data-tle-preset-scheme-refresh]');
  const closeButton = managerPopup.content.querySelector('[data-tle-preset-scheme-close]');
  assert.ok(modalHeader && modalHeading && headerActions && tabsBar && refreshButton && closeButton);
  assert.equal(modalHeading.parentElement, modalHeader);
  assert.equal(modalHeading.style.textAlign, 'left');
  assert.equal(headerActions.parentElement, modalHeader);
  assert.equal(refreshButton.parentElement, headerActions);
  assert.equal(closeButton.parentElement, headerActions);
  assert.equal(tabsBar.parentElement, managerPopup.content,
    'The tabs should occupy their own row below the title and actions.');
  assert.equal(modalHeader.style.justifyContent, 'space-between');
  assert.equal(modalHeader.style.flexWrap, 'wrap');
  assert.equal(modalHeader.style.gap, '0.35rem');
  assert.equal(modalHeader.style.paddingBlock, '2px');
  assert.equal(tabsBar.style.justifyContent, 'flex-start');
  assert.equal(tabsBar.style.width, '100%');
  assert.equal(tabsBar.style.gap, '0.25rem');
  const reasoningTab = [...tabsBar.querySelectorAll('button')]
    .find(button => button.textContent.trim() === '推理格式');
  const entriesTab = [...tabsBar.querySelectorAll('button')]
    .find(button => button.textContent.trim() === '条目方案');
  assert.ok(reasoningTab && entriesTab);
  assert.equal(reasoningTab.getAttribute('aria-pressed'), 'true');
  assert.equal(entriesTab.getAttribute('aria-pressed'), 'false');
  assert.equal(reasoningTab.style.color, 'var(--SmartThemeQuoteColor, inherit)');
  assert.equal(entriesTab.style.color, '');
  const paragraphs = [...managerPopup.content.querySelectorAll('p')];
  assert.equal(paragraphs.length, 2,
    'The reasoning guidance should be one compact paragraph above the preset list.');
  assert.equal(paragraphs[0].style.textAlign, 'left');
  assert.equal(paragraphs[1].style.textAlign, 'left');
  assert.equal(paragraphs[0].style.margin, '0.2rem 0px 0.25rem');
  assert.equal(paragraphs[1].style.margin, '0.35rem 0px 0.45rem');
  const mobileLayout = managerPopup.content.querySelector('style[data-tle-preset-reasoning-mobile]');
  assert.ok(mobileLayout, 'The manager should include scoped mobile-only layout rules.');
  assert.match(mobileLayout.textContent, /@media\s*\(max-width:\s*700px\)/);
  assert.match(mobileLayout.textContent, /grid-template-areas:\s*"name name"\s*"select create"/);
  assert.match(mobileLayout.textContent, /row-gap:\s*0\.1rem/);
  assert.match(mobileLayout.textContent, /margin-bottom:\s*0\.45rem/);
  const reasoningRows = [...managerPopup.content.querySelectorAll('[data-tle-preset-reasoning-row]')];
  assert.equal(reasoningRows.length, presets.length);
  assert.deepEqual(reasoningRows.map(row =>
    row.querySelector('[data-tle-preset-reasoning-name]').textContent),
  ['Preset A', 'Preset B', 'Preset C'],
  'The selected preset must be moved to the top while preserving the other presets’ relative order.');
  assert.equal(reasoningRows[0].dataset.tlePresetReasoningCurrent, 'true');
  assert.equal(reasoningRows[1].dataset.tlePresetReasoningCurrent, undefined);
  const reasoningDivider = managerPopup.content.querySelector('[data-tle-preset-reasoning-divider]');
  const otherPresetsHeading = managerPopup.content.querySelector('[data-tle-preset-reasoning-other-heading]');
  assert.ok(reasoningDivider && otherPresetsHeading);
  assert.equal(reasoningRows[0].nextElementSibling, reasoningDivider);
  assert.equal(reasoningDivider.nextElementSibling, otherPresetsHeading);
  assert.equal(otherPresetsHeading.textContent, '其他预设');
  assert.equal(otherPresetsHeading.style.textAlign, 'left');
  assert.equal(otherPresetsHeading.style.margin, '0.4rem 0px 0.15rem');
  assert.equal(otherPresetsHeading.nextElementSibling, reasoningRows[1]);
  const bindingSelects = [...managerPopup.content.querySelectorAll('select')];
  assert.equal(bindingSelects.length, presets.length);
  for (const select of bindingSelects) {
    assert.equal(select.options[0].textContent, '未绑定',
      'The unbound option should stay concise; its behavior is explained above the list.');
    assert.ok(!select.options[0].textContent.includes('角色方案'));
    const row = select.parentElement;
    const presetName = row.querySelector('[data-tle-preset-reasoning-name]');
    const createAction = row.querySelector('[data-tle-preset-reasoning-create]');
    assert.equal(row.dataset.tlePresetReasoningRow, 'true');
    assert.equal(presetName.style.textAlign, 'left',
      'Preset names should be left aligned.');
    assert.equal(createAction.parentElement, row);
    assert.equal(presetName, row.children[0]);
    assert.equal(select, row.children[1]);
    assert.equal(createAction, row.children[2]);
  }

  const createButton = [...managerPopup.content.querySelectorAll('button')]
    .find(button => button.textContent.trim() === '新建');
  assert.ok(createButton, 'Each preset row should offer a native-format creation action.');
  createButton.click();
  await waitFor(() => popupInstances.length === 2 && popupInstances[1].wrapper,
    'The new-format editor should use a second native Tavern popup.');

  const createPopup = popupInstances[1];
  assert.equal(createPopup.type, nativeContext.POPUP_TYPE.CONFIRM);
  assert.equal(createPopup.options.okButton, '创建并绑定');
  const nameInput = createPopup.content.querySelector('[data-tle-reasoning-field="name"]');
  const prefixInput = createPopup.content.querySelector('[data-tle-reasoning-field="prefix"]');
  const suffixInput = createPopup.content.querySelector('[data-tle-reasoning-field="suffix"]');
  const separatorInput = createPopup.content.querySelector('[data-tle-reasoning-field="separator"]');
  assert.ok(nameInput && prefixInput && suffixInput && separatorInput);
  assert.equal(createPopup.content.style.textAlign, 'left');
  const purposeParagraph = [...createPopup.content.querySelectorAll('p')].find(p => p.textContent.startsWith('用途：'));
  assert.ok(purposeParagraph?.querySelector('small'), 'Only the purpose guidance uses native small text.');
  assert.ok([...createPopup.content.querySelectorAll('p')].filter(p => p !== purposeParagraph).every(p => !p.querySelector('small')));
  for (const paragraph of createPopup.content.querySelectorAll('p')) {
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
  assert.match(createPopup.content.textContent,
    /开启高级格式化中的「自动解析」后，若模型回复以前缀开头，且推理区块以后缀结束/);
  assert.match(createPopup.content.textContent,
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
    const select = managerPopup.content.querySelector('select');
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
  assert.equal(reasoningSelect.value, 'Format X',
    'Creating a bound format must not change the active global reasoning format.');
  assert.deepEqual(reasoningChanges, [],
    'Creating a bound format must not dispatch a global reasoning change event.');


  assert.ok(entriesTab, 'The unified manager should expose a separate entry-scheme tab.');
  entriesTab.click();
  assert.equal(entriesTab.style.color, 'var(--SmartThemeQuoteColor, inherit)');
  assert.equal(reasoningTab.style.color, '');
  assert.equal(entriesTab.getAttribute('aria-pressed'), 'true');
  await waitFor(() => managerPopup.content.querySelector('[data-tle-prompt-entry-actions]'),
    'The entry-scheme tab should render the current preset save action.');

  const description = [...managerPopup.content.querySelectorAll('p')]
    .find(paragraph => paragraph.textContent.startsWith('方案只记录条目标识与启用状态'));
  assert.ok(description);
  assert.equal(description.style.fontSize, 'clamp(12px, 0.85em, 14px)');
  assert.equal(description.style.margin, '0.35rem 0px 0.45rem');
  assert.match(description.textContent, /当前预设的方案置顶/);
  assert.match(description.textContent, /点击「应用」会立即应用并设为该预设的默认方案/);
  const actionsRow = managerPopup.content.querySelector('[data-tle-prompt-entry-actions]');
  assert.ok(actionsRow);
  const saveSchemeButton = [...actionsRow.querySelectorAll('button')]
    .find(button => button.textContent.trim() === '保存当前状态为方案');
  assert.ok(saveSchemeButton);
  assert.equal(actionsRow.querySelectorAll('button').length, 1,
    'Only the save-current-state action should remain above the preset groups.');
  assert.equal(managerPopup.content.querySelectorAll('select').length, 0,
    'The entry-scheme tab must not render a preset-scheme dropdown.');
  assert.ok(![...managerPopup.content.querySelectorAll('button')]
    .some(button => button.textContent.trim() === '立即应用'),
    'The duplicate immediate-apply action should be removed.');

  let presetGroups = [...managerPopup.content.querySelectorAll('[data-tle-prompt-entry-preset-group]')];
  assert.equal(presetGroups.length, 3,
    'The current preset group should be shown even before it has a saved scheme.');
  assert.deepEqual(presetGroups.map(group =>
    group.querySelector('[data-tle-prompt-entry-preset-heading]').textContent), ['Preset A', 'Preset B', 'Preset C']);
  assert.equal(presetGroups[0].querySelectorAll('[data-tle-prompt-entry-scheme-row]').length, 0);
  assert.match(presetGroups[0].textContent, /当前预设还没有保存的条目方案/);
  assert.equal(presetGroups[0].nextElementSibling.dataset.tlePromptEntryDivider, 'true',
    'A native hr should separate the current preset group from the first other preset group.');
  assert.equal(presetGroups[1].nextElementSibling, presetGroups[2],
    'Lower preset groups should not be separated by another hr.');
  assert.equal(presetGroups[2].dataset.tlePromptEntryGroupBorder, 'true');
  assert.equal(presetGroups[2].style.borderTop, '1px solid var(--SmartThemeBorderColor, currentColor)',
    'Subsequent non-current preset groups should use a plain theme-inheriting solid border.');
  assert.equal(presetGroups[2].style.paddingTop, '0.35rem');
  assert.equal(presetGroups[2].style.marginTop, '0.35rem');
  const presetBActions = [...presetGroups[1].querySelectorAll('[data-tle-prompt-entry-scheme-actions] button')];
  assert.deepEqual(presetBActions.map(button => button.getAttribute('aria-label')), ['覆盖', '重命名', '删除']);
  assert.ok(presetBActions.every(button => button.textContent.trim() === '' && button.querySelector('i')),
    'Other preset groups should retain icon-only management actions.');
  assert.ok(presetBActions.every(button => !button.hasAttribute('data-tle-prompt-entry-apply')),
    'A scheme from another preset must not expose an Apply action.');
  assert.equal(presetBActions[0].disabled, true,
    'A scheme from another preset cannot be overwritten using the currently loaded preset state.');
  assert.equal(presetBActions[0].title, '切换到该预设后才能覆盖');

  saveSchemeButton.click();
  await waitFor(() => popupInstances.length === 3 && popupInstances[2].wrapper,
    'Saving current entry switches should use a native confirmation popup.');
  const schemePopup = popupInstances[2];
  const schemeNameInput = schemePopup.content.querySelector('input');
  assert.ok(schemeNameInput);
  schemeNameInput.value = '日常聊天';
  schemePopup.complete(nativeContext.POPUP_RESULT.AFFIRMATIVE);
  await waitFor(() => promptSchemeWrites.length === 1
    && managerPopup.content.querySelector('[data-tle-prompt-entry-scheme-row]'),
  'The current entry state should be saved as a reusable scheme.');
  assert.deepEqual(promptSchemeWrites, [{ id: 'scheme-1', name: '日常聊天', preset: 'Preset A' }]);

  presetGroups = [...managerPopup.content.querySelectorAll('[data-tle-prompt-entry-preset-group]')];
  assert.deepEqual(presetGroups.map(group =>
    group.querySelector('[data-tle-prompt-entry-preset-heading]').textContent), ['Preset A', 'Preset B', 'Preset C']);
  assert.equal(presetGroups[1].nextElementSibling, presetGroups[2]);
  assert.equal(presetGroups[2].style.borderTop, '1px solid var(--SmartThemeBorderColor, currentColor)');
  const presetARow = presetGroups[0].querySelector('[data-tle-prompt-entry-scheme-row]');
  const presetACount = presetARow.querySelector('[data-tle-prompt-entry-scheme-count]');
  assert.equal(presetACount.textContent, '1/2');
  assert.equal(presetACount.title, '开启条目数/条目总数');
  assert.equal(presetACount.getAttribute('aria-label'), '1 个已开启，2 个条目');
  const presetAActions = [...presetARow.querySelectorAll('[data-tle-prompt-entry-scheme-actions] button')];
  const applySchemeButton = presetAActions.find(button => button.textContent.trim() === '应用');
  const presetAIconActions = presetAActions.filter(button => button !== applySchemeButton);
  assert.ok(applySchemeButton && !applySchemeButton.disabled);
  assert.equal(applySchemeButton.getAttribute('data-tle-prompt-entry-apply'), 'true');
  assert.deepEqual(presetAIconActions.map(button => button.getAttribute('aria-label')), ['覆盖', '重命名', '删除']);
  assert.ok(presetAIconActions.every(button => button.textContent.trim() === '' && button.querySelector('i')));
  assert.ok(presetAIconActions.every(button => button.querySelector('i').classList.contains('fa-fw')),
    'Icon actions should use consistent fixed-width Font Awesome glyphs.');
  assert.equal(presetARow.querySelectorAll('button').length, 4,
    'The current preset scheme should expose one Apply action plus its three management actions.');
  assert.equal(presetARow.querySelector('[data-tle-prompt-entry-current]'), null);
  assert.ok(!presetGroups[1].querySelector('[data-tle-prompt-entry-apply]'),
    'Schemes belonging to another preset must not be applicable from the current preset view.');

  applySchemeButton.click();
  await waitFor(() => appliedSchemeIds.includes('scheme-1')
    && promptSchemeBindings.get('Preset A') === 'scheme-1'
    && managerPopup.content.querySelector('[data-tle-prompt-entry-current]'),
  'Applying a current-preset scheme should apply it and bind it as the preset default.');
  assert.deepEqual(promptSchemeBindingWrites, [{ preset: 'Preset A', id: 'scheme-1' }]);
  const currentPresetRow = managerPopup.content.querySelector('[data-tle-prompt-entry-scheme-row]');
  const currentTag = currentPresetRow.querySelector('[data-tle-prompt-entry-current]');
  assert.ok(currentTag);
  assert.equal(currentTag.textContent, '当前');
  assert.equal(currentTag.style.color, 'var(--SmartThemeQuoteColor, inherit)');
  assert.equal(currentTag.style.border, '1px solid var(--SmartThemeQuoteColor, inherit)');
  assert.equal(currentTag.style.borderRadius, '999px');
  assert.equal(currentTag.style.padding, '0.1em 0.55em');
  assert.equal(currentTag.style.whiteSpace, 'nowrap');
  assert.equal(currentTag.style.backgroundColor, '',
    'The current capsule must not add a custom background color.');
  assert.equal(currentPresetRow.querySelectorAll('button').length, 3,
    'The default scheme should use the current pill instead of an Apply button.');
  assert.ok(!currentPresetRow.querySelector('[data-tle-prompt-entry-apply]'));
  assert.ok(![...managerPopup.content.querySelectorAll('button')]
    .some(button => button.textContent.trim() === '立即应用'));
  assert.ok(!presetGroups[1].querySelector('[data-tle-prompt-entry-apply]'));
  reasoningTab.click();
  assert.equal(reasoningTab.style.color, 'var(--SmartThemeQuoteColor, inherit)');
  assert.equal(entriesTab.style.color, '');
  assert.equal(reasoningTab.getAttribute('aria-pressed'), 'true');
  await waitFor(() => managerPopup.content.querySelector('[data-tle-preset-reasoning-create]'),
    'The original reasoning-format tab should remain available.');
  const secondCreateButton = [...managerPopup.content.querySelectorAll('button')]
    .find(button => button.textContent.trim() === '新建');
  secondCreateButton.click();
  await waitFor(() => popupInstances.length === 4 && popupInstances[3].wrapper,
    'A second nested editor should open before the module is stopped.');
  const pendingChildPopup = popupInstances[3];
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
