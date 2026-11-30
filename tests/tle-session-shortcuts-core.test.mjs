import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../development/organizer/TLE.js', import.meta.url), 'utf8');

assert.match(source, /CHAT_TOOLS_DOUBLE_CLICK_TARGET_KEY = 'tle\\.chatTools\\.doubleClickTarget\\.v1'/);
assert.match(source, /getStoredString\\(CHAT_TOOLS_DOUBLE_CLICK_TARGET_KEY, 'tavern-helper'\\)/);
assert.match(source, /value="tavern-helper">酒馆助手 · 脚本管理/);
assert.match(source, /value="character-worldbook">当前角色绑定世界书/);
assert.match(source, /value="off">关闭/);
assert.match(source, /data-tle-setting="chat-tools-double-click-target"/);
assert.match(source, /setChatToolsDoubleClickTarget\\(chatToolsDoubleClickTargetSetting\\.value\\)/);

const clickStart = source.indexOf('  function handleChatToolsButtonClick(event) {');
const clickEnd = source.indexOf('\\n  function isNativeGenerationVisible()', clickStart);
assert.ok(clickStart >= 0 && clickEnd > clickStart);
const clickHandler = source.slice(clickStart, clickEnd);
assert.match(clickHandler, /detail === 0[\\s\\S]*toggleChatTools\\(\\)/,
  'Keyboard activation must continue to open the Session Hero immediately.');
assert.match(clickHandler, /chatToolsClickTimer \\|\\| detail >= 2/,
  'A second click must be distinguished from a single click.');
assert.match(clickHandler, /setTimeout\\([\\s\\S]*280/,
  'A single click must wait briefly so a double click can be recognized.');
assert.match(clickHandler, /moduleKernel\\.getAPI\\('session\\.shortcuts'\\)/);
assert.match(clickHandler, /chatToolsDoubleClickTarget === 'off'[\\s\\S]*toggleChatTools\\(\\)/);
assert.match(source, /handleChatToolsButtonClick\\(event\\)/);
assert.match(source, /button\\.style\\.touchAction = 'manipulation'/);

const serviceStart = source.indexOf("    'native-navigation': Object.freeze({");
const serviceEnd = source.indexOf("    'resource-catalog': Object.freeze({", serviceStart);
assert.ok(serviceStart >= 0 && serviceEnd > serviceStart);
const navigationService = source.slice(serviceStart, serviceEnd);
assert.match(navigationService, /openExtensionsPanel\\(\\)/);
assert.match(navigationService, /openCharacterWorldBook\\(\\)/);
assert.match(source, /extensions: '#extensions_settings'/);

console.log('TLE Session Shortcuts Core settings, single/double-click dispatch and native-navigation service passed.');
