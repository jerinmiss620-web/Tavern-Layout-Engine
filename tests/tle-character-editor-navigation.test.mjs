import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../development/gallery-home/gallery-home.js', import.meta.url), 'utf8');
const start = source.indexOf('    async function selectCharacterForEditor(');
const end = source.indexOf('\n\n    const GLOBAL_NAME', start);
assert.ok(start >= 0 && end > start, 'The native character-editor navigation helper must exist.');

function makeHost(initialIndex, groupId = null, headerAvailable = true) {
  const state = {
    characterId: initialIndex,
    groupId,
    menuType: 'recent',
    nameValue: '',
    characters: [
      { avatar: 'other.png', name: 'Other' },
      { avatar: 'target.png', name: 'Target' },
    ],
  };
  const calls = [];
  let headerClicks = 0;
  const context = {
    get characterId() { return state.characterId; },
    get groupId() { return state.groupId; },
    get characters() { return state.characters; },
    async selectCharacterById(index, options) {
      calls.push({ index, options });
      if (state.groupId != null || String(state.characterId) !== String(index)) {
        state.characterId = index;
        state.groupId = null;
        state.menuType = 'recent';
      } else if (options?.switchMenu !== false) {
        state.menuType = 'character_edit';
        state.nameValue = state.characters[index].name;
      }
    },
  };
  const nativeHeader = {
    click() {
      headerClicks++;
      state.menuType = 'character_edit';
      state.nameValue = state.characters[state.characterId].name;
    },
  };
  const sandbox = {
    document: {
      getElementById(id) {
        if (id === 'rm_button_selected_ch') return headerAvailable ? nativeHeader : null;
        if (id === 'right-nav-panel') return { dataset: { menuType: state.menuType } };
        if (id === 'rm_ch_create_block') return {};
        if (id === 'character_name_pole') return { value: state.nameValue };
        return null;
      },
    },
  };
  vm.runInNewContext(source.slice(start, end).trim() + '\nthis.__selectCharacterForEditor = selectCharacterForEditor;', sandbox);
  return {
    state, calls, getContext: () => context,
    clickCount: () => headerClicks,
    selectCharacterForEditor: sandbox.__selectCharacterForEditor,
  };
}

const waitImmediately = async predicate => predicate();

{
  const host = makeHost(0);
  const index = await host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.equal(host.calls.length, 1, 'Changing character uses one native selection call only.');
  assert.equal(host.clickCount(), 1, 'The native selected-character button opens the editor.');
  assert.equal(host.state.menuType, 'character_edit');
  assert.equal(host.state.nameValue, 'Target');
}
{
  const host = makeHost(1);
  const index = await host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.equal(host.calls.length, 0, 'An already-selected target does not reload its chat.');
  assert.equal(host.clickCount(), 1, 'The native header directly opens the selected target editor.');
  assert.equal(host.state.menuType, 'character_edit');
}
{
  const host = makeHost(0, 'group-1');
  const index = await host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.equal(host.calls.length, 1, 'A group context is cleared by one native target selection.');
  assert.equal(host.state.groupId, null);
  assert.equal(host.clickCount(), 1);
  assert.equal(host.state.menuType, 'character_edit');
}
{
  const host = makeHost(0, null, false);
  const index = await host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.equal(host.calls.length, 2, 'If the native header is unavailable, the explicit switchMenu API is used as fallback.');
  assert.equal(host.calls[1].options.switchMenu, true);
  assert.equal(host.state.menuType, 'character_edit');
}
{
  const host = makeHost(0);
  await assert.rejects(
    host.selectCharacterForEditor(host.getContext, 1, 'missing.png', waitImmediately),
    /角色列表中已找不到目标角色/,
  );
}
console.log('Gallery native character-editor navigation and fallback tests passed.');
