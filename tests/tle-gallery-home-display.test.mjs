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
  <button id="rm_button_selected_ch" type="button">角色编辑</button>
  <div id="rm_ch_create_block">
    <div id="first_message_div">
      <textarea id="firstmessage_textarea"></textarea>
      <button class="open_alternate_greetings" type="button">Alt. Greetings</button>
    </div>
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

const stored = new Map([
  ['freesiaGallerySettings', JSON.stringify({ columns: 3, rows: 2 })],
]);
const requests = [];
const context = {
  characters: [
    {
      avatar: 'alpha.png',
      name: 'Alpha',
      description: 'Alpha description',
      first_mes: '默认开场白正文',
      fav: 'true',
      date_added: Date.now() - 7 * 86400000,
      data: { alternate_greetings: ['备选开场白一', '备选开场白二'] },
    },
    { avatar: 'beta.png', name: 'Beta' },
    { avatar: 'gamma.png', name: 'Gamma' },
  ],
  async selectCharacterById(index, options) {
    this.this_chid = index;
    this.lastSelectedCharacter = index;
    this.lastSelectionOptions = options;
  },
  accountStorage: {
    getItem(key) { return stored.has(key) ? stored.get(key) : null; },
    setItem(key, value) { stored.set(key, String(value)); },
  },
  getRequestHeaders() { return { 'Content-Type': 'application/json' }; },
  getThumbnailUrl(type, avatar) { return '/' + type + '/' + avatar; },
};
const records = [
  { avatar: 'alpha.png', file_name: 'alpha-chat.jsonl', char_name: 'Alpha', last_mes: '2026-11-25T10:00:00Z', mes: 'Alpha recent message' },
  { avatar: 'beta.png', file_name: 'beta-chat.jsonl', char_name: 'Beta', last_mes: '2026-11-26T10:00:00Z', mes: 'Beta recent message' },
];
dom.window.SillyTavern = { getContext: () => context };
dom.window.document.getElementById('rm_button_selected_ch').addEventListener('click', () => {
  context.menuType = 'character_edit';
  context.editorOpened = true;
});
dom.window.document.querySelector('.open_alternate_greetings').addEventListener('click', () => {
  const popup = dom.window.document.createElement('dialog');
  popup.className = 'popup';
  popup.setAttribute('open', '');
  const list = dom.window.document.createElement('div');
  list.className = 'alternate_greetings_list';
  context.characters[0].data.alternate_greetings.forEach((greeting, index) => {
    const item = dom.window.document.createElement('div');
    item.className = 'alternate_greeting';
    item.dataset.index = String(index);
    const details = dom.window.document.createElement('details');
    details.open = true;
    const textarea = dom.window.document.createElement('textarea');
    textarea.className = 'alternate_greeting_text';
    textarea.value = greeting;
    details.append(textarea);
    item.append(details);
    list.append(item);
  });
  popup.append(list);
  dom.window.document.body.append(popup);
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
  throw new Error('Unexpected request: ' + url);
};

const sandbox = { window: dom.window, document: dom.window.document, console: { log() {}, warn() {}, error() {} } };
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'gallery-home.js' });
const gallery = sandbox.createTLEGalleryHome(dom.window, dom.window.document);
const wait = () => new Promise(resolve => setTimeout(resolve, 25));
const cardNames = () => Array.from(dom.window.document.querySelectorAll('.freesia-gallery-card .characterName')).map(node => node.textContent);

gallery.start();
await wait();
const initialLayout = gallery.getLayoutSettings();
assert.equal(initialLayout.columns, 3, 'Legacy column setting is preserved');
assert.equal(initialLayout.rows, 2, 'Legacy row setting is preserved');
assert.equal(initialLayout.displayMode, 'chatted', 'Legacy layout settings migrate to the default chatted-only display mode');
assert.equal(dom.window.document.getElementById('freesiaGalleryDisplayMode').value, 'chatted',
  'The native home settings popup exposes the default display scope');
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

// Detail page: exact three-row order, import age, favorite state and all greeting variants.
assert.equal(await gallery.openDetail('alpha.png'), true);
const detailMain = dom.window.document.querySelector('.freesia-gallery-detail-main');
const detailRows = Array.from(detailMain.children);
assert.equal(detailRows.length, 3, 'Detail content has exactly three rows beside the avatar');
assert.ok(detailRows[0].classList.contains('freesia-gallery-detail-heading'),
  'Row 1 contains the character name and bound worldbook');
assert.ok(detailRows[1].classList.contains('freesia-gallery-detail-meta'),
  'Row 2 contains import age, favorite status and greetings action');
assert.ok(detailRows[2].classList.contains('freesia-gallery-description'),
  'Row 3 contains the character description');
assert.match(detailRows[1].querySelector('.freesia-gallery-detail-age').textContent, /已入库 \d+ 天|今日入库/);
assert.equal(detailRows[1].querySelector('.freesia-gallery-detail-favorite').textContent, '★ 已收藏');
const greetingsButton = detailRows[1].querySelector('.freesia-gallery-greetings-button');
assert.equal(greetingsButton.textContent, '开场白 3');

const styleText = dom.window.document.getElementById('freesia-gallery-home-style').textContent;
assert.match(styleText, /--freesia-gallery-description-padding: 8px 10px/,
  'Desktop description padding has an explicit default');
assert.match(styleText, /--freesia-gallery-description-padding: 6px 8px/,
  'Mobile description padding overrides the desktop default');

greetingsButton.click();
let greetingsPopup = dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup[open]');
assert.ok(greetingsPopup, 'The greeting counter opens a host-native .popup');
assert.equal(greetingsPopup.querySelectorAll('.freesia-gallery-greeting-item').length, 3);
assert.ok(greetingsPopup.textContent.includes('默认开场白正文'));
assert.ok(greetingsPopup.textContent.includes('备选开场白一'));
assert.ok(greetingsPopup.textContent.includes('备选开场白二'));
assert.equal(greetingsPopup.querySelectorAll('.freesia-gallery-greeting-preview').length, 3);
assert.equal(greetingsPopup.querySelectorAll('.freesia-gallery-greeting-jump').length, 3);
assert.match(styleText, /dialog\\.popup\\.freesia-gallery-greetings-popup \\.freesia-gallery-greeting-preview/,
  'Greeting previews have their own bounded scroll area and inherit native popup theme styling');
assert.match(styleText, /var\\(--SmartThemeBorderColor/,
  'Greeting cards use the current SmartTheme border color');

greetingsPopup.querySelectorAll('.freesia-gallery-greeting-jump')[0].click();
await wait();
assert.equal(dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup'), null,
  'Choosing a greeting closes the preview popup before navigation');
assert.equal(dom.window.document.activeElement.id, 'firstmessage_textarea',
  'The default greeting action focuses the native first-message editor');

greetingsButton.click();
greetingsPopup = dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup[open]');
greetingsPopup.querySelectorAll('.freesia-gallery-greeting-jump')[2].click();
await wait();
const nativeAlternatePopup = dom.window.document.querySelector('dialog.popup[open] .alternate_greeting[data-index="1"] .alternate_greeting_text');
assert.ok(nativeAlternatePopup, 'An alternate greeting jump opens the host-native alternate-greeting editor');
assert.equal(dom.window.document.activeElement, nativeAlternatePopup,
  'The alternate greeting action focuses the exact matching editor field');
assert.equal(context.lastSelectedCharacter, 0, 'Greeting navigation keeps the matching character selected');
assert.equal(context.lastSelectionOptions.switchMenu, true);
assert.equal(context.editorOpened, true, 'Greeting navigation opens the native character edit panel');
assert.equal(context.menuType, 'character_edit');
nativeAlternatePopup.closest('dialog.popup').remove();

dom.window.document.querySelector('.freesia-gallery-character-link').dispatchEvent(
  new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }),
);
await wait();
assert.equal(context.lastSelectedCharacter, 0, 'The name action selects the matching character');
assert.equal(context.lastSelectionOptions.switchMenu, true);
assert.equal(context.editorOpened, true, 'The name action opens the native character edit panel');
assert.equal(context.menuType, 'character_edit');

greetingsButton.click();
assert.ok(dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup[open]'));
gallery.stop();
assert.equal(dom.window.document.querySelector('dialog.popup.freesia-gallery-greetings-popup'), null,
  'Module teardown removes any open greeting popup');
dom.window.close();
console.log('TLE gallery display-scope settings, legacy-setting migration, chat filtering, ordering and refresh behavior passed.');
