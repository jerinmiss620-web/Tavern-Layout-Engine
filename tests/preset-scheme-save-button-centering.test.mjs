import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/preset-companion/index.js', import.meta.url), 'utf8');

test('Preset Scheme Manager centers the save-current-configuration action', () => {
  assert.match(source, /actions\.dataset\.tlePresetConfigurationActions = 'true';[\s\S]*?actions\.style\.justifyContent = 'center';[\s\S]*?actions\.appendChild\(saveButton\)/,
    'the existing save-current button must be centered in its existing action container');
});
