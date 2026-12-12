import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createCoreRuntime } from '../../../runtime/core/index.js';

function makeRuntime(options = {}) {
  return createCoreRuntime({ coreVersion: '0.1.0', ...options });
}

test('Core API v3 rejects parent/dependency metadata and has no hidden module graph', async () => {
  const runtime = makeRuntime();
  assert.throws(() => runtime.register({
    id: 'organizer', version: '1.0.0', apiVersion: 3, dependencies: [], init() {},
  }), /禁止功能包依赖/);
  assert.throws(() => runtime.register({
    id: 'organizer', version: '1.0.0', apiVersion: 3, parentId: null, init() {},
  }), /禁止功能包依赖/);
  await runtime.destroy();
});

test('feature packages receive only explicitly granted Core services', async () => {
  const runtime = makeRuntime({ services: { 'ui-surface': { ping() { return 'pong'; } } } });
  let organizerContext;
  runtime.register({
    id: 'organizer', version: '1.0.0', apiVersion: 3, permissions: ['service:ui-surface'],
    init(context) { organizerContext = context; assert.equal(context.services.get('ui-surface').ping(), 'pong'); },
  });
  runtime.register({
    id: 'gallery', version: '1.0.0', apiVersion: 3,
    init(context) { assert.equal(context.modules, undefined); assert.equal(typeof context.services.get, 'function'); },
  });
  await runtime.start('organizer');
  assert.equal(organizerContext.modules, undefined);
  assert.equal(runtime.getAPI, undefined);
  const denied = makeRuntime({ services: { secret: { read() { return 1; } } } });
  denied.register({ id: 'denied', version: '1.0.0', apiVersion: 3, init(context) { context.services.get('secret'); } });
  await assert.rejects(denied.start('denied'), /未声明权限/);
  await denied.destroy();
  await runtime.destroy();
});

test('stopping one package never stops unrelated packages', async () => {
  const runtime = makeRuntime();
  const calls = [];
  runtime.register({ id: 'organizer', version: '1.0.0', apiVersion: 3,
    init() { calls.push('organizer:start'); return () => calls.push('organizer:stop'); } });
  runtime.register({ id: 'gallery', version: '1.0.0', apiVersion: 3,
    init() { calls.push('gallery:start'); return () => calls.push('gallery:stop'); } });
  await runtime.start('organizer');
  await runtime.start('gallery');
  await runtime.stop('organizer');
  assert.deepEqual(calls, ['organizer:start', 'gallery:start', 'organizer:stop']);
  assert.equal(runtime.getStatus('gallery').status, 'active');
  assert.equal(runtime.getStatus('organizer').status, 'registered');
  await runtime.destroy();
});

test('a failed package does not prevent unrelated default packages from starting', async () => {
  const errors = [];
  const runtime = makeRuntime({ onError(error, details) { errors.push([error.message, details.module]); } });
  runtime.register({ id: 'broken', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    init() { throw new Error('broken-only'); } });
  runtime.register({ id: 'independent', version: '1.0.0', apiVersion: 3, enabledByDefault: true, init() {} });
  const result = await runtime.startAll();
  assert.deepEqual(result.map(item => item.status), ['rejected', 'fulfilled']);
  assert.equal(runtime.getStatus('broken').status, 'failed');
  assert.equal(runtime.getStatus('independent').status, 'active');
  assert.equal(errors.length, 1);
  await runtime.destroy();
});

test('disposers run in reverse order and system event subscriptions are removed on stop', async () => {
  const runtime = makeRuntime();
  const calls = [];
  runtime.register({
    id: 'listener', version: '1.0.0', apiVersion: 3, permissions: ['events:subscribe'],
    init(context) {
      context.onDispose(() => calls.push('first'));
      context.onDispose(() => calls.push('second'));
      context.events.on('host:chat-changed', () => calls.push('event'));
    },
  });
  await runtime.start('listener');
  runtime.emit('host:chat-changed', {});
  await runtime.stop('listener');
  runtime.emit('host:chat-changed', {});
  assert.deepEqual(calls, ['event', 'second', 'first']);
  await runtime.destroy();
});

test('Core-owned UI root provides exclusive mount slots and Core-owned route dispatch', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const core = (await import('../../../runtime/core/index.js')).createTLECoreRuntime({
    hostWindow: dom.window,
    hostDocument: dom.window.document,
    version: '0.1.0',
  });
  const moduleEvents = [];
  let router;
  core.register({
    id: 'navigation', version: '1.0.0', apiVersion: 3,
    permissions: ['service:ui-root', 'service:ui-router'],
    init(context) {
      const root = context.services.get('ui-root');
      router = context.services.get('ui-router');
      const rail = root.createElement('nav');
      rail.id = 'new-navigation-rail';
      const unmount = root.mount('navigation', rail);
      const unregisterRoute = router.register('organizer', () => moduleEvents.push('organizer-open'));
      context.onDispose(unregisterRoute);
      context.onDispose(unmount);
    },
  });
  await core.start('navigation');
  assert.ok(dom.window.document.querySelector('#tle-v3-root #new-navigation-rail'));
  assert.equal(core.getStatus('navigation').status, 'active');
  router.dispatch('organizer');
  assert.deepEqual(moduleEvents, ['organizer-open']);
  // The route is reachable through a Core service, not another feature's API.
  assert.equal(core.getAPI, undefined);
  await core.destroy();
  assert.equal(dom.window.document.querySelector('#tle-v3-root'), null);
  assert.equal(core.state.destroyed, true);
  dom.window.close();
});

test('Core v3 instance satisfies the immutable Bootstrap health surface', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const core = (await import('../../../runtime/core/index.js')).createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, version: '0.1.0',
  });
  assert.equal(core.ready instanceof Promise, true);
  await core.ready;
  assert.equal(core.state.destroyed, false);
  assert.equal(core.hostWindow, dom.window);
  assert.equal(core.hostDocument, dom.window.document);
  assert.equal(core.remoteLoaderManaged, true);
  assert.equal(typeof core.destroy, 'function');
  await core.destroy();
  assert.equal(core.state.destroyed, true);
  dom.window.close();
});

test('module settings are namespaced and legacy data remains untouched', async () => {
  const values = new Map([['tle.quickGroups.v2', 'legacy-preserved']]);
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
  const runtime = makeRuntime({ storage });
  let settings;
  runtime.register({
    id: 'organizer', version: '1.0.0', apiVersion: 3, settingsSchemaVersion: 2,
    permissions: ['settings:read', 'settings:write'],
    init(context) { settings = context.settings; },
  });
  await runtime.start('organizer');
  settings.set('groups', { schema: 2 });
  assert.deepEqual(settings.get('groups'), { schema: 2 });
  assert.equal(values.get('tle.quickGroups.v2'), 'legacy-preserved');
  assert.equal(values.get('tle.v3.module.organizer.settings.v2.groups'), JSON.stringify({ schema: 2 }));
  await runtime.destroy();
});



test('Core module performance hooks are scoped to the owning package', async () => {
  const measured = [];
  const sampler = {
    measure(label, callback) {
      measured.push(label);
      return callback();
    },
    wrapObserver(label, callback) {
      measured.push('observer:' + label);
      return function wrappedObserver(...args) { return callback.apply(this, args); };
    },
    wrapCallback(label, callback) {
      measured.push('callback:' + label);
      return function wrappedCallback(...args) { return callback.apply(this, args); };
    },
  };
  const runtime = makeRuntime({ performanceSampler: sampler });
  let performance;
  runtime.register({
    id: 'sampled-module',
    name: 'Sampled Module',
    version: '1.0.0',
    apiVersion: 3,
    permissions: [],
    init(context) {
      performance = context.performance;
      return () => {};
    },
  });
  await runtime.start('sampled-module');
  assert.equal(performance.measure('render', () => 42), 42);
  const observer = performance.wrapObserver('mutations', records => records.length);
  assert.equal(observer([1, 2]), 2);
  const callback = performance.wrapCallback('click', () => 'ok');
  assert.equal(callback(), 'ok');
  await runtime.stop('sampled-module');
  assert.ok(measured.includes('module.sampled-module.render'));
  assert.ok(measured.includes('observer:module.sampled-module.mutations'));
  assert.ok(measured.includes('callback:module.sampled-module.click'));
  assert.ok(measured.includes('core.module.sampled-module.init'));
  assert.ok(measured.includes('core.module.sampled-module.dispose'));
  await runtime.destroy();
});
