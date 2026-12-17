import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/session-mask/index.js', import.meta.url), 'utf8');

test('Disguise Companion uses compact 4px root spacing', () => {
  assert.match(source, /\.tle-mask-hero-root \{ display:flex; flex-direction:column; gap:4px; min-width:0; \}/,
    'the main Disguise Companion content stack must use 4px spacing');
  assert.doesNotMatch(source, /\.tle-mask-hero-root \{ display:flex; flex-direction:column; gap:12px;/,
    'the old 12px root spacing must not remain');
});

test('new Disguise Companion plans default to the latest five floors', () => {
  assert.match(source, /function maskHeroCreateEmptyDraft\(\) \{[\s\S]*?globalScope: \{ mode: 'latest', count: 5, start: '', end: '' \}/,
    'a fresh plan draft must default to latest / 5');
});

test('loading existing Disguise Companion plans preserves their saved scope', () => {
  assert.match(source, /const globalScopeSource = raw\.globalScope && typeof raw\.globalScope === 'object'[\s\S]*?mode: legacyScope,[\s\S]*?count: raw\.bodyRule\?\.count \?\? empty\.globalScope\.count/,
    'legacy plans without a global scope must retain the legacy scope rather than inherit the new-plan default');
  assert.match(source, /globalScopeMode = \['all', 'latest', 'range'\]\.includes\(globalScopeSource\.mode\)[\s\S]*?\? globalScopeSource\.mode[\s\S]*?: 'all'/,
    'stored scope modes must be read from the saved plan');
});
