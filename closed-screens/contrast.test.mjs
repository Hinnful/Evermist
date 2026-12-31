// What is read can be read, in every theme of the file of values: WCAG 4.5 to 1, and APCA 75 for the main ink and a plate's, 60 for the rest.
// The names say what lies on what: every --ink-* on every --ground-*, --fill-x-ink on --fill-x. A project whose colours have other names says
// it in `contrast` of settings.json, ink by ink: { "under": "--page", "main": { "--text": ["--page", "--block"] }, "rest": {}, "drawing": {} }.
// `under` is what see-through grounds lie on; `drawing` is icons and lines, no words: WCAG 3 to 1, and APCA 45.
// `"apca": false` there leaves WCAG alone, and then the main ink and a plate's need 7 to 1. It is the owner's call, and is printed at every run.
import assert from 'node:assert';
import fs from 'node:fs';
import { test } from 'node:test';

const given = JSON.parse(fs.readFileSync(new URL('settings.json', import.meta.url), 'utf8')), own = given.contrast, alone = own?.apca === false;
const NEEDS = alone ? { main: [7, 0], rest: [4.5, 0], drawing: [3, 0] } : { main: [4.5, 75], rest: [4.5, 60], drawing: [3, 45] };

// A value as [red, green, blue, how solid], or null for one that is no plain colour.
function colour(value, theme, deep = 0) {
  const v = (value ?? '').trim(), ref = v.match(/^var\(\s*(--[\w-]+)\s*\)$/), hex = v.match(/^#([\da-f]{3}|[\da-f]{6})$/i), rgb = v.match(/^rgba?\(([\d.\s,/]+)\)$/);
  if (ref && deep < 9) return colour(theme[ref[1]], theme, deep + 1);
  if (hex) return (hex[1].length === 3 ? hex[1].replace(/./g, '$&$&') : hex[1]).match(/../g).map(h => parseInt(h, 16) / 255).concat(1);
  if (rgb) { const [r, g, b, a = 1] = rgb[1].match(/[\d.]+/g).map(Number); return [r / 255, g / 255, b / 255, a]; }
  return /^white$/i.test(v) ? [1, 1, 1, 1] : /^black$/i.test(v) ? [0, 0, 0, 1] : null;
}
const over = (c, ground) => [0, 1, 2].map(i => c[3] * c[i] + (1 - c[3]) * ground[i]);
const sum = (c, k) => c[0] * k[0] + c[1] * k[1] + c[2] * k[2];
function wcag(a, b) {
  const [lo, hi] = [a, b].map(c => sum(c.map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)), [.2126, .7152, .0722])).sort((x, y) => x - y);
  return (hi + .05) / (lo + .05);
}
function apca(ink, ground) {
  const [i, g] = [ink, ground].map(c => sum(c.map(v => v ** 2.4), [.2126729, .7151522, .072175])).map(y => (y < .022 ? y + (.022 - y) ** 1.414 : y));
  const c = g > i ? g ** .56 - i ** .57 : i ** .62 - g ** .65;
  return Math.max(0, c * 114 - 2.7);
}

// [ink, ground, what it is]
function pairsOf(names) {
  if (own && Object.keys(NEEDS).some(as => own[as])) return Object.keys(NEEDS).flatMap(as => Object.entries(own[as] || {}).flatMap(([ink, grounds]) => grounds.map(g => [ink, g, as])));
  const grounds = names.filter(x => x.startsWith('--ground-'));
  return [...names.filter(x => x.startsWith('--ink-')).flatMap(i => grounds.map(g => [i, g, i === '--ink-main' ? 'main' : 'rest'])), ...names.filter(x => /^--fill-.+(?<!-ink)$/.test(x)).map(f => [f + '-ink', f, 'main'])];
}

test('every ink is read on every ground, in every theme', t => {
  for (const k of Object.keys(own || {})) assert.ok(['under', 'apca', ...Object.keys(NEEDS)].includes(k), `"contrast" of settings.json sets "${k}", which the core does not know`);
  assert.ok(own?.apca === undefined || typeof own.apca === 'boolean', '"apca" is true or false');
  if (alone) t.diagnostic('APCA is switched off in this project: WCAG alone, 7 to 1 for the main ink');
  const blocks = [...fs.readFileSync(new URL('../' + given.values, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\{([^{}]*)\}/g)]
    .map(([, b]) => Object.fromEntries([...b.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, n, v]) => [n, v]))).filter(b => Object.keys(b).length);
  assert.ok(blocks.length, `${given.values} has no values`);
  const faint = [], seen = new Set();
  for (const block of blocks) {
    const theme = { ...blocks[0], ...block }, pairs = pairsOf(Object.keys(theme));
    assert.ok(pairs.length, `${given.values} has no --ink-* and --ground-*, and settings.json does not say in "contrast" what is read on what`);
    const read = name => {
      const c = colour(name.startsWith('--') ? theme[name] : name, theme);
      assert.ok(c, `${name} is no plain colour, so nobody can tell whether it is read`);
      return c;
    };
    const solid = name => {
      const c = read(name);
      if (c[3] === 1) return c.slice(0, 3);
      const under = own?.under && read(own.under);
      assert.ok(under && under[3] === 1, `${name} is see-through, and "contrast" of settings.json names no solid "under"`);
      return over(c, under);
    };
    const all = pairs.map(([i, g, as]) => { const ground = solid(g); return [i, g, as, over(read(i), ground), ground]; });
    if (seen.size === seen.add(JSON.stringify(all)).size) continue;   // a block that changes no colour
    for (const [i, g, as, ink, ground] of all) {
      const w = wcag(ink, ground), a = apca(ink, ground), [ratio, need] = NEEDS[as];
      if (w < ratio || a < need) faint.push(`theme ${seen.size}: ${i} on ${g}, WCAG ${w.toFixed(1)} of ${ratio}${alone ? '' : `, APCA ${a.toFixed(0)} of ${need}`}`);
    }
  }
  assert.deepStrictEqual(faint, []);
});
