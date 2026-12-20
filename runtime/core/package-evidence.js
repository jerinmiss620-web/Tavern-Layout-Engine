// Keep only validated metadata. Never retain executable source, host errors,
// request URLs or module objects. The full snapshot is built on manual request.
const idPattern = /^[a-z][a-z0-9.-]{0,95}$/;
const versionPattern = /^\d+\.\d+\.\d+(?:[-+][a-z0-9.-]+)?$/i;
const shaPattern = /^[a-f0-9]{64}$/;
const valid = (value, pattern) => typeof value === 'string' && pattern.test(value) ? value : null;

const routeName = value => ['raw', 'jsdelivr', 'fastly', 'cache', 'rollback', 'direct', 'unavailable'].includes(value) ? value : null;

function identity(record) {
  return {
    id: valid(record.id, idPattern),
    version: valid(record.version, versionPattern),
    sourceCommit: valid(record.source_commit, /^[a-f0-9]{40}$/),
    expectedSha256: valid(record.sha256, shaPattern),
  };
}

export function bundleEvidence(manifest, modules) {
  // The Loader already checked every source against the signed bundle. Report
  // that verification separately from the actual registration/activation state.
  const status = new Map(modules.map(item => [item.id, item]));
  return {
    channel: 'stable', delivery: 'signed-bundle',
    manifestVersion: manifest.version, revision: manifest.revision,
    packages: manifest.packages.map(record => {
      const current = status.get(record.id);
      return { ...identity(record), verifiedSha256: record.sha256,
        status: current?.version === record.version ? current.status : 'not-registered' };
    }),
  };
}

export function createPackageEvidence(channel) {
  const installed = new Map();
  const attempts = new Map();
  let latest = null;
  function remember(map, entry) {
    if (!entry.id) return;
    map.delete(entry.id);
    if (map.size >= 64) map.delete(map.keys().next().value);
    map.set(entry.id, entry);
  }
  function attempt(record, stage, route, digest = null) {
    remember(attempts, { ...identity(record), stage, route: routeName(route), actualSha256: valid(digest, shaPattern) });
  }
  function applied(record, route) {
    remember(installed, { ...identity(record), route: routeName(route), verifiedSha256: valid(record.sha256, shaPattern) });
    attempts.delete(record.id);
  }
  function manifest(record, route) {
    latest = { checkedAt: new Date().toISOString(), route: routeName(route), manifestVersion: record?.version ?? null,
      revision: record?.revision ?? null };
  }
  function snapshot(modules) {
    const packages = [];
    for (const item of modules) {
      const pin = installed.get(item.id);
      if (pin && pin.version === item.version) packages.push({ ...pin, status: item.status });
    }
    return { channel, delivery: 'runtime-feed', ...latest, packages,
      attempts: Array.from(attempts.values(), item => ({ ...item })) };
  }
  return { attempt, applied, manifest, snapshot, settled: id => attempts.delete(id), clear() { installed.clear(); attempts.clear(); latest = null; } };
}
