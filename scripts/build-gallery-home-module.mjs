import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const read = path => readFileSync(path, 'utf8');
const source = read('development/gallery-home/gallery-home.js').trimEnd();
const wrapper = read('modules/entries/gallery-home-wrapper.js').trim();
const versionAnchor = "const VERSION = '0.3.289';";
assert.equal(source.split(versionAnchor).length - 1, 1,
  'Gallery source must contain exactly one known component version anchor.');
const component = source.replace(versionAnchor, "const VERSION = '1.1.20';");
const generated = component + '\n\nexport { createTLEGalleryHome };\n\n' + wrapper + '\n';
const target = 'modules/src/gallery-home.js';

if (process.argv.includes('--check')) {
  assert.equal(generated, read(target),
    'Gallery Home module bundle is stale. Run npm run build:module:gallery-home.');
  console.log('Gallery Home module build check passed.');
} else {
  writeFileSync(target, generated);
  console.log('Generated self-contained Gallery Home module.');
}
