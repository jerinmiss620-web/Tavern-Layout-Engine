import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');

test('preset scheme reads are deduplicated by bridge identity and active preset name', () => {
  assert.match(source, /let schemeReadState = null;[\s\S]*?if \(schemeReadState\?\.bridge === bridge && schemeReadState\.name === name\) \{\s*return schemeReadState\.label \|\| '读取中…';\s*\}/,
    'repeated renders for the same preset and bridge must reuse the cached value');
  assert.match(source, /const revision = \+\+schemeRevision;\s*schemeReadState = \{ bridge, name, label: '', revision \};/,
    'a new async read should start only after the preset or bridge identity changes');
  assert.match(source, /schemeReadState\.label = label;\s*providerReadCache\.set\('preset-scheme', label\);/,
    'the resolved scheme label must be retained independently of generic provider cache invalidations');
});

test('explicit preset-scheme changes invalidate the retained read state', () => {
  assert.match(source, /station\.addEventListener\('tle-preset-scheme-change', \(\) => \{\s*schemeRevision\+\+;\s*schemeReadState = null;\s*providerReadCache\.delete\('preset-scheme'\);/,
    'a real scheme change must invalidate the retained snapshot and trigger a fresh read');
});
