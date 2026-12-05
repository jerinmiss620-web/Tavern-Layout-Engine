import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  main,
  parseModuleTestArgs,
  resolveAllModuleTestPlan,
  resolveModuleTestPlan,
  validateModuleTestRegistry,
} from '../scripts/test-module.mjs';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tle-module-test-runner-'));
  fs.mkdirSync(path.join(root, 'modules/src'), { recursive: true });
  fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(root, 'modules/src/demo.js'), 'export default () => {};');
  fs.writeFileSync(path.join(root, 'tests/demo.test.mjs'), 'console.log("demo test");');
  fs.writeFileSync(path.join(root, 'tests/contract.test.mjs'), 'console.log("contract test");');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const registry = {
    schema_version: 1,
    modules: [{
      id: 'demo.module',
      source: 'modules/src/demo.js',
      test_files: ['tests/demo.test.mjs'],
      contract_test_files: ['tests/contract.test.mjs'],
    }],
  };
  const manifest = {
    modules: [{ id: 'demo.module', source_path: 'modules/src/demo.js' }],
  };
  fs.mkdirSync(path.join(root, 'development'), { recursive: true });
  fs.writeFileSync(path.join(root, 'development/module-test-registry.json'), JSON.stringify(registry));
  fs.writeFileSync(path.join(root, 'modules/test.json'), JSON.stringify(manifest));
  return { root, registry, manifest };
}

test('resolves only the selected module tests and its declared contract tests', t => {
  const options = fixture(t);
  const plan = resolveModuleTestPlan('demo.module', options);
  assert.deepEqual(plan.files.map(file => [file.kind, file.path]), [
    ['module', 'tests/demo.test.mjs'],
    ['contract', 'tests/contract.test.mjs'],
  ]);
  assert.equal(plan.module.id, 'demo.module');
});

test('rejects an unknown or unregistered module instead of silently skipping it', t => {
  const options = fixture(t);
  assert.throws(() => resolveModuleTestPlan('missing.module', options), /Unknown or unregistered module/);
});

test('rejects a source path that disagrees with the Test manifest', t => {
  const options = fixture(t);
  options.registry.modules[0].source = 'modules/src/other.js';
  assert.throws(() => validateModuleTestRegistry(options), /does not match its Test manifest source_path/);
});

test('rejects duplicate module ids', t => {
  const options = fixture(t);
  options.registry.modules.push({ ...options.registry.modules[0] });
  assert.throws(() => validateModuleTestRegistry(options), /duplicate module id/);
});

test('rejects duplicate tests within one module mapping', t => {
  const options = fixture(t);
  options.registry.modules[0].contract_test_files = ['tests/demo.test.mjs'];
  assert.throws(() => validateModuleTestRegistry(options), /same file as both a module test and a contract test/);
});

test('rejects path traversal and non-test files', t => {
  const options = fixture(t);
  options.registry.modules[0].test_files = ['../outside.test.mjs'];
  assert.throws(() => validateModuleTestRegistry(options), /normalized repository-relative path/);

  options.registry.modules[0].test_files = ['modules/src/demo.js'];
  assert.throws(() => validateModuleTestRegistry(options), /must point to a .test.mjs or .test.js file/);
});

test('rejects missing test files and modules absent from the Test manifest', t => {
  const options = fixture(t);
  options.registry.modules[0].test_files = ['tests/missing.test.mjs'];
  assert.throws(() => validateModuleTestRegistry(options), /does not exist/);

  options.registry.modules[0].test_files = ['tests/demo.test.mjs'];
  options.manifest.modules = [];
  assert.throws(() => validateModuleTestRegistry(options), /not present in modules\/test.json/);
});

test('parses only one explicit module id or a supported utility flag', () => {
  assert.deepEqual(parseModuleTestArgs(['organizer.resources']), { action: 'run', moduleId: 'organizer.resources' });
  assert.deepEqual(parseModuleTestArgs(['--list']), { action: 'list' });
  assert.deepEqual(parseModuleTestArgs(['--all']), { action: 'all' });
  assert.deepEqual(parseModuleTestArgs(['--help']), { action: 'help' });
  assert.deepEqual(parseModuleTestArgs([]), { action: 'help' });
  assert.throws(() => parseModuleTestArgs(['organizer.resources', '--all']), /exactly one module id/);
  assert.throws(() => parseModuleTestArgs(['--unknown']), /exactly one module id/);
});

test('executes only the selected module and contract test files in declared order', t => {
  const options = fixture(t);
  fs.writeFileSync(path.join(options.root, 'tests/demo.test.mjs'),
    "import fs from 'node:fs'; fs.appendFileSync('executed.log', 'module\\n');");
  fs.writeFileSync(path.join(options.root, 'tests/contract.test.mjs'),
    "import fs from 'node:fs'; fs.appendFileSync('executed.log', 'contract\\n');");
  fs.writeFileSync(path.join(options.root, 'tests/unrelated.test.mjs'),
    "throw new Error('unrelated test must not run');");

  assert.equal(main(['demo.module'], options.root), 0);
  assert.equal(fs.readFileSync(path.join(options.root, 'executed.log'), 'utf8'), 'module\ncontract\n');
});

test('stops on the first failed focused test and does not execute later tests', t => {
  const options = fixture(t);
  fs.writeFileSync(path.join(options.root, 'tests/demo.test.mjs'), 'process.exitCode = 7;');
  fs.writeFileSync(path.join(options.root, 'tests/contract.test.mjs'),
    "import fs from 'node:fs'; fs.writeFileSync('should-not-run.txt', 'bad');");

  assert.equal(main(['demo.module'], options.root), 7);
  assert.equal(fs.existsSync(path.join(options.root, 'should-not-run.txt')), false);
});

test('requires every Test manifest module to have an explicit focused suite', t => {
  const options = fixture(t);
  options.manifest.modules.push({ id: 'unmapped.module', source_path: 'modules/src/demo.js' });
  assert.throws(() => validateModuleTestRegistry(options), /without focused test mappings: unmapped.module/);
});

test('builds a deduplicated all-module plan and preserves shared contract ownership', t => {
  const options = fixture(t);
  fs.mkdirSync(path.join(options.root, 'modules/src'), { recursive: true });
  fs.writeFileSync(path.join(options.root, 'modules/src/second.js'), 'export default () => {};');
  fs.writeFileSync(path.join(options.root, 'tests/second.test.mjs'), 'console.log("second");');
  options.registry.modules.push({
    id: 'second.module',
    source: 'modules/src/second.js',
    test_files: ['tests/second.test.mjs'],
    contract_test_files: ['tests/contract.test.mjs'],
  });
  options.manifest.modules.push({ id: 'second.module', source_path: 'modules/src/second.js' });
  const plan = resolveAllModuleTestPlan(options);
  assert.deepEqual(plan.modules.map(module => module.id), ['demo.module', 'second.module']);
  assert.equal(plan.files.length, 3, 'The shared contract test must be included only once.');
  const shared = plan.files.find(file => file.path === 'tests/contract.test.mjs');
  assert.equal(shared.kind, 'contract');
  assert.deepEqual(shared.owners, ['demo.module', 'second.module']);
});
