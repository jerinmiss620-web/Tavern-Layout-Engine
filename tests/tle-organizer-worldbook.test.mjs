import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { isNonMainBranch } from './helpers/core-test-context.mjs';

if (isNonMainBranch()) {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const catalog = read('runtime/core/resource-catalog.js');
  const management = read('runtime/core/resource-management.js');
  const workspace = read('runtime/features/organizer/resource-workspace.js');
  const resourceStyles = read('runtime/features/organizer/resource-styles.js');
  const runtimePackageManifest = JSON.parse(read('runtime/packages.json'));
  const organizerPackage = runtimePackageManifest.packages.find(item => item.id === 'organizer');
  const organizerEntry = read('runtime/features/organizer/entry.js');
  assert.ok(organizerPackage, 'runtime package manifest includes Organizer');
  assert.ok(organizerEntry.includes("version: '" + organizerPackage.version + "'"),
    'Organizer entry definition version must match runtime/packages.json');

  assert.ok(catalog.includes('function buildWorldInfoCatalog('));
  assert.ok(catalog.includes("JSON.stringify(['world_info', name])"));
  assert.ok(catalog.includes("JSON.stringify(['world_info', optionValue])"));
  assert.ok(catalog.includes('全局启用'));
  assert.ok(catalog.includes('主要绑定：'));
  assert.ok(catalog.includes('额外绑定：'));
  assert.ok(catalog.includes('遗留角色绑定：'));
  assert.ok(catalog.includes('疑似孤儿'));
  assert.ok(catalog.includes('含遗留关联'));
  assert.ok(catalog.includes('尚有 '));
  assert.ok(catalog.includes('function quickManagerCatalog('));
  assert.ok(catalog.includes('function scanWorldInfoBindings('));

  assert.ok(workspace.includes("function matchesWorldInfoFilter(item, filter = worldInfoFilter)"));
  assert.ok(workspace.includes("['all', '全部']"));
  assert.ok(workspace.includes("['bound', '已绑定']"));
  assert.ok(workspace.includes("['unbound', '未绑定']"));
  assert.ok(workspace.includes("['global', '全局启用']"));
  assert.ok(workspace.includes("['orphan', '疑似孤儿']"));
  const worldFilterRule = resourceStyles.split('.tle-worldbook-filter {')[1]?.split('}')[0] || '';
  assert.match(worldFilterRule, /border-radius: 999px/);
  assert.equal(/(?:^|[;\s])(?:color|background)\s*:/.test(worldFilterRule), false,
    'World Info filter pills inherit native Tavern button colors');
  const selectedWorldFilterIndex = resourceStyles.indexOf('.tle-worldbook-filter[aria-pressed=');
  const selectedWorldFilterRule = selectedWorldFilterIndex >= 0
    ? resourceStyles.slice(selectedWorldFilterIndex, resourceStyles.indexOf('}', selectedWorldFilterIndex))
    : '';
  assert.match(selectedWorldFilterRule, /color-mix/);
  assert.equal(/(?:^|[;\s])(?:color|background)\s*:/.test(selectedWorldFilterRule), false,
    'selected state uses a restrained theme-derived border without bright text or fill');
  assert.ok(workspace.includes("resourceCatalog.scanWorldInfo"));
  assert.ok(workspace.includes("data-action=\"scan-world-info\""));
  assert.ok(workspace.includes("resourceManagement.deleteQuickResources(category, chosen, { signal })"));

  // The resource-management service now owns extra-link cleanup, persistence,
  // rollback on failed native deletion, and the native World Info delete call.
  assert.ok(management.includes("if (id === 'worldInfo')"));
  assert.ok(management.includes('const snapshotExtraLinks = () =>'));
  assert.ok(management.includes('const removeExtraLinks = name =>'));
  assert.ok(management.includes('const persistExtraLinks = async () =>'));
  assert.ok(management.includes('const restoreAndPersist = async snapshot =>'));
  assert.ok(management.includes('await native.deleteWorldInfo(name)'));
  assert.ok(management.includes('const restoreWarning = changed ? await restoreAndPersist(snapshot) :'));

  console.log('Organizer Core API v3 World Info checks passed: global/primary/extra/orphan bindings, unloaded-card scan, extra-link cleanup, persistence and rollback.');
} else {
  const source = readFileSync(new URL('../development/organizer/TLE.js', import.meta.url), 'utf8');
  new vm.Script(source, { filename: 'development/organizer/TLE.js' });
  
  function extractFunction(name, nextMarker) {
    const start = source.indexOf('  function ' + name + '(');
    const end = source.indexOf(nextMarker, start);
    assert.ok(start >= 0, 'missing function: ' + name);
    assert.ok(end > start, 'missing end marker after: ' + name);
    return source.slice(start, end).trim();
  }
  
  const matchesWorldInfoFilter = vm.runInNewContext(
    '(' + extractFunction('matchesWorldInfoFilter', '  function buildWorldInfoCatalog') + ')'
  );
  const buildWorldInfoCatalog = vm.runInNewContext(
    '(' + extractFunction('buildWorldInfoCatalog', '  function removeWorldInfoExtraLinks') + ')'
  );
  const removeWorldInfoExtraLinks = vm.runInNewContext(
    '(' + extractFunction('removeWorldInfoExtraLinks', '  // Match Theme Manager') + ')'
  );
  
  const organizerToggleSandbox = {
    state: {
      organizerPanel: {
        classList: {
          values: new Set(['closedDrawer']),
          contains(name) { return this.values.has(name); },
          toggle(name, force) {
            if (force) this.values.add(name);
            else this.values.delete(name);
          },
        },
        setAttribute(name, value) { this.attributes ||= {}; this.attributes[name] = value; },
      },
      organizerEntry: {
        querySelector(selector) { return selector.includes('.drawer-icon') ? organizerToggleSandbox.icon : organizerToggleSandbox.toggle; },
      },
      globalSearchOpen: false,
      mobileNav: { open: false },
      destroyed: false,
    },
    toggle: { setAttribute(name, value) { this.attributes ||= {}; this.attributes[name] = value; } },
    icon: { classList: { values: new Set(['closedIcon']), contains(name) { return this.values.has(name); }, toggle(name, force) { if (force) this.values.add(name); else this.values.delete(name); } } },
    quickPanel: null,
    managerOpens: 0,
    nativeDrawerCloses: 0,
    closeGlobalSearch: () => { organizerToggleSandbox.state.globalSearchOpen = false; },
    closeQuickPanel: () => { throw new Error('unexpected quick-panel close while opening Organizer'); },
    closeMobileNativeDrawers: () => { organizerToggleSandbox.nativeDrawerCloses++; },
    setPanelOpen: () => {},
    openQuickGroupManager: () => { organizerToggleSandbox.managerOpens++; },
    HOST_WIN: { requestAnimationFrame(callback) { callback(); } },
    isMobileViewport() { return false; },
    setMobileNavOpen() {},
  };
  organizerToggleSandbox.syncOrganizerIconState = vm.runInNewContext(
    '(' + extractFunction('syncOrganizerIconState', '  function setOrganizerDrawerOpen') + ')',
    organizerToggleSandbox,
  );
  const setOrganizerDrawerOpen = vm.runInNewContext(
    '(' + extractFunction('setOrganizerDrawerOpen', '  function toggleOrganizerDrawer') + ')',
    organizerToggleSandbox,
  );
  const toggleOrganizerDrawer = vm.runInNewContext(
    '(' + extractFunction('toggleOrganizerDrawer', '  function setPanelOpen') + ')',
    { state: organizerToggleSandbox.state, setOrganizerDrawerOpen },
  );
  toggleOrganizerDrawer();
  assert.equal(organizerToggleSandbox.state.organizerPanel.classList.contains('openDrawer'), true);
  assert.equal(organizerToggleSandbox.state.organizerPanel.classList.contains('closedDrawer'), false);
  assert.equal(organizerToggleSandbox.state.organizerPanel.attributes['aria-hidden'], 'false');
  assert.equal(organizerToggleSandbox.toggle.attributes['aria-expanded'], 'true');
  assert.equal(organizerToggleSandbox.icon.classList.contains('openIcon'), true);
  assert.equal(organizerToggleSandbox.icon.classList.contains('closedIcon'), false);
  assert.equal(organizerToggleSandbox.managerOpens, 1);
  assert.equal(organizerToggleSandbox.nativeDrawerCloses, 1);
  toggleOrganizerDrawer();
  assert.equal(organizerToggleSandbox.state.organizerPanel.classList.contains('openDrawer'), false);
  assert.equal(organizerToggleSandbox.state.organizerPanel.classList.contains('closedDrawer'), true);
  assert.equal(organizerToggleSandbox.state.organizerPanel.attributes['aria-hidden'], 'true');
  assert.equal(organizerToggleSandbox.toggle.attributes['aria-expanded'], 'false');
  assert.equal(organizerToggleSandbox.icon.classList.contains('openIcon'), false);
  assert.equal(organizerToggleSandbox.icon.classList.contains('closedIcon'), true);
  
  const organizerClosePanel = {
    classList: {
      values: new Set(['openDrawer']),
      contains(name) { return this.values.has(name); },
      toggle(name, force) {
        if (force) this.values.add(name);
        else this.values.delete(name);
      },
    },
    setAttribute(name, value) { this.attributes ||= {}; this.attributes[name] = value; },
  };
  const organizerCloseSandbox = {
    state: {
      organizerPanel: organizerClosePanel,
      organizerEntry: { querySelector: selector => selector.includes('.drawer-icon') ? organizerCloseSandbox.icon : ({ setAttribute() {} }) },
      globalSearchOpen: false,
      mobileNav: { open: false },
      destroyed: false,
    },
    icon: { classList: { values: new Set(['openIcon']), contains(name) { return this.values.has(name); }, toggle(name, force) { if (force) this.values.add(name); else this.values.delete(name); } } },
    quickPanel: { embedded: true, module: 'groups', node: organizerClosePanel },
    closeQuickPanel: () => { organizerCloseSandbox.quickPanel = null; organizerCloseSandbox.managerCloses++; },
    managerCloses: 0,
    closeGlobalSearch() {},
    closeMobileNativeDrawers() {},
    setPanelOpen() {},
    openQuickGroupManager() {},
    HOST_WIN: { requestAnimationFrame(callback) { callback(); } },
    isMobileViewport() { return false; },
    setMobileNavOpen() {},
  };
  organizerCloseSandbox.syncOrganizerIconState = vm.runInNewContext(
    '(' + extractFunction('syncOrganizerIconState', '  function setOrganizerDrawerOpen') + ')',
    organizerCloseSandbox,
  );
  const closeOrganizerDrawer = vm.runInNewContext(
    '(' + extractFunction('setOrganizerDrawerOpen', '  function toggleOrganizerDrawer') + ')',
    organizerCloseSandbox,
  );
  closeOrganizerDrawer(false);
  assert.equal(organizerClosePanel.classList.contains('openDrawer'), false);
  assert.equal(organizerClosePanel.classList.contains('closedDrawer'), true);
  assert.equal(organizerClosePanel.attributes['aria-hidden'], 'true');
  assert.equal(organizerCloseSandbox.icon.classList.contains('openIcon'), false);
  assert.equal(organizerCloseSandbox.icon.classList.contains('closedIcon'), true);
  assert.equal(organizerCloseSandbox.managerCloses, 1);
  
  const worldNames = ['Global', 'Primary', 'Extra', 'Orphan', 'Mixed', 'Unbound'];
  const select = {
    options: worldNames.map((name, index) => ({ textContent: name, value: String(index) })),
  };
  const catalog = buildWorldInfoCatalog(
    worldNames,
    {
      characters: [
        { name: 'Char A', avatar: 'char-a.png', data: { extensions: { world: 'Primary' } } },
        { name: 'Char B', avatar: 'char-b.png', data: { extensions: { world: '' } } },
      ],
    },
    {
      globalSelect: ['Global'],
      charLore: [
        { name: 'char-b', extraBooks: ['Extra', 'Mixed'] },
        { name: 'deleted-card', extraBooks: ['Orphan', 'Mixed'] },
      ],
    },
    ['Global'],
    select,
  );
  
  const byName = new Map(catalog.entries.map(entry => [entry.value, entry]));
  assert.equal(catalog.meta.totalCharacters, 2);
  assert.equal(catalog.meta.unloadedCount, 0);
  assert.equal(byName.get('Global').statusLabel, '未绑定');
  assert.equal(byName.get('Global').binding.bound, false);
  assert.equal(byName.get('Global').binding.global, true);
  assert.match(byName.get('Global').detail, /全局启用/);
  assert.equal(matchesWorldInfoFilter(byName.get('Global'), 'bound', 0), false);
  assert.equal(matchesWorldInfoFilter(byName.get('Global'), 'unbound', 0), true);
  assert.equal(matchesWorldInfoFilter(byName.get('Global'), 'global', 0), true);
  assert.equal(matchesWorldInfoFilter(byName.get('Global'), 'orphan', 0), false);
  assert.equal(byName.get('Primary').statusLabel, '已绑定');
  assert.equal(byName.get('Primary').binding.bound, true);
  assert.equal(matchesWorldInfoFilter(byName.get('Primary'), 'bound', 0), true);
  assert.equal(matchesWorldInfoFilter(byName.get('Primary'), 'unbound', 0), false);
  assert.equal(matchesWorldInfoFilter(byName.get('Primary'), 'global', 0), false);
  assert.match(byName.get('Primary').detail, /主要绑定：Char A/);
  assert.equal(byName.get('Extra').statusLabel, '已绑定');
  assert.equal(matchesWorldInfoFilter(byName.get('Extra'), 'bound', 0), true);
  assert.match(byName.get('Extra').detail, /额外绑定：Char B/);
  assert.equal(byName.get('Orphan').statusLabel, '疑似孤儿');
  assert.equal(matchesWorldInfoFilter(byName.get('Orphan'), 'orphan', 0), true);
  assert.equal(matchesWorldInfoFilter(byName.get('Orphan'), 'unbound', 0), false);
  assert.match(byName.get('Orphan').detail, /遗留角色绑定：deleted-card/);
  assert.equal(byName.get('Mixed').statusLabel, '含遗留关联');
  assert.equal(matchesWorldInfoFilter(byName.get('Mixed'), 'orphan', 0), true);
  assert.equal(matchesWorldInfoFilter(byName.get('Mixed'), 'bound', 0), true);
  assert.match(byName.get('Mixed').detail, /Char B/);
  assert.match(byName.get('Mixed').detail, /deleted-card/);
  assert.equal(byName.get('Unbound').statusLabel, '未绑定');
  assert.equal(matchesWorldInfoFilter(byName.get('Unbound'), 'unbound', 0), true);
  assert.equal(matchesWorldInfoFilter(byName.get('Unbound'), 'global', 0), false);
  assert.match(byName.get('Unbound').detail, /可能是独立世界书/);
  assert.equal(byName.get('Global').key, JSON.stringify(['world_info', 'Global']));
  assert.equal(byName.get('Global').legacyKey, JSON.stringify(['world_info', '0']));
  assert.equal(byName.get('Global').selectValue, '0');
  
  const shallowCatalog = buildWorldInfoCatalog(
    ['Orphan'],
    { characters: [{ name: 'Char C', avatar: 'char-c.png', shallow: true }] },
    { charLore: [{ name: 'deleted-card', extraBooks: ['Orphan'] }] },
    [],
    { options: [{ textContent: 'Orphan', value: '0' }] },
  );
  assert.equal(shallowCatalog.meta.unloadedCount, 1);
  assert.equal(shallowCatalog.entries[0].statusLabel, '待核对');
  assert.match(shallowCatalog.entries[0].detail, /1 张角色卡未加载/);
  assert.notEqual(shallowCatalog.entries[0].statusLabel, '疑似孤儿');
  assert.equal(matchesWorldInfoFilter(shallowCatalog.entries[0], 'orphan', 1), false);
  assert.equal(matchesWorldInfoFilter(shallowCatalog.entries[0], 'unbound', 1), false);
  
  const worldInfoForCleanup = {
    charLore: [
      { name: 'current-card', extraBooks: ['Target', 'Keep'] },
      { name: 'deleted-card', extraBooks: ['Target'] },
      { name: 'other-card', extraBooks: ['Keep'] },
    ],
  };
  assert.equal(removeWorldInfoExtraLinks(worldInfoForCleanup, 'Target'), true);
  assert.deepEqual(worldInfoForCleanup.charLore, [
    { name: 'current-card', extraBooks: ['Keep'] },
    { name: 'other-card', extraBooks: ['Keep'] },
  ]);
  assert.equal(removeWorldInfoExtraLinks(worldInfoForCleanup, 'Missing'), false);
  
  const migrationSource = extractFunction('migrateQuickWorldInfoGroupAssignments', '  function quickWorldInfoSelectItems');
  const groupData = {
    assignments: {
      worldInfo: {
        [JSON.stringify(['world_info', '0'])]: 'Favorites',
        [JSON.stringify(['world_info', '2'])]: 'Archive',
      },
    },
  };
  let savedData = null;
  const migrateGroups = vm.runInNewContext('(' + migrationSource + ')', {
    readQuickGroups: () => groupData,
    saveQuickGroups: value => { savedData = JSON.parse(JSON.stringify(value)); },
    console: { warn() {} },
  });
  migrateGroups([
    { legacyKey: JSON.stringify(['world_info', '0']), key: JSON.stringify(['world_info', 'Global']) },
    { legacyKey: JSON.stringify(['world_info', '2']), key: JSON.stringify(['world_info', 'Extra']) },
  ]);
  assert.equal(savedData.assignments.worldInfo[JSON.stringify(['world_info', 'Global'])], 'Favorites');
  assert.equal(savedData.assignments.worldInfo[JSON.stringify(['world_info', 'Extra'])], 'Archive');
  assert.equal(Object.hasOwn(savedData.assignments.worldInfo, JSON.stringify(['world_info', '0'])), false);
  
  assert.ok(source.includes("organizerEntry: 'tle-organizer-entry'"));
  assert.ok(source.includes("organizerPanel: 'tle-organizer-panel'"));
  assert.ok(source.includes('state.organizerEntry = organizerEntry'));
  assert.ok(source.includes("organizerEntry.className = 'drawer'"), 'Organizer must be the tenth native-shaped drawer');
  assert.ok(source.includes("organizerToggle.className = 'drawer-toggle interactable'"));
  assert.ok(source.includes("organizerIcon.className = 'drawer-icon fa-solid fa-layer-group interactable closedIcon'"));
  assert.ok(source.includes("panel.className = 'drawer-content closedDrawer'"), 'Organizer must own its drawer-content');
  assert.ok(source.includes('state.organizerEntry?.appendChild(panel)'), 'Organizer owns its independent resource panel');
  assert.ok(source.includes('holder.insertBefore(state.organizerEntry, organizerPosition)'), 'Organizer must be positioned after the nine native drawers');
  assert.ok(source.includes("panel.className = 'tle-global-search-overlay'"), 'Global search must remain its own modal overlay');
  assert.ok(source.includes('z-index: 10090'), 'Global search modal must retain its scrim layer');
  assert.ok(source.includes('HOST_DOC.body.appendChild(panel)'), 'Global search modal must be independent from the Organizer drawer');
  assert.ok(source.includes('data-search-organizer-jump'), 'Global search modal must link to Organizer');
  assert.ok(source.includes('function createOrganizerPanel()'));
  assert.ok(source.includes("organizerToggle.addEventListener('click', event =>"), 'Organizer must own its click activation');
  assert.ok(source.includes('      toggleOrganizerDrawer();'), 'Organizer icon clicks must invoke the explicit toggle controller');
  assert.ok(source.includes('      setPanelOpen(false);'), 'Opening Organizer must close the TLE control panel');
  assert.ok(source.includes('function setOrganizerDrawerOpen(open)'), 'Organizer must explicitly toggle its drawer classes');
  assert.ok(source.includes("panel.classList.toggle('openDrawer', expanded)"));
  assert.ok(source.includes("panel.classList.toggle('closedDrawer', !expanded)"));
  assert.equal(source.includes('#tle-organizer-panel .tle-search-surface'), false, 'Organizer must not have a nested visual shell');
  assert.equal(source.includes('<div class="tle-search-surface">'), false, 'Only the global-search modal may use the search surface wrapper');
  assert.ok(source.includes("state.organizerPanel.querySelector('.tle-search-field')"), 'Organizer has its own resource filter field');
  assert.ok(source.includes('const available = globalSearchEnabled;'));
  assert.ok(source.includes('if (!globalSearchEnabled || !state.globalSearchPanel) return;'));
  assert.ok(source.includes('body[data-tle-nav="icons"]'));
  assert.ok(source.includes('tle-organizer-entry'));
  assert.ok(source.includes('<button id="${ID.searchToggle}" class="tle-workspace-icon-button"'), 'The original global-search header button must be restored');
  assert.ok(source.includes('function matchesWorldInfoFilter'));
  assert.equal(source.includes('setGlobalSearchView'), false, 'Global search and Organizer must not share a tabbed view');
  assert.ok(source.includes("const viewTabs = quickNode('div', 'tle-organizer-tabs');"), 'Organizer may own local resource/find-replace tabs');
  assert.ok(source.includes("const organizerHeading = state.organizerPanel.querySelector('.tle-search-heading');"), 'Organizer tabs must attach to the Organizer heading');
  assert.ok(source.includes("organizerHeading?.insertBefore(viewTabs, headingTools);"), 'Organizer tabs must remain inside Organizer, not the global-search modal');
  assert.equal(source.includes("state.globalSearchPanel?.querySelector('.tle-organizer-tabs')"), false, 'Global search must not host Organizer tabs');
  assert.equal(source.includes('state.organizerEntry.hidden = !available'), false, 'The global-search toggle must not hide Organizer');
  assert.ok(source.includes('tle-worldbook-filter-bar'));
  assert.ok(source.includes('全局启用'));
  assert.ok(source.includes('疑似孤儿'));
  assert.ok(source.includes("title: item.id === 'worldInfo' ? '世界书'"), "Worldbook catalog labels must distinguish the global World Info entry");
  assert.ok(source.includes("id: 'worldInfo', title: '全局世界书'"));
  assert.ok(source.includes('function quickManagerCatalog'));
  const managerStart = source.indexOf('  async function openQuickGroupManager(trigger)');
  const managerEnd = source.indexOf('  function readFoldConfig()', managerStart);
  assert.ok(managerStart >= 0 && managerEnd > managerStart, 'Organizer manager renderer must be present');
  const managerSource = source.slice(managerStart, managerEnd);
  assert.ok(managerSource.includes("const workspace = quickNode('div', 'tle-organizer-workspace')"));
  assert.ok(managerSource.includes("const categoryPane = quickNode('section', 'tle-organizer-pane tle-organizer-category-pane')"));
  assert.ok(managerSource.includes("const groupPane = quickNode('section', 'tle-organizer-pane tle-organizer-group-pane')"));
  assert.ok(managerSource.includes("const resourcePane = quickNode('section', 'tle-organizer-pane tle-organizer-resource-pane')"));
  assert.ok(managerSource.includes('categoryPane.append(categoryHeading, categoryRow)'), 'First column must contain resource types');
  assert.ok(managerSource.includes('groupPane.append(groupHeader, groupActions, groupEditor, groupFilters)'), 'Second column must contain ungrouped and named groups with always-visible creation');
  assert.ok(managerSource.includes('resourcePane.append(') && managerSource.includes('operations, list, status'), 'Third column must contain resource rows and batch actions');
  assert.ok(managerSource.includes('current.searchWrap = search.parentElement;'), 'Search wrapper must be moved into the resource column');
  assert.ok(managerSource.includes('resourceHeader, resourceSearchRow, worldFilterBar, toolbar, transferConfirm, deleteConfirm'), 'Resource filtering must stay with the resource list');
  assert.ok(source.includes('findReplacePage.append(content.searchRow, content.controls, contentList, contentStatus)'), 'Find/replace search and controls must live in their own tab');
  assert.ok(source.includes('resourcePage.append(workspace)'), 'The three-column resource workspace must remain inside the resource tab');
  assert.ok(source.includes('current.node.insertBefore(searchWrap, current.body)'), 'Closing Organizer must restore the search field to its original shell');
  assert.ok(managerSource.includes("resourceHeading.textContent = QUICK_RESOURCE_MODULES.find(item => item.id === module)?.title"), 'Resource column heading must follow the active type');
  assert.ok(source.includes('grid-template-columns: minmax(138px, .78fr) minmax(168px, .92fr) minmax(360px, 2.3fr)'), 'Desktop Organizer must use three columns');
  assert.ok(source.includes('@media screen and (min-width: 1001px)'), 'Three-column layout must be desktop-only');
  assert.ok(source.includes('@media (max-width: 1000px)'), 'Narrow layouts must return to the single-column flow');
  assert.ok(source.includes('.tle-quick-manager .tle-organizer-workspace,\n      .tle-quick-manager .tle-organizer-pane {\n        display: contents;'), 'Mobile must flatten the desktop panes rather than stack three full-height panels');
  assert.ok(source.includes('overflow-y: auto;\n          padding: 0 2px 2px 0;'), 'Desktop category and group sidebars must own their scroll regions');
  assert.equal(source.includes('groupControlsRow'), false, 'Old horizontal group-control wrapper must be removed');
  assert.ok(source.includes('native.world_names'));
  assert.ok(source.includes('native.selected_world_info'));
  assert.ok(source.includes("JSON.stringify(['world_info', name])"));
  assert.ok(source.includes('native.deleteWorldInfo(entry.value)'));
  assert.ok(source.includes('removeWorldInfoExtraLinks(native.world_info, entry.value)'));
  assert.ok(source.includes('context.unshallowCharacter(pending[index].index)'));
  assert.ok(source.includes('疑似孤儿'));
  
  console.log('TLE organizer/worldbook development checks passed');
  
}
