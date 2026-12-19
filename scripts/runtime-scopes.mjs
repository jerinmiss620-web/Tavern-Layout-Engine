import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// All v3 feature packages use their source directory name as their test scope.
// Keep Core services separate: they can require a full run even for a single file.
export function runtimeScopes(catalog) {
  const scopes = Object.create(null);
  const byId = Object.create(null);
  for (const [scope, packageId] of Object.entries({ core: 'core', ui: 'core', host: 'core', loader: 'loader' })) {
    scopes[scope] = { tests: 'tests/runtime/' + scope, packageId };
  }
  for (const item of catalog.packages) {
    if (['core', 'loader'].includes(item.id)) continue;
    const match = /^runtime\/features\/([a-z][a-z0-9-]*)$/.exec(item.root);
    assert.ok(match && item.api_version === 3 && item.globalName, 'Invalid feature: ' + item.id);
    const scope = match[1];
    assert.ok(!scopes[scope] && !byId[item.id], 'Duplicate runtime scope or ID: ' + scope);
    assert.equal(item.entry, item.root + '/entry.js');
    scopes[scope] = { tests: 'tests/runtime/' + scope, packageId: item.id, root: item.root,
      services: item.permissions.filter(value => value.startsWith('service:')).map(value => value.slice(8)) };
    byId[item.id] = scope;
  }
  return { scopes, byId };
}

export const { scopes, byId } = runtimeScopes(
  JSON.parse(readFileSync(new URL('../runtime/packages.json', import.meta.url), 'utf8'))
);
