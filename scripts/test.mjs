import { readdirSync } from 'node:fs';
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
for (const file of readdirSync('tests').filter(p => p.endsWith('.test.mjs'))) {
  execFileSync(process.execPath, ['tests/' + file], { stdio: 'inherit', env: testEnv });
}
execFileSync(process.execPath, ['tests/tle-regression.test.mjs','--current'], { stdio: 'inherit', env: testEnv });
execFileSync(process.execPath, ['scripts/release.mjs','verify', ...(candidate ? ['--candidate'] : [])], { stdio: 'inherit', env: testEnv });
if (!candidate) execFileSync(process.execPath, ['loader/verify-stable-release.mjs'], { stdio: 'inherit', env: testEnv });
