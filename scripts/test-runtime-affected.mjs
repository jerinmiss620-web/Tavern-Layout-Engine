import { execFileSync } from 'node:child_process';

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}
let changed = [];
const baseBranch = process.env.GITHUB_BASE_REF;
if (baseBranch) {
  changed = git(['diff', '--name-only', 'origin/' + baseBranch + '...HEAD']).split('\n').filter(Boolean);
} else {
  try { changed = git(['diff', '--name-only', 'HEAD^', 'HEAD']).split('\n').filter(Boolean); }
  catch { changed = git(['diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD']).split('\n').filter(Boolean); }
}
const scopes = new Set();
// Allow an explicit full-suite run without changing package sources or creating
// a synthetic test file. CI can still use affected scopes by default.
const commitTitle = git(['log', '-1', '--format=%s']);
const forceAll = ['1', 'true', 'yes'].includes(String(process.env.TLE_FULL_RUNTIME_TESTS || '').toLowerCase()) ||
  process.argv.includes('--all') || commitTitle.startsWith('[full-runtime]');
let runAll = forceAll;
for (const file of changed) {
  if (file === 'runtime/packages.json' || file === 'scripts/build-runtime-package.mjs' ||
      file === 'scripts/test-runtime-scope.mjs' || file === 'scripts/test-runtime-affected.mjs' ||
      file === 'package.json' || file === 'package-lock.json') {
    runAll = true;
  } else if (['scripts/build-runtime-feed.mjs', 'scripts/release-test.mjs', 'scripts/sync-test-feed-compat.mjs'].includes(file)) scopes.add('loader');
  else if (file === 'runtime/core/host-service.js') runAll = true;
  else if (file === 'runtime/core/host-adapter.js') scopes.add('host');
  else if (file.startsWith('runtime/core/')) scopes.add('core');
  else if (file.startsWith('runtime/loader/')) scopes.add('loader');
  else if (file.startsWith('runtime/features/host-workspaces/')) scopes.add('host-workspaces');
  else if (file.startsWith('runtime/features/organizer/')) scopes.add('organizer');
  else if (file.startsWith('runtime/features/navigation/')) scopes.add('navigation');
  else if (file.startsWith('runtime/features/information-station/')) scopes.add('information-station');
  else if (file.startsWith('runtime/features/session-floor/')) scopes.add('session-floor');
  else if (file.startsWith('runtime/features/session-companion/')) scopes.add('session-companion');
  else if (file.startsWith('runtime/features/session-mask/')) scopes.add('session-mask');
  else if (file.startsWith('runtime/features/session-shortcuts/')) scopes.add('session-shortcuts');
  else if (file.startsWith('runtime/features/gallery-home/')) scopes.add('gallery-home');
  else if (file.startsWith('runtime/features/chat-fade/')) scopes.add('chat-fade');
  else if (file.startsWith('runtime/features/chat-scroll-bottom/')) scopes.add('chat-scroll-bottom');
  else if (file.startsWith('runtime/features/')) runAll = true;
  else if (file.startsWith('tests/runtime/core/')) scopes.add('core');
  else if (file.startsWith('tests/runtime/ui/')) scopes.add('ui');
  else if (file.startsWith('tests/runtime/host/')) scopes.add('host');
  else if (file.startsWith('tests/runtime/loader/')) scopes.add('loader');
  else if (file.startsWith('tests/runtime/host-workspaces/')) scopes.add('host-workspaces');
  else if (file.startsWith('tests/runtime/organizer/')) scopes.add('organizer');
  else if (file.startsWith('tests/runtime/navigation/')) scopes.add('navigation');
  else if (file.startsWith('tests/runtime/information-station/')) scopes.add('information-station');
  else if (file.startsWith('tests/runtime/session-floor/')) scopes.add('session-floor');
  else if (file.startsWith('tests/runtime/session-companion/')) scopes.add('session-companion');
  else if (file.startsWith('tests/runtime/session-mask/')) scopes.add('session-mask');
  else if (file.startsWith('tests/runtime/session-shortcuts/')) scopes.add('session-shortcuts');
  else if (file.startsWith('tests/runtime/gallery-home/')) scopes.add('gallery-home');
  else if (file.startsWith('tests/runtime/chat-fade/')) scopes.add('chat-fade');
  else if (file.startsWith('tests/runtime/chat-scroll-bottom/')) scopes.add('chat-scroll-bottom');
  else if (file.startsWith('tests/runtime/')) runAll = true;
}
if (runAll) {
  console.log(forceAll
    ? 'Explicit full Runtime validation requested; running all isolated runtime scopes.'
    : 'Shared build contract changed; running all isolated runtime scopes.');
  execFileSync(process.execPath, ['scripts/test-runtime-scope.mjs', 'all'], { stdio: 'inherit' });
} else if (scopes.size) {
  console.log('Changed files: ' + changed.join(', '));
  console.log('Affected runtime scopes: ' + [...scopes].join(', '));
  execFileSync(process.execPath, ['scripts/test-runtime-scope.mjs', ...scopes], { stdio: 'inherit' });
} else {
  console.log('No runtime package source or scoped tests changed; no runtime build/test required.');
}
