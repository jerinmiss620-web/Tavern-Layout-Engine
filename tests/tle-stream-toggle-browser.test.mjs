import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const source = readFileSync(new URL('../development/organizer/TLE.js', import.meta.url), 'utf8');
const start = source.indexOf('  function getNativeStreamingControl() {');
const end = source.indexOf('  function getActiveChatActionContext() {', start);
assert.ok(start >= 0 && end > start, 'The browser test must execute the real Core streaming helpers.');

const helperSource = [
  'const HOST_DOC = document;',
  'const HOST_WIN = window;',
  'const state = { abort: new AbortController() };',
  source.slice(start, end),
  'window.__tleState = state;',
  'window.streamingHelpers = { getNativeStreamingControl, getNativeStreamingContext, getNativeStreamingState, syncNativeStreamingToggleViews, setNativeStreamingEnabled, createNativeStreamingToggle };',
].join('\n');

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><html><body><input id="stream_toggle" type="checkbox" checked></body></html>');
  await page.addScriptTag({ content: helperSource });
  await page.evaluate(() => {
    const native = document.querySelector('#stream_toggle');
    const counters = { nativeChange: 0, save: 0, jqueryOn: 0, jqueryOff: 0 };
    const context = {
      chatCompletionSettings: { stream_openai: true },
      saveSettingsDebounced() { counters.save++; },
    };
    window.__context = context;
    window.__counters = counters;
    window.SillyTavern = { getContext: () => context };
    window.jQuery = target => {
      const listeners = new Map();
      return {
        on(eventName, selector, callback) {
          counters.jqueryOn++;
          const eventType = eventName.split('.')[0];
          const listener = event => {
            if (event.target?.matches?.(selector)) callback.call(event.target, event);
          };
          target.addEventListener(eventType, listener);
          listeners.set(eventName, { eventType, listener });
        },
        off(namespace) {
          counters.jqueryOff++;
          for (const [eventName, value] of listeners) {
            if (eventName.endsWith(namespace)) {
              target.removeEventListener(value.eventType, value.listener);
              listeners.delete(eventName);
            }
          }
        },
      };
    };
    native.addEventListener('change', () => {
      counters.nativeChange++;
      context.chatCompletionSettings.stream_openai = native.checked;
      context.saveSettingsDebounced();
    });
    const api = window.streamingHelpers;
    const info = api.createNativeStreamingToggle('tle-info-stream-toggle', '流式');
    const picker = api.createNativeStreamingToggle('tle-quick-stream-toggle', '流式输出');
    document.body.append(info, picker);
    const nativeStreamingDocument = window.jQuery(document);
    nativeStreamingDocument.on('input.tleNativeStreamingSync', '#stream_toggle', api.syncNativeStreamingToggleViews);
    window.__tleState.abort.signal.addEventListener('abort', () => {
      nativeStreamingDocument.off('.tleNativeStreamingSync');
    }, { once: true });
  });

  const info = page.locator('#tle-info-stream-toggle input');
  const picker = page.locator('#tle-quick-stream-toggle input');
  assert.equal(await info.isChecked(), true);
  assert.equal(await picker.isChecked(), true);
  assert.equal(await info.isDisabled(), false);
  assert.equal(await picker.isDisabled(), false);

  // Real browser click: the Information Station control updates the native
  // SillyTavern checkbox and synchronizes the quick-picker control.
  await info.uncheck();
  assert.equal(await page.locator('#stream_toggle').isChecked(), false);
  assert.equal(await picker.isChecked(), false);
  assert.equal(await page.evaluate(() => window.__context.chatCompletionSettings.stream_openai), false);
  assert.equal(await page.evaluate(() => window.__counters.nativeChange), 1);
  assert.equal(await page.evaluate(() => window.__counters.save), 1);

  // Preset application uses the host's asynchronous native input event.
  await page.evaluate(() => {
    const native = document.querySelector('#stream_toggle');
    window.__context.chatCompletionSettings.stream_openai = true;
    native.checked = true;
    native.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.equal(await info.isChecked(), true);
  assert.equal(await picker.isChecked(), true);
  assert.equal(await page.evaluate(() => window.__counters.jqueryOn), 1);

  // Core teardown must release the delegated listener and leave detached UI inert.
  await page.evaluate(() => {
    window.__tleState.abort.abort();
    const native = document.querySelector('#stream_toggle');
    window.__context.chatCompletionSettings.stream_openai = false;
    native.checked = false;
    native.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.equal(await page.evaluate(() => window.__counters.jqueryOff), 1);
  assert.equal(await info.isChecked(), true);
  assert.equal(await picker.isChecked(), true);

  // TT parked-panel fallback: with no native checkbox, the host context remains
  // authoritative and saveSettingsDebounced persists the new value.
  await page.evaluate(() => {
    document.querySelector('#stream_toggle').remove();
    window.__context.chatCompletionSettings.stream_openai = false;
    const parked = window.streamingHelpers.createNativeStreamingToggle('tle-parked-stream-toggle', '流式输出');
    document.body.append(parked);
  });
  const parked = page.locator('#tle-parked-stream-toggle input');
  assert.equal(await parked.isChecked(), false);
  await parked.check();
  assert.equal(await page.evaluate(() => window.__context.chatCompletionSettings.stream_openai), true);
  assert.equal(await page.evaluate(() => window.__counters.save), 2);
  assert.equal(await parked.isChecked(), true);

  // Missing native state/context must disable the control, never invent a value.
  await page.evaluate(() => {
    window.SillyTavern.getContext = () => null;
    const unavailable = window.streamingHelpers.createNativeStreamingToggle('tle-unavailable-stream-toggle', '流式输出');
    document.body.append(unavailable);
  });
  assert.equal(await page.locator('#tle-unavailable-stream-toggle input').isDisabled(), true);
  console.log('TLE Playwright browser interaction: real clicks, native state/save, async preset input, dual-view sync, teardown and TT parked-panel fallback passed.');
} finally {
  await browser.close();
}
