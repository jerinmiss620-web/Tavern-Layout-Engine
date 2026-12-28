import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLECoreRuntime } from '../../../runtime/core/index.js';
import { createNavigationModule } from '../../../runtime/features/navigation/index.js';

test('navigation package restyles native Tavern drawers, adds Core routes and restores host DOM on stop', async () => {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div id="top-bar"></div>
    <div id="top-settings-holder">
      <div class="drawer" id="user-settings-button">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="User Settings"><div class="drawer-icon fa-solid fa-user interactable closedIcon"></div></div>
        <div class="drawer-content" id="user-settings-block"></div>
      </div>
      <div class="drawer" id="persona-drawer">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="用户设定管理"></div>
        <div class="drawer-content" id="PersonaManagement"></div>
      </div>
      <div class="drawer" id="ai-config-button">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="AI Response Configuration"><div class="drawer-icon fa-solid fa-sliders"></div></div>
        <div class="drawer-content" id="left-nav-panel"></div>
      </div>
      <div class="drawer" id="sys-settings-button">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="API Connections"><div class="drawer-icon fa-solid fa-plug"></div></div>
        <div class="drawer-content" id="sys-settings-panel"></div>
      </div>
      <div class="drawer" id="advanced-formatting-button">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="Advanced Formatting"><div class="drawer-icon fa-solid fa-sliders"></div></div>
        <div class="drawer-content" id="AdvancedFormatting"></div>
      </div>
      <div class="drawer" id="world-info-button">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="World Info"><div class="drawer-icon fa-solid fa-book"></div></div>
        <div class="drawer-content" id="WorldInfo"></div>
      </div>
      <div class="drawer" id="backgrounds-button">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="Backgrounds"><div class="drawer-icon fa-solid fa-image"></div></div>
        <div class="drawer-content" id="Backgrounds"></div>
      </div>
      <div class="drawer" id="extensions-settings-button">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="Extensions"><div class="drawer-icon fa-solid fa-puzzle-piece"></div></div>
        <div class="drawer-content" id="extensions_settings"></div>
      </div>
      <div class="drawer" id="rightNavHolder">
        <div class="drawer-toggle interactable" role="button" tabindex="0" title="Character Management"><div class="drawer-icon fa-solid fa-users"></div></div>
        <div class="drawer-content" id="right-nav-panel"></div>
      </div>
    </div>
  </body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });
  const win = dom.window;
  win.getThumbnailUrl = (type, file) => 'thumb://' + type + '/' + file;
  Object.defineProperty(win, 'innerWidth', { value: 390, configurable: true });
  win.localStorage.setItem('tle.navigationMode', 'labels');
  win.localStorage.setItem('tle.quickGroups.v2', JSON.stringify({
    schema: 2,
    groupsByModule: {
      persona: [{ id: 'user-identities', name: '身份组', keyword: '', icon: '🪪', collapsed: false }],
    },
    assignments: { persona: { 'persona-b.png': 'user-identities' } },
  }));
  const context = {
    name1: 'Katherine',
    characterId: 0,
    groupId: null,
    characters: [{ avatar: 'alice.png', name: 'Alice', tags: ['comfort'] }],
    groups: [],
    powerUserSettings: {
      personas: { 'persona-a.png': 'User A', 'persona-b.png': 'User B' },
      persona_descriptions: {
        'persona-a.png': { title: 'Primary', description: 'Main identity' },
        'persona-b.png': { title: 'Secondary', description: 'Second identity' },
      },
    },
    extensionSettings: { regex: [{ id: 'global-1', scriptName: 'Global Rule' }] },
    getPresetManager: () => ({
      readPresetExtensionField: ({ path }) => path === 'regex_scripts'
        ? [{ id: 'preset-1', scriptName: 'Preset Rule' }]
        : [],
    }),
  };
  let activePersona = 'persona-a.png';
  const importedPowerUser = context.powerUserSettings;
  const hostAdapter = {
    hostWindow: win,
    hostDocument: win.document,
    getContext: () => context,
    getRequestHeaders: () => ({}),
    getThumbnailUrl: (type, file) => win.getThumbnailUrl(type, file),
    importHostModule: async path => {
      if (path === '/scripts/personas.js') return {
        get user_avatar() { return activePersona; },
        async setUserAvatar(avatar) {
          activePersona = avatar;
          context.name1 = context.powerUserSettings.personas[avatar] || 'User';
        },
      };
      if (path === '/scripts/power-user.js') return { power_user: importedPowerUser };
      if (path === '/script.js') return {
        isGenerating: () => false,
        async selectCharacterById(index) { context.characterId = index; },
        setActiveCharacter() {},
        setActiveGroup() {},
        saveSettingsDebounced() {},
      };
      if (path === '/scripts/group-chats.js') return {
        async openGroupById(id) { context.groupId = id; },
      };
      throw new Error('Unexpected host module: ' + path);
    },
    subscribe() { return () => {}; },
  };
  const chatForClearance = win.document.createElement('div');
  chatForClearance.id = 'chat';
  chatForClearance.innerHTML = '<div class="mes" style="margin-block-start: 5px"></div>';
  chatForClearance.style.cssText = 'display: flex; flex-direction: column; row-gap: 3px; padding-block-start: 12px';
  const clearanceVar = '--tle-floor-zero-padding-base';
  const measuringAttr = 'data-tle-floor-zero-measuring';
  chatForClearance.style.setProperty(clearanceVar, '7px', 'important');
  win.document.body.append(chatForClearance);
  const nativeComputedStyle = win.getComputedStyle.bind(win);
  let clearanceReads = 0;
  win.getComputedStyle = (node, ...args) => {
    if (node === chatForClearance) {
      clearanceReads++;
      assert.ok(node.hasAttribute(measuringAttr), 'disable only the chat-local clearance while reading native geometry');
      assert.equal(win.document.body.hasAttribute(measuringAttr), false, 'never invalidate the entire body for a clearance read');
    }
    return nativeComputedStyle(node, ...args);
  };
  const core = createTLECoreRuntime({
    hostWindow: win, hostDocument: win.document,
    hostAdapter,
    version: '0.3.377',
  });
  let navigation;
  let opened = 0;
  core.register({
    id: 'navigation', version: '1.0.27', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'service:resource-catalog', 'service:quick-ui', 'settings:read', 'settings:write'],
    init(moduleContext) {
      const host = moduleContext.services.get('host');
      const snapshot = host.getNavigationContext();
      assert.deepEqual(snapshot.regex.global, [{ id: 'global-1', scriptName: 'Global Rule' }],
        'Navigation receives the normalized global regex names through Host Service');
      assert.deepEqual(snapshot.regex.preset, [{ id: 'preset-1', scriptName: 'Preset Rule' }],
        'Navigation receives the normalized active-preset regex names through Host Service');
      return createNavigationModule(moduleContext);
    },
  });
  core.register({
    id: 'contributor', version: '1.0.0', apiVersion: 3, enabledByDefault: true,
    permissions: ['service:ui-navigation', 'service:ui-router'],
    init(context) {
      navigation = context.services.get('ui-navigation');
      const router = context.services.get('ui-router');
      const unregisterRoute = router.register('organizer', () => { opened++; });
      const unregisterItem = navigation.register({
        id: 'organizer', label: '整理侠', icon: 'fa-solid fa-layer-group', routeId: 'organizer', order: 100,
      });
      context.onDispose(unregisterItem);
      context.onDispose(unregisterRoute);
    },
  });

  const results = await core.startAll();
  assert.equal(results.every(result => result.status === 'fulfilled'), true);
  const body = win.document.body;
  const nextPaint = () => new Promise(resolve => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
  await nextPaint();
  assert.equal(chatForClearance.style.getPropertyValue(clearanceVar), '12px');
  assert.equal(chatForClearance.style.getPropertyPriority(clearanceVar), '');
  assert.equal(chatForClearance.style.getPropertyValue('--tle-floor-zero-message-margin'), '5px');
  assert.equal(chatForClearance.style.getPropertyValue('--tle-floor-zero-row-gap'), '3px');
  assert.equal(body.style.getPropertyValue(clearanceVar), '', 'geometry variables must not be inherited across the whole body');
  assert.equal(chatForClearance.hasAttribute(measuringAttr), false);
  clearanceReads = 0;
  for (let i = 0; i < 5; i++) {
    const next = win.document.createElement('div');
    next.className = 'mes';
    chatForClearance.replaceChildren(next);
    await nextPaint();
  }
  assert.equal(clearanceReads, 0, 'virtualized resident replacement does not repeat floor-zero measurement');
  chatForClearance.replaceChildren();
  await nextPaint();
  assert.ok(clearanceReads > 0, 'empty chat invalidates clearance');
  const beforeResident = clearanceReads;
  chatForClearance.innerHTML = '<div class="mes"></div>';
  await nextPaint();
  assert.ok(clearanceReads > beforeResident, 'first resident invalidates clearance');
  const beforeResize = clearanceReads;
  win.dispatchEvent(new win.Event('resize'));
  await nextPaint();
  assert.ok(clearanceReads > beforeResize, 'resize still invalidates clearance');
  win.getComputedStyle = nativeComputedStyle;
  // Replacing the chat root restores prior declaration values and priorities,
  // and the replacement is measured with its own native padding.
  const newChat = win.document.createElement('div');
  newChat.id = 'chat';
  newChat.style.paddingBlockStart = '21px';
  newChat.innerHTML = '<div class="mes"></div>';
  chatForClearance.replaceWith(newChat);
  win.dispatchEvent(new win.Event('chat_changed'));
  await nextPaint();
  assert.equal(chatForClearance.style.getPropertyValue(clearanceVar), '7px');
  assert.equal(chatForClearance.style.getPropertyPriority(clearanceVar), 'important');
  assert.equal(newChat.style.getPropertyValue(clearanceVar), '21px');
  newChat.replaceWith(chatForClearance);
  win.dispatchEvent(new win.Event('chat_changed'));
  await nextPaint();
  assert.equal(newChat.style.getPropertyValue(clearanceVar), '');
  assert.equal(chatForClearance.style.getPropertyValue(clearanceVar), '12px');
  const holder = win.document.getElementById('top-settings-holder');
  const personaDrawer = win.document.getElementById('persona-drawer');
  const personaDrawerPanel = win.document.getElementById('PersonaManagement');
  personaDrawer.querySelector('.drawer-toggle').addEventListener('click', () => personaDrawerPanel.classList.toggle('openDrawer'));
  assert.equal(body.dataset.tleV3Nav, 'labels', 'the saved legacy navigation mode is migrated');
  assert.equal(body.dataset.tleNav, 'labels', 'the original navigation style contract is active');
  assert.equal(body.dataset.tleV3Overlay, 'closed', 'mobile overlay starts closed on initial mount');
  assert.equal(body.dataset.tleOverlay, 'closed', 'the rail is hidden before user interaction');
  const initialHamburger = body.querySelector(':scope > #tle-mobile-hamburger[aria-label="展开导航"]');
  assert.ok(initialHamburger, 'the floating hamburger is available immediately');
  assert.equal(initialHamburger.hidden, false);
  initialHamburger.click();
  assert.equal(body.dataset.tleOverlay, 'open', 'the user can still open the navigation');
  assert.ok(win.document.getElementById('tle-v3-navigation-style'));
  // A native outside action must still execute, even if its handler stops bubbling.
  const outside = win.document.createElement('button');
  body.appendChild(outside);
  let outsideClicks = 0;
  outside.addEventListener('click', event => { outsideClicks++; event.stopPropagation(); });
  holder.click();
  assert.equal(body.dataset.tleOverlay, 'open', 'clicking inside the rail keeps it open');
  outside.click();
  assert.equal(outsideClicks, 1, 'outside dismissal never consumes native clicks');
  assert.equal(body.dataset.tleOverlay, 'closed', 'mobile outside click closes the rail');
  assert.equal(initialHamburger.getAttribute('aria-expanded'), 'false');
  initialHamburger.click();
  assert.equal(body.dataset.tleOverlay, 'open');
  const drawerBack = win.document.getElementById('tle-drawer-back');
  assert.ok(drawerBack);
  assert.equal(drawerBack.getAttribute('aria-label'), '返回侧边导航');
  assert.ok(drawerBack.querySelector('.fa-solid.fa-chevron-left'), 'f053 is the requested return glyph');
  assert.equal(drawerBack.classList.contains('menu_button'), false, 'floating return control does not inherit unrelated menu button geometry');
  // Native close uses the actual toggle, without changing the current chat.
  core.getModuleAPI('navigation').setOverlayOpen(false);
  personaDrawerPanel.classList.add('openDrawer');
  drawerBack.click();
  assert.equal(personaDrawerPanel.classList.contains('openDrawer'), false);
  assert.equal(body.dataset.tleOverlay, 'open');
  core.getModuleAPI('navigation').setOverlayOpen(false);
  assert.equal(core.enginePanel.open(), true);
  drawerBack.click();
  assert.equal(core.enginePanel.isOpen, false);
  assert.equal(body.dataset.tleOverlay, 'open', 'Engine Hub returns directly to the navigation');
  core.getModuleAPI('navigation').setOverlayOpen(false);
  personaDrawerPanel.classList.add('openDrawer');
  body.setAttribute('data-tle-external-surface', '');
  drawerBack.click();
  assert.equal(personaDrawerPanel.classList.contains('openDrawer'), true);
  assert.equal(body.dataset.tleOverlay, 'closed');
  body.removeAttribute('data-tle-external-surface');
  personaDrawerPanel.classList.remove('openDrawer');
  core.getModuleAPI('navigation').setOverlayOpen(true);
  const navigationStyle = win.document.getElementById('tle-v3-navigation-style').textContent;
  const stagingSelector = 'body[data-tle-nav]:has(> [data-tle-runtime-root="3"][hidden])';
  assert.ok(navigationStyle.includes(stagingSelector + ' :is(#top-bar#top-bar#top-bar, #top-settings-holder#top-settings-holder#top-settings-holder) {\n  display: none !important;\n  pointer-events: none !important;'));
  const root = body.querySelector(':scope > [data-tle-runtime-root="3"]');
  assert.ok(root);
  root.hidden = true;
  assert.equal(body.matches(stagingSelector), true, 'native rail remains hidden while Core is staged');
  core.activate();
  assert.equal(root.hidden, false);
  assert.equal(body.matches(stagingSelector), false, 'existing activation barrier reveals the finished rail');
  assert.ok(navigationStyle.includes('body[data-tle-nav="info"] #top-settings-holder#top-settings-holder > .tle-sidebar-info {\n  margin-block-start: 12px;\n}'), 'only the information group receives extra separation');
  assert.ok(navigationStyle.includes(`@media screen and (min-width: 1000px) {
  .zoomed_avatar.draggable { z-index: 31 !important; }
}
@media screen and (min-width: 1000px) {
  .zoomed_avatar {
    top: 50dvh;
    --leftPosition: 50dvw !important;
    translate: -50% -50% !important;
    width: max(400px,30dvw);
    height: max(600px,45dvw);
  }
}`), 'the zoomed avatar uses the exact approved desktop-only position and dimensions');
  assert.equal((navigationStyle.match(/\.zoomed_avatar\s*\{/g) || []).length, 1,
    'the navigation stylesheet contains only one desktop zoomed-avatar positioning rule');
  assert.ok(!navigationStyle.includes('left: var(--leftPosition) !important;'),
    'the superseded left override is removed');
  const menuButtonNoWrapStart = navigationStyle.indexOf('[id^="tle-"] .menu_button,');
  const menuButtonNoWrapEnd = navigationStyle.indexOf('}', menuButtonNoWrapStart);
  assert.ok(menuButtonNoWrapStart >= 0 && menuButtonNoWrapEnd > menuButtonNoWrapStart,
    'the navigation shell preserves the shared TLE button-label no-wrap rule');
  const menuButtonNoWrapRule = navigationStyle.slice(menuButtonNoWrapStart, menuButtonNoWrapEnd + 1);
  assert.equal(menuButtonNoWrapRule.slice(menuButtonNoWrapRule.indexOf('{') + 1, -1).trim(), 'white-space: nowrap;',
    'the shared rule constrains button text only and does not change parent flex wrapping');
  assert.ok(menuButtonNoWrapRule.includes('.tle-sidebar-info .menu_button'));
  assert.ok(menuButtonNoWrapRule.includes('.tle-v3-command-dialog .menu_button'));
  assert.ok(navigationStyle.includes('body[data-tle-nav]'), 'the original rail selectors are restored');
  assert.ok(navigationStyle.includes('#tle-workspace-header'), 'the original horizontal header selector is restored');
  assert.ok(navigationStyle.includes('#tle-nav-entry'), 'the original Engine Hub entry selector is restored');
  assert.ok(navigationStyle.includes('--tle-row-preferred: 44px'), 'the original 44px row geometry is restored');
  assert.ok(navigationStyle.includes('#completion_prompt_manager_popup.drawer-content.openDrawer'),
    'the original mobile prompt-editor drawer positioning belongs to Navigation');
  assert.match(navigationStyle, /#sheld#sheld#sheld #chat\s*\{\s*flex: 1 1 0px !important;/, 'chat viewport has no content-derived flex basis');
  assert.match(navigationStyle, /body\[data-tle-compat-structure-repair="true"\] #sheld#sheld#sheld #chat#chat\s*\{[^}]*flex: 1 1 0px !important;/,
    'structure repair must match only "true" and never revert #chat to flex: 1 1 auto');
  assert.doesNotMatch(navigationStyle, /body\[data-tle-compat-structure-repair\]/,
    'structure repair selector must not activate on data-tle-compat-structure-repair="false"');
  assert.doesNotMatch(navigationStyle, /container-(type|name)\s*:/, 'TLE must not override theme container queries');
  assert.ok(navigationStyle.includes('body[data-tle-nav] #chat:not([data-tle-floor-zero-measuring])'),
    'the original ChatSurface floor-zero clearance is part of the Navigation shell');
  assert.ok(navigationStyle.includes('--tle-row-preferred: 36px'),
    'the original mobile rail row sizing is restored');
  const mobileDrawerStart = navigationStyle.indexOf('/* A native mobile Drawer is the active viewport');
  const mobileDrawerEnd = navigationStyle.indexOf('@media', mobileDrawerStart);
  const mobileDrawerStyle = navigationStyle.slice(mobileDrawerStart, mobileDrawerEnd === -1 ? undefined : mobileDrawerEnd);
  assert.ok(mobileDrawerStart > navigationStyle.lastIndexOf('@media (max-width: 1000px)', mobileDrawerStart));
  assert.ok(mobileDrawerStyle.includes('> :not(.drawer:has(> .drawer-content.openDrawer))'));
  assert.match(mobileDrawerStyle, /display: none !important;\s*pointer-events: none !important;/);
  assert.match(mobileDrawerStyle, /width: 100vw !important;[\s\S]*height: 100dvh !important;[\s\S]*visibility: visible !important;[\s\S]*pointer-events: auto !important;/);
  assert.ok(mobileDrawerStyle.includes('#tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer {\n    inset: 0 auto auto 0 !important;\n    width: 100vw !important;\n    height: 100dvh !important;'));
  assert.ok(mobileDrawerStyle.includes('#tle-drawer-back {\n    display: inline-flex !important;'));
  assert.ok(navigationStyle.includes('--tle-rail-width: min(80dvw, calc(100vw - 44px));'),
    'the non-icon mobile navigation rail uses the requested 80dvw default width');
  assert.equal(navigationStyle.includes('min(85dvw'), false,
    'the previous 85dvw mobile width is removed');
  // Issue #133: spacing is owned by the native drawer row, not its toggle/icon.
  assert.ok(navigationStyle.includes('--tle-nav-item-gap: 8px;'), 'icon-only mode retains its original gap');
  assert.ok(navigationStyle.includes(`body[data-tle-nav]:not([data-tle-nav="icons"]) {
  --tle-row-align: flex-start;
  --tle-nav-item-gap: 8px;
  --tle-nav-item-inset: 2px;
}`));
  assert.ok(navigationStyle.includes('gap: var(--tle-nav-item-gap) !important;'));
  assert.ok(navigationStyle.includes(`body[data-tle-nav]:not([data-tle-nav="icons"]) #top-settings-holder#top-settings-holder > .drawer {
  padding-inline-start: var(--tle-nav-item-inset) !important;
}`));
  assert.ok(navigationStyle.includes('padding: calc(var(--tle-rail-top) + 2px) 12px var(--tle-rail-bottom) !important;'));
  assert.deepEqual([...navigationStyle.matchAll(/--tle-nav-item-gap: ([^;]+);/g)].map(match => match[1]), ['8px', '8px']);
  assert.deepEqual([...navigationStyle.matchAll(/--tle-nav-item-inset: ([^;]+);/g)].map(match => match[1]), ['2px'],
    'all non-icon viewports inherit the requested gap and inset without legacy media overrides');
  assert.equal(navigationStyle.includes('#tle-chat-shortcut {'), false, 'Core exclusively owns the return shortcut CSS');
  const header = holder.querySelector('.tle-v3-workspace-header');
  assert.ok(header);
  assert.match(header.querySelector('.tle-v3-header-greeting-label').textContent, /Hello, Katherine/);
  assert.ok(header.querySelector('[aria-label="全局搜索"]'));
  assert.ok(header.querySelector('[aria-label="停靠侧边导航栏"]'));
  const hamburger = header.querySelector('[aria-label="收起导航"]');
  assert.ok(hamburger, 'the mobile hamburger is restored in the rail header');

  const greeting = header.querySelector('.tle-v3-header-greeting');
  assert.equal(greeting.getAttribute('aria-controls'), 'tle-quick-picker');
  greeting.click();
  let personaOverlay = win.document.getElementById('tle-quick-picker');
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.ok(personaOverlay, 'the greeting opens the shared Quick UI picker');
  assert.equal(personaOverlay.dataset.tleQuickPanel, 'persona');
  assert.equal(personaOverlay.dataset.tleOwner, 'navigation');
  assert.equal(body.dataset.tleOverlay, 'open');
  personaOverlay.querySelector('.tle-quick-picker-surface').click();
  assert.equal(body.dataset.tleOverlay, 'open', 'quick picker interaction does not dismiss its underlying rail');
  assert.ok(personaOverlay.querySelector('.tle-quick-picker-surface'));
  assert.equal(personaOverlay.querySelector('.tle-v3-command-dialog'), null,
    'User identity switching does not use the rebuild-only command dialog');
  assert.ok(personaOverlay.querySelector('.scrollableInner'),
    'identity options retain the original independently scrolling list');

  const personaChoice = [...personaOverlay.querySelectorAll('button.tle-quick-option')]
    .find(button => button.textContent.includes('User B'));
  assert.ok(personaChoice, 'the quick User identity picker lists saved personas');
  const identityGroup = personaChoice.closest('details.wide100p');
  assert.ok(identityGroup, 'User identity choices retain their independent resource group');
  assert.equal(identityGroup.querySelector('summary')?.textContent, '🪪 身份组（1）');
  assert.ok(personaOverlay.querySelector('[data-tle-persona-refresh]'), 'the picker retains its manual refresh control');
  assert.ok(personaOverlay.querySelector('[data-tle-persona-jump]'), 'the picker retains its native panel jump control');
  assert.equal(personaChoice.getAttribute('aria-pressed'), 'false');
  assert.equal(personaChoice.querySelector('.tle-quick-avatar img')?.getAttribute('src'),
    'thumb://persona/persona-b.png', 'User quick switch restores the small persona portrait');
  assert.equal(personaChoice.querySelector('.tle-quick-option-copy small')?.textContent,
    '备注：Secondary', 'User quick switch restores the persona remark');
  const currentPersonaChoice = [...personaOverlay.querySelectorAll('button.tle-quick-option')]
    .find(button => button.textContent.includes('User A'));
  assert.equal(currentPersonaChoice?.getAttribute('aria-pressed'), 'true',
    'the active User persona uses the original selected-state contract');

  context.powerUserSettings.personas['persona-c.png'] = 'User C';
  context.powerUserSettings.persona_descriptions['persona-c.png'] = { title: 'New', description: 'New identity' };
  personaOverlay.querySelector('[data-tle-persona-refresh]').click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.ok([...personaOverlay.querySelectorAll('button.tle-quick-option')].some(button => button.textContent.includes('User C')),
    'manual refresh reloads the live persona catalog without closing the picker');
  const refreshedUserBChoice = [...personaOverlay.querySelectorAll('button.tle-quick-option')]
    .find(button => button.textContent.includes('User B'));
  assert.ok(refreshedUserBChoice);
  refreshedUserBChoice.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(activePersona, 'persona-b.png');
  assert.equal(context.name1, 'User B');
  assert.match(header.querySelector('.tle-v3-header-greeting-label').textContent, /Hello, User B/);
  assert.equal(personaOverlay.isConnected, false, 'selecting an identity closes the shared Quick UI panel');
  assert.equal(greeting.getAttribute('aria-expanded'), 'false');

  greeting.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  personaOverlay = win.document.getElementById('tle-quick-picker');
  assert.ok(personaOverlay);
  personaOverlay.querySelector('[data-tle-persona-jump]').click();
  assert.equal(personaOverlay.isConnected, false);
  assert.equal(personaDrawerPanel.classList.contains('openDrawer'), true,
    'the User identity picker can jump to the native Persona Management drawer');
  personaDrawer.querySelector('.drawer-toggle').click();

  // A fresh Tavern context must win over a stale imported power-user object.
  context.powerUserSettings = {
    personas: { 'persona-a.png': 'User A', 'persona-c.png': 'User C' },
    persona_descriptions: {
      'persona-a.png': { title: 'Primary', description: 'Main identity' },
      'persona-c.png': { title: 'New', description: 'New identity', tags: ['Fresh'] },
    },
  };
  greeting.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  personaOverlay = win.document.getElementById('tle-quick-picker');
  const refreshedPersonaChoice = [...personaOverlay.querySelectorAll('button.tle-quick-option')]
    .find(button => button.textContent.includes('User C'));
  assert.ok(refreshedPersonaChoice, 'reopening User quick switch reads newly added personas from the live Tavern context');
  assert.equal([...personaOverlay.querySelectorAll('button.tle-quick-option')]
    .some(button => button.textContent.includes('User B')), false,
    'removed personas disappear when the picker is reopened');

  // Delete an identity after rendering the picker but before the click reaches the host setter.
  delete context.powerUserSettings.personas['persona-c.png'];
  refreshedPersonaChoice.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(activePersona, 'persona-b.png',
    'a persona removed after list rendering is rejected before setUserAvatar');
  assert.ok(personaOverlay.isConnected, 'a stale identity cannot close the picker or apply a deleted value');
  personaOverlay.querySelector('.tle-quick-close')?.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(personaOverlay.isConnected, false);
  greeting.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  personaOverlay = win.document.getElementById('tle-quick-picker');
  assert.equal([...personaOverlay.querySelectorAll('button.tle-quick-option')]
    .some(button => button.textContent.includes('User C')), false,
    'a removed persona stays absent after the next refresh');
  personaOverlay.querySelector('.tle-quick-close')?.click();
  assert.equal(win.document.getElementById('tle-quick-picker'), null);

  const engineHubItem = holder.querySelector(':scope > #tle-nav-entry[data-nav-id="engine-hub"]');
  assert.ok(engineHubItem, 'Core registers the dedicated TLE Engine Hub entry');
  const navigationApi = core.getModuleAPI('navigation');
  assert.ok(navigationApi, 'Core-owned Navigation API is available to Engine Hub controls');
  assert.equal(navigationApi.getStatus().railWidth, 260);
  navigationApi.setRailWidth(300);
  assert.equal(win.document.body.style.getPropertyValue('--layout-nav-info-width'), '300px');
  navigationApi.setGlobalSearchEnabled(false);
  const organizerWithoutSearch = holder.querySelector(':scope > .drawer[data-nav-id="organizer"]');
  assert.ok(organizerWithoutSearch, 'disabling global search must not remove the independent Organizer navigation entry');
  assert.equal(header.querySelector('[aria-label="全局搜索"]').hidden, true);
  organizerWithoutSearch.querySelector(':scope > .drawer-toggle').click();
  assert.equal(opened, 1, 'Organizer remains actionable while global search is disabled');
  navigationApi.setGlobalSearchEnabled(true);
  assert.ok(holder.querySelector('[data-nav-id="organizer"]'));
  navigationApi.setPcHamburgerEnabled(true);
  assert.equal(header.querySelector('[aria-label="收起导航"]').hidden, false);
  navigationApi.setPcHamburgerEnabled(false);
  navigationApi.setOverlayOpen(false);
  assert.equal(body.dataset.tleV3Overlay, 'closed', 'Core can close the navigation overlay for return-to-chat');
  assert.equal(body.dataset.tleOverlay, 'closed', 'the legacy overlay selector remains active');
  navigationApi.setEdgeSwipeEnabled(true);
  assert.equal(navigationApi.getStatus().edgeSwipeEnabled, true);
  navigationApi.setEdgeSwipeEnabled(false);
  navigationApi.setRailWidth(220);
  assert.equal(engineHubItem.dataset.placement, 'after-info');
  const engineBrand = engineHubItem.querySelector('.tle-engine-mark svg');
  assert.ok(engineBrand, 'the proprietary TLE flower SVG brand mark is restored');
  assert.equal(engineBrand.getAttribute('viewBox'), '0 0 64 64');
  assert.equal(engineBrand.querySelectorAll('path').length, 4);
  const engineHubToggle = engineHubItem.querySelector('button');
  assert.ok(engineHubToggle);
  engineHubToggle.click();
  assert.equal(core.enginePanel.isOpen, true, 'the Engine Hub navigation entry opens its dedicated panel');
  engineHubToggle.click();
  assert.equal(core.enginePanel.isOpen, false, 'the same real navigation button closes the Engine Hub');
  engineHubToggle.click();
  assert.equal(core.enginePanel.isOpen, true, 'the same real navigation button reopens the Engine Hub');
  engineHubToggle.click();
  assert.equal(core.enginePanel.isOpen, false, 'the Engine Hub remains closable after a second open');
  engineHubToggle.click();
  assert.equal(core.enginePanel.isOpen, true, 'the Engine Hub remains reopenable after repeated real clicks');
  core.enginePanel.close();
  assert.ok(holder.querySelector(':scope > .drawer > .tle-drawer-label'));
  const item = holder.querySelector(':scope > .drawer[data-nav-id="organizer"]');
  assert.ok(item);
  assert.equal(item.dataset.placement, 'before-info');
  const organizerToggle = item.querySelector(':scope > .drawer-toggle');
  const organizerIcon = organizerToggle.querySelector(':scope > .drawer-icon');
  assert.equal(organizerToggle.tagName, 'DIV', 'Organizer uses Tavern native drawer-toggle DOM');
  assert.equal(organizerIcon.tagName, 'DIV', 'Organizer uses Tavern native drawer-icon DOM');
  assert.ok(organizerToggle.classList.contains('interactable'));
  assert.ok(organizerIcon.classList.contains('interactable'));
  assert.ok(organizerIcon.classList.contains('closedIcon'));
  assert.equal(organizerIcon.id, 'tle-organizer-toggle');
  assert.equal(organizerToggle.title, '整理侠', 'full navigation label remains available when visual text is truncated');
  const nativeLabel = holder.querySelector(':scope > #user-settings-button > .tle-drawer-label');
  assert.equal(nativeLabel.title, '用户设置', 'native drawer labels retain their full accessible title');
  const expectedNativeLabels = [
    ['ai-config-button', 'AI响应配置'],
    ['sys-settings-button', 'API连接配置'],
    ['advanced-formatting-button', '高级格式化设置'],
    ['world-info-button', '世界书'],
    ['user-settings-button', '用户设置'],
    ['backgrounds-button', '背景'],
    ['extensions-settings-button', '扩展程序'],
    ['persona-drawer', '用户设定管理'],
    ['rightNavHolder', '角色管理'],
  ];
  for (const [drawerId, expectedLabel] of expectedNativeLabels) {
    const label = holder.querySelector(':scope > #' + drawerId + ' > .tle-drawer-label');
    assert.ok(label, 'navigation creates an accessible label for native drawer ' + drawerId);
    assert.equal(label.textContent, expectedLabel, 'native drawer label is standardized for ' + drawerId);
    assert.equal(label.title, expectedLabel, 'native drawer accessible title matches visible label for ' + drawerId);
  }

  // The rail must ignore mutations deep inside a native drawer panel. Those
  // changes cannot affect direct drawer order or the label derived from its
  // direct toggle/panel children.
  await new Promise(resolve => win.setTimeout(resolve, 40));
  const originalRequestAnimationFrame = win.requestAnimationFrame.bind(win);
  let navigationSyncFrames = 0;
  win.requestAnimationFrame = callback => {
    if ((new Error().stack || '').includes('queueSync')) navigationSyncFrames++;
    return originalRequestAnimationFrame(callback);
  };
  // Drain any pending initial/layout work before measuring the mutation below.
  await new Promise(resolve => win.setTimeout(resolve, 40));
  navigationSyncFrames = 0;
  const nestedPanelMutation = win.document.createElement('span');
  personaDrawerPanel.appendChild(nestedPanelMutation);
  await new Promise(resolve => win.setTimeout(resolve, 20));
  assert.equal(navigationSyncFrames, 0,
    'nested native drawer content changes must not schedule a full navigation sync');
  nestedPanelMutation.remove();

  // Direct native drawer insertion still schedules one rail sync and receives
  // its accessible label.
  const lateNativeDrawer = win.document.createElement('div');
  lateNativeDrawer.className = 'drawer';
  lateNativeDrawer.id = 'late-native-drawer';
  const lateNativeToggle = win.document.createElement('div');
  lateNativeToggle.className = 'drawer-toggle';
  lateNativeToggle.title = 'Late Native Drawer';
  lateNativeDrawer.appendChild(lateNativeToggle);
  holder.appendChild(lateNativeDrawer);
  await new Promise(resolve => win.setTimeout(resolve, 40));
  assert.equal(lateNativeDrawer.querySelector(':scope > .tle-drawer-label')?.textContent, 'Late Native Drawer',
    'direct native drawer insertion still triggers synchronization and receives its accessible label');
  win.requestAnimationFrame = originalRequestAnimationFrame;
  lateNativeDrawer.remove();
  item.querySelector('.drawer-toggle').click();
  assert.equal(opened, 2);

  const searchButton = header.querySelector('[aria-label="全局搜索"]');
  searchButton.click();
  const searchOverlay = win.document.getElementById('tle-global-search-panel');
  assert.equal(searchOverlay.hidden, false);
  assert.equal(searchOverlay.tagName, 'SECTION', 'the original global-search overlay remains a section');
  assert.equal(searchOverlay.classList.contains('tle-global-search-overlay'), true);
  assert.equal(searchOverlay.classList.contains('tle-v3-command-overlay'), false);
  assert.equal(searchOverlay.getAttribute('aria-hidden'), 'false');
  const searchDialog = searchOverlay.querySelector('.tle-search-surface');
  assert.equal(searchDialog.tagName, 'DIV', 'the original search surface remains a popup div');
  assert.ok(searchDialog.classList.contains('popup'));
  assert.equal(searchDialog.classList.contains('tle-v3-command-dialog'), false);
  assert.ok(searchDialog.querySelector('.tle-search-heading'));
  assert.equal(searchDialog.querySelector('.tle-search-close').classList.contains('menu_button'), false,
    'the proprietary global-search close control retains its TLE appearance');
  assert.equal(searchDialog.querySelector('.tle-v3-command-input'), null);
  assert.equal(searchDialog.querySelector('.tle-v3-command-results'), null);
  assert.ok(searchDialog.querySelector('.tle-organizer-search-view #tle-search-results.tle-search-results[role="list"]'));
  const searchInput = searchOverlay.querySelector('input');
  const clearSearch = searchOverlay.querySelector('.tle-search-clear');
  assert.equal(clearSearch, null, 'only the native in-field search clear control is used');
  assert.equal(searchInput.type, 'search');
  assert.equal(searchInput.getAttribute('role'), 'searchbox');
  assert.equal(searchInput.getAttribute('aria-controls'), 'tle-search-results');
  const organizerJump = searchOverlay.querySelector('[data-search-organizer-jump]');
  assert.ok(organizerJump, 'the original Organizer jump action remains in the global-search header');

  // The search button toggles the modal instead of opening duplicate layers.
  searchButton.click();
  assert.equal(searchOverlay.hidden, true);
  assert.equal(searchButton.getAttribute('aria-expanded'), 'false');
  searchButton.click();
  assert.equal(searchOverlay.hidden, false);

  searchInput.value = '整理侠';
  searchInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(searchOverlay.querySelector('.tle-search-clear'), null);
  let searchResult = searchOverlay.querySelector('.tle-search-result');
  assert.ok(searchResult);
  assert.equal(searchResult.classList.contains('tle-v3-command-result'), false);
  assert.equal(searchResult.querySelector('.tle-v3-command-result-copy'), null);
  assert.equal(searchResult.querySelector('.fa-arrow-up-right-from-square'), null);
  assert.equal(searchResult.querySelector('span')?.textContent, '整理侠');
  assert.equal(searchResult.querySelector('small')?.textContent, 'TLE 功能');

  searchInput.focus();
  searchDialog.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
  assert.equal(win.document.activeElement, searchResult, 'ArrowDown moves focus from the search box to the first result');
  searchDialog.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
  searchDialog.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
  assert.equal(win.document.activeElement, searchResult, 'ArrowUp and ArrowDown move through result rows');

  searchInput.value = '';
  searchInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(searchInput.value, '');
  assert.match(searchOverlay.textContent, /输入关键词，搜索设置、角色、身份、预设和正则/);

  searchInput.value = '整理侠';
  searchInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 0));
  searchResult = searchOverlay.querySelector('.tle-search-result');
  assert.ok(searchResult);
  searchResult.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(opened, 3, 'global search activates the matching Core navigation route');

  searchButton.click();
  const jumpOverlay = win.document.getElementById('tle-global-search-panel');
  jumpOverlay.querySelector('[data-search-organizer-jump]').click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(opened, 4, 'the original Organizer header shortcut activates the Organizer route');

  // More than 60 matches retain the original incremental result expansion.
  context.characters.push(...Array.from({ length: 65 }, (_, index) => ({
    avatar: 'extra-character-' + index + '.png',
    name: 'Extra Character ' + index,
  })));
  searchButton.click();
  const moreOverlay = win.document.getElementById('tle-global-search-panel');
  const moreInput = moreOverlay.querySelector('input');
  moreInput.value = 'Extra Character';
  moreInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(moreOverlay.querySelectorAll('.tle-search-result').length, 60);
  const moreButton = moreOverlay.querySelector('.tle-search-more');
  assert.ok(moreButton, 'the result list offers the original Show More action');
  moreButton.click();
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.equal(moreOverlay.querySelectorAll('.tle-search-result').length, 65);
  assert.equal(moreOverlay.querySelector('.tle-search-more'), null);

  searchButton.click();
  const regexOverlay = win.document.getElementById('tle-global-search-panel');
  assert.equal(regexOverlay.hidden, true, 'the previous search panel is closed before the regex search check');
  searchButton.click();
  assert.equal(regexOverlay.hidden, false, 'the search panel is reopened before testing regex indexing');
  await new Promise(resolve => win.setTimeout(resolve, 0));
  const regexInput = regexOverlay.querySelector('input');
  regexInput.value = 'Global Rule';
  regexInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.match(regexOverlay.textContent, /Global Rule/, 'global search indexes hidden global regex rules from the safe context snapshot');
  regexInput.value = 'Preset Rule';
  regexInput.dispatchEvent(new win.Event('input', { bubbles: true }));
  await new Promise(resolve => win.setTimeout(resolve, 0));
  assert.match(regexOverlay.textContent, /Preset Rule/, 'global search indexes active-preset regex names from the safe context snapshot');
  regexOverlay.querySelector('.tle-search-close')?.click();
  assert.equal(regexOverlay.hidden, true);
  assert.equal(regexOverlay.getAttribute('aria-hidden'), 'true');
  assert.equal(searchButton.getAttribute('aria-expanded'), 'false');
  assert.equal(body.classList.contains('tle-global-search-open'), false);

  const dockButton = header.querySelector('[aria-label="停靠侧边导航栏"]');
  dockButton.click();
  assert.equal(body.dataset.tleV3Docked, 'true');
  assert.equal(body.dataset.tleDocked, 'true');
  outside.click();
  assert.equal(core.getModuleAPI('navigation').getStatus().overlayOpen, true, 'outside click preserves a docked rail');
  dockButton.click();
  assert.equal(body.dataset.tleV3Docked, 'false');
  assert.equal(body.dataset.tleDocked, 'false');
  const floatingHamburger = body.querySelector('.tle-v3-floating-hamburger[aria-label="展开导航"]');
  assert.ok(floatingHamburger, 'collapsed mobile navigation moves its hamburger into the floating layer');
  assert.equal(body.dataset.tleV3Overlay, 'closed');
  floatingHamburger.click();
  assert.equal(body.dataset.tleV3Overlay, 'open');
  assert.ok(holder.querySelector('.tle-v3-workspace-header [aria-label="收起导航"]'),
    'opening mobile navigation returns the hamburger to the workspace header');

  navigation.setMode('labels');
  assert.equal(body.dataset.tleV3Nav, 'labels');
  assert.equal(body.dataset.tleNav, 'labels');
  navigation.setMode('info');
  assert.equal(body.dataset.tleV3Nav, 'info');
  assert.equal(body.dataset.tleNav, 'info');

  await core.stop('navigation');
  assert.equal(chatForClearance.style.getPropertyValue(clearanceVar), '7px');
  assert.equal(chatForClearance.style.getPropertyPriority(clearanceVar), 'important');
  assert.equal(body.hasAttribute('data-tle-v3-nav'), false);
  assert.equal(body.hasAttribute('data-tle-nav'), false);
  assert.equal(win.document.getElementById('tle-v3-navigation-style'), null);
  assert.equal(win.document.getElementById('tle-drawer-back'), null);
  assert.equal(holder.querySelector('.tle-v3-nav-items'), null);
  assert.equal(holder.querySelector('.tle-drawer-label'), null);
  assert.equal(holder.querySelector('#tle-nav-entry'), null);
  assert.equal(holder.querySelector('.tle-v3-workspace-header'), null);
  assert.equal(win.document.getElementById('tle-global-search-panel'), null);
  assert.equal(win.document.getElementById('tle-quick-picker'), null);
  assert.equal(body.hasAttribute('data-tle-v3-overlay'), false);
  assert.equal(body.hasAttribute('data-tle-overlay'), false);
  assert.equal(body.hasAttribute('data-tle-v3-docked'), false);
  assert.equal(body.hasAttribute('data-tle-docked'), false);
  // A module remount (including a Test package update) starts closed again.
  await core.start('navigation');
  assert.equal(body.dataset.tleOverlay, 'closed');
  const remountHamburger = body.querySelector(':scope > #tle-mobile-hamburger[aria-label="展开导航"]');
  assert.ok(remountHamburger);
  remountHamburger.click();
  holder.querySelector('#tle-navigation-dock-toggle').click();
  assert.equal(body.dataset.tleDocked, 'true');
  await core.stop('navigation');
  await core.start('navigation');
  assert.equal(body.dataset.tleDocked, 'true', 'a deliberately pinned rail stays pinned across remounts');
  assert.equal(body.hasAttribute('data-tle-overlay'), false, 'pinned rails are not hamburger overlays');
  assert.equal(core.getModuleAPI('navigation').getStatus().overlayOpen, true);
  holder.querySelector('#tle-navigation-dock-toggle').click();
  await core.stop('navigation');
  Object.defineProperty(win, 'innerWidth', { value: 1440, configurable: true });
  await core.start('navigation');
  assert.equal(body.hasAttribute('data-tle-overlay'), false, 'desktop permanent navigation remains visible');
  outside.click();
  assert.equal(core.getModuleAPI('navigation').getStatus().overlayOpen, true);
  core.getModuleAPI('navigation').setPcHamburgerEnabled(true);
  await core.stop('navigation');
  await core.start('navigation');
  assert.equal(body.dataset.tleOverlay, 'closed', 'desktop hamburger navigation also starts closed');
  body.querySelector(':scope > #tle-mobile-hamburger').click();
  assert.equal(body.dataset.tleOverlay, 'open');
  outside.click();
  assert.equal(body.dataset.tleOverlay, 'closed', 'desktop undocked hamburger rail closes on outside click');
  body.querySelector(':scope > #tle-mobile-hamburger').click();
  holder.querySelector('#tle-navigation-dock-toggle').click();
  outside.click();
  assert.equal(body.dataset.tleDocked, 'true');
  assert.equal(core.getModuleAPI('navigation').getStatus().overlayOpen, true, 'desktop docked rail ignores outside clicks');
  await core.destroy();
  outside.click();
  assert.equal(body.hasAttribute('data-tle-overlay'), false, 'disposed navigation no longer responds to outside clicks');
  assert.equal(core.enginePanel.element.isConnected, false);
  dom.window.close();
});

test('navigation workspace header avoids redundant DOM writes on no-op resize events', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="top-bar"></div><div id="top-settings-holder"></div></body></html>', {
    url: 'https://tavern.test/', pretendToBeVisual: true,
  });
  const win = dom.window;
  const doc = win.document;
  Object.defineProperty(win, 'innerWidth', { value: 390, configurable: true });
  const hostAdapter = {
    hostWindow: win,
    hostDocument: doc,
    getContext: () => ({ name1: 'User', characterId: -1, groupId: null, characters: [], groups: [] }),
    subscribe: () => () => {},
  };
  const core = createTLECoreRuntime({
    hostWindow: win,
    hostDocument: doc,
    hostAdapter,
    version: '0.3.537',
  });
  core.register({
    id: 'navigation',
    version: '1.0.42',
    apiVersion: 3,
    enabledByDefault: true,
    permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'settings:read', 'settings:write', 'service:resource-catalog', 'service:quick-ui'],
    init: createNavigationModule,
  });
  await core.start('navigation');
  const hamburger = doc.getElementById('tle-mobile-hamburger');
  assert.ok(hamburger);
  const observer = new win.MutationObserver(() => {});
  observer.observe(doc.body, { attributes: true, attributeFilter: ['data-tle-v3-docked', 'data-tle-docked', 'data-tle-v3-overlay', 'data-tle-overlay'] });
  observer.observe(hamburger, { attributes: true, childList: true });
  observer.takeRecords();

  win.dispatchEvent(new win.Event('resize'));
  assert.deepEqual(observer.takeRecords(), []);

  observer.disconnect();
  await core.destroy();
  dom.window.close();
});
