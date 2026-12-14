import { createPresetCompanionModule } from './index.js';

export const definition = Object.freeze({
  id: 'preset.companion',
  name: '推理',
  version: '1.0.1',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  permissions: [
    'service:resource-catalog',
    'service:quick-ui',
  ],
  init: createPresetCompanionModule,
});
