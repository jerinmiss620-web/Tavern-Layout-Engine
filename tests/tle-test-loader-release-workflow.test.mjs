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
