'use strict';

// Text and its ground, as the library's stylesheets write them: a colour and a ground laid by one rule are a pair of the Contrast
// table (docs/design-system/registry.md), every pair of the table can be read, and --g-mute stands only on what is kept dim there.
//
// Not seen here: a colour and a ground from two rules, a ground that is a picture or a literal veil over one, a colour a
// script sets (--c), and a tint laid over anything but the window's grey. tools/rig/look.js reads those on screen.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { _cuRules } = require('../tools/catalog/usage');
const { ROOT, readPairs, readDim } = require('../tools/design-registry/registry');
const { readData } = require('../tools/design-registry');
const { rootValues } = require('../tools/design-registry/sheetRules');

const KIT = path.join(ROOT, 'src/kit');
const SHEETS = fs.readdirSync(KIT, { recursive: true }).filter((f) => f.endsWith('.css')).map((f) => [f.replace(/\\/g, '/'), fs.readFileSync(path.join(KIT, f), 'utf8')]);
const PAIRS = readPairs();
// A colour a script gives is told by no sheet: a damage type's, an effect's.
const LISTS = { pairs: new Set(PAIRS.map(([t, on]) => t + ' on ' + on)), dim: readDim(), scripted: readData().tables.Domain.filter((r) => / in JS /.test(r.set)).flatMap((r) => r.set.match(/--[\w-]+/g)) };

// ─── A selector, read ─────────────────────────────────────────────────────────
const NEST = '\\((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*\\)';
const cut = (list) => (list.match(new RegExp('(?:[^,()]|' + NEST + ')+', 'g')) || []).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
// `.a:is(.b, .c)` is .a.b and .a.c, so one exempt word in a list does not let the others through.
function spread(sel) {
  const m = new RegExp(':(?:is|where)(' + NEST + ')').exec(sel);
  return m ? cut(m[1].slice(1, -1)).flatMap((a) => spread(sel.slice(0, m.index) + a + sel.slice(m.index + m[0].length))) : [sel];
}
const said = (sel, mark) => new RegExp(mark.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])').test(sel);
// What a selector is not, or only has inside, says nothing of it; a mark with a :not() of its own is met as it is written.
function keptDim(sel, marks) {
  const bare = spread(sel.replace(new RegExp(':(?:not|has)' + NEST, 'g'), ''));
  return bare.every((s) => marks.some((m) => said(m.includes(':not(') ? sel : s, m)));
}

// ─── A colour, read ───────────────────────────────────────────────────────────
const decls = (body) => body.split(';').map((d) => /^\s*([\w-]+)\s*:\s*([\s\S]*?)\s*(?:!important)?\s*$/.exec(d)).filter(Boolean).map((m) => [m[1].toLowerCase(), m[2].replace(/\s+/g, ' ')]);
const NO_COLOUR = /^(?:none|transparent|inherit|initial|unset|currentcolor)$/i;
// What each custom property is given: in the first :root block, written from values.json, it is a token; anywhere else, the measures of the
// parts under that block too, a name for the values written into it.
function properties(sheets) {
  const root = new Set(), own = {};
  let tokens = null;
  for (const [, css] of sheets) for (const [pre, body] of _cuRules(css)) for (const [prop, value] of decls(body)) {
    if (!prop.startsWith('--')) continue;
    if (pre.trim() === ':root') tokens = tokens || body;
    if (body === tokens) root.add(prop); else (own[prop] = own[prop] || []).push(value);
  }
  return { root, own };
}
// The tokens a value may paint; [] when it paints none of its own or a literal, `null` when it cannot be read.
function tokensOf(value, props, scripted, deep = 0) {
  const v = value.trim();
  if (NO_COLOUR.test(v)) return [];
  if (/^(?:white|#fff|#ffffff)$/i.test(v)) return ['white'];
  if (/^(?:#[0-9a-f]{3,8}|rgba?\([^()]*\))$/i.test(v) || [...v.matchAll(/var\(\s*(--[\w-]+)/g)].some((m) => scripted.includes(m[1]))) return [];
  // A tint laid over the window's grey as a flat gradient is the tint's own pair.
  const flat = /^linear-gradient\((var\(--[\w-]+\)), (var\(--[\w-]+\))\), var\(--g-bg\)$/.exec(v);
  if (flat && flat[1] === flat[2]) return tokensOf(flat[1], props, scripted, deep + 1);
  const m = /^var\(\s*(--[\w-]+)\s*(?:,\s*([\s\S]+))?\)$/.exec(v);
  if (!m || deep > 5) return null;
  if (props.root.has(m[1])) return [m[1]];
  const given = [...(props.own[m[1]] || []), ...(m[2] ? [m[2]] : [])].map((x) => tokensOf(x, props, scripted, deep + 1));
  return given.length && given.every(Boolean) ? [...new Set(given.flat())] : null;
}

// ─── The scans ────────────────────────────────────────────────────────────────
function pairFaults(sheets, { pairs, dim, scripted }) {
  const props = properties(sheets), marks = dim.flatMap((d) => d.marks), faults = [];
  for (const [file, css] of sheets) for (const [pre, body] of _cuRules(css)) {
    if (pre.startsWith('@')) continue;
    const last = (re) => (decls(body).filter(([p]) => re.test(p)).pop() || [])[1];
    const text = last(/^color$/), ground = last(/^background(?:-color)?$/);
    if (!text || !ground) continue;
    const inks = tokensOf(text, props, scripted), grounds = tokensOf(ground, props, scripted);
    const unread = !inks ? text : !grounds && inks.length ? ground : '';
    const wrong = unread ? ['cannot be read: ' + unread] : inks.flatMap((t) => grounds.map((g) => t + ' on ' + g)).filter((p) => !pairs.has(p));
    for (const sel of cut(pre)) if (!keptDim(sel, marks)) faults.push(...wrong.map((w) => file + ': ' + sel + ': ' + w));
  }
  return faults;
}
function muteFaults(sheets, { dim }) {
  const marks = dim.filter((d) => d.mute).flatMap((d) => d.marks), faults = [];
  for (const [file, css] of sheets) for (const [pre, body] of _cuRules(css)) for (const [prop, value] of decls(body)) {
    if (/var\(\s*--g-mute\s*[,)]/.test(value)) faults.push(...cut(pre).filter((sel) => !keptDim(sel, marks)).map((sel) => file + ': ' + sel + ': ' + prop));
  }
  return faults;
}

// ─── What can be read ─────────────────────────────────────────────────────────
// WCAG 2: a colour as [r, g, b, a], laid over a ground, and the ratio of the two.
function rgba(value, values) {
  const v = value === 'white' ? '#ffffff' : value.startsWith('--') ? values[value] : value;
  if (v === undefined) return null;
  const m = /^var\(\s*(--[\w-]+)\s*\)$/.exec(v);
  if (m) return rgba(m[1], values);
  if (v[0] !== '#') { const p = (v.match(/[\d.]+/g) || []).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
  const h = v.length < 6 ? v.slice(1).replace(/./g, '$&$&') : v.slice(1);
  return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)).concat(1);
}
const over = (c, ground) => [0, 1, 2].map((k) => Math.round(c[3] * c[k] + (1 - c[3]) * ground[k]));
const light = (rgb) => rgb.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, k) => sum + v * [0.2126, 0.7152, 0.0722][k], 0);
function dimPairs(pairs, values) {
  const under = rgba('--g-bg', values);
  return pairs.flatMap(([text, on, min]) => {
    const t = rgba(text, values), s = rgba(on, values);
    if (!t || !s) return [text + ' on ' + on + ': values.css has no such value'];
    const ground = over(s, under), [hi, lo] = [light(over(t, ground)), light(ground)].sort((x, y) => y - x), ratio = (hi + 0.05) / (lo + 0.05);
    return ratio < min ? [text + ' on ' + on + ' is ' + ratio.toFixed(2) + ':1, under ' + min] : [];
  });
}

describe('design system: text and its ground', () => {
  it('writes a text and its ground only as a pair of the Contrast table', () => {
    assert.deepEqual(pairFaults(SHEETS, LISTS), [], 'a rule lays a text colour on a ground registry.md, "Contrast", has no row for. Take a pair ' +
      'the table has: --g-text is read on every grey, --g-dim up to --g-hover. A pair that is needed gets its row with the minimum of its role (7 text that is read, 4.5 state ' +
      'text, labels and meta, 3 icons), and the next test says whether it can be read. One that "cannot be read" here is written as one token');
  });
  it('lays --g-mute only on what the rules keep dim', () => {
    assert.deepEqual(muteFaults(SHEETS, LISTS), [], '--g-mute cannot be read as text: it is for what is disabled or spent, a separator and the HP sample ' +
      '(registry.md, "Contrast", the Kept dim table). Meta, a label or an icon at rest is --g-dim');
  });
  it('keeps every pair of the table readable', () => {
    assert.ok(PAIRS.length > 40);
    assert.deepEqual(dimPairs(PAIRS, rootValues(fs.readFileSync(path.join(KIT, 'values.css'), 'utf8'))), [], 'lift the text, or move it to a ground it can be read on: a pair that fails is a wrong colour');
  });
});

describe('design system: the contrast scans bite', () => {
  const lists = { pairs: new Set(['--g-text on --g-bg', '--g-dim on --g-bg', '--b on --tint', 'white on --solid']), scripted: ['--c'],
    dim: [{ marks: [':disabled', '.off'], mute: true }, { marks: ['.x.faint:not(.on)'], mute: false }] };
  const root = ':root { --g-text: #eee; --g-dim: #999; --g-mute: #777; --g-bg: #111; --g-pick: #444; --b: #55f; --tint: #55f3; --solid: #00a; } ';
  const pairs = (css) => pairFaults([['a.css', root + css]], lists), mute = (css) => muteFaults([['a.css', root + css]], lists);

  it('sees a pair with no row, in a shorthand, a colour, a list, an @media, a flat tint and a name of its own', () => {
    assert.deepEqual(pairs('.a { color: var(--g-mute); background: var(--g-pick); }'), ['a.css: .a: --g-mute on --g-pick']);
    assert.deepEqual(pairs('@media (x) { .a, .b:is(.c, .d) { background-color: var(--g-pick) !important; color: #fff } }'), ['a.css: .a: white on --g-pick', 'a.css: .b:is(.c, .d): white on --g-pick']);
    assert.deepEqual(pairs('.a { color: var(--g-dim); background: linear-gradient(var(--tint), var(--tint)), var(--g-bg); }'), ['a.css: .a: --g-dim on --tint']);
    assert.deepEqual(pairs('.a { color: var(--g-dim); background: var(--under, var(--g-bg)); } .r .a { --under: var(--g-pick); }'), ['a.css: .a: --g-dim on --g-pick']);
  });
  it('fails a pair under its minimum, a tint counted over the window\'s ground, and one with no value', () => {
    const values = { '--g-bg': '#111', '--a': '#999999', '--b': 'var(--a)', '--tint': 'rgba(255, 255, 255, 0.5)' };
    assert.deepEqual(dimPairs([['--a', '--g-bg', 4.5], ['--b', '--g-bg', 7], ['white', '--tint', 4.5], ['--a', '--gone', 3]], values),
      ['--b on --g-bg is 6.63:1, under 7', 'white on --tint is 3.54:1, under 4.5', '--a on --gone: values.css has no such value']);
  });
  it('fails a ground it cannot read, never passes it', () => {
    assert.deepEqual(pairs('.a { color: var(--g-text); background: color-mix(in srgb, var(--g-pick) 40%, transparent); }'), ['a.css: .a: cannot be read: color-mix(in srgb, var(--g-pick) 40%, transparent)']);
    assert.deepEqual(pairs('.a { color: var(--g-text); background: var(--nowhere); }'), ['a.css: .a: cannot be read: var(--nowhere)']);
  });
  it('passes a pair of the table, a ground that is none, a veil, a script\'s colour and what is kept dim', () => {
    assert.deepEqual(pairs('.a { color: var(--g-text); background: var(--g-bg); } .b { color: #fff; background: var(--solid); } .c { color: var(--b); background: linear-gradient(var(--tint), var(--tint)), var(--g-bg); }' +
      '.d { color: var(--g-mute); background: none; } .e { color: var(--g-text); background: rgba(0, 0, 0, .6); } .f { color: var(--c, var(--g-text)); background: color-mix(in srgb, var(--c) 16%, transparent); }' +
      '.g.off > i, .g:is(:disabled, .off) { color: var(--g-mute); background: var(--g-pick); } .x.faint:not(.on) { color: var(--g-dim); background: var(--g-pick); }'), []);
  });
  it('takes no exemption from a :not(), a :has(), a longer name or half a list', () => {
    const at = (sel) => pairs(sel + ' { color: var(--g-mute); background: var(--g-pick); }').length;
    assert.deepEqual(['.a:not(.off)', '.a:not(:is(.b, .off)):hover', '.a:has(> .off)', '.a.offer', '.a:is(.off, .on)', '.x.faint', '.x.faint:not(.y)'].map(at), [1, 1, 1, 1, 1, 1, 1]);
  });
  it('sees --g-mute on anything the rules do not keep dim, whatever it paints', () => {
    assert.deepEqual(mute('.a { color: var(--g-mute); } .a.off, .b { background: var(--g-mute); } .c { border: 1px solid var( --g-mute ); } .d { --own: var(--g-mute); } .x.faint:not(.on) { color: var(--g-mute); }'),
      ['a.css: .a: color', 'a.css: .b: background', 'a.css: .c: border', 'a.css: .d: --own', 'a.css: .x.faint:not(.on): color']);
    assert.deepEqual(mute('.a.off, .a:disabled > svg { color: var(--g-mute); } .b { color: var(--g-dim); }'), []);
  });
});
