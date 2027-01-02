import { Zip, ZipPassThrough } from './content/vendor/fflate.js';

export async function exportOriginals(host, service, entries, signal, progress) {
  if (!entries.length) return;
  const batch = entries.length > 1;
  const parts = [];
  const archive = batch && new Zip((error, chunk) => {
    if (error) throw error;
    parts.push(new Blob([chunk]));
  });
  const names = new Set();
  let output, total = 0;
  for (const item of entries) {
    signal.throwIfAborted();
    const name = item.value;
    const normalized = name.normalize('NFC').toLowerCase();
    if (names.has(normalized)) throw Error('文件名冲突，请分开导出：' + name);
    names.add(normalized);
    progress('正在读取原图 ' + names.size + ' / ' + entries.length);
    const blob = await service.readBackgroundOriginal(item, { signal });
    if (!batch) { output = blob; break; }
    total += blob.size;
    if (total >= 0xff000000 || names.size >= 65535) throw Error('超出 ZIP 容量，请分批导出。');
    const file = new ZipPassThrough(name);
    archive.add(file);
    // Avoid decoding animations or keeping every source image in JS memory.
    for (let offset = 0; offset < blob.size; offset += 1024 * 1024) {
      signal.throwIfAborted();
      const end = Math.min(offset + 1024 * 1024, blob.size);
      file.push(new Uint8Array(await blob.slice(offset, end).arrayBuffer()), end === blob.size);
    }
  }
  signal.throwIfAborted();
  if (batch) {
    archive.end();
    output = new Blob(parts, { type: 'application/zip' });
  }
  const filename = batch ? 'TLE-backgrounds.zip' : entries[0].value;
  if (host.getInfo().id === 'tt') {
    const native = await host.importHostModule('/scripts/utils.js');
    signal.throwIfAborted();
    const result = await native.download(output, filename, output.type, { throwOnFailure: true });
    if (result?.delivered === false) throw Error('未保存背景文件。');
  } else {
    const win = host.hostWindow;
    const url = win.URL.createObjectURL(output);
    const link = host.hostDocument.createElement('a');
    try {
      link.href = url;
      link.download = filename;
      host.hostDocument.body.appendChild(link);
      link.click();
    } finally {
      link.remove();
      win.setTimeout(() => win.URL.revokeObjectURL(url), 1000);
    }
  }
  progress('已发起下载：' + filename);
}
