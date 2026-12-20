import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { pinnedSources, policies } from '../runtime/core/optional-catalog.js';

test('optional release verifies the actual git blobs and only stages one new version', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'tle-optional-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (name.startsWith('GIT_')) delete env[name];
  const run = (cmd, ...args) => execFileSync(cmd, args, { cwd, env, encoding: 'utf8', stdio: 'pipe' }).trim();
  const git = (...args) => run('git', ...args);
  const tool = (...args) => run(process.execPath, resolve('scripts/optional-catalog.mjs'), ...args);
  const commit = message => {
    git('add', 'optional-modules');
    git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
      'commit', '-qm', message);
    return git('rev-parse', 'HEAD');
  };
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  git('init', '-q', '-b', 'main');
  const file = join(cwd, 'optional-modules/manifest.json');
  const manifest = JSON.parse(readFileSync('optional-modules/manifest.json'));
  function fixture(key, version) {
    const policy = policies[key];
    const dir = join(cwd, 'optional-modules', key);
    mkdirSync(dir, { recursive: true });
    const filename = key + '-v' + version + '.json';
    const content = JSON.stringify({ type: 'script', id: policy.id, name: policy.prefix + version,
      button: {}, data: {}, export_with: {}, content: ' '.repeat(policy.minBytes) });
    writeFileSync(join(dir, filename), content);
    return { version, filename, size_bytes: Buffer.byteLength(content), sha256: digest(content) };
  }
  for (const item of manifest.packages) Object.assign(item, fixture(item.key, '100.0.0'));
  const first = commit('fixtures');
  for (const item of manifest.packages) item.sources = pinnedSources(first, item.key + '/' + item.filename);
  writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
  commit('initial catalog');
  tool('--check');
  const key = 'freesia-override';
  fixture(key, '100.0.1');
  const before = commit('new script');
  const marker = tool('--prepare', key, '100.0.1', before);
  assert.equal(marker, 'optional-v1 ' + digest(readFileSync(file)));
  assert.equal(git('diff', '--name-only'), 'optional-modules/manifest.json');
  const updated = JSON.parse(readFileSync(file));
  assert.deepEqual(updated.packages.filter(item => item.key !== key), manifest.packages.filter(item => item.key !== key));
  const after = commit(marker);
  env.GITHUB_SHA = after;
  env.GITHUB_EVENT_PATH = join(cwd, 'event.json');
  const event = { ref: 'refs/heads/main', before, after, head_commit: { id: after, message: marker } };
  writeFileSync(env.GITHUB_EVENT_PATH, JSON.stringify(event));
  assert.equal(tool('--publish-check'), marker);
  event.head_commit.message = 'unapproved';
  writeFileSync(env.GITHUB_EVENT_PATH, JSON.stringify(event));
  assert.throws(() => tool('--publish-check'));
  assert.throws(() => tool('--prepare', key, '100.0.0', first));
  assert.equal(git('diff', '--name-only'), '');
  writeFileSync(join(cwd, 'optional-modules', key, key + '-v100.0.1.json'), '{}');
  assert.throws(() => tool('--check'));
});
