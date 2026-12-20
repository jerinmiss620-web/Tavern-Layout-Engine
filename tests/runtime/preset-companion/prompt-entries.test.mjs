import test from 'node:test';
import assert from 'node:assert/strict';
import { createPromptEntryReader, inheritancePreview } from '../../../runtime/features/preset-companion/prompt-entries.js';

function manager(enabled = false) {
  return {
    configuration: { promptOrder: { dummyId: 0 }, toggleDisabled: ['disabled'] },
    serviceSettings: {
      prompts: ['a', 'new', 'disabled', 'unordered'].map(identifier => ({ identifier }))
        .concat({ identifier: 'marker', marker: true }),
      prompt_order: [{ character_id: '0', order: [
        { identifier: 'a', enabled }, { identifier: 'new', enabled: true },
        { identifier: 'marker' }, { identifier: 'disabled' }, { identifier: 'deleted' },
      ] }],
    },
  };
}

function reader(module, options = {}) {
  return createPromptEntryReader({
    loadModule: async () => module, selectedName: () => ' A ', assertActive() {}, ...options,
  });
}

test('inheritance separates absent, locked and added entries without mutating either preset', async () => {
  const host = manager();
  const before = structuredClone(host);
  const target = await reader({ promptManager: host }).read('A');
  const source = { states: Object.freeze({ a: true, marker: true, disabled: true, deleted: true, unordered: true }) };
  assert.deepEqual(inheritancePreview(target, source), {
    states: { a: true, new: true }, matched: 1, missing: 2, locked: 2, added: 1,
  });
  assert.equal(target.states.a, false);
  assert.deepEqual(host, before);
});

test('character snapshots read the active order once and respect native toggle restrictions', async () => {
  const host = manager();
  host.configuration.promptOrder.strategy = 'character';
  host.activeCharacter = { id: 9 };
  let calls = 0;
  host.getPromptOrderForCharacter = character => {
    assert.equal(character, host.activeCharacter);
    calls++;
    return [{ identifier: 'a', enabled: true }, { identifier: 'new' }];
  };
  host.isPromptToggleAllowed = prompt => {
    if (prompt.identifier === 'new') throw Error('unavailable');
    return true;
  };
  const target = await reader({ promptManager: host }).read('A');
  assert.deepEqual({ ...target.states }, { a: true });
  assert.deepEqual([...target.lockedIds], ['new']);
  assert.equal(calls, 1);
});

test('retry a failed import, reuse the module and read its replacement manager after native apply', async () => {
  let attempts = 0;
  const module = { promptManager: manager() };
  const entries = reader(module, { loadModule: async () => {
    if (++attempts === 1) throw Error('offline');
    return module;
  } });
  await assert.rejects(entries.check('A'), /offline/);
  await entries.check('A');
  module.getPresetApplicationPromise = async () => { module.promptManager = manager(true); };
  assert.equal((await entries.read('A')).states.a, true);
  assert.equal(attempts, 2);
});

test('a switch or deactivation during native apply prevents a stale capture', async () => {
  let name = 'A', active = true;
  const module = { promptManager: manager(), async getPresetApplicationPromise() { name = 'B'; } };
  const entries = reader(module, {
    selectedName: () => name, assertActive() { if (!active) throw Error('inactive'); },
  });
  await assert.rejects(entries.read('A'), /预设发生变化/);
  module.getPresetApplicationPromise = async () => { active = false; };
  await assert.rejects(entries.read('B'), /inactive/);
});

test('an unavailable manager or a preset with no writable entries cannot produce an empty scheme', async () => {
  const module = {};
  const entries = reader(module);
  await assert.rejects(entries.check('A'), /尚未就绪/);
  module.promptManager = { ...manager(), isPromptToggleAllowed: () => false };
  await assert.rejects(entries.read('A'), /没有可记录/);
});
