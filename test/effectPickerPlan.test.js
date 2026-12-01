'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { FXP_TABS, fxPickerBlocks, fxPickerTabOf, fxPickerSearch, fxPickerCells, fxPickerGlyph } = require('../src/ui/effectPickerPlan');
const { EFFECT_MATERIALS } = require('../src/render/effectMaterials');
const { RU } = require('../src/i18n/ru');

const DAMAGE = ['Fire', 'Cold', 'Lightning', 'Thunder', 'Acid', 'Poison', 'Necrotic', 'Radiant', 'Force', 'Psychic',
  'Bludgeoning', 'Piercing', 'Slashing'];
const names = list => list.map(e => e.name);

test('three tabs in order', () => {
  assert.deepStrictEqual(FXP_TABS.map(t => t[0]), ['ground', 'air', 'marks']);
});

test('on the ground: the 13 damage types in the DM order, then the five ground effects', () => {
  const [dmg, other] = fxPickerBlocks('ground');
  assert.deepStrictEqual(names(dmg), DAMAGE);
  assert.deepStrictEqual(names(other), ['Tentacles', 'Thorns', 'Web', 'Grease', 'Difficult terrain']);
  assert.deepStrictEqual(dmg.filter(e => e.material).map(e => e.material), ['fire', 'ice', 'acid', 'radiant']);
  assert.ok(other.every(e => e.material));
});

test('in the air: the 13 types, then Fog, Darkness and Smoke, only Poison built among the types', () => {
  const [dmg, other] = fxPickerBlocks('air');
  assert.deepStrictEqual(names(dmg), DAMAGE);
  assert.deepStrictEqual(dmg.filter(e => e.material).map(e => e.material), ['poisoncloud']);
  assert.deepStrictEqual(names(other), ['Fog', 'Darkness', 'Smoke']);
  assert.deepStrictEqual(other.map(e => e.material), ['fogcloud', 'darkness', null]);
});

test('marks: Area and Light, one block', () => {
  const blocks = fxPickerBlocks('marks');
  assert.strictEqual(blocks.length, 1);
  assert.deepStrictEqual(blocks[0].map(e => [e.name, e.material]), [['Area', 'area'], ['Light', 'light']]);
});

test('a built entry is named as its material, and every shipped material shows once', () => {
  const all = FXP_TABS.flatMap(([t]) => fxPickerBlocks(t).flat());
  const built = all.filter(e => e.material && e.material !== 'light');
  for (const e of built) assert.strictEqual(e.name, EFFECT_MATERIALS[e.material].label, e.material);
  assert.deepStrictEqual(built.map(e => e.material).sort(), Object.keys(EFFECT_MATERIALS).sort());
  assert.strictEqual(new Set(all.map(e => e.id)).size, all.length);
});

test('an entry not built has its own colour and a line glyph, and no material', () => {
  const coming = FXP_TABS.flatMap(([t]) => fxPickerBlocks(t).flat()).filter(e => !e.material);
  assert.strictEqual(coming.length, 9 + 12 + 1);
  for (const e of coming) {
    assert.match(e.color, /^#[0-9a-f]{6}$/i, e.id);
    assert.match(e.glyph, /^<svg [^>]*fill="none" stroke="currentColor"/, e.id);
    assert.doesNotMatch(e.glyph, /url\(|Gradient/, e.id);
  }
  assert.match(fxPickerGlyph('ground', 'poison'), /viewBox="0 0.55 24 24"/);
  assert.match(fxPickerGlyph('air', 'fire'), /<path d="M6.5 18.2h10.5/);
});

test('the tab of a material', () => {
  assert.strictEqual(fxPickerTabOf('ice'), 'ground');
  assert.strictEqual(fxPickerTabOf('terrain'), 'ground');
  assert.strictEqual(fxPickerTabOf('poisoncloud'), 'air');
  assert.strictEqual(fxPickerTabOf('darkness'), 'air');
  assert.strictEqual(fxPickerTabOf('light'), 'marks');
  assert.strictEqual(fxPickerTabOf('area'), 'marks');
  assert.strictEqual(fxPickerTabOf('lava'), 'ground');
});

test('search runs across every tab, grouped by tab, in English or as translated', () => {
  const tr = e => RU[e.say] || e.name;
  const ru = fxPickerSearch('огонь', tr);
  assert.deepStrictEqual(ru.map(g => g.tab), ['ground', 'air']);
  assert.deepStrictEqual(ru.map(g => g.entries.map(e => e.id)), [['fire'], ['air-fire']]);
  assert.deepStrictEqual(fxPickerSearch(' FIRE ').map(g => g.entries.map(e => e.id)), [['fire'], ['air-fire']]);
  assert.deepStrictEqual(fxPickerSearch('light').map(g => [g.tab, g.entries.map(e => e.id)]),
    [['ground', ['ground-lightning']], ['air', ['air-lightning']], ['marks', ['light']]]);
  assert.deepStrictEqual(fxPickerSearch('звук', tr).map(g => g.entries.map(e => e.id)), [['ground-thunder'], ['air-thunder']]);
  assert.deepStrictEqual(fxPickerSearch('гром', tr), []);
  assert.deepStrictEqual(fxPickerSearch(''), []);
  assert.deepStrictEqual(fxPickerSearch('zzz'), []);
});

test('cells: two columns top to bottom per block, a blank row between blocks', () => {
  const cells = fxPickerCells('ground', '');
  const rows = cells.filter(c => c.kind === 'row');
  const at = id => { const c = rows.find(x => x.entry.id === id); return [c.col, c.row]; };
  assert.deepStrictEqual(at('fire'), [1, 1]);
  assert.deepStrictEqual(at('ground-slashing'), [2, 6]);
  assert.deepStrictEqual(at('ground-necrotic'), [1, 7]);
  assert.deepStrictEqual(at('radiant'), [2, 1]);
  assert.deepStrictEqual(cells.filter(c => c.kind === 'gap'), [{ kind: 'gap', row: 8 }]);
  assert.deepStrictEqual(at('tentacles'), [1, 9]);
  assert.deepStrictEqual(at('grease'), [2, 9]);
  assert.deepStrictEqual(at('terrain'), [2, 10]);
  assert.deepStrictEqual(fxPickerCells('marks', '').map(c => [c.kind, c.col, c.row]), [['row', 1, 1], ['row', 2, 1]]);
});

test('cells for a query: each tab under its heading, no gap', () => {
  const cells = fxPickerCells('marks', 'fire');
  assert.deepStrictEqual(cells.map(c => [c.kind, c.tab || c.entry.id, c.row]),
    [['head', 'ground', 1], ['row', 'fire', 2], ['head', 'air', 3], ['row', 'air-fire', 4]]);
  assert.deepStrictEqual(fxPickerCells('ground', 'zzz'), []);
});
