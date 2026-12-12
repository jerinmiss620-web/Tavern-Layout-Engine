import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createSurfaceCoordinator } from '../../../runtime/core/index.js';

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


test('exclusive drawer preserves persistent navigation surfaces and suspends only competing overlays', () => {
  const dom = new JSDOM('<!doctype html><body><nav id="rail"><button id="nav-action">nav</button></nav><aside id="info"><button id="info-action">info</button></aside><button id="quick">quick</button><main id="organizer"></main></body>', { pretendToBeVisual: true });
  const { document, MouseEvent } = dom.window;
  const coordinator = createSurfaceCoordinator({ document });
  const rail = document.querySelector('#rail');
  const info = document.querySelector('#info');
  const quick = document.querySelector('#quick');
  const organizer = document.querySelector('#organizer');
  let clicks = 0;
  for (const target of [document.querySelector('#nav-action'), document.querySelector('#info-action'), quick]) {
    target.addEventListener('click', () => clicks++);
  }
  coordinator.register('navigation', rail);
  coordinator.register('information-station', info);
  coordinator.register('quick-switch', quick);
  coordinator.register('organizer', organizer);
  const lease = coordinator.acquireExclusive('organizer', {
    preserve: ['navigation', 'information-station', 'top-bar'],
  });
  assert.equal(rail.hidden, false);
  assert.equal(info.hidden, false);
  assert.equal(quick.hidden, true);
  assert.deepEqual(coordinator.getState().suspended, ['quick-switch']);
  for (const target of [document.querySelector('#nav-action'), document.querySelector('#info-action'), quick]) {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }
  assert.equal(clicks, 2, 'persistent rail and Information Station remain actionable; quick-switch is blocked');
  lease.release();
  assert.equal(quick.hidden, false);
  coordinator.destroy();
  dom.window.close();
});

test('a preserved surface registered during an exclusive drawer remains visible', () => {
  const dom = new JSDOM('<!doctype html><body><main id="organizer"></main><nav id="late-rail"></nav></body>');
  const { document } = dom.window;
  const coordinator = createSurfaceCoordinator({ document });
  const organizer = document.querySelector('#organizer');
  coordinator.register('organizer', organizer);
  const lease = coordinator.acquireExclusive('organizer', { preserve: ['navigation'] });
  const rail = document.querySelector('#late-rail');
  coordinator.register('navigation', rail);
  assert.equal(rail.hidden, false);
  assert.deepEqual(coordinator.getState().suspended, []);
  lease.release();
  coordinator.destroy();
  dom.window.close();
});
