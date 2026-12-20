// Only the offline floor and the identities accepted by Core are fixed here.
const repo = 'jerinmiss620-web/Tavern-Layout-Engine';
const workflow = 'tle-optional-catalog.yml';
export const approvalsUrl = 'https://api.github.com/repos/' + repo + '/actions/workflows/' +
  workflow + '/runs?branch=main&event=push&status=success&per_page=1';
export const baseline = Object.freeze({
  commit: '6209a337ad441921c37b8154d02f02b356ce51fc',
  digest: '92ffb48e306c9cbfb57b830a59260f22ce865be843c7af0a978310f19863cd6c',
  run: 0,
});

const commitPattern = /^[a-f0-9]{40}$/;
const digestPattern = /^[a-f0-9]{64}$/;
const versionPattern = /^(0|[1-9]\d{0,7})(?:\.(?:0|[1-9]\d{0,7})){1,3}$/;
export function approvalFrom(response) {
  const run = response?.workflow_runs?.[0];
  if (response?.total_count === 0 && response.workflow_runs?.length === 0) return baseline;
  const official = value => value?.id === 1465265841 && value.full_name === repo;
  const digest = /^optional-v1 ([a-f0-9]{64})(?:\r?\n|$)/.exec(run?.head_commit?.message)?.[1];
  if (!digest || !official(run.repository) || !official(run.head_repository) ||
      run.path !== '.github/workflows/' + workflow || run.event !== 'push' ||
      run.head_branch !== 'main' || run.status !== 'completed' || run.conclusion !== 'success' ||
      !Number.isSafeInteger(run.run_number) || run.run_number < 1 ||
      !commitPattern.test(run.head_sha) || run.head_commit.id !== run.head_sha) {
    throw new Error('可选脚本发行记录无效。');
  }
  return { commit: run.head_sha, digest, run: run.run_number };
}

export function pinnedSources(commit, path) {
  if (!commitPattern.test(commit)) throw new Error('无效的来源提交。');
  const suffix = '/optional-modules/' + path;
  return [
    { label: 'GitHub Raw', url: 'https://raw.githubusercontent.com/' + repo + '/' + commit + suffix },
    ...['cdn', 'fastly', 'testingcf'].map(host => ({
      label: host + ' jsDelivr', url: 'https://' + host + '.jsdelivr.net/gh/' + repo + '@' + commit + suffix,
    })),
  ];
}

function compareVersions(next, old) {
  if (typeof next !== 'string' || !versionPattern.test(next)) throw new Error('版本号格式无效。');
  const a = next.split('.').map(Number), b = old.split('.').map(Number);
  for (let i = 0; i < 4; i++) {
    const delta = (a[i] || 0) - (b[i] || 0);
    if (delta) return delta;
  }
  return 0;
}

export function readCatalog(manifest, previous = policies) {
  const list = manifest?.packages;
  if (manifest?.schema !== 1 || manifest.channel !== 'stable' || !Array.isArray(list) ||
      list.length !== Object.keys(policies).length) throw new Error('可选脚本清单结构无效。');
  const next = Object.create(null);
  for (const policy of Object.values(policies)) {
    const key = policy.key;
    const entry = list.find(item => item?.key === key);
    if (!entry || entry.script_id !== policy.id || entry.name !== policy.displayName ||
        entry.independent !== true || entry.presentation_version !== 1 ||
        !Number.isInteger(entry.size_bytes) || entry.size_bytes < policy.minBytes || entry.size_bytes > policy.maxBytes ||
        typeof entry.sha256 !== 'string' || !digestPattern.test(entry.sha256) ||
        ![entry.author, entry.description, entry.entry_location].every(s => typeof s === 'string' && s.trim() && s.length <= 256) ||
        !Array.isArray(entry.sources) || entry.sources.length < 2 || entry.sources.length > 4) {
      throw new Error('可选脚本信息无效：' + key);
    }
    const old = previous[key];
    const delta = compareVersions(entry.version, old.version);
    if (delta < 0 || (!delta && (entry.version !== old.version || (old.sha256 &&
        (entry.sha256 !== old.sha256 || entry.size_bytes !== old.sizeBytes)))) ||
        (delta > 0 && entry.sha256 === old.sha256)) throw new Error('不可降级、替换同版脚本或空升版：' + key);
    const filename = key + '-v' + entry.version + '.json';
    const commit = /[/@]([a-f0-9]{40})\/optional-modules\//.exec(entry.sources[0]?.url)?.[1];
    const allowed = pinnedSources(commit, key + '/' + filename);
    const urls = new Set(entry.sources.map(item => item?.url));
    const sources = allowed.filter(item => urls.has(item.url));
    if (entry.filename !== filename || sources.length !== entry.sources.length ||
        (!delta && old.sourceCommit && old.sourceCommit !== commit)) throw new Error('清单来源不受信任：' + key);
    next[key] = { ...policy, version: entry.version, scriptName: policy.prefix + entry.version,
      sha256: entry.sha256, sizeBytes: entry.size_bytes, sourceCommit: commit, sources,
      summary: entry.description, entry: entry.entry_location, author: entry.author };
  }
  return next;
}

export const policies = Object.freeze({
  'theme-wallpaper': Object.freeze({
    key: 'theme-wallpaper',
    id: 'd354e7f5-1719-4942-a63d-71f6db16c059',
    displayName: '主题绑定壁纸',
    prefix: '🎨 主题壁纸绑定 (终极存储版) · 原生图库多选 v',
    version: '4.1',
    sha256: 'e51d1a5be296a67d2c3d120e294111cc43b5830fd940f651d7f2c8ee64a608d8',
    sizeBytes: 42582,
    sourceCommit: '0dce101ee37f53dbc1e324bb4f027ffba7908105',
    minBytes: 1000,
    maxBytes: 200000,
    removeConfirm: '确认从酒馆助手卸载「主题绑定壁纸」？不会删除原生图库图片，也不会主动清空已保存的主题壁纸绑定数据。',
    cleanup(runtimeWindow) { try { runtimeWindow['theme-bg-binder']?.cleanup?.(); } catch {} },
  }),
  'freesia-override': Object.freeze({
    key: 'freesia-override',
    id: '66c0243c-e963-48a3-a960-ed641bbb332e',
    displayName: 'Freesia 覆盖侠',
    prefix: 'Freesia 覆盖侠 v',
    version: '1.88.26',
    sha256: '78df58cb2d8c424f2cac3ec74b3323c9e6f3551e27117d64cee4d16920576c9a',
    sizeBytes: 343254,
    sourceCommit: '38b7da587aee6e6cd31c88f5c2d5683c9f9047ef',
    minBytes: 10000,
    maxBytes: 400000,
    removeConfirm: '确认卸载 Freesia 覆盖侠？已保存的字体、主题 CSS 和布局数据不会主动清除。',
    cleanup(runtimeWindow) { try { runtimeWindow.__FreesiaOverrideRuntime?.cleanup?.(); } catch {} },
  }),
  'freesia-mobile-edit': Object.freeze({
    key: 'freesia-mobile-edit',
    id: 'b6d9f4c2-8a3e-4b71-9e14-2c5f7a81d309',
    displayName: 'Freesia 移动端编辑优化',
    prefix: 'Freesia Mobile Edit · 移动端消息编辑优化 v',
    version: '1.3.4',
    sha256: '99d235072ce257bdb38e015223e1c35818d3e262956e6aaca52eb0cda5c84b01',
    sizeBytes: 79909,
    sourceCommit: 'fa38822b855d3a3badc0241a5461d05dc8471846',
    minBytes: 10000,
    maxBytes: 250000,
    removeConfirm: '确认从酒馆助手卸载「Freesia 移动端编辑优化」？已保存的编辑栏外观与高度设置不会主动清除。',
    cleanup(runtimeWindow, hostWin) {
      try { runtimeWindow?.__freesiaMobileEditV1?.cleanup?.(); } catch {}
      try { if (hostWin && hostWin !== runtimeWindow) hostWin.__freesiaMobileEditV1?.cleanup?.(); } catch {}
    },
  }),
});
