'use strict';

// look.js — the passive observer on every DM window a run opens. Each time the page comes to rest (no change for a
// moment and no motion running), it reads what is on screen for five gross faults and keeps one line per fault:
// - text cut: vertically, or sideways with no ellipsis, by a box that hides what overflows (a field by its value);
// - a floating surface within 8px of the window's edge or past it (a square edge flush with the window is docked);
// - a visible control that something else covers at its middle (a veil over the whole window is a dialog's);
// - a <button> or <input> with no component class (design-system.md, "Atoms"; the Outside conventions pass);
// - a sub-header outside the Labelled molecule, or not 6 (at its zoom) from the thing under it (design-system.md,
//   "Molecules"); a sub-header with its value on the right (.dk-subrow) is measured by that row;
// - text whose size and weight match no row of the Style table (design-system.md, "Scales"), once per kind of element;
// - an icon outside the set (an svg not from icons.js) or off its size (no row of the Icon size table), Icon exempt aside;
// - text on its ground under the Contrast minimums (design-system.md): the colour read against what is painted under its
//   middle (the hit stack there, opacity groups composed, a picture or canvas as the worse of black and white), once per
//   kind of element; disabled, spent, the Contrast section's dim-on-purpose marks and the Icon exempt marks aside;
// - a disabled control with no why: no title and no second line, or a native disabled one whose tooltip never shows
//   (design-system.md, "States"); a menu whose destructive row is not last; a footer with more than one main button,
//   or its main one not last (design-system.md, "Molecules").
// run.js prints the lines as `LOOK:` in the run's report. It never fails a scenario and never touches the page.

const fs = require('fs');
const path = require('path');

const MARGIN = 8;
const SUB_GAP = 6;

// The conventions the system leaves alone, read from design-system.md's Outside table so the list lives there once.
function outsideClasses() {
  const md = fs.readFileSync(path.join(__dirname, '..', '..', '.claude', 'rules', 'design-system.md'), 'utf8');
  const rows = md.split('\n').filter((l) => /^\| (Switch|Checkbox|Colour swatch|Slider|Scrollbar) \|/.test(l));
  return [...new Set(rows.flatMap((l) => [...l.matchAll(/`\.([\w-]+)`/g)].map((m) => m[1])))];
}

// The Style table's rows as [size from, size to, weight from, weight to].
function styleRoles() {
  const md = fs.readFileSync(path.join(__dirname, '..', '..', '.claude', 'rules', 'design-system.md'), 'utf8').replace(/\r\n/g, '\n');
  const lines = md.split('\n');
  const at = lines.findIndex((l) => l.startsWith('| Style |'));
  const roles = [];
  for (let i = at + 2; at >= 0 && lines[i] && lines[i].startsWith('|'); i++) {
    const [, size, weight] = lines[i].split('|').slice(1, -1).map((c) => c.trim());
    const s = /`([\d.]+)(?:-([\d.]+))?`/.exec(size), w = /^(\d{3})(?:-(\d{3}))?/.exec(weight);
    if (s && w) roles.push([+s[1], +(s[2] || s[1]), +w[1], +(w[2] || w[1])]);
  }
  return roles;
}

// The Icon size table's sizes and the Icon exempt table's marks that are selectors.
function iconRules() {
  const md = fs.readFileSync(path.join(__dirname, '..', '..', '.claude', 'rules', 'design-system.md'), 'utf8').replace(/\r\n/g, '\n');
  const rows = (first) => { const l = md.split('\n'), at = l.findIndex((x) => x.startsWith('| ' + first + ' |')), out = [];
    for (let i = at + 2; at >= 0 && l[i] && l[i].startsWith('|'); i++) out.push(l[i].split('|').slice(1, -1).map((c) => c.trim()));
    return out; };
  const ticks = (c) => [...c.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  return { sizes: rows('Icon size').map((r) => +ticks(r[0])[0]), exempt: rows('Icon exempt').flatMap((r) => ticks(r[1])).filter((t) => /^[.#]/.test(t)) };
}

// The Contrast section: its table's pairs as [text token, ground token, minimum], and the marks it keeps dim on purpose.
function contrastRules() {
  const md = fs.readFileSync(path.join(__dirname, '..', '..', '.claude', 'rules', 'design-system.md'), 'utf8').replace(/\r\n/g, '\n');
  const l = md.split('\n'), at = l.findIndex((x) => x.startsWith('| Text | On |')), pairs = [];
  for (let i = at + 2; at >= 0 && l[i] && l[i].startsWith('|'); i++) {
    const [t, on, min] = l[i].split('|').slice(1, -1).map((c) => c.trim().replace(/`/g, ''));
    pairs.push([t, on, +min]);
  }
  const para = ((md.split('\n\n').find((p) => p.includes('Exempt and kept dim on purpose')) || '').split('Exempt and kept dim on purpose')[1] || '').split('. ')[0];
  return { pairs, dim: [...para.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((t) => /^[.#]/.test(t)) };
}

const OBSERVER = (outside, roles, icons, contrast) => `(() => {
  if (window.__rigLook) return 0;
  const OUTSIDE = new Set(${JSON.stringify(outside)});
  const ROLES = ${JSON.stringify(roles)};
  const ICON_SIZES = ${JSON.stringify(icons.sizes)}, ICON_EXEMPT = ${JSON.stringify(icons.exempt.join(', '))};
  const MARGIN = ${MARGIN}, SUB_GAP = ${SUB_GAP};
  const PAIRS = ${JSON.stringify(contrast.pairs)}, DIM = ${JSON.stringify([':disabled', '[aria-disabled=true]', '.disabled', ...contrast.dim].join(', '))};
  const lines = [], said = new Set();
  const say = (s) => { if (lines.length < 200 && !said.has(s)) { said.add(s); lines.push(s); } };
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].slice(0, 3).map((c) => '.' + c).join('');
  const where = (e) => { const p = e.parentElement; return (p && p !== document.body ? name(p) + ' > ' : '') + name(e); };
  const words = (e) => ' "' + String(e.value || e.textContent || e.getAttribute('title') || e.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 32) + '"';
  const shown = (e) => {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false;
    for (let n = e; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false;
    }
    return true;
  };
  // The nearest box that clips this axis, or null when a scroll reaches what overflows (or nothing clips).
  const clipper = (e, axis) => {
    for (let n = e; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n), o = axis === 'y' ? cs.overflowY : cs.overflowX;
      if (/auto|scroll/.test(o)) return null;
      if (/hidden|clip/.test(o)) return n;
      if (cs.position === 'fixed') return null;
    }
    return null;
  };
  const range = document.createRange();
  const textBox = (nodes) => {
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const n of nodes) { range.selectNodeContents(n); const x = range.getBoundingClientRect();
      if (!x.width) continue; l = Math.min(l, x.left); t = Math.min(t, x.top); r = Math.max(r, x.right); b = Math.max(b, x.bottom); }
    return l === Infinity ? null : { left: l, top: t, right: r, bottom: b };
  };
  const clipped = (e) => {
    if (e.closest('svg, canvas, script, style, [data-rig-look-skip]')) return;
    if (/^(INPUT|TEXTAREA)$/.test(e.tagName)) {
      if (e === document.activeElement || /^(range|checkbox|radio|color|file|hidden|button|submit)$/.test(e.type) || !shown(e)) return;
      const cs = getComputedStyle(e);
      if (e.scrollWidth > e.clientWidth + 1 && cs.textOverflow !== 'ellipsis') say('text cut sideways: ' + where(e) + words(e) + ' runs past its field');
      else if (e.tagName === 'TEXTAREA' && /hidden|clip/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1) say('text cut: ' + where(e) + words(e) + ' runs below its field');
      return;
    }
    const nodes = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!nodes.length) return;
    const t = textBox(nodes);
    if (!t || !shown(e)) return;
    const cy = clipper(e, 'y');
    if (cy) { const b = cy.getBoundingClientRect(), cut = Math.max(b.top - t.top, t.bottom - b.bottom);
      if (cut > 2 && t.bottom > b.top && t.top < b.bottom) say('text cut ' + Math.round(cut) + 'px top or bottom: ' + where(e) + words(e) + ' inside ' + name(cy)); }
    const cx = clipper(e, 'x');
    if (cx) { const b = cx.getBoundingClientRect(), cut = Math.max(b.left - t.left, t.right - b.right);
      const ellipsis = getComputedStyle(cx).textOverflow === 'ellipsis' || getComputedStyle(e).textOverflow === 'ellipsis';
      if (cut > 1 && !ellipsis && t.right > b.left && t.left < b.right) say('text cut ' + Math.round(cut) + 'px sideways with no ellipsis: ' + where(e) + words(e) + ' inside ' + name(cx)); }
  };
  // A floating surface: placed out of the flow, with a fill or a shadow, rounded somewhere, of some size.
  const edges = (e) => {
    const cs = getComputedStyle(e);
    if (!/fixed|absolute/.test(cs.position)) return;
    // The Campaign's cards and marks ride its camera past the window on purpose (design-system.md, Exempt).
    if (e.closest('.wm-card, .wm-fc, .wm-lm, .wp-here')) return;
    const r = e.getBoundingClientRect();
    if (r.width < 40 || r.height < 20 || (r.width >= innerWidth - 1 && r.height >= innerHeight - 1)) return;
    const c = cs.backgroundColor.match(/[\\d.]+/g) || [];
    if (!(c.length === 3 || +c[3] > 0.02) && cs.boxShadow === 'none') return;
    const rad = { tl: cs.borderTopLeftRadius, tr: cs.borderTopRightRadius, bl: cs.borderBottomLeftRadius, br: cs.borderBottomRightRadius };
    const round = (k) => parseFloat(rad[k]) > 0;
    if (!Object.keys(rad).some(round) || !shown(e)) return;
    const gap = { left: [r.left, 'tl', 'bl'], top: [r.top, 'tl', 'tr'], right: [innerWidth - r.right, 'tr', 'br'], bottom: [innerHeight - r.bottom, 'bl', 'br'] };
    for (const [edge, [g, a, b]] of Object.entries(gap)) {
      if (g >= MARGIN - 0.5) continue;
      if (Math.abs(g) <= 0.5 && !round(a) && !round(b)) continue;
      say('surface at the window edge: ' + where(e) + ' stands ' + Math.round(g) + 'px from the ' + edge + ' edge (' + MARGIN + ' at least)');
    }
  };
  const covered = (e) => {
    if (!shown(e) || getComputedStyle(e).pointerEvents === 'none' || e.disabled) return;
    const r = e.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return;
    for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflow === 'visible' && cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const b = n.getBoundingClientRect();
      if (x < b.left || x > b.right || y < b.top || y > b.bottom) return;
    }
    const hit = document.elementFromPoint(x, y);
    if (!hit || hit === e || e.contains(hit) || hit.contains(e)) return;
    const h = hit.getBoundingClientRect();
    if (h.width >= innerWidth * 0.9 && h.height >= innerHeight * 0.9) return;
    // An open dock pane may cover the toolbar's end in a narrow window (dm-ui).
    if (hit.closest('#dock') && e.closest('#toolbar-bottom, #tb-whole')) return;
    say('control covered: ' + where(e) + words(e) + ' lies under ' + where(hit));
  };
  const bare = (e) => {
    if (!shown(e)) return;
    const own = (n) => [...n.classList].some((c) => c.startsWith('ui-') || OUTSIDE.has(c));
    if (e.tagName === 'BUTTON') { if (!own(e)) say('button with no component: ' + where(e) + words(e)); return; }
    if (/^(range|checkbox|radio|color|file|hidden)$/.test(e.type)) return;
    for (let n = e, i = 0; n && i < 4; n = n.parentElement, i++) if (own(n)) return;
    say('input with no component: ' + where(e));
  };
  const labelled = (e) => {
    if (!shown(e)) return;
    const unit = e.parentElement && e.parentElement.matches('.dk-subrow') ? e.parentElement : e;
    const field = unit.parentElement;
    if (!field || !field.matches('.ui-labelled')) { say('sub-header outside a Labelled: ' + where(e) + words(e)); return; }
    // The thing under it may lie past the window or a scrolling box's edge; laid out is enough.
    const laid = (n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden';
    let next = unit.nextElementSibling;
    while (next && !laid(next)) next = next.nextElementSibling;
    if (!next) { say('sub-header names nothing: ' + where(e) + words(e) + ' has nothing shown under it'); return; }
    const want = SUB_GAP * (e.currentCSSZoom || 1), got = next.getBoundingClientRect().top - unit.getBoundingClientRect().bottom;
    if (Math.abs(got - want) > 0.5) say('sub-header ' + got.toFixed(1) + 'px from ' + name(next) + ' (' + want.toFixed(1) + ' wanted): ' + where(e) + words(e));
  };
  // The same kind of element says it once, and these lines stop at 40 so they never crowd out the rest.
  const kinds = new Set();
  const role = (e) => {
    // The Campaign's cards and marks wear the map's own plate type at the camera's scale (design-system.md, Exempt).
    if (kinds.size >= 40 || e.closest('svg, canvas, script, style, [data-rig-look-skip], .wm-card, .wm-fc, .wm-lm, .wp-here')) return;
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !(/^(INPUT|TEXTAREA)$/.test(e.tagName) && e.value)) return;
    const cs = getComputedStyle(e), w = parseInt(cs.fontWeight, 10), z = e.currentCSSZoom || 1;
    const fits = (px) => ROLES.some(([a, b, wa, wb]) => px >= a - 0.05 && px <= b + 0.05 && w >= wa && w <= wb);
    const px = parseFloat(cs.fontSize);
    if (fits(px) || fits(px / z) || !shown(e)) return;
    const kind = px + '/' + w + ' ' + name(e);
    if (kinds.has(kind)) return;
    kinds.add(kind);
    say('text off the Style table: ' + px + 'px at ' + w + (z !== 1 ? ' (zoom ' + z.toFixed(2) + ')' : '') + ', ' + where(e) + words(e));
  };
  const icon = (e) => {
    if (e.parentElement.closest('svg') || (ICON_EXEMPT && e.closest(ICON_EXEMPT)) || !shown(e)) return;
    if (!e.classList.contains('ui-icon')) { say('icon outside the set: ' + where(e) + words(e)); return; }
    const w = e.getBoundingClientRect().width / (e.currentCSSZoom || 1);
    if (!ICON_SIZES.some((n) => Math.abs(w - n) < 0.25)) say('icon off its size: ' + where(e) + ' is ' + w.toFixed(1) + ' (' + ICON_SIZES.join(', ') + ')');
  };
  // Text and icons against the paint under them. A colour is premultiplied [r, g, b, a]; layers compose bottom up, an
  // opacity group of the text's own chain composed whole, as the browser does.
  const col = (c) => { const m = String(c || '').match(/[\\d.]+/g); if (!m || /^color\\(/.test(c)) return null; return [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1]; };
  const hex = (v) => { v = v.trim(); if (v[0] !== '#') return col(v);
    const h = v.length < 6 ? v.slice(1).split('').map((x) => x + x).join('') : v.slice(1);
    return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)).concat(h.length > 6 ? parseInt(h.substr(6, 2), 16) / 255 : 1); };
  const pre = (c, a = 1) => [c[0] * c[3] * a, c[1] * c[3] * a, c[2] * c[3] * a, c[3] * a];
  const over = (s, d) => s.map((v, k) => v + d[k] * (1 - s[3]));
  const lum = (p) => { const ch = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * ch(p[0]) + 0.7152 * ch(p[1]) + 0.0722 * ch(p[2]); };
  const ratio = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };
  const rgb = (p) => 'rgb(' + p.slice(0, 3).map(Math.round).join(',') + ')';
  let tok = null;
  const tokens = () => {
    if (tok) return tok;
    const rs = getComputedStyle(document.documentElement), v = (n) => hex(rs.getPropertyValue(n) || '');
    const bg = v('--g-bg') || [0, 0, 0, 1], flat = (c) => (c[3] < 1 ? over(pre(c), pre(bg)) : c).slice(0, 3);
    const main = ['--g-text'].map(v).filter(Boolean).map((c) => c.slice(0, 3));
    const pairs = PAIRS.map(([t, on, min]) => { const a = t === 'white' ? [255, 255, 255, 1] : v(t), b = v(on); return a && b ? [a.slice(0, 3), flat(b), min] : null; }).filter(Boolean);
    return (tok = { main, pairs });
  };
  const same = (a, b) => a.every((x, k) => Math.abs(x - b[k]) < 1.5);
  const PICS = /^(IMG|CANVAS|VIDEO)$/;
  // The paint at (x, y) under e, with its ink on top or not; pic picks the colour a picture stands for.
  const paint = (e, layers, groups, ink, pic) => {
    const bufs = [[0, 0, 0, 1]];
    const to = (d) => { while (bufs.length - 1 > d) { const b = bufs.pop(), o = groups[bufs.length - 1].o; bufs[bufs.length - 1] = over(b.map((v) => v * o), bufs[bufs.length - 1]); }
      while (bufs.length - 1 < d) bufs.push([0, 0, 0, 0]); };
    for (const L of layers) { to(L.depth); const c = L.pic ? pre(pic, L.a) : L.c; bufs[bufs.length - 1] = over(c, bufs[bufs.length - 1]); }
    to(groups.length);
    if (ink) bufs[bufs.length - 1] = over(ink, bufs[bufs.length - 1]);
    to(0);
    return bufs[0];
  };
  const groundKinds = new Set();
  let opac = new Map();
  const opacity = (n) => { let o = opac.get(n); if (o === undefined) { o = +getComputedStyle(n).opacity; opac.set(n, o); } return o; };
  const ground = (e, isIcon) => {
    if (groundKinds.size >= 40 || e.closest(DIM) || e.closest('[data-rig-look-skip], .wm-card, .wm-fc, .wm-lm, .wp-here') || (isIcon && ICON_EXEMPT && e.closest(ICON_EXEMPT))) return;
    const field = /^(INPUT|TEXTAREA)$/.test(e.tagName);
    if (field && (/^(range|checkbox|radio|color|file|hidden|button|submit)$/.test(e.type) || (!e.value && !e.placeholder))) return;
    const kind = name(e) + (field && !e.value ? '::placeholder' : '');
    if (groundKinds.has(kind) || !shown(e)) return;
    const cs = getComputedStyle(e);
    let box;
    if (isIcon || field) box = e.getBoundingClientRect();
    else { box = textBox([...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim())); if (!box) return; }
    const x = (box.left + box.right) / 2, y = (box.top + box.bottom) / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return;
    const inkCol = col(isIcon ? (cs.stroke !== 'none' ? cs.stroke : cs.fill) : field && !e.value ? getComputedStyle(e, '::placeholder').color : cs.color);
    if (!inkCol || inkCol[3] < 0.05) return;
    const stack = document.elementsFromPoint(x, y), k = stack.findIndex((n) => n === e || n.contains(e));
    if (k < 0) return;
    // e's own ancestors paint under it whether the hit test sees them or not (a callout's card takes no pointer);
    // whatever else the hit test finds under it paints below them.
    const order = [];
    for (let n = e; n && n !== stack[k]; n = n.parentElement) order.push(n);
    for (const s of stack.slice(k)) {
      order.push(s);
      if (s.contains(e)) for (let n = s.parentElement; n && !stack.includes(n); n = n.parentElement) order.push(n);
    }
    const below = order.reverse();
    const groups = [];
    for (let n = e; n; n = n.parentElement) { const o = opacity(n); if (o < 1) groups.unshift({ n, o }); }
    let layers = [], pic = false;
    for (const L of below) {
      const ls = getComputedStyle(L), depth = groups.filter((g) => g.n === L || g.n.contains(L)).length;
      let a = 1;
      for (let n = L; n; n = n.parentElement) { if (groups.some((g) => g.n === n)) break; a *= opacity(n); }
      // A flat tint laid over the fill as a one-colour gradient (an over-a-picture button's state) is paint, not a picture.
      const flat = ls.backgroundImage === 'none' ? [] : ls.backgroundImage.split(/,\\s*(?=linear-gradient|none)/).filter((g) => g !== 'none').map((g) => {
        const m = g.match(/^linear-gradient\\((rgba?\\([^)]*\\)),\\s*(rgba?\\([^)]*\\))\\)$/); return m && m[1] === m[2] ? col(m[1]) : null; });
      if (PICS.test(L.tagName) || flat.some((c) => !c)) { pic = true; layers.push({ pic: true, a, depth }); continue; }
      for (const c of [col(ls.backgroundColor), ...flat.reverse()]) if (c && c[3] > 0) layers.push({ c: pre(c, a), depth, solid: c[3] === 1 && a === 1 && depth === 0 });
    }
    const top = layers.map((L) => L.solid).lastIndexOf(true);
    if (top > 0) layers = layers.slice(top);
    pic = layers.some((L) => L.pic);
    const ink = pre(inkCol);
    let worst = null;
    for (const p of pic ? [[0, 0, 0, 1], [255, 255, 255, 1]] : [[0, 0, 0, 1]]) {
      const fg = paint(e, layers, groups, ink, p), bg = paint(e, layers, groups, null, p), r = ratio(fg, bg);
      if (!worst || r < worst.r) worst = { r, fg, bg };
    }
    const px = parseFloat(cs.fontSize) / (e.currentCSSZoom || 1), big = px >= 24 || (px >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
    const t = tokens(), own = inkCol.slice(0, 3);
    const pair = !pic && inkCol[3] === 1 && groups.length === 0 && t.pairs.find(([a, b]) => same(a, own) && same(b, worst.bg));
    const min = isIcon ? 3 : pair ? pair[2] : t.main.some((m) => same(m, own)) ? (big ? 4.5 : 7) : big ? 3 : 4.5;
    if (worst.r >= min - 0.005) return;
    groundKinds.add(kind);
    say('text on its ground: ' + (isIcon ? 'icon ' : field && !e.value ? 'placeholder ' : '') + worst.r.toFixed(2) + ':1, under ' + min + ', ' + where(e) + words(e) +
      ' (' + rgb(worst.fg) + ' on ' + rgb(worst.bg) + (pic ? ', the picture under it black or white' : '') + ')');
  };
  // Disabled says why: its title, or a menu row's second line. A native disabled control shows no tooltip here.
  const why = (e) => {
    if (!shown(e)) return;
    const hint = e.matches('.ui-menu-row.two') && e.querySelector(':scope > small');
    if (hint && hint.textContent.trim()) return;
    if (!String(e.getAttribute('title') || '').trim()) say('disabled with no why: ' + where(e) + words(e));
    else if (e.matches(':disabled')) say('disabled with no why: ' + where(e) + words(e) + ' is natively disabled, so its tooltip never shows');
  };
  const menu = (e) => {
    if (!shown(e)) return;
    const rows = [...e.querySelectorAll('.ui-menu-row')].filter((r) => r.parentElement.closest('.ui-menu') === e && shown(r));
    const k = rows.findIndex((r) => r.classList.contains('danger'));
    if (k >= 0 && rows.slice(k).some((r) => !r.classList.contains('danger'))) say('destructive row not last: ' + where(rows[k]) + words(rows[k]) + ' in ' + name(e));
  };
  const foot = (e) => {
    if (!shown(e)) return;
    const btns = [...e.querySelectorAll('button')].filter(shown), main = btns.filter((b) => b.matches('.ui-btn.primary, .ui-btn.danger.solid'));
    if (main.length > 1) say('footer main button: ' + main.length + ' main buttons in ' + where(e));
    else if (main.length && btns[btns.length - 1] !== main[0]) say('footer main button: ' + where(main[0]) + words(main[0]) + ' is not last in ' + where(e));
  };
  const scan = () => {
    opac = new Map();
    for (const e of document.body.querySelectorAll('*')) {
      if (e.tagName === 'svg') { icon(e); if (!e.parentElement.closest('svg')) ground(e, true); continue; }
      if (!e.closest('svg, canvas, script, style') && ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || /^(INPUT|TEXTAREA)$/.test(e.tagName))) ground(e, false);
      clipped(e);
      role(e);
      edges(e);
      if (e.matches('button, input:not([type=hidden]), select, textarea, a[href], [role=button], [role=switch]')) covered(e);
      if (e.matches('button, input')) bare(e);
      if (e.classList.contains('ui-sub')) labelled(e);
      if (e.matches(':disabled, [aria-disabled="true"]') && !e.matches('fieldset, option, optgroup')) why(e);
      if (e.classList.contains('ui-menu')) menu(e);
      if (e.classList.contains('ui-wfoot')) foot(e);
    }
  };
  // At rest: a moment after the last change, once no motion that ends is still running.
  let timer = 0;
  const check = () => {
    timer = 0;
    if (document.hidden) return;
    if (document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity)) { timer = setTimeout(check, 100); return; }
    try { scan(); } catch (err) { say('the observer stumbled: ' + err.message); }
  };
  const soon = () => { if (!timer) timer = setTimeout(check, 250); };
  const start = () => {
    new MutationObserver(soon).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    addEventListener('resize', soon);
    soon();
  };
  window.__rigLook = { lines };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  return 1;
})()`;

// On a DM window's page now, and on every page it loads after (a reload starts a fresh document).
async function install(session) {
  const js = OBSERVER(outsideClasses(), styleRoles(), iconRules(), contrastRules());
  try {
    await session.send('Page.addScriptToEvaluateOnNewDocument', { source: js });
    await session.evaluate(js);
  } catch (_) { /* a window going away is not the run's fault */ }
}

// What the observer saw on that window so far, each line once.
async function collect(session) {
  try { return (await session.evaluate('window.__rigLook ? window.__rigLook.lines.slice() : []')) || []; } catch (_) { return []; }
}

module.exports = { install, collect };
