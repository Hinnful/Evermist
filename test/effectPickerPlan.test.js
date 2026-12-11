'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { FXP_TABS, FXP_DAMAGE, fxPickerBlocks } = require('../src/ui/effectPickerPlan');
const { EFFECT_MATERIALS } = require('../src/render/effectMaterials');






test('a built entry is named as its material, on the ground a damage type as its type, and every shipped material shows once', () => {
  const all = FXP_TABS.flatMap(([t]) => fxPickerBlocks(t).flat());
  const built = all.filter(e => e.material && e.material !== 'light');
  const type = Object.fromEntries(FXP_DAMAGE.map(d => [d[0], d[1]]));
  for (const e of built) {
    const r = EFFECT_MATERIALS[e.material];
    assert.strictEqual(e.name, e.tab === 'ground' && r.damage ? type[r.damage] : r.label, e.material);
  }
  assert.deepStrictEqual(built.map(e => e.material).sort(), Object.keys(EFFECT_MATERIALS).sort());
  assert.strictEqual(new Set(all.map(e => e.id)).size, all.length);
});





