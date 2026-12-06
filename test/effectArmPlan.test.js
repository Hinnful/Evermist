'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert');
const { effectArmParse, effectArmDefaults } = require('../src/shapes/effectArmPlan');

describe('effectArmParse', () => {
  const defaults = effectArmDefaults();

  it('falls back to the defaults when nothing is saved or the text is broken', () => {
    assert.deepStrictEqual(effectArmParse(null), defaults);
    assert.deepStrictEqual(effectArmParse('{not json'), defaults);
    assert.deepStrictEqual(effectArmParse('[1,2]'), defaults);
  });

  it('keeps a valid entry and drops an unknown material, shape or size', () => {
    const got = effectArmParse(JSON.stringify({
      fire: { shape: 'line', size: 60 },
      ice: { shape: 'hexagon', size: 20 },
      grease: { shape: 'rect', size: 7 },
      acid: { shape: 'line', size: -5 },
      web: { shape: 'ring', size: null },
      radiant: { shape: 'circle', size: null },
      area: { shape: 'poly', size: 20 },
      dragon: { shape: 'cone', size: 15 },
    }));
    assert.deepStrictEqual(got.fire, { shape: 'line', size: 60 });
    assert.deepStrictEqual(got.radiant, { shape: 'circle', size: null });
    for (const m of ['ice', 'grease', 'acid', 'web', 'area']) assert.deepStrictEqual(got[m], defaults[m], m);
    assert.strictEqual(got.dragon, undefined);
  });
});
