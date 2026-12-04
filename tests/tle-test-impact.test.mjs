import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyChangedPaths } from '../scripts/test-impact.mjs';

const modules = [
  {
    id: 'organizer.resources',
    source: 'modules/src/organizer-resources.js',
    testFiles: [{ path: 'tests/tle-organizer-resources-module.test.mjs' }],
    contractTestFiles: [{ path: 'tests/tle-organizer-resource-tools.test.mjs' }],
  },
  {
    id: 'organizer.content',
    source: 'modules/src/organizer-content.js',
    testFiles: [{ path: 'tests/tle-organizer-content-module.test.mjs' }],
    contractTestFiles: [],
  },
  {
    id: 'session.floor',
    source: 'modules/src/session-floor.js',
    testFiles: [{ path: 'tests/tle-session-floor-module.test.mjs' }, { path: 'tests/tle-hidden-floor-guard.test.mjs' }],
    contractTestFiles: [{ path: 'tests/tle-module-kernel.test.mjs' }, { path: 'tests/tle-session-page-registry.test.mjs' }],
  },
];

test('a registered module source change selects only that module', () => {
  assert.deepEqual(classifyChangedPaths(['modules/src/organizer-resources.js'], modules), {
    scope: 'module',
    modules: ['organizer.resources'],
    reasons: ['All code and test paths map to registered modules.'],
  });
});

test('a registered module test change selects its owning module', () => {
  const result = classifyChangedPaths(['tests/tle-session-floor-module.test.mjs'], modules);
  assert.equal(result.scope, 'module');
  assert.deepEqual(result.modules, ['session.floor']);
});

test('a shared contract test selects every registered consumer', () => {
  const shared = [
    ...modules,
    {
      id: 'session.mask',
      source: 'modules/src/session-mask.js',
      testFiles: [{ path: 'tests/tle-session-mask-module.test.mjs' }],
      contractTestFiles: [{ path: 'tests/tle-module-kernel.test.mjs' }],
    },
  ];
  const result = classifyChangedPaths(['tests/tle-module-kernel.test.mjs'], shared);
  assert.equal(result.scope, 'module');
  assert.deepEqual(result.modules, ['session.floor', 'session.mask']);
});

test('documentation-only changes do not request code validation', () => {
  const result = classifyChangedPaths([
    'docs/DEVELOPMENT-EFFICIENCY-ROADMAP.md',
    'README.md',
    'development/WORK-STATE.json',
  ], modules);
  assert.equal(result.scope, 'docs');
  assert.deepEqual(result.modules, []);
});

test('documentation alongside a module change retains the module scope', () => {
  const result = classifyChangedPaths([
    'docs/notes.md',
    'modules/src/organizer-content.js',
  ], modules);
  assert.equal(result.scope, 'module');
  assert.deepEqual(result.modules, ['organizer.content']);
});

test('unregistered module sources and tests fail closed to full validation', () => {
  for (const path of ['modules/src/session-mask.js', 'tests/tle-new-feature.test.mjs']) {
    const result = classifyChangedPaths([path], modules);
    assert.equal(result.scope, 'full', path);
    assert.deepEqual(result.modules, []);
    assert.ok(result.reasons.some(reason => reason.includes(path)));
  }
});

test('Test manifest changes use manifest-only validation; Core, shared runtime, loader and workflow changes require full validation', () => {
  assert.equal(classifyChangedPaths(['modules/test.json'], modules).scope, 'manifest');
  assert.equal(classifyChangedPaths(['modules/test.json', 'modules/src/organizer-resources.js'], modules).scope, 'manifest');
  for (const path of [
    'modules/stable-v2.json',
    'modules/manifest.schema.json',
    'development/organizer/TLE.js',
    'development/core/module-kernel.js',
    'loader/module-loader.js',
    'channels/test.json',
    '.github/workflows/tle-regression.yml',
    'scripts/test-module.mjs',
    'development/module-test-registry.json',
    'package.json',
  ]) {
    assert.equal(classifyChangedPaths([path], modules).scope, 'full', path);
  }
});

test('empty, invalid and unmapped changes fail closed', () => {
  assert.equal(classifyChangedPaths([], modules).scope, 'full');
  assert.equal(classifyChangedPaths(['../outside.js'], modules).scope, 'full');
  assert.equal(classifyChangedPaths(['modules\\\\src\\\\organizer-resources.js'], modules).scope, 'full');
  assert.equal(classifyChangedPaths(['modules/src/organizer-resources.js', 'development/core/module-kernel.js'], modules).scope, 'full');
  assert.equal(classifyChangedPaths(['modules/src/session-mask.js'], []).scope, 'full');
  assert.equal(classifyChangedPaths(['modules/test.json', 'development/core/module-kernel.js'], modules).scope, 'full');
});
