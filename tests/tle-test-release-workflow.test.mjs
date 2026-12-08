import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(
  new URL('../.github/workflows/tle-test-release.yml', import.meta.url),
  'utf8',
);

assert.match(workflow, /contains\(github\.event\.head_commit\.message, '\[release-test\]'\)/,
  'push releases must require the explicit [release-test] marker');
assert.match(workflow, /TEST_VERSION:\s*\$\{\{\s*inputs\.version\s*\|\|\s*''\s*\}\}/,
  'push events must not silently fall back to a stale hard-coded Test version');
assert.match(workflow, /TEST_VERSION="\$\(node --input-type=module -e '[^']*runtime\/packages\.json/,
  'push releases must derive the candidate from the Core package version in runtime/packages.json');
assert.match(workflow, /NOTES_PATH="development\/release-notes\/test-core-\$\{TEST_VERSION\}\.md"/,
  'push releases must select the matching versioned release notes');
assert.match(workflow, /if \[\[ ! -f "\$NOTES_PATH" \]\]/,
  'release must fail before staging if its notes file is missing');
assert.match(workflow, /default: '0\.3\.416'/,
  'the manual release default must match the currently prepared candidate');

console.log('TLE guarded Test release workflow: push version resolution and matching release notes pass.');
