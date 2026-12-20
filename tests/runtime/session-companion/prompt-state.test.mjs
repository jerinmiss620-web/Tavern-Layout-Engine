import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPrompts, copyPromptStates, extendPromptBaseline, promptContextSignature, resolveRolePromptState,
  restorePromptBaseline, snapshotPrompts, verifyAppliedPrompts,
} from '../../../runtime/features/session-companion/prompt-state.js';

function fixture() {
  const order = ['a', 'b', 'locked', 'new'].map(identifier => ({ identifier, enabled: true }));
  const manager = {
    configuration: { promptOrder: { dummyId: 1 } },
    serviceSettings: {
      prompts: order.map(({ identifier }) => ({ identifier, marker: identifier === 'locked' })),
      prompt_order: [{ character_id: '1', order }],
    },
  };
  return { manager, order };
}

const failure = { code: 'TLE_PROMPT_BASELINE_RESTORE_FAILED' };

test('extending a role baseline preserves known and deleted IDs and isolates prototype-like keys', () => {
  const original = Object.freeze({ a: true, deleted: false });
  const current = { a: false, added: 1, ['__proto__']: true };
  const result = extendPromptBaseline(original, current);
  assert.equal(Object.getPrototypeOf(result), null);
  assert.deepEqual({ ...result }, { a: true, deleted: false, added: true, ['__proto__']: true });
  assert.equal(copyPromptStates(current).a, false);
});

test('custom, shared and preset-default modes own detached states and have distinct missing-scheme rules', () => {
  const scheme = { id: '1', name: 'S', presetName: 'P', states: { a: true } };
  for (const [mode, source] of [['followPreset', 'preset-default'], ['shared', 'shared']]) {
    const resolved = resolveRolePromptState({ mode }, scheme);
    assert.equal(resolved.source, source);
    assert.equal(resolved.schemeId, '1');
    resolved.states.a = false;
    assert.equal(scheme.states.a, true);
  }
  assert.equal(resolveRolePromptState({ mode: 'followPreset' }, null), null);
  assert.throws(() => resolveRolePromptState({ mode: 'shared' }, null), /已不存在/);
  const custom = resolveRolePromptState({ presetName: ' P ', states: { b: false } }, scheme);
  assert.equal(custom.presetName, 'P');
  assert.equal(custom.source, 'custom');
  assert.deepEqual({ ...custom.states }, { b: false });
});

test('named schemes verify only matched writable entries against the latest native order', () => {
  const { manager, order } = fixture();
  const before = promptContextSignature(manager);
  const states = { a: false, b: true, locked: false, gone: false };
  const result = applyPrompts(manager, states);
  assert.deepEqual(result, {
    applied: ['a', 'b'], changed: ['a'], missing: ['gone'], locked: ['locked'], newEntries: ['new'],
  });
  assert.notEqual(promptContextSignature(manager), before);
  assert.deepEqual({ ...snapshotPrompts(manager, 'P').states }, { a: false, b: true, new: true });
  verifyAppliedPrompts(manager, states, result);
  manager.serviceSettings.prompt_order[0].order = order.slice(1);
  assert.throws(() => verifyAppliedPrompts(manager, states, result), /核验失败/);
});

test('restore validates all saved identifiers before writing and allows an unchanged locked entry', () => {
  const { manager, order } = fixture();
  for (const baseline of [{ a: false, gone: true }, { a: false, locked: false }, null]) {
    assert.throws(() => restorePromptBaseline(manager, 'P', baseline), failure);
    assert.equal(order[0].enabled, true);
  }
  const restored = restorePromptBaseline(manager, 'P', {}, { a: false, locked: true });
  assert.deepEqual(restored.result.changed, ['a']);
  assert.deepEqual(order.map(item => item.enabled), [false, true, true, true]);
});

test('ignored and throwing writes stop baseline restoration and roll back earlier changes', () => {
  for (const throws of [false, true]) {
    const { manager, order } = fixture();
    Object.defineProperty(order[1], 'enabled', {
      get() { return true; },
      set() { if (throws) throw Error('read only'); },
    });
    assert.throws(() => restorePromptBaseline(manager, 'P', { a: false, b: false }), failure);
    assert.deepEqual(order.map(item => item.enabled), [true, true, true, true]);
  }
});
