'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { EFFECT_MATERIALS } = require('../src/render/effectMaterials');












test('a material this release does not know, as the previous release reads ice, burns as fire', () => {
  const { effectMaterial } = require('../src/render/effectMaterials');
  assert.strictEqual(effectMaterial('quicksand'), EFFECT_MATERIALS.fire);
  assert.strictEqual(effectMaterial(undefined), EFFECT_MATERIALS.fire);
});

test('a shape crossing between effects and lights keeps its outline and stores as the list it lands in', () => {
  const { shapeAsLight, shapeAsEffect } = require('../src/render/effectMaterials');
  const verts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
  const holes = [[{ x: 2, y: 2 }, { x: 4, y: 2 }, { x: 4, y: 4 }]];
  const fx = { id: 7, uid: 'u1', vertices: verts, holes, cornerRadius: 3, cornerRadii: [1, 2, 3], material: 'acid', name: 'Acid 7',
               preset: { kind: 'square', s: 10 } };
  const light = shapeAsLight(fx);
  assert.deepStrictEqual(light, { id: 7, vertices: verts, holes, cornerRadius: 3, cornerRadii: [1, 2, 3],
                                  preset: { kind: 'square', s: 10 }, light: true });
  const back = shapeAsEffect(light, 'fire');
  assert.deepStrictEqual(back, { id: 7, vertices: verts, holes, cornerRadius: 3, cornerRadii: [1, 2, 3],
                                 preset: { kind: 'square', s: 10 }, material: 'fire' });
  assert.strictEqual(shapeAsEffect({ id: 2, vertices: verts, light: true }, 'nonsense').material, 'fire');
});


test('every material and Light carry their glyph, name and picker place, and Claude offers exactly the listed materials', () => {
  const { EFFECT_LIGHT } = require('../src/render/effectMaterials');
  const { FXP_DAMAGE, FXP_GONE } = require('../src/ui/effectPickerPlan');
  const fs = require('fs'), path = require('path');
  const ruSrc = fs.readFileSync(path.join(__dirname, '../src/i18n/ru.js'), 'utf8');
  const { RU } = new Function(ruSrc + '\nreturn { RU };')();
  const tabs = ['ground', 'air', 'marks'], types = FXP_DAMAGE.map(d => d[0]), places = new Set();
  for (const [key, r] of [...Object.entries(EFFECT_MATERIALS), ['light', EFFECT_LIGHT]]) {
    assert.match(String(r.glyph), /^<svg [^>]*viewBox="[-\d.]+ [-\d.]+ 24 24"[^>]*>.+<\/svg>$/, key + ' has no glyph');
    assert.ok(r.label && RU[r.say || r.label], key + ' has no name with a Russian entry in ru.js');
    assert.ok(tabs.includes(r.tab), key + ' has no picker tab');
    const place = r.tab + ' ' + (r.damage ? r.damage : r.at);
    assert.ok(r.damage ? r.tab !== 'marks' && types.includes(r.damage) : Number.isFinite(r.at), key + ' has neither a damage type nor a place');
    assert.ok(!places.has(place), key + ' takes the picker place of another effect: ' + place);
    places.add(place);
  }
  const shim = fs.readFileSync(path.join(__dirname, '..', 'electron', 'mcpShim.js'), 'utf8').split('\n');
  const labels = Object.entries(EFFECT_MATERIALS).filter(([k]) => !FXP_GONE.includes(k)).map(([, r]) => r.label).sort();
  for (const tool of ['create_effect', 'edit_effect']) {
    const at = shim.findIndex(l => l.includes("name: '" + tool + "'"));
    const m = shim.slice(at, at + 2).join('\n').match(/material: \{ type: 'string', enum: \[([^\]]*)\]/);
    assert.ok(m, tool + ' has no material enum');
    assert.deepStrictEqual(m[1].match(/'[^']*'/g).map(s => s.slice(1, -1)).sort(), labels, tool + "'s material enum differs from the records");
  }
});

test('a material with no glyph, or one this release does not know, shows a plain glyph and never throws', () => {
  const { effectGlyph } = require('../src/render/effectMaterials');
  const saved = EFFECT_MATERIALS.web.glyph;
  delete EFFECT_MATERIALS.web.glyph;
  try { assert.match(effectGlyph('web'), /^<svg /); } finally { EFFECT_MATERIALS.web.glyph = saved; }
  assert.match(effectGlyph('nonsense'), /^<svg /);
});
