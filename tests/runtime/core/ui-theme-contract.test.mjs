import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');

test('TLE delegates native control skins to the UI theme and limits TLE scrollbars', () => {
  const engine = read('runtime/core/engine-panel.js');
  const quick = read('runtime/core/quick-ui.js');
  const chat = read('runtime/core/chat-tools.js');
  const diagnostics = read('runtime/core/engine-diagnostics.js');
  const info = read('runtime/features/information-station/index.js');
  const navigation = read('runtime/features/navigation/index.js');
  const organizer = read('runtime/features/organizer/resource-styles.js');
  const shortcuts = read('runtime/features/session-shortcuts/index.js');
  const companion = read('runtime/features/session-companion/index.js');
  const floor = read('runtime/features/session-floor/index.js');

  assert.ok(engine.includes('scrollbar-width: thin'));
  assert.ok(engine.includes('width: 5px; height: 5px'));
  assert.ok(engine.includes('white-space: nowrap'));
  assert.ok(engine.includes('const headerCopy = makeNode'));
  assert.ok(engine.includes('tle-author-credit'));
  assert.ok(!quick.includes('appearance: none !important'));
  assert.ok(!quick.includes('tle-quick-option:hover'));
  assert.ok(!quick.includes('tle-quick-close:hover'));
  assert.ok(quick.includes('menu_button menu_button_icon tle-quick-close'));
  assert.ok(!chat.includes('border-radius: 50%'));
  assert.ok(chat.includes('menu_button_icon'));
  assert.ok(!diagnostics.includes('box-shadow:0 3px 14px'));
  assert.ok(diagnostics.includes('menu_button menu_button_icon'));
  assert.ok(!info.includes('width: 13px'));
  assert.ok(!info.includes('font-size: .72em'));
  assert.ok(info.includes('menu_button menu_button_icon tle-info-arrow'));
  assert.ok(!navigation.includes('#tle-global-search-panel button {'));
  assert.ok(!navigation.includes('tle-search-result:hover'));
  assert.ok(!organizer.includes('scrollbar-width: none'));
  assert.ok(!organizer.includes('-ms-overflow-style: none'));
  assert.ok(!organizer.includes('::-webkit-scrollbar'));
  assert.ok(!organizer.includes('button:not(.menu_button)'));
  assert.ok(shortcuts.includes('menu_button menu_button_icon tle-session-shortcut-button'));
  assert.ok(companion.includes('popup tle-companion-worldbook-menu'));
  assert.ok(!companion.includes('background: var(--SmartThemeBlurTintColor'));
  assert.ok(!floor.includes('width:14px; height:14px'));
});
