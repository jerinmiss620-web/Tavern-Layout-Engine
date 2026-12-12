import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getQuickHideRange,
  getHiddenMessageRangeSummary,
  hiddenFloorGuardIsHidden,
  hiddenFloorGuardHash,
  hiddenFloorGuardCreateFingerprints,
  hiddenFloorGuardCreateFingerprintsForIndices,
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
  assert.deepEqual(getQuickHideRange({ lastMessageId: 9, messageCount: 10 }, 3), {
    start: 0, end: 6, hiddenCount: 7, keepCount: 3,
  });
  assert.equal(getQuickHideRange({ chat, lastMessageId: 8 }, 3), null);
  assert.equal(getQuickHideRange(snapshot, 0), null);
});

test('hidden floor summaries group consecutive zero-based mesids', () => {
  const chat = [
    { is_system: true }, { is_system: 'true' }, { is_system: false },
    { is_system: 1 }, { is_system: true }, { is_system: false },
  ];
  assert.deepEqual(getHiddenMessageRangeSummary({ chat }), { count: 4, text: '0–1，3–4' });
  assert.deepEqual(getHiddenMessageRangeSummary({ hiddenMessageIds: [0, 1, 3, 4] }), {
    count: 4, text: '0–1，3–4',
  });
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

test('hidden-floor verification hashes only hidden messages and adjacent context when possible', () => {
  const ordinary = Array.from({ length: 40 }, (_, index) => ({
    mes: 'ordinary-' + index, is_system: false,
    extra: { gen_id: 'ordinary-' + index },
  }));
  let hashCalls = 0;
  const empty = hiddenFloorGuardAnalyze([], ordinary, value => {
    hashCalls++;
    return hiddenFloorGuardHash(value);
  });
  assert.equal(empty.newHidden.length, 0);
  assert.equal(hashCalls, 0, 'a chat with no hidden messages needs no content hashes');

  const chat = Array.from({ length: 7 }, (_, index) => ({
    mes: 'message-' + index, is_system: false,
    extra: { gen_id: 'g' + index },
  }));
  chat[3].is_system = true;
  const calls = [];
  const analysis = hiddenFloorGuardAnalyze([], chat, value => {
    calls.push(value);
    return hiddenFloorGuardHash(value);
  });
  assert.deepEqual(calls, ['message-3', 'message-2', 'message-4']);
  assert.equal(analysis.newHidden.length, 1);
  assert.deepEqual(analysis.newHidden, hiddenFloorGuardCreateFingerprintsForIndices(chat, [3]));
});

test('hidden-floor records with stable generation IDs match without hashing every message', () => {
  const chat = [
    { mes: 'hidden body', name: 'A', is_user: false, is_system: true, send_date: '2026-01-01', extra: { gen_id: 'stable-1' } },
    { mes: 'ordinary body', name: 'B', is_user: true, is_system: false, send_date: '2026-01-02', extra: { gen_id: 'stable-2' } },
  ];
  const original = hiddenFloorGuardCreateFingerprints(chat)[0];
  let hashCalls = 0;
  const analysis = hiddenFloorGuardAnalyze([{ ...original, recordId: 'record-1' }], chat, value => {
    hashCalls++;
    return hiddenFloorGuardHash(value);
  });
  assert.equal(analysis.stillHidden.length, 1);
  assert.equal(analysis.missing.length, 0);
  assert.equal(hashCalls, 0);
});

test('sparse fingerprints preserve the full fingerprint values for selected messages', () => {
  const chat = [
    { mes: 'first', name: 'A', is_user: false, send_date: 'd1', extra: { gen_id: 'g1' } },
    { mes: 'middle', name: 'B', is_user: true, send_date: 'd2', extra: { gen_id: 'g2' } },
    { mes: 'last', name: 'C', is_user: false, send_date: 'd3', extra: { gen_id: 'g3' } },
  ];
  const full = hiddenFloorGuardCreateFingerprints(chat);
  const sparse = hiddenFloorGuardCreateFingerprintsForIndices(chat, [1]);
  assert.deepEqual(sparse, [full[1]]);
});
