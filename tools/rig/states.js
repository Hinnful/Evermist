'use strict';

// states.js — the pointer's states, forced on every component of a page (CSS.forcePseudoState) and measured against
// design-method.md, "States" and "Contrast": rest, hover on the outermost components (the pointer on a row, not its
// plate), hover on all of them (the pointer on the plate) and pressed. In each one:
// - text holds 4.5:1 on what it is drawn on (3:1 at 24px, or 18.66px bold), an icon 3:1; disabled is exempt;
// - a plate inside a component never merges with what it lies on (MERGE);
// - a component with a state (.on, .open, .sel, .play, aria-pressed/selected/checked) stays apart from the same
//   component without it under the pointer: what told it apart at rest (its fill, its text colour, what is inside it),
//   one part at least, still does;
// - a menu's keyboard row (.hot) at rest looks as its plain sibling under the pointer, and a row's .peek part shows
//   only under the pointer on its row or while it holds a state;
// - no component moves or changes size in the layout (the press's own scale is a transform, and passes).
// A colour is composed down the element's ancestors, each opacity group in turn, over the page's ground; a box with
// a picture or a gradient behind the text is left unmeasured. Used by board-check.js; never touches the app.

const MERGE = 1.06;
// .lit is the hover look held while a row's menu is open, so it is no state of its own under the pointer; neither is
// .open on a button, a tool, a thing or a flush row, which holds that same hover look (design-evermist.md, "Components in code").
const STATE_WORDS = ['on', 'open', 'sel', 'play', 'active', 'checked', 'ticked', 'picked'];
const HELD_OPEN = '.ui-btn, .ui-tool, .ui-thing, .ui-row.flush';

const PAGE = (merge, words, heldOpen) => `(() => {
  const MERGE = ${merge}, WORDS = new Set(${JSON.stringify(words)}), HELD = ${JSON.stringify(heldOpen)};
  const isWord = (e, k) => WORDS.has(k) && !(k === 'open' && e.matches(HELD));
  const parse = (c) => { const m = (c || '').match(/[\\d.]+/g); if (!m || /^color\\(/.test(c)) return null;
    return [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1]; };
  const over = (s, d) => s.map((v, k) => v + d[k] * (1 - s[3]));
  const pre = (c, a = 1) => [c[0] * c[3] * a, c[1] * c[3] * a, c[2] * c[3] * a, c[3] * a];
  const lum = (p) => { const ch = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * ch(p[0]) + 0.7152 * ch(p[1]) + 0.0722 * ch(p[2]); };
  const ratio = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };
  // Two fills read apart by lightness, or by hue: a blue tint and a grey of one lightness are still two looks.
  const differ = (a, b) => ratio(a, b) >= MERGE || Math.max(...a.map((v, k) => Math.abs(v - b[k]))) >= 12;
  const ground = () => parse(getComputedStyle(document.documentElement).backgroundColor);
  // The colour at one point of el's box, its ancestors' fills and opacity groups composed exactly; ink on top if given.
  const pixel = (el, ink) => {
    const path = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) path.unshift(n);
    const group = (i) => {
      const cs = getComputedStyle(path[i]);
      // A gradient of one colour is a flat layer over the fill (the tint of a picked button over a picture); any other
      // image is a picture, and left unmeasured.
      const flat = cs.backgroundImage.match(/^linear-gradient\\((rgba?\\([^)]*\\)), (rgba?\\([^)]*\\))\\)(?:, none)*$/);
      if (cs.backgroundImage !== 'none' && !(flat && flat[1] === flat[2])) throw new Error('picture');
      let inner = pre(parse(cs.backgroundColor) || [0, 0, 0, 0]);
      if (flat) inner = over(pre(parse(flat[1])), inner);
      if (i + 1 < path.length) inner = over(group(i + 1), inner);
      else if (ink) inner = over(pre(ink), inner);
      return inner.map((v) => v * +cs.opacity);
    };
    const page = ground(), base = page && page[3] === 1 ? page : [255, 255, 255, 1];
    const p = over(group(0), base);
    return [p[0], p[1], p[2]];
  };
  // Disabled and spent stay dim on purpose (registry.md, "Contrast"), and an as-is option is today's look.
  // A faint control over a picture at rest only shows it is there, and a peek one is hidden until the pointer comes.
  const off = (e) => e.closest(':disabled, [aria-disabled=true], .disabled, .off, .done, .gone, [data-as-is], .ui-btn.over.faint:not(.on, .active, .hot), .ui-pic .ui-btn.over.peek');
  const name = (e) => e.tagName.toLowerCase() + [...e.classList].slice(0, 3).map((c) => '.' + c).join('');
  const words = (e) => ' "' + (e.textContent || e.getAttribute('title') || '').trim().replace(/\\s+/g, ' ').slice(0, 24) + '"';
  // Where on the page: the caption over the row it sits in, as the catalog and a board write one.
  const at = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) {
    const h = n.previousElementSibling; if (h && /^H[1-4]$/.test(h.tagName)) return ' under "' + h.textContent.trim().slice(0, 40) + '"'; } return ''; };
  const rgb = (p) => 'rgb(' + p.map(Math.round).join(',') + ')';
  const comps = [...document.querySelectorAll('[data-ss]')];
  const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const shows = new Map(), hot = new Map();
  return (state) => {
    const faults = [], seen = new Set();
    let measured = 0, unmeasured = 0;
    const check = (e, c, inkColour, min, what) => {
      try {
        const bg = pixel(e), fg = pixel(e, inkColour), r = ratio(fg, bg);
        measured++;
        if (r < min - 0.005) faults.push(state + ': ' + what + ' ' + r.toFixed(2) + ':1, under ' + min + ', ' + name(e) + words(e) + (e === c ? '' : ' in ' + name(c)) + ' (' + rgb(fg) + ' on ' + rgb(bg) + ')' + at(e));
      } catch (_) { unmeasured++; }
    };
    for (const c of comps) {
      if (off(c)) continue;
      for (const e of [c, ...c.querySelectorAll('*')]) {
        if (seen.has(e) || off(e) || !e.getClientRects().length) continue;
        seen.add(e);
        const cs = getComputedStyle(e);
        if (cs.visibility === 'hidden') continue;
        if (e.tagName === 'svg') {
          const paint = parse(cs.stroke !== 'none' ? cs.stroke : cs.fill);
          if (paint && paint[3] > 0) check(e, c, paint, 3, 'icon');
        } else if (own(e) && !e.closest('svg')) {
          const px = parseFloat(cs.fontSize) / (e.currentCSSZoom || 1), bold = parseInt(cs.fontWeight, 10) >= 700;
          check(e, c, parse(cs.color), px >= 24 || (px >= 18.66 && bold) ? 3 : 4.5, 'text');
        }
        // A plate: a filled, rounded box inside a component, standing on its parent.
        const ring = cs.boxShadow !== 'none' || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && (parse(cs.borderTopColor) || [0, 0, 0, 0])[3] > 0);
        if (e !== c && e.parentElement && !ring && parseFloat(cs.borderTopLeftRadius) > 0 && (parse(cs.backgroundColor) || [0, 0, 0, 0])[3] > 0) {
          try {
            const mine = pixel(e), under = pixel(e.parentElement), r = ratio(mine, under);
            if (!differ(mine, under)) faults.push(state + ': plate merges with what it lies on, ' + r.toFixed(2) + ':1, ' + name(e) + words(e) + ' in ' + name(c) + at(e));
          } catch (_) { unmeasured++; }
        }
      }
    }
    // A state the component shows at rest stays apart from the same component without it, under the pointer too.
    const key = (e) => e.parentElement.tagName + '>' + e.tagName + [...e.classList].filter((k) => !isWord(e, k)).sort().join('.');
    const stated = (e) => [...e.classList].some((k) => isWord(e, k)) || /true/.test([e.getAttribute('aria-pressed'), e.getAttribute('aria-selected'), e.getAttribute('aria-checked')].join());
    const fill = (e) => pixel(e.tagName === 'TR' && e.cells.length ? e.cells[0] : e);
    // Its fill and text colour, and each inner box's kind, colour and fill: a tick or a plate inside carries a state too.
    const paint = (e) => { const cs = getComputedStyle(e); return [parse(cs.color), parse(cs.backgroundColor) || [0, 0, 0, 0]]; };
    const look = (e) => [fill(e), parse(getComputedStyle(e).color),
      [...e.querySelectorAll('*')].filter((n) => n.getClientRects().length).map((n) => [n.tagName, ...paint(n)])];
    const near = (a, b) => Math.max(...a.map((v, k) => Math.abs(v - b[k]) * (k === 3 ? 255 : 1))) < 12;
    // Which of the three tell it apart: its fill, its text colour, its inner boxes. One that did at rest must under the pointer.
    const apart = (a, b) => [differ(a[0], b[0]), !near(a[1], b[1]), a[2].length !== b[2].length ||
      a[2].some((n, k) => n[0] !== b[2][k][0] || !near(n[1], b[2][k][1]) || !near(n[2], b[2][k][2]))];
    const PART = ['its fill', 'its text colour', 'what is inside it'];
    const plain = new Map();
    for (const c of comps) if (!stated(c) && !off(c) && !plain.has(key(c))) { try { plain.set(key(c), look(c)); } catch (_) { /* a picture */ } }
    comps.forEach((c, i) => {
      if (!stated(c) || off(c) || !plain.has(key(c))) return;
      try {
        const mine = look(c), other = plain.get(key(c)), now = apart(mine, other);
        const was = shows.get(i) || [];
        if (state === 'rest') shows.set(i, now);
        else if (was.some(Boolean) && !now.some(Boolean)) faults.push(state + ': ' + name(c) + words(c) + ' loses its state: nothing tells it apart, as ' +
          PART.filter((p, k) => was[k]).join(' and ') + ' did at rest, ' + rgb(mine[0]) + ' with ' + rgb(mine[1]) + ' text' + at(c));
      } catch (_) { unmeasured++; }
    });
    // The keyboard's row in a menu is the row under the pointer: at rest it looks as a plain sibling row hovered.
    comps.forEach((c, i) => {
      if (!c.matches('.ui-menu-row.hot') || off(c)) return;
      try {
        if (state === 'rest') { hot.set(i, look(c)); return; }
        if (state !== 'hover on the row' || !hot.has(i)) return;
        const sib = [...c.parentElement.children].find((s) => s !== c && s.matches('.ui-menu-row:not(.hot, .on, .danger, .off, :disabled)') &&
          s.classList.contains('two') === c.classList.contains('two') && s.hasAttribute('data-ss'));
        if (!sib) return;
        // While the keys are on a row the pointer lights no other, so its sibling is read with the keys away.
        c.classList.remove('hot');
        let b;
        try { b = look(sib); } finally { c.classList.add('hot'); }
        const a = hot.get(i), same = a[2].length === b[2].length && a[2].every((n, k) => n[0] === b[2][k][0]);
        const parts = [differ(a[0], b[0]), !near(a[1], b[1]), same && a[2].some((n, k) => !near(n[1], b[2][k][1]) || !near(n[2], b[2][k][2]))];
        if (parts.some(Boolean)) faults.push('rest: keyboard row ' + name(c) + words(c) + ' is not as its row under the pointer: ' +
          PART.filter((p, k) => parts[k]).join(' and ') + ' differ from' + words(sib) + at(c));
      } catch (_) { unmeasured++; }
    });
    // A .peek part inside a component shows only under the pointer on its row or while it holds a state.
    if (state === 'rest' || state === 'hover on the row') {
      for (const p of document.querySelectorAll('[data-ss] .peek')) {
        const host = p.parentElement.closest('[data-ss]');
        if (!host || off(host)) continue;
        const cs = getComputedStyle(p), visible = cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && p.getClientRects().length > 0;
        // A page that freezes hover (the catalog's .st-hover) shows the part as under the pointer.
        const held = p.matches('.open, .lit, :focus-visible') || !!p.closest('.st-hover');
        if (state === 'rest' && visible && !held) faults.push('rest: ' + name(p) + words(p) + ' shows with the pointer off its row, in ' + name(host) + at(p));
        if (state === 'hover on the row' && !visible) faults.push('hover on the row: ' + name(p) + words(p) + ' stays hidden under the pointer on its row, in ' + name(host) + at(p));
      }
    }
    return { faults, measured, unmeasured, rects: comps.map((c) => [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight]) };
  };
})()`;

// Which components stand elsewhere, or are of another size, than in `rest`.
const moves = (rects, rest) => rects.map((b, i) => (b.some((v, k) => Math.abs(v - rest[i][k]) > 0.5) ? i : -1)).filter((i) => i >= 0);
const RECTS = '[...document.querySelectorAll("[data-ss]")].map((c) => [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight])';

async function stateSweep(session) {
  const ev = (js) => session.evaluate(js);
  await ev(`(() => {
    const st = document.createElement('style');
    st.id = 'rig-states-still';
    st.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
    document.head.appendChild(st);
    const act = 'button, a[href], [role=button], [role=option], [role=tab], [role=menuitem], [role=switch], .ui-row, .ui-menu-row, .ui-cell';
    let i = 0;
    for (const e of document.querySelectorAll('[class*="ui-"]')) {
      if (![...e.classList].some((c) => c.startsWith('ui-')) || !e.getClientRects().length) continue;
      if (e.matches(act) || getComputedStyle(e).cursor === 'pointer') e.setAttribute('data-ss', i++);
    }
    for (const e of document.querySelectorAll('tr')) if (e.querySelector('.ui-cell')) e.setAttribute('data-ss', i++);
    window.__rigStates = ${PAGE(MERGE, STATE_WORDS, HELD_OPEN)};
    return i;
  })()`);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { root } = await session.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await session.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-ss]' });
  const outer = new Set((await session.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-ss]:not([data-ss] [data-ss])' })).nodeIds);
  // ⚠ SENT TOGETHER, never one after another: between two sent apart the page draws itself, and over the whole catalog one state
  // took from half a minute to two and a half, past the launcher's limit.
  const force = (pick) => Promise.all(nodeIds.map((nodeId) => session.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: pick(nodeId) })));
  const settle = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
  const STATES = [
    ['rest', () => []],
    ['hover on the row', (id) => (outer.has(id) ? ['hover'] : [])],
    ['hover', () => ['hover']],
    ['pressed', () => ['hover', 'active']],
  ];
  const faults = [];
  let measured = 0, unmeasured = 0, rest = null;
  for (const [state, pick] of STATES) {
    await force(pick);
    await settle();
    let r = await ev('window.__rigStates(' + JSON.stringify(state) + ')');
    // ⚠ THE PAGE MAY LAY ITSELF OUT AGAIN BETWEEN TWO STATES (a long one does, now and then), and everything under the change
    // then reads as moved by the pointer. So what moved is held to the page at rest as it stands now, not as it stood first.
    if (rest && moves(r.rects, rest).length) {
      await force(() => []);
      await settle();
      rest = await ev(RECTS);
      await force(pick);
      await settle();
      r = await ev('window.__rigStates(' + JSON.stringify(state) + ')');
    }
    faults.push(...r.faults);
    measured += r.measured;
    unmeasured += r.unmeasured;
    if (!rest) rest = r.rects;
    else {
      const moved = moves(r.rects, rest);
      if (moved.length) {
        const names = await ev('(' + JSON.stringify(moved) + ').map((i) => { const e = document.querySelector(\'[data-ss="\' + i + \'"]\'); ' +
          'return e.tagName.toLowerCase() + [...e.classList].slice(0, 3).map((c) => "." + c).join("") + " \\"" + e.textContent.trim().slice(0, 24) + "\\""; })');
        names.forEach((n, k) => faults.push(state + ': ' + n + ' moves or changes size (' + r.rects[moved[k]].map((v, j) => (v - rest[moved[k]][j]).toFixed(1)).join(' ') + ')'));
      }
    }
  }
  await force(() => []);
  await ev('(() => { document.getElementById("rig-states-still").remove(); for (const e of document.querySelectorAll("[data-ss]")) e.removeAttribute("data-ss"); delete window.__rigStates; return 1; })()');
  return { faults: [...new Set(faults)], components: nodeIds.length, measured, unmeasured };
}

module.exports = { stateSweep };
