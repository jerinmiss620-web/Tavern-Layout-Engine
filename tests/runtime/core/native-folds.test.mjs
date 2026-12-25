import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createNativeFoldService } from '../../../runtime/core/native-folds.js';

const STORAGE_KEY = 'tle.optionalFolds.v2';

function makeDom(body) {
  return new JSDOM('<!doctype html><html><head></head><body>' + body + '</body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
  });
}

test('Native Fold preserves the legacy preference key and applies independent user-section folds', () => {
  const dom = makeDom(
    '<div id="UI-Theme-Block"><h4>Appearance</h4><div name="themeToggles"><label><input type="checkbox"></label></div></div>' +
    '<div><h4>Character</h4><div name="CharacterHandlingToggles"></div></div>'
  );
  const { window } = dom;
  const service = createNativeFoldService({ hostWindow: window, hostDocument: window.document });

  const initial = service.getStatus();
  assert.equal(initial.enabled, false);
  assert.deepEqual({ ...initial.options }, {
    'user-theme-toggles': false,
    'user-character': false,
    'user-misc': false,
    'user-chat': false,
    'preset-model-settings': false,
  });

  assert.equal(service.start(), true);
  assert.equal(service.setOption('user-theme-toggles', true), true);
  assert.equal(window.document.querySelector('[data-tle-fold-wrapper="user-theme-toggles"]'), null,
    'an area preference does not apply while the master is off');
  assert.equal(service.setEnabled(true), true);

  const wrapper = window.document.querySelector('[data-tle-fold-wrapper="user-theme-toggles"]');
  const target = window.document.querySelector('[name="themeToggles"]');
  assert.ok(wrapper);
  assert.equal(wrapper.querySelector('.inline-drawer-toggle b').textContent, 'Appearance');
  assert.equal(wrapper.querySelector('.inline-drawer-content').contains(target), true);
  assert.equal(window.document.querySelector('#UI-Theme-Block > h4'), null,
    'the original heading is moved into the native fold title');

  assert.equal(service.setOption('user-character', true), true);
  assert.ok(window.document.querySelector('[data-tle-fold-wrapper="user-character"]'));
  assert.equal(service.setOption('user-theme-toggles', false), true);
  assert.equal(window.document.querySelector('[data-tle-fold-wrapper="user-theme-toggles"]'), null);
  assert.equal(target.parentElement.id, 'UI-Theme-Block');
  assert.equal(target.previousElementSibling.tagName, 'H4');
  assert.equal(target.previousElementSibling.textContent, 'Appearance');

  const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
  assert.equal(saved.enabled, true);
  assert.equal(saved.options['user-theme-toggles'], false);
  assert.equal(saved.options['user-character'], true);

  service.destroy();
  assert.equal(window.document.querySelector('[data-tle-fold-wrapper]'), null);
  assert.equal(window.document.getElementById('tle-v3-native-folds-style'), null);
  dom.window.close();
});

test('Preset Fold hides only allowlisted model/request option blocks and supports keyboard and click expansion', async () => {
  const dom = makeDom(
    '<div id="left-nav-panel"><div id="openai_settings">' +
      '<div class="range-block" id="prefill-block"><input id="continue_prefill"></div>' +
      '<div class="tt-gp-block" id="reasoning-block"><input id="openai_reasoning_effort"></div>' +
      '<div class="range-block" id="postfix-block"><input id="continue_postfix"></div>' +
    '</div></div>'
  );
  const { window } = dom;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
    enabled: true,
    options: { 'preset-model-settings': true },
  }));
  const service = createNativeFoldService({ hostWindow: window, hostDocument: window.document });
  service.start();

  const root = window.document.getElementById('openai_settings');
  const header = root.querySelector('[data-tle-preset-fold-header]');
  const prefill = window.document.getElementById('prefill-block');
  const reasoning = window.document.getElementById('reasoning-block');
  const postfix = window.document.getElementById('postfix-block');
  assert.ok(header);
  assert.equal(header.nextElementSibling, prefill);
  assert.equal(prefill.hasAttribute('data-tle-preset-folded'), true);
  assert.equal(reasoning.hasAttribute('data-tle-preset-folded'), true);
  assert.equal(postfix.hasAttribute('data-tle-preset-folded'), false,
    'Continue Postfix is excluded from the model/request fold');

  header.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(header.getAttribute('aria-expanded'), 'true');
  assert.equal(prefill.hasAttribute('data-tle-preset-folded'), false);
  assert.equal(reasoning.hasAttribute('data-tle-preset-folded'), false);

  header.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.equal(header.getAttribute('aria-expanded'), 'false');
  assert.equal(prefill.hasAttribute('data-tle-preset-folded'), true);

  const verbosity = window.document.createElement('div');
  verbosity.className = 'range-block';
  verbosity.id = 'verbosity-block';
  const control = window.document.createElement('input');
  control.id = 'openai_verbosity';
  verbosity.appendChild(control);
  root.appendChild(verbosity);
  await new Promise(resolve => window.setTimeout(resolve, 40));
  assert.equal(verbosity.hasAttribute('data-tle-preset-folded'), true,
    'the bounded preset observer applies the fold to lazily mounted request controls');

  service.destroy();
  assert.equal(root.querySelector('[data-tle-preset-fold-header]'), null);
  for (const block of [prefill, reasoning, postfix, verbosity]) {
    assert.equal(block.hasAttribute('data-tle-preset-folded'), false);
  }
  dom.window.close();
});

test('Native Fold teardown restores every wrapped native section and is idempotent', () => {
  const dom = makeDom(
    '<div id="UI-Theme-Block"><h4>Appearance</h4><div name="themeToggles"></div></div>' +
    '<div><h4>Miscellaneous</h4><div name="MiscellaneousToggles"></div></div>' +
    '<div id="left-nav-panel"><div id="openai_settings"><div class="range-block"><input id="continue_prefill"></div></div></div>'
  );
  const { window } = dom;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
    enabled: true,
    options: {
      'user-theme-toggles': true,
      'user-misc': true,
      'preset-model-settings': true,
    },
  }));
  const service = createNativeFoldService({ hostWindow: window, hostDocument: window.document });
  service.start();
  assert.equal(service.getStatus().activeFoldCount, 3);

  assert.equal(service.destroy(), true);
  assert.equal(service.destroy(), false);
  assert.equal(window.document.querySelectorAll('[data-tle-fold-wrapper]').length, 0);
  assert.equal(window.document.querySelector('[data-tle-preset-fold-header]'), null);
  assert.equal(window.document.querySelector('[data-tle-preset-folded]'), null);
  assert.equal(window.document.querySelectorAll('#UI-Theme-Block > h4').length, 1);
  assert.equal(window.document.querySelectorAll('[name="MiscellaneousToggles"] + h4').length, 0);
  assert.equal(window.document.getElementById('tle-v3-native-folds-style'), null);
  dom.window.close();
});

test('Native Fold ignores #chat mutations when observing preset model settings', async () => {
  const dom = makeDom(
    '<div id="chat"></div>' +
    '<div id="left-nav-panel"><div id="openai_settings"><div class="range-block" id="prefill-block"><input id="continue_prefill"></div></div></div>'
  );
  const { window } = dom;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
    enabled: true,
    options: { 'preset-model-settings': true },
  }));
  const service = createNativeFoldService({ hostWindow: window, hostDocument: window.document });
  service.start();
  let chatQueries = 0;
  const chat = window.document.getElementById('chat');
  const msg = window.document.createElement('div');
  msg.className = 'mes';
  const origQuery = msg.querySelector.bind(msg);
  msg.querySelector = selector => {
    if (selector === '#openai_settings') chatQueries++;
    return origQuery(selector);
  };
  chat.appendChild(msg);
  await new Promise(resolve => window.setTimeout(resolve, 40));
  assert.equal(chatQueries, 0, '#chat mutations must not scan message subtrees for preset settings');
  service.destroy();
  dom.window.close();
});

test('Native Fold strips leading inner h4 / standoutHeader inside user-settings blocks and restores on teardown', () => {
  const dom = makeDom(
    '<div id="user-settings-block">' +
      '<div name="CharacterHandlingToggles"><h4 class="standoutHeader">角色处理</h4><label><input type="checkbox"></label></div>' +
      '<div name="MiscellaneousToggles"><div class="standoutHeader"><h4>杂项</h4></div><button type="button">清理</button></div>' +
    '</div>'
  );
  const { window } = dom;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
    enabled: true,
    options: { 'user-character': true, 'user-misc': true },
  }));
  const service = createNativeFoldService({ hostWindow: window, hostDocument: window.document });
  service.start();

  const charWrapper = window.document.querySelector('[data-tle-fold-wrapper="user-character"]');
  const miscWrapper = window.document.querySelector('[data-tle-fold-wrapper="user-misc"]');
  assert.ok(charWrapper && miscWrapper);
  assert.equal(charWrapper.querySelector('.inline-drawer-toggle b').textContent, '角色处理');
  assert.equal(miscWrapper.querySelector('.inline-drawer-toggle b').textContent, '杂项');
  assert.equal(charWrapper.querySelector('.inline-drawer-content h4'), null,
    'inner h4 must not remain inside the folded Character Handling content');
  assert.equal(miscWrapper.querySelector('.inline-drawer-content .standoutHeader'), null,
    'inner standoutHeader wrapper must not remain inside the folded Miscellaneous content');
  assert.ok(charWrapper.querySelector('.inline-drawer-content input[type="checkbox"]'));
  assert.ok(miscWrapper.querySelector('.inline-drawer-content button'));

  service.destroy();
  const charTarget = window.document.querySelector('[name="CharacterHandlingToggles"]');
  const miscTarget = window.document.querySelector('[name="MiscellaneousToggles"]');
  assert.equal(charTarget.firstElementChild.tagName, 'H4');
  assert.equal(charTarget.firstElementChild.textContent, '角色处理');
  assert.equal(miscTarget.firstElementChild.className, 'standoutHeader');
  assert.equal(miscTarget.firstElementChild.querySelector('h4').textContent, '杂项');
  dom.window.close();
});
