import { createSessionMaskModule } from './index.js';

export const definition = Object.freeze({
  id: 'session.mask',
  name: '伪装侠',
  version: '1.0.1',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:host',
    'service:session-pages',
    'service:chat-context',
  ],
  init: createSessionMaskModule,
});
