import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createSessionPageRegistry } from '../../../runtime/core/session-pages.js';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';

test('Core pages are immutable, ordered and duplicate-safe', () => {
  const registry = createSessionPageRegistry();
  registry.core.register({ id: 'tools', label: '楼层侠', order: 10 });
  registry.core.register({ id: 'recent', label: '最近聊天', order: 20 });
  registry.core.register({ id: 'mask', label: '打码侠', order: 40, visible: false });
  const pages = registry.core.list();
  assert.deepEqual(pages.map(page => page.id), ['tools', 'recent', 'mask']);
  assert.equal(Object.isFrozen(pages), true);
  assert.equal(Object.isFrozen(pages[0]), true);
  assert.equal(pages[2].visible, false);
  assert.throws(() => registry.core.register({ id: 'tools', label: '重复页面' }), /已注册/);
  assert.throws(() => registry.core.register({ id: 'invalid id', label: '无效' }), /无效页面 ID/);
  registry.core.destroy();
});

test('module pages are owner-scoped and automatically unregistered on abort', () => {
  const registry = createSessionPageRegistry();
  registry.core.register({ id: 'tools', label: '楼层侠', order: 10 });
  const controller = new AbortController();
  const view = registry.service.createModuleView({ id: 'session.floor', signal: controller.signal });
  const unregister = view.register({
    id: 'session.floor',
    label: '楼层操作',
    order: 20,
    mount() {},
  });
  assert.equal(view.get('session.floor').ownerId, 'session.floor');
  assert.equal(Object.isFrozen(view.list()), true);
  assert.equal(Object.isFrozen(view.list().find(page => page.id === 'session.floor')), true);
  assert.deepEqual(view.list().map(page => page.id), ['tools', 'session.floor']);
  assert.throws(() => view.unregister('tools'), /不能注销其他模块/);
  assert.throws(() => registry.service.createModuleView({ id: 'session.mask', signal: new AbortController().signal })
    .register({ id: 'session.floor', label: '重复', mount() {} }), /已注册/);
  controller.abort();
  assert.equal(registry.core.get('session.floor'), null);
  assert.equal(unregister(), false);
  registry.core.destroy();
});

test('Session Tools tabs use the requested Floor, Recent, Companion, Mask order', () => {
  const registry = createSessionPageRegistry();
  const floorController = new AbortController();
  const companionController = new AbortController();
  const maskController = new AbortController();
  const floor = registry.service.createModuleView({ id: 'session.floor', signal: floorController.signal });
  const companion = registry.service.createModuleView({ id: 'session.companion', signal: companionController.signal });
  const mask = registry.service.createModuleView({ id: 'session.mask', signal: maskController.signal });
  floor.register({ id: 'session.floor', label: '楼层侠', order: 10, mount() {} });
  registry.core.register({ id: 'recent', label: '最近聊天', order: 20 });
  companion.register({ id: 'session.companion', label: '配套侠', order: 30, mount() {} });
  mask.register({ id: 'session.mask', label: '伪装侠', order: 40, mount() {} });
  assert.deepEqual(registry.core.list().map(page => page.label), ['楼层侠', '最近聊天', '配套侠', '伪装侠']);
  floorController.abort();
  companionController.abort();
  maskController.abort();
  registry.core.destroy();
});

test('module subscriptions are revoked with their owning AbortSignal', () => {
  const registry = createSessionPageRegistry();
  const controller = new AbortController();
  const view = registry.service.createModuleView({ id: 'session.floor', signal: controller.signal });
  let notifications = 0;
  view.subscribe(() => notifications++);
  registry.core.register({ id: 'tools', label: '楼层侠', order: 10 });
  assert.equal(notifications, 1);
  controller.abort();
  registry.core.register({ id: 'recent', label: '最近聊天', order: 20 });
  assert.equal(notifications, 1);
  registry.core.destroy();
});

test('Session Page UI mounts module pages, keeps order, falls back and cleans up', () => {
  const dom = new JSDOM(
    '<section id="panel"><nav class="tle-chat-tools-tabs"></nav>' +
    '<section class="tle-chat-tools-page" data-chat-tools-page="tools"></section></section>',
    { pretendToBeVisual: true }
  );
  const registry = createSessionPageRegistry();
  registry.core.register({ id: 'tools', label: '楼层侠', order: 10 });
  registry.core.register({ id: 'recent', label: '最近聊天', order: 20 });
  let active = 'tools';
  let mountCount = 0;
  let cleanupCount = 0;
  let activateCount = 0;
  let deactivateCount = 0;
  let ui;
  ui = registry.core.mountUI(dom.window.document.getElementById('panel'), {
    getActivePage: () => active,
    onFallback: id => {
      active = id;
      ui?.setActive(id);
    },
    onSelect: id => { active = id; },
  });

  const controller = new AbortController();
  const view = registry.service.createModuleView({ id: 'session.floor', signal: controller.signal });
  const unregister = view.register({
    id: 'session.floor',
    label: '楼层操作',
    order: 15,
    onActivate() { activateCount++; },
    onDeactivate() { deactivateCount++; },
    mount(container) {
      mountCount++;
      const node = container.ownerDocument.createElement('p');
      node.textContent = 'mounted';
      container.appendChild(node);
      return () => { cleanupCount++; node.remove(); };
    },
  });

  const nav = dom.window.document.querySelector('.tle-chat-tools-tabs');
  assert.deepEqual([...nav.querySelectorAll('button')].map(button => button.dataset.chatToolsTab),
    ['tools', 'session.floor', 'recent']);
  assert.equal(mountCount, 1);
  assert.equal(dom.window.document.querySelector('[data-chat-tools-page="session.floor"]')?.textContent, 'mounted');

  active = 'session.floor';
  assert.equal(ui.setActive(active), true);
  assert.equal(activateCount, 1, 'onActivate must run exactly once when the module page becomes active');
  nav.querySelector('[data-chat-tools-tab="recent"]').click();
  assert.equal(active, 'recent', 'clicking a page tab must update the controlled active-page state');
  assert.equal(deactivateCount, 1, 'tab navigation must deactivate the previous page exactly once');
  nav.querySelector('[data-chat-tools-tab="session.floor"]').click();
  assert.equal(active, 'session.floor');
  assert.equal(activateCount, 2, 'returning to a page must activate it exactly once');
  view.setVisible('session.floor', false);
  assert.equal(active, 'tools');
  assert.equal(deactivateCount, 2, 'onDeactivate must run exactly once when the active page is hidden');
  assert.equal(nav.querySelector('[data-chat-tools-tab="session.floor"]').hidden, true);
  controller.abort();
  assert.equal(cleanupCount, 1);
  assert.equal(dom.window.document.querySelector('[data-chat-tools-page="session.floor"]'), null);
  assert.equal(unregister(), false);

  ui.destroy();
  registry.core.destroy();
  dom.window.close();
});


test('Core exposes Session Pages as a permission-gated module service and removes owned pages on stop', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, version: '0.3.377',
  });
  let pageView;
  core.register({
    id: 'session.floor',
    version: '1.0.0',
    apiVersion: 3,
    permissions: ['service:session-pages'],
    init(context) {
      pageView = context.services.get('session-pages');
      pageView.register({ id: 'session.floor', label: '楼层侠', order: 10, mount() {} });
    },
  });
  await core.start('session.floor');
  assert.equal(core.sessionPages.get('session.floor').ownerId, 'session.floor');
  assert.equal(core.getStatus('session.floor').status, 'active');
  await core.stop('session.floor');
  assert.equal(core.sessionPages.get('session.floor'), null);
  assert.throws(() => pageView.list(), /生命周期已结束|失效/);
  await core.destroy();
  dom.window.close();
});

test('Core rejects Session Pages access without an explicit service permission', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const core = createTLECoreRuntime({
    hostWindow: dom.window, hostDocument: dom.window.document, version: '0.3.377',
  });
  core.register({
    id: 'untrusted',
    version: '1.0.0',
    apiVersion: 3,
    init(context) { context.services.get('session-pages'); },
  });
  await assert.rejects(core.start('untrusted'), /未声明权限/);
  await core.destroy();
  dom.window.close();
});
