import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync('development/organizer/TLE.js', 'utf8');
const start = source.indexOf('  function cleanQuickGroupList(');
const end = source.indexOf('  function quickGroupsFor(', start);
assert.ok(start >= 0 && end > start, 'Organizer group storage helpers must exist');
const helperSource = source.slice(start, end);

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    corruptNextWrite: false,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) {
      if (this.corruptNextWrite) {
        this.corruptNextWrite = false;
        values.set(key, JSON.stringify({
          schema: 2,
          groupsByModule: { preset: [], backgrounds: [], theme: [] },
          assignments: { preset: {}, backgrounds: {}, theme: {} },
        }));
        return;
      }
      values.set(key, String(value));
    },
    removeItem(key) { values.delete(key); },
  };
}

const groupModules = [
  { id: 'preset', title: '预设' },
  { id: 'backgrounds', title: '背景图片' },
  { id: 'theme', title: '当前 UI 主题' },
];
const storage = createStorage();
const sandbox = {
  HOST_WIN: { localStorage: storage },
  QUICK_GROUP_KEY: 'tle.quickGroups.v2',
  QUICK_GROUP_LEGACY_KEY: 'tle.quickGroups.v1',
  ORGANIZER_GROUP_MODULES: groupModules,
  console: { warn() {} },
};
vm.runInNewContext(
  helperSource + '\nthis.__api = { readQuickGroups, readQuickGroupsForWrite, normalizeTLEGroupBackup, normalizeQuickGroupModuleState, readQuickGroupModule, writeQuickGroupModule, readQuickGroupBackup, replaceQuickGroupBackup };',
  sandbox,
);
const api = sandbox.__api;
const key = 'tle.quickGroups.v2';
const initial = {
  schema: 2,
  groupsByModule: {
    preset: [{ id: 'p1', name: 'Presets', keyword: '', icon: 'P', collapsed: false }],
    backgrounds: [{ id: 'b1', name: 'Backgrounds', keyword: 'wallpaper', icon: 'B', collapsed: false }],
    theme: [{ id: 't1', name: 'Themes', keyword: '', icon: 'T', collapsed: true }],
  },
  assignments: {
    preset: { '["preset","Default"]': 'p1' },
    backgrounds: { '["background","scene.png"]': 'b1' },
    theme: { '["themes","Freesia"]': 't1' },
  },
};
storage.setItem(key, JSON.stringify(initial));

const backgroundSnapshot = api.readQuickGroupModule('backgrounds');
assert.equal(backgroundSnapshot.schema, 2);
assert.equal(backgroundSnapshot.moduleId, 'backgrounds');
assert.equal(backgroundSnapshot.groups[0].id, 'b1');
assert.equal(backgroundSnapshot.assignments['["background","scene.png"]'], 'b1');
backgroundSnapshot.groups[0].name = 'mutated outside the store';
backgroundSnapshot.assignments['["background","scene.png"]'] = 'invalid';
assert.equal(api.readQuickGroupModule('backgrounds').groups[0].name, 'Backgrounds',
  'Reads must return detached data, not mutable references to persisted state');

const updated = api.writeQuickGroupModule('backgrounds', [
  { id: 'b2', name: 'New Backgrounds', keyword: 'new', icon: '★', collapsed: true },
], {
  '["background","new-scene.png"]': 'b2',
});
assert.equal(updated.groups[0].id, 'b2');
assert.equal(updated.assignments['["background","new-scene.png"]'], 'b2');
const afterWrite = api.readQuickGroupBackup();
assert.equal(afterWrite.groupsByModule.preset[0].id, 'p1',
  'Writing one category must preserve preset groups');
assert.equal(afterWrite.groupsByModule.theme[0].id, 't1',
  'Writing one category must preserve theme groups');
assert.equal(afterWrite.groupsByModule.backgrounds[0].id, 'b2');

const beforeInvalid = storage.getItem(key);
assert.throws(() => api.writeQuickGroupModule('backgrounds', [
  { id: 'same', name: 'Duplicate' },
  { id: 'same', name: 'Second' },
], {}), /重复或空白/);
assert.equal(storage.getItem(key), beforeInvalid,
  'Invalid group definitions must be rejected before storage is changed');
assert.throws(() => api.writeQuickGroupModule('backgrounds', [
  { id: 'b3', name: 'Valid group' },
], { '["background","scene.png"]': 'missing-group' }), /无效的分组归属/);
assert.equal(storage.getItem(key), beforeInvalid,
  'Assignments to unknown groups must be rejected without changing storage');
assert.throws(() => api.writeQuickGroupModule('not-a-category', [], {}), /未知的整理侠分组分类/);

const replacement = {
  schema: 2,
  groupsByModule: {
    preset: [{ id: 'p2', name: 'Replacement Presets' }],
    backgrounds: [{ id: 'b4', name: 'Replacement Backgrounds' }],
    theme: [],
  },
  assignments: {
    preset: { '["preset","New"]': 'p2' },
    backgrounds: { '["background","replacement.png"]': 'b4' },
    theme: {},
  },
};
const imported = api.replaceQuickGroupBackup(replacement);
assert.equal(imported.groupsByModule.preset[0].id, 'p2');
assert.equal(imported.groupsByModule.backgrounds[0].id, 'b4');
assert.equal(api.readQuickGroupBackup().assignments.backgrounds['["background","replacement.png"]'], 'b4');

const beforeRollback = storage.getItem(key);
storage.corruptNextWrite = true;
assert.throws(() => api.writeQuickGroupModule('backgrounds', [
  { id: 'b5', name: 'Must Roll Back' },
], {}), /回读校验不一致/);
assert.equal(storage.getItem(key), beforeRollback,
  'A failed read-back verification must restore the exact previous storage value');

const legacyStorage = createStorage({
  'tle.quickGroups.v1': JSON.stringify({
    groups: [
      { id: 'legacy', name: 'Legacy group' },
      { id: 'unused', name: 'Unassigned legacy group' },
    ],
    assignments: {
      preset: { '["preset","Default"]': 'legacy' },
      backgrounds: { '["background","old.png"]': 'legacy' },
    },
  }),
});
const legacySandbox = {
  HOST_WIN: { localStorage: legacyStorage },
  QUICK_GROUP_KEY: 'tle.quickGroups.v2',
  QUICK_GROUP_LEGACY_KEY: 'tle.quickGroups.v1',
  ORGANIZER_GROUP_MODULES: groupModules,
  console: { warn() {} },
};
vm.runInNewContext(helperSource + '\nthis.__api = { readQuickGroups, readQuickGroupBackup };', legacySandbox);
const migrated = legacySandbox.__api.readQuickGroupBackup();
assert.equal(migrated.groupsByModule.preset[0].id, 'legacy');
assert.equal(migrated.groupsByModule.backgrounds[0].id, 'legacy');
assert.ok(migrated.groupsByModule.preset.some(group => group.id === 'unused'),
  'Unassigned legacy groups must remain recoverable under the original Presets category');
assert.equal(legacyStorage.getItem('tle.quickGroups.v2') !== null, true,
  'Legacy migration must persist the new schema');

console.log('Resource Catalog group API helpers: category isolation, detached reads, strict validation, verified writes, rollback, full backup replacement and v1 migration passed.');
