import test from 'node:test';
import assert from 'node:assert/strict';
import { createThemeScriptCoordinator, inspectThemeScripts, planThemeScriptChanges } from '../../../runtime/features/organizer/theme-script-coordinator.js';

const script = (id, enabled = false) => ({ type: 'script', id, name: id, enabled, content: 'unchanged', data: { value: 1 }, buttons: ['a'] });
function fixture() {
  let theme = 'A', stored = null, writes = 0, fail = false;
  const trees = [script('a'), script('shared'), script('b'), script('user', true),
    { type: 'folder', id: 'folder', name: 'disabled', enabled: false, scripts: [script('blocked')] },
    script('dup'), script('dup'), script('self')];
  const scope = options => assert.deepEqual(options, { type: 'global' });
  const coordinator = createThemeScriptCoordinator({
    readTrees: async options => { scope(options); return structuredClone(trees); },
    updateTrees: async (updater, options) => {
      scope(options); writes++;
      const changed = updater(structuredClone(trees));
      if (fail) throw new Error('host failure');
      trees.splice(0, trees.length, ...changed);
    },
    load: async () => stored, save: async next => { stored = structuredClone(next); },
    getTheme: () => theme, excludedIds: ['self'],
  });
  return { coordinator, trees, setTheme: value => { theme = value; },
    setFailure: value => { fail = value; }, state: () => stored, writes: () => writes,
    script: id => inspectThemeScripts(trees).get(id).node };
}
test('requires explicit authorization; global script identity, folders and duplicates are protected', async () => {
  const f = fixture(), c = f.coordinator;
  await assert.rejects(c.setBinding('A', ['a']), /授权/);
  for (const id of ['self', 'dup', 'missing']) await assert.rejects(c.setBinding('A', [id], { authorized: true }), /不可绑定/);
  await c.setBinding('A', ['a', 'blocked', 'user'], { authorized: true });
  assert.equal(f.writes(), 0);
  await assert.rejects(c.setEnabled(true), /授权/);
  await c.setEnabled(true, { authorized: true });
  assert.equal(f.script('a').enabled, true);
  assert.equal(f.script('blocked').enabled, false);
  assert.equal(f.trees.find(x => x.id === 'folder').enabled, false);
  assert.deepEqual(f.state().owned, ['a']);
  assert.deepEqual(f.script('a').data, { value: 1 });
  assert.equal(f.script('a').content, 'unchanged');
  assert.deepEqual(f.script('a').buttons, ['a']);
});
test('switches A/B without touching shared or previously enabled scripts; disables and restores only owned scripts', async () => {
  const f = fixture(), c = f.coordinator;
  await c.setBinding('A', ['a', 'shared', 'user'], { authorized: true });
  await c.setBinding('B', ['b', 'shared'], { authorized: true });
  await c.setEnabled(true, { authorized: true });
  f.setTheme('B');
  const result = await c.reconcile();
  assert.deepEqual(result.changes, [{id:'a',from:true,to:false},{id:'b',from:false,to:true}]);
  assert.equal(f.script('shared').enabled, true);
  assert.equal(f.script('user').enabled, true);
  await c.setEnabled(false);
  assert.equal(f.script('shared').enabled, false);
  assert.equal(f.script('b').enabled, false);
  assert.equal(f.script('user').enabled, true);
  assert.deepEqual(f.state().owned, []);
});
test('manual disable is respected while desired; empty theme is deferred; queued switches settle on latest theme', async () => {
  const f = fixture(), c = f.coordinator;
  await c.setBinding('A', ['a', 'user'], { authorized: true });
  await c.setBinding('B', ['b'], { authorized: true });
  await c.setEnabled(true, { authorized: true });
  f.script('a').enabled = false;
  f.script('user').enabled = false;
  await c.reconcile();
  await c.reconcile();
  assert.equal(f.script('a').enabled, false);
  assert.equal(f.script('user').enabled, false);
  assert.deepEqual(new Set(f.state().suppressed), new Set(['a','user']));
  f.setTheme('');
  assert.equal((await c.reconcile()).deferred, true);
  f.setTheme('B'); const first = c.reconcile();
  f.setTheme('A'); const second = c.reconcile();
  await Promise.all([first, second]);
  assert.equal(f.script('b').enabled, false);
  assert.equal(f.script('a').enabled, false);
  f.setTheme('B'); await c.reconcile();
  f.setTheme('A'); await c.reconcile();
  assert.equal(f.script('a').enabled, true);
});
test('failed host update journals uncertainty and never blindly repeats or reclaims the script', async () => {
  const f = fixture(), c = f.coordinator;
  await c.setBinding('A', ['a'], { authorized: true });
  f.setFailure(true);
  await assert.rejects(c.setEnabled(true, { authorized: true }), /host failure/);
  assert.deepEqual(f.state().pending, ['a']);
  assert.equal(f.script('a').enabled, false);
  f.setFailure(false);
  await c.reconcile();
  assert.equal(f.script('a').enabled, false);
  assert.deepEqual(f.state().pending, []);
  assert.deepEqual(f.state().owned, []);
  f.setTheme('B'); await c.reconcile();
  f.setTheme('A'); await c.reconcile();
  assert.equal(f.script('a').enabled, true);
});
test('missing and duplicate script IDs never mutate; removing the binding preserves the resource', async () => {
  const f = fixture(), c = f.coordinator;
  await c.setBinding('A', ['a'], { authorized: true });
  await c.setEnabled(true, { authorized: true });
  await c.removeThemes(['A']);
  assert.equal(f.script('a').enabled, false);
  assert.equal(f.state().bindings.length, 0);
  assert.ok(f.script('a'));
  assert.deepEqual(planThemeScriptChanges({schema:1,enabled:true,bindings:[{theme:'A',scripts:['missing','dup']}]}, f.trees,'A').changes, []);
});
