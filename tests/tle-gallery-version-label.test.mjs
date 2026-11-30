import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const core = read('development/organizer/TLE.js');
const start = core.indexOf('  function ensureHomeFeatureSection(panel) {');
const end = core.indexOf('  function ensureCompatibilitySection(panel)', start);
assert.ok(start >= 0 && end > start, 'the legacy Engine Panel migration helper must exist');

const dom = new JSDOM('<section id="panel"><section class="tle-section" data-tle-home-settings><label class="tle-row"><input type="checkbox" data-tle-setting="record-preview-enabled"><span>首页 · 记录预览</span></label></section></section>');
const panel = dom.window.document.getElementById('panel');
const context = vm.createContext({ HOST_DOC: dom.window.document });
vm.runInContext(core.slice(start, end), context);
context.ensureHomeFeatureSection(panel);

const marker = panel.querySelector('[data-tle-gallery-version]');
assert.ok(marker, 'an existing v0.3.314-style Record Preview row must receive its version marker');
assert.equal(marker.textContent, '读取中…');
assert.equal(panel.querySelectorAll('[data-tle-gallery-version]').length, 1);
context.ensureHomeFeatureSection(panel);
assert.equal(panel.querySelectorAll('[data-tle-gallery-version]').length, 1,
  're-running panel migration must not duplicate the version marker');

const labelStart = core.indexOf('  function updateGalleryHomeVersionLabel(availableModules = null) {');
const labelEnd = core.indexOf('  function startGalleryFallback()', labelStart);
assert.ok(labelStart >= 0 && labelEnd > labelStart, 'the runtime Gallery version resolver must exist');

const runtime = {
  state: { panel },
  moduleKernel: { get: () => null },
  galleryHomeOwner: 'fallback',
  galleryHome: { version: '0.3.339' },
  moduleHealthStatusLabel: status => status === 'not-loaded' ? '未加载' : String(status),
};
const labelContext = vm.createContext(runtime);
vm.runInContext(core.slice(labelStart, labelEnd), labelContext);
labelContext.updateGalleryHomeVersionLabel([
  { id: 'gallery.home', version: '1.1.20', status: 'not-loaded' },
]);
assert.equal(marker.textContent, 'v1.1.20 · Core 回退',
  'the current manifest version must be visible even before the independent module takes over');
assert.equal(marker.dataset.source, 'manifest');

runtime.moduleKernel.get = () => ({ version: '1.1.20', status: 'active' });
runtime.galleryHomeOwner = 'module';
runtime.galleryHome = { version: '1.1.20' };
labelContext.updateGalleryHomeVersionLabel();
assert.equal(marker.textContent, 'v1.1.20',
  'the label must show the actual active Gallery Home module version');
assert.equal(marker.dataset.source, 'module');

console.log('TLE Gallery Home version label: legacy panel migration and runtime version display pass.');
