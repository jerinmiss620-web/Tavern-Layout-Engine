import { OrganizerContent } from './controller.js';
import { createBatchClient } from './batch-runtime.js';

const STYLE_ID = 'tle-v3-organizer-content-style';
const STYLE = `
#tle-v3-organizer-content-page {
  display: grid;
  grid-template-columns: minmax(320px, 376px) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  align-items: stretch;
  gap: 10px;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
#tle-v3-organizer-content-page[hidden] { display: none !important; }
#tle-v3-organizer-content-page :is(input, select, textarea) {
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
#tle-v3-organizer-content-page textarea {
  width: 100%;
  resize: vertical;
}
#tle-v3-organizer-content-page .tle-content-sidebar {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding-right: 10px;
  border-right: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 20%));
}
#tle-v3-organizer-content-page .tle-content-sidebar-scroll {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 0 5px 4px 0;
  overscroll-behavior: contain;
}
#tle-v3-organizer-content-page .tle-content-section-heading {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 6px;
}
#tle-v3-organizer-content-page :is(.tle-content-search-row, .tle-content-scope-card, .tle-content-rule-details) {
  border: 1px solid var(--SmartThemeBorderColor);
  border-radius: 12px;
  padding: 12px;
}
#tle-v3-organizer-content-page .tle-content-scope-card > small {
  display: block;
  margin-top: 7px;
  opacity: .72;
  white-space: normal;
}
#tle-v3-organizer-content-page .tle-content-results-header {
  padding-bottom: 10px;
  border-bottom: 1px solid var(--SmartThemeBorderColor);
}
#tle-v3-organizer-content-page .tle-content-search-row {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-find-row,
#tle-v3-organizer-content-page .tle-content-replace-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 7px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-field {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-field-label {
  font-size: .82em;
  line-height: 1.3;
  opacity: .72;
}
#tle-v3-organizer-content-page .tle-content-field > input {
  width: 100%;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-controls {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-action-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-scope-control {
  display: flex;
  flex: 1 1 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-scope-select {
  flex: 1 1 150px;
  width: auto;
  min-width: 0;
  max-width: 100%;
}
#tle-v3-organizer-content-page .tle-content-rule-details {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-rule-details > summary {
  cursor: pointer;
}
#tle-v3-organizer-content-page .tle-content-rule-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-rule-create {
  grid-template-columns: minmax(0, 1fr) auto;
}
#tle-v3-organizer-content-page .tle-content-rule-create > button:first-child {
  grid-column: 1 / -1;
}
#tle-v3-organizer-content-page .tle-content-rule-manage {
  grid-template-columns: minmax(0, 1fr) auto auto;
}
#tle-v3-organizer-content-page .tle-content-rule-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-rule {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-rule > input { width: 100%; }
#tle-v3-organizer-content-page .tle-content-rule-help,
#tle-v3-organizer-content-page .tle-content-path-field,
#tle-v3-organizer-content-page .tle-content-capabilities {
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-rule-help,
#tle-v3-organizer-content-page .tle-content-capabilities {
  font-size: .78em;
  line-height: 1.45;
  opacity: .72;
}
#tle-v3-organizer-content-page .tle-content-path-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
#tle-v3-organizer-content-page .tle-content-path-field textarea { min-height: 52px; }
#tle-v3-organizer-content-page .tle-content-selection-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-backup-footer {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  padding-top: 9px;
  border-top: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 20%));
}
#tle-v3-organizer-content-page .tle-content-backup-copy {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-backup-title {
  font-size: .84em;
  font-weight: 650;
}
#tle-v3-organizer-content-page .tle-content-backup-subtext {
  font-size: .76em;
  line-height: 1.35;
  opacity: .68;
}
#tle-v3-organizer-content-page .tle-content-backup-button {
  flex: 0 0 auto;
  max-width: 100%;
  white-space: nowrap;
}
#tle-v3-organizer-content-page .tle-content-results-panel {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding-left: 10px;
}
#tle-v3-organizer-content-page .tle-content-results-header {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-results-title {
  flex: 0 0 auto;
  font-weight: 650;
}
#tle-v3-organizer-content-page .tle-organizer-content-status {
  flex: 1 1 180px;
  min-width: 0;
  font-size: .82em;
  opacity: .78;
  overflow-wrap: anywhere;
}
#tle-v3-organizer-content-page .tle-content-confirm {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-confirm > p {
  flex: 1 1 220px;
  min-width: 0;
  margin: 0;
}
#tle-v3-organizer-content-page .tle-content-confirm > .flex-container {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
#tle-v3-organizer-content-page .tle-content-results {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding: 0;
  overscroll-behavior: contain;
}
#tle-v3-organizer-content-page .tle-content-results > details {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 6px 0;
  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 18%));
}
#tle-v3-organizer-content-page .tle-content-results summary { cursor: pointer; }
#tle-v3-organizer-content-page .tle-content-results .tle-v3-resource-row {
  margin: 5px 0;
}
#tle-v3-organizer-content-page .tle-content-matches {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
#tle-v3-organizer-content-page .tle-content-match {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 7px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, currentColor) 14%, transparent);
}
#tle-v3-organizer-content-page .tle-content-match label {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: .82em;
}
#tle-v3-organizer-content-page .tle-content-text {
  overflow-wrap: anywhere;
  font: .8em/1.5 ui-monospace, SFMono-Regular, Consolas, monospace;
  white-space: pre-wrap;
}
#tle-v3-organizer-content-page [hidden] { display: none !important; }
@media (max-width: 1023px) {
  #tle-v3-organizer-content-page {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 48dvh) minmax(0, 1fr);
    gap: 8px;
  }
  #tle-v3-organizer-content-page .tle-content-sidebar {
    padding-right: 0;
    padding-bottom: 8px;
    border-right: 0;
    border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 20%));
  }
  #tle-v3-organizer-content-page .tle-content-sidebar-scroll { padding-right: 4px; }
  #tle-v3-organizer-content-page .tle-content-results-panel { padding-left: 0; }
}
`;

function createNode(doc, tag, className = '', text = '') {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = String(text);
  return node;
}

export function createOrganizerContentPage(options = {}) {
  const { host, signal, scopeState, onBusy = () => {} } = options;
  const doc = host?.hostDocument;
  if (!doc?.createElement || !host || signal?.aborted ||
      typeof host.getOrganizerContentContext !== 'function' ||
      typeof host.getOrganizerContentRuntime !== 'function' ||
      typeof host.getOrganizerContentConfigStore !== 'function') {
    throw new Error('Organizer 内容页缺少已验证的 Core Host Service。');
  }
  if (doc.getElementById(STYLE_ID)) throw new Error('检测到重复的 Organizer 内容页样式。');

  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE;
  (doc.head || doc.documentElement).appendChild(style);

  const element = createNode(doc, 'section');
  element.id = 'tle-v3-organizer-content-page';
  element.classList.add('tle-organizer-findreplace-page');
  element.hidden = true;
  const sidebar = createNode(doc, 'aside', 'tle-content-sidebar');
  sidebar.setAttribute('aria-label', '查找替换控制区');
  const sidebarScroll = createNode(doc, 'div', 'tle-content-sidebar-scroll');
  const searchWrap = createNode(doc, 'label', 'tle-content-field flex1');
  const search = createNode(doc, 'input', 'text_pole flex1');
  search.type = 'search';
  search.size = 1;
  search.placeholder = '查找内容（普通文本）…';
  searchWrap.append(createNode(doc, 'span', 'tle-content-field-label', '查找内容'), search);
  const resultsPanel = createNode(doc, 'main', 'tle-content-results-panel');
  resultsPanel.setAttribute('aria-label', '查找替换结果工作台');
  const resultsHeader = createNode(doc, 'div', 'tle-content-results-header');
  const resultsTitle = createNode(doc, 'strong', 'tle-content-results-title', '检索结果工作台');
  const status = createNode(doc, 'div', 'tle-organizer-content-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  resultsHeader.append(resultsTitle, status);
  const list = createNode(doc, 'div', 'tle-content-results');
  resultsPanel.append(resultsHeader, list);
  element.append(sidebar, resultsPanel);

  let controller = null;
  let inventory = null;
  let reloading = false;
  let activated = false;

  const pageHost = {
    window: host.hostWindow,
    signal,
    search,
    searchWrap,
    list,
    status,
    store: host.getOrganizerContentConfigStore(),
    context: () => host.getOrganizerContentContext(),
    createClient: moduleSignal => createBatchClient(
      { context: () => host.getOrganizerContentContext() },
      host.getOrganizerContentRuntime(),
      moduleSignal,
    ),
    scopeState: () => scopeState(inventory),
    setInventory(value) { inventory = value; },
    render: () => controller?.renderList(),
    lock(value) {
      element.dataset.busy = String(Boolean(value));
      onBusy(Boolean(value));
    },
    node: (tag, className = '', text = '') => createNode(doc, tag, className, text),
    button(text, action) {
      const button = createNode(doc, 'button', 'menu_button_icon', text);
      button.type = 'button';
      button.addEventListener('click', action, { signal });
      return button;
    },
    resourceRow(entry, selection) {
      const row = createNode(doc, 'div', 'tle-v3-resource-row');
      const checkbox = createNode(doc, 'input', 'tle-v3-resource-check');
      checkbox.type = 'checkbox';
      checkbox.checked = selection.checked;
      checkbox.indeterminate = selection.indeterminate;
      checkbox.setAttribute('aria-label', '选择 ' + entry.label + ' 的全部匹配');
      checkbox.addEventListener('click', event => event.stopPropagation(), { signal });
      checkbox.addEventListener('change', () => selection.onSelect(checkbox.checked), { signal });
      const copy = createNode(doc, 'span', 'tle-v3-resource-copy');
      copy.append(
        createNode(doc, 'span', 'tle-v3-resource-name', entry.label || '未命名资源'),
        createNode(doc, 'span', 'tle-v3-resource-detail', selection.detail || ''),
      );
      row.append(checkbox, copy);
      return row;
    },
    saveResume(message) {
      try {
        const value = JSON.stringify({ at: host.hostWindow.Date.now(), message: String(message || '') });
        host.setLegacySessionStorageItem('tle.organizer.content.resume.v1', value);
      } catch {}
    },
    reloading: () => reloading,
    reload() {
      reloading = true;
      host.reloadAfterContentWrite(1800);
    },
    async download(blob, name, kind) {
      if (kind === 'tt') {
        const native = await host.importOrganizerContentHostModule('/scripts/utils.js');
        const result = await native.download(blob, name, 'application/zip', { throwOnFailure: true });
        if (!result?.delivered) throw Error('备份保存未完成。');
        return true;
      }
      const url = host.hostWindow.URL?.createObjectURL?.(blob);
      if (!url) throw Error('当前宿主不支持备份下载。');
      const anchor = createNode(doc, 'a');
      anchor.href = url;
      anchor.download = name;
      doc.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      host.hostWindow.setTimeout(() => host.hostWindow.URL?.revokeObjectURL?.(url), 1000);
      return true;
    },
  };

  controller = new OrganizerContent(pageHost);
  sidebarScroll.append(controller.searchRow, controller.controls);
  sidebar.append(sidebarScroll, controller.backupFooter);
  resultsHeader.append(controller.selectionTools);
  resultsPanel.insertBefore(controller.confirm, list);

  async function activate() {
    if (activated || signal.aborted) return false;
    try {
      await controller.activate();
      if (!controller.loaded) return false;
      activated = true;
      const raw = host.getLegacySessionStorageItem('tle.organizer.content.resume.v1');
      if (raw) {
        try {
          const resume = JSON.parse(raw);
          if (Number.isFinite(resume.at) && host.hostWindow.Date.now() - resume.at < 10 * 60 * 1000 && resume.message) {
            controller.message(resume.message);
          }
        } catch {}
        host.removeLegacySessionStorageItem('tle.organizer.content.resume.v1');
      }
      return true;
    } catch (error) {
      controller.message(error?.message || String(error));
      return false;
    }
  }

  return Object.freeze({
    element,
    activate,
    contextChanged: () => controller.contextChanged(),
    render: () => controller.renderList(),
    dispose() {
      controller.dispose();
      style.remove();
      element.remove();
      return true;
    },
  });
}
