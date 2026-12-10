import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');

test('TLE preserves proprietary control styling and delegates only native controls', () => {
  const engine = read('runtime/core/engine-panel.js');
  const chat = read('runtime/core/chat-tools.js');
  const diagnostics = read('runtime/core/engine-diagnostics.js');
  const quick = read('runtime/core/quick-ui.js');
  const info = read('runtime/features/information-station/index.js');
  const navigation = read('runtime/features/navigation/index.js');
  const workspaceHeader = read('runtime/features/navigation/workspace-header.js');
  const organizer = read('runtime/features/organizer/resource-styles.js');
  const resourceWorkspace = read('runtime/features/organizer/resource-workspace.js');
  const gallery = read('runtime/features/gallery-home/index.js');
  const companion = read('runtime/features/session-companion/index.js');
  const shortcuts = read('runtime/features/session-shortcuts/index.js');

  // The only shared TLE visual additions explicitly requested.
  assert.ok(engine.includes('width: 5px; height: 5px'));
  assert.ok(engine.includes('white-space: nowrap;'));
  const scrollbarRule = engine.match(/\$\{tleSurfaceSelector\} \*::-webkit-scrollbar\s*\{([^}]*)\}/)?.[1] || '';
  assert.match(scrollbarRule, /width:\s*5px/);
  assert.match(scrollbarRule, /height:\s*5px/);
  const menuNoWrapRule = engine.match(/\$\{tleSurfaceSelector\} \.menu_button,\s*\$\{tleSurfaceSelector\}\.menu_button\s*\{([^}]*)\}/)?.[1] || '';
  assert.equal(menuNoWrapRule.trim(), 'white-space: nowrap;');
  assert.doesNotMatch(engine, /flex-wrap:\s*nowrap/);
  assert.ok(engine.includes('${tleSurfaceSelector} .menu_button,'));

  // Proprietary chat controls keep their Stable circular appearance.
  assert.ok(chat.includes('border-radius: 50%'));
  assert.ok(chat.includes('box-shadow: 0 0 2px rgba(0 0 0 / 22%)'));
  assert.ok(chat.includes('padding: 5px 7px'));
  assert.ok(!chat.includes("classList.add('menu_button', 'menu_button_icon')"));

  // The diagnostics escape-hatch button is TLE-owned.
  assert.ok(diagnostics.includes('box-shadow:0 3px 14px rgba(0,0,0,.22)'));
  assert.ok(!diagnostics.includes("button.className = 'menu_button menu_button_icon'"));

  // Quick UI keeps its own option, close-button and popup-surface skin.
  assert.ok(quick.includes('.tle-quick-option:hover'));
  assert.ok(quick.includes('.tle-quick-picker-surface .tle-quick-close:hover'));
  assert.ok(quick.includes('background: rgb(127 127 127 / 12%)'));
  assert.ok(quick.includes('backdrop-filter: none !important'));
  assert.ok(!quick.includes("menu_button menu_button_icon tle-quick-close"));

  // Information Station copy and jump controls keep their transparent TLE treatment.
  assert.ok(info.includes('button.tle-info-copy:hover'));
  assert.ok(info.includes('button.tle-info-arrow:hover'));
  assert.match(info, /\.tle-info-streaming-mode\s*\{[\s\S]*?grid-template-columns:\s*auto auto;[\s\S]*?justify-content:\s*start;/,
    'Information Station keeps the streaming title and state control in a compact, left-aligned two-column row.');
  assert.match(info, /button\.tle-info-stream-state\s*\{[\s\S]*?border-radius:\s*999px;[\s\S]*?color:\s*var\(--SmartThemeBodyColor/,
    'the inactive streaming state uses the muted body color and a rounded control.');
  assert.match(info, /button\.tle-info-stream-state\.is-streaming\s*\{[\s\S]*?color:\s*var\(--SmartThemeQuoteColor[\s\S]*?background:\s*color-mix\(in srgb, var\(--SmartThemeQuoteColor/,
    'the active streaming state uses the quote color and a translucent theme background.');
  assert.doesNotMatch(info, /\.tle-info-stream-dot\s*\{/,
    'the compact streaming state no longer depends on a separate decorative dot.');
  assert.doesNotMatch(info, /tle-v3-info-stream-toggle|data-tle-stream-toggle/,
    'Information Station no longer uses the streaming checkbox.');
  assert.ok(!info.includes("copy.className = 'menu_button tle-info-copy'"));
  assert.ok(!info.includes("jump.className = 'menu_button"));

  // Navigation header, hamburger, chat shortcut and Engine Hub remain TLE-styled.
  assert.ok(navigation.includes('#tle-mobile-hamburger {'));
  assert.ok(chat.includes("const RETURN_BUTTON_ID = 'tle-chat-shortcut';"));
  assert.ok(chat.includes('#${RETURN_BUTTON_ID} {'),
    'Chat Tools owns the fixed chat shortcut styling; it is not a Navigation selector.');
  assert.ok(navigation.includes('#tle-nav-entry > button:hover'));
  assert.ok(navigation.includes('#tle-workspace-header .tle-workspace-icon-button:hover'));
  assert.ok(!navigation.includes("button.className = 'menu_button'"));
  assert.ok(!workspaceHeader.includes('menu_button tle-workspace-greeting'));
  assert.ok(!workspaceHeader.includes('menu_button menu_button_icon tle-workspace-icon-button'));
  assert.ok(!workspaceHeader.includes('menu_button tle-quick-option'));

  // Organizer resource chips retain their compact outlined design.
  assert.ok(organizer.includes('border-radius: 999px'));
  assert.ok(organizer.includes('background: rgb(127 127 127 / 7%)'));
  assert.ok(!resourceWorkspace.includes("groupTag.className = 'menu_button"));
  assert.ok(!resourceWorkspace.includes("button.className = 'menu_button tle-worldbook-filter'"));

  // Gallery's own chat actions and description-edit control retain their styles.
  assert.ok(gallery.includes('freesia-gallery-description-edit:hover'));
  assert.ok(gallery.includes('freesia-gallery-greetings-button:disabled'));
  assert.ok(gallery.includes('background: transparent !important; background-image: none !important;'));
  assert.ok(!gallery.includes('menu_button menu_button_icon freesia-gallery-description-edit'));

  // Companion worldbook menu and session shortcuts retain their original styling.
  assert.ok(companion.includes('background: var(--SmartThemeBlurTintColor'));
  assert.ok(companion.includes('border-radius: 6px'));
  assert.ok(!companion.includes("quickUI.node('div', 'popup tle-companion-worldbook-menu')"));
  assert.ok(shortcuts.includes('border-radius:50%'));
  assert.ok(shortcuts.includes('box-shadow:0 0 2px rgba(0 0 0 / 22%)'));
  assert.ok(!shortcuts.includes("button.className='menu_button menu_button_icon tle-session-shortcut-button'"));
});
