import { createChatFadeModule } from './index.js';

export const definition = Object.freeze({
  id: 'chat.fade',
  name: '渐隐侠',
  version: '1.0.10',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:host',
    'service:chat-context',
  ],
  init: createChatFadeModule,
});
