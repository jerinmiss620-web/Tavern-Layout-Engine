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
  assert.equal(actual.releases.filter(entry => entry.id.startsWith('core@')).sort((a, b) =>
    Date.parse(b.published_at) - Date.parse(a.published_at))[0].version, manifest.latest_version);
  const latestCore = entries.find(entry => entry.id === 'core@' + manifest.latest_version);
  assert.ok(latestCore, 'The current Test Core must appear in the visible Test history window');
  assert.ok(latestCore.items.length > 0, 'The current Test Core history entry must include user-facing release notes');
  assert.ok(latestCore.items.some(item => item.includes('预设条目方案')),
    'The current Test Core history must describe the preset-scoped scheme redesign.');
  assert.ok(latestCore.items.some(item => item.includes('图标按钮')),
    'The current Test Core history must include the compact icon-action update.');
  assert.ok(latestCore.items.some(item => item.includes('列表空间')),
    'The current Test Core history must describe the compact preset-list layout.');
  assert.ok(latestCore.items.some(item => item.includes('SmartThemeQuoteColor')),
    'The current Test Core history must mention theme-aware active-tab emphasis.');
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
