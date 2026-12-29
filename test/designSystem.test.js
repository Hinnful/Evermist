'use strict';

// The design system, checked against every stylesheet. The lists (radii, heights, type sizes, the atom
// registry, the contrast pairs) are the tables in
// .claude/rules/design-system.md. Nothing breaks a rule today, so one break fails.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { lookScan, bareScan, handScan, tally } = require('../tools/coverage/scan');
const { MAKERS, rulesText, table, ticks } = require('../tools/coverage/registry');

const ROOT = path.join(__dirname, '..');
const CSS_DIR = path.join(ROOT, 'src/css');
const RULES = rulesText();

function readLists(md) {
  const num = (v) => (v.endsWith('%') || v.endsWith('px') && v !== '0px' ? v : String(parseFloat(v)));
  const sizes = table(md, 'Style').flatMap((r) => ticks(r[1]));
  return {
    radii: new Set(table(md, 'Radius').map((r) => num(ticks(r[0])[0]))),
    heights: table(md, 'Height').map((r) => parseFloat(ticks(r[0])[0])),
    fontSizes: sizes.filter((s) => !s.includes('-')).map(parseFloat),
    fontRanges: sizes.filter((s) => s.includes('-')).map((s) => s.split('-').map(parseFloat)),
    gaps: table(md, 'Gap').map((r) => parseFloat(ticks(r[0])[0])),
    atoms: table(md, 'Atom').flatMap((r) => ticks(r[1]).map((sel) => ({
      sel, heights: ticks(r[2] || '').map(parseFloat), type: ticks(r[3] || '').map(parseFloat)[0],
    }))),
    pairs: table(md, 'Text').map((r) => ({ text: ticks(r[0])[0], on: ticks(r[1])[0], min: parseFloat(r[2]) })),
    motion: table(md, 'Motion').map((r) => ({ kind: ticks(r[0])[0], in: ticks(r[1])[0], out: ticks(r[2])[0] })),
    curves: table(md, 'Curve').map((r) => ({ name: ticks(r[0])[0], value: ticks(r[1])[0] })),
    loops: table(md, 'Loop').flatMap((r) => ticks(r[1])),
    exempt: table(md, 'Exempt').flatMap((r) => ticks(r[1])),
    brand: table(md, 'Domain').filter((r) => r[0].startsWith('Brand mark')).flatMap((r) => ticks(r[2])),
  };
}
const LISTS = readLists(RULES);

// Split on commas outside parentheses, so :is(a, b) stays whole.
function splitTop(s) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') depth--;
    else if (s[i] === ',' && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out.map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// Every rule as { file, sels, decls }, @media and @supports opened, @keyframes kept as one rule.
function parseCss(css, file, out = []) {
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open < 0) break;
    const prelude = css.slice(i, open).trim();
    let depth = 1, j = open + 1;
    for (; j < css.length && depth; j++) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}') depth--;
    }
    const body = css.slice(open + 1, j - 1);
    if (/^@(media|supports)/.test(prelude)) parseCss(body, file, out);
    else {
      const decls = [];
      for (const d of body.replace(/[{}]/g, ';').split(';')) {
        const c = d.indexOf(':');
        if (c > 0) decls.push({ prop: d.slice(0, c).trim().toLowerCase(), value: d.slice(c + 1).trim() });
      }
      out.push({ file, sels: prelude.startsWith('@') ? [prelude] : splitTop(prelude), decls, body });
    }
    i = j;
  }
  return out;
}

const NAMED = 'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
  'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen ' +
  'darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray ' +
  'darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia ' +
  'gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender ' +
  'lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink ' +
  'lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta ' +
  'maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise ' +
  'mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
  'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red ' +
  'rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow ' +
  'springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen';
const COLOUR = new RegExp('#[0-9a-f]{3,8}\\b|\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\([^)]*\\)|(?<![\\w-])(?:' +
  NAMED.split(' ').join('|') + ')(?![\\w-])', 'gi');
// url() holds SVG markup whose fills are not the interface's colours.
const colourLiterals = (value) => value.replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/g, '').match(COLOUR) || [];

function rgbOf(lit) {
  let m = /^#([0-9a-f]{3,8})$/i.exec(lit);
  if (m) {
    const h = m[1].length <= 4 ? m[1].replace(/./g, '$&$&') : m[1];
    return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)).concat(h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1);
  }
  m = /^rgba?\(([^)]*)\)$/i.exec(lit);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  if (/^white$/i.test(lit)) return [255, 255, 255, 1];
  if (/^black$/i.test(lit)) return [0, 0, 0, 1];
  return null;
}

// Near-black is a shadow, a veil or the dark behind a picture, never an interface colour; white is text on a
// solid fill only where the same rule lays that fill.
const NEAR_BLACK = 26;
const SOLID_FILL = /(?:^|;)\s*background(?:-color)?\s*:\s*var\(\s*--(?:b|r)-solid/;
function exempt(prop, lit, body) {
  const c = rgbOf(lit);
  if (!c) return false;
  if (prop !== 'color') return Math.max(c[0], c[1], c[2]) <= NEAR_BLACK;
  return c[0] === 255 && c[1] === 255 && c[2] === 255 && c[3] === 1 && SOLID_FILL.test(body);
}

const RADIUS_PROPS = /^border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius$/;
const COLOURED_VAR = /var\(\s*--(?:b|r|y)-/;
const touches = (sel, frags) => frags.some((f) => sel.includes(f));

// The simple parts of a compound: tags, classes, ids, attributes.
const parts = (compound) => compound.match(/\.[\w-]+|#[\w-]+|\[[^\]]+\]|^[a-z][\w-]*/gi) || [];
// The entries (atoms by default) whose selector names this one's subject; a pseudo-element is another box and names none.
function atomsOf(sel, list = LISTS.atoms) {
  const bare = sel.replace(/::?[\w-]+(\([^)]*\))?/g, (p) => (p.startsWith('::') ? p : ''));
  const chain = bare.split(/\s*[\s>+~]\s*/).filter(Boolean);
  const subject = chain[chain.length - 1] || '';
  if (subject.includes('::')) return [];
  const have = new Set(parts(subject));
  return list.filter((a) => {
    const ac = a.sel.split(/\s*[\s>]\s*/);
    const want = parts(ac[ac.length - 1]);
    if (!want.every((p) => have.has(p))) return false;
    return ac.slice(0, -1).every((anc) => bare.slice(0, bare.length - subject.length).includes(anc));
  });
}
const pxOf = (value) => (/var\(|calc\(/.test(value) ? null : (/^(-?\d*\.?\d+)px$/.exec(value) || [])[1]);
// The Style table's values, `--t-…` on :root in base.css; `font: var(--t-…)` reads as the value it names.
const TEXT_TOKENS = Object.fromEntries(Object.entries(tokens(fs.readFileSync(path.join(CSS_DIR, 'base.css'), 'utf8')))
  .filter(([k]) => k.startsWith('--t-')));
const STYLE_VAR = /^var\(\s*(--t-[\w-]+)\s*\)$/;
const fontPx = (prop, value, toks = TEXT_TOKENS) => {
  const named = prop === 'font' && STYLE_VAR.exec(value.trim());
  if (named && toks[named[1]]) value = toks[named[1]].replace(/var\([^)]*\)/g, 'face');
  if (/var\(|calc\(/.test(value)) return null;
  if (prop === 'font-size') return pxOf(value);
  const m = /(\d*\.?\d+)px\s*(?:\/|\s)/.exec(value + ' ');
  return m ? m[1] : null;
};
const fontOnScale = (n) => LISTS.fontSizes.includes(n) || LISTS.fontRanges.some(([lo, hi]) => n >= lo && n <= hi);

// A transition or animation rides the motion tokens, is the hover colour at 120ms, or plays a registered Loop.
const MOTION_PROPS = /^(?:transition|transition-duration|transition-timing-function|animation|animation-name)$/;
const TOKEN_TIME = /^var\(\s*--m-[\w-]+\s*\)$/;
const TOKEN_CURVE = /^(?:var\(\s*--m-[\w-]+\s*\)|linear)$/;
function motionOk(prop, value) {
  const v = value.replace(/\s*!important$/, '').trim();
  if (v === 'none') return true;
  if (prop === 'transition-duration') return splitTop(v).every((d) => TOKEN_TIME.test(d));
  if (prop === 'transition-timing-function') return splitTop(v).every((d) => TOKEN_CURVE.test(d));
  if (prop.startsWith('animation')) {
    return splitTop(v).every((part) => part.split(/\s+/).some((w) => LISTS.loops.includes(w)));
  }
  return splitTop(v).every((part) => {
    const words = part.match(/var\([^)]*\)|cubic-bezier\([^)]*\)|\S+/g) || [];
    const [what, time, curve, ...rest] = words;
    if (what === 'none') return true;
    return TOKEN_TIME.test(time || '') && (curve === undefined || TOKEN_CURVE.test(curve)) && rest.length === 0;
  });
}

// Every time and shift of motion is one of a few steps (design-system.md, Motion).
const MOTION_STEPS = ['40ms', '60ms', '90ms', '100ms', '150ms', '6px', '12px', '20px'];
function motionStepFaults(map) {
  return Object.entries(map).filter(([t, v]) => t.startsWith('--m-') && /^[\d.]+(?:ms|s|px)$/.test(v) && !MOTION_STEPS.includes(v)).map(([t, v]) => t + ' is ' + v);
}

// Script code moves only through motion.js; the Player's scene cover and the undo timer bar keep their own.
const MOTION_JS_OWNERS = new Set(['ui/motion.js', 'player/playerMap.js', 'scenes/sceneDelete.js']);
function motionInScripts(dir) {
  const faults = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith('.js') && !MOTION_JS_OWNERS.has(r)) {
        fs.readFileSync(path.join(dir, r), 'utf8').split('\n').forEach((line, i) => {
          if (/\.animate\(|\.style\.(?:transition|animation)\b/.test(line)) faults.push(r + ':' + (i + 1) + ' ' + line.trim());
        });
      }
    }
  };
  walk('');
  return faults;
}

// Each stylesheet as [file, css without comments]; with `splash`, the start-up splash's own <style> too.
function sheets(dir, { skip, splash } = {}) {
  const out = fs.readdirSync(dir).filter((f) => f.endsWith('.css') && f !== skip).sort()
    .map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]);
  if (splash) out.push(['splash.html', [...fs.readFileSync(splash, 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')]);
  return out.map(([f, css]) => [f, css.replace(/\/\*[\s\S]*?\*\//g, '')]);
}
const SPLASH = path.join(ROOT, 'splash.html');

// Every rule's breaks, by rule name and file.
function scan(src) {
  const found = { colours: {}, radii: {}, heights: {}, fontSizes: {}, roles: {}, gaps: {}, uppercase: {}, borderLeft: {}, motion: {} };
  const where = {};
  const hit = (rule, file, what) => {
    found[rule][file] = (found[rule][file] || 0) + 1;
    (where[rule + ' ' + file] = where[rule + ' ' + file] || []).push(what);
  };
  for (const [file, css] of Array.isArray(src) ? src : sheets(src)) {
    for (const rule of parseCss(css, file)) {
      const label = rule.sels.join(', ');
      if (rule.sels[0].startsWith('@font-face')) continue;
      const tokenHome = file === 'base.css' && rule.sels.length === 1 && rule.sels[0] === ':root';
      const atoms = rule.sels.flatMap((sel) => atomsOf(sel));
      for (const { prop, value } of rule.decls) {
        if (!tokenHome) {
          for (const lit of colourLiterals(value)) if (!exempt(prop, lit, rule.body)) hit('colours', file, label + ' ' + lit);
        }
        if (RADIUS_PROPS.test(prop) && !/var\(|calc\(/.test(value)) {
          for (const v of value.split(/[\s/]+/).filter(Boolean)) {
            const n = /^0(px)?$/.test(v) ? '0' : /^\d*\.?\d+px$/.test(v) ? (v === '999px' ? v : String(parseFloat(v))) : v;
            if (!LISTS.radii.has(n)) hit('radii', file, label + ' ' + v);
          }
        }
        if (atoms.length && (prop === 'height' || prop === 'min-height')) {
          const n = pxOf(value);
          const ok = LISTS.heights.concat(...atoms.map((a) => a.heights));
          if (n !== null && n !== undefined && !ok.includes(parseFloat(n))) hit('heights', file, label + ' ' + value);
        }
        if (prop === 'font-size' || prop === 'font') {
          const n = fontPx(prop, value);
          if (n !== null && n !== undefined && !fontOnScale(parseFloat(n))) hit('fontSizes', file, label + ' ' + value);
          const want = atoms.map((a) => a.type).filter((t) => t !== undefined);
          if (n !== null && n !== undefined && want.length && !want.includes(parseFloat(n))) hit('roles', file, label + ' ' + value);
        }
        if (/^(?:row-|column-)?gap$/.test(prop) && !/var\(|calc\(/.test(value)) {
          for (const v of value.split(/\s+/).filter(Boolean)) {
            const n = /^0(px)?$/.test(v) ? 0 : /^\d*\.?\d+px$/.test(v) ? parseFloat(v) : null;
            if (n === null || !LISTS.gaps.includes(n)) hit('gaps', file, label + ' ' + v);
          }
        }
        if (prop === 'text-transform' && /uppercase/i.test(value)) hit('uppercase', file, label);
        if (MOTION_PROPS.test(prop) && !rule.sels.every((sel) => touches(sel, LISTS.exempt)) && !motionOk(prop, value)) {
          hit('motion', file, label + ' ' + prop + ': ' + value);
        }
        if (/^border-(?:left|inline-start)(?:-color)?$/.test(prop)) {
          const lits = colourLiterals(value).map(rgbOf);
          const chromatic = lits.some((c) => !c || c[0] !== c[1] || c[1] !== c[2]);
          if (chromatic || COLOURED_VAR.test(value)) hit('borderLeft', file, label + ' ' + value);
        }
      }
    }
  }
  return { found, where };
}

// ── Components: an atom with a component is drawn in components.css alone ──
// Every row of the Atom table, its Selectors and its Hooks, plus a bare `button`, which no screen may draw either.
const ENTRIES = table(RULES, 'Atom').flatMap((r) => [...ticks(r[1]), ...ticks(r[4] || '')].map((sel) => ({ sel, atom: r[0] })))
  .concat({ sel: 'button', atom: 'button' });
const HOOKS = table(RULES, 'Atom').flatMap((r) => ticks(r[4] || ''));
const OWNED = /^(?:height|min-height|padding(?:-(?:top|right|bottom|left|inline|block)(?:-start|-end)?)?|border(?:-(?:top|bottom)-(?:left|right))?-radius|background(?:-color|-image)?|color|font(?:-size|-weight|-family|-style)?|line-height|text-box(?:-trim|-edge)?|(?:row-|column-)?gap|align-items|border(?:-(?:top|right|bottom|left|inline|block)(?:-start|-end)?)?(?:-(?:width|style|color))?|box-shadow|outline(?:-(?:width|style|color|offset))?|opacity)$/;
// Inside an atom, its label's trim and line height and its icon's size are the atom's too.
const INNER = /^(?:line-height|text-box(?:-trim|-edge)?)$/;
const single = ENTRIES.filter((e) => !/[\s>]/.test(e.sel) && e.sel !== 'button');

function ownedScan(dir, skip = 'components.css') {
  const found = {}, where = {};
  const hit = (atom, file, what) => {
    (found[atom] = found[atom] || {})[file] = (found[atom][file] || 0) + 1;
    (where[atom + ' ' + file] = where[atom + ' ' + file] || []).push(what);
  };
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.css') && f !== skip).sort()) {
    const css = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const rule of parseCss(css, file)) {
      if (rule.sels[0].startsWith('@')) continue;
      for (const sel of rule.sels) {
        const own = atomsOf(sel, ENTRIES).sort((a, b) => b.sel.length - a.sel.length)[0];
        const chain = sel.replace(/::?[\w-]+(\([^)]*\))?/g, '').split(/\s*[\s>+~]\s*/).filter(Boolean);
        const subject = parts(chain[chain.length - 1] || '');
        const box = chain.slice(0, -1).map(parts).map((have) => single.find((e) => parts(e.sel).every((p) => have.includes(p))))
          .filter(Boolean).pop();
        for (const { prop } of rule.decls) {
          if (own && OWNED.test(prop)) hit(own.atom, file, sel + ' { ' + prop + ' }');
          else if (!own && box && (INNER.test(prop) || (subject.includes('svg') && /^(?:width|height)$/.test(prop)))) {
            hit(box.atom, file, sel + ' { ' + prop + ' }');
          }
        }
      }
    }
  }
  return { found, where };
}

// A sub-header sets no space below itself: the Labelled molecule's gap is the space to what it names (design-system.md,
// "Molecules"). A margin or padding whose bottom part is not zero, on a rule whose subject is a sub-header, is a fault.
const bottomOf = (prop, value) => {
  if (/^(?:margin|padding)-(?:bottom|block-end)$/.test(prop)) return value;
  const w = value.split(/\s+/).filter(Boolean);
  if (/^(?:margin|padding)$/.test(prop)) return w[w.length >= 3 ? 2 : 0];
  if (/^(?:margin|padding)-block$/.test(prop)) return w[1] || w[0];
  return null;
};
function subScan(dir, skip = 'components.css') {
  const { found, where, hit } = tally('subs');
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.css') && f !== skip).sort()) {
    const css = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const rule of parseCss(css, file)) {
      if (rule.sels[0].startsWith('@')) continue;
      for (const sel of rule.sels) {
        const own = atomsOf(sel, ENTRIES).sort((a, b) => b.sel.length - a.sel.length)[0];
        if (!own || own.atom !== 'Sub-header') continue;
        for (const { prop, value } of rule.decls) {
          const b = bottomOf(prop, value);
          if (b == null || /^-?0(?:px)?$/.test(b)) continue;
          hit(file, sel + ' { ' + prop + ': ' + value + ' }');
        }
      }
    }
  }
  return { found, where };
}

// A <button> in index.html or a script carries a component class, or a script makes it through components.js.
const BARE_BUTTON = [/<button\b[^>]*>/g, /createElement\(\s*['"]button['"]\s*\)/g, /\(\s*['"]button['"]\s*,/g];
function buttonScan(files) {
  const { found, where, hit } = tally('buttons');
  for (const [rel, text] of files) {
    for (const re of BARE_BUTTON) {
      for (const m of text.matchAll(re)) {
        const cls = m[0].startsWith('<button') && (/\bclass\s*=\s*["']([^"']*)/.exec(m[0]) || [])[1];
        if (cls && cls.split(/\s+/).some((c) => c.startsWith('ui-'))) continue;
        hit(rel, text.slice(0, m.index).split('\n').length + ': ' + m[0].slice(0, 60));
      }
    }
  }
  return { found, where };
}
function appFiles() {
  const out = [['index.html', fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')]];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
      const r = rel + '/' + e.name;
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith('.js') && !['src/ui/components.js', 'src/ui/controls.js', 'src/ui/pageParts.js', 'src/ui/changelogData.js'].includes(r)) out.push([r, fs.readFileSync(path.join(ROOT, r), 'utf8')]);
    }
  };
  walk('src');
  return out;
}

// A box set right by a few pixels up or down is centred by hand; a component centres its own content. A keyframe is a
// moment of a motion, not a place; the Exempt selectors are the
// map's own (the Campaign's cards and marker), placed by their own rules.
function nudgeScan(dir) {
  const { found, where, hit } = tally('nudges');
  const small = (v) => { const n = Math.abs(parseFloat(v)); return n >= 0.5 && n <= 4; };
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.css')).sort()) {
    const css = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const rule of parseCss(css, file)) {
      if (rule.sels[0].startsWith('@') || rule.sels.every((sel) => touches(sel, LISTS.exempt))) continue;
      for (const { prop, value } of rule.decls) {
        const px = /^(-?\d*\.?\d+)px$/.exec(value);
        const ys = [...value.matchAll(/translateY\(\s*(-?[\d.]+)px\s*\)|translate\(\s*[^,()]+,\s*(-?[\d.]+)px\s*\)/g)].map((m) => m[1] || m[2]);
        if (prop === 'translate') { const w = value.split(/\s+/); if (/px$/.test(w[1] || '')) ys.push(w[1]); }
        if ((/^(?:top|bottom|margin-top|margin-bottom)$/.test(prop) && px && small(px[1])) || ys.some(small)) {
          hit(file, rule.sels.join(', ') + ' { ' + prop + ': ' + value + ' }');
        }
      }
    }
  }
  return { found, where };
}

// ── Screens: text comes from a component's Style role, space from a component, a molecule or a Gap-table gap ──
// A screen selector (one that names no atom or hook; those are ownedScan's) keeps width and place.
const TEXT_PROPS = /^(?:font(?:-size|-weight|-family|-style)?|line-height|letter-spacing)$/;
// The system's own text: a Style value, what the element sits in, the Style table's face, no text at all (a glyph hidden
// behind a mask), or text the Campaign scales with the map (--wz --iz --gs --uz) and the name plate's skin (--plate-…).
const MAP_SCALED = /var\(\s*--(?:wz|iz|gs|uz|plate-[\w-]+)\b/;
const styleValue = (prop, value) => {
  const v = value.replace(/\s*!important$/, '').trim();
  if (MAP_SCALED.test(v) || (prop === 'font-family' && v === 'var(--t-face)')) return true;
  return prop === 'font' ? STYLE_VAR.test(v) || v === 'inherit' : prop === 'font-size' && /^0(?:px)?$/.test(v);
};

// Every font in components.css is a Style value (design-system.md, "One text style is one value"): `font: var(--t-…)`
// naming a token base.css defines, `inherit`, a zero font-size, or a unitless line height for text that wraps.
function fontValueFaults(css, toks = TEXT_TOKENS) {
  const faults = [];
  for (const rule of parseCss(css.replace(/\/\*[\s\S]*?\*\//g, ''), 'components.css')) {
    if (rule.sels[0].startsWith('@')) continue;
    for (const { prop, value } of rule.decls) {
      if (!TEXT_PROPS.test(prop)) continue;
      const v = value.replace(/\s*!important$/, '').trim(), at = rule.sels.join(', ') + ' { ' + prop + ': ' + v + ' }';
      for (const m of v.matchAll(/var\(\s*(--t-[\w-]+)/g)) if (!toks[m[1]]) faults.push(at + ': base.css defines no ' + m[1]);
      const ok = styleValue(prop, v) || (prop === 'line-height' && /^(?:\d*\.?\d+|inherit|normal)$/.test(v));
      if (!ok) faults.push(at + ': a literal ' + prop);
    }
  }
  return faults;
}

// Each Style row names its tokens, each is defined, and its size is the row's.
function styleTokenFaults(rows, toks = TEXT_TOKENS) {
  const faults = [];
  for (const r of rows) {
    const names = ticks(r[4] || '').filter((n) => n.startsWith('--t-'));
    if (!names.length) faults.push(r[0] + ': no --t- token in its Token cell');
    const sizes = ticks(r[1]).flatMap((x) => x.split('-').map(parseFloat));
    for (const n of names) {
      if (!toks[n]) { faults.push(r[0] + ': base.css defines no ' + n); continue; }
      const px = parseFloat(fontPx('font', 'var(' + n + ')', toks));
      if (!(px >= Math.min(...sizes) - 0.01 && px <= Math.max(...sizes) + 0.01)) faults.push(r[0] + ': ' + n + ' is ' + px + 'px');
    }
  }
  return faults;
}
// ── Space, heights and radii: one token each (design-system.md, "Scales") ──
// A gap, padding, margin or radius anywhere, and an atom's height, takes a token from :root in base.css; what stays a
// literal is zero, a 1px hairline, and a size the Campaign scales with the map (--wz --iz --gs --uz). A ::before or ::after draws its own
// (a hint's arrow, a mark).
const SPACE_PROPS = /^(?:(?:row-|column-)?gap|padding(?:-[a-z-]+)?|margin(?:-[a-z-]+)?|border(?:-[a-z]+-[a-z]+)?-radius)$/;
const spaceLiterals = (value) => (/var\(\s*--(?:wz|iz|gs|uz)\s*\)/.test(value) ? [] :
  (value.replace(/var\([^)]*\)/g, '').match(/-?\d*\.?\d+(?:px|%)/g) || []).filter((l) => !/^-?[01]px$/.test(l)));
function spaceScan(src) {
  const { found, where, hit } = tally('spaces');
  for (const [file, css] of src) {
    for (const rule of parseCss(css, file)) {
      if (rule.sels[0].startsWith('@') || rule.sels.every((sel) => touches(sel, LISTS.brand))) continue;
      if (file === 'base.css' && rule.sels.length === 1 && rule.sels[0] === ':root') continue;
      if (rule.sels.every((sel) => /::(?:before|after)/.test(sel))) continue;
      const atom = rule.sels.some((sel) => atomsOf(sel).length);
      for (const { prop, value } of rule.decls) {
        const lits = SPACE_PROPS.test(prop) ? spaceLiterals(value)
          : atom && /^(?:min-)?height$/.test(prop) && !/var\(|calc\(/.test(value) ? value.match(/\d*\.?\d+px/g) || [] : [];
        if (!lits.length) continue;
        hit(file, rule.sels.join(', ') + ' { ' + prop + ': ' + value + ' }');
      }
    }
  }
  return { found, where };
}

// A padding is one value or two (vertical, horizontal): never three or four different sides, never one side alone.
function words(v) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of v.replace(/\s*!important$/, '').trim()) {
    if (/\s/.test(ch) && !depth) { if (cur) out.push(cur); cur = ''; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
function padScan(src) {
  const { found, where, hit } = tally('paddings');
  for (const [file, css] of src) {
    for (const rule of parseCss(css, file)) {
      if (rule.sels[0].startsWith('@')) continue;
      for (const { prop, value } of rule.decls) {
        const w = words(value);
        const bad = /^padding-(?:top|right|bottom|left|(?:block|inline)-(?:start|end))$/.test(prop) ||
          (/^padding-(?:block|inline)$/.test(prop) && w.length > 1 && w[0] !== w[1]) ||
          (prop === 'padding' && (w.length === 3 ? w[0] !== w[2] : w.length === 4 && (w[0] !== w[2] || w[1] !== w[3])));
        if (!bad) continue;
        hit(file, rule.sels.join(', ') + ' { ' + prop + ': ' + value + ' }');
      }
    }
  }
  return { found, where };
}

// A spacer builds space a gap or padding should give: an empty pseudo-element in the flow that draws nothing (no fill,
// line, mask or shadow) and only holds a width or height open, or any text-indent.
const DRAWS = /^(?:background(?:-color|-image)?|border(?:-[a-z-]+)?|outline(?:-[a-z]+)?|box-shadow|(?:-webkit-)?mask(?:-[a-z-]+)?|filter)$/;
function spacerScan(src) {
  const { found, where, hit } = tally('spacers');
  for (const [file, css] of src) {
    for (const rule of parseCss(css, file)) {
      if (rule.sels[0].startsWith('@')) continue;
      const label = rule.sels.join(', ');
      const v = (p) => (rule.decls.filter((d) => d.prop === p).pop() || {}).value;
      for (const { prop, value } of rule.decls) if (prop === 'text-indent' && setsSpace(value)) hit(file, label + ' { text-indent: ' + value + ' }');
      if (!rule.sels.every((sel) => /::(?:before|after)/.test(sel)) || !/^(?:''|"")$/.test(v('content') || '')) continue;
      if (/^(?:absolute|fixed)$/.test(v('position') || '')) continue;
      const holds = rule.decls.some((d) => /^(?:min-)?(?:width|height)$/.test(d.prop) && setsSpace(d.value));
      const draws = rule.decls.some((d) => DRAWS.test(d.prop) && !/^(?:none|0|transparent)$/.test(d.value));
      if (holds && !draws) hit(file, label + ' { content: ' + v('content') + ' }');
    }
  }
  return { found, where };
}

// Each Gap, Height and Radius row names its token in its last cell, defined on :root in base.css at the row's value; a
// row of 0 needs none.
function tokenTableFaults(rows, toks) {
  const faults = [];
  for (const r of rows) {
    const value = ticks(r[0])[0], names = ticks(r[r.length - 1]).filter((n) => n.startsWith('--'));
    if (!names.length) { if (parseFloat(value) !== 0) faults.push(value + ': no token in its Token cell'); continue; }
    for (const n of names) {
      const v = toks[n];
      if (v === undefined) faults.push(value + ': base.css defines no ' + n);
      else if (parseFloat(v) !== parseFloat(value) || v.endsWith('%') !== value.endsWith('%')) faults.push(value + ': ' + n + ' is ' + v);
    }
  }
  return faults;
}
const setsSpace = (value) => value.replace(/\s*!important$/, '').split(/\s+/).some((v) => !/^(?:-?0(?:px)?|auto)$/.test(v));
function screenScan(src) {
  const found = { text: {}, margins: {}, padding: {} }, where = {};
  const hit = (rule, file, what) => {
    found[rule][file] = (found[rule][file] || 0) + 1;
    (where[rule + ' ' + file] = where[rule + ' ' + file] || []).push(what);
  };
  for (const [file, css] of Array.isArray(src) ? src : sheets(src, { skip: 'components.css', splash: SPLASH })) {
    for (const rule of parseCss(css, file)) {
      if (rule.sels[0].startsWith('@') || rule.sels.every((sel) => touches(sel, LISTS.brand))) continue;
      const screen = !rule.sels.some((sel) => atomsOf(sel, ENTRIES).length);
      const label = rule.sels.join(', ');
      for (const { prop, value } of rule.decls) {
        if (screen && TEXT_PROPS.test(prop) && !styleValue(prop, value)) hit('text', file, label + ' { ' + prop + ': ' + value + ' }');
        if (/^margin/.test(prop) && setsSpace(value)) hit('margins', file, label + ' { ' + prop + ': ' + value + ' }');
        if (screen && /^padding/.test(prop) && value.split(/\s+/).some((v) => /^\d*\.?\d+px$/.test(v) && !LISTS.gaps.includes(parseFloat(v)))) {
          hit('padding', file, label + ' { ' + prop + ': ' + value + ' }');
        }
      }
    }
  }
  return { found, where };
}

// A component restyled under another class the markup puts on it: `.mu-filterfield` on a `ui-field` is the field.
// Variant words of components.css, and hooks (ownedScan sees those) are not other names.
function coClasses(files, componentsCss) {
  const co = {};
  const note = (list) => {
    const cls = list.split(/\s+/).filter((c) => /^[a-z][\w-]*$/.test(c));
    const ui = cls.filter((c) => c.startsWith('ui-'));
    if (ui.length) for (const c of cls) if (!c.startsWith('ui-')) (co[c] = co[c] || new Set()).add(ui[0]);
  };
  for (const [, text] of files) {
    for (const m of text.matchAll(/class="([^"]*)"/g)) note(m[1]);
    for (const m of text.matchAll(/["'`]([a-z][\w\s-]*)["'`]/g)) if (/(?:^|\s)ui-[\w-]+/.test(m[1])) note(m[1]);
  }
  const variant = (c) => new RegExp('\\.ui-[\\w-]+(?:\\.[\\w-]+)*\\.' + c.replace(/-/g, '\\-') + '(?![\\w-])').test(componentsCss);
  for (const c of Object.keys(co)) if (variant(c)) delete co[c];
  return co;
}
function coClassScan(src, co) {
  const { found, where, hit } = tally('coclass');
  for (const [file, css] of Array.isArray(src) ? src : sheets(src, { skip: 'components.css' })) {
    for (const rule of parseCss(css, file)) {
      if (rule.sels[0].startsWith('@')) continue;
      for (const sel of rule.sels) {
        if (atomsOf(sel, ENTRIES).length || /::/.test(sel)) continue;
        const chain = sel.replace(/:[\w-]+(\([^)]*\))?/g, '').split(/\s*[\s>+~]\s*/).filter(Boolean);
        const c = parts(chain[chain.length - 1] || '').map((p) => p.slice(1)).find((p) => co[p]);
        if (!c) continue;
        for (const { prop } of rule.decls) if (OWNED.test(prop)) {
          hit(file, sel + ' { ' + prop + ' } on ' + [...co[c]].join('/'));
        }
      }
    }
  }
  return { found, where };
}

// A look a script sets inline: a property a stylesheet owns, written through .style, setProperty, cssText or a style
// attribute. A value the DM picks (a swatch, an effect's colour) goes through a custom property the stylesheet reads.
const LOOK_JS = /\.style\.(?:color|background|backgroundColor|font\w*|padding\w*|margin\w*|border\w*|boxShadow|outline\w*|lineHeight|letterSpacing|gap|rowGap|columnGap)\s*=(?!=)|setProperty\(\s*['"](?:color|background|font|padding|margin|border|box-shadow|outline|line-height|letter-spacing|gap)/;
const LOOK_INLINE = /(?:cssText\s*[+]?=|style\s*=\s*\\?["'`])[^\n]*?(?<![\w-])(?:color|background(?:-color)?|font(?:-size|-weight)?|padding(?:-\w+)?|margin(?:-\w+)?|border(?:-\w+)*|box-shadow|line-height|letter-spacing|gap)\s*:/;
function scriptStyleScan(files) {
  const { found, where, hit } = tally('scriptStyles');
  for (const [rel, text] of files) {
    text.split('\n').forEach((line, i) => {
      if (!LOOK_JS.test(line) && !LOOK_INLINE.test(line)) return;
      hit(rel, (i + 1) + ': ' + line.trim().slice(0, 80));
    });
  }
  return { found, where };
}
// A menu row, a window footer, a thing or a pill written as a class string in a script, and a control disabled by hand
// (`.disabled =`): each is built by its builder in components.js, which keeps its parts, its order and its why. A
// selector (`.ui-thing`) only reads one.
const BY_HAND = /(?<![.\w-])ui-(?:menu-row|wfoot|thing|pill)(?![\w-])|\.disabled\s*=(?!=)/g;
function builderScan(files) {
  const { found, where, hit } = tally('builders');
  for (const [rel, text] of files) {
    for (const m of text.matchAll(BY_HAND)) {
      hit(rel, text.slice(0, m.index).split('\n').length + ': ' + m[0]);
    }
  }
  return { found, where };
}
const pageFiles = () => appFiles().concat(['stage.html', 'splash.html'].map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]));

// ── Icons: every icon from icons.js at a size of the Icon size table (design-system.md, "Icons") ──
const ICON_SIZES = table(RULES, 'Icon size').map((r) => parseFloat(ticks(r[0])[0]));
const ICON_EXEMPT = table(RULES, 'Icon exempt').flatMap((r) => ticks(r[1]));
const exemptFile = (rel) => ICON_EXEMPT.includes(rel);
const exemptMark = (text) => ICON_EXEMPT.some((t) => /^[.#]/.test(t) && new RegExp('(?<![\\w-])' + t.slice(1) + '(?![\\w-])').test(text));
const SVG_MADE = /<svg\b|createElementNS\([^)]*['"]svg['"]\s*\)/g;

// An svg drawn outside icons.js, one marked by the Icon exempt table aside: its file, or a mark on its own line.
function svgScan(files) {
  const { found, where, hit } = tally('svgs');
  for (const [rel, text] of files) {
    if (rel === 'src/ui/icons.js' || exemptFile(rel)) continue;
    text.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(SVG_MADE)) {
        if (exemptMark(line)) continue;
        hit(rel, (i + 1) + ': ' + line.slice(m.index, m.index + 60));
      }
    });
  }
  return { found, where };
}

// An icon sized off the table: a width or height on an svg or an icon outside the .ui-icon rule, an --ic that is no
// size token, a uiIcon(k, n) or data-size off the table, and base.css's tokens against the table.
function iconSizeFaults(css, files, base) {
  const faults = [];
  const ok = (v) => { const m = /^var\(--icon-(\d+)\)$/.exec(v); return !!m && ICON_SIZES.includes(+m[1]); };
  for (const [file, text] of css) {
    for (const rule of parseCss(text.replace(/\/\*[\s\S]*?\*\//g, ''), file)) {
      if (rule.sels[0].startsWith('@')) continue;
      for (const sel of rule.sels) {
        if (exemptMark(sel)) continue;
        const subject = sel.split(/\s*[\s>+~]\s*/).pop();
        for (const { prop, value } of rule.decls) {
          if (prop === '--ic' && !ok(value)) faults.push(file + ': ' + sel + ' { --ic: ' + value + ' }');
          if (/^(?:width|height)$/.test(prop) && /svg|\.ui-icon/.test(subject) && value !== 'calc(var(--ic) * 1px)') {
            faults.push(file + ': ' + sel + ' { ' + prop + ': ' + value + ' }');
          }
        }
      }
    }
  }
  for (const [rel, text] of files) {
    for (const m of text.matchAll(/uiIcon\([^,()]+,\s*(\d+(?:\.\d+)?)\s*[,)]/g)) if (!ICON_SIZES.includes(+m[1])) faults.push(rel + ': ' + m[0]);
    for (const m of text.matchAll(/data-icon="[^"]*" data-size="([\d.]+)"/g)) if (!ICON_SIZES.includes(+m[1])) faults.push(rel + ': ' + m[0]);
  }
  const map = tokens(base);
  for (const n of ICON_SIZES) if (map['--icon-' + n] !== String(n)) faults.push('base.css: --icon-' + n + ' is ' + map['--icon-' + n] + ', the Icon size table says ' + n);
  for (const k of Object.keys(map)) if (/^--icon-\d+$/.test(k) && !ICON_SIZES.includes(+k.slice(7))) faults.push('base.css: ' + k + ' is no row of the Icon size table');
  return faults;
}

// The library itself: one drawing a thing, every line round at its ends and corners.
function libraryFaults(src) {
  const lib = require('vm').runInNewContext(src + ';({ UI_ICON_PATHS, uiIcon, uiWeatherIcon, UI_WEATHER_ICONS })', {});
  const faults = [], seen = new Map();
  for (const [k, d] of Object.entries(lib.UI_ICON_PATHS)) {
    const n = d.replace(/\s+/g, ' ').trim();
    if (seen.has(n)) faults.push(k + ' draws the same as ' + seen.get(n));
    else seen.set(n, k);
    if (/stroke-line(?:cap|join)="(?!round)/.test(d)) faults.push(k + ' sets a line end or corner that is not round');
  }
  const drawn = Object.keys(lib.UI_ICON_PATHS).map((k) => lib.uiIcon(k)).concat(Object.keys(lib.UI_WEATHER_ICONS).map(lib.uiWeatherIcon));
  for (const svg of drawn) if (!/stroke-linecap="round" stroke-linejoin="round"/.test(svg)) faults.push('not round: ' + svg.slice(0, 60));
  return faults;
}

const WHY = {
  colours: 'a colour comes from a token on :root in base.css; only near-black shadows and veils and white on a solid fill stay literal',
  radii: 'a radius comes from the Radius table',
  heights: 'a control\'s height comes from the Height table or its atom\'s own heights',
  fontSizes: 'every type size comes from the Style table',
  gaps: 'every gap comes from the Gap table',
  roles: 'an atom with a Type cell takes that size: window titles 16, section titles 14, sub-headers 11',
  uppercase: 'headings are sentence case; no text-transform: uppercase',
  borderLeft: 'no coloured stripe on a block\'s left edge; a divider is a grey line',
  motion: 'a transition or animation rides the --m-* tokens, is the hover colour at 120ms, plays a Loop keyframe or sits on an Exempt selector (design-system.md, "Motion")',
};

// A list's group heading stands at least 2px over its rows (design-system.md, "Each level is a visible step"): the size
// components.css gives `.ui-row.head` and the List group heading's Type cell, each against the rows' own `.ui-row` size.
function headingStepFaults(css, type = LISTS.atoms.find((a) => a.sel === '.ui-row.head')?.type) {
  const rules = parseCss(css.replace(/\/\*[\s\S]*?\*\//g, ''), 'components.css');
  const sizeOf = (sel) => {
    let n = null;
    for (const r of rules) if (r.sels.includes(sel)) for (const d of r.decls) {
      const v = (d.prop === 'font-size' || d.prop === 'font') && fontPx(d.prop, d.value);
      if (v) n = parseFloat(v);
    }
    return n;
  };
  const row = sizeOf('.ui-row'), head = sizeOf('.ui-row.head') ?? row;
  if (row === null) return ['components.css gives .ui-row no type size'];
  const faults = [];
  if (head - row < 2) faults.push('.ui-row.head is ' + head + 'px over ' + row + 'px rows');
  if (type === undefined || type - row < 2) faults.push('the List group heading\'s Type cell is ' + type + ' over ' + row + 'px rows');
  return faults;
}

// A closing written by hand: an Esc handler, and a press listener on the document, the window or the body whose handler,
// inline or named in the same file, closes something. menu.js, field.js, escape.js and freeWindow.js are where closings live.
const CLOSINGS = new Set(['src/ui/menu.js', 'src/ui/field.js', 'src/ui/escape.js', 'src/ui/freeWindow.js']);
// The TV's own pages have no controls and load none of these: there Esc only leaves full screen, and nothing is closed.
const TV_ESC = { 'src/player/player.js': "e.code === 'Escape' && (playerIsFullscreen || document.fullscreenElement)) toggle();",
  'src/player/stage.js': "e.code === 'Escape' && _stageFullScreen) toggle();" };
const PRESS = /(?:\b(?:document|window|globalThis|document\.body|document\.documentElement)\.|(?<![\w$.)\]]))addEventListener\(\s*['"`](?:mousedown|pointerdown|touchstart|click|contextmenu)['"`]\s*,\s*/g;
const SHUTS = /\b\w*(?:close(?!st\b)|hide|shut|dismiss)\w*\s*\(|\.hidden\s*=\s*true|\.remove\(\)|\.display\s*=\s*['"]none/i;
// The text of `text` from `at` to where the brackets it opens are closed again, or to `stop` outside them.
function balanced(text, at, stop) {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    if ('([{'.includes(text[i])) depth++;
    else if (')]}'.includes(text[i])) { if (!depth) return text.slice(at, i); depth--; if (!depth && text[i] === '}' && !stop) return text.slice(at, i + 1); }
    else if (stop && !depth && text[i] === stop) return text.slice(at, i);
  }
  return text.slice(at);
}
function closingScan(files) {
  const { found, where, hit } = tally('closings');
  for (const [rel, whole] of files) {
    if (CLOSINGS.has(rel)) continue;
    const raw = TV_ESC[rel] ? whole.replace(TV_ESC[rel], '') : whole;
    // Comments blanked, their lines kept.
    const text = raw.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"`\\])\/\/.*$/gm, (m, before) => (before || '') + m.slice((before || '').length).replace(/[^\n]/g, ' '));
    const say = (at, what) => hit(rel, text.slice(0, at).split('\n').length + ': ' + what);
    for (const m of text.matchAll(/(?<=['"`(|^])Escape(?=['"`)|$])|\b(?:keyCode|which)\s*===?\s*27\b/g)) say(m.index, 'an Esc handler');
    for (const m of text.matchAll(PRESS)) {
      let handler = balanced(text, m.index + m[0].length, ',');
      const name = /^[\w$]+$/.test(handler.trim()) && handler.trim();
      if (name) {
        const def = new RegExp('(?:function\\s+' + name.replace(/\$/g, '\\$&') + '\\s*\\(|\\b' + name.replace(/\$/g, '\\$&') + '\\s*=\\s*)').exec(text);
        handler = def ? balanced(text, text.indexOf('{', def.index)) : '';
      }
      if (SHUTS.test(handler)) say(m.index, 'a press listener that closes: ' + handler.replace(/\s+/g, ' ').slice(0, 60));
    }
  }
  return { found, where };
}

// Every place a scan found breaking `rule`, a line per file; with no rule, of all it looked for.
const broken = ({ where }, rule = '') => Object.entries(where).filter(([k]) => k.startsWith(rule)).map(([k, list]) => k + ': ' + list.slice(0, 120).join(' | '));

// The "Held by" table: each row's file-and-phrase pairs must resolve; a row with none is a rule nothing holds.
function heldByFaults(rows, read) {
  const faults = [];
  for (const [rule, cell] of rows) {
    const pairs = [...cell.matchAll(/`([^`]+)`\s*"([^"]+)"/g)];
    if (!pairs.length) faults.push(rule + ': names no check');
    for (const [, rel, phrase] of pairs) {
      if (rel.startsWith('axiom:')) continue;                 // a decision in the brain, checked by the axiom plugin's gate
      const text = read(rel);
      if (text === null) faults.push(rule + ': ' + rel + ' does not exist');
      else if (!text.includes(phrase)) faults.push(rule + ': ' + rel + ' has no "' + phrase + '"');
    }
  }
  return faults;
}

// WCAG 2 relative luminance, as .claude/private/prototypes/design-system/contrast.py.
function tokens(baseCss) {
  const css = baseCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const root = parseCss(css, 'base.css').filter((r) => r.sels.length === 1 && r.sels[0] === ':root');
  const map = {};
  for (const r of root) for (const d of r.decls) if (d.prop.startsWith('--')) map[d.prop] = d.value;
  return map;
}
function resolve(map, name) {
  if (name === 'white') return [255, 255, 255, 1];
  let v = map[name];
  for (let k = 0; v && k < 8; k++) {
    const m = /^var\(\s*(--[\w-]+)\s*\)$/.exec(v);
    if (!m) break;
    v = map[m[1]];
  }
  return v === undefined ? undefined : rgbOf(v);
}
const over = (c, ground) => [0, 1, 2].map((k) => Math.round(c[3] * c[k] + (1 - c[3]) * ground[k]));
function luminance(rgb) {
  const ch = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(rgb[0]) + 0.7152 * ch(rgb[1]) + 0.0722 * ch(rgb[2]);
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function contrastFaults(map, pairs) {
  const ground = resolve(map, '--g-bg');
  const faults = [];
  for (const p of pairs) {
    const key = p.text + ' on ' + p.on;
    const t = resolve(map, p.text), s = resolve(map, p.on);
    if (!t || !s) { faults.push(key + ': base.css has no such token; list a pair only once its tokens exist'); continue; }
    const bg = over(s, ground);
    const r = ratio(over(t, bg), bg);
    if (r < p.min) faults.push(key + ' is ' + r.toFixed(2) + ':1, under ' + p.min);
  }
  return faults;
}

describe('design system: stylesheets', () => {
  const breaks = scan(sheets(CSS_DIR, { splash: SPLASH }));
  for (const rule of Object.keys(WHY)) {
    it('holds the ' + rule + ' rule', () => {
      assert.deepEqual(broken(breaks, rule + ' '), [], WHY[rule]);
    });
  }

  it('names in the atom registry only selectors a stylesheet still has', () => {
    const css = fs.readdirSync(CSS_DIR).filter((f) => f.endsWith('.css'))
      .map((f) => fs.readFileSync(path.join(CSS_DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
    const has = (p) => !/^[.#]/.test(p) || new RegExp(p.replace(/[.#-]/g, '\\$&') + '(?![\\w-])').test(css);
    const gone = LISTS.atoms.filter((a) => !parts(a.sel.split(/\s*[\s>]\s*/).pop()).every(has)).map((a) => a.sel);
    assert.deepEqual(gone, [], 'a registry row names a class no stylesheet has, so its checks pass on nothing - fix the row');
  });

  it('reads the Motion, Curve, Loop and Exempt tables, and base.css holds their values', () => {
    const map = tokens(fs.readFileSync(path.join(CSS_DIR, 'base.css'), 'utf8'));
    const faults = [];
    assert.ok(LISTS.motion.length >= 9 && LISTS.curves.length >= 3 && LISTS.loops.length && LISTS.exempt.length, 'a motion table is empty');
    for (const m of LISTS.motion) {
      const want = m.out ? [['--m-' + m.kind + '-in', m.in], ['--m-' + m.kind + '-out', m.out]] : m.in ? [['--m-' + m.kind, m.in]] : [];
      for (const [tok, val] of want) if (map[tok] !== val) faults.push(tok + ' is ' + map[tok] + ', the Motion table says ' + val);
    }
    for (const c of LISTS.curves) {
      if (!c.name.startsWith('--')) continue;
      if ((map[c.name] || '').replace(/\s+/g, '') !== c.value.replace(/\s+/g, '')) faults.push(c.name + ' is ' + map[c.name] + ', the Curve table says ' + c.value);
    }
    const css = fs.readdirSync(CSS_DIR).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(CSS_DIR, f), 'utf8')).join('\n');
    for (const k of LISTS.loops) if (!new RegExp('@keyframes\\s+' + k + '\\b').test(css)) faults.push('Loop names ' + k + ', which no stylesheet defines');
    assert.deepEqual(faults, []);
  });

  it('moves in five times and three shifts, no more', () => {
    assert.deepEqual(motionStepFaults(tokens(fs.readFileSync(path.join(CSS_DIR, 'base.css'), 'utf8'))), []);
    assert.deepEqual(motionStepFaults({ '--m-list': '180ms', '--m-hover': '100ms', '--m-pane-shift': '24px', '--m-scale': '0.96', '--sp-xl': '16px' }),
      ['--m-list is 180ms', '--m-pane-shift is 24px']);
  });

  it('moves script code only through motion.js', () => {
    assert.deepEqual(motionInScripts(path.join(ROOT, 'src')), [],
      'open or close a surface with motionShow / motionHide (motion.js), never .animate() or style.transition / style.animation');
  });

  it('steps a list group heading at least 2px over its rows', () => {
    assert.deepEqual(headingStepFaults(fs.readFileSync(path.join(CSS_DIR, 'components.css'), 'utf8')), [],
      'a title is at least 2px larger than what sits under it, never only bolder: .ui-row.head over .ui-row');
  });

  it('holds every rule by a check that exists', () => {
    const faults = heldByFaults(table(RULES, 'Rule'), (rel) => {
      try { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); } catch (_) { return null; }
    });
    assert.deepEqual(faults, [], 'each "Held by" cell names a file and a phrase in it (design-system.md, "Held by")');
  });

  it('meets each contrast pair in .claude/rules/design-system.md', () => {
    const map = tokens(fs.readFileSync(path.join(CSS_DIR, 'base.css'), 'utf8'));
    assert.deepEqual(contrastFaults(map, LISTS.pairs), [],
      'lift the text token or move it to a surface it can be read on');
  });
});

describe('design system: components', () => {
  it('sets an atom\'s own properties only in components.css', () => {
    assert.deepEqual(broken(ownedScan(CSS_DIR)), [], 'an atom\'s height, padding, radius, fill, colour, font, line height, text-box, gap, ' +
      'align-items and icon size live in src/css/components.css; a screen keeps only width, margins and place ' +
      '(design-system.md, "Atoms")');
  });

  it('gives a sub-header no space below it; the Labelled molecule sets it', () => {
    assert.deepEqual(broken(subScan(CSS_DIR)), [], 'a sub-header stands 6 from what it names through the Labelled ' +
      'molecule (.ui-labelled, components.css): put the sub-header and its control in one, and drop the margin or padding ' +
      'under the sub-header (design-system.md, "Molecules")');
  });

  it('builds every button as a component', () => {
    assert.deepEqual(broken(buttonScan(appFiles())), [], 'give a <button> its component class (ui-btn …) or make it ' +
      'with uiButton / uiButtonHtml (src/ui/components.js)');
  });

  it('nudges nothing up or down by a few pixels', () => {
    assert.deepEqual(broken(nudgeScan(CSS_DIR)), [], 'a 0.5-4px top, bottom, margin-top, margin-bottom or ' +
      'translateY centres by hand; centre with align-items and the text trimmed to its capitals (design-system.md, "Alignment")');
  });

  const screens = screenScan(CSS_DIR);
  const SCREEN_WHY = {
    text: 'a screen takes its text from a component\'s Style role (design-system.md, "Scales"); a new font, size, weight, ' +
      'style, line height or letter spacing on a screen selector is a new role nobody picked',
    margins: 'space between things comes from a component, a molecule or a gap from the Gap table on the parent ' +
      '(design-system.md, "Molecules"); a margin places by hand what slips between two correct components',
    padding: 'padding on a screen selector is a value from the Gap table',
  };
  for (const rule of Object.keys(SCREEN_WHY)) {
    it('leaves screens no ' + rule + ' of their own', () => {
      assert.deepEqual(broken(screens, rule + ' '), [], SCREEN_WHY[rule]);
    });
  }

  it('takes every font from a Style value', () => {
    assert.deepEqual(fontValueFaults(fs.readFileSync(path.join(CSS_DIR, 'components.css'), 'utf8')), [],
      'an atom writes `font: var(--t-…)` from the Style table and nothing of its own (design-system.md, "One text style ' +
      'is one value"); a new style is a new row and a new --t- token in base.css');
    assert.deepEqual(styleTokenFaults(table(RULES, 'Style')), [], 'each Style row names its --t- token, defined on :root in base.css at the row\'s size');
  });

  // The words on the map are painted by scripts, which the catalog cannot show: their font is the interface's too (_rpLabelFont,
  // roomPanel.js). Left out: the companion's drawn "z", the numbers on a picture made for Claude, and the developer's own overlays.
  it('names no font of its own in a script', () => {
    const OWN = /^src\/(?:dev\/|cursor\/companion\.js$|mcp\/mcpSee\.js$|render\/videoDiag\.js$)/, face = /(?:system-ui|sans-serif|monospace|Arial)/;
    const faults = (files) => files.filter(([rel, text]) => /^src\/.*\.js$/.test(rel) && !OWN.test(rel) && !/changelogData/.test(rel) && face.test(text)).map(([rel]) => rel);
    assert.deepEqual(faults(appFiles()), [], 'take the font of the plate (_rpLabelFont) or a class of the page');
    assert.deepEqual(faults([['src/a.js', "c.font = '600 12px system-ui'"], ['src/dev/b.js', "'monospace'"]]), ['src/a.js']);
  });
  it('takes every space, height and radius from a token', () => {
    assert.deepEqual(broken(spaceScan(sheets(CSS_DIR, { splash: SPLASH }))), [], 'a gap, padding, margin, radius or an atom\'s height is a token ' +
      '(--sp-, --h-, --rad- on :root in base.css): var(--sp-m), calc(-1 * var(--sp-l)) (design-system.md, "Scales")');
  });

  it('pads every part with one or two values', () => {
    assert.deepEqual(broken(padScan(sheets(CSS_DIR, { splash: SPLASH }))), [], 'a padding is one value or two (vertical, horizontal); a control ' +
      'with no plate at an edge overhangs its frame by a negative margin from its own padding, written in components.css ' +
      '(design-system.md, "Molecules")');
  });

  it('builds no space from an empty spacer', () => {
    assert.deepEqual(broken(spacerScan(sheets(CSS_DIR, { splash: SPLASH }))), [], 'an empty ::before or ::after that only holds space, or a ' +
      'text-indent, is a gap or padding said another way: give the parent its gap or the part its padding, or draw a real ' +
      'element (design-system.md, "Molecules")');
  });

  it('names a token in base.css for every Gap, Height and Radius row', () => {
    const toks = tokens(fs.readFileSync(path.join(CSS_DIR, 'base.css'), 'utf8'));
    assert.deepEqual(['Gap', 'Height', 'Radius'].flatMap((t) => tokenTableFaults(table(RULES, t), toks)), [],
      'each row\'s Token cell names its --sp-, --h- or --rad- token, defined on :root in base.css at the row\'s value');
  });

  it('restyles no component under another class name the markup puts on it', () => {
    const co = coClasses(appFiles(), fs.readFileSync(path.join(CSS_DIR, 'components.css'), 'utf8'));
    assert.deepEqual(broken(coClassScan(CSS_DIR, co)), [], 'the class sits on a component\'s element, so it is the ' +
      'component: draw the variant in components.css and give the element its variant word');
  });

  it('sets no look from a script', () => {
    assert.deepEqual(broken(scriptStyleScan(pageFiles())), [], 'give the element a class; a value the DM picks goes ' +
      'through a custom property (style.setProperty(\'--c\', …)) that the stylesheet reads');
  });

  it('builds menus, footers, things and pills only by their builders', () => {
    assert.deepEqual(broken(builderScan(appFiles().filter(([rel]) => rel.startsWith('src/')))), [], 'build it with uiMenuRow, uiFoot, uiThingHtml or uiPillHtml and grey it ' +
      'with uiDisable or a builder\'s disabled: why (src/ui/components.js)');
  });

  it('closes menus and windows only in the shared modules', () => {
    assert.deepEqual(broken(closingScan(appFiles().filter(([rel]) => rel.startsWith('src/')))), [], 'a menu or a list closes through uiMenuOpen, a pop-out through ' +
      'uiSurfaceOpen (src/ui/menu.js), a free window is a FreeWindow (src/ui/freeWindow.js), a mode, a tool or a pick is a step of uiEscSteps (src/ui/escape.js): none has an Esc handler or a press ' +
      'listener of its own; a new window\'s Esc is decided in design-system.md, "Behaviour", first');
  });

  it('names in the Hooks column only classes and ids the app still uses', () => {
    const app = appFiles().map(([, text]) => text).join('\n');
    const gone = HOOKS.filter((h) => !parts(h.split(/\s*[\s>]\s*/).pop()).every((p) => !/^[.#]/.test(p) ||
      new RegExp('(?:class(?:Name)?\\s*[=:+]\\s*["\'`][^"\'`]*|[\\s"\'`(])' + p.slice(1).replace(/-/g, '\\-') + '(?![\\w-])').test(app)));
    assert.deepEqual(gone, [], 'a hook no markup or script carries any more - drop it from the Hooks cell');
  });
});

// The coverage check's static half; what is on screen is judged by `npm run rig -- coverage` (tools/coverage).
describe('design system: coverage', () => {
  const src = sheets(CSS_DIR, { splash: SPLASH });
  it('writes no look outside components.css', () => {
    assert.deepEqual(broken(lookScan(src)), [], 'a colour, a font, a line, a radius, a shadow or a fill belongs to a component: ' +
      'use the one that has this role (design-system.md, "Atoms", "Molecules"), or draw its variant in src/css/components.css; a ' +
      'screen\'s stylesheet keeps width, margins and place.');
  });
  it('makes no painted or pressed element without a component', () => {
    assert.deepEqual(broken(bareScan(pageFiles(), src)), [], 'give the element its component\'s class (ui-…) or build it with src/ui/components.js; ' +
      'if no component has its role, that is a decision for design-system.md first.');
  });
  it('writes no component\'s class by hand in a script', () => {
    assert.deepEqual(broken(handScan(pageFiles())), [], 'call the component\'s one function (src/ui/components.js; the list is MAKERS in ' +
      'tools/coverage/registry.js); one with no function yet gets it first.');
  });
  // index.html cannot call one, so every common control in it is read back into options and made again.
  it('holds in index.html the markup its function makes', () => {
    global.uiIcon = () => '';
    const ui = require('../tools/coverage/uiParts'), page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/>\s+</g, '><');
    const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)(?:="([^"]*)")?(?=[\s>])/g)].slice(1).map((m) => [m[1], m[2] === undefined ? true : m[2]]));
    const slider = (html) => { const a = attrs(/<input[^>]*>/.exec(html)[0]); return ui.uiSliderHtml({ kind: (/ui-slider (\w+)/.exec(html) || [])[1], id: a.id, min: +a.min, max: +a.max, value: +a.value, title: a.title }); };
    const sw = (html) => { const a = attrs(html); return { id: a.id, on: a['aria-checked'] === 'true', label: a['aria-label'], title: a.title }; };
    const swatch = (html) => { const a = attrs(html); return ui.uiSwatchHtml({ id: a.id, c: a['data-color'], any: /ui-swatch any/.test(html), title: a.title, attrs: a['data-dock-pop'] && { 'data-dock-pop': a['data-dock-pop'] } }); };
    const all = (re, make) => { const found = page.match(re) || []; assert.ok(found.length, 'index.html has none: ' + re); assert.deepEqual(found, found.map(make)); };
    all(/<span class="ui-slider[^>]*>.*?<\/span>/g, slider);
    all(/<div class="ui-swrow"[^>]*>.*?<\/div>/g, (h) => { const row = attrs(/<div[^>]*>/.exec(h)[0]); return ui.uiSwitchRowHtml(Object.assign(sw(/<button[^>]*>/.exec(h)[0]), { title: row.title, attrs: { id: row.id } })); });
    all(/<button[^>]*class="ui-switch"[^>]*><\/button>/g, (h) => ui.uiSwitchHtml(sw(h)));
    all(/<button[^>]*class="ui-tick"[^>]*><\/button>/g, (h) => { const a = attrs(h); return ui.uiTickHtml({ id: a.id, title: a.title }); });
    all(/<button[^>]*class="ui-swatch[^>]*><\/button>/g, swatch);
    all(/<div class="ui-progress[^>]*><\/div>/g, (h) => ui.uiProgressHtml({ id: attrs(h).id, kind: (/ui-progress (\w+)/.exec(h) || [])[1] }));
    all(/<div class="ui-picker" .*?<\/span><\/span><\/div>|<div class="ui-picker" .*?%<\/span><\/span><\/div>/g, () => ui.uiPickerHtml({ id: 'cp-grid-picker', label: 'Colour', hue: { title: 'Hue' },
      alpha: { id: 'grid-opacity', value: 25, title: 'Grid opacity' }, num: { id: 'grid-opacity-num' } }));
  });
  // A window and its parts hold a screen's own markup, so each is made again round what stands in it: its opening, and for a
  // window over a veil the veil under it.
  it('holds in index.html the windows, pop-outs, notes, titles, handles and toasts its functions make', () => {
    global.uiIcon = (k) => '<i data-icon="' + k + '"></i>';
    const ui = require('../tools/coverage/uiParts'), page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const whole = (at, tag) => { let depth = 0; for (const m of page.slice(at).matchAll(new RegExp('<' + tag + '(?=[\\s>])|</' + tag + '>', 'g'))) { depth += m[0][1] === '/' ? -1 : 1; if (!depth) return page.slice(at, at + m.index + m[0].length); } };
    const make = { 'ui-over': ui.uiOverHtml, 'ui-win': ui.uiWinHtml, 'ui-whead': ui.uiHeadHtml, 'ui-wtitle': ui.uiTitleHtml, 'ui-wbody': ui.uiBodyHtml, 'ui-side': ui.uiSideHtml, 'ui-edge': ui.uiEdgeHtml,
      'ui-pop': ui.uiPopHtml, 'ui-stitle': ui.uiSectionHtml, 'ui-sub': ui.uiSubHtml, 'ui-sec': ui.uiSecHtml, 'ui-hrow': ui.uiHrowHtml, 'ui-card': ui.uiCardHtml, 'ui-player': ui.uiPlayerHtml, 'ui-dock': ui.uiDockHtml, 'ui-tools': ui.uiToolsHtml, 'ui-bar': ui.uiBarHtml, 'ui-crumbs': (o) => ui.uiCrumbsHtml([], o), 'ui-pic': ui.uiPicHtml, 'ui-note': ui.uiNoteHtml, 'ui-toast': ui.uiToastHtml };
    const seen = {}, faults = [];
    for (const m of page.matchAll(/<([a-z]+) class="(ui-(?:over|win|whead|wtitle|wbody|side|edge|pop|stitle|sub|sec|hrow|card|player|dock|tools|bar|crumbs|pic|note|toast))((?: [\w -]*)?)"([^>]*)>/g)) {
      const html = whole(m.index, m[1]), attrs = {}, name = m[2];
      for (const a of m[4].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) if (a[1] !== 'hidden' || name !== 'ui-over') attrs[a[1]] = a[2] === undefined ? true : a[2];
      let inner = html.slice(m[0].length, -m[1].length - 3);
      if (name === 'ui-over') { if (!inner.trim().startsWith('<div class="ui-veil"></div>')) faults.push(m[0] + ' has no veil first'); inner = inner.replace(/^\s*<div class="ui-veil"><\/div>/, ''); }
      // window.back: a press on a blank part of Notes leaves the keys with the map, so it alone takes no focus.
      if (name === 'ui-win' && attrs.id === 'notes-window') { assert.equal(attrs.tabindex, undefined, 'Notes takes the keys by a press on its blank parts'); attrs.tabindex = null; }
      const { id, ...rest } = attrs, made = make[name]({ id, tag: m[1], cls: m[3].trim() || undefined, attrs: name === 'ui-over' ? undefined : rest, html: inner });
      seen[name] = (seen[name] || 0) + 1;
      const flat = (h) => h.replace(/>\s+/g, '>').replace(/\s+</g, '<');
      if (flat(made) !== flat(html)) faults.push('\n' + m[0] + '\n' + made.slice(0, m[0].length + 40));
    }
    assert.deepEqual(faults, []);
    assert.deepEqual(Object.keys(make).filter((k) => !seen[k]), [], 'index.html has none of them');
    // Written with another attribute first, one would slip past the reading above.
    assert.deepEqual(page.match(/<[a-z]+ (?!class=)[^>]*class="ui-(?:over|win|veil|whead|wtitle|wbody|side|edge|pop|stitle|sub|sec|hrow|card|player|dock|tools|bar|crumbs|pic|note|toast)(?=[ "])[^>]*>/g) || [], []);
    // A close is the header's last, by its one function.
    for (const m of page.matchAll(/<div class="ui-whead"[^>]*>/g)) assert.match(whole(m.index, 'div').replace(/>\s+/g, '>'), /<button type="button" class="ui-btn icon" title="Close(?: \(Esc\))?"[^>]*><i data-icon="x"><\/i><\/button><\/div>$/);
  });
  it('draws the scrollbar in components.css alone', () => {
    const bars = (list) => list.filter(([f, css]) => f !== 'components.css' && /::-webkit-scrollbar|scrollbar-(?:width|color)\s*:/.test(css)).map(([f]) => f);
    assert.deepEqual(bars(src), [], 'every scroller wears the one bar; [data-nobar] hides it (design-system.md, "Scrollbar")');
    assert.deepEqual(bars([['x.css', '.a::-webkit-scrollbar { width: 0; }'], ['y.css', '.b { scrollbar-width: none; }'], ['z.css', '.c { scrollbar-gutter: stable; }']]), ['x.css', 'y.css']);
  });
  it('writes a reason for each component one screen alone uses', () => {
    const { reuse } = require('../tools/coverage/report');
    const faults = (list, rows) => { const why = new Map(rows.map(([name, reason]) => [name, reason])), alone = list.filter((r) => r.files === 1).map((r) => r.name);
      return [...alone.filter((n) => !(why.get(n) || '').trim()).map((n) => n + ': used by ' + list.find((r) => r.name === n).only + ' alone, and no reason is written'),
        ...[...why.keys()].filter((n) => !alone.includes(n)).map((n) => n + ': no longer used by one screen alone, or gone - drop its row')]; };
    assert.deepEqual(faults(reuse(), table(RULES, 'One place')), [], 'design-system.md, "Molecules", the One place table: use the component where its role is met, ' +
      'fold a one-off into the component that has its role, or write why one place is enough');
    const list = [{ name: 'Dock', files: 1, only: 'dock' }, { name: 'Bar', files: 1, only: 'x.js' }, { name: 'Row', files: 3 }];
    assert.equal(faults(list, [['Dock', 'one edge'], ['Bar', ''], ['Row', 'why']]).length, 2);
  });
  it('names for each component a function its file still has', () => {
    const gone = Object.entries(MAKERS).filter(([, [fn, file]]) => !new RegExp('(?:function ' + fn + '\\(|const ' + fn + ' = )').test(fs.readFileSync(path.join(ROOT, file), 'utf8')));
    assert.deepEqual(gone, []);
  });
  it('sees a component\'s class in a script\'s string, not a selector, a question, a comment, a part, a variable or its own file', () => {
    const { found, by } = handScan([['src/a.js', '`<b class="ui-btn primary"><i class="ui-ic"></i></b>` e.className = \'ui-note\'; q(\'.ui-btn\'); e.classList.contains(\'ui-row\'); // \'ui-btn\'\n v(\'--ui-zoom\')'],
      ['src/ui/components.js', '\'ui-menu ui-row\''], ['index.html', '<b class="ui-btn">']]);
    assert.deepEqual([found, by], [{ 'src/a.js': 2 }, { 'ui-btn': 1, 'ui-note': 1 }]);
  });
  it('sees a look on a screen\'s own class, not a reset, a place, a token, a keyframe or content', () => {
    const { found } = lookScan([['x.css', '.a { color: red; background: none; width: 4px; border: 0; } #scene-fade { background: #000; } @keyframes k { from { color: red; } } ' +
      ':root { --x: #fff; } .b, #wm-mist { border-radius: 4px; } body.stage-mode { background: #000; } #wm { background: red; } #wm .c, .stage-col > .d { color: red; }'], ['components.css', '.ui-btn { color: red; }']]);
    // The ground's own paint is content; what stands on it is not.
    assert.deepEqual(found, { 'x.css': 3 });
  });
  it('sees a painted element and a bare control in markup and in a script, not a component, its input or another screen\'s class', () => {
    const css = [['x.css', '.chip { background: red; } .far .k { color: red; } .lay { display: flex; }'], ['components.css', '.ui-row > .nm { color: red; }']];
    const { found, where } = bareScan([['index.html', '<div class="chip"></div><div class="lay"></div><span class="k"></span><button class="ui-btn"></button><label class="ui-field"><input id="i"></label>'],
      ['a.js', '`<button class="x">` el.className = \'chip on\'; make(\'div\', \'chip\'); `<span class="nm">` `<button class="dk-switch">` `<div class="ui-row chip">` // <div class="chip">']], css);
    assert.deepEqual(found, { 'index.html': 1, 'a.js': 4 }, JSON.stringify(where));
    // The old back end is passed over whole, and nothing after it is; it is never on screen.
    const back = bareScan([['index.html', '<div id="cp-legacy"><input id="a"><div><button></button></div></div><input id="b">']], css);
    assert.deepEqual(back.where['bare index.html'], ['1: input (a control)']);
    assert.match(src.map(([, t]) => t).join(''), /#cp-legacy \{ display: none; \}/);
  });
});

describe('design system: icons', () => {
  it('draws every icon from icons.js', () => {
    assert.deepEqual(broken(svgScan(pageFiles())), [], 'draw an icon with uiIcon (src/ui/icons.js), or write <i data-icon="key"> in ' +
      'index.html; a new drawing is a new key there. Only the Icon exempt table in design-system.md draws its own');
  });

  it('sizes every icon from the Icon size table', () => {
    const files = pageFiles().concat(['tools/catalog.html', 'tools/catalog/catalog.js', 'tools/catalog/draw.js']
      .map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]));
    assert.deepEqual(iconSizeFaults(sheets(CSS_DIR), files, fs.readFileSync(path.join(CSS_DIR, 'base.css'), 'utf8')), [],
      'a place sizes its icons with --ic: var(--icon-12|14|16|18) and nothing else; uiIcon(k, n) and data-size take a size ' +
      'of the Icon size table (design-system.md, "Icons")');
  });

  it('draws each thing once, every line round at its ends and corners', () => {
    assert.deepEqual(libraryFaults(fs.readFileSync(path.join(ROOT, 'src/ui/icons.js'), 'utf8')), [],
      'one thing is one key of UI_ICON_PATHS, and every line ends and turns round');
  });

  it('sees an svg drawn by hand, a size off the table and a drawing twice, not an exempt mark', () => {
    assert.deepEqual(svgScan([['a.js', 'x = \'<svg width="3">\';\ndocument.createElementNS(NS, \'svg\');\n\'<svg class="fx-glyph">\''],
      ['src/world/worldParty.js', '<svg>'], ['src/ui/icons.js', '<svg>']]).found, { 'a.js': 2 });
    const css = [['x.css', '.a svg { width: 13px; } .b svg { --ic: 15px; } .c .ui-icon { height: 2px; } .ui-btn svg { --ic: var(--icon-14); } .sp-pp > i svg.sp-gem { width: 9px; }']];
    const faults = iconSizeFaults(css, [['a.js', "uiIcon('x', 17) uiIcon('x', 12) uiIcon(k) <i data-icon=\"x\" data-size=\"11\">"]], ':root { --icon-12: 12; --icon-14: 14; --icon-16: 16; --icon-18: 18; --icon-20: 20; }');
    assert.equal(faults.length, 6, faults.join('\n'));
    const lib = 'const UI_ICON_PATHS = { a: \'<path d="M1 1"/>\', b: \'<path d="M1  1"/>\', c: \'<path stroke-linecap="butt" d="M2 2"/>\' };\n' +
      'function uiIcon(k) { return \'<svg stroke-linecap="round" stroke-linejoin="round">\' + UI_ICON_PATHS[k] + \'</svg>\'; }\nconst UI_WEATHER_ICONS = {};\nfunction uiWeatherIcon() {}';
    assert.equal(libraryFaults(lib).length, 2);
  });
});

describe('design system: the component scans bite', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-c-'));
  fs.writeFileSync(path.join(dir, 'components.css'), '.ui-btn { height: 28px; padding: 0 12px; }');
  fs.writeFileSync(path.join(dir, 'x.css'), [
    '.ui-btn.primary { width: 84px; margin-left: auto; }',
    '.bs-f { padding: 0 10px; } .cb-head .ui-btn.icon { background: none; } .undo-btn:first-child { border-bottom-left-radius: 6px; }',
    '.lib-more svg { width: 16px; } .tv-go > span { text-box: trim-both cap alphabetic; } .lib-more .x { color: red; }',
    '#tv-ui button { font-family: serif; } .dk-switch { height: 16px; }',
    '.mu-row:hover { background: var(--g-hover); } .cb-chip > span { text-box: trim-both cap alphabetic; } .lg-row .k { gap: 4px; }',
    '.sm-field { padding: 0 9px; } .rp-mt-opt:hover { background: var(--b-tint); } .ui-menu-row .ky { text-box: trim-both cap alphabetic; }',
    '.a { top: 2px; } .b { margin-bottom: -1px; transform: translate(-50%, -50%); } .c { transform: translateY(3px); translate: 0 1px; } .d { top: 8px; }',
    '@keyframes bob { 50% { transform: translateY(-3px); } } .dk-switch::after { top: 2px; } .ui-tick.on::after { transform: translateY(-1px); }',
  ].join('\n'));
  it('sees an owned property on a component or a hook outside components.css, an icon size or label trim inside one, and a bare button', () => {
    const { found } = ownedScan(dir);
    assert.deepEqual(found, { 'Secondary button': { 'x.css': 1 }, 'Icon button': { 'x.css': 2 }, 'Tertiary button': { 'x.css': 1 },
      'Primary button': { 'x.css': 1 }, button: { 'x.css': 1 }, Field: { 'x.css': 1 }, 'Menu row': { 'x.css': 2 },
      'List row': { 'x.css': 1 }, Thing: { 'x.css': 1 } });
  });
  it('sees space under a sub-header and a Labelled gap outside components.css, not a zero bottom or a top margin', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-s-'));
    fs.writeFileSync(path.join(d, 'x.css'), ['.dk-sub { margin: 16px 0 4px; } .tvs .dk-sub { margin-bottom: 4px; } .cb-pfsub { padding: 6px; }',
      '.dk-sub { margin: 6px 8px 0; } #mt-list .ui-sub { margin-top: 16px; } .ui-sub.x { padding: 0 8px; } .dk-blk { gap: 4px; }'].join('\n'));
    assert.deepEqual(subScan(d).found, { 'x.css': 3 });
    assert.deepEqual(ownedScan(d).found, { 'Sub-header': { 'x.css': 2 }, Labelled: { 'x.css': 1 } });
  });
  it('sees a <button> with no component class and a button made outside components.js', () => {
    const { found } = buttonScan([['a.js', '`<button class="ui-btn">` "<button class=\'sm-x\'>" createElement(\'button\') make(\'button\', c) closest(\'button, input\')'],
      ['b.html', '<button id="x">x</button><button class="tool-btn ui-btn primary"><button class="dk-switch" role="switch">']]);
    assert.deepEqual(found, { 'a.js': 3, 'b.html': 2 });
  });
  it('sees a menu row, footer, thing or pill built by hand and a control disabled by hand, not a selector or a compare', () => {
    const { found } = builderScan([['a.js', '`<div class="ui-menu-row two">` \'<span class="ui-thing warn">\' el.querySelector(\'.ui-menu-row\') b.disabled = true; b.disabled === x'],
      ['b.js', '"<div class=\'ui-wfoot\'>" `<span class="ui-pill wrap">` "ui-thing-ctl" e.closest(".ui-pill")']]);
    assert.deepEqual(found, { 'a.js': 3, 'b.js': 2 });
  });
  it('sees an Esc handler and a press on the page that closes something, not another key, a drag\'s end or a press that shuts nothing', () => {
    const count = (text, rel = 'src/a.js') => closingScan([[rel, text]]).found[rel] || 0;
    assert.equal(count("window.addEventListener('keydown', e => { if (e.key === 'Escape') hideMine(); });"), 1);
    assert.equal(count("if (/^(Escape|Enter)$/.test(e.code)) shutMine();"), 1);
    assert.equal(count("if (e.keyCode === 27) done();"), 1);
    assert.equal(count("document.addEventListener('mousedown', e => { if (!pop.contains(e.target)) closePop(); }, true);"), 1);
    assert.equal(count("window.addEventListener('pointerdown', _away, true);\nfunction _away(e) {\n  if (out(e)) { pop.hidden = true; }\n}"), 1);
    assert.equal(count("const _away = e => { pop.remove(); };\naddEventListener('click', _away);"), 1);
    assert.equal(count("// if (e.key === 'Escape') hide();\nif (e.key === 'Enter') hide();\nconst s = 'Escape the crypt';"), 0);
    assert.equal(count("window.addEventListener('mouseup', () => { dragging = false; });\npop.addEventListener('mousedown', () => hidePop());\nclosePop();"), 0);
    assert.equal(count("if (e.key === 'Escape') uiSurfaceClose(el);", 'src/ui/menu.js'), 0);
    // The TV page's one Esc, there alone, and only while it is that line.
    const tv = "else if (" + TV_ESC['src/player/stage.js'];
    assert.deepEqual([count(tv, 'src/player/stage.js'), count(tv), count(tv + " if (e.key === 'Escape') hide();", 'src/player/stage.js')], [0, 1, 1]);
    for (const [rel, line] of Object.entries(TV_ESC)) assert.ok(fs.readFileSync(path.join(ROOT, rel), 'utf8').includes(line), rel + ' has no such line any more');
  });

  it('sees a nudge of 0.5 to 4px, not a centring translate, a real offset, or a keyframe', () => {
    assert.deepEqual(nudgeScan(dir).found, { 'x.css': 6 });
  });
  it('sees a border, shadow, outline or opacity on a component outside components.css', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-b-'));
    fs.writeFileSync(path.join(d, 'x.css'), '.ui-btn { border: 1px solid var(--g-line); box-shadow: none; outline-offset: 2px; opacity: .5; width: 4px; }');
    assert.deepEqual(ownedScan(d).found, { 'Secondary button': { 'x.css': 4 } });
  });
  it('sees a screen\'s own text, a margin that sets space and padding off the Gap table, not an atom\'s, a zero, the map-scaled or the brand mark', () => {
    const { found } = screenScan([['x.css', [
      '.a { font: 600 13px/1.2 system-ui; letter-spacing: .02em; } .ui-btn { font-size: 12px; } .sw { font-size: 9px; }',
      '.g { font: var(--t-plain); } .h input { font: inherit; } .i { font-size: 0; } .j { font-size: calc(11px * var(--iz)); font-weight: var(--plate-weight); }',
      'body { font-family: var(--t-face); } #wordmark { font: 300 30px/1 serif; letter-spacing: .4em; margin-left: .4em; }',
      '.b { margin: 0 auto; margin-top: 10px; } .c { margin: 0 0 -4px; } .ui-row { margin-left: 8px; }',
      '.d { padding: 8px 12px; } .e { padding: 9px 0; } .ui-row.head { padding: 0 10px; } .f { padding: 1em; }',
    ].join('\n')]]);
    assert.deepEqual(found, { text: { 'x.css': 3 }, margins: { 'x.css': 3 }, padding: { 'x.css': 1 } });
  });
  it('sees a literal font, size, weight, line height or letter spacing in components.css, and a Style value nobody defined', () => {
    const toks = { '--t-plain': '400 12px/16px var(--t-face)' };
    const faults = fontValueFaults(['.a { font: 600 14px/16px sans-serif; } .b { font-weight: 600; } .c { line-height: 20px; }',
      '.d { font: var(--t-nope); } .e { letter-spacing: .02em; } .f { font: var(--t-plain); line-height: 1.5; } .g { font-size: 0; }',
      '.h input { font: inherit; } .i { line-height: inherit; }'].join('\n'), toks);
    assert.equal(faults.length, 5, faults.join('\n'));
    assert.equal(styleTokenFaults([['Plain', '`12`', '400', 'x', '`--t-plain`'], ['Big', '`20`', '700', 'x', '`--t-big`'],
      ['Small', '`11`', '400', 'x', '`--t-plain`'], ['None', '`9`', '400', 'x', '']], toks).length, 3);
  });
  it('sees a space, radius or atom height written as a literal, not zero, a hairline, a token or the Campaign\'s --wz', () => {
    const { found } = spaceScan([['components.css', ['.ui-btn { padding: 0 12px; gap: var(--sp-s); border-radius: 6px; height: 28px; margin: -1px 0; }',
      '.ui-icon { height: 14px; } .wm-x { padding: calc(5px * var(--wz)); } .dk-switch { border-radius: 9px; } .ui-btn::after { height: 4px; margin-left: -5px; }',
      '.ui-row { min-height: var(--h-row); margin: 0 calc(-1 * var(--sp-m)); } .a { border-radius: 50%; margin-top: 10px; }'].join('\n')]]);
    assert.deepEqual(found, { 'components.css': 6 });
  });
  it('sees a padding of three or four different sides or one side alone, not one or two values or an even pair', () => {
    const { found } = padScan([['x.css', ['.a { padding: 4px 8px 6px; } .b { padding-left: 4px; } .c { padding: 2px 4px 2px; }',
      '.d { padding: 1px 2px 3px 2px; } .e { padding-block: 2px 4px; } .f { padding-inline: 4px; } .g { padding: 0 var(--sp-s); }',
      '.h { padding: 0 calc(var(--d) * 2px) 0 calc(var(--d) * 2px); } .dk-switch { padding-left: 2px; }'].join('\n')]]);
    assert.deepEqual(found, { 'x.css': 5 });
  });
  it('sees an empty spacer and a text-indent, not a drawn mark, a placed bridge or a pseudo-element with words', () => {
    const { found } = spacerScan([['x.css', ['.a::before { content: \'\'; flex: none; width: 10px; } .b::after { content: ""; display: block; height: var(--sp-l); }',
      '.c { text-indent: var(--sp-l); } .d { text-indent: 0; } .e::before { content: \'\'; width: 6px; height: 6px; background: var(--live); }',
      '.f::before { content: \'\'; position: absolute; height: 10px; } .g::after { content: "TV"; padding: 0 var(--sp-m); }',
      '.h::after { content: \'\'; width: 8px; height: 4px; border: 2px solid var(--b-icon); } .i::before { content: \'\'; width: 10px; -webkit-mask: var(--chev); }'].join('\n')]]);
    assert.deepEqual(found, { 'x.css': 3 });
  });
  it('fails a Gap, Height or Radius row with no token, an undefined one or one at another value', () => {
    const toks = { '--sp-m': '8px', '--half': '50%', '--h-bar': '40px' };
    const rows = [['`0`', 'x', ''], ['`8`', 'x', '`--sp-m`'], ['`50%`', 'x', '`--half`'], ['`12`', 'x', ''],
      ['`16`', 'x', '`--sp-xl`'], ['`50%`', 'x', '`--sp-m`'], ['`36`', 'x', '`--h-bar`']];
    assert.equal(tokenTableFaults(rows, toks).length, 4);
  });
  it('sees a component restyled under a class its markup carries, not a variant word, a hook or a pseudo-element', () => {
    const co = coClasses([['a.js', '`<label class="ui-field mu-ff dense">` \'ui-row cb-r\' "plain words"']], '.ui-field.dense { height: 24px; }');
    assert.deepEqual(Object.keys(co).sort(), ['cb-r', 'mu-ff']);
    const { found } = coClassScan([['x.css', '.mu-ff { gap: 8px; color: red; width: 4px; } .p .cb-r:hover { background: none; } .cb-r::after { color: red; } .dense { height: 9px; }']], co);
    assert.deepEqual(found, { 'x.css': 3 });
  });
  it('sees a look set from a script, not a custom property, or a position', () => {
    const { found } = scriptStyleScan([['a.js', [
      'el.style.color = c;', 'el.style.setProperty(\'--c\', hex);', 'el.style.left = x + "px";', 'v.style.cssText = \'position:fixed;top:0\';',
      'd.style.cssText = \'color:red;padding:4px\';', '`<span class="ui-ic" style="color:${c}">`', '<button class="dk-swatch" style="background:#fff">',
      'if (a.style.background === b) {}',
    ].join('\n')]]);
    assert.deepEqual(found, { 'a.js': 4 });
  });
});

describe('design system: the scan bites', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-'));
  fs.writeFileSync(path.join(dir, 'base.css'), ':root { --g-bg: #1e1e21; --x: #123456; }\n.a { color: #abcdef; }');
  fs.writeFileSync(path.join(dir, 'x.css'), [
    '.ui-btn { border-radius: 5px; height: 26px; font-size: 11.5px; }',
    '.ui-btn .label { height: 26px; }',
    '.box2 { border-radius: 7px; text-transform: uppercase; border-left: 3px solid var(--b-solid); }',
    '.sep { border-left: 1px solid rgba(255, 255, 255, 0.08); color: white; }',
    '.cp-slider-knob { border-radius: 3px; background: #fff; }',
    '.side-enemy input { color: #f0937f; border-radius: calc(5px * 2); }',
    '.pop { box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45); background: #0b0b0d; border-color: #2a2b2f; }',
    '.go { background: var(--b-solid); color: #fff; } .x:hover { color: #fff; }',
    '.ui-toast { height: 40px; } .ui-swrow { height: 28px; } .ui-btn { height: 30px; }',
    '.row { gap: 5px 8px; font: 500 12.5px/1 sans-serif; } .col { row-gap: 16px; column-gap: var(--x); }',
    '.ui-wtitle { font: 600 14px/1 sans-serif; } .ui-sub { font-size: 11px; }',
    '.fade { transition: opacity .3s; } .ok { transition: opacity var(--m-menu-in) linear, transform var(--m-menu-in) var(--m-enter); }',
    '.hov { transition: background var(--m-hover), color var(--m-hover); } .spin { animation: uiSpin .8s linear infinite; } .pop { animation: smPopIn .16s ease; }',
    '.ui-chev { transition: transform .12s; } .slow { transition: background .3s; }',
  ].join('\n'));
  const { found } = scan(dir);

  it('sees literals outside :root, passing near-black shadows and white on a solid fill', () => {
    assert.deepEqual(found.colours, { 'base.css': 1, 'x.css': 6 });
  });
  it('sees an off-list radius, skipping calc()', () => {
    assert.deepEqual(found.radii, { 'x.css': 3 });
  });
  it('sees an off-scale height on a named atom only, with its own heights allowed', () => {
    assert.deepEqual(found.heights, { 'x.css': 2 });
  });
  it('sees an off-scale type size or gap on any rule, skipping var()', () => {
    assert.deepEqual(found.fontSizes, { 'x.css': 2 });
    assert.deepEqual(found.gaps, { 'x.css': 1 });
  });
  it('sees an atom off the size its Type cell names', () => {
    assert.deepEqual(found.roles, { 'x.css': 1 });
  });
  it('sees uppercase and a coloured left border, not a grey divider', () => {
    assert.deepEqual(found.uppercase, { 'x.css': 1 });
    assert.deepEqual(found.borderLeft, { 'x.css': 1 });
  });
  it('sees a transition or animation off the motion system, passing tokens, a Loop and an Exempt selector', () => {
    assert.deepEqual(found.motion, { 'x.css': 3 });
  });
  it('sees an .animate() or a style.transition outside motion.js', () => {
    const js = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-js-'));
    fs.mkdirSync(path.join(js, 'ui'));
    fs.writeFileSync(path.join(js, 'ui', 'motion.js'), 'el.animate([], 1);');
    fs.writeFileSync(path.join(js, 'ui', 'x.js'), 'el.animate([], 1);\nel.style.transition = "none";\nel.style.opacity = 1;');
    assert.equal(motionInScripts(js).length, 2);
  });
  it('fails a group heading under 2px over its rows, in the CSS or the Type cell', () => {
    const rows = '.ui-row { font: 500 12px/16px system-ui; }';
    assert.equal(headingStepFaults(rows + ' .ui-row.head { font-weight: 600; }', 14).length, 1);
    assert.equal(headingStepFaults(rows + ' .ui-row.head { font-size: 13px; }', 14).length, 1);
    assert.equal(headingStepFaults(rows + ' .ui-row.head { font-size: 14px; }', 12).length, 1);
    assert.deepEqual(headingStepFaults(rows + ' .ui-row.head { font-size: 14px; }', 14), []);
  });
  it('fails a Held by row with no check, a missing file or a missing phrase', () => {
    const read = (rel) => (rel === 'a.js' ? 'function scan(' : null);
    assert.equal(heldByFaults([['A', '`a.js` "function scan("'], ['B', 'care'], ['C', '`b.js` "x"'], ['D', '`a.js` "gone"']], read).length, 3);
  });
  it('fails a pair under its threshold and one with no token', () => {
    const map = { '--g-bg': '#1e1e21', '--g-dim': '#8b9099', '--g-text': '#e4e6ea' };
    assert.equal(contrastFaults(map, [{ text: '--g-dim', on: '--g-bg', min: 7 }]).length, 1);
    assert.deepEqual(contrastFaults(map, [{ text: '--g-text', on: '--g-bg', min: 7 }]), []);
    assert.equal(contrastFaults(map, [{ text: '--g-none', on: '--g-bg', min: 3 }]).length, 1);
  });
});
