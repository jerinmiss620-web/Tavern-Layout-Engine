import { createSessionCompanionModule } from './index.js';

export const definition = Object.freeze({
  id: 'session.companion',
  name: '配套侠',
  version: '1.0.14',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:host',
    'service:session-pages',
    'service:chat-context',
    'service:resource-catalog',
    'service:quick-ui',
  ],
  init: createSessionCompanionModule,
});
