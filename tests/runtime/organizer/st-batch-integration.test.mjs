import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { zipSync, unzipSync } from '../../../runtime/features/organizer/content/vendor/fflate.js';
import { createBatchClient } from '../../../runtime/features/organizer/content/batch-runtime.js';
import { installBatchRoutes } from '../../../plugins/global-batch-replace/batch-server.js';

test('ST Organizer client completes inventory, scan, preview, apply, ZIP backup import/export and restore through the real plugin routes', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tle-st-batch-integration-'));
  t.after(() => {
    if (path.resolve(root).startsWith(path.join(os.tmpdir(), 'tle-st-batch-integration-'))) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  const worldPath = path.join(root, 'worlds', 'Integration.json');
  fs.mkdirSync(path.dirname(worldPath), { recursive: true });
  const original = Buffer.from(JSON.stringify({
    entries: {
      0: { uid: 0, content: '旧词', key: ['世界书测试'], comment: '验收条目' },
    },
  }, null, 2));
  fs.writeFileSync(worldPath, original);

  const requests = [];
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    requests.push({
      method: req.method,
      path: req.path,
      contentType: req.headers['content-type'] || '',
      csrf: req.headers['x-csrf-token'] || '',
    });
    req.user = { profile: { handle: 'tle-st-integration-user' }, directories: { root } };
    next();
  });
  const router = express.Router();
  installBatchRoutes(router);
  app.use('/api/plugins/global-batch-replace', router);

  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  }));

  const base = 'http://127.0.0.1:' + server.address().port;
  const signalController = new AbortController();
  const host = {
    kind: 'st',
    fetch: (url, init = {}) => fetch(new URL(url, base), init),
  };
  const bridge = {
    context: () => ({ getRequestHeaders: () => ({ 'Content-Type': 'application/json', 'X-CSRF-Token': 'st-integration-token' }) }),
  };
  const client = await createBatchClient(bridge, host, signalController.signal);

  const inventory = await client.call('inventory');
  assert.equal(inventory.host, undefined, 'The native plugin returns its catalog without rewriting it.');
  const world = inventory.resources.find(resource => resource.relative === 'worlds/Integration.json');
  assert.ok(world, 'The real plugin inventory must expose the isolated world file.');

  const started = await client.call('scan', {
    rules: [{ find: '旧词', replace: '新词' }],
    scopes: ['world'],
    mode: 'global',
  });
  assert.match(started.id, /^[a-f0-9-]{36}$/);

  let status;
  for (let attempt = 0; attempt < 100; attempt++) {
    status = await client.call('status', { id: started.id });
    if (status.status !== 'scanning') break;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.equal(status.status, 'ready', status.error || 'ST plugin scan did not finish.');
  assert.equal(status.matches, 1);
  const scannedFile = status.files.find(file => file.path === 'worlds/Integration.json');
  assert.ok(scannedFile);

  const preview = await client.call('preview', { id: started.id, fileId: scannedFile.id });
  assert.equal(preview.total, 1);
  assert.match(preview.rows[0].context.text, /旧词/);
  assert.equal(fs.readFileSync(worldPath).equals(original), true, 'Inventory, scan and preview must be read-only.');

  const applied = await client.call('apply', { id: started.id });
  assert.equal(applied.files, 1);
  assert.equal(applied.matches, 1);
  assert.equal(JSON.parse(fs.readFileSync(worldPath, 'utf8')).entries[0].content, '新词');

  const backups = await client.call('backups');
  assert.ok(backups.some(backup => backup.id === applied.id && backup.status === 'complete'));

  const exported = await client.download(applied.id);
  assert.ok(exported.size > 0);
  const archiveEntries = unzipSync(new Uint8Array(await exported.arrayBuffer()));
  const manifest = JSON.parse(new TextDecoder().decode(archiveEntries['manifest.json']));
  assert.equal(manifest.id, applied.id);
  assert.equal(manifest.host, 'st');
  assert.equal(manifest.files.length, 1);
  assert.ok(archiveEntries['0.bin'] instanceof Uint8Array);

  const importedId = randomUUID();
  archiveEntries['manifest.json'] = new TextEncoder().encode(JSON.stringify({ ...manifest, id: importedId }));
  const importedArchive = zipSync(archiveEntries);
  const imported = await client.importBackup(new Blob([importedArchive], { type: 'application/zip' }));
  assert.equal(imported.id, importedId);
  assert.equal(imported.files, 1);
  assert.ok((await client.call('backups')).some(backup => backup.id === importedId));

  const restored = await client.call('restore', { id: applied.id });
  assert.equal(restored.restored, 1);
  assert.deepEqual(restored.conflicts, []);
  assert.equal(fs.readFileSync(worldPath).equals(original), true, 'Restore must recover the original bytes exactly.');

  const endpoints = requests.map(request => request.path);
  for (const endpoint of ['inventory', 'scan', 'status', 'preview', 'apply', 'backups', 'download', 'import', 'restore']) {
    assert.ok(endpoints.includes('/api/plugins/global-batch-replace/' + endpoint), 'Expected the actual ST plugin route: ' + endpoint);
  }
  assert.ok(requests.every(request => request.method === 'POST'));
  assert.ok(requests.every(request => request.csrf === 'st-integration-token'));
  assert.ok(requests.some(request => request.path === '/import' && request.contentType.includes('application/zip')));

  signalController.abort();
});
