import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../../../runtime/features/navigation/index.js', import.meta.url), 'utf8');

test('TLE disables only Tavern native drawer motion while the side rail owns drawer placement', () => {
  const selector = 'body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer > .drawer-content {';
  const start = source.indexOf(selector);
  assert.notEqual(start, -1, 'the native drawer motion override must be present in Navigation CSS');
  const end = source.indexOf('}', start);
  assert.ok(end > start, 'the native drawer motion override must be a complete CSS rule');
  const rule = source.slice(start, end + 1);

  assert.ok(rule.includes('animation: none !important;'),
    'the host hide-scroll opening animation must not run before TLE repositions the drawer');
  assert.ok(rule.includes('transition: none !important;'),
    'the host height/display transition must not run in the original downward layout');
  assert.ok(rule.includes('transition-behavior: normal !important;'),
    'allow-discrete must not re-enable a host display transition');
  assert.ok(rule.includes('#top-settings-holder#top-settings-holder > .drawer > .drawer-content'),
    'the override must be limited to Tavern native drawers under the original settings holder');
  assert.equal(rule.includes('#tle-control-panel'), false,
    'TLE-owned Engine Hub drawers must retain their own presentation');
});
