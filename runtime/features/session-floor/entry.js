import { createSessionFloorModule } from './index.js';

export const definition = Object.freeze({
  id: 'session.floor',
  name: '楼层侠',
  version: '1.0.1',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:host',
    'service:session-pages',
    'service:chat-context',
    'service:chat-visibility-store',
    'settings:read',
    'settings:write',
  ],
  init: createSessionFloorModule,
});
