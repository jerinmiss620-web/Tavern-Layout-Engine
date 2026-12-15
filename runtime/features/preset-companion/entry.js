import { createPresetCompanionModule } from './index.js';

export const definition = Object.freeze({
  id: 'preset.companion',
  name: '预设配套',
  version: '1.0.12',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:session-pages',
    'service:resource-catalog',
    'service:quick-ui',
  ],
  init: createPresetCompanionModule,
});
