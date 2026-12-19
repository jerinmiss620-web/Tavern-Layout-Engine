import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

import { scopes } from './runtime-scopes.mjs';
const requested = process.argv.slice(2).filter(value => !value.startsWith('--'));
const selected = requested.includes('all') ? Object.keys(scopes) : requested;
assert.ok(selected.length, 'Select a scope: ' + Object.keys(scopes).join(', ') + ', all');
const packagesBuilt = new Set();
for (const scope of selected) {
  const config = scopes[scope];
  assert.ok(config, 'Unknown runtime test scope: ' + scope);
  const tests = readdirSync(config.tests).filter(file => file.endsWith('.test.mjs')).sort()
    .map(file => config.tests + '/' + file);
  assert.ok(tests.length, 'No tests found for runtime scope: ' + scope);
  console.log('Running ' + scope + ' scope (' + tests.length + ' test files).');
  for (const testFile of tests) {
    console.log('Running test file: ' + testFile);
    execFileSync(process.execPath, ['--test', testFile], {
      stdio: 'inherit',
      timeout: 45000,
    });
  }
  if (!packagesBuilt.has(config.packageId)) {
    execFileSync(process.execPath, ['scripts/build-runtime-package.mjs', '--package', config.packageId], { stdio: 'inherit' });
    packagesBuilt.add(config.packageId);
  }
}
console.log('PASS selected runtime scopes: ' + selected.join(', '));
