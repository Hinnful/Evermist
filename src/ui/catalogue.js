'use strict';
// catalogue.js — the window a catalogue of the campaign shows in, over a free window (ui/freeWindow.js): the list with
// its search, filter buttons, ticks, Shift-ranges and sort, the import bar and its queue, New, Duplicate, Delete, the page
// beside the list with Edit and Done, the keys and Esc's steps. Its menus are ui/catalogueMenus.js.
// In the window's own px. A page needs 300 beside a list, or its stat boxes scroll sideways. Pathfinder's filter row holds one filter more, about 110 px; it folds that much sooner.
const CAT_WIDE = 860, CAT_WIDE_PF2 = 970, CAT_PAGE_MIN = 300;

// The free window with three widths: wide keeps the header's search and the filter row across the window, medium moves
// the search into the list's top and folds the filters, narrow or the list hidden shows the page alone.
// `opts` is the shell's and `wideAt()`, the width the wide class starts at.
class CatalogueWindow extends FreeWindow {
  // Answers whether the width class changed, so the table redraws its columns. `paged` while a page shows beside the
  // list, `filtered` lights the folded filters' button.
  widths(paged, filtered) {
    const w = this.el(), width = w.offsetWidth, $ = id => this.$(id);
    const move = (node, parent, before) => { if (node && node.parentNode !== parent) parent.insertBefore(node, before || null); };
    const mode = paged && (this.listHidden() || width - this.listWidth('medium') < CAT_PAGE_MIN) ? 'narrow' : width >= this.o.wideAt() ? 'wide' : 'medium';
    const changed = mode !== this.s.mode;
    this.s.mode = mode;
    for (const m of ['wide', 'medium', 'narrow']) w.classList.toggle('w-' + m, m === mode);
    const list = $('list'), table = $('table'), find = list.querySelector('.ui-side-find'), wide = mode === 'wide';
    move($('search').closest('label'), wide ? $('hslot') : find, wide ? null : find.firstChild);
    for (const node of [w.querySelector('.bs-filters'), $('queue')]) move(node, wide ? $('top') : list, wide ? null : table);
    list.style.width = paged && mode !== 'narrow' ? this.listWidth(mode) + 'px' : '';
    const btn = $('list-btn'), shown = mode !== 'narrow';
    btn.classList.toggle('on', shown);
    btn.title = t(shown ? 'Hide the list' : 'Show the list');
    uiDisable(btn, !paged && 'Open a page to hide the list');
    $('fold').classList.toggle('on', filtered);
    // Medium turns the picked rows' actions into lone icons, with no plate at rest.
    for (const b of w.querySelectorAll('.bs-acts .ui-btn')) {
      b.classList.toggle('icon-only', mode === 'medium');
      if (!b.classList.contains('danger')) b.classList.toggle('tertiary', mode === 'medium');
    }
    return changed;
  }

  // The link queue takes at most 30% of the window's height, ended under the last row that fits whole, never through one.
  queueFit() {
    const q = this.$('queue'), cap = this.el().clientHeight * 0.3;
    q.style.maxHeight = '';
    if (q.offsetHeight <= cap) return;
    // A scroll box's bottom padding scrolls with its rows, so the cap ends at the next row's margin, not its padding.
    const cs = getComputedStyle(q), end = parseFloat(cs.borderBottomWidth);
    let fit = 0;
    for (const r of q.children) {
      const bottom = r.offsetTop - q.offsetTop + r.offsetHeight + parseFloat(getComputedStyle(r).marginBottom);
      if (bottom + end > cap && fit) break;
      fit = bottom;
    }
    q.style.maxHeight = fit + end + 'px';
  }

  // The crumbs as plain names: none of them opens anything.
  names(list) { this.crumbs(list.map(name => ({ name }))); }
}

const _catMinus = v => String(v).replace('-', '−');
const _catQRow = (html, err) => uiRowHtml({ plate: true, still: true, two: err, err, none: !err, cls: 'bs-q', html });
const _catQAct = (act, q, label) => uiButtonHtml({ kind: 'link', label: t(label), attrs: { 'data-q': act, 'data-qid': q.id } });

// Editing, the head's strip says how to edit, and the name and the source in it are values too.
function catEditHead(r, attr) {
  return uiPageHeadHtml({ editing: { word: t('Editing'), hint: t('Click a value to change it') }, name: _cbEd('name', r.name, 'Name'), sub: _cbEd('source', r.source, 'no source'),
    end: uiButtonHtml({ kind: 'primary', icon: 'check', label: 'Done', attrs: { [attr]: 'edit' } }) });
}

// `o` holds what is a catalogue's own. Always there: win, words, setOpen(on), idKey,
// recent (search.js's kind); all(system), get(id), histKey(r) and find(key); cols(system) as [key, title, class], rank the
// column medium keeps beside the name, aside the one a page hides, cell(r, k); filters(system), noFilter(system),
// filtered(f), matches(r, f), sorted(list, k, d), options(list, f, k), filterName(F), valueName(F, v); body(r, editing),
// mount(page, r); create(), duplicate(list), remove(list) answering what shows its toast; imp, the import.
class Catalogue {
  // Where a catalogue has them: state; desc, the columns whose first press sorts downward; range(F), acts, tools(), newRows(),
  // empty(q, any), key(e, mod), act(name, button); own() a page that is no entry ({ key, draw(page), names }); step(key) of
  // the history that is no entry's; leave() before a page goes, edit(on), drawn(page), fit(page), and turned() after the
  // DM opened or closed a page.
  constructor(o) {
    this.o = o;
    this.win = o.win;
    this.backs = [];   // the Undo of each delete, for Ctrl+Z
    this.s = Object.assign({ f: o.noFilter(), more: false, sort: { k: 'name', d: 1 }, picked: new Set(), anchor: null, open: null,
      editing: false, importing: false, fresh: new Set() }, o.state);
  }

  el(id) { return this.win.$(id); }
  hook(name, ...a) { return this.o[name] ? this.o[name](...a) : undefined; }
  isOpen() { return this.win.isOpen(); }
  // A page being typed in is never redrawn under the DM.
  typing() { return this.isOpen() && (this.s.editing || this.el('page').contains(document.activeElement)); }
  id(r) { return r[this.o.idKey]; }
  own() { return this.hook('own') || null; }
  paged() { return !!this.s.open || !!this.own(); }
  wideAt() { return this.s.f.system === GS_PF2 ? CAT_WIDE_PF2 : CAT_WIDE; }

  // The list holds the game system picked in Settings; a page opened from elsewhere shows any.
  all() { return this.o.all(gameSystemNow()); }
  // The filters are the picked system's; another system's picks never carry over, only the name search does.
  followSystem() {
    if (this.s.f.system !== gameSystemNow()) this.s.f = Object.assign(this.o.noFilter(gameSystemNow()), { q: this.s.f.q });
  }
  shown() {
    this.followSystem();
    return this.o.sorted(this.all().filter(r => this.o.matches(r, this.s.f)), this.s.sort.k, this.s.sort.d);
  }
  // The picked entries, or else the one whose page is open.
  picks() { return [...this.s.picked].map(id => this.o.get(id)).filter(Boolean); }
  targets() {
    if (this.own()) return [];
    return this.s.picked.size ? this.picks() : [this.o.get(this.s.open)].filter(Boolean);
  }

  // ─── The list ──────────────────────────────────────────────────────────────

  filters() { return this.o.filters(this.s.f.system); }
  narrowed() { return this.o.filtered(Object.assign({}, this.s.f, { q: '' })); }

  filterButton(F) {
    const v = this.s.f[F.k];
    let val = '';
    if (F.range) {
      const steps = this.o.range(F).steps, [lo, hi] = v;
      if (lo !== null || hi !== null) val = `${_catMinus(lo === null ? steps[0] : lo)}–${_catMinus(hi === null ? steps[steps.length - 1] : hi)}`;
    } else val = v.length === 1 ? this.o.valueName(F, v[0]) : v.length ? String(v.length) : '';
    return uiButtonHtml({ cls: 'bs-f', on: !!val, chevron: true, attrs: { 'data-filter': F.k },
      html: _uiEsc(this.o.filterName(F)) + (val ? ` <span class="v" data-no-i18n>${_uiEsc(val)}</span>` : '') });
  }

  // The buttons of the bar and, folded, of the list under its one button.
  filterRow(clear) {
    const all = this.filters(), link = (a, word) => uiButtonHtml({ kind: 'link', label: t(word), attrs: { 'data-a': a } });
    return all.filter(F => !F.more || this.s.more).map(F => this.filterButton(F)).join('')
      + (all.some(F => F.more) ? link('more', this.s.more ? 'Fewer filters' : 'More filters') : '')
      + (clear ? link('clear', 'Clear all') : '');
  }

  // A link in the queue is a plate row: a spinner, what it reads, the way out; a failed one says why in red.
  queueHtml() {
    const { queue, reading } = this.o.imp, book = reading();
    const read = (host, idle, act) => _catQRow(`<span class="ui-spin ${idle ? 'idle' : ''}"></span>
      <span class="nm">${t(idle ? 'Waiting: {host}…' : 'Reading {host}…', { host: _uiEsc(host) })}</span>${act}`);
    return (book ? read(book, false, '') : '') + queue.map(q => (q.state === 'failed'
      ? _catQRow(`<span class="nm">${_uiEsc(q.name ? q.name + ' · ' + q.url : q.url)}<small>${_uiEsc(t(q.why))}</small></span>
        ${_catQAct('retry', q, 'Retry')}${_catQAct('drop', q, 'Remove')}`, true)
      : read(q.host, q.state === 'waiting', _catQAct('drop', q, 'Cancel')))).join('');
  }

  // While a list or a book is read, Import (label and icon forms) shows a spinner, and a list's count.
  importButtons() {
    const job = this.o.imp.job(), spin = !!job || !!this.o.imp.reading(), panel = this.el('panel'), lb = panel.querySelector('.bsw-lb[data-a="import"]');
    const say = job ? t('Import {at} of {total}', { at: job.at, total: job.total }) : t('Import');
    if (lb.dataset.say === say + spin) return;
    lb.dataset.say = say + spin;
    lb.innerHTML = `${spin ? '<span class="ui-spin"></span>' : ''}<span>${_uiEsc(say)}</span><span class="ui-chev"></span>`;
    const ic = panel.querySelector('.bsw-ic[data-a="import"]');
    ic.innerHTML = spin ? '<span class="ui-spin"></span>' : uiIcon('download');
    ic.title = say;
  }

  // Wide shows every column, all but `aside` beside a page; medium the rank and the name.
  cols() {
    const cols = this.o.cols(this.s.f.system);
    if (this.win.mode() !== 'wide') return cols.filter(c => c[0] === this.o.rank || c[0] === 'name');
    return this.paged() ? cols.filter(c => c[0] !== this.o.aside) : cols;
  }

  cell(r, [k, , cls]) {
    const td = (kind, html, status) => uiCellHtml({ tag: 'td', kind, html, status, words: k !== this.o.rank });
    if (k === 'name') return td('nm', _uiEsc(r.name), this.s.fresh.has(this.id(r)) && { kind: 'on', cls: 'bs-new', label: this.o.words.fresh() });
    return k === 'source' ? td(['dim', 'src'], _uiEsc(r.source || '')) : td(cls, this.o.cell(r, k));
  }

  tableHtml(list) {
    const s = this.s;
    if (!list.length) {
      const any = this.all().length > 0;
      const o = this.hook('empty', s.f.q.trim(), any) || (any
        ? { html: `${_uiEsc(t('Loosen a filter, or'))} ${uiButtonHtml({ kind: 'link', label: t('clear them all'), attrs: { 'data-a': 'clear' } })}.` }
        : { title: t(this.o.words.none), label: t(this.o.words.start) });
      return (o.title ? uiEmptyHtml : uiNoMatchHtml)(Object.assign({ attrs: { 'data-no-i18n': true } }, o));
    }
    const cols = this.cols();
    // The arrow is an icon after the title, pointing up while the sort ascends.
    const arrow = k => (s.sort.k === k ? `<span class="ar${s.sort.d > 0 ? '' : ' dn'}">${uiIcon('open', 12)}</span>` : '');
    const row = r => {
      const id = this.id(r), on = s.picked.has(id);
      return uiTrowHtml({ tag: 'tr', kind: [].concat(on ? 'sel' : [], s.open === id ? 'open' : []), attrs: { 'data-id': id },
        html: uiCellHtml({ tag: 'td', kind: 'tick', html: uiTickHtml({ on, attrs: { 'data-tick': id, tabindex: '-1' } }) }) + cols.map(c => this.cell(r, c)).join('') });
    };
    return `<table class="bs-t"><thead data-no-i18n>${uiTrowHtml({ tag: 'tr', kind: 'head', html: uiCellHtml({ tag: 'th', kind: 'head tick' }) +
      cols.map(([k, l, c]) => uiCellHtml({ tag: 'th', kind: 'head sort', cls: c, attrs: { 'data-sort': k }, html: _uiEsc(t(l)) + arrow(k) })).join('') })}</thead>
    <tbody data-no-i18n>${list.map(row).join('')}</tbody></table>`;
  }

  // Answers whether the width class changed, so the table redraws its columns.
  layOut() {
    const changed = this.win.widths(this.paged(), this.narrowed());
    this.hook('fit', this.el('page'));
    return changed;
  }

  render() {
    if (!this.isOpen()) return;
    const s = this.s, panel = this.el('panel'), get = this.o.get;
    this.followSystem();
    // An id comes free when its entry goes, and the next entry can take it; nothing may carry over.
    for (const set of [s.picked, s.fresh]) for (const id of set) if (!get(id)) set.delete(id);
    if (s.open && !get(s.open)) { s.open = null; s.editing = false; }
    const list = this.shown(), n = s.picked.size;
    panel.classList.toggle('selecting', n > 0);
    panel.classList.toggle('paged', this.paged());
    this.el('list').classList.toggle('whole', !this.paged());
    this.layOut();
    panel.querySelector('.bs-picked').textContent = t('{n} selected', { n });
    const tick = this.el('tickall'), all = !!list.length && list.every(r => s.picked.has(this.id(r)));
    uiTickSet(tick, all ? true : n ? 'part' : false);
    tick.title = n ? t('Clear the selection') : t('Select all');
    panel.querySelector('.bs-importbar').style.display = s.importing ? '' : 'none';
    panel.querySelector('.bs-fbtns').innerHTML = this.filterRow(this.o.filtered(s.f));
    panel.querySelector('.bs-shown').textContent = t(this.o.words.shown, { shown: list.length, all: this.all().length, system: gsLabel(gameSystemNow()) });
    const queue = this.el('queue');
    queue.innerHTML = this.queueHtml();
    queue.style.display = queue.firstChild ? '' : 'none';
    this.win.queueFit();
    this.importButtons();
    const table = this.el('table'), top = table.scrollTop;
    if (!uiTickKeep(table, () => { table.innerHTML = this.tableHtml(list); })) panel.focus();
    table.scrollTop = top;
  }

  // ─── The page ──────────────────────────────────────────────────────────────

  // Reading, the head carries the page's actions as one group; editing, it becomes a strip that says so and holds Done.
  pageHtml(r) {
    const ed = this.s.editing, icon = (a, svg, title, cls = '') => uiButtonHtml({ kind: 'icon', cls, icon: svg, title, attrs: { 'data-a': a } });
    const head = ed ? catEditHead(r, 'data-a') : uiPageHeadHtml({ name: _uiEsc(r.name), sub: _uiEsc(r.source || t('no source')),
      end: `${this.hook('tools') || ''}<div class="bs-tools">${icon('edit', uiIcon('edit'), 'Edit')}${icon('dup-open', uiIcon('dup'), 'Duplicate (Ctrl+D)')}${icon('del-open', uiIcon('trash'), 'Delete (Del)', 'danger')}</div>`,
      shut: icon('unpage', uiIcon('collapse'), 'Close the page') });
    return `${head}<div class="bs-page-body">${this.o.body(r, ed)}</div>`;
  }

  // The page redraws only when what it shows changes, or typing in it would lose the caret.
  renderPage() {
    if (!this.isOpen()) return;
    const s = this.s, page = this.el('page'), own = this.own(), r = own ? null : this.o.get(s.open);
    if (!own && !r) { s.open = null; s.editing = false; }
    const held = this.holdPlace(page), key = own ? own.key : r ? 'e' + this.id(r) : '';
    if (own) own.draw(page);
    else { page.innerHTML = r ? this.pageHtml(r) : ''; if (r) this.o.mount(page, r); }
    this.hook('drawn', page);
    page.dataset.key = key;
    page.dataset.mode = s.editing ? 'edit' : 'read';
    page.style.display = key ? '' : 'none';
    this.win.names(own ? own.names : [t(this.o.words.title)].concat(r ? [r.name] : []));
    this.render();
    if (key && held && held.key === key) this.keepPlace(page, held);
  }

  // What the DM is reading: the scroll, and where on screen the section at the top of the view stands, with those after
  // it in case the other mode has no such section. One that starts in the lower half is not the one being read.
  holdPlace(page) {
    const body = page.querySelector('.bs-page-body');
    if (!body) return null;
    const view = body.getBoundingClientRect(), secs = [];
    if (body.scrollTop) {
      for (const sec of body.querySelectorAll('[data-fold]')) {
        const r = sec.getBoundingClientRect();
        if (r.bottom > view.top + 1 && (secs.length || r.top < view.top + view.height / 2)) secs.push({ k: sec.dataset.fold, y: r.top });
      }
    }
    return { key: page.dataset.key, mode: page.dataset.mode, top: body.scrollTop, secs };
  }

  // The same page drawn again keeps its scroll; edit turned on or off adds and drops fields, so the section keeps its
  // place on screen instead.
  keepPlace(page, held) {
    const body = page.querySelector('.bs-page-body');
    body.scrollTop = held.top;
    if (held.mode === page.dataset.mode) return;
    for (const { k, y } of held.secs) {
      const sec = body.querySelector(`[data-fold="${k}"]`);
      if (!sec) continue;
      const off = () => (sec.getBoundingClientRect().top - y) / uiZoom();
      body.scrollTop += off();
      // Near its end the new page can be too short to scroll that far: blank room under it makes up the rest.
      if (off() > 0.5) { body.style.setProperty('--page-tall', body.scrollHeight + Math.ceil(off()) + 'px'); body.scrollTop += off(); }
      return;
    }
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
  created(id) {
    const name = this.openOn(id, true) && this.el('page').querySelector('.bs-page-head [data-p="name"]');
    if (!name) return;
    name.focus();
    document.getSelection().selectAllChildren(name);
  }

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
    this.backs.push(uiTrashed(this.o.recent, names, back));
  }

  pick(id, e) {
    const s = this.s, ids = [...this.el('table').querySelectorAll('tbody tr')].map(r => r.dataset.id);
    if (e.shiftKey && s.anchor && ids.includes(s.anchor)) {
      const [a, b] = [ids.indexOf(s.anchor), ids.indexOf(id)].sort((x, y) => x - y);
      ids.slice(a, b + 1).forEach(x => s.picked.add(x));
    } else if (e.ctrlKey || e.metaKey || e.target.closest('[data-tick]')) {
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

  openLinks() {
    this.s.importing = true;
    this.render();
    this.el('links').focus();
  }

  // One link a line; a line that is not a link fails on its own row, whole.
  startImport() {
    const field = this.el('links'), links = field.value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!links.length) return;
    field.value = '';
    this.s.importing = false;
    this.o.imp.links(links);
  }

  // An import landed: its row, or a book's rows, are marked NEW, and a single link's page opens so the DM sees what was
  // read, unless another page is open, which the DM may be editing. `had`: a link to one already in opens it.
  landed(id, fromList, had) {
    if (id && !had) [].concat(id).forEach(x => this.s.fresh.add(x));
    if (typeof id === 'string' && !fromList && (had || !this.s.open) && this.o.get(id)) this.show(id); else this.render();
  }

  // Entries an import added to the system not picked: the DM is told where they went.
  said(system, n) {
    if (n > 0 && gameSystemNow() !== gsClean(system)) noticeToast(t('Added to {system}: {n}', { system: gsLabel(system), n }));
  }

  // The DM picked another game system: the list follows it, and a page of the other system's entry closes with its picks.
  systemChanged() {
    if (!this.el('panel')) return;
    uiMenuClose();
    catNewButton(this);
    const s = this.s, other = id => { const r = this.o.get(id); return !!r && gsOf(r) !== gameSystemNow(); };
    this.followSystem();
    for (const id of [...s.picked]) if (other(id)) s.picked.delete(id);
    if (other(s.open)) this.closePage(); else this.render();
  }

  toggleList() {
    const shown = this.win.mode() !== 'narrow';
    if (shown) this.s.picked.clear();
    this.win.toggleList(this.win.mode(), shown);
    this.render();
  }

  // ─── Keys and clicks ───────────────────────────────────────────────────────

  // Esc steps back one thing per press: the import, the picks, editing, the window.
  escape() {
    const s = this.s;
    if (s.importing) { s.importing = false; this.render(); }
    else if (s.picked.size) { s.picked.clear(); this.render(); }
    else if (s.editing) this.setEditing(false);
    else this.o.setOpen(false);
  }

  onKey(e) {
    if (uiTyping(e.target)) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.code === 'KeyA') { e.preventDefault(); this.pickAll(); }
    else if (mod && e.code === 'KeyD') { e.preventDefault(); this.duplicate(this.targets()); }
    else if (mod && e.code === 'KeyZ' && !e.shiftKey) { const back = this.backs.filter(b => !b.used()).pop(); if (back) { e.preventDefault(); back(); } }
    // Editing, a Backspace that misses the text must not delete the page being typed into.
    else if (e.code === 'Delete' || e.code === 'Backspace') { if (!this.s.editing) this.remove(this.targets()); }
    else this.hook('key', e, mod);
  }

  duplicate(list) { if (list.length) this.o.duplicate(list); }

  onClick(e) {
    const s = this.s, tg = e.target, a = tg.closest('[data-a]'), open = () => [this.o.get(s.open)].filter(Boolean);
    if (a) return this.onAct(a.dataset.a, a, e, open);
    if (tg.closest('#' + this.el('tickall').id)) { if (!s.picked.size) return this.pickAll(); s.picked.clear(); return this.render(); }
    const q = tg.closest('[data-q]');
    if (q) return q.dataset.q === 'retry' ? this.o.imp.retry(+q.dataset.qid) : (this.o.imp.drop(+q.dataset.qid), this.render());
    const f = tg.closest('.bs-fbtns [data-filter]');
    if (f) return catFilterPop(this, () => this.el('panel').querySelector(`.bs-fbtns [data-filter="${f.dataset.filter}"]`), f.dataset.filter);
    const th = tg.closest('[data-sort]');
    if (th) {
      const k = th.dataset.sort;
      s.sort = { k, d: s.sort.k === k ? -s.sort.d : (this.o.desc || []).includes(k) ? -1 : 1 };
      return this.render();
    }
    const row = tg.closest('.bsw-table tbody tr');
    if (row) this.pick(row.dataset.id, e);
  }

  // A row's right click: on one of several ticked, for them all.
  onMenu(e) {
    const row = e.target.closest('.bsw-table tbody tr'), r = row && this.o.get(row.dataset.id), s = this.s;
    if (!r) return;
    e.preventDefault();
    const list = s.picked.has(row.dataset.id) ? this.picks() : [r];
    uiMenuOpen({ x: e.clientX, y: e.clientY }, (list.length > 1 ? [] : [{ label: 'Open', run: () => this.show(this.id(r)) }])
      .concat({ label: 'Duplicate', key: 'Ctrl+D', run: () => this.duplicate(list) }, { sep: true }, { label: 'Delete', key: 'Del', danger: true, run: () => this.remove(list) }));
  }

  onAct(act, a, e, open) {
    const s = this.s;
    switch (act) {
      case 'close': return this.o.setOpen(false);
      case 'new': return catNewPress(this, a, e);
      case 'import': return catImportMenu(this, a);
      case 'import-links': return this.openLinks();
      case 'go': return this.startImport();
      case 'no-import': s.importing = false; return this.render();
      case 'dup': return this.duplicate(this.picks());
      case 'dup-open': return this.duplicate(open());
      case 'del': return this.remove(this.picks());
      case 'del-open': return this.remove(open());
      case 'edit': return this.setEditing(!s.editing);
      case 'unpage': return this.closePage();
      case 'more': s.more = !s.more; return this.render();
      case 'clear': s.f = this.o.noFilter(s.f.system); this.el('search').value = ''; return this.render();
      default: return this.hook('act', act, a);
    }
  }

  // A step of Back or Forward: a page that is gone answers false and is stepped over.
  go(key) {
    if (this.hook('step', key)) return true;
    const r = this.o.find(key);
    if (r) this.show(this.id(r));
    return !!r;
  }

  // ─── Wiring ────────────────────────────────────────────────────────────────

  build() {
    const p = this.win.o.p, w = this.o.words;
    const ic = (a, svg, title) => uiButtonHtml({ kind: 'icon', cls: 'bsw-ic', icon: svg, title, attrs: { 'data-a': a } });
    const act = (a, icon, label, kind) => uiButtonHtml({ kind, icon, label, title: label, attrs: { 'data-a': a } });
    const inner = this.win.html(`<span class="bsw-hslot" id="${p}-hslot"></span>
      ${uiButtonHtml({ cls: 'bsw-lb', label: '', attrs: { 'data-a': 'new' } })}
      ${uiButtonHtml({ kind: 'primary', cls: 'bsw-lb', label: 'Import', chevron: true, attrs: { 'data-a': 'import' } })}
      ${ic('new', uiIcon('plus'), w.add)}${ic('import', uiIcon('download'), 'Import')}`,
    `${uiBarHtml({ kind: 'head', cls: 'bs-importbar', html: `${uiTextHtml({ tag: 'textarea', id: p + '-links', ph: w.paste })}
      <div class="col two">${uiButtonHtml({ kind: 'primary', label: 'Import', attrs: { 'data-a': 'go' } })}${uiButtonHtml({ label: 'Cancel', attrs: { 'data-a': 'no-import' } })}</div>` })}
    <div class="bsw-top" id="${p}-top">
    ${uiBarHtml({ kind: 'head', cls: 'bs-filters', tick: { id: p + '-tickall' }, html: `<span class="bs-fbtns" data-nobar></span>
      <span class="bs-acts"><span class="cnt on bs-picked"></span>${act('dup', 'dup', 'Duplicate')}${this.o.acts || ''}${act('del', 'trash', 'Delete', 'danger')}</span>`,
    end: { cls: 'bs-shown' } })}
    ${uiBarHtml({ kind: 'head rows', id: p + '-queue', cls: 'bs-queue', attrs: { style: 'display:none' } })}</div>
    <input type="file" id="${p}-file" accept="${this.o.imp.accept}" hidden>`,
    { find: uiSearchHtml({ id: p + '-search', ph: 'Search by name', cls: 'sm-field' }) + uiButtonHtml({ kind: 'icon', icon: 'filter', title: 'Filters', attrs: { id: p + '-fold' } }),
      rows: `<div id="${p}-table" class="bsw-table"></div>` },
    `<div id="${p}-page" class="bsw-page" style="display:none"></div>`);
    const panel = _uiNode(uiWinHtml({ id: p + '-panel', kind: 'free', cls: 'bsw', attrs: { hidden: true }, html: inner }));
    document.body.appendChild(panel);
    catNewButton(this);
    this.wire(panel);
  }

  wire(panel) {
    this.win.init(key => this.go(key), () => this.layOut(), () => this.render());
    this.el('list-btn').addEventListener('click', () => this.toggleList());
    this.el('fold').addEventListener('click', () => catFoldPop(this));
    document.getElementById(this.win.o.rail).addEventListener('click', () => this.o.setOpen(fwWanted(panel)));
    panel.addEventListener('mousedown', e => {
      // The map's own handlers listen on the document; nothing pressed in here is theirs.
      e.stopPropagation();
      // Shift+click picks a range; without this the browser selects the text between.
      if (e.shiftKey && e.target.closest('tbody tr')) e.preventDefault();
      // Keys go to the window, not to the map, whatever was clicked inside it.
      if (!e.target.closest('input, textarea, select, button, [contenteditable]')) setTimeout(() => panel.focus());
    });
    // Only from inside the window: a key on the map or anywhere else is never the catalogue's.
    fwEscape(panel, () => this.escape());
    fwKeepKeys(panel);
    panel.addEventListener('keydown', e => { this.onKey(e); e.stopPropagation(); });
    panel.addEventListener('click', e => this.onClick(e));
    panel.addEventListener('contextmenu', e => this.onMenu(e));
    uiSearchWire(this.el('search'), q => { this.s.f.q = q; this.render(); });
    // Enter is the next link's line, and with Ctrl it starts the import.
    uiFieldWire(this.el('links'), { keys: e => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && (this.startImport(), true) });
    this.el('file').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      if (/\.pdf$/i.test(file.name) && this.o.imp.reading()) noticeToast(t('A book is already being read. Try again when it is done.')); else this.o.imp.file(file);
    });
  }
}
