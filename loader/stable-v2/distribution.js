import nacl from 'tweetnacl';

const MAX_BYTES = 8 * 1024 * 1024;
const HASH = /^[a-f0-9]{64}$/;
const VERSION = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;
const STATE_KEY = 'tle.loader.stable.v2.';
const bytes = hex => Uint8Array.from(hex.match(/../g), ch => parseInt(ch, 16));

export function compareRelease(left, right) {
  const a = left.version.split('.').map(Number), b = right.version.split('.').map(Number);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (left.revision ?? -1) - (right.revision ?? -1);
}

export function validateOrigins(origins) {
  if (!Array.isArray(origins) || origins.length > 6) throw new Error('发布源数量错误');
  for (const origin of origins) {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
        url.href !== origin || !origin.endsWith('/')) throw new Error('发布源必须是 HTTPS 目录');
  }
  return origins;
}

export function createDistribution({ config, win, storage, hash, encode, signal, diagnostics }) {
  const trace = diagnostics.delivery = [];
  function log(stage, url, error) {
    trace.push({ at: Date.now(), stage, url: url.split('?')[0], error: error ? String(error.message || error).slice(0, 240) : null });
    if (trace.length > 30) trace.shift();
  }
  function read(key) {
    try { return JSON.parse(storage()?.getItem(STATE_KEY + key) || 'null'); } catch { return null; }
  }
  function write(key, value) {
    try { storage()?.setItem(STATE_KEY + key, JSON.stringify(value)); } catch {}
  }
  async function authenticate(proof) {
    if (typeof proof?.payload !== 'string' || proof.payload.length > 16384) throw new Error('清单格式错误');
    const signer = config.publicKey || config.trust?.[await hash(proof.payload)];
    if (signer) {
      if (!/^[a-f0-9]{128}$/.test(proof.signature) ||
          !nacl.sign.detached.verify(new Uint8Array(encode(proof.payload)), bytes(proof.signature), bytes(signer))) {
        throw new Error('Ed25519 清单签名错误');
      }
    } else if (config.trust || await hash(proof.payload) !== config.candidatePin) {
      throw new Error('候选版只接受构建时固定的整包');
    }
    const header = JSON.parse(proof.payload);
    if (header.format !== 'tle-stable-v2' || !VERSION.test(header.version) ||
        !Number.isSafeInteger(header.revision) || header.revision < 0 ||
        !Number.isSafeInteger(header.size_bytes) || header.size_bytes < 1 || header.size_bytes > MAX_BYTES ||
        !HASH.test(header.sha256) || compareRelease(header, config.floor) < 0) throw new Error('整包版本、通道或大小无效');
    validateOrigins(header.origins);
    return header;
  }
  async function verify(record) {
    const header = await authenticate(record.proof);
    if (['version', 'revision', 'sha256', 'size_bytes'].some(key => record[key] !== header[key]) ||
        typeof record.source !== 'string' || record.source.length > MAX_BYTES ||
        encode(record.source).length !== header.size_bytes || await hash(record.source) !== header.sha256) {
      throw new Error('完整发行包 SHA-256 或长度错误');
    }
    return header;
  }
  async function unpack(record) {
    await verify(record);
    const { core, feed, sources } = JSON.parse(record.source);
    if (!feed || feed.channel !== 'stable' || feed.version !== record.version || feed.revision !== record.revision ||
        feed.api_version !== 3 || core?.version !== record.version || !Array.isArray(feed.packages) ||
        !Array.isArray(sources) || sources.length !== feed.packages.length || !sources.length || sources.length > 64 ||
        new Set(feed.packages.map(p => p.id)).size !== sources.length) throw new Error('整包清单与功能包不一致');
    async function check(item, source, label) {
      if (typeof source !== 'string' || encode(source).length !== item.size_bytes || await hash(source) !== item.sha256) {
        throw new Error(label + ' 长度或 SHA-256 校验失败');
      }
    }
    await check(core, core.source, 'Core');
    for (const [i, item] of feed.packages.entries()) await check(item, sources[i], item.id);
    return { core, feed, sources };
  }
  async function request(url, stage, limit, timeout, validate) {
    const abort = new win.AbortController();
    const cancel = () => abort.abort();
    if (signal.aborted) throw new Error('Loader 已关闭');
    signal.addEventListener('abort', cancel, { once: true });
    const timer = win.setTimeout(cancel, timeout);
    try {
      const response = await win.fetch(url, { cache: 'no-store', redirect: 'error', credentials: 'omit', signal: abort.signal });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      if (Number(response.headers?.get?.('content-length')) > limit) throw new Error('文件过大');
      const raw = await response.text();
      if (raw.length > limit || abort.signal.aborted) throw new Error('文件过大或请求中止');
      const value = await validate(raw);
      log(stage, url);
      return value;
    } catch (error) {
      log(stage, url, error);
      throw error;
    } finally {
      win.clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  }
  let blocked = read('failure');
  function cool(record, error, duration = 6 * 3600000) {
    if (!record?.proof || signal.aborted) return;
    blocked = { sha256: record.sha256, until: Date.now() + duration, error: String(error.message || error).slice(0, 250) };
    write('failure', blocked);
    diagnostics.cooldown = blocked;
    log('failed', record.sha256, error);
  }
  function accept(record) {
    if (!record?.proof) return;
    if (blocked?.sha256 === record.sha256) {
      blocked = null;
      diagnostics.cooldown = null;
      write('failure', null);
    }
    write('lastProof', record.proof);
  }
  async function latest(cached, automatic, offline) {
    let last;
    try { last = await authenticate(read('lastProof')); } catch {}
    const origins = [...new Set([...(last?.origins || []), ...config.origins])];
    const parse = async proof => ({ ...await authenticate(proof), proof: { payload: proof.payload, signature: proof.signature } });
    const pinned = offline?.proof || config.embedded;
    const attempts = pinned ? [{ status: 'fulfilled', value: await parse(pinned) }] :
      await Promise.allSettled(origins.map(origin => request(origin + 'latest.json?_tle=' + Date.now(),
        'manifest', 32768, 5000, raw => parse(JSON.parse(raw)))));
    const releases = attempts.filter(x => x.status === 'fulfilled').map(x => x.value).sort((a,b) => compareRelease(b,a));
    const next = releases[0];
    if (!next) throw new Error('所有整包清单均不可用 · ' + attempts[0]?.reason?.message);
    for (const other of [...releases, cached, last].filter(Boolean)) {
      const delta = compareRelease(next, other);
      if (delta < 0 || (!delta && other.sha256 !== next.sha256)) throw new Error('镜像版本过旧或同版本校验值冲突');
    }
    if (automatic && blocked?.sha256 === next.sha256 && blocked.until > Date.now()) {
      diagnostics.cooldown = blocked;
      return null;
    }
    if (!offline && cached?.sha256 === next.sha256) return cached;
    const validate = async source => {
      const record = { ...next, source };
      await unpack(record);
      return record;
    };
    if (offline) return validate(offline.source);
    let failure;
    for (const base of new Set([...next.origins, ...origins])) {
      if (signal.aborted) throw new Error('Loader 已关闭');
      try {
        return await request(base + next.sha256 + '.json', 'bundle', next.size_bytes, 20000, validate);
      } catch (error) { failure = error; }
    }
    if (automatic) cool(next, failure, 10 * 60000);
    throw new Error('所有整包下载源均失败 · ' + failure?.message);
  }
  return { latest, verify, unpack, cool, accept, log };
}
