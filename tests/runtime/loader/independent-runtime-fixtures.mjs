// Independent releases can advance the feed ahead of the checkout's Core.
export function newerBaseline(core, feed, step = 1) {
  const [major, minor, patch] = [core.latest_version, feed.version]
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop().split('.');
  const version = [major, minor, Number(patch) + step].join('.');
  const remoteCore = structuredClone(core);
  remoteCore.latest_version = version;
  const release = remoteCore.release;
  release.version = version;
  release.source_path = 'test-releases/v' + version + '/TLE.js';
  release.changelog_path = 'test-releases/v' + version + '/CHANGELOG.md';
  release.source_commit = 'a'.repeat(40);
  release.source_url = 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' +
    release.source_commit + '/' + release.source_path;
  release.sha256 = 'b'.repeat(64);
  const remoteFeed = structuredClone(feed);
  remoteFeed.version = version;
  remoteFeed.revision = (remoteFeed.revision ?? 0) + 1;
  return { remoteCore, remoteFeed };
}
