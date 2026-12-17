import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { usesRuntimeV3 } from './helpers/core-test-context.mjs';

if (usesRuntimeV3()) {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const informationStation = read('runtime/features/information-station/index.js');
  const hostService = read('runtime/core/host-service.js');
  const resourceCatalog = read('runtime/core/resource-catalog.js');
  const navigation = read('runtime/features/navigation/index.js');
  const sessionShortcuts = read('runtime/features/session-shortcuts/index.js');

  // Information Station consumes only the active character/group context and caches provider reads.
  assert.ok(hostService.includes('function createInformationContext()'));
  assert.ok(hostService.includes("if (ownerId !== 'information-station')"));
  assert.ok(informationStation.includes('host.getInformationContext()'));
  assert.equal(informationStation.includes('host.getNavigationContext()'), false,
    'Information Station must not build the full navigation snapshot for its seven display values.');
  assert.ok(informationStation.includes('const providerReadCache = new Map()'));
  assert.ok(informationStation.includes('function invalidateProviderValues(ids = null)'));
  assert.ok(informationStation.includes('const active = candidates.length === 1 ? candidates[0] : candidates.find'),
    'A unique model selector must bypass geometry ranking.');

  // Information Station observes only native settings panels and ignores chat mutations.
  const infoObserverStart = informationStation.indexOf('const observer = host.hostWindow.MutationObserver');
  const infoObserverEnd = informationStation.indexOf('  const api = Object.freeze({ getSettings', infoObserverStart);
  assert.ok(infoObserverStart >= 0 && infoObserverEnd > infoObserverStart,
    'Information Station native-panel observer must exist.');
  const infoObserver = informationStation.slice(infoObserverStart, infoObserverEnd);
  assert.ok(informationStation.includes("const nativeInfoControls = '#settings_preset_openai"));
  assert.ok(infoObserver.includes('target.closest?.(nativeInfoControls)'),
    'Only native information control descendants should invalidate provider reads.');
  assert.ok(infoObserver.includes('node.matches?.(nativeInfoControls)') && infoObserver.includes('node.matches?.(nativeInfoChangeRoots)'),
    'Native control/panel additions and removals must still trigger refresh.');
  assert.ok(infoObserver.includes('record.addedNodes, ...record.removedNodes'));
  assert.ok(infoObserver.includes("target.closest?.('#chat, #chat-container, #chat-messages, .mes, #completion_prompt_manager_list, .pfg-toolbar')"),
    'Information Station must ignore both streamed chat and internal prompt/grouping redraws.');
  assert.ok(infoObserver.includes('const observedRoots = new Set(['));
  assert.ok(infoObserver.includes('observer?.observe(root, { childList: true, subtree: true })'));
  assert.equal(infoObserver.includes('characterData: true'), false,
    'Information Station must not observe streamed chat text.');
  assert.equal(infoObserver.includes('observer.observe(doc.body'), false,
    'Information Station must not attach a continuous observer to the entire body.');

  // Reasoning Format uses a bounded, one-shot select wait rather than persistent observers.
  const waitStart = resourceCatalog.indexOf('async function waitForSelect(');
  const waitEnd = resourceCatalog.indexOf('async function withReasoningControl(', waitStart);
  assert.ok(waitStart >= 0 && waitEnd > waitStart, 'Resource Catalog select wait helper must exist.');
  const waitBlock = resourceCatalog.slice(waitStart, waitEnd);
  assert.ok(waitBlock.includes('observer.disconnect()'));
  assert.ok(waitBlock.includes('hostWindow.setTimeout'));
  assert.ok(waitBlock.includes("signal?.addEventListener('abort', onAbort, { once: true })"));
  const reasoningStart = resourceCatalog.indexOf('async function withReasoningControl(');
  const reasoningEnd = resourceCatalog.indexOf('function ', reasoningStart + 20);
  const reasoningBlock = resourceCatalog.slice(reasoningStart, reasoningEnd > reasoningStart ? reasoningEnd : reasoningStart + 3000);
  assert.ok(reasoningBlock.includes("nativeNavigation.openPanel('reasoning', { signal })"));
  assert.ok(reasoningBlock.includes("waitForSelect('reasoning_select', signal, 2500)"));

  // Global Search is owned by Navigation and observes only the native navigation holder.
  const navObserverStart = navigation.indexOf('const observedNativeDrawers = new WeakSet();');
  const navObserverEnd = navigation.indexOf("holder.addEventListener('click'", navObserverStart);
  assert.ok(navObserverStart >= 0 && navObserverEnd > navObserverStart,
    'Navigation holder observer must exist.');
  const navObserver = navigation.slice(navObserverStart, navObserverEnd);
  assert.ok(navObserver.includes('observer.observe(holder, { childList: true })'),
    'Navigation observes direct holder children so native drawer insertion/removal is still detected.');
  assert.ok(navObserver.includes('observer.observe(drawer, { childList: true })'),
    'Navigation observes only direct native drawer children needed to derive accessible labels.');
  assert.ok(navObserver.includes('isNavigationOwnedMutationNode(node)'),
    'Navigation ignores its own labels/entries when filtering holder mutations.');
  assert.equal(navObserver.includes('subtree: true'), false,
    'Navigation must not observe nested content mutations inside native drawers.');
  assert.equal(navObserver.includes('characterData: true'), false);
  assert.equal(navObserver.includes('observer.observe(win.document.body'), false);

  // Session Shortcuts keeps its body observer, but processes only added element nodes
  // and releases the observer with the package lifecycle.
  const shortcutMutationStart = sessionShortcuts.indexOf('  function onBodyMutations(records){');
  const shortcutMutationEnd = sessionShortcuts.indexOf('  function setConfig(next)', shortcutMutationStart);
  assert.ok(shortcutMutationStart >= 0 && shortcutMutationEnd > shortcutMutationStart,
    'Session Shortcuts mutation handler must exist.');
  const shortcutMutation = sessionShortcuts.slice(shortcutMutationStart, shortcutMutationEnd);
  assert.ok(shortcutMutation.includes('for(const record of records)') && shortcutMutation.includes('for(const node of record.addedNodes)'));
  assert.ok(shortcutMutation.includes("record.target?.closest?.('#chat, #chat-container, #chat-messages, .mes, #completion_prompt_manager_list')"),
    'Shortcuts should skip mutations inside chat floors and prompt rows before traversing added nodes.');
  assert.ok(shortcutMutation.includes("node.id==='top-settings-holder'||node.querySelector?.('#top-settings-holder')"));
  assert.equal(shortcutMutation.includes('[...record.addedNodes]'), false,
    'Session Shortcuts must not allocate temporary arrays from MutationRecord NodeLists.');
  assert.ok(sessionShortcuts.includes("performanceSampler?.wrapObserver('session.shortcuts.body', onBodyMutations)"));
  assert.ok(sessionShortcuts.includes('bodyObserver.observe(DOC.body,{childList:true,subtree:true})'));
  assert.ok(sessionShortcuts.includes('bodyObserver?.disconnect()'));

  console.log('TLE Core API v3 observer audit passed: scoped Information Station roots, bounded Reasoning waits, Navigation-only search observation and record-efficient Session Shortcuts cleanup.');
} else {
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

}
