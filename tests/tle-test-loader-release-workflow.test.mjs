import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(
  new URL('../.github/workflows/tle-test-loader-release.yml', import.meta.url),
  'utf8',
);
assert.match(workflow, /branches:\\n      - 'rebuild\\/\\*\\*'/);
assert.match(workflow, /workflow_dispatch:/);
assert.match(workflow, /contains\\(github\\.event\\.head_commit\\.message, '\\[release-test-loader\\]'\\)/);
assert.match(workflow, /group: tle-test-core-release/);
assert.match(workflow, /node scripts\\/release-test\\.mjs loader/);
assert.match(workflow, /contents: write/);
console.log('Guarded Test Loader-only release workflow contract passed.');
