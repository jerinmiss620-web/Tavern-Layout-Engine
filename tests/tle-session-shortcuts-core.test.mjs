import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { usesRuntimeV3 } from './helpers/core-test-context.mjs';

const source = readFileSync(new URL('../development/organizer/TLE.js', import.meta.url), 'utf8');

function functionBlock(name) {
  const lines = source.split('\n');
  const start = lines.findIndex(line => new RegExp('^  function ' + name + '\\(').test(line));
  assert.notEqual(start, -1, 'Missing Core function: ' + name);
  let end = start + 1;
  while (end < lines.length && !/^  (?:async )?function [A-Za-z0-9_]+\(/.test(lines[end])) end++;
  return lines.slice(start, end).join('\n');
}

if (usesRuntimeV3()) {
  const entry = readFileSync(new URL('../runtime/features/session-shortcuts/entry.js', import.meta.url), 'utf8');
  const moduleSource = readFileSync(new URL('../runtime/features/session-shortcuts/index.js', import.meta.url), 'utf8');
  const helperMenuSource = readFileSync(new URL('../runtime/features/session-shortcuts/helper-script-menu.js', import.meta.url), 'utf8');
  const coreSource = readFileSync(new URL('../runtime/core/index.js', import.meta.url), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('../runtime/packages.json', import.meta.url), 'utf8'));
  const packageRecord = manifest.packages.find(item => item.id === 'session.shortcuts');

  assert.match(packageRecord?.version || '', /^\d+\.\d+\.\d+$/);
  assert.ok(entry.includes("version: '" + packageRecord.version + "'"), 'Shortcut entry and manifest versions must match.');
  assert.equal(packageRecord?.entry, 'runtime/features/session-shortcuts/entry.js');
  assert.deepEqual(packageRecord?.dependencies || [], []);
  assert.ok(entry.includes("id: 'session.shortcuts'"));
  assert.ok(entry.includes('apiVersion: 3'));
  assert.ok(entry.includes("'service:native-navigation'"));
  assert.ok(entry.includes("'service:quick-ui'"));
  assert.ok(moduleSource.includes("context.services.get('native-navigation')"));
  assert.ok(moduleSource.includes("context.services.get('quick-ui')"));
  assert.equal(helperMenuSource.includes('ball:'), false,
    'The integrated menu must not retain the standalone floating-ball icon.');
  assert.equal(helperMenuSource.includes('thq-ball'), false,
    'The integrated menu must not retain the standalone floating-ball UI.');
  assert.equal(helperMenuSource.includes('function clamp('), false,
    'The integrated menu must not retain unused floating-ball positioning logic.');
  for (const removedAction of ['exportScript', 'deleteScript', 'markScript']) {
    assert.equal(helperMenuSource.includes(removedAction), false,
      'The integrated menu must not retain script export, deletion or marking actions.');
  }
  assert.ok(moduleSource.includes('function handleEllipsisClick('));
  assert.ok(moduleSource.includes('function requiresEllipsisTrigger('));
  assert.ok(moduleSource.includes('function syncPresentation('));
  assert.ok(moduleSource.includes('function destroy()'));
  assert.ok(moduleSource.includes("CONFIG_EVENT='tle-session-shortcuts-config-change'"));
  assert.ok(moduleSource.includes("signal.addEventListener('abort',destroy"));
  assert.ok(moduleSource.includes('handleEllipsisClick,requiresEllipsisTrigger,setConfig,destroy,getStatus'));
  assert.ok(coreSource.includes('createNativeNavigationService'));
  assert.equal(source.includes('moduleKernel'), false,
    'Core API v3 must not own Session Shortcuts through the legacy Module Kernel.');
  console.log('Session Shortcuts Core API v3 package contract passed: independent package, native-navigation service, event handling and teardown.');
} else {
  const chatShortcut = functionBlock('createChatShortcut');
  assert.match(chatShortcut, /fa-regular fa-message/, 'The chat-interface return icon must use the regular Font Awesome f27a glyph.');
  assert.doesNotMatch(chatShortcut, /fa-solid fa-message/, 'The solid message glyph must not be used for the chat return icon.');
  assert.doesNotMatch(chatShortcut, /fa-comments/, 'The old chat bubble icon must be replaced.');
  const sessionHero = functionBlock('createChatTools');
  assert.match(sessionHero, /button\.innerHTML = '<i class="fa-solid fa-ellipsis"/,
    'Session Hero must explicitly use the Font Awesome f141 ellipsis-h glyph.');
  
  assert.doesNotMatch(source, /CHAT_TOOLS_DOUBLE_CLICK_TARGET_KEY|chatToolsDoubleClickTarget|chatToolsClickTimer/,
    'Core must not retain the old single-target preference or global click timer.');
  assert.doesNotMatch(source, /data-tle-setting="chat-tools-double-click-target"/,
    'The old single-target selector must be removed; Session Shortcuts owns its configuration UI.');
  assert.doesNotMatch(source, /双击「···」快捷入口/,
    'The old one-target setting must not remain in the Core panel.');
  
  const clickHandler = functionBlock('handleChatToolsButtonClick');
  assert.match(clickHandler, /moduleKernel\.getAPI\('session\.shortcuts'\)/);
  assert.match(clickHandler, /handleEllipsisClick\(event/);
  assert.match(clickHandler, /toggleChatTools\(\);/,
    'When the optional module does not claim the event, Core must immediately preserve the native single-click action.');
  assert.doesNotMatch(clickHandler, /setTimeout|clearTimeout|280/,
    'Core must not impose the old 280 ms delay when shortcuts are disabled.');
  
  const refresh = functionBlock('queueChatShortcutRefresh');
  assert.match(refresh, /requiresEllipsisTrigger/);
  assert.match(refresh, /tleChatContextAvailable/);
  assert.match(refresh, /tleChatToolsEnabled/);
  assert.match(refresh, /!chatToolsEnabled && !requiresEllipsis/,
    'The ellipsis must remain available for mobile swipe/double-click shortcuts when Session Hero is disabled.');
  assert.match(refresh, /const hidden = !hasChatContext \|\| \(!chatToolsEnabled && !requiresEllipsis\);[\s\S]*?if \(button\.hidden !== hidden\) button\.hidden = hidden;/,
    'The native button must still respect chat context and blocking overlays.');
  
  const drawerGuard = functionBlock('protectRailPress');
  assert.match(drawerGuard, /\[data-tle-session-shortcut\]/,
    'Shortcut buttons must be excluded from the native drawer outside-press guard.');
  
  assert.match(source, /tle-session-shortcuts-config-change/,
    'Shortcut configuration changes must refresh the shared chat-toolbar visibility state.');
  assert.match(source, /HOST_DOC\.addEventListener\('tle-session-shortcuts-config-change'/);
  assert.match(source, /shortcuts\.handleEllipsisClick/);
  assert.match(refresh, /if \(button\.dataset\.tleChatContextAvailable !== availableValue\) button\.dataset\.tleChatContextAvailable = availableValue;/);
  assert.match(refresh, /if \(button\.dataset\.tleChatToolsEnabled !== enabledValue\) button\.dataset\.tleChatToolsEnabled = enabledValue;/);
  
}
console.log('Session Shortcuts Core integration passed: opt-in delegation, immediate native fallback, independent Session Hero state and drawer-safe shortcut buttons.');
