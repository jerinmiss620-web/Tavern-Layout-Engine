import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRuntimeArtifacts } from '../../../scripts/build-runtime-feed.mjs';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');

test('TLE preserves proprietary control styling and delegates only native controls', async () => {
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
  const scrollBottom = read('runtime/features/chat-scroll-bottom/engine.js');

  // Button text remains on one line; scrollbar appearance belongs to the active host UI theme.
  assert.ok(engine.includes('white-space: nowrap;'));
  const hostWorkspaces = read('runtime/features/host-workspaces/styles.js');
  const scrollbarStyleSources = [
    engine, chat, diagnostics, quick, info, navigation, workspaceHeader,
    organizer, resourceWorkspace, hostWorkspaces, gallery, companion, shortcuts,
  ];
  for (const source of scrollbarStyleSources) {
    assert.doesNotMatch(source, /\bscrollbar-width\s*:/i,
      'TLE must not override the host theme scrollbar width.');
    assert.doesNotMatch(source, /\bscrollbar-color\s*:/i,
      'TLE must not provide its own scrollbar colors.');
    assert.doesNotMatch(source, /::-webkit-scrollbar(?:-[\w-]+)?/i,
      'TLE must not inject WebKit scrollbar pseudo-element skins.');
  }
  assert.ok(hostWorkspaces.includes('scrollbar-gutter: stable;'),
    'wide workspace panels retain their existing stable gutter reservation.');
  assert.ok(organizer.includes('-webkit-overflow-scrolling: touch;'),
    'Organizer retains iOS momentum scrolling.');

  // Verify the actual generated delivery artifacts as well as their source owners.
  const runtimePackages = JSON.parse(read('runtime/packages.json'));
  const organizerPackage = runtimePackages.packages.find(item => item.id === 'organizer');
  assert.ok(organizerPackage?.version, 'Runtime package manifest must identify the current Organizer artifact.');
  const organizerArtifacts = await buildRuntimeArtifacts({
    root: process.cwd(),
    packageId: 'organizer',
    write: false,
  });
  const organizerArtifact = organizerArtifacts.find(item => item.version === organizerPackage.version);
  assert.ok(organizerArtifact?.source,
    'The current Organizer package must compile before its generated theme contract is checked.');
  const compiledScrollbarSources = [
    read('development/core/TLE-v3.js'),
    organizerArtifact.source,
  ];
  for (const source of compiledScrollbarSources) {
    assert.doesNotMatch(source, /\\bscrollbar-width\\s*:/i,
      'Generated Core and Organizer artifacts must not override the host scrollbar width.');
    assert.doesNotMatch(source, /\\bscrollbar-color\\s*:/i,
      'Generated Core and Organizer artifacts must not define scrollbar colors.');
    assert.doesNotMatch(source, /::-webkit-scrollbar(?:-[\\w-]+)?/i,
      'Generated Core and Organizer artifacts must not inject WebKit scrollbar skins.');
  }
  const menuNoWrapRule = engine.match(/\$\{tleSurfaceSelector\} \.menu_button,\s*\$\{tleSurfaceSelector\}\.menu_button\s*\{([^}]*)\}/)?.[1] || '';
  assert.equal(menuNoWrapRule.trim(), 'white-space: nowrap;');
  assert.doesNotMatch(engine, /flex-wrap:\s*nowrap/);
  assert.ok(engine.includes('${tleSurfaceSelector} .menu_button,'));

  // Floating chat controls preserve the original 2px separation shadow.
  assert.ok(chat.includes('border-radius: 50%'));
  assert.equal((chat.match(/box-shadow: 0 0 2px rgba\(0 0 0 \/ 22%\)/g) || []).length, 2);
  assert.ok(chat.includes('padding: 5px 7px'));
  assert.ok(!chat.includes("classList.add('menu_button', 'menu_button_icon')"));

  // The diagnostics escape-hatch button inherits the theme surface without a custom shadow.
  assert.doesNotMatch(diagnostics, /box-shadow\s*:\s*0 3px 14px/i);
  assert.ok(!diagnostics.includes("button.className = 'menu_button menu_button_icon'"));

  // Quick UI keeps its own option, close-button and popup-surface skin.
  assert.ok(quick.includes('.tle-quick-option:hover'));
  assert.ok(quick.includes('.tle-quick-picker-surface .tle-quick-close:hover'));
  assert.ok(quick.includes('background: rgb(127 127 127 / 12%)'));
  assert.ok(quick.includes('backdrop-filter: none !important'));
  assert.ok(!quick.includes("menu_button menu_button_icon tle-quick-close"));

  // Independent Information Station name and value actions keep transparent, theme-aware hover/focus styling.
  for (const action of ['title', 'value']) {
    assert.ok(info.includes('.tle-info-' + action + '-action:enabled:hover'));
    assert.ok(info.includes('.tle-info-' + action + '-action:enabled:focus-visible'));
    assert.ok(info.includes(action + "Action.className = 'tle-info-" + action + "-action'"));
  }
  assert.match(info, /\.tle-info-value-action:enabled:focus-visible\s*\{[^}]*color:\s*var\(--SmartThemeQuoteColor[^}]*background:\s*transparent !important;[^}]*box-shadow:\s*none !important;/);
  assert.doesNotMatch(info, /tle-info-copy|tle-info-arrow/);
  assert.ok(info.includes("streamingModeRow.className = 'tle-info-item tle-info-streaming-mode'"),
    'streaming mode inherits the same two-ended row layout as other information items.');
  assert.match(info, /\.tle-info-item\s*\{[^}]*grid-template-columns:\s*max-content minmax\(0, 1fr\);/);
  const streamControl = info.match(/button\.tle-info-stream-state\s*\{([^}]*)\}/)?.[1] || '';
  assert.match(streamControl, /justify-self:\s*end;/, 'the streaming control is right-aligned.');
  assert.match(streamControl, /border:\s*0 !important;/);
  assert.match(streamControl, /border-radius:\s*0 !important;/);
  assert.match(streamControl, /background:\s*transparent !important;/);
  assert.match(streamControl, /box-shadow:\s*none !important;/);
  assert.match(streamControl, /color:\s*var\(--SmartThemeBodyColor/);
  const activeStream = info.match(/button\.tle-info-stream-state\.is-streaming\s*\{([^}]*)\}/)?.[1] || '';
  assert.match(activeStream, /color:\s*var\(--SmartThemeQuoteColor/);
  assert.doesNotMatch(activeStream, /(?:background|border|box-shadow)\s*:/,
    'the active streaming state uses quote color without reintroducing pill decoration.');
  assert.doesNotMatch(info, /tle-v3-info-stream-toggle|data-tle-stream-toggle/,
    'Information Station no longer uses the streaming checkbox.');
  assert.doesNotMatch(info, /(?:titleAction|valueAction)\.className\s*=\s*['"]menu_button/);

  // Navigation owns the rail/header styles; Core chat-tools owns the chat shortcut.
  assert.ok(navigation.includes('#tle-mobile-hamburger {'));
  assert.ok(chat.includes('#tle-chat-shortcut'));
  assert.ok(navigation.includes('#tle-nav-entry > button:hover'));
  assert.ok(navigation.includes('#tle-workspace-header .tle-workspace-icon-button:hover'));
  assert.ok(!navigation.includes("button.className = 'menu_button'"));
  assert.ok(!workspaceHeader.includes('menu_button tle-workspace-greeting'));
  assert.ok(!workspaceHeader.includes('menu_button menu_button_icon tle-workspace-icon-button'));
  assert.ok(!workspaceHeader.includes('menu_button tle-quick-option'));

  // Organizer resource chips retain their compact outlined design.
  assert.ok(organizer.includes('border-radius: 999px'));
  assert.ok(organizer.includes('background: color-mix(in srgb, var(--SmartThemeBlurTintColor) 7%, transparent)'));
  assert.ok(!organizer.includes('background: rgb(127 127 127 / 7%)'));
  assert.ok(!resourceWorkspace.includes("groupTag.className = 'menu_button"));
  assert.ok(!resourceWorkspace.includes("button.className = 'menu_button tle-worldbook-filter'"));

  // Gallery's own chat actions and description-edit control retain their styles.
  assert.ok(gallery.includes('freesia-gallery-description-edit:hover'));
  assert.ok(gallery.includes('freesia-gallery-greetings-button:disabled'));
  assert.ok(gallery.includes('background: transparent !important; background-image: none !important;'));
  assert.ok(!gallery.includes('menu_button menu_button_icon freesia-gallery-description-edit'));

  // The Companion menu has no wide shadow; floating shortcut buttons keep their original 2px shadow.
  assert.ok(companion.includes('background: var(--SmartThemeBlurTintColor'));
  assert.ok(companion.includes('border-radius: 6px'));
  assert.ok(!companion.includes("quickUI.node('div', 'popup tle-companion-worldbook-menu')"));
  assert.ok(shortcuts.includes('border-radius:50%'));
  assert.ok(shortcuts.includes('box-shadow:0 0 2px rgba(0 0 0 / 22%)'));
  assert.ok(!shortcuts.includes("button.className='menu_button menu_button_icon tle-session-shortcut-button'"));
  assert.equal((navigation.match(/box-shadow: 0 0 2px rgba\(0 0 0 \/ 22%\)/g) || []).length, 2,
    'Floating hamburger and mobile Drawer return button retain their original subtle shadow.');
  assert.ok(scrollBottom.includes('box-shadow: 0 0 2px rgba(0 0 0 / 22%) !important;'));
  assert.doesNotMatch(companion, /box-shadow\s*:\s*0 4px 14px/i,
    'Companion worldbook menu must not regain its broad black shadow.');

  // Keep original 2px button shadows, no-shadow resets, and theme-aware focus rings; prohibit broad dark shadows.
  const shadowStyleSources = [
    ['Engine Panel', engine],
    ['Core chat tools', chat],
    ['Diagnostics', diagnostics],
    ['Quick UI', quick],
    ['Information Station', info],
    ['Navigation', navigation],
    ['Workspace Header', workspaceHeader],
    ['Organizer', organizer],
    ['Resource Workspace', resourceWorkspace],
    ['Host Workspaces', hostWorkspaces],
    ['Gallery runtime', gallery],
    ['Gallery source', read('development/gallery-home/gallery-home.js')],
    ['Gallery module', read('modules/src/gallery-home.js')],
    ['Session Companion runtime', companion],
    ['Session Companion module', read('modules/src/session-companion.js')],
    ['Session Shortcuts runtime', shortcuts],
    ['Session Shortcuts module', read('modules/src/session-shortcuts.js')],
    ['Scroll Bottom runtime', scrollBottom],
    ['Scroll Bottom source', read('development/chat-scroll-bottom/chat-scroll-bottom.js')],
    ['Scroll Bottom module', read('modules/src/chat-scroll-bottom.js')],
    ['Generated Core', read('development/core/TLE-v3.js')],
    ['Generated Organizer', read('development/organizer/TLE.js')],
  ];
  const lightButtonShadow = /^0 0 2px rgba\(0 0 0 \/ 22%\)(?:\s*!important)?$/i;
  const lightButtonOwners = new Set([
    'Core chat tools', 'Navigation', 'Session Shortcuts runtime', 'Session Shortcuts module',
    'Scroll Bottom runtime', 'Scroll Bottom source', 'Scroll Bottom module',
    'Generated Core', 'Generated Organizer',
  ]);
  const allowedThemeShadowValues = [
    /^none(?:\s*!important)?$/i,
    /^0 0 0 1px var\(--SmartThemeBlurTintColor,\s*#282027\)$/i,
    /^0 0 12px color-mix\(in srgb, var\(--SmartThemeQuoteColor, #888\) 18%, transparent\)$/i,
    /^0 0 12px color-mix\(in srgb, var\(--SmartThemeQuoteColor, #888\) 16%, transparent\)$/i,
    /^0 0 0 5px rgb\(120 183 255 \/ 22%\) !important$/i,
  ];
  for (const [owner, source] of shadowStyleSources) {
    for (const match of source.matchAll(/\b(?:box-shadow|text-shadow)\s*:\s*([^;]+);/gi)) {
      const value = match[1].trim();
      assert.ok(allowedThemeShadowValues.some(pattern => pattern.test(value)) ||
        (lightButtonOwners.has(owner) && lightButtonShadow.test(value)),
        owner + ' must not introduce a broad dark box or text shadow: ' + match[0]);
    }
    assert.doesNotMatch(source, /drop-shadow\s*\(/i,
      owner + ' must not introduce a drop-shadow filter.');
  }
});

test('TLE modal scrims and selected page labels inherit the exact Tavern theme contract (#247, #248)', () => {
  const scrim = 'background: rgb(from var(--SmartThemeBlurTintColor) r g b / .5);';
  const quote = 'color: var(--SmartThemeQuoteColor, inherit);';
  const quick = read('runtime/core/quick-ui.js');
  const nav = read('runtime/features/navigation/index.js');
  const engine = read('runtime/core/engine-panel.js');
  const chat = read('runtime/core/chat-tools.js');
  const org = read('runtime/features/organizer/resource-styles.js');
  const search = read('runtime/core/chat-search.js');
  const helper = read('runtime/features/session-shortcuts/helper-script-menu.js');
  const preset = read('runtime/features/preset-companion/index.js');
  const gallery = read('runtime/features/gallery-home/index.js');
  for (const source of [quick, nav, engine]) assert.ok(source.includes(scrim));
  for (const source of [quick, nav]) assert.ok(!source.includes('background: rgb(0 0 0 / 48%);'));
  assert.ok(engine.includes('dialog.popup:has([data-tle-native-popup])::backdrop'));
  assert.ok(engine.includes('data-tle-gallery-greetings'));
  assert.ok(engine.includes('freesia-gallery-description-editor-popup'));
  assert.ok(preset.includes("content.dataset.tleNativePopup = '';"));
  assert.equal(gallery.split("setAttribute('data-tle-native-popup', '')").length - 1, 2);
  assert.ok(chat.includes('.tle-chat-tools-tab[aria-pressed="true"] {\n  ' + quote));
  assert.ok(org.includes('.tle-quick-tab[aria-pressed='));
  assert.ok(org.includes('.tle-character-directory-tabs > button[aria-pressed='));
  assert.ok(org.includes(quote));
  assert.ok(search.includes('.tle-chat-search-tab[aria-selected="true"]{color:var(--SmartThemeQuoteColor,inherit)}'));
  assert.ok(helper.includes('.thq-group-tab.is-active{color:var(--SmartThemeQuoteColor,inherit);'));
});
