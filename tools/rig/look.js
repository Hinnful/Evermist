'use strict';

// look.js — the passive observer on every DM window a run opens. Each time the page comes to rest (no change for a
// moment and no motion running), it reads what is on screen for five gross faults and keeps one line per fault:
// - text cut: vertically, or sideways with no ellipsis, by a box that hides what overflows (a field by its value);
// - a floating surface within 8px of the window's edge or past it (a square edge flush with the window is docked);
// - a visible control that something else covers at its middle (a veil over the whole window is a dialog's);
// - a <button> or <input> with no component class (design-system.md, "Atoms"; the Outside conventions pass);
// - a sub-header outside the Labelled molecule, or not 6 (at its zoom) from the thing under it (design-system.md,
//   "Molecules"); a sub-header with its value on the right (.dk-subrow) is measured by that row.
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

const OBSERVER = (outside) => `(() => {
  if (window.__rigLook) return 0;
  const OUTSIDE = new Set(${JSON.stringify(outside)});
  const MARGIN = ${MARGIN}, SUB_GAP = ${SUB_GAP};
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
  const scan = () => {
    for (const e of document.body.querySelectorAll('*')) {
      clipped(e);
      edges(e);
      if (e.matches('button, input:not([type=hidden]), select, textarea, a[href], [role=button], [role=switch]')) covered(e);
      if (e.matches('button, input')) bare(e);
      if (e.classList.contains('ui-sub')) labelled(e);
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
  const js = OBSERVER(outsideClasses());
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
