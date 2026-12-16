import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');

test('Information Station preset scheme opens the existing Preset Scheme Manager, not a second quick-switch panel', () => {
  assert.match(source, /\{ id: 'preset-scheme', key: 'presetScheme', label: '当前预设方案',[^\n]*quick: false, jump: true \}/,
    'the preset-scheme row must expose direct navigation only');
  assert.match(source, /if \(id === 'preset-scheme'\) \{\s*const entry = schemeButton\(\);\s*if \(!entry\) return false;\s*entry\.click\(\);\s*return true;\s*\}/,
    'the route must invoke only the existing manager entry and fail closed instead of opening the generic preset panel');
  assert.match(source, /if \(setting\.quick && providerById\.has\(item\.id\)\) openQuickPicker\(item\.id, copy\);\s*else if \(setting\.jump\) activateInfo\(item\.id\);/,
    'the main information row must route preset-scheme directly when quick switching is disabled');
  assert.match(source, /const saved = raw && typeof raw === 'object'\s*\? \(raw\[provider\.key\] \?\? \(provider\.id === 'preset-scheme' \? raw\.preset : null\)\)/,
    'existing preset visibility and navigation preferences must migrate to the independent preset-scheme setting key');
});
