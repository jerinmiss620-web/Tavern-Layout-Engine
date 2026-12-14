import test from 'node:test';
import assert from 'node:assert/strict';
import { runtimeFeedTransportTag, compareTransportTags, stableJson } from '../../../scripts/publish-runtime-feed-alias.mjs';

test('Runtime feed transport tags advance monotonically above Core SemVer tags', () => {
  assert.equal(runtimeFeedTransportTag({ version: '0.3.485', revision: 20 }), 'v1.3.20');
  assert.equal(runtimeFeedTransportTag({ version: '0.3.486', revision: 21 }), 'v1.3.21');
  assert.equal(runtimeFeedTransportTag({ version: '0.3.486', revision: 22 }), 'v1.3.22');
  assert.equal(runtimeFeedTransportTag({ version: '0.4.0', revision: 22 }), 'v1.4.22');
  assert.equal(runtimeFeedTransportTag({ version: '1.0.0', revision: 23 }), 'v2.0.23');
  assert.equal(runtimeFeedTransportTag({ version: '0.9.9', revision: 24 }), 'v1.9.24');
  assert.throws(() => runtimeFeedTransportTag({ version: 'latest', revision: 23 }), /valid Core SemVer/);
  assert.throws(() => runtimeFeedTransportTag({ version: '0.3.486', revision: -1 }), /non-negative safe integer/);
});

test('Runtime feed equality ignores JSON object key order but preserves every field', () => {
  assert.equal(stableJson({ version: '0.3.486', packages: [{ id: 'a', version: '1.0.0' }] }),
    stableJson({ packages: [{ version: '1.0.0', id: 'a' }], version: '0.3.486' }));
  assert.notEqual(stableJson({ version: '0.3.486', revision: 21 }), stableJson({ version: '0.3.486', revision: 20 }));
});

test('Runtime feed transport aliases cannot move backwards', () => {
  assert.equal(compareTransportTags('v1.3.21', 'v1.3.20'), 1);
  assert.equal(compareTransportTags('v1.4.22', 'v1.3.21'), 1);
  assert.equal(compareTransportTags('v2.0.23', 'v1.4.22'), 1);
  assert.equal(compareTransportTags('v1.3.21', 'v1.3.21'), 0);
  assert.equal(compareTransportTags('v1.3.20', 'v1.3.21'), -1);
});
