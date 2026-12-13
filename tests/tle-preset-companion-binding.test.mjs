import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeBindings, resourceIdentity, setBinding, renamePresetBinding, roleReasoningMode, resolveReasoning, createTransitionCoordinator } from '../runtime/features/preset-companion/bindings.js';

const p = (value, label = value) => ({ selectId: 'settings_preset_openai', value, label });
const f = (value, options = {}) => ({ selectId: 'reasoning_select', value, label: value, ...options });
const a = p('a', '同名'), b = p('b', '同名'), x = f('x'), y = f('y');
const presets = [a, b], formats = [x, y];
const raw = setBinding(null, a, x, presets, formats);
const state = (preset = a, override = {}) => ({ raw, preset, presets, formats, ...override });
test('one-to-one binding uses native identity, not display name; unlink preserves other data', () => {
  const both = setBinding(raw, b, y, presets, formats);
  assert.equal(resolveReasoning({ ...state(b), raw: both }).target.value, 'y');
  assert.equal(resolveReasoning(state()).target.value, 'x');
  assert.equal(resolveReasoning(state(b)).status, 'unbound');
  assert.equal(resolveReasoning({ ...state(), raw: setBinding(both, a, null, presets, formats) }).status, 'unbound');
  assert.equal(resolveReasoning(state()).status, 'apply');
  assert.throws(() => setBinding(raw, a, y, [a, a], formats));
});
test('legacy role choice stays fixed; missing explicit override never falls back', () => {
  assert.equal(roleReasoningMode({}).mode, 'followPreset');
  assert.equal(roleReasoningMode({ reasoning: y }).mode, 'fixed');
  assert.equal(resolveReasoning({ ...state(), roleFields: { reasoning: y } }).status, 'conflict');
  assert.equal(resolveReasoning({ ...state(), roleFields: { reasoning: y }, comparePreset: false }).target.value, 'y');
  assert.equal(resolveReasoning({ ...state(), roleFields: { reasoning: x } }).target.value, 'x');
  assert.deepEqual(resolveReasoning({ ...state(), roleFields: { reasoning: f('missing') } }), { status: 'unavailable', source: 'role' });
  assert.equal(resolveReasoning(state(a, { formats: [f('x', { disabled: true })] })).status, 'unavailable');
});
test('rename only with explicit native identity and unique destination', () => {
  const c = p('c');
  const renamed = renamePresetBinding(raw, a, c, [b, c]);
  assert.equal(renamed.bindings[resourceIdentity(c, 'settings_preset_openai')], resourceIdentity(x, 'reasoning_select'));
  assert.throws(() => renamePresetBinding(raw, a, c, [a, b, c]));
  assert.throws(() => renamePresetBinding(setBinding(raw, b, y, presets, formats), a, b, [b]));
  assert.deepEqual(Object.keys(normalizeBindings({ schemaVersion: 1, bindings: { bad: 'bad' } }).bindings), []);
});
test('role transaction defers preset binding; explicit choice and manual overrides cancel stale async work', async () => {
  let current = a, writes = [];
  const c = createTransitionCoordinator({ getState: async () => state(current), chooseConflict: async () => 'role', saveRoleReasoning: async () => assert.fail('keeping role must not write'), apply: async (target, opts) => {
    assert.equal(opts.signal.aborted, false); writes.push(target.value);
  } });
  const role = c.beginRoleTransition({ reasoning: y });
  assert.equal((await c.presetLoaded(a, role)).status, 'deferred');
  assert.deepEqual(writes, []);
  assert.equal((await c.finishRoleTransition(role, a)).source, 'role');
  assert.deepEqual(writes, ['y']);
  const follow = c.beginRoleTransition({});
  assert.equal((await c.finishRoleTransition(follow, a)).status, 'ignored');
  const pending = c.presetLoaded(a);
  c.manualOverride();
  assert.equal((await pending).status, 'superseded');
  const stale = c.presetLoaded(a);
  current = b;
  assert.equal((await stale).status, 'superseded');
  current = a;
  assert.equal((await c.presetLoaded(a)).status, 'applied');
  assert.deepEqual(writes, ['y', 'x']);
  c.destroy();
  assert.equal((await c.presetLoaded(a)).status, 'ignored');
});

test('different role and preset values prompt once; preset selection saves only role, equal skips prompt and writes', async () => {
  let prompts = 0, writes = [], saves = [];
  let activeFormats = formats;
  const c = createTransitionCoordinator({
    getState: async () => state(a, { formats: activeFormats }),
    chooseConflict: async ({roleTarget, presetTarget}) => {
      prompts++; assert.equal(roleTarget.value, 'y'); assert.equal(presetTarget.value, 'x'); return 'preset';
    },
    apply: async target => { writes.push(target.value); activeFormats = [f(target.value, {selected: true}), y]; },
    saveRoleReasoning: async (target, opts) => {
      assert.equal(opts.expectedRoleReasoning.value, 'y'); saves.push(target.value);
    },
  });
  const role = c.beginRoleTransition({preset: a, reasoning: y});
  assert.equal((await c.finishRoleTransition(role, a)).source, 'preset');
  assert.deepEqual(writes, ['x']); assert.deepEqual(saves, ['x']); assert.equal(prompts, 1);
  const same = c.beginRoleTransition({preset: a, reasoning: x});
  assert.equal((await c.finishRoleTransition(same, a)).status, 'unchanged');
  assert.equal(prompts, 1); assert.equal(writes.length, 1); assert.equal(saves.length, 1);
  await c.presetLoaded(a);
  assert.equal(prompts, 1); assert.equal(saves.length, 1);
  c.destroy();
});
test('cancelled or superseded conflict never applies or saves', async () => {
  let c, choice = 'cancel';
  c = createTransitionCoordinator({
    getState: async () => state(),
    chooseConflict: async () => { if (choice === 'supersede') c.manualOverride(); return choice === 'supersede' ? 'preset' : choice; },
    apply: async () => assert.fail('cancelled write'),
    saveRoleReasoning: async () => assert.fail('cancelled save'),
  });
  let role = c.beginRoleTransition({preset: a, reasoning: y});
  assert.equal((await c.finishRoleTransition(role, a)).status, 'cancelled');
  choice = 'supersede'; role = c.beginRoleTransition({preset: a, reasoning: y});
  assert.equal((await c.finishRoleTransition(role, a)).status, 'superseded');
  c.destroy();
});

test('role following an explicitly selected already-active preset still applies its binding', async () => {
  let writes = [];
  const c = createTransitionCoordinator({ getState: async () => state(), apply: async target => writes.push(target.value) });
  const role = c.beginRoleTransition({preset: a});
  assert.equal((await c.finishRoleTransition(role, a)).source, 'preset');
  assert.deepEqual(writes, ['x']);
  c.destroy();
});
