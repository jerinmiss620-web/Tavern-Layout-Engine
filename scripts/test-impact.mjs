import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { validateModuleTestRegistry } from './test-module.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGISTRY_PATH = 'development/module-test-registry.json';
const MANIFEST_PATH = 'modules/test.json';

function mappedPath(value) {
  return typeof value === 'string' ? value : value?.path;
}

function isSafeChangedPath(value) {
  if (typeof value !== 'string' || !value || value.trim() !== value
    || value.startsWith('/') || value.includes('\\')) return false;
  return !value.split('/').some(part => !part || part === '.' || part === '..');
}

function isDocumentationPath(value) {
  return value.startsWith('docs/')
    || /^(?:README|CONTRIBUTING|CHANGELOG)\.md$/i.test(value)
    || /^development\/WORK-STATE\.(?:md|json)$/i.test(value);
}

/**
 * Classify a PR's changed paths using the validated module test registry.
 * Any unregistered code/test path widens to full validation.
 */
export function classifyChangedPaths(changedPaths, modules) {
  if (!Array.isArray(changedPaths) || changedPaths.length === 0) {
    return { scope: 'full', modules: [], reasons: ['No changed paths were available; fail closed to full validation.'] };
  }
  if (!Array.isArray(modules) || modules.length === 0) {
    return { scope: 'full', modules: [], reasons: ['The module test registry is unavailable or empty.'] };
  }

  const ownersByPath = new Map();
  const register = (relativePath, moduleId) => {
    const value = mappedPath(relativePath);
    if (!value) return;
    if (!ownersByPath.has(value)) ownersByPath.set(value, new Set());
    ownersByPath.get(value).add(moduleId);
  };

  for (const module of modules) {
    if (!module || typeof module.id !== 'string') {
      return { scope: 'full', modules: [], reasons: ['The module test registry contains an invalid entry.'] };
    }
    register(module.source, module.id);
    for (const file of module.testFiles || []) register(file, module.id);
    for (const file of module.contractTestFiles || []) register(file, module.id);
  }

  const changed = [...new Set(changedPaths)];
  const affectedModules = new Set();
  const documentation = [];
  const unknown = [];
  let testManifestChanged = false;

  for (const relativePath of changed) {
    if (!isSafeChangedPath(relativePath)) {
      unknown.push(String(relativePath));
      continue;
    }
    if (relativePath === 'modules/test.json') {
      testManifestChanged = true;
      continue;
    }
    if (isDocumentationPath(relativePath)) {
      documentation.push(relativePath);
      continue;
    }
    const owners = ownersByPath.get(relativePath);
    if (owners) {
      for (const moduleId of owners) affectedModules.add(moduleId);
      continue;
    }
    unknown.push(relativePath);
  }

  if (unknown.length) {
    return {
      scope: 'full',
      modules: [],
      reasons: unknown.map(value => `Unmapped or non-module path requires full validation: ${value}`),
    };
  }
  if (testManifestChanged) {
    return {
      scope: 'manifest',
      modules: modules.map(item => item.id).sort(),
      reasons: ['The Test module manifest changed; run all registered module suites and verify immutable pins without rebuilding Core.'],
    };
  }
  if (affectedModules.size) {
    return {
      scope: 'module',
      modules: [...affectedModules].sort(),
      reasons: ['All code and test paths map to registered modules.'],
    };
  }
  if (documentation.length === changed.length) {
    return {
      scope: 'docs',
      modules: [],
      reasons: ['All changed paths are documentation/checkpoint files.'],
    };
  }
  return {
    scope: 'full',
    modules: [],
    reasons: ['The change set could not be safely classified.'],
  };
}

function readJson(relativePath) {
  const absolutePath = path.resolve(ROOT, relativePath);
  return JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
}

function getChangedPaths(baseSha, headSha) {
  const shaPattern = /^[a-f0-9]{40}$/i;
  if (!shaPattern.test(baseSha || '') || !shaPattern.test(headSha || '')) {
    throw new Error('Pull request base/head SHA is missing or invalid.');
  }
  execFileSync('git', ['fetch', '--no-tags', '--depth=1', 'origin', baseSha], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  const output = execFileSync('git', [
    'diff', '--name-only', '--no-renames', baseSha, headSha,
  ], { cwd: ROOT, encoding: 'utf8' });
  return output.split(/\r?\n/).filter(Boolean);
}

function writeGitHubOutput(result) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;
  fs.appendFileSync(outputPath, `scope=${result.scope}\nmodules=${result.modules.join(',')}\n`);
}

export function main() {
  let result;
  let changedPaths = [];
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') {
    result = { scope: 'full', modules: [], reasons: ['Non-PR events always run full validation.'] };
  } else {
    try {
      changedPaths = getChangedPaths(process.env.TLE_BASE_SHA, process.env.TLE_HEAD_SHA);
      const registry = readJson(REGISTRY_PATH);
      const manifest = readJson(MANIFEST_PATH);
      const modules = validateModuleTestRegistry({ registry, manifest, root: ROOT });
      result = classifyChangedPaths(changedPaths, modules);
    } catch (error) {
      result = {
        scope: 'full',
        modules: [],
        reasons: [`Unable to prove a safe selective scope; running full validation: ${error.message}`],
      };
    }
  }

  console.log(`TLE validation scope: ${result.scope}`);
  if (result.modules.length) console.log(`Affected modules: ${result.modules.join(', ')}`);
  for (const reason of result.reasons) console.log(`- ${reason}`);
  if (changedPaths.length) console.log(`Changed paths: ${changedPaths.join(', ')}`);
  writeGitHubOutput(result);
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
