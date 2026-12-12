'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { FXP_TABS, FXP_DAMAGE, FXP_GONE, fxPickerBlocks, fxPickerTabOf } = require('../src/ui/effectPickerPlan');
const { EFFECT_MATERIALS } = require('../src/render/effectMaterials');






test('a built entry is named as its material, on Damage as its type, and every listed material shows once', () => {
  const all = FXP_TABS.flatMap(([t]) => fxPickerBlocks(t).flat());
  const built = all.filter(e => e.material && e.material !== 'light');
  const type = Object.fromEntries(FXP_DAMAGE.map(d => [d[0], d[1]]));
  for (const e of built) {
    const r = EFFECT_MATERIALS[e.material];
    assert.strictEqual(e.name, e.tab === 'damage' ? type[r.damage] : r.label, e.material);
  }
  assert.deepStrictEqual(built.map(e => e.material).sort(), Object.keys(EFFECT_MATERIALS).filter(k => !FXP_GONE.includes(k)).sort());
  assert.strictEqual(new Set(all.map(e => e.id)).size, all.length);
  assert.strictEqual(fxPickerBlocks('damage')[0].length, FXP_DAMAGE.length);
  assert.strictEqual(fxPickerTabOf('thundercloud'), 'clouds');
});





