import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/features/information-station/index.js', import.meta.url), 'utf8');

test('preset scheme label reads are deduplicated by bridge identity and active preset name', () => {
  const read = source.slice(source.indexOf('  function readScheme()'), source.indexOf('  function readApi()'));
  assert.match(read, /if \(schemeReadState\?\.bridge === bridge && schemeReadState\.name === name\) return schemeReadState\.label;/);
  assert.match(read, /const label = bridge\.label\(name\) \|\| '尚未应用';/);
  assert.match(read, /schemeReadState = \{ bridge, name, label \};/);
  assert.doesNotMatch(read, /bridge\.read\(|\.then\(|读取中/);
});

test('explicit preset-scheme changes invalidate the retained read state', () => {
  assert.match(source, /resourceCatalog\.subscribePresetSchemes\(onSchemeChange\)/);
  assert.match(source, /station\.addEventListener\('tle-preset-scheme-change', onSchemeChange,/);
  assert.match(source, /function onSchemeChange\(\) \{\s*schemeReadState = null;\s*providerReadCache\.delete\('preset-scheme'\);/);
});
