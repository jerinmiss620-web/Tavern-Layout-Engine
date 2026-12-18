import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');

test('Information Station preset scheme opens the existing Preset Scheme Manager, not a second quick-switch panel', () => {
  assert.ok(source.includes("id: 'preset-scheme', key: 'presetScheme', label: '预设方案', order: 15, panelId: 'preset', catalogId: 'preset-scheme', quick: false, jump: true"),
    'the preset-scheme row must expose direct navigation only');
  assert.ok(source.includes("if (id === 'preset-scheme') {") &&
    source.includes("const entry = schemeButton();") &&
    source.includes("if (!entry) return false;") &&
    source.includes("entry.click();"),
    'the route must invoke only the existing manager entry and fail closed');
  assert.ok(source.includes("id: 'reasoning', key: 'reasoning', label: '推理格式', order: 20, panelId: 'reasoning', catalogId: 'reasoning', quick: true, jump: true") &&
    source.includes('reasoning: readReasoning') && source.includes('registerProvider(provider.id, provider.label, provider.order, provider.panelId, readers[provider.id])'),
    'reasoning format must remain an independent quick-switch item');
  assert.ok(source.includes("const label = bridge.label(name) || '尚未应用';") &&
    source.includes("schemeReadState = { bridge, name, label };"),
    'the preset-scheme row must display only the entry-scheme label');
  assert.ok(!source.includes("const reasoning = readReasoning();"),
    'reasoning format must not be concatenated into the preset-scheme label');
});

test('Information Station and Engine Hub settings use the same ordered identifiers, labels and capabilities', () => {
  const engine = readFileSync(new URL('../runtime/core/engine-panel.js', import.meta.url), 'utf8');
  const providerBlock = source.slice(source.indexOf('const PROVIDERS = Object.freeze(['), source.indexOf('const providerById'));
  const providers = [...providerBlock.matchAll(/id: '([^']+)', key: '[^']+', label: '([^']+)', order: (\d+),[^\n]+quick: (true|false), jump: (true|false)/g)]
    .map(([, id, label, order, quick, jump]) => ({ id, label, order: Number(order), quick: quick === 'true', jump: jump === 'true' }));
  const settingBlock = engine.slice(engine.indexOf('const informationProviders = ['), engine.indexOf('const informationQuickIds'));
  const settings = [...settingBlock.matchAll(/\['([^']+)', '([^']+)', (true|false)\]/g)]
    .map(([, id, label, quick]) => ({ id, label, quick: quick === 'true' }));
  assert.equal(providers.length, 8);
  assert.deepEqual(providers.map(({ id }) => id), ['preset', 'preset-scheme', 'reasoning', 'api', 'world-info', 'theme', 'character', 'character-world-book']);
  assert.deepEqual(providers.map(({ order }) => order), [...providers.map(({ order }) => order)].sort((a, b) => a - b));
  assert.ok(providers.every(provider => provider.jump));
  assert.deepEqual(settings, providers.map(({ id, label, quick }) => ({ id, label, quick })));
  assert.match(source, /station\.append\(heading, streamingModeRow, rows\)/);
  assert.match(engine, /informationSettings\.prepend\(streamingShortcutRow\)/);
});
