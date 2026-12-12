import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const source = readFileSync(new URL('../../../runtime/core/engine-panel.js', import.meta.url), 'utf8');
const start = source.indexOf('function makeInlineDrawer(');
const end = source.indexOf('\nexport function createEnginePanelUI', start);
assert.ok(start >= 0 && end > start, 'Engine Hub must expose its native inline-drawer factory.');

function makeNode(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

const sandbox = { makeNode };
vm.runInNewContext(
  source.slice(start, end) + '\nglobalThis.makeInlineDrawer = makeInlineDrawer;',
  sandbox,
);
const makeInlineDrawer = sandbox.makeInlineDrawer;

test('Engine Hub inline drawers delegate pointer clicks to Tavern and retain one keyboard fallback', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://tavern.test/',
    pretendToBeVisual: true,
  });
  const { document } = dom.window;
  let nativeClickCalls = 0;
  let bubbledKeydownCalls = 0;

  // Model Tavern's document-level handler for .inline-drawer-toggle.
  document.addEventListener('click', event => {
    const heading = event.target.closest?.('.inline-drawer-toggle');
    if (!heading) return;
    const content = heading.nextElementSibling;
    if (!content?.classList.contains('inline-drawer-content')) return;
    nativeClickCalls++;
    const open = content.style.display !== 'block';
    content.style.display = open ? 'block' : 'none';
    heading.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('keydown', () => { bubbledKeydownCalls++; });

  const title = document.createElement('span');
  title.textContent = 'Engine Hub section';
  const fold = makeInlineDrawer(document, 'test-engine-fold', title, false);
  document.body.appendChild(fold.drawer);

  assert.equal(fold.heading.classList.contains('inline-drawer-toggle'), true);
  assert.equal(fold.content.classList.contains('inline-drawer-content'), true);
  assert.equal(fold.content.style.display, 'none');

  for (const expected of ['block', 'none', 'block']) {
    fold.heading.click();
    assert.equal(fold.content.style.display, expected,
      'one pointer click must produce exactly one native open/close transition');
    assert.equal(fold.heading.getAttribute('aria-expanded'), String(expected === 'block'));
  }
  assert.equal(nativeClickCalls, 3,
    'Tavern receives each pointer click once; Engine Hub must not register a competing click handler');

  const enter = new dom.window.KeyboardEvent('keydown', {
    key: 'Enter', bubbles: true, cancelable: true,
  });
  fold.heading.dispatchEvent(enter);
  assert.equal(enter.defaultPrevented, true);
  assert.equal(fold.content.style.display, 'none',
    'Enter must continue to toggle the fold when the native pointer handler is not involved');
  assert.equal(bubbledKeydownCalls, 0,
    'the local keyboard fallback must not also reach a document-level keyboard delegate');

  const space = new dom.window.KeyboardEvent('keydown', {
    key: ' ', bubbles: true, cancelable: true,
  });
  fold.heading.dispatchEvent(space);
  assert.equal(space.defaultPrevented, true);
  assert.equal(fold.content.style.display, 'block');
  assert.equal(bubbledKeydownCalls, 0);

  assert.equal(fold.setOpen(false), false);
  assert.equal(fold.content.style.display, 'none');
  assert.equal(fold.setOpen(true), true);
  assert.equal(fold.content.style.display, 'block');

  dom.window.close();
});
