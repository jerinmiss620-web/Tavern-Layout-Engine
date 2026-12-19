import { appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { classifyPackageCatalogChange, classifyRuntimeChanges } from './runtime-impact-classifier.mjs';

function git(args, allowFailure = false) {
  try { return execFileSync('git', args, { encoding: 'utf8' }).trim(); }
  catch (error) { if (allowFailure) return null; throw error; }
}
const baseBranch = process.env.GITHUB_BASE_REF;
const beforeSha = process.env.TLE_BEFORE_SHA;
const baseRef = baseBranch ? 'origin/' + baseBranch
  : beforeSha && !/^0+$/.test(beforeSha) ? beforeSha : 'HEAD^';
const diffArgs = baseBranch
  ? ['diff', '--no-renames', '--name-only', baseRef + '...HEAD']
  : ['diff', '--no-renames', '--name-only', baseRef, 'HEAD'];
// A missing baseline cannot prove that only the final commit matters.
const changed = git(diffArgs, true) ?? '[unavailable-diff]';
const changedFiles = changed.split('\n').map(value => value.trim()).filter(Boolean);
let catalogChange = null;
if (changedFiles.includes('runtime/packages.json')) {
  try {
    const base = baseBranch ? git(['merge-base', baseRef, 'HEAD']) : baseRef;
    const previous = JSON.parse(git(['show', base + ':runtime/packages.json']));
    const current = JSON.parse(git(['show', 'HEAD:runtime/packages.json']));
    catalogChange = classifyPackageCatalogChange(previous, current);
  } catch {
    catalogChange = { full: true, core: false, scopes: [] };
  }
}
const plan = classifyRuntimeChanges(changedFiles, catalogChange);
const outputs = [
  'full=' + String(plan.full),
  'core=' + String(plan.core),
  'scopes=' + plan.scopes.join(' '),
];
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, outputs.join('\n') + '\n');
console.log(JSON.stringify({ base: baseRef, changedFiles, ...plan }));
if (process.argv.includes('--plan')) process.exit(0);
if (plan.scopes.length) {
  execFileSync(process.execPath, ['scripts/test-runtime-scope.mjs', ...plan.scopes], { stdio: 'inherit' });
} else {
  console.log('No registered Runtime package changes; no Runtime package test/build required.');
}
