import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pinnedSources, readCatalog } from '../runtime/core/optional-catalog.js';

const manifestPath = 'optional-modules/manifest.json';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, { maxBuffer: 1024 * 1024 });
const readPinned = (sha, path) => {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('需要完整的来源提交。');
  return git('show', sha + ':' + path);
};
const [command, key, version, commit] = process.argv.slice(2);
let bytes = readFileSync(manifestPath);
const manifest = JSON.parse(bytes);
let previous;
if (command === '--prepare') {
  previous = JSON.parse(bytes);
  const entry = manifest.packages.find(pkg => pkg.key === key);
  if (!entry || !/^\d+(?:\.\d+){1,3}$/.test(version)) throw new Error('请指定脚本 ID、版本和来源提交。');
  const filename = key + '-v' + version + '.json';
  const file = readPinned(commit, 'optional-modules/' + key + '/' + filename);
  Object.assign(entry, { version, filename, size_bytes: file.length, sha256: hash(file),
    sources: pinnedSources(commit, key + '/' + filename) });
  bytes = Buffer.from(JSON.stringify(manifest, null, 2) + '\n');
} else if (command === '--publish-check') {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH));
  if (event.ref !== 'refs/heads/main' || event.after !== process.env.GITHUB_SHA ||
      event.head_commit?.id !== event.after || !bytes.equals(readPinned(event.after, manifestPath)) ||
      event.head_commit.message.split(/\r?\n/)[0] !== 'optional-v1 ' + hash(bytes)) {
    throw new Error('正式提交与发行清单不匹配。');
  }
  previous = JSON.parse(readPinned(event.before, manifestPath));
} else if (command !== '--check') {
  throw new Error('使用 --check、--prepare <key> <version> <commit> 或 --publish-check。');
}

const records = readCatalog(manifest, previous && readCatalog(previous));
if (previous) {
  const changed = manifest.packages.filter(item =>
    JSON.stringify(item) !== JSON.stringify(previous.packages.find(old => old.key === item.key)));
  if (changed.length !== 1 || changed[0].version === previous.packages.find(old => old.key === changed[0].key).version) {
    throw new Error('每次仅允许更新一个脚本，且版本必须递增。');
  }
}
for (const item of manifest.packages) {
  const def = records[item.key];
  const path = 'optional-modules/' + item.key + '/' + item.filename;
  const blob = readPinned(def.sourceCommit, path);
  if (!blob.equals(readFileSync(path)) || blob.length !== def.sizeBytes || hash(blob) !== def.sha256) {
    throw new Error('提交、工作区和清单的脚本字节不一致：' + path);
  }
  const script = JSON.parse(blob);
  if (script.type !== 'script' || script.name !== def.scriptName || script.id !== def.id ||
      typeof script.content !== 'string' || script.content.length < 100 ||
      !script.button || !script.data || !script.export_with) throw new Error('脚本格式或身份错误：' + path);
}
if (command === '--prepare') writeFileSync(manifestPath, bytes);
console.log('optional-v1 ' + hash(bytes));
