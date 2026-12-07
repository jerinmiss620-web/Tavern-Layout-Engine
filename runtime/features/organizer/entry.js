import { createOrganizerModule } from './index.js';

export const definition = Object.freeze({
  id: 'organizer',
  name: '整理侠',
  version: '1.0.5',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:host',
    'service:ui-root',
    'service:ui-router',
    'service:ui-surface',
    'service:ui-navigation',
    'service:resource-management',
    'service:resource-catalog',
  ],
  init: createOrganizerModule,
});
