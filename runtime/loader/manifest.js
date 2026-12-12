const PROJECT = 'Tavern Layout Engine';
const REPOSITORY = 'jerinmiss620-web/Tavern-Layout-Engine';
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

export function compareVersions(left, right) {
  const a = String(left || '').split('.').map(Number);
  const b = String(right || '').split('.').map(Number);
  for (let index = 0; index < 3; index++) {
    const av = Number.isFinite(a[index]) ? a[index] : 0;
    const bv = Number.isFinite(b[index]) ? b[index] : 0;
    if (av !== bv) return av > bv ? 1 : -1;
  }
  return 0;
}

export function validateCoreManifest(manifest, options = {}) {
  const loaderVersion = String(options.loaderVersion || '1.0.0');
  const maxBytes = Number(options.maxBytes || 8 * 1024 * 1024);
  if (!manifest || manifest.schema_version !== 1 ||
      manifest.project !== PROJECT || manifest.channel !== 'stable') {
    throw new Error('Core 清单 schema、项目或通道不受支持。');
  }
  if (manifest.minimum_loader_version &&
      compareVersions(loaderVersion, manifest.minimum_loader_version) < 0) {
    throw new Error('当前 Loader v' + loaderVersion + ' 低于 Core 清单要求的 v' + manifest.minimum_loader_version + '。');
  }
  const release = manifest.release;
  const version = String(manifest.latest_version || '');
  if (!release || release.version !== version || !VERSION_PATTERN.test(version)) {
    throw new Error('Core 清单版本号无效或不一致。');
  }
  const expectedPath = 'releases/v' + version + '/TLE.js';
  if (release.source_path !== expectedPath ||
      !/^[a-f0-9]{40}$/.test(release.source_commit || '') ||
      !/^[a-f0-9]{64}$/.test(release.sha256 || '') ||
      !Number.isSafeInteger(release.size_bytes) ||
      release.size_bytes < 1 || release.size_bytes > maxBytes) {
    throw new Error('Core 清单缺少有效的固定路径、Commit、SHA-256 或字节数。');
  }
  const expectedUrl = 'https://raw.githubusercontent.com/' + REPOSITORY + '/' +
    release.source_commit + '/' + expectedPath;
  if (release.source_url !== expectedUrl) {
    throw new Error('Core 源码 URL、仓库、Commit 或版本路径不一致。');
  }
  return Object.freeze({
    version,
    source_path: expectedPath,
    source_commit: release.source_commit,
    source_url: expectedUrl,
    sha256: release.sha256,
    size_bytes: release.size_bytes,
  });
}

export async function verifyCoreRecord(record, options = {}) {
  const digest = options.digest;
  const TextEncoderCtor = options.TextEncoder || globalThis.TextEncoder;
  const maxBytes = Number(options.maxBytes || 8 * 1024 * 1024);
  if (!record || typeof record.source !== 'string') throw new Error('Core 源码记录缺失。');
  if (!VERSION_PATTERN.test(String(record.version || ''))) throw new Error('Core 缓存版本号无效。');
  if (!/^[a-f0-9]{40}$/.test(record.source_commit || '') ||
      !/^[a-f0-9]{64}$/.test(record.sha256 || '') ||
      !Number.isSafeInteger(record.size_bytes) || record.size_bytes < 1 || record.size_bytes > maxBytes) {
    throw new Error('Core 缓存完整性字段无效。');
  }
  const expectedPath = 'releases/v' + record.version + '/TLE.js';
  const expectedUrl = 'https://raw.githubusercontent.com/' + REPOSITORY + '/' +
    record.source_commit + '/' + expectedPath;
  if (record.source_path && record.source_path !== expectedPath) throw new Error('Core 缓存路径与版本号不一致。');
  if (record.source_url !== expectedUrl) throw new Error('Core 缓存固定下载 URL 不匹配。');
  if (typeof TextEncoderCtor !== 'function') throw new Error('TextEncoder 不可用，无法验证 UTF-8 字节数。');
  const bytes = new TextEncoderCtor().encode(record.source);
  if (bytes.byteLength !== record.size_bytes) throw new Error('Core 源码 UTF-8 字节数不匹配。');
  if (typeof digest !== 'function') throw new Error('SHA-256 实现不可用，拒绝执行未验证源码。');
  const actual = await digest(record.source);
  if (actual !== record.sha256) throw new Error('Core 源码 SHA-256 校验失败。');
  return record;
}
