import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(
  new URL('../.github/workflows/tle-test-loader-release.yml', import.meta.url),
  'utf8',
);
assert.ok(workflow.includes("branches:\\n      - 'rebuild/**'"));
assert.ok(workflow.includes('workflow_dispatch:'));
assert.ok(workflow.includes("contains(github.event.head_commit.message, '[release-test-loader]')"));
assert.ok(workflow.includes('group: tle-test-core-release'));
assert.ok(workflow.includes('node scripts/release-test.mjs loader'));
assert.ok(workflow.includes('contents: write'));
console.log('Guarded Test Loader-only release workflow contract passed.');
