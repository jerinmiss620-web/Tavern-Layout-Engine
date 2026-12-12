import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTLEChatScrollBottomEngine } from '../../../runtime/features/chat-scroll-bottom/engine.js';

test('Scroll Bottom engine exposes the preserved API version and idempotent start/teardown contract', () => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>' +
    '<main id="chat"><div class="mes">message</div></main>' +
    '<section id="form_sheld"></section></body></html>',
    { url: 'https://scroll-bottom-engine.test/', pretendToBeVisual: true },
  );
  const { window: win } = dom;
  const doc = win.document;
  const engine = createTLEChatScrollBottomEngine(win, doc, { enabled: false });

  assert.equal(engine.version, '1.0.1');
  assert.equal(engine.start(), true);
  assert.equal(engine.start(), false, 'repeated start on a disabled engine reports no active refresh');
  assert.equal(doc.getElementById('tle-scroll-bottom'), null);
  assert.equal(doc.getElementById('tle-chat-scroll-bottom-style'), null);

  assert.equal(engine.setEnabled(true), true);
  assert.ok(doc.getElementById('tle-scroll-bottom'));
  assert.ok(doc.getElementById('tle-chat-scroll-bottom-style'));
  assert.equal(engine.destroy(), true);
  assert.equal(engine.destroy(), false, 'destroy must be idempotent');
  assert.equal(engine.setEnabled(false), false, 'a destroyed engine cannot be re-enabled');
  assert.equal(doc.getElementById('tle-scroll-bottom'), null);
  assert.equal(doc.getElementById('tle-chat-scroll-bottom-style'), null);
  dom.window.close();
});
