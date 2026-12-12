import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../runtime/core/engine-panel.js', import.meta.url), 'utf8');
const companion = readFileSync(new URL('../modules/src/session-companion.js', import.meta.url), 'utf8');

test('Companion plan preview is structured into labeled fields, not a prose summary', () => {
    const start = companion.indexOf('  function companionPlanPreview(plan, role) {');
    const end = companion.indexOf('  function companionTextButton(', start);
    assert.ok(start >= 0 && end > start, 'structured preview renderer exists');
    const helper = companion.slice(start, end);
    assert.match(helper, /tle-companion-preview/);
    assert.match(helper, /tle-companion-preview-label/);
    assert.match(helper, /tle-companion-preview-value/);
    assert.match(helper, /field\.id === 'worldInfo'/);
    assert.match(helper, /field\.id === 'promptEntries'/);
    assert.match(helper, /byRole\?\.\[role\?\.key\]/);
    assert.match(helper, /空方案/);
    assert.doesNotMatch(companion, /companionPlanDetails\(/);
    assert.equal((companion.match(/\.append\(companionPlanPreview\(plan, role\)\)/g) || []).length, 2,
        'chat plan list and plan manager must share the same preview renderer');
});

test('Companion preview uses a compact responsive grid and gives World Info a full row', () => {
    assert.match(companion, /\.tle-companion-preview\s*\{[^}]*display:\s*grid/s);
    assert.match(companion, /\.tle-companion-preview\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit/s);
    assert.match(companion, /\.tle-companion-preview-item\.is-world-info\s*\{\s*grid-column:\s*1\s*\/\s*-1;/);
    assert.match(companion, /\.tle-companion-preview-value\s*\{[^}]*overflow-wrap:\s*anywhere/s);
});

test('All engine update actions inherit the native Tavern menu_button class', () => {

    const start = source.indexOf("const updateActions = makeNode(hostDocument, 'div', 'tle-v3-engine-panel-update-actions tle-version-meta');");
    const end = source.indexOf('updateGrid.append(updatePolicy, updateStatus, updateActions', start);
    assert.ok(start >= 0 && end > start, 'Core v3 engine update button group exists');
    const group = source.slice(start, end);
    const actions = ['check-core', 'install-core', 'adopt-current',
        'rollback', 'check-loader', 'install-loader'];
    for (const action of actions) {
        assert.ok(group.includes("['" + action + "'"),
            'missing Core v3 update action: ' + action);
    }
    assert.ok(group.includes("makeNode(hostDocument, 'button', 'menu_button tle-action', labelText)"),
        'all generated Core v3 update actions must use Tavern menu_button');
    assert.ok(group.includes("makeNode(hostDocument, 'button', 'menu_button', '查看更新内容')"),
        'the release notes button inherits the native menu_button style');

});

test('Engine version metadata retains the Stable no-wrap rule without changing parent flex layout', () => {
    assert.ok(source.includes('[data-tle-quick-panel] .menu_button,'));
    assert.ok(source.includes('${tleSurfaceSelector} .menu_button,'));
    assert.ok(source.includes('white-space: nowrap;'));
    assert.doesNotMatch(source, /#tle-control-panel \.tle-version-meta > button \{ white-space: nowrap; \}/);
    assert.doesNotMatch(source, /flex-flow:\s*row nowrap\s*!important;/);

});
