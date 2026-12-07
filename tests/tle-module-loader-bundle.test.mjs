import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildModuleLoaderBundle } from '../scripts/build-module-loader.mjs';
import { isNonMainBranch } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const core = read('development/organizer/TLE.js');

if (isNonMainBranch()) {
  const runtimeLoader = read('runtime/loader/index.js');
  const loaderEntry = read('runtime/loader/entry.js');
  const coreEntry = read('runtime/core/entry.js');
  const manifest = JSON.parse(read('runtime/packages.json'));
  const loaderPackage = manifest.packages.find(item => item.id === 'loader');

  assert.equal(core.includes('TLE_MODULE_LOADER_START'), false,
    'Core API v3 must not embed the legacy API v2 Module Loader.');
  assert.equal(core.includes('TLEModuleLoaderBundle'), false,
    'Core API v3 must not ship the legacy Module Loader bundle.');
  assert.ok(runtimeLoader.includes('export function createLoaderRuntime'));
  assert.ok(loaderEntry.includes('createLoaderRuntime({'));
  assert.ok(coreEntry.includes('startTLECore({'));
  assert.equal(loaderPackage?.entry, 'runtime/loader/entry.js');
  assert.deepEqual(loaderPackage?.dependencies || [], [],
    'The independent Remote Loader package must not depend on the legacy Module Loader.');
  console.log('Core API v3 uses the independent Remote Loader package; no legacy Module Loader is embedded.');
} else {
  const source = read('development/core/module-loader.js');
  const expected = buildModuleLoaderBundle(source);
  const startMarker = '  /* TLE_MODULE_LOADER_START */';
  const endMarker = '  /* TLE_MODULE_LOADER_END */';
  const start = core.indexOf(startMarker);
  const end = core.indexOf(endMarker, start);

  assert.ok(start >= 0 && end > start, 'Core module-loader marker pair is missing');
  assert.equal(core.slice(start, end + endMarker.length), expected, 'Core must embed the exact current Module Loader source');
  assert.match(core, /const moduleLoader = TLEModuleLoaderBundle\\.createModuleLoader/);
  assert.match(core, /moduleLoader\\.start\\(\\)/);
  assert.match(core, /moduleLoader\\.destroy\\(\\)/);
  assert.match(core, /modules: moduleKernel,\\s+moduleLoader,/);
  assert.match(core, /__TLE_REMOTE_LOADER_DIAGNOSTICS__\\?\\.channel === 'test'/);
  assert.doesNotMatch(core, /hdAvatarEngine = createTLEHDAvatarEngine\\(SCRIPT_WIN, HOST_WIN, HOST_DOC\\)/);
  assert.doesNotMatch(core, /hdAvatarEngine\\?\\.stop\\?\\.\\(\\)/);

  console.log('TLE Module Loader bundle parity and Core lifecycle integration passed.');
}
