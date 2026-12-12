import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createUINavigationRegistry,
  createUIInfoRegistry,
} from '../../../runtime/core/ui-registries.js';

function makeRouter() {
  const calls = [];
  return {
    calls,
    dispatch(routeId, payload) {
      calls.push({ routeId, payload });
      return routeId + ':opened';
    },
  };
}

test('navigation registry sorts independent contributions, dispatches routes and removes only its own registration', () => {
  const router = makeRouter();
  const navigation = createUINavigationRegistry(router);
  const changes = [];
  const unsubscribe = navigation.subscribe(change => changes.push(change));
  const unregisterOrganizer = navigation.register({
    id: 'organizer', label: '整理侠', icon: 'fa-solid fa-layer-group', routeId: 'organizer', order: 100,
  });
  const unregisterSession = navigation.register({
    id: 'session', label: '会话', icon: 'fa-regular fa-message', routeId: 'session', order: 10,
    placement: 'after-info',
  });
  assert.deepEqual(navigation.list().map(item => item.id), ['session', 'organizer']);
  assert.deepEqual(navigation.list().map(item => item.placement), ['after-info', 'before-info']);
  assert.throws(() => navigation.register({
    id: 'invalid-placement', label: '无效位置', icon: 'fa-solid fa-x', placement: 'middle',
  }), /placement 无效/);
  assert.equal(navigation.activate('organizer', { source: 'rail' }), 'organizer:opened');
  assert.deepEqual(router.calls[0], { routeId: 'organizer', payload: { source: 'rail' } });
  assert.equal(navigation.getMode(), 'icons');
  assert.equal(navigation.setMode('info'), 'info');
  assert.equal(changes.at(-1).type, 'mode');
  assert.throws(() => navigation.setMode('unknown'), /无效导航模式/);
  assert.equal(unregisterOrganizer(), true);
  assert.equal(unregisterOrganizer(), false);
  assert.deepEqual(navigation.list().map(item => item.id), ['session']);
  unregisterSession();
  unsubscribe();
  navigation.destroy();
  assert.throws(() => navigation.list(), /已销毁/);
});

test('information registry snapshots bounded values, isolates provider errors and dispatches only registered routes', () => {
  const router = makeRouter();
  const info = createUIInfoRegistry(router);
  const unregisterPreset = info.register({
    id: 'preset', label: '当前预设', order: 10,
    read: () => '  Dreamy Sweets  ',
    routeId: 'preset-manager',
  });
  const unregisterBroken = info.register({
    id: 'broken', label: '暂不可读', order: 20,
    read: () => { throw new Error('provider failed'); },
  });
  const unregisterLong = info.register({
    id: 'long', label: '长文本', order: 30,
    read: () => 'x'.repeat(300),
  });
  const snapshot = info.snapshot();
  assert.equal(snapshot[0].value, 'Dreamy Sweets');
  assert.equal(snapshot[0].error, false);
  assert.equal(snapshot[1].value, '');
  assert.equal(snapshot[1].error, true);
  assert.equal(snapshot[2].value.length, 240);
  assert.equal(info.activate('preset'), 'preset-manager:opened');
  assert.deepEqual(router.calls[0], { routeId: 'preset-manager', payload: undefined });
  assert.equal(info.activate('broken'), false);
  assert.throws(() => info.activate('missing'), /不存在/);
  unregisterPreset();
  unregisterBroken();
  unregisterLong();
  assert.deepEqual(info.list(), []);
  info.destroy();
});

test('information snapshots can skip hidden providers without invoking their readers', () => {
  const info = createUIInfoRegistry(makeRouter());
  let hiddenReads = 0;
  let visibleReads = 0;
  const unregisterHidden = info.register({
    id: 'hidden', label: '隐藏项', order: 10,
    read() { hiddenReads++; return 'must not be read'; },
  });
  const unregisterVisible = info.register({
    id: 'visible', label: '显示项', order: 20,
    read() { visibleReads++; return 'Visible'; },
  });

  const snapshot = info.snapshot({ ids: ['visible'] });
  assert.deepEqual(snapshot.map(item => item.id), ['visible']);
  assert.equal(snapshot[0].value, 'Visible');
  assert.equal(hiddenReads, 0, 'excluded providers must not execute their read callbacks');
  assert.equal(visibleReads, 1);

  unregisterHidden();
  unregisterVisible();
  info.destroy();
});
