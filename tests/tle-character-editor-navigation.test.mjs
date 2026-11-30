import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../development/gallery-home/gallery-home.js', import.meta.url), 'utf8');
const start = source.indexOf('    function getCharacterManagementDrawer()');
const end = source.indexOf('\n\n    const GLOBAL_NAME', start);
assert.ok(start >= 0 && end > start, 'The native drawer and character-editor navigation helpers must exist.');

function makeHost(initialIndex, options = {}) {
  const state = {
    characterId: initialIndex,
    groupId: options.groupId ?? null,
    menuType: 'recent',
    nameValue: '',
    drawerOpen: options.drawerInitiallyOpen === true,
    drawerVisible: options.drawerInitiallyOpen === true,
    panelVisibility: options.initialPanelVisibility || '',
    characters: [
      { avatar: 'other.png', name: 'Other' },
      { avatar: 'target.png', name: 'Target' },
    ],
  };
  const calls = [];
  let headerClicks = 0;
  let toggleClicks = 0;
  let headerVisibilityAtClick = null;
  const rect = visible => visible
    ? { left: 0, right: 420, top: 0, bottom: 700, width: 420, height: 700 }
    : { left: 1024, right: 1024, top: 0, bottom: 0, width: 0, height: 0 };
  const drawerPanel = {
    classList: { contains(name) { return name === 'openDrawer' && state.drawerOpen; } },
    getBoundingClientRect() { return rect(state.drawerOpen && state.drawerVisible); },
  };
  const nameField = { get value() { return state.nameValue; } };
  const editPanel = {
    getBoundingClientRect() { return rect(state.drawerOpen && state.drawerVisible); },
    contains(node) { return node === nameField; },
  };
  const rightPanel = {
    style: {
      get visibility() { return state.panelVisibility; },
      set visibility(value) { state.panelVisibility = value; },
    },
    dataset: { get menuType() { return state.menuType; } },
    closest(selector) { return options.drawerAvailable === false || selector !== '.drawer' ? null : drawer; },
    getBoundingClientRect() { return rect(state.drawerOpen && state.drawerVisible); },
  };
  const toggle = {
    click() {
      toggleClicks++;
      state.drawerOpen = !state.drawerOpen;
      state.drawerVisible = options.drawerVisibleOnOpen !== false && state.drawerOpen;
    },
  };
  const drawer = {
    querySelector(selector) {
      if (selector === ':scope > .drawer-toggle') return toggle;
      if (selector === ':scope > .drawer-content') return drawerPanel;
      return null;
    },
  };
  const context = {
    get characterId() { return state.characterId; },
    get groupId() { return state.groupId; },
    get characters() { return state.characters; },
    async selectCharacterById(index, selectOptions) {
      calls.push({ index, options: selectOptions, drawerOpenAtStart: state.drawerOpen, panelVisibilityAtStart: state.panelVisibility });
      if (state.groupId != null || String(state.characterId) !== String(index)) {
        state.characterId = index;
        state.groupId = null;
        state.menuType = 'recent';
        state.nameValue = '';
        // ST 1.19.0 clearChat() and TT 2.4.0 resetChatSurfaceView()
        // reset the chat surface, not the outer .drawer container.
      } else if (selectOptions?.switchMenu !== false) {
        state.menuType = 'character_edit';
        state.nameValue = state.characters[index].name;
      }
    },
  };
  const nativeHeader = {
    click() {
      headerClicks++;
      headerVisibilityAtClick = state.panelVisibility;
      state.menuType = 'character_edit';
      state.nameValue = state.characters[state.characterId].name;
    },
  };
  const sandbox = {
    window: {
      innerWidth: 1024,
      innerHeight: 768,
      getComputedStyle(element) {
        const visible = state.drawerOpen && state.drawerVisible;
        const panelHidden = (element === rightPanel || element === editPanel) && state.panelVisibility === 'hidden';
        return { display: visible ? 'block' : 'none', visibility: panelHidden ? 'hidden' : 'visible', opacity: '1' };
      },
    },
    document: {
      getElementById(id) {
        if (id === 'rm_button_selected_ch') return options.headerAvailable === false ? null : nativeHeader;
        if (id === 'right-nav-panel') return rightPanel;
        if (id === 'rm_ch_create_block') return editPanel;
        if (id === 'character_name_pole') return nameField;
        return null;
      },
    },
  };
  vm.runInNewContext(source.slice(start, end).trim()
    + '\nthis.__selectCharacterForEditor = selectCharacterForEditor;', sandbox);
  return {
    state, calls, getContext: () => context,
    headerClickCount: () => headerClicks,
    headerVisibilityAtClick: () => headerVisibilityAtClick,
    toggleClickCount: () => toggleClicks,
    selectCharacterForEditor: sandbox.__selectCharacterForEditor,
  };
}

const waitImmediately = async predicate => predicate();

{
  const host = makeHost(0);
  const index = await host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.equal(host.calls.length, 1, 'Changing character uses one native selection call only.');
  assert.equal(host.calls[0].drawerOpenAtStart, true,
    'The outer drawer is already open when the native character switch starts.');
  assert.equal(host.calls[0].panelVisibilityAtStart, 'hidden',
    'The default management screen is concealed during chat loading.');
  assert.equal(host.headerVisibilityAtClick(), 'hidden',
    'The native editor form is populated before the panel is revealed.');
  assert.equal(host.state.panelVisibility, '', 'The original panel visibility is restored after editor readiness.');
  assert.equal(host.toggleClickCount(), 1, 'The closed outer drawer is opened exactly once.');
  assert.equal(host.headerClickCount(), 1, 'The native selected-character header runs after the drawer opens.');
  assert.equal(host.state.drawerOpen, true);
  assert.equal(host.state.menuType, 'character_edit');
  assert.equal(host.state.nameValue, 'Target');
}
{
  const host = makeHost(1, { drawerInitiallyOpen: true });
  const index = await host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.equal(host.calls.length, 0, 'An already-selected target does not reload its chat.');
  assert.equal(host.toggleClickCount(), 0, 'An already-open drawer must not be toggled closed.');
  assert.equal(host.headerClickCount(), 1);
  assert.equal(host.headerVisibilityAtClick(), 'hidden');
  assert.equal(host.state.panelVisibility, '');
  assert.equal(host.state.drawerOpen, true);
}
{
  const host = makeHost(0, { groupId: 'group-1' });
  const index = await host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.equal(host.calls.length, 1);
  assert.equal(host.state.groupId, null);
  assert.equal(host.toggleClickCount(), 1);
  assert.equal(host.headerVisibilityAtClick(), 'hidden');
  assert.equal(host.state.panelVisibility, '');
  assert.equal(host.state.drawerOpen, true);
  assert.equal(host.state.menuType, 'character_edit');
}
{
  const host = makeHost(0, { headerAvailable: false });
  const index = await host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately);
  assert.equal(index, 1);
  assert.equal(host.calls.length, 2, 'The native switchMenu API remains a compatibility fallback.');
  assert.equal(host.calls[1].options.switchMenu, true);
  assert.equal(host.calls[1].panelVisibilityAtStart, 'hidden');
  assert.equal(host.state.panelVisibility, '');
  assert.equal(host.toggleClickCount(), 1, 'The drawer opens before the fallback editor selection.');
  assert.equal(host.state.drawerOpen, true);
  assert.equal(host.state.menuType, 'character_edit');
}
{
  const host = makeHost(0);
  await assert.rejects(
    host.selectCharacterForEditor(host.getContext, 1, 'missing.png', waitImmediately),
    /角色列表中已找不到目标角色/,
  );
}
{
  const host = makeHost(1, { drawerVisibleOnOpen: false });
  await assert.rejects(
    host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately),
    /角色管理抽屉未能展开/,
  );
  assert.equal(host.state.drawerOpen, true);
  assert.equal(host.state.panelVisibility, '', 'A failed drawer open restores the original panel visibility.');
  assert.equal(host.headerClickCount(), 0, 'A hidden drawer must never be treated as an opened editor.');
}
{
  const host = makeHost(1, { drawerAvailable: false });
  await assert.rejects(
    host.selectCharacterForEditor(host.getContext, 1, 'target.png', waitImmediately),
    /未找到酒馆原生角色管理抽屉/,
  );
  assert.equal(host.state.panelVisibility, '');
}
console.log('Gallery native drawer visibility, role selection and editor navigation tests passed.');
