'use strict';

// lines.js — design-method.md, "Alignment", read off the layout: every visual line of a page as its texts, plates, icons and
// dots with where the layout puts each (`lineSweep`), and the verdict on it (`judgeLine`). A text's baseline is its line box's
// bottom less its font's descent, so nothing is moved, drawn or waited for, and a row reads the same wherever it lands and
// whatever moves on it: cheap enough for every surface the coverage walk opens. What only the pixels say (a drawing off the
// middle of its own box) is lib.inkSweep's.
//
// Which component stands on a plate is its record's `plate` (docs/design-system/components.json).

const { readPlates } = require('../coverage/registry');

// How far apart two baselines may stand, and a box from the capitals it is centred on, in CSS px. The first is over the
// layout's own 1/64 steps and under the least offset an eye met (0.36); the second is inkSweep's.
const BASE_LIMIT = 0.15, BOX_LIMIT = 0.25;
// Bare texts more than this apart in size do not share a row (ink.sizesApart).
const RATIO = 1.5;

// What a field typed into is read as. ⚠ ONE THAT IS ITS OWN PLATE (a name typed in a list row, no box round the input) IS BOTH: read
// as its text alone, that text lay in a plate no line held, the name was gone from its row, and the row was judged by its small
// meta word. Also run in the page, as source.
function fieldReads(plated, words) {
  return (plated ? ['plate'] : []).concat(words ? ['text'] : []);
}

// ─── In the page ─────────────────────────────────────────────────────────────
// `__rigDotHosts` answers which ::before or ::after each drawn dot is (as wide as tall, near enough), its host kept in
// `__rigDots`: only the protocol knows such a box, so `__rigLines` is handed them as `boxes`.
const PAGE = `
globalThis.__rigDotHosts = (rootSel) => {
  const found = globalThis.__rigDots = [], roots = rootSel ? [...document.querySelectorAll(rootSel)] : [document.body];
  for (const root of roots) for (const e of [root, ...root.querySelectorAll('*:not(svg, svg *, script, style)')]) for (const p of ['before', 'after']) {
    const cs = getComputedStyle(e, '::' + p);
    if (cs.content !== '""' || cs.display === 'none' || /absolute|fixed/.test(cs.position)) continue;
    const w = parseFloat(cs.width), bg = cs.backgroundColor.match(/[\\d.]+/g);
    if (!(w <= 12) || Math.abs(w - parseFloat(cs.height)) > w / 4 || !(parseFloat(cs.borderTopLeftRadius) >= w / 2 - 0.5) || !bg || bg.length > 3 && +bg[3] <= 0.02) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    found.push({ el: e, p });
  }
  return found.map((d) => d.p);
};
globalThis.__rigLines = (rootSel, plates, boxes, { captions, samples }) => {
  const memo = (f) => { const had = new Map(); return (e) => { if (!had.has(e)) had.set(e, f(e)); return had.get(e); }; };
  const fieldReads = ${fieldReads.toString()};
  const CHAR = /[\\p{L}\\p{N}]/u, z = (e) => e.currentCSSZoom || 1, abs = (e) => /absolute|fixed/.test(getComputedStyle(e).position);
  const PLATED = plates.on.join(','), BARE = plates.off.join(',');
  const on = (e) => e.matches(PLATED) && !(BARE && e.matches(BARE));
  const tag = (e) => e.tagName.toLowerCase() + [...e.classList].map((c) => '.' + c).join('');
  const chain = (e, top, n = 3) => { const out = []; for (let x = e; x && x !== top && x !== document.documentElement && out.length < n; x = x.parentElement) out.unshift(tag(x)); return out.join(' > '); };
  const shown = (e) => { const r = e.getBoundingClientRect(); return r.width >= 1 && r.height >= 1 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); };
  const painted = (e) => { const c = getComputedStyle(e), bg = c.backgroundColor.match(/[\\d.]+/g); return !!bg && (bg.length < 4 || +bg[3] > 0.02); };
  // Past a scroll edge or in a folded part. ⚠ One another window covers is read all the same: it is laid out as ever, and a row
  // read without its covered name would be held to its smaller words.
  const cuts = memo((e) => { const a = e.parentElement; if (!a || a === document.body) return [];
    return getComputedStyle(a).overflowY === 'visible' ? cuts(a) : [a.getBoundingClientRect(), ...cuts(a)]; });
  const whole = (e, r) => { const y = (r.top + r.bottom) / 2; return !cuts(e).some((b) => y < b.top || y > b.bottom); };
  const over = memo((e) => (!e ? null : on(e) ? e : over(e.parentElement))), plateOf = (e, self) => over(self ? e : e.parentElement);
  // The flow a text or an inline box runs in: two of one flow share a baseline by the browser's own layout.
  const flow = (e) => { while (e.parentElement && /^(inline|contents)/.test(getComputedStyle(e).display) && !/flex|grid/.test(getComputedStyle(e.parentElement).display)) e = e.parentElement; return e; };

  // A font as drawn: the height of its line box, and how far its baseline and its capitals' top stand off that box's bottom.
  const probe = document.createElement('div'), fonts = new Map();
  probe.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;white-space:nowrap;text-box:none';
  probe.innerHTML = '<span>H</span><i style="display:inline-block;width:0;height:1cap;padding:0;margin:0"></i>';
  document.documentElement.appendChild(probe);
  const font = (e) => {
    const c = getComputedStyle(e), k = [c.fontFamily, c.fontWeight, c.fontStyle, c.fontSize, c.fontStretch, z(e)].join('|');
    if (!fonts.has(k)) {
      Object.assign(probe.style, { fontFamily: c.fontFamily, fontWeight: c.fontWeight, fontStyle: c.fontStyle, fontSize: c.fontSize, fontStretch: c.fontStretch, zoom: z(e) / z(document.documentElement) });
      const rg = document.createRange(); rg.selectNodeContents(probe.firstChild);
      const t = rg.getBoundingClientRect(), i = probe.lastChild.getBoundingClientRect();
      fonts.set(k, { h: t.height, down: t.bottom - i.bottom, cap: i.height });
    }
    return fonts.get(k);
  };

  // What no component holds is no interface: a caption of the page round it.
  const own = memo((e) => !!e && ([...e.classList].some((c) => c.startsWith('ui-')) || own(e.parentElement)));
  let bare = 0;
  const items = [], put = (o) => { if (captions && o.el.closest(captions)) return o; if (own(o.el)) items.push(o); else if (o.kind === 'text') bare++; return o; };
  const text = (e, what, r, bottom) => { const f = font(e), k = r.height / f.h, base = bottom - f.down * k; return put({ kind: 'text', what: '"' + what.trim().replace(/\\s+/g, ' ').slice(0, 24) + '"', el: e, plate: plateOf(e, true), x0: r.left, x1: r.right, mid: bottom - r.height / 2,
    base, cap: f.cap * k, c: base - f.cap * k / 2, size: parseFloat(getComputedStyle(e).fontSize), z: z(e) }); };
  const box = (kind, e, r, plate, more) => put({ kind, what: tag(e), el: e, plate, x0: r.left, x1: r.right, mid: (r.top + r.bottom) / 2, c: (r.top + r.bottom) / 2, w: r.width, h: r.height, z: z(e), ...more });
  const roots = rootSel ? [...document.querySelectorAll(rootSel)] : [document.body];
  let unread = 0;
  for (const root of roots) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent;
      if (!t.trim() || e.closest('svg, select, textarea, script, style')) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      const all = [...rg.getClientRects()].filter((q) => q.width > 0), mine = e.getBoundingClientRect(), r = all[0] && { left: all[0].left, right: Math.min(all[0].right, Math.max(mine.right, all[0].left + 1)), top: all[0].top, bottom: all[0].bottom, height: all[0].height };
      if (!r || !shown(e) || !whole(e, r)) continue;
      const it = text(e, t, r, r.bottom);
      it.multi = all.some((q) => q.bottom > r.bottom + 2);
      // Alone in its box, no letter or digit in it and not as tall as one: a sign written where an icon belongs. In a table or a sentence a dash says there is none.
      // The one character of a key to press is a text like any other.
      if (!CHAR.test(t) && !(t.trim().length === 1 && e.closest('.ui-key, .ky'))) { it.sign = !/^[\\s.,:;…·•()\\[\\]"'«»„“”/|+−×%#№$&]+$/.test(t) && !e.closest('td, th') && /flex|grid/.test(getComputedStyle(e.parentElement).display) && e.childNodes.length === 1 && t.trim().length < 3; it.mark = true; }
    }
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (e.closest('svg') !== null && (e.tagName !== 'svg' || e.parentElement.closest('svg'))) continue;
      if (e.matches('select, textarea')) { if (shown(e) && e.value) unread++; continue; }
      if (e.matches('input')) {
        if (/range|checkbox|radio|color|file|button/.test(e.type) || !shown(e)) continue;
        // What is typed stands in the middle of the input's content box, on a line of the input's line height, the space over
        // the font's own box rounded down to a whole pixel, as the browser lays any line.
        const c = getComputedStyle(e), r = e.getBoundingClientRect(), k = z(e), px = (v) => parseFloat(c[v]) * k, f = font(e), reads = fieldReads(on(e), !!(e.value || e.placeholder));
        if (reads.includes('plate') && r.height <= 40 * k && whole(e, r)) box('plate', e, r, plateOf(e, false));
        const top = r.top + px('borderTopWidth') + px('paddingTop'), bottom = r.bottom - px('borderBottomWidth') - px('paddingBottom'), D = devicePixelRatio;
        // An input of a set height, or whose line is no taller than its letters, takes the font's own line whatever line-height says.
        const own = c.lineHeight === 'normal' || e.computedStyleMap().get('height').toString() !== 'auto' || parseFloat(c.lineHeight) <= parseFloat(c.fontSize), L = own ? f.h : px('lineHeight'), t0 = (top + bottom - L) / 2 + Math.floor((L - f.h) / 2 * D + 1e-3) / D;
        const q = { left: r.left + px('paddingLeft'), right: r.right - px('paddingRight'), top: t0, bottom: t0 + f.h, height: f.h };
        if (reads.includes('text') && whole(e, q)) text(e, e.value || e.placeholder, q, q.bottom).typed = true;
        continue;
      }
      // Not typed yet, its words are a ::before no script can place.
      if (e.isContentEditable && !e.textContent.trim()) { if (e.matches('[data-ph]') && shown(e)) unread++; continue; }
      const isPlate = on(e), svg = e.tagName === 'svg';
      const leaf = !e.matches('td, th') && !e.childNodes.length || !e.textContent.trim() && [...e.children].every((k) => !k.children.length && k.tagName !== 'svg' && painted(k)) && e.children.length > 1;
      if (isPlate || svg || leaf && !(e.parentElement.children.length > 1 && [...e.parentElement.children].every((k) => !k.childNodes.length && painted(k)))) {
        const r = e.getBoundingClientRect(), k = z(e);
        if (r.height <= 40 * k && (isPlate || r.width <= 40 * k && r.width >= 2 && (svg || e.children.length || painted(e))) && shown(e) && whole(e, r)) {
          // A drawing moved inside its box on purpose (the Select arrow, whose tip draws the eye) stands where the box does.
          const cs = getComputedStyle(e), t = svg && cs.transform !== 'none' ? new DOMMatrix(cs.transform).f * k : 0;
          box(isPlate ? 'plate' : 'icon', e, r, plateOf(e, false), !isPlate && !svg && !e.children.length && r.width <= 12 * k && Math.abs(r.width - r.height) <= r.width / 4 && parseFloat(cs.borderTopLeftRadius) >= r.width / k / 2 ? { kind: 'dot', dw: r.width, dh: r.height } : t ? { c: (r.top + r.bottom) / 2 - t } : {});
        }
      }
    }
  }
  globalThis.__rigDots.forEach(({ el, p }, i) => { const b = boxes[i];
    if (b) box('dot', el, { left: b.x, right: b.x + b.w, top: b.y, bottom: b.y + b.h, width: b.w, height: b.h }, plateOf(el, true), { what: tag(el) + '::' + p, dw: b.w, dh: b.h }); });
  probe.remove();

  // Each item to the next on its right, in one plate or in none, when the eye reads both as one line: their middles within
  // 4, in a box at most 64 tall, or at most 40 apart in one that wraps.
  items.sort((a, b) => a.x0 - b.x0);
  const group = items.map((_, i) => i), top = (i) => { while (group[i] !== i) i = group[i]; return i; };
  const up = (a, b) => { let u = a.el; while (!u.contains(b.el)) u = u.parentElement; return u; };
  const free = (i, u) => { for (let e = i.el; e && e !== u; e = e.parentElement) if (abs(e)) return true; return false; };
  // A box beside a name over a second line centres on both, not on the first.
  const twoLines = (i, u) => { let c = i.el; while (c.parentElement !== u && c !== u) c = c.parentElement; return c !== u && c !== i.el && items.some((x) => x.kind === 'text' && c.contains(x.el) && Math.abs(x.mid - i.mid) > 4 * i.z); };
  const inline = (i) => i.kind === 'text' || /^inline/.test(getComputedStyle(i.el).display);
  const cell = (e) => (samples ? e.closest(samples) : null);
  let inflow = 0;
  const tall = memo((u) => u.getBoundingClientRect().height), held = new Map(), band = new Map(), step = (y) => Math.floor(y / 16);
  items.forEach((it, i) => { held.set(it.plate, (held.get(it.plate) || []).concat(it)); const k = step(it.mid); if (!band.has(k)) band.set(k, []); band.get(k).push(i); });
  items.forEach((a, i) => {
    let near = -1, by = null;
    for (const j of [-1, 0, 1].flatMap((d) => band.get(step(a.mid) + d) || [])) {
      const b = items[j];
      if (j <= i || b.plate !== a.plate || b.x0 < a.x1 - 1 || Math.abs(a.mid - b.mid) > 4 * a.z || near >= 0 && b.x0 >= items[near].x0) continue;
      if (a.kind === 'text' && b.kind === 'text' && (Math.max(a.size, b.size) > ${RATIO} * Math.min(a.size, b.size) + 1e-6 || (a.multi || b.multi) && flow(a.el) !== flow(b.el))) continue;
      const u = up(a, b), H = tall(u);
      if (!own(u) || samples && (cell(a.el) !== cell(b.el))) continue;
      if (H > 64 * a.z && (b.x0 - a.x1 > 40 * a.z || getComputedStyle(u).flexWrap !== 'wrap') || free(a, u) || free(b, u)) continue;
      if (a.kind !== b.kind && twoLines(a.kind === 'text' ? a : b, u)) continue;
      near = j; by = u;
    }
    if (near < 0) return;
    const b = items[near];
    // A key or an icon in a sentence stands on the middle of the small letters, by its own rule.
    if (a.kind !== b.kind && a.kind !== 'dot' && b.kind !== 'dot' && inline(a) && inline(b) && flow(a.el) === flow(b.el)) { inflow++; return; }
    group[top(i)] = top(near); a.up = by;
  });
  const lines = new Map();
  items.forEach((it, i) => { const k = top(i); if (!lines.has(k)) lines.set(k, []); lines.get(k).push(it); });
  // A dot stands before its own word, and by that word's capitals.
  const wordOf = (it) => (it.kind === 'dot' ? items.find((x) => x.kind === 'text' && it.el.contains(x.el)) : null);
  const say = (it) => ({ word: (wordOf(it) || {}).what, wordC: wordOf(it) ? wordOf(it).c / it.z : undefined, kind: it.kind, what: it.what, x0: it.x0, x1: it.x1, c: it.c / it.z, base: it.base === undefined ? undefined : it.base / it.z, size: it.size, z: it.z, sign: it.sign, mark: it.mark, dw: it.dw, dh: it.dh });
  const out = [];
  for (const list of lines.values()) {
    // Inside a plate read as an item: its line is read with it (o.inner).
    if (list[0].plate && items.some((x) => x.el === list[0].plate)) continue;
    const u = (list.find((i) => i.up) || {}).up, row = { where: chain(u || list[0].el, null), y: Math.min(...list.map((i) => i.mid)), items: list.map(say) };
    row.items.forEach((o, i) => {
      const it = list[i];
      o.from = chain(it.el, u);
      if (it.kind !== 'plate') return;
      // What the plate itself holds on one line, and the plate it is joined to on its left.
      const inner = held.get(it.el) || [];
      o.inner = inner.map(say);
      const left = list.findIndex((x) => x.kind === 'plate' && x !== it && x.el.parentElement === it.el.parentElement && Math.abs(x.x1 - it.x0) < 0.6 && Math.abs(x.mid - it.mid) < 1);
      if (left >= 0) o.joined = left;
    });
    if (list.length > 1 || list[0].kind === 'plate' || list[0].kind === 'dot' || list[0].sign) out.push(row);
  }
  return { lines: out, unread, inflow, bare };
};
0`;

// ─── The verdict ─────────────────────────────────────────────────────────────
const px = (n) => (n > 0 ? '+' : '') + n.toFixed(2) + 'px';
// The text others are read against: the largest, the first of its size.
const mainOf = (texts) => texts.reduce((m, t) => (!m || t.size > m.size ? t : m), null);

// What is wrong on one visual line, each fault as { rule, say }:
//   base    texts with no plate on one line stand on one baseline, whatever their sizes; so do the texts inside one plate
//   pill    so do the texts of the plates joined into one pill
//   centre  a plate that stands alone, an icon and a dot centre on the capitals of the line's main text, and a plate on its own
//   round   a dot is as wide as it is tall, and a whole number of device pixels: the browser lands each edge on a pixel by
//           itself, so one of 7.2 is drawn 7 by 8 wherever its edges round apart
//   sign    no sign alone where an icon belongs
function judgeLine(row, dpr = 1) {
  const out = [], put = (rule, say) => out.push({ rule, say });
  const baselines = (rule, texts, main) => { for (const t of texts) if (t !== main && !t.mark && Math.abs(t.base - main.base) > BASE_LIMIT) put(rule, t.what + ' ' + t.size + 'px stands ' + px(t.base - main.base) + ' off the baseline of ' + main.what + ' ' + main.size + 'px'); };
  // `middle`: the segment of a pill these stand in, whose word may have left its middle for the pill's baseline; an icon there is
  // right on either.
  const line = (items, plate, middle) => {
    const texts = items.filter((i) => i.kind === 'text'), main = mainOf(texts.filter((t) => !t.mark));
    if (main) {
      baselines('base', texts, main);
      // The line's main text may be the one in a plate: a name being typed beside its meta. The rest then stand by that plate, and
      // the smaller text on its middle or on its text's baseline.
      const lead = plate ? null : items.find((b) => b.inner && b.inner.some((x) => x.kind === 'text' && !x.mark && x.size > main.size)), told = lead && mainOf(lead.inner.filter((x) => x.kind === 'text' && !x.mark));
      if (lead && Math.abs(main.c - lead.c) > BOX_LIMIT && Math.abs(main.base - told.base) > BASE_LIMIT) put('centre', 'the capitals of ' + main.what + ' stand ' + px(main.c - lead.c) + ' off ' + lead.what);
      for (const b of items) {
        if (b.kind === 'text') continue;
        const by = b.word ? { what: b.word, c: b.wordC } : lead || main;
        if (Math.abs(b.c - by.c) > BOX_LIMIT && !(middle !== undefined && Math.abs(b.c - middle) <= BOX_LIMIT)) put('centre', b.what + ' stands ' + px(b.c - by.c) + (by === lead ? ' off ' : ' off the capitals of ') + by.what);
      }
    } else if (!plate) {
      const boxes = items.filter((i) => i.kind !== 'text'), first = boxes.find((b) => b.kind === 'plate') || boxes[0];
      for (const b of boxes) if (b !== first && Math.abs(b.c - first.c) > BOX_LIMIT) put('centre', b.what + ' stands ' + px(b.c - first.c) + ' off ' + first.what);
    }
    for (const d of items) {
      if (d.sign && main) put('sign', d.what + ' is written where an icon belongs');
      if (d.dw === undefined) continue;
      const w = d.dw * dpr, h = d.dh * dpr, off = (v) => Math.abs(v - Math.round(v)) > 0.02;
      if (Math.abs(w - h) > 0.02) put('round', d.what + ' is ' + w.toFixed(2) + ' wide and ' + h.toFixed(2) + ' tall');
      else if (off(w)) put('round', d.what + ' is ' + w.toFixed(2) + ' device pixels, not a whole number, so it is drawn an oval where its edges round apart');
    }
    return main;
  };
  line(row.items, false);
  // Each pill's own segments, from its first on.
  const pills = new Map(), headOf = (i) => (row.items[i].joined === undefined ? i : headOf(row.items[i].joined));
  row.items.forEach((it, i) => { if (it.joined !== undefined || row.items.some((x) => x.joined === i)) pills.set(headOf(i), (pills.get(headOf(i)) || []).concat(it)); });
  const pill = [...pills.values()].flat();
  for (const it of row.items) {
    if (it.kind !== 'plate' || !it.inner || !it.inner.length) continue;
    // A plate of several lines is a surface, and its lines are read as lines of their own.
    const mids = it.inner.map((x) => x.c), one = Math.max(...mids) - Math.min(...mids) < 6;
    if (!one) continue;
    const main = line(it.inner, true, pill.includes(it) ? it.c : undefined);
    // A pill's texts stand on one baseline, so a smaller one may leave its own segment's middle.
    if (!pill.includes(it)) for (const x of main ? [main] : it.inner) if (Math.abs(x.c - it.c) > BOX_LIMIT) put('centre', (x.kind === 'text' ? 'the capitals of ' : '') + x.what + ' stand ' + px(x.c - it.c) + ' off the middle of ' + it.what);
  }
  for (const one of pills.values()) {
    const words = one.map((it) => mainOf((it.inner || []).filter((x) => x.kind === 'text' && !x.mark))).filter(Boolean);
    if (words.length > 1) baselines('pill', words, mainOf(words));
  }
  return out;
}

// One kind of row: the same markup, classes and text sizes, wherever it stands and whatever it says.
const kindOf = (row) => row.where + ' | ' + row.items.map((i) => i.kind + ' ' + (i.kind === 'text' ? i.size + ' ' : '') + i.from + (i.inner ? '(' + i.inner.map((x) => x.kind + ' ' + (x.size || '') + (x.kind === 'text' ? '' : x.what)).join(',') + ')' : '')).join(' ; ');

// Every line of the page under `rootSel` (the whole page when omitted), judged. `captions` names the page's own words and marks
// round the interface it shows, `samples` the boxes that each hold one drawing, whose neighbours are no row. Resolves with
// { lines, rows } and what was left unread: a list's or a long text's value (`unread`), a key or an icon in a sentence
// (`inflow`), words no component holds (`bare`).
async function lineSweep(session, rootSel, { captions, samples } = {}) {
  await session.evaluate(PAGE);
  const args = (...a) => '(' + a.map((v) => JSON.stringify(v)).join(', ') + ')';
  const boxes = await dotBoxes(session, await session.evaluate('__rigDotHosts' + args(rootSel || null)));
  const got = await session.evaluate('__rigLines' + args(rootSel || null, readPlates(), boxes, { captions, samples }));
  const dpr = await session.evaluate('devicePixelRatio');
  return { unread: got.unread, inflow: got.inflow, bare: got.bare, lines: got.lines.length, rows: got.lines.map((row) => ({ kind: kindOf(row), where: row.where, y: row.y, faults: judgeLine(row, dpr), row })) };
}

// The family a page's words are really drawn in, for a check to hold to the app's (host.desktopFont).
async function fontDrawn(session) {
  await session.send('DOM.enable'); await session.send('CSS.enable');
  try {
    const { root } = await session.send('DOM.getDocument', {});
    const { nodeIds } = await session.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.ui-btn > span, .ui-row .nm, .ui-wtitle, .ui-stitle, h1, h2, p' });
    for (const nodeId of nodeIds.slice(0, 40)) {
      const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
      if (fonts.length) return fonts.sort((a, b) => b.glyphCount - a.glyphCount)[0].familyName;
    }
    return null;
  } finally { await session.send('CSS.disable'); await session.send('DOM.disable'); }
}

// The box of each pseudo-element the page named, as laid out: no script can ask for one, a snapshot of the layout holds it.
async function dotBoxes(session, dots) {
  if (!dots.length) return [];
  await session.evaluate('__rigDots.forEach((d, i) => d.el.setAttribute("data-rig-dot-" + d.p, i)), 0');
  try {
    const { documents, strings } = await session.send('DOMSnapshot.captureSnapshot', { computedStyles: [] }), out = dots.map(() => null);
    for (const { nodes, layout, scrollOffsetX = 0, scrollOffsetY = 0 } of documents) layout.nodeIndex.forEach((n, i) => {
      const m = /^::(before|after)$/.exec(strings[nodes.nodeName[n]]), at = m && nodes.attributes[nodes.parentIndex[n]], [x, y, w, h] = layout.bounds[i];
      for (let k = 0; at && w && k < at.length; k += 2) if (strings[at[k]] === 'data-rig-dot-' + m[1]) out[strings[at[k + 1]]] = { x: x - scrollOffsetX, y: y - scrollOffsetY, w, h };
    });
    return out;
  } finally { await session.evaluate('__rigDots.forEach((d) => d.el.removeAttribute("data-rig-dot-" + d.p)), 0'); }
}

// A faulty row in words: where it stands, and each fault once.
const told = ({ where, faults }) => where + ': ' + [...new Set(faults.map((f) => f.say))].join('; ');

// Four rows put on the page with one fault each and a right one, read and taken off: { word, pill, plate, dot, right }, each the
// rules its row broke.
async function planted(session) {
  const word = (px, down) => '<span style="font:500 ' + px + 'px/16px var(--t-face);text-box:trim-both cap alphabetic' + (down ? ';position:relative;top:' + down + 'px' : '') + '">Word</span>';
  const thing = (inner, down) => '<span class="ui-thing" style="height:20px' + (down ? ';position:relative;top:' + down + 'px' : '') + '">' + inner + '</span>', pill = (down) => '<span class="ui-pill">' + thing(word(11, down)) + thing(word(11)) + '</span>';
  const dot = (px) => '<i style="width:calc(' + px + 'px / var(--pl-z));height:calc(' + px + 'px / var(--pl-z));border-radius:50%;background:#fff;display:block"></i>';
  const rows = { word: word(12) + word(12, 1), pill: word(12) + pill(1), plate: word(12) + thing(word(11), 1), dot: word(12) + dot(6.4), right: word(12) + pill(0) + thing(word(11)) + dot(6) };
  await session.evaluate('(() => { const d = document.createElement("div"); d.id = "planted"; d.style.cssText = "position:fixed;left:200px;top:60px;width:400px;z-index:99999;background:#222"; d.innerHTML = ' +
    JSON.stringify(Object.entries(rows).map(([id, html]) => '<div id="pl-' + id + '" class="ui-row" style="display:flex;align-items:center;gap:8px;height:32px">' + html + '</div>').join('')) +
    '; document.body.appendChild(d); d.style.setProperty("--pl-z", d.currentCSSZoom * devicePixelRatio); })()');
  try {
    const out = {};
    for (const id of Object.keys(rows)) out[id] = [...new Set((await lineSweep(session, '#pl-' + id)).rows.flatMap((r) => r.faults.map((f) => f.rule)))].join();
    return out;
  } finally { await session.evaluate('document.getElementById("planted").remove(), 0'); }
}

// The lines of every surface a walk opens, kept by kind: each kind's faults once, with the surfaces it stands on.
function lineLog() {
  const log = { ms: 0, surfaces: 0, lines: 0, unread: 0, inflow: 0, bare: 0, kinds: {} };
  const read = async (session, surface) => {
    const t0 = Date.now(), got = await lineSweep(session);
    log.surfaces++; log.lines += got.lines; log.unread += got.unread; log.inflow += got.inflow; log.bare += got.bare;
    for (const r of got.rows) {
      const e = log.kinds[r.kind] = log.kinds[r.kind] || { where: r.where, surfaces: [], faults: [] };
      if (!e.surfaces.includes(surface)) e.surfaces.push(surface);
      if (!e.faults.length) e.faults = r.faults;
    }
    log.ms += Date.now() - t0;
  };
  // Each fault once, whatever the words and however many kinds of row it stands in: { say, kinds, surfaces }.
  const faults = () => {
    const by = new Map();
    for (const k of Object.values(log.kinds)) for (const say of new Set(k.faults.map((f) => f.say))) {
      const sign = (/ belongs$/.test(say) ? k.where : '') + say.replace(/"[^"]*"/g, '""').replace(/\.(?:active|on|open|sel|picked|hot|lit|peek|play)\b/g, ''), e = by.get(sign) || { say: k.where + ': ' + say, kinds: 0, surfaces: new Set() };
      e.kinds++; k.surfaces.forEach((x) => e.surfaces.add(x)); by.set(sign, e);
    }
    return [...by.values()].sort((a, b) => b.surfaces.size - a.surfaces.size).map((e) => e.say + ' (' + e.kinds + ' kinds of row, ' + e.surfaces.size + ' surfaces, ' + [...e.surfaces][0] + ')');
  };
  return { log, read, faults };
}

module.exports = { judgeLine, fieldReads, kindOf, lineSweep, fontDrawn, planted, lineLog, told };
