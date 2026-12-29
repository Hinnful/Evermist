'use strict';

// judge.js — the running half of the coverage check: every element on screen is a component, a component's own part, a box
// that only lays out, or content; anything else is a violation (default-deny). Runs inside the page and
// changes nothing in it. An element PAINTS when it has a fill, a picture, a line, a shadow, words, an icon or a drawn ::before/::after,
// and TAKES INPUT when it is a control by its tag, its role, its tab stop or its own pointer shape.

const fs = require('fs');
const path = require('path');
const { readRegistry, ROOT } = require('./registry');
const { blocks } = require('./surfaces');
const { _cuRules } = require('../catalog/usage');

// What paints. Space, size and place are layout and never judged here.
const PAINTS = /^(?:background(?:-color|-image)?|color|font(?:-size|-weight|-family|-style)?|line-height|letter-spacing|text-transform|text-decoration(?:-color)?|text-shadow|border(?:-(?:top|right|bottom|left|inline|block)(?:-start|-end)?)?(?:-(?:width|style|color))?|border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius|box-shadow|outline(?:-(?:width|style|color))?|fill|stroke|filter|backdrop-filter|accent-color)$/;
// A value that takes paint off, or hands on what the parent paints.
const RESETS = /^(?:none|0|0px|inherit|initial|unset|transparent|normal|auto)(?:\s*!important)?$/;
const isLook = (prop, value) => PAINTS.test(prop) && !RESETS.test(value.trim());

// The rules outside components.css that paint something, as { file, sel, props, pseudo }, by the class, id or tag of
// their last part. States a page cannot be asked for at rest (:hover …) are left out.
function screenRules(root = ROOT) {
  const out = [];
  const add = (file, css) => {
    for (const [pre, body] of _cuRules(css)) {
      if (pre.startsWith('@')) continue;
      const props = body.replace(/\/\*[\s\S]*?\*\//g, '').split(';').map((d) => d.split(/:(.*)/s)).filter((d) => d.length > 1 && isLook(d[0].trim().toLowerCase(), d[1])).map((d) => d[0].trim().toLowerCase());
      if (!props.length) continue;
      for (const sel of pre.split(/,(?![^(]*\))/).map((s) => s.trim())) {
        if (/:(?:hover|active|focus|focus-visible|focus-within)\b/.test(sel) || /^(?:\*|html|body|:root)$/.test(sel) || /::(?!before|after)/.test(sel)) continue;
        const pseudo = (/::(before|after)$/.exec(sel) || [])[1] || '';
        const bare = sel.replace(/::(?:before|after)$/, '') || '*';
        const last = bare.replace(/\([^()]*\)/g, '').split(/[\s>+~]+/).pop();
        out.push({ file, sel: bare, pseudo, props, key: (/[.#][\w-]+/.exec(last) || /^[a-z][\w-]*/i.exec(last) || ['*'])[0] });
      }
    }
  };
  for (const f of fs.readdirSync(path.join(root, 'src/css')).filter((n) => n.endsWith('.css') && n !== 'components.css').sort()) add('src/css/' + f, fs.readFileSync(path.join(root, 'src/css', f), 'utf8'));
  add('splash.html', [...fs.readFileSync(path.join(root, 'splash.html'), 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n'));
  return out;
}

// The page side of a name: shared by the judge and by user.js, which writes down what a scenario operates.
const NAMES = (reg) => `
  const STATES = new Set(${JSON.stringify(reg.states)});
  const plain = (s) => s && !/\\d{2,}|[^\\w-]/.test(s);
  const words = (e) => [...e.classList].filter((c) => plain(c) && !STATES.has(c));
  const own = (e) => e.tagName.toLowerCase() + (e.id && plain(e.id) ? '#' + e.id : '') + words(e).slice(0, 4).map((c) => '.' + c).join('');
  const home = (e) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) if (n.id && plain(n.id)) return n; return null; };
  // What a control is, the same on every row of a list: its id, else its tag, classes and named data under the nearest id.
  const keyOf = (e) => { if (e.id && plain(e.id)) return '#' + e.id;
    const h = home(e), data = [...e.attributes].filter((a) => /^data-/.test(a.name) && !/^data-(?:no-i18n|rig|ss|icon|size|i18n)/.test(a.name))
      .map((a) => '[' + a.name + (a.value && a.value.length < 20 && /^[a-z][a-z-]*$/i.test(a.value) ? '=' + a.value : '') + ']').join('');
    return (h ? '#' + h.id + ' ' : '') + e.tagName.toLowerCase() + words(e).map((c) => '.' + c).join('') + data; };
  const hidden = (e) => e.matches('input[type=hidden], input[type=file], option, optgroup');
  const HARD = 'button, input, select, textarea, a[href], summary, [contenteditable=""], [contenteditable=true], [contenteditable=plaintext-only], [role=button], [role=switch], [role=checkbox], [role=slider], [role=option], [role=tab], [role=menuitem]';
  // A pointer shape of its own, not the one its parent already had: what the DM is shown to press or drag.
  const lit = (e) => { if (!e.parentElement || e.closest('svg') !== null) return false; const c = getComputedStyle(e).cursor;
    return c !== getComputedStyle(e.parentElement).cursor && !['auto', 'default', 'none', 'text', 'inherit'].includes(c) && c !== CURSORS.arrow && c !== CURSORS.text; };
  const CURSORS = (() => { const p = document.createElement('i'), at = document.body || document.documentElement; at.appendChild(p); const read = (k) => { p.style.cursor = 'var(--cur-' + k + ')'; return getComputedStyle(p).cursor; };
    const r = { arrow: read('arrow'), text: read('text') }; p.remove(); return r; })();
  const takes = (e) => !hidden(e) && (e.matches(HARD) || lit(e));
`;

const PAGE = (reg, rules, blocks) => `(() => {
  ${NAMES(reg)}
  const COMP = ${JSON.stringify(reg.components)}, FRAMES = new Set(${JSON.stringify(reg.frames)}), PARTS = ${JSON.stringify(reg.parts)}, JOBS = ${JSON.stringify(reg.jobs)};
  const CONTENT = ${JSON.stringify(reg.content)}, EXEMPT = ${JSON.stringify(reg.iconExempt.join(', '))};
  const RULES = ${JSON.stringify(rules)}, byKey = new Map(), unmet = new Set(RULES.keys()), BLOCKS = ${JSON.stringify(blocks)};
  for (const r of RULES) { if (!byKey.has(r.key)) byKey.set(r.key, []); byKey.get(r.key).push(r); }
  const comp = (e) => { for (const c of e.classList) if (COMP[c]) return c; return null; };
  const alpha = (c) => { const m = String(c).match(/[\\d.]+/g); return !m ? 0 : m.length > 3 ? +m[3] : 1; };
  const box = (cs) => (alpha(cs.backgroundColor) > 0.02 && 'fill') || (cs.backgroundImage !== 'none' && 'picture') || (cs.boxShadow !== 'none' && 'shadow') ||
    (['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs['border' + s + 'Width']) > 0 && !/none|hidden/.test(cs['border' + s + 'Style']) && alpha(cs['border' + s + 'Color']) > 0.02) && 'line') ||
    (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && alpha(cs.outlineColor) > 0.02 && 'line') || '';
  const says = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const pseudo = (e) => ['::before', '::after'].some((p) => { const cs = getComputedStyle(e, p);
    return cs.content !== 'none' && cs.content !== 'normal' && cs.display !== 'none' && +cs.opacity > 0.05 && (box(cs) || /"[^"]+"/.test(cs.content)); });
  // The rules of the screens' own stylesheets that paint this element (or its drawn pseudo-element).
  const foreign = (e, withPseudo) => { const out = [];
    for (const k of [...[...e.classList].map((c) => '.' + c), ...(e.id ? ['#' + e.id] : []), e.tagName.toLowerCase(), '*'])
      for (const r of byKey.get(k) || []) { if (r.pseudo && !withPseudo) continue; try { if (e.matches(r.sel)) out.push(r); } catch (_) {} }
    return out; };
  const shown = (e) => { const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth &&
      e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }); };
  const surface = (e) => { const s = e.closest('[data-pane], .ui-win, .ui-pop, .ui-menu, .ui-toast, #context-row, #toolbar-bottom, #minimap-panel, #dock-rail');
    if (s) return s.id && plain(s.id) ? '#' + s.id : own(s);
    let n = e; while (n.parentElement && n.parentElement !== document.body) n = n.parentElement; return own(n); };
  const REAL = 'button, a[href], input, select, textarea, label, summary, [role=button], [role=option], [role=menuitem], [role=tab], [role=switch]';
  const TYPED = 'input:not([type=range], [type=checkbox], [type=radio]), textarea, select, [contenteditable=""], [contenteditable=true], [contenteditable=plaintext-only]';
  // Drawn as a control and only shown: a tick in a menu row, which is pressed whole, a track already here, a field's colour.
  const PICTURE = '.ui-menu-row .ui-tick, .ui-tick.done, .ui-swatch.sample';
  // Looks like the Field and takes nothing: its ground, its corners and its height round words alone, and no press.
  const field = (() => { const p = document.createElement('div'); p.className = 'ui-field'; p.style.cssText = 'position:fixed;visibility:hidden'; document.body.appendChild(p);
    const cs = getComputedStyle(p), r = { fill: cs.backgroundColor, rad: cs.borderTopLeftRadius }; p.remove(); return r; })();
  const like = (e, cs) => { const h = parseFloat(cs.height) + (cs.boxSizing === 'border-box' ? 0 : parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom));
    return cs.backgroundColor === field.fill && cs.borderTopLeftRadius === field.rad && h >= 18 && h <= 40 && e.textContent.trim() &&
      !e.querySelector(TYPED + ', button, svg, a[href]') && !e.closest(REAL) && !lit(e) && !e.closest('.ui-row, .ui-thing, .ui-key'); };
  return () => {
    const faults = new Map(), controls = new Map();
    const say = (e, why, as, rule) => { const h = home(e), kind = own(e) + (h ? ' in #' + h.id : ''), k = why + '|' + kind;
      if (!faults.has(k)) faults.set(k, { kind, why, as, surface: surface(e), n: 0, text: (e.value || e.textContent || e.title || '').trim().replace(/\\s+/g, ' ').slice(0, 40), rule: rule ? rule.file + ' ' + rule.sel : '' });
      faults.get(k).n++; bad.add(e); };
    const bad = new Set();
    for (const e of document.body.querySelectorAll('*')) {
      if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
      if (/^(SCRIPT|STYLE|TEMPLATE|BR|WBR|OPTION|LINK)$/.test(e.tagName) || e.tagName.toLowerCase() === 'svg' && e.parentElement.closest('svg')) continue;
      if (!shown(e)) continue;
      const content = CONTENT.find((c) => c.pass === 'own' ? e.matches(c.sel) : e.closest(c.sel));
      if (content && content.pass !== 'words') continue;
      const c = comp(e), tag = e.tagName.toLowerCase(), takesInput = takes(e);
      if (takesInput) { const k = keyOf(e); if (!controls.has(k)) controls.set(k, { key: k, surface: surface(e), as: c ? COMP[c] : '', title: e.title || '', text: (e.textContent || '').trim().slice(0, 30) }); }
      const cs = getComputedStyle(e), painted = box(cs), text = says(e) || (/^(INPUT|TEXTAREA)$/.test(e.tagName) && !!(e.value || e.placeholder)), drawn = pseudo(e);
      if (!(painted || text || drawn || takesInput || tag === 'svg' || tag === 'canvas' || c)) continue;
      if (c) {
        const f = foreign(e, drawn);
        if (f.length) say(e, 'component restyled by a screen', COMP[c], f[0]);
        if (JOBS[c] === 'press' && !e.matches(REAL) && !e.matches(PICTURE)) say(e, 'fake control: drawn as a component that is pressed, and is no button', COMP[c]);
        if (JOBS[c] === 'type' && !e.matches(TYPED) && !e.querySelector(TYPED + ', button')) say(e, 'fake control: drawn as a component that is typed into, and takes no typing', COMP[c]);
        if (JOBS[c] === 'slide' && !e.querySelector('input[type=range]')) say(e, 'fake control: drawn as a slider, and nothing in it slides', COMP[c]);
        continue;
      }
      if (like(e, cs)) { say(e, 'fake control: drawn as a component that is typed into, and takes no typing', 'Field', foreign(e, drawn)[0]); continue; }
      let up = e.parentElement; while (up && up !== document.body && !comp(up)) up = up.parentElement;
      const inC = up && up !== document.body ? comp(up) : null;
      if (inC && PARTS.some((p) => e.classList.contains(p)) && !foreign(e, drawn).length) continue;
      if (takesInput) {
        // The input a Field, a Stepper, a typed cell or a Slider is drawn round is its own part.
        if ((e.matches(TYPED) ? ['ui-field', 'ui-stepper', 'ui-cell'] : e.type === 'range' ? ['ui-slider'] : []).includes(inC) && !foreign(e, drawn).length) continue;
        say(e, e.matches(HARD) ? 'control with no component' : 'pressed or dragged, with no component', '', foreign(e, drawn)[0]); continue;
      }
      if (tag === 'svg') { if (!e.classList.contains('ui-icon') && !(EXEMPT && e.closest(EXEMPT))) say(e, 'icon outside the set', 'Icon'); continue; }
      if (tag === 'canvas') { say(e, 'drawn on a canvas, with no component', ''); continue; }
      const f = foreign(e, drawn);
      if (inC && !FRAMES.has(inC)) { if (f.length && (painted || text || drawn)) say(e, 'part of a component painted by a screen', COMP[inC], f[0]); continue; }
      // The paragraph a long value lights while it is typed is that value's own look (components.css, .ui-edit.long).
      if (!f.length && e.matches(':has(.ui-edit.long:is(:hover, :focus))')) continue;
      if (painted || drawn) { say(e, 'painted with no component', '', f[0]); continue; }
      // A bar's own words (uiBarHtml: its count, its end, its labels), as long as components.css alone draws them.
      if (!f.length && inC === 'ui-bar' && e.matches('.ui-bar :is(.cnt, .end, .w, .t)')) continue;
      // Bold or a plain span inside words already counted is those words.
      if (content || (e.parentElement && bad.has(e.parentElement) && !e.classList.length)) continue;
      say(e, 'words with no component', '', f[0]);
    }
    // The painting rules no shown element has met yet: a look the walk never reached.
    for (const i of unmet) { try { if ([...document.querySelectorAll(RULES[i].sel)].some(shown)) unmet.delete(i); } catch (_) { unmet.delete(i); } }
    const boxes = BLOCKS.filter((id) => { const b = document.getElementById(id); return b && shown(b); });
    return { unmet: [...unmet], boxes, faults: [...faults.values()], controls: [...controls.values()] };
  };
})()`;

const judgeSource = () => PAGE(readRegistry(), screenRules(), blocks().map((b) => b.id));
const namesSource = () => NAMES(readRegistry());

module.exports = { judgeSource, namesSource, screenRules, isLook };
