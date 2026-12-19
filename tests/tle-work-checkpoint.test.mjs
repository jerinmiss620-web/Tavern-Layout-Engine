import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertApprovedCheckpointBase,
  assertResumeCompatible,
  buildWorkCheckpoint,
  selectCheckpointBaseRef,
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
const selectedIntegrationBase = selectCheckpointBaseRef([
  { name: 'main', mergeBase: baseCommit, timestamp: 100 },
  { name: 'integration/phase-3.6.3-scroll-bottom-20261130', mergeBase: sourceCommit, timestamp: 200 },
]);
assert.equal(selectedIntegrationBase.name, 'integration/phase-3.6.3-scroll-bottom-20261130');
assert.throws(() => selectCheckpointBaseRef([
  { name: 'main', mergeBase: null, timestamp: 0 },
]), /approved TLE Test integration\/rebuild baseline/);
const approvedIssueBranch = 'rebuild/issue-131-preset-reasoning-20261214';
const approvedBaseCommit = '5afa879fdbbac8a61a5b3bcd33a72e8628549d27';
const rebuildState = {
  repository: 'jerinmiss620-web/Tavern-Layout-Engine',
  branch: approvedIssueBranch,
  base_branch: 'rebuild/tle-runtime-20261206',
  base_commit: approvedBaseCommit,
};
const workState = {
  repository: 'jerinmiss620-web/Tavern-Layout-Engine',
  branch: approvedIssueBranch,
  base_commit: approvedBaseCommit,
};
assert.equal(assertApprovedCheckpointBase({
  branch: approvedIssueBranch,
  checkpoint: rebuildState,
  workCheckpoint: workState,
  mergeBase: approvedBaseCommit,
  mainAheadCount: 5,
}), approvedBaseCommit);
assert.throws(() => assertApprovedCheckpointBase({
  branch: approvedIssueBranch,
  checkpoint: rebuildState,
  workCheckpoint: workState,
  mergeBase: approvedBaseCommit,
  mainAheadCount: 11,
}), /more than 10 commits behind/);
assert.throws(() => assertApprovedCheckpointBase({
  branch: approvedIssueBranch,
  checkpoint: { ...rebuildState, base_branch: 'feature/unapproved' },
  workCheckpoint: workState,
  mergeBase: approvedBaseCommit,
  mainAheadCount: 5,
}), /approved TLE rebuild\/Test integration base/);
assert.throws(() => assertApprovedCheckpointBase({
  branch: approvedIssueBranch,
  checkpoint: rebuildState,
  workCheckpoint: { ...workState, base_commit: 'b'.repeat(40) },
  mergeBase: approvedBaseCommit,
  mainAheadCount: 5,
}), /disagree on the approved base commit/);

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

const migratedCheckpoint = {
  ...checkpoint,
  branch: 'rebuild/tle-runtime-20261206',
};
assert.equal(assertResumeCompatible(
  migratedCheckpoint,
  { branch: 'rebuild/tle-runtime-20261206', head: headCommit },
  (ancestor, descendant) => ancestor === baseCommit || ancestor === sourceCommit,
), true, 'a deliberate parent-branch migration preserves checkpoint ancestry and resumability');
assert.throws(() => buildWorkCheckpoint({
  taskId: 'bad', task: 'bad', branch: 'main',
  baseCommit, recordedAtCommit: sourceCommit,
  phase: 'x', status: 'x', nextStep: 'x',
}), /never be written to main/);
assert.throws(() => validateWorkCheckpoint({ ...checkpoint, recorded_at_commit: 'abc' }), /full Git commit SHA/);
assert.throws(() => validateWorkCheckpoint({ ...checkpoint, repository: 'other/repo' }), /does not match/);


function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

const temporaryRoot = mkdtempSync(join(tmpdir(), 'tle-checkpoint-integration-'));
const repositoryPath = join(temporaryRoot, 'working');
const barePath = join(temporaryRoot, 'origin.git');
try {
  git(temporaryRoot, 'init', '--bare', barePath);
  git(temporaryRoot, 'init', '--initial-branch=main', repositoryPath);
  git(repositoryPath, 'config', 'user.name', 'TLE Checkpoint Test');
  git(repositoryPath, 'config', 'user.email', 'checkpoint-test@example.invalid');
  writeFileSync(join(repositoryPath, 'baseline.txt'), 'main baseline\n');
  git(repositoryPath, 'add', 'baseline.txt');
  git(repositoryPath, 'commit', '-m', 'test: create main baseline');
  git(repositoryPath, 'remote', 'add', 'origin', 'https://github.com/jerinmiss620-web/Tavern-Layout-Engine.git');
  git(repositoryPath, 'remote', 'set-url', '--push', 'origin', 'file://' + barePath);
  git(repositoryPath, 'push', '-u', 'origin', 'main');
  git(repositoryPath, 'update-ref', 'refs/remotes/origin/main', git(repositoryPath, 'rev-parse', 'HEAD'));
  git(repositoryPath, 'checkout', '--orphan', 'integration/phase-3.6.3-scroll-bottom-20261130');
  git(repositoryPath, 'rm', '-rf', '.');
  writeFileSync(join(repositoryPath, 'integration-baseline.txt'), 'integration baseline\\n');
  git(repositoryPath, 'add', 'integration-baseline.txt');
  git(repositoryPath, 'commit', '-m', 'test: create isolated Test integration baseline');
  git(repositoryPath, 'push', '-u', 'origin', 'integration/phase-3.6.3-scroll-bottom-20261130');
  git(repositoryPath, 'update-ref',
    'refs/remotes/origin/integration/phase-3.6.3-scroll-bottom-20261130',
    git(repositoryPath, 'rev-parse', 'HEAD'));
  git(repositoryPath, 'checkout', '-b', 'feature/checkpoint-test');

  mkdirSync(join(repositoryPath, 'scripts'), { recursive: true });
  const checkpointScript = readFileSync(fileURLToPath(new URL('../scripts/work-checkpoint.mjs', import.meta.url)), 'utf8');
  writeFileSync(join(repositoryPath, 'scripts/work-checkpoint.mjs'), checkpointScript);
  git(repositoryPath, 'add', 'scripts/work-checkpoint.mjs');
  git(repositoryPath, 'commit', '-m', 'test: install checkpoint command');

  const command = join(repositoryPath, 'scripts', 'work-checkpoint.mjs');
  const invoke = (...args) => spawnSync(process.execPath, [command, ...args], {
    cwd: repositoryPath, encoding: 'utf8',
  });

  mkdirSync(join(repositoryPath, 'development'), { recursive: true });
  writeFileSync(join(repositoryPath, 'development/REBUILD-STATE.json'), JSON.stringify({
    schema_version: 1,
    branch: 'feature/checkpoint-test',
    base_commit: git(repositoryPath, 'rev-parse', 'origin/integration/phase-3.6.3-scroll-bottom-20261130'),
    preserved_history: ['existing rebuild evidence'],
  }, null, 2) + '\n');
  git(repositoryPath, 'add', 'development/REBUILD-STATE.json');
  git(repositoryPath, 'commit', '-m', 'test: seed rebuild checkpoint mirror');
  writeFileSync(join(repositoryPath, 'development/WORK-STATE.json'), JSON.stringify({
    schema_version: 1,
    repository: 'jerinmiss620-web/Tavern-Layout-Engine',
    branch: 'feature/checkpoint-test',
    task_id: 'legacy-checkpoint',
    task: 'Legacy checkpoint format',
    phase: 'old-format',
    status: 'in-progress',
    next_step: 'Replace this legacy checkpoint explicitly.',
    updated_at: '2026-12-04T00:00:00.000Z',
  }, null, 2) + '\n');
  git(repositoryPath, 'add', 'development/WORK-STATE.json');
  git(repositoryPath, 'commit', '-m', 'test: seed legacy checkpoint format');

  const legacyWithoutReplace = invoke(
    'save',
    '--task-id', 'checkpoint-integration',
    '--task', 'Checkpoint integration test',
    '--phase', 'legacy-replacement',
    '--status', 'in-progress',
    '--next-step', 'Replace the legacy checkpoint only when explicitly requested.',
  );
  assert.notEqual(legacyWithoutReplace.status, 0);
  assert.match(legacyWithoutReplace.stderr, /Checkpoint base_commit must be a full Git commit SHA/);

  const legacyReplacement = invoke(
    'save',
    '--task-id', 'checkpoint-integration',
    '--task', 'Checkpoint integration test',
    '--phase', 'legacy-replacement',
    '--status', 'in-progress',
    '--next-step', 'Continue from a schema-valid checkpoint.',
    '--replace',
  );
  assert.equal(legacyReplacement.status, 0, legacyReplacement.stderr);
  const replacedState = JSON.parse(readFileSync(join(repositoryPath, 'development/WORK-STATE.json'), 'utf8'));
  const summary = () => readFileSync(join(repositoryPath, 'development/WORK-STATE.md'), 'utf8');
  assert.ok(summary().includes(replacedState.next_step));
  assert.ok(summary().includes(replacedState.recorded_at_commit));
  assert.equal(replacedState.task_id, 'checkpoint-integration');
  assert.equal(replacedState.base_commit, git(repositoryPath, 'rev-parse', 'origin/integration/phase-3.6.3-scroll-bottom-20261130'));
  assert.match(replacedState.recorded_at_commit, /^[a-f0-9]{40}$/i);
  const replacedRebuildState = JSON.parse(readFileSync(join(repositoryPath, 'development/REBUILD-STATE.json'), 'utf8'));
  assert.equal(replacedRebuildState.branch, 'feature/checkpoint-test');
  assert.equal(replacedRebuildState.base_commit, git(repositoryPath, 'rev-parse', 'origin/integration/phase-3.6.3-scroll-bottom-20261130'));
  assert.equal(replacedRebuildState.latest_checkpoint.task_id, 'checkpoint-integration');
  assert.equal(replacedRebuildState.latest_checkpoint.recorded_at_commit, replacedState.recorded_at_commit);
  assert.deepEqual(replacedRebuildState.preserved_history, ['existing rebuild evidence']);

  git(repositoryPath, 'remote', 'set-url', '--push', 'origin', 'file://' + join(temporaryRoot, 'missing-origin.git'));
  const failedPush = invoke(
    'save',
    '--task-id', 'checkpoint-integration',
    '--task', 'Checkpoint integration test',
    '--phase', 'push-retry',
    '--status', 'in-progress',
    '--completed', 'source committed|checkpoint generated',
    '--pending', 'remote push|resume verification',
    '--next-step', 'Retry the saved checkpoint push.',
  );
  assert.notEqual(failedPush.status, 0, 'The simulated remote failure must be reported.');
  assert.match(failedPush.stderr, /saved locally but push failed/);
  assert.ok(readFileSync(join(repositoryPath, 'development/WORK-STATE.json'), 'utf8').includes('checkpoint-integration'));
  const failedPushMirror = JSON.parse(readFileSync(join(repositoryPath, 'development/REBUILD-STATE.json'), 'utf8'));
  assert.equal(failedPushMirror.latest_checkpoint.phase, 'push-retry');
  assert.equal(failedPushMirror.latest_checkpoint.next_step, 'Retry the saved checkpoint push.');

  assert.ok(summary().includes('Retry the saved checkpoint push.'));
  assert.ok(!summary().includes(replacedState.next_step));
  const interrupted = invoke('resume');
  assert.equal(interrupted.status, 0, interrupted.stderr);
  const interruptedState = JSON.parse(interrupted.stdout);
  assert.equal(interruptedState.pending_push, true);
  assert.equal(interruptedState.next_step, 'Retry the saved checkpoint push.');

  git(repositoryPath, 'remote', 'set-url', '--push', 'origin', 'file://' + barePath);
  const retry = invoke('push');
  assert.equal(retry.status, 0, retry.stderr);
  const resumed = invoke('resume');
  assert.equal(resumed.status, 0, resumed.stderr);
  const resumedState = JSON.parse(resumed.stdout);
  assert.equal(resumedState.pending_push, false);
  assert.equal(resumedState.branch, 'feature/checkpoint-test');
  assert.equal(git(temporaryRoot, '--git-dir=' + barePath, 'rev-parse', 'refs/heads/feature/checkpoint-test'),
    git(repositoryPath, 'rev-parse', 'HEAD'));

  git(repositoryPath, 'checkout', '-b', 'other/branch');
  const wrongBranch = invoke('resume');
  assert.notEqual(wrongBranch.status, 0);
  assert.match(wrongBranch.stderr, /belongs to branch/);
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}

const persistedCheckpoint = JSON.parse(readFileSync(fileURLToPath(new URL('../development/WORK-STATE.json', import.meta.url)), 'utf8'));
assert.equal(validateWorkCheckpoint(persistedCheckpoint), persistedCheckpoint);

console.log('TLE durable work checkpoints: schema validation, explicit legacy replacement, exact-branch resume, Git ancestry and failed-push recovery passed.');
