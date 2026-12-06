'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { FXP_TABS, fxPickerBlocks } = require('../src/ui/effectPickerPlan');
const { EFFECT_MATERIALS } = require('../src/render/effectMaterials');






test('a built entry is named as its material, and every shipped material shows once', () => {
  const all = FXP_TABS.flatMap(([t]) => fxPickerBlocks(t).flat());
  const built = all.filter(e => e.material && e.material !== 'light');
  for (const e of built) assert.strictEqual(e.name, EFFECT_MATERIALS[e.material].label, e.material);
  assert.deepStrictEqual(built.map(e => e.material).sort(), Object.keys(EFFECT_MATERIALS).sort());
  assert.strictEqual(new Set(all.map(e => e.id)).size, all.length);
});





