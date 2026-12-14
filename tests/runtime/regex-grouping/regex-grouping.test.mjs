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
