import test from 'node:test';
import assert from 'node:assert/strict';
import { extractUserNotes, appendPublishedRelease } from '../../../scripts/update-history-publish.mjs';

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
