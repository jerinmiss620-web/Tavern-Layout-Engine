import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

import { scopes, byId } from './runtime-scopes.mjs';

// Standalone checks also build the selected scopes. Publication supplies its
// own reproducible feed builds, so share the test selection without a third build.
export function runScopeTests(scope, run = (_label, args, options) =>
  execFileSync(process.execPath, args, { stdio: 'inherit', ...options })) {
  const config = scopes[scope];
  assert.ok(config, 'Unknown runtime test scope: ' + scope);
  const tests = readdirSync(config.tests).filter(file => file.endsWith('.test.mjs')).sort()
    .map(file => config.tests + '/' + file);
  assert.ok(tests.length, 'No tests found for runtime scope: ' + scope);
  console.log('Running ' + scope + ' scope (' + tests.length + ' test files).');
  for (const testFile of tests) {
    console.log('Running test file: ' + testFile);
    run(testFile, ['--test', testFile], { timeout: 45000 });
  }
  return tests;
}

function main() {
  if (process.argv.slice(2).length === 1 && process.argv[2] === '--list') {
    console.log(JSON.stringify(scopes, null, 2));
    process.exit(0);
  }
  const requested = [...new Set(process.argv.slice(2).map(value => byId[value] ?? value))];
  for (const name of requested) assert.ok(name === 'all' || scopes[name], 'Unknown runtime test scope: ' + name);
  const selected = requested.includes('all') ? Object.keys(scopes) : requested;
  assert.ok(selected.length, 'Select a scope: ' + Object.keys(scopes).join(', ') + ', all');
  const packagesBuilt = new Set();
  const failures = [];
  function run(label, args, options = {}) {
    try { execFileSync(process.execPath, args, { stdio: 'inherit', ...options }); }
    catch (error) {
      if (!requested.includes('all')) throw error;
      console.error('Runtime check failed:', label, error.message);
      failures.push(label);
    }
  }
  for (const scope of selected) {
    runScopeTests(scope, run);
    const config = scopes[scope];
    if (!packagesBuilt.has(config.packageId)) {
      run('build ' + config.packageId, ['scripts/build-runtime-package.mjs', '--package', config.packageId]);
      packagesBuilt.add(config.packageId);
    }
  }
  assert.equal(failures.length, 0, 'Failed Runtime checks: ' + failures.join(', '));
  console.log('PASS selected runtime scopes: ' + selected.join(', '));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
