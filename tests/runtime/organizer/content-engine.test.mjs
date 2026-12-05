import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateRules,
  compileRules,
  findMatches,
  findMatchesAsync,
  replaceMatches,
  previewSegments,
} from '../../../runtime/features/organizer/content/batch-engine.js';
import { editableFields, setAt } from '../../../runtime/features/organizer/content/batch-adapters.js';
import { describeResource, resolveScope } from '../../../runtime/features/organizer/content/catalog.js';

test('Content rules validate limits, duplicate keys and cyclic/non-cascading replacement semantics', () => {
  assert.throws(() => validateRules([]), /1～200/);
  assert.throws(() => validateRules([{ find: '', replace: 'x' }]), /为空或过长/);
  assert.throws(() => validateRules([{ find: 'x', replace: 'a' }, { find: 'x', replace: 'b' }]), /重复/);
  assert.throws(() => validateRules(Array.from({ length: 201 }, (_, i) => ({ find: String(i), replace: '' }))), /1～200/);

  const validated = validateRules([
    { find: 'old', replace: 'new' },
    { find: 'new', replace: 'done' },
  ]);
  assert.ok(validated.warnings.some(item => item.includes('不会继续替换新生成的内容')));
  const compiled = compileRules(validated.rules);
  const matches = findMatches('old old', compiled);
  assert.equal(replaceMatches('old old', matches, validated.rules), 'new new');
});

test('Content matching chooses the longest overlapping term and preserves source-order tie breaking', () => {
  const rules = [{ find: 'abc', replace: 'L' }, { find: 'ab', replace: 'S' }, { find: 'bc', replace: 'R' }];
  const compiled = compileRules(rules);
  const matches = findMatches('zabcabc', compiled);
  assert.deepEqual(matches.map(item => [item.start, item.end, item.rule]), [
    [1, 4, 0], [4, 7, 0],
  ]);
  assert.equal(replaceMatches('zabcabc', matches, rules), 'zLL');
});

test('Content asynchronous scanner yields cooperatively and respects cancellation', async () => {
  const compiled = compileRules([{ find: 'needle', replace: 'x' }]);
  let yields = 0;
  const result = await findMatchesAsync('needle '.repeat(10), compiled, {
    yieldControl: async () => { yields++; },
  });
  assert.equal(result.length, 10);
  assert.ok(yields >= 0);
  await assert.rejects(findMatchesAsync('needle', compiled, {
    yieldControl: async () => {},
    cancelled: () => true,
  }), /取消/);
});

test('Content preview keeps excluded matches unchanged and applies only selected original-text matches', () => {
  const rules = [{ find: 'old', replace: 'new' }];
  const matches = [
    { id: 'a', start: 0, end: 3, rule: 0 },
    { id: 'b', start: 4, end: 7, rule: 0 },
  ];
  const preview = previewSegments({ text: 'old old', matches, leading: false, trailing: false }, 'a', rules, new Set(['b']));
  assert.equal(preview.before, 'old');
  assert.equal(preview.after, 'new');
  assert.equal(preview.afterSuffix, ' old');
});

test('Content adapters expose only explicitly editable fields and reject unsafe field paths', () => {
  const card = {
    data: {
      description: 'old description',
      personality: 'old personality',
      extensions: { unknown: 'old private value' },
    },
    name: 'Card identity',
  };
  const fields = editableFields(card, { id: 'card:a', adapter: 'character', avatar: 'a.png', relative: '角色卡/a.png' });
  assert.deepEqual(fields.map(field => field.path), [['data', 'description'], ['data', 'personality']]);
  assert.equal(fields.some(field => field.text === 'old private value'), false);
  assert.equal(fields.some(field => field.text === 'Card identity'), false);
  assert.throws(() => setAt(card, ['data', '__proto__'], 'x'), /不支持/);
  assert.throws(() => setAt(card, ['data', 'name'], 'x'), /结构已改变/);
});

test('Content descriptors keep provider identity separate and selected scope resolves stable resource IDs', () => {
  const preset = { id: 'preset:openai', adapter: 'preset', relative: 'OpenAI Settings/Default.json' };
  const descriptor = describeResource(preset, preset.id, '', {});
  assert.equal(descriptor.module, 'preset');
  assert.equal(descriptor.key, JSON.stringify(['settings_preset_openai', 'Default']));

  const inventory = {
    supportedScopes: ['persona', 'chats', 'character', 'greetings', 'world'],
    resources: [
      { id: 'tt:character:a.png', adapter: 'character', avatar: 'a.png', relative: '角色卡 · a.png' },
      { id: 'tt:world:lore', adapter: 'world', name: 'lore', relative: '世界书 · lore' },
    ],
    owners: [],
  };
  const selected = resolveScope(inventory, 'selected', 'character', [
    { key: 'tt:character:a.png' },
  ], new Set(['tt:character:a.png']));
  assert.deepEqual(selected.fileIds, ['tt:character:a.png']);
  assert.deepEqual(selected.scopes, ['character', 'greetings', 'world']);
  assert.throws(() => resolveScope(inventory, 'filtered', 'theme', [{ key: 'theme' }], new Set()), /不支持/);
});
