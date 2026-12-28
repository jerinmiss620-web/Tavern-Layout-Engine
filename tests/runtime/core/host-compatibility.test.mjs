import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createHostCompatibilityService } from '../../../runtime/core/host-compatibility.js';

function makeDom() {
  return new JSDOM(
    '<!doctype html><html><head></head><body><div id="sheld"><div id="chat"></div><div id="form_sheld"></div></div><select id="themes"><option value="a">A</option></select></body></html>',
    { url: 'https://tavern.test/', pretendToBeVisual: true }
  );
}

test('Host Compatibility enables panel background solid surface by default while leaving other repairs off', () => {
  const dom = makeDom();
  const { window } = dom;
  window.document.body.style.setProperty('--tle-nav-icon-opacity', '0.33');
  const service = createHostCompatibilityService({ hostWindow: window, hostDocument: window.document });
  assert.equal(service.start(), true);
  let status = service.getStatus();
  assert.equal(status.settings.layerRepair, false);
  assert.equal(status.settings.navigationRepair, false);
  assert.equal(status.settings.structureRepair, false);
  assert.equal(status.settings.panelBackground, true);
  assert.equal(status.settings.panelBackgroundMode, 'smart');
  assert.equal(status.settings.navTextEnabled, false);
  assert.equal(window.document.body.getAttribute('data-tle-compat-panel-bg'), 'true');
  assert.equal(window.document.body.getAttribute('data-tle-compat-panel-bg-mode'), 'smart');
  assert.equal(window.document.body.hasAttribute('data-tle-compat-layer-repair'), false);

  assert.equal(service.setSetting('layerRepair', true), true);
  assert.equal(service.setSetting('navigationRepair', true), true);
  assert.equal(service.setSetting('navIconOpacity', 0.85), true);
  assert.equal(window.document.body.getAttribute('data-tle-compat-layer-repair'), 'true');
  assert.equal(window.document.body.getAttribute('data-tle-compat-nav-repair'), 'true');
  assert.equal(window.document.body.style.getPropertyValue('--tle-nav-icon-opacity'), '0.85');

  assert.equal(service.setSetting('navigationRepair', false), true);
  assert.equal(window.document.body.hasAttribute('data-tle-compat-nav-repair'), false);
  assert.equal(window.document.body.style.getPropertyValue('--tle-nav-icon-opacity'), '0.33',
    'disabling a repair restores the property value that existed before Core took ownership');
  status = service.getStatus();
  assert.equal(status.settings.layerRepair, true, 'the layer repair remains independent');
  assert.equal(status.settings.navIconOpacity, 0.85);
  assert.equal(window.localStorage.getItem('tle.compatibility.layerRepair'), 'true');
  assert.equal(window.localStorage.getItem('tle.compatibility.navigationRepair'), 'false');
  assert.equal(window.localStorage.getItem('tle.navigation.iconOpacity'), '0.85');

  service.destroy();
  dom.window.close();
});

test('chat structure repair is session-only and automatically closes when the host theme changes', () => {
  const dom = makeDom();
  const { window } = dom;
  const service = createHostCompatibilityService({ hostWindow: window, hostDocument: window.document });
  service.start();
  assert.equal(service.setSetting('structureRepair', true), true);
  assert.equal(window.document.body.getAttribute('data-tle-compat-structure-repair'), 'true');
  assert.match(window.document.getElementById('tle-v3-host-compatibility-style').textContent,
    /body\[data-tle-compat-structure-repair="true"\] #sheld#sheld#sheld #chat#chat\s*\{[^}]*flex:1 1 0px !important;/);
  assert.equal(window.localStorage.getItem('tle.compatibility.structureRepair'), null);

  const themeSelect = window.document.getElementById('themes');
  themeSelect.value = 'a';
  themeSelect.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(service.getStatus().settings.structureRepair, false);
  assert.equal(window.document.body.hasAttribute('data-tle-compat-structure-repair'), false);

  service.destroy();
  dom.window.close();
});

test('panel background and nav text colors apply only while enabled and teardown restores previous host values', () => {
  const dom = makeDom();
  const { window } = dom;
  const body = window.document.body;
  body.setAttribute('data-tle-compat-nav-text', 'host-value');
  body.style.setProperty('--tle-compat-panel-bg-custom', 'rgb(1, 2, 3)');
  body.style.setProperty('--tle-nav-text-color', 'pink');
  const service = createHostCompatibilityService({ hostWindow: window, hostDocument: window.document });
  service.start();

  assert.equal(body.hasAttribute('data-tle-compat-nav-text'), false,
    'the service takes ownership of its compatibility attribute while active');
  assert.equal(service.setSetting('panelBackground', true), true);
  assert.equal(service.setSetting('panelBackgroundMode', 'custom'), true);
  assert.equal(service.setSetting('panelBackgroundColor', '#aabbcc'), true);
  assert.equal(service.setSetting('navTextEnabled', true), true);
  assert.equal(service.setSetting('navTextColor', '#123456'), true);
  assert.equal(body.getAttribute('data-tle-compat-panel-bg'), 'true');
  assert.equal(body.getAttribute('data-tle-compat-panel-bg-mode'), 'custom');
  assert.equal(body.getAttribute('data-tle-compat-nav-text'), 'true');
  assert.equal(body.style.getPropertyValue('--tle-compat-panel-bg-custom'), '#aabbcc');
  assert.equal(body.style.getPropertyValue('--tle-nav-text-color'), '#123456');

  service.destroy();
  assert.equal(body.getAttribute('data-tle-compat-nav-text'), 'host-value');
  assert.equal(body.hasAttribute('data-tle-compat-panel-bg'), false);
  assert.equal(body.style.getPropertyValue('--tle-compat-panel-bg-custom'), 'rgb(1, 2, 3)');
  assert.equal(body.style.getPropertyValue('--tle-nav-text-color'), 'pink');
  assert.equal(window.document.getElementById('tle-v3-host-compatibility-style'), null);
  dom.window.close();
});

test('Host Compatibility validates color/mode values and clamps icon opacity to its supported range', () => {
  const dom = makeDom();
  const service = createHostCompatibilityService({ hostWindow: dom.window, hostDocument: dom.window.document });
  assert.equal(service.setSetting('panelBackgroundColor', 'red'), false);
  assert.equal(service.setSetting('navTextColor', '#12'), false);
  assert.equal(service.setSetting('panelBackgroundMode', 'transparent'), false);
  assert.equal(service.setSetting('navIconOpacity', 'not-a-number'), false);
  assert.equal(service.setSetting('navIconOpacity', 1.5), true);
  assert.equal(service.getStatus().settings.navIconOpacity, 1);
  service.destroy();
  dom.window.close();
});

test('Host Compatibility reloads persisted settings including explicit opt-out of panel background and never persists session-only structure repair', () => {
  const dom = makeDom();
  const { window } = dom;
  const first = createHostCompatibilityService({ hostWindow: window, hostDocument: window.document });
  first.start();
  first.setSetting('layerRepair', true);
  first.setSetting('panelBackground', false);
  first.setSetting('structureRepair', true);
  assert.equal(window.document.body.hasAttribute('data-tle-compat-panel-bg'), false);
  assert.equal(window.document.body.hasAttribute('data-tle-compat-panel-bg-mode'), false);
  first.destroy();

  const second = createHostCompatibilityService({ hostWindow: window, hostDocument: window.document });
  const status = second.getStatus();
  assert.equal(status.settings.layerRepair, true);
  assert.equal(status.settings.panelBackground, false);
  assert.equal(status.settings.structureRepair, false);
  second.start();
  assert.equal(window.document.body.getAttribute('data-tle-compat-layer-repair'), 'true');
  assert.equal(window.document.body.hasAttribute('data-tle-compat-panel-bg'), false);
  assert.equal(window.document.body.hasAttribute('data-tle-compat-structure-repair'), false);

  assert.equal(second.setSetting('panelBackground', true), true);
  assert.equal(window.document.body.getAttribute('data-tle-compat-panel-bg'), 'true');
  assert.equal(window.document.body.getAttribute('data-tle-compat-panel-bg-mode'), 'smart');
  second.destroy();
  dom.window.close();
});
