import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createResourceCatalogService } from '../../../runtime/core/resource-catalog.js';

const PRESET = 'settings_preset_openai';

function makeHost() {
  const html = '<!doctype html><body>' +
    '<select id="settings_preset_openai"><option value="0" selected>Preset A</option><option value="1">Preset B</option></select>' +
    '<select id="reasoning_select"><option value="format-x">Format X</option><option value="format-y" selected>Format Y</option></select>' +
    '</body>';
  const dom = new JSDOM(html, { url: 'https://tle.test/' });
  const { window } = dom;
  const document = window.document;
  const presetSelect = document.getElementById('settings_preset_openai');
  const reasoningSelect = document.getElementById('reasoning_select');
  let currentPresetName = 'Preset A';
  const context = {
    chatCompletionSettings: { preset_settings_openai: currentPresetName },
    powerUserSettings: { reasoning: { name: 'Format Y' } },
    getPresetManager() {
      return { getSelectedPresetName: () => currentPresetName };
    },
    eventTypes: { PRESET_RENAMED: 'preset-renamed', PRESET_DELETED: 'preset-deleted' },
  };
  const listeners = new Map();
  const subscriptions = [];
  let eventQueue = Promise.resolve();
  const hostAdapter = {
    id: 'st',
    hostWindow: window,
    hostDocument: document,
    getContext: () => context,
    getPowerUserSettings: () => context.powerUserSettings,
    subscribe(type, handler) {
      subscriptions.push(type);
      const set = listeners.get(type) || new Set();
      set.add(handler);
      listeners.set(type, set);
      return () => set.delete(handler);
    },
  };
  const emit = (type, payload) => {
    eventQueue = eventQueue.then(async () => {
      for (const handler of [...(listeners.get(type) || [])]) await handler(payload);
    });
    return eventQueue;
  };
  presetSelect.addEventListener('change', () => {
    currentPresetName = presetSelect.selectedOptions[0]?.textContent.trim() || '';
    context.chatCompletionSettings.preset_settings_openai = currentPresetName;
    void emit('PRESET_CHANGED', { apiId: 'openai', name: currentPresetName });
  });
  reasoningSelect.addEventListener('change', () => {
    context.powerUserSettings.reasoning.name = reasoningSelect.selectedOptions[0]?.textContent.trim() || '';
  });
  const service = createResourceCatalogService({
    hostAdapter,
    hostWindow: window,
    hostDocument: document,
    nativeNavigation: null,
  });
  return {
    dom, window, document, context, hostAdapter, service, emit, subscriptions,
    activeSubscriptions() { return [...listeners.values()].reduce((total, set) => total + set.size, 0); },
    presetSelect, reasoningSelect,
    get eventQueue() { return eventQueue; },
    setPresetName(name) { currentPresetName = name; context.chatCompletionSettings.preset_settings_openai = name; },
  };
}

test('resource catalog shares one preset coordinator across manual switches and role transactions', async () => {
  const host = makeHost();
  const presetController = new host.window.AbortController();
  const roleController = new host.window.AbortController();
  const presetView = host.service.createModuleView({ id: 'preset.companion', signal: presetController.signal });
  const roleView = host.service.createModuleView({ id: 'session.companion', signal: roleController.signal });
  const deactivate = presetView.activatePresetBindings();
  assert.deepEqual(host.subscriptions, ['PRESET_RENAMED']);

  const presets = await presetView.list('preset', { mount: true });
  const formats = await presetView.list('reasoning', { mount: true });
  const presetA = presets.find(item => item.identity === 'Preset A');
  const presetB = presets.find(item => item.identity === 'Preset B');
  const formatX = formats.find(item => item.value === 'format-x');
  const formatY = formats.find(item => item.value === 'format-y');
  assert.ok(presetA && presetB && formatX && formatY);
  assert.equal(presetA.legacyKey, JSON.stringify([PRESET, '0']));
  assert.equal(presetB.legacyKey, JSON.stringify([PRESET, '1']));
  const legacyGroups = {
    groupsByModule: { preset: [{ id: 'desserts', name: '甜点' }] },
    assignments: { preset: {
      [presetA.legacyKey]: 'desserts',
      [presetB.legacyKey]: 'desserts',
    } },
  };
  assert.equal(presetView.assignmentFor(legacyGroups, 'preset', presetA.key, presetA.legacyKey), 'desserts',
    'stable preset identities must continue resolving legacy value-key resource groups');
  assert.equal(presetView.assignmentFor(legacyGroups, 'preset', presetB.key, presetB.legacyKey), 'desserts',
    'legacy group assignment fallback must work for every preset, not only the active one');
  assert.equal(presetView.assignmentFor(legacyGroups, 'preset', presetA.key), '',
    'legacy value-key fallback is opt-in and cannot guess a group from an unstable identity');

  await Promise.all([
    presetView.setPresetBinding(presetA, formatX),
    presetView.setPresetBinding(presetB, formatY),
  ]);
  assert.deepEqual(presetView.getPresetBinding(presetA), { selectId: 'reasoning_select', value: 'format-x' });
  assert.deepEqual(presetView.getPresetBinding(presetB), { selectId: 'reasoning_select', value: 'format-y' });

  let reasoningChanges = 0;
  host.reasoningSelect.addEventListener('change', () => { reasoningChanges++; });

  host.reasoningSelect.value = 'format-x';
  host.context.powerUserSettings.reasoning.name = 'Format X';
  host.presetSelect.value = '1';
  host.presetSelect.dispatchEvent(new host.window.Event('change', { bubbles: true }));
  await host.eventQueue;
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(host.reasoningSelect.value, 'format-y');
  assert.equal(reasoningChanges, 1);

  host.presetSelect.dispatchEvent(new host.window.Event('change', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(reasoningChanges, 1);

  host.presetSelect.value = '0';
  host.presetSelect.dispatchEvent(new host.window.Event('change', { bubbles: true }));
  await host.eventQueue;
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(host.reasoningSelect.value, 'format-x');
  host.reasoningSelect.value = 'format-y';
  host.reasoningSelect.dispatchEvent(new host.window.Event('change', { bubbles: true }));
  const beforeRoleChanges = reasoningChanges;
  let saves = 0;
  let rolePrompts = 0;
  const token = roleView.beginRoleTransition(
    { preset: presetB, reasoning: formatX },
    {
      chooseConflict: async () => { rolePrompts++; return 'role'; },
      saveRoleReasoning: async () => { saves++; return true; },
    },
  );
  const transitionSignal = roleView.getRoleTransitionSignal(token);
  await roleView.apply('preset', presetB, { transitionToken: token, transitionSignal });
  const ready = await roleView.waitForRolePreset(token);
  assert.equal(ready.status, 'loaded');
  const result = await roleView.finishRoleTransition(token, { comparePreset: true });
  assert.equal(result.status, 'applied');
  assert.equal(result.source, 'role');
  assert.equal(rolePrompts, 1, 'A direct role transaction with both preset and reasoning must arbitrate a differing binding.');
  assert.equal(host.reasoningSelect.value, 'format-x');
  assert.equal(reasoningChanges, beforeRoleChanges + 1);
  assert.equal(saves, 0);

  host.presetSelect.dispatchEvent(new host.window.Event('change', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(host.reasoningSelect.value, 'format-x');
  assert.equal(reasoningChanges, beforeRoleChanges + 1);

  deactivate();
  assert.equal(host.activeSubscriptions(), 0, 'deactivating preset bindings must remove optional host event listeners');
  const reasoningAfterDeactivate = host.reasoningSelect.value;
  host.presetSelect.value = '1';
  host.presetSelect.dispatchEvent(new host.window.Event('change', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(host.reasoningSelect.value, reasoningAfterDeactivate,
    'deactivated preset bindings must stop reacting to native preset changes');
  roleController.abort();
  presetController.abort();
  host.service.destroy();
  host.dom.window.close();
});

test('activating preset bindings applies the current preset reasoning format once', async () => {
  const host = makeHost();
  const controller = new host.window.AbortController();
  const view = host.service.createModuleView({ id: 'preset.companion', signal: controller.signal });
  const presets = await view.list('preset', { mount: true });
  const formats = await view.list('reasoning', { mount: true });
  const presetA = presets.find(item => item.identity === 'Preset A');
  const formatX = formats.find(item => item.value === 'format-x');
  await view.setPresetBinding(presetA, formatX);

  let reasoningChanges = 0;
  host.reasoningSelect.addEventListener('change', () => { reasoningChanges++; });
  const deactivate = view.activatePresetBindings();
  const deactivateAgain = view.activatePresetBindings();
  for (let attempt = 0; attempt < 12 && host.reasoningSelect.value !== 'format-x'; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 0));
  }

  assert.equal(host.reasoningSelect.value, 'format-x',
    'The current preset binding must apply during module activation without requiring a preset round-trip.');
  assert.equal(host.context.powerUserSettings.reasoning.name, 'Format X');
  assert.equal(reasoningChanges, 1,
    'Initial activation should dispatch only one reasoning change when the bound format differs.');
  deactivateAgain();
  deactivate();
  controller.abort();
  host.service.destroy();
  host.dom.window.close();
});

test('assigning a reasoning binding to the active preset applies it immediately without switching presets', async () => {
  const host = makeHost();
  const controller = new host.window.AbortController();
  const view = host.service.createModuleView({ id: 'preset.companion', signal: controller.signal });
  const deactivate = view.activatePresetBindings();
  const presets = await view.list('preset', { mount: true });
  const formats = await view.list('reasoning', { mount: true });
  const presetA = presets.find(item => item.identity === 'Preset A');
  const presetB = presets.find(item => item.identity === 'Preset B');
  const formatX = formats.find(item => item.value === 'format-x');

  await view.setPresetBinding(presetA, formatX);
  let reasoningChanges = 0;
  host.reasoningSelect.addEventListener('change', () => { reasoningChanges++; });
  const result = await view.applyCurrentPresetBinding(presetA);

  assert.equal(result.status, 'applied');
  assert.equal(host.reasoningSelect.value, 'format-x',
    'The active preset must switch to the newly assigned reasoning format immediately.');
  assert.equal(reasoningChanges, 1);
  assert.deepEqual(await view.applyCurrentPresetBinding(presetB), { status: 'not-current' },
    'Assigning a format to a non-active preset must not switch the global reasoning format.');

  deactivate();
  controller.abort();
  host.service.destroy();
  host.dom.window.close();
});

test('saving a preset configuration atomically binds the active reasoning format without changing the default entry scheme', async () => {
  const host = makeHost();
  const controller = new host.window.AbortController();
  const view = host.service.createModuleView({ id: 'preset.companion', signal: controller.signal });
  const presets = await view.list('preset', { mount: true });
  const formats = await view.list('reasoning', { mount: true });
  const presetA = presets.find(item => item.identity === 'Preset A');
  const formatY = formats.find(item => item.value === 'format-y');

  const result = await view.savePresetConfiguration({
    preset: presetA,
    reasoning: formatY,
    name: '日常配置',
    states: { entryA: true, entryB: false },
  });

  assert.equal(result.changed, true);
  assert.equal(result.bindingChanged, true);
  assert.equal(result.schemeChanged, true);
  assert.deepEqual(result.binding, { selectId: 'reasoning_select', value: 'format-y' });
  assert.deepEqual(result.scheme.states, { entryA: true, entryB: false });
  assert.deepEqual(view.getPresetBinding(presetA), {
    selectId: 'reasoning_select', value: 'format-y',
  });
  assert.equal(view.getPresetPromptEntryScheme(presetA), null,
    'Saving a configuration must not silently change the preset default entry scheme.');
  await view.setPresetPromptEntryScheme(presetA, result.scheme.id);
  assert.equal(view.getPresetPromptEntryScheme(presetA).id, result.scheme.id);
  assert.equal(view.getPresetPromptEntryScheme(presetA).name, '日常配置');

  controller.abort();
  host.service.destroy();
  host.dom.window.close();
});

test('failed composite preset configuration write rolls back the other storage key', async () => {
  const host = makeHost();
  const controller = new host.window.AbortController();
  const view = host.service.createModuleView({ id: 'preset.companion', signal: controller.signal });
  const presets = await view.list('preset', { mount: true });
  const formats = await view.list('reasoning', { mount: true });
  const presetA = presets.find(item => item.identity === 'Preset A');
  const formatY = formats.find(item => item.value === 'format-y');
  const storagePrototype = host.window.Storage.prototype;
  const originalSetItem = storagePrototype.setItem;
  storagePrototype.setItem = function (key, value) {
    if (key === 'tle.presetPromptEntrySchemes.v1') throw new Error('simulated storage failure');
    return originalSetItem.call(this, key, value);
  };

  try {
    await assert.rejects(view.savePresetConfiguration({
      preset: presetA,
      reasoning: formatY,
      name: '不会留下半成品',
      states: { entryA: true, entryB: false },
    }), /预设配置保存失败：simulated storage failure；已恢复原有配置/);
    assert.equal(host.window.localStorage.getItem('tle.presetReasoningBindings.v1'), null,
      'A reasoning binding written before the failed scheme write must be rolled back.');
    assert.equal(host.window.localStorage.getItem('tle.presetPromptEntrySchemes.v1'), null);
    assert.equal(view.getPresetBinding(presetA), null);
    assert.equal(view.getPresetPromptEntryScheme(presetA), null);
  } finally {
    storagePrototype.setItem = originalSetItem;
    controller.abort();
    host.service.destroy();
    host.dom.window.close();
  }
});

test('manual reasoning selection aborts an open role arbitration before it can overwrite the user', async () => {
  const host = makeHost();
  const presetController = new host.window.AbortController();
  const roleController = new host.window.AbortController();
  const presetView = host.service.createModuleView({ id: 'preset.companion', signal: presetController.signal });
  const roleView = host.service.createModuleView({ id: 'session.companion', signal: roleController.signal });
  const deactivate = presetView.activatePresetBindings();
  const presets = await presetView.list('preset', { mount: true });
  const formats = await presetView.list('reasoning', { mount: true });
  const presetA = presets.find(item => item.identity === 'Preset A');
  const formatX = formats.find(item => item.value === 'format-x');
  const formatY = formats.find(item => item.value === 'format-y');
  await presetView.setPresetBinding(presetA, formatX);

  let promptSignal = null;
  let resolvePromptReady;
  const promptReady = new Promise(resolve => { resolvePromptReady = resolve; });
  const token = roleView.beginRoleTransition(
    { preset: presetA, reasoning: formatY },
    {
      chooseConflict: ({ signal }) => {
        promptSignal = signal;
        resolvePromptReady();
        return new Promise(resolve => {
          if (signal.aborted) resolve(null);
          else signal.addEventListener('abort', () => resolve(null), { once: true });
        });
      },
      saveRoleReasoning: async () => { throw new Error('manual override must prevent a role save'); },
    },
  );
  const finishing = roleView.finishRoleTransition(token, { comparePreset: true });
  await promptReady;
  assert.equal(promptSignal?.aborted, false);

  host.reasoningSelect.value = 'format-x';
  host.reasoningSelect.dispatchEvent(new host.window.Event('change', { bubbles: true }));
  const result = await finishing;
  assert.equal(promptSignal.aborted, true);
  assert.equal(result.status, 'superseded');
  assert.equal(host.reasoningSelect.value, 'format-x');

  deactivate();
  roleController.abort();
  presetController.abort();
  host.service.destroy();
  host.dom.window.close();
});

test('duplicate preset names keep bindings inert and block ambiguous rename migration', async () => {
  const host = makeHost();
  const presetController = new host.window.AbortController();
  const presetView = host.service.createModuleView({ id: 'preset.companion', signal: presetController.signal });
  const deactivate = presetView.activatePresetBindings();
  const presets = await presetView.list('preset', { mount: true });
  const formats = await presetView.list('reasoning', { mount: true });
  const presetA = presets.find(item => item.identity === 'Preset A');
  const formatX = formats.find(item => item.value === 'format-x');
  await presetView.setPresetBinding(presetA, formatX);

  const originalA = [...host.presetSelect.options].find(option => option.textContent.trim() === 'Preset A');
  originalA.textContent = 'Preset C';
  host.presetSelect.add(new host.window.Option('Preset C', '2'));
  await host.emit('PRESET_RENAMED', { apiId: 'openai', oldName: 'Preset A', newName: 'Preset C' });
  assert.equal(presetView.getPresetBinding(presetA)?.value, 'format-x',
    'An ambiguous rename must preserve the old binding rather than migrate it to a duplicate name.');

  host.presetSelect.add(new host.window.Option('Preset A', '3'));
  host.presetSelect.add(new host.window.Option('Preset A', '4'));
  let reasoningChanges = 0;
  host.reasoningSelect.addEventListener('change', () => reasoningChanges++);
  host.presetSelect.value = '3';
  host.presetSelect.dispatchEvent(new host.window.Event('change', { bubbles: true }));
  await host.eventQueue;
  assert.equal(host.reasoningSelect.value, 'format-y',
    'A stored binding for a duplicate preset name must not be applied.');
  assert.equal(reasoningChanges, 0);

  deactivate();
  presetController.abort();
  host.service.destroy();
  host.dom.window.close();
});

test('preset rename migrates and native deletion preserves the matching binding', async () => {
  const host = makeHost();
  const controller = new host.window.AbortController();
  const view = host.service.createModuleView({ id: 'preset.companion', signal: controller.signal });
  const deactivate = view.activatePresetBindings();
  const presets = await view.list('preset', { mount: true });
  const formats = await view.list('reasoning', { mount: true });
  const presetA = presets.find(item => item.identity === 'Preset A');
  const formatX = formats.find(item => item.value === 'format-x');
  await view.setPresetBinding(presetA, formatX);

  const option = host.document.querySelector('#settings_preset_openai option[value="0"]');
  option.textContent = 'Preset A Renamed';
  host.setPresetName('Preset A Renamed');
  await host.emit('PRESET_RENAMED', { apiId: 'openai', oldName: 'Preset A', newName: 'Preset A Renamed' });
  const renamed = (await view.list('preset', { mount: true })).find(item => item.identity === 'Preset A Renamed');
  assert.deepEqual(view.getPresetBinding(renamed), { selectId: 'reasoning_select', value: 'format-x' });

  await host.emit('PRESET_DELETED', { apiId: 'openai', name: 'Preset A Renamed' });
  assert.deepEqual(view.getPresetBinding(renamed), { selectId: 'reasoning_select', value: 'format-x' });
  deactivate();
  controller.abort();
  host.service.destroy();
  host.dom.window.close();
});


test('preset entry schemes are shared, preset-scoped, and migrate bindings on rename', async () => {
  const host = makeHost();
  const presetController = new host.window.AbortController();
  const sessionController = new host.window.AbortController();
  const presetView = host.service.createModuleView({ id: 'preset.companion', signal: presetController.signal });
  const sessionView = host.service.createModuleView({ id: 'session.companion', signal: sessionController.signal });
  const deactivate = presetView.activatePresetBindings();
  const presets = await presetView.list('preset', { mount: true });
  const presetA = presets.find(item => item.identity === 'Preset A');
  const presetB = presets.find(item => item.identity === 'Preset B');
  assert.ok(presetA && presetB);

  const saved = await presetView.savePromptEntryScheme({
    preset: presetA,
    name: '日常聊天',
    states: { entryA: true, entryB: false, lockedEntry: true },
  });
  assert.equal(saved.changed, true);
  assert.equal(saved.scheme.presetName, 'Preset A');
  assert.deepEqual(saved.scheme.states, { entryA: true, entryB: false, lockedEntry: true });
  assert.deepEqual(sessionView.getPromptEntrySchemes(presetA), [saved.scheme],
    'Session Companion must read the same scheme library without duplicating scheme data.');
  assert.equal(sessionView.getPromptEntryScheme(saved.scheme.id).name, '日常聊天');

  await assert.rejects(
    presetView.setPresetPromptEntryScheme(presetB, saved.scheme.id),
    /另一个预设/,
    'A scheme must never be bound to a different preset.'
  );
  await presetView.setPresetPromptEntryScheme(presetA, saved.scheme.id);
  assert.equal(presetView.getPresetPromptEntryScheme(presetA).id, saved.scheme.id);
  let appliedId = '';
  const unregisterApplier = sessionView.registerPromptEntrySchemeApplier(async id => {
    appliedId = id;
    return { applied: true };
  });
  assert.deepEqual(await presetView.applyPromptEntryScheme(saved.scheme.id), { applied: true });
  assert.equal(appliedId, saved.scheme.id,
    'Preset Companion must delegate immediate application to Session Companion.');
  unregisterApplier();

  sessionView.recordPromptEntryApplication('Preset A', saved.scheme);
  assert.deepEqual(presetView.getLastPromptEntryScheme('Preset A'), { id: saved.scheme.id, name: saved.scheme.name });
  const roleStore = {
    schema: 1, plans: [{ id: 'plan-a', name: '角色方案', roles: ['role.png'], fields: {
      preset: { selectId: PRESET, identity: 'Preset A', label: 'Preset A', value: '0' },
      promptEntries: { byRole: { 'role.png': { mode: 'shared', presetName: 'Preset A', schemeId: saved.scheme.id } } },
    } }],
    promptBaselines: { 'Preset A': { entryA: false } },
    promptActive: { 'role.png': { presetName: 'Preset A', planId: 'plan-a' } },
  };
  host.window.localStorage.setItem('tle.companion.v1', JSON.stringify(roleStore));
  const renamedOption = host.document.querySelector('#settings_preset_openai option[value="0"]');
  renamedOption.textContent = 'Preset A Renamed';
  host.setPresetName('Preset A Renamed');
  await host.emit('PRESET_RENAMED', {
    apiId: 'openai', oldName: 'Preset A', newName: 'Preset A Renamed',
  });
  const renamedPreset = (await presetView.list('preset', { mount: true }))
    .find(item => item.identity === 'Preset A Renamed');
  const migrated = presetView.getPresetPromptEntryScheme(renamedPreset);
  assert.equal(migrated.id, saved.scheme.id);
  assert.equal(migrated.presetName, 'Preset A Renamed');
  assert.equal(presetView.getLastPromptEntryScheme('Preset A'), null);
  assert.equal(presetView.getLastPromptEntryScheme('Preset A Renamed').id, saved.scheme.id);
  const migratedRole = JSON.parse(host.window.localStorage.getItem('tle.companion.v1'));
  assert.equal(migratedRole.plans[0].fields.preset.identity, 'Preset A Renamed');
  assert.equal(migratedRole.plans[0].fields.promptEntries.byRole['role.png'].presetName, 'Preset A Renamed');
  assert.equal(migratedRole.plans[0].fields.promptEntries.byRole['role.png'].schemeId, saved.scheme.id);
  assert.deepEqual(migratedRole.promptBaselines, { 'Preset A Renamed': { entryA: false } });
  assert.equal(migratedRole.promptActive['role.png'].presetName, 'Preset A Renamed');
  // Delete and import the same name: no loss or auto application.
  renamedOption.remove();
  await host.emit('PRESET_DELETED', { apiId: 'openai', name: 'Preset A Renamed' });
  assert.equal(presetView.getPromptEntrySchemes('Preset A Renamed').length, 1);
  host.presetSelect.append(renamedOption);
  assert.equal(presetView.getPresetPromptEntryScheme(renamedPreset).id, saved.scheme.id);

  await presetView.renamePromptEntryScheme(saved.scheme.id, '沉浸式角色扮演');
  assert.equal(sessionView.getPromptEntryScheme(saved.scheme.id).name, '沉浸式角色扮演');
  assert.equal(presetView.getLastPromptEntryScheme('Preset A Renamed').name, '沉浸式角色扮演');
  await presetView.deletePromptEntryScheme(saved.scheme.id);
  assert.equal(sessionView.getPromptEntryScheme(saved.scheme.id), null);
  assert.equal(presetView.getLastPromptEntryScheme('Preset A Renamed'), null);
  assert.equal(presetView.getPresetPromptEntryScheme(renamedPreset), null,
    'Deleting a scheme must also clear any preset default binding that referenced it.');

  deactivate();
  presetController.abort();
  sessionController.abort();
  host.service.destroy();
  host.dom.window.close();
});

test('rename conflicts and storage failures do not partially migrate preset and role records', async () => {
  const host = makeHost();
  const controller = new host.window.AbortController();
  const view = host.service.createModuleView({ id: 'preset.companion', signal: controller.signal });
  const role = host.service.createModuleView({ id: 'session.companion', signal: controller.signal });
  view.activatePresetBindings();
  const presets = await view.list('preset', { mount: true });
  const formats = await view.list('reasoning', { mount: true });
  const a = presets.find(item => item.identity === 'Preset A');
  const b = presets.find(item => item.identity === 'Preset B');
  const saved = await view.savePromptEntryScheme({ preset: a, name: 'A scheme', states: { e: true } });
  await view.setPresetPromptEntryScheme(a, saved.scheme.id);
  await view.setPresetBinding(a, formats[0]);
  await view.savePromptEntryScheme({ preset: b, name: 'B scheme', states: { e: false } });
  role.recordPromptEntryApplication('Preset A', saved.scheme);
  const storage = host.window.localStorage;
  storage.setItem('tle.companion.v1', JSON.stringify({ schema: 1, plans: [], promptBaselines: { 'Preset A': { e: false } } }));
  const keys = ['tle.presetPromptEntrySchemes.v1','tle.presetReasoningBindings.v1','tle.presetPromptEntryLastApplied.v1','tle.companion.v1'];
  const snapshot = keys.map(key => storage.getItem(key));
  // Target name has independent archived records; even a unique native name cannot merge them.
  host.presetSelect.options[1].remove();
  host.presetSelect.options[0].textContent = 'Preset B';
  host.setPresetName('Preset B');
  await host.emit('PRESET_RENAMED', { apiId: 'openai', oldName: 'Preset A', newName: 'Preset B' });
  assert.deepEqual(keys.map(key => storage.getItem(key)), snapshot);
  // Fail the last write; all earlier successful writes must be rolled back.
  host.presetSelect.options[0].textContent = 'Preset A 2026-12-16';
  host.setPresetName('Preset A 2026-12-16');
  const original = host.window.Storage.prototype.setItem;
  host.window.Storage.prototype.setItem = function(key, value) {
    if (key === 'tle.companion.v1') throw new Error('simulated failed role-store rename');
    return original.call(this,key,value);
  };
  try { await host.emit('PRESET_RENAMED', { apiId: 'openai', oldName: 'Preset A', newName: 'Preset A 2026-12-16' }); }
  finally { host.window.Storage.prototype.setItem = original; }
  assert.deepEqual(keys.map(key => storage.getItem(key)), snapshot);
  assert.equal(view.getLastPromptEntryScheme('Preset A').id, saved.scheme.id);
  assert.equal(view.getLastPromptEntryScheme('Preset A 2026-12-16'), null);
  controller.abort(); host.service.destroy(); host.dom.window.close();
});
