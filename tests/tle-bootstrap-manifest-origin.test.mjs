import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.7.js');
const pack = JSON.parse(read('loader/bootstrap/TLE-Permanent-Bootstrap-1.0.7.json'));
new vm.Script(source);
assert.equal(pack.content, source, 'import package must contain the exact Bootstrap source');
assert.equal(pack.name, 'TLE Permanent Bootstrap 1.0.7');
assert.equal(pack.id, '6d42a18f-3c7e-4b91-a5d2-8f0c7e6b1a43');
assert.ok(pack.info.includes('\\n\\n') === false, 'package info must use actual line breaks, not literal slash-n text');
assert.match(source, /const VERSION = '1\.0\.7'/);
assert.match(source, /const MAX_ATTEMPTS = 3/);
assert.match(source, /headers: route\.headers/);
assert.match(source, /decodeContentsJson: true/);
assert.match(source, /远程 Loader 清单 v' \+ release\.version/);
assert.match(source, /版本清单线路：' \+ manifestRoute/);
assert.match(source, /const routes = downloadRoutes\(url\);/);
assert.doesNotMatch(source, /Boolean\(currentRuntime\(\)\)/,
  'manifest route must not depend on whether the runtime has initialized');

const start = source.indexOf('  function downloadRoutes(');
const end = source.indexOf('  async function fetchText(', start);
assert.ok(start >= 0 && end > start, 'downloadRoutes function must be present');
const downloadRoutes = vm.runInNewContext(source.slice(start, end) + '\ndownloadRoutes');
const root = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';
for (const path of ['loader/latest.json', 'latest.json']) {
  const routes = downloadRoutes(root + 'main/' + path + '?_tle=123');
  assert.deepEqual(Array.from(routes, route => route.label), ['GitHub Raw', 'GitHub API', 'GitHub Raw'],
    path + ' must never use a CDN branch alias');
  assert.deepEqual(Array.from(routes, route => route.timeout), [5000, 8000, 12000]);
  assert.ok(routes.every(route => !route.url.includes('jsdelivr.net')));
  assert.ok(routes[1].url.startsWith('https://api.github.com/repos/jerinmiss620-web/Tavern-Layout-Engine/contents/'));
  assert.equal(routes[1].headers.Accept, 'application/vnd.github.raw+json');
  assert.equal(routes[1].decodeContentsJson, true);
  assert.equal(routes[0].retryOnForbidden, true);
  assert.equal(routes[2].retryOnForbidden, true);
}
const pinned = root + 'd486a828a27d5b882b6470a85ec5db7fd96bfabc/loader/runtime/v0.3.9/TLE-Remote-Loader.js';
const immutableRoutes = downloadRoutes(pinned);
assert.deepEqual(Array.from(immutableRoutes, route => route.label), ['jsDelivr', 'Fastly', 'GitHub Raw'],
  'immutable commit-pinned source keeps CDN fallback');
assert.ok(immutableRoutes.every(route => route.url.includes('d486a828a27d5b882b6470a85ec5db7fd96bfabc')));

console.log('Bootstrap 1.0.7 authoritative manifest routing and immutable-source fallback tests passed.');
