'use strict';

// components.js — docs/design-system/components.json as code: one record a component, the faults a record can hold, and what is
// written from the records: the component tables of the registry. The catalog's page reads the same file by itself (names.js).

const fs = require('fs');
const path = require('path');
const { inline, laidOut, line } = require('./layout');

const FILE = 'docs/design-system/components.json';
const readComponents = () => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', FILE), 'utf8'));

// ─── A record ─────────────────────────────────────────────────────────────────
// Every field in its order: which kind may hold it, and whether it must. A field left out says there is nothing to say.
const FIELDS = {
  name: ['both', 'must'], kind: ['both', 'must'], of: ['both', 'must'], selectors: ['both', 'must'], says: ['molecule'], with: ['molecule'], hooks: ['atom', 'must'], heights: ['atom'], type: ['atom'], plate: ['both'],
  builder: ['both', 'must'], built: ['molecule'], parts: ['both'], cell: ['both'], variants: ['both', 'must'], states: ['both', 'must'], onePlace: ['both'], whole: ['atom'], catalog: ['both', 'must'],
};
const VARIANT = ['for', 'why'], WHOLE = ['says', 'with', 'built', 'cell', 'use', 'marks', 'calls'], CATALOG = ['ru', 'use', 'section', 'after', 'marks', 'calls', 'kinds', 'forms', 'samples'];
// The fields that hold one thing a line; every other field is a line whole.
const DEEP = ['builder', 'parts', 'variants', 'whole', 'catalog', 'samples'];

function record(r, pad) {
  return '{\n' + Object.entries(r).map(([k, v]) => pad + '  ' + JSON.stringify(k) + ': ' + (!DEEP.includes(k) || !Object.keys(v).length ? inline(v)
    : Array.isArray(v) ? laidOut(v, 1, pad + '  ') : k === 'catalog' || k === 'whole' ? record(v, pad + '  ') : laidOut(v, 1, pad + '  '))).join(',\n') + '\n' + pad + '}';
}
const format = (data) => '{\n  "about": ' + laidOut(data.about, 1, '  ') + ',\n' + ['components', 'parts'].map((list) =>
  '  "' + list + '": [\n' + data[list].map((r) => '    ' + record(r, '    ')).join(',\n') + '\n  ]').join(',\n') + '\n}\n';

// The class and the word of `.ui-x.y`, a variant's or a state's.
const cut = (key) => (/^\.(ui-[\w-]+)\.([\w-]+)$/.exec(key) || []).slice(1);
const plain = (sel) => (/^\.(ui-[\w-]+)$/.exec(sel) || [])[1];
const classOf = (sel) => (/^\.(ui-[\w-]+)/.exec(sel) || [])[1];
const allParts = (data) => data.parts.concat(data.components.flatMap((r) => r.parts || []));
// Everything that may hold variants and states: the components and the parts any of them may hold.
const holders = (data) => data.components.concat(data.parts);

const stateFaults = (r, classes) => (r.states || []).filter((s) => !classes.includes(cut(s)[0])).map((s) => s + ': is no state of ' + classes.join(', '));
// The field names of `o` that are not in `order`, or not in its order.
function misplaced(o, order) {
  const keys = Object.keys(o), odd = keys.filter((k) => !order.includes(k));
  return odd.length ? odd.map((k) => 'holds ' + k + ', which no record has') : keys.join() === order.filter((k) => keys.includes(k)).join() ? [] : ['its fields stand out of order: ' + keys.join(', ')];
}
function variantFaults(r, classes) {
  return Object.entries(r.variants || {}).flatMap(([key, v]) => {
    const [c, w] = cut(key), say = (what) => key + ': ' + what;
    if (!w || !classes.includes(c)) return [say('is no variant of ' + classes.join(', '))];
    return [...misplaced(v, VARIANT).map(say), ...(v.for ? [] : [say('says nothing of what it is for')]), ...(v.why === undefined || v.why ? [] : [say('an empty reason')])];
  });
}
function recordFaults(r) {
  const has = (k) => Object.hasOwn(r, k), out = misplaced(r, Object.keys(FIELDS)), cat = r.catalog || {}, classes = [...new Set((r.selectors || []).map(classOf).filter(Boolean))];
  if (!['atom', 'molecule'].includes(r.kind)) return out.concat('is neither atom nor molecule');
  for (const [k, [kind, must]] of Object.entries(FIELDS)) {
    if (kind !== 'both' && kind !== r.kind && has(k)) out.push('a ' + r.kind + ' holds no ' + k);
    if (must && (kind === 'both' || kind === r.kind) && !has(k)) out.push('has no ' + k);
  }
  if (!['core', 'domain'].includes(r.of)) out.push('says neither core nor domain');
  for (const s of r.plate || []) if (!classes.includes(classOf(s))) out.push('its plate is of ' + s + ', no class of its own');
  if (r.kind === 'atom' && !(r.selectors || []).length) out.push('an atom with no selector');
  for (const [c, made] of Object.entries(r.builder || {})) if (!classes.includes(c) || !Array.isArray(made) || made.length !== 2) out.push('its builder is of ' + c + ': a class of its own, the function and its file');
  for (const k of ['ru', 'use', 'section']) if (!cat[k]) out.push('its catalog has no ' + k);
  if (r.kind === 'atom' && !cat.forms && !Object.keys(cat.samples || {}).length) out.push('its catalog has no samples');
  return out.concat(misplaced(cat, CATALOG), r.whole ? misplaced(r.whole, WHOLE) : [], variantFaults(r, classes), stateFaults(r, classes));
}

// What is wrong in the records themselves, each as "name: what".
function componentFaults(data) {
  const faults = [], names = data.components.map((r) => r.name), own = {};
  for (const r of data.components) faults.push(...recordFaults(r).map((f) => r.name + ': ' + f));
  for (const p of allParts(data)) faults.push(...misplaced(p, ['selectors', 'what', 'variants', 'states']).concat(p.selectors && p.what ? variantFaults(p, p.selectors.map(classOf)).concat(stateFaults(p, p.selectors.map(classOf))) : ['a part needs its selectors and what it is'])
    .map((f) => (p.selectors || ['a part'])[0] + ': ' + f));
  if (faults.length) return faults;
  faults.push(...names.filter((n, i) => names.indexOf(n) !== i).map((n) => n + ': two records of one name'));
  if (data.components.some((r, i) => i && r.kind === 'atom' && data.components[i - 1].kind === 'molecule')) faults.push('the atoms stand first, then the molecules');
  for (const [name, sels] of [...data.components.map((r) => [r.name, r.selectors]), ...allParts(data).map((p) => [p.selectors[0], p.selectors])]) for (const s of sels) {
    if (own[s]) faults.push(name + ': ' + s + ' is ' + own[s] + ' already');
    own[s] = name;
  }
  for (const r of data.components) {
    for (const s of Object.keys((r.whole || r).with || {})) if (!own['.' + classOf(s)]) faults.push(r.name + ': is made with ' + s + ', which no record has');
    const to = r.catalog.after && data.components.find((x) => x.name === r.catalog.after);
    if (r.catalog.after && !(to && to.catalog.section === r.catalog.section)) faults.push(r.name + ': stands after ' + r.catalog.after + ', which is not in its section');
  }
  return faults;
}

// ─── What the tools ask ───────────────────────────────────────────────────────
// The name of each class's component: the record that has the class alone as its selector.
function namesByClass(data) {
  const out = {};
  for (const r of data.components) for (const c of r.selectors.map(plain)) if (c && !out[c]) out[c] = r.name;
  return out;
}
const atomSelectors = (data) => data.components.filter((r) => r.kind === 'atom').flatMap((r) => r.selectors.map((sel) => ({ name: r.name, sel })));
// Which boxes stand on a plate of their own, as selectors: `on` those of the records' `plate`, `off` those of a record whose
// plate only a variant has, or none (`[]`). A record with no `plate` is a surface or holds others.
function plates(data) {
  const told = data.components.filter((r) => r.plate), on = [...new Set(told.flatMap((r) => r.plate))];
  return { on, off: told.flatMap((r) => r.selectors.filter((s) => !r.plate.includes(s)).map((s) => s + r.plate.filter((v) => v.startsWith(s)).map((v) => ':not(' + v + ')').join(''))) };
}
const partClasses = (data) => allParts(data).flatMap((p) => p.selectors.map((s) => s.slice(1)));
const makers = (data) => Object.assign({}, ...data.components.map((r) => r.builder));
// The words each class may wear, as { 'ui-x': [y] }: its variants, with what a selector of its own adds (`.ui-btn.primary`); its states.
function variantsByClass(data) {
  const out = {}, put = (c, words) => { out[c] = [...new Set((out[c] || []).concat(words))]; };
  for (const r of holders(data)) {
    for (const s of r.selectors) if (/^\.ui-[\w-]+(?:\.[\w-]+)*$/.test(s)) put(classOf(s), s.split('.').slice(2));
    for (const [c, w] of Object.keys(r.variants).map(cut)) put(c, [w]);
  }
  for (const c of Object.keys(out)) if (!out[c].length) delete out[c];
  return out;
}
// The tiers of one class share their states: what one may wear the class may.
function statesByClass(data) {
  const out = {};
  for (const [c, w] of holders(data).flatMap((r) => r.states.map(cut))) out[c] = [...new Set((out[c] || []).concat(w))];
  return out;
}

// ─── The registry's tables ────────────────────────────────────────────────────
const tick = (v) => '`' + v + '`';
const wordOf = (key) => key.split('.').pop();
// A row's words: the record's own, with each {x} the use of its variant x, and a variant they leave out told after them.
function told(r, cell = '') {
  const short = r.kind !== 'molecule', tell = (key) => short ? tick(wordOf(key)) + ' (' + r.variants[key].for + ')' : tick(key) + ': ' + r.variants[key].for;
  const left = Object.keys(r.variants).filter((key) => !cell.includes(tick(short ? wordOf(key) : key))).map(tell).join(short ? ', ' : '; ');
  return [cell.replace(/\{([\w-]+)\}/g, (all, w) => { const key = Object.keys(r.variants).find((k) => wordOf(k) === w); return key ? r.variants[key].for : all; }), left].filter(Boolean).join('; ');
}
// Its builders one after another, unless the record says it in words of its own ('' where the table names none).
const builtBy = (r, m) => m.built ?? Object.values(r.builder).map(([fn]) => tick(fn)).join('; ');
// `.ui-a`; what it is to it `.ui-b`: its own selectors, then those of others it is made with.
const drawnBy = (r, m) => r.selectors.map((s) => [s, (m.says || {})[s]]).concat(Object.entries(m.with || {})).map(([s, says]) => (says ? says + ' ' : '') + tick(s)).join('; ');
// The variants of one reason stand in one row.
function byReason(data) {
  const rows = new Map();
  for (const [key, v] of holders(data).flatMap((r) => Object.entries(r.variants))) if (v.why !== undefined) rows.set(v.why, (rows.get(v.why) || []).concat(tick(key)));
  return [...rows].map(([why, keys]) => [keys.join(' '), why]);
}

// Each table by its header's first cell: the header, and its rows in the records' order.
const TABLES = {
  Atom: [['Atom', 'Selectors', 'Own heights', 'Type', 'Hooks', 'Variants'], (d) => d.components.filter((r) => r.kind === 'atom').map((r) =>
    [r.name, r.selectors.map(tick).join(' '), (r.heights || []).map(tick).join(' '), r.type ? tick(r.type) : '', r.hooks.map(tick).join(' '), told(r, r.cell)])],
  Part: [['Part', 'What', 'Variants'], (d) => allParts(d).map((p) => [p.selectors.map(tick).join(' '), p.what, told({ variants: {}, ...p })])],
  Molecule: [['Molecule', 'Selectors', 'Built by', 'Variants, values and places here'], (d) => d.components.filter((r) => r.kind === 'molecule' || r.whole).map((r) => { const m = r.whole || r;
    return [r.name, drawnBy(r, m), builtBy(r, m), r.whole ? m.cell || '' : told(r, r.cell)]; })],
  'One place': [['One place', 'Why'], (d) => d.components.filter((r) => r.onePlace).map((r) => [r.name, r.onePlace])],
  'One-place variant': [['One-place variant', 'Why'], byReason],
};
function tableMd(data, table) {
  const [head, rows] = TABLES[table];
  return [line(head), '|' + '---|'.repeat(head.length), ...rows(data).map(line)].join('\n');
}

module.exports = { FILE, TABLES: Object.keys(TABLES), readComponents, format, componentFaults, namesByClass, atomSelectors, plates, partClasses, makers, variantsByClass, statesByClass, tableMd };
