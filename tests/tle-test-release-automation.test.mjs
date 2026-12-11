import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assertCandidateVersion, buildTestManifest, createTestInstallerInfo, findRecoverableArtifactCommit, isArtifactReleaseCheckpoint, parseArtifactCommitMessage, resolveTestVersionBaseline, shouldResumeTestRelease } from '../scripts/release-test.mjs';
import { chooseTestManifest, compareVersions } from '../scripts/sync-test-feed-compat.mjs';
const channelVerifier = readFileSync(
  new URL('../loader/verify-test-channel.mjs', import.meta.url),
  'utf8',
);

const currentTestManifest = JSON.parse(readFileSync(
  new URL('../channels/test.json', import.meta.url), 'utf8',
));
const currentTestVersion = currentTestManifest.latest_version;
const [currentMajor, currentMinor, currentPatch] = currentTestVersion.split('.').map(Number);
const nextTestVersion = [currentMajor, currentMinor, currentPatch + 1].join('.');
const previousTestVersion = resolveTestVersionBaseline({
  candidateVersion: currentTestVersion,
  currentFeedVersion: currentTestVersion,
});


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
assertCandidateVersion('0.3.373', '0.3.371', '0.3.369', '0.3.373');
assert.throws(() => assertCandidateVersion('0.3.372', '0.3.371', '0.3.369', '0.3.373'), /match or exceed the Core API v3 development version/);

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
assert.equal(next.minimum_loader_version, '0.3.11');
assert.equal(next.recommended_loader_version, '0.3.13');
assert.equal(next.loader_release.version, '0.3.13');
assert.equal(next.loader_release.source_path, 'loader/TLE-Remote-Loader-Test-0.3.13.js');
assert.match(next.loader_release.sha256, /^[a-f0-9]{64}$/);
assert.equal(next.loader_release.size_bytes,
  Buffer.byteLength(readFileSync(new URL('../loader/TLE-Remote-Loader-Test-0.3.13.js', import.meta.url), 'utf8')));
assert.equal(next.loader_release.installer_path, 'loader/TLE-Remote-Loader-Test-0.3.13.json');
assert.equal(next.stable_baseline_version, '0.3.369');

assert.equal(isArtifactReleaseCheckpoint({ task_id: 'test-release-v0.3.372', phase: 'artifacts-pushed', recorded_at_commit: 'b'.repeat(40) }), true);
assert.equal(isArtifactReleaseCheckpoint({ task_id: 'test-release-v0.3.372', phase: 'manifest-pushed', recorded_at_commit: 'b'.repeat(40) }), false);
assert.equal(isArtifactReleaseCheckpoint({ task_id: 'other-task', phase: 'artifacts-pushed', recorded_at_commit: 'b'.repeat(40) }), false);
assert.equal(parseArtifactCommitMessage('release(test): stage Core v0.3.372 artifacts'), '0.3.372');
assert.equal(parseArtifactCommitMessage('chore(checkpoint): test-release-v0.3.372 · artifacts-pushed'), null);

const previousArtifact = { sha: 'a'.repeat(40), version: '0.3.421' };
const candidateArtifact = { sha: 'b'.repeat(40), version: '0.3.422' };
const sourceCandidateCheckpoint = {
  task_id: 'test-release-v0.3.422',
  phase: 'test-0.3.422-source-candidate-ci-green-awaiting-guarded-release',
  status: 'source-candidate-ci-pass-not-published',
};
assert.equal(findRecoverableArtifactCommit([previousArtifact], sourceCandidateCheckpoint), null,
  'A previous Test release artifact must never be mistaken for the active candidate.');
assert.deepEqual(findRecoverableArtifactCommit([previousArtifact, candidateArtifact], sourceCandidateCheckpoint), candidateArtifact,
  'Only an uncheckpointed artifact commit matching the active candidate version may be recovered.');
assert.equal(findRecoverableArtifactCommit([candidateArtifact], {
  ...sourceCandidateCheckpoint,
  phase: 'artifacts-pushed',
}), null, 'An already-checkpointed artifact release must not be recovered again.');
assert.equal(findRecoverableArtifactCommit([previousArtifact], {
  task_id: 'test-release-v0.3.421',
  phase: 'remote-verified',
  status: 'complete',
}), null, 'A completed historical release must not be reopened during a newer release.');

assert.equal(resolveTestVersionBaseline({
  candidateVersion: currentTestVersion,
  currentFeedVersion: currentTestVersion,
}), previousTestVersion,
'A candidate already pinned in the working manifest must compare against the previous immutable Test release.');
assert.equal(resolveTestVersionBaseline({
  candidateVersion: nextTestVersion,
  currentFeedVersion: currentTestVersion,
  artifactVersions: [previousTestVersion, currentTestVersion],
}), currentTestVersion,
'A new candidate must use the current published Test feed as its baseline.');
assert.throws(() => resolveTestVersionBaseline({
  candidateVersion: currentTestVersion,
  currentFeedVersion: nextTestVersion,
  artifactVersions: [previousTestVersion],
}), /cannot be older than current Test feed/);
assert.throws(() => resolveTestVersionBaseline({
  candidateVersion: currentTestVersion,
  currentFeedVersion: previousTestVersion,
  artifactVersions: [nextTestVersion],
}), /cannot be older than existing immutable Test artifact/);
assert.throws(() => resolveTestVersionBaseline({
  candidateVersion: currentTestVersion,
  currentFeedVersion: currentTestVersion,
  previousFeedVersion: currentTestVersion,
  artifactVersions: [previousTestVersion],
}), /Previous published Test feed .* must be lower than candidate/);

assert.equal(shouldResumeTestRelease({
  action: 'publish', version: currentTestVersion, manifest: { latest_version: currentTestVersion },
  checkpoint: { task_id: 'test-release-v' + currentTestVersion, status: 'in-progress' },
}), true, 'A candidate already pinned in the manifest must resume instead of publishing the same version again.');
assert.equal(shouldResumeTestRelease({
  action: 'publish', version: nextTestVersion, manifest: { latest_version: currentTestVersion },
  checkpoint: {
    task_id: 'test-release-v' + nextTestVersion,
    phase: 'test-' + nextTestVersion + '-source-candidate-ci-green-awaiting-guarded-release',
    status: 'source-candidate-ci-pass-not-published',
  },
}), false, 'A source-only candidate checkpoint must start publication, not enter the artifact-resume path.');
assert.equal(shouldResumeTestRelease({
  action: 'publish', version: nextTestVersion, manifest: { latest_version: currentTestVersion },
  checkpoint: { task_id: 'test-release-v' + nextTestVersion, phase: 'artifacts-pushed', status: 'in-progress' },
}), true, 'An artifact-pushed checkpoint for the same candidate must resume.');
assert.equal(shouldResumeTestRelease({
  action: 'publish', version: nextTestVersion, manifest: { latest_version: currentTestVersion },
  checkpoint: { task_id: 'test-release-v' + currentTestVersion, status: 'in-progress' },
}), false, 'A new candidate version must not resume the previous candidate.');
assert.equal(shouldResumeTestRelease({ action: 'resume', version: nextTestVersion }), true,
  'An explicit resume action must always select the resume path.');
assert.equal(shouldResumeTestRelease({
  action: 'publish', version: currentTestVersion, manifest: { latest_version: previousTestVersion },
  commitMessages: ['release(test): stage Core v' + currentTestVersion + ' artifacts'],
}), true, 'Artifact-stage commits must be detected anywhere in branch history.');
assert.equal(shouldResumeTestRelease({
  action: 'publish', version: nextTestVersion, manifest: { latest_version: currentTestVersion },
  commitMessages: ['release(test): stage Core v' + currentTestVersion + ' artifacts'],
}), false);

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
  loader_release: {
    version: '0.3.8',
    source_path: 'loader/TLE-Remote-Loader-Test-0.3.8.js',
    source_commit: commitChar.repeat(40),
    source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
      commitChar.repeat(40) + '/loader/TLE-Remote-Loader-Test-0.3.8.js',
    sha256: 'c'.repeat(64),
    size_bytes: 123,
  },
});
const sameBase = makeManifest('0.3.371', 'a'.repeat(64), 'a');
const sameRepin = makeManifest('0.3.371', 'a'.repeat(64), 'c');
assert.equal(chooseTestManifest(sameBase, sameRepin), sameRepin);

assert.match(channelVerifier, /const isCoreApiV3 = coreSource\.includes\('apiVersion: 3'\) && coreSource\.includes\('startTLECore'\)/);
assert.match(channelVerifier, /channels\/test-runtime-packages\.json/);
assert.match(channelVerifier, /runtimeFeed\.api_version, 3/);
assert.match(channelVerifier, /compareVersions\(coreRuntimeRecord\.version, release\.version\) >= 0/);
assert.match(channelVerifier, /compareVersions\(catalogEntry\.version, entry\.version\) >= 0/);
assert.match(channelVerifier, /working Runtime catalog may be newer than the pinned Test package/);
assert.match(channelVerifier, /Working Runtime catalog may be newer than the pinned Test release/);
assert.match(channelVerifier, /await checkRemoteSource\(entry\.source_url, entry\.sha256, entry\.size_bytes, entry\.id \+ ' Runtime package'\)/);
assert.match(channelVerifier, /compareVersions\(loaderRelease\.version, manifest\.minimum_loader_version\) >= 0/);
assert.match(channelVerifier, /loaderSource\.includes\("const LOADER_VERSION = '" \+ loaderRelease\.version/);


const rebuildWorkflow = readFileSync(
  new URL('../.github/workflows/tle-rebuild-ci.yml', import.meta.url),
  'utf8',
);
const regressionWorkflow = readFileSync(
  new URL('../.github/workflows/tle-regression.yml', import.meta.url),
  'utf8',
);

// Generate the checked-in Core API v3 artifact and the legacy organizer reference
// separately; never write the v3 artifact to the legacy path.
const hasWorkflowCommand = (source, command) =>
  source.split('\n').some(line => line.trim() === command);
assert.ok(hasWorkflowCommand(rebuildWorkflow, 'node scripts/build-core.mjs'));
assert.ok(hasWorkflowCommand(rebuildWorkflow, 'node scripts/build-core.mjs --output development/organizer/TLE.js'));
assert.ok(hasWorkflowCommand(regressionWorkflow, 'node scripts/build-core.mjs'));
assert.ok(hasWorkflowCommand(regressionWorkflow, 'node scripts/build-core.mjs --output development/organizer/TLE.js'));

// The guarded release workflow owns its own artifact commit, so the generated-bundle
// sync job must not race it with a competing push to the same branch.
assert.match(rebuildWorkflow, /!contains\(github\.event\.head_commit\.message, '\[release-test\]'\)/);
assert.match(rebuildWorkflow, /!contains\(github\.event\.head_commit\.message, '\[release-package:'\)/);
assert.match(rebuildWorkflow, /needs\.detect-impact\.outputs\.core == 'true'/,
  'Core bundle synchronization runs only when the impact classifier detects a Core change.');
assert.match(rebuildWorkflow, /needs\.detect-impact\.outputs\.scopes != ''/,
  'Affected runtime scopes still run when shared or unknown changes are classified as full.');
assert.match(rebuildWorkflow, /needs\.detect-impact\.outputs\.full == 'true'/,
  'Shared or unknown changes still run the full regression suite.');
assert.match(rebuildWorkflow, /github\.event_name != 'pull_request' \|\| startsWith\(github\.base_ref, 'rebuild\/'\)/,
  'PRs targeting the rebuild branch still run their full regression in this workflow.');
assert.match(rebuildWorkflow, /github\.event_name != 'push' \|\| !contains\(github\.event\.head_commit\.message, '\[release-test\]'\)/,
  'The guarded release workflow owns full Test release validation without duplicate rebuild CI.');
assert.match(rebuildWorkflow, /ref: \$\{\{ github\.event_name == 'pull_request' && github\.event\.pull_request\.head\.sha \|\| github\.ref_name \}\}/,
  'PR checks use the exact event head SHA; push checks use the branch head after generated Core bundle synchronization.');

console.log('TLE Test release automation: manifest pinning, exact bytes, installer metadata and version ordering pass.');
