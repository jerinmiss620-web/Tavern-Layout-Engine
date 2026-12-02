import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('development/gallery-home/gallery-home.js');
const dom = new JSDOM(`<!doctype html><html><head></head><body>
  <div id="chat">
    <section class="welcomePanel">
      <header class="welcomeHeader">
        <span class="recentChatsTitle">Recent Chats</span>
        <div class="welcomeHeaderTitle"></div>
        <div class="welcomeShortcuts"></div>
      </header>
      <div class="welcomeRecent"><div class="recentChatList">
        <div class="recentChat" data-file="alpha-chat" data-avatar="alpha.png">
          <div class="avatar"><img id="native-alpha-avatar" class="theme-avatar" style="width:70px;height:70px;border:3px solid red;border-radius:50%;box-shadow:0 0 9px red" src="/characters/alpha-full.png" srcset="/characters/alpha-2x.png 2x" sizes="64px"></div>
        </div>
      </div></div>
    </section>
  </div>
  <div class="drawer">
    <button class="drawer-toggle" id="test-drawer-toggle" type="button"></button>
    <div class="drawer-content">
      <div id="right-nav-panel">
        <button id="rm_button_selected_ch" type="button">角色编辑</button>
        <div id="rm_ch_create_block" class="right_menu" style="display: none">
          <input id="character_name_pole" type="text" />
        </div>
      </div>
    </div>
  </div>
  <div id="firstMessageWrapper">
    <textarea id="firstmessage_textarea"></textarea>
    <button class="open_alternate_greetings" type="button">Alt Greetings</button>
  </div>
  <template id="popup_template">
    <dialog class="popup">
      <div class="popup-body">
        <div class="popup-content"><h3 class="popup-header"></h3></div>
        <div class="popup-crop-wrap"></div>
        <textarea class="popup-input"></textarea>
        <div class="popup-inputs"></div>
        <div class="popup-controls"></div>
      </div>
      <div class="popup-button-close right_menu_button fa-solid fa-circle-xmark"></div>
    </dialog>
  </template>
  <dialog class="popup">
    <div class="popup-body">
      <div class="popup-inputs">
        <input id="maxRecentChats"><input id="collapsedRecentChats">
      </div>
      <div class="popup-controls"><button type="button" class="popup-button-ok">确定</button></div>
    </div>
  </dialog>
</body></html>`, { url: 'https://tavern.test/', pretendToBeVisual: true });

const drawerContent = dom.window.document.querySelector('.drawer-content');
const rightPanel = dom.window.document.getElementById('right-nav-panel');
const editPanel = dom.window.document.getElementById('rm_ch_create_block');
const visibleRect = { left: 0, top: 0, right: 480, bottom: 720, width: 480, height: 720 };
for (const element of [drawerContent, rightPanel, editPanel]) {
  element.getBoundingClientRect = () => visibleRect;
}
dom.window.document.querySelector('.drawer-toggle').addEventListener('click', () => {
  drawerContent.classList.add('openDrawer');
});

const stored = new Map([
  ['freesiaGallerySettings', JSON.stringify({ columns: 3, rows: 2 })],
]);
const requests = [];
const descriptionSaveRequests = [];
const descriptionPopupCalls = [];
const descriptionPopupDialogs = [];
const descriptionPopupAttempts = [];
let failNextDescriptionSave = false;
let drawerWasOpenWhenSelectionStarted = false;
let nativeSelectionCompleted = false;
let headerClickedWithDrawerOpen = false;
let panelHiddenWhenSelectionStarted = false;
let headerClickedWhilePanelHidden = false;
const context = {
  menuType: 'characters',
  editorOpened: false,
  this_chid: 1,
  characters: [
    {
      avatar: 'alpha.png',
      name: 'Alpha',
      description: 'Alpha description',
      first_mes: '默认开场白正文',
      fav: 'true',
      data: { creator: 'Card Author', tags: ['fantasy', 'slow burn'], alternate_greetings: ['备选开场白一', '备选开场白二'] },
    },
    { avatar: 'beta.png', name: 'Beta', description: 'Beta description', spec: 'chara_card_v2', data: { description: 'Beta description', tags: ['mystery', 'slow burn'] } },
    { avatar: 'gamma.png', name: 'Gamma' },
  ],
  async selectCharacterById(index, options) {
    const alreadySelected = String(this.this_chid) === String(index) && this.groupId == null;
    this.this_chid = index;
    this.lastSelectedCharacter = index;
    this.lastSelectionOptions = options;
    if (!alreadySelected) {
      drawerWasOpenWhenSelectionStarted = drawerContent.classList.contains('openDrawer');
      panelHiddenWhenSelectionStarted = rightPanel.style.visibility === 'hidden';
      await new Promise(resolve => setTimeout(resolve, 5));
      nativeSelectionCompleted = true;
    }
    this.menuType = 'character_edit';
    this.editorOpened = true;
    rightPanel.dataset.menuType = 'character_edit';
    editPanel.style.display = 'block';
    dom.window.document.getElementById('character_name_pole').value = this.characters[index]?.name || '';
  },
  accountStorage: {
    getItem(key) { return stored.has(key) ? stored.get(key) : null; },
    setItem(key, value) { stored.set(key, String(value)); },
  },
  getRequestHeaders() { return { 'Content-Type': 'application/json' }; },
  POPUP_TYPE: { INPUT: 3 },
  async callGenericPopup(content, type, inputValue, options) {
    descriptionPopupCalls.push({
      title: content?.textContent || String(content),
      type,
      inputValue,
      options,
    });
    while (descriptionPopupAttempts.length) {
      const attempt = descriptionPopupAttempts.shift();
      const popup = { result: attempt.result, value: attempt.value, dlg: dom.window.document.createElement('dialog') };
      options.onOpen?.(popup);
      descriptionPopupDialogs.push(popup.dlg);
      const shouldClose = await options.onClosing(popup);
      if (!shouldClose) continue;
      if (attempt.result >= 1) return String(popup.value ?? '');
      if (attempt.result === 0) return false;
      return null;
    }
    throw new Error('No description editor test result was queued.');
  },
  getThumbnailUrl(type, avatar) { return '/' + type + '/' + avatar; },
};
const records = [
  { avatar: 'alpha.png', file_name: 'alpha-chat.jsonl', char_name: 'Alpha', last_mes: '2026-11-25T10:00:00Z', mes: 'Alpha recent message' },
  { avatar: 'beta.png', file_name: 'beta-chat.jsonl', char_name: 'Beta', last_mes: '2026-11-26T10:00:00Z', mes: 'Beta recent message' },
];
dom.window.SillyTavern = { getContext: () => context };
let selectedHeaderClickCount = 0;
dom.window.document.getElementById('rm_button_selected_ch').addEventListener('click', () => {
  selectedHeaderClickCount++;
  headerClickedWithDrawerOpen = drawerContent.classList.contains('openDrawer');
  headerClickedWhilePanelHidden = rightPanel.style.visibility === 'hidden';
  context.menuType = 'character_edit';
  context.editorOpened = true;
  dom.window.document.getElementById('right-nav-panel').dataset.menuType = 'character_edit';
  dom.window.document.getElementById('rm_ch_create_block').style.display = 'block';
  dom.window.document.getElementById('character_name_pole').value = context.characters[context.this_chid]?.name || '';
});
const nativeFunction = dom.window.Function;
dom.window.Function = function (...args) {
  if (args[0] === 'url' && args[1] === 'return import(url)') {
    return function (url) {
      if (String(url).endsWith('/script.js')) throw new Error('Gallery Home must not dynamically import /script.js');
      if (String(url).endsWith('/scripts/world-info.js')) return Promise.resolve({});
      throw new Error('Unexpected host module import: ' + url);
    };
  }
  return nativeFunction(...args);
};
let alternateGreetingPopup = null;
dom.window.document.querySelector('.open_alternate_greetings').addEventListener('click', () => {
  alternateGreetingPopup?.remove();
  const popup = dom.window.document.createElement('dialog');
  popup.className = 'popup';
  popup.setAttribute('open', '');
  const wrapper = dom.window.document.createElement('div');
  wrapper.className = 'alternate_grettings';
  const list = dom.window.document.createElement('div');
  list.className = 'alternate_greetings_list';
  ['备选开场白一', '备选开场白二'].forEach(text => {
    const item = dom.window.document.createElement('div');
    item.className = 'alternate_greeting';
    const details = dom.window.document.createElement('details');
    details.open = true;
    const field = dom.window.document.createElement('textarea');
    field.className = 'text_pole alternate_greeting_text';
    field.value = text;
    details.append(field);
    item.append(details);
    list.append(item);
  });
  wrapper.append(list);
  popup.append(wrapper);
  dom.window.document.body.append(popup);
  alternateGreetingPopup = popup;
});
dom.window.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
dom.window.fetch = async (url, options = {}) => {
  if (url === '/api/chats/recent') {
    requests.push({ url, body: JSON.parse(options.body || '{}') });
    return { ok: true, json: async () => records };
  }
  if (url === '/api/chats/search') return { ok: true, json: async () => [] };
  if (url === '/api/characters/merge-attributes') {
    const body = JSON.parse(options.body || '{}');
    descriptionSaveRequests.push(body);
    if (failNextDescriptionSave) {
      failNextDescriptionSave = false;
      return { ok: false, status: 500, json: async () => ({ message: 'simulated save failure' }) };
    }
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  }
  throw new Error('Unexpected request: ' + url);
};

const sandbox = { window: dom.window, document: dom.window.document, console };
vm.createContext(sandbox);
// The native editor navigation remains reserved for explicit greeting-edit jumps, not detail-page viewing.
assert.match(source, /async function selectCharacterForEditor\(getContext, targetIndex, expectedAvatar, waitForNativeCondition\)/);
assert.match(source, /await context\.selectCharacterById\(targetIndex\)/);
const editorFlowStart = source.indexOf('async function selectCharacterForEditor(');
const editorFlowEnd = source.indexOf('const GLOBAL_NAME', editorFlowStart);
const editorFlow = source.slice(editorFlowStart, editorFlowEnd);
assert.ok(editorFlow.indexOf("rightPanel.style.visibility = 'hidden'")
  < editorFlow.indexOf('await openCharacterManagementDrawer(waitForNativeCondition)'),
  'The default management screen is hidden before the drawer opens');
assert.ok(editorFlow.indexOf('await openCharacterManagementDrawer(waitForNativeCondition)')
  < editorFlow.indexOf('await context.selectCharacterById(targetIndex)'),
  'The native destination drawer opens before the host starts loading the target chat');
assert.match(source, /nativeHeader\.click\(\)/);
assert.match(source, /await fallbackContext\.selectCharacterById\(resolvedIndex, \{ switchMenu: true \}\)/);
assert.match(source, /getElementById\('rm_button_selected_ch'\)/);
assert.ok(!source.includes("importHostModule('/script.js')"));
assert.doesNotMatch(source, /freesia-gallery-character-edit-button/);
assert.doesNotMatch(source, /freesia-gallery-character-link/);
const runtimeSource = source;
vm.runInContext(runtimeSource, sandbox, { filename: 'gallery-home.js' });
const gallery = sandbox.createTLEGalleryHome(dom.window, dom.window.document);
const wait = () => new Promise(resolve => setTimeout(resolve, 80));
const cardNames = () => Array.from(dom.window.document.querySelectorAll('.freesia-gallery-card .characterName')).map(node => node.textContent);

gallery.start();
await wait();
const initialLayout = gallery.getLayoutSettings();
assert.equal(initialLayout.columns, 3, 'Legacy column setting is preserved');
assert.equal(initialLayout.rows, 2, 'Legacy row setting is preserved');
assert.equal(initialLayout.displayMode, 'chatted', 'Legacy layout settings migrate to the default chatted-only display mode');
assert.equal(dom.window.document.getElementById('freesiaGalleryDisplayMode').value, 'chatted',
  'The native home settings popup exposes the default display scope');

// A newly mounted native popup is still discovered by the narrowed body-level observer.
const dynamicPopup = dom.window.document.createElement('dialog');
dynamicPopup.className = 'popup';
dynamicPopup.innerHTML = '<div class="popup-body"><div class="popup-inputs"><input id="maxRecentChats"><input id="collapsedRecentChats"></div><div class="popup-controls"></div></div>';
const dynamicPopupWrapper = dom.window.document.createElement('div');
dynamicPopupWrapper.appendChild(dynamicPopup);
dom.window.document.body.appendChild(dynamicPopupWrapper);
await wait();
assert.ok(dynamicPopup.querySelector('#freesiaGalleryDisplayMode'),
  'A dialog inserted inside a newly mounted body wrapper receives Gallery Home settings controls');

assert.deepEqual(cardNames(), ['Beta', 'Alpha'],
  'Chatted-only mode excludes characters with no chat and sorts by latest chat first');

const firstOverlay = dom.window.document.querySelector('.freesia-gallery-card-overlay');
assert.equal(firstOverlay.style.left, '', 'The gradient is not positioned from theme-dependent image measurements');
assert.equal(firstOverlay.style.right, '', 'The gradient stays inside the fixed TLE avatar frame');
assert.equal(firstOverlay.style.bottom, '', 'The gradient remains flush with the fixed avatar frame');
assert.equal(firstOverlay.style.borderBottomLeftRadius, '', 'The gradient does not copy a theme-provided corner radius');
const alphaCard = dom.window.document.querySelector('.freesia-gallery-card[data-avatar="alpha.png"]');
const alphaFrame = alphaCard.querySelector('.freesia-gallery-avatar-frame');
const alphaImage = alphaFrame.querySelector('img');
assert.ok(alphaFrame, 'A dedicated TLE avatar frame is rendered');
assert.equal(alphaFrame.classList.contains('avatar'), false, 'The preview wrapper does not inherit the generic theme .avatar class');
assert.equal(alphaImage.className, '', 'Theme-specific image classes are not copied into the preview');
assert.equal(alphaImage.getAttribute('style'), null, 'Theme inline styles are not copied into the preview');
assert.equal(alphaImage.hasAttribute('width'), false, 'Native intrinsic width cannot constrain the preview image');
assert.equal(alphaImage.hasAttribute('height'), false, 'Native intrinsic height cannot constrain the preview image');
assert.equal(alphaImage.getAttribute('src'), '/characters/alpha-full.png', 'The native high-resolution image source is preserved');
assert.equal(alphaImage.getAttribute('srcset'), '/characters/alpha-2x.png 2x', 'The native high-resolution srcset is preserved');

dom.window.dispatchEvent(new dom.window.Event('resize'));
await wait();
const resizedOverlay = dom.window.document.querySelector('.freesia-gallery-card-overlay');
assert.equal(resizedOverlay.style.left, '', 'Responsive rerender keeps the gradient attached to the fixed TLE frame');
assert.equal(resizedOverlay.style.right, '', 'Responsive rerender does not measure theme-dependent image widths');
assert.equal(requests[0]?.body?.max, 1000,
  'The gallery reads a broad recent-chat window so its character filter is not limited by the native home preview count');

stored.set('freesiaGalleryPinnedCharacters', JSON.stringify({ 'gamma.png': 999999 }));
const modeSelect = dom.window.document.getElementById('freesiaGalleryDisplayMode');
modeSelect.value = 'all';
dom.window.document.querySelector('.popup-button-ok').dispatchEvent(
  new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }),
);
await wait();
assert.equal(gallery.getLayoutSettings().displayMode, 'all');
assert.equal(JSON.parse(stored.get('freesiaGallerySettings')).displayMode, 'all',
  'The selected display scope is persisted with the grid settings');
assert.deepEqual(cardNames(), ['Beta', 'Alpha', 'Gamma'],
  'All mode keeps chatted characters ahead of unchatted characters even when an unchatted character is pinned');

modeSelect.value = 'chatted';
dom.window.document.querySelector('.popup-button-ok').dispatchEvent(
  new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }),
);
await wait();
assert.deepEqual(cardNames(), ['Beta', 'Alpha'],
  'Switching back to chatted-only mode refreshes the data source and removes unchatted characters');
assert.equal(gallery.getLayoutSettings().displayMode, 'chatted');

// Detail page: keep the existing three-row layout; favorite is a native golden star before the name.
assert.equal(await gallery.openDetail('alpha.png'), true);
const detailMain = dom.window.document.querySelector('.freesia-gallery-detail-main');
const detailRows = Array.from(detailMain.children);
assert.equal(detailRows.length, 3, 'Detail content keeps exactly three rows beside the avatar');
assert.ok(detailRows[0].classList.contains('freesia-gallery-detail-heading'),
  'Row 1 contains the character name and bound worldbook');
assert.ok(detailRows[1].classList.contains('freesia-gallery-detail-meta'),
  'Row 2 keeps attribution and greetings action only');
assert.ok(detailRows[2].classList.contains('freesia-gallery-description-wrap'),
  'Row 3 remains the description area, now with an in-place icon overlay');
assert.equal(detailRows[1].querySelector('.freesia-gallery-detail-attribution').textContent, '作者：Card Author');
assert.doesNotMatch(detailRows[1].textContent, /入库|天|已收藏|未收藏/);
const favoriteStar = detailRows[0].querySelector('.freesia-gallery-detail-favorite');
const characterName = detailRows[0].querySelector('.freesia-gallery-character-name');
assert.ok(favoriteStar, 'Favorited characters show a star beside the name');
assert.ok(favoriteStar.classList.contains('fa-star'));
assert.ok(favoriteStar.classList.contains('fav_on'), 'The star reuses SillyTavern native golden favorite styling');
assert.equal(favoriteStar.nextElementSibling, characterName, 'The favorite star sits immediately before the character name');
assert.equal(detailRows[1].querySelector('.freesia-gallery-detail-favorite'), null,
  'Favorite status is not repeated as text in the metadata row');
assert.equal(dom.window.document.querySelector('.freesia-gallery-character-edit-button'), null,
  'The old character-editor jump button is removed from detail');
const descriptionPreview = detailRows[2].querySelector('.freesia-gallery-description');
const descriptionEditButton = detailRows[2].querySelector('.freesia-gallery-description-edit');
assert.ok(descriptionPreview?.readOnly, 'The description remains a read-only preview');
assert.ok(descriptionEditButton, 'The description expand/edit icon is embedded in the description area');
assert.equal(descriptionEditButton.parentElement, detailRows[2],
  'The expand icon overlays the existing description row instead of adding a new row');
assert.equal(descriptionPreview.value, 'Alpha description');
const greetingsButton = detailRows[1].querySelector('.freesia-gallery-greetings-button');
assert.equal(greetingsButton.textContent, '开场白 3');

const styleText = dom.window.document.getElementById('freesia-gallery-home-style').textContent;
assert.match(styleText, /--freesia-gallery-description-padding: 8px 10px/,
  'Desktop description padding has an explicit default');
assert.match(styleText, /--freesia-gallery-description-padding: 6px 8px/,
  'Mobile description padding overrides the desktop default');
assert.match(styleText, /freesia-gallery-description-wrap \{ position: relative; display: flex; flex: 1 1 0/);
assert.match(styleText, /freesia-gallery-description-edit \{ position: absolute; top: 5px; right: 6px;/,
  'The expand control is absolutely positioned over the description and does not consume a layout row');
assert.match(styleText, /freesia-gallery-detail-favorite \{ flex: 0 0 auto; font-size: 0.62em;/);

const initialCharacterIndex = context.this_chid;
const initialHeaderClickCount = selectedHeaderClickCount;
descriptionPopupAttempts.push({ result: 1, value: 'Alpha description updated' });
descriptionEditButton.click();
await wait();
assert.equal(descriptionPopupCalls.length, 1);
assert.equal(descriptionPopupCalls[0].type, context.POPUP_TYPE.INPUT,
  'The description editor uses SillyTavern native INPUT popup');
assert.equal(descriptionPopupCalls[0].inputValue, 'Alpha description');
assert.equal(descriptionPopupCalls[0].options.rows, 18);
assert.equal(descriptionPopupCalls[0].options.wide, true);
assert.equal(descriptionPopupCalls[0].options.large, true,
  'The editor uses the host native 90dvh large-dialogue size.');
assert.equal(descriptionPopupCalls[0].options.allowVerticalScrolling, undefined,
  'The textarea scrolls internally; popup-content scrolling is not used.');
assert.equal(typeof descriptionPopupCalls[0].options.onOpen, 'function');
assert.ok(descriptionPopupDialogs[0].classList.contains('freesia-gallery-description-editor-popup'),
  'Only the description editor receives its scoped native-popup layout class.');
assert.equal(descriptionPopupCalls[0].options.okButton, '保存');
assert.equal(descriptionPopupCalls[0].options.cancelButton, '取消');
assert.deepEqual(descriptionSaveRequests[0], {
  avatar: 'alpha.png',
  description: 'Alpha description updated',
}, 'A V1 character update sends only the description field and target avatar');
assert.equal(descriptionPreview.value, 'Alpha description updated');
assert.equal(context.characters[0].description, 'Alpha description updated');
assert.equal(context.this_chid, initialCharacterIndex, 'Viewing/editing description does not switch the current character');
assert.equal(selectedHeaderClickCount, initialHeaderClickCount,
  'Viewing/editing description never triggers the native character editor');

descriptionPopupAttempts.push({ result: 0, value: false });
descriptionEditButton.click();
await wait();
assert.equal(descriptionSaveRequests.length, 1, 'Cancelling the popup does not save');
assert.equal(descriptionPreview.value, 'Alpha description updated', 'Cancelling preserves the existing description');

failNextDescriptionSave = true;
descriptionPopupAttempts.push(
  { result: 1, value: 'Alpha description after retry' },
  { result: 1, value: 'Alpha description after retry' },
);
descriptionEditButton.click();
await wait();
assert.equal(descriptionSaveRequests.length, 3);
assert.equal(descriptionPreview.value, 'Alpha description after retry',
  'A failed save keeps the draft in the open native popup and allows retrying');
assert.equal(context.characters[0].description, 'Alpha description after retry');

greetingsButton.click();
let greetingsPopup = dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup[open]');
assert.ok(greetingsPopup, 'The greeting counter opens a host-native .popup');
assert.equal(greetingsPopup.querySelectorAll('.freesia-gallery-greeting-item').length, 3);
const greetingPreviews = Array.from(greetingsPopup.querySelectorAll('.freesia-gallery-greeting-preview'));
assert.equal(greetingPreviews.length, 3);
assert.deepEqual(greetingPreviews.map(field => field.value), [
  '默认开场白正文', '备选开场白一', '备选开场白二',
]);
assert.ok(greetingPreviews.every(field => field.tagName === 'TEXTAREA' && field.readOnly));
assert.ok(greetingPreviews.every(field => field.classList.contains('text_pole')),
  'Each greeting preview directly uses the native .text_pole textarea style');
const jumpButtons = Array.from(greetingsPopup.querySelectorAll('.freesia-gallery-greeting-jump'));
assert.equal(jumpButtons.length, 3);
assert.deepEqual(jumpButtons.map(button => button.textContent), ['跳转', '跳转', '跳转']);
assert.equal(greetingsPopup.querySelectorAll('button').length, 4);
assert.equal(greetingsPopup.querySelectorAll('.popup-button-close').length, 0);
const cancelControl = greetingsPopup.querySelector('button.menu_button.freesia-gallery-greetings-cancel');
assert.ok(cancelControl, 'Native-style cancellation appears at the bottom');
assert.equal(cancelControl.textContent, '取消');
assert.ok(cancelControl.closest('.popup-controls')?.parentElement?.classList.contains('popup-body'));
const itemRuleStart = styleText.indexOf('.freesia-gallery-greeting-item {');
const itemRuleEnd = styleText.indexOf('}', itemRuleStart);
const greetingItemRule = styleText.slice(itemRuleStart, itemRuleEnd);
assert.ok(itemRuleStart >= 0 && itemRuleEnd > itemRuleStart, 'Greeting items have a dedicated layout rule');
assert.doesNotMatch(greetingItemRule, /border|padding|background/,
  'Greeting items have no outer frame or padding that steals textarea space');
assert.match(styleText, /freesia-gallery-greetings-heading/);
assert.match(styleText, /freesia-gallery-greeting-item-heading/);
assert.match(styleText, /freesia-gallery-greeting-preview[^"]*height: 9em/);
assert.match(styleText, /freesia-gallery-greeting-jump/);
assert.ok(styleText.includes('freesia-gallery-greeting-jump { flex: 0 0 auto; font-size: 1em;'));
assert.ok(styleText.includes('freesia-gallery-greeting-label { flex: 1 1 auto; min-width: 0; font-size: 1em;'));
assert.ok(styleText.includes('freesia-gallery-detail-avatar {') && styleText.includes('aspect-ratio: 2 / 3 !important;'));
assert.ok(styleText.includes('freesia-gallery-greetings-button { font-size: 1em;'));
assert.doesNotMatch(styleText, /freesia-gallery-greetings-button \\{[^}]*min-height/,
  'The mobile detail button keeps its natural host height');
assert.doesNotMatch(styleText, /freesia-gallery-greeting-jump, dialog\\.popup\\.freesia-gallery-greetings-popup \\.freesia-gallery-greetings-cancel \\{[^}]*min-height/,
  'Greeting jump and cancel buttons do not receive an artificial minimum height');
assert.match(styleText, /freesia-gallery-greetings-list[^"]*overflow-y: auto/);

jumpButtons[0].click();
await wait();
assert.equal(dom.window.document.querySelector('.freesia-gallery-greetings-popup'), null,
  'Choosing a greeting jump closes the read-only preview');
assert.equal(context.editorOpened, true, 'Greeting navigation opens the native character editor');
assert.equal(dom.window.document.activeElement.id, 'firstmessage_textarea',
  'The default greeting jump focuses the native first-message textarea');

assert.equal(await gallery.openDetail('alpha.png'), true);
dom.window.document.querySelector('.freesia-gallery-greetings-button').click();
greetingsPopup = dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup[open]');
assert.ok(greetingsPopup);
greetingsPopup.querySelectorAll('.freesia-gallery-greeting-jump')[2].click();
await wait();
assert.equal(dom.window.document.querySelector('.freesia-gallery-greetings-popup'), null);
assert.ok(alternateGreetingPopup, 'The alternate greeting jump opens SillyTavern native alternate-greetings editor');
const alternateFields = alternateGreetingPopup.querySelectorAll('.alternate_greeting_text');
assert.equal(alternateFields.length, 2);
assert.equal(dom.window.document.activeElement, alternateFields[1],
  'The second alternate greeting jump focuses the matching native textarea');
assert.equal(alternateFields[1].value, '备选开场白二');
alternateGreetingPopup.remove();
alternateGreetingPopup = null;
dom.window.document.querySelector('.freesia-gallery-greetings-button').click();
greetingsPopup = dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup[open]');
assert.ok(greetingsPopup);
greetingsPopup.querySelector('.freesia-gallery-greetings-cancel').click();
await wait();
assert.equal(dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup'), null);

const detailName = dom.window.document.querySelector('.freesia-gallery-character-name');
assert.ok(detailName, 'The character name is rendered as plain text');
assert.equal(detailName.textContent, 'Alpha');
assert.equal(detailName.closest('a'), null, 'The character name is not a navigation link');
const headerClicksBeforeName = selectedHeaderClickCount;
detailName.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
await wait();
assert.equal(selectedHeaderClickCount, headerClicksBeforeName,
  'Clicking the name does not switch characters or open the editor');
assert.equal(dom.window.document.querySelector('.freesia-gallery-character-edit-button'), null);

assert.equal(await gallery.openDetail('beta.png'), true);
const betaAttribution = dom.window.document.querySelector('.freesia-gallery-detail-attribution');
assert.equal(betaAttribution.textContent, '标签：mystery · slow burn');
assert.equal(dom.window.document.querySelector('.freesia-gallery-detail-favorite'), null,
  'Non-favorited characters do not display an empty star');
const betaDescription = dom.window.document.querySelector('.freesia-gallery-description');
const betaDescriptionButton = dom.window.document.querySelector('.freesia-gallery-description-edit');
descriptionPopupAttempts.push({ result: 1, value: 'Beta V2 description updated' });
betaDescriptionButton.click();
await wait();
assert.deepEqual(descriptionSaveRequests[3], {
  avatar: 'beta.png',
  data: { description: 'Beta V2 description updated' },
}, 'A V2 character update changes only data.description for the target avatar');
assert.equal(betaDescription.value, 'Beta V2 description updated');
assert.equal(context.characters[1].data.description, 'Beta V2 description updated');

assert.equal(await gallery.openDetail('alpha.png'), true);
dom.window.document.querySelector('.freesia-gallery-greetings-button').click();
assert.ok(dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup[open]'));
gallery.stop();
assert.equal(dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup'), null,
  'Module teardown removes any open greeting popup');
dom.window.close();
console.log('TLE gallery display-scope settings, legacy-setting migration, chat filtering, ordering and refresh behavior passed.');
