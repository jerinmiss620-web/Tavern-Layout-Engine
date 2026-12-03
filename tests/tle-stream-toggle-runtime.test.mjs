import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('development/organizer/TLE.js');
const start = source.indexOf('  function getNativeStreamingControl() {');
const end = source.indexOf('  function getActiveChatActionContext() {', start);
assert.ok(start >= 0 && end > start, 'Native streaming helper block must exist.');

const dom = new JSDOM('<!doctype html><html><body><input id="stream_toggle" type="checkbox" checked></body></html>');
const { window } = dom;
const { document } = window;
const native = document.querySelector('#stream_toggle');
const counters = { nativeChange: 0, save: 0, jqueryOn: 0, jqueryOff: 0 };
const context = {
  chatCompletionSettings: { stream_openai: true },
  saveSettingsDebounced() { counters.save++; },
};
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

const sandbox = {
  HOST_DOC: document,
  HOST_WIN: window,
  state: { abort: new window.AbortController() },
};
vm.runInNewContext(
  source.slice(start, end) + '\n' +
  'globalThis.streamingHelpers = {' +
  'getNativeStreamingControl, getNativeStreamingContext, getNativeStreamingState, ' +
  'syncNativeStreamingToggleViews, setNativeStreamingEnabled, createNativeStreamingToggle};',
  sandbox,
);
const api = sandbox.streamingHelpers;

// Both UI controls start from the host's native preset state.
const infoToggle = api.createNativeStreamingToggle('tle-info-stream-toggle', '流式');
const pickerToggle = api.createNativeStreamingToggle('tle-quick-stream-toggle', '流式输出');
document.body.append(infoToggle, pickerToggle);
const infoInput = infoToggle.querySelector('input');
const pickerInput = pickerToggle.querySelector('input');
assert.equal(infoInput.checked, true);
assert.equal(pickerInput.checked, true);
assert.equal(infoInput.disabled, false);
assert.equal(pickerInput.disabled, false);

// A user change in either TLE control updates the native checkbox and persists
// through the host's native change handler, then synchronizes the other view.
infoInput.checked = false;
infoInput.dispatchEvent(new window.Event('change', { bubbles: true }));
assert.equal(native.checked, false);
assert.equal(context.chatCompletionSettings.stream_openai, false);
assert.equal(counters.nativeChange, 1);
assert.equal(counters.save, 1);
assert.equal(infoInput.checked, false);
assert.equal(pickerInput.checked, false);

// Install the exact delegated-jQuery lifecycle used by Core. SillyTavern
// applies a selected preset asynchronously and signals the native checkbox
// with an input event rather than a change event.
const registration = `
  const nativeStreamingJQuery = HOST_WIN.jQuery || HOST_WIN.$;
  if (typeof nativeStreamingJQuery === 'function') {
    const nativeStreamingDocument = nativeStreamingJQuery(HOST_DOC);
    nativeStreamingDocument.on('input.tleNativeStreamingSync', '#stream_toggle', syncNativeStreamingToggleViews);
    state.abort.signal.addEventListener('abort', () => {
      nativeStreamingDocument.off('.tleNativeStreamingSync');
    }, { once: true });
  }
`;
vm.runInNewContext(registration, { ...sandbox, syncNativeStreamingToggleViews: api.syncNativeStreamingToggleViews });
context.chatCompletionSettings.stream_openai = true;
native.checked = true;
native.dispatchEvent(new window.Event('input', { bubbles: true }));
assert.equal(infoInput.checked, true);
assert.equal(pickerInput.checked, true);
assert.equal(counters.jqueryOn, 1);

// Core teardown removes the delegated listener; later host input events cannot
// mutate stale controls owned by the destroyed Core.
sandbox.state.abort.abort();
context.chatCompletionSettings.stream_openai = false;
native.checked = false;
native.dispatchEvent(new window.Event('input', { bubbles: true }));
assert.equal(counters.jqueryOff, 1);
assert.equal(infoInput.checked, true);
assert.equal(pickerInput.checked, true);

// TT may park the native settings panel entirely. The context API remains the
// authoritative state and saveSettingsDebounced remains the persistence path.
native.remove();
const parkedToggle = api.createNativeStreamingToggle('tle-parked-stream-toggle', '流式输出');
document.body.append(parkedToggle);
const parkedInput = parkedToggle.querySelector('input');
assert.equal(parkedInput.checked, false);
assert.equal(parkedInput.disabled, false);
parkedInput.checked = true;
parkedInput.dispatchEvent(new window.Event('change', { bubbles: true }));
assert.equal(context.chatCompletionSettings.stream_openai, true);
assert.equal(counters.save, 2);
assert.equal(parkedInput.checked, true);
assert.equal(infoInput.checked, true);
assert.equal(pickerInput.checked, true);

// If neither a native checkbox nor a writable host context exists, the TLE
// control must be disabled rather than presenting a private, unsaved setting.
window.SillyTavern.getContext = () => null;
const unavailableToggle = api.createNativeStreamingToggle('tle-unavailable-stream-toggle', '流式输出');
assert.equal(unavailableToggle.querySelector('input').disabled, true);

window.close();
console.log('TLE preset streaming runtime: native change/save, async preset input, dual-view sync, teardown and TT parked-panel fallback passed.');
