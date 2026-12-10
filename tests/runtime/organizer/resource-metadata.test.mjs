import test from 'node:test';
import assert from 'node:assert/strict';
import { resourceFileSize, sortResourceRows, resourceMetadataText, hasResourceSortValues } from '../../../runtime/features/organizer/resource-metadata.js';

test('resource metadata sorting is stable, non-mutating and puts missing values last in both directions', () => {
  const rows = Object.freeze([
    Object.freeze({ key: 'unknown', label: 'Z', timestamp: 1700000000000 }),
    Object.freeze({ key: 'two', label: 'Theme 2', fileSize: '2 MB', modifiedAt: 1700000000000 }),
    Object.freeze({ key: 'ten', label: 'Theme 10', fileSize: '12 KB', modifiedAt: 1700000100000 }),
    Object.freeze({ key: 'equal', label: 'Theme 10', fileSize: '12 KB', modifiedAt: 1700000100000 }),
  ]);
  const keys = (field, direction) => sortResourceRows(rows, field, direction).map(x => x.key);
  assert.deepEqual(keys('size', 'asc'), ['ten', 'equal', 'two', 'unknown']);
  assert.deepEqual(keys('size', 'desc'), ['two', 'ten', 'equal', 'unknown']);
  assert.deepEqual(keys('modified', 'desc'), ['ten', 'equal', 'two', 'unknown']);
  assert.deepEqual(keys('imported', 'desc'), ['unknown', 'two', 'ten', 'equal']);
  assert.deepEqual(keys('name', 'asc'), ['two', 'ten', 'equal', 'unknown']);
  assert.deepEqual(keys('native'), rows.map(x => x.key));
  assert.equal(resourceFileSize({ fileSize: '1.5 MB' }), 1572864);
  assert.equal(resourceFileSize({ fileSize: '0 B' }), 0);
  assert.equal(resourceFileSize({ fileSize: '12' }), null);
  assert.equal(resourceFileSize({ sizeBytes: 8192 }), 8192);
  assert.equal(hasResourceSortValues(rows, 'imported'), false, 'chat activity timestamps are not import timestamps');
  assert.equal(hasResourceSortValues(rows, 'modified'), true);
  assert.equal(hasResourceSortValues(rows, 'size'), true);
  assert.equal(resourceMetadataText({ sizeBytes: 8192 }), '大小：8192 B');
  assert.equal(resourceMetadataText(rows[0]), '',
    'missing file metadata is omitted instead of repeated as a per-row placeholder');
  assert.match(resourceMetadataText(rows[1]), /修改：.*大小：2 MB/);
  assert.doesNotMatch(resourceMetadataText(rows[1]), /导入：/);
});
