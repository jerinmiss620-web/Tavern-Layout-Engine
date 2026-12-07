import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { isNonMainBranch } from './helpers/core-test-context.mjs';

if (isNonMainBranch()) {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const manifest = JSON.parse(read('runtime/packages.json'));
  const navigationPackage = manifest.packages.find(item => item.id === 'navigation');
  const organizerPackage = manifest.packages.find(item => item.id === 'organizer');
  const navigationEntry = read('runtime/features/navigation/entry.js');
  const navigation = read('runtime/features/navigation/index.js');
  const workspaceHeader = read('runtime/features/navigation/workspace-header.js');
  const organizerEntry = read('runtime/features/organizer/entry.js');
  const organizer = read('runtime/features/organizer/index.js');
  const resourceWorkspace = read('runtime/features/organizer/resource-workspace.js');
  const resourceCatalog = read('runtime/core/resource-catalog.js');
  const coreSource = read('development/organizer/TLE.js');

  assert.equal(manifest.core_api_version, 3);
  assert.equal(navigationPackage?.entry, 'runtime/features/navigation/entry.js');
  assert.equal(organizerPackage?.entry, 'runtime/features/organizer/entry.js');
  assert.deepEqual(navigationPackage?.dependencies || [], []);
  assert.deepEqual(organizerPackage?.dependencies || [], []);
  assert.ok(navigationEntry.includes("id: 'navigation'"));
  assert.ok(navigationEntry.includes('apiVersion: 3'));
  assert.ok(organizerEntry.includes("id: 'organizer'"));
  assert.ok(organizerEntry.includes('apiVersion: 3'));
  assert.equal(coreSource.includes('moduleKernel'), false,
    'Core API v3 must not retain the legacy Core-owned module graph.');

  // Global Search is owned by Navigation; Organizer registers a separate native Drawer route.
  assert.ok(workspaceHeader.includes('setGlobalSearchEnabled'));
  assert.ok(workspaceHeader.includes('searchButton.hidden = !globalSearchEnabled'));
  assert.ok(workspaceHeader.includes("body.toggleAttribute('data-tle-search-available', globalSearchEnabled)"));
  assert.ok(navigation.includes("id: 'organizer', label: '整理侠', icon: 'fa-solid fa-layer-group'"));
  assert.ok(navigation.includes("routeId: 'organizer', order: 100, placement: 'before-info'"));
  assert.ok(navigation.includes("drawer.id = 'tle-organizer-entry'"));
  assert.ok(navigation.includes("icon.id = 'tle-organizer-toggle'"));
  assert.equal(navigation.includes('globalSearchPanel'), false,
    'Navigation must keep Global Search separate from the Organizer Drawer surface.');

  // Organizer consumes Core services instead of owning host APIs or a second module loader.
  assert.ok(organizer.includes("context.services.get('resource-management')"));
  assert.ok(organizer.includes("context.services.get('resource-catalog')"));
  assert.ok(organizer.includes('createOrganizerResourceView'));
  assert.ok(organizer.includes('createOrganizerWorkspace'));
  assert.ok(resourceWorkspace.includes('const CATEGORIES = Object.freeze(['));
  assert.ok(resourceWorkspace.includes('data-action="manage-groups"'));
  assert.ok(resourceWorkspace.includes('delete-selected-groups'));
  assert.ok(resourceWorkspace.includes('rename-selected-group'));
  assert.ok(resourceWorkspace.includes('resourceCatalog.deleteGroups'));
  assert.ok(resourceWorkspace.includes('resourceCatalog.createGroupBackup'));
  assert.ok(resourceWorkspace.includes('resourceCatalog.normalizeGroupBackup'));
  assert.ok(resourceWorkspace.includes('resourceCatalog.getGroupSummary'));

  // Group persistence and backup remain a Core service with the v2 schema.
  assert.ok(resourceCatalog.includes("const QUICK_GROUP_KEY = 'tle.quickGroups.v2'"));
  for (const method of [
    'function readGroups()',
    'function saveGroups(data)',
    'function deleteGroups(data, moduleId, groupIds)',
    'function normalizeGroupBackup(raw)',
    'function createGroupBackup(data',
    'function getGroupSummary()',
  ]) assert.ok(resourceCatalog.includes(method), 'Resource Catalog must expose ' + method);

  console.log('TLE Core API v3 Organizer boundaries passed: independent Navigation and Organizer packages, native Drawer registration, Core resource services, group persistence and backup.');
} else {
  const plan = JSON.parse(readFileSync('release-plan.json', 'utf8'));
  const stableManifest = JSON.parse(readFileSync('latest.json', 'utf8'));
  const testManifest = JSON.parse(readFileSync('channels/test.json', 'utf8'));
  const hasWorkingSource = existsSync('development/organizer/TLE.js');
  const sourcePath = hasWorkingSource
    ? 'development/organizer/TLE.js'
    : `releases/v${plan.core}/TLE.js`;
  const source = readFileSync(sourcePath, 'utf8');
  const readme = readFileSync('README.md', 'utf8');
  const contentModule = readFileSync('modules/src/organizer-content.js', 'utf8');
  const resourcesModule = readFileSync('modules/src/organizer-resources.js', 'utf8');
  const coreApiStart = source.indexOf('  const api = {\n    modules: moduleKernel,');
  const coreApiEnd = source.indexOf('\n  };', coreApiStart);
  assert.ok(coreApiStart >= 0 && coreApiEnd > coreApiStart, 'Core API object must expose the Module Kernel');
  assert.match(source.slice(coreApiStart, coreApiEnd), /moduleApiVersion: moduleKernel.apiVersion/);
  const actualVersion = source.match(/\/\/ Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/)?.[1];
  const isFeatureBranch = isNonMainBranch();
  // Main remains the development source of truth. When the Test channel carries
  // an unreleased candidate, development Core must match that candidate while
  // the Stable release plan and published Stable artifacts remain unchanged.
  if (!isFeatureBranch) assert.equal(stableManifest.latest_version, plan.core, 'stable manifest and release plan must agree on main');
  if (!isFeatureBranch) {
    assert.ok([testManifest.release.version, plan.core].includes(actualVersion),
      'development Core version must match either the immutable Test candidate or the staged Stable release plan');
  }
  new vm.Script(source, { filename: sourcePath });
  
  const managerStart = source.indexOf('async function openQuickGroupManager(');
  const managerEnd = source.indexOf('const FOLD_STORAGE_KEY', managerStart);
  const manager = source.slice(managerStart, managerEnd);
  const searchStart = source.indexOf('function createGlobalSearch()');
  const organizerStart = source.indexOf('function createOrganizerPanel()', searchStart);
  const railStart = source.indexOf('function createRailControls()', organizerStart);
  const searchMarkup = source.slice(searchStart, organizerStart);
  const organizerMarkup = source.slice(organizerStart, railStart);
  
  assert.ok(managerStart >= 0 && managerEnd > managerStart, 'Organizer resource manager must exist');
  assert.ok(searchStart >= 0 && organizerStart > searchStart && railStart > organizerStart);
  
  // Global Search and Organizer are separate native entry points and surfaces.
  // The original global search remains intact; its only Organizer integration is a direct jump.
  assert.match(source, /function openGlobalSearch\(\)/);
  assert.match(searchMarkup, /panel\.className = 'tle-global-search-overlay'/);
  assert.match(searchMarkup, /<strong class="tle-search-title">全局搜索<\/strong>/);
  assert.match(searchMarkup, /data-search-organizer-jump/);
  assert.match(searchMarkup, /renderGlobalSearchResults\(/);
  assert.match(searchMarkup, /jumpToSearchResult\(/);
  assert.match(searchMarkup, /state\.organizerEntry\?\.querySelector\(':scope > \.drawer-toggle'\)\?\.click\(\)/);
  assert.match(organizerMarkup, /panel\.className = 'drawer-content closedDrawer'/);
  assert.match(organizerMarkup, /class="tle-search-field text_pole flex1"/);
  assert.match(organizerMarkup, /state\.organizerEntry\?\.appendChild\(panel\)/);
  assert.match(source, /organizerEntry\.className = 'drawer'/);
  assert.match(source, /organizerToggle\.setAttribute\('aria-label', '整理侠'\)/);
  assert.match(source, /holder\.insertBefore\(state\.organizerEntry, organizerPosition\)/);
  assert.match(manager, /const search = state\.organizerPanel\.querySelector\('\.tle-search-field'\)/);
  assert.doesNotMatch(manager, /state\.globalSearchPanel|globalSearchView|setGlobalSearchView/);
  assert.match(source, /function setGlobalSearchEnabled\(enabled\)/);
  assert.match(source, /data-tle-setting="global-search"/);
  
  // Group storage keeps the complete schema, including search-only categories,
  // while the visible resource manager only exposes resources with native delete APIs.
  assert.match(source, /const QUICK_GROUP_KEY = 'tle\.quickGroups\.v2'/);
  assert.match(source, /const QUICK_MODULES = INFO_MODULES\.filter\(item => item\.id !== 'characterWorldBook'\)/);
  assert.match(source, /const QUICK_DELETE_MODULES = Object\.freeze\(\{/);
  assert.match(source, /const ORGANIZER_GROUP_MODULES = \[\.\.\.QUICK_MODULES, \{ id: 'backgrounds', title: '背景图片' \}\]/);
  assert.match(source, /const QUICK_RESOURCE_MODULES = ORGANIZER_GROUP_MODULES\.filter\(item => QUICK_DELETE_MODULES\[item\.id\] === true\)/);
  assert.match(source, /for \(const item of ORGANIZER_GROUP_MODULES\) groupsByModule\[item\.id\]/);
  assert.match(source, /backgrounds: true/);
  assert.match(source, /moduleKernel\.getAPI\('organizer\.resources'\)/);
  
  assert.match(source, /function getOrganizerResourcesApi\(\)/);
  assert.match(source, /resources\?\.readGroups/);
  assert.match(source, /resources\?\.saveGroups/);
  assert.match(source, /resources\?\.normalizeGroupBackup/);
  assert.match(source, /resources\?\.createGroupBackup/);
  assert.match(source, /resources\?\.getGroupSummary/);
  assert.match(source, /resources\.listBackgrounds\(\{ signal \}\)/);
  
  assert.match(source, /resources\.deleteBackgrounds\(freshDeletable, \{ signal: current\.abort\.signal \}\)/);
  assert.match(resourcesModule, /quickImport|function importScript/);
  assert.match(resourcesModule, /\/api\/backgrounds\/all/);
  assert.match(resourcesModule, /\/api\/backgrounds\/delete/);
  assert.match(resourcesModule, /activeChatBackgroundUrl/);
  assert.match(resourcesModule, /当前聊天使用/);
  assert.match(source, /entry\.disabled === true/);
  assert.match(source, /当前正在使用的背景图片受保护/);
  assert.match(source, /整理侠分组备份/);
  assert.match(source, /全部整理分类/);
  assert.match(manager, /for \(const item of QUICK_RESOURCE_MODULES\)/);
  assert.doesNotMatch(manager, /for \(const item of QUICK_MODULES\) \{\s*const button = quickButton\(item\.title/);
  assert.match(source, /API 连接、接口来源与模型仅允许搜索，不参与分组或删除。/);
  assert.match(source, /正则继续由正则侠管理/);
  assert.match(manager, /const manageGroupsToggle = quickButton\('', \(\) => setGroupManagementMode\(!managingGroups\)/);
  assert.ok(manager.includes("groupActions.append(newGroupToggle, autoGroupButton, manageGroupsToggle, renameGroupButton, deleteGroupsButton)"));
  assert.match(manager, /groupSelection\.hidden = true/);
  assert.match(manager, /groupSelection\.hidden = !managingGroups/);
  assert.ok(manager.includes("manageGroupsToggle.setAttribute('aria-pressed', String(managingGroups))"));
  assert.ok(manager.includes("manageGroupsToggle.title = managingGroups ? '完成分组管理' : '管理分组'"));
  assert.ok(manager.includes("if (icon) icon.className = 'fa-solid fa-folder-open'"));
  assert.doesNotMatch(manager, /icon\.className = managingGroups \? 'fa-solid fa-check'/);
  
  assert.ok(manager.includes("selectedGroupLabel = quickNode('small', '', '当前视图：')"));
  assert.ok(manager.includes("「全部项目」和「未分组」"));
  assert.ok(manager.includes("const renameGroupButton = quickButton('', () => beginRenameGroup(), 'menu_button tle-quick-icon-action')"));
  assert.ok(manager.includes("const deleteGroupsButton = quickButton('', () => beginDeleteGroups(), 'menu_button tle-quick-icon-action')"));
  assert.ok(manager.includes("const renameConfirmButton = quickButton('', () => renameGroup(), 'menu_button tle-quick-icon-action')"));
  assert.ok(manager.includes("renameConfirmIcon = quickNode('i', 'fa-solid fa-check')"));
  assert.ok(manager.includes("const renameCancelButton = quickButton('', () => cancelRenameGroup(), 'menu_button tle-quick-icon-action')"));
  assert.ok(manager.includes("renameCancelIcon = quickNode('i', 'fa-solid fa-xmark')"));
  assert.ok(manager.includes("renameEditor = quickNode('div', 'tle-quick-group-rename-row flex-container alignItemsCenter')"));
  assert.doesNotMatch(manager, /quickButton\('确认重命名'/);
  assert.doesNotMatch(manager, /quickButton\('取消', \(\) => cancelRenameGroup/);
  assert.match(source, /\.tle-quick-manager \.tle-quick-group-rename-row\s*\{[^}]*flex-wrap:\s*nowrap/s);
  assert.ok(manager.includes("renameGroupIcon = quickNode('i', 'fa-solid fa-pen-to-square')"));
  assert.ok(manager.includes("deleteGroupsIcon = quickNode('i', 'fa-solid fa-trash-can')"));
  assert.ok(manager.includes('renameGroupButton.hidden = !managingGroups'));
  assert.ok(manager.includes('deleteGroupsButton.hidden = !managingGroups'));
  assert.ok(manager.includes('勾选 1 个自定义分组后点铅笔重命名；勾选多个后点垃圾桶批量删除'));
  assert.ok(manager.includes('const selectedForRename = currentGroups().filter(group => selectedGroups.has(group.id))'));
  assert.ok(manager.includes('const renameTarget = selectedManagedGroups.length === 1 ? selectedManagedGroups[0] : null'));
  assert.ok(manager.includes('renameGroupButton.disabled = !managingGroups || !renameTarget || busy'));
  assert.ok(manager.includes('const group = groups.find(item => item.id === editingGroupId && selectedGroups.has(item.id))'));
  const renameStart = manager.indexOf('function beginRenameGroup()');
  const renameEnd = manager.indexOf('function cancelRenameGroup()', renameStart);
  assert.ok(renameStart >= 0 && renameEnd > renameStart, 'rename handler must exist');
  assert.ok(!manager.slice(renameStart, renameEnd).includes('viewGroup'), 'rename target must not depend on the current resource view');
  assert.ok(manager.includes('groupSelection.append(groupManagementHint, selectedGroupSummary, renameEditor, groupDeleteConfirm)'));
  assert.ok(manager.includes("const groupDeleteConfirmButton = quickButton('', () => deleteGroups(), 'menu_button tle-quick-icon-action')"));
  assert.ok(manager.includes("groupDeleteConfirmIcon = quickNode('i', 'fa-solid fa-check')"));
  assert.ok(manager.includes("const groupDeleteCancelButton = quickButton('', () => cancelDeleteGroups(), 'menu_button tle-quick-icon-action')"));
  assert.ok(manager.includes("groupDeleteCancelIcon = quickNode('i', 'fa-solid fa-xmark')"));
  assert.ok(manager.includes("groupDeleteActions = quickNode('div', 'flex-container alignItemsCenter tle-quick-group-delete-actions')"));
  assert.doesNotMatch(manager, /quickButton\('确认删除所选分组'/);
  assert.doesNotMatch(manager, /quickButton\('取消', \(\) => cancelDeleteGroups/);
  assert.match(source, /\.tle-quick-manager \.tle-quick-group-delete-actions\s*\{[^}]*flex-wrap:\s*nowrap/s);
  assert.match(manager, /function beginDeleteGroups\(\)/);
  assert.match(manager, /function deleteGroups\(\)/);
  assert.match(manager, /selectedGroups\.add\(group\.id\)/);
  assert.match(manager, /const selectLabel = quickNode\('label', 'tle-quick-filter-select'\)/);
  assert.doesNotMatch(manager, /selectedGroupActions|function deleteGroup\(/);
  assert.match(manager, /function refreshGroupManagement/);
  assert.match(manager, /const managedGroup = groups\.find\(group => group\.id === viewGroup\)/);
  assert.match(manager, /renameInput\.setAttribute\('aria-label', '修改后的分组名称'\)/);
  assert.match(manager, /不会删除其中的资源/);
  assert.match(manager, /项资源将移回「未分组」/);
  assert.match(manager, /button\.dataset\.groupId = filter\.id/);
  assert.match(manager, /menu_button tle-quick-filter/);
  assert.doesNotMatch(manager, /manageTargetName|manageRow|manageButton|groupName/);
  assert.match(manager, /targetSelect\.addEventListener\('change', \(\) => \{\s*targetGroup = targetSelect\.value;\s*render\(\);\s*\}\)/s);
  assert.doesNotMatch(manager, /targetSelect\.addEventListener\('change'[\s\S]*?viewGroup\s*=/);
  assert.match(source, /\.tle-quick-manager \.tle-quick-category-row \.tle-quick-tabs\s*\{[^}]*align-items:\s*flex-start;/s);
  assert.match(source, /\.tle-quick-manager \.tle-quick-category-row \.tle-quick-tabs > button\s*\{[^}]*align-self:\s*flex-start;[^}]*width:\s*auto;/s);
  const categoryButtonRule = source.match(/\.tle-quick-manager \.tle-quick-category-row \.tle-quick-tabs > button\s*\{([^}]*)\}/s)?.[1] || '';
  assert.match(categoryButtonRule, /(^|;)\s*width:\s*auto\s*;/,
    'Desktop category buttons must use their natural width');
  assert.doesNotMatch(categoryButtonRule, /(^|;)\s*width:\s*100%\s*;/,
    'Desktop category buttons must not be forced to fill the entire category column');
  assert.match(manager, /quickButton\('批量删除资源'/);
  
  // Resource deletion is delegated to the host's native operations with safeguards.
  assert.match(manager, /native\.deleteCharacter\(freshChosen\.map\(entry => entry\.value\), \{ deleteChats: false \}\)/);
  assert.match(manager, /native\.deleteWorldInfo\(entry\.value\)/);
  assert.match(manager, /native\.deletePreset\(entry\.label\.trim\(\)\)/);
  assert.match(manager, /\/persona-delete persona=\$\{JSON\.stringify\(String\(entry\.value\)\)\} silent=true/);
  assert.match(manager, /HOST_WIN\.fetch\('\/api\/themes\/delete'/);
  const resourceDeleteStart = manager.indexOf('async function deleteSelectedResources()');
  const resourceDeleteEnd = manager.indexOf('function createGroup()', resourceDeleteStart);
  assert.ok(resourceDeleteStart >= 0 && resourceDeleteEnd > resourceDeleteStart,
    'Organizer native resource deletion flow must be present');
  const resourceDeleteFlow = manager.slice(resourceDeleteStart, resourceDeleteEnd);
  assert.match(resourceDeleteFlow, /const refreshed = await quickManagerCatalog\(module, current\.abort\.signal\)/,
    'Successful theme deletion must refresh the resource list in place');
  assert.doesNotMatch(resourceDeleteFlow, /reloadAfterThemeDelete|location\.reload|window\.location\.reload/,
    'Deleting a UI theme must never schedule a Tavern page reload');
  assert.match(manager, /const isGuiPreset = module === 'preset' \|\| module === 'reasoning'/);
  assert.match(manager, /deleteSelectedButton\.setAttribute\('aria-description', deleteScopeHint\)/);
  assert.doesNotMatch(source, /quickHasActiveConversation|请先退出当前角色或群聊|至少保留一个预设或推理格式/);
  assert.match(source, /GUI 预设是酒馆原生保留项，不能删除/);
  
  // Organizer title actions mount idempotently; the desktop workspace uses three
  // adjacent panes without decorative divider elements or reserved 1px tracks.
  assert.match(manager, /headingTools\.replaceChildren\(themeImportRow, backupRow\)/);
  assert.doesNotMatch(manager, /headingTools\.append\(themeImportRow, backupRow\)/);
  assert.match(manager, /toolbar\.append\(targetSelect\)/);
  assert.match(manager, /groupActions\.append\(newGroupToggle, autoGroupButton, manageGroupsToggle, renameGroupButton, deleteGroupsButton\)/);
  assert.doesNotMatch(manager, /categoryDivider|groupDivider|tle-organizer-divider/);
  assert.match(manager, /categoryPane\.append\(categoryHeading, categoryRow\)/);
  assert.match(manager, /groupPane\.append\(groupHeader, groupActions, groupEditor, groupFilters\)/);
  assert.match(manager, /resourcePane\.append\(\s*resourceHeader, resourceSearchRow, worldFilterBar, toolbar, transferConfirm, deleteConfirm,\s*operations, list, status/);
  assert.match(manager, /resourceSearchRow\.append\(current\.searchWrap\)/);
  assert.match(source, /findReplacePage\.append\(content\.searchRow, content\.controls, contentList, contentStatus\)/,
    'Find/replace controls must live in the separate Organizer tab, not the three-pane resource workspace');
  assert.match(manager, /workspace\.append\(categoryPane, groupPane, resourcePane\)/);
  assert.match(source, /resourcePage\.append\(workspace\)/);
  assert.match(source, /body\.append\(resourcePage, chatFilesPage, findReplacePage\)/,
    'The resource, chat-file, and find/replace pages must remain sibling tabs inside Organizer');
  assert.match(source, /viewTabs\.append\(resourceTab, chatFilesTab, findReplaceTab\)/);
  assert.match(source, /createChatFilesPage/);
  assert.match(source, /chatFilesController\?\.load\?\.\(\)/);
  assert.match(resourcesModule, /async function load\(\)/);
  assert.match(resourcesModule, /async function removeSelected\(\)/);
  assert.match(resourcesModule, /getCurrentChatId/);
  assert.match(resourcesModule, /updateDefaultChatPointer/);
  assert.match(resourcesModule, /removeGalleryChatPin/);
  assert.match(resourcesModule, /CHAT_DELETED/);
  assert.match(resourcesModule, /unshallowCharacter/);
  assert.match(resourcesModule, /deleteCharacterChatByName/);
  assert.match(resourcesModule, /\/api\/chats\/search/);
  assert.match(resourcesModule, /\/api\/chats\/delete/);
  assert.match(source, /grid-template-columns: minmax\(138px, \.78fr\) minmax\(168px, \.92fr\) minmax\(360px, 2\.3fr\)/);
  assert.match(source, /\.tle-quick-manager \.tle-quick-filter-item\s*\{[^}]*width:\s*100%/s);
  assert.match(source, /\.tle-quick-manager \.tle-quick-filter-select\s*\{[^}]*flex:\s*0 0 28px/s);
  assert.match(contentModule, /el\.dataset\.contentDisabled === (?:undefined|void 0)/);
  assert.match(source, /el\.dataset\.contentLockDisabled === undefined/);
  assert.match(source, /\.tle-quick-manager \.tle-organizer-pane-title\s*\{\s*display:\s*block;\s*flex:\s*0 0 auto;\s*width:\s*100%;\s*min-width:\s*0;\s*box-sizing:\s*border-box;\s*\}/,
    'Both Organizer pane titles must fill the width of their own pane');
  assert.doesNotMatch(source, /\.tle-organizer-group-pane\s+\.tle-organizer-pane-title/,
    'Do not give the group heading a separate fixed-width or one-off selector');
  assert.doesNotMatch(source, /tle-organizer-divider|writing-mode:\s*vertical-rl/);
  assert.match(readme, /第三方布局插件兼容性/);
  assert.match(readme, /不保证与第三方布局管理插件同时启用时的兼容性/);
  
  assert.doesNotMatch(source, /function createOrganizerBackgroundTools|function createOrganizerChatFileTools|async function quickBackgroundCatalog|async function loadChatFiles|async function deleteSelectedChatFiles/,
    'Background and chat-file implementation details must not remain embedded in Core.');
  console.log(`TLE Organizer ${actualVersion}: native Organizer drawer, three-pane layout, resource grouping, independent background/chat-file module delegation and content module integration passed.`);
  
}
