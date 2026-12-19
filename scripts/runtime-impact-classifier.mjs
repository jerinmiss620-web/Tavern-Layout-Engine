import { byId as PACKAGE_SCOPE, scopes as registry } from './runtime-scopes.mjs';

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}
const equal = (left, right) => JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));

export function classifyPackageCatalogChange(previous, current) {
  if (!previous || !current || !Array.isArray(previous.packages) || !Array.isArray(current.packages)) {
    return { full: true, core: false, scopes: [] };
  }
  const previousTop = { ...previous }; delete previousTop.packages;
  const currentTop = { ...current }; delete currentTop.packages;
  const previousCore = previous.packages.find(item => item.id === 'core');
  const currentCore = current.packages.find(item => item.id === 'core');
  const coreChanged = previous.version !== current.version || !equal(previousCore, currentCore);
  if (!equal(previousTop, currentTop) || previous.packages.length !== current.packages.length) {
    return { full: true, core: coreChanged, scopes: [] };
  }
  const scopes = new Set();
  let core = false;
  for (let index = 0; index < previous.packages.length; index++) {
    const before = previous.packages[index], after = current.packages[index];
    if (before?.id !== after?.id) return { full: true, core, scopes: [] };
    if (equal(before, after)) continue;
    const beforeContract = { ...before }; delete beforeContract.version;
    const afterContract = { ...after }; delete afterContract.version;
    if (!equal(beforeContract, afterContract)) return { full: true, core: core || after.id === 'core', scopes: [] };
    if (before.version === after.version) continue;
    if (after.id === 'core') {
      core = true;
      return { full: true, core, scopes: [] };
    }
    const scope = PACKAGE_SCOPE[after.id];
    if (!scope) return { full: true, core, scopes: [] };
    scopes.add(scope);
  }
  return { full: false, core, scopes: [...scopes].sort() };
}

function moduleScopeForPath(file) {
  if (file.startsWith('tests/runtime/loader/')) return 'loader';
  for (const [scope, item] of Object.entries(registry)) {
    if (item.root && (file.startsWith(item.root + '/') || file.startsWith(item.tests + '/'))) return scope;
  }
  return null;
}

export function classifyRuntimeChanges(changedFiles, catalogChange = null) {
  const scopes = new Set();
  let full = !changedFiles?.length;
  let core = false;
  for (const file of [...new Set(changedFiles || [])]) {
    if (file === 'runtime/packages.json') {
      if (!catalogChange) full = true;
      else {
        full ||= catalogChange.full;
        core ||= catalogChange.core;
        for (const scope of catalogChange.scopes || []) scopes.add(scope);
      }
      continue;
    }
    if (/^(docs\/|\.changeset\/|README(?:\.|$)|CHANGELOG(?:\.|$)|LICENSE(?:\.|$))/.test(file) ||
        ['development/WORK-STATE.json', 'development/WORK-STATE.md', 'development/REBUILD-STATE.json'].includes(file) ||
        file.startsWith('development/release-notes/')) continue;
    if (file === 'development/organizer/TLE.js') { core = true; full = true; scopes.add('core'); continue; }
    if (file.startsWith('runtime/core/')) {
      core = true; full = true; scopes.add('core'); continue;
    }
    if (file.startsWith('loader/candidates/')) { scopes.add('loader'); continue; }
    if (file.startsWith('runtime/loader/') || file.startsWith('loader/')) {
      full = true; scopes.add('loader'); continue;
    }
    const scope = moduleScopeForPath(file);
    if (scope) { scopes.add(scope); continue; }
    if (file.startsWith('tests/runtime/core/') || file.startsWith('tests/runtime/host/') ||
        file.startsWith('tests/runtime/ui/')) {
      full = true;
      if (file.startsWith('tests/runtime/core/')) { core = true; scopes.add('core'); }
      continue;
    }
    if (file.startsWith('development/core/')) { core = true; full = true; scopes.add('core'); continue; }
    if (file.startsWith('scripts/') || file.startsWith('.github/workflows/') ||
        file === 'package.json' || file === 'package-lock.json' ||
        file.startsWith('channels/') || file.startsWith('modules/') ||
        file.startsWith('test-releases/') || file.startsWith('runtime/packages/')) {
      full = true; continue;
    }
    if (file.startsWith('runtime/') || file.startsWith('tests/') || file.startsWith('development/')) {
      full = true; continue;
    }
    // Fail closed for every unregistered path. Add an explicit safe-path rule
    // above rather than silently dropping a new source or contract location.
    full = true;
  }
  return { full, core, scopes: full ? ['all'] : [...scopes].sort() };
}
