'use strict';
// table.js — `kit.table`: a long list as a table: titles that sort it, rows that are ticked, picked and right-clicked, and in place of
// them all what a list with nothing in it says. ⚠ A few books are thousands of rows, so it draws _TABLE_ROWS of them, and as many again
// as the scroll nears its end.

const _TABLE_ROWS = 150;

const _tbCell = o => uiCellHtml({ tag: 'td', ...o });
// A cell: { kind: 'nm' the name, 'num', 'dim', 'src'; x: words, or parts; status: a word after them }. A row found by its text rather
// than its name has `found` instead of the name's status: { pre, hit, post }, the words round the find, under the name.
function _tbCellHtml(c, found) {
  if (c.kind === 'nm' && found) return _tbCell({ kind: ['nm', 'found'], html: _kh(c.x) + (found.hit ? uiNoteHtml({ tag: 'div', cls: 'bs-said', html: `${_uiEsc(found.pre)}<b>${_uiEsc(found.hit)}</b>${_uiEsc(found.post)}` }) : '') });
  return _tbCell({ kind: c.kind, html: _kh(c.x), status: c.status && { kind: 'on', cls: 'bs-new', label: c.status }, words: typeof c.x !== 'object' && !found });
}

// A row: { key, on: ticked, open: its page is shown beside, cells, found }; over: the words of a line that stands before it.
function _tbRowHtml(r) {
  return (r.over ? uiTrowHtml({ tag: 'tr', cls: 'bs-intext', attrs: { 'data-key': 'over' }, html: _tbCell({ kind: 'dim', html: _uiEsc(r.over), attrs: { colspan: r.cells.length + 1 } }) }) : '')
    + uiTrowHtml({ tag: 'tr', kind: [].concat(r.on ? 'sel' : [], r.open ? 'open' : []), attrs: { 'data-id': r.key, 'data-key': 'row:' + r.key },
      html: _tbCell({ kind: 'tick', html: uiTickHtml({ on: r.on, attrs: { 'data-tick': r.key, tabindex: '-1' } }) }) + r.cells.map(c => _tbCellHtml(c, r.found)).join('') });
}

// The arrow is an icon after the title, pointing up while the sort ascends.
const _tbArrow = up => `<span class="ar${up ? '' : ' dn'}">${uiIcon('open', 12)}</span>`;
const _tbHeads = (heads, sort) => uiTrowHtml({ tag: 'tr', kind: 'head', html: uiCellHtml({ tag: 'th', kind: 'head tick' })
  + heads.map(h => uiCellHtml({ tag: 'th', kind: 'head sort', cls: h.kind, attrs: { 'data-sort': h.key }, html: _uiEsc(h.label) + (sort.key === h.key ? _tbArrow(sort.up) : '') })).join('') });

// A thing in a cell, as wide as two digits at least: what an entry is ranked by.
kit.rank = (label, title) => _kn(uiThingHtml({ cls: 'bs-crb', title, label }));

// kit.table(name, { show, acts }): `place` is the part that holds it, draw() fills it. show() answers { heads: [{ key, label, kind }],
// sort: { key, up }, count, rows(from, to), same: what makes it another list, which begins at the top again; empty: a kit.empty, `bare`
// when it is all the place has }. acts: sort(key); pick(key, how), how.tick when the box was pressed; menu(key, how), its right click.
kit.table = (name, { show, acts }) => {
  let root = null, facts = null, drawn = 0, same, drawing = 0;
  const rows = (from, to) => facts.rows(from, to).map(_tbRowHtml).join('');
  // ⚠ The titles are made anew at every drawing: they stick to the top, and moved by a bar that came or went over them the browser keeps
  // their words a pixel off the arrow.
  const html = () => (facts.empty ? _kh(facts.empty) : `<table class="bs-t"><thead data-no-i18n data-key="heads${++drawing}">${_tbHeads(facts.heads, facts.sort)}</thead><tbody data-no-i18n>${rows(0, drawn)}</tbody></table>`);

  function more() {
    const body = root.querySelector('tbody');
    if (!body || drawn >= facts.count || root.scrollTop + root.clientHeight * 2 < root.scrollHeight) return;
    const from = drawn, was = _kitDrawn.get(body), next = document.createElement('template');
    drawn = Math.min(facts.count, from + _TABLE_ROWS);
    next.innerHTML = rows(from, drawn);
    for (const tr of [...next.content.childNodes]) { body.appendChild(_kitMake(tr)); was.appendChild(tr); }
  }

  function wire() {
    root.addEventListener('scroll', more);
    // Shift+click picks a range; without this the browser selects the text between.
    root.addEventListener('mousedown', e => { if (e.shiftKey && e.target.closest('tbody tr')) e.preventDefault(); });
    root.addEventListener('click', e => {
      const title = e.target.closest('[data-sort]'), row = e.target.closest('[data-id]');
      if (title) acts.sort(title.dataset.sort);
      else if (row) acts.pick(row.dataset.id, _kitHow(e, row, { tick: !!e.target.closest('[data-tick]') }));
    });
    root.addEventListener('contextmenu', e => {
      const row = e.target.closest('[data-id]');
      if (!row) return;
      e.preventDefault();
      acts.menu(row.dataset.id, _kitHow(e, row));
    });
  }

  return Object.freeze({
    place: _kbox('bsw-table', '', { id: name, 'data-own': true }),
    draw() {
      const el = _kitEl(name);
      if (!el) return;
      if (el !== root) { root = el; wire(); }
      facts = show();
      // The same list drawn again keeps the rows scrolled to; another one begins again.
      const top = facts.same === same ? root.scrollTop : 0;
      drawn = Math.min(facts.count, facts.same === same ? Math.max(drawn, _TABLE_ROWS) : _TABLE_ROWS);
      same = facts.same;
      root.classList.toggle('bare', !!facts.bare);
      // ⚠ The place is also a part of the drawing round it, whose own record of it is given back.
      const outer = _kitDrawn.get(root);
      uiTickKeep(root, () => _kitDraw(root, _kn(html())));
      _kitDrawn.set(root, outer);
      root.scrollTop = top;
    },
  });
};
