import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');

test('Information Station preset scheme opens the existing Preset Scheme Manager, not a second quick-switch panel', () => {
  assert.ok(source.includes("id: 'preset-scheme', key: 'presetScheme', label: '当前预设方案', order: 15, panelId: 'preset', catalogId: 'preset-scheme', quick: false, jump: true"),
    'the preset-scheme row must expose direct navigation only');
  assert.ok(source.includes("if (id === 'preset-scheme') {") &&
    source.includes("const entry = schemeButton();") &&
    source.includes("if (!entry) return false;") &&
    source.includes("entry.click();"),
    'the route must invoke only the existing manager entry and fail closed');
  assert.ok(source.includes("id: 'reasoning', key: 'reasoning', label: '当前推理格式', order: 30, panelId: 'reasoning', catalogId: 'reasoning', quick: true, jump: true") &&
    source.includes("registerProvider('reasoning', '当前推理格式', 30, 'reasoning', readReasoning)"),
    'reasoning format must remain an independent quick-switch item');
  assert.ok(source.includes("const label = bridge.label(name) || '尚未应用';") &&
    source.includes("schemeReadState = { bridge, name, label };"),
    'the preset-scheme row must display only the entry-scheme label');
  assert.ok(!source.includes("const reasoning = readReasoning();"),
    'reasoning format must not be concatenated into the preset-scheme label');
});
