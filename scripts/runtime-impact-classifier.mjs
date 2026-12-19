const PACKAGE_SCOPE = Object.freeze({
  'host.workspaces': 'host-workspaces',
  navigation: 'navigation',
  'information-station': 'information-station',
  organizer: 'organizer',
  'session.floor': 'session-floor',
  'session.companion': 'session-companion',
  'preset.companion': 'preset-companion',
  'regex.grouping': 'regex-grouping',
  'preset.grouping': 'preset-grouping',
  'world-info.layout': 'world-info-layout',
  'session.shortcuts': 'session-shortcuts',
  'session.mask': 'session-mask',
  'gallery.home': 'gallery-home',
  'chat.fade': 'chat-fade',
  'chat.scroll-bottom': 'chat-scroll-bottom',
});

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
  const mappings = [
    ['runtime/features/host-workspaces/', 'host-workspaces'],
    ['runtime/features/organizer/', 'organizer'],
    ['runtime/features/navigation/', 'navigation'],
    ['runtime/features/information-station/', 'information-station'],
    ['runtime/features/session-floor/', 'session-floor'],
    ['runtime/features/session-companion/', 'session-companion'],
    ['runtime/features/preset-companion/', 'preset-companion'],
    ['runtime/features/regex-grouping/', 'regex-grouping'],
    ['runtime/features/preset-grouping/', 'preset-grouping'],
    ['runtime/features/session-mask/', 'session-mask'],
    ['runtime/features/session-shortcuts/', 'session-shortcuts'],
    ['runtime/features/gallery-home/', 'gallery-home'],
    ['runtime/features/chat-fade/', 'chat-fade'],
    ['runtime/features/chat-scroll-bottom/', 'chat-scroll-bottom'],
    ['tests/runtime/host-workspaces/', 'host-workspaces'],
    ['tests/runtime/loader/', 'loader'],
    ['tests/runtime/organizer/', 'organizer'],
    ['tests/runtime/navigation/', 'navigation'],
    ['tests/runtime/information-station/', 'information-station'],
    ['tests/runtime/session-floor/', 'session-floor'],
    ['tests/runtime/session-companion/', 'session-companion'],
    ['tests/runtime/preset-companion/', 'preset-companion'],
    ['tests/runtime/regex-grouping/', 'regex-grouping'],
    ['tests/runtime/preset-grouping/', 'preset-grouping'],
    ['tests/runtime/session-mask/', 'session-mask'],
    ['tests/runtime/session-shortcuts/', 'session-shortcuts'],
    ['tests/runtime/gallery-home/', 'gallery-home'],
    ['tests/runtime/chat-fade/', 'chat-fade'],
    ['tests/runtime/chat-scroll-bottom/', 'chat-scroll-bottom'],
    ['development/chat-fade/', 'chat-fade'],
    ['development/chat-scroll-bottom/', 'chat-scroll-bottom'],
    ['development/gallery-home/', 'gallery-home'],
  ];
  return mappings.find(([prefix]) => file.startsWith(prefix))?.[1] || null;
}

export function classifyRuntimeChanges(changedFiles, catalogChange = null) {
  const scopes = new Set();
  let full = false;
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
    if (file === 'runtime/core/host-adapter.js') {
      full = true; scopes.add('host'); continue;
    }
    if (file.startsWith('runtime/features/') || file.startsWith('tests/runtime/organizer/') ||
        file.startsWith('tests/runtime/navigation/') || file.startsWith('tests/runtime/information-station/') ||
        file.startsWith('tests/runtime/session-floor/') || file.startsWith('tests/runtime/session-companion/') ||
        file.startsWith('tests/runtime/preset-companion/') || file.startsWith('tests/runtime/regex-grouping/') ||
        file.startsWith('tests/runtime/preset-grouping/') ||
        file.startsWith('tests/runtime/session-mask/') || file.startsWith('tests/runtime/session-shortcuts/') ||
        file.startsWith('tests/runtime/gallery-home/') || file.startsWith('tests/runtime/chat-fade/') ||
        file.startsWith('tests/runtime/chat-scroll-bottom/') || file.startsWith('tests/runtime/host-workspaces/') ||
        file.startsWith('tests/runtime/loader/')) {
      const scope = moduleScopeForPath(file);
      if (scope) scopes.add(scope);
      else full = true;
      continue;
    }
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
