import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const read = path => readFileSync(path, 'utf8');
const output = await build({
  entryPoints: ['development/organizer/batch/controller.js'],
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'TLEBatchLibrary',
  target: 'es2022',
  legalComments: 'inline',
});
const wrapper = read('modules/entries/organizer-content-wrapper.js').trim();
const generated = output.outputFiles[0].text.trimEnd() + '\n\n' + wrapper + '\n';
const target = 'modules/src/organizer-content.js';
if (process.argv.includes('--check')) {
  assert.equal(generated, read(target),
    'Organizer Content module bundle is stale. Run npm run build:module:organizer-content.');
  console.log('Organizer Content module build check passed.');
} else {
  writeFileSync(target, generated);
  console.log('Generated self-contained Organizer Content module.');
}
