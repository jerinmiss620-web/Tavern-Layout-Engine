import assert from 'node:assert/strict';
import {
  assertResumeCompatible,
  buildWorkCheckpoint,
  parseCheckpointList,
  validateWorkCheckpoint,
} from '../scripts/work-checkpoint.mjs';

const baseCommit = 'a'.repeat(40);
const sourceCommit = 'b'.repeat(40);
const headCommit = 'c'.repeat(40);
const checkpoint = buildWorkCheckpoint({
  taskId: 'organizer-resources-20261204',
  task: 'Organizer Resources extraction',
  branch: 'feat/organizer-resources-module-20261204',
  baseCommit,
  recordedAtCommit: sourceCommit,
  phase: 'module-ci',
  status: 'ci-passed',
  pr: 'pending',
  ci: '47197243619',
  completed: 'background catalog|chat-file deletion|module jsdom tests',
  pending: ['resource group persistence', 'parent Organizer module'],
  nextStep: 'Extend resource-catalog with safe group read/write and backup operations.',
  guardrails: 'Do not change Stable Core|Do not change Stable Loader|Keep Permanent Bootstrap 1.0.6 unchanged',
  updatedAt: '2026-12-04T04:43:00+08:00',
});

assert.equal(checkpoint.schema_version, 1);
assert.equal(checkpoint.repository, 'jerinmiss620-web/Tavern-Layout-Engine');
assert.deepEqual(checkpoint.completed, [
  'background catalog', 'chat-file deletion', 'module jsdom tests',
]);
assert.deepEqual(checkpoint.pending, ['resource group persistence', 'parent Organizer module']);
assert.deepEqual(parseCheckpointList('one||two|  |three'), ['one', 'two', 'three']);
assert.deepEqual(parseCheckpointList(['one', '', 'two']), ['one', 'two']);
assert.equal(validateWorkCheckpoint(checkpoint), checkpoint);

assert.equal(assertResumeCompatible(
  checkpoint,
  { branch: checkpoint.branch, head: headCommit },
  (ancestor, descendant) => ancestor === baseCommit || ancestor === sourceCommit,
), true);

assert.throws(() => assertResumeCompatible(
  checkpoint,
  { branch: 'main', head: headCommit },
  () => true,
), /belongs to branch/);
assert.throws(() => assertResumeCompatible(
  checkpoint,
  { branch: checkpoint.branch, head: headCommit },
  ancestor => ancestor === baseCommit,
), /source commit is not an ancestor/);
assert.throws(() => buildWorkCheckpoint({
  taskId: 'bad', task: 'bad', branch: 'main',
  baseCommit, recordedAtCommit: sourceCommit,
  phase: 'x', status: 'x', nextStep: 'x',
}), /Checkpoint branch|branch/);
assert.throws(() => validateWorkCheckpoint({ ...checkpoint, recorded_at_commit: 'abc' }), /full Git commit SHA/);
assert.throws(() => validateWorkCheckpoint({ ...checkpoint, repository: 'other/repo' }), /does not match/);

console.log('TLE durable work checkpoints: schema validation, exact-branch resume, Git ancestry and state parsing passed.');
