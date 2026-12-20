import { PROVIDERS, providerControls } from '../runtime/features/information-station/providers.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');

test('Information Station preset scheme opens the existing Preset Scheme Manager, not a second quick-switch panel', () => {
  const scheme = PROVIDERS.find(item => item.id === 'preset-scheme');
  assert.equal(scheme.quick, false);
  assert.equal(scheme.jump, true);
  assert.equal(scheme.panelId, 'preset');
  assert.ok(source.includes("if (id === 'preset-scheme') {") &&
    source.includes("const entry = schemeButton();") &&
    source.includes("if (!entry) return false;") &&
    source.includes("entry.click();"),
    'the route must invoke only the existing manager entry and fail closed');
  assert.ok(PROVIDERS.find(item => item.id === 'reasoning')?.quick &&
    source.includes('reasoning: readReasoning') && source.includes('registerProvider(provider.id, provider.label, provider.order, provider.panelId, readers[provider.id])'),
    'reasoning format must remain an independent quick-switch item');
  assert.ok(source.includes("const label = bridge.label(name) || '尚未应用';") &&
    source.includes("schemeReadState = { bridge, name, label };"),
    'the preset-scheme row must display only the entry-scheme label');
  assert.ok(!source.includes("const reasoning = readReasoning();"),
    'reasoning format must not be concatenated into the preset-scheme label');
});

test('Information Station and Engine Hub settings use the same ordered identifiers, labels and capabilities', () => {
  assert.equal(providerControls.version, 1);
  assert.ok(Object.isFrozen(providerControls.items));
  assert.deepEqual(providerControls.items, PROVIDERS.map(({ id, label, quick, jump }) => ({ id, label, quick, jump })));
  assert.deepEqual(PROVIDERS.map(({ id }) => id), ['preset', 'preset-scheme', 'reasoning', 'api', 'world-info', 'theme', 'character', 'character-world-book']);
  assert.deepEqual(PROVIDERS.map(({ order }) => order), [...PROVIDERS.map(({ order }) => order)].sort((a, b) => a - b));
  assert.ok(PROVIDERS.every(provider => provider.jump));
  assert.match(source, /station\.append\(heading, streamingModeRow, rows\)/);
});
