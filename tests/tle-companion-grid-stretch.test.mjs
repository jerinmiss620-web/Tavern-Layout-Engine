import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const {core} = JSON.parse(read('tests/fixtures/legacy/release-plan-v2.json'));
const coreSource = read('releases/v' + core + '/TLE.js');
const companionSource = read('modules/src/session-companion.js');
const rule = companionSource.match(/#tle-quick-picker#tle-quick-picker\s+\.tle-companion-schedule-row > input\[type="time"\]\.text_pole\s*\{([^}]+)\}/);
assert.ok(rule, 'Scoped time control rule must remain in the authoritative Session Companion module');
for (const decl of ['box-sizing: border-box','width: auto','min-width: 0','max-width: 100%','justify-self: stretch','margin-inline: 0']) assert.ok(rule[1].includes(decl + ' !important'), decl);
assert.doesNotMatch(companionSource, /\.tle-companion-schedule-row > \.text_pole\s*\{/);
assert.doesNotMatch(coreSource, /\.tle-companion-schedule-row/,
  'Core must not retain a duplicate of Session Companion module-owned layout CSS');
assert.doesNotMatch(companionSource, /companionOverflowReport|widthProbe|probeOutput|检查横向溢出/);
assert.ok(coreSource.includes('function watchDiagnosticButton()'));
console.log('Companion time control layout regression checks passed.');
