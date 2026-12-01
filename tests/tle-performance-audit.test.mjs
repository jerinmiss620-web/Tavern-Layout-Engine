import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const core = readFileSync(new URL('../development/organizer/TLE.js', import.meta.url), 'utf8');
const themeStart = core.indexOf('  state.themeObserver = new HOST_WIN.MutationObserver');
const themeEnd = core.indexOf('  // Refresh only on host UI mutations/events; no timer or continuous DOM polling.', themeStart);
assert.ok(themeStart >= 0 && themeEnd > themeStart, 'Theme observer block must exist');
const themeObserver = core.slice(themeStart, themeEnd);
assert.doesNotMatch(themeObserver, /characterData:\s*true/,
  'Theme/info observer must not subscribe to streamed chat text mutations.');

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

console.log('TLE low-risk observer cleanup checks passed.');
