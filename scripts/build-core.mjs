import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const ROOT = process.cwd();
const ENTRY_PATH = 'runtime/core/entry.js';
const OUTPUT_PATH = 'development/core/TLE-v3.js';
const VERSION_RE = /^\d+\.\d+\.\d+$/;
const read = relative => readFileSync(path.join(ROOT, relative), 'utf8');
export async function buildCoreV3(options = {}) {
  const runtimeManifest = options.runtimeManifest || JSON.parse(read('runtime/packages.json'));
  assert.equal(runtimeManifest.schema_version, 1);
  assert.equal(runtimeManifest.core_api_version, 3);
  const coreRecord = runtimeManifest.packages.find(item => item.id === 'core');
  assert.ok(coreRecord);
  assert.equal(coreRecord.entry, ENTRY_PATH);
  assert.deepEqual(coreRecord.dependencies || [], []);
  const version = String(options.version || coreRecord.version || '');
  assert.match(version, VERSION_RE);
  const requiredPackages = runtimeManifest.packages
    .filter(item => item?.api_version === 3 && typeof item.globalName === 'string' && item.globalName)
    .sort((a, b) => Number(a.order) - Number(b.order) || a.id.localeCompare(b.id));
  assert.ok(requiredPackages.length > 0);
  const ids = requiredPackages.map(item => String(item.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const item of requiredPackages) assert.deepEqual(item.dependencies || [], [], 'Feature package dependency: ' + item.id);
  const result = await build({
    absWorkingDir: ROOT, entryPoints: [path.join(ROOT, ENTRY_PATH)],
    bundle: true, format: 'iife', platform: 'browser', target: ['es2022'],
    write: false, metafile: true, logLevel: 'silent', legalComments: 'none', treeShaking: true,
    define: {
      __TLE_CORE_VERSION__: JSON.stringify(version),
      __TLE_REQUIRED_PACKAGE_IDS__: JSON.stringify(ids),
    },
  });
  assert.equal(result.outputFiles.length, 1);
  for (const [input, metadata] of Object.entries(result.metafile.inputs)) {
    if (input.startsWith('<define:')) continue;
    const absolute = path.resolve(ROOT, input);
    const coreRoot = path.resolve(ROOT, 'runtime/core');
    const sharedCoreSources = new Set([
      path.resolve(ROOT, 'development/avatar-engine/avatar-engine.js'),
    ]);
    assert.ok(absolute === coreRoot || absolute.startsWith(coreRoot + path.sep) || sharedCoreSources.has(absolute),
      'Core imported code outside runtime/core or its explicit shared avatar source: ' + input);
  }
  for (const [output, metadata] of Object.entries(result.metafile.outputs)) {
    for (const imported of metadata.imports || []) {
      assert.equal(imported.external, false, 'Core output contains an external runtime import: ' + imported.path);
    }
  }
  const source = result.outputFiles[0].text;
  assert.ok(Buffer.byteLength(source, 'utf8') > 0 && Buffer.byteLength(source, 'utf8') <= 8 * 1024 * 1024);
  assert.match(source, /__TAVERN_LAYOUT_ENGINE_V02__/);
  assert.match(source, /channels\/test-runtime-packages\.json/);
  assert.doesNotMatch(source, /TLEModuleKernelBundle|TLEModuleLoaderBundle|createModuleKernel|moduleLoader\.start\s*\(/);
  assert.ok(ids.every(id => source.includes(JSON.stringify(id))));
  new vm.Script(source, { filename: 'TLE-Core-API-v3-' + version + '.js' });
  const outputPath = String(options.outputPath || OUTPUT_PATH);
  if (options.write === true) {
    const absoluteOutput = path.resolve(ROOT, outputPath);
    mkdirSync(path.dirname(absoluteOutput), { recursive: true });
    writeFileSync(absoluteOutput, source);
  }
  return Object.freeze({
    version, source, outputPath, requiredPackageIds: Object.freeze(ids),
    inputFiles: Object.freeze(Object.keys(result.metafile.inputs).filter(input => !input.startsWith('<define:'))),
    sizeBytes: Buffer.byteLength(source, 'utf8'),
  });
}
async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check');
  const versionIndex = args.indexOf('--version');
  const outputIndex = args.indexOf('--output');
  assert.ok(!(checkOnly && outputIndex >= 0));
  const version = versionIndex >= 0 ? args[versionIndex + 1] : undefined;
  if (versionIndex >= 0) assert.match(version || '', VERSION_RE);
  const outputPath = outputIndex >= 0 ? args[outputIndex + 1] : OUTPUT_PATH;
  if (outputIndex >= 0) assert.ok(outputPath);
  const result = await buildCoreV3({ version, outputPath, write: !checkOnly });
  console.log((checkOnly ? 'PASS Core API v3 build check' : 'PASS Core API v3 build') +
    ': v' + result.version + ' · ' + result.sizeBytes + ' bytes · ' +
    result.requiredPackageIds.length + ' independent packages · no API v2 runtime.');
  if (!checkOnly) console.log('Generated ' + result.outputPath + '.');
}
const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath && fileURLToPath(import.meta.url) === invokedPath) await main();
