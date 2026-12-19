import assert from 'node:assert/strict';
import {
  existsSync, mkdirSync, readFileSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const CHECKPOINT_PATH = 'development/WORK-STATE.json';
export const REBUILD_CHECKPOINT_PATH = 'development/REBUILD-STATE.json';
export const REPOSITORY = 'jerinmiss620-web/Tavern-Layout-Engine';
const SHA_RE = /^[a-f0-9]{40}$/i;

function nonEmpty(value, label) {
  const text = String(value ?? '').trim();
  assert.ok(text, label + ' is required.');
  return text;
}

export function parseCheckpointList(value) {
  if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
  return String(value ?? '').split('|').map(item => item.trim()).filter(Boolean);
}

export function buildWorkCheckpoint(input) {
  const checkpoint = {
    schema_version: 1,
    updated_at: input.updatedAt || new Date().toISOString(),
    repository: REPOSITORY,
    task_id: nonEmpty(input.taskId, 'task-id'),
    task: nonEmpty(input.task, 'task'),
    branch: nonEmpty(input.branch, 'branch'),
    base_commit: nonEmpty(input.baseCommit, 'base-commit'),
    recorded_at_commit: nonEmpty(input.recordedAtCommit, 'recorded-at-commit'),
    phase: nonEmpty(input.phase, 'phase'),
    status: nonEmpty(input.status, 'status'),
    pr: input.pr ? String(input.pr).trim() : null,
    ci: input.ci ? String(input.ci).trim() : null,
    completed: parseCheckpointList(input.completed),
    pending: parseCheckpointList(input.pending),
    next_step: nonEmpty(input.nextStep, 'next-step'),
    guardrails: parseCheckpointList(input.guardrails),
  };
  validateWorkCheckpoint(checkpoint);
  return checkpoint;
}

export function validateWorkCheckpoint(checkpoint) {
  assert.ok(checkpoint && typeof checkpoint === 'object', 'Checkpoint must be an object.');
  assert.equal(checkpoint.schema_version, 1, 'Unsupported checkpoint schema.');
  assert.equal(checkpoint.repository, REPOSITORY, 'Checkpoint repository does not match this project.');
  for (const key of ['task_id', 'task', 'branch', 'phase', 'status', 'next_step']) {
    assert.ok(typeof checkpoint[key] === 'string' && checkpoint[key].trim(), 'Checkpoint ' + key + ' is missing.');
  }
  assert.notEqual(checkpoint.branch, 'main', 'Checkpoints must never be written to main.');
  for (const key of ['base_commit', 'recorded_at_commit']) {
    assert.match(checkpoint[key] || '', SHA_RE, 'Checkpoint ' + key + ' must be a full Git commit SHA.');
  }
  for (const key of ['completed', 'pending', 'guardrails']) {
    assert.ok(Array.isArray(checkpoint[key]) && checkpoint[key].every(item => typeof item === 'string'),
      'Checkpoint ' + key + ' must be a string array.');
  }
  assert.ok(checkpoint.pr === null || typeof checkpoint.pr === 'string');
  assert.ok(checkpoint.ci === null || typeof checkpoint.ci === 'string');
  assert.ok(typeof checkpoint.updated_at === 'string' && !Number.isNaN(Date.parse(checkpoint.updated_at)));
  return checkpoint;
}

export function assertApprovedCheckpointBase({
  branch,
  mainIsAncestor = false,
  checkpoint,
  workCheckpoint,
  mergeBase,
  mainAheadCount,
} = {}) {
  if (mainIsAncestor) return 'main';
  assert.match(branch || '', /^rebuild\/issue-[1-9]\d*-[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Checkpoint must be written from a canonical issue branch.');
  assert.equal(checkpoint?.repository, REPOSITORY,
    'Rebuild checkpoint belongs to a different repository.');
  assert.equal(workCheckpoint?.repository, REPOSITORY,
    'Work checkpoint belongs to a different repository.');
  assert.equal(checkpoint?.branch, branch,
    'Rebuild checkpoint branch does not match the current branch.');
  assert.equal(workCheckpoint?.branch, branch,
    'Work checkpoint branch does not match the current branch.');
  assert.ok(['rebuild/tle-runtime-20261206', 'integration/phase-3.6.3-scroll-bottom-20261130'].includes(checkpoint?.base_branch),
    'Issue branch does not record an approved TLE rebuild/Test integration base.');
  assert.match(checkpoint?.base_commit || '', SHA_RE,
    'Issue branch must record a full approved base commit SHA.');
  assert.equal(workCheckpoint?.base_commit, checkpoint.base_commit,
    'Work and rebuild checkpoints disagree on the approved base commit.');
  assert.equal(mergeBase, checkpoint.base_commit,
    'Issue branch must share exactly its recorded approved base with current main.');
  assert.ok(Number.isSafeInteger(mainAheadCount) && mainAheadCount >= 0 && mainAheadCount <= 10,
    'Issue branch is more than 10 commits behind current main; refresh before writing a checkpoint.');
  return checkpoint.base_commit;
}

export function assertResumeCompatible(checkpoint, current, isAncestor) {
  validateWorkCheckpoint(checkpoint);
  assert.equal(current.branch, checkpoint.branch,
    'Checkpoint belongs to branch "' + checkpoint.branch + '", not current branch "' + current.branch + '". Refusing an unsafe resume.');
  assert.match(current.head || '', SHA_RE, 'Current HEAD must be a full Git commit SHA.');
  assert.equal(typeof isAncestor, 'function', 'An ancestry verifier is required.');
  assert.ok(isAncestor(checkpoint.base_commit, current.head),
    'The checkpoint base commit is not an ancestor of current HEAD. Reconcile the branch before resuming.');
  assert.ok(isAncestor(checkpoint.recorded_at_commit, current.head),
    'The checkpoint source commit is not an ancestor of current HEAD. Refusing to guess which work is current.');
  return true;
}

function git(...args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function gitTry(...args) {
  try { return git(...args); } catch { return null; }
}

function normalizeRemote(value) {
  return String(value || '')
    .replace(/^git@github\.com:/, 'https://github.com/')
    .replace(/\.git$/, '')
    .replace(/\/$/, '');
}

export function selectCheckpointBaseRef(candidates) {
  const selected = candidates
    .filter(candidate => SHA_RE.test(candidate.mergeBase || '') && Number.isFinite(Number(candidate.timestamp)))
    .sort((left, right) => Number(right.timestamp) - Number(left.timestamp))[0];
  assert.ok(selected,
    'Feature branch must share an approved history with origin/main or an approved TLE Test integration/rebuild baseline.');
  return selected;
}

function assertProjectBranch() {
  const branch = git('branch', '--show-current');
  assert.ok(branch && branch !== 'main', 'Checkpoint commits are allowed only on a feature/work branch, never main.');
  const remote = normalizeRemote(git('remote', 'get-url', 'origin'));
  assert.equal(remote, 'https://github.com/' + REPOSITORY,
    'Unexpected origin remote. Refusing to write a checkpoint to another repository.');
  const baseCandidates = [
    {
      name: 'integration/phase-3.6.3-scroll-bottom-20261130',
      ref: 'refs/remotes/origin/integration/phase-3.6.3-scroll-bottom-20261130',
    },
    {
      name: 'main',
      ref: 'refs/remotes/origin/main',
    },
  ].map(candidate => {
    const sha = gitTry('rev-parse', '--verify', candidate.ref + '^{commit}');
    if (!sha) return null;
    const mergeBase = gitTry('merge-base', sha, 'HEAD');
    if (!mergeBase) return null;
    const timestamp = Number(gitTry('show', '-s', '--format=%ct', mergeBase));
    return { name: candidate.name, sha, mergeBase, timestamp };
  }).filter(Boolean);
  const selectedBase = selectCheckpointBaseRef(baseCandidates);
  const baseCommit = selectedBase.mergeBase;
  assert.match(baseCommit, SHA_RE, 'Selected checkpoint base must resolve to a full Git commit SHA.');
  return { branch, baseCommit };
}

function assertCleanTree() {
  const dirty = git('status', '--porcelain');
  assert.equal(dirty, '', 'Working tree is not clean. Commit the source changes first; checkpoint saves never sweep unrelated files.');
}

function readCheckpoint() {
  const path = join(ROOT, CHECKPOINT_PATH);
  assert.ok(existsSync(path), 'No persisted checkpoint exists at ' + CHECKPOINT_PATH + '.');
  return validateWorkCheckpoint(JSON.parse(readFileSync(path, 'utf8')));
}

export const SUMMARY_PATH = 'development/WORK-STATE.md';
const historyMarker = '<!-- TLE checkpoint archive -->';

export function summarizeCheckpoint(checkpoint, previous = '') {
  validateWorkCheckpoint(checkpoint);
  const archive = previous.includes(historyMarker) ? previous.slice(previous.indexOf(historyMarker) + historyMarker.length) : previous;
  const lines = [
    '# TLE 工作进度', '',
    '由 WORK-STATE.json 生成。当前发布版本以 release-plan.json 和各通道清单为准。', '',
    '## ' + checkpoint.task, '',
    '- 分支 ' + checkpoint.branch,
    '- 记录的源码提交 ' + checkpoint.recorded_at_commit,
    '- 阶段 ' + checkpoint.phase + ' · ' + checkpoint.status,
    '- 更新时间 ' + checkpoint.updated_at,
  ];
  if (checkpoint.pr) lines.push('- PR ' + checkpoint.pr);
  if (checkpoint.ci) lines.push('- CI ' + checkpoint.ci);
  for (const [label, items] of [['完成记录', checkpoint.completed], ['待处理', checkpoint.pending]]) {
    if (items.length) lines.push('', '## ' + label, '', ...items.map(item => '- ' + item));
  }
  lines.push('', '## 下一步', '', checkpoint.next_step, '', historyMarker);
  return lines.join('\n') + (archive.trim() ? '\n\n' + archive.trim() + '\n' : '\n');
}

function writeCheckpoint(checkpoint) {
  const path = join(ROOT, CHECKPOINT_PATH);
  mkdirSync(dirname(path), { recursive: true });
  const summary = join(ROOT, SUMMARY_PATH);
  const previous = existsSync(summary) ? readFileSync(summary, 'utf8') : '';
  writeFileSync(summary, summarizeCheckpoint(checkpoint, previous), 'utf8');
  writeFileSync(path, JSON.stringify(checkpoint, null, 2) + '\n', 'utf8');
}

function writeRebuildCheckpointMirror(checkpoint) {
  const path = join(ROOT, REBUILD_CHECKPOINT_PATH);
  if (!existsSync(path)) return false;
  const state = JSON.parse(readFileSync(path, 'utf8'));
  assert.ok(state && typeof state === 'object' && !Array.isArray(state),
    'REBUILD-STATE.json must contain a JSON object.');
  state.branch = checkpoint.branch;
  state.base_commit = checkpoint.base_commit;
  state.updated_at = checkpoint.updated_at;
  state.latest_checkpoint = { ...checkpoint };
  writeFileSync(path, JSON.stringify(state, null, 2) + '\n', 'utf8');
  return true;
}

function validateRebuildCheckpointMirror(checkpoint) {
  const path = join(ROOT, REBUILD_CHECKPOINT_PATH);
  if (!existsSync(path)) return true;
  const state = JSON.parse(readFileSync(path, 'utf8'));
  const mirror = state?.latest_checkpoint;
  assert.ok(mirror && typeof mirror === 'object',
    'REBUILD-STATE.json is missing its latest_checkpoint mirror. Save a new checkpoint before resuming.');
  for (const key of ['task_id', 'branch', 'base_commit', 'recorded_at_commit', 'phase', 'status', 'next_step']) {
    assert.equal(mirror[key], checkpoint[key],
      'WORK-STATE.json and REBUILD-STATE.json disagree on ' + key + '. Refusing to resume from split progress.');
  }
  assert.equal(state.branch, checkpoint.branch,
    'REBUILD-STATE.json branch does not match WORK-STATE.json. Refusing to resume from split progress.');
  assert.equal(state.base_commit, checkpoint.base_commit,
    'REBUILD-STATE.json base commit does not match WORK-STATE.json. Refusing to resume from split progress.');
  return true;
}

function parseOptions(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const token = argv[index];
    if (token === '--replace') {
      options.replace = true;
      continue;
    }
    // The legacy release caller still supplies this flag; approved refs are now selected by ancestry.
    if (token === '--allow-approved-rebuild-base') continue;
    assert.ok(token.startsWith('--'), 'Unexpected argument: ' + token);
    const key = token.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    assert.ok(index + 1 < argv.length && !argv[index + 1].startsWith('--'),
      'Missing value for ' + token);
    assert.ok(options[key] === undefined, 'Duplicate option: ' + token);
    options[key] = argv[++index];
  }
  return options;
}

function formatResume(checkpoint, currentHead, pendingPush) {
  return {
    task_id: checkpoint.task_id,
    task: checkpoint.task,
    branch: checkpoint.branch,
    phase: checkpoint.phase,
    status: checkpoint.status,
    checkpoint_source_commit: checkpoint.recorded_at_commit,
    current_head: currentHead,
    pr: checkpoint.pr,
    ci: checkpoint.ci,
    completed: checkpoint.completed,
    pending: checkpoint.pending,
    next_step: checkpoint.next_step,
    guardrails: checkpoint.guardrails,
    pending_push: pendingPush,
  };
}

function save(options) {
  assertCleanTree();
  const { branch, baseCommit } = assertProjectBranch();
  let old = null;
  if (existsSync(join(ROOT, CHECKPOINT_PATH))) {
    try {
      old = readCheckpoint();
    } catch (error) {
      if (!options.replace) throw error;
      process.stderr.write('Replacing an incompatible legacy checkpoint because --replace was explicit: ' +
        (error?.message || error) + '\n');
    }
  }
  const taskId = nonEmpty(options.taskId, '--task-id');
  if (old && old.branch !== branch && old.status !== 'complete' && !options.replace) {
    throw new Error('An unfinished checkpoint belongs to branch "' + old.branch + '". Resume it there or pass --replace after deliberately switching branches.');
  }
  if (old && old.task_id !== taskId && old.status !== 'complete' && !options.replace) {
    throw new Error('An unfinished checkpoint "' + old.task_id + '" exists. Resume it or pass --replace after deliberately switching tasks.');
  }
  const sourceCommit = git('rev-parse', 'HEAD');
  const checkpoint = buildWorkCheckpoint({
    taskId,
    task: options.task,
    branch,
    baseCommit,
    recordedAtCommit: sourceCommit,
    phase: options.phase,
    status: options.status,
    pr: options.pr,
    ci: options.ci,
    completed: options.completed,
    pending: options.pending,
    nextStep: options.nextStep,
    guardrails: options.guardrails,
  });
  writeCheckpoint(checkpoint);
  const rebuildMirrorWritten = writeRebuildCheckpointMirror(checkpoint);
  git('add', CHECKPOINT_PATH, SUMMARY_PATH, ...(rebuildMirrorWritten ? [REBUILD_CHECKPOINT_PATH] : []));
  const message = 'chore(checkpoint): ' + checkpoint.task_id + ' · ' + checkpoint.phase;
  git('commit', '-m', message);
  const checkpointCommit = git('rev-parse', 'HEAD');
  try {
    git('push', '-u', 'origin', 'HEAD');
  } catch (error) {
    throw new Error('Checkpoint commit ' + checkpointCommit + ' is saved locally but push failed. Do not discard it; retry with "npm run checkpoint -- push". ' + (error.stderr?.toString() || error.message));
  }
  process.stdout.write(JSON.stringify({
    saved: true,
    path: CHECKPOINT_PATH,
    checkpoint_commit: checkpointCommit,
    ...formatResume(checkpoint, checkpointCommit, false),
  }, null, 2) + '\n');
}

function resume() {
  assertCleanTree();
  const checkpoint = readCheckpoint();
  validateRebuildCheckpointMirror(checkpoint);
  const { branch } = assertProjectBranch();
  const head = git('rev-parse', 'HEAD');
  assertResumeCompatible(checkpoint, { branch, head }, (ancestor, descendant) => {
    try {
      git('merge-base', '--is-ancestor', ancestor, descendant);
      return true;
    } catch {
      return false;
    }
  });
  const upstream = gitTry('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}');
  const ahead = upstream ? Number(git('rev-list', '--count', upstream + '..HEAD')) : 1;
  const behind = upstream ? Number(git('rev-list', '--count', 'HEAD..' + upstream)) : 0;
  assert.equal(behind, 0,
    'Local branch is behind its upstream. Fetch and reconcile the branch before resuming; refusing to continue from stale code.');
  process.stdout.write(JSON.stringify(formatResume(checkpoint, head, ahead > 0), null, 2) + '\n');
}

function pushCheckpoint() {
  assertCleanTree();
  const checkpoint = readCheckpoint();
  validateRebuildCheckpointMirror(checkpoint);
  const { branch } = assertProjectBranch();
  assert.equal(branch, checkpoint.branch,
    'Current branch differs from the saved checkpoint. Refusing to push another branch.');
  git('push', '-u', 'origin', 'HEAD');
  process.stdout.write('Checkpoint branch pushed: ' + branch + ' · ' + git('rev-parse', 'HEAD') + '\n');
}

function show() {
  const checkpoint = readCheckpoint();
  validateRebuildCheckpointMirror(checkpoint);
  process.stdout.write(JSON.stringify(checkpoint, null, 2) + '\n');
}

function help() {
  process.stdout.write([
    'TLE durable work checkpoints',
    '',
    '  npm run checkpoint -- save --task-id ID --task TEXT --phase NAME --status STATUS --next-step TEXT',
    '      [--completed "item|item"] [--pending "item|item"] [--pr URL] [--ci RUN] [--guardrails "rule|rule"] [--replace]',
    '  npm run checkpoint -- resume',
    '  npm run checkpoint -- show',
    '  npm run checkpoint -- push',
    '',
    'Save requires a clean feature branch with a common ancestor on origin/main or an approved TLE Test integration/rebuild baseline. The checkpoint records the latest shared base commit. Fetch the approved base refs before saving.',
    'Resume verifies branch identity and Git ancestry before reporting the exact next step.',
  ].join('\n') + '\n');
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === 'help' || command === '--help') return help();
  if (command === 'save') return save(parseOptions(rest));
  if (command === 'resume') return resume();
  if (command === 'show') return show();
  if (command === 'push') return pushCheckpoint();
  throw new Error('Unknown checkpoint command: ' + command);
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath && fileURLToPath(import.meta.url) === invokedPath) {
  main().catch(error => {
    process.stderr.write('TLE checkpoint error: ' + (error?.message || error) + '\n');
    process.exitCode = 1;
  });
}
