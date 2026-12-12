import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = process.cwd();
const manifest = JSON.parse(readFileSync('runtime/packages.json', 'utf8'));
assert.equal(manifest.schema_version, 1, 'Unsupported runtime package manifest');
assert.equal(manifest.core_api_version, 3, 'Runtime package manifest must target Core API v3');
const packageIndex = process.argv.indexOf('--package');
const buildAll = process.argv.includes('--all');
const requestedId = packageIndex >= 0 ? process.argv[packageIndex + 1] : null;
assert.ok(buildAll || requestedId, 'Use --package <id> or --all');
const selected = buildAll ? manifest.packages : manifest.packages.filter(item => item.id === requestedId);
assert.ok(selected.length, 'Unknown runtime package: ' + requestedId);

for (const item of selected) {
  assert.ok(Array.isArray(item.dependencies) && item.dependencies.length === 0,
    'Runtime packages may not depend on other feature packages: ' + item.id);
  const packageRoot = path.resolve(root, item.root);
  const entry = path.resolve(root, item.entry);
  assert.ok(entry.startsWith(packageRoot + path.sep), 'Package entry must stay inside its package root: ' + item.id);
  const define = item.id === 'core' ? {
    __TLE_CORE_VERSION__: JSON.stringify(item.version),
    __TLE_REQUIRED_PACKAGE_IDS__: JSON.stringify(manifest.packages
      .filter(pkg => pkg?.api_version === 3 && typeof pkg.globalName === 'string' && pkg.globalName)
      .sort((a, b) => Number(a.order) - Number(b.order) || a.id.localeCompare(b.id))
      .map(pkg => pkg.id)),
  } : undefined;
  const result = await build({
    absWorkingDir: root, entryPoints: [entry], bundle: true, format: item.format || 'esm',
    platform: 'browser', target: ['es2022'], write: false, metafile: true,
    logLevel: 'silent', treeShaking: true,
    ...(item.globalName ? { globalName: item.globalName } : {}),
    ...(define ? { define } : {}),
  });
  // Core has one explicit shared-source dependency: the maintained HD avatar engine.
  // No other package may import outside its own runtime package boundary.
  const sharedInputAllowlist = item.id === 'core'
    ? new Set([path.resolve(root, 'development/avatar-engine/avatar-engine.js')])
    : new Set();
  for (const [input, metadata] of Object.entries(result.metafile.inputs)) {
    if (input.startsWith('<define:')) continue;
    const absoluteInput = path.resolve(root, input);
    const staysInside = absoluteInput === packageRoot || absoluteInput.startsWith(packageRoot + path.sep);
    assert.ok(staysInside || sharedInputAllowlist.has(absoluteInput),
      'Package ' + item.id + ' imported code outside its own boundary: ' + input);
    for (const imported of metadata.imports || []) {
      if (imported.external) continue;
      const candidates = [
        path.resolve(root, imported.path),
        path.resolve(path.dirname(absoluteInput), imported.path),
      ];
      const staysInside = candidates.some(candidate =>
        candidate === packageRoot || candidate.startsWith(packageRoot + path.sep));
      const isAllowedSharedImport = candidates.some(candidate => sharedInputAllowlist.has(candidate));
      assert.ok(staysInside || isAllowedSharedImport,
        'Package ' + item.id + ' imports outside its own boundary: ' + imported.path);
    }
  }
  for (const [output, metadata] of Object.entries(result.metafile.outputs)) {
    for (const imported of metadata.imports || []) {
      assert.equal(imported.external, false,
        'Runtime package ' + item.id + ' output contains an external runtime import: ' + imported.path);
    }
  }
  const outputBytes = result.outputFiles.reduce((total, file) => total + file.contents.byteLength, 0);
  console.log('PASS runtime package build: ' + item.id + '@' + item.version +
    ' · Core API v' + manifest.core_api_version + ' · ' + outputBytes + ' bytes · isolated');
}
