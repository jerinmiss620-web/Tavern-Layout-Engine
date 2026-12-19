import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const scopes = {
  core: { tests: 'tests/runtime/core', packageId: 'core' },
  ui: { tests: 'tests/runtime/ui', packageId: 'core' },
  host: { tests: 'tests/runtime/host', packageId: 'core' },
  'host-workspaces': { tests: 'tests/runtime/host-workspaces', packageId: 'host.workspaces' },
  organizer: { tests: 'tests/runtime/organizer', packageId: 'organizer' },
  loader: { tests: 'tests/runtime/loader', packageId: 'loader' },
  navigation: { tests: 'tests/runtime/navigation', packageId: 'navigation' },
  'information-station': { tests: 'tests/runtime/information-station', packageId: 'information-station' },
  'session-floor': { tests: 'tests/runtime/session-floor', packageId: 'session.floor' },
  'session-companion': { tests: 'tests/runtime/session-companion', packageId: 'session.companion' },
  'preset-companion': { tests: 'tests/runtime/preset-companion', packageId: 'preset.companion' },
  'regex-grouping': { tests: 'tests/runtime/regex-grouping', packageId: 'regex.grouping' },
  'preset-grouping': { tests: 'tests/runtime/preset-grouping', packageId: 'preset.grouping' },
  'world-info-layout': { tests: 'tests/runtime/world-info-layout', packageId: 'world-info.layout' },
  'session-mask': { tests: 'tests/runtime/session-mask', packageId: 'session.mask' },
  'session-shortcuts': { tests: 'tests/runtime/session-shortcuts', packageId: 'session.shortcuts' },
  'gallery-home': { tests: 'tests/runtime/gallery-home', packageId: 'gallery.home' },
  'chat-fade': { tests: 'tests/runtime/chat-fade', packageId: 'chat.fade' },
  'chat-scroll-bottom': { tests: 'tests/runtime/chat-scroll-bottom', packageId: 'chat.scroll-bottom' },
};
const requested = process.argv.slice(2).filter(value => !value.startsWith('--'));
const selected = requested.includes('all') ? Object.keys(scopes) : requested;
assert.ok(selected.length, 'Usage: node scripts/test-runtime-scope.mjs <core|ui|host|host-workspaces|organizer|loader|navigation|information-station|session-floor|session-companion|preset-companion|regex-grouping|preset-grouping|world-info-layout|session-mask|session-shortcuts|gallery-home|chat-fade|chat-scroll-bottom|all>');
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
