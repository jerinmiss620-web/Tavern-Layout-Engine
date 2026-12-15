import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUpdateHistory, readUpdateHistory } from '../../../runtime/core/update-history.js';
import { readFileSync } from 'node:fs';

const actual = JSON.parse(readFileSync(new URL('../../../channels/test-update-history.json', import.meta.url), 'utf8'));

test('published Test history keeps independent package updates separate from Core releases', () => {
  const entries = normalizeUpdateHistory(actual, 'test');
  assert.equal(entries.length, 5);
  const latest = [...actual.releases].sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0, 5);
  assert.deepEqual(entries.map(entry => entry.id), latest.map(entry => entry.id));
  assert.equal(new Set(entries.map(entry => entry.id)).size, 5);
  const manifest = JSON.parse(readFileSync(new URL('../../../channels/test.json', import.meta.url), 'utf8'));
  const newestCore = actual.releases.filter(entry => entry.id.startsWith('core@')).sort((a, b) =>
    Date.parse(b.published_at) - Date.parse(a.published_at))[0];
  assert.ok(newestCore, 'Published Test history must include a Core release.');
  const previousPublished = process.env.TLE_PREVIOUS_TEST_VERSION;
  const checkpoint = JSON.parse(readFileSync(new URL('../../../development/WORK-STATE.json', import.meta.url), 'utf8'));
  const stagedCandidate = checkpoint.task_id === 'test-release-v' + manifest.latest_version
    && checkpoint.status === 'in-progress'
    && ['manifest-pushed', 'local-regression-passed', 'compatibility-feed-pushed'].includes(checkpoint.phase);
  if (previousPublished) {
    assert.equal(newestCore.version, previousPublished,
      'Candidate validation must use the last actually published Core, not a staged manifest.');
  } else if (!stagedCandidate) {
    // A development branch may have a historical published-history snapshot while
    // its local manifest stages a candidate. Never invent a history entry for it.
    const versionParts = value => String(value).split('.').map(Number);
    const [a, b] = [versionParts(newestCore.version), versionParts(manifest.latest_version)];
    assert.ok((a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) <= 0,
      'Published history must not claim a Core newer than the manifest.');
  }
  assert.ok(newestCore.items.length > 0, 'The latest published Core history entry must include user-facing release notes.');
  // The visible window counts independent package releases as separate entries;
  // an older Core may legitimately fall outside the five most recent entries.
  assert.ok(actual.releases.some(entry => !entry.id.startsWith('core@')), 'Independent package releases remain in Test history');
  for (let index = 1; index < entries.length; index++) {
    assert.ok(Date.parse(entries[index].publishedAt) <= Date.parse(entries[index - 1].publishedAt));
  }
  assert.throws(() => normalizeUpdateHistory(actual, 'stable'), /通道/);
  const reversed = { ...actual, releases: [...actual.releases].reverse().concat(actual.releases[0]) };
  assert.deepEqual(normalizeUpdateHistory(reversed, 'test'), entries);
});

test('history reads only the requested channel and handles missing history', async () => {
  const urls = [];
  const fetcher = async url => { urls.push(url); return { ok: true, json: async () => actual }; };
  assert.equal((await readUpdateHistory('test', fetcher)).length, 5);
  assert.match(urls[0], /integration\/phase-3\.6\.3-scroll-bottom-20261130\/channels\/test-update-history\.json$/);
  await assert.rejects(readUpdateHistory('stable', fetcher), /通道/);
  assert.match(urls[1], /main\/channels\/stable-update-history\.json$/);
  assert.deepEqual(await readUpdateHistory('stable', async () => ({ status: 404 })), []);
  await assert.rejects(readUpdateHistory('test', async () => ({ status: 503 })), /无法读取/);
});

test('Stable shows five dated releases with user-facing notes on its own channel', async () => {
  const stable = JSON.parse(readFileSync(new URL('../../../channels/stable-update-history.json', import.meta.url), 'utf8'));
  const entries = await readUpdateHistory('stable', async url => {
    assert.match(url, /\/main\/channels\/stable-update-history\.json$/);
    return { ok: true, json: async () => stable };
  });
  assert.equal(entries.length, 5);
  assert.equal(new Set(entries.map(item => item.id)).size, 5);
  const manifest = JSON.parse(readFileSync(new URL('../../../channels/stable.json', import.meta.url), 'utf8'));
  assert.equal(entries.find(item => item.id.startsWith('core@'))?.version, manifest.latest_version,
    'Stable release history must include the currently published Core version');
  for (const [index, entry] of entries.entries()) {
    assert.ok(entry.items.length > 0);
    assert.ok(entry.items.every(note => !/\b[a-f0-9]{40}\b|test-releases\/|\.js\b/.test(note)));
    if (index) assert.ok(Date.parse(entry.publishedAt) <= Date.parse(entries[index - 1].publishedAt));
  }
  assert.throws(() => normalizeUpdateHistory(stable, 'test'), /通道/);
});
