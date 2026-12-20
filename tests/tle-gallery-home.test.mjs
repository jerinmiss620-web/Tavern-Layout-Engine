import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const manifest = JSON.parse(read('channels/stable.json'));
const version = manifest.release.version;
const stableCore = read(manifest.release.source_path);
const core = read('development/organizer/TLE.js');
const moduleSource = read('development/gallery-home/gallery-home.js');
const developmentVersion = core.match(/Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/)?.[1]
  || core.match(/\bvar version = ["'](\d+\.\d+\.\d+)["']/)?.[1];
const usesV3 = core.includes('channels/test-runtime-packages.json');

assert.match(version, /^\d+\.\d+\.\d+$/);
assert.ok(stableCore.includes('var version = "' + version + '"'),
  'The Stable Core snapshot remains pinned to channels/stable.json');
assert.ok(developmentVersion, 'The development Core exposes its own version');
const galleryVersionAnchor = moduleSource.match(/const VERSION = '([^']+)';/);
assert.ok(galleryVersionAnchor, 'The maintained Gallery source exposes its own component version');
const embeddedGallerySource = moduleSource.replace(
  galleryVersionAnchor[0],
  "const VERSION = '" + developmentVersion + "';",
);
if (usesV3) {
  assert.ok(developmentVersion, 'The Core v3 development artifact exposes its injected Runtime version');
  assert.ok(core.includes('createTLECoreRuntime') && core.includes('startTLECore'),
    'Core v3 starts the independent Runtime package architecture');
  assert.ok(core.includes('"gallery.home"'),
    'Core v3 declares Gallery Home as an independent Runtime package');
  assert.ok(core.includes('channels/test-runtime-packages.json'),
    'Core v3 resolves Gallery Home through the selected Runtime package feed');
  assert.doesNotMatch(core, /function createTLEGalleryHome\(/,
    'Core v3 must not embed the independent Gallery Home module implementation');
} else {
  assert.ok(core.includes(embeddedGallerySource),
    'Development Core must embed the maintained Gallery source byte-for-byte with its Core fallback version pinned');
}
assert.match(moduleSource, /function isCharacterManagementDrawerOpen\(\)/,
  'Gallery navigation separately verifies that the outer native drawer is open');
assert.match(moduleSource, /function isCharacterManagementDrawerVisible\(\)/,
  'Gallery navigation verifies that the completed editor is actually visible');
assert.match(moduleSource, /rightPanel\.style\.visibility = 'hidden'/,
  'The default management screen stays concealed during the transition');
assert.match(moduleSource, /await openCharacterManagementDrawer\(waitForNativeCondition\)/,
  'Gallery opens the outer drawer while keeping its intermediate screen hidden');
if (!usesV3) {
assert.match(core, /#\$\{ID\.nav\} > button \{\s*position: relative;\s*display: flex;/,
  'nav button positioning must live in the base rule');
assert.doesNotMatch(core, /#\$\{ID\.nav\} > button \{ position: relative; \}/,
  'no late one-property nav override may remain');
assert.match(core, /#\$\{ID\.chatToolsPanel\}\[data-page="recent"\],\s*#\$\{ID\.chatToolsPanel\}\[data-page="plans"\],\s*#\$\{ID\.chatToolsPanel\}\[data-page="session.mask"\] \{ height: min\(80dvh, 700px\); \}/,
  'identical recent, plans and Mask Hero page heights must share one rule');
assert.match(core, /#\$\{ID\.presetSettings\}, #\$\{ID\.presetPrompts\} \{\s*display: block;\s*min-width: 0;/,
  'preset display must be merged into its base rule');
const characterListRuleStart = core.indexOf('body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select {');
const characterListRuleEnd = core.indexOf('\n  }', characterListRuleStart);
const characterListRule = core.slice(characterListRuleStart, characterListRuleEnd);
assert.ok(characterListRuleStart >= 0 && characterListRuleEnd > characterListRuleStart);
assert.doesNotMatch(characterListRule, /min-width:\s*0;/,
  'the repeated character-list min-width declaration must stay removed');


}
assert.match(moduleSource, /function createTLEGalleryHome\(window, document\)/);
assert.match(moduleSource, /const VERSION = '\d+\.\d+\.\d+'/);
assert.match(moduleSource, /window\[GLOBAL_NAME\] = api;\s*return api;/);
assert.doesNotMatch(moduleSource, /DOMContentLoaded/, 'TLE Core owns gallery startup; the module does not auto-start itself');
if (!usesV3) {
assert.match(core, /galleryHome = createTLEGalleryHome\(HOST_WIN, HOST_DOC\);\s*galleryHome\.setEnabled\(recordPreviewEnabled\);/);
assert.match(core, /galleryHome\.start\(\)/);
assert.match(core, /try \{ galleryHome\?\.stop\(\); \}/, 'TLE destroy must stop the gallery');
assert.ok(core.includes(`version: '${developmentVersion}',`), 'Core API version must match the development Core version');
assert.doesNotMatch(core, /<small class='tle-muted' data-tle-gallery-version/,
  'The Record Preview setting must not duplicate the module version inline.');
assert.match(core, /querySelectorAll\('\[data-tle-gallery-version\]'\)\.forEach\(node => node\.remove\(\)/,
  'Legacy Gallery version badges are removed when an existing panel is migrated.');
assert.match(core, /'gallery\.home': '首页 · 记录预览'/,
  'Gallery Home appears in the compact internal module-version list.');
assert.match(core, /模块内部版本/,
  'The internal version list is nested under Version & Update.');
assert.match(core, /function updateGalleryHomeVersionLabel\(availableModules = null\)/,
  'The displayed version is derived from Gallery Home runtime state');
assert.match(core, /moduleKernel\.get\('gallery\.home'\)/,
  'The displayed module version is read from the registered runtime record');
assert.match(core, /const manifestModule = Array\.isArray\(availableModules\)/,
  'The displayed version can be derived from the current module manifest before module takeover');
assert.match(core, /updateGalleryHomeVersionLabel\(loaderModules\)/,
  'The displayed version refreshes after the module manifest is read');
assert.match(core, /galleryHomeOwner === 'module' && moduleState\?\.status === 'active'/,
  'The label identifies the active independent Gallery Home module');
assert.match(core, /galleryHomeOwner === 'fallback' && implementationVersion/,
  'The label distinguishes the Core fallback from the remote module');
assert.match(core, /Core 回退 v/,
  'The Core fallback label reports its actual embedded implementation version');
assert.match(core, /function onGalleryModuleLifecycle\(payload, meta\)[\s\S]*?updateGalleryHomeVersionLabel\(\)/,
  'The version label refreshes when Gallery Home module lifecycle changes');

}
if (usesV3) {
  assert.ok(core.includes('createTLEHDAvatarEngine') && core.includes('4.5.14'),
    'Core v3 bundles the maintained HD Avatar Engine implementation');
  for (const selector of ['.freesia-gallery-avatar img', '.freesia-gallery-avatar-frame img', '.freesia-gallery-detail-avatar img']) {
    assert.ok(core.includes(selector), 'Core v3 retains HD Avatar support for ' + selector);
  }
} else {
assert.match(core, /const VERSION = '4\.5\.14'/, 'The integrated HD avatar engine is updated');
assert.match(core, /const SELECTOR = '[^']*\.freesia-gallery-avatar img, \.freesia-gallery-avatar-frame img, \.freesia-gallery-detail-avatar img';/, 'The HD engine targets both the current isolated gallery avatar frame and the legacy wrapper');
}

const cssStart = moduleSource.indexOf('    const CSS = [');
const cssEnd = moduleSource.indexOf("    ].join('\\n');", cssStart);
assert.ok(cssStart >= 0 && cssEnd > cssStart);
function splitSelectorList(selector) {
  const result = [];
  let start = 0;
  let parentheses = 0;
  let brackets = 0;
  let quote = '';
  let escaped = false;
  for (let index = 0; index < selector.length; index++) {
    const character = selector[index];
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (character === '\\') { escaped = true; continue; }
      if (character === quote) quote = '';
      continue;
    }
    if (character === '"' || character === "'") { quote = character; continue; }
    if (character === '(') parentheses++;
    else if (character === ')') parentheses--;
    else if (character === '[') brackets++;
    else if (character === ']') brackets--;
    else if (character === ',' && parentheses === 0 && brackets === 0) {
      result.push(selector.slice(start, index).trim());
      start = index + 1;
    }
  }
  const last = selector.slice(start).trim();
  if (last) result.push(last);
  return result;
}
const selectors = [];
for (const line of moduleSource.slice(cssStart, cssEnd).split('\n')) {
  const fragments = [...line.matchAll(/"(?:\\.|[^"\\])*"/g)].map(match => JSON.parse(match[0]));
  if (!fragments.length) continue;
  let rule = fragments.join('__TLE_DYNAMIC_SELECTOR__').trim();
  let mediaContext = '';
  if (rule.startsWith('@media')) {
    const media = rule.match(/^(@media[^{}]+)\{\s*(.*?)\s*\}\s*$/);
    assert.ok(media, 'Responsive CSS rules must have balanced media wrappers');
    mediaContext = media[1].trim();
    rule = media[2].trim();
  }
  const brace = rule.indexOf('{');
  if (brace < 0) continue;
  for (const selector of splitSelectorList(rule.slice(0, brace))) {
    selectors.push(mediaContext + '|' + selector);
  }
}
assert.equal(new Set(selectors).size, selectors.length,
  'No duplicate CSS selectors within the same responsive context');
assert.doesNotMatch(moduleSource, /\bexpandedAll\b/, 'Unused gallery expansion state must not remain');
assert.doesNotMatch(moduleSource, /\bhdAvatarEngine\b/, 'Gallery module must not own the separate HD-avatar engine lifecycle');
assert.match(moduleSource, /--freesia-gallery-detail-main-gap: 5px/);
assert.match(moduleSource, /--freesia-gallery-avatar-radius: 12px;/, 'The preview and detail avatar surfaces share one radius token');
assert.match(moduleSource, /\.freesia-gallery-detail-avatar \{[^}]*border-radius: var\(--freesia-gallery-avatar-radius, 12px\) !important;/, 'The detail avatar frame uses the shared outer avatar radius');
assert.match(moduleSource, /\.freesia-gallery-detail-avatar > img \{[^}]*border-radius: inherit !important;/, 'The detail avatar image fills the 2:3 frame and inherits its radius');
assert.match(moduleSource, /\.freesia-gallery-card \{[^}]*aspect-ratio: 2 \/ 3;[^}]*--freesia-gallery-card-radius: var\(--freesia-gallery-avatar-radius, 12px\);[^}]*border: 0 !important;[^}]*box-shadow: none !important;/, "The TLE card owns a fixed 2:3 frame with 12px radius and no border or shadow");
assert.match(moduleSource, /\.freesia-gallery-card-identity > \.freesia-gallery-avatar-frame \{[^}]*width: 100% !important;[^}]*height: 100% !important;[^}]*border: 0 !important;[^}]*box-shadow: none !important;/, "The dedicated avatar frame fills the TLE card and strips theme decoration");
assert.match(moduleSource, /\.freesia-gallery-card-identity > \.freesia-gallery-avatar-frame > img \{[^}]*width: 100% !important;[^}]*height: 100% !important;[^}]*border: 0 !important;[^}]*box-shadow: none !important;[^}]*object-fit: cover !important;/, "The avatar image fills the frame using cover without borders or shadows");
assert.match(moduleSource, /nativeImage\.cloneNode\(false\)/, "Only the native image node is copied to preserve its high-resolution source");
assert.match(moduleSource, /\['id', 'class', 'style', 'width', 'height', 'border'\]\.forEach\(attribute => image\.removeAttribute\(attribute\)\)/, "Theme classes, inline styling, IDs and intrinsic dimensions are stripped from the cloned image");
assert.match(moduleSource, /const avatar = createElement\('div', 'freesia-gallery-avatar-frame'\)/, "The gallery uses its own wrapper rather than the generic .avatar class");
assert.doesNotMatch(moduleSource, /\.freesia-gallery-card-identity > \.avatar/, "No generic theme avatar selector is used inside the record preview");
assert.match(moduleSource, /\.freesia-gallery-card-overlay \{[^}]*inset: auto 0 0;[^}]*width: auto;[^}]*min-height: 48%;[^}]*max-height: 60%;/, "The gradient uses the fixed avatar frame rather than measuring theme image geometry");

assert.match(moduleSource, /\.freesia-gallery-card-identity \{[^}]*border-radius: inherit !important;/, "The identity layer inherits the card radius");
assert.match(moduleSource, /--freesia-gallery-detail-columns: 104px minmax\(0, 1fr\)/);
assert.match(moduleSource, /align-self: stretch/);
assert.match(moduleSource, /freesia-gallery-description-wrap \{[^}]*flex: 1 1 0/);
assert.match(moduleSource, /freesia-gallery-description \{[^}]*flex: 1 1 auto/);
assert.match(moduleSource, /Math\.min\(2, state\.layoutSettings\.columns\)/);

assert.match(moduleSource, /const DEFAULT_DISPLAY_MODE = 'chatted'/);
assert.match(moduleSource, /const MAX_GALLERY_RECENT_CHATS = 1000/);
assert.match(moduleSource, /displayMode: parsed\.displayMode === 'all' \? 'all' : DEFAULT_DISPLAY_MODE/);
assert.match(moduleSource, /id = 'freesiaGalleryDisplayMode'/);
assert.match(moduleSource, /只显示有聊天记录的角色/);
assert.match(moduleSource, /显示全部角色/);
assert.match(moduleSource, /body: JSON\.stringify\(\{ max: MAX_GALLERY_RECENT_CHATS/);
assert.match(moduleSource, /const showAllCharacters = state\.layoutSettings\.displayMode === 'all'/);
assert.match(moduleSource, /if \(showAllCharacters && aHasChats !== bHasChats\)/);
assert.match(moduleSource, /if \(displayModeChanged\) void refresh\(\)/);

assert.match(moduleSource, /setEnabled: function \(enabled\)/);
assert.match(moduleSource, /if \(state\.started \|\| !state\.enabled \|\| typeof document === 'undefined'\)/);
assert.match(moduleSource, /if \(!next\) stop\(\);\s*else start\(\);/);
assert.ok(moduleSource.includes("document.querySelectorAll('dialog.popup').forEach(attachGallerySettingsToNativePopup)"));
assert.match(moduleSource, /setHeader\('记录预览'/);
assert.match(moduleSource, /setHeader\('记录详情'/);
assert.match(moduleSource, /切换到酒馆默认首页/);
assert.match(moduleSource, /border-image: none !important/);
assert.match(moduleSource, /text-align: left !important/);
assert.match(moduleSource, /freesia-gallery-detail-session-card \.chatName/);
assert.match(moduleSource, /freesia-gallery-file-session-card \.chatName/);
assert.ok(moduleSource.includes("nativeVersion.cloneNode(true)"), "Preserve the native SillyTavern version below the Record Preview title");
assert.ok(moduleSource.includes(".freesia-gallery-title-group > .welcomeHeaderVersionDisplay"), "Render the version as a compact subtitle");
assert.match(moduleSource, /createElement\('article', 'freesia-gallery-card'\)/, "Gallery cards use the TLE-owned outer card, not native recentChat styling");
assert.doesNotMatch(moduleSource, /createElement\('article', 'recentChat freesia-gallery-card'\)/);
assert.match(moduleSource, /aspect-ratio: 2 \/ 3/, "Record preview cards use a 2:3 portrait ratio");
assert.match(moduleSource, /grid-auto-rows: auto; align-items: start; align-content: start;/, "Grid rows must size to card content instead of stretching to fill the grid container");
assert.match(moduleSource, /\.freesia-gallery-card \{[^}]*aspect-ratio: 2 \/ 3; align-self: start;/, "Each card keeps its 2:3 aspect ratio without grid-item stretching");
assert.doesNotMatch(moduleSource, /GRID_CLASS \+ " \{[^"]*(?:grid-auto-rows: 1fr|align-items: stretch)/, "Gallery grid must not force portrait cards into equal stretched row heights");
assert.match(moduleSource, /const overlay = createElement\('div', 'freesia-gallery-card-overlay'\)/);
assert.match(moduleSource, /overlay\.append\(heading, dateRow, messageContainer, stats\);/);
assert.match(moduleSource, /card\.append\(identity, overlay\);/);
assert.doesNotMatch(moduleSource, /freesia-gallery-card-latest|--freesia-gallery-action-size|--freesia-gallery-action-padding/);
assert.match(moduleSource, /-webkit-line-clamp: 2; line-clamp: 2;/, "The recent-chat preview is capped at exactly two lines");
assert.doesNotMatch(moduleSource, /-webkit-line-clamp: 12|line-clamp: 12/, "The preview must not expand into a long paragraph");
assert.match(moduleSource, /\.freesia-gallery-card-overlay \{[^}]*inset: auto 0 0;[^}]*width: auto;[^}]*min-height: 48%;[^}]*height: auto;[^}]*max-height: 60%;[^}]*linear-gradient\(180deg/, "The gradient uses a fixed overlay area attached to the TLE avatar card");
assert.match(moduleSource, /\.freesia-gallery-card-overlay \{[^}]*gap: 2px;[^}]*padding: 30px 5px 5px;/, "The overlay uses compact vertical spacing and five-pixel side/bottom padding");
assert.match(moduleSource, /rgba\(0, 0, 0, 0\) 0%, rgba\(0, 0, 0, 0\.035\) 14%, rgba\(0, 0, 0, 0\.12\) 30%, rgba\(0, 0, 0, 0\.32\) 46%, rgba\(0, 0, 0, 0\.56\) 64%, rgba\(0, 0, 0, 0\.78\) 82%, rgba\(0, 0, 0, 0\.92\) 100%/, "The gradient fades gradually across an expanded area with multiple intermediate stops");
assert.doesNotMatch(moduleSource, /\.freesia-gallery-card-overlay \{[^}]*inset: 0;/, "The overlay must not cover the full card");
assert.match(moduleSource, /\.freesia-gallery-card-overlay > \.chatStats \{[^}]*flex-direction: row;[^}]*align-items: end !important;[^}]*justify-content: flex-end !important;[^}]*font-size: 0\.85em; gap: 6px;/, "Message count and file size stay right-aligned and bottom-aligned");
assert.doesNotMatch(moduleSource, /\.freesia-gallery-card-overlay > \.chatStats \{[^}]*line-height:/, "The stats row does not force a custom line-height");
assert.match(moduleSource, /\.freesia-gallery-chat-actions button \{[^}]*background: transparent !important;[^}]*background-image: none !important;[^}]*border: 0 !important;[^}]*box-shadow: none !important;/, "Action icons have no button base, background, border or shadow");
assert.match(moduleSource, /freesia-gallery-card-date-row \{[^}]*justify-content: flex-start;[^}]*gap: 0;/, "The date row uses zero gap to preserve the full date width");
assert.match(moduleSource, /freesia-gallery-card-date-row \.chatDate \{[^}]*flex: 1 1 auto;/, "The date expands into the available row width");
assert.match(moduleSource, /freesia-gallery-chat-actions \{[^}]*gap: 2px; margin-inline-start: 0;/, "The action group stays compact and does not push the date away");
assert.match(moduleSource, /freesia-gallery-chat-actions button \{[^}]*flex: 0 0 24px;[^}]*width: 24px !important;[^}]*height: 24px !important;[^}]*padding: 0 !important;/, "Native actions retain their behavior but use compact 24px icon buttons");
assert.match(moduleSource, /--freesia-gallery-overlay-color: #fff;[^\n]*color: var\(--freesia-gallery-overlay-color, #fff\)/, "The card overlay owns a fixed high-contrast text color");
assert.match(moduleSource, /freesia-gallery-card-date-row \.chatDate \{[^}]*color: var\(--freesia-gallery-overlay-color, #fff\) !important;/, "The date ignores inherited theme text colors");
assert.match(moduleSource, /freesia-gallery-chat-actions button \{[^}]*color: var\(--freesia-gallery-overlay-color, #fff\) !important;/, "All card action buttons use the fixed overlay color");
assert.match(moduleSource, /freesia-gallery-character-pin\.active \{[^}]*color: var\(--freesia-gallery-overlay-color, #fff\) !important;/, "The active pin does not inherit a potentially low-contrast theme accent");
assert.match(moduleSource, /freesia-gallery-card-overlay > \.chatStats \{[^}]*color: var\(--freesia-gallery-overlay-color, #fff\) !important;/, "Bottom statistics use the same fixed overlay color");
assert.match(moduleSource, /\.freesia-gallery-card-overlay > \.chatMessageContainer \{[^}]*flex: 0 0 auto;[^}]*max-height: 2\.7em;/, "The preview container is limited to two lines and does not consume the card's remaining height");
assert.ok(moduleSource.includes("justify-content: space-between; text-align: left !important; flex-wrap: var(--freesia-gallery-detail-heading-wrap"), "Keep character and lorebook at opposite ends of one heading row");
assert.ok(moduleSource.includes("text-align: right !important; }"), "Right-align the bound lorebook");
assert.match(moduleSource, /async function selectCharacterForEditor\(getContext, targetIndex, expectedAvatar, waitForNativeCondition\)/,
  'The editor navigation uses a separately testable native API sequence');
assert.match(moduleSource, /await context\.selectCharacterById\(targetIndex\)/,
  'The native API still performs the host-supported character switch');
const editorNavigationStart = moduleSource.indexOf('async function selectCharacterForEditor(');
const editorNavigationEnd = moduleSource.indexOf('const GLOBAL_NAME', editorNavigationStart);
const editorNavigation = moduleSource.slice(editorNavigationStart, editorNavigationEnd);
assert.ok(editorNavigation.indexOf('await openCharacterManagementDrawer(waitForNativeCondition)')
  < editorNavigation.indexOf('await context.selectCharacterById(targetIndex)'),
  'The destination drawer opens before selectCharacterById can expose the recent-chat page');
assert.match(moduleSource, /nativeHeader\.click\(\)/,
  'The native selected-character header event opens the character editor form.');
assert.match(moduleSource, /await fallbackContext\.selectCharacterById\(resolvedIndex, \{ switchMenu: true \}\)/,
  'The second native API call enters the already-selected character editor path');
assert.match(moduleSource, /await selectCharacterForEditor\(\s*\(\) => getContext\(\),\s*targetIndex,\s*expectedAvatar,\s*waitForNativeCondition\s*\)/);
assert.match(moduleSource, /getElementById\('rm_button_selected_ch'\)/,
  'The editor path uses the host native selected-character button.');
assert.ok(!moduleSource.includes("importHostModule('/script.js')"),
  'Gallery Home must not re-import the cyclic host entry module from its Blob context.');
assert.match(moduleSource, /rightPanel\?\.dataset\.menuType === 'character_edit'/);
assert.match(moduleSource, /getElementById\('rm_ch_create_block'\)/);
assert.match(moduleSource, /function waitForNativeCondition\(predicate, timeoutMs = 2500\)/,
  'Wait for the host native editor transition instead of checking immediately');
assert.match(moduleSource, /character_name_pole/);
assert.doesNotMatch(moduleSource, /min-height: 36px/,
  'Mobile greeting buttons retain natural host sizing without an artificial minimum height');
assert.match(moduleSource, /function getCharacterAttributionLabel\(character\)/);
assert.match(moduleSource, /data\?\.creator/);
assert.match(moduleSource, /data\?\.tags/);
assert.doesNotMatch(moduleSource, /date_added|getCharacterImportAgeLabel/);
assert.match(moduleSource, /character\.fav/);
assert.match(moduleSource, /function getCharacterGreetingEntries\(character\)/);
assert.match(moduleSource, /data\?\.alternate_greetings/);
assert.match(moduleSource, /function openGreetingsDialog\(character, entries\)/);
assert.match(moduleSource, /getElementById\('popup_template'\)/);
assert.match(moduleSource, /dialog\.popup\.freesia-gallery-greetings-popup/);
assert.ok(moduleSource.includes('async function openCharacterGreetingEditor(avatar, entry)'));
assert.match(moduleSource, /firstmessage_textarea/);
assert.match(moduleSource, /open_alternate_greetings/);
assert.match(moduleSource, /alternate_greeting_text/);
assert.match(moduleSource, /freesia-gallery-greeting-jump/);
assert.match(moduleSource, /text_pole freesia-gallery-greeting-preview/);
assert.match(moduleSource, /freesia-gallery-greeting-item-heading/);
assert.ok(moduleSource.includes("'跳转'"));
assert.doesNotMatch(moduleSource, /定位编辑/);
assert.doesNotMatch(moduleSource, /dialog\.freesia-gallery-greetings-dialog/);
assert.match(moduleSource, /async function openBoundLorebook\(worldName\)/);
assert.match(moduleSource, /await importHostModule\('\/scripts\/world-info\.js'\)/);
assert.match(moduleSource, /openWorldInfoEditor\(name\)/);
assert.match(moduleSource, /world_editor_select/);
assert.match(moduleSource, /createNavigationLink\(/);
assert.match(moduleSource, /freesia-gallery-character-name/);
assert.match(moduleSource, /fa-solid fa-star fav_on freesia-gallery-detail-favorite/);
assert.doesNotMatch(moduleSource, /freesia-gallery-character-edit-button/,
  'The record detail no longer offers a character-editor jump button');
assert.match(moduleSource, /function openCharacterDescriptionEditor\(character, preview\)/);
assert.match(moduleSource, /context\.POPUP_TYPE\.INPUT/);
const descriptionEditorSource = moduleSource.match(/async function openCharacterDescriptionEditor[\s\S]*?\n    function getCharacterAttributionLabel/);
assert.ok(descriptionEditorSource, 'The description editor implementation is available for native popup checks.');
assert.match(descriptionEditorSource[0], /rows: 18/);
assert.match(descriptionEditorSource[0], /wide: true/);
assert.match(descriptionEditorSource[0], /large: true/,
  'The native INPUT popup must use the host large-dialogue sizing.');
assert.match(descriptionEditorSource[0], /onOpen: popup => \{[\s\S]*?freesia-gallery-description-editor-popup/,
  'The editor must scope its layout rules to this one native popup.');
assert.doesNotMatch(descriptionEditorSource[0], /allowVerticalScrolling:\s*true/,
  'The textarea scrolls internally; popup-content scrolling is not used.');
assert.match(moduleSource, /dialog\.popup\.freesia-gallery-description-editor-popup \.popup-content \{[^}]*flex: 0 0 auto;/);
assert.match(moduleSource, /dialog\.popup\.freesia-gallery-description-editor-popup textarea\.popup-input \{[^}]*flex: 1 1 auto;[^}]*min-height: 0;[^}]*max-height: none;/);
assert.match(moduleSource, /\/api\/characters\/merge-attributes/);
assert.match(moduleSource, /data: \{ description: value \}/);
assert.doesNotMatch(moduleSource, /freesia-gallery-character-link/);
assert.match(moduleSource, /freesia-gallery-lorebook/);
assert.match(moduleSource, /freesia-gallery-detail-chat-count/);
assert.match(moduleSource, /\.freesia-gallery-chat-count \{[^}]*font-size: clamp\(10px,0\.72em,12px\);/, "The chat count uses a bounded readable font size");
assert.ok(moduleSource.includes("main.append(heading, metadata, descriptionWrap);"),
  "Detail layout keeps the same three rows; the expand icon is inside the existing description row");
assert.match(moduleSource, /freesia-gallery-description-edit \{ position: absolute;/,
  "The description editor control overlays the description area instead of creating a new row");
assert.match(moduleSource, /freesia-gallery-description-wrap \{ position: relative; display: flex; flex: 1 1 0;/);
assert.match(moduleSource, /--freesia-gallery-description-padding: 8px 10px/,
  "Desktop description padding has a base value outside the mobile media query");
assert.match(moduleSource, /freesia-gallery-detail-meta/);
assert.match(moduleSource, /freesia-gallery-greetings-button/);
assert.match(moduleSource, /freesia-gallery-greeting-preview/);
assert.match(moduleSource, /freesia-gallery-greetings-heading/);
assert.match(moduleSource, /freesia-gallery-greetings-count/);
assert.match(moduleSource, /min-height: 9em/);
assert.match(moduleSource, /text_pole freesia-gallery-greeting-preview/);
assert.match(moduleSource, /freesia-gallery-greeting-jump/);
assert.match(moduleSource, /height: 9em/);
assert.ok(moduleSource.includes('aspect-ratio: 2 / 3 !important;'));
assert.ok(moduleSource.includes('popup-controls freesia-gallery-greetings-footer'));
assert.ok(moduleSource.includes("menu_button freesia-gallery-greetings-cancel', '取消'"));
assert.ok(moduleSource.includes('freesia-gallery-greeting-label { flex: 1 1 auto; min-width: 0; font-size: 1em;'));
assert.doesNotMatch(moduleSource, /createElement\('div', 'popup-button-close right_menu_button/);
assert.match(moduleSource, /setPage\('files'\);\s*renderFiles\(\)/);
assert.doesNotMatch(moduleSource, /detailManageButton|freesia-gallery-manage|freesia-gallery-description-header|freesia-gallery-description-label|const filesButton/, "Remove redundant action buttons and description title row");


const popupObserverStart = moduleSource.indexOf('function observeNativeSettingsPopups()');
const popupObserverEnd = moduleSource.indexOf('function findCharacter(', popupObserverStart);
assert.ok(popupObserverStart >= 0 && popupObserverEnd > popupObserverStart,
  'Gallery Home native popup observer must remain available.');
const popupObserver = moduleSource.slice(popupObserverStart, popupObserverEnd);
assert.match(popupObserver, /observe\(document\.body, \{ childList: true \}\)/,
  'Gallery Home should observe only body-level native popup insertion/removal.');
assert.doesNotMatch(popupObserver, /subtree:\s*true/,
  'Gallery Home popup observer must not wake for ordinary chat subtree mutations.');
assert.doesNotMatch(popupObserver, /inspect\(record\.target\)/,
  'Gallery Home should not rescan a mutation target for every popup observer callback.');

assert.doesNotMatch(moduleSource, /freesia-gallery-version/);
assert.doesNotMatch(moduleSource, /setHeader\('角色画廊'/);
if (usesV3) {
  assert.match(core, /recordPreviewInput\.dataset\.tleSetting = "record-preview-enabled"/,
    'The Engine Hub exposes the Record Preview preference through its owned setting control.');
  assert.ok(core.includes('tle.home.recordPreview.enabled') && core.includes('gallery.home'),
    'The built Core retains the legacy preference and Gallery Home integration.');
  const { createFeatureSettings } = await import('../runtime/core/engine-feature-settings.js');
  const input = { dataset: { tleSetting: 'record-preview-enabled' } };
  const storage = new Map([['tle.home.recordPreview.enabled', 'false']]);
  const changes = [];
  const preferences = createFeatureSettings({
    hostWindow: { localStorage: { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v) } },
    getModuleAPI(id) {
      assert.equal(id, 'gallery.home');
      return { setEnabled: enabled => changes.push([enabled, storage.get('tle.home.recordPreview.enabled')]) };
    },
  }, [input]);
  preferences.refresh();
  assert.equal(input.checked, false);
  assert.equal(storage.get('tle.home.recordPreview.enabled'), 'false');
  assert.deepEqual(changes, []);
  input.checked = true;
  preferences.change(input);
  assert.deepEqual(changes, [[true, 'true']]);
  storage.clear();
  preferences.refresh();
  assert.equal(input.checked, true);
} else {
  assert.match(core, /getStoredBool\(RECORD_PREVIEW_ENABLED_KEY, true\)/);
  assert.match(core, /data-tle-setting="record-preview-enabled"/);
  assert.match(core, /点击首页右上角的切换图标/);
  assert.match(core, /galleryHome\.setEnabled\(recordPreviewEnabled\)/);
  assert.match(core, /home-avatar-pseudo-disabled/);
  assert.match(core, /home-avatar-border-image-disabled/);
}
assert.doesNotMatch(moduleSource, /syncAvatarCompatibility|avatarCompatibility|setAvatarCompatibility|hdAvatarEngine/, 'The fixed TLE avatar style has no retired compatibility toggle or HD-engine lifecycle runtime');
assert.match(moduleSource, /function renderPagination\(total\)/, 'Gallery pagination remains part of the preview runtime');
assert.match(moduleSource, /function renderGallery\(groups, source, error\)/, 'Gallery rendering remains part of the preview runtime');
new vm.Script(moduleSource, { filename: 'development/gallery-home/gallery-home.js' });
new vm.Script(core, { filename: 'development/organizer/TLE.js' });
console.log('TLE gallery integration, independent 2:3 card radius, display-scope filtering, recency ordering, pagination settings and native action behavior checks passed.');
