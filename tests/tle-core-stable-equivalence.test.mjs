import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeCoreSource } from './helpers/core-test-context.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const stableManifest = JSON.parse(read('latest.json'));
const stableCore = read(stableManifest.release.source_path);
const developmentCore = read('development/organizer/TLE.js');

assert.equal(
  normalizeCoreSource(developmentCore, stableCore),
  normalizeCoreSource(stableCore),
  'Development Core must remain Stable-equivalent after normalizing independently managed modules and their Core fallbacks.',
);

console.log('TLE Core Stable-equivalence normalization passed, including Chat Fade extraction.');
