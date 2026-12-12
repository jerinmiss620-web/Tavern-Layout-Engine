import test from 'node:test';
import assert from 'node:assert/strict';
import { extractUserNotes, appendPublishedRelease, writeTestReleaseHistory, TEST_HISTORY_PATH } from '../../../scripts/update-history-publish.mjs';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

test('only explicitly authored user-facing notes enter the public update list', () => {
  assert.deepEqual(extractUserNotes('# TLE\n- internal SHA\n## 用户可见更新\n- 新增功能\n- 修复显示问题\n## 工程记录\n- CI'), ['新增功能', '修复显示问题']);
  assert.deepEqual(extractUserNotes('# candidate\n- internal only'), []);
});
test('publication history is ordered, idempotent and channel isolated', () => {
  const original = { schema_version: 1, channel: 'test', releases: [] };
  const nav = { id: 'navigation@1.0.32', title: '侧边导航', version: '1.0.32', published_at: '2026-12-10T07:00:00Z', items: ['优化'] };
  const core = { id: 'core@0.3.439', title: 'TLE', version: '0.3.439', published_at: '2026-12-10T07:01:00Z', items: ['新增'] };
  const first = appendPublishedRelease(original, nav);
  const second = appendPublishedRelease(first, core);
  assert.deepEqual(second.releases.map(x => x.id), [core.id, nav.id]);
  assert.equal(appendPublishedRelease(second, core), second);
  assert.throws(() => appendPublishedRelease({ ...original, channel: 'stable' }, nav));
});


test('history writes only to the publication worktree and preserves earlier independent releases', () => {
  const root = mkdtempSync(join(tmpdir(), 'tle-history-'));
  const worktree = join(root, 'compat');
  try {
    mkdirSync(join(root, 'channels'), { recursive: true });
    mkdirSync(join(worktree, 'channels'), { recursive: true });
    mkdirSync(join(root, 'development/release-notes'), { recursive: true });
    const seed = { schema_version: 1, channel: 'test', releases: [] };
    writeFileSync(join(root, TEST_HISTORY_PATH), JSON.stringify(seed));
    writeFileSync(join(root, 'development/release-notes/navigation-1.0.32.md'), '## 用户可见更新\n- 调整间距\n');
    const args = { root, worktree, packageId: 'navigation', version: '1.0.32', title: '侧边导航', now: '2026-12-10T07:00:00Z' };
    const first = writeTestReleaseHistory(args);
    assert.equal(first.changed, true);
    assert.deepEqual(first.history.releases[0].items, ['调整间距']);
    assert.equal(writeTestReleaseHistory(args).changed, false);
    const second = writeTestReleaseHistory({ ...args, packageId: 'core', version: '0.3.439', title: 'TLE', now: '2026-12-10T07:01:00Z' });
    assert.deepEqual(second.history.releases.map(x => x.id), ['core@0.3.439', 'navigation@1.0.32']);
    assert.deepEqual(JSON.parse(readFileSync(join(root, TEST_HISTORY_PATH), 'utf8')), seed);
    assert.deepEqual(JSON.parse(readFileSync(join(worktree, TEST_HISTORY_PATH), 'utf8')), second.history);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
