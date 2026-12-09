import { createGalleryHomeModule } from './index.js';

export const definition = Object.freeze({
  id: 'gallery.home',
  name: '记录预览',
  version: '1.0.2',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:host',
    'service:chat-context',
  ],
  init: createGalleryHomeModule,
});
