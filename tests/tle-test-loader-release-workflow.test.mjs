import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(
  new URL('../.github/workflows/tle-test-loader-release.yml', import.meta.url),
  'utf8',
);
assert.ok(workflow.includes('branches:'));
assert.ok(workflow.includes("- 'rebuild/**'"));
assert.ok(workflow.includes('workflow_dispatch:'));
assert.ok(workflow.includes("[release-test-loader]"));
assert.ok(workflow.includes('group: tle-test-core-release'));
assert.ok(workflow.includes('node scripts/release-test.mjs loader'));
assert.ok(workflow.includes('contents: write'));
console.log('Guarded Test Loader-only release workflow contract passed.');

// Skipped release workflows must not occupy the publication lock.
for (const name of ['tle-test-release.yml', 'tle-runtime-package-test-release.yml', 'tle-test-loader-release.yml']) {
  const yaml = readFileSync(new URL('../.github/workflows/' + name, import.meta.url), 'utf8');
  assert.ok(!yaml.split('\n').includes('concurrency:'), name + ': no workflow-level lock');
  assert.ok(yaml.includes('    concurrency:\n      group: tle-test-core-release\n      cancel-in-progress: false'), name + ': actual release job holds shared lock');
}

const loaderSource = readFileSync(
  new URL('../loader/TLE-Remote-Loader-Test-0.3.14.js', import.meta.url),
  'utf8',
);
assert.ok(loaderSource.includes("const LOADER_VERSION = '0.3.14'"));
assert.ok(loaderSource.includes("const BOOTSTRAP_KEY = '__TLE_REMOTE_BOOTSTRAP_V1__'"));
assert.ok(loaderSource.includes("const STABLE_LOADER_KEY = '__TLE_REMOTE_LOADER_STABLE_V1__'"));
assert.ok(loaderSource.includes("function getStableChainConflict()"));
assert.ok(loaderSource.includes("stableLoader && typeof stableLoader.destroy === 'function'"));
assert.ok(!loaderSource.includes('stableLoader.channel'),
  'Stable Loader 0.3.9 must be detected through its global key, not a nonexistent channel field.');
assert.ok(loaderSource.includes("setRestoreGuard('fast-path'"));
assert.ok(!loaderSource.includes('AUTO_RESTORE_DELAY'),
  'Test Loader must not impose the legacy fixed 900 ms delay when the Stable chain is absent.');
const autoRestoreSource = loaderSource.slice(
  loaderSource.indexOf('async function autoRestore()'),
  loaderSource.indexOf('function startup()'),
);
assert.ok(autoRestoreSource.indexOf('getStableChainConflict()') < autoRestoreSource.indexOf('readLastKnownGood()'),
  'Stable chain ownership must be checked before reading and restoring the Test Core cache.');
assert.ok(autoRestoreSource.indexOf('getActiveInstance()') < autoRestoreSource.indexOf('readLastKnownGood()'),
  'An already active Core must be detected before Test cache restoration.');
console.log('Test Loader 0.3.14 startup arbitration and fast-restore contract passed.');
