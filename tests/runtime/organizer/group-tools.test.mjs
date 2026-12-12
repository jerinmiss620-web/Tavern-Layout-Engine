import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoGroupResources,
  convertThemeManagerGroups,
  createStableResourceGroupId,
  inferResourceGroupPrefix,
} from '../../../runtime/features/organizer/group-tools.js';

test('Organizer auto grouping applies keywords first and never overwrites existing assignments', () => {
  const groups = [
    { id: 'keyword', name: '收藏项', keyword: 'favorite', icon: '★', collapsed: false },
    { id: 'creator', name: 'Creator', keyword: '', icon: '', collapsed: false },
  ];
  const assignments = { manual: 'creator', 'manual-keyword': 'creator' };
  const entries = [
    { key: 'manual', label: '[Creator] Manual' },
    { key: 'creator-new', label: '[Creator] New' },
    { key: 'keyword-new', label: 'favorite wallpaper' },
    { key: 'manual-keyword', label: 'favorite manual' },
    { key: 'maker-one', label: '(Maker) One' },
    { key: 'maker-two', label: '(Maker) Two' },
  ];
  const result = autoGroupResources({
    groups, assignments, entries,
    createId: (name, currentGroups) => createStableResourceGroupId(name, currentGroups),
  });
  assert.equal(result.stats.keywordMoved, 1);
  assert.equal(result.stats.created, 1);
  assert.equal(result.assignments.manual, 'creator');
  assert.equal(result.assignments['manual-keyword'], 'creator');
  assert.equal(result.assignments['creator-new'], 'creator');
  assert.equal(result.assignments['keyword-new'], 'keyword');
  const maker = result.groups.find(group => group.name === 'Maker');
  assert.ok(maker);
  assert.equal(result.assignments['maker-one'], maker.id);
  assert.equal(result.assignments['maker-two'], maker.id);
  assert.equal(assignments.manual, 'creator', 'input assignments remain immutable');
  const repeated = autoGroupResources({
    groups: result.groups, assignments: result.assignments, entries,
    createId: (name, currentGroups) => createStableResourceGroupId(name, currentGroups),
  });
  assert.equal(repeated.stats.keywordMoved, 0);
  assert.equal(repeated.stats.created, 0);
  assert.equal(repeated.stats.moved, 0);
});

test('Organizer prefix recognition and inferred IDs are deterministic across bracket styles', () => {
  assert.equal(inferResourceGroupPrefix('[Studio] Theme A'), 'Studio');
  assert.equal(inferResourceGroupPrefix('【Studio】 Theme B'), 'Studio');
  assert.equal(inferResourceGroupPrefix('（Studio） Theme C'), 'Studio');
  const entries = [{ key: 'a', label: '【Studio】 Theme A' }, { key: 'b', label: '【Studio】 Theme B' }];
  const run = () => autoGroupResources({
    groups: [], assignments: {}, entries,
    createId: (name, currentGroups) => createStableResourceGroupId(name, currentGroups),
  });
  const first = run(), second = run();
  assert.equal(first.groups[0].id, second.groups[0].id);
  assert.equal(first.assignments.a, first.assignments.b);
});

test('Theme Manager Lite v2 conversion validates and preserves unmapped theme names', () => {
  const source = {
    version: 2, enabled: true,
    groups: [{ id: 'favorites', name: '收藏', icon: '✦', keyword: 'Cloudy', collapsed: false }],
    map: { Cloudy: 'favorites', 'Not Installed': 'favorites' },
  };
  const result = convertThemeManagerGroups(source);
  assert.equal(result.groups.length, 1);
  assert.equal(result.assignments[JSON.stringify(['themes', 'Cloudy'])], 'favorites');
  assert.equal(result.assignments[JSON.stringify(['themes', 'Not Installed'])], 'favorites');
  assert.throws(() => convertThemeManagerGroups({ ...source, groups: [
    { id: 'a', name: '重复' }, { id: 'b', name: '重复' },
  ] }), /无效、重复/);
  assert.throws(() => convertThemeManagerGroups({ ...source, map: { Cloudy: 'missing' } }), /无效的主题分组归属/);
  assert.equal(source.map.Cloudy, 'favorites', 'conversion must not mutate Theme Manager Lite source data');
});

test('Theme Manager Lite v2 conversion preserves Stable 0.3.369 case-sensitive names and exact theme keys', () => {
  const source = {
    version: 2, enabled: true,
    groups: [
      { id: 'upper', name: 'Favorites', icon: '★' },
      { id: 'lower', name: 'favorites', icon: '☆' },
    ],
    map: { ' Cloudy ': 'upper', Cloudy: 'lower' },
  };
  const result = convertThemeManagerGroups(source);
  assert.equal(result.groups.length, 2,
    'group names differing only by case remain distinct as in Stable Core 0.3.369');
  assert.equal(result.assignments[JSON.stringify(['themes', ' Cloudy '])], 'upper',
    'theme resource names are preserved exactly, including whitespace');
  assert.equal(result.assignments[JSON.stringify(['themes', 'Cloudy'])], 'lower');
  assert.deepEqual(source.map, { ' Cloudy ': 'upper', Cloudy: 'lower' },
    'conversion must not mutate the source map');
});

test('Organizer auto grouping does not create a prefix group for a single matching resource', () => {
  const result = autoGroupResources({
    groups: [],
    assignments: {},
    entries: [{ key: 'single', label: '[Solo] One resource' }],
    createId: (name, currentGroups) => createStableResourceGroupId(name, currentGroups),
  });
  assert.deepEqual(result.groups, []);
  assert.deepEqual(result.assignments, {});
  assert.equal(result.stats.candidates, 0);
  assert.equal(result.stats.created, 0);
  assert.equal(result.stats.moved, 0);
});
