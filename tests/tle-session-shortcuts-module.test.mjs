import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const source = readFileSync(new URL('../modules/src/session-shortcuts.js', import.meta.url), 'utf8');
const createSessionShortcutsModule = (await import('data:text/javascript;charset=utf-8,' + encodeURIComponent(source))).default;
assert.equal(typeof createSessionShortcutsModule, 'function');

function createFixture({ mobile = false, world = 'Lorebook', groupId = null, legacyTarget = null } = {}) {
  const html = [
    '<!doctype html><html><head></head><body>',
    '<div id="tle-control-panel"><section class="tle-section">',
    '<label><input type="checkbox" data-tle-setting="chat-tools-enabled"></label>',
    '<p class="tle-muted">Session Hero setting</p></section></div>',
    '<button id="tle-chat-tools-toggle" type="button" aria-label="打开会话侠"></button>',
    '<div class="drawer-content openDrawer" id="extensions_settings">',
    '<div id="tavern_helper"><div class="inline-drawer">',
    '<div class="inline-drawer-toggle" id="helper-toggle">Tavern Helper</div>',
    '<div class="inline-drawer-content" id="helper-content" style="display:none">',
    '<div class="TH-custom-tailwind"><div id="helper-tabs">',
    '<div id="render-tab"><span>渲染</span></div><div id="script-tab"><span>脚本</span></div>',
    '</div></div>',
    '<div data-container-type="render"><div data-type="folder">Folder</div></div>',
    '<div data-container-type="scripts"><div data-type="script" id="last-script">Script</div></div>',
    '</div></div></div>',
    '<div id="regex_container"><div class="regex_settings"><div class="inline-drawer">',
    '<div class="inline-drawer-toggle" id="regex-toggle">Regex</div>',
    '<div class="inline-drawer-content" id="regex-content" style="display:none">',
    '<button id="open_regex_editor">Open editor</button></div>',
    '</div></div></div></div>',
    '<div id="tle-chat-tools-panel"><button data-chat-tools-close type="button">Close</button></div>',
    '</body></html>',
  ].join('');
  const dom = new JSDOM(html, { url: 'https://tavern.test/' });
  const { window } = dom, { document } = window;
  Object.defineProperty(window, 'innerWidth', { value: mobile ? 390 : 1280, writable: true, configurable: true });
  window.matchMedia = () => ({ matches: window.innerWidth <= 1000, addEventListener() {}, removeEventListener() {} });
  window.Element.prototype.scrollIntoView = function () { this.dataset.scrolled = 'true'; };
  const context = { groupId, characterId: 0, characters: [{ name: 'Test', avatar: 'test.png', data: { extensions: { world } } }] };
  window.SillyTavern = { getContext: () => context };
  const calls = { extension: 0, worldbook: 0, errors: [] };
  const nav = {
    openExtensionsPanel() { calls.extension++; document.querySelector('#extensions_settings')?.classList.add('openDrawer'); return true; },
    openCharacterWorldBook() { calls.worldbook++; return true; },
  };
  document.querySelector('#helper-toggle').addEventListener('click', () => { document.querySelector('#helper-content').style.display = 'block'; });
  document.querySelector('#regex-toggle').addEventListener('click', () => { document.querySelector('#regex-content').style.display = 'block'; });
  if (legacyTarget) window.localStorage.setItem('tle.chatTools.doubleClickTarget.v1', legacyTarget);
  window.toastr = { error: message => calls.errors.push(message) };
  const controller = new window.AbortController();
  const api = createSessionShortcutsModule({
    apiVersion: 2, host: { window, document }, signal: controller.signal,
    services: { get: name => name === 'native-navigation' ? nav : null },
  });
  return { dom, window, document, api, controller, context, calls };
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Default-off: settings are visible, but no buttons or gesture interception are active.
{
  const f = createFixture();
  assert.equal(f.api.getStatus().enabled, false);
  assert.equal(f.api.requiresEllipsisTrigger(), false);
  assert.equal(f.document.querySelector('.tle-session-shortcuts-buttons'), null);
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null);
  assert.equal(f.api.handleEllipsisClick({ detail: 1 }, {}), false);
  const settings = f.document.querySelector('[data-tle-session-shortcuts-settings]');
  assert.ok(settings);
  assert.equal(settings.querySelector('[data-shortcuts-enabled]').checked, false);
  f.api.destroy(); f.window.close();
}

// PC direct mode supports three ordered targets and remains independent from Session Hero.
{
  const f = createFixture();
  f.api.setConfig({ enabled: true, desktop: { mode: 'direct', targets: ['tavern-helper', 'regex', 'character-worldbook'] } });
  const buttons = f.document.querySelectorAll('.tle-session-shortcuts-buttons [data-tle-session-shortcut]');
  assert.deepEqual([...buttons].map(x => x.dataset.target), ['tavern-helper', 'regex', 'character-worldbook']);
  assert.equal(f.api.getStatus().mobile.mode, 'double');
  const ellipsis = f.document.getElementById('tle-chat-tools-toggle');
  ellipsis.hidden = true;
  ellipsis.dataset.tleChatContextAvailable = 'true';
  ellipsis.dataset.tleChatToolsEnabled = 'false';
  await wait(0);
  const bar = f.document.querySelector('.tle-session-shortcuts-buttons');
  assert.equal(bar.hidden, false);
  assert.equal(bar.style.right, '8px');
  buttons[1].click(); await wait(0);
  assert.equal(f.calls.extension, 1);
  assert.equal(f.document.querySelector('#regex-content').style.display, 'block');
  f.api.destroy();
  assert.equal(f.document.querySelector('.tle-session-shortcuts-buttons'), null);
  f.window.close();
}

// The Engine panel controls the feature; selecting a target through the UI activates it.
{
  const f = createFixture();
  const settings = f.document.querySelector('[data-tle-session-shortcuts-settings]');
  const enabled = settings.querySelector('[data-shortcuts-enabled]');
  enabled.checked = true; enabled.dispatchEvent(new f.window.Event('change', { bubbles: true }));
  const target = settings.querySelector('[data-shortcuts-target][data-profile="desktop"][data-shortcuts-target="0"]');
  target.value = 'regex'; target.dispatchEvent(new f.window.Event('change', { bubbles: true }));
  assert.equal(f.api.getStatus().enabled, true);
  assert.equal(f.document.querySelectorAll('.tle-session-shortcuts-buttons [data-tle-session-shortcut]').length, 1);
  f.api.destroy(); f.window.close();
}

// Existing Tavern Helper navigation is preserved.
{
  const f = createFixture();
  const result = await f.api.open('tavern-helper');
  assert.equal(result.visibleScripts, 1);
  assert.equal(f.calls.extension, 1);
  assert.equal(f.document.querySelector('#helper-content').style.display, 'block');
  assert.equal(f.document.querySelector('#last-script').dataset.scrolled, 'true');
  f.api.destroy(); f.window.close();
}

// Native Regex navigation expands the existing drawer; it does not create a duplicate editor.
{
  const f = createFixture();
  const result = await f.api.open('regex');
  assert.equal(result.target, 'regex');
  assert.equal(f.calls.extension, 1);
  assert.equal(f.document.querySelector('#regex-content').style.display, 'block');
  assert.equal(f.document.querySelectorAll('#open_regex_editor').length, 1);
  f.api.destroy(); f.window.close();
}

// Worldbook navigation rejects group chats and unbound characters instead of redirecting elsewhere.
{
  const f = createFixture({ world: 'Lorebook' });
  const result = await f.api.open('character-worldbook');
  assert.equal(result.worldName, 'Lorebook');
  assert.equal(f.calls.worldbook, 1);
  f.api.destroy(); f.window.close();
}
{
  const f = createFixture({ world: '' });
  await assert.rejects(f.api.open('character-worldbook'), /没有绑定世界书/);
  assert.equal(f.calls.worldbook, 0);
  f.api.destroy(); f.window.close();
}
{
  const f = createFixture({ groupId: 'group-1' });
  await assert.rejects(f.api.open('character-worldbook'), /群聊/);
  assert.equal(f.calls.worldbook, 0);
  f.api.destroy(); f.window.close();
}

// iPhone double-click mode uses one target; a single tap still calls the Session Hero callback.
{
  const f = createFixture({ mobile: true });
  f.api.setConfig({ enabled: true, mobile: { mode: 'double', targets: ['regex'] } });
  assert.equal(f.api.requiresEllipsisTrigger(), true);
  let toggles = 0, closes = 0;
  const callbacks = { toggle: () => toggles++, close: () => closes++ };
  assert.equal(f.api.handleEllipsisClick({ detail: 1 }, callbacks), true);
  assert.equal(f.api.handleEllipsisClick({ detail: 1 }, callbacks), true);
  await wait(0);
  assert.equal(toggles, 0); assert.equal(closes, 1); assert.equal(f.calls.extension, 1);
  assert.equal(f.document.querySelector('#regex-content').style.display, 'block');
  f.api.handleEllipsisClick({ detail: 1 }, callbacks); await wait(310);
  assert.equal(toggles, 1);
  f.api.destroy(); f.window.close();
}

// Swipe left/down determines rail direction; outside press and Escape dismiss the rail.
{
  const f = createFixture({ mobile: true });
  f.api.setConfig({ enabled: true, mobile: { mode: 'swipe', targets: ['regex', 'character-worldbook'] } });
  const button = f.document.getElementById('tle-chat-tools-toggle');
  const pointer = (type, x, y) => {
    const event = new f.window.Event(type, { bubbles: true, cancelable: true });
    Object.defineProperties(event, { clientX:{value:x}, clientY:{value:y}, pointerId:{value:1}, pointerType:{value:'touch'}, isPrimary:{value:true} });
    return event;
  };
  button.dispatchEvent(pointer('pointerdown', 100, 100)); f.document.dispatchEvent(pointer('pointerup', 60, 100));
  let rail = f.document.querySelector('.tle-session-shortcuts-rail');
  assert.equal(rail?.dataset.direction, 'left');
  assert.equal(f.api.handleEllipsisClick({ detail: 1 }, {}), true);
  rail.querySelector('[data-target="regex"]').click(); await wait(0);
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null);
  assert.equal(f.calls.extension, 1);

  button.dispatchEvent(pointer('pointerdown', 100, 100)); f.document.dispatchEvent(pointer('pointerup', 100, 140));
  rail = f.document.querySelector('.tle-session-shortcuts-rail');
  assert.equal(rail?.dataset.direction, 'down');
  f.document.body.dispatchEvent(new f.window.Event('pointerdown', { bubbles: true }));
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null);

  button.dispatchEvent(pointer('pointerdown', 100, 100)); f.document.dispatchEvent(pointer('pointerup', 100, 140));
  f.document.dispatchEvent(new f.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(f.document.querySelector('.tle-session-shortcuts-rail'), null);
  f.api.destroy(); f.window.close();
}

// Old preference migrates to the mobile profile but never enables the feature.
{
  const f = createFixture({ mobile: true, legacyTarget: 'tavern-helper' });
  assert.equal(f.api.getStatus().enabled, false);
  assert.equal(f.api.getStatus().mobile.mode, 'double');
  assert.equal(f.api.getStatus().mobile.targets[0], 'tavern-helper');
  f.api.destroy(); f.window.close();
}

console.log('Session Shortcuts 2.0 module tests passed.');
