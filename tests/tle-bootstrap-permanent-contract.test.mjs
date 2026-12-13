import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root));
const dir = 'loader/bootstrap/';
const name = 'TLE-Permanent-Bootstrap-1.0.6';
const gitBlob = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
const js = read(dir + name + '.js');
const json = read(dir + name + '.json');
assert.equal(gitBlob(js), '29dc8fe6205153ff808fc18757427c1cf538fd92', 'published Bootstrap JS must be immutable');
assert.equal(gitBlob(json), '4312934ca1bf3c09d281cd50a35162388816d39d', 'published Bootstrap JSON must be immutable');
assert.equal(JSON.parse(json).content, js.toString('utf8'));
const bootstrapFiles = readdirSync(new URL(dir, root))
  .filter(n => /^TLE-Permanent-Bootstrap-.*\.(js|json)$/.test(n)).sort();
const previewFiles = bootstrapFiles.filter(n => /^TLE-Permanent-Bootstrap-Preview-\d+\.\d+\.\d+\.js$/.test(n));
const permanentFiles = bootstrapFiles.filter(n => !previewFiles.includes(n));
assert.deepEqual(permanentFiles, [name + '.js', name + '.json'],
  'only the original permanent Bootstrap 1.0.6 JS/JSON pair may be installed as permanent files');
assert.ok(previewFiles.every(n => /^TLE-Permanent-Bootstrap-Preview-\d+\.\d+\.\d+\.js$/.test(n)),
  'temporary versioned Preview scripts are allowed but are not permanent Bootstrap installs');
assert.equal(JSON.parse(read('release-plan.json')).bootstrap, '1.0.6');
const min = JSON.parse(read('loader/latest.json')).minimum_bootstrap_version || '0.0.0';
assert.match(min, /^\d+\.\d+\.\d+$/);
const [a,b,c] = min.split('.').map(Number);
assert.ok(a < 1 || a === 1 && b === 0 && c <= 6, 'Loader must support fixed Bootstrap 1.0.6');
console.log('PASS permanent Bootstrap 1.0.6 byte identity and publication contract');
