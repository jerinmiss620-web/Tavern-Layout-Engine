import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const candidate = process.argv.includes('--candidate');
execFileSync(process.execPath, ['scripts/build-organizer-content-module.mjs', '--check'], { stdio: 'inherit' });
execFileSync(process.execPath, ['scripts/build-gallery-home-module.mjs', '--check'], { stdio: 'inherit' });
execFileSync(process.execPath, ['scripts/build-chat-fade-module.mjs', '--check'], { stdio: 'inherit' });
execFileSync(process.execPath, ['scripts/build-chat-scroll-bottom-module.mjs', '--check'], { stdio: 'inherit' });
execFileSync(process.execPath, ['--test', ...readdirSync('tests/upstream-batch').filter(p => p.endsWith('.test.js')).map(p => 'tests/upstream-batch/' + p)], { stdio: 'inherit' });
const browserOnlyTests = new Set(['tle-stream-toggle-browser.test.mjs']);
for (const file of readdirSync('tests').filter(p => p.endsWith('.test.mjs') && !browserOnlyTests.has(p))) {
  execFileSync(process.execPath, ['tests/' + file], { stdio: 'inherit' });
}
execFileSync(process.execPath, ['tests/tle-regression.test.mjs','--current'], { stdio: 'inherit' });
execFileSync(process.execPath, ['scripts/release.mjs','verify', ...(candidate ? ['--candidate'] : [])], { stdio: 'inherit' });
if (!candidate) execFileSync(process.execPath, ['loader/verify-stable-release.mjs'], { stdio: 'inherit' });
