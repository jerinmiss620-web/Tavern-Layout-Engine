import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { definition } from '../../../runtime/features/world-info-layout/entry.js';
import { startWorldInfoLayout } from '../../../runtime/features/world-info-layout/index.js';

function createWorldInfoDom() {
  return new JSDOM(
    '<!doctype html><html><head></head><body>' +
      '<div id="WI-SP-button">' +
        '<div id="WorldInfo" class="openDrawer">' +
          '<div id="WIMultiSelector"><select id="world_info" multiple><option value="1" selected>全局书A</option></select></div>' +
          '<select id="world_editor_select"><option value="">--- 选择 ---</option><option value="1">全局书A</option></select>' +
          '<div id="world_popup_entries_list">' +
            '<form class="world_entry_form">' +
              '<div class="inline-drawer">' +
                '<div class="inline-drawer-header">' +
                  '<div class="WIEntryTitleAndStatus"><div class="flex-container flex1"><textarea name="comment">条目一</textarea></div></div>' +
                  '<div class="move_entry_button menu_button">move</div>' +
                  '<div class="duplicate_entry_button menu_button">dup</div>' +
                  '<div class="delete_entry_button menu_button">del</div>' +
                '</div>' +
                '<div class="world_entry_edit">' +
                  '<div class="flex-container">' +
                    '<div name="keywordsAndLogicBlock">' +
                      '<div class="world_entry_form_control keyprimary"><small class="textAlignCenter">主要关键字</small><textarea class="keyprimarytextpole"></textarea><button class="switch_input_type_icon" type="button"></button></div>' +
                      '<div class="world_entry_form_control"><select name="entryLogicType"><option value="0">AND</option></select></div>' +
                      '<div class="world_entry_form_control keysecondary"><textarea name="keysecondary">次要词</textarea></div>' +
                    '</div>' +
                    '<div name="perEntryOverridesBlock">' +
                      '<div class="world_entry_form_control"><input name="scanDepth" value="4"></div>' +
                      '<div class="world_entry_form_control"><select name="caseSensitive"><option value="null">默认</option><option value="true" selected>是</option></select></div>' +
                    '</div>' +
                  '</div>' +
                  '<div name="contentAndCharFilterBlock"><div class="world_entry_form_control"><textarea name="content">正文</textarea></div></div>' +
                  '<div class="flex-container">' +
                    '<div class="flex4"><input name="group" value=""></div>' +
                    '<div class="flex2"><input name="groupWeight" value="100"></div>' +
                    '<div class="flex2"><input name="sticky" value="0"></div>' +
                    '<div class="flex2"><input name="cooldown" value="0"></div>' +
                    '<div class="flex2"><input name="delay" value="0"></div>' +
                  '</div>' +
                  '<div class="flex-container wide100p">' +
                    '<select name="characterFilter" multiple></select>' +
                    '<select name="triggers" multiple></select>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</body></html>',
    { url: 'https://tavern.test/', pretendToBeVisual: true, runScripts: 'outside-only' }
  );
}

test('world-info.layout package defaults to disabled and mounts/restores WorldInfo DOM losslessly', () => {
  assert.equal(definition.id, 'world-info.layout');
  assert.equal(definition.enabledByDefault, false);

  const dom = createWorldInfoDom();
  const { window } = dom;
  const controller = new window.AbortController();
  const stop = definition.init({
    signal: controller.signal,
    services: new Map([['quick-ui', { node: tag => window.document.createElement(tag) }]]),
  });

  const styleEl = window.document.getElementById('squirrel-worldbook-layout-css');
  assert.ok(styleEl, 'injects scoped WorldInfo layout stylesheet');
  const form = window.document.querySelector('form.world_entry_form');
  const edit = window.document.querySelector('.world_entry_edit');
  assert.ok(form.classList.contains('squirrel-wi-header'));
  assert.ok(edit.classList.contains('squirrel-wi-body'));
  assert.ok(form.querySelector('.squirrel-wi-actions-tray .delete_entry_button'));

  const drawers = [...edit.querySelectorAll(':scope > details.squirrel-wi-drawer')];
  assert.equal(drawers.length, 2, 'creates 进阶触发 and 高级选项 drawers');
  // scanDepth=4 + keysecondary="次要词" => 2 active badges in 进阶触发
  assert.equal(drawers[0].querySelector('.squirrel-wi-badge').textContent, '2 项生效');
  // caseSensitive=true => 1 active badge in 高级选项
  assert.equal(drawers[1].querySelector('.squirrel-wi-badge').textContent, '1 项生效');

  // Guard against running simultaneously with legacy standalone script.
  assert.throws(
    () => startWorldInfoLayout(window, new window.AbortController().signal),
    /请先在酒馆助手中停用原/
  );

  // Abort cleanly restores DOM back to SillyTavern's original structure.
  controller.abort();
  assert.equal(typeof stop, 'function');
  assert.equal(window.document.getElementById('squirrel-worldbook-layout-css'), null);
  assert.equal(form.classList.contains('squirrel-wi-header'), false);
  assert.equal(edit.classList.contains('squirrel-wi-body'), false);
  assert.equal(edit.querySelectorAll('details.squirrel-wi-drawer').length, 0);
  assert.ok(form.querySelector('.inline-drawer-header > .delete_entry_button'));
  assert.ok(edit.querySelector('div[name="keywordsAndLogicBlock"] textarea[name="keysecondary"]'));

  dom.window.close();
});
