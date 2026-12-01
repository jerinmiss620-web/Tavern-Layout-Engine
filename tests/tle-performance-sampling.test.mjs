import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const core = readFileSync(new URL('../development/organizer/TLE.js', import.meta.url), 'utf8');
const startMarker = '  /* TLE_PERFORMANCE_DIAGNOSTICS_START */';
const endMarker = '  /* TLE_PERFORMANCE_DIAGNOSTICS_END */';
const start = core.indexOf(startMarker);
const end = core.indexOf(endMarker, start);
assert.ok(start >= 0 && end > start, 'Performance sampler must have an isolated source region.');
const sampler = core.slice(start, end + endMarker.length);

assert.match(sampler, /const PERFORMANCE_SAMPLE_MAX_MS = 180000/);
assert.match(sampler, /function startPerformanceSampling\(\)/);
assert.match(sampler, /function stopPerformanceSampling\(/);
assert.match(sampler, /function getPerformanceSampleSnapshot\(\)/);
assert.match(sampler, /const Observer = HOST_WIN\.PerformanceObserver/);
assert.match(sampler, /new Observer\(/);
assert.match(sampler, /new HOST_WIN\.MutationObserver/);
assert.match(sampler, /sample\.chatObserver\.observe\(chat, \{ childList: true, subtree: true \}\)/);
assert.match(sampler, /requestAnimationFrame/);
assert.match(sampler, /visibilitychange/);
assert.match(sampler, /getEntriesByType\('resource'\)/);
assert.doesNotMatch(sampler, /observe\(HOST_DOC\.body|observe\(document\.body/,
  'Sampling must not add a document-wide MutationObserver.');
assert.doesNotMatch(sampler, /innerText|innerHTML|localStorage|sessionStorage/,
  'The sampler must not read chat content or persist sample data.');
assert.match(sampler, /sample\.chatObserver\?\.disconnect/);
assert.match(sampler, /sample\.longTaskObserver\?\.disconnect/);
assert.match(sampler, /sample\.frameCancel\?\.\(sample\.frameHandle\)/);
assert.match(core, /data-tle-performance-sampling/);
assert.match(core, /data-tle-action="start-performance-sampling"/);
assert.match(core, /data-tle-action="stop-performance-sampling"/);
assert.match(core, /data-tle-action="copy-performance-sample"/);
assert.match(core, /data-tle-action="clear-performance-sample"/);
assert.match(core, /stopPerformanceSampling\('engine-destroyed'\)/);
assert.match(core, /TLE_PERFORMANCE_DIAGNOSTICS_ACTIONS_START/);
assert.match(core, /TLE_PERFORMANCE_DIAGNOSTICS_DESTROY_START/);

console.log('TLE performance sampler isolation, opt-in lifecycle, privacy boundaries and cleanup checks passed.');
