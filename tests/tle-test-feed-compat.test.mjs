import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const loader = read('loader/TLE-Remote-Loader-Test-0.3.8.js');
const workflow = read('.github/workflows/sync-test-feed-compat.yml');
const readme = read('loader/README.md');
const manifest = JSON.parse(read('channels/test.json'));
const branch = 'integration/phase-3.6.3-scroll-bottom-20261130';

assert.match(loader, /const MANIFEST_URL = 'https:\/\/raw\.githubusercontent\.com\/jerinmiss620-web\/Tavern-Layout-Engine\/integration\/phase-3\.6\.3-scroll-bottom-20261130\/channels\/test\.json';/,
  'the compatibility workflow must preserve the installed Test Loader 0.3.8 URL');
assert.equal(manifest.latest_version, manifest.release.version);
assert.match(manifest.latest_version, /^\d+\.\d+\.\d+$/);
assert.ok(workflow.includes('branches:\n      - main'));
assert.ok(workflow.includes(branch));
assert.ok(workflow.includes('getBranch({ owner, repo, branch: "main" })'));
assert.ok(workflow.includes('updateRef({'));
assert.ok(workflow.includes('force: false'));
assert.match(readme, /每次 main 更新后自动快进同步/);

console.log('TLE Test Loader 0.3.8 compatibility feed: main mirror and manifest contract pass.');
