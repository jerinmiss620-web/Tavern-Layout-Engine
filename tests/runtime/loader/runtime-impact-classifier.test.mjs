import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyPackageCatalogChange, classifyRuntimeChanges } from '../../../scripts/runtime-impact-classifier.mjs';

const catalog = () => ({
  schema_version: 1, core_api_version: 3, version: '0.3.434',
  packages: [
    { id: 'core', version: '0.3.434', entry: 'core.js' },
    { id: 'organizer', version: '1.0.24', entry: 'organizer.js', permissions: ['settings:read'] },
    { id: 'chat.scroll-bottom', version: '1.0.2', entry: 'scroll.js', permissions: [] },
    { id: 'information-station', version: '1.0.23', entry: 'info.js', permissions: [] },
  ],
});

test('single feature package version change remains module-only', () => {
  const before = catalog(), after = catalog();
  after.packages.find(x => x.id === 'organizer').version = '1.0.25';
  const change = classifyPackageCatalogChange(before, after);
  assert.deepEqual(change, { full: false, core: false, scopes: ['organizer'] });
  assert.deepEqual(classifyRuntimeChanges([
    'runtime/packages.json',
    'runtime/features/organizer/resource-workspace.js',
    'runtime/features/organizer/entry.js',
    'tests/runtime/organizer/resource-workspace.test.mjs',
  ], change), { full: false, core: false, scopes: ['organizer'] });
});

test('multiple feature package version changes select only their consumers', () => {
  const before = catalog(), after = catalog();
  after.packages.find(x => x.id === 'organizer').version = '1.0.25';
  after.packages.find(x => x.id === 'chat.scroll-bottom').version = '1.0.3';
  assert.deepEqual(classifyPackageCatalogChange(before, after), {
    full: false, core: false, scopes: ['chat-scroll-bottom', 'organizer'],
  });
});

test('Core version, package contract, package ordering and unknown package changes fail closed', () => {
  let before = catalog(), after = catalog();
  after.packages[0].version = '0.3.435';
  assert.deepEqual(classifyPackageCatalogChange(before, after), { full: true, core: true, scopes: [] });
  before = catalog(); after = catalog(); after.version = '0.3.435';
  assert.deepEqual(classifyPackageCatalogChange(before, after), { full: true, core: true, scopes: [] });
  before = catalog(); after = catalog(); after.packages[0].api_version = 4;
  assert.deepEqual(classifyPackageCatalogChange(before, after), { full: true, core: true, scopes: [] });
  before = catalog(); after = catalog(); after.packages[1].permissions.push('settings:write');
  assert.equal(classifyPackageCatalogChange(before, after).full, true);
  before = catalog(); after = catalog(); after.packages.reverse();
  assert.equal(classifyPackageCatalogChange(before, after).full, true);
  before = catalog(); after = catalog(); after.packages.push({ id: 'unknown.package', version: '1.0.1' });
  assert.equal(classifyPackageCatalogChange(before, after).full, true);
});

test('shared Core, host, loader, workflow and unknown paths require full validation', () => {
  for (const file of [
    'runtime/core/host-service.js', 'runtime/core/host-adapter.js', 'development/organizer/TLE.js',
    'runtime/loader/package-updater.js', 'loader/TLE-Remote-Loader-Test-0.3.12.js', 'loader/runtime/v0.3.9/TLE-Remote-Loader.js',
    '.github/workflows/tle-rebuild-ci.yml', 'scripts/new-release-tool.mjs',
    'runtime/features/not-registered/index.js', 'src/unregistered.js',
  ]) assert.equal(classifyRuntimeChanges([file]).full, true, file);
});

test('generated Core output under development/organizer is never misclassified as the Organizer package', () => {
  assert.deepEqual(classifyRuntimeChanges(['development/organizer/TLE.js']), {
    full: true, core: true, scopes: ['all'],
  });
});

test('known pure module paths select only their owning scope', () => {
  assert.deepEqual(classifyRuntimeChanges([
    'runtime/features/chat-scroll-bottom/engine.js',
    'tests/runtime/chat-scroll-bottom/scroll.test.mjs',
  ]), { full: false, core: false, scopes: ['chat-scroll-bottom'] });
  assert.deepEqual(classifyRuntimeChanges(['runtime/features/organizer/new-test-fixture.json']), {
    full: false, core: false, scopes: ['organizer'],
  });
});

test('documentation and durable progress checkpoints do not trigger runtime builds', () => {
  assert.deepEqual(classifyRuntimeChanges([
    'docs/DEVELOPMENT-EFFICIENCY-ROADMAP.md',
    'README.md',
    'development/WORK-STATE.json',
  ]), { full: false, core: false, scopes: [] });
});


test('pure Loader tests select the Loader scope without running unrelated full regression', () => {
  assert.deepEqual(classifyRuntimeChanges([
    'tests/runtime/loader/test-loader-startup-policy.test.mjs',
    'tests/runtime/loader/test-loader-lifecycle.test.mjs',
  ]), { full: false, core: false, scopes: ['loader'] });
});


test('unpublished Loader candidates run the isolated Loader scope; published Loader artifacts require full validation', () => {
  assert.deepEqual(classifyRuntimeChanges([
    'loader/candidates/v0.3.10/TLE-Remote-Loader.js',
    'loader/candidates/v0.3.10/CHANGELOG.md',
    'tests/runtime/loader/stable-loader-startup-policy.test.mjs',
  ]), { full: false, core: false, scopes: ['loader'] });
  assert.deepEqual(classifyRuntimeChanges(['loader/runtime/v0.3.10/TLE-Remote-Loader.js']), {
    full: true, core: false, scopes: ['all'],
  });
});

import { readFileSync, readdirSync } from 'node:fs';
import { byId, scopes, runtimeScopes } from '../../../scripts/runtime-scopes.mjs';

test('each registered feature maps source, tests and version-only changes to one test/build scope', () => {
  const actual = JSON.parse(readFileSync(new URL('../../../runtime/packages.json', import.meta.url)));
  for (const item of actual.packages.filter(p => p.api_version === 3)) {
    const scope = byId[item.id];
    const expected = { full: false, core: false, scopes: [scope] };
    assert.equal(scopes[scope].packageId, item.id);
    const tests = scopes[scope].tests;
    const files = readdirSync(new URL('../../../' + tests + '/', import.meta.url)).filter(f => f.endsWith('.test.mjs'));
    assert.ok(files.length, item.id);
    for (const path of [item.entry, ...files.map(f => tests + '/' + f)]) {
      assert.deepEqual(classifyRuntimeChanges([path]), expected, path);
    }
    const updated = structuredClone(actual);
    updated.packages.find(p => p.id === item.id).version = '98.99.100';
    assert.deepEqual(classifyPackageCatalogChange(actual, updated), expected);
  }
  assert.equal(byId['world-info.layout'], 'world-info-layout');
  assert.throws(() => runtimeScopes({ packages: [...actual.packages, actual.packages.at(-1)] }), /Duplicate/);
});

test('an unavailable or empty diff cannot narrow the validation set', () => {
  for (const paths of [[], ['[unavailable-diff]'], ['scripts/runtime-scopes.mjs']]) {
    assert.deepEqual(classifyRuntimeChanges(paths), { full: true, core: false, scopes: ['all'] });
  }
});
