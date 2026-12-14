import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeBindings, resourceIdentity, setBinding, renamePresetBinding,
  roleReasoningMode, resolveReasoning, createTransitionCoordinator,
} from '../../../runtime/core/preset-reasoning.js';

const PRESET = 'settings_preset_openai';
const REASONING = 'reasoning_select';
const p = (value, identity = value) => ({ selectId: PRESET, value, identity, label: identity });
const f = (value, options = {}) => ({ selectId: REASONING, value, label: value, ...options });
const a = p('0', 'Preset A');
const aMoved = p('4', 'Preset A');
const b = p('1', 'Preset B');
const x = f('format-x');
const y = f('format-y');
const z = f('format-z');
const presets = [a, b];
const formats = [x, y, z];
const state = (preset = a, currentReasoning = y, raw = setBinding(null, a, x, presets, formats), overrides = {}) => ({
  raw, preset, presets, formats,
  currentReasoning: typeof currentReasoning === 'string'
    ? formats.find(item => item.value === currentReasoning) || null
    : currentReasoning,
  ...overrides,
});

test('preset identity remains stable when the native option index changes', () => {
  assert.equal(resourceIdentity(a, PRESET), resourceIdentity(aMoved, PRESET));
  assert.notEqual(resourceIdentity(a, PRESET), resourceIdentity(b, PRESET));
  assert.equal(a.value, '0');
  assert.equal(aMoved.value, '4');
});

test('one-to-one binding validates native identities and rename migration', () => {
  const both = setBinding(null, a, x, presets, formats);
  const withSecond = setBinding(both, b, y, presets, formats);
  assert.equal(resolveReasoning(state(b, y, withSecond)).target.value, 'format-y');
  assert.equal(resolveReasoning(state(a, y, both)).target.value, 'format-x');
  assert.throws(() => setBinding(both, a, y, [a, a], formats));
  assert.throws(() => setBinding(both, a, f('missing'), presets, formats));
  const movedIndex = renamePresetBinding(both, a, aMoved, [aMoved, b]);
  assert.equal(movedIndex.bindings[resourceIdentity(aMoved, PRESET)], resourceIdentity(x, REASONING));
  assert.equal(Object.keys(movedIndex.bindings).length, 1);
  const renamedPreset = p('4', 'Preset A Renamed');
  const renamed = renamePresetBinding(both, a, renamedPreset, [renamedPreset, b]);
  assert.equal(renamed.bindings[resourceIdentity(renamedPreset, PRESET)], resourceIdentity(x, REASONING));
  assert.equal(Object.hasOwn(renamed.bindings, resourceIdentity(a, PRESET)), false);
  assert.throws(() => renamePresetBinding(withSecond, a, b, [b]));
  assert.deepEqual(Object.keys(normalizeBindings({ schemaVersion: 1, bindings: { bad: 'bad' } }).bindings), []);
});

test('role plan defaults to following preset; explicit legacy role formats remain fixed', () => {
  assert.equal(roleReasoningMode({}).mode, 'followPreset');
  assert.equal(roleReasoningMode({ reasoning: y }).mode, 'fixed');
  assert.equal(resolveReasoning(state(a, y)).status, 'apply');
  assert.equal(resolveReasoning({ raw: null, preset: null, presets: [], formats: [], roleFields: { __tlePresetIntent: false }, comparePreset: false }).status, 'unbound');
  assert.equal(resolveReasoning(state(b, y, setBinding(null, b, y, presets, formats))).target.value, 'format-y');
  assert.equal(resolveReasoning(state(a, y, setBinding(null, a, null, presets, formats), { roleFields: { reasoning: y } })).source, 'role');
});

test('different explicit role and preset formats require one user arbitration', () => {
  assert.equal(resolveReasoning({
    ...state(a, y),
    roleFields: { reasoning: y },
  }).status, 'conflict');
  assert.equal(resolveReasoning({
    ...state(a, y),
    roleFields: { reasoning: x },
  }).target.value, 'format-x');
  assert.equal(resolveReasoning({
    ...state(a, y),
    roleFields: { reasoning: y },
    comparePreset: false,
  }).target.value, 'format-y');
});

test('stale preset binding never overwrites a valid explicit role format', () => {
  const raw = setBinding(null, a, x, presets, formats);
  const result = resolveReasoning({
    ...state(a, y, raw, { formats: [y] }),
    roleFields: { reasoning: y },
  });
  assert.equal(result.status, 'apply');
  assert.equal(result.source, 'role');
  assert.equal(result.warning, 'preset-unavailable');
  assert.equal(resolveReasoning({
    ...state(a, y, raw, { formats: [y] }),
    roleFields: null,
  }).status, 'unavailable');
});

test('manual preset completion applies its binding once and identical follow-up events do no work', async () => {
  let currentPreset = a;
  let currentReasoning = y;
  const writes = [];
  const coordinator = createTransitionCoordinator({
    getState: async () => state(currentPreset, currentReasoning),
    apply: async target => { writes.push(target.value); currentReasoning = target.value; },
  });
  const first = await coordinator.presetLoaded(a);
  assert.equal(first.status, 'applied');
  assert.deepEqual(writes, ['format-x']);
  const duplicate = await coordinator.presetLoaded(a);
  assert.equal(duplicate.status, 'unchanged');
  assert.deepEqual(writes, ['format-x']);
  coordinator.destroy();
});

test('role transaction defers the native preset event and applies the chosen preset format once', async () => {
  let currentPreset = a;
  let currentReasoning = y;
  let prompts = 0;
  const writes = [];
  const saves = [];
  const coordinator = createTransitionCoordinator({
    getState: async () => state(currentPreset, currentReasoning),
    chooseConflict: async ({ roleTarget, presetTarget }) => {
      prompts++;
      assert.equal(roleTarget.value, 'format-y');
      assert.equal(presetTarget.value, 'format-x');
      return 'preset';
    },
    saveRoleReasoning: async target => { saves.push(target.value); return true; },
    apply: async target => { writes.push(target.value); currentReasoning = target.value; },
  });
  const token = coordinator.beginRoleTransition({ preset: a, reasoning: y }, {
    chooseConflict: async ({ roleTarget, presetTarget }) => {
      prompts++;
      assert.equal(roleTarget.value, 'format-y');
      assert.equal(presetTarget.value, 'format-x');
      return 'preset';
    },
    saveRoleReasoning: async target => { saves.push(target.value); return true; },
  });
  assert.equal(coordinator.expectPresetChange(token, a), true);
  assert.equal(coordinator.isAwaitingPresetChange(), true);
  const finishing = coordinator.finishRoleTransition(token, a);
  assert.equal((await coordinator.presetLoaded(a)).status, 'deferred');
  assert.equal(coordinator.isAwaitingPresetChange(), false);
  const result = await finishing;
  assert.equal(result.status, 'applied');
  assert.equal(prompts, 1);
  assert.deepEqual(writes, ['format-x']);
  assert.deepEqual(saves, ['format-x']);
  assert.equal(coordinator.cancelRoleTransition(token), false);
  assert.equal((await coordinator.presetLoaded(a)).status, 'duplicate-suppressed');
  assert.deepEqual(writes, ['format-x']);
  coordinator.destroy();
});

test('choosing the role format does not save the role plan and suppresses duplicate preset completion', async () => {
  let currentReasoning = z;
  const writes = [];
  const saves = [];
  const coordinator = createTransitionCoordinator({
    getState: async () => state(a, currentReasoning),
    apply: async target => { writes.push(target.value); currentReasoning = target.value; },
  });
  const token = coordinator.beginRoleTransition({ preset: a, reasoning: y }, {
    chooseConflict: async () => 'role',
    saveRoleReasoning: async target => { saves.push(target.value); return true; },
  });
  coordinator.expectPresetChange(token, a);
  const finishing = coordinator.finishRoleTransition(token, a);
  await coordinator.presetLoaded(a);
  const result = await finishing;
  assert.equal(result.source, 'role');
  assert.deepEqual(writes, ['format-y']);
  assert.deepEqual(saves, []);
  assert.equal((await coordinator.presetLoaded(a)).status, 'duplicate-suppressed');
  assert.deepEqual(writes, ['format-y']);
  coordinator.destroy();
});

test('equal formats and already-correct current state cause zero prompts, applies, or saves', async () => {
  let prompts = 0, writes = 0, saves = 0;
  const raw = setBinding(null, a, x, presets, formats);
  const coordinator = createTransitionCoordinator({
    getState: async () => state(a, x, raw),
    chooseConflict: async () => { prompts++; return 'preset'; },
    saveRoleReasoning: async () => { saves++; return true; },
    apply: async () => { writes++; },
  });
  const token = coordinator.beginRoleTransition({ preset: a, reasoning: x }, {
    chooseConflict: async () => { prompts++; return 'preset'; },
    saveRoleReasoning: async () => { saves++; return true; },
  });
  const result = await coordinator.finishRoleTransition(token, a);
  assert.equal(result.status, 'unchanged');
  assert.equal(prompts, 0);
  assert.equal(writes, 0);
  assert.equal(saves, 0);
  coordinator.destroy();
});

test('manual preset override supersedes an in-flight role conflict without stale apply or save', async () => {
  let resolveChoice;
  let writes = 0, saves = 0;
  const coordinator = createTransitionCoordinator({
    getState: async () => state(a, y),
    apply: async () => { writes++; },
  });
  const token = coordinator.beginRoleTransition({ preset: a, reasoning: y }, {
    chooseConflict: () => new Promise(resolve => { resolveChoice = resolve; }),
    saveRoleReasoning: async () => { saves++; return true; },
  });
  const finishing = coordinator.finishRoleTransition(token, a);
  for (let i = 0; i < 8 && !resolveChoice; i++) await Promise.resolve();
  assert.equal(typeof resolveChoice, 'function');
  coordinator.manualOverride();
  resolveChoice('preset');
  assert.equal((await finishing).status, 'superseded');
  assert.equal(writes, 0);
  assert.equal(saves, 0);
  coordinator.destroy();
});

test('a different preset event cancels the role transaction and is handled as the new manual choice', async () => {
  let currentPreset = a;
  let currentReasoning = z;
  const writes = [];
  const raw = setBinding(setBinding(null, a, x, presets, formats), b, y, presets, formats);
  const coordinator = createTransitionCoordinator({
    getState: async () => state(currentPreset, currentReasoning, raw),
    apply: async target => { writes.push(target.value); currentReasoning = target.value; },
  });
  const token = coordinator.beginRoleTransition({ preset: a, reasoning: z });
  coordinator.expectPresetChange(token, a);
  currentPreset = b;
  const event = await coordinator.presetLoaded(b);
  assert.equal(event.status, 'applied');
  assert.equal(coordinator.isRoleTransitionCurrent(token), false);
  assert.deepEqual(writes, ['format-y']);
  assert.equal((await coordinator.finishRoleTransition(token, a)).status, 'superseded');
  coordinator.destroy();
});

test('manual reasoning changes made while a conflict dialog is open are never overwritten', async () => {
  let currentReasoning = y;
  const writes = [];
  const coordinator = createTransitionCoordinator({
    getState: async () => state(a, currentReasoning),
    apply: async target => { writes.push(target.value); currentReasoning = target.value; },
  });
  const token = coordinator.beginRoleTransition({ preset: a, reasoning: y }, {
    chooseConflict: async () => { currentReasoning = z; return 'preset'; },
    saveRoleReasoning: async () => { assert.fail('stale dialog must not save'); },
  });
  const result = await coordinator.finishRoleTransition(token, a);
  assert.equal(result.status, 'superseded');
  assert.deepEqual(writes, []);
  coordinator.destroy();
});
