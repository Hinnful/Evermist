'use strict';
// tableFilters.js — what stands over a long list: the bar with its filters and, while rows are ticked, what can be done with them; the
// menus the filters open, and one of ticks with grades; and a line for each thing still on its way into the list.

Object.assign(kit, {
  // The bar. tick: { name, on: true | 'part', title, act }; filters: parts; picks: { say, acts: press options } while something is
  // ticked, in their place; end: how much is shown. tight: a narrow bar, whose filters are folded away and whose acts are icons.
  tableBar: o => _kn(uiBarHtml({ kind: 'head', cls: 'bs-filters',
    tick: { on: o.tick.on, title: o.tick.title, attrs: _ka(o.tick) },
    html: o.picks ? `<span class="bs-acts"><span class="cnt on bs-picked">${_uiEsc(o.picks.say)}</span>${o.picks.acts.map(a => _kh(kit.press({ ...a, title: a.label, ...(o.tight && { label: undefined, kind: a.kind || 'tertiary' }) }))).join('')}</span>`
      : o.tight ? '' : _kh(_kbox('bs-fbtns', o.filters, { 'data-nobar': true })),
    end: o.picks && o.tight ? undefined : { cls: 'bs-shown', label: o.end } })),

  // A filter: its name, and what it is set to, lit while it is.
  filter: o => _kn(uiButtonHtml({ cls: 'bs-f', on: !!o.value, chevron: true, attrs: { 'data-filter': o.at, ..._ka(o) },
    html: _uiEsc(o.label) + (o.value ? ` <span class="v" data-no-i18n>${_uiEsc(o.value)}</span>` : '') })),


  // A thing on its way: what is done with it now (`idle`: it waits), or `why` it did not get in. acts: press options.
  workLine: o => _kn(uiRowHtml({ plate: true, still: true, two: !!o.why, err: !!o.why, none: !o.why, cls: 'bs-q',
    html: (o.why ? '' : _kh(kit.spinner({ idle: o.idle }))) + `<span class="nm">${_uiEsc(o.say)}${o.why ? `<small>${_uiEsc(o.why)}</small>` : ''}</span>`
      + (o.acts || []).map(a => _kh(kit.press({ kind: 'link', ...a }))).join('') })),

  // ── The menus of the filters ──
  // The filters folded under one button: show() answers them. No `k`: the list of a filter opened from here hangs from that button
  // too, so its next press closes either.
  filtersMenu(from, { show, acts }) {
    const m = _tfMenu(from, { cls: 'bs-pop bs-fold', acts, draw: () => _kbox('bs-folded', show()) });
    return Object.freeze({ draw: m.draw });
  },

  // A list of values ticked one by one. o: k, what it is; rows() [{ value, label, none: it stands for no value, count, on, late: of a
  // group of its own, after the others }]; find, the words of a search over a longer list; sub, a line over it; toggle(value), all(), none().
  picksMenu(from, o) {
    let query = '';
    const row = r => uiMenuRowHtml({ tag: 'div', check: false, icon: uiTickHtml({ on: r.on, mark: true }), html: r.none ? uiIcon('blank', 12) : _uiEsc(r.label), keyHtml: String(r.count), attrs: _ka({ act: 'toggle', at: r.value }) });
    const rows = () => { const has = uiFind(query); return o.rows().filter(r => has(r.label)).map((r, i, all) => (r.late && i && !all[i - 1].late ? uiSepHtml() : '') + row(r)).join('') || uiNoMatchHtml(); };
    const head = () => _kh(o.find ? kit.search({ name: 'picks-find', value: query, ph: o.find, act: 'find', does: { enter: 'stay' } }) : kit.press({ label: 'Select all', act: 'all' })) + _tfClear();
    const m = _tfMenu(from, { k: o.k, kind: 'flush', cls: 'bs-pop' + (o.find ? ' bs-pop-tall' : ''),
      draw: () => _tfFlush({ head: head(), sub: o.sub, rows: { attrs: { 'data-no-i18n': true }, html: rows() } }),
      acts: { stay() {}, find: (_, { value }) => { query = value; m.draw(); }, toggle: v => { o.toggle(v); m.draw(); }, all: () => { o.all(); m.draw(); }, none: () => { o.none(); uiMenuClose(); } } });
    if (o.find) kit.keysTo('picks-find');
  },

  // Values ticked one by one under headings, a ticked one with its grade from 1 to `grades` beside it. o: find, the words of its search; groups()
  // [{ title, rows: [{ value, label, on, grade: none for one that has no grades }] }]; toggle(value), grade(value, n).
  gradesMenu(from, o) {
    let query = '';
    const row = r => uiMenuRowHtml({ tag: 'div', check: false, icon: uiTickHtml({ on: r.on, mark: true }), label: r.label, attrs: _ka({ act: 'toggle', at: r.value, key: r.value }),
      end: r.grade ? uiWellHtml(Array.from({ length: o.grades }, (_, i) => ({ label: String(i + 1), on: i + 1 === r.grade, attrs: _ka({ act: 'grade', at: (i + 1) + ' ' + r.value }) })), { dense: true }) : '' });
    // A tick puts the keys' light out, so the next Enter shuts the menu.
    const again = () => { m.el.querySelectorAll('.hot').forEach(x => x.classList.remove('hot')); m.draw(); };
    const m = _tfMenu(from, { cls: 'grades-menu', how: { gap: 4, enter: true }, draw: () => {
      const has = uiFind(query), groups = o.groups().map(g => ({ ...g, rows: g.rows.filter(r => has(r.label)) })).filter(g => g.rows.length);
      return [_kn('<div class="grades-find">' + uiFieldHtml({ ph: o.find, attrs: _kitTypes({ value: query, does: { type: 'find', enter: 'stay' } }) }) + '</div>'),
        _kn(groups.map(g => uiLabelledHtml({ label: g.title, html: '<div>' + g.rows.map(row).join('') + '</div>' })).join(uiSepHtml()) || uiNoMatchHtml())];
    }, acts: { stay() {}, find: (_, { value }) => { query = value; m.draw(); }, toggle: v => { o.toggle(v); again(); }, grade: at => { o.grade(at.slice(at.indexOf(' ') + 1), +at.split(' ')[0]); again(); } } });
  },

  // A range between two values. o: k, label, from and to: { value, say: the words of no end }, steps: [[value, words]], set(end, value), none().
  rangeMenu(from, o) {
    const pick = (at, x) => uiSelectHtml({ value: x.value, attrs: _ka({ act: 'set', at }), options: [['', _kt(x.say)], ...o.steps] });
    _tfMenu(from, { k: o.k, kind: 'flush', cls: 'bs-pop', draw: () => _tfFlush({ head: uiSubHtml({ label: o.label }) + _tfClear(),
      rows: { cls: 'range', html: pick(0, o.from) + uiNoteHtml({ kind: 'line', label: _kt('to') }) + pick(1, o.to) } }),
    acts: { set: (at, { value }) => o.set(+at, value), none: () => { o.none(); uiMenuClose(); } } });
  },
});

const _tfClear = () => _kh(kit.press({ kind: 'tertiary', dense: true, icon: 'reset', label: 'Clear', act: 'none' }));
const _tfFlush = o => _kn(_uiNode(uiMenuHtml(o)).innerHTML);

// A menu whose inside is drawn again while it stands open.
function _tfMenu(from, { k, kind, cls, draw, acts, how }) {
  const el = _uiNode(uiMenuHtml({ kind, cls })), at = { el, draw: () => _kitDraw(el, draw()) };
  _kitScreen(el, { acts });
  at.draw();
  uiMenuShow(el, _kitFrom(from), { k, gap: 6, ...how });
  return at;
}
