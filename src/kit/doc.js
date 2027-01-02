'use strict';
// doc.js — `kit.doc`: a page as a run of blocks, read and typed in one look. A block is the screen's record of it, { id, k, t } (pageBlocks.js names
// the kinds); here each is drawn and, while the page is edited, typed in where it stands. What is typed: docEdit.js; an open link:
// docPill.js; «/» and «@»: docMenu.js; several blocks picked: docPick.js; the handle: docDrag.js.
//
// What it asks of the screen: on() whether this page is the one shown, editing(), key() whose page it is; get() its blocks, put(blocks) keeps them and
// answers them as kept; names() what its words link (richText.js's rc), point(ref) a link as it is now, { kind, name, id, en, gone }, named(kind, name)
// a name's link or null, offers() what «@» lists, asks(blocks) what «/» offers (docMenu.js); spent(), crystals out.

// Of one block: turns(b) what it can become, [[words, kind, icon]], turn(b, kind), next(b, more) the kind Enter begins after it; bold(b) how much of its
// text is its name, more(b) digits added after a place of it, { at, say }, ph(b) what it says empty, label(b) a stat line's name; card(b, editing) one the
// screen draws out of the library's cards, its values kit.field's by their path in it, and typed(b, path, text) such a value: the places to draw
// again, { slot: part }, or false for one it does not take.

const DOC_Z = '\u200b';   // a letter with no width beside every mark: the browser draws the caret there
const DOC_WORDS = ['h', 'cast', 'sub', 'act', 'lv', 'p', 'li', 'side', 'read', 'tb', 'line', 'tags'];
const _docCopy = x => JSON.parse(JSON.stringify(x));

// A state's number: in a link's tail, or alone in a text.
const uiValueHtml = n => `<span class="ui-value">${_uiEsc(n)}</span>`;

class _KitDoc {
  constructor(place, o) {
    Object.assign(this, { place, o, blocks: [], ed: false, whose: null, was: [], undone: [], burst: 0, caret: null, pill: null, picked: null, drawn: new Map() });
    this.wire();
  }

  // The page's blocks, sealed: the screen puts them in its page.
  part() {
    const key = this.o.key(), ed = this.o.editing();
    if (key !== this.whose || ed !== this.ed) Object.assign(this, { was: [], undone: [], caret: null, burst: 0 });
    Object.assign(this, { whose: key, ed, pill: null, picked: null, blocks: _docCopy(this.o.get()) });
    // Read, it takes no keys: a page that holds them is never drawn again by its window.
    return _kn(`<div class="doc${ed ? ' ed' : ''}" data-doc${ed ? ' tabindex="-1"' : ''}>${this.html()}</div>`);
  }

  root() { const r = this.o.on() && _kitEl(this.place); return r ? r.querySelector('[data-doc]') : null; }
  block(id) { return this.blocks.find(b => b.id === id); }
  at(id) { return this.blocks.findIndex(b => b.id === id); }
  isText(b) { return !!b && typeof b.t === 'string' && DOC_WORDS.includes(b.k); }

  // ── A place that is typed in: a block's text, or a table's cell ("id:row:cell") ──
  text(key) { const [id, r, c] = key.split(':'), b = this.block(id); return !b ? '' : r === undefined ? b.t : b.rows[+r][+c] || ''; }
  units(key) { return docUnits(this.text(key)); }
  write(key, u) { const [id, r, c] = key.split(':'), b = this.block(id); if (r === undefined) b.t = docText(u); else b.rows[+r][+c] = docText(u); }
  keys(b) { return b.k === 'tb' ? b.rows.flatMap((r, i) => r.map((_, j) => `${b.id}:${i}:${j}`)) : this.isText(b) ? [b.id] : []; }
  el(key) { const r = this.root(); return r && r.querySelector(`[data-t="${CSS.escape(key)}"]`); }

  // Every place's parts, in the page's order: a name's first mention on the page is its link, so each depends on those before it.
  parts() {
    const rc = this.o.names(), out = new Map();
    for (const b of this.blocks) for (const key of this.keys(b)) {
      const u = this.units(key), named0 = b.k === 'act' ? docUnits(b.t.slice(0, this.o.bold(b))).length : 0, bold = named0 && u[named0] && u[named0].c === '.' ? named0 + 1 : named0;
      const links = !['h', 'cast', 'lv', 'tags'].includes(b.k), marks = b.k !== 'line';
      const named = (s, at) => {
        const from = Math.max(0, bold - at), words = s.slice(from);
        if (!links || !words) return [];
        const hits = marks ? emMentions(words, rc.idx, rc.seen) : [], rules = rc.rules ? rtFind(words, rc.rules, rc.ruled).filter(m => !hits.some(h => m.start < h.end && h.start < m.end)) : [];
        return [...hits, ...rules.map(m => ({ ...m, item: { kind: 'article', id: m.uid } }))].sort((x, y) => x.start - y.start)
          .map(m => ({ ...m, start: m.start + from, end: m.end + from, ...(m.value && { name: m.name + from }) }));
      };
      for (const x of u) if (x.r && pmIsLink(x.r)) emSee(rc.seen, x.r.name);
      const more = this.o.more && b.k === 'act' && this.o.more(b);
      out.set(key, { u, bold, list: docParts(u, named), ...(more && { more: { at: docUnits(b.t.slice(0, more.at)).length, say: more.say } }) });
    }
    return out;
  }

  // ── Drawing ──
  html() {
    this.drawn = this.parts();
    let shut = false;
    return this.blocks.map((b, i) => {
      if (this.ed) return this.blockHtml(b);
      if (b.k === 'h') shut = _kitShut.has(this.foldOf(b));
      else if (shut) return '';
      return this.shown(b, i) ? this.blockHtml(b) : '';
    }).join('');
  }
  foldOf(b) { return 'h:' + (b.sec || '') + ':' + pmPlain(b.t).trim(); }
  // Read, a block with nothing in it is not there, nor a heading over nothing.
  shown(b, i) {
    if (b.k === 'h') { const n = this.blocks.findIndex((x, j) => j > i && (x.k === 'h' || this.shown(x, j))); return n > 0 && this.blocks[n].k !== 'h'; }
    return !this.isText(b) || !!pmText(pmRuns(b.t)).trim();
  }

  blockHtml(b) {
    const grip = this.ed ? `<span class="doc-grip">${uiButtonHtml({ kind: 'icon', dense: true, icon: 'grip', title: _kt('Drag to move, click for the menu'), attrs: { 'data-grip': '', tabindex: -1 } })}</span>` : '';
    const fold = !this.ed && b.k === 'h' ? `<span class="doc-grip">${uiChevHtml({ fold: true })}</span>` : '', shut = fold && _kitShut.has(this.foldOf(b));
    return `<div${_uiAttrs({ class: `doc-b k-${b.k}${this.picked && this.picked.includes(b.id) ? ' picked' : ''}`, 'data-b': b.id, 'data-shut': shut || null, 'aria-expanded': fold ? String(!shut) : null })}>${grip}${fold}${this.inner(b)}</div>`;
  }

  inner(b) {
    if (b.k === 'tb') return this.tableHtml(b);
    if (!this.isText(b)) return _kh(this.o.card(b, this.ed));
    if (b.k === 'tags' && !this.ed) return _kh(kit.tags(pmPlain(b.t).split(',').map(s => s.trim()).filter(Boolean).map(uiCapital)));
    const text = this.placeHtml(b.id, this.o.ph(b));
    if (b.k === 'line') return uiKvHtml({ cls: 'doc-kv', label: this.o.label(b), html: text });
    if (b.k !== 'side' && b.k !== 'read') return text;
    const [icon, label] = _RT_BOX[b.k];
    return `<div class="em-box ${b.k}">${uiNoteHtml({ cls: 'em-lb', html: uiIcon(icon, 12) + `<span>${_kt(label)}</span>` })}${text}</div>`;
  }

  tableHtml(b) {
    const n = Math.max(...b.rows.map(r => r.length)), text = c => pmPlain(c || '').trim(), body = b.rows.slice(1).filter(r => r.length === n);
    const num = [...Array(n).keys()].map(i => body.some(r => text(r[i])) && body.every(r => _RT_NUM.test(text(r[i]))));
    return `<div class="doc-tb"><div class="em-tb">${b.rows.map((r, i) => `<div class="em-tr${n > 1 && r.length === 1 ? ' g' : ''}">${
      r.map((_, j) => `<div class="em-td${num[j] && r.length > 1 ? ' num' : ''}">${this.placeHtml(`${b.id}:${i}:${j}`, i ? '' : 'Column')}</div>`).join('')}</div>`).join('')}</div></div>`;
  }

  placeHtml(key, ph) {
    const d = this.drawn.get(key);
    return `<div${_uiAttrs({ class: 'doc-x' + (d.u.length ? '' : ' empty'), 'data-t': key, 'data-ph': _kt(ph || ''), spellcheck: 'false', contenteditable: this.ed ? 'plaintext-only' : null })}>${this.textHtml(key)}</div>`;
  }

  // A place's words and marks. `ask`: the «/» or «@» being typed, drawn as a small search.
  textHtml(key, ask) {
    const { u, bold, list, more } = this.drawn.get(key), read = !this.ed;
    let h = '';
    for (const p of list) {
      if (p.k !== 'text') { h += DOC_Z + this.markHtml(key, p) + DOC_Z; continue; }
      const cuts = new Set([p.a, p.b, bold, ...(more ? [more.at] : []), ...(ask ? [ask.at, ask.end] : [])].filter(x => x >= p.a && x <= p.b));
      for (let i = p.a + 1; i < p.b; i++) if (!u[i].b !== !u[i - 1].b || !u[i].i !== !u[i - 1].i) cuts.add(i);
      const at = [...cuts].sort((x, y) => x - y);
      for (let i = 0; i < at.length - 1; i++) {
        const x = u[at[i]], words = _uiEsc(u.slice(at[i], at[i + 1]).map(y => y.c).join(''));
        let s = at[i] < bold ? words : _rtDice(words);
        if (x.i) s = `<i>${s}</i>`;
        if (x.b) s = `<b>${s}</b>`;
        if (at[i] < bold) s = `<span class="n">${s}</span>`;
        h += ask && at[i] >= ask.at && at[i + 1] <= ask.end ? `<span class="doc-ask${ask.q ? '' : ' none'}" data-hint="${_uiEsc(_kt('find'))}">${s}</span>${DOC_Z}` : s;
        if (more && at[i + 1] === more.at) h += `<span class="doc-more" data-say="${_uiEsc(more.say)}" contenteditable="false"></span>`;
      }
    }
    return h + (read ? '' : DOC_Z);
  }

  // A mark as it is read; while the page is edited it is one letter to the caret, and a press opens it (docPill.js).
  markHtml(key, p) {
    const at = { 'data-u': `${p.a}:${p.b - p.a}`, contenteditable: this.ed ? 'false' : null }, wrap = h => `<span class="doc-m"${_uiAttrs(at)}>${h}</span>`;
    if (this.pill && this.pill.key === key && this.pill.a === p.a) return wrap(this.pillHtml());
    if (p.k === 'glyph') return wrap(rtGlyph(p.g));
    const gems = p.n ? _rtGems(p.key || '', p.n, this.ed ? null : this.o.spent()) : null, val = p.val ? uiValueHtml(p.val) : '';
    if (p.k !== 'link') return wrap(gems ? uiCtlHtml({ what: this.ed ? undefined : this.counted(key), gems }) : val);
    const item = p.item || this.o.point(p.ref), to = item.kind === 'spell' ? _rtSpell(p.item ? item.name : p.words, p.ref && p.ref.en) : item.kind === 'article' ? { 'data-art': item.id || '' } : { 'data-mon': item.id || '', 'data-kind': 'monster' };
    return wrap(uiMentionHtml({ kind: item.gone && 'miss', attrs: to, html: _uiEsc(uiCapital(p.auto ? p.words : item.name || p.words)), tail: (gems ? uiGemsHtml(gems) : '') + val, whole: {} }));
  }

  // What a counter alone counts, for its tooltip: the level, the section or the action it stands in the name of.
  counted(key) {
    const b = this.block(key.split(':')[0]), said = b.k === 'act' ? b.t.slice(0, this.o.bold(b)) : ['lv', 'h', 'cast'].includes(b.k) ? b.t : '';
    return pmPlain(said).trim();
  }

  // The whole run drawn again; `to`: where the caret goes, { key, pos } or { id, last } for a card.
  draw(to) {
    const r = this.root();
    if (!r) return;
    r.innerHTML = this.html();
    if (to) this.caretTo(to); else this.menuSync();
  }

  // What a change in one place draws again: that place, and any other whose links it moved.
  redraw(key, pos, ask) {
    const was = this.drawn, sign = d => JSON.stringify(d.list.filter(p => p.k === 'link').map(p => [p.a, p.b]));
    this.drawn = this.parts();
    for (const [k, d] of this.drawn) {
      if (k !== key && was.has(k) && sign(was.get(k)) === sign(d)) continue;
      const el = this.el(k);
      if (!el) continue;
      el.innerHTML = this.textHtml(k, k === key ? ask : null);
      el.classList.toggle('empty', !d.u.length);
    }
    if (pos !== undefined) this.caretTo({ key, pos }, ask);
  }

  // Another writer changed the record: what the caret is in stays as it is typed.
  sync() {
    if (!this.root() || this.pill) return;
    const c = this.sel();
    this.blocks = _docCopy(this.o.get());
    this.draw(c && this.block(c.key.split(':')[0]) ? { key: c.key, pos: c.a } : null);
  }

  // Kept by the screen, which may put a word or a number of its own in step with what changed: then the page is drawn whole.
  keep(whole, to) {
    const now = _docCopy(this.o.put(this.blocks)), same = JSON.stringify(now) === JSON.stringify(this.blocks);
    this.blocks = now;
    if (whole || !same) this.draw(to);
    return !(whole || !same);
  }
}

// o: what the page asks of its screen (above). Answers { part() } for the screen's page, { focus() } the caret in its first block, { settle() } what is
// being typed kept, { sync() } the blocks read again after another writer changed them, { draw() } a page being read drawn again.
kit.doc = (place, o) => {
  const d = new _KitDoc(place, o);
  return { part: () => d.part(), focus: () => d.first(), settle: () => d.pillShut(), sync: () => d.sync(), draw: () => { if (d.root() && !d.ed) d.draw(); } };
};
