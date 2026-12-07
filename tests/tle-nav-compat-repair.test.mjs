import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createHostCompatibilityService } from '../runtime/core/host-compatibility.js';
import { isNonMainBranch } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

if (isNonMainBranch()) {
  const dom = new JSDOM(`<!doctype html><html><head>
<style>
#top-settings-holder .drawer-toggle .drawer-icon.closedIcon,
#top-settings-holder .drawer-toggle .drawer-icon.openIcon {
  display: none !important; opacity: 0 !important; visibility: hidden !important;
}
#top-settings-holder .drawer-toggle .drawer-icon > span {
  display: none !important; opacity: 0 !important; visibility: hidden !important;
}
</style></head>
<body data-tle-v3-nav="icons">
<div id="top-settings-holder">
  <div class="drawer"><div class="drawer-toggle"><span class="theme-wrapper"><i class="drawer-icon closedIcon"><span class="glyph"></span></i></span></div></div>
  <div class="drawer"><div class="drawer-toggle"><i class="drawer-icon openIcon"></i></div></div>
</div>
</body></html>`, { url: 'https://tavern.test/' });
  const document = dom.window.document;
  dom.window.localStorage.setItem('tle.compatibility.navigationRepair', 'true');
  dom.window.localStorage.setItem('tle.navigation.iconOpacity', '0.45');
  const service = createHostCompatibilityService({ hostWindow: dom.window, hostDocument: document });
  assert.equal(service.start(), true);

  const style = document.getElementById('tle-v3-host-compatibility-style');
  assert.ok(style, 'Core API v3 must install the compatibility layer in the document head.');
  assert.equal(style.parentElement, document.head);
  const css = style.textContent;
  const iconRule = css.split('\\n').find(line =>
    line.includes('data-tle-compat-nav-repair="true"] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon {'));
  const innerRule = css.split('\\n').find(line =>
    line.includes('.drawer-icon > *, body[data-tle-v3-nav][data-tle-compat-nav-repair="true"]'));
  assert.ok(iconRule, 'Core API v3 navigation repair must restore direct and wrapped drawer icons.');
  assert.ok(innerRule, 'Core API v3 navigation repair must restore inner glyphs and before-image sprites.');
  assert.ok(iconRule.includes('display:flex !important;'));
  assert.ok(iconRule.includes('visibility:visible !important;'));
  assert.ok(iconRule.includes('opacity:var(--tle-nav-icon-opacity,.7) !important;'));
  assert.ok(innerRule.includes('display:inline-block !important;'));
  assert.ok(innerRule.includes('visibility:visible !important;'));
  assert.ok(innerRule.includes('opacity:1 !important;'));

  const closedIcon = document.querySelector('.drawer-icon.closedIcon');
  const openIcon = document.querySelector('.drawer-icon.openIcon');
  const glyph = document.querySelector('.drawer-icon .glyph');
  assert.equal(dom.window.getComputedStyle(closedIcon).display, 'flex');
  assert.equal(dom.window.getComputedStyle(closedIcon).visibility, 'visible');
  assert.equal(dom.window.getComputedStyle(openIcon).display, 'flex');
  assert.equal(dom.window.getComputedStyle(openIcon).visibility, 'visible');
  assert.notEqual(dom.window.getComputedStyle(glyph).display, 'none');
  assert.equal(dom.window.getComputedStyle(glyph).visibility, 'visible');
  assert.equal(dom.window.getComputedStyle(glyph).opacity, '1');
  assert.equal(document.body.style.getPropertyValue('--tle-nav-icon-opacity'), '0.45');
  assert.equal(service.setSetting('navIconOpacity', 0.62), true);
  assert.equal(document.body.style.getPropertyValue('--tle-nav-icon-opacity'), '0.62');

  service.destroy();
  assert.equal(document.getElementById('tle-v3-host-compatibility-style'), null);
  assert.equal(document.body.hasAttribute('data-tle-compat-nav-repair'), false);
  assert.equal(document.body.style.getPropertyValue('--tle-nav-icon-opacity'), '');
  dom.window.close();
  console.log('TLE Core API v3 navigation compatibility: direct/wrapped icons, glyph recovery, opacity persistence and teardown passed.');
} else {
  const source = read('development/organizer/TLE.js');
const iconRule = source.match(/body\[data-tle-nav\]\[data-tle-compat-nav-repair\]\s+#top-settings-holder#top-settings-holder\s*>\s*\.drawer\s*>\s*\.drawer-toggle\s+\.drawer-icon\s*\{[\s\S]*?\n\s*\}/)?.[0];
assert.ok(iconRule, 'navigation compatibility rule must match direct and wrapped icons');
assert.doesNotMatch(iconRule, /:not\(\.closedIcon\)/);
assert.match(iconRule, /display: flex !important;/);
assert.match(iconRule, /visibility: visible !important;/);
assert.match(iconRule, /opacity: var\(--tle-nav-icon-opacity, 0\.7\) !important;/);

const innerRule = source.match(/body\[data-tle-nav\]\[data-tle-compat-nav-repair\]\s+#top-settings-holder#top-settings-holder\s*>\s*\.drawer\s*>\s*\.drawer-toggle\s+\.drawer-icon\s*>\s*\*,\s*body\[data-tle-nav\]\[data-tle-compat-nav-repair\]\s+#top-settings-holder#top-settings-holder\s*>\s*\.drawer\s*>\s*\.drawer-toggle\s+\.drawer-icon::before\s*\{[\s\S]*?\n\s*\}/)?.[0];
assert.ok(innerRule, 'inner glyphs and before-image sprites must be recoverable');
assert.match(innerRule, /display: inline-block !important;/);
assert.match(innerRule, /visibility: visible !important;/);
assert.match(innerRule, /opacity: 1 !important;/);
assert.match(source, /style\.id = ID\.style;\s*HOST_DOC\.head\.appendChild\(style\);/);
assert.match(source, /body\.style\.setProperty\('--tle-nav-icon-opacity', String\(navIconOpacity\)\)/);
assert.match(source, /if \(event\.target\?\.id === 'tle-nav-icon-opacity'\) \{\s*setNavIconOpacity\(event\.target\.value\);/);

const dom = new JSDOM(`<!doctype html><html><head>
<style>
#top-settings-holder .drawer-toggle .drawer-icon.closedIcon,
#top-settings-holder .drawer-toggle .drawer-icon.openIcon {
  display: none !important; opacity: 0 !important; visibility: hidden !important;
}
#top-settings-holder .drawer-toggle .drawer-icon > span {
  display: none !important; opacity: 0 !important; visibility: hidden !important;
}
</style></head>
<body data-tle-nav="icons" data-tle-compat-nav-repair style="--tle-nav-icon-opacity: 0.45">
<div id="top-settings-holder">
  <div class="drawer"><div class="drawer-toggle"><span class="theme-wrapper"><i class="drawer-icon closedIcon"><span class="glyph"></span></i></span></div></div>
  <div class="drawer"><div class="drawer-toggle"><i class="drawer-icon openIcon"></i></div></div>
</div>
</body></html>`);
const document = dom.window.document;
const style = document.createElement('style');
style.id = 'tle-core-style';
style.textContent = iconRule + '\n' + innerRule;
document.head.appendChild(style);
const closedIcon = document.querySelector('.drawer-icon.closedIcon');
const openIcon = document.querySelector('.drawer-icon.openIcon');
const glyph = document.querySelector('.drawer-icon .glyph');
const selector = iconRule.slice(0, iconRule.indexOf('{')).trim();
assert.ok(closedIcon.matches(selector));
assert.ok(openIcon.matches(selector));
assert.equal(dom.window.getComputedStyle(closedIcon).display, 'flex');
assert.equal(dom.window.getComputedStyle(closedIcon).visibility, 'visible');
assert.equal(dom.window.getComputedStyle(openIcon).display, 'flex');
assert.equal(dom.window.getComputedStyle(openIcon).visibility, 'visible');
assert.notEqual(dom.window.getComputedStyle(glyph).display, 'none');
assert.equal(dom.window.getComputedStyle(glyph).visibility, 'visible');
assert.equal(dom.window.getComputedStyle(glyph).opacity, '1');
assert.equal(document.body.style.getPropertyValue('--tle-nav-icon-opacity'), '0.45');
const parsed = [...style.sheet.cssRules].find(rule => rule.selectorText?.includes('.drawer-icon') && !rule.selectorText?.includes('::before'));
assert.ok(parsed);
assert.equal(parsed.style.getPropertyValue('opacity'), 'var(--tle-nav-icon-opacity, 0.7)');
assert.equal(style.parentElement, document.head);
console.log('TLE navigation compatibility: closed/open states, wrapped icons, hidden glyph recovery, opacity and head injection passed.');

}
