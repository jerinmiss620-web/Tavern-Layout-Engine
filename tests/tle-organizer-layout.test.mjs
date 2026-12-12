import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isNonMainBranch } from './helpers/core-test-context.mjs';

const source = isNonMainBranch()
    ? (await import('../runtime/features/organizer/resource-styles.js')).ORGANIZER_RESOURCE_STYLE
    : fs.readFileSync('development/organizer/TLE.js', 'utf8');
const companion = fs.readFileSync(isNonMainBranch()
    ? 'runtime/features/session-companion/index.js'
    : 'modules/src/session-companion.js', 'utf8');

test('Organizer find/replace does not create a nested scrolling controls viewport', () => {
    if (isNonMainBranch()) {
        const page = fs.readFileSync('runtime/features/organizer/content/page.js','utf8');
        assert.match(page,/\.tle-content-sidebar-scroll\s*\{[^}]*overflow-y:\s*auto/);
        assert.match(page,/\.tle-content-controls\s*\{[^}]*flex:\s*0 0 auto/);
        const controls = page.match(/\.tle-content-controls\s*\{([^}]*)\}/)[1];
        assert.doesNotMatch(controls,/overflow\s*:\s*(auto|scroll)|max-height/);
        assert.match(page,/\.tle-content-results\s*\{[^}]*overflow:\s*auto/);
        assert.match(page,/\.tle-content-scope-control\s*\{[^}]*display:\s*grid/);
        return;
    }
    const start = source.indexOf('#tle-organizer-panel .tle-organizer-findreplace-page {');
    const end = source.indexOf('.tle-worldbook-filter-bar {', start);
    assert.ok(start >= 0 && end > start, 'find/replace layout rules exist');
    const css = source.slice(start, end);
    assert.match(css, /\.tle-content-controls\s*\{[^}]*overflow:\s*visible/s);
    assert.doesNotMatch(css, /max-height:\s*min\(42vh,\s*360px\)/);
    assert.match(css, /\.tle-content-result-list\s*\{[^}]*overflow:\s*auto/s);
    assert.match(css, /\.tle-content-action-row/);
    assert.match(css, /\.tle-content-scope-select/);
});

test('Organizer mobile heading reads title, page tabs, then tools', () => {
    const findReplaceStart = source.indexOf('#tle-organizer-panel .tle-organizer-findreplace-page {');
    const afterBase = source.indexOf('.tle-worldbook-filter-bar {', findReplaceStart);
    const start = source.indexOf('@media (max-width: 700px)', afterBase);
    const end = source.indexOf('.tle-quick-manager .tle-quick-heading {', start);
    assert.ok(start >= 0 && end > start, 'mobile heading rules exist');
    const css = source.slice(start, end);
    assert.match(css, /\.tle-search-heading-copy\s*\{\s*order:\s*0;/);
    assert.match(css, /\.tle-organizer-tabs\s*\{\s*order:\s*1;/);
    assert.match(css, /\.tle-search-heading-tools\s*\{\s*order:\s*2;/);
});

test('Companion plan default/apply actions are mounted in the title row', () => {
    const start = companion.indexOf('  function companionRefreshList(');
    const end = companion.indexOf('  function companionBuildWorldInfoPicker(', start);
    assert.ok(start >= 0 && end > start, 'companion plan renderer exists');
    const renderer = companion.slice(start, end);
    assert.match(renderer, /const headingRow = quickUI\.node\('div', 'tle-companion-heading-row'\)/);
    assert.match(renderer, /headingRow\.append\(titleRow, controls\)/);
    assert.match(renderer, /summary\.append\(headingRow\)/);
    assert.match(renderer, /row\.append\(summary\)/);
    assert.doesNotMatch(renderer, /row\.append\(summary,\s*controls\)/);
    assert.match(companion, /\.tle-companion-heading-row > \.tle-companion-actions/);
});
