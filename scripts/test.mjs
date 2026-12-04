import { readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const candidate = process.argv.includes('--candidate');
const testEnv = candidate
  ? { ...process.env, TLE_VERIFY_IMMUTABLE_TEST_CANDIDATE: '1' }
  : process.env;
execFileSync(process.execPath, ['scripts/build-organizer-content-module.mjs', '--check'], { stdio: 'inherit', env: testEnv });
execFileSync(process.execPath, ['scripts/build-gallery-home-module.mjs', '--check'], { stdio: 'inherit', env: testEnv });
execFileSync(process.execPath, ['scripts/build-chat-fade-module.mjs', '--check'], { stdio: 'inherit', env: testEnv });
execFileSync(process.execPath, ['scripts/build-chat-scroll-bottom-module.mjs', '--check'], { stdio: 'inherit', env: testEnv });
execFileSync(process.execPath, ['--test', ...readdirSync('tests/upstream-batch').filter(p => p.endsWith('.test.js')).map(p => 'tests/upstream-batch/' + p)], { stdio: 'inherit', env: testEnv });

// Registered module tests are executed through the same focused entry point
// developers use locally. This keeps the full suite comprehensive without
// running a registered module's test files twice.
const moduleTestRegistry = JSON.parse(readFileSync('development/module-test-registry.json', 'utf8'));
if (moduleTestRegistry.schema_version !== 1 || !Array.isArray(moduleTestRegistry.modules)) {
  throw new Error('Invalid development/module-test-registry.json');
}
const registeredModuleTests = new Set(moduleTestRegistry.modules.flatMap(entry => [
  ...(entry.test_files || []),
  ...(entry.contract_test_files || []),
]));
for (const file of readdirSync('tests').filter(p => p.endsWith('.test.mjs'))) {
  const relativePath = 'tests/' + file;
  if (registeredModuleTests.has(relativePath)) continue;
  execFileSync(process.execPath, [relativePath], { stdio: 'inherit', env: testEnv });
}
for (const entry of moduleTestRegistry.modules) {
  execFileSync(process.execPath, ['scripts/test-module.mjs', entry.id], { stdio: 'inherit', env: testEnv });
}
execFileSync(process.execPath, ['tests/tle-regression.test.mjs','--current'], { stdio: 'inherit', env: testEnv });
execFileSync(process.execPath, ['scripts/release.mjs','verify', ...(candidate ? ['--candidate'] : [])], { stdio: 'inherit', env: testEnv });
if (!candidate) execFileSync(process.execPath, ['loader/verify-stable-release.mjs'], { stdio: 'inherit', env: testEnv });
