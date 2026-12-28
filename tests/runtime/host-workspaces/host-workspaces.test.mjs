import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createHostWorkspacesModule } from '../../../runtime/features/host-workspaces/index.js';

function cssBraceDepth(css, end) {
  const source = css.slice(0, end).replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  for (const character of source) {
    if (character === '{') depth++;
    else if (character === '}') depth--;
  }
  return depth;
}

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
  assert.ok(style.textContent.startsWith('/* =========================================='),
    'the Host Workspaces package starts at the original host-layout stylesheet section');
  assert.equal(style.textContent.includes('#sheld#sheld#sheld'), false,
    'global Tavern shell rules are owned by Navigation, not Host Workspaces');
  assert.equal(style.textContent.includes('\u0024{ID.'), false,
    'the extracted host-layout stylesheet contains no unresolved legacy ID placeholders');
  const desktopLayoutIndex = style.textContent.indexOf('@media screen and (width > 1000px)');
  assert.ok(desktopLayoutIndex >= 0, 'the original desktop layout media query is present');
  assert.equal(cssBraceDepth(style.textContent, desktopLayoutIndex), 0,
    'desktop layout rules must not be nested inside the mobile max-width media query');
  assert.match(style.textContent, /#tle-preset-workspace\s*\{[\s\S]*?grid-template-columns:\s*minmax\(340px,\s*\.88fr\)\s+minmax\(480px,\s*1\.12fr\)/,
    'the original two-column preset workspace proportions are retained');
  assert.match(style.textContent, /body\.charListGrid #right-nav-panel #rm_print_characters_block\s*\{[\s\S]*?grid-template-columns:\s*repeat\(\s*auto-fill/,
    'the original large-avatar character gallery grid is retained');
  assert.match(style.textContent, /#user_avatar_block\.gridView[\s\S]*?aspect-ratio:\s*var\(--tle-persona-avatar-ratio\)/,
    'the original User Persona gallery avatar ratio is retained');
  assert.match(style.textContent, /#tle-character-workspace\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*0\.9fr\)\s+minmax\(0,\s*1\.1fr\)/,
    'the original character identity/content split proportions are retained');
  assert.match(style.textContent, /#right-nav-panel\.tle-character-wide #rm_ch_create_block #form_create\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) !important/,
    'the native form remains a single shell so the two workspace columns are not nested or duplicated');
  assert.match(style.textContent, /#tle-character-identity #avatar_div_div\s*\{[\s\S]*?aspect-ratio:\s*2\s*\/\s*3 !important/,
    'the desktop character editor retains the portrait avatar ratio');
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

test('host workspaces ignore #chat mutations once desktop panels are applied and on mobile', async () => {
  const { dom, win } = createHost(1440);
  const document = win.document;
  const chat = document.createElement('div');
  chat.id = 'chat';
  document.body.appendChild(chat);
  const controller = new AbortController();
  createHostWorkspacesModule({
    signal: controller.signal,
    services: { get: id => id === 'host' ? { hostWindow: win, hostDocument: document } : null },
  });
  await new Promise(resolve => win.setTimeout(resolve, 30));

  let leftLookups = 0;
  const originalQuery = document.querySelector.bind(document);
  document.querySelector = selector => {
    if (selector === '#left-nav-panel' || selector === '#right-nav-panel') leftLookups++;
    return originalQuery(selector);
  };
  const msg = document.createElement('div');
  msg.className = 'mes';
  chat.appendChild(msg);
  await new Promise(resolve => win.setTimeout(resolve, 30));
  assert.equal(leftLookups, 0, 'applied desktop workspaces must not rescan on #chat mutations');
  const edit = document.getElementById('rm_ch_create_block');
  const form = document.getElementById('form_create');
  const child = document.getElementById('descriptionWrapper');
  let layoutReads = 0;
  const computed = win.getComputedStyle.bind(win);
  win.getComputedStyle = node => {
    if (node === edit || node === form) layoutReads++;
    return computed(node);
  };
  for (let n = 0; n < 10; n++) {
    child.className = 'state-' + n;
    await Promise.resolve();
  }
  await new Promise(resolve => win.setTimeout(resolve, 30));
  assert.equal(layoutReads, 0, 'nested editor mutations need no character-mode style reads');
  form.hidden = true;
  await Promise.resolve();
  assert.equal(layoutReads, 0, 'form visibility change must never synchronously read layout');
  await new Promise(resolve => win.setTimeout(resolve, 30));
  assert.equal(document.getElementById('right-nav-panel').dataset.tleCharacterSelected, 'false');
  controller.abort();
  dom.window.close();
});
