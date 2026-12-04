import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  compareModuleVersions,
  createUpdatedModuleEntry,
  updateTestModuleManifest,
} from '../scripts/release-module.mjs';

const sourceCommit = 'a'.repeat(40);
const currentEntry = {
  id: 'organizer.resources',
  name: 'Organizer Resources',
  version: '1.3.1',
  api_version: 2,
  settings_schema_version: 1,
  source_commit: 'b'.repeat(40),
  source_path: 'modules/src/organizer-resources.js',
  source_url: 'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + 'b'.repeat(40) + '/modules/src/organizer-resources.js',
  sha256: 'c'.repeat(64),
  size_bytes: 10,
  parent_id: null,
  dependencies: [],
  permissions: ['host:window', 'host:document'],
  enabled_by_default: true,
};

test('compares module versions numerically, not lexicographically', () => {
  assert.equal(compareModuleVersions('1.10.0', '1.9.9'), 1);
  assert.equal(compareModuleVersions('2.0.0', '1.99.99'), 1);
  assert.equal(compareModuleVersions('1.3.1', '1.3.2'), -1);
  assert.equal(compareModuleVersions('1.3.2', '1.3.2'), 0);
  assert.throws(() => compareModuleVersions('1.3', '1.3.2'), /Invalid current module version/);
});

test('creates a new immutable entry using exact UTF-8 bytes and a higher version', () => {
  const source = 'export default function module() { return "草莓"; }\n';
  const entry = createUpdatedModuleEntry(currentEntry, {
    version: '1.3.2',
    sourceCommit,
    source,
  });
  const bytes = Buffer.from(source, 'utf8');
  assert.equal(entry.version, '1.3.2');
  assert.equal(entry.source_commit, sourceCommit);
  assert.equal(entry.source_url,
    'https://raw.githubusercontent.com/jerinmiss620-web/Tavern-Layout-Engine/' + sourceCommit + '/' + currentEntry.source_path);
  assert.equal(entry.sha256, createHash('sha256').update(bytes).digest('hex'));
  assert.equal(entry.size_bytes, bytes.byteLength);
  assert.equal(entry.api_version, currentEntry.api_version);
  assert.deepEqual(entry.permissions, currentEntry.permissions);
});

test('rejects non-increasing versions, invalid commits and unchanged source bytes', () => {
  const source = 'new module source';
  assert.throws(() => createUpdatedModuleEntry(currentEntry, {
    version: '1.3.1', sourceCommit, source,
  }), /must be higher/);
  assert.throws(() => createUpdatedModuleEntry(currentEntry, {
    version: '1.3.2', sourceCommit: 'bad', source,
  }), /full immutable SHA/);
  const sameSource = 'x'.repeat(10);
  const sameEntry = { ...currentEntry, sha256: createHash('sha256').update(sameSource).digest('hex') };
  assert.throws(() => createUpdatedModuleEntry(sameEntry, {
    version: '1.3.2', sourceCommit, source: sameSource,
  }), /source bytes are unchanged/);
});

test('updates exactly one Test module entry and preserves all other entries and manifest metadata', () => {
  const other = { id: 'session.floor', version: '1.0.11', source_commit: 'd'.repeat(40) };
  const manifest = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'test',
    core_api_version: 2,
    notes: 'keep unchanged',
    modules: [currentEntry, other],
  };
  const updatedEntry = createUpdatedModuleEntry(currentEntry, {
    version: '1.3.2',
    sourceCommit,
    source: 'updated bytes',
  });
  const next = updateTestModuleManifest(manifest, currentEntry.id, updatedEntry);
  assert.deepEqual(next.modules[0], updatedEntry);
  assert.deepEqual(next.modules[1], other);
  assert.deepEqual({ ...next, modules: undefined }, { ...manifest, modules: undefined });
  assert.equal(manifest.modules[0].version, '1.3.1', 'Input manifest must not be mutated.');
});

test('rejects missing or duplicate target entries and refuses a non-Test manifest', () => {
  const manifest = {
    schema_version: 1,
    project: 'Tavern Layout Engine',
    channel: 'test',
    core_api_version: 2,
    modules: [currentEntry],
  };
  assert.throws(() => updateTestModuleManifest(manifest, 'missing.module', currentEntry), /exactly one/);
  assert.throws(() => updateTestModuleManifest({ ...manifest, modules: [currentEntry, currentEntry] },
    currentEntry.id, currentEntry), /exactly one/);
  assert.throws(() => updateTestModuleManifest({ ...manifest, channel: 'stable' },
    currentEntry.id, currentEntry), /Test module manifest/);
});
