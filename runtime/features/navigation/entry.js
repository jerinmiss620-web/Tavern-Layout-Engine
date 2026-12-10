import { createNavigationModule } from './index.js';

export const definition = Object.freeze({
  id: 'navigation',
  name: '侧边导航',
  version: '1.0.30',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: ['service:host', 'service:ui-navigation', 'service:ui-surface', 'service:resource-catalog', 'service:quick-ui', 'settings:read', 'settings:write'],
  init: createNavigationModule,
});
