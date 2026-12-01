'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { EFFECT_MATERIALS, effectEdgeColor, effectEdgeRgb } = require('../src/render/effectMaterials');

test('every material carries its own outline colour', () => {
  for (const name of Object.keys(EFFECT_MATERIALS)) assert.match(effectEdgeColor(name), /^#[0-9a-f]{6}$/i, name);
});

test('acid previews in its own colour, not the fire orange', () => {
  assert.notStrictEqual(effectEdgeColor('acid'), effectEdgeColor('fire'));
  assert.notStrictEqual(effectEdgeRgb('acid'), effectEdgeRgb('fire'));
  assert.strictEqual(effectEdgeRgb('fire'), '255,138,61');
  assert.strictEqual(effectEdgeRgb('acid'), '216,240,64');
});

test('an unknown material previews as fire', () => {
  assert.strictEqual(effectEdgeRgb('lava'), effectEdgeRgb('fire'));
});

test('each material has a kind, a base or layer, and the label the DM sees', () => {
  const { effectMaterial } = require('../src/render/effectMaterials');
  const got = Object.fromEntries(Object.entries(EFFECT_MATERIALS).map(([k, m]) => [k, [m.kind, m.base || null, m.layer || null, m.label]]));
  assert.deepStrictEqual(got, {
    fire: ['template', 'flame', null, 'Fire'], acid: ['template', 'flame', null, 'Acid'], area: ['ward', null, null, 'Area'],
    terrain: ['template', 'surface', null, 'Difficult terrain'], ice: ['template', 'surface', null, 'Cold'], web: ['orbweb', null, null, 'Web'],
    grease: ['template', 'surface', null, 'Grease'], radiant: ['template', 'surface', null, 'Radiant'],
    tentacles: ['template', 'surface', 'tentacles', 'Tentacles'], thorns: ['template', 'surface', 'thorns', 'Thorns'],
    darkness: ['template', 'cloud', null, 'Darkness'], fogcloud: ['template', 'cloud', null, 'Fog'],
    poisoncloud: ['template', 'cloud', null, 'Poison'],
  });
  assert.strictEqual(effectMaterial('lava').label, 'Fire');
});

test('area and difficult terrain have their own outline colours', () => {
  assert.strictEqual(effectEdgeColor('area'), '#ffd173');
  assert.strictEqual(effectEdgeColor('terrain'), '#e0bf8a');
});

test('every material has a kind, a label, one colour for edge and grid, and a palette group', () => {
  for (const [name, m] of Object.entries(EFFECT_MATERIALS)) {
    assert.ok(m.kind && m.label, name);
    assert.match(m.edge, /^#[0-9a-f]{6}$/i, name);
    assert.strictEqual(m.grid, m.edge, name);
    assert.ok(['ground', 'cloud', 'marks'].includes(m.group), name);
  }
  assert.deepStrictEqual(EFFECT_MATERIALS.area.tint, [1, 0.82, 0.45]);
});

test('the four round 4 materials carry the colours picked for them', () => {
  assert.strictEqual(effectEdgeColor('darkness'), '#a57cff');
  assert.strictEqual(effectEdgeColor('ice'), '#4d9ef5');
  assert.strictEqual(effectEdgeColor('web'), '#ece8dc');
  assert.strictEqual(effectEdgeColor('grease'), '#dca04a');
  assert.strictEqual(EFFECT_MATERIALS.darkness.group, 'cloud');
});

test('fog cloud is a pale blue cloud after darkness', () => {
  assert.strictEqual(effectEdgeColor('fogcloud'), '#d8e6f6');
  assert.strictEqual(EFFECT_MATERIALS.fogcloud.grid, '#d8e6f6');
  assert.strictEqual(EFFECT_MATERIALS.fogcloud.group, 'cloud');
  const keys = Object.keys(EFFECT_MATERIALS);
  assert.strictEqual(keys.indexOf('fogcloud'), keys.indexOf('darkness') + 1);
});

test('poison cloud is a green cloud after fog cloud, one colour for edge and grid', () => {
  assert.strictEqual(effectEdgeColor('poisoncloud'), '#8fe060');
  assert.strictEqual(EFFECT_MATERIALS.poisoncloud.grid, '#8fe060');
  assert.strictEqual(EFFECT_MATERIALS.poisoncloud.group, 'cloud');
  const keys = Object.keys(EFFECT_MATERIALS);
  assert.strictEqual(keys.indexOf('poisoncloud'), keys.indexOf('fogcloud') + 1);
});

test('radiant ground and tentacles are ground after grease, one colour for edge and grid', () => {
  assert.strictEqual(effectEdgeColor('radiant'), '#fff2c6');
  assert.strictEqual(effectEdgeColor('tentacles'), '#e6669e');
  assert.strictEqual(EFFECT_MATERIALS.radiant.group, 'ground');
  assert.strictEqual(EFFECT_MATERIALS.tentacles.group, 'ground');
  const keys = Object.keys(EFFECT_MATERIALS);
  assert.strictEqual(keys.indexOf('radiant'), keys.indexOf('grease') + 1);
  assert.strictEqual(keys.indexOf('tentacles'), keys.indexOf('radiant') + 1);
});

test('thorns are ground after tentacles, one briar red for edge and grid', () => {
  assert.strictEqual(effectEdgeColor('thorns'), '#d0563f');
  assert.strictEqual(EFFECT_MATERIALS.thorns.grid, '#d0563f');
  assert.strictEqual(EFFECT_MATERIALS.thorns.group, 'ground');
  const keys = Object.keys(EFFECT_MATERIALS);
  assert.strictEqual(keys.indexOf('thorns'), keys.indexOf('tentacles') + 1);
});

test('a material this release does not know, as the previous release reads ice, burns as fire', () => {
  const { effectMaterial } = require('../src/render/effectMaterials');
  assert.strictEqual(effectMaterial('poison'), EFFECT_MATERIALS.fire);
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
                                 preset: { kind: 'square', s: 10 }, material: 'fire', name: 'Fire 7' });
  assert.strictEqual(shapeAsEffect({ id: 2, vertices: verts, light: true }, 'nonsense').material, 'fire');
});

test('a renamed material keeps its key and its old names, English and Russian', () => {
  const want = { ice: ['Cold', 'Ice', 'Лёд'], radiant: ['Radiant', 'Radiant ground', 'Сияющая земля'],
    fogcloud: ['Fog', 'Fog cloud', 'Туманное облако'], poisoncloud: ['Poison', 'Poison cloud', 'Ядовитое облако'] };
  for (const [key, [label, en, ru]] of Object.entries(want)) {
    assert.strictEqual(EFFECT_MATERIALS[key].label, label, key);
    assert.deepStrictEqual(EFFECT_MATERIALS[key].aka, [en, ru], key);
  }
});
