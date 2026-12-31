'use strict';
// effectMaterials.js — what an effect can be made of: its name, its place in the picker and what a pick arms. How it looks, its glyph
// and its colour are the library's, by the same name (kit/map/effectLooks.js). A stored effect keeps only that name, so a previous
// release reads every map unchanged.

// `label` is its name wherever the DM reads it, with a row in ru.js; `say` its name's dictionary key when `label` means something
// else there; `aka` its old names, for Claude's tools; `tab` where it sits (ground, air or marks), which with its `damage` type picks
// its tab in the picker, where it fills its type's row or, with none, sits at `at` among the tab's other effects (effectPickerPlan.js).
// `arm`: the shape and size in feet a pick arms until the DM places the material otherwise (effectArmPlan.js).
const EFFECT_MATERIALS = {
  fire: { label: 'Fire', tab: 'ground', damage: 'fire', arm: { shape: 'circle', size: 20 } },
  acid: { label: 'Acid', tab: 'ground', damage: 'acid', arm: { shape: 'line', size: 30 } },
  area: { label: 'Area', tab: 'marks', at: 1, arm: { shape: 'circle', size: 20 } },
  terrain: { label: 'Difficult terrain', aka: ['Труднопроходимая местность'], tab: 'ground', at: 5, arm: { shape: 'rect', size: 20 } },
  ice: { label: 'Cold', aka: ['Ice', 'Лёд'], tab: 'ground', damage: 'cold', arm: { shape: 'cone', size: 60 } },
  web: { label: 'Web', tab: 'ground', at: 3, arm: { shape: 'rect', size: 20 } },
  grease: { label: 'Grease', tab: 'ground', at: 4, arm: { shape: 'rect', size: 10 } },
  radiant: { label: 'Radiant', aka: ['Radiant ground', 'Сияющая земля'], tab: 'ground', damage: 'radiant', arm: { shape: 'circle', size: 15 } },
  necrotic: { label: 'Necrotic', aka: ['Necrotic ground', 'Некротическая земля'], tab: 'ground', damage: 'necrotic', arm: { shape: 'circle', size: 20 } },
  force: { label: 'Force', aka: ['Силовое поле'], tab: 'ground', damage: 'force', arm: { shape: 'circle', size: 20 } },
  lightning: { label: 'Lightning', aka: ['Электричество'], tab: 'ground', damage: 'lightning', arm: { shape: 'circle', size: 20 } },
  thunder: { label: 'Thunder', say: 'Thunder damage', aka: ['Звук'], tab: 'ground', damage: 'thunder', arm: { shape: 'circle', size: 20 } },
  psychic: { label: 'Psychic', tab: 'ground', damage: 'psychic', arm: { shape: 'circle', size: 20 } },
  tentacles: { label: 'Tentacles', tab: 'ground', at: 1, arm: { shape: 'rect', size: 20 } },
  thorns: { label: 'Thorns', tab: 'ground', at: 2, arm: { shape: 'circle', size: 20 } },
  darkness: { label: 'Darkness', tab: 'air', at: 2, arm: { shape: 'circle', size: 15 } },
  fogcloud: { label: 'Fog', aka: ['Fog cloud', 'Туманное облако'], tab: 'air', at: 1, arm: { shape: 'circle', size: 20 } },
  smoke: { label: 'Smoke', tab: 'air', at: 3, arm: { shape: 'circle', size: 20 } },
  poisoncloud: { label: 'Poison', aka: ['Poison cloud', 'Ядовитое облако'], tab: 'air', damage: 'poison', arm: { shape: 'circle', size: 20 } },
  poison: { label: 'Poison ground', aka: ['Poison ground', 'Ядовитая земля'], tab: 'ground', damage: 'poison', arm: { shape: 'circle', size: 20 } },
  bludgeoning: { label: 'Bludgeoning', tab: 'ground', damage: 'bludgeoning', arm: { shape: 'circle', size: 20 } },
  piercing: { label: 'Piercing', tab: 'ground', damage: 'piercing', arm: { shape: 'circle', size: 20 } },
  slashing: { label: 'Slashing', tab: 'ground', damage: 'slashing', arm: { shape: 'circle', size: 20 } },
  firecloud: { label: 'Fire cloud', tab: 'air', damage: 'fire', arm: { shape: 'circle', size: 20 } },
  necroticcloud: { label: 'Necrotic cloud', tab: 'air', damage: 'necrotic', arm: { shape: 'circle', size: 20 } },
  lightningcloud: { label: 'Lightning cloud', aka: ['Storm cloud', 'Грозовое облако', 'Грозовая туча'], tab: 'air', damage: 'lightning', arm: { shape: 'circle', size: 20 } },
  coldcloud: { label: 'Cold cloud', aka: ['Sleet storm', 'Морозное облако', 'Буран'], tab: 'air', damage: 'cold', arm: { shape: 'circle', size: 20 } },
  thundercloud: { label: 'Thunder cloud', tab: 'air', damage: 'thunder', arm: { shape: 'circle', size: 20 } },
  acidcloud: { label: 'Acid cloud', tab: 'air', damage: 'acid', arm: { shape: 'circle', size: 20 } },
};

// Light is a mark in the picker but no material: a pick sends it to the lights list (lights.js), not the effects array.
const EFFECT_LIGHT = { label: 'Light', say: 'Light effect', tab: 'marks', at: 2 };

// What the picker, the row, a popup and the bar show for `m`: its record, Light's, or null for a name not known here.
function effectPickable(m) { return m === 'light' ? EFFECT_LIGHT : EFFECT_MATERIALS[m] || null; }

// A shape crossing between the effects and the lights (the picked shape's popup), as the list it lands in stores
// one: outline, rounding, curves and `preset` kept. A light has no name, material or uid; an effect no `light`.
function shapeAsLight(rec) {
  const out = { ...rec, light: true };
  delete out.material; delete out.name; delete out.uid;
  return out;
}
function shapeAsEffect(rec, m) {
  const mat = EFFECT_MATERIALS[m] ? m : 'fire';
  const out = { ...rec, material: mat };
  delete out.light;
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EFFECT_MATERIALS, EFFECT_LIGHT, effectPickable, shapeAsLight, shapeAsEffect };
}
