import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');
const style = source.match(/const STYLE = `([\s\S]*?)`;/)?.[1] || '';
const integrationTest = readFileSync(new URL('./runtime/information-station/info.test.mjs', import.meta.url), 'utf8');
const hostServiceTest = readFileSync(new URL('./runtime/core/host-service.test.mjs', import.meta.url), 'utf8');

// The streaming mode is an independent first row, not a control attached to Current Preset.
assert.ok(source.includes("station.append(heading, streamingModeRow, rows)"),
  'the Information Station mounts the streaming mode before provider rows.');
assert.ok(source.includes("streamingModeTitle.textContent = '流式传输'"));
assert.doesNotMatch(source, /当前传输模式：/);
assert.ok(source.includes("streamingModeButton.className = 'tle-info-stream-state'"));
assert.doesNotMatch(source, /streamingModeDot|tle-info-stream-dot/, 'The streaming label has no decorative dot.');
assert.ok(source.includes("streamingModeValue.className = 'tle-info-stream-state-label'"));

// A single click flips the existing native Tavern setting and updates the same status control.
assert.match(source, /function readNativeStreamingState\(\) \{[\s\S]*?host\.getNativeStreamingState\(\)/);
assert.match(source, /function syncNativeStreamingModeView\(state = readNativeStreamingState\(\)\)/);
assert.match(source, /function toggleNativeStreamingMode\(\) \{[\s\S]*?host\.setNativeStreamingEnabled\(!state\.enabled\)/);
assert.match(source, /streamingModeButton\.addEventListener\('click', event => \{[\s\S]*?event\.stopPropagation\(\);[\s\S]*?toggleNativeStreamingMode\(\);/);
assert.ok(source.includes("streamingModeButton.classList.toggle('is-streaming', active)"));
assert.ok(source.includes("streamingModeButton.disabled !== disabled"));
assert.ok(source.includes("streamingModeButton.append(streamingModeValue)"));
assert.match(source, /const onChange = event => \{[\s\S]*?scheduleRender\(\);[\s\S]*?\};/,
  'native changes are filtered and coalesced instead of synchronously rendering the full Information Station.');
assert.ok(source.includes("host.subscribeNavigationEvents(onChange)"),
  'external native preset changes still refresh the status row through the module lifecycle.');
assert.ok(source.includes("doc.addEventListener('change', onChange, { signal: context.signal });"));
assert.ok(source.includes("doc.addEventListener('input', onChange, { signal: context.signal });"));

// Visual contract: inactive uses BodyColor and the existing muted opacity; active uses QuoteColor.
assert.match(style, /button\.tle-info-stream-state\s*\{[\s\S]*?color:\s*var\(--SmartThemeBodyColor/);
assert.match(style, /button\.tle-info-stream-state\s*\{[\s\S]*?opacity:\s*\.62/);
const activeRule = style.match(/button\.tle-info-stream-state\.is-streaming\s*\{([^}]*)\}/)?.[1] || '';
const stateRule = style.match(/button\.tle-info-stream-state\s*\{([^}]*)\}/)?.[1] || '';
assert.match(activeRule, /color:\s*var\(--SmartThemeQuoteColor/);
assert.doesNotMatch(activeRule, /background:|border-color:/);
assert.match(stateRule, /justify-self:\s*end;/);
assert.match(stateRule, /border:\s*0 !important;/);
assert.match(stateRule, /background:\s*transparent !important;/);
assert.match(style, /\.tle-info-item\s*\{[^}]*grid-template-columns:\s*max-content minmax\(0, 1fr\);/);
assert.doesNotMatch(style, /\.tle-info-streaming-mode\s*\{/,
  'Streaming must share the natural two-column layout without a separate left-aligned grid.');

// Old checkbox-only implementation and its preset-row grid contract must not return.
assert.doesNotMatch(source, /createNativeStreamingToggle|syncNativeStreamingToggleViews|data-tle-stream-toggle|tle-v3-info-stream-toggle/);
assert.doesNotMatch(style, /tle-v3-info-stream-toggle|grid-column:\s*[123];/);

// The integration suite exercises two real clicks and confirms the native setting and visible label
// switch in both directions. The Host Service suite separately covers the native control bridge.
assert.ok(integrationTest.includes('streamingModeButton.click()'));
assert.ok(integrationTest.includes("streamingModeButton.querySelector('.tle-info-stream-state-label').textContent, '非流式'"));
assert.ok(integrationTest.includes("streamingModeButton.querySelector('.tle-info-stream-state-label').textContent, '流式'"));
assert.ok(integrationTest.includes('nativeStreamChanges, 2'));
assert.ok(hostServiceTest.includes('info.setNativeStreamingEnabled(false)'));
assert.ok(hostServiceTest.includes('hidden duplicate native control is not selected'));

console.log('TLE Information Station streaming mode contract: independent first row, one-click native toggle, bidirectional UI sync, theme states, host bridge and legacy checkbox removal passed.');
