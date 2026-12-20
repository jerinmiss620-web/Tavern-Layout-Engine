import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { COMPAT_BRANCH, RUNTIME_PACKAGE_FEED_PATH } from '../../../scripts/sync-test-feed-compat.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const branch = 'rebuild/issue-121-rehearsal';
const target = 'preset.companion';
const raw = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/';

// Exercise the real CLI and git push --atomic against a disposable local bare
// repository. Read HTTP responses only from that bare repo, never the network.
test('single package publication recovers after a post-push timeout without another build or push', t => {
  const temp = mkdtempSync(join(tmpdir(), 'tle-publish-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const cwd = join(temp, 'source');
  const origin = join(temp, 'origin.git');
  mkdirSync(cwd);
  const env = { ...process.env, GIT_ALLOW_PROTOCOL: 'file' };
  delete env.NODE_TEST_CONTEXT;
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[key];
  const git = (...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: 'pipe' }).trim();
  const put = (file, text) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), text);
  };
  const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'));
  const commit = message => {
    git('add', '.');
    git('commit', '-m', message);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-b', 'main');
  git('config', 'user.name', 'TLE rehearsal');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  git('init', '--bare', origin);
  git('remote', 'add', 'origin', origin);
  put('.gitignore', 'node_modules\n');
  symlinkSync(join(root, 'node_modules'), join(cwd, 'node_modules'), 'junction');
  for (const path of [
    'package.json', 'release-plan.json', 'channels/stable.json', 'channels/test.json',
    'runtime/packages/latest.json', 'runtime/packages/session.shortcuts/v1.0.5/session.shortcuts.js',
    '.github/workflows/tle-test-release.yml', '.github/workflows/tle-runtime-package-test-release.yml',
    ...['build-runtime-feed', 'prepare-runtime-package-release', 'release-runtime-package-test',
      'sync-test-feed-compat', 'runtime-scopes', 'test-runtime-scope', 'update-history-publish']
      .map(name => 'scripts/' + name + '.mjs'),
    ...['fixtures.mjs', 'transaction.test.mjs', 'release.test.mjs']
      .map(name => 'tests/runtime/loader/independent-runtime-' + name),
  ]) cpSync(join(root, path), join(cwd, path));
  put('channels/test-update-history.json', JSON.stringify({ schema_version: 1, channel: 'test', releases: [] }));

  // Only the target has buildable sources. Any unrequested build fails.
  const feed = read(RUNTIME_PACKAGE_FEED_PATH);
  const catalog = read('runtime/packages.json');
  catalog.version = feed.version;
  catalog.packages = catalog.packages.filter(item => item.id === 'core' || feed.packages.some(p => p.id === item.id));
  catalog.packages.find(item => item.id === 'core').version = feed.version;
  const selected = catalog.packages.find(item => item.id === target);
  const nextVersion = selected.version;
  for (const pin of feed.packages) {
    const item = catalog.packages.find(item => item.id === pin.id);
    if (pin.id === target) pin.version = '0.0.1';
    item.version = pin.version;
    item.permissions = pin.permissions;
    pin.source_path = 'runtime/packages/' + pin.id + '/v' + pin.version + '/' + pin.id + '.js';
    const source = '// fixture ' + pin.id;
    put(pin.source_path, source);
    pin.sha256 = createHash('sha256').update(source).digest('hex');
    pin.size_bytes = Buffer.byteLength(source);
  }
  const baseline = commit('fixture artifacts');
  for (const pin of feed.packages) {
    pin.source_commit = baseline;
    pin.source_url = raw + baseline + '/' + pin.source_path;
  }
  put(RUNTIME_PACKAGE_FEED_PATH, JSON.stringify(feed));
  put('runtime/packages/latest.json', JSON.stringify({
    ...feed, channel: 'stable', version: read('channels/stable.json').latest_version,
  }));
  put('runtime/packages.json', JSON.stringify(catalog));
  const main = commit('fixture pins');
  git('branch', COMPAT_BRANCH);
  git('switch', '-c', branch);
  selected.version = nextVersion;
  put('runtime/packages.json', JSON.stringify(catalog));
  for (const path of [selected.root, 'tests/runtime/preset-companion', 'runtime/core/engine-package-settings.js']) {
    cpSync(join(root, path), join(cwd, path), { recursive: true });
  }
  const trigger = commit('rehearse [release-package:' + target + ']');
  git('push', 'origin', 'main', COMPAT_BRANCH, branch);

  const mock = join(temp, 'responses.mjs');
  writeFileSync(mock, `
    import { execFileSync } from 'node:child_process';
    globalThis.fetch = async url => {
      if (process.env.REPLAY_MODE === 'timeout') throw Error('simulated post-push timeout');
      if (!url.startsWith(${JSON.stringify(raw)})) throw Error('unexpected URL');
      const path = new URL(url).pathname.slice(new URL(${JSON.stringify(raw)}).pathname.length);
      const compat = ${JSON.stringify(COMPAT_BRANCH)};
      const ref = path.startsWith(compat + '/') ? compat : path.split('/')[0];
      const file = path.slice(ref.length + 1);
      const source = execFileSync('git', ['--git-dir', ${JSON.stringify(origin)}, 'show', ref + ':' + file]);
      if (process.env.REPLAY_MODE === 'corrupt' && file.endsWith('.js')) source[0] ^= 1;
      return new Response(source);
    };
  `);
  const run = mode => {
    const result = spawnSync(process.execPath, ['--import', pathToFileURL(mock).href, 'scripts/release-runtime-package-test.mjs', target],
      { cwd, env: { ...env, GITHUB_SHA: trigger, REPLAY_MODE: mode }, encoding: 'utf8', timeout: 30000 });
    assert.ifError(result.error);
    return { status: result.status, output: result.stdout + result.stderr };
  };
  const first = run('timeout');
  assert.notEqual(first.status, 0);
  assert.match(first.output, /simulated post-push timeout/);
  assert.match(first.output, /Running preset-companion scope/);
  const report = JSON.parse(first.output.match(/Test package push awaiting verification (.+)/)[1]);
  assert.equal(report.trigger, trigger);
  assert.equal(report.artifactCommit, git('rev-parse', 'HEAD^'));
  assert.deepEqual(report.builds.map(build => [build.id, build.write]), [[target, false], [target, true]]);
  assert.equal(report.builds[0].sha256, report.builds[1].sha256);
  const refs = () => git('--git-dir', origin, 'show-ref');
  const published = refs();
  const remote = path => JSON.parse(git('--git-dir', origin, 'show', COMPAT_BRANCH + ':' + path));
  const after = remote(RUNTIME_PACKAGE_FEED_PATH);
  assert.equal(after.revision, (feed.revision ?? 0) + 1);
  assert.equal(after.packages.find(p => p.id === target).version, nextVersion);
  assert.deepEqual(after.packages.filter(p => p.id !== target), feed.packages.filter(p => p.id !== target));
  assert.deepEqual(remote('channels/test.json'), read('channels/test.json'));
  assert.equal(remote('channels/test-update-history.json').releases.length, 1);
  assert.equal(git('--git-dir', origin, 'rev-parse', 'main'), main);
  const corrupt = run('corrupt');
  assert.notEqual(corrupt.status, 0);
  assert.match(corrupt.output, /SHA-256 mismatch/);
  const retry = run('ok');
  assert.equal(retry.status, 0, retry.output);
  assert.match(retry.output, /PASS resumed verification only/);
  assert.doesNotMatch(retry.output, /Running .* scope/);
  assert.equal(refs(), published);

  put('unrelated.txt', 'new development');
  commit('another change [release-package:' + target + ']');
  git('push', 'origin', branch);
  const moved = refs();
  const stale = run('ok');
  assert.notEqual(stale.status, 0);
  assert.match(stale.output, /Unexpected release ancestry/);
  assert.equal(refs(), moved);
});
