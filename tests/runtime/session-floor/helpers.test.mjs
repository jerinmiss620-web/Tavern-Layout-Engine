import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getQuickHideRange,
  getHiddenMessageRangeSummary,
  hiddenFloorGuardIsHidden,
  hiddenFloorGuardCreateFingerprints,
  hiddenFloorGuardMatchFingerprint,
  hiddenFloorGuardAnalyze,
  hiddenFloorGuardSelectRecoveryBatch,
  parseChatActionRangePaste,
} from '../../../runtime/features/session-floor/index.js';

test('floor numbers remain zero-based and keep-latest-X hides only the older prefix', () => {
  const chat = Array.from({ length: 10 }, (_, index) => ({ mes: 'message-' + index }));
  const snapshot = { chat, lastMessageId: 9 };
  assert.deepEqual(getQuickHideRange(snapshot, 3), {
    start: 0, end: 6, hiddenCount: 7, keepCount: 3,
  });
  assert.equal(getQuickHideRange(snapshot, 10), null);
  assert.equal(getQuickHideRange({ chat, lastMessageId: 8 }, 3), null);
  assert.equal(getQuickHideRange(snapshot, 0), null);
});

test('hidden floor summaries group consecutive zero-based mesids', () => {
  const chat = [
    { is_system: true }, { is_system: 'true' }, { is_system: false },
    { is_system: 1 }, { is_system: true }, { is_system: false },
  ];
  assert.deepEqual(getHiddenMessageRangeSummary({ chat }), { count: 4, text: '0–1，3–4' });
  assert.equal(hiddenFloorGuardIsHidden(chat[0]), true);
  assert.equal(hiddenFloorGuardIsHidden(chat[2]), false);
});

test('range paste parser splits a single floor or a single contiguous range and rejects multiple ranges', () => {
  assert.deepEqual(parseChatActionRangePaste('0'), { start: '0', end: '0' });
  assert.deepEqual(parseChatActionRangePaste('2 – 5'), { start: '2', end: '5' });
  assert.deepEqual(parseChatActionRangePaste('8-3'), { error: '起始楼层不能大于结束楼层。' });
  assert.match(parseChatActionRangePaste('1-2,4-5').error, /多个不连续范围/);
  assert.equal(parseChatActionRangePaste(''), null);
});

test('hidden-floor fingerprints require unambiguous identity and recover only contiguous ranges', () => {
  const chat = [
    { mes: 'alpha', name: 'A', is_user: false, send_date: '2026-01-01', extra: { gen_id: 'g1' }, is_system: true },
    { mes: 'beta', name: 'B', is_user: true, send_date: '2026-01-02', extra: { gen_id: 'g2' }, is_system: true },
    { mes: 'gamma', name: 'A', is_user: false, send_date: '2026-01-03', extra: { gen_id: 'g3' }, is_system: false },
  ];
  const fingerprints = hiddenFloorGuardCreateFingerprints(chat);
  assert.equal(fingerprints[0].index, 0);
  const match = hiddenFloorGuardMatchFingerprint(fingerprints[0], fingerprints);
  assert.equal(match.index, 0);
  const records = fingerprints.slice(0, 2).map((item, index) => ({
    ...item, recordId: 'record-' + index,
  }));
  chat[0].is_system = false;
  chat[1].is_system = false;
  const analysis = hiddenFloorGuardAnalyze(records, chat);
  assert.equal(analysis.lost.length, 2);
  const batch = hiddenFloorGuardSelectRecoveryBatch(records, chat, ['record-0', 'record-1']);
  assert.equal(batch.ok, true);
  assert.deepEqual(batch.range, { start: 0, end: 1 });
  assert.equal(batch.entries.length, 2);
});
