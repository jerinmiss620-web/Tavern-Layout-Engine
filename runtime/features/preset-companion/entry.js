import { createPresetCompanionModule } from './index.js';

export const definition = Object.freeze({
  id: 'preset.companion',
  name: '预设配套',
  version: '1.0.29',
  apiVersion: 3,
  settingsSchemaVersion: 1,
  enabledByDefault: true,
  engineToggle: Object.freeze({
    version: 1,
    section: 'preset-scheme',
    label: '预设推理配套',
    help: '默认开启。为对话补全预设绑定推理格式，切换预设时自动应用，支持直接新建原生推理格式。关闭后停止自动应用并移除入口，保留已有格式及绑定。',
  }),
  permissions: [
    'service:session-pages',
    'service:resource-catalog',
    'service:quick-ui',
  ],
  init: createPresetCompanionModule,
});
