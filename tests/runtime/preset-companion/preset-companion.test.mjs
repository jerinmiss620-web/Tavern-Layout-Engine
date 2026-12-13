import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createPresetCompanionModule } from '../../../runtime/features/preset-companion/index.js';
import { definition } from '../../../runtime/features/preset-companion/entry.js';

test('preset companion registers an independent page and persists explicit binding changes', async () => {
  const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>');
  const controller = new dom.window.AbortController();
  const document = dom.window.document;
  const preset = {
    selectId: 'settings_preset_openai', value: '0',
    identity: 'Preset A', label: 'Preset A', selected: true, disabled: false,
  };
  const formats = [
    { selectId: 'reasoning_select', value: 'format-x', label: 'Format X', selected: true, disabled: false },
    { selectId: 'reasoning_select', value: 'format-y', label: 'Format Y', selected: false, disabled: false },
  ];
  const writes = [];
  let activationCount = 0;
  let page = null;
  const resourceCatalog = {
    activatePresetBindings() {
      activationCount++;
      return () => { activationCount--; };
    },
    async list(id) { return id === 'preset' ? [preset] : formats; },
    getPresetBinding() { return null; },
    async setPresetBinding(selectedPreset, selectedFormat) {
      writes.push({ preset: selectedPreset.identity, format: selectedFormat?.value ?? null });
      return { changed: true };
    },
  };
  const registry = {
    register(definition) {
      page = definition;
      return () => { if (page === definition) page = null; };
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
      button.textContent = label;
      button.addEventListener('click', action, { signal: controller.signal });
      return button;
    },
  };
  const services = new Map([
    ['resource-catalog', resourceCatalog],
    ['session-pages', registry],
    ['quick-ui', quickUI],
  ]);
  assert.equal(definition.id, 'preset.companion');
  assert.equal(definition.version, '1.0.0');
  const destroy = createPresetCompanionModule({
    signal: controller.signal,
    services: { get(name) { return services.get(name); } },
  });
  assert.equal(activationCount, 1);
  assert.equal(page.id, 'preset.companion');
  assert.equal(page.label, '预设配套');
  assert.equal(page.order, 34);

  const root = document.getElementById('root');
  const unmount = page.mount(root);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(root.textContent, /统一事务仲裁/);
  const select = root.querySelector('select');
  assert.ok(select);
  assert.equal(select.options.length, 3);
  select.value = 'format-y';
  select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(writes, [{ preset: 'Preset A', format: 'format-y' }]);

  unmount();
  destroy();
  assert.equal(activationCount, 0);
  assert.equal(page, null);
  controller.abort();
  dom.window.close();
});
