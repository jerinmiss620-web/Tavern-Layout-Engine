import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { usesRuntimeV3 } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

if (usesRuntimeV3()) {
  const enginePanel = read('runtime/core/engine-panel.js');
  const galleryHomeEntry = read('runtime/features/gallery-home/entry.js');

  assert.doesNotMatch(enginePanel, /data-tle-gallery-version/,
    'Core API v3 must not add a duplicate version badge beside the Record Preview setting.');
  assert.match(enginePanel, /recordPreviewInput\.dataset\.tleSetting = 'record-preview-enabled'/,
    'The Record Preview setting is owned by the Engine Panel module.');
  assert.match(enginePanel, /const galleryHomeApi = options\.getModuleAPI\?\.\('gallery\.home'\)/,
    'The Engine Panel resolves Gallery Home through its public module API.');
  assert.match(enginePanel, /recordPreviewInput\.disabled = typeof galleryHomeApi\?\.setEnabled !== 'function'/,
    'The setting is disabled safely until Gallery Home is ready.');
  assert.match(enginePanel, /writeLegacyBoolean\('tle\.home\.recordPreview\.enabled', enabled\)[\s\S]*?api\.setEnabled\(enabled\)/,
    'The setting persists the legacy preference and delegates the state change to Gallery Home.');
  assert.match(enginePanel, /function renderModules\(\)[\s\S]*?item\.version[\s\S]*?modules\.appendChild\(row\)/,
    'The Engine Panel displays each runtime package version in its module status list.');
  assert.match(galleryHomeEntry, /id: 'gallery\.home'/);
  assert.match(galleryHomeEntry, /name: '记录预览'/);
  const galleryRecord = JSON.parse(read('runtime/packages.json')).packages.find(item => item.id === 'gallery.home');
  assert.match(galleryRecord.version, /^\d+\.\d+\.\d+$/);
  assert.equal(galleryHomeEntry.match(/version: '([^']+)'/)?.[1], galleryRecord.version,
    'The version shown in the module list must match the Gallery Home package catalog.');

  console.log('Gallery Home v3 version is exposed through the Core package status list, not an inline setting badge.');
} else {
  const core = read('development/organizer/TLE.js');
  const start = core.indexOf('  function ensureHomeFeatureSection(panel) {');
  const end = core.indexOf('  function ensureCompatibilitySection(panel)', start);
  assert.ok(start >= 0 && end > start, 'the Engine Panel migration helper must exist');
  
  const dom = new JSDOM('<section id="panel"><section class="tle-section" data-tle-home-settings><label class="tle-row"><input type="checkbox" data-tle-setting="record-preview-enabled"><span>首页 · 记录预览 <small data-tle-gallery-version>v1.1.20</small></span></label></section></section>');
  const panel = dom.window.document.getElementById('panel');
  const context = vm.createContext({ HOST_DOC: dom.window.document });
  vm.runInContext(core.slice(start, end), context);
  context.ensureHomeFeatureSection(panel);
  
  assert.equal(panel.querySelector('[data-tle-gallery-version]'), null,
    'The old per-setting Gallery version badge must be removed.');
  assert.equal(panel.querySelector('label span')?.textContent, '首页 · 记录预览');
  context.ensureHomeFeatureSection(panel);
  assert.equal(panel.querySelectorAll('[data-tle-gallery-version]').length, 0,
    'Running the migration twice must not recreate the legacy badge.');
  
  const markupStart = core.indexOf('const HOME_FEATURE_SECTION_MARKUP');
  const markupEnd = core.indexOf('function ensureHomeFeatureSection(panel)', markupStart);
  assert.ok(markupStart >= 0 && markupEnd > markupStart);
  assert.doesNotMatch(core.slice(markupStart, markupEnd), /data-tle-gallery-version/,
    'New Home settings must not show a duplicate module version beside the label.');
  
  console.log('Gallery Home setting migration removes the old inline version badge; module versions are shown in the nested Version & Update list.');
  
}
