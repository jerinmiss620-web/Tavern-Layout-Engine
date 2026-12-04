import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createCoreRuntime, createSurfaceCoordinator } from '../../../runtime/core/index.js';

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

test('exclusive workspace hides and blocks navigation, Information Station and quick-switch', () => {
  const dom = new JSDOM('<!doctype html><body><nav id="rail"><button id="nav-action">nav</button></nav><aside id="info"><button id="info-action">info</button></aside><button id="quick">quick</button><main id="organizer"><button>open</button></main></body>', { pretendToBeVisual: true });
  const { document, MouseEvent } = dom.window;
  const coordinator = createSurfaceCoordinator({ document });
  const rail = document.querySelector('#rail');
  const info = document.querySelector('#info');
  const quick = document.querySelector('#quick');
  const organizer = document.querySelector('#organizer');
  const navAction = document.querySelector('#nav-action');
  const infoAction = document.querySelector('#info-action');
  let clicks = 0;
  navAction.addEventListener('click', () => clicks++);
  infoAction.addEventListener('click', () => clicks++);
  quick.addEventListener('click', () => clicks++);
  coordinator.register('navigation', rail);
  coordinator.register('information-station', info);
  coordinator.register('quick-switch', quick);
  coordinator.register('organizer', organizer);
  const lease = coordinator.acquireExclusive('organizer');
  assert.equal(rail.hidden, true);
  assert.equal(info.hidden, true);
  assert.equal(quick.hidden, true);
  assert.equal(info.hasAttribute('inert'), true);
  assert.equal(organizer.hidden, false);
  for (const target of [navAction, infoAction, quick]) {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }
  assert.equal(clicks, 0);
  assert.throws(() => coordinator.acquireExclusive('information-station'), /已有独占工作区/);
  assert.equal(lease.release(), true);
  assert.equal(lease.release(), false);
  assert.equal(rail.hidden, false);
  assert.equal(info.hidden, false);
  assert.equal(quick.hidden, false);
  assert.equal(rail.hasAttribute('inert'), false);
  coordinator.destroy();
  dom.window.close();
});

test('exclusive surface lease restores original accessibility attributes and inline styles', () => {
  const dom = new JSDOM('<!doctype html><body><nav id="rail" aria-hidden="false" style="display:flex!important;pointer-events:auto;visibility:visible"></nav><main id="organizer"></main></body>');
  const { document } = dom.window;
  const coordinator = createSurfaceCoordinator({ document });
  const rail = document.querySelector('#rail');
  coordinator.register('navigation', rail);
  coordinator.register('organizer', document.querySelector('#organizer'));
  const beforeDisplay = rail.style.getPropertyValue('display');
  const beforePriority = rail.style.getPropertyPriority('display');
  const lease = coordinator.acquireExclusive('organizer');
  assert.equal(rail.hidden, true);
  lease.release();
  assert.equal(rail.style.getPropertyValue('display'), beforeDisplay);
  assert.equal(rail.style.getPropertyPriority('display'), beforePriority);
  assert.equal(rail.style.getPropertyValue('pointer-events'), 'auto');
  assert.equal(rail.getAttribute('aria-hidden'), 'false');
  assert.equal(rail.hasAttribute('hidden'), false);
  assert.equal(rail.hasAttribute('inert'), false);
  coordinator.destroy();
  dom.window.close();
});

test('surfaces registered while an exclusive workspace is open are immediately suspended', () => {
  const dom = new JSDOM('<!doctype html><body><main id="organizer"></main><aside id="late"></aside></body>');
  const { document } = dom.window;
  const coordinator = createSurfaceCoordinator({ document });
  coordinator.register('organizer', document.querySelector('#organizer'));
  const lease = coordinator.acquireExclusive('organizer');
  const late = document.querySelector('#late');
  coordinator.register('late-information-station', late);
  assert.equal(late.hidden, true);
  lease.release();
  assert.equal(late.hidden, false);
  coordinator.destroy();
  dom.window.close();
});
