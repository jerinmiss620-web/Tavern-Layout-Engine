import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../modules/src/session-companion.js', import.meta.url), 'utf8');

function section(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  const end = text.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, 'missing source section: ' + startMarker);
  return text.slice(start, end);
}

const helperSource = section(
  source,
  '  function companionPromptMergeStateMaps(',
  '  function companionPromptCurrentPresetName(',
);
const sandbox = {};
vm.runInNewContext(helperSource + `
globalThis.promptHelpers = {
  companionPromptMergeStateMaps,
  companionPromptExtendStateMap,
  companionPromptUpdateKnownStateMap,
  companionPromptBuildIndex,
  companionPromptApplyStateMap,
  companionPromptBaselineRestoreIssue,
};
`, sandbox);
const helpers = sandbox.promptHelpers;
const plain = value => JSON.parse(JSON.stringify(value));

assert.deepEqual(
  plain(helpers.companionPromptMergeStateMaps(
    { alpha: true, beta: false },
    { alpha: false, gamma: true },
  )),
  { alpha: false, beta: false, gamma: true },
  'current state replaces matching identifiers while preserving other saved identifiers',
);

assert.deepEqual(
  plain(helpers.companionPromptExtendStateMap(
    { alpha: true, deleted: false },
    { alpha: false, added: true },
  )),
  { alpha: true, deleted: false, added: true },
  'new identifiers are added without overwriting an existing baseline',
);

assert.deepEqual(
  plain(helpers.companionPromptUpdateKnownStateMap(
    { alpha: false, deleted: true, unavailable: false },
    { alpha: true, added: true },
  )),
  { alpha: true, deleted: true, unavailable: false },
  'editing a saved role updates known identifiers and preserves missing ones without importing new entries',
);

const order = [
  { identifier: 'alpha', enabled: true },
  { identifier: 'locked', enabled: false },
  { identifier: 'new-entry', enabled: true },
  { identifier: 'deleted', enabled: true },
];
const promptMap = new Map([
  ['alpha', { identifier: 'alpha' }],
  ['locked', { identifier: 'locked', marker: true }],
  ['new-entry', { identifier: 'new-entry' }],
]);
const applied = helpers.companionPromptApplyStateMap(
  order,
  { alpha: false, locked: true, deleted: false, missing: false },
  promptMap,
  prompt => !prompt.marker,
);
assert.deepEqual(plain(applied), {
  applied: ['alpha'],
  changed: ['alpha'],
  missing: ['deleted', 'missing'],
  locked: ['locked'],
  newEntries: ['new-entry'],
});
assert.equal(order[0].enabled, false, 'matching identifiers receive the saved state');
assert.equal(order[1].enabled, false, 'locked entries are never overwritten');
assert.equal(order[2].enabled, true, 'new entries retain their native state');

const restoreIssue = helpers.companionPromptBaselineRestoreIssue(
  [{ identifier: 'alpha', enabled: true }, { identifier: 'locked', enabled: false }],
  [{ identifier: 'alpha' }, { identifier: 'locked', marker: true }],
  { alpha: false, locked: true, missing: true },
  prompt => !prompt.marker,
);
assert.deepEqual(plain(restoreIssue), {
  missing: ['missing'],
  locked: ['locked'],
}, 'baseline recovery must reject missing identifiers and locked entries whose state differs');

const indexedOrder = [
  { identifier: 'alpha', enabled: true },
  { identifier: 'locked', enabled: false },
];
const indexedPrompts = [
  { identifier: 'alpha' },
  { identifier: 'locked', marker: true },
];
const index = helpers.companionPromptBuildIndex(indexedOrder, indexedPrompts);
assert.equal(index.byId.get('alpha'), indexedOrder[0]);
assert.equal(index.promptMap.get('locked'), indexedPrompts[1]);
const indexedApply = helpers.companionPromptApplyStateMap(
  indexedOrder,
  { alpha: false },
  index.promptMap,
  prompt => !prompt.marker,
  index.byId,
);
assert.deepEqual(plain(indexedApply), {
  applied: ['alpha'],
  changed: ['alpha'],
  missing: [],
  locked: [],
  newEntries: [],
}, 'prebuilt prompt indexes must preserve the same apply semantics');
assert.equal(indexedOrder[0].enabled, false);

const indexedIssue = helpers.companionPromptBaselineRestoreIssue(
  indexedOrder,
  indexedPrompts,
  { alpha: false, locked: true, missing: true },
  prompt => !prompt.marker,
  index,
);
assert.deepEqual(plain(indexedIssue), {
  missing: ['missing'],
  locked: ['locked'],
}, 'baseline validation must accept and reuse the same prompt indexes');

const catalog = section(source, '  const COMPANION_FIELDS = [', '  const companionRuntime = {');
assert.match(catalog, /id: 'promptEntries', name: '预设条目开关', type: 'promptEntries'/);
assert.match(source, /promptBaselines: raw\.promptBaselines && typeof raw\.promptBaselines === 'object'/);
assert.match(source, /promptActive: raw\.promptActive && typeof raw\.promptActive === 'object'/);

const roleSave = section(
  source,
  '  function companionPromptSaveRoleState(',
  '  function companionPromptMarkActive(',
);
assert.match(roleSave, /byRole\[overlay\.roleKey\] = \{/);
assert.match(roleSave, /presetName: overlay\.presetName/);
assert.match(roleSave, /companionPromptUpdateKnownStateMap\(previous\?\.states, snapshot\.states\)/);

const preflight = section(
  source,
  '  async function companionPromptPreflight(',
  '  function companionPromptReapplyActiveOverlay(',
);
assert.match(preflight, /saved\.presetName !== presetName/);
assert.match(preflight, /companionPromptEnsureBaseline\(manager, presetName\)/);
assert.match(preflight, /companionPromptRestoreBaseline\(manager, presetName\)/);

const saveBridge = section(
  source,
  '  function companionInstallPromptSaveBridge(',
  '  async function companionPromptManager(',
);
assert.match(saveBridge, /if \(overlay && strategy === 'global' && !presetName\)/);
assert.match(saveBridge, /已取消原生保存/);
assert.match(saveBridge, /const restoreBaseline = \(\) => \{/);
assert.match(saveBridge, /companionPromptRestoreBaseline\(manager, presetName\)/);
assert.match(saveBridge, /original\.apply\(this, args\)/);

assert.match(source, /if \(companionRuntime\.promptOverlay && companionRuntime\.promptOverlay\.roleKey !== role\.key\) \{\s*await companionPromptResetOverlay\(\);\s*\}/);
assert.match(source, /const result = await companionApplyPromptEntries\(target, role, id, promptPreflight\)/);
assert.match(source, /newEntries\.push\(id\)/);

const restoreBaseline = section(
  source,
  '  function companionPromptRestoreBaseline(',
  '  function companionPromptRoleStateExists(',
);
assert.equal((restoreBaseline.match(/companionPromptBuildIndex\(order, prompts\)/g) || []).length, 1,
  'baseline restore must build its identifier indexes once');
assert.match(restoreBaseline, /companionPromptApplyStateMap\(order, baseline, index\.promptMap, canToggle, index\.byId\)/);
assert.match(restoreBaseline, /companionPromptBaselineRestoreIssue\(order, prompts, baseline, canToggle, index\)/);

const managerResolver = section(
  source,
  '  async function companionPromptLoadModule(',
  '  async function companionPromptReadCurrentState(',
);
assert.match(managerResolver, /promptModulePromise/);
assert.match(managerResolver, /promptManagerRequest/);
assert.match(managerResolver, /quickUI\.importScript\('\/scripts\/openai\.js'\)/);
assert.match(managerResolver, /companionPromptCanToggle\(manager, prompt\)/);

assert.match(preflight, /signature: companionPromptContextSignature\(manager\)/);

const applyPromptEntries = section(
  source,
  '  async function companionApplyPromptEntries(',
  '  async function companionCatalogs(',
);
assert.match(applyPromptEntries, /if \(prepared\?\.manager\)/);
assert.match(applyPromptEntries, /signature === prepared\.signature/);
assert.match(applyPromptEntries, /baselinePrepared = strategy === 'global'/);
assert.match(applyPromptEntries, /companionInstallPromptSaveBridge\(manager\)/);
assert.match(applyPromptEntries, /if \(strategy === 'global' && !baselinePrepared\)/);
assert.match(source, /companionApplyPromptEntries\(target, role, id, promptPreflight\)/);

const startup = section(
  source,
  '  function companionBindEvents(',
  '  function companionCleanup(',
);
assert.match(startup, /if \(companionRuntime\.promptOverlay\) void companionPromptManager\(true\)/);
assert.doesNotMatch(startup, /companionOnChatChanged\(\);\s*void companionPromptManager\(true\)/,
  'startup must not eagerly load the native prompt manager when no role overlay is active');
assert.match(source, /version: '1\.0\.9'/);

const settingsHandler = section(
  source,
  '  function companionPromptOnSettingsUpdated(',
  '  async function companionApplyPromptEntries(',
);
assert.match(settingsHandler, /if \(!manager\) \{\s*if \(!companionRuntime\.promptOverlay\) return;/,
  'settings updates must not import the native prompt manager when no role overlay is active');

console.log('TLE companion prompt-entry identifier mapping, role isolation, indexed restore, prepared-context reuse and lazy manager initialization passed.');

const companionFields = section(source, '  const COMPANION_FIELDS = [', '  const companionRuntime = {');
assert.doesNotMatch(companionFields, /id: 'source'/, 'Companion must not expose a separate API source selector; the connection profile owns it.');
assert.doesNotMatch(source, /chat_completion_source/, 'Companion must not read or apply the API source selector independently.');

const applyFlow = section(source, '  async function companionApply(', '  function companionOnChatChanged(');
const presetFieldIndex = companionFields.indexOf("id: 'preset'");
const promptFieldIndex = companionFields.indexOf("id: 'promptEntries'");
assert.ok(presetFieldIndex >= 0 && promptFieldIndex > presetFieldIndex, 'The native preset must be applied before role-specific prompt-entry restoration.');
const promptBranchIndex = applyFlow.indexOf("if (field.id === 'promptEntries')");
const ensureIndex = applyFlow.indexOf('await companionEnsurePromptPreset(plan, role, savedPromptState)');
const preflightIndex = applyFlow.indexOf('await companionPromptPreflight(plan, role, presetReady.prepared)');
assert.ok(promptBranchIndex >= 0 && ensureIndex > promptBranchIndex && preflightIndex > ensureIndex, 'Ensure the prompt snapshot preset before prompt-state preflight.');
assert.doesNotMatch(applyFlow, /const promptPreflight = await companionPromptPreflight\(plan, role\);\s*for\s*\(/, 'Prompt preflight must not run before the preset field has been applied.');

const ensurePresetSource = section(source, '  async function companionEnsurePromptPreset(', '  async function companionPromptPreflight(');
const presetHarness = {
  currentPreset: '生生图',
  calls: [],
  signal: { aborted: false },
  HOST_WIN: { setTimeout(callback) { callback(); return 0; } },
  companionCurrentRole: () => ({ key: 'role.png' }),
  companionPromptManager: async () => ({ presetName: presetHarness.currentPreset }),
  companionPromptLoadModule: async () => ({ async getPresetApplicationPromise() { presetHarness.calls.push('application-complete'); } }),
  resourceCatalog: {
    async list(type, options) {
      presetHarness.calls.push('list:' + type + ':' + String(options.mount));
      return [{ selectId: 'settings_preset_openai', value: 'mobius-id', label: '【Mobius】11.29', disabled: false }];
    },
    async applyChoice(type, choice) {
      presetHarness.calls.push('apply:' + type + ':' + choice.label);
      presetHarness.currentPreset = choice.label;
    },
  },
};
const presetSandbox = { harness: presetHarness };
vm.runInNewContext([
  'const { signal, HOST_WIN, companionCurrentRole, companionPromptManager, companionPromptLoadModule, resourceCatalog } = harness;',
  ensurePresetSource,
  'globalThis.ensurePromptPreset = companionEnsurePromptPreset;',
].join('\n'), presetSandbox);
const presetReady = await presetSandbox.ensurePromptPreset({ fields: {} }, { key: 'role.png' }, { presetName: '【Mobius】11.29' });
assert.equal(presetReady.changed, true, 'A prompt-only plan must load the preset recorded in its snapshot.');
assert.equal(presetReady.prepared.presetName, '【Mobius】11.29', 'The ready manager must be returned for reuse by prompt preflight.');
assert.equal(presetHarness.currentPreset, '【Mobius】11.29');
assert.deepEqual(presetHarness.calls, ['list:preset:true', 'apply:preset:【Mobius】11.29', 'application-complete']);

const mismatchHarness = {
  currentPreset: '生生图',
  calls: [],
  signal: { aborted: false },
  HOST_WIN: { setTimeout(callback) { callback(); return 0; } },
  companionCurrentRole: () => ({ key: 'role.png' }),
  companionPromptManager: async () => ({ presetName: '生生图' }),
  companionPromptLoadModule: async () => ({ async getPresetApplicationPromise() {} }),
  resourceCatalog: { async list() { mismatchHarness.calls.push('list'); return []; }, async applyChoice() { mismatchHarness.calls.push('apply'); } },
};
const mismatchSandbox = { harness: mismatchHarness };
vm.runInNewContext([
  'const { signal, HOST_WIN, companionCurrentRole, companionPromptManager, companionPromptLoadModule, resourceCatalog } = harness;',
  ensurePresetSource,
  'globalThis.ensurePromptPreset = companionEnsurePromptPreset;',
].join('\n'), mismatchSandbox);
await assert.rejects(mismatchSandbox.ensurePromptPreset({ fields: { preset: { label: 'Other Preset', value: 'other-id' } } }, { key: 'role.png' }, { presetName: '【Mobius】11.29' }), /与角色专属条目记录的预设/, 'An explicit conflicting preset must not be silently overwritten.');
assert.deepEqual(mismatchHarness.calls, [], 'A conflicting plan must stop before changing the native preset.');
console.log('TLE Companion preset-first apply order, implicit preset restoration and API source-field removal passed.');
