'use strict';
// docMenu.js — what «/» and «@» offer on a page that is typed on (doc.js): one menu at the caret, narrowed by the words typed after the sign,
// which stand in the text as a small search. «/» puts anything there, «@» a link.
//
// What «/» offers, `asks(blocks)`: { g the group, label, icon | glyph | gem: 1 | num: 1 (its mark), key a word at its end, alt other words it is found
// by, n: 1 it takes a number, ready: 1 shown once words are typed } and what it does: link: 1, count: 'n' or 'val', put: a glyph, or make(n, after) the
// blocks it puts, [blocks, which one takes the caret]. Ids are given here.

const DOC_LINKS = 6;
const _docOwn = h => `<span class="doc-mi">${h}</span>`;

Object.assign(_KitDoc.prototype, {
  // What is asked before the caret: { sign, at, end, q }, or null; Esc hushes it where it stands.
  asked(key, pos) {
    const a = docAsk(this.units(key), pos);
    return a && !(this.hush && this.hush.key === key && this.hush.at === a.at) && this.rows(a.sign, a.q, false, key).length ? { ...a, end: pos } : null;
  },

  // The rows for the words `q`; `link`: asked inside an open link, where a counter goes into it.
  rows(sign, q0, link, key) {
    const q = q0.trim(), { words, n } = docAsked(q), cell = key && key.includes(':');
    let cmds = [];
    if (sign === '/') {
      const all = this.o.asks(this.blocks).filter(c => (q || !c.ready) && !(cell && c.make)).map(c => ({ ...c, name: c.label }));
      const by = !q ? all : n && !words ? all.filter(c => c.n) : uiFindFirst(all, words || q);
      const more = words.length > 1 ? all.filter(c => !by.includes(c) && String(c.alt || '').split(' ').some(x => uiFold(x).startsWith(uiFold(words)))) : [];
      cmds = [...by, ...more].filter(c => !n || c.n).map(c => ({ ...c, num0: c.n ? n : 0, ...(link && c.count && { g: 'Into this link' }) }));
      if (link) cmds.sort((a, b) => !!b.count - !!a.count);
    }
    const tail = q.match(/^(.*\S)(\s+\d+)$/), named = s => uiFindFirst(this.o.offers(), s).slice(0, DOC_LINKS), hits = q || sign === '@' ? named(q) : [], less = !hits.length && tail ? named(tail[1]).map(c => ({ ...c, tail: tail[2] })) : hits;
    const links = less.map(c => ({ g: 'Links', label: c.name, key: c.where || _kt(c.word), icon: { spell: 'spell', monster: 'beast', article: 'book' }[c.kind] || 'link', to: c }));
    if (cmds.length || links.length) return [...cmds, ...links];
    return q && !/\s$/.test(q0) && q.split(/\s+/).length < 4 ? [{ g: 'Links', label: uiCapital(q), key: _kt('not in the Reference'), icon: 'spell', to: { kind: 'spell', name: uiCapital(q), none: true } }] : [];
  },

  // ── The menu ──
  menuSync() {
    const r = this.root(), p = this.pill;
    if (!r || !this.ed) { this.menuShut(); return; }
    let rows = [], near = null, ask = null;
    if (p && p.slash !== undefined) { rows = this.rows('/', p.slash, true); near = this.pillEl('doc-slash'); }
    else if (p) {
      const { name } = docLineRead(p.v);
      if (p.kind && !p.quiet && name) { rows = this.rows('@', name); if (rows.length === 1 && (rows[0].to.none || uiFold(rows[0].label) === uiFold(name))) rows = []; near = this.pillEl().closest('.doc-pill'); }
    } else {
      const c = this.sel();
      ask = c && c.a === c.b && this.asked(c.key, c.a);
      const on = r.querySelector('.doc-ask');
      // The small search is drawn round the sign as it is asked, and goes with it.
      if (!!ask !== !!on || (ask && on.textContent !== ask.sign + ask.q)) { const was = on && on.closest('.doc-x').dataset.t; if (was && (!c || was !== c.key)) this.redraw(was); if (c) { this.redraw(c.key, undefined, ask); const el = this.el(c.key); getSelection().collapse(...this.spot(el, c.a)); } }
      if (ask) { rows = this.rows(ask.sign, ask.q, false, c.key); near = r.querySelector('.doc-ask'); ask.key = c.key; }
    }
    if (!rows.length || !near) { this.menuShut(); return; }
    this.menuDraw(rows, near, ask);
  },

  menuDraw(rows, near, ask) {
    const was = this.menu, sign = JSON.stringify(rows.map(x => x.label + (x.num0 || '')));
    const pop = was ? was.pop : uiMenu({ cls: 'doc-menu', attrs: { 'data-no-i18n': true, 'data-keeps-focus': '' } });
    this.menu = { pop, rows, ask, near, sign, hot: was && was.sign === sign ? was.hot : 0 };
    pop.classList.toggle('one', rows.length === 1);
    pop.innerHTML = rows.map((x, i) => (rows.length > 1 && (!i || rows[i - 1].g !== x.g) ? `<div class="doc-hd">${_uiEsc(_kt(x.g))}</div>` : '') + this.rowHtml(x, i)).join('');
    const fresh = !pop.isConnected;
    if (fresh) {
      document.body.appendChild(pop);
      pop.addEventListener('mousedown', e => { e.preventDefault(); const row = e.target.closest('[data-i]'); if (row && this.menu) this.menuRun(this.menu.rows[+row.dataset.i]); });
      uiMenuPoint(pop, i => { if (this.menu) { this.menu.hot = i; this.menuHot(); } });
    }
    const box = near.getBoundingClientRect();
    placeSurface(pop, { left: box.left, top: box.top, right: box.right, bottom: box.bottom }, { side: 'below', gap: 4 });
    if (fresh) motionShow(pop, 'menu', { from: { x: box.left, y: box.bottom } });
    this.menuHot(true);
    if (!this.pill && ask) uiTypeListOpen(this.el(ask.key), () => this.menuEsc(), e => this.menuKey(e));
  },

  rowHtml(x, i) {
    const n = x.num0, mark = x.gem ? _docOwn(uiGemsHtml({ n: 1 })) : x.num ? _docOwn(uiValueHtml(1)) : x.glyph ? _docOwn(uiAction(x.glyph)) : x.icon ? uiIcon(x.icon, 14) : '';
    const end = x.count === 'val' && n ? uiValueHtml(n) : x.count && n ? uiGemsHtml({ n: Math.min(n, 9) }) : _uiEsc(x.key ? _kt(x.key) : '');
    return uiMenuRowHtml({ check: false, tag: 'div', icon: mark, label: (x.says && x.says(n)) || (x.to ? uiCapital(x.label) : x.label) + (x.count && n ? ' ' + n : ''), keyHtml: end, attrs: { 'data-i': i } });
  },
  menuHot(jump) {
    const rows = [...this.menu.pop.querySelectorAll('[data-i]')];
    rows.forEach((row, i) => row.classList.toggle('hot', i === this.menu.hot));
    if (jump !== undefined || this.menu.hot === 0) this.menu.pop.scrollTop = 0;
    if (this.menu.hot) rows[this.menu.hot].scrollIntoView({ block: 'nearest' });
  },

  menuShut() {
    const m = this.menu;
    if (!m) return;
    this.menu = null;
    if (!this.pill && m.ask) { const el = this.root() && this.el(m.ask.key); if (el) uiTypeListShut(el); }
    motionHide(m.pop, 'menu', { done: () => m.pop.remove() });
  },
  menuEsc() {
    const { ask } = this.menu || {};
    if (!ask) return;
    this.hush = { key: ask.key, at: ask.at };
    this.menuShut();
    this.redraw(ask.key, ask.end);
  },

  menuKey(e) {
    const m = this.menu, by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!m || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (by) { m.hot = (m.hot + by + m.rows.length) % m.rows.length; this.menuHot(); return true; }
    if (e.key !== 'Enter' && e.key !== 'Tab') return false;
    this.menuRun(m.rows[m.hot]);
    return true;
  },

  // ── What a row does ──
  menuRun(x) {
    const p = this.pill;
    if (p && x.count) { this.menuShut(); this.pillCount(x.count, x.num0); return; }
    if (p && p.slash === undefined) { const l = docLineRead(p.v); this.menuShut(); Object.assign(p, { v: docLine(x.label, l.n, l.val), kind: x.to.kind, quiet: true }); this.pillDraw(x.label.length); return; }
    let ask = this.menu.ask;
    if (p) {
      // Out of a link what is no counter lands right after it.
      delete p.slash;
      this.pillShut('after');
      const c = this.caret;
      ask = { key: c.key, at: c.pos, end: c.pos };
    }
    this.menuShut();
    const u = this.units(ask.key), { key, at, end } = ask;
    if (x.link) { this.hush = null; this.edit(key, at, end, docTyped('@'), at + 1); return; }
    if (x.put) { this.edit(key, at, end, [{ r: { k: 'glyph', g: x.put } }], at + 1); return; }
    if (x.count) {
      const n = x.num0 || 1;
      this.edit(key, at, end, [{ r: x.count === 'val' ? { k: 'val', n } : { k: 'ctr', n, key: 'k' + kitMint() } }], at + 1);
      if (!x.num0) this.count = { key, pos: at + 1 };
      return;
    }
    if (x.make) { this.menuMake(x, key, docCut(u, at, end)); return; }
    const next = u[end], own = next && next.c && /[\s,.;:)!?]/.test(next.c), id = x.to.none ? null : x.to.id(), tail = docTyped(x.to.tail || '');
    const link = { r: id ? { k: 'mn', kind: x.to.kind, id, name: x.to.name } : { k: 'nm', kind: x.to.kind, name: x.to.name } }, pos = at + 1 + tail.length + (!own || next.c === ' ' ? 1 : 0);
    this.edit(key, at, end, [...(p && !own ? docTyped(' ') : []), link, ...tail, ...(own ? [] : docTyped(' '))], pos + (p && !own ? 1 : 0));
    if (!own) this.auto = { key, pos: pos + (p && !own ? 1 : 0) };
  },

  // A block: in place of an empty one, else right after the one it was asked in.
  menuMake(x, key, left) {
    const here = this.block(key), i = this.at(key), [made, caret = 0] = x.make(x.num0, this.blocks.slice(0, i + 1));
    this.step();
    this.write(key, left);
    const list = made.map(b => ({ ...b, id: kitMint() })), to = list[caret], bare = !left.length;
    // A card is no place to go on writing from: text stands after it.
    if (!this.isText(list[list.length - 1]) && !this.isText(this.blocks[i + 1])) list.push({ ...this.made('p'), c: undefined });
    this.put(bare ? i : i + 1, bare ? 1 : 0, list, this.isText(to) ? { key: to.id, pos: docUnits(to.t).length } : to.k === 'tb' ? { key: `${to.id}:0:0`, pos: 0 } : { id: to.id });
    return here;
  },
});
