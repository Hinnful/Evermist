'use strict';

// Text and its ground, as the stylesheets write them: a colour and a ground laid by one rule are a pair of the Contrast
// table (docs/design-system/registry.md), and --g-mute stands only on what that section keeps dim. Whether a pair of the
// table can be read is designSystem.test.js's to judge.
//
// Not seen here: a colour and a ground from two rules, a ground that is a picture or a literal veil over one, a colour a
// script sets (--c), and a tint laid over anything but the window's grey. tools/rig/look.js reads those on screen.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { _cuRules } = require('../tools/catalog/usage');
const { ROOT, registryText, table, ticks } = require('../tools/coverage/registry');

const MD = registryText();
const CSS_DIR = path.join(ROOT, 'src/css');
const SHEETS = fs.readdirSync(CSS_DIR).filter((f) => f.endsWith('.css')).map((f) => [f, fs.readFileSync(path.join(CSS_DIR, f), 'utf8')]);
const LISTS = {
  pairs: new Set(table(MD, 'Text').map((r) => ticks(r[0])[0] + ' on ' + ticks(r[1])[0])),
  dim: table(MD, 'Kept dim').map((r) => ({ marks: ticks(r[1]), mute: r[2] === 'yes' })),
  scripted: table(MD, 'Domain').filter((r) => / in JS /.test(r[1])).flatMap((r) => ticks(r[1])),
};

// Defects waiting for the owner's decision, each as its scan words it. They only shrink: one put right leaves its list and
// lowers WAITING_MOST.
const WAITING_PAIRS = ['components.css: ::selection: --g-text on --plate-edit-select'];   // 5.75:1, under 7
const WAITING_MUTE = ['components.css: .ui-mention.miss: outline'];
const WAITING_MOST = 2;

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
// What each custom property is given: on :root it is a token, anywhere else a name for the values written into it.
function properties(sheets) {
  const root = new Set(), own = {};
  for (const [, css] of sheets) for (const [pre, body] of _cuRules(css)) for (const [prop, value] of decls(body)) {
    if (!prop.startsWith('--')) continue;
    if (cut(pre).includes(':root')) root.add(prop); else (own[prop] = own[prop] || []).push(value);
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
const fresh = (faults, waiting) => faults.filter((f) => !waiting.includes(f));

describe('design system: text and its ground', () => {
  it('writes a text and its ground only as a pair of the Contrast table', () => {
    assert.deepEqual(fresh(pairFaults(SHEETS, LISTS), WAITING_PAIRS), [], 'a rule lays a text colour on a ground registry.md, "Contrast", has no row for. Take a pair ' +
      'the table has: --g-text is read on every grey, --g-dim up to --g-hover. A pair that is needed gets its row with the minimum of its role (7 text that is read, 4.5 state ' +
      'text, labels and meta, 3 icons), and "meets each contrast pair" says whether it can be read. One that "cannot be read" here is written as one token');
  });
  it('lays --g-mute only on what the rules keep dim', () => {
    assert.deepEqual(fresh(muteFaults(SHEETS, LISTS), WAITING_MUTE), [], '--g-mute cannot be read as text: it is for what is disabled or spent, a separator and the HP sample ' +
      '(registry.md, "Contrast", the Kept dim table). Meta, a label or an icon at rest is --g-dim');
  });
  it('lets the defects waiting for a decision only shrink', () => {
    const gone = [...fresh(WAITING_PAIRS, pairFaults(SHEETS, LISTS)), ...fresh(WAITING_MUTE, muteFaults(SHEETS, LISTS))];
    assert.deepEqual(gone, [], 'put right since: take it off its list here and lower WAITING_MOST');
    assert.equal(WAITING_PAIRS.length + WAITING_MUTE.length, WAITING_MOST, 'a new defect never joins the list: use a pair of the Contrast table; one gone lowers WAITING_MOST');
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
