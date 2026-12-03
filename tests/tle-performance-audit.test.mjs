import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const core = readFileSync(new URL('../development/organizer/TLE.js', import.meta.url), 'utf8');
const themeStart = core.indexOf('  state.themeObserver = new HOST_WIN.MutationObserver');
const themeEnd = core.indexOf('  // Refresh only on host UI mutations/events; no timer or continuous DOM polling.', themeStart);
assert.ok(themeStart >= 0 && themeEnd > themeStart, 'Theme observer block must exist');
const themeObserver = core.slice(themeStart, themeEnd);
assert.doesNotMatch(themeObserver, /characterData:\s*true/,
  'Theme/info observer must not subscribe to streamed chat text mutations.');

const settingsRootDeclaration = "const settingsMutationRoot = HOST_DOC.getElementById('top-settings-holder') || HOST_DOC.body;";
assert.ok(core.includes(settingsRootDeclaration),
  'Settings observers must share a narrow native settings root with a safe compatibility fallback.');
const advancedObserverStart = core.indexOf("const advancedFormattingInitObserver =");
const advancedObserverEnds = [
  core.indexOf("  HOST_DOC.addEventListener('change', queueInfoRefresh", advancedObserverStart),
  core.indexOf("  HOST_DOC.addEventListener('change', event => {", advancedObserverStart),
].filter(index => index >= 0);
const advancedObserverEnd = advancedObserverEnds.length ? Math.min(...advancedObserverEnds) : -1;
assert.ok(advancedObserverStart >= 0 && advancedObserverEnd > advancedObserverStart,
  'Advanced Formatting observer block must exist.');
const advancedObserver = core.slice(advancedObserverStart, advancedObserverEnd);
assert.match(advancedObserver, /advancedFormattingInitObserver\.observe\(settingsMutationRoot,/,
  'Advanced Formatting initialization must observe the native settings holder, not the streaming chat subtree.');
assert.doesNotMatch(advancedObserver, /advancedFormattingInitObserver\.observe\(HOST_DOC\.body/,
  'Advanced Formatting must not observe the whole body when the native settings holder exists.');
assert.match(core, /reasoningFormatObserver\.observe\(settingsMutationRoot, \{ childList: true, subtree: true \}\)/,
  'Reasoning Format mount/unmount tracking must use the same settings-only root.');

const initStart = core.indexOf('  function initializeReasoningDisclosure()');
const initEnd = core.indexOf('  // Capture change before TT parks/unmounts the settings panel.', initStart);
assert.ok(initStart >= 0 && initEnd > initStart, 'Reasoning disclosure initializer must exist');
const initializer = core.slice(initStart, initEnd);
assert.equal((initializer.match(/markReasoningDisclosureInitialized\(\)/g) || []).length, 2,
  'Both successful initialization paths must release the one-shot observer.');
assert.match(core, /function markReasoningDisclosureInitialized\(\)\s*\{[\s\S]*?state\.advancedFormattingInitObserver\?\.disconnect\(\);[\s\S]*?state\.advancedFormattingInitObserver = null;/,
  'Successful reasoning initialization must disconnect and release the body-wide one-shot observer.');

const globalSearchStart = core.indexOf('search.observer = new HOST_WIN.MutationObserver');
assert.ok(globalSearchStart >= 0);
assert.match(core.slice(globalSearchStart, globalSearchStart + 1800), /search\.observer\.observe\(HOST_DOC\.body, \{ childList: true, subtree: true, characterData: true \}\)/,
  'Global Search observer remains a separate follow-up optimization; do not silently change its highlight lifecycle in this patch.');


const chatShortcutStart = core.indexOf('  state.chatShortcutObserver = new HOST_WIN.MutationObserver');
const chatShortcutEnd = core.indexOf('  state.chatShortcutObserver.observe(HOST_DOC.body', chatShortcutStart);
assert.ok(chatShortcutStart >= 0 && chatShortcutEnd > chatShortcutStart,
  'Core Chat Shortcut body observer must remain installed.');
const chatShortcutObserver = core.slice(chatShortcutStart, chatShortcutEnd);
assert.match(chatShortcutObserver, /for \(const record of records\)/,
  'Core Chat Shortcut should scan mutation records without materializing a temporary array.');
assert.match(chatShortcutObserver, /hasRelevantMutationNode/);
assert.doesNotMatch(chatShortcutObserver, /\[\.\.\.record\.(?:addedNodes|removedNodes)/,
  'Core Chat Shortcut must not spread MutationRecord NodeLists into temporary arrays.');
assert.match(chatShortcutObserver, /CHAT_SHORTCUT_OVERLAY_SELECTOR/,
  'Native drawer and popup detection must remain in the observer callback.');

console.log('TLE low-risk observer cleanup checks passed.');
