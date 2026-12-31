'use strict';
// catalogue.js — a catalogue of the campaign (the Bestiary, the Reference) in a window of its own (kit/float.js): the list with its
// search, filters, ticks, Shift-ranges and sort, the queue of an import, New, Duplicate, Delete, the page beside the list with Edit
// and Done, the keys and Esc's steps. Its menus are ui/catalogueMenus.js.

// The width the window shows its filters in a row from, in its own px. Pathfinder's row holds one filter more, about 110 px, and folds that much sooner.
const CAT_WIDE = 860, CAT_WIDE_PF2 = 970;

// An entry's text as the search reads it, made once for each version of the text.
const _catTexts = new WeakMap();
function catWords(r, text) {
  const had = _catTexts.get(r);
  if (had && had.text === text) return had.words;
  const words = uiFoldWords(emPlain(text));
  _catTexts.set(r, { text, words });
  return words;
}

const _catMinus = v => String(v).replace('-', '−');

// `o` holds what is a catalogue's own. Always there: p, what its window's names begin with, window (kit.float's key, rail and saveAside), words, setOpen(on), idKey,
// recent (search.js's kind); all(system), get(id), histKey(r) and find(key); cols(system) as [key, title, kind], rank the
// column medium keeps beside the name, aside the one a page hides, cell(r, k); filters(system), noFilter(system),
// filtered(f), matches(r, f), sorted(list, k, d), options(list, f, k), filterName(F), valueName(F, v); body(r, editing),
// mount(place, r); textOf(r), what the search reads after the names; create(), duplicate(list), remove(list) answering what shows its toast; imp, the import.
class Catalogue {
  // Where a catalogue has them: state; desc, the columns whose first press sorts downward; range(F), more, what else is done with the
  // picks as buttons, their acts in `acts`; restore, its page has crystals to restore; newRows(),
  // empty(any), word(list) for the Trash's toast, key(k); own() a page that is no entry ({ key, part, drawn(), names }); step(key) of
  // the history that is no entry's; leave() before a page goes, edit(on), drawn(), and turned() after the
  // DM opened or closed a page.
  constructor(o) {
    this.o = o;
    this.backs = [];   // the Undo of each delete, for Ctrl+Z
    this.s = Object.assign({ f: o.noFilter(), more: false, sort: { k: 'name', d: 1 }, picked: new Set(), anchor: null, open: null,
      editing: false, fresh: new Set() }, o.state);
    this.place = o.p + '-page';
    this.table = kit.table(o.p + '-table', { show: () => this.rows(), acts: { sort: k => this.sortBy(k), pick: (id, how) => this.pick(id, how), menu: (id, how) => this.menu(id, how) } });
    this.win = kit.float(o.p, { ...o.window, setOpen: on => o.setOpen(on), wideAt: () => (this.s.f.system === GS_PF2 ? CAT_WIDE_PF2 : CAT_WIDE),
      paged: () => this.paged(), show: mode => this.draws(mode), page: () => this.pages(), acts: this.acts(), go: key => this.go(key),
      esc: () => this.escape(), press: k => this.onKey(k), listGone: () => this.s.picked.clear() });
  }

  hook(name, ...a) { return this.o[name] ? this.o[name](...a) : undefined; }
  isOpen() { return this.win.isOpen(); }
  // A page being typed in is never redrawn under the DM.
  typing() { return this.isOpen() && (this.s.editing || kit.keysIn(this.place)); }
  id(r) { return r[this.o.idKey]; }
  own() { return this.hook('own') || null; }
  paged() { return (!!this.s.open && !!this.o.get(this.s.open)) || !!this.own(); }

  // The list holds the game system picked in Settings; a page opened from elsewhere shows any.
  all() { return this.o.all(gameSystemNow()); }
  // The filters are the picked system's; another system's picks never carry over, only the name search does.
  followSystem() {
    if (this.s.f.system !== gameSystemNow()) this.s.f = Object.assign(this.o.noFilter(gameSystemNow()), { q: this.s.f.q });
  }
  shown() {
    this.followSystem();
    const all = this.all(), f = this.s.f, sorted = list => this.o.sorted(list, this.s.sort.k, this.s.sort.d);
    const named = all.filter(r => this.o.matches(r, f)), q = f.q.trim();
    this.named = named.length;
    if (!q) return sorted(named);
    // Then the ones that say it in their text.
    const has = uiFindWords(q), had = new Set(named), any = { ...f, q: '' };
    return sorted(named).concat(sorted(all.filter(r => !had.has(r) && this.o.matches(r, any) && has(catWords(r, this.o.textOf(r))))));
  }
  // The picked entries, or else the one whose page is open.
  picks() { return [...this.s.picked].map(id => this.o.get(id)).filter(Boolean); }
  targets() {
    if (this.own()) return [];
    return this.s.picked.size ? this.picks() : [this.o.get(this.s.open)].filter(Boolean);
  }

  // ─── The list ──────────────────────────────────────────────────────────────

  filters() { return this.o.filters(this.s.f.system, this.s.f); }
  narrowed() { return this.o.filtered(Object.assign({}, this.s.f, { q: '' })); }

  filterValue(F) {
    const v = this.s.f[F.k];
    if (!F.range) return v.length === 1 ? this.o.valueName(F, v[0]) : v.length ? String(v.length) : '';
    const steps = this.o.range(F).steps, [lo, hi] = v;
    return lo === null && hi === null ? '' : `${_catMinus(lo === null ? steps[0] : lo)}–${_catMinus(hi === null ? steps[steps.length - 1] : hi)}`;
  }

  // The buttons of the bar and, folded, of the list under its one button.
  filterRow(clear) {
    const all = this.filters(), link = (act, label) => kit.press({ kind: 'link', label, act });
    return [all.filter(F => !F.more || this.s.more).map(F => kit.filter({ label: this.o.filterName(F), value: this.filterValue(F), act: 'filter', at: F.k })),
      all.some(F => F.more) && link('more', this.s.more ? 'Fewer filters' : 'More filters'),
      clear && link('clear', 'Clear all')];
  }

  // A book being read, then the links pasted: what each is doing and the way out, or why it did not get in.
  queue() {
    const { queue, reading } = this.o.imp, book = reading(), act = (act, q, label) => ({ label, act, at: q.id });
    const read = (host, idle, acts) => kit.workLine({ idle, say: t(idle ? 'Waiting: {host}…' : 'Reading {host}…', { host }), acts });
    return [...(book ? [read(book, false)] : []), ...queue.map(q => (q.state === 'failed'
      ? kit.workLine({ say: q.name ? q.name + ' · ' + q.url : q.url, why: t(q.why), acts: [act('retry', q, 'Retry'), act('drop', q, 'Remove')] })
      : read(q.host, q.state === 'waiting', [act('drop', q, 'Cancel')])))];
  }

  // New, and where it offers kinds (`newRows`) an arrow: its label makes an entry, the arrow opens the kinds. While a list or a book is
  // read, Load text turns and says how far it is, and its press opens a menu with Stop. A narrower window has their icons.
  tools(wide) {
    const job = this.o.imp.job(), book = this.o.imp.reading(), kinds = !!this.hook('newRows');
    const say = job ? t('Import {at} of {total}', { at: job.at, total: job.total }) : t(book ? 'Reading the book…' : 'Load text'), turn = !!job || !!book;
    const load = this.all().length > 0;   // with nothing in it yet, the list's own place offers it
    return wide ? [kit.press({ icon: 'plus', label: t(this.o.words.add), chevron: kinds, act: 'new' }),
      load && kit.press({ kind: 'primary', icon: turn ? kit.spinner() : undefined, label: say, chevron: !!job, act: 'load' })]
      : [kit.press({ kind: 'icon', icon: 'plus', title: this.o.words.add, act: 'new' }), load && kit.press({ kind: 'icon', icon: turn ? kit.spinner() : 'download', title: say, act: 'load' })];
  }

  bar(tight) {
    const s = this.s, n = s.picked.size, every = !!this.list.length && this.list.every(r => s.picked.has(this.id(r)));
    return kit.tableBar({ tight, tick: { name: this.o.p + '-tickall', on: every ? true : n ? 'part' : false, title: t(n ? 'Clear the selection' : 'Select all'), act: 'tickAll' },
      filters: this.filterRow(this.o.filtered(s.f)),
      picks: n > 0 && { say: t('{n} selected', { n }), acts: [{ icon: 'dup', label: 'Duplicate', act: 'dup' }, ...(this.o.more || []), { danger: true, icon: 'trash', label: 'Delete', act: 'del' }] },
      end: t(this.o.words.shown, { shown: this.list.length, all: this.all().length, system: gsLabel(gameSystemNow()) }) });
  }

  // Everything round the page, as the window asks for it.
  draws(mode) {
    const s = this.s, get = this.o.get, wide = mode === 'wide', own = this.own();
    this.followSystem();
    // An id comes free when its entry goes, and the next entry can take it; nothing may carry over.
    for (const set of [s.picked, s.fresh]) for (const id of set) if (!get(id)) set.delete(id);
    if (s.open && !get(s.open)) { s.open = null; s.editing = false; }
    this.list = this.shown();
    this.mode = mode;
    const bare = !this.all().length, r = !own && get(s.open);
    return { bare, path: own ? own.names : [t(this.o.words.title)].concat(r ? [r.name] : []), tools: this.tools(wide), filters: this.narrowed(),
      find: kit.search({ name: this.o.p + '-search', ph: 'Search', value: s.f.q, act: 'find', does: { enter: 'stay' } }),
      bar: !bare && this.bar(!wide), lines: this.queue(), table: this.table };
  }

  // Wide shows every column, all but `aside` beside a page; medium the rank and the name.
  cols() {
    const cols = this.o.cols(this.s.f.system);
    if (this.mode !== 'wide') return cols.filter(c => c[0] === this.o.rank || c[0] === 'name');
    return this.paged() ? cols.filter(c => c[0] !== this.o.aside) : cols;
  }

  cell(r, [k, , kind]) {
    if (k === 'name') return { kind: 'nm', x: r.name, status: this.s.fresh.has(this.id(r)) && this.o.words.fresh() };
    return k === 'source' ? { kind: 'dim src', x: r.source || '' } : { kind, x: this.o.cell(r, k) };
  }

  // The words round the find, for a row found by its text. Beside a page the column is narrow, so they begin at the find: cut before
  // it they would say nothing.
  found(r) {
    const s = spSnippet(emPlain(this.o.textOf(r)), this.s.f.q);
    return s ? { ...s, pre: this.paged() || this.mode !== 'wide' ? '…' : s.pre } : {};
  }

  rows() {
    const s = this.s, list = this.list, any = this.all().length > 0;
    if (!list.length) return { count: 0, same: JSON.stringify([s.f, s.sort]), bare: !any, empty: this.empty(any) };
    const cols = this.cols(), texts = s.f.q.trim() ? this.named : -1;
    return { heads: cols.map(([key, label, kind]) => ({ key, label: t(label), kind })), sort: { key: s.sort.k, up: s.sort.d > 0 }, count: list.length, same: JSON.stringify([s.f, s.sort]),
      rows: (from, to) => list.slice(from, to).map((r, i) => ({ key: this.id(r), on: s.picked.has(this.id(r)), open: s.open === this.id(r), cells: cols.map(c => this.cell(r, c)),
        over: from + i === texts && t('In the text'), found: from + i >= this.named && this.found(r) })) };
  }

  // With nothing in it yet the window offers the one thing to do.
  empty(any) {
    const said = this.hook('empty', any) || (any ? { title: t('Nothing matches'), say: [t('Loosen a filter, or'), ' ', kit.press({ kind: 'link', label: t('clear them all'), act: 'clear' }), '.'] }
      : { title: t(this.o.words.none), say: t(this.o.words.start) });
    return kit.empty({ own: true, ...said, press: any ? undefined : { kind: 'primary', large: true, label: t(this.o.imp.reading() ? 'Reading the book…' : 'Load text'), act: 'load' } });
  }

  sortBy(k) {
    const s = this.s;
    s.sort = { k, d: s.sort.k === k ? -s.sort.d : (this.o.desc || []).includes(k) ? -1 : 1 };
    this.render();
  }

  render() { this.win.draw(); }

  // ─── The page ──────────────────────────────────────────────────────────────

  // Reading, the head carries the page's actions as one group; editing, it becomes a strip that says so and holds Done.
  pages() {
    const s = this.s, own = this.own(), r = own ? null : this.o.get(s.open);
    if (own) return { ...own, editing: s.editing };
    if (!r) { s.open = null; s.editing = false; return null; }
    const icon = (act, icon, title) => kit.press({ kind: 'icon', icon, title, act });
    const head = s.editing ? kit.editHead(r, 'edit') : kit.head({ name: r.name, sub: r.source || t('no source'), restore: this.o.restore && kit.restore('restore'),
      tools: [icon('edit', 'edit', 'Edit'), icon('dup-open', 'dup', 'Duplicate (Ctrl+D)'), kit.press({ kind: 'icon', danger: true, icon: 'trash', title: 'Delete (Del)', act: 'del-open' })], shut: icon('unpage', 'collapse', 'Close the page') });
    return { key: 'e' + this.id(r), editing: s.editing, part: kit.sheet({ head, page: this.o.body(r, s.editing) }), drawn: () => { this.o.mount(this.place, r); this.hook('drawn'); } };
  }

  // The page redraws only when what it shows changes, or typing in it would lose the caret.
  renderPage() { this.win.turn(); }

  // What the buttons of an entry's page do; a catalogue hears them with its page's typing.
  pageActs() {
    const open = () => [this.o.get(this.s.open)].filter(Boolean);
    return { edit: () => this.setEditing(!this.s.editing), 'dup-open': () => this.duplicate(open()), 'del-open': () => this.remove(open()), unpage: () => this.closePage() };
  }

  // ─── Actions ───────────────────────────────────────────────────────────────

  // An import opens its page and keeps NEW; the DM's own click on a row is what clears it.
  show(id, editing) {
    this.hook('leave');
    searchRecentAdd(this.o.recent + ':' + id);
    this.s.open = id;
    this.s.editing = !!editing;
    if (editing) this.hook('edit', true);
    this.win.record(this.o.histKey(this.o.get(id)));
    this.renderPage();
    this.hook('turned');
  }

  closePage() {
    this.hook('leave');
    this.s.open = null;
    this.s.editing = false;
    this.renderPage();
    this.hook('turned');
  }

  setEditing(on) {
    this.hook('edit', on);
    this.s.editing = on;
    this.renderPage();
  }

  // Opens the window straight on `id`'s page, so the list's first entry never lands in Back's history.
  openOn(id, editing) {
    if (!this.isOpen()) this.s.open = id;
    if (!this.o.setOpen(true)) return false;
    this.show(id, editing);
    return true;
  }

  // Opened with no page, it shows the list's first entry rather than an empty half; `bare` leaves it at that.
  opened(bare) {
    const first = !bare && !this.paged() && this.shown()[0];
    if (first) { this.s.open = this.id(first); this.win.record(this.o.histKey(first)); }
    this.renderPage();
  }

  closed() {
    this.hook('leave');
    this.s.picked.clear();
    this.s.editing = false;
  }

  // A new entry opens in edit mode with its name selected.
  created(id) { if (this.openOn(id, true)) kit.focus(this.place, 'name', true); }

  // New copies are picked, as Figma selects what it just duplicated; a single one opens instead.
  added(list) {
    const ids = list.map(r => this.id(r));
    if (!ids.length) return;
    this.s.picked.clear();
    ids.forEach(id => this.s.fresh.add(id));
    if (ids.length === 1) { this.show(ids[0]); return; }
    ids.forEach(id => this.s.picked.add(id));
    this.render();
  }

  // No question: the entries go to the Trash, under one toast whose Undo brings them back.
  async remove(list) {
    const names = list.map(r => r.name), back = list.length && await this.o.remove(list);
    if (!back) return;
    this.s.picked.clear();
    this.renderPage();
    this.backs.push(uiTrashed(this.hook('word', list) || this.o.recent, names, back));
  }

  pick(id, how) {
    const s = this.s, ids = this.list.map(r => this.id(r));
    if (how.shift && s.anchor && ids.includes(s.anchor)) {
      const [a, b] = [ids.indexOf(s.anchor), ids.indexOf(id)].sort((x, y) => x - y);
      ids.slice(a, b + 1).forEach(x => s.picked.add(x));
    } else if (how.ctrl || how.tick) {
      if (s.picked.has(id)) s.picked.delete(id); else s.picked.add(id);
      s.anchor = id;
    } else {
      s.anchor = id;
      s.fresh.delete(id);
      s.picked.clear();
      if (s.open !== id) { this.show(id); return; }
    }
    this.render();
  }

  pickAll() { this.shown().forEach(r => this.s.picked.add(this.id(r))); this.render(); }

  // An import landed: its row, or a book's rows, are marked NEW, and a single link's page opens so the DM sees what was
  // read, unless another page is open, which the DM may be editing. `had`: a link to one already in opens it.
  landed(id, fromList, had) {
    if (id && !had) [].concat(id).forEach(x => this.s.fresh.add(x));
    if (typeof id === 'string' && !fromList && (had || !this.s.open) && this.o.get(id)) this.show(id); else this.render();
  }

  // Entries an import added to the system not picked: the DM is told where they went.
  said(system, n) {
    if (n > 0 && gameSystemNow() !== gsClean(system)) kit.notice(t('Added to {system}: {n}', { system: gsLabel(system), n }));
  }

  // The DM picked another game system: the list follows it, and a page of the other system's entry closes with its picks.
  systemChanged() {
    if (!kit.has(this.place)) return;
    kit.menuShut();
    const s = this.s, other = id => { const r = this.o.get(id); return !!r && gsOf(r) !== gameSystemNow(); };
    this.followSystem();
    for (const id of [...s.picked]) if (other(id)) s.picked.delete(id);
    if (other(s.open)) this.closePage(); else this.render();
  }

  // ─── Keys and presses ──────────────────────────────────────────────────────

  // Esc steps back one thing per press: the picks, editing, the window.
  escape() {
    const s = this.s;
    if (s.picked.size) { s.picked.clear(); this.render(); }
    else if (s.editing) this.setEditing(false);
    else this.o.setOpen(false);
  }

  // Answers whether the key was its own alone.
  onKey(k) {
    if (k.ctrl && k.code === 'KeyA') { this.pickAll(); return true; }
    if (k.ctrl && k.code === 'KeyD') { this.duplicate(this.targets()); return true; }
    if (k.ctrl && k.code === 'KeyZ' && !k.shift) {
      const back = this.backs.filter(b => !b.used()).pop();
      if (back) back();
      return !!back;
    }
    // Editing, a Backspace that misses the text must not delete the page being typed into.
    if (k.code === 'Delete' || k.code === 'Backspace') { if (!this.s.editing) this.remove(this.targets()); } else this.hook('key', k);
    return false;
  }

  duplicate(list) { if (list.length) this.o.duplicate(list); }

  // A row's right click: on one of several ticked, for them all.
  menu(id, how) {
    const r = this.o.get(id);
    if (!r) return;
    const list = this.s.picked.has(id) ? this.picks() : [r];
    kit.menu((list.length > 1 ? [] : [{ label: 'Open', run: () => this.show(this.id(r)) }])
      .concat({ label: 'Duplicate', key: 'Ctrl+D', run: () => this.duplicate(list) }, { sep: true }, { label: 'Delete', key: 'Del', danger: true, run: () => this.remove(list) }), { x: how.x, y: how.y });
  }

  acts() {
    const s = this.s, imp = () => this.o.imp;
    return {
      new: (_, how) => catNewPress(this, how),
      load: (_, how) => (imp().job() ? catLoadMenu(this, how.from) : loadWindowOpen(how.from)),
      dup: () => this.duplicate(this.picks()), del: () => this.remove(this.picks()),
      tickAll: () => { if (s.picked.size) { s.picked.clear(); this.render(); } else this.pickAll(); },
      find: (_, { value }) => { s.f.q = value; this.render(); }, stay() {},
      filter: (k, how) => catFilterMenu(this, how.from, k), fold: (_, how) => catFoldMenu(this, how.from),
      more: () => { s.more = !s.more; this.render(); }, clear: () => { s.f = this.o.noFilter(s.f.system); this.render(); },
      retry: id => imp().retry(+id), drop: id => { imp().drop(+id); this.render(); },
      ...this.o.acts,
    };
  }

  // A step of Back or Forward: a page that is gone answers false and is stepped over.
  go(key) {
    if (this.hook('step', key)) return true;
    const r = this.o.find(key);
    if (r) this.show(this.id(r));
    return !!r;
  }
}
