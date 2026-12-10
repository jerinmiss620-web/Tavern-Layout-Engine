import { createChatScrollBottomModule } from './index.js';

export const definition = Object.freeze({
  id: 'chat.scroll-bottom',
  name: '回底侠',
  version: '1.0.1',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:host',
    'service:chat-context',
  ],
  init: createChatScrollBottomModule,
});
