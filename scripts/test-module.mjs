import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGISTRY_PATH = 'development/module-test-registry.json';
const MANIFEST_PATH = 'modules/test.json';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function resolveRepositoryFile(root, relativePath, label) {
  if (typeof relativePath !== 'string' || !relativePath.trim()) {
    throw new Error(`${label} must be a non-empty repository-relative path.`);
  }
  if (relativePath.includes('\\') || path.posix.isAbsolute(relativePath)
    || relativePath.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`${label} must be a normalized repository-relative path: ${relativePath}`);
  }

  const absolutePath = path.resolve(root, ...relativePath.split('/'));
  const rootPrefix = root.endsWith(path.sep) ? root : root + path.sep;
  if (!absolutePath.startsWith(rootPrefix)) {
    throw new Error(`${label} escapes the repository root: ${relativePath}`);
  }
  if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile()) {
    throw new Error(`${label} does not exist: ${relativePath}`);
  }
  return absolutePath;
}

function validateTestFileList(value, label, root, { required = false } = {}) {
  if (value === undefined && !required) return [];
  if (!Array.isArray(value) || (required && value.length === 0)) {
    throw new Error(`${label} must be ${required ? 'a non-empty' : 'an'} array of test paths.`);
  }

  const seen = new Set();
  return value.map((relativePath, index) => {
    const name = `${label}[${index}]`;
    const absolutePath = resolveRepositoryFile(root, relativePath, name);
    if (!/\.test\.(?:mjs|js)$/.test(relativePath)) {
      throw new Error(`${name} must point to a .test.mjs or .test.js file: ${relativePath}`);
    }
    if (seen.has(relativePath)) {
      throw new Error(`${label} contains a duplicate test path: ${relativePath}`);
    }
    seen.add(relativePath);
    return { path: relativePath, absolutePath };
  });
}

/**
 * Validate the machine-readable module/test map against the actual Test
 * manifest and repository files. Unknown or incomplete mappings fail closed.
 */
export function validateModuleTestRegistry({ registry, manifest, root = ROOT }) {
  if (!isRecord(registry) || registry.schema_version !== 1 || !Array.isArray(registry.modules)) {
    throw new Error('Module test registry must use schema_version 1 and contain a modules array.');
  }
  if (!isRecord(manifest) || !Array.isArray(manifest.modules)) {
    throw new Error('Test module manifest is invalid: expected a modules array.');
  }

  const manifestById = new Map();
  for (const entry of manifest.modules) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id) {
      throw new Error('Test module manifest contains an entry without a valid id.');
    }
    if (manifestById.has(entry.id)) {
      throw new Error(`Test module manifest contains duplicate module id: ${entry.id}`);
    }
    manifestById.set(entry.id, entry);
  }

  const seenIds = new Set();
  const normalized = [];
  for (const entry of registry.modules) {
    if (!isRecord(entry) || typeof entry.id !== 'string'
      || !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(entry.id)) {
      throw new Error('Every module test entry must have a valid lowercase module id.');
    }
    if (seenIds.has(entry.id)) {
      throw new Error(`Module test registry contains duplicate module id: ${entry.id}`);
    }
    seenIds.add(entry.id);

    const manifestEntry = manifestById.get(entry.id);
    if (!manifestEntry) {
      throw new Error(`Module ${entry.id} is not present in modules/test.json.`);
    }
    if (typeof entry.source !== 'string' || entry.source !== manifestEntry.source_path) {
      throw new Error(`Module ${entry.id} source does not match its Test manifest source_path.`);
    }
    resolveRepositoryFile(root, entry.source, `Module ${entry.id} source`);

    const testFiles = validateTestFileList(entry.test_files, `Module ${entry.id} test_files`, root, { required: true });
    const contractTestFiles = validateTestFileList(entry.contract_test_files, `Module ${entry.id} contract_test_files`, root);
    const allPaths = new Set(testFiles.map(item => item.path));
    for (const item of contractTestFiles) {
      if (allPaths.has(item.path)) {
        throw new Error(`Module ${entry.id} lists the same file as both a module test and a contract test: ${item.path}`);
      }
      allPaths.add(item.path);
    }

    if (entry.notes !== undefined && typeof entry.notes !== 'string') {
      throw new Error(`Module ${entry.id} notes must be a string when provided.`);
    }

    normalized.push({
      id: entry.id,
      source: entry.source,
      notes: entry.notes || '',
      testFiles,
      contractTestFiles,
    });
  }

  if (normalized.length === 0) {
    throw new Error('Module test registry contains no modules.');
  }
  const missingMappings = [...manifestById.keys()].filter(id => !seenIds.has(id));
  if (missingMappings.length) {
    throw new Error('Test manifest modules without focused test mappings: ' + missingMappings.join(', '));
  }
  return normalized;
}

/** Resolve the exact focused tests for one registered module. */
export function resolveModuleTestPlan(moduleId, options) {
  if (typeof moduleId !== 'string' || !moduleId.trim()) {
    throw new Error('A module id is required. Use --list to see registered modules.');
  }
  const modules = validateModuleTestRegistry(options);
  const module = modules.find(entry => entry.id === moduleId);
  if (!module) {
    throw new Error(`Unknown or unregistered module "${moduleId}". Registered modules: ${modules.map(item => item.id).join(', ')}`);
  }
  return {
    module,
    files: [
      ...module.testFiles.map(item => ({ ...item, kind: 'module' })),
      ...module.contractTestFiles.map(item => ({ ...item, kind: 'contract' })),
    ],
  };
}

export function resolveAllModuleTestPlan(options) {
  const modules = validateModuleTestRegistry(options);
  const byPath = new Map();
  const add = (file, kind, moduleId) => {
    let entry = byPath.get(file.path);
    if (!entry) {
      entry = { ...file, kind, owners: [] };
      byPath.set(file.path, entry);
    } else if (entry.kind !== kind) {
      entry.kind = 'module+contract';
    }
    if (!entry.owners.includes(moduleId)) entry.owners.push(moduleId);
  };
  for (const module of modules) {
    for (const file of module.testFiles) add(file, 'module', module.id);
    for (const file of module.contractTestFiles) add(file, 'contract', module.id);
  }
  return {
    module: {
      id: 'all registered modules',
      source: MANIFEST_PATH,
      notes: 'Run every registered module and contract test once; shared contracts are deduplicated.',
    },
    modules,
    files: [...byPath.values()],
  };
}

export function parseModuleTestArgs(argv) {
  if (argv.length === 0 || (argv.length === 1 && argv[0] === '--help')) return { action: 'help' };
  if (argv.length === 1 && argv[0] === '--list') return { action: 'list' };
  if (argv.length === 1 && argv[0] === '--all') return { action: 'all' };
  if (argv.length !== 1 || argv[0].startsWith('-')) {
    throw new Error('Expected exactly one module id, --all, --list, or --help.');
  }
  return { action: 'run', moduleId: argv[0] };
}

function readJson(root, relativePath) {
  const absolutePath = resolveRepositoryFile(root, relativePath, 'Configuration file');
  try {
    return JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
  } catch (error) {
    throw new Error(`Could not parse ${relativePath}: ${error.message}`);
  }
}

function printHelp() {
  console.log([
    'TLE focused module test runner',
    '',
    'Usage:',
    '  npm run test:module -- <module-id>',
    '  npm run test:module -- --list',
    '  npm run test:module -- --all',
    '  npm run test:module -- --help',
    '',
    'The runner executes only the selected module tests and its explicitly',
    'declared contract tests. It does not build Core or run the full test suite.',
  ].join('\n'));
}

export function main(argv = process.argv.slice(2), root = ROOT) {
  const args = parseModuleTestArgs(argv);
  if (args.action === 'help') {
    printHelp();
    return 0;
  }

  const registry = readJson(root, REGISTRY_PATH);
  const manifest = readJson(root, MANIFEST_PATH);
  const modules = validateModuleTestRegistry({ registry, manifest, root });

  if (args.action === 'list') {
    console.log('Registered focused module tests:');
    for (const item of modules) {
      console.log(`- ${item.id} · ${item.source} · ${item.testFiles.length} module test(s) + ${item.contractTestFiles.length} contract test(s)`);
    }
    return 0;
  }

  const plan = args.action === 'all'
    ? resolveAllModuleTestPlan({ registry, manifest, root })
    : resolveModuleTestPlan(args.moduleId, { registry, manifest, root });
  console.log(`TLE focused module tests · ${plan.module.id}`);
  console.log(`Source: ${plan.module.source}`);
  if (plan.module.notes) console.log(`Scope: ${plan.module.notes}`);
  const moduleCount = plan.module.testFiles?.length
    ?? plan.files.filter(file => file.kind === 'module' || file.kind === 'module+contract').length;
  const contractCount = plan.module.contractTestFiles?.length
    ?? plan.files.filter(file => file.kind === 'contract' || file.kind === 'module+contract').length;
  console.log(`Planned tests: ${plan.files.length} (${moduleCount} module, ${contractCount} contract)`);

  const startedAt = Date.now();
  for (let index = 0; index < plan.files.length; index++) {
    const file = plan.files[index];
    const owners = file.owners?.length ? ' · ' + file.owners.join(', ') : '';
    console.log(`\n[${index + 1}/${plan.files.length}] ${file.kind}: ${file.path}${owners}`);
    const result = spawnSync(process.execPath, [file.absolutePath], {
      cwd: root,
      env: process.env,
      stdio: 'inherit',
    });
    if (result.error) {
      console.error(`Could not start ${file.path}: ${result.error.message}`);
      return 1;
    }
    if (result.status !== 0) {
      const code = Number.isInteger(result.status) ? result.status : 1;
      console.error(`FAILED: ${file.path} (exit ${code})`);
      return code;
    }
    console.log(`PASS: ${file.path}`);
  }

  console.log(`\nPASS: ${plan.files.length} focused tests for ${plan.module.id} in ${((Date.now() - startedAt) / 1000).toFixed(2)}s. Full Core/release validation was not run.`);
  return 0;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`TLE module test runner: ${error.message}`);
    process.exitCode = 1;
  }
}
