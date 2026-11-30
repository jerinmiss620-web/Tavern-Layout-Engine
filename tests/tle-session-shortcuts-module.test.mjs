import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(path.join(root, 'modules/src/session-shortcuts.js'), 'utf8');
const { default: createSessionShortcutsModule } = await import('../modules/src/session-shortcuts.js');

function fixture() {
  const html = '<!doctype html><html><body>' +
    '<div class="drawer">' +
      '<button class="drawer-toggle" type="button">扩展</button>' +
      '<div class="drawer-content openDrawer">' +
        '<div id="extensions_settings">' +
          '<div id="tavern_helper">' +
            '<div class="inline-drawer">' +
              '<div class="inline-drawer-toggle">酒馆助手</div>' +
              '<div class="inline-drawer-content" style="display:none">' +
                '<div class="TH-custom-tailwind">' +
                  '<div class="flex flex-col">' +
                    '<div class="version-row">Ver 4.12.2</div>' +
                    '<div class="tabs">' +
                      '<div><span>渲染</span></div>' +
                      '<div><span>脚本</span></div>' +
                      '<div><span>工具</span></div>' +
                      '<div><span>优化</span></div>' +
                      '<div><span>开发</span></div>' +
                    '</div>' +
                    '<div class="script-tab" style="display:none">' +
                      '<div data-container-type="global">' +
                        '<div data-type="script" id="global-script-a"></div>' +
                        '<div data-type="script" id="global-script-b"></div>' +
                      '</div>' +
                      '<div data-container-type="preset">' +
                        '<div data-type="script" id="preset-script-last"></div>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</body></html>';
  const dom = new JSDOM(html, { pretendToBeVisual: true });

  const { window } = dom;
  const doc = window.document;
  const extensionPanel = doc.querySelector('.drawer-content');
  const helper = doc.getElementById('tavern_helper');
  const outerContent = helper.querySelector('.inline-drawer-content');
  const scriptTab = helper.querySelector('.tabs').children[1];
  const scriptPanel = helper.querySelector('.script-tab');
  let extensionOpenCalls = 0;
  let worldbookOpenCalls = 0;
  let scrolledId = null;

  doc.querySelector('.drawer-toggle').addEventListener('click', () => {
    extensionPanel.classList.add('openDrawer');
  });
  helper.querySelector('.inline-drawer-toggle').addEventListener('click', () => {
    outerContent.style.display = 'block';
  });
  scriptTab.addEventListener('click', () => {
    scriptPanel.style.display = 'block';
  });
  for (const node of helper.querySelectorAll('[data-type="script"]')) {
    node.scrollIntoView = () => { scrolledId = node.id; };
  }

  const nativeNavigation = {
    openExtensionsPanel() {
      extensionOpenCalls++;
      extensionPanel.classList.add('openDrawer');
      return true;
    },
    openCharacterWorldBook() {
      worldbookOpenCalls++;
      return true;
    },
  };
  const controller = new window.AbortController();
  const api = createSessionShortcutsModule({
    apiVersion: 2,
    host: { window, document: doc },
    signal: controller.signal,
    services: { get: name => name === 'native-navigation' ? nativeNavigation : null },
  });

  return {
    dom, window, doc, api, controller, nativeNavigation,
    get extensionOpenCalls() { return extensionOpenCalls; },
    get worldbookOpenCalls() { return worldbookOpenCalls; },
    get scrolledId() { return scrolledId; },
  };
}

{
  const test = fixture();
  const result = await test.api.open('tavern-helper');
  assert.equal(test.extensionOpenCalls, 1, 'Tavern Helper shortcut must open the native Extensions drawer');
  assert.equal(test.doc.querySelector('.inline-drawer-content').style.display, 'block',
    'Tavern Helper native collapsible region must be expanded');
  assert.equal(test.doc.querySelector('.script-tab').style.display, 'block',
    'Tavern Helper native Script tab must be selected');
  assert.equal(test.scrolledId, 'preset-script-last',
    'Shortcut must scroll the last visible script into view at the bottom');
  assert.deepEqual({ target: result.target, visibleScripts: result.visibleScripts, scrolled: result.scrolled },
    { target: 'tavern-helper', visibleScripts: 3, scrolled: true });
  assert.equal(test.api.getStatus().navigating, false);
  test.api.destroy();
  assert.equal(test.api.getStatus().destroyed, true);
  test.dom.window.close();
}

{
  const test = fixture();
  const result = await test.api.open('character-worldbook');
  assert.equal(test.worldbookOpenCalls, 1, 'Character worldbook shortcut must reuse the native Core jump');
  assert.deepEqual(result, { target: 'character-worldbook' });
  assert.equal(test.extensionOpenCalls, 0);
  test.dom.window.close();
}

{
  const test = fixture();
  await assert.rejects(test.api.open('off'), /未知的快捷入口目标/);
  test.dom.window.close();
}

{
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const controller = new dom.window.AbortController();
  const api = createSessionShortcutsModule({
    apiVersion: 2,
    host: { window: dom.window, document: dom.window.document },
    signal: controller.signal,
    services: { get: () => ({ openExtensionsPanel: () => false, openCharacterWorldBook: () => false }) },
  });
  await assert.rejects(api.open('tavern-helper'), /未找到原生「扩展」面板/);
  dom.window.close();
}

assert.match(source, /#tavern_helper/);
assert.match(source, /\\.TH-custom-tailwind/);
assert.match(source, /\\[data-container-type\\]/);
assert.match(source, /\\[data-type="script"\\]/);
assert.match(source, /scrollIntoView\\(\\{ block: 'end'/);
assert.doesNotMatch(source, /createElement\\(['"](?:dialog|section)['"]\\)/,
  'Shortcuts must navigate the native UI and must not create another management dialog.');

console.log('TLE Session Shortcuts native extension navigation, Tavern Helper expansion, script-tab selection and end-of-list scrolling passed.');
