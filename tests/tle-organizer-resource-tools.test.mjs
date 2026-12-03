import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const core = readFileSync('development/organizer/TLE.js', 'utf8');
const moduleSource = readFileSync('modules/src/organizer-resources.js', 'utf8');

assert.doesNotMatch(core, /function createOrganizerBackgroundTools|function createOrganizerChatFileTools|async function quickBackgroundCatalog/,
  'Core must not retain Organizer background or chat-file API implementations.');
assert.doesNotMatch(core, /async function loadChatFiles|async function deleteSelectedChatFiles/,
  'Core must not retain Organizer chat-file listing or deletion workflows.');
assert.match(core, /moduleKernel\.getAPI\('organizer\.resources'\)/,
  'Core must delegate Organizer resource work to the independent module.');
assert.match(moduleSource, /export default function createOrganizerResourcesModule/);
assert.match(moduleSource, /listBackgrounds/);
assert.match(moduleSource, /deleteBackgrounds/);
assert.match(moduleSource, /createChatFilesPage/);
assert.match(moduleSource, /AbortSignal/);
assert.match(moduleSource, /getCurrentChatId/);

console.log('Organizer resource module boundary: background and chat-file implementations are outside Core.');
