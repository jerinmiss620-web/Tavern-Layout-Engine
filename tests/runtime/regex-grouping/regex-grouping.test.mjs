import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { definition } from '../../../runtime/features/regex-grouping/entry.js';
import { startRegexGrouping } from '../../../runtime/features/regex-grouping/index.js';

test('regex grouping is default-off and refuses a running legacy script without replacing it', async () => {
  assert.equal(definition.enabledByDefault, false);
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://tavern.example/' });
  const host = dom.window;
  const legacy = { cleanup() { assert.fail('legacy cleanup must not be called'); } };
  host.__nativeRegexDataManagerHelperV2 = legacy;
  await assert.rejects(startRegexGrouping(host, new host.AbortController().signal), /停用原/);
  assert.equal(host.__nativeRegexDataManagerHelperV2, legacy);
  dom.window.close();
});
test('aborting native module loading clears the slot and status DOM', async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="regex_container"></div></body></html>', { url: 'https://tavern.example/' });
  const host = dom.window;
  host.eval = () => new Promise(() => {});
  const ctl = new host.AbortController();
  const pending = startRegexGrouping(host, ctl.signal);
  await Promise.resolve();
  ctl.abort();
  await assert.rejects(pending, /停用/);
  assert.equal(host.__nativeRegexDataManagerHelperV2, undefined);
  assert.equal(host.document.querySelector('.rgm-startup-status'), null);
  assert.equal(host.document.querySelector('#rgm_helper_styles'), null);
  dom.window.close();
});

test('group headers use Organizer chevrons and native theme sizing without resizing toggles', () => {
  const source = readFileSync(new URL('../../../runtime/features/regex-grouping/index.js', import.meta.url), 'utf8');
  const css = JSON.parse(source.match(/const HELPER_CSS = ("(?:\\.|[^"\\])*");/)[1]);
  const header = source.slice(source.indexOf('function groupHeader('));
  assert.match(header, /'fa-chevron-right'\); title\.classList\.add\('rgm-title'\)/);
  assert.match(header, /classList\.add\('rgm-chevron'\)/);
  assert.doesNotMatch(header, /fa-caret-(?:right|down)/);
  assert.match(css, /\.rgm-header \{ background-color: var\(--SmartThemeBlurTintColor\);/);
  assert.ok(css.includes('.rgm-header button i { padding: 1px; }'));
  assert.ok(css.includes('i:not(.fa-toggle-on, .fa-toggle-off, .rgm-chevron)::before { font-size: clamp(12px, 0.9em, 14px); }'));
  assert.ok(css.includes('.rgm-chevron { display: flex; flex: 0 0 auto; font-size: clamp(12px, 0.8em, 14px); }'));
  assert.ok(css.includes('.rgm-title[aria-expanded="true"] > .rgm-chevron { transform: rotate(90deg); }'));
});
