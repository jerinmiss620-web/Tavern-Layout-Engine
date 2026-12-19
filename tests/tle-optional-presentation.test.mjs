import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const plan = JSON.parse(read('tests/fixtures/legacy/release-plan-v2.json'));
const src = read('releases/v' + plan.core + '/TLE.js');
// v2 is an immutable reference. Its presentation and its data must stay paired.
const manifest = JSON.parse(read('tests/fixtures/legacy/optional-presentation-v2.json'));
const start = src.indexOf('  const OPTIONAL_DISPLAY = Object.freeze({');
const end = src.indexOf('  function optionalOpenDetails(trigger)', start);
assert.ok(start >= 0 && end > start, 'Each optional package must use the shared presentation schema');

const { display, renderCard } = vm.runInNewContext(
  src.slice(start, end) + '\n({ display: OPTIONAL_DISPLAY, renderCard: optionalCardMarkup })',
  {}
);
const associations = { wallpaper: 'theme-wallpaper', override: 'freesia-override' };
assert.deepEqual(Object.keys(display).sort(), Object.keys(associations).sort());
const htmlActions = ['details', 'install', 'enable', 'disable', 'remove', 'refresh'];
for (const [kind, key] of Object.entries(associations)) {
  const item = display[kind];
  const pkg = manifest.packages.find(entry => entry.key === key);
  assert.ok(pkg, kind + ': missing package manifest');
  for (const field of ['name', 'summary', 'version', 'author', 'entry', 'intro']) {
    assert.ok(typeof item[field] === 'string' && item[field].trim(), kind + ': missing ' + field);
  }
  assert.equal(item.summary, pkg.description, kind + ': short summary must match manifest');
  assert.equal(item.author, pkg.author, kind + ': author must match manifest');
  assert.equal(item.entry, pkg.entry_location, kind + ': actual entry must match manifest');
  assert.equal(item.version, 'v' + pkg.version, kind + ': version must match manifest');
  assert.ok(Array.isArray(item.features) && item.features.length >= 3, kind + ': detailed features missing');
  for (const group of item.features) {
    assert.ok(group.title && Array.isArray(group.items) && group.items.length >= 1, kind + ': feature subsection incomplete');
  }
  assert.ok(Array.isArray(item.steps) && item.steps.length >= 4, kind + ': usage steps incomplete');
  assert.ok(Array.isArray(item.notes) && item.notes.length >= 2, kind + ': warnings incomplete');
  const html = renderCard(kind);
  assert.ok(html.includes('tle-optional-summary') && html.includes('tle-optional-meta') && html.includes('tle-optional-entry'), kind + ': inconsistent card layout');
  assert.ok(html.includes('作者：') && html.includes('版本：') && html.includes('入口：'), kind + ': missing visible metadata');
  assert.equal((html.match(/<small /g) || []).length, 3, kind + ': expected summary, version/author and entry');
  const actions = [...html.matchAll(/data-tle-optional-action="([^"]+)"/g)].map(match => match[1]);
  assert.equal(JSON.stringify(actions), JSON.stringify(htmlActions), kind + ': inconsistent card actions');
}
for (const key of Object.keys(associations)) {
  assert.ok(src.includes("${optionalCardMarkup('" + key + "')}"), key + ': card must use shared renderer');
}
assert.match(src, /function optionalDetailsRender\(kind, trigger\)/, 'Both packages must use shared details renderer');
assert.match(src, /optionalDetailsRender\('wallpaper', trigger\)/);
assert.match(src, /optionalDetailsRender\('override', trigger\)/);
const features = display.override.features.flatMap(group => group.items).join('；');
for (const term of ['气泡', '自定义', '行高', '字间距', '首行缩进', '滚动条', '头像', '字体比例', '3 条', '实时预览', '实时使用', 'CSS']) {
  const blob = display.override.summary + ' ' + features;
  assert.ok(blob.includes(term), '覆盖侠功能介绍遗漏：' + term);
}
console.log('TLE optional package presentation standard passed for ' + Object.keys(display).join(', '));

// Validate the shipping v3 display against every current optional package.
const panel = read('runtime/core/engine-panel.js');
const literal = panel.match(/const OPTIONAL_DISPLAY = Object\.freeze\((\{[\s\S]*?\n  \})\);/);
assert.ok(literal, 'Missing v3 optional display');
const cards = vm.runInNewContext('(' + literal[1] + ')', {}, { timeout: 1000 });
const packages = JSON.parse(read('optional-modules/manifest.json')).packages;
const mapping = [...panel.matchAll(/\{ key: '([^']+)', kind: '(\w+)', details: OPTIONAL_DISPLAY\.(\w+) \}/g)];
assert.deepEqual(mapping.map(m => m[1]).sort(), packages.map(p => p.key).sort());
assert.deepEqual(mapping.map(m => m[2]).sort(), Object.keys(cards).sort());
for (const [, key, kind, property] of mapping) {
  assert.equal(kind, property);
  const pkg = packages.find(item => item.key === key);
  const card = cards[kind];
  assert.equal(card.version, 'v' + pkg.version, key);
  assert.equal(card.author, pkg.author, key);
  assert.equal(card.entry, pkg.entry_location, key);
  assert.equal(card.summary, pkg.description, key);
}
console.log('PASS v3 optional presentation:', packages.length);
