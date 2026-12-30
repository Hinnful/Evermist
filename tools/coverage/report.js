'use strict';

// report.js — what the coverage walk read, put together and told: the violations by kind, the surfaces nobody opened,
// where each component is used, and the controls no scenario operates.

const fs = require('fs');
const path = require('path');
const { ROOT } = require('./registry');
const { openers, blocks, scripts } = require('./surfaces');
const { screenRules } = require('./judge');

// One reading added to the whole: the most of a kind seen at once, and every step it stood in.
function merge(all, r, step) {
  for (const f of r.faults) {
    const k = f.why + '|' + f.kind, was = all.faults[k];
    if (!was) all.faults[k] = Object.assign({}, f, { step });
    else was.n = Math.max(was.n, f.n);
  }
  for (const c of r.controls) all.controls[c.key] = all.controls[c.key] || Object.assign({}, c, { step });
  all.boxes = [...new Set([...all.boxes, ...r.boxes])];
  all.unmet = all.unmet ? all.unmet.filter((i) => r.unmet.includes(i)) : r.unmet;
}
// index.html cut into its screens: each pane of the dock, and each block that stands on the page itself.
function screens(html) {
  const text = html.replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>/g, (m) => m.replace(/[^\n]/g, ' ')), out = new Map(), open = [];
  const at = text.indexOf('>', text.indexOf('<body')) + 1;
  let from = at, name = 'index.html';
  const cut = (to, next) => { out.set(name, (out.get(name) || '') + text.slice(from, to)); from = to; name = next; };
  const home = () => { const p = open.find((o) => /^dock-pane-/.test(o.id)) || open[0]; return p ? 'index.html#' + (p.id || p.tag + p.at) : 'index.html'; };
  for (const m of text.slice(at).matchAll(/<(\/?)([a-z][\w]*)((?:"[^"]*"|[^">])*)>/g)) {
    if (/^(?:img|input|br|link|hr|path|circle|rect|line)$/.test(m[2]) || m[3].endsWith('/')) continue;
    const end = at + m.index + (m[1] ? m[0].length : 0);
    if (m[1]) { while (open.length && open.pop().tag !== m[2]); } else open.push({ tag: m[2], id: (/\bid="([^"]+)"/.exec(m[3]) || [])[1], at: m.index });
    const next = home();
    if (next !== name) cut(end, next);
  }
  cut(text.length, '');
  // usage.js reads a page by its ending.
  return [...out].map(([k, t]) => [k.replace('index.html#', '') + (k === 'index.html' ? '' : '.html'), t]);
}

// The screens a use is counted by, as [name, text]: index.html's own, the splash and every script (design-growth.js counts variants by them).
reuse.screens = (root = ROOT) => [...screens(fs.readFileSync(path.join(root, 'index.html'), 'utf8')), ['splash.html', fs.readFileSync(path.join(root, 'splash.html'), 'utf8')], ...scripts(root)];
// Places of each component in the page and the scripts (catalog/usage.js): `only` is the one screen or file that uses it, or nothing.
function reuse(root = ROOT) {
  const { catalogUsage } = require('../catalog/usage');
  const names = require('../catalog/names');
  const files = [...reuse.screens(root), ['src/css/components.css', '']];
  const u = catalogUsage(files, names), out = [];
  for (const [kind, bucket] of [['atom', u.atoms], ['molecule', u.molecules]]) for (const [name, places] of Object.entries(bucket)) {
    out.push({ kind, name, files: places.length, places: places.reduce((n, p) => n + p.count, 0), only: places.length === 1 ? places[0].file : '' });
  }
  return out.sort((a, b) => a.places - b.places);
}

// The controls seen, each with how it is operated: `logs` are user.js's records, one file a run, named by its scenario.
// OPERATED is the last control touched before a check that passed: the check judged its result. One pressed on the way to
// another has no check of its own and counts for nothing. A control greyed, lit, on the TV, with its words or without them, or a
// cell with its number in bold or dimmed, is the same control (`base`).
// `family` are the sets whose two members stand for all, `left` the controls no row can press, each with its reason.
const base = (k) => k.replace(/\[data-ui-(?:title|why)[^\]]*\]|\.(?:live|onair|icon-only|strong|sample)(?![\w-])/g, '');
function operated(all, logs, { family = [], left = [] } = {}) {
  const by = {}, keys = {}, add = (o, k, v) => (o[k] = o[k] || new Set()).add(v);
  for (const [name, text] of logs) {
    let last = null;
    for (const l of text.split('\n').filter(Boolean)) {
      const { how, key } = JSON.parse(l);
      if (how !== 'check') {
        const now = { how, key: base(key), typed: how === 'type' };
        // Esc and Delete go to the field typed in a moment ago; with the focus on a button they are the window's.
        if (/^key (?:Escape|Delete)$/.test(how) && !(last && last.typed && last.key === now.key)) now.key = '';
        last = now;
        continue;
      }
      if (!last) continue;
      const pressed = last.how.startsWith('key ');
      if (pressed) add(keys, last.how.slice(4), name);
      // A key pressed or text typed counts for the field it goes to; a key with the focus on a button presses it.
      if (last.key && (!pressed || /Enter|Escape|Delete|Space|Arrow|Tab/.test(last.how))) add(by, last.key, name + ' (' + last.how + ')');
      last = null;
    }
  }
  const done = Object.keys(by), sets = family.filter((re) => done.filter((k) => re.test(k)).length > 1);
  const tail = (k) => k.replace(/^#[\w-]+ /, '');
  const stage = new Set(logs.filter(([n]) => n === 'behaviour-check').flatMap(([, t]) => t.split('\n').filter(Boolean).map((l) => tail(base(JSON.parse(l).key)))));
  return Object.values(all.controls).map((c) => {
    const k = base(c.key), short = (/\(([^()]{1,12})\)/.exec(c.title) || [])[1], of = by[k] ? [...by[k]] : sets.some((re) => re.test(k)) ? ['its family'] : [];
    return Object.assign({}, c, { by: of, byKey: short && [...(keys[short.toLowerCase()] || keys[short] || [])].length ? short : '', left: (left.find(([re]) => re.test(k)) || [])[1] || '',
      onStage: !c.key.startsWith('#') || c.key.includes(' ') ? stage.has(tail(k)) : false });
  });
}

// Every opener with whether it ran, calls of one function counted once, the texts of a dialog or a notice apart.
function surfaces(all) {
  const list = openers(), ranNow = new Set(all.openers), groups = new Map();
  list.forEach((o, i) => { const k = (o.kind === 'text' ? 'text ' + o.file + ':' + o.line : o.file + ' ' + o.by);
    if (!groups.has(k)) groups.set(k, { file: o.file, line: o.line, by: o.by, kind: o.kind, call: o.call, open: false });
    if (ranNow.has(i)) groups.get(k).open = true; });
  const opens = [...groups.values()], boxes = blocks().map((b) => Object.assign({}, b, { open: all.boxes.includes(b.id) }));
  const rules = screenRules();
  return { opens: opens.filter((o) => o.kind !== 'text'), texts: opens.filter((o) => o.kind === 'text'), boxes, unmet: (all.unmet || []).map((i) => rules[i]).filter(Boolean) };
}

module.exports = { merge, reuse, operated, surfaces };
