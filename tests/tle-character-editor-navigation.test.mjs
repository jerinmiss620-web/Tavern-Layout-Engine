import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../development/gallery-home/gallery-home.js', import.meta.url), 'utf8');
const start = source.indexOf('    async function selectCharacterForEditor(');
const end = source.indexOf('\n\n    const GLOBAL_NAME', start);
assert.ok(start >= 0 && end > start, 'The native character-editor navigation helper must exist.');
const sandbox = {};
vm.runInNewContext(source.slice(start, end).trim() + '\nthis.__selectCharacterForEditor = selectCharacterForEditor;', sandbox);
const selectCharacterForEditor = sandbox.__selectCharacterForEditor;

function makeHost(initialIndex, groupId = null) {
  const state = {
    characterId: initialIndex,
    groupId,
    menuType: 'recent',
    characters: [
      { avatar: 'other.png', name: 'Other' },
      { avatar: 'target.png', name: 'Target' },
    ],
  };
  const calls = [];
  const context = {
    get characterId() { return state.characterId; },
    get groupId() { return state.groupId; },
    get characters() { return state.characters; },
    async selectCharacterById(index) {
      calls.push(index);
      if (state.groupId != null || String(state.characterId) !== String(index)) {
        state.characterId = index;
        state.groupId = null;
        state.menuType = 'recent';
      } else {
        state.menuType = 'character_edit';
      }
    },
  };
  return { state, calls, getContext: () => context };
}

const waitImmediately = async predicate => predicate();

{
  const host = makeHost(0);
  const index = await selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.deepEqual(host.calls, [1, 1], 'Switch to the target, then call the same API again for its editor path.');
  assert.equal(host.state.menuType, 'character_edit');
}
{
  const host = makeHost(1);
  const index = await selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.deepEqual(host.calls, [1], 'If the target is already current, one native API call opens its editor.');
  assert.equal(host.state.menuType, 'character_edit');
}
{
  const host = makeHost(0, 'group-1');
  const index = await selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.deepEqual(host.calls, [1, 1], 'A group context must first switch to the target character.');
  assert.equal(host.state.groupId, null);
  assert.equal(host.state.menuType, 'character_edit');
}
{
  const host = makeHost(0);
  await assert.rejects(
    selectCharacterForEditor(host.getContext, 1, 'missing.png', waitImmediately),
    /未能将目标角色切换为当前角色/,
  );
}
console.log('Gallery character-editor navigation API sequence passed runtime tests.');
