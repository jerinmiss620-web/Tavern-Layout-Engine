import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { isNonMainBranch } from './helpers/core-test-context.mjs';

if (isNonMainBranch()) {
  const core = readFileSync('development/organizer/TLE.js', 'utf8');
  const management = readFileSync('runtime/core/resource-management.js', 'utf8');
  const catalog = readFileSync('runtime/core/resource-catalog.js', 'utf8');
  const organizer = readFileSync('runtime/features/organizer/index.js', 'utf8');
  const workspace = readFileSync('runtime/features/organizer/resource-workspace.js', 'utf8');

  for (const legacy of [
    'function createOrganizerBackgroundTools',
    'function createOrganizerChatFileTools',
    'async function quickBackgroundCatalog',
    'async function loadChatFiles',
    'async function deleteSelectedChatFiles',
  ]) {
    assert.equal(core.includes(legacy), false, 'Legacy Organizer implementation must not return to Core: ' + legacy);
  }

  assert.ok(management.includes('export function createResourceManagementService'));
  assert.ok(management.includes('async function listBackgroundsImpl'));
  assert.ok(management.includes('async function deleteBackgroundsImpl'));
  assert.ok(management.includes('async function listCharacterChatFilesImpl'));
  assert.ok(management.includes('async function deleteCharacterChatsImpl'));
  assert.ok(management.includes('async function deleteQuickResourcesImpl'));

  assert.ok(catalog.includes('export function createResourceCatalogService'));
  assert.ok(catalog.includes('listForManagement(id)'));
  assert.ok(catalog.includes('readGroups()'));
  assert.ok(catalog.includes('deleteGroups(data, moduleId, groupIds)'));

  assert.ok(organizer.includes("context.services.get('resource-management')"));
  assert.ok(organizer.includes("context.services.get('resource-catalog')"));
  assert.ok(workspace.includes('resourceManagement.listBackgrounds'));
  assert.ok(workspace.includes('resourceManagement.deleteBackgrounds'));
  assert.ok(workspace.includes('resourceManagement.listCharacterChatFiles'));
  assert.ok(workspace.includes('resourceManagement.deleteCharacterChats'));
  assert.ok(workspace.includes('resourceManagement.deleteQuickResources'));
  assert.ok(workspace.includes('resourceCatalog.listForManagement'));
  assert.ok(workspace.includes('resourceCatalog.deleteGroups'));

  console.log('Organizer Core API v3 resource tools: Core services own background/chat operations and the Organizer package consumes explicit service APIs.');
} else {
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
}

console.log('Organizer resource module boundary: background and chat-file implementations are outside Core.');
