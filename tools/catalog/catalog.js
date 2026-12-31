'use strict';
// catalog.js — the design system's catalog: an index by task on the side, one view at a time in the main area, chosen
// by the address's hash (#s- a section, #i- an item's page, #v- a value's row, #edits the list of edits). Every part is
// drawn by the app's components on the app's own stylesheets; the counts come from the source files, read at open
// (usage.js). With ?all the page draws every view stacked, every table of combinations open: board-check reads that. With
// ?all&only=Player,Menu it draws those components alone, each its tile and its page, those named in &samples too by their
// samples alone and in &tables with the table of combinations: what a change can have moved.

(function catFreezeStates() {
  // Hover, pressed and focus frozen: each rule copied under a class, so the frozen look is the app's own rule.
  const add = [];
  for (const sh of document.styleSheets) {
    let rules;
    try { rules = sh.cssRules; } catch { continue; }
    const walk = (list) => { for (const r of list) {
      if (r.cssRules && !r.selectorText) { walk(r.cssRules); continue; }
      const s = r.selectorText;
      if (!s || !/:hover|:active|:focus-visible|:focus-within|:focus\b/.test(s)) continue;
      // The press's shrink is motion, replayed in Motion; a frozen cell keeps the pressed colours only.
      const body = /:active/.test(s) ? r.style.cssText.replace(/(^|;\s*)scale:[^;]*;?/g, '$1') : r.style.cssText;
      // Of a list that several components stand in, the ones of a state alone: the rest already wear the rule.
      const state = s.split(/,(?![^()]*(?:\([^()]*(?:\([^()]*\)[^()]*)*\)[^()]*)*\))/).filter((x) => /:hover|:active|:focus/.test(x)).join(',');
      add.push(state.replace(/:hover/g, '.st-hover').replace(/:active/g, '.st-press').replace(/:focus-visible|:focus-within|:focus\b/g, '.st-focus') + '{' + body + '}');
    } };
    walk(rules);
  }
  const st = document.createElement('style');
  st.textContent = add.join('\n');
  document.head.appendChild(st);
})();

// The app's pages and every script and stylesheet they list, read over the page's own scheme (http in the browser
// pane, file in the catalog window and under board-check); synchronous, so the page is whole when its load ends.
function catSources() {
  const read = (p) => { const x = new XMLHttpRequest(); x.open('GET', '../' + p, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : null; };
  const files = [], seen = new Set();
  for (const page of ['index.html', 'stage.html', 'splash.html']) {
    const html = read(page);
    if (html === null) continue;
    files.push([page, html]);
    for (const m of html.matchAll(/(?:src|href)="(src\/[^"]+\.(?:js|css))"/g)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      const t = read(m[1]);
      if (t !== null) files.push([m[1], t]);
    }
  }
  return files;
}

// A selector list split at its top-level commas.
const _catSplit = (s) => { const out = []; let d = 0, at = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; d += c === '(' ? 1 : c === ')' ? -1 : 0; if (c === ',' && !d) { out.push(s.slice(at, i).trim()); at = i + 1; } } out.push(s.slice(at).trim()); return out; };

const _catVars = (s) => [...s.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);

const CAT = { places: {} };
const CAT_CHECK = new URLSearchParams(location.search).has('all');
const [CAT_ONLY, CAT_HOLDS, CAT_HOLD_TABLES] = ['only', 'samples', 'tables'].map((k) => (new URLSearchParams(location.search).get(k) || '').split(',').filter(Boolean));

function catalogBuild() {
  const cs = getComputedStyle(document.documentElement), files = catSources();
  const names = { CAT_TOKENS, CAT_ICONS, CAT_ATOMS, CAT_MOLECULES };
  CAT.use = catalogUsage(files, names);
  CAT.marks = catMarks(names);
  CAT.declared = {};
  const base = (files.find((f) => f[0] === 'src/kit/values.css') || ['', ''])[1];
  for (const m of (base.match(/:root\s*\{([\s\S]*?)\n\s*\}/) || ['', ''])[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) CAT.declared[m[1]] = m[2].trim();
  CAT.val = (t) => getComputedStyle(document.documentElement).getPropertyValue(t).trim() || cs.getPropertyValue(t).trim() || CAT.declared[t] || '';
  // components.css as one rule per selector: what it draws, in which state, with which values.
  const comp = (files.find((f) => f[0] === 'src/kit/components.css') || ['', ''])[1];
  CAT.rules = _cuRules(comp).flatMap(([sel, body]) => _catSplit(sel).map((s) => ({ sel: s, part: CAT.marks.partOf(s), vars: new Set(_catVars(body)),
    decls: body.split(';').map((d) => [d.slice(0, d.indexOf(':')).trim(), _catVars(d)]).filter(([p]) => p) })));
  CAT.items = catItems().map((it) => Object.assign(it, { places: it.atom ? CAT.use.atoms[it.key] : CAT.use.molecules[it.key] }));
  for (const it of CAT.items) it.count = it.places && _vSum(it.places);
  CAT.byKey = Object.fromEntries(CAT.items.map((it) => [it.key, it]));
  CAT.bySlug = Object.fromEntries(CAT.items.map((it) => [catSlug(it.key), it]));
  if (!CAT_CHECK) { catEditsLoad(); catEditsApply(); }
  catIndexDraw();
  catWire();
  if (CAT_CHECK) catDrawAll(); else catRoute();
}

// ── The index ──
function catIndexDraw() {
  const ix = document.getElementById('cat-ix-rows'), on = CAT.on || '';
  const row = (go, label, meta) => uiRowHtml({ tag: 'button', label, meta: meta === undefined ? undefined : String(meta), on: go === on, attrs: { 'data-go': go } });
  const head = (t) => uiRowHtml({ head: true, still: true, html: '<span class="nm">' + t + '</span>' });
  ix.innerHTML = head('Компоненты') + CAT_SECTIONS.map(([id, t, , keys]) => row('#s-' + id, t, keys.length)).join('') +
    head('Основа') + CAT_GROUPS.map(([id, t, g]) => row('#s-' + id, t, id === 'icons' ? Object.keys(CAT_ICONS).length : Object.values(CAT_TOKENS).filter((r) => g.some(([k]) => k === r[2])).length)).join('') +
    head('Проверка') + row('#s-review', 'На пересмотр') + row('#edits', 'Мои правки', CAT_EDITS.length);
}

// ── Views by the hash ──
function catView(hash) {
  const id = hash.slice(1);
  if (id === 'edits') return ['#edits', catEditsView()];
  if (id === 's-review') return ['#s-review', catReviewView()];
  if (id.startsWith('i-') && CAT.bySlug[id.slice(2)]) { const it = CAT.bySlug[id.slice(2)]; return ['#s-' + it.sec, catItemView(it)]; }
  if (id.startsWith('v-')) {
    const slug = id.slice(2), t = Object.keys(CAT_TOKENS).find((x) => catSlug(x) === slug);
    const g = t ? CAT_GROUPS.find(([, , gs]) => gs.some(([k]) => k === CAT_TOKENS[t][2]))[0] : slug.startsWith('icon-') ? 'icons' : slug.startsWith('kind-') ? 'motion' : null;
    if (g) return ['#s-' + g, catValuesView(g)];
  }
  const sec = CAT_SECTIONS.find(([s]) => 's-' + s === id) || (id ? null : CAT_SECTIONS[0]);
  if (sec) return ['#s-' + sec[0], catSectionView(sec)];
  if (CAT_GROUPS.some(([g]) => 's-' + g === id)) return ['#' + id, catValuesView(id.slice(2))];
  return ['#s-' + CAT_SECTIONS[0][0], catSectionView(CAT_SECTIONS[0])];
}
function catRoute() {
  const main = document.getElementById('cat-main'), field = document.getElementById('cat-find');
  if (field.value) field.value = '';
  const [on, html] = catView(location.hash);
  CAT.on = on;
  main.innerHTML = html;
  uiPillFit(main);
  catIndexDraw();
  const row = location.hash.startsWith('#v-') && main.querySelector('[data-row="' + location.hash.slice(1) + '"]');
  if (row) {
    row.scrollIntoView({ block: 'center' });
    row.animate([{ backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--b-tint') }, { backgroundColor: 'transparent' }], { duration: 1600, easing: 'ease-out' });
  } else scrollTo(0, 0);
}
// Every view, one under another, every table of combinations and list of places open, one edit form of each kind
// open and two sample edits listed: what board-check measures.
function catDrawAll() {
  const sec = (title, html) => '<section class="cs">' + (title ? '<h2 class="ui-stitle cs-t">' + title + '</h2>' : '') + html + '</section>';
  const main = document.getElementById('cat-main'), pages = (items) => items.map((it) => sec('', catItemView(it, true, CAT_HOLDS.includes(catSlug(it.key)), CAT_HOLD_TABLES.includes(catSlug(it.key))))).join('');
  if (CAT_ONLY.length) {
    const items = CAT.items.filter((it) => CAT_ONLY.includes(catSlug(it.key)));
    main.innerHTML = sec('', '<div class="tls">' + items.map(catTileHtml).join('') + '</div>') + pages(items);
    uiPillFit(main);
    return;
  }
  const sample = [{ tok: '--b-solid-h', from: CAT.val('--b-solid-h'), to: 'var(--b-solid)' }, { item: 'Primary button', note: 'Сделать ниже' }];
  main.innerHTML = CAT_SECTIONS.map((s) => sec('', catSectionView(s))).join('') + CAT_GROUPS.map(([g]) => sec('', catValuesView(g))).join('') + sec('', catReviewView()) +
    sec('', catEditsView(sample)) + pages(CAT.items);
  for (const t of ['--b-solid-h', '--sp-m', '--t-control', '--m-menu-in']) {
    const r = main.querySelector('[data-tok="' + t + '"]');
    if (r) r.insertAdjacentHTML('afterend', catEditFormHtml(t));
  }
  uiPillFit(main);
}

// ── Review: what step 9 looks at ──
// Colours composed over the window's ground, in Lab, for the look-alike pairs.
function _catLab(c, bg) {
  const m = (c.match(/[\d.]+/g) || []).map(Number);
  if (m.length < 3) return null;
  const a = m.length > 3 ? m[3] : 1;
  const rgb = [0, 1, 2].map((i) => m[i] * a + bg[i] * (1 - a)).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const xyz = [[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]].map((r) => r[0] * rgb[0] + r[1] * rgb[1] + r[2] * rgb[2]);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [x, y, z] = [xyz[0] / 0.95047, xyz[1], xyz[2] / 1.08883].map(f);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
// Everything counted: components, values and icons, each with where it jumps to.
function catReviewView() {
  const val = CAT.val, declared = CAT.declared, groupOf = (g) => (CAT_GROUPS.find(([, , gs]) => gs.some(([k]) => k === g)) || [0, 'Основа'])[1];
  const items = CAT.items.map((it) => ({ id: '#i-' + catSlug(it.key), name: it.ru, kind: CAT_SECTIONS.find((s) => s[0] === it.sec)[1], count: it.count }))
    .concat(Object.entries(CAT_TOKENS).map(([t, r]) => ({ id: '#v-' + catSlug(t), name: r[0], kind: groupOf(r[2]), count: (CAT.use.tokens[t] || []).reduce((a, p) => a + p.count, 0) })))
    .concat(Object.entries(CAT_ICONS).map(([k, n]) => ({ id: '#v-icon-' + k, name: n, kind: 'Иконки', count: (CAT.use.icons[k] || []).reduce((a, p) => a + p.count, 0) })));
  const go = (it, meta) => uiRowHtml({ tag: 'button', label: it.name, meta, cls: 'rv', attrs: { 'data-go': it.id } });
  const counted = items.filter((i) => i.count !== null);
  const unused = counted.filter((i) => i.count === 0), rare = counted.filter((i) => i.count > 0 && i.count <= 2);
  // Look-alikes: colours closer than ΔE 3 within one group, and one value held by two names within one group.
  const bg = (getComputedStyle(document.documentElement).getPropertyValue('--g-bg').match(/[\d.]+/g) || [30, 30, 33]).map(Number);
  const hex = (v) => { const m = v.match(/^#([\da-f]{6})$/i); return m ? 'rgb(' + [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).join(',') + ')' : v; };
  const pairs = [];
  const groups = {};
  for (const [t, [name, , g]] of Object.entries(CAT_TOKENS)) (groups[g] = groups[g] || []).push({ t, name, v: val(t) || declared[t] });
  for (const [g, list] of Object.entries(groups)) {
    const colours = list.map((x) => Object.assign({ lab: /^(#|rgb)/.test(x.v) ? _catLab(hex(x.v), bg) : null }, x)).filter((x) => x.lab);
    for (let i = 0; i < colours.length; i++) for (let j = i + 1; j < colours.length; j++) {
      const d = Math.hypot(...colours[i].lab.map((v, k) => v - colours[j].lab[k]));
      if (d < 3) pairs.push([colours[i], colours[j], d < 0.5 ? 'один цвет' : 'глаз не различит, разница ' + d.toFixed(1)]);
    }
    if (g === 'motion' || g === 'curve' || g === 'text') {
      const by = {};
      for (const x of list) (by[x.v] = by[x.v] || []).push(x);
      for (const same of Object.values(by)) if (same.length > 1) pairs.push([...same, 'одно значение: ' + catValue(same[0].t, same[0].v)]);
    }
  }
  const pairRow = (p) => {
    const why = p[p.length - 1], names = p.slice(0, -1);
    const sw = (x) => (/^(#|rgb)/.test(x.v) ? '<span class="cx-sw" style="background:var(' + x.t + ')"></span>' : '');
    return '<button type="button" class="rv-pair" data-go="#v-' + catSlug(names[0].t) + '">' +
      names.map((x) => sw(x) + '<span>' + _ve(x.name) + '</span>').join('<span class="and">и</span>') + '<span class="why">' + _ve(why) + '</span></button>';
  };
  const block = (title, rows) => '<div class="ui-labelled rv-list"><span class="ui-sub">' + title + ': ' + rows.length + '</span><div>' + rows.join('') + '</div></div>';
  return '<div class="pg-hd"><span class="ui-wtitle">На пересмотр</span><span class="ui-note">Что не используется, что используется раз или два и что глаз не различит. Строка ведёт к вещи.</span></div>' +
    block('Не используется', unused.map((i) => go(i, i.kind))) +
    block('Используется 1–2 раза', rare.map((i) => go(i, i.kind + ', ' + i.count + ' ' + _vPlural(i.count)))) +
    block('Похожие пары', pairs.map(pairRow));
}


// ── Clicks, keys, the search ──
function catWire() {
  const field = document.getElementById('cat-find'), main = document.getElementById('cat-main');
  addEventListener('hashchange', () => { if (!CAT_CHECK) catRoute(); });
  addEventListener('message', catRuleSeen);
  field.addEventListener('input', () => {
    const q = field.value.trim().toLowerCase();
    if (!q) { catRoute(); return; }
    CAT.on = '';
    main.innerHTML = catResultsView(q);
    uiPillFit(main);
    catIndexDraw();
  });
  const go = (h) => { if (location.hash === h) catRoute(); else location.hash = h; };
  document.addEventListener('keydown', (e) => { const t = e.target.closest && e.target.closest('.tl'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(t.dataset.go); } });
  document.addEventListener('change', (e) => {
    const like = e.target.closest('[data-like]'), hex = e.target.closest('[data-hex]'), num = e.target.closest('[data-num]');
    if (like && like.value) catEditAndReopen(like.dataset.like, () => catEditValue(like.dataset.like, like.value));
    else if (hex && CSS.supports('color', hex.value.trim())) catEditAndReopen(hex.dataset.hex, () => catEditValue(hex.dataset.hex, hex.value.trim()));
    else if (num) catEditAndReopen(num.dataset.num, () => catEditNumber(num.dataset.num, num));
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-places], [data-go], [data-matrix], [data-edit], [data-undo], [data-add-note], [data-drop], [data-save], [data-reset], [data-play]');
    if (!t) return;
    const d = t.dataset;
    if (d.places !== undefined) catTogglePlaces(t);
    else if (d.go) go(d.go);
    else if (d.matrix) {
      const box = main.querySelector('[data-mx="' + d.matrix + '"]');
      if (!box.innerHTML) box.innerHTML = catMatrixHtml(CAT.bySlug[d.matrix.slice(2)]);
      box.hidden = !box.hidden;
      t.classList.toggle('open', !box.hidden);
    } else if (d.edit) {
      const open = main.querySelector('[data-form="v-' + catSlug(d.edit) + '"]');
      if (open) open.remove(); else t.closest('tr').insertAdjacentHTML('afterend', catEditFormHtml(d.edit));
      t.classList.toggle('open', !open);
    } else if (d.undo) catEditAndReopen(d.undo, () => catEditValue(d.undo, null));
    else if (d.addNote) {
      const f = main.querySelector('[data-note="' + CSS.escape(d.addNote) + '"]');
      catEditNote(d.addNote, f.value);
      f.value = '';
      f.placeholder = 'Добавлено в «Мои правки». Ещё одна заметка?';
    } else if (d.drop) {
      const e2 = CAT_EDITS[+d.drop];
      CAT_EDITS.splice(+d.drop, 1);
      catEditsChanged();
      if (e2) catRoute();
    } else if (d.save) catEditsSave();
    else if (d.reset) { CAT_EDITS = []; catEditsChanged(); catRoute(); }
    else if (d.play) catPlay(d.play, t.closest('.cx-play').querySelector('.cx-surface'));
  });
}
// An edit redraws the view, so every value shown follows, and opens its form again.
function catEditAndReopen(t, edit) {
  const y = scrollY;
  edit();
  if (document.getElementById('cat-find').value) document.getElementById('cat-find').dispatchEvent(new Event('input')); else catRoute();
  scrollTo(0, y);
  const r = document.querySelector('#cat-main [data-tok="' + t + '"]');
  if (r) { r.insertAdjacentHTML('afterend', catEditFormHtml(t)); r.querySelector('[data-edit]').classList.add('open'); }
}
// A count's places open under it: on a page under its head, in a table as the next row.
function catTogglePlaces(btn) {
  const id = btn.dataset.places, row = btn.closest('tr');
  if (row) {
    const next = row.nextElementSibling;
    if (next && next.dataset.pl === id) next.remove();
    else row.insertAdjacentHTML('afterend', '<tr class="pl-tr" data-pl="' + id + '"><td></td><td colspan="4"><div class="el-places">' + catPlacesHtml(CAT.places[id]) + '</div></td></tr>');
    btn.classList.toggle('open', !(next && next.dataset.pl === id));
    return;
  }
  const box = btn.closest('.el').querySelector('.el-places');
  if (!box.innerHTML) box.innerHTML = catPlacesHtml(CAT.places[id]);
  box.hidden = !box.hidden;
  btn.classList.toggle('open', !box.hidden);
}

// One kind played on its sample: in through motion.js, a pause, out, and back at rest.
function catPlay(kind, el) {
  const rest = () => { el.hidden = false; };
  if (typeof MOTION_KINDS !== 'undefined' && MOTION_KINDS[kind]) {
    el.hidden = true;
    motionShow(el, kind, { reveal: rest, from: el.closest('.cx-play').querySelector('[data-play]') });
    setTimeout(() => motionHide(el, kind, { done: () => { el.hidden = true; setTimeout(rest, 300); } }), 900);
    return;
  }
  const cs = getComputedStyle(document.documentElement), ms = (t) => parseFloat(cs.getPropertyValue(t)) || 0;
  if (kind === 'pane-switch') { motionFade(el); return; }
  if (kind === 'list') {
    motionRows(el, 'span', (s) => s.textContent, () => el.prepend(el.lastElementChild));
    return;
  }
  if (kind === 'layer') { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms('--m-layer-in'), easing: 'linear' }); return; }
  if (kind === 'hover') { el.animate([{ background: cs.getPropertyValue('--g-field') }, { background: cs.getPropertyValue('--g-hover') }, { background: cs.getPropertyValue('--g-field') }], { duration: ms('--m-hover') * 6 }); return; }
  if (kind === 'press') {
    el.animate([{ scale: 1 }, { scale: cs.getPropertyValue('--m-press-scale').trim() }], { duration: ms('--m-press-in'), easing: cs.getPropertyValue('--m-enter'), fill: 'forwards' })
      .finished.then(() => el.animate([{ scale: cs.getPropertyValue('--m-press-scale').trim() }, { scale: 1 }], { duration: ms('--m-press-out'), easing: cs.getPropertyValue('--m-move') }));
  }
}


document.addEventListener('DOMContentLoaded', catalogBuild);
