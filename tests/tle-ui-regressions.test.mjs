import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { usesRuntimeV3 } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const manifest = JSON.parse(read('tests/fixtures/legacy/stable-v2.json'));
const testManifest = JSON.parse(read('channels/test.json'));
const core = read(manifest.release.source_path);
const development = read('development/organizer/TLE.js');

const coreVersion = core.match(/Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/)?.[1];
const developmentVersion = development.match(/Tavern Layout Engine · Host Diagnostics 2\.0 · v(\d+\.\d+\.\d+)/)?.[1];
assert.equal(coreVersion, manifest.release.version, 'UI regression fixture must use the published Stable Core version.');
if (!usesRuntimeV3()) {
  assert.equal(developmentVersion, testManifest.release.version, 'Development Core must match the pinned Test Core candidate version.');
}

function functionBlock(name) {
  const lines = core.split('\n');
  const signature = '  function ' + name + '(';
  const asyncSignature = '  async function ' + name + '(';
  const start = lines.findIndex(line => line.startsWith(signature) || line.startsWith(asyncSignature));
  assert.notEqual(start, -1, 'Missing Core function: ' + name);
  let end = start + 1;
  while (end < lines.length
    && !lines[end].startsWith('  function ')
    && !lines[end].startsWith('  async function ')) end++;
  return lines.slice(start, end).join('\n');
}

const chatShortcut = functionBlock('createChatShortcut');
assert.match(chatShortcut, /fa-regular fa-message/,
  'Chat return shortcut must use the requested regular f27a glyph.');
assert.doesNotMatch(chatShortcut, /fa-solid fa-message/,
  'Chat return shortcut must not use the solid message glyph.');

const style = functionBlock('createStyle');
const optionalStart = style.indexOf('#${ID.panel} .tle-optional-card .tle-optional-actions {');
const optionalEnd = style.indexOf('/* TLE-owned button labels never wrap.', optionalStart);
assert.ok(optionalStart >= 0 && optionalEnd > optionalStart,
  'Optional package action layout must be part of the canonical TLE stylesheet.');
const optionalActions = style.slice(optionalStart, optionalEnd);
assert.ok(optionalActions.includes('display: flex !important;'),
  'Optional package action controls must use a horizontal flex row.');
assert.ok(optionalActions.includes('flex-flow: row wrap !important;'),
  'Optional package action controls must wrap naturally when space is insufficient.');
assert.ok(optionalActions.includes('width: auto !important;'),
  'Optional package buttons must not be forced to full-width rows.');
assert.ok(optionalActions.includes('.menu_button[hidden]'));
assert.ok(optionalActions.includes('display: none !important;'),
  'Unavailable actions must respect the hidden attribute despite Tavern button styles.');

const optionalCard = functionBlock('optionalCardMarkup');
assert.match(optionalCard, /tle-optional-card-header/);
assert.match(optionalCard, /tle-optional-title-line/);
assert.match(optionalCard, /tle-optional-version/);
assert.match(optionalCard, /tle-optional-summary/);
assert.match(optionalCard, /tle-optional-meta/);
assert.match(optionalCard, /tle-optional-status/);
assert.match(optionalCard, /tle-optional-more/);
assert.match(core, /tle-optional-package-list[\s\S]*optionalCardMarkup\('wallpaper'\)[\s\S]*optionalCardMarkup\('override'\)/,
  'Both optional packages must be rendered inside a separated card list.');

const cardStart = style.indexOf('#${ID.panel} .tle-optional-package-list {');
const cardEnd = style.indexOf('/* TLE-owned button labels never wrap.', cardStart);
assert.ok(cardStart >= 0 && cardEnd > cardStart, 'Optional package card styling must be in the canonical stylesheet.');
const cardStyles = style.slice(cardStart, cardEnd);
for (const rule of ['display: grid;', 'gap: 12px;', 'border-radius: 12px;', 'padding: 12px;', 'background:', 'border-top:', 'flex-flow: row wrap !important;']) {
  assert.ok(cardStyles.includes(rule), 'Optional package cards are missing layout rule: ' + rule);
}

const infoStyle = style.slice(style.indexOf('#${ID.panel} .tle-info-settings {'), style.indexOf('#${ID.panel} .tle-info-subheading {'));
assert.match(infoStyle, /grid-template-columns: minmax\(0,1fr\) repeat\(3,48px\)/,
  'Information-station option columns must have fixed, matching widths.');
assert.match(infoStyle, /tle-info-option-disabled/);

const infoRenderer = functionBlock('renderInfoSettings');
assert.match(infoRenderer, /tle-info-option-disabled/);
assert.match(infoRenderer, /fa-solid fa-ban/);
assert.doesNotMatch(infoRenderer, /<small>仅跳转/,
  'Unsupported quick switch must use an aligned disabled icon, not a text label.');

const quickCatalog = functionBlock('quickCatalog');
const apiStart = quickCatalog.indexOf("if (id === 'api') {");
const apiEnd = quickCatalog.indexOf("if (id === 'worldInfo')", apiStart);
assert.ok(apiStart >= 0 && apiEnd > apiStart, 'API quick-switch catalog must exist.');
const apiCatalog = quickCatalog.slice(apiStart, apiEnd);
assert.match(apiCatalog, /quickSelectItems\('connection_profiles', '连接配置'\)/,
  'API quick switch must show the existing native connection profile list.');
assert.match(apiCatalog, /quickModelSelects\(\)/,
  'API quick switch must show the model lists currently loaded by the native API panel.');
assert.doesNotMatch(apiCatalog, /chat_completion_source|接口来源/,
  'API source is already stored in the native connection profile and must not be a quick-switch option.');

console.log('TLE Test UI regressions passed: regular f27a icon, compact optional-package actions and API profile/model-only quick switch.');
