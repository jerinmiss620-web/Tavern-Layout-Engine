import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createHostWorkspacesModule } from '../../../runtime/features/host-workspaces/index.js';

function createHost(width) {
  const html = '<!doctype html><html><head></head><body>' +
    '<aside id="left-nav-panel"><div class="scrollableInner"><div id="ai_response_configuration">' +
    '<div id="preset-general">General</div>' +
    '<div id="prompt-wrapper"><div id="completion_prompt_manager">Prompt manager</div></div>' +
    '<div id="preset-advanced">Advanced</div></div></div></aside>' +
    '<aside id="right-nav-panel"><div class="scrollableInner">' +
    '<div id="CharListButtonAndHotSwaps"><button id="hotswap">Hot swap</button></div>' +
    '<div id="rm_ch_create_block"><form id="form_create">' +
    '<div id="avatar-and-name-block"><div id="avatar_div">Avatar</div></div>' +
    '<div id="spoiler_free_desc">Notes</div><div id="descriptionWrapper">Description</div>' +
    '<div id="firstMessageWrapper">First message</div><div id="creators_note_desc_hidden">Creator notes</div>' +
    '</form></div></div></aside></body></html>';
  const dom = new JSDOM(html, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  Object.defineProperty(win, 'innerWidth', { value: width, configurable: true });
  win.matchMedia = () => ({
    matches: width > 1000,
    addEventListener() {},
    removeEventListener() {},
  });
  return { dom, win };
}

test('desktop host workspaces restore the 0.3.369 layout without losing native DOM', async () => {
  const { dom, win } = createHost(1440);
  const document = win.document;
  const hotSwap = document.getElementById('CharListButtonAndHotSwaps');
  const originalHotSwapParent = hotSwap.parentElement;
  const controller = new AbortController();
  const errors = [];
  createHostWorkspacesModule({
    signal: controller.signal,
    services: { get: id => id === 'host' ? { hostWindow: win, hostDocument: document } : null },
    reportError: (error, details) => errors.push({ error, details }),
  });
  await new Promise(resolve => win.setTimeout(resolve, 30));

  const presetPanel = document.getElementById('left-nav-panel');
  const style = document.getElementById('tle-v3-host-workspaces-style');
  assert.ok(style.textContent.includes('#left-nav-panel.tle-preset-wide'));
  assert.ok(style.textContent.includes('#right-nav-panel.tle-character-wide'));
  const config = document.getElementById('ai_response_configuration');
  assert.ok(document.getElementById('tle-preset-workspace'));
  assert.equal(presetPanel.classList.contains('tle-preset-wide'), true);
  assert.deepEqual([...document.getElementById('tle-preset-settings').children].map(node => node.id),
    ['preset-general', 'preset-advanced']);
  assert.equal(document.querySelector('#tle-preset-prompts #completion_prompt_manager')?.textContent, 'Prompt manager');

  const characterPanel = document.getElementById('right-nav-panel');
  assert.ok(document.getElementById('tle-character-workspace'));
  assert.equal(characterPanel.classList.contains('tle-character-wide'), true);
  assert.ok(document.querySelector('#tle-character-identity #avatar-and-name-block'));
  assert.ok(document.querySelector('#tle-character-content #descriptionWrapper'));
  assert.ok(document.querySelector('#tle-character-content #firstMessageWrapper'));
  assert.ok(document.querySelector('#tle-character-identity #CharListButtonAndHotSwaps'));
  assert.deepEqual(errors, []);

  controller.abort();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(document.getElementById('tle-preset-workspace'), null);
  assert.equal(document.getElementById('tle-character-workspace'), null);
  assert.equal(presetPanel.classList.contains('tle-preset-wide'), false);
  assert.equal(characterPanel.classList.contains('tle-character-wide'), false);
  assert.deepEqual([...config.children].map(node => node.id),
    ['preset-general', 'prompt-wrapper', 'preset-advanced']);
  assert.deepEqual([...document.getElementById('form_create').children].map(node => node.id), [
    'avatar-and-name-block', 'spoiler_free_desc', 'descriptionWrapper',
    'firstMessageWrapper', 'creators_note_desc_hidden',
  ]);
  assert.equal(hotSwap.parentElement, originalHotSwapParent);
  assert.equal(document.getElementById('hotswap').hasAttribute('form'), false);
  assert.equal(document.getElementById('tle-v3-host-workspaces-style'), null);
  dom.window.close();
});

test('mobile viewport leaves the native layouts untouched', async () => {
  const { dom, win } = createHost(390);
  const document = win.document;
  const controller = new AbortController();
  const module = createHostWorkspacesModule({
    signal: controller.signal,
    services: { get: id => id === 'host' ? { hostWindow: win, hostDocument: document } : null },
  });
  await new Promise(resolve => win.setTimeout(resolve, 30));
  assert.equal(document.getElementById('tle-preset-workspace'), null);
  assert.equal(document.getElementById('tle-character-workspace'), null);
  assert.equal(document.getElementById('left-nav-panel').classList.contains('tle-preset-wide'), false);
  assert.equal(document.getElementById('right-nav-panel').classList.contains('tle-character-wide'), false);
  controller.abort();
  module.dispose();
  dom.window.close();
});
