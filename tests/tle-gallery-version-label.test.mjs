import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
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
