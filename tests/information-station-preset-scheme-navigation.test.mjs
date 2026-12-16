import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');

test('Information Station preset scheme opens the existing Preset Scheme Manager, not a second quick-switch panel', () => {
  assert.match(source, /\\{ id: 'preset-scheme', key: 'presetScheme', label: '当前预设方案',[^\\n]*quick: false, jump: true \\}/,
    'the preset-scheme row must expose direct navigation only');
  assert.match(source, /if \\(id === 'preset-scheme'\\) \\{\\s*const entry = schemeButton\\(\\);\\s*if \\(!entry\\) return false;\\s*entry\\.click\\(\\);\\s*return true;\\s*\\}/,
    'the route must invoke only the existing manager entry and fail closed instead of opening the generic preset panel');
  assert.match(source, /if \\(setting\\.quick && providerById\\.has\\(item\\.id\\)\\) openQuickPicker\\(item\\.id, copy\\);\\s*else if \\(setting\\.jump\\) activateInfo\\(item\\.id\\);/,
    'the main information row must route preset-scheme directly when quick switching is disabled');
  assert.match(source, /const saved = raw && typeof raw === 'object'\\s*\\? \\(raw\\[provider\\.key\\] \\?\\? \\(provider\\.id === 'preset-scheme' \\? raw\\.preset : null\\)\\)/,
    'existing preset visibility and navigation preferences must migrate to the independent preset-scheme setting key');
  assert.match(source, /id: 'reasoning', key: 'reasoning', label: '当前推理格式',[^\\n]*quick: true, jump: true/,
    'reasoning format must remain an independent quick-switch item');
  assert.match(source, /registerProvider\\('reasoning', '当前推理格式', 30, 'reasoning', readReasoning\\)/,
    'reasoning format must keep its own provider and navigation route');
  assert.match(source, /void bridge\\.read\\(name\\)\\.then\\(snapshot => \\{\\s*const scheme = String\\(snapshot\\?\\.label \\|\\| ''\\)\\.trim\\(\\);\\s*update\\(scheme \\|\\| '尚未配置'\\);/,
    'the preset-scheme row must display only the entry-scheme label, without reasoning format');
  assert.doesNotMatch(source, /const reasoning = readReasoning\\(\\);[\\s\\S]*?parts\\.push\\(reasoning\\)/,
    'reasoning format must not be concatenated into the preset-scheme label');
});
