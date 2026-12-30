'use strict';

// values.js — docs/design-system/values.json as code: a role resolved to its raw values, the faults the data can hold, and what
// is written from it: the `:root` of base.css and the token tables of the registry.

const { laidOut, line } = require('./layout');

const FILE = 'docs/design-system/values.json';

// ─── The data ─────────────────────────────────────────────────────────────────
// How deep each part of the file is laid out before a line holds the rest: one raw value, one role and one row a line.
const DEPTH = { about: 1, units: 1, raw: 2, roles: 1, tables: 2 };

const format = (data) => '{\n' + Object.entries(data).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + laidOut(v, DEPTH[k] || 0, '  ')).join(',\n') + '\n}\n';

// Every raw value by its name, as { group, value }.
const rawsOf = (data) => Object.fromEntries(Object.entries(data.raw).flatMap(([group, steps]) => Object.entries(steps).map(([name, value]) => [name, { group, value }])));

// The groups a field of a role may point into; `raw` alone may point into any.
const POINTS = { size: ['size'], weight: ['weight'], line: ['line', 'leading'], y: ['fall'], blur: ['blur'] };
const WORDS = ['of', 'for', 'note'];

// The raw values one role points at, as [field, name]; a face named by its role is that role's.
function refs(role) {
  return [...['raw', ...Object.keys(POINTS)].filter((k) => k in role).map((k) => [k, role[k]]),
    ...(role.list || []).map((name) => ['list', name]), ...(role.fades || []).map((f) => ['fades', f.raw])];
}
const rowsOf = (data) => Object.values(data.tables).flat();

function valueFaults(data) {
  const raws = rawsOf(data), faults = [], used = new Set(), names = Object.values(data.raw).flatMap(Object.keys);
  for (const [name, role] of Object.entries(data.roles)) {
    const to = refs(role);
    if (!to.length) faults.push(name + ': points at no raw value');
    for (const [field, raw] of to) {
      if (!Object.hasOwn(raws, raw)) faults.push(name + ': ' + field + ' ' + JSON.stringify(raw) + ' is no raw value');
      else if (POINTS[field] && !POINTS[field].includes(raws[raw].group)) faults.push(name + ': ' + field + ' is ' + raw + ', of ' + raws[raw].group);
      used.add(raw);
    }
    if ('face' in role && !(data.roles[role.face] && (raws[data.roles[role.face].raw] || {}).group === 'face')) faults.push(name + ': face ' + JSON.stringify(role.face) + ' is no role with a face');
    if ('alpha' in role && !(role.alpha > 0 && role.alpha <= 1)) faults.push(name + ': alpha ' + role.alpha);
    for (const k of Object.keys(role)) if (!['raw', ...Object.keys(POINTS), 'list', 'fades', 'face', 'alpha', 'italic', ...WORDS].includes(k)) faults.push(name + ': holds ' + k + ' of its own');
    if (!['core', 'domain'].includes(role.of)) faults.push(name + ': says neither core nor domain');
  }
  faults.push(...Object.keys(raws).filter((n) => !used.has(n)).map((n) => n + ': no role uses it'));
  faults.push(...names.filter((n, i) => names.indexOf(n) !== i).map((n) => n + ': two raw values of one name'));
  const colours = Object.entries(data.raw.colour);
  faults.push(...colours.filter(([, v]) => !/^#[\da-f]{6}$/.test(v)).map(([n, v]) => n + ': ' + v + ' is not written #rrggbb'));
  faults.push(...colours.filter(([, v], i) => colours.findIndex(([, w]) => w === v) !== i).map(([n]) => n + ': a colour the palette has already'));
  for (const [group, steps] of Object.entries(data.raw)) {
    if (!Object.hasOwn(data.units, group)) faults.push(group + ': no unit');
    const all = Object.entries(steps);
    all.forEach(([n, v], i) => { if (i && typeof v === 'number' && v < all[i - 1][1]) faults.push(n + ': a scale runs from its smallest step up'); });
  }
  faults.push(...rowsOf(data).flatMap((r) => r.roles || []).filter((n) => !Object.hasOwn(data.roles, n)).map((n) => n + ': a row of a role that is not there'));
  if (faults.length) return faults;
  // Zero is the one step with no token; any other is a role.
  for (const [table, rows] of Object.entries(data.tables)) for (const r of rows) {
    if (typeof r.value === 'number' && r.value !== 0) faults.push(table + ' table: a row of ' + r.value + ' with no role');
    if (!words(data, r) && !r.name) faults.push(table + ' table: a row that says nothing of ' + (r.roles || []).join(' '));
  }
  return faults;
}

// ─── The stylesheet ───────────────────────────────────────────────────────────
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const bare = (n) => String(n).replace(/^0\./, '.');
// A solid said on purpose (alpha 1) is written out as one; a hex takes its short form.
function cssColour(hex, alpha) {
  if (alpha === undefined) return hex.replace(/^#(.)\1(.)\2(.)\3$/, '#$1$2$3');
  return alpha === 1 ? 'rgb(' + rgb(hex).join(', ') + ')' : 'rgba(' + rgb(hex).join(', ') + ', ' + alpha + ')';
}
const cssCurve = (points) => 'cubic-bezier(' + points.map(bare).join(', ') + ')';
const cssDrawing = (d) => 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 ' + d.box + ' ' + d.box + '\'%3E%3Cpath d=\'' + d.path +
  '\' fill=\'none\' stroke=\'black\' stroke-width=\'' + d.line + '\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E")';

function cssRaw(data, raws, name) {
  if (!Object.hasOwn(raws, name)) throw new Error(FILE + ' has no raw value "' + name + '"');
  const { group, value } = raws[name];
  if (group === 'colour') return cssColour(value);
  if (group === 'curve') return cssCurve(value);
  if (group === 'face') return value.join(', ');
  if (group === 'drawing') return cssDrawing(value);
  // An icon's size and line are multiplied by 1px where they are used (components.css).
  return value + (group === 'icon' ? '' : data.units[group] || '');
}

function cssValue(data, role, raws = rawsOf(data)) {
  const put = (name) => cssRaw(data, raws, name);
  if (role.size) return [role.italic && 'italic', put(role.weight), put(role.size) + '/' + (role.line ? put(role.line) : 'normal'), 'var(' + role.face + ')'].filter(Boolean).join(' ');
  if (role.blur && role.y) return ['0', put(role.y), put(role.blur), cssColour(raws[role.raw].value, role.alpha)].join(' ');
  if (role.list) return role.list.map(put).join(', ');
  if (role.fades) return role.fades.map((f) => 'linear-gradient(to ' + f.to + ', ' + put(f.raw) + ', transparent)').join(', ');
  const name = role.raw || role.weight || role.line || role.y || role.blur;
  return 'alpha' in role ? cssColour(raws[name].value, role.alpha) : put(name);
}

function rootCss(data) {
  const raws = rawsOf(data);
  return ['  :root {', ...Object.entries(data.roles).flatMap(([name, role]) => [
    ...(role.note ? ['    /* ' + role.note.join('\n       ') + ' */'] : []), '    ' + name + ': ' + cssValue(data, role, raws) + ';']), '  }'].join('\n');
}

// ─── The registry's tables ────────────────────────────────────────────────────
const tick = (v) => '`' + v + '`';
// What a row says: its own words, or its roles' put side by side.
const words = (data, row) => row.for || (row.roles || []).map((n) => data.roles[n].for).filter(Boolean).join(' / ');
const rawOf = (data, raws, name) => raws[data.roles[name].raw];

// The colours of one row, short: a second alpha of one colour is the alpha alone. A shadow is told in words.
function shortColours(data, row, raws) {
  if (row.roles.some((n) => data.roles[n].blur)) return '';
  let last = null;
  return row.roles.map((n) => {
    const { raw, alpha } = data.roles[n], same = raw === last, hex = raws[raw].value;
    last = raw;
    if (alpha === undefined) return hex;
    return same ? bare(alpha) : hex === '#ffffff' ? 'white at ' + bare(alpha) : 'rgba(' + rgb(hex).join(',') + ',' + bare(alpha) + ')';
  }).join(' / ');
}
const step = (data, row, raws) => tick(row.roles ? rawOf(data, raws, row.roles[0]).value : row.value);
const names = (row, join) => (row.roles || []).map(tick).join(join);

// Each table by its header's first cell: the header, and a row's cells.
const TABLES = {
  Token: [['Token', 'Value', 'Role'], (d, r, raws) => [names(r, ' / '), shortColours(d, r, raws), words(d, r)]],
  'Other token': [['Other token', 'Role'], (d, r) => [names(r, ' '), words(d, r)]],
  Domain: [['Domain', 'Tokens', 'Selectors'], (d, r) => [r.name, r.set || names(r, ' '), r.selectors]],
  Height: [['Height', 'For', 'Token'], (d, r, raws) => [step(d, r, raws), words(d, r), names(r, ' ')]],
  Radius: [['Radius', 'For', 'Token'], (d, r, raws) => [r.unit ? tick(rawOf(d, raws, r.roles[0]).value + d.units.radius) : step(d, r, raws), words(d, r), names(r, ' ')]],
  Style: [['Style', 'Size', 'Weight', 'Where', 'Token'], (d, r, raws) => {
    const s = d.roles[r.roles[0]], of = (n) => raws[n].value;
    return [r.name, tick(of(s.size)), of(s.weight) + (s.italic ? ' italic' : '') + (r.line ? ', line height ' + of(s.line) : ''), words(d, r), names(r, ' ')];
  }],
  Gap: [['Gap', 'For', 'Token'], (d, r, raws) => [step(d, r, raws), words(d, r), names(r, ' ')]],
  'Icon size': [['Icon size', 'Where'], (d, r, raws) => [step(d, r, raws), words(d, r)]],
  Motion: [['Motion', 'In', 'Out', 'From', 'How'], (d, r) => [tick(r.name), ...[0, 1].map((i) => (r.roles && r.roles[i] ? tick(cssValue(d, d.roles[r.roles[i]])) : '')), r.from || '', words(d, r)]],
  Curve: [['Curve', 'Value', 'Use'], (d, r) => [r.name ? tick(r.name) : names(r, ' '), r.value || tick(cssValue(d, d.roles[r.roles[0]])), words(d, r)]],
};

function tableMd(data, table) {
  const [head, cells] = TABLES[table], raws = rawsOf(data);
  return [line(head), '|' + '---|'.repeat(head.length), ...data.tables[table].map((r) => line(cells(data, r, raws)))].join('\n');
}

module.exports = { FILE, TABLES: Object.keys(TABLES), format, rawsOf, valueFaults, cssValue, rootCss, tableMd };
