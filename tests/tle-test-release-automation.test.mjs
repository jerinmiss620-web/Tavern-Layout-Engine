import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assertCandidateVersion, buildTestManifest, createTestInstallerInfo, isArtifactReleaseCheckpoint, parseArtifactCommitMessage, evaluateCandidateWorkflowRuns, waitForSuccessfulCandidateWorkflow } from '../scripts/release-test.mjs';
import { chooseTestManifest, compareVersions } from '../scripts/sync-test-feed-compat.mjs';

const base = {
  schema_version: 1,
  project: 'Tavern Layout Engine',
  channel: 'test',
  latest_version: '0.3.371',
  minimum_loader_version: '0.3.8',
  recommended_loader_version: '0.3.8',
  loader_release: { version: '0.3.8', source_commit: 'a'.repeat(40) },
  release: { version: '0.3.371' },
};
assertCandidateVersion('0.3.372', '0.3.371', '0.3.369', '0.3.371');
assert.throws(() => assertCandidateVersion('0.3.370', '0.3.371', '0.3.369', '0.3.371'), /higher than Test feed/);
assert.throws(() => assertCandidateVersion('0.3.372', '0.3.371', '0.3.372', '0.3.371'), /higher than Stable Core/);
assert.throws(() => assertCandidateVersion('0.3.372', '0.3.371', '0.3.369', '0.3.373'), /higher than Development Core/);

const source = '(() => { /* Test candidate */ })();'
const notes = 'Add the next verified feature and preserve the Stable update channel.';
const next = buildTestManifest(base, '0.3.372', source, 'b'.repeat(40), notes, '0.3.369');
assert.equal(next.latest_version, '0.3.372');
assert.equal(next.release.version, '0.3.372');
assert.equal(next.release.source_commit, 'b'.repeat(40));
assert.equal(next.release.sha256, createHash('sha256').update(source, 'utf8').digest('hex'));
assert.equal(next.release.size_bytes, Buffer.byteLength(source, 'utf8'));
assert.equal(next.release.source_url,
  'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/test-releases/v0.3.372/TLE.js');
assert.deepEqual(next.loader_release, base.loader_release);
assert.equal(next.minimum_loader_version, '0.3.8');

assert.equal(isArtifactReleaseCheckpoint({ task_id: 'test-release-v0.3.372', phase: 'artifacts-pushed', recorded_at_commit: 'b'.repeat(40) }), true);
assert.equal(isArtifactReleaseCheckpoint({ task_id: 'test-release-v0.3.372', phase: 'manifest-pushed', recorded_at_commit: 'b'.repeat(40) }), false);
assert.equal(isArtifactReleaseCheckpoint({ task_id: 'other-task', phase: 'artifacts-pushed', recorded_at_commit: 'b'.repeat(40) }), false);
assert.equal(parseArtifactCommitMessage('release(test): stage Core v0.3.372 artifacts'), '0.3.372');
assert.equal(parseArtifactCommitMessage('chore(checkpoint): test-release-v0.3.372 · artifacts-pushed'), null);


const ciSha = 'd'.repeat(40);
const makeRun = (overrides = {}) => ({
  id: 101,
  name: 'TLE release regression checks',
  event: 'push',
  head_sha: ciSha,
  status: 'completed',
  conclusion: 'success',
  run_number: 42,
  run_attempt: 1,
  updated_at: '2026-12-04T00:00:00Z',
  ...overrides,
});
assert.equal(evaluateCandidateWorkflowRuns([], ciSha).status, 'missing');
assert.equal(evaluateCandidateWorkflowRuns([
  makeRun({ event: 'pull_request' }),
], ciSha).status, 'missing', 'A PR check must not substitute for the candidate push check.');
assert.equal(evaluateCandidateWorkflowRuns([
  makeRun({ head_sha: 'e'.repeat(40) }),
], ciSha).status, 'missing', 'A successful run for another commit must not unlock the feed.');
assert.equal(evaluateCandidateWorkflowRuns([
  makeRun({ status: 'in_progress', conclusion: null }),
], ciSha).status, 'pending');
assert.equal(evaluateCandidateWorkflowRuns([
  makeRun({ conclusion: 'failure' }),
], ciSha).status, 'failed');
assert.equal(evaluateCandidateWorkflowRuns([
  makeRun(),
], ciSha).status, 'passed');
assert.equal(evaluateCandidateWorkflowRuns([
  makeRun({ run_attempt: 1, run_number: 41 }),
  makeRun({ id: 102, run_attempt: 2, run_number: 42, status: 'in_progress', conclusion: null }),
], ciSha).status, 'pending', 'A newer rerun must supersede an older successful attempt.');
assert.throws(() => evaluateCandidateWorkflowRuns([], 'not-a-commit'), /full commit SHA/);

const successfulFetcher = async (url, init) => {
  assert.ok(url.includes('head_sha=' + ciSha));
  assert.equal(init.cache, 'no-store');
  return { ok: true, status: 200, json: async () => ({ workflow_runs: [makeRun()] }) };
};
const successfulGate = await waitForSuccessfulCandidateWorkflow(ciSha, {
  fetcher: successfulFetcher,
  timeoutMs: 0,
});
assert.equal(successfulGate.status, 'passed');
assert.equal(successfulGate.runId, 101);

const failedFetcher = async () => ({
  ok: true,
  status: 200,
  json: async () => ({ workflow_runs: [makeRun({ conclusion: 'failure' })] }),
});
await assert.rejects(
  waitForSuccessfulCandidateWorkflow(ciSha, { fetcher: failedFetcher, timeoutMs: 0 }),
  /Test compatibility feed was not updated/,
);
const pendingFetcher = async () => ({
  ok: true,
  status: 200,
  json: async () => ({ workflow_runs: [makeRun({ status: 'queued', conclusion: null })] }),
});
await assert.rejects(
  waitForSuccessfulCandidateWorkflow(ciSha, { fetcher: pendingFetcher, timeoutMs: 0 }),
  /still pending|is pending|Test compatibility feed was not updated/,
);

const releaseSource = readFileSync(new URL('../scripts/release-test.mjs', import.meta.url), 'utf8');
for (const functionName of ['async function syncExistingCandidate()', 'async function publish(version, notesPath)']) {
  const start = releaseSource.indexOf(functionName);
  assert.ok(start >= 0, 'Missing release function: ' + functionName);
  const gate = releaseSource.indexOf('await waitForSuccessfulCandidateWorkflow(candidateCommit)', start);
  const feedSync = releaseSource.indexOf('syncCompatibilityFeed(manifest)', start);
  assert.ok(gate > start && feedSync > gate,
    functionName + ' must pass the exact-commit GitHub Actions gate before Test feed synchronization.');
}

const installer = createTestInstallerInfo('0.3.372', notes, '0.3.369');
assert.equal(installer.name, 'TLE 0.3.372 Test Core');
for (const section of ['简介', '使用方式', '注意事项', '作者']) assert.ok(installer.info.includes(section));
assert.match(installer.info, /\n\n/);
assert.doesNotMatch(installer.info, /\\\\n/);

assert.equal(compareVersions('0.3.10', '0.3.9'), 1);
assert.throws(() => compareVersions('0.3.01', '0.3.1'), /Invalid left Test version/);
const makeManifest = (version, sha, commitChar) => ({
  schema_version: 1,
  project: 'Tavern Layout Engine',
  channel: 'test',
  latest_version: version,
  minimum_loader_version: '0.3.8',
  release: {
    version,
    source_path: 'test-releases/v' + version + '/TLE.js',
    source_commit: commitChar.repeat(40),
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + commitChar.repeat(40) + '/test-releases/v' + version + '/TLE.js',
    sha256: sha,
    size_bytes: 123,
  },
  loader_release: { version: '0.3.8' },
});
const sameBase = makeManifest('0.3.371', 'a'.repeat(64), 'a');
const sameRepin = makeManifest('0.3.371', 'a'.repeat(64), 'c');
assert.equal(chooseTestManifest(sameBase, sameRepin), sameRepin);

console.log('TLE Test release automation: manifest pinning, exact bytes, installer metadata and version ordering pass.');
